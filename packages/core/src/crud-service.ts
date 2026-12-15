/**
 * P1-2a：`defineCrudService` —— 把「接后端三件套」收敛成一个可校验服务对象。
 *
 * 背景（审计 X-08 / P1-2）：CRUD 页面接后端要让用户同时写三样东西：
 *   1. `httpRequest`：手工从 `formParams` / `pageIndex` / `pageSize` 里拼请求参数（每个示例各拼一遍）；
 *   2. `apiParams`（列表地址/方法）；
 *   3. `configTableOut`（响应信封 → 表格字段）。
 * 再加上失败时的三种处理（transport 抛错、HTTP 非 2xx、业务码非 0）各写各的，示例之间反复复制。
 *
 * `defineCrudService` 把这三件套与错误处理收进一份声明：
 *   - `transport` 收到的是**规范化后的请求** `{ url, method, query?, data?, headers? }` ——
 *     列表的查询模型 / 分页 / 排序由 service 归并进 `query`，业务代码**零 `formParams` 手工拼装**；
 *   - 返回 `{ httpRequest, apiParams, configTableOut, tableOptions, endpoints, urlOf, requestSpec }`：
 *     `httpRequest` 进 `app.use(ESPlus, { httpRequest })` 或组件 prop；`apiParams`/`configTableOut`
 *     直接铺进 `tableOptions`（`tableOptions` 是合并好的便捷对象）；
 *   - **错误三通道收敛**：transport 抛错（`transport`）、HTTP 状态失败（`http`）、业务信封非 0
 *     （`business`）统一归一成 `CrudServiceError` → 调一次 `onError`（观测/提示）→ 原样 reject
 *     （继续交给表格既有的 `requestError` + `request-error` + Promise 拒绝这一条展示链，不另造通道）；
 *   - `requestSpec(action)` 产出 `CrudPageIR.data.write` 可用的 `RequestSpec`（add/edit/delete/自定义动作），
 *     为 P1-2b 的 `actionsDetail` 铺路。
 */
import type { CrudHttpMethod, CrudRequestOnSuccess, RequestSpec } from './crud-ir.js'

export type CrudServiceErrorKind = 'transport' | 'http' | 'business'

export interface CrudServiceErrorInit {
  kind: CrudServiceErrorKind
  message: string
  /** HTTP 状态码（kind='http' 时通常有）。 */
  status?: number
  /** 业务码（kind='business' 时通常有）。 */
  code?: string | number
  /** 原始错误/响应（排障用，不要序列化进 UI）。 */
  raw?: unknown
  cause?: unknown
}

/** 归一后的服务错误：`kind` 区分 transport / http / business 三个来源。 */
export class CrudServiceError extends Error {
  readonly kind: CrudServiceErrorKind
  readonly status?: number
  readonly code?: string | number
  readonly raw?: unknown

  constructor(init: CrudServiceErrorInit) {
    super(init.message)
    this.name = 'CrudServiceError'
    this.kind = init.kind
    if (init.status !== undefined) this.status = init.status
    if (init.code !== undefined) this.code = init.code
    if (init.raw !== undefined) this.raw = init.raw
    if (init.cause !== undefined) (this as { cause?: unknown }).cause = init.cause
  }
}

/** transport 收到的规范化请求：列表参数已归并进 `query`；写请求的 body 在 `data`。 */
export interface CrudServiceRequest {
  url: string
  method: CrudHttpMethod
  query?: Record<string, unknown>
  data?: unknown
  headers?: Record<string, string>
}

/** 用户的传输层（axios / fetch / 自建）；只负责发请求并返回原始响应数据。 */
export type CrudServiceTransport = (request: CrudServiceRequest) => Promise<unknown>

export interface CrudServiceEndpoints {
  list?: string
  create?: string
  update?: string
  remove?: string
  /** 自定义动作端点（如 approve: '/api/orders/:id/approve'），供 requestSpec/urlOf 使用。 */
  [action: string]: string | undefined
}

/** 与 `tableOptions.configTableOut` 同形：响应信封字段 → 表格字段。（可递归嵌套路径） */
export interface CrudResponseMapping {
  total?: string
  tableData?: string
  pageSize?: string
  current?: string
}

