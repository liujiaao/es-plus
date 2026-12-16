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
 *   - `confirm` / `permissionValue`（P1-2d 接线）：合并进**显式按钮面**（toolbarBtns / tableBtns /
 *     operationColumn.btns，按钮自带值优先）；SFC 模式同时应用到派生按钮（新增/导出/导入/查看/编辑/删除）。
 *     无显式按钮的 schema/IR 派生按钮暂不接线，仍显式告警（给出可操作修法）；
 *   - `visibleWhen`（P1-2d-2b）：行按钮 JSONLogic 条件显隐已接线 —— 显式 `operationColumn.btns` 行按钮
 *     直接合并；SFC 模式 `view`/`edit`/`delete` 派生行按钮直接消费；schema/IR 派生行按钮需显式声明；
 *     JS 函数/数组/旧条件形态不接线（显式告警）；
 *   - `onSuccess`（P1-2c 起）：生成 wrapper/SFC 与 :ir 同语义（refresh 保留页码 / reload 回第 1 页 /
 *     patch-row 就地合并 / none 不动）。
 */
import { isExprNode, validateExpr } from '@es-plus/core'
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

type ActionDetailFields = { request?: unknown; visibleWhen?: unknown; confirm?: unknown; permissionValue?: unknown }

/** SFC 模式会从 actions 派生按钮的标准动作 key（这些 key 的 confirm/permissionValue 由 buildActionBtns / queryBtns 消费）。 */
const SFC_DERIVED_ACTION_KEYS = new Set(['add', 'view', 'edit', 'delete', 'export', 'import'])

/** SFC 模式下按行派生的行按钮 key（visibleWhen 只对这些行按钮有意义）。 */
const SFC_ROW_DERIVED_ACTION_KEYS = new Set(['view', 'edit', 'delete'])

/** 单个 JSONLogic 表达式校验（visibleWhen 语义：真值 = 可见；模型 { ...row, row }）。 */
function normalizeRowVisibleWhen(
  raw: unknown,
): { ok: true; value: Record<string, unknown> } | { ok: false; reason: string } {
  if (!isExprNode(raw)) {
    return {
      ok: false,
      reason: '仅支持单个 JSONLogic 表达式对象（如 {"==":[{"var":"status"},"pending"]}）；数组 / 旧 {field,op,value} 条件不接线',
    }
  }
  try {
    validateExpr(raw)
    return { ok: true, value: raw as Record<string, unknown> }
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) }
  }
}

/** 显式行按钮面（仅 operationColumn.btns）的动作 key 集合。 */
export function explicitRowButtonKeys(config: StructuredCrudConfig): Set<string> {
  const keys = new Set<string>()
  const oc = config.operationColumn
  if (!isObject(oc) || !Array.isArray((oc as { btns?: unknown }).btns)) return keys
  for (const raw of (oc as { btns: unknown[] }).btns) {
    if (!isObject(raw)) continue
    for (const k of buttonCandidates(raw)) keys.add(k)
  }
  return keys
}

function actionDetailMap(config: StructuredCrudConfig): Record<string, ActionDetailFields> {
  return (config.actionsDetail ?? {}) as Record<string, ActionDetailFields>
}

/** 按钮的「动作 key 候选」：key / dialogKey / actionType / name（显式按钮面以 key 为主，其余作兼容回退）。 */
function buttonCandidates(button: Record<string, unknown>): string[] {
  return [button.key, button.dialogKey, button.actionType, button.name].filter(
    (v): v is string => typeof v === 'string' && v.length > 0,
  )
}

/** 显式按钮面里的按钮（不含 dialogs[k].configBtn —— 弹窗底部按钮的语义是 confirm/cancel，不是动作 key）。 */
function explicitButtons(config: StructuredCrudConfig): Array<{ path: string; button: Record<string, unknown> }> {
  const out: Array<{ path: string; button: Record<string, unknown> }> = []
  const push = (list: unknown, path: string): void => {
    if (!Array.isArray(list)) return
    list.forEach((b, i) => {
      if (isObject(b)) out.push({ path: `${path}[${i}]`, button: b })
    })
  }
  push(config.toolbarBtns, 'toolbarBtns')
  push(config.tableBtns, 'tableBtns')
  const oc = config.operationColumn
  if (isObject(oc)) push((oc as { btns?: unknown }).btns, 'operationColumn.btns')
  return out
}

/** 显式按钮面的动作 key 集合。 */
export function explicitButtonKeys(config: StructuredCrudConfig): Set<string> {
  const keys = new Set<string>()
  for (const { button } of explicitButtons(config)) for (const k of buttonCandidates(button)) keys.add(k)
  return keys
}

