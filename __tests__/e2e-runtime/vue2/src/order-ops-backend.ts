/**
 * OrderOps 生成组合页 fixture 的内存后端 + 全局 `httpRequest` 请求栈。
 *
 * 两件事：
 *   1. 把 `/api/demo/ops-orders` 的 GET（列表/筛选/分页）与 PUT（编辑）接到一份内存订单上；
 *      查询参数形状与 `es-table` 的 `httpRequest({ url, method, formParams })` 一致
 *      （`runQueryTableList` 把 `{keyword, status, pageIndex, pageSize}` 同时放进
 *      `formParams` 与请求顶层，这里两者都读）。
 *   2. 维护一个**请求栈**：宿主组件挂载时 push 自己的 mock，卸载时 pop；全局
 *      `httpRequest` 始终指向栈顶，栈空才回落到基线（记录 `fallbackCalls` 并明确拒绝）。
 *      这样「卸载生成页 → 全局请求恢复」可以被真实断言，而不是靠 mock 泄漏。
 *
 * 与 es-pc 的 `mock-ops.ts` 同构（给浏览器演示用）；这里额外把请求日志/计数挂到
 * `window.__orderOpsHost`，供 Playwright 断言「真的发了 GET / PUT / 真的刷新了」。
 */
import { httpRequest as globalHttpRequest } from '@es-plus/vue2'

export type OpsStatus = 'pending' | 'processing' | 'done'

export interface OpsOrder {
  id: number
  orderNo: string
  customer: string
  amount: number
  status: OpsStatus
  owner: string
}

export interface OpsRequestEntry {
  method: string
  url: string
  query: string
  /** PUT 的请求体（仅写请求有） */
  data?: Record<string, unknown>
}

export interface OpsState {
  /** 请求栈深度：1 = 生成页 mock 在栈顶；0 = 已回落到基线。 */
  stackDepth: number
  /** 基线被调用的次数（栈空时的请求）。 */
  fallbackCalls: number
  listCalls: number
  updateCalls: number
  requests: OpsRequestEntry[]
}

export interface OpsProbeResult {
  ok: boolean
  /** 'mock' = 当前有活动 mock；'baseline' = 栈空、走到基线。 */
  via: 'mock' | 'baseline'
  error?: string
}

/** 六条种子订单：pending / processing / done 各两条；「云启」两条用于查询演示。 */
export const OPS_SEED: OpsOrder[] = [
  { id: 1, orderNo: 'SO-2026-1001', customer: '杭州云启科技', amount: 12800, status: 'pending', owner: '张三' },
  { id: 2, orderNo: 'SO-2026-1002', customer: '上海沐石贸易', amount: 8600, status: 'processing', owner: '李四' },
  { id: 3, orderNo: 'SO-2026-1003', customer: '深圳恒佳电子', amount: 4300, status: 'done', owner: '王五' },
  { id: 4, orderNo: 'SO-2026-1004', customer: '杭州云启科技', amount: 19800, status: 'pending', owner: '赵六' },
  { id: 5, orderNo: 'SO-2026-1005', customer: '成都风行文化', amount: 5200, status: 'processing', owner: '张三' },
  { id: 6, orderNo: 'SO-2026-1006', customer: '北京启明医疗', amount: 24600, status: 'done', owner: '李四' },
]

const MOCK_DELAY = 40

function queryText(parts: Record<string, unknown>): string {
  return Object.entries(parts)
    .filter(([, v]) => v !== '' && v !== undefined && v !== null)
    .map(([k, v]) => `${k}=${v}`)
    .join('&')
}

type MockRequestFn = (params: Record<string, any>) => Promise<unknown>

const state: OpsState = { stackDepth: 0, fallbackCalls: 0, listCalls: 0, updateCalls: 0, requests: [] }
const stack: MockRequestFn[] = []
const listeners = new Set<() => void>()
let orders: OpsOrder[] = OPS_SEED.map((o) => ({ ...o }))

function notify(): void {
  for (const fn of [...listeners]) {
    try {
      fn()
    } catch {
      // 观测面板回调异常不得影响请求栈本身。
    }
  }
}

function record(entry: OpsRequestEntry): void {
  state.requests.push(entry)
  notify()
}

/**
 * 基线：没有活动 mock 时全局 `httpRequest` 落到这里。
 * 明确拒绝（而不是静默返回空数据），这样「请求栈泄漏/未恢复」会以可见错误暴露。
 */
function baseline(params: Record<string, any>): Promise<unknown> {
  const url = String(params?.url ?? '')
  state.fallbackCalls += 1
  notify()
  return Promise.reject(
    new Error(`[order-ops-fixture] 请求栈为空：没有活动的 OrderOps mock（基线收到 ${String(params?.method ?? 'GET')} ${url}）`)
  )
}

