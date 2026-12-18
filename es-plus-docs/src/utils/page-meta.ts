/**
 * 逐页 title / description 的单一来源。
 *
 * 现状（2026-10-27 审计）：17 条路由里只有 Home / Doc / ComponentDoc 三处调了
 * useHead，其余 13 个视图（营销页、AI 证据页、工具页、404）共用 index.html 的
 * 那一份 title —— 分享出去十六条链接长得一模一样，浏览器历史也分不清，搜索
 * 结果里没有一个是能点进内容的描述。
 *
 * 为什么集中在表里而不是每个视图各写一份：
 *   - 同一句描述在「视图」「OG 卡片」「未来的 sitemap」之间会被抄三遍，改一处漏两处；
 *   - 门禁（scripts/check-page-meta.mjs）需要能静态读到「这个路由该有什么 title」，
 *     才能断言「每个路由都有且唯一」，散落在 SFC 里就只能靠正则猜。
 *
 * 约束（门禁会查）：
 *   - title 不含数字与百分号 —— 数字必须来自单源（check:site-claims 的同一原则），
 *     内容页标题不是宣传位，写死 76.5% 之类会在下次复测后变成假话；
 *   - title 在 30 个字符内（中文按字计），description 在 20–120 字之间。
 */
import { computed } from 'vue'
import { useHead } from '@unhead/vue'
import { useRoute } from 'vue-router'
import { techArticle, useJsonLd, webPage } from './json-ld'

export const SITE_TAGLINE = '中后台 CRUD 的配置层'

export const DEFAULT_DESCRIPTION =
  'ES-Plus —— 中后台 CRUD 的配置层：整页 CRUD 与自由组合；同一配置/同一 pageSchema 在三端可运行（按端适配）；AI 只写配置，产物可审、可改、可验证。'

export interface PageMeta {
  title: string
  description: string
}

