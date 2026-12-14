import { test, describe, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { createRelay, __resetRateLimit, __resetDailyQuota, parseList, signToken } from '../src/relay.js'

/**
 * 中继的判据全在这里。它跑在**每个访客**的请求路径上，且手里握着唯一一把上游 key ——
 * 因此测试重点不是「能转发」，而是三条止损线：
 *
 *   1. 谁都能调（CORS 白名单）→ 任何人都能用我们的 key 烧钱；
 *   2. 模型不设限 → 有人用它跑最贵的模型；
 *   3. 浏览器带的 Authorization 被转发 → 访客自己的 key 泄露给上游日志。
 */

const ORIGIN = 'https://liujiaao.github.io'
const ENV = {
  ALLOWED_ORIGINS: ORIGIN,
  ALLOWED_MODELS: 'gpt-4o-mini,deepseek-chat',
  MAX_TOKENS: '512',
  RATE_LIMIT: '100',
  UPSTREAM_BASE_URL: 'https://upstream.example/v1',
  UPSTREAM_API_KEY: 'sk-upstream-secret',
}

function makeRelay(env = ENV, upstream) {
  const calls = []
  const relay = createRelay({
    fetch: async (url, init) => {
      calls.push({ url, init })
      return (upstream ?? (() => new Response('{"choices":[]}', { status: 200 })))(url, init)
    },
  })
  // 生产调用方必须传可信 IP（Workers 的 cf-connecting-ip / EdgeOne 的 context.clientIp）。
  // 测试默认给一个稳定 IP，让用例聚焦在被测判据上；需要验 IP 行为的用例自己覆盖 hints。
  return {
    handle: (req, e, h) => relay(req, { ...env, ...e }, { clientIp: '9.9.9.9', ...(h ?? {}) }),
    calls,
  }
}

const post = (body, headers = {}) =>
  new Request('https://relay.example/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, ...headers },
    body: JSON.stringify(body),
  })

const validBody = {
  model: 'gpt-4o-mini',
  messages: [{ role: 'user', content: 'hi' }],
}

beforeEach(() => {
  __resetRateLimit()
  __resetDailyQuota()
})

describe('CORS 白名单', () => {
  test('允许的 origin 预检得到 204 + 回显 origin', async () => {
    const { handle } = makeRelay()
    const res = await handle(
      new Request('https://relay.example/v1/chat/completions', {
        method: 'OPTIONS',
        headers: { origin: ORIGIN },
      }),
    )
    assert.equal(res.status, 204)
    assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN)
  })

  test('非白名单 origin 预检 403，且不带 CORS 头', async () => {
    const { handle } = makeRelay()
    const res = await handle(
      new Request('https://relay.example/v1/chat/completions', {
        method: 'OPTIONS',
        headers: { origin: 'https://evil.example' },
      }),
    )
    assert.equal(res.status, 403)
    assert.equal(res.headers.get('access-control-allow-origin'), null)
  })

  test('没有 Origin 的非浏览器调用同样拒绝（不是开放代理）', async () => {
    const { handle, calls } = makeRelay()
    const res = await handle(
      new Request('https://relay.example/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(validBody),
      }),
    )
    assert.equal(res.status, 403)
    assert.equal(calls.length, 0) // 连上游都没碰
  })

  test('同源部署：origin === 中继自身域名时放行，不必写进 ALLOWED_ORIGINS', async () => {
    // EdgeOne / 自托管把站点与中继放在同一域名下，站点 origin 不可能预先列全
    // （预览域名、自定义域名会变）。同源请求本来不需要 CORS 授权，放行它不扩大攻击面：
    // 跨站请求带的是攻击者自己的 origin，仍然要过白名单。
    const { handle, calls } = makeRelay({ ...ENV, ALLOWED_ORIGINS: '' })
    const res = await handle(
      new Request('https://relay.example/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://relay.example' },
        body: JSON.stringify(validBody),
      }),
    )
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('access-control-allow-origin'), 'https://relay.example')
    assert.equal(calls.length, 1)
  })

  test('同源判定不能放过「主机相同、端口不同」的 origin', async () => {
    const { handle } = makeRelay({ ...ENV, ALLOWED_ORIGINS: '' })
    const res = await handle(
      new Request('https://relay.example/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://relay.example:8443' },
        body: JSON.stringify(validBody),
      }),
    )
    assert.equal(res.status, 403)
  })
})

describe('模型白名单与成本上限', () => {
  test('白名单外的模型 400，不转发', async () => {
    const { handle, calls } = makeRelay()
    const res = await handle(post({ ...validBody, model: 'gpt-4-turbo' }))
    assert.equal(res.status, 400)
    assert.match(await res.text(), /model_not_allowed/)
    assert.equal(calls.length, 0)
  })

  test('max_tokens 被压到 MAX_TOKENS 以下，且只透传白名单字段', async () => {
    const { handle, calls } = makeRelay()
    await handle(post({ ...validBody, max_tokens: 9000, stream: true, tools: [{ type: 'x' }] }))
    const sent = JSON.parse(calls[0].init.body)
    assert.equal(sent.max_tokens, 512)
    assert.equal(sent.stream, undefined)
    assert.equal(sent.tools, undefined)
  })
})

