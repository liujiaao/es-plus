/**
 * OrderOps 演示的本地内存后端（es-eui · Vue 2.6 映射版组合工作台专用，不连真实网络）。
 *
 * 与主站 / es-pc 的同名文件（mock-ops.ts / mock-ops.js）刻意保持同一份数据与
 * 同一套请求形状；差别只有语言（es-eui 无 TS loader，这里是纯 JS）：
 *   1. 把 `/api/demo/ops-orders` 的 GET（列表/筛选/分页）与 PUT（编辑）接到一份内存订单上；
 *      查询参数形状与 `es-table` 的 `httpRequest({ url, method, formParams })` 一致；
 *   2. 记录每一次请求，供「生成页」的宿主观测面板展示（生成页自身没开 debug）。
 *
 * 真实项目里把 `createOpsBackend()` 换成 axios / fetch 即可，片段与组合页一行都不用改。
 */

/** 六条种子订单：pending / processing / done 各两条；「云启」两条用于查询演示。 */
export const OPS_SEED = [
  { id: 1, orderNo: 'SO-2026-1001', customer: '杭州云启科技', amount: 12800, status: 'pending', owner: '张三' },
  { id: 2, orderNo: 'SO-2026-1002', customer: '上海沐石贸易', amount: 8600, status: 'processing', owner: '李四' },
  { id: 3, orderNo: 'SO-2026-1003', customer: '深圳恒佳电子', amount: 4300, status: 'done', owner: '王五' },
  { id: 4, orderNo: 'SO-2026-1004', customer: '杭州云启科技', amount: 19800, status: 'pending', owner: '赵六' },
  { id: 5, orderNo: 'SO-2026-1005', customer: '成都风行文化', amount: 5200, status: 'processing', owner: '张三' },
  { id: 6, orderNo: 'SO-2026-1006', customer: '北京启明医疗', amount: 24600, status: 'done', owner: '李四' }
]

/** 状态 → 中文标签（HostChart 的柱状图与 emit 载荷共用；顺序即图表柱序）。 */
export const OPS_STATUS_META = [
  { status: 'pending', label: '待处理' },
  { status: 'processing', label: '处理中' },
  { status: 'done', label: '已完成' }
]

function queryText(parts) {
  return Object.entries(parts)
    .filter(([, v]) => v !== '' && v !== undefined && v !== null)
    .map(([k, v]) => `${k}=${v}`)
    .join('&')
}

/**
 * 创建一份内存后端。
 * @param {{ delay?: number, onRequest?: (entry: { method: string, url: string, query: string, data?: Record<string, unknown> }) => void }} [options]
 */
export function createOpsBackend(options = {}) {
  const delay = options.delay ?? 90
  let orders = OPS_SEED.map((o) => ({ ...o }))
  const requests = []

  const record = (entry) => {
    requests.push(entry)
    if (typeof options.onRequest === 'function') options.onRequest(entry)
  }

  const httpRequest = (params = {}) => {
    const url = String(params.url ?? '')
    const method = String(params.method ?? 'GET').toUpperCase()
    const formParams = params.formParams ?? {}
    const data = params.data ?? {}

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
          pageSize: formParams.pageSize
        })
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
      const next = { ...orders[index], ...data, id }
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
    snapshot: () => orders.map((o) => ({ ...o }))
  }
}

/** 把一条请求格式化成调试面板的一行文本。 */
export function formatRequest(entry) {
  const query = entry.query ? `?${entry.query}` : ''
  const body = entry.data ? ` ${JSON.stringify(entry.data)}` : ''
  return `${entry.method} ${entry.url}${query}${body}`
}

// ── 全局 httpRequest 的「请求栈」──────────────────────────────────────────
// 演示组件在 created 里写全局 httpRequest，销毁时恢复。此前 es-pc 用「prevRequest + 当前是否还是我」：
// 生成页/手写页同时挂载（或先后挂载）时，先卸载的看到当前是别人就不恢复，后卸载的把全局恢复成
// 已卸载组件的 mock → 离开 /demos/composition 后别的页会打到 OrderOps mock。
// 改用栈：每个 mock 入栈/出栈，全局始终指向栈顶，栈空才恢复基线。
// 本页在 created() 装、beforeDestroy() 恢复，且恢复是幂等的（离开路由后绝不留痕）。
let requestStack = []
let baselineRequest = null

/**
 * 安装一个 mock httpRequest；返回幂等的卸载函数。可多个组件嵌套/并行挂载，卸载顺序任意。
 * get 仅用于取基线（首次安装时）；set 把栈顶接到全局配置。
 *
 * @param {(params: Record<string, any>) => Promise<unknown>} request
 * @param {() => ((params: Record<string, any>) => Promise<unknown>) | undefined} get
 * @param {(fn: (params: Record<string, any>) => Promise<unknown>) => void} set
 * @returns {() => void}
 */
export function installMockRequest(request, get, set) {
  if (requestStack.length === 0) baselineRequest = get() || null
  requestStack.push(request)
  set((params) => {
    const top = requestStack[requestStack.length - 1]
    return top
      ? top(params)
      : baselineRequest
        ? baselineRequest(params)
        : Promise.reject(new Error('[es-plus demo] 没有可用的 httpRequest'))
  })
  let restored = false
  return () => {
    if (restored) return
    restored = true
    const idx = requestStack.indexOf(request)
    if (idx >= 0) requestStack.splice(idx, 1)
    if (requestStack.length > 0) {
      set((params) => requestStack[requestStack.length - 1](params))
    } else {
      const base = baselineRequest
      baselineRequest = null
      if (base) set(base)
    }
  }
}

/** 仅测试/排障用：当前栈深度（正常离开页面后应为 0）。 */
export function mockRequestStackDepth() {
  return requestStack.length
}
