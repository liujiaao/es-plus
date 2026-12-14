#!/usr/bin/env node
/**
 * 守卫：三站静态外壳页齐全 + llms 链接指向真实路径（WP-S2 · S18）。
 *
 * ## 缺陷
 *
 * 三站都是 hash 路由，站点页（`/quickstart`、`/cases`、`/components` …）在静态托管上
 * **没有对应文件**。此前只有主站的内容页做了预渲染，站点页一个都没有，
 * 子站更是一个都没有 —— 抓取器/AI 工具看到的「整站」其实只有一个首页。
 *
 * 而 `llms.txt` 里的链接还写成 `#/quickstart`：fragment 对不执行 JS 的抓取器
 * 完全没有意义。两件事叠加，结果是「机器可读资源」里全是打不开的地址。
 *
 * ## 判据
 *
 * A. **外壳页齐全**：三站 `dist` 里，路由表中的每个静态页都要有 `<path>/index.html`；
 *    且每份外壳的 `canonical` 必须是该站 origin + 路径（不能都指首页）。
 * B. **标题不重复**：同一站的外壳页 `<title>` 不得全部相同 —— 全都一样等于
 *    13 份重复页，抓取器无从区分。
 * C. **llms 链接无 fragment**：`public/llms.txt` 里不许出现 `#/`。
 * D. **llms 的站点页链接有落点**：`https://main.esplus-ai.com/<path>/` 形式的链接，
 *    必须能在 `es-plus-docs/dist/<path>/index.html` 找到对应文件。
 *
 * 前置：三站已构建（`npm run build`）+ `npm run shells:gen`。缺产物时判红并提示，
 * 不静默跳过 —— 「没构建」和「没生成」是两件事，但都不该绿。
 *
 * 退出码：0 = 全绿；1 = 有缺口。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { selfProofSourceText } from './lib/source-text.mjs'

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

const SITES = [
  { site: 'es-plus-docs', dist: 'es-plus-docs/dist', router: 'es-plus-docs/src/router/index.ts', origin: 'https://main.esplus-ai.com' },
  { site: 'es-pc', dist: 'es-pc/dist', router: 'es-pc/src/router/index.js', origin: 'https://antdv.esplus-ai.com' },
  { site: 'es-eui', dist: 'es-eui/dist', router: 'es-eui/src/router/index.js', origin: 'https://esui.esplus-ai.com' },
]

/** 与 gen-site-shells 同一套解析（保持两处一致：任何一侧改了都要同步） */
function staticRoutes(routerRel) {
  const src = readFileSync(join(ROOT, routerRel), 'utf8').replace(/\r\n/g, '\n')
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
    const pm = /^path:\s*['"`]([^'"`]*)['"`]/.exec(src.slice(ev.index, ev.index + 200))
    if (!pm) continue
    const value = pm[1]
    while (stack.length && stack[stack.length - 1].depth >= ev.depth) stack.pop()
    const parent = stack.length ? stack[stack.length - 1].path : ''
    let full
    if (value.startsWith('/')) full = value
    else if (value === '') full = parent || '/'
    else full = `${parent === '/' ? '' : parent}/${value}`
    if (!full.startsWith('/')) full = '/' + full
    full = full.replace(/\/$/, '') || '/'
    stack.push({ depth: ev.depth, path: full })
    if (full !== '/' && !full.includes(':') && !full.includes('*')) out.push(full)
  }
  return out
}

let totalShells = 0

for (const { site, dist, router, origin } of SITES) {
  const distDir = join(ROOT, dist)
  if (!existsSync(join(distDir, 'index.html'))) {
    fail(`${site}: ${dist}/index.html 不存在 —— 先构建该站（外壳页要在构建之后生成）`)
    continue
  }
  const routes = staticRoutes(router)
  if (routes.length === 0) {
    fail(`${site}: 一个静态路由都没解析出来 —— 路由结构变了？本守卫正在空转`)
    continue
  }
  const titles = new Set()

  for (const route of routes) {
    const file = join(distDir, route.replace(/^\//, ''), 'index.html')
    if (!existsSync(file)) {
      fail(`${site}: 缺少静态外壳 ${dist}${route}/index.html（运行 npm run shells:gen）`)
      continue
    }
    totalShells++
    const html = readFileSync(file, 'utf8')

    // A. canonical 必须是本站该路径
    const canonical = /<link\s+rel="canonical"\s+href="([^"]*)"/i.exec(html)?.[1] ?? ''
    const expected = `${origin}${route}/`
    if (canonical !== expected) {
      fail(`${site}${route}: canonical 是 ${canonical || '(缺失)'}，应为 ${expected}（都指首页等于自我稀释）`)
    }

    // B. 标题收集
    const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? ''
    if (title) titles.add(title)
  }

  // B. 标题不能全部相同
  if (routes.length > 2 && titles.size === 1) {
    fail(`${site}: ${routes.length} 个静态外壳页的 <title> 完全相同（${[...titles][0]}）—— 抓取器看到的是重复页`)
  }
}

// C + D. llms.txt
{
  const llmsRel = 'es-plus-docs/public/llms.txt'
  const abs = join(ROOT, llmsRel)
  if (!existsSync(abs)) {
    fail(`${llmsRel} 不存在（运行 npm run llms:gen）`)
  } else {
    const text = readFileSync(abs, 'utf8')

    // C. 不许有 fragment 形式
    const fragmentLines = text.split('\n').filter((l) => l.includes('#/'))
    if (fragmentLines.length) {
      fail(
        `${llmsRel} 里有 ${fragmentLines.length} 条链接仍用 \`#/\` 形式（fragment 对不执行 JS 的抓取器无意义）：` +
          `${fragmentLines[0].trim().slice(0, 90)}`,
      )
    }

    // D. 站点页链接要有落点
    // 只查**页面**链接：带扩展名的是资源（/schemas/*.json、/md/*.md、图片），
    // 它们本来就不该有 index.html。第一版没排除扩展名，把 5 个 schema 文件全报了。
    const siteLinks = [...text.matchAll(/\((https:\/\/main\.esplus-ai\.com([^)]*))\)/g)]
      .map((m) => m[2])
      .filter((p) => p && p !== '/' && !p.startsWith('/md/'))
      .filter((p) => !/\.[a-z0-9]+$/i.test(p.replace(/\/$/, '')))
    let missing = 0
    for (const p of siteLinks) {
      const clean = p.replace(/\/$/, '')
      const file = join(ROOT, 'es-plus-docs/dist', clean.replace(/^\//, ''), 'index.html')
      if (!existsSync(file)) {
        missing++
        if (missing <= 3) fail(`${llmsRel} 里的链接 ${p} 没有对应静态页（${clean}/index.html 不存在）`)
      }
    }
    if (missing > 3) fail(`${llmsRel} 共 ${missing} 条站点页链接没有落点`)
  }
}

if (failures.length) {
  console.error(`\n静态外壳 / llms 链接守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(`✅ 静态外壳：三站共 ${totalShells} 个页面有独立 HTML，canonical 各自正确、标题不重复；llms 链接全部路径式且有落点`)
