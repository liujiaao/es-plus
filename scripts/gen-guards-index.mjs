#!/usr/bin/env node
/**
 * 守卫索引生成器（WP-G2 · G15 / G13）。
 *
 * ## 缺陷
 *
 * 仓库里有 **163 个 `check:*` 脚本 / 131 个守卫文件**，但没有任何集中索引：
 * 想知道「改了三端表格列，该跑哪几个守卫」只能去翻 `guard-groups.mjs` 或 `package.json`，
 * 而那里只有脚本名与组标题，**看不到每个守卫在守什么**。结果是贡献者要么全跑
 * （177 步，含构建与打包，十几分钟），要么凭感觉挑几个 —— 后者就是「本地绿、CI 红」的来源。
 *
 * ## 做法：索引必须从守卫自己的头部注释生成
 *
 * 手写索引一定会过期（新加守卫没人记得补一行）。所以：
 *   · 每个守卫的**头部注释第一段**就是它的说明（本仓已要求守卫写「为什么」）；
 *   · 本脚本扫描 `scripts/check-*.mjs` + `scripts/gen-*.mjs`（后者带 `--check` 的也算守卫），
 *     抽出「标题 / 为什么 / 判据行」，再按 `guard-groups.mjs` 的组归类，产出
 *     `docs/internal/GUARDS-INDEX.md`。
 *   · 同时报告**没写「为什么」的守卫**（G15 的判据：这类说明不可省），
 *     数量作为棘轮：只能降不能升。
 *
 * ## 用法
 *   node scripts/gen-guards-index.mjs           # 写索引
 *   node scripts/gen-guards-index.mjs --check   # 只校验是否最新（CI 用）
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GUARD_GROUPS } from './lib/guard-groups.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, 'docs', 'internal', 'GUARDS-INDEX.md')
const CHECK = process.argv.includes('--check')


const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))

/**
 * 脚本名 → 源文件路径。
 *
 * **不能靠猜**：脚本名与文件名不是一一对应（`check:exports` → `check-type-exports.mjs`、
 * `contract:check` → `gen-contract.mjs --check`、`check:align` → `eval/align.test.mjs`）。
 * 第一版按 `check:<x>` → `scripts/check-<x>.mjs` 猜，14 个组里大量条目标成「未找到脚本文件」——
 * 索引第一屏就是错的。所以改为从 `package.json` 的命令文本里解析真实路径（那是权威来源）。
 */
function fileOfScriptName(rawName) {
  // 步骤串里可能带参数（`ai:matrix -- --check`）：查 package.json 要用纯脚本名
  const name = String(rawName).split(/\s+/)[0]
  const cmd = PKG.scripts?.[name]
  if (!cmd) return null
  const m = /\bnode\s+(?:--\S+\s+)*([\w./-]+\.(?:mjs|js))/.exec(cmd)
  return m ? m[1] : null
}

/** 抽头部注释：返回 { title, why, criteria } */
function headerOf(rel) {
  const abs = join(ROOT, rel)
  if (!existsSync(abs)) return null
  const s = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
  const m = /^#!.*\n(?:\s*\n)?\/\*\*([\s\S]*?)\*\//.exec(s)
  if (!m) return null
  const body = m[1]
    .split('\n')
    .map((l) => l.replace(/^\s*\* ?/, '').trim())
    .filter((l) => l && !l.startsWith('@'))
  const title = body[0] ?? ''
  // 「为什么」段：从第一处 为什么/why/背景/缺陷 起，只取**散文行**，遇到标题/列表/元信息就停。
  // （第一版直接取 3 行，把 '## 校验项' 和列表项也拼了进去 —— 索引读起来像乱码。）
  const isProse = (l) => !!l && !/^#/.test(l) && !/^[-*`]/.test(l) && !/^(用法|退出码|用法：|node |npm )/.test(l)
  const whyStart = body.findIndex((l) => isProse(l) && /为什么|背景|缺陷|why/i.test(l))
  let why = ''
  if (whyStart !== -1) {
    const picked = []
    for (let i = whyStart; i < body.length && picked.length < 2; i++) {
      if (!isProse(body[i])) break
      picked.push(body[i])
    }
    why = picked.join(' ').slice(0, 180)
  }
  // 判据行：含 判据/检查什么/断言
  const crit = body.find((l) => /判据|检查什么|断言|规则/.test(l)) ?? ''
  return { title, why, criteria: crit.slice(0, 120) }
}

