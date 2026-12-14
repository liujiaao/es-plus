/**
 * 表单 / 表格请求逻辑（框架无关纯函数）
 *
 * 处理三件事：
 *   1. 把组件配置（apiParams + httpRequest）拼装成统一的请求 payload
 *   2. 把后端响应映射到组件内部约定字段（total / pageSize / current / listData）
 *   3. 批量并发拉取多个表单字段的远端选项数据
 *
 * 提取自 packages/vue3/src/composables/use-form-request.ts (1.3.5)，
 * 移除 vue 的 nextTick / toRaw / unref 依赖：
 *   - nextTick：仅用于让初始化时机 fall behind reactive flush，渲染层可在自己的
 *     微任务里再包一层（例如 Vue 3 nextTick / Vue 2 Vue.nextTick）。core 不感知。
 *   - toRaw / unref：core 接收的已经是普通对象，调用方在传入前自行 unwrap。
 */

import { isObject, findValueByKey, wrapPromise } from './shared.js'
import type { ApiParams, FormItemOption, ModelData, ListenToCallBack } from './types.js'
import { getCallback } from './compat.js'
// D8 第三批：请求漏斗在 core 里合并排序参数（与三端原实现同一函数，行为不变）。
import { buildSortParams, type TableSortState } from './table-sort.js'
import { resolveHttpRequest } from './config.js'

/**
 * 单次请求配置 —— 由调用方传入，描述本次请求要怎么发
 */
export interface RequestConfig {
  /** 该字段/组件级 httpRequest，未配则降级到 global */
  httpRequest?: (params: Record<string, unknown>) => Promise<unknown>
  /** 字段级 apiParams */
  apiParams?: ApiParams
  /** 成功回调 */
  success?: (res: Record<string, unknown>) => void
  /** 失败回调 */
  fail?: (err: unknown) => void
  /** 允许携带其它扩展字段透传给请求方法 */
  [key: string]: unknown
}

/**
 * 后端响应字段映射的内部 shape
 * 与 ConfigTableOut 不同，这里使用 listData 这个内部约定 key
 * （ConfigTableOut.tableData 在更早的版本里叫 listData）
 */
export interface ConfigFormFieldOut {
  total: string
  pageSize: string
  current: string
  listData: string
}

/**
 * 默认字段映射（与 1.3.5 保持一致）
 */
export const DEFAULT_CONFIG_FORM_FIELD_OUT: ConfigFormFieldOut = {
  total: 'records',
  pageSize: 'pageSize',
  current: 'pageNo',
  listData: 'rows',
}

// ─── 两套字段映射的键集（D8：它们**不是**同一套，别混用）───────────────
//
// · `ConfigFormFieldOut`（内部约定）：total / pageSize / current / **listData**
//   由 `configFormField()` 产出，喂给 `formatConfigOut(keyList)` 解析响应。
// · `ConfigTableOut`（用户面）：total / pageSize / current / **tableData**
//   宿主写在 `tableOptions.configTableOut` 里，指向**后端响应**的字段名。
//
// 历史坑：`ConfigTableOut.tableData` 在更早的版本里叫 `listData`，两套键因此长得很像。
// 混用的后果不是报错而是**静默回落到默认映射** —— 宿主配了映射却像没配。
/** 内部约定的 4 个键（`ConfigFormFieldOut`）。 */
export const CONFIG_FORM_FIELD_KEYS = ['total', 'pageSize', 'current', 'listData'] as const
/** 用户面的 4 个键（`ConfigTableOut`）。 */
export const CONFIG_TABLE_OUT_KEYS = ['total', 'pageSize', 'current', 'tableData'] as const

/**
 * 一个字段映射对象是否**完整**：4 个键全部存在，且每个值都是非空字符串。
 *
 * 为什么必须「齐全」：调用点的语义是「够完整就原样采用，否则回落到默认映射」。
 * 只判「对象里的键都在白名单」会放过**部分映射**（例如漏了 tableData），
 * 它被原样采用后 `tableData` 为 undefined → 表格静默空表。三端各写一份时就是这么错的。
 */
