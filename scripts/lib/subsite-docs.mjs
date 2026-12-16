/**
 * 子站文档单源的**清单**（生成器与守卫共用，避免两处漂移）。
 *
 * 为什么单独一个文件：`gen-subsite-docs.mjs` 是**可执行脚本**（import 它就会跑生成），
 * 守卫需要清单但不想触发写盘。把清单抽出来，两边 import 同一个数组 ——
 * 新增一页只改这里，生成与校验自动跟上。
 */

/** 要同步到子站的页面 slug（= 主站 `es-plus-docs/src/docs/<slug>.md` 的文件名） */
export const PAGES = [
  'go-live-checklist',
  // P2-3b：10 个实战配方（三站同源；正文由主站 recipes.md 渲染）
  'recipes',
  // S23 第一步：读者最常查的两页（内容与渲染端无关，只有跨页链接要按站改写）
  'faq',
  'comparison',
  // S23 第二步：基准 / 路线图 / Vue 2 周期 —— 数据口径页，正文同源，
  // 渲染端相关表述只在薄模板的导语里（正文讲的是项目整体，三站通用）
  'benchmark',
  'roadmap',
  'vue2-eol',
]

/** 接收同步内容的子站 */
export const SUBSITES = ['es-pc', 'es-eui']

/**
 * 主站规范地址：子站正文里的「主站页面」链接都指到这里。
 *
 * 与两个生成物（子站 sitemap / llms.txt / 外壳页）用的是同一个 origin，
 * 所以读者从子站点到主站时落在**规范域名**而不是历史镜像地址。
 */
export const MAIN_ORIGIN = 'https://main.esplus-ai.com'

/**
 * 每个页面在**两个子站里各自的路由路径**。
 *
 * 两个子站的路径结构本来就不一样（es-pc 是扁平路径，es-eui 在 `/guide/*` 下），
 * 所以这里按站登记，而不是从 slug 猜。用途有两个：
 *   1. 生成器把正文里的跨页链接改写成**本站**地址（见 lib/md-fragment.mjs）；
 *   2. 守卫断言「路由与文档导航里都有入口」。
 *
 * 加一页除了这里，还要给两个子站加薄模板、路由、DOC_NAV 条目与 doc-meta 日期键。
 */
export const ROUTE_MARKERS = {
  'go-live-checklist': 'go-live-checklist',
  recipes: 'recipes',
  faq: 'faq',
  comparison: 'comparison',
  benchmark: 'benchmark',
  roadmap: 'roadmap',
  'vue2-eol': 'vue2-eol',
}

/** 主站路径 → 本站在子站里的路径（正文链接改写用） */
export const SITE_ROUTES = {
  'es-pc': {
    'go-live-checklist': '/go-live-checklist',
    recipes: '/recipes',
    faq: '/faq',
    comparison: '/comparison',
    benchmark: '/benchmark',
    roadmap: '/roadmap',
    'vue2-eol': '/vue2-eol',
  },
  'es-eui': {
    'go-live-checklist': '/guide/go-live-checklist',
    recipes: '/guide/recipes',
    faq: '/guide/faq',
    comparison: '/guide/comparison',
    benchmark: '/guide/benchmark',
    roadmap: '/guide/roadmap',
    'vue2-eol': '/guide/vue2-eol',
  },
}

import { readFileSync as readSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderDocFragment, normalizeFragment } from './md-fragment.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** 源 markdown 路径（主站唯一真源） */
export const sourceOf = (slug) => join(ROOT, 'es-plus-docs', 'src', 'docs', `${slug}.md`)

/** 子站生成物路径（JS 模块：两种打包器都能直接 import） */
export const targetOf = (site, slug) => join(ROOT, site, 'src', 'docs', 'generated', `${slug}.js`)

/**
 * 该站正文里「主站路径 → 本站 hash 地址」的映射。
 *
 * 例：es-pc 的 faq 页把 `/guide/faq` 指到 `#/faq`；es-eui 的 faq 页指到 `#/guide/faq`。
 * 不在表里的站内链接由 `rewriteLinks` 统一转向主站（子站没有那些页面）。
 */
export function localRoutesOf(site) {
  const routes = SITE_ROUTES[site] || {}
  const out = {}
  for (const [slug, path] of Object.entries(routes)) {
    // 主站正文里的链接写的是 `/guide/<slug>`（指南类路径）
    out[`/guide/${slug}`] = `#${path}`
  }
  return out
}

/**
 * 渲染出某个 slug 的 HTML 片段（生成与校验共用，避免两处逻辑漂移）。
 *
 * 片段是**按站渲染**的：正文里的跨页链接要按该站的路由结构改写
 * （两子站路径不同，见 `SITE_ROUTES`），所以不能两站共用一份字符串。
 */
export function buildFragment(slug, site) {
  return normalizeFragment(
    renderDocFragment(readSync(sourceOf(slug), 'utf8'), {
      mainOrigin: MAIN_ORIGIN,
      localRoutes: localRoutesOf(site),
    }),
  )
}

/**
 * 把片段包成 JS 模块。
 *
 * 用 `JSON.stringify` 而不是模板字符串：正文里有反引号与 `${…}`（代码示例），
 * 模板字符串要逐个转义，漏一个就是构建期语法错误；JSON 字符串天然安全。
 */
export function moduleOf(slug, site) {
  return (
    '// 本文件由 scripts/gen-subsite-docs.mjs 生成，请勿手改。\n' +
    `// 源：es-plus-docs/src/docs/${slug}.md\n` +
    `export default ${JSON.stringify(buildFragment(slug, site))}\n`
  )
}
