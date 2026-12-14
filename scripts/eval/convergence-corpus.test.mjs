import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { StructuredCrudConfigSchema } from '@es-plus/shared'
import { scoreAll } from './scorers.mjs'

/**
 * A24 收敛腿压测（确定性、离线、无需 API key）。
 *
 * 这个测试回答的是「收敛腿到底有没有被压测」，而不是「模型今天表现如何」。
 * 做法：用 gold 反推一个**结构化 turn-0**（去掉所有 refinements 目标维度），
 * 然后逐轮把对应维度补回去，断言 `exactIntentScoped` **恰好在最后一轮**才为真。
 *
 *   · 若语料只有 1 条 refinement（本轮修复前的 30 个用例），firstTurn 最多为 1；
 *   · 现在必须有 2 轮与 3 轮的用例，且各自「最后一轮才收敛」。
 *
 * 为什么用 gold 反推而不是等真模型：真模型的收敛轮次是**观测值**，会受模型能力影响；
 * 而「语料是否具备 2–3 轮结构」是**设计事实**，必须能被离线钉死 —— 否则改坏语料
 * （删掉一条 refinement）不会有人发现。
 */
const DIR = '__tests__/golden/cases'
const CONV_KEYS = ['permissions', 'tableBtns', 'operationColumn']

const cases = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ file: f, json: JSON.parse(readFileSync(join(DIR, f), 'utf8')) }))
  .filter((c) => Array.isArray(c.json.refinements))

let failures = 0
const broken = (msg) => {
  failures++
  console.error(`  ✗ ${msg}`)
}
const check = (cond, msg) => {
  if (!cond) broken(msg)
}

// ── 1) 规模：收敛语料数必须高于地板，且 2/3 轮各有足够样本（A27） ─────────
{
  const total = cases.length
  const two = cases.filter((c) => c.json.refinements.length === 2).length
  const three = cases.filter((c) => c.json.refinements.length >= 3).length
  console.log(`[conv-corpus] 收敛语料 ${total} 条（2 轮 ${two} / 3 轮 ${three}）`)
  check(total >= 40, `收敛语料只有 ${total} 条，低于 A27 的「样本必须有富余」要求（≥40）`)
  check(two >= 6, `2 轮用例只有 ${two} 条（<6）—— 收敛腿的中段没被压测`)
  check(three >= 4, `3 轮用例只有 ${three} 条（<4）—— K=3 的上沿没被压测`)
}

// ── 2) 每条多轮用例：结构化模拟「最后一轮才收敛」 ─────────────────────────
{
  for (const { file, json } of cases) {
    const n = json.refinements.length
    if (n < 2) continue

    const parsed = StructuredCrudConfigSchema.safeParse(json.config)
    if (!parsed.success) {
      broken(`${file}: gold 配置过不了 StructuredCrudConfigSchema（${parsed.error.issues[0]?.message}）`)
      continue
    }
    const gold = parsed.data
    const mask = { pinnedDims: Array.isArray(json.pinnedDims) ? json.pinnedDims : [] }

    // turn-0：去掉所有被更正的目标维度（模拟「初版 NL 没提这些」）
    const targets = json.targets ?? []
    check(
      targets.length >= 2,
      `${file}: targets 只有 ${targets.length} 个 —— 多轮语料必须至少两个「不可猜」目标维度`,
    )
    const pred0 = structuredClone(gold)
    for (const t of targets) delete pred0[t]

    const seq = [scoreAll(gold, pred0, mask).exactIntentScoped]
    // 逐轮把目标维度补回（更正后模型「照做」等价于该维度变成 gold 值）
    for (const t of targets) {
      const next = structuredClone(gold)
      // 未更正的维度继续保持缺失 —— 这才是「第 k 轮还没收敛」的语义
      const remaining = targets.slice(targets.indexOf(t) + 1)
      for (const r of remaining) delete next[r]
      seq.push(scoreAll(gold, next, mask).exactIntentScoped)
    }

    const firstTurn = seq.findIndex((v) => v === true)
    check(
      firstTurn === seq.length - 1,
      `${file}: 期望第 ${seq.length - 1} 轮才收敛，实际 firstTurn=${firstTurn}（seq=${JSON.stringify(seq)}）`,
    )
    check(n === targets.length, `${file}: refinements ${n} 条 ≠ targets ${targets.length} 个 —— 更正与目标维度必须一一对应`)
    console.log(`[conv-corpus] ${file}: ${n} 轮，模拟 last-turn-only 收敛 ✓`)
  }
}

// ── 3) 目标维度必须是「不可猜」的形态（这是结构性多轮的前提） ─────────────
{
  for (const { file, json } of cases) {
    if ((json.targets ?? []).length < 2) continue
    const hasPerm = !!json.config.permissions && Object.keys(json.config.permissions).length > 0
    const hasBtn = Array.isArray(json.config.tableBtns) && json.config.tableBtns.length > 0
    if (!hasPerm) broken(`${file}: 缺 permissions —— 权限码是最有效的「不可猜」维度`)
    if (!hasBtn) broken(`${file}: 缺 tableBtns —— 导出按钮的文案/code 是第二轮的载体`)
    // 目标维度不得出现在初版 NL 里（否则 turn-0 就可能直接命中，多轮设计失效）
    const statedText = `${json.nl} ${json.nlEn ?? ''}`
    if (/权限码|code\s*\d{4}|导出/.test(statedText)) {
      broken(`${file}: 初版 NL 透露了目标维度（权限码/code/导出）—— 多轮设计会退化`)
    }
    // 3 轮用例必须有自定义行按钮（否则 operationColumn 与 actions 派生等价，第三轮无意义）
    if ((json.targets ?? []).includes('operationColumn')) {
      const oc = json.config.operationColumn
      check(!!oc && Array.isArray(oc.btns) && oc.btns.some((b) => !['查看', '编辑', '删除'].includes(b.name)), `${file}: 3 轮用例的 operationColumn 必须是自定义行按钮`)
    }
  }
}

if (failures) {
  console.error(`\n[conv-corpus] FAILED: ${failures} 处断言未过`)
  process.exit(1)
}
console.log('\n[conv-corpus] OK — 2/3 轮收敛语料具备结构性压测能力（离线可验证）')
