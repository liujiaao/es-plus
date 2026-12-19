/**
 * 路由契约（route contract）的单一真源与生成/校验。
 *
 * ## 为什么需要它
 *
 * 2026-12-18 发布后实网复核发现：同一个 URL 在四个地方被说成不同的东西 ——
 *   · site-seo.js：/guide/*、/components/*、/advanced/* 前缀 → 路径 canonical；
 *     其余 → hash canonical；子站 duplicate → 主站；
 *   · gen-sitemap：文章页路径，其余 hash；
 *   · gen-site-shells：所有静态路由的壳页 canonical 写成**路径**；
 *   · gen-llms：站点页链接写成**路径**（S18 起）；
 * 更细的一层：`/guide/composition`、`/guide/ai-delivery`、`/advanced/use-composition`
 * 是**静态 Vue 页**，不是预渲染文章 —— 按前缀判断会把它们误判成路径 canonical，
 * 但 gen-prerender 并不生成它们。
 *
 * 本模块把「哪些路径是真正有预渲染 HTML 的文章页」做成唯一真源：
 * 从 doc-meta / component-doc.data / advanced-doc.data 的注册表键派生，写入
 *   · docs/product/route-contract.json（脚本消费）
 *   · 三站 src/data/generated/article-routes.js（运行时 site-seo/json-ld 消费）
 * 生成器与守卫都只读这份契约，不再各拿一套前缀。
 *
 * ## 契约（2026-12-19 修订）
 *
 *   - 文章页（ARTICLE_PATHS）：路径式 canonical（`origin/<path>/`），有预渲染正文；
 *     sitemap 路径条目；llms 用 `/md/...` 镜像；shells 不生成。
 *   - 其余路由（交互页）：hash canonical（`origin/#/<path>`）；sitemap hash 条目；
 *     llms hash 链接；静态壳页是 noindex 跳转落地页（见 gen-site-shells）。
 *   - 子站 duplicate 路由：canonical 指回主站对应地址（文章→路径；其余→hash）。
 *
 * 用法：
 *   node scripts/gen-route-contract.mjs          # 生成/刷新
 *   node scripts/gen-route-contract.mjs --check  # 只校验
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const MAIN_ORIGIN = 'https://main.esplus-ai.com'

export const SITES = [
  {
    key: 'es-plus-docs',
    dist: 'es-plus-docs/dist',
    router: 'es-plus-docs/src/router/index.ts',
    origin: MAIN_ORIGIN,
    lang: 'zh-CN',
    isMain: true,
  },
  {
    key: 'es-pc',
    dist: 'es-pc/dist',
    router: 'es-pc/src/router/index.js',
    origin: 'https://antdv.esplus-ai.com',
    lang: 'zh-CN',
    isMain: false,
  },
  {
    key: 'es-eui',
    dist: 'es-eui/dist',
    router: 'es-eui/src/router/index.js',
    origin: 'https://esui.esplus-ai.com',
    lang: 'zh-CN',
    isMain: false,
  },
]

export const CONTRACT_REL = 'docs/product/route-contract.json'
export const ARTICLE_ROUTES_REL = 'src/data/generated/article-routes.js'
const SOURCES = [
  { file: 'es-plus-docs/src/docs/doc-meta.ts', exportName: 'DOC_META', prefix: '/guide/' },
  { file: 'es-plus-docs/src/views/component-doc.data.ts', exportName: 'docsData', prefix: '/components/' },
  { file: 'es-plus-docs/src/views/advanced-doc.data.ts', exportName: 'docsData', prefix: '/advanced/' },
]

const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n?/g, '\n')

/**
 * 从 `export const X: ... = {` 开始的字面量对象里取顶层 key（2 空格缩进）。
 * 与 gen-sitemap 原实现同源，现移到这里避免「契约生成器」再依赖 sitemap 生成器。
 */
