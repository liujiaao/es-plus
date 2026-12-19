#!/usr/bin/env node
/**
 * 发布前强预检（release:preflight，P0-3 / P0-4）。
 *
 * ## 为什么单独一个入口
 *
 * 发版前有三类事实必须同时成立，而它们的守卫分散在不同脚本里：
 *   1. 发布态、版本、README / 横幅、release-history 与 `facts.json` 彼此不打架
 *      （`scripts/check-release-state.mjs`）；
 *   2. eval 产物是**完整、当前、足够新**的测量 —— 默认一致性链对过期只警告（避免外部模型 /
 *      中继故障阻断文档部署），发版前必须强制（`scripts/check-eval-freshness.mjs --release`）；
 *   3. 没有未消费 changeset（`publish.yml` 会拒绝；`changeset version` 应已执行）。
 *
 * 一次跑完、逐项报告、不因前一项失败而遮住后一项（与 `check:consistency` 的分组 runner 同一理念）。
 * 它**不**跑全量 `check:consistency`、不触发付费 eval、不发布、不部署、不改文件。
 *
 * 用法：
 *   npm run release:preflight
 *   node scripts/release-preflight.mjs
 *
 * 退出码：0 = 三项都通过（可有警告）；1 = 至少一项失败。
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './lib/front-door.mjs'

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(
    [
      '发布前强预检（release:preflight）',
      '',
      '步骤：',
      '  1. check:release-state（发布态 / release-history / facts.json 新鲜度）',
      '  2. check:eval-freshness --release（过期 / 不完整 / 指纹不符全部硬失败）',
      '  3. changeset 清点（必须为 0；发布前先 npx changeset version）',
      '',
      '不触发付费 eval、不发布、不部署；全量一致性请另跑 npm run check:consistency。',
    ].join('\n')
  )
  process.exit(0)
}

const failures = []
const step = (title, fn) => {
  console.log(`\n── ${title} ─────────────────────────────────────────────`)
  const ok = fn()
  if (!ok) failures.push(title)
  return ok
}

const runNode = (script, args = []) => {
  const res = spawnSync(process.execPath, [script, ...args], { cwd: ROOT, stdio: 'inherit' })
  return res.status === 0
}

// 0) 信息头：发布事实（只读；缺失时交给 check:release-state 报）
try {
  const factsRel = join(ROOT, 'docs', 'product', 'facts.json')
  if (existsSync(factsRel)) {
    const facts = JSON.parse(readFileSync(factsRel, 'utf8'))
    console.log(
      `发布事实：${facts.release?.version}（${facts.release?.date} · ${facts.release?.status}）· ` +
        `tools ${facts.tools?.full}/${facts.tools?.frontDoor}（上一版 ${facts.previousTools?.full}/${facts.previousTools?.frontDoor}）· ` +
        `eval ${facts.eval?.ratePercent}% · ${facts.eval?.artifactSource}/${facts.eval?.runId ?? 'runId=null'} @ ${facts.eval?.measuredAt}`
    )
    if (facts.eval && (facts.eval.artifactSource !== 'ci' || facts.eval.runId == null)) {
      console.warn(
        '⚠ 当前 eval 产物不是 nightly CI 产出（artifactSource/runId 如上）；若已超过新鲜度上限，第 2 步会硬失败。' +
          '刷新方式：恢复 eval-llm.yml 或手动 npm run eval:llm。'
      )
    }
  }
} catch (err) {
  console.warn(`⚠ 读 facts.json 失败：${err.message}（交给第 1 步判定）`)
}

const dirty = spawnSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' })
if (dirty.status === 0 && dirty.stdout.trim()) {
  console.warn('⚠ 工作区有未提交改动；本次预检仍会继续，但正式发版前请先提交/确认。')
}

let failed = false

// 1) 发布态 + 发布历史 + facts 新鲜度
if (!step('1/3 发布态与发布事实守卫（check:release-state）', () => runNode('scripts/check-release-state.mjs'))) {
  failed = true
}

// 2) eval 强校验（--release：过期 / 不完整 / 指纹缺失或不符全红）
if (
  !step('2/3 eval 强校验（check-eval-freshness --release）', () =>
    runNode('scripts/check-eval-freshness.mjs', ['--release'])
  )
) {
  failed = true
}

// 3) changeset：发布前必须已消费
if (
  !step('3/3 changeset 消费检查', () => {
    const dir = join(ROOT, '.changeset')
    const pending = existsSync(dir)
      ? readdirSync(dir).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md')
      : []
    if (pending.length) {
      console.error(
        `✗ 还有 ${pending.length} 个未消费 changeset：${pending.join(', ')}\n` +
          '  发版前先运行：npx changeset version（并提交版本变更）；publish.yml 也会拒绝未消费 changeset。'
      )
      return false
    }
    console.log('✅ 未消费 changeset = 0')
    return true
  })
) {
  failed = true
}

console.log('\n──────────────────────────────────────────────────────────')
if (failed) {
  console.error(`❌ release:preflight 失败（${failures.length} 项）：`)
  for (const f of failures) console.error(`  - ${f}`)
  process.exit(1)
}
console.log('✅ release:preflight 通过：发布态 / release-history / facts 一致，eval 强校验通过，changeset 已清零。')
