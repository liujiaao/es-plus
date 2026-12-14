#!/usr/bin/env node
/**
 * 同步代码高亮配置到两子站（WP-S2 · S14）。
 *
 * ## 缺陷
 *
 * 主站有 `es-plus-docs/src/utils/highlight.mjs`（highlight.js 按需注册 11 种语言），
 * 两个子站的 `code-block.js` **也**支持高亮（`renderCodeBlockHtml({ highlighted })`），
 * 注释里写着「高亮 HTML 由调用方传进来」—— 但子站里**没有高亮器**，
 * 调用处也**没传 `highlighted`**，于是子站的每个代码块都是纯文本。
 *
 * 这是 S13/S14 里唯一真实缺口（`DocSearch` 三站都有，S13 已成立）。
 *
 * ## 为什么用生成物同步而不是各写一份
 *
 * 「注册哪些语言」是一条**会过期的判断**：主站因为内容里出现新 fence 语言而
 * `registerLanguage` 加一行时，子站若各有一份副本就会漏 —— 而漏的表现是
 * 「那种语言的代码块没有颜色」，没人会报错。所以这里把主站的配置**复制**成
 * 子站的生成物（逐字节由 `check-code-highlight.mjs` 比对）。
 *
 * 子站与主站内容不同（子站只展示示例源码），但注册集合是超集性质 ——
 * 多注册几种语言的代价是几 KB，判据（≤40 种）仍然守住。
 *
 * 用法：node scripts/sync-highlight.mjs [--check]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = 'es-plus-docs/src/utils/highlight.mjs'
const TARGETS = ['es-pc/src/utils/highlight.mjs', 'es-eui/src/utils/highlight.mjs']

// token 着色的 **CSS** 也要同步：只有 JS 注册语言、没有这套样式，子站会得到
// 「有 hljs-* 类名但没有任何颜色」的状态 —— 比完全不高亮更难排查。
const THEME_SOURCE = 'docs/theme/hljs-theme.scss'
const THEME_TARGETS = ['es-pc/src/styles/hljs-theme.scss', 'es-eui/src/styles/hljs-theme.scss']

const isCheck = process.argv.includes('--check')

/** 生成物 = 主站配置 + 一段「这是派生文件」的头注 */
function build() {
  const src = readFileSync(join(ROOT, SOURCE), 'utf8').replace(/\r\n/g, '\n')
  const header = `// 本文件由 scripts/sync-highlight.mjs 从主站 ${SOURCE} 生成，请勿手改。\n// 为什么是复制而不是各写一份：注册语言集合会随内容新增而变，副本漏改的表现是\n// 「某种语言的代码块没有颜色」—— 不会有任何报错。改动请改主站那份，再跑 npm run highlight:sync。\n\n`
  return header + src
}

const expected = build()
let changed = 0
for (const rel of TARGETS) {
  const abs = join(ROOT, rel)
  if (!existsSync(abs)) {
    if (isCheck) {
      console.error(`✗ ${rel} 不存在（运行 npm run highlight:sync）`)
      changed++
      continue
    }
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, expected)
    changed++
    console.log(`✎ 已写入 ${rel}`)
    continue
  }
  const current = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
  if (current === expected) continue
  changed++
  if (isCheck) {
    console.error(`✗ ${rel} 与主站高亮配置不一致（运行 npm run highlight:sync）`)
    continue
  }
  writeFileSync(abs, expected)
  console.log(`✎ 已更新 ${rel}`)
}

// ── 主题样式 ────────────────────────────────────────────────────────────
const themeSrc = readFileSync(join(ROOT, THEME_SOURCE), 'utf8').replace(/\r\n/g, '\n')
for (const rel of THEME_TARGETS) {
  const abs = join(ROOT, rel)
  if (!existsSync(abs)) {
    if (isCheck) {
      console.error(`✗ ${rel} 不存在（运行 npm run highlight:sync）`)
      changed++
      continue
    }
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, themeSrc)
    changed++
    console.log(`✎ 已写入 ${rel}`)
    continue
  }
  const current = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
  if (current === themeSrc) continue
  changed++
  if (isCheck) {
    console.error(`✗ ${rel} 与 ${THEME_SOURCE} 不一致（运行 npm run highlight:sync）`)
    continue
  }
  writeFileSync(abs, themeSrc)
  console.log(`✎ 已更新 ${rel}`)
}

if (isCheck) {
  if (changed) process.exit(1)
  console.log('✅ 子站高亮配置与主题均与主站一致')
} else {
  console.log(changed ? `✅ 已同步 ${changed} 个子站高亮文件` : '✅ 已是最新')
}
