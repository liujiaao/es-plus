/**
 * 全站搜索索引的**唯一来源**。
 *
 * 审计（2026-10-27）发现搜索只索引 /guide/*：组件页、高级页、案例目录、AI 证据页、
 * Playground 全都搜不到 —— 而站点的价值主张恰恰集中在这些页面上。本模块把「哪些页面
 * 可搜、搜到的标题/摘要从哪来」收敛到一处，DocSearch 只负责交互。
 *
 * 数据来源与取舍：
 *   - 指南：正文由调用方（`utils/search-engine.ts`）从 `docs/doc-registry` 传入 ——
 *     本模块**不许自己 import 语料**，否则语料又会跟着任何引用者进入口；
 *   - 固定页：`utils/page-meta`（逐页 title/description 的单一真源，check:page-meta 守）；
 *   - 案例：`cases/cases.json`（21 组案例目录，链接自带 `#demo-*` 锚点）；
 *   - AI 画廊：`cases/generated/registry.js` 的逐条案例（`meta.nl` 当摘要）——
 *     与组件/高级页一样**按需**加载，它带着每个案例的 schema/mock/config；
 *   - 组件/高级：两个 `.data.ts` **按需**加载 —— 它们 `import.meta.glob(..., { eager: true })`
 *     把 103 个示例 SFC 原文（约 680KB）打进模块，不能进首屏包。见 search-engine 的
 *     loadExampleIndex()。
 *
 * 语言：正文只有中文单源（英文站只有带 contentEn 的指南有译文）。英文站搜英文关键词只能命中
 * 有 contentEn 的指南 —— 这是翻译批次的事，索引层不造假：不给中文正文编英文关键词。
 */
import casesCatalog from '@/cases/cases.json'
import { PAGE_META } from '@/utils/page-meta'

/** 指南正文的形状：与 `docs/doc-registry` 的 DocEntry 兼容，但本模块只认它需要的字段 */
export type GuideDoc = { title: string; titleEn?: string; content: string; contentEn?: string }

export type SearchCategory = 'guide' | 'component' | 'advanced' | 'case' | 'ai' | 'tool'

export interface SearchEntry {
  /** 结果标题：页面标题，或「页面 › 小节」 */
  title: string
  /** 跳转地址，可带 `#anchor` */
  path: string
  category: SearchCategory
  /** 摘要文本，只进索引不出现在界面上（界面显示命中结果里的 mark 片段） */
  content: string
  /** 1 = 页面级，2 = 页面内小节/示例 */
  level: number
}

/** 固定页：路径与分类只在这里写一次。`not-found` 不进搜索（它是兜底页）。 */
const FIXED_PAGES: { key: keyof typeof PAGE_META; path: string; category: SearchCategory }[] = [
  // 组件总览（S9）：读者最常搜「有哪些组件」，必须可搜到
  { key: 'components-index', path: '/components', category: 'guide' },
  { key: 'version-matrix', path: '/version-matrix', category: 'guide' },
  { key: 'quickstart', path: '/quickstart', category: 'guide' },
  { key: 'two-routes', path: '/two-routes', category: 'guide' },
  { key: 'capabilities', path: '/capabilities', category: 'guide' },
  { key: 'demos-crud', path: '/demos/crud', category: 'case' },
  { key: 'demos-composition', path: '/demos/composition', category: 'case' },
  { key: 'guide-composition', path: '/guide/composition', category: 'guide' },
  { key: 'guide-ai-delivery', path: '/guide/ai-delivery', category: 'ai' },
  { key: 'advanced-use-composition', path: '/advanced/use-composition', category: 'advanced' },
  { key: 'cases', path: '/cases', category: 'case' },
  { key: 'flagship-approval', path: '/flagship-approval', category: 'case' },
  { key: 'ai-generated', path: '/ai-generated', category: 'ai' },
  { key: 'ai-gallery', path: '/ai-gallery', category: 'ai' },
  { key: 'ai-gallery-composition', path: '/ai-gallery/composition', category: 'ai' },
  { key: 'ai-gallery-workflows', path: '/ai-gallery/workflows', category: 'ai' },
  { key: 'fragment-dashboard', path: '/fragment-dashboard', category: 'ai' },
  { key: 'native-vs-ai', path: '/native-vs-ai', category: 'ai' },
  { key: 'playground', path: '/playground', category: 'tool' },
  { key: 'ai-crud', path: '/ai-crud', category: 'ai' },
]

