#!/usr/bin/env node
/**
 * 守卫：`fail` 重复定义的棘轮（WP-G1 · G3）。
 *
 * ## 缺陷
 *
 * `scripts/` 下**每个守卫脚本各写一份**几乎一样的 `fail`（同一形态 67 次）。
 * 代价不是行数，是**约定会漂**：错误前缀有的 `❌` 有的 `✗`、退出码有的
 * `process.exit(1)` 有的 `process.exitCode = 1`、空扫描有的报绿有的报红。
 * 更麻烦的是**迁移成本**：想统一判据得在 99 个文件里各改一遍，于是没人改。
 *
 * ## 为什么用棘轮而不是一次改完
 *
 * 形态并不真的相同：有的用 `failed = true`，有的 `failures.push(msg)`，
 * 还有的在 `fail` 里做额外统计。用正则批量改异构代码会改坏语义 ——
 * 本轮实测：20 个「同形态」脚本里批量迁移时 8 个行为改变（退出码 0→1），
 * 被自动回滚。所以策略是**只迁行为可验证等价的**，并把余量记成棘轮：
 *
 *   · 总数**不许增长**（新脚本要汇报就用 `scripts/lib/report.mjs`）；
 *   · 每迁完一批就下调 `BASELINE`（只许降，降了不许再升）。
 *
 * 退出码：0 = 合格；1 = 出现新的自建 fail 或计数超出基线。
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * 自建 fail 的脚本数上限。只许下调：
 *   - 首轮基线 99（2026-12-12 实测）；
 *   - 迁移 10 个同形态脚本后 → 89。
 * 下次迁移再改小这个数字即可（上限即当前实际数，无需维护名单）。
 */
const BASELINE = 89

function walk(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) {
      if (['node_modules', 'dist', '.git', 'build', 'coverage'].includes(e.name)) continue
      walk(p, out)
    } else if (e.name.endsWith('.mjs')) out.push(p)
  }
  return out
}

const scripts = walk(join(ROOT, 'scripts'))
const offenders = []
for (const abs of scripts) {
  const code = readFileSync(abs, 'utf8')
    .replace(/\r\n/g, '\n')
    // 去掉注释，避免把文档里提到的 `const fail =` 算进来
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
  if (/(?:function fail\s*\(|const fail\s*=|let fail\s*=)/.test(code)) {
    offenders.push(relative(ROOT, abs).replace(/\\/g, '/'))
  }
}

const used = offenders.length
console.log(`自建 fail 的脚本：${used}（上限 ${BASELINE}，scripts/ 共 ${scripts.length} 个脚本）`)

if (used > BASELINE) {
  console.error(
    `✗ 自建 fail 的脚本增加到 ${used} 个（上限 ${BASELINE}）。` +
      `新守卫请用 \`import { createReporter } from './lib/report.mjs'\` —— ` +
      `错误前缀与退出码要全仓一致，否则每条守卫的日志都要重新适应。`,
  )
  const known = new Set(offenders)
  console.error('  当前自建 fail 的文件（迁移一个就把 BASELINE 减一）：')
  for (const f of [...known].sort().slice(0, 12)) console.error('   -', f)
  process.exit(1)
}

if (used < BASELINE) {
  console.log(
    `⚠ 自建 fail 已降到 ${used}（基线 ${BASELINE}）—— 请把 BASELINE 改成 ${used}，` +
      `否则棘轮会松掉 ${BASELINE - used} 个位置。`,
  )
  process.exit(1)
}

console.log('✅ fail 重复定义未增长（棘轮有效；迁移后用 scripts/lib/report.mjs 汇报）')