/**
 * 两套判据的**语义刻意不同**，收敛时按各自历史行为保真 —— 它们回答的不是同一个问题：
 *
 * · 内部 `configFormOut`（`listData`）：**必须齐全**。它被原样当作 fieldOutput 使用，
 *   少一个键就会留下 undefined 的取值路径。
 * · 用户面 `configTableOut`（`tableData`）：**部分映射是合法契约**。宿主只需映射与默认
 *   不同的字段 —— 官方 golden 用例 `31-inventory-response-map` 就只给了
 *   `{ tableData: 'list', total: 'totalCount' }`，消费侧（`formatConfigOut` 的调用点）
 *   逐键遍历、只映射出现的键。要求齐全会让这份配置整体回落默认映射 → **空表**。
 *
 * 这里的 `keys` 同时是「允许的键集」：出现白名单外的键视为配错（拼写错误会让映射
 * 静默失效），与三端旧实现一致。
 */
function isCompleteMapping(obj: unknown, keys: readonly string[]): boolean {
  if (!isObject(obj)) return false
  const record = obj as Record<string, unknown>
  // 注意：空对象也算「通过」会让「配了一个空映射」被原样采用、什么都不映射 →
  // 静默失效。调用点之一（fieldOutput 那支）没有额外的非空守卫，故判据自己兜住。
  const entries = Object.keys(record)
  if (!entries.length) return false
  return entries.every((k) => keys.includes(k) && typeof record[k] === 'string' && (record[k] as string).length > 0)
}

/**
 * 用户面 `configTableOut` 的判据：允许**部分映射**（只映射与默认不同的字段）。
 */
function isPartialMapping(obj: unknown, keys: readonly string[]): boolean {
  return isCompleteMapping(obj, keys)
}

/**
 * 校验 `configFormOut` 是否所有 key 都齐全且都是非空字符串（**内部约定**，含 `listData`）。
 */
export function checkQueryFields(obj: unknown): boolean {
  if (!isObject(obj)) return false
  // 内部约定：4 个键必须**全部存在**且都是非空字符串（与收敛前的 core 行为逐字一致）。
  return CONFIG_FORM_FIELD_KEYS.every((key) => {
    const v = (obj as Record<string, unknown>)[key]
    return typeof v === 'string' && v.length > 0
  })
}

/**
 * 校验 `tableOptions.configTableOut` 是否完整（**用户面**，含 `tableData`）。
 *
 * D8：三端此前各有一份本地实现，判据写成「对象里的键都在白名单」——**不要求键齐全**，
 * 于是 `{total,pageSize,current}`（漏 tableData）被判为完整并原样采用，表格静默空表。
 * 收敛到这里之后三端共用同一条判据。
 */
export function checkConfigTableOut(obj: unknown): boolean {
  return isPartialMapping(obj, CONFIG_TABLE_OUT_KEYS)
}

/**
 * 用户面字段映射的**纯**提取结果（D8 第二批）。
 *
 * 三端此前各写了一份 `formatConfigOut`，而它不是纯函数 —— 直接往组件 ref
 * （`tableData` / `paginationConfig` / `showPagination`）里写。所以「core 版可复用」
 * 这件事在它身上不成立：core 的 `formatConfigOut` 走的是**内部** `listData` 约定，
 * 且返回映射结果、不碰渲染层。
 *
 * 这里把**可共用的那半**（按用户映射从响应里取值）抽出来，三端只留「把结果落到自己的
 * ref」这一薄层 —— 那一层本来就无法共用（vue3/vue2 可直接赋值 `showPagination`，
 * antdv 的 `showPagination` 是只读 computed，必须由 total 推导）。
 */
export interface ConfigTableOutMapped {
  /** 命中 `tableData`（含「响应本身就是数组」的快路径）—— 调用方据此置 `hasRequested`。 */
  hasTableData: boolean
  /** 列表数据（仅在 `hasTableData` 为真时有意义）。 */
  tableData: unknown[]
  /** 只收**出现过**的分页字段，避免把没映射的键写成 0。 */
  pagination: { total?: number; pageSize?: number; current?: number }
  /** 是否出现 `total` —— 调用方据此「点亮分页器」（antdv 例外，见类型注释）。 */
  hasTotal: boolean
}

/**
 * 按用户面映射（`tableOptions.configTableOut`）从响应里取值。**纯函数**。
 *
 * 行为与三端原实现逐条对齐：
 * - 响应本身是数组且要 `tableData` → 整段作为列表，`total` 取长度（早先数组响应会得到空表）；
 * - 取值优先 `row[mapped]`，缺失时回落到 `findValueByKey` 深度查找；
 * - `tableData` 强制数组；其它字段数字直通，否则 `parseInt` 失败为 0。
 *
 * @param row API 响应原始数据
 * @param configTableOut 用户面映射（`{ tableData: 'list', total: 'totalCount' }`）
 * @param keyList 本次要提取的内部键（调用方传 `['total','tableData']`）
 */
