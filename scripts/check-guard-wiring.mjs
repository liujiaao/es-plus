#!/usr/bin/env node
/**
 * 守卫接线检查（WP-G1 · 承接 G 系列）。
 *
 * ## 缺陷：定义了却没人跑的守卫
 *
 * 本仓的失效形态里最常见的一种不是「守卫写错」，而是**守卫根本没被执行**：
 * `package.json` 里 `check:*` 有 164 个，一致性链只跑其中一部分。
 * 实测发现 `check:bundle-budget` 长期**红着**却没人知道 —— 它不在链里、也不在任何
 * workflow 里。这类守卫的失败不会有人看到，等于不存在。
 *
 * ## 判据（三分法，穷尽）
 *
 * `package.json` 里每个 `check:*` 必须属于下列之一：
 *   1. **在一致性链里**（`guard-groups.mjs` 的步骤，允许带参数）；
 *   2. **在某个 workflow 里被直接调用**（例如需要站点构建产物的守卫，只能在构建后跑）；
 *   3. **在下面的 EXCLUDED 名单里，且写明理由**（工具类、被别项覆盖）。
 *
 * 新增一个 `check:*` 却三处都没登记 → 判红。这是「守卫必须有人跑」的机械保证。
 *
 * 退出码：0 = 全部接线；1 = 有孤儿守卫。
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'

const PKG = JSON.parse(readFileSync('package.json', 'utf8'))
const { GUARD_GROUPS } = await import('./lib/guard-groups.mjs')

/**
 * 允许「不在链里」的脚本 + 理由。
 *
 * 每条都必须说清**谁在跑它**；写不出「谁跑」的，就应该接进链里。
 */
const EXCLUDED = {
  'check:consistency': '聚合入口（就是链本身）',
  'check:consistency:legacy': '旧链字符串，由 runner 与 guard-groups 比对，不由人跑',
  'check:consistency:list': '列出组与步骤的工具（--list），不是判据',
  'check:prerender': '需要主站 dist 与预渲染产物；在 typecheck.yml 的 site-artifacts job 里跑',
  'check:bundle-budget': '需要三站构建产物（首屏体积）；在 site-artifacts job 里跑',
  'check:rescore-parity': '需要 eval 产物；在 eval-drift.yml 夜间任务里跑',
  'check:site': '站点检查的短路径聚合入口（内容与链里各站点步重复）',
}

/** 链步骤可能带参数（`check:ai-cases -- --strict-coverage`），取第一段做脚本名 */
const chainScripts = new Set(GUARD_GROUPS.flatMap((g) => g.steps.map((s) => String(s).split(/\s+/)[0])))

const workflows = existsSync('.github/workflows')
  ? readdirSync('.github/workflows')
      .filter((f) => f.endsWith('.yml'))
      .map((f) => readFileSync(`.github/workflows/${f}`, 'utf8'))
      .join('\n')
  : ''

const problems = []
const allChecks = Object.keys(PKG.scripts).filter((k) => k.startsWith('check:'))
const stats = { chain: 0, workflow: 0, excluded: 0 }

for (const name of allChecks) {
  if (chainScripts.has(name)) {
    stats.chain++
    continue
  }
  if (workflows.includes(`npm run ${name}`)) {
    stats.workflow++
    continue
  }
  if (EXCLUDED[name]) {
    stats.excluded++
    continue
  }
  problems.push(
    `${name} 既不在一致性链、也不被任何 workflow 调用、也没登记在 EXCLUDED —— ` +
      '定义了没人跑的守卫等于不存在（check:bundle-budget 就曾长期红着没人知道）',
  )
}

// 反向：EXCLUDED 里的键必须真实存在（过期条目要点名删除，否则名单会悄悄变成垃圾桶）
for (const name of Object.keys(EXCLUDED)) {
  if (!PKG.scripts[name]) problems.push(`EXCLUDED 里的 ${name} 在 package.json 里已不存在 —— 请删掉这一条`)
}

// 反向：链里的步骤必须都有对应脚本（拼错的名字会让 runner 跑一个不存在的命令）
for (const group of GUARD_GROUPS) {
  for (const step of group.steps) {
    const name = String(step).split(/\s+/)[0]
    if (!PKG.scripts[name]) problems.push(`链步骤 ${step}（组 ${group.id}）在 package.json 里没有对应脚本`)
  }
}

if (problems.length) {
  console.error(`❌ 守卫接线检查失败（${problems.length} 项）`)
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}

console.log(
  `✅ 守卫接线完整：${allChecks.length} 个 check:* —— 链内 ${stats.chain} / workflow ${stats.workflow} / ` +
    `登记例外 ${stats.excluded}；链内步骤与 package.json 一一对应`,
)
