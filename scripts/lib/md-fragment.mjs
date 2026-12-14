/**
 * markdown → 「子站可用的 HTML 片段」（阶段 4 / WP-S3 数据单源）。
 *
 * ## 为什么需要
 *
 * 主站是 markdown 驱动（`renderDocMarkdown`），两个子站是**手写 Vue 页面**。
 * 同一份内容要在三站同时存在，只有两条路：
 *   a) 三处各手写一遍 —— 内容必然分叉（审计 S21 记的就是这件事）；
 *   b) **一处写 markdown，生成另两站能直接 `v-html` 的 HTML 片段**。
 *
 * 这里走 b：主站的 `.md` 是唯一真源，本模块把它渲染成**自包含**的 HTML
 * （不带主站 chrome：不加复制按钮、不做站内链接改写、不注入 heading id 之外的脚本），
 * 由 `gen-subsite-docs.mjs` 写到两个子站，`check-subsite-docs.mjs` 校验新鲜度。
 *
 * ## 为什么不用主站的 `renderDocMarkdown`
 *
 * 那个模块依赖 Vite 侧的 `?raw` 资产与 `highlight.mjs`（打包后才有 hljs 实例）。
 * 生成器跑在 Node 里，直接复用会把打包逻辑引进来；而子站片段**不需要**高亮按钮
 * 那些交互（子站自己有 `code-block.js`）。这里用 `markdown-it` 的最小配置，
 * 只保留「标题 / 段落 / 列表 / 表格 / 代码块 / 引用 / 行内代码」这些内容性元素。
 */
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// `markdown-it` 只装在 `es-plus-docs` 这个 workspace 里（根依赖故意保持精简）。
// 脚本在 Node 里跑，用 createRequire 锚定到那份 package.json 解析 ——
// 比把依赖提到根、或让脚本路径依赖 node_modules 提升行为都更明确。
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const requireFromDocs = createRequire(join(ROOT, 'es-plus-docs', 'package.json'))
const MarkdownIt = requireFromDocs('markdown-it')

const md = new MarkdownIt({
  html: false, // 片段来自我们自己的 md，不放开裸 HTML
  linkify: false,
  breaks: false,
})

/** 主站规范地址：子站正文里的「主站页面」链接都指到这里 */
const DEFAULT_MAIN_ORIGIN = 'https://main.esplus-ai.com'

/** 文章类路径：主站构建期会为它们生成静态阅读页（`<path>/index.html`），路径式地址可用 */
const ARTICLE_PREFIX_RE = /^\/(guide|components|advanced)\/[^/]+$/

/**
 * 站内根路径链接（`/guide/x`、`/components/x`、`/fragment-dashboard`…）的处理。
 *
 * 为什么必须改：子站是 **hash 路由**，正文里原样留 `href="/guide/x"` 时，
 * 点击会整页跳到该路径的静态外壳，SPA 起来后没有 hash，落回首页 ——
 * 读者看到的是「链接指对了，但停在了首页」。所以：
 *   · 已同步到本站的页面（`localRoutes`）→ **本站 hash 地址**，读者留在本站；
 *   · 其余文章页 → 主站的静态阅读页（路径式，有预渲染，正文可读）；
 *   · 其余站点页 → 主站的**交互版**（hash 式，示例/搜索可用）。
 *
 * @param {string} html markdown-it 产出的 HTML
 * @param {string} mainOrigin 主站规范地址（结尾无斜杠）
 * @param {Record<string, string>} localRoutes 主站路径 → 本站 hash 地址（如 `/guide/faq` → `#/faq`）
 */
export function rewriteLinks(html, mainOrigin, localRoutes = {}) {
  return html.replace(/href="(\/(?!\/)[^"]*)"/g, (_match, href) => {
    const [pathPart, ...hashParts] = href.split('#')
    const hash = hashParts.length ? `#${hashParts.join('#')}` : ''
    const clean = pathPart.replace(/\/+$/, '') || '/'

    const local = localRoutes[clean]
    if (local) return `href="${local}${hash}"`
    if (ARTICLE_PREFIX_RE.test(clean)) return `href="${mainOrigin}${clean}/${hash}"`
    return `href="${mainOrigin}/#${clean}${hash}"`
  })
}

/**
 * 渲染成子站片段。
 *
 * 与主站的差异（有意为之，写在这里免得以后被当成 bug 修）：
 * - 代码块只产出 `<pre class="hljs"><code class="language-x">`，不加复制/折叠按钮；
 * - 标题不加 id（子站没有锚点目录）；
 * - 内部文档链接（`.md` 相对链接与 `/guide/x` 根路径链接）要么指向本站已同步的页面，
 *   要么转成主站绝对地址 —— 子站没有那些页面，留相对链接会 404 / 落回首页，
 *   读者点进去才是真的坑。
 *
 * @param {string} markdown 源 markdown
 * @param {{ mainOrigin?: string, localRoutes?: Record<string, string> }} [opts]
 * @returns {string} HTML 片段
 */
export function renderDocFragment(markdown, opts = {}) {
  const mainOrigin = (opts.mainOrigin || DEFAULT_MAIN_ORIGIN).replace(/\/+$/, '')
  const html = md.render(markdown)

  // 内部 .md 链接 → 主站对应的指南页（子站没有源文件）
  const withLinks = html.replace(
    /href="(?:\.\/)?([\w-]+)\.md"/g,
    (_m, slug) => `href="${mainOrigin}/guide/${slug}/"`,
  )

  const withLocalLinks = rewriteLinks(withLinks, mainOrigin, opts.localRoutes)

  // 取正文主体：去掉第一个 h1（页面标题由子站模板渲染，避免重复标题）
  return withLocalLinks.replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>\s*/, '')
}

/** 稳定化：去掉行尾空格与多余空行，便于做「生成物是否最新」的逐字节比对。 */
export function normalizeFragment(html) {
  return (
    html
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim() + '\n'
  )
}