export function mapConfigTableOut(
  row: Record<string, unknown> | unknown[],
  configTableOut: unknown,
  keyList: readonly string[],
): ConfigTableOutMapped {
  const out: ConfigTableOutMapped = { hasTableData: false, tableData: [], pagination: {}, hasTotal: false }

  if (Array.isArray(row)) {
    if (!keyList.includes('tableData')) return out
    out.hasTableData = true
    out.tableData = row
    if (keyList.includes('total')) {
      out.hasTotal = true
      out.pagination.total = row.length
    }
    return out
  }

  if (!isObject(configTableOut) || !Object.keys(configTableOut as Record<string, unknown>).length) {
    return out
  }

  for (const [key, mapped] of Object.entries(configTableOut as Record<string, unknown>)) {
    if (!keyList.includes(key)) continue
    const rowData =
      (row as Record<string, unknown>)[mapped as string] ?? findValueByKey(row as Record<string, unknown>, mapped as string)
    if (key === 'tableData') {
      out.hasTableData = true
      out.tableData = Array.isArray(rowData) ? (rowData as unknown[]) : []
    } else {
      const n = typeof rowData === 'number' ? rowData : parseInt(rowData as string, 10) || 0
      if (key === 'total') out.hasTotal = true
      if (key === 'total' || key === 'pageSize' || key === 'current') {
        out.pagination[key] = n
      }
    }
  }
  return out
}

/**
 * 从用户配置中解析最终生效的字段映射
 *
 * 优先级：组件 options.configFormOut > fieldFieldOutput 注入函数 > 默认值
 */
export function configFormField(
  options: Record<string, unknown> = {},
  fieldFieldOutput?: (defaults: ConfigFormFieldOut) => ConfigFormFieldOut
): ConfigFormFieldOut {
  if (
    isObject(options.configFormOut) &&
    Object.keys(options.configFormOut).length &&
    checkQueryFields(options.configFormOut)
  ) {
    return options.configFormOut as unknown as ConfigFormFieldOut
  }

  if (typeof fieldFieldOutput === 'function') {
    const configFields = fieldFieldOutput({ ...DEFAULT_CONFIG_FORM_FIELD_OUT })
    if (checkQueryFields(configFields)) {
      return configFields
    }
  }

  return { ...DEFAULT_CONFIG_FORM_FIELD_OUT }
}

/**
 * 把后端响应按字段映射规则提取出来
 *
 * 行为细节（1.3.5 对齐）：
 * - 若 keyList 含 'listData' 且 row 本身是数组 → 直接把 row 当作列表
 * - 否则按 configFieldOut 的 mapping 取值
 * - 取值优先 row[mapped]，再 fallback 到 findValueByKey 深度查找
 * - listData 强制转数组；其它字段强制转数字
 *
 * @param row API 响应原始数据
 * @param keyList 需要提取的内部 key 列表（'total' | 'pageSize' | 'current' | 'listData'）
 * @param options 字段配置（可能含 configFormOut）
 * @param fieldFieldOutput 字段映射注入函数
 */
export function formatConfigOut(
  row: Record<string, unknown> | unknown[],
  keyList: string[],
  options: Record<string, unknown> = {},
  fieldFieldOutput?: (defaults: ConfigFormFieldOut) => ConfigFormFieldOut
): Record<string, unknown> {
  const configFieldOut = configFormField(options, fieldFieldOutput)
  const configDataOption: Record<string, unknown> = {}

  // API 响应直接是数组的兼容路径
  if (keyList.includes('listData') && Array.isArray(row)) {
    configDataOption['listData'] = row
    return configDataOption
  }

  if (!isObject(row)) return configDataOption

  for (const [key, value] of Object.entries(configFieldOut)) {
    if (!keyList.includes(key)) continue

    const rowValue = (row as Record<string, unknown>)[value]
    const usedValue = rowValue !== undefined && rowValue !== null
      ? rowValue
      : findValueByKey(row as Record<string, unknown>, value)

    if (key === 'listData') {
      configDataOption[key] = Array.isArray(usedValue) ? usedValue : []
    } else {
      configDataOption[key] =
        typeof usedValue === 'number'
          ? usedValue
          : parseInt(usedValue as string, 10) || 0
    }
  }

  return configDataOption
}

