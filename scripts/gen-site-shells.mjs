#!/usr/bin/env node
/**
 * 三站**静态壳页**生成（2026-12-19 修订；原 S18 实现见 git 历史）。
 *
 * ## 壳页现在是什么
 *
 * 站点是 hash 路由：`/quickstart/` 这类路径在静态托管上没有真实文件。文章页由
 * `gen-prerender` 生成真实正文；**其余交互页**没有预渲染正文，因此壳页的职责只有：
 *   1. 被抓取器/聊天预览拿到该页的 title / description / og:*；
 *   2. 人点进来时立刻跳到交互版 `origin/#/route`（hash 是交互页的规范地址）；
 *   3. 明确 `noindex,follow` —— 它没有正文，不该和文章页抢索引。
 *
 * 早期 S18 版本把壳页 canonical 写成路径、并复制 SPA 入口，导致访问 `/quickstart/`
 * 时 hash 为空 → 实际渲染首页、canonical 被运行时覆盖；同时与 site-seo/sitemap 的
 * “非文章 → hash canonical” 契约冲突。现统一以 `scripts/lib/route-contract.mjs` 为准：
 *   · 文章页（ARTICLE_PATHS）→ 路径 canonical、不生成壳（由 gen-prerender 负责）；
 *   · 其余静态路由 → hash canonical（子站 duplicate 指回主站 hash）、noindex 跳转壳。
 *
 * 用法：
 *   node scripts/gen-site-shells.mjs                  # 三站（需三站 dist 都已构建）
 *   node scripts/gen-site-shells.mjs --site=es-pc     # 单站（Vite/webpack 构建钩子用）
 *   node scripts/gen-site-shells.mjs --check          # 只校验
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ROOT, SITES, assertContract, readContract } from './lib/route-contract.mjs'
import { defaultDescriptionOf, shellRoutesOf, siteByKey } from './lib/site-routes.mjs'

const isCheck = process.argv.includes('--check')
const argSite = process.argv.find((a) => a.startsWith('--site='))?.slice('--site='.length) ??
  (process.argv.includes('--site') ? process.argv[process.argv.indexOf('--site') + 1] : null)

function escapeAttr(text) {
  return String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** 用 dist/index.html 作模板，生成 noindex 跳转壳 */
export function shellFor(template, site, route, fallbackDescription = '') {
  const title = route.title ? `${route.title} · ES-Plus` : null
  const description = route.description || fallbackDescription
  const canonical = route.canonical
  const appUrl = route.appUrl
  let html = template

  if (title) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(title)}</title>`)
    html = html.replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/i, `$1${escapeAttr(title)}$2`)
  }
  if (description) {
    if (/<meta\s+name="description"\s+content="[^"]*"/i.test(html)) {
      html = html.replace(/(<meta\s+name="description"\s+content=")[^"]*(")/i, `$1${escapeAttr(description)}$2`)
    } else {
      html = html.replace(/<\/title>/i, `$& \n    <meta name="description" content="${escapeAttr(description)}" />`)
    }
    html = html.replace(
      /(<meta\s+property="og:description"\s+content=")[^"]*(")/i,
      `$1${escapeAttr(description)}$2`,
    )
  }
  html = html.replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/i, `$1${canonical}$2`)
  html = html.replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/i, `$1${canonical}$2`)

  // 旧版可能残留 data-shell-hint；统一移除，改用明确的跳转 + noindex。
  html = html.replace(/\sdata-shell-hint="[^"]*"/g, '')

  const headExtras = [
    '<!-- es-plus-shell：noindex 跳转落地页；正文由文章预渲染或交互应用承担 -->',
    '<meta name="robots" content="noindex,follow" />',
    `<meta http-equiv="refresh" content="0;url=${escapeAttr(appUrl)}" />`,
    `<script>location.replace(${JSON.stringify(appUrl)})</script>`,
  ]
  html = html.replace(/<\/head>/i, `    ${headExtras.join('\n    ')}\n  </head>`)

  if (!/<noscript>/i.test(html)) {
    html = html.replace(
      /<\/body>/i,
      `    <noscript><p>正在跳转到交互版：<a href="${escapeAttr(appUrl)}">${escapeAttr(appUrl)}</a></p></noscript>\n  </body>`,
    )
  }
  return html
}

function main() {
  let changed = 0
  const report = []
  const sites = argSite ? [siteByKey(argSite)] : SITES

  assertContract()
  const articleSet = readContract().articleSet

  for (const site of sites) {
    const distDir = join(ROOT, site.dist)
    const indexFile = join(distDir, 'index.html')
    if (!existsSync(indexFile)) {
      console.error(`✗ ${site.key}: ${site.dist}/index.html 不存在 —— 先构建该站`)
      changed++
      continue
    }
    const template = readFileSync(indexFile, 'utf8').replace(/\r\n?/g, '\n')
    const fallbackDescription = defaultDescriptionOf(site)
    const routes = shellRoutesOf(site, { articleSet })
    report.push([site.key, routes.length])

    for (const route of routes) {
      const target = join(distDir, route.path.replace(/^\//, ''), 'index.html')
      const expected = shellFor(template, site, route, fallbackDescription)
      const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n?/g, '\n') : null
      if (current === expected) continue
      changed++
      if (isCheck) {
        console.error(`✗ 外壳页过期：${site.key}${route.path}/index.html（运行 npm run shells:gen）`)
        continue
      }
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, expected)
    }
  }

  if (isCheck) {
    if (changed) process.exit(1)
    console.log(`✅ 三站静态外壳页齐全且最新（${report.map(([s, n]) => `${s} ${n}`).join(' / ')} 页；noindex 跳转壳）`)
  } else {
    console.log(
      changed
        ? `✅ 已生成/更新静态外壳页（${report.map(([s, n]) => `${s} ${n}`).join(' / ')} 页；noindex 跳转）`
        : '✅ 静态外壳页已是最新',
    )
  }
}

// main-guard：被测试/调试脚本 import 时不得执行 CLI（也不得写产物）
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