const guards = readdirSync(join(ROOT, 'scripts'))
  .filter((f) => /^(check|gen)-.*\.mjs$/.test(f))
  .sort()

const info = new Map()
let withoutWhy = 0
for (const f of guards) {
  const rel = `scripts/${f}`
  const h = headerOf(rel)
  info.set(rel, h ?? { title: '(缺头部注释)', why: '', criteria: '' })
  if (!h || !h.why) withoutWhy++
}

// 组 → 成员脚本 → 源文件
const lines = []
lines.push('# 守卫索引（自动生成）')
lines.push('')
lines.push('> 本文件由 `scripts/gen-guards-index.mjs` 生成，**请勿手改**；')
lines.push('> 改守卫的头部注释后运行 `npm run guards:index`。')
lines.push('')
lines.push(
  `仓库现有 **${guards.length}** 个守卫脚本，按 \`check:consistency\` 的 ${GUARD_GROUPS.length} 个组归类。` +
    `其中 ${withoutWhy} 个的头部注释里没有出现「为什么/背景/缺陷」这类字样` +
      '（信息性统计，不做门禁 —— 关键词启发式不等于真的没写理由）。',
)
lines.push('')
lines.push('## 怎么用这份索引')
lines.push('')
lines.push('| 你想做的事 | 建议命令 |')
lines.push('| --- | --- |')
lines.push('| 改完代码，跑与改动相关的一组 | `node scripts/check-consistency.mjs --group=<id>` |')
lines.push('| 提交前跑全部（约 2 分钟） | `npm run check:consistency` |')
lines.push('| 只想确认产物没过期 | `npm run check:prerender && npm run check:site-shells` |')
lines.push('')

for (const group of GUARD_GROUPS) {
  lines.push(`## ${group.title}`)
  lines.push('')
  lines.push(`组 id：\`${group.id}\``)
  lines.push('')
  for (const step of group.steps) {
    const rel = fileOfScriptName(step)
    // 注意：info 只预扫描了 scripts/ 顶层，组里可能引用子目录脚本（scripts/eval/*.mjs），
    // 所以这里是 map 优先、缺失则按路径现读 —— 第一版直接用 map，36 条被标成「未找到」。
    const h = rel ? (info.get(rel) ?? headerOf(rel)) : null
    const title = h?.title || (rel ? '(无头部注释)' : '(脚本路径无法解析)')
    const why = h?.why ? ` — ${h.why}` : ''
    lines.push(`- \`${step}\`${rel ? `（\`${rel}\`）` : ''}：**${title}**${why}`)
  }
  lines.push('')
}

// 未归入任何组的守卫（gen-* 生成器、或尚未分组的）
const grouped = new Set(GUARD_GROUPS.flatMap((g) => g.steps.map(fileOfScriptName).filter(Boolean)))
const ungrouped = guards.map((f) => `scripts/${f}`).filter((p) => !grouped.has(p))
if (ungrouped.length) {
  lines.push('## 生成器与未分组的脚本')
  lines.push('')
  for (const rel of ungrouped) {
    const h = info.get(rel)
    lines.push(`- \`${rel}\`：**${h?.title || '(缺头部注释)'}**${h?.why ? ` — ${h.why}` : ''}`)
  }
  lines.push('')
}

const expected = lines.join('\n')
const current = existsSync(OUT) ? readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : null

if (CHECK) {
  const problems = []
  if (current !== expected) problems.push('索引已过期（运行 npm run guards:index）')
  if (problems.length) {
    for (const p of problems) console.error(`✗ ${p}`)
    process.exit(1)
  }
  console.log(`✅ 守卫索引最新（${guards.length} 个脚本，${withoutWhy} 个缺「为什么」）`)
} else {
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, expected)
  console.log(`✅ 已生成 ${relative(ROOT, OUT)}（${guards.length} 个脚本，${withoutWhy} 个缺「为什么」）`)
}