/** 装进 `Vue.use(ESPlus, { httpRequest })` 的分发器：栈顶优先，栈空回落基线。 */
export function dispatchHttpRequest(params: Record<string, any>): Promise<unknown> {
  const top = stack[stack.length - 1]
  return top ? top(params) : baseline(params)
}

function handleRequest(params: Record<string, any>): Promise<unknown> {
  const url = String(params.url ?? '')
  const method = String(params.method ?? 'GET').toUpperCase()
  const formParams = (params.formParams ?? {}) as Record<string, any>
  const data = (params.data ?? {}) as Record<string, any>

  if (url !== '/api/demo/ops-orders' && !/^\/api\/demo\/ops-orders\/\d+$/.test(url)) {
    record({ method, url, query: '' })
    return Promise.reject(new Error(`[order-ops-fixture] 只实现 /api/demo/ops-orders，收到 ${method} ${url}`))
  }

  // 列表：筛选（keyword / status）→ 分页。查询参数在 formParams 与顶层都出现，读合并结果。
  if (method === 'GET') {
    const merged = { ...params, ...formParams }
    const pageIndex = Math.max(1, Number(merged.pageIndex) || 1)
    const pageSize = Math.max(1, Number(merged.pageSize) || 10)
    const keyword = String(merged.keyword ?? '').trim().toLowerCase()
    const status = merged.status
    const rows = orders.filter((o) => {
      if (keyword && !`${o.orderNo}${o.customer}${o.owner}`.toLowerCase().includes(keyword)) return false
      if (status !== '' && status !== undefined && status !== null && o.status !== String(status)) return false
      return true
    })
    const page = rows.slice((pageIndex - 1) * pageSize, pageIndex * pageSize)
    state.listCalls += 1
    record({
      method,
      url,
      query: queryText({
        keyword: merged.keyword,
        status: merged.status,
        pageIndex: merged.pageIndex,
        pageSize: merged.pageSize,
      }),
    })
    return new Promise((resolve) => {
      setTimeout(() => resolve({ data: page, total: rows.length, pageIndex, pageSize }), MOCK_DELAY)
    })
  }

  // 编辑：PUT /api/demo/ops-orders/:id（生成的弹窗片段走这条）
  if (method === 'PUT') {
    const id = Number((/\/api\/demo\/ops-orders\/(\d+)$/.exec(url) ?? [])[1])
    const index = orders.findIndex((o) => o.id === id)
    if (index < 0) {
      record({ method, url, query: '', data: { ...data } })
      return Promise.reject(new Error(`[order-ops-fixture] 订单 ${id} 不存在`))
    }
    const next: OpsOrder = { ...orders[index], ...data, id } as OpsOrder
    orders = orders.map((o, i) => (i === index ? next : o))
    state.updateCalls += 1
    record({ method, url, query: '', data: { ...data } })
    return new Promise((resolve) => setTimeout(() => resolve({ code: 0, data: next }), MOCK_DELAY))
  }

  record({ method, url, query: '', data: { ...data } })
  return Promise.reject(new Error(`[order-ops-fixture] 未实现 ${method} ${url}`))
}

/** 宿主组件挂载时调用：把 OrderOps mock 压栈；返回的卸载函数出栈（幂等）。 */
export function installOrderOpsMock(): () => void {
  stack.push(handleRequest)
  state.stackDepth = stack.length
  notify()
  let restored = false
  return () => {
    if (restored) return
    restored = true
    const idx = stack.indexOf(handleRequest)
    if (idx >= 0) stack.splice(idx, 1)
    state.stackDepth = stack.length
    notify()
  }
}

/**
 * 探测全局 `httpRequest` 当前落到哪：走真实的命名导出（读全局配置），
 * 而不是直接调 mock —— 这样「卸载后是否真的恢复」由真实路径回答。
 */
export async function probeGlobalHttpRequest(): Promise<OpsProbeResult> {
  try {
    await globalHttpRequest({ url: '/api/demo/ops-orders', method: 'GET', formParams: { pageIndex: 1, pageSize: 10 } })
    return { ok: true, via: 'mock' }
  } catch (err) {
    return { ok: false, via: 'baseline', error: err instanceof Error ? err.message : String(err) }
  }
}

export interface OrderOpsHost {
  state: OpsState
  subscribe: (fn: () => void) => () => void
  installMock: () => () => void
  probe: () => Promise<OpsProbeResult>
  snapshot: () => OpsOrder[]
  reset: () => void
}

const host: OrderOpsHost = {
  state,
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
  installMock: installOrderOpsMock,
  probe: probeGlobalHttpRequest,
  snapshot: () => orders.map((o) => ({ ...o })),
  reset() {
    orders = OPS_SEED.map((o) => ({ ...o }))
    state.fallbackCalls = 0
    state.listCalls = 0
    state.updateCalls = 0
    state.requests.length = 0
    notify()
  },
}

export default host
