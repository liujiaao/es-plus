#!/usr/bin/env node
/**
 * 需求覆盖对账的常驻守卫（Wave 3·B1）。
 *
 * 两条断言，缺一不可：
 *   1. **不误报**：对全部 golden 语料，用 `nl` 当 spec、`gold config` 当产物跑对账，
 *      `missing` 必须为空（gold 不可能漏掉自己 NL 里说了的东西）。
 *   2. **不恒真**：对每个「已覆盖」requirement 做一次变异（删动作 / 把字段踢出该面），
 *      对账必须把它报成 `missing`。捕获率 < 100% 即红。
 *
 * 任何一条单独都能被平凡满足（永远返回空 / 永远返回 missing），两条一起才咬得住。
 *
 * 允许的例外：`ALLOWLIST` 里每条必须带原因（语料矛盾 / 已知不可判定），禁止无原因增长。
 */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { checkRequirementCoverage, coverageTargetOfConfig } from '@es-plus/shared'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const CASES = join(ROOT, '__tests__/golden/cases')

/** `file → token` 的例外（必须写原因）。 */
const ALLOWLIST = new Map([
  // 例：['12-role.json', ['constraint:range', '「数据权限范围」是字段名，不是区间要求']],
])

let failed = false
const fail = (msg) => {
  failed = true
  console.error(`❌ ${msg}`)
}

const cases = readdirSync(CASES)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, raw: JSON.parse(readFileSync(join(CASES, f), 'utf8')) }))
  .filter(({ raw }) => raw?.nl && Array.isArray(raw?.config?.fields))

// ── 1. 不误报 ────────────────────────────────────────────────────────────
let fp = 0
for (const { file, raw } of cases) {
  const r = checkRequirementCoverage(raw.nl, coverageTargetOfConfig(raw.config))
  const allowed = new Set(ALLOWLIST.get(file) ?? [])
  for (const m of r.missing) {
    if (allowed.has(m.token)) continue
    fp += 1
    fail(`${file}: gold 被判缺 ${m.token}（「${m.evidence}」）—— 语料矛盾或抽取器误报，二选一修掉`)
  }
}
console.log(`✓ precision: ${cases.length} cases scanned, ${fp} false positive(s)`)

// ── 2. 不恒真（变异召回） ─────────────────────────────────────────────────
let mutated = 0
let caught = 0
for (const { file, raw } of cases) {
  const base = checkRequirementCoverage(raw.nl, coverageTargetOfConfig(raw.config))
  for (const item of base.covered) {
    const cfg = structuredClone(raw.config)
    if (item.kind === 'verb') {
      const verb = item.token.slice('verb:'.length)
      cfg.actions = (cfg.actions ?? []).filter((a) => a !== verb)
      if (!cfg.actions.length) cfg.actions = ['__none__']
    } else if (item.kind === 'field') {
      const [, surface, token] = item.token.split(':')
      const field = cfg.fields.find(
        (x) => (x.label ?? '').includes(token) || token.includes(x.label ?? ''),
      )
      if (!field) continue
      field[surface] = false
    } else {
      continue
    }
    const after = checkRequirementCoverage(raw.nl, coverageTargetOfConfig(cfg))
    mutated += 1
    if (after.missing.some((m) => m.token === item.token)) caught += 1
    else fail(`${file}: 变异后未报 ${item.token} —— 对账是恒真的`)
  }
}
if (mutated === 0) fail('变异样本为 0：语料或抽取器失效，守卫无法证明任何事')
else if (caught !== mutated) fail(`变异召回 ${caught}/${mutated}`)
else console.log(`✓ recall: ${caught}/${mutated} mutations caught`)

process.exit(failed ? 1 : 0)
