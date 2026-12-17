import { createRouter, createWebHashHistory } from 'vue-router'
import { applyPageSeo } from '@/utils/site-seo.js'
import { trackPageview } from '@/utils/analytics.js'
import DocLayout from '@/layouts/DocLayout.vue'
import Home from '@/views/Home.vue'

// `meta.duplicate: true` = 「这一页在主站有同一路径的同一内容」。
//
// 本站是渲染器门户，像 /quickstart、/cases、/ai-gallery 这些页是把主站的页换成本站
// 的 UI 库再写一遍 —— 三站各有其实例，同一份内容出现三份，索引被稀释。带这个标记的
// 路由在 afterEach 里把 canonical 与 og:url 指回主站（见 utils/site-seo.js），
// 站点因此只对**本渲染器专属的页**（/es-form、/svg-icon、/guide…）声明所有权。
//
// 标记不是拍脑袋加的：scripts/gen-subsite-seo.mjs --check 把这份声明与主站路由表
// **双向**核对 —— 主站有这条路径就必须标，标了主站就必须有。
const routes = [
  {
    path: '/',
    component: DocLayout,
    children: [
      { path: '', name: 'Home', meta: { title: '首页' }, component: Home },
      { path: 'quickstart', name: 'QuickStart', meta: { title: '30 秒上手', duplicate: true }, component: () => import('@/views/QuickStart.vue') },
      {
        // P1 自由组合工作台（AntDV 端）：同一 intent 经 generate_composition({target:'antdv'}) 真实生成，
        // Page.vue 与片段原字节落盘并在本端真实运行（查询/编辑/guard/图表/debug/verify）。
        path: 'demos/composition',
        name: 'DemosComposition',
        meta: { title: '组合工作台 · AntDV', duplicate: true },
        component: () => import('@/views/DemosComposition.vue'),
      },
      { path: 'cases', name: 'Cases', meta: { title: '核心案例', duplicate: true }, component: () => import('@/views/Cases.vue') },
      {
        // 旗舰案例「合同审批工作台」：整页由 docs/cases/flagship-approval.json 驱动，
        // 三站加载同一份字节（scripts/sync-cases.mjs 分发）
        path: 'flagship-approval',
        name: 'FlagshipApproval',
        meta: { title: '旗舰案例：合同审批工作台', duplicate: true },
        component: () => import('@/views/FlagshipApproval.vue'),
      },
      {
        // F7「一句话 → 页面」：整页由 docs/cases/generated/purchase-approval.json 驱动 ——
        // AI 生成、未经手工修改的纯 JSON，三站加载同一份字节
        path: 'ai-generated',
        name: 'AiGenerated',
        meta: { title: '一句话生成：采购申请审批页', duplicate: true },
        component: () => import('@/views/AiGenerated.vue'),
      },
      {
        // A8 片段拼装：三个片段工具 → 一个非 CRUD 分析页（宿主取数 + 原生图表 + 弹窗）。
        // 片段由 `scripts/gen-fragment-dashboard.mjs` 生成，本页一行未改地使用它们。
        path: 'fragment-dashboard',
        name: 'FragmentDashboard',
        meta: { title: '片段拼装仪表盘', duplicate: true },
        component: () => import('@/views/FragmentDashboard.vue'),
      },
      {
        // A9 三栏对照：原生 / 手写 es-plus / AI 产物，四个口径同尺量（数字与源码同源生成）。
        path: 'native-vs-ai',
        name: 'NativeVsAi',
        meta: { title: '原生 vs 手写 vs AI 三栏对照', duplicate: true },
        component: () => import('@/views/NativeVsAi.vue'),
      },
      {
        // AI 案例画廊：清单来自 manifest 生成的 registry（docs/cases/ai-cases.json），
        // 列表页 + 通用宿主详情页共用同一份组件
        path: 'ai-gallery',
        name: 'AiGallery',
        meta: { title: 'AI 案例画廊', duplicate: true },
        component: () => import('@/views/AiGallery.vue'),
      },
      {
        // S2 组合画廊：18 例组合语料（6 个逻辑案例 × 3 端）的检视页。
        // 组合事实与产物由 `scripts/gen-composition-gallery.mjs` 用评测同一个函数算好，
        // 浏览器里不重算。排在 `ai-gallery/:id` 之前，避免被详情路由吃掉。
        path: 'ai-gallery/composition',
        name: 'AiGalleryComposition',
        meta: { title: '组合画廊 · 三端对照', duplicate: true },
        component: () => import('@/views/AiComposition.vue'),
      },
      {
        // S3 工具工作流：三条链、9 次真 handler 调用（入参冻结、出参逐字节）。
        // 记录由 `scripts/gen-ai-workflows.mjs` 生成，浏览器里不重算。同样排详情路由之前。
        path: 'ai-gallery/workflows',
        name: 'AiGalleryWorkflows',
        meta: { title: 'MCP 工具工作流', duplicate: true },
        component: () => import('@/views/AiWorkflows.vue'),
      },
      {
        path: 'ai-gallery/:id',
        name: 'AiGalleryCase',
        meta: { title: 'AI 案例画廊 · 详情', duplicate: true },
        component: () => import('@/views/AiGallery.vue'),
      },
      { path: 'guide', name: 'Guide', meta: { title: '快速上手' }, component: () => import('@/views/Guide.vue') },
      {
        // 实战配方（P2-3b）：正文由主站 markdown 单源生成（gen-subsite-docs.mjs）
        path: 'recipes',
        name: 'GuideRecipes',
        meta: { title: '实战配方' },
        component: () => import('@/views/GuideRecipes.vue'),
      },
      {
        // 上线检查清单：正文由主站 markdown 单源生成（gen-subsite-docs.mjs）
        path: 'go-live-checklist',
        name: 'GuideChecklist',
        meta: { title: '上线检查清单' },
        component: () => import('@/views/GuideChecklist.vue'),
      },
      {
        // 生态与对比（S23）：正文同为主站 markdown 单源，薄模板 v-html 渲染。
        // 内容与渲染端无关（同一份配置三端通用），所以不做 duplicate 声明。
        path: 'faq',
        name: 'GuideFaq',
        meta: { title: '常见问题' },
        component: () => import('@/views/GuideFaq.vue'),
      },
      {
        path: 'comparison',
        name: 'GuideComparison',
        meta: { title: '与其它方案对比' },
        component: () => import('@/views/GuideComparison.vue'),
      },
      {
        // S23 第二步：基准 / 路线图 / Vue 2 周期 —— 同为 markdown 单源
        path: 'benchmark',
        name: 'GuideBenchmark',
        meta: { title: '性能与准确率基准' },
        component: () => import('@/views/GuideBenchmark.vue'),
      },
      {
        path: 'roadmap',
        name: 'GuideRoadmap',
        meta: { title: '路线图与版本策略' },
        component: () => import('@/views/GuideRoadmap.vue'),
      },
      {
        path: 'vue2-eol',
        name: 'GuideVue2Eol',
        meta: { title: 'Vue 2 支持周期' },
        component: () => import('@/views/GuideVue2Eol.vue'),
      },
      {
        // 组件总览（S9）：与主站 /components 同路径，导航树三站一致
        path: 'components',
        name: 'ComponentsIndex',
        meta: { title: '组件总览', duplicate: true },
        component: () => import('@/views/ComponentsIndex.vue'),
      },
      {
        // anchorTop：见 scrollBehavior 的注释（sticky 标签条的高度）
        path: 'es-form',
        name: 'EsForm',
        meta: { title: 'EsForm 动态表单', anchorTop: 120 },
        component: () => import('@/views/EsForm.vue'),
      },
      {
        path: 'es-table',
        name: 'EsTable',
        meta: { title: 'EsTable 动态表格', anchorTop: 120 },
        component: () => import('@/views/EsTable.vue'),
      },
      {
        path: 'es-dialog',
        name: 'EsDialog',
        meta: { title: 'EsDialog 动态弹窗' },
        component: () => import('@/views/EsDialog.vue'),
      },
      {
        path: 'es-crud-page',
        name: 'EsCrudPage',
        meta: { title: 'EsCrudPage CRUD页面' },
        component: () => import('@/views/EsCrudPage.vue'),
      },
      {
        path: 'es-error-boundary',
        name: 'EsErrorBoundary',
        meta: { title: 'EsErrorBoundary 错误边界' },
        component: () => import('@/views/EsErrorBoundary.vue'),
      },
      {
        path: 'svg-icon',
        name: 'SvgIcon',
        meta: { title: 'SvgIcon 图标' },
        component: () => import('@/views/SvgIcon.vue'),
      },
      {
        path: 'advanced',
        name: 'Advanced',
        meta: { title: '高级联动' },
        component: () => import('@/views/Advanced.vue'),
      },
      {
        path: 'es-vxe-table',
        name: 'EsVxeTable',
        meta: { title: 'vxe 高性能引擎' },
        component: () => import('@/views/EsVxeTable.vue'),
      },
      {
        path: 'ai-tools',
        name: 'AiTools',
        meta: { title: 'AI 工具链' },
        component: () => import('@/views/AiTools.vue'),
      },
      // S15：Playground 用 iframe 嵌主站（运行时在 Element Plus 侧），带 ?renderer=antdv
      {
        path: 'playground',
        name: 'Playground',
        meta: { title: 'Playground', duplicate: true },
        component: () => import('@/views/PlaygroundPage.vue'),
      },
      // 404 兜底：此前没有这一条，匹配不到的地址会渲染成整页空白。
      // 跨站链接（见 docs/cases/cases.json）写错时的表现就从「白屏」变成「404 页」。
      {
        path: ':pathMatch(.*)*',
        name: 'NotFound',
        meta: { title: '页面不存在' },
        component: () => import('@/views/NotFound.vue'),
      },
    ],
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  // 案例卡会带 `#anchor` 落到页内某一节（如 /es-table#selection）。
  // 以前没有 scrollBehavior，锚点只能靠浏览器默认行为，异步路由组件还没渲染完
  // 就已经跳过了 —— 表现是「链接指对了页面，但停在页首」。
  //
  // `meta.anchorTop`：分组页（/es-form、/es-table）的标签条是 sticky 的，
  // 落点要在顶栏 64px 之外再让出标签条的高度，否则标题正好压在标签条底下。
  // 数值与页面里的 ANCHOR_TOP 必须一致 —— 差一截会在平滑滚动结束后来一次小跳。
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash, top: to.meta.anchorTop || 88, behavior: 'smooth' }
    return { top: 0 }
  },
})

// 逐页 title：路由上一直写着 meta.title，却没有任何地方消费它 —— 22 个页面共用
// index.html 的那一句，分享十六条链接长得一模一样，浏览器历史也分不清。
// meta.title 是单一来源（scripts/check-subpage-title.mjs 断言每条具名路由都有）。
const SITE_SUFFIX = 'ES-Plus · Ant Design Vue'
const SITE_DEFAULT_TITLE = 'ES-Plus 开发文档 · Ant Design Vue 端'

router.afterEach((to) => {
  const title = to.matched
    .map((record) => record.meta && record.meta.title)
    .filter(Boolean)
    .pop()
  document.title = title ? `${title} · ${SITE_SUFFIX}` : SITE_DEFAULT_TITLE
  // canonical / og:url / robots：重复页指回主站，404 拿 noindex（utils/site-seo.js）
  applyPageSeo(to)
  trackPageview(to.fullPath)
})

export default router