/**
 * 表格请求漏斗的**运行上下文**（D8 第三批）。
 *
 * 三端此前各写一份 `queryTableListMethod`（92 / 101 / 86 行），算法完全一致：
 * 合并排序参数 → 抢占序号 → 校验 url → 拼 formParams → beforeRequest → 发请求 →
 * afterResponse → 归一空响应 → success/fail → finally 收起 loading。
 * 差异只有「怎么解包响应式值」。所以把**算法**收敛到 core，把解包交给调用方
 * （core 保持框架无关，不 import 任何 Vue API）。
 */
export interface QueryTableListRunnerContext {
  /** 调用方传入的查询参数（未合并排序） */
  params: Record<string, unknown>
  /** 表格选项（可传响应式代理；core 只做只读访问） */
  tableOptions: Record<string, any>
  /** 排序状态（由 core 的 `buildSortParams` 读取） */
  sortState: TableSortState | null | undefined
  /** `apiParams`，调用方已解包（`toRaw`/普通对象） */
  apiParams: Record<string, any>
  /** 表单 model（已解包）；无表单时为 null */
  formData: Record<string, unknown> | null
  /** 列表页自查的实体（无表单时的参数来源）；可为空 */
  listEntry: Record<string, unknown> | null
  /** 注入的 `$esPlusTable`（含 `httpRequest` / `$httpRequest`） */
  injected: Record<string, any>
  /** 全局配置（交给 `resolveHttpRequest` 解析顶层/`methods.$httpRequest`） */
  globalConfig: unknown
  /** `beforeRequest` 钩子（宿主可改写参数） */
  onBeforeRequest?: (payload: Record<string, unknown>) => unknown
  /** `afterResponse` 钩子（宿主可改写响应） */
  onAfterResponse?: (res: unknown) => unknown
  /** 抢占序号：同步自增，调用方按发起顺序确定「最新」 */
  nextTicket: () => number
  /** 该序号是否仍是最新 */
  isCurrentTicket: (ticket: number) => boolean
  /** 写加载态 */
  setLoading: (loading: boolean) => void
  success?: (data: Record<string, unknown>, isCurrent: boolean) => void
  fail?: (err: unknown, isCurrent: boolean) => void
}

/**
 * 调用 `tableOptions.listenToCallBack` 里登记的回调（D8 的同类副本收敛）。
 *
 * 三端此前各写一份 `getListenToCallBack`（vue3 9 行 / vue2 7 行 / antdv 7 行），
 * 逻辑逐字相同：取配置、按事件名解析出函数、是函数就调用。差异只有缩进 ——
 * 这种副本的代价是「改一处忘两端」，而不是行数。
 *
 * **形态**：`listenToCallBack` 是「事件名 → 函数」的映射（含旧名别名，由 `getCallback`
 * 解析：`beforeRequest`/`brcb`、`afterResponse`/`qrcb`、`responseTransform`/`crtn`）。
 * 注意它**不是**「单个函数对全部事件生效」 —— 传裸函数时 `getCallback` 取不到任何键，
 * 调用会被静默跳过（这是既有约定，不是本函数的取舍）。
 *
 * 本函数只补两条：没配置 → `undefined`；解析结果不是函数 → `undefined`。
 *
 * @param listenToCallBack `tableOptions.listenToCallBack` 的原始值（可能是 undefined）
 * @param eventName 事件名（如 `'beforeRequest'` / `'afterResponse'`）
 * @param params 透传给宿主回调的参数
 * @returns 宿主回调的返回值；没有回调/不是函数时返回 undefined
 */
export function invokeListenToCallBack(
  listenToCallBack: unknown,
  eventName: string,
  params: unknown,
): unknown {
  if (!listenToCallBack) return undefined
  const fn = getCallback(listenToCallBack as Parameters<typeof getCallback>[0], eventName)
  return typeof fn === 'function' ? fn(params) : undefined
}

