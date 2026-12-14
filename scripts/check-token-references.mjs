#!/usr/bin/env node
/**
 * 守卫：CSS 变量**引用必须已定义**（G8 的补充判据，2026-12 实证缺口）。
 *
 * ## 为什么需要（是上一轮自己撞出来的）
 *
 * `check-design-tokens` 只查「有没有写字面量颜色/尺寸」，**查不出「引用了不存在变量」**。
 * 而后者更隐蔽：
 *
 *   color: var(--text-color-placeholder);   ← 变量从未定义、也没有 fallback
 *
 * 这一行在浏览器里**不报错**，颜色静默退回继承值 —— 视觉上只是「颜色好像不太对」。
 * 上一轮我写组件总览页时用了 4 个不存在的令牌（`--es-radius-pill` /
 * `--es-shadow-card` / `--es-border-width` / `--es-success-bg`），
 * 其中有的带 fallback（能跑、看不出问题）、有的不带（直接失效）。
 * 设计令牌守卫全程是绿的 —— 因为「零字面量」不等于「引用有效」。
 *
 * ## 判据
 *
 * 扫描全仓 `var(--x)` 引用，与全仓 `--x:` 定义取差集。差集里的每一项必须：
 *   1. 在 `RUNTIME_PROVIDED` 里显式登记（库在运行时注入的变量），或
 *   2. 被修掉（改用已定义令牌 / 补定义）。
 *
 * ## 为什么允许「运行时注入」
 *
 * `--el-*` 是 Element Plus 自己的主题变量，由库在运行时写到 `:root` 或组件上；
 * `--es-plus-table-*` 是本库表格组件**通过 inline style 注入**的（见
 * `adapter-antdv/.../component.vue` 里 `'--es-plus-table-border': tableBorderColor.value`）。
 * 它们在本仓的 CSS 里查不到定义，但运行时真实存在 —— 判据必须能区分
 * 「库负责」与「我们漏了」，否则守卫要么全是假阳性、要么放过真缺陷。
 *
 * 退出码：0 = 无未定义引用；1 = 有，且未登记。
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SCAN_DIRS = ['docs', 'es-plus-docs/src', 'es-pc/src', 'es-eui/src', 'packages']
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'public', '.tmp-eval'])

/**
 * 运行时注入的变量（本仓 CSS 里查不到定义，但运行时真实存在）。
 *
 * 键 = 变量名前缀或全名；值 = 谁负责注入（写清楚，方便日后核对）。
 * **只减不增**的纪律：新增一条必须是真的「库负责」，不能用来掩盖我们自己的笔误。
 */
const RUNTIME_PROVIDED = {
  '--el-': 'Element Plus 的主题变量（库在运行时写入 :root / 组件样式）',
  '--es-plus-table-border':
    '本库 antdv 表格通过 inline style 注入（component.vue: \'--es-plus-table-border\': tableBorderColor.value）',
  '--es-plus-table-body-min-height':
    '本库 antdv 表格通过 inline style 注入（同上，tableBodyMinHeight）',
}

const failures = []
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}

function walk(dir, cb) {
  if (!existsSync(dir)) return
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, e.name)
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue
      walk(abs, cb)
    } else cb(abs)
  }
}

const defined = new Set()
const used = new Map()

for (const d of SCAN_DIRS) {
  walk(join(ROOT, d), (abs) => {
    const isStyle = /\.(css|scss)$/.test(abs)
    const isVue = /\.vue$/.test(abs)
    const isScript = /\.(js|ts)$/.test(abs)
    if (!isStyle && !isVue && !isScript) return
    const s = readFileSync(abs, 'utf8')
    const rel = relative(ROOT, abs).replace(/\\/g, '/')

    // 定义：任何 `--x:` 都算（CSS 声明 / JS 对象键 / inline style 键）
    for (const m of s.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1])
    // 引用：只统计样式里的 var()（脚本里 `var(--x)` 可能是字符串模板，也算一种引用）
    for (const m of s.matchAll(/var\((--[\w-]+)/g)) {
      if (!used.has(m[1])) used.set(m[1], new Set())
      used.get(m[1]).add(rel)
    }
  })
}

if (defined.size === 0 || used.size === 0) {
  console.error(
    `❌ 扫描面为空（定义 ${defined.size} / 引用 ${used.size}）—— 目录改名了？本守卫正在空转`,
  )
  process.exit(1)
}

for (const [name, files] of used) {
  if (defined.has(name)) continue
  const providedBy = Object.entries(RUNTIME_PROVIDED).find(([k]) => (k.endsWith('-') ? name.startsWith(k) : name === k))
  if (providedBy) continue
  const sample = [...files].slice(0, 3).join(', ')
  fail(
    `引用了未定义的 CSS 变量 ${name}（${files.size} 处：${sample}）—— ` +
      `浏览器不会报错，样式会静默失效。改用已定义令牌，或（若由运行时注入）登记到 RUNTIME_PROVIDED`,
  )
}

// 反向：RUNTIME_PROVIDED 里登记过、但现在没人用了 → 提醒清理（防止豁免过期）
for (const [key, why] of Object.entries(RUNTIME_PROVIDED)) {
  const stillUsed = [...used.keys()].some((n) => (key.endsWith('-') ? n.startsWith(key) : n === key))
  if (!stillUsed) {
    console.warn(`! RUNTIME_PROVIDED 的 ${key} 已无人引用 —— 可以删掉这条豁免（${why}）`)
  }
}

if (failures.length) {
  console.error(`\nCSS 变量引用检查失败（${failures.length} 个未定义变量）`)
  process.exit(1)
}

const runtimeCount = [...used.keys()].filter((n) => !defined.has(n)).length
console.log(
  `✅ CSS 变量引用检查：${used.size} 个引用变量都有定义（本仓定义 ${defined.size} 个；` +
    `运行时注入 ${runtimeCount} 个，已登记 ${Object.keys(RUNTIME_PROVIDED).length} 条豁免）`,
)
