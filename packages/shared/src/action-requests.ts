/**
 * P1-2b：`actionsDetail` → 显式动作请求表（生成器 / IR 写请求面共用）。
 *
 * 把「写请求」从 key/title 约定变成**数据**：
 *   - 显式优先：`actionsDetail[key].request`（`RequestSpec`：method / url(:params) / body / onSuccess）；
 *   - 回退约定（仅向后兼容）：add → POST apiUrl body form；其余弹窗 → PUT apiUrl/:rowkey body form；
 *     delete → DELETE apiUrl/:rowkey；**当 `actionsDetail` 已声明但缺该 key 时打 deprecated 告警**；
 *     未声明 `actionsDetail` 的旧配置静默沿用（避免存量告警风暴）；
 *   - 自定义动作（`actionsDetail.approve` 等）：进 entries，schema wrapper 走 `btn-click`、SFC 走
 *     `handleAction`、IR 走 `data.write` + 按钮 click；
 *   - `confirm` / `visibleWhen` / `permissionValue`：P1-2b 仅进契约，**尚未接线** → 显式告警（不静默）；
 *   - `onSuccess`（P1-2c 起）：生成 wrapper/SFC 与 :ir 同语义（refresh 保留页码 / reload 回第 1 页 /
 *     patch-row 就地合并 / none 不动）。
 */
import type { CrudHttpMethod, CrudRequestOnSuccess, RequestSpec } from '@es-plus/core'
import type { StructuredCrudConfig } from './structured-config.schema.js'

const METHODS: readonly CrudHttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const ON_SUCCESS: readonly CrudRequestOnSuccess[] = ['refresh', 'reload', 'patch-row', 'none']
const BODY_MAP_RE = /^(row|form)\.[A-Za-z_$][\w$]*$/

export interface ActionRequestPlan {
  /** 动作 key → 规范化后的 RequestSpec（IR `data.write` 与生成请求表的同一份数据）。 */
  entries: Record<string, RequestSpec>
  /** 需要宿主看到的告警（deprecated 回退 / 未接线字段 / patch-row 限制 / 无效条目）。 */
  warnings: string[]
  /** 仍走旧约定的 key（仅当 actionsDetail 已声明时会是「已弃用回退」）。 */
  conventionKeys: string[]
  /** 自定义动作 key（非 add/edit/delete 与弹窗键；schema `btn-click` / SFC `handleAction` 用）。 */
  customKeys: string[]
}

const trimSlash = (s: string): string => s.replace(/\/+$/, '')

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** 规范化并校验一条 RequestSpec；非法即抛错（配置校验已拦；这里防绕过校验的直接调用）。 */
export function normalizeActionRequest(raw: unknown, path: string): RequestSpec {
  if (!isObject(raw)) throw new Error(`${path} 必须是 RequestSpec 对象`)
  const method = String(raw.method ?? '').toUpperCase() as CrudHttpMethod
  if (!METHODS.includes(method)) {
    throw new Error(`${path}.method 只支持 ${METHODS.join(' / ')}（实际 ${JSON.stringify(raw.method)}）`)
  }
  if (typeof raw.url !== 'string' || !raw.url) throw new Error(`${path}.url 必须是非空字符串`)
  const out: RequestSpec = { method, url: raw.url }
  if (raw.body !== undefined) {
    if (raw.body === 'form' || raw.body === 'row') out.body = raw.body
    else if (isObject(raw.body)) {
      const mapped: Record<string, string> = {}
      for (const [k, v] of Object.entries(raw.body)) {
        if (typeof v !== 'string' || !BODY_MAP_RE.test(v)) {
          throw new Error(
            `${path}.body.${k} 必须是 "row.<字段>" 或 "form.<字段>"（单层路径），实际 ${JSON.stringify(v)}`,
          )
        }
        mapped[k] = v
      }
      out.body = mapped
    } else {
      throw new Error(`${path}.body 只支持 'form' / 'row' / 字段映射对象（实际 ${JSON.stringify(raw.body)}）`)
    }
  }
  if (raw.onSuccess !== undefined) {
    if (!ON_SUCCESS.includes(raw.onSuccess as CrudRequestOnSuccess)) {
      throw new Error(`${path}.onSuccess 只支持 ${ON_SUCCESS.join(' / ')}（实际 ${JSON.stringify(raw.onSuccess)}）`)
    }
    out.onSuccess = raw.onSuccess as CrudRequestOnSuccess
  }
  return out
}