/**
 * 执行一次表格列表请求（三端唯一的请求漏斗）。
 *
 * 关键行为（逐条对齐三端原实现，改动这里会同时影响三端）：
 *
 * 1. **排序参数在漏斗内合并** —— 首屏 / 翻页 / 边界回退 / 表头重取四个构造点因此行为一致。
 * 2. **序号淘汰**：每次调用同步自增序号，只有最新序号的响应被采纳；被淘汰的请求
 *    **不得**收起 loading（否则会清掉仍在途的最新请求的加载态）。
 * 3. **同步配置错误**（缺 url / 缺 request 函数）按 `isCurrent = true` 抛给 `fail` ——
 *    它不是「被淘汰」，宿主必须看见；并且此时已抢占最新序号，需顺手收起 loading。
 * 4. **空/非对象响应归一为 `{}`** 后仍调用 `success`：`httpRequestInstance` 的 Promise
 *    只在 success/fail 里 settle，漏掉会让表格加载永久挂起。代价是 204 被视为空列表。
 */
export function runQueryTableList(ctx: QueryTableListRunnerContext): void {
  const { params, tableOptions, success, fail } = ctx
  const requestParams = { ...params, ...buildSortParams(tableOptions, ctx.sortState) }
  const ticket = ctx.nextTicket()
  const apiParams = (ctx.apiParams || {}) as Record<string, any>
  const url = tableOptions?.actionUrl || apiParams.url || ''

  const clearLoadingIfCurrent = () => {
    if (ctx.isCurrentTicket(ticket)) ctx.setLoading(false)
  }
  const failIfCurrent = (err: unknown) => {
    clearLoadingIfCurrent()
    if (typeof fail === 'function') fail(err, true)
  }

  // 无 url/apiParams 但配置了直接 httpRequest 时仍可发请求（url 由调用方自处理）。
  if ((!url || !Object.keys(apiParams).length) && !tableOptions?.httpRequest) {
    failIfCurrent(new Error('no url/apiParams configured'))
    return
  }

  const formData = ctx.formData ?? ctx.listEntry ?? {}
  const modelParams = (apiParams.model || {}) as Record<string, unknown>
  const merged = { ...formData, ...requestParams, ...modelParams }
  const hooked = typeof ctx.onBeforeRequest === 'function' ? ctx.onBeforeRequest(merged) : merged
  const finalParams = isObject(hooked) ? hooked : { ...formData, ...modelParams, ...requestParams }

  const requestOption: Record<string, unknown> = { ...((apiParams.options || {}) as Record<string, unknown>) }
  if (apiParams.method) requestOption.method = apiParams.method

  const requestHandler = async (requestFn: Function) => {
    // 不用 loading 当互斥锁：并发请求各持序号，由序号决定谁的结果生效。
    ctx.setLoading(true)
    let isCurrent = false
    try {
      const res = await requestFn({
        url,
        formParams: finalParams,
        headers: apiParams.headers || {},
        ...requestOption,
        ...requestParams,
      })
      isCurrent = ctx.isCurrentTicket(ticket)
      const hookedRes = typeof ctx.onAfterResponse === 'function' ? ctx.onAfterResponse(res) : res
      const responseData = hookedRes || res
      if (typeof success === 'function') {
        const normalized =
          responseData && (isObject(responseData) || Array.isArray(responseData)) ? responseData : {}
        success(normalized as Record<string, unknown>, isCurrent)
      }
    } catch (e) {
      isCurrent = ctx.isCurrentTicket(ticket)
      if (typeof fail === 'function') fail(e, isCurrent)
    } finally {
      if (ctx.isCurrentTicket(ticket)) ctx.setLoading(false)
    }
  }

  const configured = tableOptions?.httpRequest
  if (configured) {
    requestHandler(configured as Function)
    return
  }

  // 回落顺序：注入的 `$esPlusTable.httpRequest`（更具体）→ 注入的 `$httpRequest`
  // → core 的全局解析（认顶层 `httpRequest` 与 `EsTable.methods.$httpRequest`）。
  const injected = (ctx.injected || {}) as Record<string, unknown>
  const resolved =
    (injected.httpRequest as Function | undefined) ||
    (injected.$httpRequest as Function | undefined) ||
    (resolveHttpRequest(ctx.globalConfig as never) as Function | null) ||
    undefined
  if (resolved) {
    requestHandler(resolved)
    return
  }
  failIfCurrent(new Error('no httpRequest configured'))
}