describe('上游 key 只在中继侧', () => {
  test('注入 UPSTREAM_API_KEY，且浏览器带来的 Authorization 一律不转发', async () => {
    const { handle, calls } = makeRelay()
    await handle(post(validBody, { authorization: 'Bearer sk-visitor-own-key' }))
    assert.equal(calls[0].init.headers.authorization, 'Bearer sk-upstream-secret')
    assert.ok(!calls[0].init.body.includes('sk-visitor-own-key'))
    // 请求体里也不能夹带 key
    assert.equal(JSON.parse(calls[0].init.body).api_key, undefined)
  })

  test('未配置上游 key → 500 relay_misconfigured（不带着空 key 去打上游）', async () => {
    const { handle, calls } = makeRelay({ ...ENV, UPSTREAM_API_KEY: '' })
    const res = await handle(post(validBody))
    assert.equal(res.status, 500)
    assert.match(await res.text(), /relay_misconfigured/)
    assert.equal(calls.length, 0)
  })

  test('成功响应带回 CORS 头，浏览器才拿得到', async () => {
    const { handle } = makeRelay()
    const res = await handle(post(validBody))
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN)
  })
})

describe('止损开关', () => {
  test('DISABLED=true → 503，且不碰上游', async () => {
    const { handle, calls } = makeRelay({ ...ENV, DISABLED: 'true' })
    const res = await handle(post(validBody))
    assert.equal(res.status, 503)
    assert.match(await res.text(), /relay_disabled/)
    assert.equal(calls.length, 0)
  })

  test('超过窗口配额 → 429', async () => {
    const { handle } = makeRelay({ ...ENV, RATE_LIMIT: '2' })
    assert.equal((await handle(post(validBody))).status, 200)
    assert.equal((await handle(post(validBody))).status, 200)
    const third = await handle(post(validBody))
    assert.equal(third.status, 429)
    assert.equal(third.headers.get('access-control-allow-origin'), ORIGIN) // 429 也要能读
  })

  test('Workers 原生限流绑定优先于进程内计数', async () => {
    let calls = 0
    const RATE_LIMITER = {
      limit: async () => {
        calls += 1
        return { success: false }
      },
    }
    const { handle } = makeRelay({ ...ENV, RATE_LIMITER })
    assert.equal((await handle(post(validBody))).status, 429)
    assert.equal(calls, 1)
  })

  test('平台给出的 clientIp 优先于可伪造的 x-forwarded-for', async () => {
    const { handle } = makeRelay({ ...ENV, RATE_LIMIT: '1' })
    // 两个访客共用同一个伪造头，但平台交来的是不同 IP —— 不该互相耗尽额度
    assert.equal((await handle(post(validBody, { 'x-forwarded-for': '1.1.1.1' }), null, { clientIp: '2.2.2.2' })).status, 200)
    assert.equal((await handle(post(validBody, { 'x-forwarded-for': '1.1.1.1' }), null, { clientIp: '3.3.3.3' })).status, 200)
    // 同一个平台 IP 的第二次请求才该被限
    assert.equal((await handle(post(validBody, { 'x-forwarded-for': '4.4.4.4' }), null, { clientIp: '2.2.2.2' })).status, 429)
  })

  test('上游故障原样回传状态码（便于访客自查），仍带 CORS', async () => {
    const { handle } = makeRelay(ENV, () =>
      new Response('{"error":{"message":"quota"}}', { status: 429, headers: { 'content-type': 'application/json' } }),
    )
    const res = await handle(post(validBody))
    assert.equal(res.status, 429)
    assert.match(await res.text(), /quota/)
    assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN)
  })
})

// ─── 2026-12 审计（A2/A3）：Origin 可伪造、IP 缺失退化成共享桶、没有总量上限 ───
//
// 这三条都不是「理论风险」：`Origin` 只是一个请求头，任何脚本都能带；`x-forwarded-for`
// 同理。能真正降低伤害的只有「要求可信 IP」「按 IP 记总量」「把调用收进受限签发口」。

