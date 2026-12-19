#!/usr/bin/env node
/**
 * 提交前自检（不依赖 git 状态，只查「交付物是否齐全、是否自洽」）。
 *
 * 为什么要有这个脚本：本批改动横跨 9 个包 + 3 个站点 + 44 份 changeset，
 * 「该提交的都在这」这件事不能靠人记。它检查三件容易漏的：
 *
 *   1. **changeset 自洽**：每份都有 frontmatter、包名真实、正文能说明白（≥40 字符）。
 *      漏了 frontmatter 的 changeset 会让 `changeset version` 直接跳过该条 —— 静默丢版本说明。
 *   2. **交付文档齐全**：审计报告 / 缺陷清单 / 执行方案 / 执行记录 / 收口状态 / 最终验收。
 *      这些是给读者的入口，缺一份就等于一条线索断了。
 *   3. **关键生成物存在**：三站 llms.txt、三站版本矩阵、三站适用卡片、两站高亮配置。
 *      它们是「生成器写出来的东西」，本地缺了会让守卫在别人机器上才变红。
 *
 * 用法：node scripts/check-delivery-complete.mjs
 * 退出码：0 = 齐全；1 = 有缺口。
 */
import { readdirSync, readFileSync } from 'node:fs'

const problems = []
const fail = (m) => problems.push(m)

// 1. changeset 自洽
const pkgNames = new Set()
for (const dir of readdirSync('packages')) {
  try {
    pkgNames.add(JSON.parse(readFileSync(`packages/${dir}/package.json`, 'utf8')).name)
  } catch {
    /* 非包目录 */
  }
}
const csFiles = readdirSync('.changeset').filter((f) => f.endsWith('.md') && f !== 'README.md')
let bumps = 0
for (const f of csFiles) {
  const text = readFileSync(`.changeset/${f}`, 'utf8').replace(/\r\n/g, '\n')
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text)
  if (!m) {
    fail(`${f}: 缺 frontmatter（changeset version 会静默跳过这一条）`)
    continue
  }
  if (m[2].trim().length < 40) fail(`${f}: 正文过短（${m[2].trim().length} 字符），读者看不出改了什么`)
  for (const line of m[1].split('\n').filter(Boolean)) {
    const pm = /^"([^"]+)":\s*(major|minor|patch)$/.exec(line.trim())
    if (!pm) {
      fail(`${f}: 非法条目 ${JSON.stringify(line.trim())}`)
      continue
    }
    bumps++
    if (!pkgNames.has(pm[1])) fail(`${f}: 未知包名 ${pm[1]}`)
  }
}

// 2. 交付文档（2026-12-19 P2 清理：审计/执行记录已归档到 docs/internal/history/；根目录只留入口文档）
const DOCS = [
  'docs/internal/history/ES-PLUS-FULL-AUDIT-REPORT.md',
  'docs/internal/history/ES-PLUS-DEFECTS.xlsx',
  'docs/internal/history/ES-PLUS-EXECUTION-PLAN.md',
  'docs/internal/history/ES-PLUS-EXECUTION-LOG.md',
  'docs/internal/history/ES-PLUS-CLOSURE-STATUS.md',
  'docs/internal/history/ES-PLUS-FINAL-VERIFICATION.md',
  'docs/internal/history/ES-PLUS-COMMIT-CHECKLIST.md',
  // 交接必备：127 项逐条状态台账 + 剩余 4 项的决策建议。
  // 缺了这两个，接手的人只能看到"改了很多"，看不到"哪些还没做、为什么"。
  'docs/internal/history/ES-PLUS-DEFECT-STATUS.md',
  'docs/internal/history/ES-PLUS-REMAINING-DECISIONS.md',
  'docs/internal/GUARDS-INDEX.md',
]
for (const d of DOCS) {
  try {
    const size = readFileSync(d).length
    if (size < 1000) fail(`${d}: 内容过小（${size} 字节）`)
  } catch {
    fail(`${d}: 缺失`)
  }
}

// 3. 关键生成物
const ARTIFACTS = [
  'es-plus-docs/public/llms.txt',
  'es-pc/public/llms.txt',
  'es-eui/public/llms.txt',
  'es-plus-docs/src/data/generated/version-matrix.js',
  'es-pc/src/data/generated/version-matrix.js',
  'es-eui/src/data/generated/version-matrix.js',
  'es-plus-docs/src/data/generated/fit-guide.js',
  'es-pc/src/data/generated/fit-guide.js',
  'es-eui/src/data/generated/fit-guide.js',
  'es-pc/src/utils/highlight.mjs',
  'es-eui/src/utils/highlight.mjs',
]
for (const a of ARTIFACTS) {
  try {
    readFileSync(a)
  } catch {
    fail(`产物缺失: ${a}（运行对应生成器）`)
  }
}

if (problems.length) {
  console.error(`❌ 交付完整性自检失败（${problems.length} 项）`)
  for (const p of problems) console.error(`  - ${p}`)
  process.exit(1)
}
console.log(
  `✅ 交付完整：${csFiles.length} 份 changeset（${bumps} 个 bump 条目）· ` +
    `${DOCS.length} 份交付文档 · ${ARTIFACTS.length} 个关键生成物`,
)