export interface CrudServiceOptions {
  /** 接口根地址，如 `https://api.example.com` 或 `/api`。 */
  baseUrl?: string
  /** 资源路径，如 `/users`；缺省取 `endpoints.list`。 */
  resource?: string
  /** 端点覆盖（默认：list=resource；create=list；update=`${list}/:rowkey`；remove=update）。 */
  endpoints?: CrudServiceEndpoints
  /** 行主键字段（URL 模板 `:rowkey` 的取值键），默认 `id`。 */
  rowkey?: string
  transport: CrudServiceTransport
  /** 列表响应映射（不传则沿用表格默认映射）。 */
  response?: CrudResponseMapping
  /** 统一错误观测/提示（三类错误各调一次；自身抛错不影响原错误向上抛）。 */
  onError?: (error: CrudServiceError) => void
}

export type CrudServiceAction = 'list' | 'create' | 'update' | 'remove' | 'add' | 'edit' | 'delete' | string

export interface CrudService {
  /** 作为 `app.use(ESPlus, { httpRequest })` 或组件 `:http-request`；也兼容 wrapper 的 `params` 嵌套写法。 */
  httpRequest: (params: Record<string, unknown>) => Promise<unknown>
  /** 列表地址（铺进 `tableOptions.apiParams`）。 */
  apiParams: { url: string }
  /** 响应映射（铺进 `tableOptions.configTableOut`；未声明 response 时为 undefined）。 */
  configTableOut?: CrudResponseMapping
  /** `{ apiParams, configTableOut? }` 便捷对象（`tableOptions: { ...service.tableOptions }`）。 */
  tableOptions: { apiParams: { url: string }; configTableOut?: CrudResponseMapping }
  endpoints: { list: string; create: string; update: string; remove: string }
  /** 把动作解析成实际 URL（`:rowkey` 从 row 取值并编码）；未知动作抛错。 */
  urlOf: (action: CrudServiceAction, row?: Record<string, unknown>) => string
  /** 产出 `RequestSpec`（供 `CrudPageIR.data.write` / `actionsDetail`）。 */
  requestSpec: (
    action: CrudServiceAction,
    opts?: { onSuccess?: CrudRequestOnSuccess; body?: 'form' | 'row'; method?: CrudHttpMethod },
  ) => RequestSpec
}

const HTTP_METHODS: readonly CrudHttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const trimSlash = (s: string): string => s.replace(/\/+$/, '')