/**
 * 把 ApiParams + 用户 model + 全局 httpRequest 拼装成请求 payload 并发送
 *
 * 注意：
 * - 调用方应已对 model/options 做过 toRaw/unref，core 不感知响应式
 * - success/fail 是同步回调，core 不会链式 then 它们的返回值
 *
 * @param params 表单 model 参数
 * @param options 字段级 RequestConfig
 * @param httpRequestGlobal 全局 httpRequest
 */
export function queryTableListMethod(
  params: Record<string, unknown>,
  options: RequestConfig = {},
  httpRequestGlobal?: (params: Record<string, unknown>) => Promise<unknown>
): void {
  if (!isObject(options.apiParams)) return
  if (!Object.keys(options.apiParams).length) return
  if (!options.apiParams.url) return

  const initFormParams = { ...params, ...((options.apiParams.model as Record<string, unknown>) || {}) }
  const requestOption: Record<string, unknown> = { ...((options.apiParams.options as Record<string, unknown>) || {}) }
  if (options.apiParams.method) {
    requestOption.method = options.apiParams.method
  }

  const requestPayload: Record<string, unknown> = {
    url: options.apiParams.url,
    headers: { ...(options.apiParams.headers || {}) },
    formParams: initFormParams,
    ...requestOption,
  }

  const requestFn = options.httpRequest || httpRequestGlobal
  if (!requestFn) {
    // 不再静默 return。此前这里直接返回，而调用方（httpRequestFormInstance 的
    // `new Promise`）既拿不到 success 也拿不到 fail —— Promise **永不 settle**，
    // 远端下拉选项整体挂起且没有任何报错。这是 :190-191 已经修过一次的同一个洞
    // （那次修的是「非对象响应不调 success」），只是漏在更早的这个 return 上。
    //
    // 走 options.fail 而不是抛错：真实调用方（三端 EsTable 的翻页/查询）都传了 fail，
    // 并统一接到 surfaceRequestError → requestError + emit('request-error')，
    // 于是「忘记配置 httpRequest」会显示为该有的失败反馈，而不是空表格或整页崩。
    // 措辞与 config.ts 的 httpRequest 保持一致。
    const err = new Error(
      '[es-plus] 未配置 httpRequest：字段级 options.httpRequest 与全局 httpRequest 均为空。\n' +
        '请在应用入口配置全局请求函数，例如：\n' +
        '  app.use(EsPlus, { httpRequest: (params) => axios(params) })\n' +
        '  // 或（兼容旧约定）app.use(EsPlus, { EsTable: { methods: { $httpRequest } } })'
    )
    if (typeof options.fail === 'function') {
      options.fail(err)
    } else {
      // 连 fail 都没给：无处投递，就只能抛 —— 静默吞掉正是本缺陷本身。
      throw err
    }
    return
  }

  requestFn(requestPayload)
    .then((res) => {
      if (typeof options.success !== 'function') return
      // 非对象/数组的响应（204 空响应、拦截器 return undefined、原始值等）归一为空对象后
      // 仍调用 success —— 否则 httpRequestFormInstance 这类 Promise 化封装既收不到 success
      // 也收不到 fail，Promise 永不 settle，远端下拉选项会整体挂起（无报错）。
      const normalized = res && (isObject(res) || Array.isArray(res)) ? res : {}
      options.success(normalized as Record<string, unknown>)
    })
    .catch((e) => {
      if (typeof options.fail === 'function') {
        options.fail(e)
      }
    })
}

/**
 * 单字段远端拉取并解析（Promise 化）
 *
 * 与原 es-eui httpRquestFormInstace 行为对齐：
 *   - resolve 的 data 字段是 `res?.data`（已从外层响应中"剥一层"），不是原始响应。
 *   - 这样下游 crtn / 默认 fallback 拿到的就是真正的列表数组，无需再二次解包。
 *   - 如果 res 本身就是数组（无 .data 包裹），data 会是 undefined；
 *     此时 configRows.listData 会兜住（formatConfigOut 已处理数组直传路径）。
 *
 * @param model 表单参数
 * @param options 字段级 RequestConfig
 * @param rows 字段配置（apiParams 来源）
 * @param httpRequestGlobal 全局 httpRequest
 * @param fieldFieldOutput 字段映射注入
 */
