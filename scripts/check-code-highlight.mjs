#!/usr/bin/env node
/**
 * 守卫：子站代码高亮真的接上了（WP-S2 · S14）。
 *
 * ## 缺陷
 *
 * 子站 `utils/code-block.js` 一直支持高亮（`renderCodeBlockHtml({ highlighted })`），
 * 注释里写着「高亮 HTML 由调用方传进来」—— 但两子站里**没有高亮器**，
 * 调用处也**没传 `highlighted`**。结果是主站代码块有颜色、子站是纯文本：
 * 「三端一致」这个卖点在读代码的第一眼就被打破，而且**没有任何构建会报错**。
 *
 * ## 判据
 *
 * A. **配置同源**：两子站 `src/utils/highlight.mjs` 必须与主站逐字节一致（派生文件）；
 *    注册语言数在 1–40 之间（主站那份有 ≤40 的上限，防回退到全集入口）。
 * B. **主题同源**：两子站 `src/styles/hljs-theme.scss` 必须与 `docs/theme/hljs-theme.scss` 一致；
 *    且都在 main.js 里 import 了 —— 只有类名没有颜色的状态比不高亮更难排查。
 * C. **调用点真的传值**：两子站每个 `renderCodeBlockHtml({...})` 调用都必须有
 *    `highlighted:` 字段，且文件里 import 了高亮器。
 * D. **依赖存在**：两子站 package.json 都声明了 `highlight.js`。
 *
 * 退出码：0 = 全绿；1 = 有缺口。
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripCommentsFor, selfProofSourceText } from './lib/source-text.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}

{
  const bad = selfProofSourceText()
  if (bad) {
    console.error(`❌ 剥注释工具自证失败：${bad}`)
    process.exit(1)
  }
}

const norm = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n')
const SITES = ['es-pc', 'es-eui']

// A. 配置同源
const sourceConfig = norm('es-plus-docs/src/utils/highlight.mjs')
const registered = (sourceConfig.match(/registerLanguage\(/g) || []).length
if (registered < 1 || registered > 40) {
  fail(
    `主站 highlight.mjs 注册了 ${registered} 种语言 —— 不在 1–40 区间。` +
      `上限 40 是防回退到 highlight.js 全集入口（190 种，311KB gz）`,
  )
}
for (const site of SITES) {
  const rel = `${site}/src/utils/highlight.mjs`
  if (!existsSync(join(ROOT, rel))) {
    fail(`${rel} 不存在（运行 npm run highlight:sync）`)
    continue
  }
  const target = norm(rel)
  // 生成物 = 头注 + 主站内容；比对内容部分
  if (!target.includes(sourceConfig)) {
    fail(`${rel} 与主站配置不一致（运行 npm run highlight:sync）—— 注册语言集合会随内容变化过期`)
  }
}

// B. 主题同源 + 被 import
const themeSource = norm('docs/theme/hljs-theme.scss')
for (const site of SITES) {
  const themeRel = `${site}/src/styles/hljs-theme.scss`
  if (!existsSync(join(ROOT, themeRel))) {
    fail(`${themeRel} 不存在（运行 npm run highlight:sync）`)
  } else if (norm(themeRel) !== themeSource) {
    fail(`${themeRel} 与 docs/theme/hljs-theme.scss 不一致（运行 npm run highlight:sync）`)
  }
  const mainRel = `${site}/src/main.js`
  if (!existsSync(join(ROOT, mainRel))) {
    fail(`${mainRel} 不存在（结构变了？同步本守卫）`)
  } else {
    const mainCode = stripCommentsFor(norm(mainRel), mainRel)
    if (!mainCode.includes('hljs-theme')) {
      fail(`${mainRel} 没有 import hljs-theme —— token 类名在、颜色不在（比不高亮更难排查）`)
    }
  }
}

// C. 调用点真的传值
function walk(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, e.name)
    if (e.isDirectory()) {
      if (['node_modules', 'dist'].includes(e.name)) continue
      walk(abs, out)
    } else if (/\.(vue|js|ts)$/.test(e.name)) out.push(abs)
  }
  return out
}

let callSites = 0
for (const site of SITES) {
  for (const abs of walk(join(ROOT, site, 'src'))) {
    const rel = relative(ROOT, abs).replace(/\\/g, '/')
    const code = stripCommentsFor(readFileSync(abs, 'utf8'), rel)
    if (!code.includes('renderCodeBlockHtml(')) continue
    // **定义处**不算调用点：`export function renderCodeBlockHtml(options = {})`
    // 也含 "renderCodeBlockHtml(" —— 第一版没排除它，于是把工具模块自己报成漏传
    // （它本来就是产结构的那一方，highlighted 由调用方传入）。
    const isDefinitionFile = /export function renderCodeBlockHtml\s*\(/.test(code)
    if (isDefinitionFile) continue
    callSites++
    // 该文件里每一处调用都应带 highlighted（同一文件多次调用时逐个窗口检查）
    const windows = code.split('renderCodeBlockHtml(').slice(1)
    for (const w of windows) {
      const block = w.slice(0, 400)
      if (!block.includes('highlighted:')) {
        fail(
          `${rel}：有 renderCodeBlockHtml 调用没传 highlighted —— 该代码块会以纯文本渲染`,
        )
        break
      }
    }
    if (!code.includes('highlightCode')) {
      fail(`${rel}：调用了 renderCodeBlockHtml 但没有引入 highlightCode`)
    }
  }
}
if (callSites === 0) {
  fail('两子站一个 renderCodeBlockHtml 调用点都没扫到 —— 目录或命名变了，本守卫正在空转')
}

// D. 依赖
for (const site of SITES) {
  const pkg = JSON.parse(readFileSync(join(ROOT, site, 'package.json'), 'utf8'))
  const all = { ...pkg.dependencies, ...pkg.devDependencies }
  if (!all['highlight.js']) {
    fail(`${site}/package.json 没有声明 highlight.js —— 本地能跑是因为提升，发布后会缺依赖`)
  }
}

if (failures.length) {
  console.error(`\n子站代码高亮守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(
  `✅ 子站代码高亮：配置与主题均与主站同源（注册 ${registered} 种语言），` +
    `${callSites} 个调用点都传了 highlighted，两子站均声明 highlight.js`,
)