export function planActionRequests(config: StructuredCrudConfig): ActionRequestPlan {
  const apiUrl = trimSlash(config.apiUrl)
  const rowkey = (config.tableOptions?.rowkey as string | undefined) || 'id'
  const actions = new Set(config.actions)
  const detail = (config.actionsDetail ?? {}) as Record<
    string,
    { request?: unknown; visibleWhen?: unknown; confirm?: unknown; permissionValue?: unknown }
  >
  const hasDetail = config.actionsDetail !== undefined
  const entries: Record<string, RequestSpec> = {}
  const warnings: string[] = []
  const conventionKeys: string[] = []
  const customKeys: string[] = []

  const candidates = new Map<string, { convention?: RequestSpec; kind: 'dialog' | 'action' | 'custom' }>()
  const addConvention = (key: string, convention: RequestSpec, kind: 'dialog' | 'action'): void => {
    if (!candidates.has(key)) candidates.set(key, { convention, kind })
  }

  // 1) 弹窗键（view 只读 / hasCustomRender 由宿主实现 → 不发写请求）
  for (const [key, dialog] of Object.entries(config.dialogs ?? {})) {
    if (key === 'view' || dialog.hasCustomRender) continue
    addConvention(
      key,
      key === 'add'
        ? { method: 'POST', url: apiUrl, body: 'form', onSuccess: 'refresh' }
        : { method: 'PUT', url: `${apiUrl}/:${rowkey}`, body: 'form', onSuccess: 'refresh' },
      'dialog',
    )
  }
  // 2) actions 派生（含旧版 dialogFormItems 模式；无显式 dialogs 时 add/edit 也走这里）
  if (actions.has('add') && !candidates.has('add')) {
    addConvention('add', { method: 'POST', url: apiUrl, body: 'form', onSuccess: 'refresh' }, 'action')
  }
  if (actions.has('edit') && !candidates.has('edit')) {
    addConvention(
      'edit',
      { method: 'PUT', url: `${apiUrl}/:${rowkey}`, body: 'form', onSuccess: 'refresh' },
      'action',
    )
  }
  if (actions.has('delete')) {
    addConvention('delete', { method: 'DELETE', url: `${apiUrl}/:${rowkey}`, onSuccess: 'refresh' }, 'action')
  }
  // 3) actionsDetail 里的自定义动作 / 既有动作覆盖
  const IGNORED = new Set(['view', 'export', 'import'])
  for (const key of Object.keys(detail)) {
    if (candidates.has(key)) continue
    if (IGNORED.has(key)) {
      if (detail[key]?.request !== undefined) {
        warnings.push(
          `actionsDetail.${key}.request 不会生成：${key} 不是写动作（${
            key === 'view' ? '查看弹窗只读' : '导出/导入由既有分支处理'
          }）`,
        )
      }
      continue
    }
    candidates.set(key, { kind: 'custom' })
  }

  // 4) 逐个候选解析：显式 request 优先，否则旧约定回退（已声明 actionsDetail 时 deprecated 告警）
  for (const [key, cand] of candidates) {
    const explicit = detail[key]?.request
    if (explicit !== undefined) {
      entries[key] = normalizeActionRequest(explicit, `actionsDetail.${key}.request`)
      if (cand.kind === 'custom') customKeys.push(key)
    } else if (cand.convention) {
      entries[key] = { ...cand.convention }
      conventionKeys.push(key)
      if (hasDetail) {
        warnings.push(
          `actionsDetail 已声明，但缺少 actionsDetail.${key}.request：沿用旧约定（${cand.convention.method} ${cand.convention.url}，deprecated）—— 建议显式声明 request`,
        )
      }
    } else {
      warnings.push(
        `actionsDetail.${key} 缺少 request：该自定义动作不会生成写请求（confirm/visibleWhen/permissionValue 本身不产生请求）`,
      )
    }
    // 预留字段：本批未接线 → 显式告警（不静默）
    const d = detail[key]
    if (d) {
      for (const field of ['confirm', 'visibleWhen', 'permissionValue'] as const) {
        if (d[field] !== undefined) {
          warnings.push(
            `actionsDetail.${key}.${field} 已登记但 P1-2b 尚未接线（当前不生效；request 仍生效）—— 请改用按钮上的 confirm / permissionValue / hidden（visibleWhen 接线在后续批次）`,
          )
        }
      }
    }
  }

  // P1-2c：自定义动作若在按钮面没有任何 key 对应（ toolbarBtns / tableBtns / operationColumn.btns / dialogs ），
  // schema 模式不会自动触发它；SFC 模式经暴露的 handleAction 调用。如实提示，不静默。
  if (customKeys.length) {
    const btnKeys = new Set<string>()
    const collect = (list: unknown): void => {
      if (!Array.isArray(list)) return
      for (const b of list) {
        if (!isObject(b)) continue
        const key = b.key ?? b.actionType ?? b.name
        if (typeof key === 'string' && key) btnKeys.add(key)
      }
    }
    collect(config.toolbarBtns)
    collect(config.tableBtns)
    collect((config.operationColumn as { btns?: unknown } | false | undefined) && typeof config.operationColumn === 'object' ? (config.operationColumn as { btns?: unknown }).btns : undefined)
    for (const dlgKey of Object.keys(config.dialogs ?? {})) btnKeys.add(dlgKey)
    for (const key of customKeys) {
      if (!btnKeys.has(key)) {
        warnings.push(
          `actionsDetail.${key}：按钮面未声明 key="${key}" 的按钮/弹窗 —— schema 模式不会自动触发它（在 toolbarBtns / operationColumn.btns 里加 key 即可）；SFC 模式经暴露的 handleAction 调用`,
        )
      }
    }
  }

  return { entries, warnings, conventionKeys, customKeys }
}
