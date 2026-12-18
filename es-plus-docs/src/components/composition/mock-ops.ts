/**
 * OrderOps 演示的本地内存后端（演示专用，不连真实网络）。
 *
 * 两件事：
 *   1. 把 `/api/demo/ops-orders` 的 GET（列表/筛选/分页）与 PUT（编辑）接到一份内存订单上；
 *      查询参数形状与 `es-table` 的 `httpRequest({ url, method, formParams })` 一致；
 *   2. 记录每一次请求，供「生成页」的宿主观测面板展示（生成页自身没开 debug）。
 *
 * 真实项目里把 `createOpsBackend()` 换成 axios / fetch 即可，片段与组合页一行都不用改。
 */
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

export interface OpsBackend {
  httpRequest: (params: Record<string, any>) => Promise<unknown>
  requests: OpsRequestEntry[]
  reset: () => void
  snapshot: () => OpsOrder[]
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

function queryText(parts: Record<string, unknown>): string {
  return Object.entries(parts)
    .filter(([, v]) => v !== '' && v !== undefined && v !== null)
    .map(([k, v]) => `${k}=${v}`)
    .join('&')
}

export function createOpsBackend(options: { delay?: number; onRequest?: (entry: OpsRequestEntry) => void } = {}): OpsBackend {
  const delay = options.delay ?? 90
  let orders = OPS_SEED.map((o) => ({ ...o }))
  const requests: OpsRequestEntry[] = []

  const record = (entry: OpsRequestEntry) => {
    requests.push(entry)
    options.onRequest?.(entry)
  }

  const httpRequest = (params: Record<string, any> = {}): Promise<unknown> => {
    const url = String(params.url ?? '')
    const method = String(params.method ?? 'GET').toUpperCase()
    const formParams = (params.formParams ?? {}) as Record<string, any>
    const data = (params.data ?? {}) as Record<string, any>

    if (url !== '/api/demo/ops-orders' && !/^\/api\/demo\/ops-orders\/\d+$/.test(url)) {
      return Promise.reject(new Error(`[OrderOps mock] 只实现 /api/demo/ops-orders，收到 ${method} ${url}`))
    }

    // 列表：筛选（keyword / status）→ 分页
    if (method === 'GET') {
      const pageIndex = Math.max(1, Number(formParams.pageIndex) || 1)
      const pageSize = Math.max(1, Number(formParams.pageSize) || 10)
      const keyword = String(formParams.keyword ?? '').trim().toLowerCase()
      const status = formParams.status
      const rows = orders.filter((o) => {
        if (keyword && !`${o.orderNo}${o.customer}${o.owner}`.toLowerCase().includes(keyword)) return false
        if (status !== '' && status !== undefined && status !== null && o.status !== String(status)) return false
        return true
      })
      const page = rows.slice((pageIndex - 1) * pageSize, pageIndex * pageSize)
      record({
        method,
        url,
        query: queryText({
          keyword: formParams.keyword,
          status: formParams.status,
          pageIndex: formParams.pageIndex,
          pageSize: formParams.pageSize,
        }),
      })
      return new Promise((resolve) => {
        setTimeout(() => resolve({ data: page, total: rows.length, pageIndex, pageSize }), delay)
      })
    }

    // 编辑：PUT /api/demo/ops-orders/:id（生成的弹窗片段走这条）
    if (method === 'PUT') {
      const id = Number((/\/api\/demo\/ops-orders\/(\d+)$/.exec(url) ?? [])[1])
      const index = orders.findIndex((o) => o.id === id)
      if (index < 0) return Promise.reject(new Error(`[OrderOps mock] 订单 ${id} 不存在`))
      const next: OpsOrder = { ...orders[index], ...data, id } as OpsOrder
      orders = orders.map((o, i) => (i === index ? next : o))
      record({ method, url, query: '', data: { ...data } })
      return new Promise((resolve) => setTimeout(() => resolve({ code: 0, data: next }), delay))
    }

    return Promise.reject(new Error(`[OrderOps mock] 未实现 ${method} ${url}`))
  }

  return {
    httpRequest,
    requests,
    reset: () => {
      orders = OPS_SEED.map((o) => ({ ...o }))
      requests.length = 0
    },
    snapshot: () => orders.map((o) => ({ ...o })),
  }
}

/** 把一条请求格式化成调试面板的一行文本。 */
export function formatRequest(entry: OpsRequestEntry): string {
  const query = entry.query ? `?${entry.query}` : ''
  const body = entry.data ? ` ${JSON.stringify(entry.data)}` : ''
  return `${entry.method} ${entry.url}${query}${body}`
}

// ── 全局 httpRequest 的「请求栈」──────────────────────────────────────────
// 演示组件在 setup 里写全局 httpRequest，卸载时恢复。此前用「prevRequest + 当前是否还是我」：
// 生成页/手写页同时挂载（或先后挂载）时，先卸载的看到当前是别人就不恢复，后卸载的把全局恢复成
// 已卸载组件的 mock → 离开 /demos/composition 后别的页（如 /fragment-dashboard）会打到 OrderOps mock
//（audit-main M-01：0 行 + pageerror）。改用栈：每个 mock 入栈/出栈，全局始终指向栈顶，栈空才恢复基线。
type MockRequestFn = (params: Record<string, any>) => Promise<unknown>

const requestStack: MockRequestFn[] = []
let baselineRequest: MockRequestFn | null = null

/**
 * 安装一个 mock httpRequest；返回幂等的卸载函数。可多个组件嵌套/并行挂载，卸载顺序任意。
 * get 仅用于取基线（首次安装时）；set 把栈顶接到全局配置。
 */
export function installMockRequest(
  request: MockRequestFn,
  get: () => MockRequestFn,
  set: (fn: MockRequestFn) => void,
): () => void {
  if (requestStack.length === 0) baselineRequest = get()
  requestStack.push(request)
  set((params: Record<string, any>) => {
    const top = requestStack[requestStack.length - 1]
    return top ? top(params) : baselineRequest ? baselineRequest(params) : Promise.reject(new Error('[es-plus demo] 没有可用的 httpRequest'))
  })
  let restored = false
  return () => {
    if (restored) return
    restored = true
    const idx = requestStack.indexOf(request)
    if (idx >= 0) requestStack.splice(idx, 1)
    if (requestStack.length > 0) {
      set((params: Record<string, any>) => requestStack[requestStack.length - 1](params))
    } else {
      const base = baselineRequest
      baselineRequest = null
      if (base) set(base)
    }
  }
}
