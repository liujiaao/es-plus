/**
 * 唯一配置准备管线：`normalize → repair（有界）→ 严格校验`。
 *
 * 背景（Wave 3 · A1）：这条管线此前在四个宿主各写一遍，强度不同 ——
 * MCP / CLI 走 `validateAndRepair`（含 unknown-keys），
 * 而文档站与 eval 只做 `StructuredCrudConfigSchema.safeParse`：
 * 于是同一份含拼错键的配置，在 MCP 被拒绝、在站点却「校验通过」（键被静默 strip）。
 *
 * 本函数把三步固定成一条管线并返回**每一步的产物**，宿主不再自行拼装：
 *   1. `normalizeConfig` —— 别名 / 搬迁 / 弹窗简写（`repairConfig` 内部已先归一）；
 *   2. `repairConfig` —— 只接受「issue 数严格下降」的形状修复，绝不猜拼写；
 *   3. `validateAndRepair` —— 权威 Zod 判定 + 未知键 did-you-mean。
 *
 * 纪律：**只判不改语义**。`changes` 只是回显「改了什么」，调用方可以选择拒绝；
 * 本函数不会把 `inQuery` 之类省略键补成显式默认值（那会改写输入语义）。
 */
import { repairConfig, type ConfigRepair } from './repair-config.js'
import type { ConfigRename } from './normalize-config.js'
import { validateAndRepair } from './validate-and-repair.js'
import type { ValidationResult } from './schema-validator.js'

export interface PreparedConfig {
  /** 归一 + 有界修复后的配置（即使校验失败也返回，供宿主回显修复结果）。 */
  config: unknown
  /** 人话变更清单（别名 / 搬迁 / 形状修复），空数组 = 零改动。 */
  changes: string[]
  /** 结构化：别名 / 搬迁记录（宿主可自行决定文案）。 */
  renames: ConfigRename[]
  /** 结构化：形状修复记录。 */
  repairs: ConfigRepair[]
  /** 权威严格判定（Zod issues + 未知键 + 建议）。 */
  validation: ValidationResult
}

export function prepareConfig(raw: unknown): PreparedConfig {
  const repaired = repairConfig(raw)
  const validation = validateAndRepair(repaired.config)
  const changes = [
    ...repaired.renames.map((r) => `${r.from} → ${r.to}（${r.note}）`),
    ...repaired.repairs.map((r) => `${r.path}: ${r.note}（${r.kind}）`),
  ]
  return {
    config: repaired.config,
    changes,
    renames: repaired.renames,
    repairs: repaired.repairs,
    validation,
  }
}
