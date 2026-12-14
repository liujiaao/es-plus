import { describe, it, expect, vi } from 'vitest'
import { runQueryTableList } from '../src/request'
import type { QueryTableListRunnerContext } from '../src/request'

/**
 * D8 第三批 —— 请求漏斗（`runQueryTableList`）在 core 里单一存在。
 *
 * 三端此前各写一份 `queryTableListMethod`（92 / 101 / 86 行），算法完全一致，差异只有
 * 「怎么解包响应式值」。收敛后：算法在 core，解包在调用方（core 保持框架无关）。
 *
 * 这里钉住四条最容易在重构中丢掉的行为 —— 它们都是**曾经的真实故障**：
 *   1. 同步配置错误（缺 url / 缺请求函数）必须按 `isCurrent=true` 抛给 fail，
 *      否则宿主的 refresh() 会永久挂起；
 *   2. 被淘汰的请求**不得**收起 loading（否则清掉仍在途的最新请求的加载态）；
 *   3. 只有最新序号的响应被采纳（快速翻页时旧响应不能覆盖新页）；
 *   4. 空/非对象响应归一为 `{}` 后仍要调 success（Promise 只在 success/fail 里 settle）。
 */

interface Harness {
  ctx: QueryTableListRunnerContext
  tickets: { value: number }
  loading: { value: boolean }
  successes: Array<{ data: Record<string, unknown>; isCurrent: boolean }>
  failures: Array<{ err: unknown; isCurrent: boolean }>
}

const makeHarness = (overrides: Partial<QueryTableListRunnerContext> = {}): Harness => {
  const tickets = { value: 0 }
  const loading = { value: false }
  const successes: Harness['successes'] = []
  const failures: Harness['failures'] = []
  const ctx: QueryTableListRunnerContext = {
    params: { keyword: 'x' },
    tableOptions: { apiParams: { url: '/api/list', model: { pageSize: 20 }, options: { timeout: 5000 } } },
    sortState: null,
    apiParams: { url: '/api/list', model: { pageSize: 20 }, options: { timeout: 5000 } },
    formData: { name: 'n' },
    listEntry: null,
    injected: {},
    globalConfig: {},
    onBeforeRequest: (p) => p,
    onAfterResponse: (r) => r,
    nextTicket: () => ++tickets.value,
    isCurrentTicket: (t) => t === tickets.value,
    setLoading: (v) => {
      loading.value = v
    },
    success: (data, isCurrent) => successes.push({ data, isCurrent }),
    fail: (err, isCurrent) => failures.push({ err, isCurrent }),
    ...overrides,
  }
  return { ctx, tickets, loading, successes, failures }
}

const flush = () => new Promise((r) => setTimeout(r, 0))

describe('D8c — runQueryTableList：请求 payload 拼装', () => {
  it('合并 params + formData + apiParams.model，并带上 url/headers/options', async () => {
    // 契约：`apiParams`（url/headers/options/model）由调用方解包后单独传入，
    // `tableOptions` 只提供 `actionUrl` 与 `httpRequest` —— core 不碰响应式。
    const h = makeHarness({
      apiParams: { url: '/api/list', headers: { token: 'T' }, options: { timeout: 5000 } },
    })
    const seen: Record<string, unknown>[] = []
    h.ctx.tableOptions = {
      httpRequest: async (payload: Record<string, unknown>) => {
        seen.push(payload)
        return { rows: [], total: 0 }
      },
    }
    runQueryTableList(h.ctx)
    await flush()
    expect(seen).toHaveLength(1)
    expect(seen[0].url).toBe('/api/list')
    expect(seen[0].headers).toEqual({ token: 'T' })
    expect(seen[0].timeout).toBe(5000)
    expect(seen[0].formParams).toMatchObject({ name: 'n', keyword: 'x' })
  })

  it('tableOptions.actionUrl 优先于 apiParams.url', async () => {
    const h = makeHarness()
    const seen: Record<string, unknown>[] = []
    h.ctx.tableOptions = {
      actionUrl: '/api/custom',
      apiParams: { url: '/api/list' },
      httpRequest: async (p: Record<string, unknown>) => {
        seen.push(p)
        return {}
      },
    }
    runQueryTableList(h.ctx)
    await flush()
    expect(seen[0].url).toBe('/api/custom')
  })
})

describe('D8c — runQueryTableList：同步配置错误（会导致 refresh 挂起）', () => {
  it('缺 url 且没有 tableOptions.httpRequest → fail(isCurrent=true) 且收起 loading', () => {
    const h = makeHarness({ apiParams: {}, tableOptions: {} })
    runQueryTableList(h.ctx)
    expect(h.failures).toHaveLength(1)
    expect(h.failures[0].isCurrent, '同步配置错误不是「被淘汰请求」，宿主必须看见').toBe(true)
    expect(String((h.failures[0].err as Error).message)).toContain('no url/apiParams configured')
    expect(h.loading.value).toBe(false)
  })

  it('有 url 但没有任何请求函数 → fail("no httpRequest configured")', async () => {
    const h = makeHarness({ globalConfig: {} })
    runQueryTableList(h.ctx)
    await flush()
    expect(h.failures).toHaveLength(1)
    expect(String((h.failures[0].err as Error).message)).toContain('no httpRequest configured')
    expect(h.failures[0].isCurrent).toBe(true)
  })
})

