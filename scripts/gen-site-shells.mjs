#!/usr/bin/env node
/**
 * 三站**静态页外壳**生成（阶段 4 / WP-S2 · S18）。
 *
 * ## 缺陷
 *
 * 三站都是 hash 路由：`https://antdv.esplus-ai.com/#/es-form` 这种地址在静态托管上
 * **没有对应文件** —— 抓取器/AI 工具/聊天软件预览拿到的都是同一个 `index.html`（或 404）。
 * 主站此前已为**内容页**（guide / components / advanced）做了 `gen-prerender`，
 * 但两件事没做：
 *   1. **站点级页面**（`/quickstart`、`/cases`、`/components` …）没有任何静态文件；
 *   2. **两个子站一个都没有** —— `llms.txt` 只存在于主站。
 *
 * 本轮补的是「每个站点页面都有一份能被抓到的 HTML」。做法：
 *
 *   · 以该站**构建出的 `dist/index.html` 为模板**（样式、脚本、防闪白内联脚本都现成）；
 *   · 按该站路由表枚举静态页（跳过参数路由与通配），为每页写 `<path>/index.html`；
 *   · 替换 `title` / `description` / `canonical` / `og:url`，并把**应用入口指向带 hash 的
 *     地址**（`/#/path`）—— 静态壳只是被抓取的落地页，交互仍由 SPA 承担。
 *
 * ## 为什么不复刻「完整正文预渲染」
 *
 * 内容页的正文需要 markdown 渲染（只有主站有那份内容）。站点页是**交互页**
 * （画廊、Playground、CRUD 演示），把它们的正文静态化没有意义；外壳的职责是：
 * 有正确的 title/description/canonical + 一个能进应用的链接。这足以让抓取器拿到
 * 正确元信息，而不是「整个站只有一个首页」。
 *
 * 用法：
 *   node scripts/gen-site-shells.mjs           # 构建之后运行
 *   node scripts/gen-site-shells.mjs --check   # 只校验产物是否最新
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const isCheck = process.argv.includes('--check')

/** 每站：dist 目录、源站地址、路由文件、站点语言 */
const SITES = [
  {
    site: 'es-plus-docs',
    dist: 'es-plus-docs/dist',
    router: 'es-plus-docs/src/router/index.ts',
    origin: 'https://main.esplus-ai.com',
    lang: 'zh-CN',
  },
  {
    site: 'es-pc',
    dist: 'es-pc/dist',
    router: 'es-pc/src/router/index.js',
    origin: 'https://antdv.esplus-ai.com',
    lang: 'zh-CN',
  },
  {
    site: 'es-eui',
    dist: 'es-eui/dist',
    router: 'es-eui/src/router/index.js',
    origin: 'https://esui.esplus-ai.com',
    lang: 'zh-CN',
  },
]

/**
 * 主站的逐页标题不在 router meta 里，而在 `src/utils/page-meta.ts` 的 PAGE_META 表。
 * 外壳页要用**页面自己的**标题（而不是站点默认标题），否则 13 个静态页的 <title>
 * 全都一样，抓取器看到的是 13 份重复页。
 */
function pageMetaTitles() {
  const file = join(ROOT, 'es-plus-docs/src/utils/page-meta.ts')
  if (!existsSync(file)) return {}
  const src = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  const out = {}
  // 形状：'key': { title: '...', ... }  或  key: { title: '...' }
  const re = /^ {2}'?([A-Za-z0-9-]+)'?: \{\n {4}title: '([^']*)'/gm
  let m
  while ((m = re.exec(src))) out[m[1]] = m[2]
  return out
}

/** 解析路由表 → 静态页 [{ path, title, description }]（跳过参数/通配/首页） */
function routesOf(site) {
  const src = readFileSync(join(ROOT, site.router), 'utf8').replace(/\r\n/g, '\n')
  const out = []
  const events = []
  let depth = 0
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') depth--
    else if (src[i] === 'p' && src.startsWith('path:', i)) events.push({ depth, index: i })
  }
  const stack = []
  for (const ev of events) {
    const rest = src.slice(ev.index, ev.index + 400)
    const pm = /^path:\s*['"`]([^'"`]*)['"`]/.exec(rest)
    if (!pm) continue
    const value = pm[1]
    // 该块里的 title（meta: { title: '...' }）
    const tm = /meta:\s*\{[^}]*title:\s*['"`]([^'"`]+)['"`]/.exec(rest)

    while (stack.length && stack[stack.length - 1].depth >= ev.depth) stack.pop()
    const parent = stack.length ? stack[stack.length - 1].path : ''
    let full
    if (value.startsWith('/')) full = value
    else if (value === '') full = parent || '/'
    else full = `${parent === '/' ? '' : parent}/${value}`
    if (!full.startsWith('/')) full = '/' + full
    full = full.replace(/\/$/, '') || '/'
    stack.push({ depth: ev.depth, path: full })

    // 跳过：首页、参数路由、通配
    if (full === '/' || full.includes(':') || full.includes('*')) continue
    const metaTitles = pageMetaTitles()
    const key = full.replace(/^\//, '').replace(/\//g, '-')
    out.push({ path: full, title: tm ? tm[1] : (metaTitles[key] || '') })
  }
  return out
}

/** 用 dist/index.html 作模板，替换元信息 */
function shellFor(template, site, route) {
  const title = route.title ? `${route.title} · ES-Plus` : null
  const canonical = `${site.origin}${route.path}/`
  let html = template

  if (title) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
    html = html.replace(
      /(<meta\s+property="og:title"\s+content=")[^"]*(")/i,
      `$1${title}$2`,
    )
  }
  html = html.replace(
    /(<link\s+rel="canonical"\s+href=")[^"]*(")/i,
    `$1${canonical}$2`,
  )
  html = html.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/i, `$1${canonical}$2`)

  // 应用入口指向带 hash 的地址：静态壳只是落地页，交互仍由 SPA 承担
  if (!html.includes('data-shell-hint')) {
    html = html.replace(
      '<div id="app"></div>',
      `<div id="app" data-shell-hint="${route.path}"></div>\n    <!-- 静态外壳页（S18）：抓取器拿到的是这一页；交互版在 ${site.origin}/#${route.path} -->`,
    )
  }
  return html
}

let changed = 0
const report = []

for (const site of SITES) {
  const distDir = join(ROOT, site.dist)
  const indexFile = join(distDir, 'index.html')
  if (!existsSync(indexFile)) {
    console.error(`✗ ${site.site}: ${site.dist}/index.html 不存在 —— 先构建该站`)
    changed++
    continue
  }
  const template = readFileSync(indexFile, 'utf8').replace(/\r\n/g, '\n')
  const routes = routesOf(site)
  report.push([site.site, routes.length])

  for (const route of routes) {
    const target = join(distDir, route.path.replace(/^\//, ''), 'index.html')
    const expected = shellFor(template, site, route)
    const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null
    if (current === expected) continue
    changed++
    if (isCheck) {
      console.error(`✗ 外壳页过期：${site.site}${route.path}/index.html（运行 npm run shells:gen）`)
      continue
    }
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, expected)
  }
}

if (isCheck) {
  if (changed) process.exit(1)
  console.log(`✅ 三站静态外壳页齐全且最新（${report.map(([s, n]) => `${s} ${n}`).join(' / ')} 页）`)
} else {
  console.log(
    changed
      ? `✅ 已生成/更新静态外壳页：${report.map(([s, n]) => `${s} ${n}`).join(' / ')}`
      : '✅ 静态外壳页已是最新',
  )
}
