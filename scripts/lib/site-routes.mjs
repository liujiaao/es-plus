/**
 * 站点路由/静态壳页的解析与契约派生（gen-site-shells、check-site-shells、gen-llms 共用）。
 *
 * 解析规则只有一套：路由表（三个站点结构不同，用深度扫描同时支持顶层与 children）
 * + 主站 PAGE_META（逐页 title/description 的单一来源）。
 *
 * 语义以 scripts/lib/route-contract.mjs 为准：
 *   · 文章页（ARTICLE_PATHS）→ 路径 canonical、预渲染、不生成壳；
 *   · 其余静态路由 → hash canonical、生成 noindex 跳转壳；
 *   · 子站 duplicate → canonical 指回主站对应地址。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parsePageMeta } from './page-meta-parse.mjs'
import {
  MAIN_ORIGIN,
  ROOT,
  SITES,
  appUrlFor,
  canonicalFor,
  readContract,
  shellAllowed,
} from './route-contract.mjs'

const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n?/g, '\n')

export function siteByKey(key) {
  const site = SITES.find((s) => s.key === key)
  if (!site) throw new Error(`未知站点：${key}（可选：${SITES.map((s) => s.key).join(', ')}）`)
  return site
}

/**
 * 解析一个站点的静态路由（跳过根、参数路由、通配）。
 * 返回 [{ path, name, title, description, duplicate }]，按源码顺序。
 */
export function routesOfSite(site, { pageMeta } = {}) {
  const src = read(site.router)
  const metaMap = pageMeta ?? (site.isMain ? parsePageMeta(read('es-plus-docs/src/utils/page-meta.ts')) : new Map())

  // 收集所有 `path:` 事件与深度（与旧版 shell 解析器一致，支持 children 嵌套）。
  const events = []
  let depth = 0
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') depth--
    else if (src[i] === 'p' && src.startsWith('path:', i)) events.push({ depth, index: i })
  }

  const out = []
  const seen = new Set()
  const stack = []
  for (let n = 0; n < events.length; n++) {
    const ev = events[n]
    // 当前路由对象的属性区：从 path 到下一个 path 事件（children 的 path 是边界）。
    // 路由的 name/meta 都在 path 之后、children 之前，因此不会读到下一路由。
    const end = events[n + 1]?.index ?? src.length
    const block = src.slice(ev.index, Math.min(end, ev.index + 1600))
    const pm = /^path:\s*['"`]([^'"`]*)['"`]/.exec(block)
    if (!pm) continue
    const value = pm[1]
    const nm = /name:\s*['"`]([^'"`]+)['"`]/.exec(block)
    const tm = /meta:\s*\{[^}]*title:\s*['"`]([^'"`]+)['"`]/.exec(block)
    const dm = /meta:\s*\{[^}]*description:\s*['"`]([^'"`]+)['"`]/.exec(block)
    const duplicate = /duplicate:\s*true/.test(block)
    const name = nm ? nm[1] : ''
    const meta = name ? metaMap.get(name) : undefined

    // 计算完整路径（相对父路由）
    while (stack.length && stack[stack.length - 1].depth >= ev.depth) stack.pop()
    const parent = stack.length ? stack[stack.length - 1].path : ''
    let full
    if (value.startsWith('/')) full = value
    else if (value === '') full = parent || '/'
    else full = `${parent === '/' ? '' : parent}/${value}`
    if (!full.startsWith('/')) full = '/' + full
    full = full.replace(/\/$/, '') || '/'
    stack.push({ depth: ev.depth, path: full })

    if (full === '/' || full.includes(':') || full.includes('*') || seen.has(full)) continue
    seen.add(full)
    out.push({
      path: full,
      name,
      title: tm?.[1] || meta?.title || '',
      description: dm?.[1] || meta?.description || '',
      duplicate,
    })
  }
  return out
}

/** 与哈希路由一致的站点页 URL（llms.txt 用）。 */
export function pageHashUrl(site, path) {
  if (!path || path === '/') return `${site.origin}/`
  return `${site.origin}/#${path}`
}

/**
 * 壳页清单：非文章静态路由，附带 title/description/duplicate/canonical/appUrl。
 * 主站文章页不在这里（由 gen-prerender 生成真实内容页）。
 */
export function shellRoutesOf(site, opts = {}) {
  const articleSet = opts.articleSet ?? readContract().articleSet
  const routes = routesOfSite(site, opts)
  return routes
    .filter((route) => shellAllowed(site, route.path, articleSet))
    .map((route) => ({
      ...route,
      canonical: canonicalFor(site, route, articleSet),
      appUrl: appUrlFor(site, route.path),
    }))
}

/** 静态路由（不去重、不排除文章）—— llms/SE0 守卫校验哈希链接用。 */
export function staticPathsOf(site, opts = {}) {
  return routesOfSite(site, opts).map((r) => r.path)
}

/** 静态资源（图片等）的 base 感知地址：Pages 镜像在 /es-plus/ 下也能取到。 */
export function withBase(base, path) {
  const b = base.endsWith('/') ? base : `${base}/`
  return `${b}${String(path).replace(/^\//, '')}`
}

/** 默认站点描述（壳页缺 description 时的兜底，取 dist/index.html 的 meta description）。 */
export function defaultDescriptionOf(site) {
  const file = join(ROOT, site.dist, 'index.html')
  if (!existsSync(file)) return ''
  const html = readFileSync(file, 'utf8')
  return /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html)?.[1] ?? ''
}

export { MAIN_ORIGIN }