export function httpRequestFormInstance(
  model: Record<string, unknown>,
  options: RequestConfig,
  rows: FormItemOption,
  httpRequestGlobal?: (params: Record<string, unknown>) => Promise<unknown>,
  fieldFieldOutput?: (defaults: ConfigFormFieldOut) => ConfigFormFieldOut
): Promise<{ data: unknown; configRows: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    queryTableListMethod(
      { pageIndex: 1, pageSize: 1000, ...(model || {}) },
      {
        ...(options || {}),
        success: (res) => {
          const configRows = formatConfigOut(
            res as Record<string, unknown>,
            ['total', 'listData'],
            rows as unknown as Record<string, unknown>,
            fieldFieldOutput
          )
          // 与原 es-eui 一致：剥一层 res.data；若 res 本身是数组则直接传 res
          const innerData = Array.isArray(res)
            ? res
            : (res as Record<string, unknown> | undefined)?.data
          resolve({ data: innerData, configRows })
        },
        fail: (err) => {
          reject(err)
        },
      },
      httpRequestGlobal
    )
  })
}

/**
 * 远程选项加载结果
 */
export interface FormFieldOptionResult {
  prop: string
  listData: unknown[]
}

/**
 * 按 `apiParams.labelField` / `valueField` 把远端列表映射成 option 形态。
 *
 * 这两个字段此前只有声明（`core/types.ts` 的 ApiParams、三端 types、结构化配置 Zod）
 * 与教学（NL→config 提示词让 LLM 用它），**没有任何消费点** —— 用户按提示写了
 * `apiParams: { url, labelField: 'name', valueField: 'id' }`，渲染出来仍是空下拉，
 * 且不报错。这里补上唯一的消费点（三端渲染器都调用本函数，故单点即三端生效）。
 *
 * 两条必须守住的性质：
 *
 * 1. **保留原键、只覆盖 label/value**，而不是产出 `{ label, value }`。
 *    Cascader 的选项是**树**（`options` 里的 `children`），`10-category-cascader.json`
 *    正是「树形接口 + labelField/valueField」的组合 —— 只取 label/value 会把
 *    `children` 整个丢掉，级联选择直接变成一层。除了 children，`disabled`、
 *    以及用户自定义的附加键（crtn / formatter 可能要用）也一并保留。
 *
 * 2. 递归映射 `children`：树的每一层用的是同一套字段名。
 *
 * 未配置这两个字段时**原样返回**（不做任何拷贝），保证既有配置逐字节不变。
 */
export function mapOptionFields(list: unknown[], apiParams?: ApiParams): unknown[] {
  const labelField = apiParams?.labelField
  const valueField = apiParams?.valueField
  if (!labelField && !valueField) return list
  // 公共函数：list 理论上应为数组，但直接调用者（或上游某条兜底链）可能传入非数组。
  // 原样透传，交给调用处既有的 `Array.isArray(...)` 兜底，别在这里抛。
  if (!Array.isArray(list)) return list

  const mapOne = (item: unknown): unknown => {
    // 非对象（数组里混进字符串/数字）不做猜测，原样留着 —— 与不配置时的行为一致，
    // 让渲染器/用户回调按它们原本的方式处理。
    if (!item || typeof item !== 'object') return item
    const src = item as Record<string, unknown>
    const out: Record<string, unknown> = { ...src }
    if (labelField) out.label = src[labelField]
    if (valueField) out.value = src[valueField]
    if (Array.isArray(src.children)) out.children = src.children.map(mapOne)
    return out
  }

  return list.map(mapOne)
}

/**
 * 批量拉取所有字段的远端选项
 *
 * 处理流程（与原 es-eui getEveryFormQueryFiled 行为对齐）：
 * 1. 过滤出有 apiParams.url 的字段
 * 2. 并发请求所有字段（用 wrapPromise 容错，单字段失败不影响其它）
 * 3. 计算"预提取列表" preExtractedList：
 *      configRows.listData (按字段映射提取) → data (剥一层后的) → dataOptions → []
 * 3b. 配置了 apiParams.labelField / valueField 时，用 mapOptionFields 把预提取列表
 *     映射成 option 形态（见该函数注释；必须在第 4 步之前 —— 否则
 *     crtn/callOptionListFormat 已经产出的 [{label,value}] 会被再按字段名取一遍，
 *     取到 undefined）。**只映射来自 API 的列表（listData/data）**；dataOptions 是用户
 *     给的静态兜底、本身已是 {label,value}，映射它只会把 label/value 抹成 undefined。
 * 4. 若配置了 listenToCallBack.crtn：把 preExtractedList 传给 crtn，crtn 返回数组才采纳
 * 5. 否则若有 callOptionListFormat，则把 preExtractedList 交给它格式化
 * 6. 最终再兜底到 configRows.listData / dataOptions / []
 */
