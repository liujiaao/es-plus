/**
 * 三站页脚数据（路线图 1.8）—— 无框架依赖的纯函数
 *
 * 单一权威源：`docs/theme/site-footer.js` → `scripts/sync-theme.mjs` 分发到三站
 * `src/utils/site-footer.js`，禁止手改各站点副本。
 *
 * ## 为什么由数据 + 纯函数构成，而不是共享组件
 *
 * 三站分别跑在 Vue 3（主站）、Vue 3 + antdv、Vue 2 + Element UI 上，**没有**可以
 * 三方共用的组件格式。能共享的是「有哪些栏、每栏有哪些链接、站内链接在本站叫什么
 * 路径」；渲染那一层只有二十行模板，各写一遍比引入跨版本组件桥接便宜得多。
 *
 * 站内路径是三站唯一真正不同的部分（`/guide/getting-started` vs `/guide` vs
 * `/guide/quickstart`），因此显式列成 `SITE_ROUTES`：写错的代价是页脚里一个 404，
 * 而这正是本批要消灭的东西，不能靠「大概能猜到」。
 */

/** 品牌与仓库常量（与 doc-chrome.js 的 REPO_URL/REPO_BRANCH 同一份事实，引用不复制） */
export const FOOTER_REPO = 'https://github.com/liujiaao/es-plus'
export const FOOTER_DISCUSSIONS = `${FOOTER_REPO}/discussions`
export const FOOTER_ISSUES = `${FOOTER_REPO}/issues/new`
export const FOOTER_LICENSE = `${FOOTER_REPO}/blob/master/LICENSE`
export const FOOTER_NPM = 'https://www.npmjs.com/package/@es-plus/vue3'

/**
 * 各站对应的 npm 包。
 *
 * 页脚此前三站都指向 `@es-plus/vue3`：在 antdv / Element UI 站上，读者点「npm 包」
 * 落到的是另一个渲染端 —— 页脚是版本与安装方式的入口，指错等于把读者送去装错包。
 */
export const FOOTER_NPM_BY_SITE = {
  'es-plus-docs': 'https://www.npmjs.com/package/@es-plus/vue3',
  'es-pc': 'https://www.npmjs.com/package/@es-plus/adapter-antdv',
  'es-eui': 'https://www.npmjs.com/package/@es-plus/vue2',
}

/**
 * 站内链接键 → 各站实际路径。
 * 键是语义（quickstart / components / cases），值必须与各站 router 真实存在。
 */
export const SITE_ROUTES = {
  'es-plus-docs': {
    quickstart: '/quickstart',
    guide: '/guide/getting-started',
    components: '/components',
    cases: '/cases',
    ai: '/ai-crud',
    aiCrud: '/ai-crud',
    twoRoutes: '/two-routes',
    crudDemo: '/demos/crud',
    compositionDemo: '/demos/composition',
    capabilities: '/capabilities',
    comparison: '/guide/comparison',
    aiDelivery: '/guide/ai-delivery',
    mcp: '/guide/mcp-server',
    cli: '/guide/cli',
    benchmark: '/guide/benchmark',
    recipes: '/guide/recipes',
    migration: '/guide/migration',
    goLive: '/guide/go-live-checklist',
    roadmap: '/guide/roadmap',
    faq: '/guide/faq',
    contributing: '/guide/contributing',
  },
  'es-pc': {
    quickstart: '/quickstart',
    guide: '/guide',
    components: '/components',
    cases: '/cases',
    ai: '/ai-tools',
    aiCrud: '/ai-tools',
    crudDemo: '/es-crud-page',
    benchmark: '/benchmark',
    recipes: '/recipes',
    goLive: '/go-live-checklist',
    roadmap: '/roadmap',
    faq: '/faq',
    comparison: '/comparison',
  },
  'es-eui': {
    quickstart: '/quickstart',
    guide: '/guide/quickstart',
    components: '/components',
    cases: '/cases',
    ai: '/ai-tools',
    aiCrud: '/ai-tools',
    compositionDemo: '/demos/composition',
    benchmark: '/guide/benchmark',
    recipes: '/guide/recipes',
    goLive: '/guide/go-live-checklist',
    roadmap: '/guide/roadmap',
    faq: '/guide/faq',
    comparison: '/guide/comparison',
  },
}

/** 三站身份（与 utils/sites 的 SITES 一一对应；这里只放页脚需要的三样） */
export const FOOTER_SITES = [
  { key: 'es-plus-docs', zh: 'Vue 3 · Element Plus', en: 'Vue 3 · Element Plus', href: 'https://main.esplus-ai.com/' },
  { key: 'es-pc', zh: 'Vue 3 · Ant Design Vue', en: 'Vue 3 · Ant Design Vue', href: 'https://antdv.esplus-ai.com/' },
  { key: 'es-eui', zh: 'Vue 2 · Element UI', en: 'Vue 2 · Element UI', href: 'https://esui.esplus-ai.com/' },
]