// 与 Doc.vue 的标题锚点算法逐字一致，否则搜到的 #anchor 打不开
const slugify = (text: string) =>
  text.toLowerCase().replace(/[^\w一-龥]+/g, '-').replace(/^-|-$/g, '')

/** 指南：按 h1–h3 切段（代码块先剔除，避免 fence 里的 `## ` 被当成标题）。 */
export function buildGuideEntries(isEn: boolean, guideDocs: Record<string, GuideDoc>): SearchEntry[] {
  const entries: SearchEntry[] = []
  for (const slug of Object.keys(guideDocs)) {
    const doc = guideDocs[slug]
    const raw = isEn && doc.contentEn ? doc.contentEn : doc.content
    const pageTitle = (isEn && doc.titleEn) || doc.title
    const routePath = `/guide/${slug}`

    const lines = raw.replace(/```[\s\S]*?```/g, '').split('\n')

    let pageHeading = ''
    const headings: { level: number; text: string; lineIdx: number }[] = []
    lines.forEach((line, idx) => {
      const m = /^(#{1,3})\s+(.+?)\s*$/.exec(line)
      if (m) {
        const level = m[1].length
        const text = m[2].replace(/[*_`]/g, '').trim()
        if (level === 1 && !pageHeading) pageHeading = text
        headings.push({ level, text, lineIdx: idx })
      }
    })

    headings.forEach((h, i) => {
      const next = headings[i + 1]
      const bodyLines = lines.slice(h.lineIdx + 1, next ? next.lineIdx : h.lineIdx + 20)
      const content = bodyLines
        .join(' ')
        .replace(/[#>*_`|\-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 200)

      entries.push({
        title: h.level === 1 ? h.text : `${pageHeading || pageTitle} › ${h.text}`,
        path: h.level === 1 ? routePath : `${routePath}#${slugify(h.text)}`,
        category: 'guide',
        content,
        level: h.level,
      })
    })
  }
  return entries
}

/** 固定页：标题/描述来自 PAGE_META，改文案只改那一个文件。 */
export function buildFixedEntries(): SearchEntry[] {
  return FIXED_PAGES.flatMap(({ key, path, category }) => {
    const meta = PAGE_META[key]
    if (!meta) return []
    return [{ title: meta.title, path, category, content: meta.description, level: 1 }]
  })
}

/**
 * 案例目录：每组一个「组标题」，每个案例一条，跳到主站对应示例的锚点。
 * 目录里 links.vue3 写的是主站路径（`/components/es-form#demo-basic`），可直接搜。
 */
export function buildCaseEntries(): SearchEntry[] {
  const entries: SearchEntry[] = []
  const levels = (casesCatalog as {
    levels: Record<string, { title: string; goal?: string; cases: { title: string; pain: string; win: string; links: Record<string, string> }[] }>
  }).levels

  for (const group of Object.values(levels)) {
    for (const c of group.cases) {
      const path = c.links?.vue3
      if (!path) continue
      entries.push({
        title: `${group.title} › ${c.title}`,
        path,
        category: 'case',
        // pain + win 是案例页上唯一的两句话，正好当摘要
        content: `${c.pain} ${c.win}`,
        level: 2,
      })
    }
  }
  return entries
}

/** AI 画廊条目需要的字段：与 `cases/generated/registry.js` 的 AI_CASES 项兼容 */
export type AiCaseLike = {
  id: string
  title: string
  host?: { kind?: string; route?: string }
  tokens?: string[]
  meta?: { nl?: string; description?: string }
}

type DocLike = {
  title: string
  description?: string
  features?: { name: string; desc: string }[]
  examples?: { key: string; title: string; description?: string }[]
  /**
   * 参数表按**分组**组织（`props` / `TableColumn` / `TableOptions` / `DialogOptions` …），
   * 不是只有 `props`。只索引 `api.props` 会让 `tableOptions.apiParams`、
   * `columns.filters` 这类真实字段名搜不到 —— 组件页明明写着，搜索却零结果。
   */
  api?: Record<string, { name: string; desc?: string; type?: string; default?: unknown }[]>
}

/**
 * AI 画廊：**逐条案例**进索引，不只索引画廊列表页。
 *
 * 此前搜「员工花名册」只命中 CLI 指南里的一张预设表 —— 真正的
 * `/ai-gallery/employee-roster` 搜不到，因为画廊的清单是 registry 在页面里现读的，
 * 索引层根本没见过它。17 个案例页只从画廊点得进去，等于「做了没人找得到」的另一种形态。
 *
 * 只收**通用宿主**（`host.kind === 'generic'`，页面就是 `/ai-gallery/<id>`）：
 * 定制宿主（合同审批 / 采购审批 / 片段看板）各有自己的路径，那三页已经在 FIXED_PAGES
 * 里，再收一条就是同一页两条搜索结果。
 *
 * 摘要用 `meta.nl`（每个案例的真实自然语言需求）+ 能力 token —— 开发者搜
 * `virtualScroll`、`expandConfig` 这类 schema 字段名也能落到案例页。
 */
export function buildAiCaseEntries(cases: Record<string, AiCaseLike>): SearchEntry[] {
  const entries: SearchEntry[] = []
  for (const c of Object.values(cases)) {
    if (!c || typeof c.title !== 'string' || c.host?.kind !== 'generic') continue
    entries.push({
      title: c.title,
      path: `/ai-gallery/${c.id}`,
      category: 'ai',
      // 不截断：tokens 往往排在 nl 之后，截断会把可搜的 schema 字段名丢掉。
      content: [c.meta?.nl ?? c.meta?.description ?? '', (c.tokens ?? []).join(' ')].join(' '),
      level: 1,
    })
  }
  return entries
}

/**
 * 组件 / 高级页：页面一条 + 每个示例一条（`#demo-<key>` 锚点）。
 *
 * `docs` 由调用方传进来 —— 这两个模块含 680KB 示例源码，只能按需 import。
 */
export function buildExampleEntries(
  docs: Record<string, DocLike>,
  base: '/components' | '/advanced',
  category: SearchCategory,
): SearchEntry[] {
  const entries: SearchEntry[] = []
  for (const [name, doc] of Object.entries(docs)) {
    if (!doc || typeof doc.title !== 'string') continue

    // 页面级摘要：描述 + 特性名 + **全部分组**的参数名，开发者搜
    // formItemList / apiParams / filters / expandConfig 都能落到页
    const featureText = (doc.features ?? []).map((f) => `${f.name} ${f.desc}`).join(' ')
    const apiText = Object.entries(doc.api ?? {})
      .map(
        ([group, rows]) =>
          `${group} ${(rows ?? []).map((p) => `${p.name} ${p.desc ?? ''}`).join(' ')}`,
      )
      .join(' ')
    entries.push({
      title: doc.title,
      path: `${base}/${name}`,
      category,
      // 不再截断：参数表尾部正是 TreeSelect / expandConfig / filters 这些
      // 最需要被搜到的键，600 字符会把它们整段丢掉。
      content: [doc.description ?? '', featureText, apiText].join(' '),
      level: 1,
    })

    for (const ex of doc.examples ?? []) {
      if (!ex?.key) continue
      entries.push({
        title: `${doc.title} › ${ex.title}`,
        path: `${base}/${name}#demo-${ex.key}`,
        category,
        content: ex.description ?? '',
        level: 2,
      })
    }
  }
  return entries
}