/**
 * P1-2d：把 `actionsDetail[key].confirm / permissionValue / visibleWhen` 应用到**显式按钮面**（返回克隆后的 config，不改入参）。
 *
 * - 匹配：按钮的 key / dialogKey / actionType / name 任一等于动作 key；
 * - 按钮已有同名值 → **按钮值优先**（记入 warnings，不覆盖）；
 * - `visibleWhen` 只合并到 **行按钮**（`operationColumn.btns`）—— 行条件显隐对工具栏/表格按钮无意义；
 *   仅接受单个 JSONLogic 表达式；数组/旧条件/非法表达式不接线并告警；
 * - toolbar/table 按钮的 `visibleWhen` 不作为接线目标（保持行语义）。
 */
export function applyActionsDetailToButtons(config: StructuredCrudConfig): {
  config: StructuredCrudConfig
  applied: string[]
  warnings: string[]
} {
  const details = actionDetailMap(config)
  const applied: string[] = []
  const warnings: string[] = []
  if (Object.keys(details).length === 0) return { config, applied, warnings }
  const mergeList = (list: unknown, path: string, key: string, d: ActionDetailFields): unknown => {
    if (!Array.isArray(list)) return list
    return list.map((raw, i) => {
      if (!isObject(raw)) return raw
      if (!buttonCandidates(raw).includes(key)) return raw
      const next: Record<string, unknown> = { ...raw }
      for (const field of ['confirm', 'permissionValue'] as const) {
        const want = d[field]
        if (want === undefined) continue
        if (next[field] === undefined) {
          next[field] = want
          applied.push(`${path}[${i}].${field}`)
        } else if (next[field] !== want) {
          warnings.push(
            `actionsDetail.${key}.${field} 已登记，但显式按钮自带 ${field}=${JSON.stringify(next[field])}（按钮值优先，未覆盖）`,
          )
        }
      }
      return next
    })
  }
  const next: Record<string, unknown> = { ...(config as unknown as Record<string, unknown>) }
  const mergeRowVisibleWhen = (
    list: unknown[],
    path: string,
    key: string,
    value: Record<string, unknown>,
  ): unknown[] =>
    list.map((raw, i) => {
      if (!isObject(raw) || !buttonCandidates(raw).includes(key)) return raw
      const next: Record<string, unknown> = { ...raw }
      if (next.visibleWhen === undefined) {
        next.visibleWhen = value
        applied.push(`${path}[${i}].visibleWhen`)
      } else if (JSON.stringify(next.visibleWhen) !== JSON.stringify(value)) {
        warnings.push(
          `actionsDetail.${key}.visibleWhen 已登记，但显式行按钮自带 visibleWhen（按钮值优先，未覆盖）`,
        )
      }
      return next
    })
  for (const [key, d] of Object.entries(details)) {
    if (!isObject(d) || (d.confirm === undefined && d.permissionValue === undefined && d.visibleWhen === undefined)) continue
    // 逐个动作 key 累积合并：第二次起要从**已合并的数组**继续（否则后一个 key 会把前一个 key 的合并结果覆回原值）。
    const curToolbar = (next.toolbarBtns as unknown[] | undefined) ?? config.toolbarBtns
    if (Array.isArray(curToolbar)) {
      next.toolbarBtns = mergeList(curToolbar, 'toolbarBtns', key, d)
    }
    const curTable = (next.tableBtns as unknown[] | undefined) ?? config.tableBtns
    if (Array.isArray(curTable)) {
      next.tableBtns = mergeList(curTable, 'tableBtns', key, d)
    }
    const oc = config.operationColumn
    const curOc = (next.operationColumn as { btns?: unknown } | undefined) ?? (oc as { btns?: unknown } | undefined)
    if (isObject(curOc) && Array.isArray((curOc as { btns?: unknown }).btns)) {
      next.operationColumn = {
        ...(curOc as Record<string, unknown>),
        btns: mergeList((curOc as { btns?: unknown }).btns, 'operationColumn.btns', key, d),
      }
    }
    // visibleWhen 只合并进行按钮（operationColumn.btns）
    if (d.visibleWhen !== undefined) {
      const vw = normalizeRowVisibleWhen(d.visibleWhen)
      if (!vw.ok) {
        warnings.push(`actionsDetail.${key}.visibleWhen 不接线：${vw.reason}`)
      } else {
        const ocNow =
          (next.operationColumn as { btns?: unknown } | undefined) ??
          (config.operationColumn as { btns?: unknown } | undefined)
        if (isObject(ocNow) && Array.isArray((ocNow as { btns?: unknown }).btns)) {
          next.operationColumn = {
            ...(ocNow as Record<string, unknown>),
            btns: mergeRowVisibleWhen((ocNow as { btns: unknown[] }).btns, 'operationColumn.btns', key, vw.value),
          }
        }
      }
    }
  }
  return { config: next as unknown as StructuredCrudConfig, applied, warnings }
}