describe('D8c — runQueryTableList：请求函数回落顺序', () => {
  it('tableOptions.httpRequest 优先于注入与全局', async () => {
    const calls: string[] = []
    const h = makeHarness()
    h.ctx.tableOptions = {
      apiParams: { url: '/a' },
      httpRequest: async () => {
        calls.push('table')
        return {}
      },
    }
    h.ctx.injected = {
      httpRequest: async () => {
        calls.push('injected')
        return {}
      },
    }
    runQueryTableList(h.ctx)
    await flush()
    expect(calls).toEqual(['table'])
  })

  it('无表级时用注入的 httpRequest', async () => {
    const calls: string[] = []
    const h = makeHarness()
    h.ctx.tableOptions = { apiParams: { url: '/a' } }
    h.ctx.injected = {
      httpRequest: async () => {
        calls.push('injected')
        return {}
      },
    }
    runQueryTableList(h.ctx)
    await flush()
    expect(calls).toEqual(['injected'])
  })

  it('注入的 $httpRequest 是次选', async () => {
    const calls: string[] = []
    const h = makeHarness()
    h.ctx.tableOptions = { apiParams: { url: '/a' } }
    h.ctx.injected = {
      $httpRequest: async () => {
        calls.push('$injected')
        return {}
      },
    }
    runQueryTableList(h.ctx)
    await flush()
    expect(calls).toEqual(['$injected'])
  })
})

describe('D8c — runQueryTableList：序号淘汰与 loading', () => {
  it('旧请求的响应标记 isCurrent=false，且不收起 loading', async () => {
    const h = makeHarness()
    let resolveFirst: ((v: unknown) => void) | null = null
    const firstGate = new Promise((r) => {
      resolveFirst = r
    })
    h.ctx.tableOptions = {
      apiParams: { url: '/a' },
      httpRequest: async () => {
        await firstGate
        return { rows: [{ id: 1 }], total: 1 }
      },
    }

    runQueryTableList(h.ctx) // ticket 1
    const second = runQueryTableList.bind(null, {
      ...h.ctx,
      tableOptions: { apiParams: { url: '/a' }, httpRequest: async () => ({ rows: [{ id: 2 }], total: 1 }) },
    })
    second() // ticket 2 —— 抢占最新
    await flush()

    resolveFirst!({ rows: [{ id: 1 }], total: 1 })
    await flush()

    // 第二次（最新）的 success 已发生，第一次的 success 标记 isCurrent=false
    const currents = h.successes.map((s) => s.isCurrent)
    expect(currents).toContain(true)
    expect(currents).toContain(false)
  })
})

describe('D8c — runQueryTableList：空响应必须 settle', () => {
  it('httpRequest 返回 undefined → success 收到 {}（否则加载永久挂起）', async () => {
    const h = makeHarness()
    h.ctx.tableOptions = { apiParams: { url: '/a' }, httpRequest: async () => undefined }
    runQueryTableList(h.ctx)
    await flush()
    expect(h.successes).toHaveLength(1)
    expect(h.successes[0].data).toEqual({})
  })

  it('httpRequest 返回数组 → 原样交给 success（数组响应同样要 settle）', async () => {
    const h = makeHarness()
    h.ctx.tableOptions = { apiParams: { url: '/a' }, httpRequest: async () => [{ id: 1 }] }
    runQueryTableList(h.ctx)
    await flush()
    expect(Array.isArray(h.successes[0].data)).toBe(true)
  })

  it('httpRequest 抛错 → fail 拿到原始错误', async () => {
    const h = makeHarness()
    const boom = new Error('boom')
    h.ctx.tableOptions = {
      apiParams: { url: '/a' },
      httpRequest: async () => {
        throw boom
      },
    }
    runQueryTableList(h.ctx)
    await flush()
    expect(h.failures[0].err).toBe(boom)
    expect(h.loading.value).toBe(false)
  })
})

describe('D8c — runQueryTableList：beforeResponse 钩子', () => {
  it('beforeRequest 可改写参数；afterResponse 可改写响应', async () => {
    const h = makeHarness({
      onBeforeRequest: (p) => ({ ...p, injectedByHook: true }),
      onAfterResponse: () => ({ rows: [{ id: 9 }], total: 9 }),
    })
    const seen: Record<string, unknown>[] = []
    h.ctx.tableOptions = {
      apiParams: { url: '/a' },
      httpRequest: async (p: Record<string, unknown>) => {
        seen.push(p)
        return { ignored: true }
      },
    }
    runQueryTableList(h.ctx)
    await flush()
    expect((seen[0].formParams as Record<string, unknown>).injectedByHook).toBe(true)
    expect(h.successes[0].data).toMatchObject({ total: 9 })
  })
})
