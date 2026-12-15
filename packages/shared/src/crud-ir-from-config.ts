/**
 * P1-1c：`crudIrFromConfig(config)` —— 从一份 `StructuredCrudConfig` 直接得到可用于
 * `<es-crud-page :ir>` 的 IR + 宿主请求面 + 读回损失。
 *
 * 该入口复用生成器的 schema 模式产物再读回 IR（与 `generateFromConfig` 的渲染面同源），
 * 因此 `:ir` 与 `mode:'schema'` 生成物在字段/列/按钮/弹窗上逐项对齐；写请求按 wrapper 约定
 * 由 `buildCrudHostFromConfig` 构造。`generateFromConfig` 本身也会在 schema 模式附上
 * `ir` / `irLosses`（同一实现，见 `crudIrFromSchema`）。
 */
import type { CrudHostSpec, CrudPageIR, CrudProjectionLoss } from '@es-plus/core'
import { crudIrFromSchema } from './crud-ir-host.js'
import { generateFromConfig } from './structured-generator.js'
import type { StructuredCrudConfig } from './structured-config.schema.js'

export interface CrudIrFromConfigResult {
  ir: CrudPageIR
  host: CrudHostSpec
  /** schema → IR 的读回损失（逃生舱/旧版键/出处键等）。 */
  losses: CrudProjectionLoss[]
  /** 生成器在 schema 模式给出的告警（与 `generateFromConfig` 同一份）。 */
  warnings: string[]
}

export function crudIrFromConfig(config: StructuredCrudConfig): CrudIrFromConfigResult {
  const result = generateFromConfig({ ...config, mode: 'schema' })
  if (!result.schema) {
    throw new Error('crudIrFromConfig: schema 模式未产出 pageSchema（generateFromConfig 契约被破坏）')
  }
  const { ir, host, losses } = crudIrFromSchema(result.schema as Record<string, unknown>, config)
  return { ir, host, losses, warnings: [...result.warnings] }
}
