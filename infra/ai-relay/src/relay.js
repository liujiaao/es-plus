/**
 * AI 中继（relay）—— 让**线上静态站**也能用 AI，而不要求每个访客自备网关。
 *
 * 问题：GitHub Pages 是纯静态托管，没有后端。浏览器直连任何 OpenAI 兼容网关都会
 * 撞 CORS（网关不放行本站 origin），而且把上游 key 放进前端等于公开泄露。
 *
 * 做法：一个无状态中继。浏览器只认本站、只发同一种请求；**上游 key 只存在于中继的
 * 环境变量里**，并在这里完成三件访客做不了的事：
 *   1. CORS 白名单（只回显本站 origin；**同源部署**时自动放行）；
 *   2. 模型白名单 + max_tokens 上限（公开演示被别人拿去跑 GPT-4 的止损线）；
 *   3. 限流 + 每 IP 日配额 + 一键熔断（`DISABLED=true`）；
 *   4. **短期签名 token**（可选开启）。
 *
 * ## 关于 Origin 鉴权（2026-12 审计结论）
 *
 * `Origin` 是请求头，非浏览器客户端可以任意伪造 —— 所以「只白名单 Origin」在对抗脚本时
 * 等价于免鉴权开放代理。本文件因此补三样东西，按代价从低到高：
 *
 *   a. **拿不到可信 IP 就拒绝**（`REQUIRE_CLIENT_IP`，默认开）。此前缺 IP 头时所有调用
 *      退化到同一个 `'unknown'` 桶 —— 一个人就能把全站配额打满。
 *   b. **每 IP 每日总配额**（`DAILY_PER_IP`），即使换路径 / 换 Origin 也受总量约束。
 *   c. **短期签名 token**（`REQUIRE_TOKEN=true` + `RELAY_TOKEN_SECRET`）：访客先 `POST /token`
 *      领一个 5 分钟、绑定 Origin 的 token 再来调用。它不是「身份认证」，但把「随便一个
 *      curl 就能烧钱」变成了「必须先过一次受限的签发口」，且配额与日志都能归因。
 *      开启需要站点侧同步支持（客户端会自动协商：拿到 `token_required` 就先领再重试），
 *      故默认关闭，由部署方按发布顺序打开。
 *
 * 这个文件**不依赖任何运行时**：Workers / Node / Deno / 腾讯云 EdgeOne 都能跑，
 * `createRelay` 接受注入了 fetch 的依赖，所以测试不需要网络（见 test/relay.test.mjs）。
 * 托管方拿不到 `cf-connecting-ip` 时（EdgeOne 就是），可把平台给出的真实 IP 通过
 * 第三个参数 `hints.clientIp` 传进来 —— 它比任何请求头都可信。
 */

const JSON_TYPE = 'application/json; charset=utf-8'

/** 只把上游的这几类头带回来；CORS 头一律由中继自己写。 */
const PASSTHROUGH_STATUS = new Set([200])

export function parseList(value) {
  return String(value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

function jsonResponse(body, status, extraHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': JSON_TYPE, ...(extraHeaders ?? {}) },
  })
}

function corsHeaders(origin, allowedOrigins, requestUrl) {
  if (!origin) return null
  // 同源部署（中继与站点在同一个域名下，例如 EdgeOne 项目里的 `cloud-functions`）：
  // 浏览器会把本站 origin 带在最前面，但它不必写进 ALLOWED_ORIGINS。换自定义域名、
  // 用预览域名时也就不会因为漏配一行而 403。
  let sameOrigin = false
  try {
    sameOrigin = new URL(requestUrl).origin === origin
  } catch {
    sameOrigin = false
  }
  if (!sameOrigin && !allowedOrigins.includes(origin)) return null
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
    vary: 'origin',
  }
}

/**
 * 进程内滑动窗口限流（兜底用）。
 *
 * Cloudflare 的 isolate 会被复制到多个边缘节点，**内存计数不跨节点**，所以它只挡得住
 * 同一个节点上的连发；真正的配额要绑 `RATE_LIMITER`（Workers 原生限流绑定）。
 * 两条都实现，是因为本中继也打算能在 Node 上直接跑（自托管/内网演示）。
 */
const buckets = new Map()

function allowInMemory(key, limit, windowMs, now = Date.now()) {
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs)
  if (hits.length >= limit) {
    buckets.set(key, hits)
    return false
  }
  hits.push(now)
  buckets.set(key, hits)
  // 防止 Map 无限增长：超过 1 万个 key 时清一次过期项
  if (buckets.size > 10_000) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= windowMs)) buckets.delete(k)
    }
  }
  return true
}