const joinUrl = (base: string, path: string): string => {
  if (!base) return path
  if (!path) return base
  if (/^https?:\/\//i.test(path) || /^https?:\/\//i.test(base)) {
    // 绝对地址：只在 path 不是绝对地址时拼 base
    if (/^https?:\/\//i.test(path)) return path
    return `${trimSlash(base)}/${path.replace(/^\/+/, '')}`
  }
  // 相对路径：base 去掉尾部 /，path 保留开头 /（与常见 `baseUrl + '/users'` 一致）
  if (path.startsWith('/')) return `${trimSlash(base)}${path}`
  return `${trimSlash(base)}/${path}`
}

function normalizeMethod(method: unknown): CrudHttpMethod {
  const m = String(method ?? 'GET').toUpperCase()
  return (HTTP_METHODS as readonly string[]).includes(m) ? (m as CrudHttpMethod) : 'GET'
}

const CONTROL_KEYS = new Set(['url', 'method', 'params', 'formParams', 'headers', 'data', 'query'])

/**
 * 列表请求的 query 归并（**零 formParams 手工拼装**的来源）：
 *   - 表格直连：`{ url, formParams, pageIndex, pageSize, ... }`（core `runQueryTableList`）；
 *   - wrapper 的 `fetchData`：`{ url, method:'GET', params: { ...formParams, pageIndex, pageSize } }`；
 *   - 字段级 `apiParams`：`{ url, formParams, ... }`。
 * 三种形状都归并成一份 query；`pageIndex/pageSize` 顶层优先，其次 `params`/`formParams`。
 */
function collectQuery(params: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const nested = isPlainObject(params.params) ? params.params : undefined
  const form = isPlainObject(params.formParams) ? params.formParams : undefined
  if (nested) Object.assign(out, nested)
  if (form) Object.assign(out, form)
  for (const [k, v] of Object.entries(params)) {
    if (CONTROL_KEYS.has(k) || v === undefined) continue
    out[k] = v
  }
  const pageIndex = params.pageIndex ?? nested?.pageIndex ?? form?.pageIndex
  const pageSize = params.pageSize ?? nested?.pageSize ?? form?.pageSize
  if (pageIndex !== undefined) out.pageIndex = pageIndex
  if (pageSize !== undefined) out.pageSize = pageSize
  return out
}

function readStatus(err: unknown): number | undefined {
  if (!isPlainObject(err)) return undefined
  for (const candidate of [err.status, err.statusCode, isPlainObject(err.response) ? err.response.status : undefined]) {
    if (typeof candidate === 'number' && Number.isFinite(candidate)) return candidate
  }
  return undefined
}

const BUSINESS_OK_CODES = new Set<unknown>([0, '0', 200, '200', 'ok', 'OK', 'success', 'SUCCESS'])

/** 业务信封识别：`code` 非成功码，或 `success/ok === false`。 */
function detectBusinessError(result: unknown): { message: string; code?: string | number } | undefined {
  if (!isPlainObject(result)) return undefined
  const code = result.code
  const badCode = code !== undefined && code !== null && !BUSINESS_OK_CODES.has(code)
  const badFlag = result.success === false || result.ok === false
  if (!badCode && !badFlag) return undefined
  const msg =
    (typeof result.message === 'string' && result.message) ||
    (typeof result.msg === 'string' && result.msg) ||
    (typeof result.errorMessage === 'string' && result.errorMessage) ||
    (typeof result.error === 'string' && result.error) ||
    `服务返回业务错误（code=${String(code ?? 'n/a')}）`
  return { message: msg, ...(code !== undefined && code !== null ? { code: code as string | number } : {}) }
}

export function defineCrudService(options: CrudServiceOptions): CrudService {
  if (!isPlainObject(options)) throw new Error('defineCrudService: 需要传入配置对象')
  if (typeof options.transport !== 'function') {
    throw new Error('defineCrudService: 缺少 transport —— 传一个 ({ url, method, query?, data? }) => Promise<data> 的函数')
  }
  const baseUrl = trimSlash(options.baseUrl ?? '')
  const rowkey = options.rowkey || 'id'
  const eps = options.endpoints ?? {}
  const resource = options.resource ?? ''
  const listPath = eps.list ?? resource
  if (!listPath) {
    throw new Error('defineCrudService: 需要 resource（如 "/users"）或 endpoints.list')
  }
  const list = joinUrl(baseUrl, listPath)
  const create = joinUrl(baseUrl, eps.create ?? listPath)
  const update = joinUrl(baseUrl, eps.update ?? `${trimSlash(listPath)}/:${rowkey}`)
  const remove = joinUrl(baseUrl, eps.remove ?? `${trimSlash(listPath)}/:${rowkey}`)
  const configTableOut = options.response ? { ...options.response } : undefined

  const notifyError = (error: CrudServiceError): CrudServiceError => {
    try {
      options.onError?.(error)
    } catch {
      // onError 自身抛错不应掩盖原始服务错误
    }
    return error
  }

  const normalizeFailure = (raw: unknown): CrudServiceError => {
    if (raw instanceof CrudServiceError) return notifyError(raw)
    const status = readStatus(raw)
    const message =
      raw instanceof Error
        ? raw.message || `HTTP ${status ?? ''}`.trim()
        : `请求失败${status ? `（HTTP ${status}）` : ''}`
    return notifyError(
      new CrudServiceError({
        kind: status !== undefined ? 'http' : 'transport',
        message,
        ...(status !== undefined ? { status } : {}),
        raw,
        cause: raw,
      }),
    )
  }

  const httpRequest = async (params: Record<string, unknown>): Promise<unknown> => {
    const method = normalizeMethod(params.method)
    const url = typeof params.url === 'string' && params.url ? params.url : method === 'GET' ? list : ''
    if (!url) {
      throw notifyError(
        new CrudServiceError({
          kind: 'transport',
          message: 'defineCrudService: 写请求缺少 url（列表请求可用 apiParams.url）',
          raw: params,
        }),
      )
    }
    const headers = isPlainObject(params.headers)
      ? (Object.fromEntries(
          Object.entries(params.headers).filter(([, v]) => typeof v === 'string'),
        ) as Record<string, string>)
      : undefined
    const request: CrudServiceRequest =
      method === 'GET'
        ? {
            url,
            method,
            ...(Object.keys(collectQuery(params)).length ? { query: collectQuery(params) } : {}),
            ...(headers && Object.keys(headers).length ? { headers } : {}),
          }
        : {
            url,
            method,
            ...(params.data !== undefined
              ? { data: params.data }
              : params.formParams !== undefined
                ? { data: params.formParams }
                : params.params !== undefined
                  ? { data: params.params }
                  : {}),
            ...(headers && Object.keys(headers).length ? { headers } : {}),
          }

    let result: unknown
    try {
      result = await options.transport(request)
    } catch (err) {
      throw normalizeFailure(err)
    }

    // 传输层也可能返回 Response 形状（fetch 未 throw 的 4xx/5xx）：归入 http 通道
    if (isPlainObject(result) && result.ok === false && typeof result.status === 'number') {
      throw notifyError(
        new CrudServiceError({
          kind: 'http',
          message:
            (typeof result.statusText === 'string' && result.statusText) || `HTTP ${result.status}`,
          status: result.status,
          raw: result,
        }),
      )
    }
    const business = detectBusinessError(result)
    if (business) {
      throw notifyError(
        new CrudServiceError({
          kind: 'business',
          message: business.message,
          ...(business.code !== undefined ? { code: business.code } : {}),
          raw: result,
        }),
      )
    }
    return result
  }

  const urlOf = (action: CrudServiceAction, row: Record<string, unknown> = {}): string => {
    let template: string
    if (action === 'list') template = list
    else if (action === 'create' || action === 'add') template = create
    else if (action === 'update' || action === 'edit') template = update
    else if (action === 'remove' || action === 'delete') template = remove
    else {
      const custom = eps[action]
      if (typeof custom !== 'string' || !custom) {
        throw new Error(`defineCrudService: 未知动作 "${action}"（未在 endpoints 中声明）`)
      }
      template = joinUrl(baseUrl, custom)
    }
    return template.replace(/:([A-Za-z_$][\w$]*)/g, (_m, name: string) => {
      const value = row[name]
      if (value === undefined || value === null || value === '') {
        throw new Error(`defineCrudService: 动作 "${action}" 的 URL 参数 ":${name}" 无法从 row 解析`)
      }
      return encodeURIComponent(String(value))
    })
  }

  const requestSpec = (
    action: CrudServiceAction,
    opts: { onSuccess?: CrudRequestOnSuccess; body?: 'form' | 'row'; method?: CrudHttpMethod } = {},
  ): RequestSpec => {
    if (action === 'list') return { method: 'GET', url: list }
    if (action === 'create' || action === 'add') {
      return { method: 'POST', url: create, body: opts.body ?? 'form', onSuccess: opts.onSuccess ?? 'refresh' }
    }
    if (action === 'update' || action === 'edit') {
      return { method: opts.method ?? 'PUT', url: update, body: opts.body ?? 'form', onSuccess: opts.onSuccess ?? 'refresh' }
    }
    if (action === 'remove' || action === 'delete') {
      return { method: opts.method ?? 'DELETE', url: remove, onSuccess: opts.onSuccess ?? 'refresh' }
    }
    const custom = eps[action]
    if (typeof custom !== 'string' || !custom) {
      throw new Error(`defineCrudService: 未知动作 "${action}"（未在 endpoints 中声明）`)
    }
    return {
      method: opts.method ?? 'POST',
      url: joinUrl(baseUrl, custom),
      body: opts.body ?? 'form',
      onSuccess: opts.onSuccess ?? 'refresh',
    }
  }

  const tableOptions: CrudService['tableOptions'] = {
    apiParams: { url: list },
    ...(configTableOut ? { configTableOut } : {}),
  }

  return {
    httpRequest,
    apiParams: { url: list },
    ...(configTableOut ? { configTableOut } : {}),
    tableOptions,
    endpoints: { list, create, update, remove },
    urlOf,
    requestSpec,
  }
}