export async function getEveryFormQueryField(
  rowsList: FormItemOption[],
  httpRequestGlobal?: (params: Record<string, unknown>) => Promise<unknown>,
  fieldFieldOutput?: (defaults: ConfigFormFieldOut) => ConfigFormFieldOut
): Promise<FormFieldOptionResult[]> {
  try {
    if (!Array.isArray(rowsList)) return []
    const apiUrlList = rowsList.filter(
      (it) => it && it.apiParams && isObject(it.apiParams) && it.apiParams.url
    )
    const apiResult: FormFieldOptionResult[] = []

    const wrappedPromises = apiUrlList.map((option) => {
      const promiseThen = httpRequestFormInstance(
        { ...((option.apiParams?.model as ModelData) || {}) },
        {
          httpRequest: option.httpRequest,
          apiParams: option.apiParams,
          ...((option.apiParams?.options as Record<string, unknown>) || {}),
        },
        option,
        httpRequestGlobal,
        fieldFieldOutput
      )
      return wrapPromise(promiseThen)
    })

    const results = await Promise.all(wrappedPromises)

    results.forEach((item, index) => {
      if (item.status !== 'fulfilled') return

      const { configRows, data } = item.value
      const option = apiUrlList[index]
      const listenToCallBack = option?.listenToCallBack as
        | ListenToCallBack
        | Record<string, (params: unknown) => unknown>
        | undefined

      // 与原 es-eui 一致：crtn / responseTransform 接收的是"已经预提取过的列表数组"，而不是原始响应。
      // 优先级：configRows.listData（按 fieldFieldOutput 映射出来的）→ data（剥一层后的）
      //        → option.dataOptions（用户兜底静态选项）→ []
      //
      // 这三个来源里，只有前两个（listData / data）是 **API 原始行**，才需要按
      // labelField/valueField 归一化成 option 形态；第三个 dataOptions 是用户给的
      // **静态兜底**，本身已是 `{label,value}` 形态 —— 对它再按字段名取一遍，会把
      // 它的 label/value 抹成 undefined（静态项没有 name/id 这类业务键）。
      // 因此只在列表来自 API 时才做字段映射。
      let rawList: unknown[]
      let listFromApi: boolean
      if (Array.isArray(configRows?.listData) && (configRows.listData as unknown[]).length) {
        rawList = configRows.listData as unknown[]
        listFromApi = true
      } else if (Array.isArray(data) && (data as unknown[]).length) {
        rawList = data as unknown[]
        listFromApi = true
      } else {
        rawList = (option?.dataOptions as unknown[]) || []
        listFromApi = false
      }

      // 声明式字段映射先于函数式逃生舱（crtn / callOptionListFormat）—— 理由见本函数注释第 3b 步
      const preExtractedList: unknown[] = listFromApi
        ? mapOptionFields(rawList, option?.apiParams)
        : rawList

      let newListOptions: unknown[] | undefined
      // 优先使用 responseTransform（推荐），fallback 到 crtn（旧写法）
      const crtnFn = getCallback(listenToCallBack, 'responseTransform')
      if (typeof crtnFn === 'function') {
        // crtn / responseTransform 自定义格式化：接收预提取的列表，期望返回一个数组
        // 返回空数组视为"未产出有效结果"，回退到 callOptionListFormat / 兜底
        const crtnResult = crtnFn(preExtractedList) as unknown
        if (Array.isArray(crtnResult) && crtnResult.length > 0) {
          newListOptions = crtnResult
        }
      }

      // 没有 crtn 或 crtn 返回非数组，再走 callOptionListFormat / 兜底
      if (!newListOptions) {
        if (typeof option?.callOptionListFormat === 'function') {
          const formatted = option.callOptionListFormat(preExtractedList)
          newListOptions = Array.isArray(formatted) ? formatted : preExtractedList
        } else {
          newListOptions = preExtractedList
        }
      }

      apiResult.push({
        prop: apiUrlList[index].prop,
        listData: Array.isArray(newListOptions)
          ? newListOptions
          : (configRows?.listData as unknown[]) || (option?.dataOptions as unknown[]) || [],
      })
    })

    return apiResult
  } catch (e) {
    return []
  }
}
