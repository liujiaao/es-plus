import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { applyPageSeo } from '@/utils/site-seo.js'
import { trackPageview } from '@/utils/analytics'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/Home.vue')
  },
  {
    path: '/quickstart',
    name: 'quickstart',
    component: () => import('@/views/QuickStart.vue')
  },
  {
    path: '/cases',
    name: 'cases',
    component: () => import('@/views/Cases.vue')
  },
  {
    // 旗舰案例「合同审批工作台」：整页由 docs/cases/flagship-approval.json 驱动，
    // 三站加载同一份字节（scripts/sync-cases.mjs 分发）
    path: '/flagship-approval',
    name: 'flagship-approval',
    component: () => import('@/views/FlagshipApproval.vue')
  },
  {
    // F7「一句话 → 页面」：整页由 docs/cases/generated/purchase-approval.json 驱动 ——
    // AI 生成、未经手工修改的纯 JSON，三站加载同一份字节
    path: '/ai-generated',
    name: 'ai-generated',
    component: () => import('@/views/AiGenerated.vue')
  },
  {
    // AI 案例画廊：清单来自 manifest 生成的 registry（docs/cases/ai-cases.json），
    // 列表页 + 通用宿主详情页（`/ai-gallery/<id>`）共用同一份组件。
    path: '/ai-gallery',
    name: 'ai-gallery',
    component: () => import('@/views/AiGallery.vue')
  },
  {
    // S2 组合画廊：18 例组合语料（6 个逻辑案例 × 3 端）的检视页。
    // 组合事实与产物由 `scripts/gen-composition-gallery.mjs` 用**评测同一个函数**算好，
    // 浏览器里不重算 —— 判据只有一份实现。必须排在 `/ai-gallery/:id` 之前（静态段优先，
    // 但显式顺序让「为什么 composition 不是某个案例 id」一眼可见）。
    path: '/ai-gallery/composition',
    name: 'ai-gallery-composition',
    component: () => import('@/views/AiComposition.vue')
  },
  {
    // S3 工具工作流：三条链、9 次真 handler 调用（入参冻结、出参逐字节）。
    // 记录由 `scripts/gen-ai-workflows.mjs` 生成，浏览器里不重算。同样排详情路由之前。
    path: '/ai-gallery/workflows',
    name: 'ai-gallery-workflows',
    component: () => import('@/views/AiWorkflows.vue')
  },
  {
    // A8 片段拼装：三个片段工具 → 一个非 CRUD 分析页（宿主取数 + 原生图表 + 弹窗）。
    // 片段由 `scripts/gen-fragment-dashboard.mjs` 生成，本页一行未改地使用它们。
    path: '/fragment-dashboard',
    name: 'fragment-dashboard',
    component: () => import('@/views/FragmentDashboard.vue')
  },
  {
    // A9 三栏对照：原生 / 手写 es-plus / AI 产物，四个口径同尺量（数字与源码同源生成）。
    path: '/native-vs-ai',
    name: 'native-vs-ai',
    component: () => import('@/views/NativeVsAi.vue')
  },
  {
    path: '/ai-gallery/:id',
    name: 'ai-gallery-case',
    component: () => import('@/views/AiGallery.vue')
  },
  // ── P1 两条主线 / 组合 / AI 交付 / 能力地图（新增）────────────────────
  {
    path: '/two-routes',
    name: 'two-routes',
    component: () => import('@/views/TwoRoutes.vue'),
  },
  {
    path: '/capabilities',
    name: 'capabilities',
    component: () => import('@/views/Capabilities.vue'),
  },
  {
    path: '/demos/crud',
    name: 'demos-crud',
    component: () => import('@/views/DemosCrud.vue'),
  },
  {
    path: '/demos/composition',
    name: 'demos-composition',
    component: () => import('@/views/DemosComposition.vue'),
  },
  {
    path: '/guide/composition',
    name: 'guide-composition',
    component: () => import('@/views/GuideComposition.vue'),
  },
  {
    path: '/guide/ai-delivery',
    name: 'guide-ai-delivery',
    component: () => import('@/views/GuideAiDelivery.vue'),
  },
  {
    path: '/advanced/use-composition',
    name: 'advanced-use-composition',
    component: () => import('@/views/UseComposition.vue'),
  },
  {
    path: '/guide/:name',
    name: 'guide',
    component: () => import('@/views/Doc.vue')
  },
  {
    // 组件总览（WP-S1 · S9）：必须排在 /components/:name **之前** ——
    // 参数路由会吞掉 /components，顺序反了总览页就永远打不开（且不报错，只是 404 到组件页）。
    path: '/components',
    name: 'components-index',
    component: () => import('@/views/ComponentsIndex.vue')
  },
  {
    path: '/components/:name',
    name: 'component',
    component: () => import('@/views/ComponentDoc.vue')
  },
  {
    path: '/advanced/:name',
    name: 'advanced',
    component: () => import('@/views/AdvancedDoc.vue')
  },
  {
    // 版本支持策略（S29）：矩阵数据由 gen-version-matrix 从各包 package.json 机械读取
    path: '/version-matrix',
    name: 'version-matrix',
    component: () => import('@/views/VersionMatrix.vue')
  },
  {
    path: '/playground',
    name: 'playground',
    component: () => import('@/views/Playground.vue')
  },
  {
    path: '/ai-crud',
    name: 'ai-crud',
    component: () => import('@/views/AiCrud.vue')
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFound.vue')
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    // 案例卡 / 跨站链接会带 `#demo-xxx` 落到页内某个示例上。
    // 以前这里无条件 `return { top: 0 }` —— 锚点被吞掉，链接看起来「指向了页面」
    // 却没落到内容上（es-eui 早就按 hash 滚动，docs 一直是回顶部）。
    if (to.hash) return { el: to.hash, top: 88, behavior: 'smooth' }
    return { top: 0 }
  }
})

// 逐页 canonical / og:url / robots（路线图 3.2）。
//
// 此前这三样都只在 index.html 里出现一次、都指向站点根 —— 十七个页面共用一个地址，
// 等于告诉索引「这些页不存在」（审计 P0-2）。标题与描述走 unhead（page-meta.ts），
// 但 canonical 与「这一页归谁」是**路由属性**，不随视图变，所以放在这里一次做完：
// 主站每页指向自己的页内地址，404 拿 noindex,follow。判据与实现见 utils/site-seo.js
// （三站同一份单源）。
router.afterEach((to) => {
  applyPageSeo(to)
  trackPageview(to.fullPath)
})

export default router
