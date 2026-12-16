/**
 * P1-1c：`StructuredCrudConfig` → `CrudPageIR` 的宿主/写请求投影。
 *
 * 分工：
 *   - 渲染面由生成器已产出的 `CrudPageSchema` 读回（`fromCrudPageSchema(schema, { host })`），
 *     保证 IR 与 `mode:'schema'` 生成物同源、不另写一套字段/按钮映射；
 *   - 写请求面（`data.write`）按生成 wrapper 的既有约定构造：add → POST apiUrl；
 *     其余非 view 弹窗 → PUT apiUrl/:rowkey；delete → DELETE apiUrl/:rowkey；
 *     其余工具栏/行按钮不产生请求（wrapper 的 handleBtnClick 只处理 export/import）。
 *
 * 覆盖范围：**多弹窗模式**（`dialogs` 显式声明）与默认 CRUD。旧版 `dialogFormItems` 模式
 * 由 `fromCrudPageSchema` 记入 losses（IR 不承载旧版弹窗字段），`irLosses` 会如实点名；
 * 需要 `:ir` 等价时请用多弹窗模式。
 */
import {
  fromCrudPageSchema,
  type CrudHostSpec,
  type CrudPageIR,
  type CrudProjectionLoss,
  type RequestSpec,
} from '@es-plus/core'
import { planActionRequests } from './action-requests.js'
import type { StructuredCrudConfig } from './structured-config.schema.js'

export interface CrudIrHostResult {
  ir: CrudPageIR
  host: CrudHostSpec
  losses: CrudProjectionLoss[]
}

const trimSlash = (url: string): string => url.replace(/\/+$/, '')

/** 按生成 wrapper 的既定写请求约定构造 list/write；与 `buildSchemaWrapperNew` 对齐。 */
export function buildCrudHostFromConfig(config: StructuredCrudConfig): CrudHostSpec {
  // P1-2b：写请求面 = planActionRequests（与生成器共用同一份解析）——actionsDetail[key].request 优先，
  // 缺省回退旧约定（add POST / 其它弹窗 PUT / delete DELETE）；自定义动作（approve 等）也进 write。
  const plan = planActionRequests(config)
  const write: Record<string, RequestSpec> = {}
  for (const [key, spec] of Object.entries(plan.entries)) {
    write[key] = {
      ...spec,
      ...(spec.body && typeof spec.body === 'object' ? { body: { ...spec.body } } : {}),
    }
  }
  return { list: { method: 'GET', url: trimSlash(config.apiUrl) }, write }
}

/**
 * 从生成器产出的 `CrudPageSchema` + 原始 config 得到 IR、host 与读回损失。
 * schema 读不回（缺 columns / apiParams.url）时抛错 —— 生成器内部把异常转成 warning。
 */
/**
 * P2-1b：把 config 里的 `$id` 出处附加到 IR 字段（只进 IR；渲染面不变）。
 * 匹配顺序：`config.fields` → `config.dialogs[*].formItems`（先出现的 prop 胜）。
 * 同一个 `$id` 被**不同 prop** 使用时视为歧义，不附加；同一字段在三面/弹窗里复用同一个
 * `$id`（同一 prop）是正常写法，照常附加。同一 prop 有多个不同 `$id` 时取先出现的
 * （顶层 `fields` 优先于弹窗 formItems）。
 */
function attachFieldIds(ir: CrudPageIR, config: StructuredCrudConfig): CrudPageIR {
  const pairs: Array<{ prop: string; id: string }> = []
  const collect = (fields: unknown): void => {
    if (!Array.isArray(fields)) return
    for (const raw of fields) {
      const f = raw as { prop?: unknown; $id?: unknown }
      if (typeof f?.prop === 'string' && typeof f.$id === 'string' && f.$id.length > 0) pairs.push({ prop: f.prop, id: f.$id })
    }
  }
  collect((config as { fields?: unknown }).fields)
  for (const dialog of Object.values((config as { dialogs?: Record<string, unknown> }).dialogs ?? {})) {
    collect((dialog as { formItems?: unknown })?.formItems)
  }
  if (pairs.length === 0) return ir
  const idProps = new Map<string, Set<string>>()
  for (const p of pairs) {
    if (!idProps.has(p.id)) idProps.set(p.id, new Set())
    idProps.get(p.id)!.add(p.prop)
  }
  const byProp = new Map<string, string>()
  for (const p of pairs) {
    if ((idProps.get(p.id)?.size ?? 0) > 1) continue
    if (!byProp.has(p.prop)) byProp.set(p.prop, p.id)
  }
  if (byProp.size === 0) return ir
  return { ...ir, fields: ir.fields.map((f) => (byProp.has(f.prop) ? { ...f, $id: byProp.get(f.prop)! } : f)) }
}
export function crudIrFromSchema(schema: Record<string, unknown>, config: StructuredCrudConfig): CrudIrHostResult {
  const host = buildCrudHostFromConfig(config)
  const { ir, losses } = fromCrudPageSchema(schema, { host })
  if (!ir) {
    throw new Error(
      'CrudPageIR 投影失败：生成的 pageSchema 无法读回为 IR（缺 columns 或 tableOptions.apiParams.url）',
    )
  }
  return { ir: attachFieldIds(ir, config), host, losses }
}
