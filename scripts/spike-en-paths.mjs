#!/usr/bin/env node
/**
 * 3.0 spike：英文指南路径化（`/en/guide/<slug>/` + hreflang）静态原型。
 *
 * **不是生产构建的一部分**：不接 vite/route-contract/部署；只把 21 篇英文指南按
 * 现有 `renderDocMarkdown` 渲染到 `.tmp-eval/spike-en/`，用来验证：
 *   - 路径/数量：21 个 `/en/guide/<slug>/` 与 21 个中文 `/guide/<slug>/` 一一对应；
 *   - head：canonical（en 自身）、hreflang en / zh-CN / x-default（zh 为主）；
 *   - sitemap 片段带 xhtml:link alternates；
 *   - 现有正文链接仍被 `renderDocMarkdown` 改写为 `#/...`（生产 spike 必须做 locale-aware 链接）。
 *
 * 用法：node scripts/spike-en-paths.mjs
 * 输出：.tmp-eval/spike-en/{en/guide/<slug>/index.html, en/guide/index.html, sitemap-en.xml, REPORT.md, report.json}
 * 结论与生产化改造清单：docs/internal/ssg-en-hreflang-spike-2026-12-21.md
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { renderDocMarkdown } from '../es-plus-docs/src/utils/doc-markdown.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const OUT = join(ROOT, '.tmp-eval', 'spike-en')
const MAIN = 'https://main.esplus-ai.com'

const escapeHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const contract = JSON.parse(readFileSync(join(ROOT, 'docs/product/route-contract.json'), 'utf8'))
const zhGuidePaths = contract.articlePaths.filter((p) => p.startsWith('/guide/'))
const metaSrc = readFileSync(join(ROOT, 'es-plus-docs/src/docs/doc-meta.ts'), 'utf8')
const enEntries = {}
for (const m of metaSrc.matchAll(/^\s*'([a-z0-9-]+)':\s*\{([^}]*)\}/gm)) {
  const enFile = m[2].match(/enFile:\s*'([^']+)'/)?.[1]
  if (!enFile) continue
  enEntries[m[1]] = {
    enFile,
    titleEn: m[2].match(/titleEn:\s*'([^']+)'/)?.[1] || m[1],
  }
}

const slugs = zhGuidePaths.map((p) => p.slice('/guide/'.length))
const missingMeta = slugs.filter((s) => !enEntries[s])
const missingSource = []
const pages = []

rmSync(OUT, { recursive: true, force: true })
mkdirSync(join(OUT, 'en', 'guide'), { recursive: true })

for (const slug of slugs) {
  const meta = enEntries[slug]
  if (!meta) continue
  const srcPath = join(ROOT, 'es-plus-docs/src/docs', `${meta.enFile}.md`)
  if (!existsSync(srcPath)) {
    missingSource.push(`${slug} -> ${meta.enFile}.md`)
    continue
  }
  const md = readFileSync(srcPath, 'utf8')
  const body = renderDocMarkdown(md)
  const zhPath = `/guide/${slug}/`
  const enPath = `/en/guide/${slug}/`
  const title = `${meta.titleEn} · ES-Plus`
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="canonical" href="${MAIN}${enPath}">
<link rel="alternate" hreflang="en" href="${MAIN}${enPath}">
<link rel="alternate" hreflang="zh-CN" href="${MAIN}${zhPath}">
<link rel="alternate" hreflang="x-default" href="${MAIN}${zhPath}">
<meta name="description" content="${escapeHtml(`${meta.titleEn} — ES-Plus documentation (English)`)}">
<meta name="robots" content="noindex,follow" data-spike="true">
</head>
<body>
<header><a href="${MAIN}/en/guide/">ES-Plus · English guides</a> · <a href="${MAIN}${zhPath}">中文</a></header>
<main class="doc-content">
<!-- SPIKE ONLY：正文由现有 renderDocMarkdown 渲染；内部链接仍是 #/guide/...（locale-aware 链接是生产化改造项） -->
${body}
</main>
<footer><p>Spike output — not production. See docs/internal/ssg-en-hreflang-spike-2026-12-21.md</p></footer>
</body>
</html>
`
  const dir = join(OUT, 'en', 'guide', slug)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'index.html'), html)
  const text = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  pages.push({
    slug,
    zhPath,
    enPath,
    titleEn: meta.titleEn,
    enFile: meta.enFile,
    sourceBytes: md.length,
    bodyChars: text.length,
    hashLinks: (body.match(/href="#\//g) || []).length,
  })
}

// /en/guide/ 索引
const indexHtml = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>English guides · ES-Plus</title>
<link rel="canonical" href="${MAIN}/en/guide/">
<link rel="alternate" hreflang="en" href="${MAIN}/en/guide/">
<link rel="alternate" hreflang="zh-CN" href="${MAIN}/guide/">
<link rel="alternate" hreflang="x-default" href="${MAIN}/guide/">
<meta name="robots" content="noindex,follow" data-spike="true">
</head><body><h1>ES-Plus — English guides (spike)</h1><ul>
${pages.map((p) => `<li><a href="${MAIN}${p.enPath}">${escapeHtml(p.titleEn)}</a> <small>${p.zhPath}</small></li>`).join('\n')}
</ul></body></html>
`
writeFileSync(join(OUT, 'en', 'guide', 'index.html'), indexHtml)

// sitemap 片段（en URL + xhtml alternates）
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages
  .map(
    (p) => `  <url>
    <loc>${MAIN}${p.enPath}</loc>
    <xhtml:link rel="alternate" hreflang="en" href="${MAIN}${p.enPath}"/>
    <xhtml:link rel="alternate" hreflang="zh-CN" href="${MAIN}${p.zhPath}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${MAIN}${p.zhPath}"/>
  </url>`,
  )
  .join('\n')}
</urlset>
`
writeFileSync(join(OUT, 'sitemap-en.xml'), xml)

// 自检
const checks = []
for (const p of pages) {
  const html = readFileSync(join(OUT, 'en', 'guide', p.slug, 'index.html'), 'utf8')
  checks.push([`${p.slug}: canonical en`, html.includes(`<link rel="canonical" href="${MAIN}${p.enPath}">`)])
  checks.push([`${p.slug}: hreflang en`, html.includes(`hreflang="en" href="${MAIN}${p.enPath}"`)])
  checks.push([`${p.slug}: hreflang zh-CN`, html.includes(`hreflang="zh-CN" href="${MAIN}${p.zhPath}"`)])
  checks.push([`${p.slug}: x-default zh`, html.includes(`hreflang="x-default" href="${MAIN}${p.zhPath}"`)])
  checks.push([`${p.slug}: lang=en`, html.includes('<html lang="en">')])
}
const failed = checks.filter(([, ok]) => !ok)
const report = {
  generatedAt: new Date().toISOString(),
  mainOrigin: MAIN,
  zhGuides: slugs.length,
  enGuides: pages.length,
  missingMeta,
  missingSource,
  missingZhPaths: pages
    .map((p) => p.zhPath.replace(/\/$/, ''))
    .filter((p) => !contract.articlePaths.includes(p)),
  hreflangTriples: pages.length * 3,
  sitemapUrls: pages.length,
  bodyChars: pages.reduce((a, p) => a + p.bodyChars, 0),
  hashLinksInBody: pages.reduce((a, p) => a + p.hashLinks, 0),
  checks: checks.length,
  failedChecks: failed.map(([label]) => label),
  pages: pages.map((p) => ({ slug: p.slug, enPath: p.enPath, zhPath: p.zhPath, bodyChars: p.bodyChars, hashLinks: p.hashLinks })),
}
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n')
const reportMd = `# /en/ 路径 + hreflang spike 结果（自动生成）

- 输出：\`.tmp-eval/spike-en/\`（未接生产构建；\`node scripts/spike-en-paths.mjs\` 可重放）
- 中文指南路径：${slugs.length}；英文页：${pages.length}；缺失 meta：${missingMeta.length}；缺失源文件：${missingSource.length}；缺失中文路径：${report.missingZhPaths.length}
- hreflang 链接：${report.hreflangTriples}（每页 en / zh-CN / x-default）；sitemap URL：${report.sitemapUrls}
- 正文合计：${report.bodyChars} 字符；正文内 #/ 链接：${report.hashLinksInBody}（现有渲染器统一改写为 hash，生产化必须做 locale-aware 链接）
- 自检断言：${report.checks} 项，失败 ${failed.length} 项
- 缺失：${missingMeta.join(', ') || '无'} / ${missingSource.join(', ') || '无'}

## 页面

${pages.map((p) => `- \`${p.enPath}\` ← \`${p.zhPath}\`（${p.titleEn}；${p.bodyChars} 字符；hash 链接 ${p.hashLinks}）`).join('\n')}
`
writeFileSync(join(OUT, 'REPORT.md'), reportMd)

console.log(`[spike-en] zh guides=${slugs.length} en pages=${pages.length} hreflang=${report.hreflangTriples} sitemap=${report.sitemapUrls} missingMeta=${missingMeta.length} missingSource=${missingSource.length}`)
console.log(`[spike-en] bodyChars=${report.bodyChars} hashLinks=${report.hashLinksInBody} checks=${report.checks} failed=${failed.length}`)
console.log(`[spike-en] out=${OUT}`)
if (failed.length || missingMeta.length || missingSource.length || report.missingZhPaths.length) {
  console.error('[spike-en] FAILED', { failed: failed.map(([l]) => l), missingMeta, missingSource, missingZhPaths: report.missingZhPaths })
  process.exit(1)
}
console.log('[spike-en] OK — 21/21 英文指南可路径化，canonical+hreflang+x-default+sitemap 片段自检通过')