/**
 * 生成页脚四列。
 *
 * @param {object} options
 * @param {'es-plus-docs'|'es-pc'|'es-eui'} options.siteKey 当前站点
 * @param {string} [options.locale] `zh`（默认）或 `en`
 * @param {string} [options.rendererZh] 底部版权行的中文渲染端名
 * @param {string} [options.rendererEn] 底部版权行的英文渲染端名
 * @returns {{ title: string, links: { text: string, href: string, external: boolean, current: boolean }[] }[]}
 */
export function buildFooterColumns({ siteKey, locale = 'zh', rendererZh = '', rendererEn = '' } = {}) {
  const en = String(locale).toLowerCase().startsWith('en')
  const routes = SITE_ROUTES[siteKey] || SITE_ROUTES['es-plus-docs']
  const CANON = 'https://main.esplus-ai.com/#'

  const item = (textZh, textEn, href, { external = false, current = false } = {}) => ({
    text: en ? textEn : textZh,
    href,
    external,
    current,
  })
  /** 本站有该页 → 站内路由；否则链主站 canonical（并标 external）。 */
  const link = (key, zh, textEn, fallbackPath) => {
    const local = routes[key]
    if (local) return item(zh, textEn, local)
    return item(zh, textEn, CANON + fallbackPath, { external: true })
  }

  return [
    {
      title: en ? 'Product' : '产品',
      links: [
        link('twoRoutes', '两条主线', 'Two routes', '/two-routes'),
        link('crudDemo', '整页 CRUD', 'Full-page CRUD', '/demos/crud'),
        link('compositionDemo', '自由组合', 'Free composition', '/demos/composition'),
        link('capabilities', '能力地图', 'Capability map', '/capabilities'),
        link('comparison', '对比与护城河', 'Compare & moat', '/guide/comparison'),
      ],
    },
    {
      title: en ? 'AI-native' : 'AI 原生',
      links: [
        link('aiCrud', 'AI 工坊', 'AI workshop', '/ai-crud'),
        link('mcp', 'MCP Server', 'MCP Server', '/guide/mcp-server'),
        link('cli', 'CLI', 'CLI', '/guide/cli'),
        link('aiDelivery', '可验证交付', 'Verifiable delivery', '/guide/ai-delivery'),
        link('benchmark', '评测与基准', 'Eval & benchmarks', '/guide/benchmark'),
      ],
    },
    {
      title: en ? 'Developers' : '开发者',
      links: [
        link('quickstart', '快速开始', 'Quick start', '/quickstart'),
        link('components', '组件', 'Components', '/components'),
        link('recipes', '实战配方', 'Recipes', '/guide/recipes'),
        link('migration', '迁移指南', 'Migration guide', '/guide/migration'),
        link('goLive', '上线检查清单', 'Go-live checklist', '/guide/go-live-checklist'),
      ],
    },
    {
      title: en ? 'About' : '关于',
      links: [
        link('roadmap', '路线图', 'Roadmap', '/guide/roadmap'),
        link('faq', '常见问题', 'FAQ', '/guide/faq'),
        link('contributing', '贡献指南', 'Contributing', '/guide/contributing'),
        ...FOOTER_SITES.map((site) =>
          item(site.zh, site.en, site.href, { external: true, current: site.key === siteKey })
        ),
        item('GitHub 仓库', 'GitHub', FOOTER_REPO, { external: true }),
      ],
    },
  ]
}

/**
 * 底部版权行：品牌 · 定位 ／ © 年份 · 本站渲染端 · 许可证。
 * 返回纯文本片段数组，由各站模板用分隔符拼起来（避免模板里再写一遍年份逻辑）。
 */
/**
 * 底部版权行：品牌 · 定位 ／ © 年份 · 本站渲染端 · 许可证 ／（可选）能力声明。
 *
 * `capabilityNote` 是**站点专属的诚实声明**：目前只有 es-eui 用得上 ——
 * 那一站是 light-only（Element UI 2.x 没有官方深色主题，且 Vue 2 已 EOL），
 * 而另两站有深色切换。不写明的话，读者会在 es-eui 上找主题按钮而找不到。
 *
 * 用参数而不是在模板里硬写：页脚数据是三站单源（本文件），
 * 硬写进某一站的模板就会被下一次 sync-theme 冲掉。
 */
export function buildFooterMeta({
  locale = 'zh',
  rendererZh = '',
  rendererEn = '',
  year = new Date().getFullYear(),
  positioningZh = '',
  positioningEn = '',
  capabilityNote = '',
} = {}) {
  const en = String(locale).toLowerCase().startsWith('en')
  const renderer = en ? rendererEn : rendererZh
  const positioning = en ? positioningEn : positioningZh
  const parts = [
    positioning ? `ES-Plus · ${positioning}` : 'ES-Plus',
    `© ${year}`,
    renderer ? `${renderer}${en ? '' : ' 渲染端'}` : '',
    capabilityNote,
    en ? 'MIT License' : 'MIT 许可证',
  ]
  return parts.filter(Boolean)
}