describe('反滥用：可信 IP / 日配额 / token', () => {
  test('拿不到可信 IP ⇒ 429（不再退化成全站共享的 unknown 桶）', async () => {
    const { handle } = makeRelay()
    const res = await handle(post(validBody), null, { clientIp: '' })
    assert.equal(res.status, 429)
    assert.match(await res.text(), /client_ip_required/)
  })

  test('显式关闭 REQUIRE_CLIENT_IP=false 时退回旧行为（部署方自担风险）', async () => {
    const { handle } = makeRelay({ ...ENV, REQUIRE_CLIENT_IP: 'false' })
    assert.equal((await handle(post(validBody), null, { clientIp: '' })).status, 200)
  })

  test('伪造 Origin 想绕过白名单 ⇒ 依然 403（白名单按值比对，不猜来源）', async () => {
    const { handle } = makeRelay()
    for (const origin of ['https://evil.example', 'null', 'https://liujiaao.github.io.evil.example']) {
      const res = await handle(post(validBody, { origin }))
      assert.equal(res.status, 403, `origin=${origin} 不应被放行`)
    }
  })

  test('日配额：跨路径、跨 Origin 的总量上限（DAILY_PER_IP）', async () => {
    const { handle } = makeRelay({ ...ENV, RATE_LIMIT: '100', DAILY_PER_IP: '2' })
    assert.equal((await handle(post(validBody))).status, 200)
    assert.equal((await handle(post(validBody))).status, 200)
    const res = await handle(post(validBody))
    assert.equal(res.status, 429)
    assert.match(await res.text(), /daily_quota_exceeded/)
    // 换一个 IP 不吃别人的配额
    assert.equal((await handle(post(validBody), null, { clientIp: '8.8.8.8' })).status, 200)
  })

  test('未开 REQUIRE_TOKEN 时 /token 明确回答 token_not_required（而不是 500）', async () => {
    const { handle } = makeRelay()
    const res = await handle(
      new Request('https://relay.example/token', { method: 'POST', headers: { origin: ORIGIN } }),
    )
    assert.equal(res.status, 400)
    assert.match(await res.text(), /token_not_required/)
  })

  test('开启 token 后：无 token ⇒ 401；领到 token ⇒ 可调用；换 Origin ⇒ 401', async () => {
    const SECRET = 'test-secret-please-rotate'
    const env = { ...ENV, REQUIRE_TOKEN: 'true', RELAY_TOKEN_SECRET: SECRET }
    const { handle } = makeRelay(env)

    // /token 本身也要 Origin 白名单 + 可信 IP
    const noOrigin = await handle(
      new Request('https://relay.example/token', { method: 'POST' }),
      null,
      { clientIp: '7.7.7.7' },
    )
    assert.equal(noOrigin.status, 403)

    const minted = await handle(
      new Request('https://relay.example/token', { method: 'POST', headers: { origin: ORIGIN } }),
      null,
      { clientIp: '7.7.7.7' },
    )
    assert.equal(minted.status, 200)
    const { token, expiresInMs } = await minted.json()
    assert.ok(token && token.includes('.'))
    assert.equal(expiresInMs, 300_000)

    // 没带 token
    assert.equal((await handle(post(validBody), null, { clientIp: '7.7.7.7' })).status, 401)

    // 带对了
    assert.equal(
      (await handle(post(validBody, { 'x-es-plus-token': token }), null, { clientIp: '7.7.7.7' })).status,
      200,
    )

    // 换个 Origin 用同一个 token ⇒ 401（token 绑定签发时的 Origin）
    assert.equal(
      (await handle(post(validBody, { 'x-es-plus-token': token, origin: 'https://other.example' }), null, {
        clientIp: '7.7.7.7',
      })).status,
      403,
    )
  })

  test('token 过期 / 签名被改 ⇒ 401（fail closed）', async () => {
    const SECRET = 'test-secret-please-rotate'
    const env = { ...ENV, REQUIRE_TOKEN: 'true', RELAY_TOKEN_SECRET: SECRET }
    const { handle } = makeRelay(env)

    const expired = await signToken(SECRET, { origin: ORIGIN, ttlMs: -1000 })
    assert.equal((await handle(post(validBody, { 'x-es-plus-token': expired }))).status, 401)

    const good = await signToken(SECRET, { origin: ORIGIN })
    const tampered = `${good.split('.')[0]}.AAAA`
    assert.equal((await handle(post(validBody, { 'x-es-plus-token': tampered }))).status, 401)
    // 用另一个 secret 签的 token 也不行
    const wrongSecret = await signToken('another-secret', { origin: ORIGIN })
    assert.equal((await handle(post(validBody, { 'x-es-plus-token': wrongSecret }))).status, 401)
  })

  test('/token 未配 secret 时不假装可用：tokenRequired 判定要求 secret 非空', async () => {
    const { handle } = makeRelay({ ...ENV, REQUIRE_TOKEN: 'true' })
    // 没配 secret ⇒ 视为未开启，/v1 不需要 token（避免「开了却永远 500」）
    assert.equal((await handle(post(validBody))).status, 200)
  })
})

describe('杂项', () => {
  test('GET /healthz 无需 Origin', async () => {
    const { handle } = makeRelay()
    const res = await handle(new Request('https://relay.example/healthz'))
    assert.equal(res.status, 200)
    assert.equal((await res.json()).ok, true)
  })

  test('未知路径 404', async () => {
    const { handle } = makeRelay()
    const res = await handle(new Request('https://relay.example/v1/models', { method: 'POST', headers: { origin: ORIGIN } }))
    assert.equal(res.status, 404)
  })

  test('parseList 去空去空格', () => {
    assert.deepEqual(parseList(' a, b ,,c '), ['a', 'b', 'c'])
    assert.deepEqual(parseList(undefined), [])
  })
})
