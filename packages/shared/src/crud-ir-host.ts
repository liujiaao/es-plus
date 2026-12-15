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
export function crudIrFromSchema(schema: Record<string, unknown>, config: StructuredCrudConfig): CrudIrHostResult {
  const host = buildCrudHostFromConfig(config)
  const { ir, losses } = fromCrudPageSchema(schema, { host })
  if (!ir) {
    throw new Error(
      'CrudPageIR 投影失败：生成的 pageSchema 无法读回为 IR（缺 columns 或 tableOptions.apiParams.url）',
    )
  }
  return { ir, host, losses }
}