/** 路由 name → 元信息。动态页（指南 / 组件 / 高级 / 画廊详情）在各自的视图里现算。 */
export const PAGE_META: Record<string, PageMeta> = {
  'version-matrix': {
    title: '版本支持策略',
    description: '各包的 peerDependencies 与 Node 要求矩阵（由脚本从 package.json 读取生成）、弃用周期与兼容别名策略。',
  },
    // 组件总览（S9）：组件组的第一页。
  // 注意形状：parsePageMeta 只认「两空格缩进 + title 紧跟 description」，
  // 中间插一个 titleEn 会让解析器跳过这一条，连带后面紧跟的条目一起失配。
  'components-index': {
    title: '组件总览',
    description: 'ES-Plus 六个核心组件一览：每个组件解决什么问题、对应文档与三端支持情况。',
  },
  quickstart: {
    title: '30 秒上手',
    description: '从安装依赖到第一个可跑页面的最短路径：三段代码、一份 JSON 配置，查询表单与表格自动联动。',
  },
  cases: {
    title: '核心案例总览',
    description: '真实业务场景的完整配置：查询、表格、弹窗、联动与权限，每张卡都能落到可直接复制的页面。',
  },
  'flagship-approval': {
    title: '旗舰案例 · 合同审批工作台',
    description: '一次审批工作台的完整拆解：整页由一份 JSON 驱动，查询表单、明细表格与审批弹窗如何拼在一起。',
  },
  // 描述同时是这一页的**搜索摘要**（search-index 的 buildFixedEntries 拿它当 content）。
  // 案例名「采购申请审批页」必须出现在这里：它是定制宿主，画廊的逐条索引不收它，
  // 搜案例名只能落到这一页 —— 少了这几个字，搜「采购审批」是零结果。
  'ai-generated': {
    title: 'AI 生成 · 一句话成页',
    description: '一句话描述需求，AI 产出一份可编译的 CRUD 配置，再用同一份配置渲染出三个渲染端的页面。本页案例是采购申请审批页。',
  },
  // 定制宿主的案例名只在这页的描述里（它是搜索摘要）：composition 案例
  // 「订单运营工作台（OrderOps）· 组合 composition@4」由本页承载（host.route=/ai-gallery），
  // 名字不在描述里 ⟹ 搜案例名是零结果（check:search-index）。它 origin=config（非模型）。
  'ai-gallery': {
    title: 'AI 与配置案例画廊',
    description: 'AI 生成、冻结配置与手写案例合集：标注 origin、三站 claim、replay 与可下载产物。含 composition@4 案例「订单运营工作台（OrderOps）· 组合 composition@4」（非模型）。',
  },
  'ai-gallery-composition': {
    title: '组合画廊 · 18 例事实与三端产物',
    description: 'CRUD 多面归并的组合事实与三端产物检视（18 例；数据页，不运行生成页）：证明字段归属、派生动作/弹窗与三端产物一致；composition@4 布局组合见组合工作台。',
  },
  'ai-gallery-workflows': {
    title: 'MCP 工具工作流',
    description: 'MCP 工具的真实调用链：输入、输出、校验结果与耗时逐条留档，与 IDE 里看到的一致。',
  },
  // 同 'ai-generated'：定制宿主的案例名只在这一页的描述里，它同时是搜索摘要
  'fragment-dashboard': {
    title: '片段拼装 · 分析看板',
    description: '用片段工具拼出一个非 CRUD 的分析页（片段拼装仪表盘）：宿主取数、原生图表与弹窗如何各归其位。',
  },
  'native-vs-ai': {
    title: '原生 · 手写 · AI 三栏对照',
    description: '同一功能的三种写法并列：原生模板、手写 ES-Plus 配置、AI 产物，用同一把尺子量成本。',
  },
  playground: {
    title: 'Playground 在线试',
    description: '在线改 JSON 配置，实时看表单、表格与弹窗的渲染结果，不用装任何依赖。',
  },
  'ai-crud': {
    title: 'AI CRUD 生成器',
    description: '自然语言转完整 CRUD 页面配置：支持 OpenAI 兼容接口，也可以不填 Key 用本地规则引擎。',
  },
  'two-routes': {
    title: '两条主线 · 整页 CRUD 与自由组合',
    description: '一份配置，两条主路：标准页面用整页 CRUD，多区块/自定义布局用自由组合；两条路共享三端渲染与可验证交付底座。',
  },
  capabilities: {
    title: '能力地图',
    description: 'es-plus 能力全景：整页 CRUD、自由组合、AI 可验证交付、三端渲染、迁移与上线，以及明确不支持的边界；每行带演示/文档/证据。',
  },
  'demos-crud': {
    title: '整页 CRUD 完整示例',
    description: '从一份 StructuredCrudConfig 到可运行、可审、可改、可验、三端可运行的整页 CRUD：真实运行页、配置、生成物、patch、verify 与成本边界。',
  },
  'demos-composition': {
    title: '自由组合工作台',
    description: '真实运行的 composition@4 工作台：片段 + 手写组件 + slot + layout + wires/guard，附手写 useComposition 等价示例、debug 与 handoff/verify。',
  },
  'guide-composition': {
    title: '组合指南',
    description: '自由组合完整指南：概念、生成式与手写式两种写法、layout/component/slot/wires/guard、useComposition API、debug、handoff/eject 与边界。',
  },
  'guide-ai-delivery': {
    title: 'AI 可验证交付',
    description: 'AI 只写配置/意图：artifact@3、patch@1、host-protocol@1、verify_artifact、handoff/eject 与 eval/claim 阶梯——保证什么、不保证什么、如何复跑。',
  },
  'advanced-use-composition': {
    title: 'useComposition 手写组合页',
    description: '不经过生成器，用模板 refs + useComposition 装配多区块页面：节点、wires、emit、componentHandlers 与 debug 三视图。',
  },
  'not-found': {
    title: '页面不存在',
    description: '这个地址没有对应页面，可能是链接过期或拼写有误 —— 从搜索或侧栏重新进入。',
  },
}

type PageMetaSource = string | PageMeta | (() => PageMeta | null | undefined)

function resolveSource(source: PageMetaSource): () => PageMeta | null {
  if (typeof source === 'string') return () => PAGE_META[source] ?? null
  if (typeof source === 'function') return source
  return () => source
}

/**
 * 挂上本页的 title / description / OG / JSON-LD。
 *
 * `titleTemplate` 在 main.ts 里统一加 ` · ES-Plus`，这里只管裸标题 ——
 * 两处都拼会得到「X · ES-Plus · ES-Plus」。
 *
 * 结构化数据的类型按**路由名**分：指南 / 组件 / 高级用法是有正文的文章（TechArticle），
 * 其余是普通内容页（WebPage）。首页与另三个自己调 useHead 的视图不经过这里，
 * 各自显式给类型（见 Home.vue 的 SoftwareApplication）。
 */
export function usePageMeta(source: PageMetaSource) {
  const get = resolveSource(source)
  const meta = computed<PageMeta>(() => get() ?? { title: SITE_TAGLINE, description: DEFAULT_DESCRIPTION })
  const route = useRoute()
  const isArticle = ['guide', 'component', 'advanced'].includes(String(route.name ?? ''))

  useHead({
    title: () => meta.value.title,
    meta: [
      { name: 'description', content: () => meta.value.description },
      { property: 'og:title', content: () => `${meta.value.title} · ES-Plus` },
      { property: 'og:description', content: () => meta.value.description },
    ],
  })

  useJsonLd(() => {
    const input = { title: meta.value.title, description: meta.value.description, path: route.path }
    return isArticle ? techArticle({ ...input, section: route.path.split('/')[1] }) : webPage(input)
  })
}