/** 测试用：清空进程内计数。 */
export function __resetRateLimit() {
  buckets.clear()
}

// ─── 每 IP 日配额（跨路径、跨 Origin 的总量上限）────────────────────────────
//
// 滑动窗口限流只挡「短时间连发」，挡不住「一天慢慢发」。公开演示最坏情况不是被打挂，
// 而是被慢慢烧掉一个月预算 —— 所以再加一层按自然日（UTC）的总量计数。
const dailyCounters = new Map()

function allowDaily(key, limit, now = Date.now()) {
  if (!(limit > 0)) return true
  const day = Math.floor(now / 86_400_000)
  const cur = dailyCounters.get(key)
  if (!cur || cur.day !== day) {
    dailyCounters.set(key, { day, n: 1 })
    // 同样防止 Map 无限增长：超过 1 万个 key 就丢弃过日的项
    if (dailyCounters.size > 10_000) {
      for (const [k, v] of dailyCounters) if (v.day !== day) dailyCounters.delete(k)
    }
    return true
  }
  if (cur.n >= limit) return false
  cur.n += 1
  return true

}

/** 测试用：清空日配额。 */
export function __resetDailyQuota() {
  dailyCounters.clear()
}

// ─── 短期签名 token（HMAC-SHA256）────────────────────────────────────────
//
// 格式：`<base64url(payload)>.<base64url(sig)>`，payload = `{ o: origin, e: expMs }`。
// 绑定 Origin 是刻意的：token 只能在「领它的那个站点」上被使用，泄漏后换 origin 即失效
// （伪造 Origin 仍可行，但那已经需要主动攻击，且要配合本文件的 IP 判定与配额）。
//
// 用 WebCrypto（Workers / Node 18+ / Deno 都有），不引依赖。

function b64url(bytes) {
  let str = ''
  for (const b of new Uint8Array(bytes)) str += String.fromCharCode(b)
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function unb64url(text) {
  const norm = text.replace(/-/g, '+').replace(/_/g, '/')
  const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4)
  const bin = atob(padded)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function hmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

export async function signToken(secret, payload, now = Date.now()) {
  const body = { o: payload.origin, e: now + Number(payload.ttlMs ?? 300_000) }
  const data = new TextEncoder().encode(JSON.stringify(body))
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), data)
  return `${b64url(data)}.${b64url(sig)}`
}

/** 签发 token：ttl 由 `TOKEN_TTL_MS` 决定（默认 5 分钟；上限 1 小时，防止配错成长期凭证）。 */
async function issueToken(env, origin) {
  const raw = Number(env.TOKEN_TTL_MS ?? 300_000)
  const ttlMs = Math.min(Number.isFinite(raw) && raw > 0 ? raw : 300_000, 3_600_000)
  return { ttlMs, token: await signToken(env.RELAY_TOKEN_SECRET, { origin, ttlMs }) }
}

/** 校验 token：签名有效 ∧ 未过期 ∧ origin 匹配。任何异常都返回 false（fail closed）。 */
export async function verifyToken(secret, token, origin, now = Date.now()) {
  try {
    const [p, s] = String(token ?? '').split('.')
    if (!p || !s) return false
    const data = unb64url(p)
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), unb64url(s), data)
    if (!ok) return false
    const payload = JSON.parse(new TextDecoder().decode(data))
    if (typeof payload?.e !== 'number' || payload.e < now) return false
    if (payload.o !== origin) return false
    return true
  } catch {
    return false
  }
}

/**
 * @param {{ fetch?: typeof fetch }} [deps]
 * @returns {(request: Request, env?: Record<string, any>, hints?: { clientIp?: string }) => Promise<Response>}
 *
 * `hints.clientIp` 是托管平台**可信**的访客 IP（EdgeOne 的 `context.clientIp` 之类）。
 * 它优先于请求头：`x-forwarded-for` 谁都能伪造，拿它当限流键等于没有限流。
 */