/** 读取某个动作 key 的 `confirm` / `permissionValue` / `visibleWhen`（供 SFC 派生按钮直接消费）。 */
export function actionDetailAttrs(
  config: StructuredCrudConfig,
  key: string,
): { confirm?: string | boolean; permissionValue?: string; visibleWhen?: Record<string, unknown> } {
  const d = actionDetailMap(config)[key]
  const out: { confirm?: string | boolean; permissionValue?: string; visibleWhen?: Record<string, unknown> } = {}
  if (!isObject(d)) return out
  if (typeof d.confirm === 'string' || typeof d.confirm === 'boolean') out.confirm = d.confirm
  if (typeof d.permissionValue === 'string' && d.permissionValue) out.permissionValue = d.permissionValue
  if (d.visibleWhen !== undefined) {
    const vw = normalizeRowVisibleWhen(d.visibleWhen)
    if (vw.ok) out.visibleWhen = vw.value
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
  }

  // P1-2d：按钮级字段告警（对所有 actionsDetail key；含 view/export/import 等非写动作 —— 不依赖写请求候选）
  for (const key of Object.keys(detail)) {
    const d = detail[key]
    if (!d) continue
    const keys = explicitButtonKeys(config)
    // SFC 模式：标准动作（add/view/edit/delete/export/import）的派生按钮直接消费 actionsDetail → 无需显式按钮。
    const sfcDerived = (config.mode ?? 'schema') === 'sfc' && SFC_DERIVED_ACTION_KEYS.has(key)
    for (const field of ['confirm', 'permissionValue'] as const) {
      const want = d[field]
      if (want === undefined) continue
      if (sfcDerived) continue
      if (!keys.has(key)) {
        warnings.push(
          `actionsDetail.${key}.${field} 已登记：schema/IR 模式需要在 toolbarBtns / tableBtns / operationColumn.btns 显式声明 key="${key}" 的按钮才生效（派生按钮暂不接线）；SFC 模式已应用到派生按钮`,
        )
      } else {
        const conflicts = explicitButtons(config).filter(
          ({ button }) => buttonCandidates(button).includes(key) && button[field] !== undefined && button[field] !== want,
        )
        if (conflicts.length) {
          warnings.push(
            `actionsDetail.${key}.${field} 已登记，但显式按钮（${conflicts.map((c) => c.path).join(', ')}）自带 ${field}（按钮值优先，未覆盖）`,
          )
        }
      }
    }
    if (d.visibleWhen !== undefined) {
      const vw = normalizeRowVisibleWhen(d.visibleWhen)
      if (!vw.ok) {
        warnings.push(`actionsDetail.${key}.visibleWhen 不接线：${vw.reason}`)
      } else {
        const mode = config.mode ?? 'schema'
        const sfcRowDerived = mode === 'sfc' && SFC_ROW_DERIVED_ACTION_KEYS.has(key)
        const rowKeys = explicitRowButtonKeys(config)
        if (!sfcRowDerived) {
          if (!rowKeys.has(key)) {
            warnings.push(
              `actionsDetail.${key}.visibleWhen 已登记：schema/IR 模式需要在 operationColumn.btns 显式声明 key="${key}" 的行按钮才生效（派生行按钮暂不接线）` +
                (mode === 'sfc'
                  ? `；SFC 模式仅对 view/edit/delete 派生行按钮自动生效`
                  : `；SFC 模式已应用到 view/edit/delete 派生行按钮`),
            )
          } else {
            const conflicts = explicitButtons(config).filter(
              ({ path, button }) =>
                path.startsWith('operationColumn.btns') &&
                buttonCandidates(button).includes(key) &&
                button.visibleWhen !== undefined &&
                JSON.stringify(button.visibleWhen) !== JSON.stringify(vw.value),
            )
            if (conflicts.length) {
              warnings.push(
                `actionsDetail.${key}.visibleWhen 已登记，但显式行按钮（${conflicts.map((c) => c.path).join(', ')}）自带 visibleWhen（按钮值优先，未覆盖）`,
              )
            }
            if (mode === 'sfc') {
              warnings.push(
                `actionsDetail.${key}.visibleWhen：SFC 模式不消费 operationColumn 行按钮（schema/IR 生效；SFC 仅 view/edit/delete 派生行按钮自动生效）`,
              )
            }
          }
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