export function objectKeys(src, exportName) {
  const start = src.indexOf(`export const ${exportName}`)
  if (start === -1) return []
  const rest = src.slice(start)
  const end = rest.indexOf('\n}\n')
  const body = end === -1 ? rest : rest.slice(0, end)
  const keys = new Set()
  const re = /^ {2}["']?([A-Za-z0-9-]+)["']?: \{/gm
  let m
  while ((m = re.exec(body))) keys.add(m[1])
  return [...keys]
}

/** 从三张注册表派生文章路径（排序、去重）。 */
export function buildArticlePaths() {
  const paths = []
  for (const src of SOURCES) {
    const keys = objectKeys(read(src.file), src.exportName)
    if (keys.length === 0) {
      throw new Error(`route-contract: ${src.file} 的 ${src.exportName} 没解析出任何条目（解析规则失效？）`)
    }
    for (const slug of keys) paths.push(`${src.prefix}${slug}`)
  }
  return [...new Set(paths)].sort()
}

/** 契约 JSON 文本（确定性：无时间戳，保证 --check 幂等）。 */
export function contractText(articlePaths = buildArticlePaths()) {
  const contract = {
    $comment: '由 scripts/gen-route-contract.mjs 从注册表派生；仅真正有预渲染 HTML 的文章页是路径式 canonical，其余为 hash。',
    version: 1,
    mainOrigin: MAIN_ORIGIN,
    articlePaths,
    articlePrefixes: ['/guide/', '/components/', '/advanced/'],
  }
  return JSON.stringify(contract, null, 2) + '\n'
}

/** 三站运行时消费的 article-routes.js 文本。 */
export function articleRoutesText(articlePaths = buildArticlePaths()) {
  return [
    '// 由 scripts/gen-route-contract.mjs 生成，请勿手改。',
    '// 仅真正有预渲染 HTML 的文章页是路径式 canonical；/guide/composition 等静态 Vue 页仍是 hash 路由。',
    `export const ARTICLE_PATHS = ${JSON.stringify(articlePaths, null, 2)}`,
    '',
  ].join('\n')
}

/** 所有生成物：{ relPath: text }。 */
export function contractFiles(articlePaths = buildArticlePaths()) {
  const files = { [CONTRACT_REL]: contractText(articlePaths) }
  for (const site of SITES) files[`${site.key}/${ARTICLE_ROUTES_REL}`] = articleRoutesText(articlePaths)
  return files
}

export function writeContract() {
  const files = contractFiles()
  for (const [rel, text] of Object.entries(files)) {
    writeFileSync(join(ROOT, rel), text)
  }
  return Object.keys(files)
}

/** 返回不一致项（空数组 = 一致）。 */
export function checkContract() {
  const problems = []
  let files
  try {
    files = contractFiles()
  } catch (err) {
    return [`route-contract 生成失败：${err.message}`]
  }
  for (const [rel, expected] of Object.entries(files)) {
    const abs = join(ROOT, rel)
    if (!existsSync(abs)) {
      problems.push(`${rel} 缺失（运行 npm run route-contract:gen）`)
      continue
    }
    if (read(rel) !== expected) problems.push(`${rel} 与文章注册表不一致（运行 npm run route-contract:gen）`)
  }
  return problems
}

export function assertContract() {
  const problems = checkContract()
  if (problems.length) {
    for (const p of problems) console.error(`✗ ${p}`)
    throw new Error('route-contract 过期：先运行 npm run route-contract:gen')
  }
}

let cached = null

/** 读取已生成的契约（缺失/损坏时抛错，不静默回退到前缀判断）。 */
export function readContract() {
  if (cached) return cached
  const abs = join(ROOT, CONTRACT_REL)
  if (!existsSync(abs)) throw new Error(`${CONTRACT_REL} 不存在（先运行 npm run route-contract:gen）`)
  const contract = JSON.parse(readFileSync(abs, 'utf8'))
  if (!Array.isArray(contract.articlePaths) || contract.articlePaths.length === 0) {
    throw new Error(`${CONTRACT_REL} 的 articlePaths 为空（先运行 npm run route-contract:gen）`)
  }
  cached = { ...contract, articleSet: new Set(contract.articlePaths) }
  return cached
}

/** 文章页 → 路径式 canonical；其余 → hash canonical；子站 duplicate → 主站。 */
export function canonicalFor(site, route, articleSet = readContract().articleSet) {
  const path = route.path
  const article = articleSet.has(path)
  if (route.duplicate) {
    return article ? `${MAIN_ORIGIN}${path}/` : `${MAIN_ORIGIN}/#${path}`
  }
  return article ? `${site.origin}${path}/` : `${site.origin}/#${path}`
}

/** 交互页在本站应用里的可打开地址。 */
export function appUrlFor(site, path) {
  return `${site.origin}/#${path}`
}

/** 壳页路径（物理文件）：非文章静态路由；主站文章页不生成壳。 */
export function shellAllowed(site, path, articleSet = readContract().articleSet) {
  if (path === '/' || path.includes(':') || path.includes('*')) return false
  if (site.isMain && articleSet.has(path)) return false
  return true
}

// ── CLI ────────────────────────────────────────────────────────────────────
function main() {
  if (process.argv.includes('--check')) {
    const problems = checkContract()
    if (problems.length) {
      for (const p of problems) console.error(`✗ ${p}`)
      process.exit(1)
    }
    const count = readContract().articlePaths.length
    console.log(`✅ route-contract 一致：${count} 条文章路径（路径 canonical）；其余为 hash canonical`)
    return
  }
  const files = writeContract()
  const count = readContract().articlePaths.length
  console.log(`✅ 已生成 route-contract（${count} 条文章路径）：${files.join(' / ')}`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