export function createRelay(deps = {}) {
  const doFetch = deps.fetch ?? ((...args) => fetch(...args))

  return async function handle(request, env = {}, hints = {}) {
    const url = new URL(request.url)
    const origin = request.headers.get('origin') ?? ''
    const allowedOrigins = parseList(env.ALLOWED_ORIGINS)
    const cors = corsHeaders(origin, allowedOrigins, request.url)

    // 健康检查（无条件放行，便于 uptime 探针；不泄露任何配置）
    if (url.pathname === '/healthz') {
      return jsonResponse({ ok: true, disabled: env.DISABLED === 'true' }, 200, cors ?? {})
    }

    // ── 访问令牌签发（`REQUIRE_TOKEN=true` 时启用）───────────────────────
    // 与 /v1 同一条 CORS 与 IP 判定：领 token 也要过 Origin 白名单、也要有可信 IP。
    // 5 分钟有效、绑定 Origin —— 目的是让「烧钱」必须先进这个受限入口，而不是认证身份。
    const tokenRequired =
      env.REQUIRE_TOKEN === 'true' &&
      typeof env.RELAY_TOKEN_SECRET === 'string' &&
      env.RELAY_TOKEN_SECRET.length > 0
    if (url.pathname === '/token') {
      if (request.method === 'OPTIONS') {
        if (!cors) return new Response(null, { status: 403 })
        return new Response(null, { status: 204, headers: cors })
      }
      if (request.method !== 'POST') {
        return jsonResponse({ error: 'method_not_allowed' }, 405, cors ?? {})
      }
      if (!cors) {
        // 浏览器侧没有 Origin 头只可能来自非浏览器调用：这个中继不服务它们。
        return jsonResponse({ error: 'origin_not_allowed' }, 403)
      }
      if (env.DISABLED === 'true') {
        return jsonResponse({ error: 'relay_disabled' }, 503, cors)
      }
      if (!tokenRequired) {
        // 未开启时明确说清楚 —— 让客户端知道「不需要 token」而不是「领不到」。
        return jsonResponse({ error: 'token_not_required' }, 400, cors)
      }
      const tokenIp = hints.clientIp || request.headers.get('cf-connecting-ip') || ''
      if (!tokenIp && env.REQUIRE_CLIENT_IP !== 'false') {
        return jsonResponse({ error: 'client_ip_required' }, 429, cors)
      }
      const issueLimit = Number(env.TOKEN_ISSUE_PER_IP ?? 60)
      const issueKey = `token:${tokenIp || 'unknown'}`
      if (issueLimit > 0 && !allowDaily(issueKey, issueLimit)) {
        return jsonResponse({ error: 'token_quota_exceeded' }, 429, cors)
      }
      const { ttlMs, token } = await issueToken(env, origin)
      return jsonResponse({ token, expiresInMs: ttlMs }, 200, cors)
    }

    // 预检：不白名单就不给 CORS 头 —— 浏览器会自己拦下，比 200 后失败更好排查。
    if (request.method === 'OPTIONS') {
      if (!cors) return new Response(null, { status: 403 })
      return new Response(null, { status: 204, headers: cors })
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'method_not_allowed' }, 405, cors ?? {})
    }

    // 路径固定：站点填的 Base URL 是 `<relay>/v1`，请求落到 /v1/chat/completions。
    if (url.pathname !== '/v1/chat/completions' && url.pathname !== '/chat/completions') {
      return jsonResponse({ error: 'not_found' }, 404, cors ?? {})
    }

    // 有 Origin 却不在白名单（或压根没配白名单）→ 403。没 Origin 的非浏览器调用同样拒绝：
    // 这个中继是给公开演示站用的，不是开放代理。
    if (!cors) {
      return jsonResponse({ error: 'origin_not_allowed' }, 403)
    }

    if (env.DISABLED === 'true') {
      return jsonResponse({ error: 'relay_disabled' }, 503, cors)
    }

    // ── 可信 IP：拿不到就拒绝（不再退化成全站共享的 'unknown' 桶）──────────
    // 一个匿名调用者打满共享桶 = 全站 429。宁可让部署方去修 IP 头，也不接受这个失效模式。
    const clientIp = hints.clientIp || request.headers.get('cf-connecting-ip') || ''
    if (!clientIp && env.REQUIRE_CLIENT_IP !== 'false') {
      return jsonResponse(
        {
          error: 'client_ip_required',
          detail:
            'relay 需要可信的访客 IP 才能限流：请让平台通过 hints.clientIp 传入（EdgeOne: context.clientIp），' +
            '或确认 cf-connecting-ip 由边缘写入。临时可用 REQUIRE_CLIENT_IP=false 关闭（会退化为共享桶）。',
        },
        429,
        cors,
      )
    }
    const effectiveIp = clientIp || 'unknown'

    // ── 短期 token（可选）────────────────────────────────────────────────
    if (tokenRequired) {
      const presented =
        request.headers.get('x-es-plus-token') ||
        (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
      if (!presented) return jsonResponse({ error: 'token_required' }, 401, cors)
      if (!(await verifyToken(env.RELAY_TOKEN_SECRET, presented, origin))) {
        return jsonResponse({ error: 'token_invalid' }, 401, cors)
      }
    }

    if (!env.UPSTREAM_BASE_URL || !env.UPSTREAM_API_KEY) {
      return jsonResponse({ error: 'relay_misconfigured' }, 500, cors)
    }

    // ── 限流：优先用 Workers 原生绑定，其次进程内窗口 ────────────────────
    const limit = Number(env.RATE_LIMIT ?? 20)
    const windowSec = Number(env.RATE_WINDOW_SEC ?? 60)
    // 限流键只用**可信** IP（见上）：`x-forwarded-for` 谁都能伪造，拿它当键等于没有限流。
    const rateKey = `${effectiveIp}:${url.pathname}`
    if (env.RATE_LIMITER?.limit) {
      const { success } = await env.RATE_LIMITER.limit({ key: rateKey })
      if (!success) return jsonResponse({ error: 'rate_limited' }, 429, cors)
    } else if (limit > 0 && !allowInMemory(rateKey, limit, windowSec * 1000)) {
      return jsonResponse({ error: 'rate_limited' }, 429, cors)
    }

    // 日配额：跨路径、跨 Origin 的总量上限（默认 300 次/IP/天，0 = 不限制）。
    if (!allowDaily(`v1:${effectiveIp}`, Number(env.DAILY_PER_IP ?? 300))) {
      return jsonResponse({ error: 'daily_quota_exceeded' }, 429, cors)
    }

    // ── 请求体：只接受白名单字段 ────────────────────────────────────────
    let body
    try {
      body = await request.json()
    } catch {
      return jsonResponse({ error: 'invalid_json' }, 400, cors)
    }

    const allowedModels = parseList(env.ALLOWED_MODELS)
    const model = typeof body?.model === 'string' ? body.model : ''
    if (allowedModels.length > 0 && !allowedModels.includes(model)) {
      return jsonResponse(
        { error: 'model_not_allowed', detail: `allowed: ${allowedModels.join(', ')}` },
        400,
        cors,
      )
    }
    if (!model) return jsonResponse({ error: 'model_required' }, 400, cors)

    const messages = Array.isArray(body?.messages) ? body.messages : null
    if (!messages || messages.length === 0) {
      return jsonResponse({ error: 'messages_required' }, 400, cors)
    }

    const maxTokens = Math.min(
      Number(body?.max_tokens) > 0 ? Number(body.max_tokens) : Number(env.MAX_TOKENS ?? 2048),
      Number(env.MAX_TOKENS ?? 2048),
    )

    // 透传字段刻意只有这几个：stream 关掉（CDN/Workers 下更稳），工具调用不在演示范围。
    const upstreamBody = {
      model,
      messages,
      temperature: typeof body.temperature === 'number' ? body.temperature : 0.2,
      max_tokens: maxTokens,
      response_format: body.response_format,
    }
    if (!upstreamBody.response_format) delete upstreamBody.response_format

    let upstream
    try {
      const init = {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          // 关键：用中继自己的 key，**永不转发**浏览器带来的 Authorization
          authorization: `Bearer ${env.UPSTREAM_API_KEY}`,
        },
        body: JSON.stringify(upstreamBody),
      }
      // `AbortSignal.timeout` 不是所有边缘运行时都有（Workers / Node 18+ 有）。
      // 缺了它就不设超时，而不是在请求发出前先 TypeError —— 后者会被下面 catch 成
      // 502「upstream_unreachable」，把「运行时不支持」误报成「上游挂了」。
      if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
        init.signal = AbortSignal.timeout(Number(env.UPSTREAM_TIMEOUT_MS ?? 60_000))
      }
      upstream = await doFetch(`${String(env.UPSTREAM_BASE_URL).replace(/\/$/, '')}/chat/completions`, init)
    } catch (err) {
      return jsonResponse(
        { error: 'upstream_unreachable', detail: String(err?.message ?? err).slice(0, 200) },
        502,
        cors,
      )
    }

    // 上游的错误体原样回传（OpenAI 兼容错误结构对调试最有用），但不带它的任何 CORS/Set-Cookie 头。
    if (!PASSTHROUGH_STATUS.has(upstream.status)) {
      const text = await upstream.text().catch(() => '')
      return new Response(text.slice(0, 8000) || JSON.stringify({ error: 'upstream_error' }), {
        status: upstream.status,
        headers: { 'content-type': upstream.headers.get('content-type') ?? JSON_TYPE, ...cors },
      })
    }

    const text = await upstream.text()
    return new Response(text, {
      status: 200,
      headers: { 'content-type': JSON_TYPE, ...cors },
    })
  }
}
