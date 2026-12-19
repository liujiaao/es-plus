#!/usr/bin/env node
/**
 * 守卫：三站静态壳页 + llms 链接契约（2026-12-19 重写；取代 S18 的“路径 canonical”口径）。
 *
 * ## 契约（与 scripts/lib/route-contract.mjs 同源）
 *
 *   · 文章页（30 篇，有预渲染正文）→ 路径 canonical、在 sitemap 路径条目、llms 用 /md 镜像；
 *   · 其余静态路由 → hash canonical。静态壳页 `/route/index.html` 只是 **noindex 跳转落地页**：
 *     正确的 title/description/og + canonical（hash；子站 duplicate 指回主站 hash）+
 *     `robots: noindex,follow` + 立即跳到 `origin/#/route`，不再是“复制 SPA 入口的假页面”。
 *   · llms.txt 的站点页链接用 hash（与 sitemap/site-seo 一致）；不允许再出现
 *     非文章的路径式链接（S18 曾引入，实网落到默认壳/软 404）；文章内容走 `/md/`。
 *
 * 判据：
 *   A. 每个壳页存在，含 `es-plus-shell` 标记、noindex、canonical 正确、跳转目标正确、
 *      title 非空且不全部相同、description 非空；
 *   B. llms 的 hash 站点链接必须是真实静态路由；路径式非资源链接必须是文章页（有预渲染且无壳）；
 *   C. 三站都必须有壳（构建后生成），缺失即红。
 *
 * 用法：node scripts/check-site-shells.mjs
 * 前置：三站已构建（壳由构建钩子/`npm run shells:gen` 生成）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT, SITES, readContract } from './lib/route-contract.mjs'
import { routesOfSite, shellRoutesOf, staticPathsOf } from './lib/site-routes.mjs'
import { selfProofSourceText } from './lib/source-text.mjs'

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

const contract = readContract()
const articleSet = contract.articleSet
let totalShells = 0

for (const site of SITES) {
  const distDir = join(ROOT, site.dist)
  if (!existsSync(join(distDir, 'index.html'))) {
    fail(`${site.key}: ${site.dist}/index.html 不存在 —— 先构建该站（壳页在构建后生成）`)
    continue
  }
  const routes = shellRoutesOf(site, { articleSet })
  if (routes.length === 0) {
    fail(`${site.key}: 一个壳路由都没解析出来 —— 路由结构变了？本守卫正在空转`)
    continue
  }
  const titles = new Set()

  for (const route of routes) {
    const file = join(distDir, route.path.replace(/^\//, ''), 'index.html')
    if (!existsSync(file)) {
      fail(`${site.key}: 缺少静态壳 ${site.dist}${route.path}/index.html（运行 npm run shells:gen）`)
      continue
    }
    totalShells++
    const html = readFileSync(file, 'utf8')

    if (!html.includes('es-plus-shell')) fail(`${site.key}${route.path}: 缺少 es-plus-shell 标记（不是本生成器产物）`)
    if (/\sdata-shell-hint=/.test(html)) fail(`${site.key}${route.path}: 仍残留旧 data-shell-hint（应已改为 noindex 跳转）`)

    const canonical = /<link\s+rel="canonical"\s+href="([^"]*)"/i.exec(html)?.[1] ?? ''
    if (canonical !== route.canonical) {
      fail(`${site.key}${route.path}: canonical 是 ${canonical || '(缺失)'}，应为 ${route.canonical}`)
    }
    if (!/<meta\s+name="robots"\s+content="noindex,follow"/i.test(html)) {
      fail(`${site.key}${route.path}: 缺少 robots noindex,follow（壳页无正文，不应参与索引）`)
    }
    const redirect = /<meta\s+http-equiv="refresh"\s+content="0;url=([^"]+)"/i.exec(html)?.[1] ?? ''
    if (redirect !== route.appUrl) {
      fail(`${site.key}${route.path}: 跳转目标是 ${redirect || '(缺失)'}，应为 ${route.appUrl}`)
    }
    if (!html.includes(`location.replace(${JSON.stringify(route.appUrl)})`)) {
      fail(`${site.key}${route.path}: 缺少 JS 跳转 location.replace(${route.appUrl})`)
    }
    const description = /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html)?.[1] ?? ''
    if (!description.trim()) fail(`${site.key}${route.path}: description 为空（分享/抓取拿不到说明）`)
    if (site.isMain && route.description && description !== route.description.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')) {
      fail(`${site.key}${route.path}: description 与 PAGE_META 不一致`)
    }

    const title = /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? ''
    if (!title) fail(`${site.key}${route.path}: title 为空`)
    if (title) titles.add(title)
  }

  if (routes.length > 2 && titles.size === 1) {
    fail(`${site.key}: ${routes.length} 个静态壳页的 <title> 完全相同（${[...titles][0]}）—— 抓取器看到的是重复页`)
  }
}

// llms.txt 契约：hash 站点链接必须是真实路由；非文章路径链接不允许；文章由 /md 镜像承担
{
  const llmsAbs = join(ROOT, 'es-plus-docs/public/llms.txt')
  if (!existsSync(llmsAbs)) {
    fail('es-plus-docs/public/llms.txt 不存在（运行 npm run llms:gen）')
  } else {
    const text = readFileSync(llmsAbs, 'utf8')
    const mainSite = SITES.find((s) => s.isMain)
    const staticPaths = new Set(staticPathsOf(mainSite))
    const links = [...text.matchAll(/\((https:\/\/main\.esplus-ai\.com([^)]*))\)/g)].map((m) => m[2]).filter(Boolean)
    let hashLinks = 0
    let bad = 0
    for (const p of links) {
      if (p === '/' || p.startsWith('/md/') || p.startsWith('/schemas/')) continue
      if (/\.[a-z0-9]+$/i.test(p.replace(/\/$/, ''))) continue // 资源文件
      if (p.startsWith('/#/') || p.startsWith('#/')) {
        const route = p.replace(/^\/?#\//, '/')
        if (!staticPaths.has(route)) {
          bad++
          if (bad <= 3) fail(`llms.txt 的 hash 链接不是已知静态路由：${p}`)
        }
        hashLinks++
        continue
      }
      if (articleSet.has(p.replace(/\/$/, ''))) continue // 文章路径（如未来加入）需有预渲染；check:prerender 管
      bad++
      if (bad <= 3) fail(`llms.txt 含非文章的路径式链接：${p}（交互页应为 #/route；文章走 /md）`)
    }
    if (bad > 3) fail(`llms.txt 共 ${bad} 条链接不符合契约`)
    if (hashLinks === 0) fail('llms.txt 没有任何 hash 站点链接 —— 站点页索引缺失或仍走旧路径式')
  }
}

if (failures.length) {
  console.error(`\n静态外壳 / llms 契约守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(`✅ 静态壳：三站共 ${totalShells} 个 noindex 跳转落地页（canonical=hash、title/description 独立）；llms 站点链接为 hash 且路由真实`)
