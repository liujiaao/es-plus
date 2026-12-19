<template>
  <ReleaseBanner />
    <a-layout class="doc-layout" :class="{ 'is-landing': isLanding }">
    <!-- 键盘用户的第一站：Tab 一下跳过顶部导航 + 侧栏，直达正文（路线图 1.7）。
         a-layout-content 渲染出的就是 <main>，落点 id 挂在它身上。 -->
    <a class="es-skip-link" href="#es-main">跳到主内容</a>
    <!-- 顶部导航 -->
    <a-layout-header class="doc-header">
      <div class="header-left">
        <!-- 窄屏抽屉开关：与侧栏的 collapsed 同一个状态，两处指同一件事 -->
        <a-button
          class="nav-toggle"
          type="text"
          :aria-label="siderCollapsed ? '打开菜单' : '关闭菜单'"
          :aria-expanded="String(!siderCollapsed)"
          @click="siderCollapsed = !siderCollapsed"
        >
          <MenuOutlined />
        </a-button>
        <a-space align="center" :size="12">
          <!-- 品牌标记：此前这里用的是 Ant Design Vue 的 BookOutlined 图标 ——
               拿第三方 UI 库的图标当自己的 logo，另两站用的是「ES」方块，
               同一个产品三处标记各不相同。统一为「ES」方块（配色走品牌 token）。 -->
          <span class="logo-mark">ES</span>
          <span class="logo-text">ES-Plus 开发文档</span>
        </a-space>
      </div>
      <div class="header-right">
        <a-space :size="16">
          <!-- 站内搜索（审计 P1-4）：词表取自路由 meta.title，样式见 docs-chrome.css -->
          <DocSearch />
          <a-dropdown :trigger="['click']">
            <a-button type="link" class="site-switcher-btn" aria-label="切换站点">
              <template #icon><SwapOutlined /></template>
              <span class="site-label-text">{{ currentSiteLabel }}</span>
            </a-button>
            <template #overlay>
              <a-menu :selectable="false" @click="switchSite">
                <a-menu-item v-for="s in SITES" :key="s.key">
                  <span>{{ s.key === currentSite ? '✓ ' : '' }}{{ s.label }}</span>
                </a-menu-item>
              </a-menu>
            </template>
          </a-dropdown>
          <a-button type="link" class="github-btn" href="https://github.com/liujiaao/es-plus" target="_blank">
            <GithubOutlined /><span class="github-text"> GitHub</span>
          </a-button>
          <!-- 深色开关（审计 P1-4）：与主文档站同一套口径，图标用同一组线性 SVG，
               不额外引第三方图标包 -->
          <a-button
            type="text"
            class="theme-btn"
            :aria-label="isDark ? '切换亮色' : '切换暗色'"
            :title="isDark ? '切换亮色' : '切换暗色'"
            :aria-pressed="isDark ? 'true' : 'false'"
            @click="toggleTheme"
          >
            <svg v-if="isDark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          </a-button>
          <!-- 版本号是元信息，不是主行动：此前它被渲染成 ant-btn-primary，
               和「快速上手」抢同一视觉层级（审计 P1-7）。改成中性胶囊 + 等宽数字。 -->
          <span class="version-chip" :title="`@es-plus/adapter-antdv v${adapterVersion}`">v{{ adapterVersion }}</span>
        </a-space>
      </div>
    </a-layout-header>

    <a-layout class="doc-body">
      <!-- 侧边栏：窄屏收成抽屉（collapsed-width=0），开关在顶栏左侧 -->
      <a-layout-sider
        v-model:collapsed="siderCollapsed"
        class="doc-sider"
        width="260"
        :collapsed-width="0"
        breakpoint="lg"
        :trigger="null"
        aria-label="文档目录"
      >
        <!-- 每个条目都用 <router-link> 承载：<a-menu-item> 渲染出来是 <li>，
             只靠 @click + router.push 的话，这里根本没有 <a href> —— 右键
             「在新标签页打开」、复制链接、搜索引擎抓取全都拿不到地址。 -->
        <a-menu
          v-model:selectedKeys="selectedKeys"
          v-model:openKeys="openKeys"
          mode="inline"
          :style="{ borderInlineEnd: 'none' }"
        >
          <!-- 概览 -->
        <a-menu-item key="home">
          <template #icon><HomeOutlined /></template>
          <router-link to="/" class="menu-link">首页</router-link>
        </a-menu-item>

        <!-- 开始（与主站/子站同名同序的 7 组骨架；本端没有的页链主站 canonical） -->
        <a-sub-menu key="start-group">
          <template #icon><RocketOutlined /></template>
          <template #title>开始</template>
          <a-menu-item key="two-routes">
            <a href="https://main.esplus-ai.com/#/two-routes" target="_blank" rel="noopener" class="menu-link">两条主线（主站）</a>
          </a-menu-item>
          <a-menu-item key="guide">
            <router-link to="/guide" class="menu-link">快速上手</router-link>
          </a-menu-item>
          <a-menu-item key="quickstart">
            <router-link to="/quickstart" class="menu-link">30 秒看懂</router-link>
          </a-menu-item>
          <a-menu-item key="cases">
            <router-link to="/cases" class="menu-link">案例总览</router-link>
          </a-menu-item>
          <a-menu-item key="recipes">
            <router-link to="/recipes" class="menu-link">实战配方</router-link>
          </a-menu-item>
        </a-sub-menu>

        <!-- 整页 CRUD -->
        <a-sub-menu key="crud-group">
          <template #icon><ThunderboltOutlined /></template>
          <template #title>整页 CRUD</template>
          <a-menu-item key="es-crud-page">
            <router-link to="/es-crud-page" class="menu-link">完整示例 · EsCrudPage</router-link>
          </a-menu-item>
          <a-menu-item key="flagship-approval">
            <router-link to="/flagship-approval" class="menu-link">旗舰案例 · 合同审批</router-link>
          </a-menu-item>
          <a-menu-item key="ai-generated">
            <router-link to="/ai-generated" class="menu-link">AI 一句话成页</router-link>
          </a-menu-item>
          <a-menu-item key="playground">
            <router-link to="/playground" class="menu-link">Playground</router-link>
          </a-menu-item>
        </a-sub-menu>

        <!-- 自由组合 -->
        <a-sub-menu key="composition-group">
          <template #icon><ExperimentOutlined /></template>
          <template #title>自由组合</template>
          <a-menu-item key="composition-lab">
            <router-link to="/demos/composition" class="menu-link">组合工作台 · AntDV 接入页</router-link>
          </a-menu-item>
          <a-menu-item key="composition-main-run">
            <a href="https://main.esplus-ai.com/#/demos/composition" target="_blank" rel="noopener" class="menu-link">主站运行实例（Element Plus）</a>
          </a-menu-item>
          <a-menu-item key="composition-guide">
            <a href="https://main.esplus-ai.com/#/guide/composition" target="_blank" rel="noopener" class="menu-link">组合指南（主站）</a>
          </a-menu-item>
          <a-menu-item key="use-composition">
            <a href="https://main.esplus-ai.com/#/advanced/use-composition" target="_blank" rel="noopener" class="menu-link">useComposition 手写组合页（主站）</a>
          </a-menu-item>
          <a-menu-item key="fragment-dashboard">
            <router-link to="/fragment-dashboard" class="menu-link">片段拼装看板</router-link>
          </a-menu-item>
          <a-menu-item key="ai-gallery-composition">
            <router-link to="/ai-gallery/composition" class="menu-link">组合画廊 · 18 例</router-link>
          </a-menu-item>
        </a-sub-menu>

        <!-- AI 原生 -->
        <a-sub-menu key="ai-group">
          <template #icon><RobotOutlined /></template>
          <template #title>AI 原生</template>
          <a-menu-item key="ai-tools">
            <router-link to="/ai-tools" class="menu-link">AI 工具链</router-link>
          </a-menu-item>
          <a-menu-item key="ai-gallery">
            <router-link to="/ai-gallery" class="menu-link">AI 案例画廊</router-link>
          </a-menu-item>
          <a-menu-item key="ai-gallery-workflows">
            <router-link to="/ai-gallery/workflows" class="menu-link">MCP 工具工作流</router-link>
          </a-menu-item>
          <a-menu-item key="native-vs-ai">
            <router-link to="/native-vs-ai" class="menu-link">原生 · 手写 · AI 对照</router-link>
          </a-menu-item>
          <a-menu-item key="ai-delivery">
            <a href="https://main.esplus-ai.com/#/guide/ai-delivery" target="_blank" rel="noopener" class="menu-link">可验证交付（主站）</a>
          </a-menu-item>
          <a-menu-item key="benchmark">
            <router-link to="/benchmark" class="menu-link">评测与基准</router-link>
          </a-menu-item>
        </a-sub-menu>

        <!-- 组件（与顶栏「组件」同名；引擎与 Playground 归此组） -->
        <a-sub-menu key="components-group">
          <template #icon><AppstoreOutlined /></template>
          <template #title>组件</template>
          <a-menu-item key="components-index">
            <router-link to="/components" class="menu-link">组件总览</router-link>
          </a-menu-item>
          <a-menu-item key="es-form">
            <router-link to="/es-form" class="menu-link">EsForm 动态表单</router-link>
          </a-menu-item>
          <a-menu-item key="es-table">
            <router-link to="/es-table" class="menu-link">EsTable 动态表格</router-link>
          </a-menu-item>
          <a-menu-item key="es-dialog">
            <router-link to="/es-dialog" class="menu-link">EsDialog 动态弹窗</router-link>
          </a-menu-item>
          <a-menu-item key="advanced">
            <router-link to="/advanced" class="menu-link">高级联动</router-link>
          </a-menu-item>
          <a-menu-item key="es-vxe-table">
            <router-link to="/es-vxe-table" class="menu-link">vxe 高性能引擎</router-link>
          </a-menu-item>
          <a-menu-item key="es-error-boundary">
            <router-link to="/es-error-boundary" class="menu-link">EsErrorBoundary 错误边界</router-link>
          </a-menu-item>
          <a-menu-item key="svg-icon">
            <router-link to="/svg-icon" class="menu-link">SvgIcon 图标</router-link>
          </a-menu-item>
        </a-sub-menu>

        <!-- 迁移与上线 -->
        <a-sub-menu key="migration-group">
          <template #icon><CheckCircleOutlined /></template>
          <template #title>迁移与上线</template>
          <a-menu-item key="go-live-checklist">
            <router-link to="/go-live-checklist" class="menu-link">上线检查清单</router-link>
          </a-menu-item>
          <a-menu-item key="vue2-eol">
            <router-link to="/vue2-eol" class="menu-link">Vue 2 支持周期</router-link>
          </a-menu-item>
          <a-menu-item key="migration">
            <a href="https://main.esplus-ai.com/#/guide/migration" target="_blank" rel="noopener" class="menu-link">迁移指南（主站）</a>
          </a-menu-item>
          <a-menu-item key="permission-i18n">
            <a href="https://main.esplus-ai.com/#/guide/permission-i18n" target="_blank" rel="noopener" class="menu-link">权限与 i18n（主站）</a>
          </a-menu-item>
          <a-menu-item key="schema-setup">
            <a href="https://main.esplus-ai.com/#/guide/schema-setup" target="_blank" rel="noopener" class="menu-link">Schema 接入（主站）</a>
          </a-menu-item>
        </a-sub-menu>

        <!-- 对比与关于 -->
        <a-sub-menu key="about-group">
          <template #icon><ReadOutlined /></template>
          <template #title>对比与关于</template>
          <a-menu-item key="comparison">
            <router-link to="/comparison" class="menu-link">对比与护城河</router-link>
          </a-menu-item>
          <a-menu-item key="roadmap">
            <router-link to="/roadmap" class="menu-link">路线图</router-link>
          </a-menu-item>
          <a-menu-item key="faq">
            <router-link to="/faq" class="menu-link">常见问题</router-link>
          </a-menu-item>
          <a-menu-item key="main-docs">
            <a href="https://main.esplus-ai.com/" target="_blank" rel="noopener" class="menu-link">主站完整文档</a>
          </a-menu-item>
          <a-menu-item key="contributing">
            <a href="https://main.esplus-ai.com/#/guide/contributing" target="_blank" rel="noopener" class="menu-link">贡献指南（主站）</a>
          </a-menu-item>
          <a-menu-item key="changelog">
            <a href="https://main.esplus-ai.com/#/guide/changelog" target="_blank" rel="noopener" class="menu-link">变更日志（主站）</a>
          </a-menu-item>
          <a-menu-item key="github">
            <a href="https://github.com/liujiaao/es-plus" target="_blank" rel="noopener" class="menu-link">GitHub</a>
          </a-menu-item>
        </a-sub-menu>
      </a-menu>
      </a-layout-sider>

      <!-- 内容区域 -->
      <a-layout-content id="es-main" tabindex="-1" class="doc-content">
        <!-- 文档页走「正文 + 右栏目录」两栏（.es-doc-with-toc 由 docs-chrome.css 定义），
             首页/案例/画廊这类非文档页不登记在 DOC_NAV 里，左侧单独占满、不渲染 chrome。 -->
        <div class="content-wrapper es-doc-content es-doc-with-toc">
          <div class="es-doc-body">
            <!-- 面包屑：分组来自 DOC_NAV，是非文档页时整块不渲染 -->
            <nav v-if="docEntry" class="es-doc-crumbs" aria-label="面包屑">
              <router-link to="/">首页</router-link>
              <span class="es-doc-crumbs-sep">/</span>
              <span>{{ docEntry.group }}</span>
              <span class="es-doc-crumbs-sep">/</span>
              <span class="is-current">{{ docEntry.title }}</span>
            </nav>

            <router-view />

            <!-- 上下篇：顺序即 DOC_NAV 的阅读顺序（指南 → 组件 → 高级 → AI 工具链） -->
            <nav v-if="prevDoc || nextDoc" class="es-doc-pager" aria-label="上下篇">
              <router-link v-if="prevDoc" :to="`/${prevDoc.key}`" class="es-doc-pager-link">
                <span class="es-doc-pager-label">← 上一篇</span>
                <span class="es-doc-pager-title">{{ prevDoc.title }}</span>
              </router-link>
              <router-link v-if="nextDoc" :to="`/${nextDoc.key}`" class="es-doc-pager-link is-next">
                <span class="es-doc-pager-label">下一篇 →</span>
                <span class="es-doc-pager-title">{{ nextDoc.title }}</span>
              </router-link>
            </nav>

            <DocMeta
              v-if="docEntry"
              :source-path="docEntry.source"
              :title="docEntry.title"
              :updated="updated"
            />
          </div>

          <!-- 右栏目录：<1280px 由 docs-chrome.css 收起 -->
          <aside v-if="docEntry && toc.length" class="es-doc-toc">
            <div class="es-doc-toc-title">本页目录</div>
            <router-link
              v-for="heading in toc"
              :key="heading.id"
              :to="{ hash: `#${heading.id}` }"
              class="es-doc-toc-link"
              :class="{ 'is-active': activeHeading === heading.id, 'is-sub': heading.level >= 3 }"
              @click="onTocClick(heading.id)"
            >
              {{ heading.text }}
            </router-link>
          </aside>
        </div>

      </a-layout-content>
    </a-layout>

    <!-- 三站统一页脚（路线图 1.8）：此前这里是「正文卡片里一条分割线 + 一行字」，
         只有本站有这种收尾。同一个四列页脚现在三站共用一份数据与外观。 -->
    <DocFooter />
  </a-layout>
</template>

<script setup>
import ReleaseBanner from '@/components/ReleaseBanner.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  // 不再引入 BookOutlined：它此前被当作本站 logo，现已换成统一的「ES」品牌标记
  GithubOutlined, MenuOutlined, HomeOutlined, RocketOutlined, ThunderboltOutlined, ExperimentOutlined, RobotOutlined, SwapOutlined, TrophyOutlined, CheckCircleOutlined, AppstoreOutlined, CodeOutlined, ReadOutlined } from '@ant-design/icons-vue'
import { ADAPTER_ANTDV_VERSION } from '@/utils/versions'
// 三端站点清单：与案例卡跨端互链共用一份（见 utils/sites.js 的说明）
import { SITES, SITE_KEY } from '@/utils/sites'
import DocMeta from '@/components/doc/DocMeta.vue'
import DocFooter from '@/components/doc/DocFooter.vue'
import DocSearch from '@/components/doc/DocSearch.vue'
// 目录行为（标题发号 + 滚动高亮）与另两站共用同一份实现
import { bindSkipLink, collectHeadings, createScrollSpy, scrollToHeading as scrollToHeadingImpl, lastUpdatedFor, onTocChanged } from '@/utils/doc-chrome.js'
import { docEntryForRouteName, docNeighbors } from '@/utils/doc-nav'
// 深色开关（审计 P1-4）；规则与 index.html 首屏脚本一致，见 stores/theme.js
import { isDark, toggleTheme } from '@/stores/theme'

// 跳转链接必须拦默认行为：hash 路由会把 #es-main 当成一条不存在的路径
onMounted(() => bindSkipLink(document))

const adapterVersion = ADAPTER_ANTDV_VERSION
const route = useRoute()

/**
 * Landing 不挂文档侧栏（路线图 T1 规则，与主站同一条）。
 * 首页是产品页：左边一条文档目录会把它拉回「文档站」的观感，还白吃掉 260px。
 * 只在桌面宽度生效 —— 窄屏下侧栏就是抽屉，是唯一的导航入口。
 */
const isLanding = computed(() => route.path === '/')

const currentSite = SITE_KEY
const currentSiteLabel = SITES.find((s) => s.key === currentSite)?.label || '站点'
const switchSite = ({ key }) => {
  const site = SITES.find((s) => s.key === key)
  if (site && key !== currentSite && site.url) {
    window.location.href = site.url
  }
}

// 根据当前路由设置 selectedKeys
const routeNameToMenuKey = (name) => {
  const map = {
    'Home': 'home',
    'QuickStart': 'quickstart',
    'Cases': 'cases',
    'FlagshipApproval': 'flagship-approval',
    'AiGenerated': 'ai-generated',
    'FragmentDashboard': 'fragment-dashboard',
    'NativeVsAi': 'native-vs-ai',
    'AiGallery': 'ai-gallery',
    'AiGalleryComposition': 'ai-gallery-composition',
    'AiGalleryWorkflows': 'ai-gallery-workflows',
    'AiGalleryCase': 'ai-gallery',
    'DemosComposition': 'composition-lab',
    'Guide': 'guide',
    'GuideRecipes': 'recipes',
    'GuideChecklist': 'go-live-checklist',
    'GuideFaq': 'faq',
    'GuideComparison': 'comparison',
    'GuideBenchmark': 'benchmark',
    'GuideRoadmap': 'roadmap',
    'GuideVue2Eol': 'vue2-eol',
    'ComponentsIndex': 'components-index',
    'EsForm': 'es-form',
    'EsTable': 'es-table',
    'EsDialog': 'es-dialog',
    'EsCrudPage': 'es-crud-page',
    'EsErrorBoundary': 'es-error-boundary',
    'SvgIcon': 'svg-icon',
    'Advanced': 'advanced',
    'EsVxeTable': 'es-vxe-table',
    'AiTools': 'ai-tools',
    'Playground': 'playground',
  }
  return map[name] || 'home'
}

const selectedKeys = ref([routeNameToMenuKey(route.name)])
  // 客户端导航不重新挂载布局：此前只在 setup 取一次 route.name，导致从 /es-form 点下一页到
  // /es-table 后侧栏仍高亮上一项（audit-sub 发现）。跟随 route.name 更新即可。
  watch(() => route.name, (name) => {
    selectedKeys.value = [routeNameToMenuKey(name)]
  })
// 默认展开全部分组（7 组与主站同名同序；本端共 29 个静态页均有入口）
const openKeys = ref(['start-group', 'crud-group', 'composition-group', 'ai-group', 'components-group', 'migration-group', 'about-group'])

// 窄屏抽屉：宽屏下侧栏常驻（a-layout-sider 的 breakpoint="lg" 在 >=992px 会自动展开），
// 点菜单跳转后收起，否则抽屉会遮住刚打开的页面。
const siderCollapsed = ref(false)
watch(() => route.fullPath, () => {
  if (window.matchMedia('(max-width: 991px)').matches) siderCollapsed.value = true
})

/* ------------------------------------------------------------------ *
 * 文档 chrome：面包屑 / 右栏目录 / 上下篇 / 编辑此页 / 最后更新
 * 只在 DOC_NAV 登记的文档页上渲染（非文档页 docEntry 为 undefined）。
 * ------------------------------------------------------------------ */

const docEntry = computed(() => docEntryForRouteName(route.name))
const prevDoc = computed(() => docNeighbors(docEntry.value).prev)
const nextDoc = computed(() => docNeighbors(docEntry.value).next)
const updated = computed(() => (docEntry.value ? lastUpdatedFor(docEntry.value.key) : ''))

const toc = ref([])
const activeHeading = ref('')
let scrollSpy = null
// 路由视图是异步组件：route 变了 DOM 还没到，收集不到标题就再等一帧
let tocRetry = 0

const collectToc = () => {
  scrollSpy?.stop()
  scrollSpy = null
  const root = document.querySelector('.es-doc-body')
  const headings = root ? collectHeadings(root) : []
  toc.value = headings
  if (!headings.length) {
    activeHeading.value = ''
    // 最多再试 20 次（≈2s）：页面内容长出来之前目录是空的，直接放弃会让
    // 「进页面时目录空白、滚一下才出现」这种观感问题重新出现。
    if (tocRetry < 20) {
      tocRetry += 1
      setTimeout(collectToc, 100)
    }
    return
  }
  tocRetry = 0
  scrollSpy = createScrollSpy(headings, {
    onChange: (id) => { activeHeading.value = id },
  })
}

const refreshToc = () => {
  tocRetry = 0
  nextTick(collectToc)
}

// 只认 path，不认 fullPath：点目录项只会改 hash，正文没换，重建 spy 会把
// 「钉住被点小节」的状态一起丢掉 —— 表现就是平滑滚动途中高亮又一路跳过去。
watch(() => route.path, refreshToc, { immediate: true })

// 分组页（/es-form、/es-table）切标签时路由不变、正文换了一批 section：
// 正文侧发事件，这里重建目录。不订阅的话目录会一直停在上一组的标题上，
// 点进去指向已经不在 DOM 里的 id（事件契约见 docs/theme/doc-chrome.js）。
const stopTocWatch = onTocChanged(refreshToc)
onBeforeUnmount(() => {
  stopTocWatch()
  scrollSpy?.stop()
  scrollSpy = null
})

// 与另两站同一个约定：链接本身负责跳转（右键复制/新标签都能用），
// 这里只做两件事 —— 先把高亮交给被点的那一节，以及 hash 没变时补一次原地滚动。
const onTocClick = (id) => {
  scrollSpy?.focus(id)
  if (route.hash === `#${id}`) scrollToHeadingImpl(id)
}
</script>

<style scoped>
/* a-layout 默认就是纵向 flex：顶栏 / 正文 / 页脚三段。
   .doc-body 抢走剩余高度，短页面的页脚才落在视口底部而不是屏幕外一屏。 */
.doc-layout {
  min-height: 100vh;
}

/* Landing 去侧栏（路线图 T1）：断点与 ant 的 breakpoint="lg" 对齐 ——
   992px 以下侧栏本来就是抽屉（首页唯一的导航入口），不能藏。
   侧栏是 sticky 的流内元素，display:none 之后正文自然铺满，不需要补偿左边距。 */
@media (min-width: 992px) {
  /* P1：landing 保留侧栏（此前 landing 隐藏侧栏且没有顶栏主导航 → 桌面无导航）。
     侧栏 7 组与主站同名同序；正文仍收在 1200 内居中。 */
  .doc-layout.is-landing .content-wrapper {
    max-width: 1200px;
    margin: 0 auto;
  }
}

.doc-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: var(--es-bg);
  border-bottom: 1px solid var(--es-border-lighter);
  padding: 0 24px;
  height: 64px;
  line-height: 64px;
  position: sticky;
  top: 0;
  z-index: 100;
}

/* 与另两站的「ES」方块对齐：品牌主色 → 强调色的渐变、圆角、白色粗体字。
   （此前这里是 BookOutlined 图标的字号/颜色样式） */
.header-left .logo-mark {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, var(--es-brand-primary) 0%, var(--es-brand-accent) 100%);
  color: #fff;
  font-weight: 700;
  font-size: 14px;
  letter-spacing: 0.3px;
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.28);
}

.header-left .logo-text {
  font-size: 18px;
  font-weight: 600;
  color: var(--es-text-primary);
}

.header-right {
  display: flex;
  align-items: center;
}

/* 深色开关：与相邻的图标按钮同一条水平线，颜色走令牌 */
.theme-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  color: var(--es-text-secondary);

  &:hover {
    color: var(--es-brand-strong);
  }

  svg {
    width: 18px;
    height: 18px;
  }
}

.site-switcher-btn {
  padding: 0 4px;
}

.site-current {
  font-weight: 600;
  color: var(--es-brand-strong);
}

/* 版本胶囊：中性灰底、等宽数字，和 header 里的图标同一条水平线 */
.version-chip {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 11px;
  background: var(--es-fill, #f5f5f5);
  color: var(--es-text-secondary, #666);
  font-family: var(--es-font-mono);
  font-size: 12px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  cursor: default;
}

/* 正文段吃满剩余高度：页脚贴底的前提。
   min-height: 0 是必需的 —— a-layout 默认 min-height: auto，子元素撑高后
   flex 收缩失效，页脚又会被顶出视口。 */
.doc-body {
  margin-top: 0;
  flex: 1 1 auto;
  min-height: 0;
}

.doc-sider {
  background: var(--es-bg);
  border-right: 1px solid var(--es-border-lighter);
  height: calc(100vh - 64px);
  position: sticky;
  top: 64px;
  overflow-y: auto;

  /* 菜单条目里的真实链接：铺满整行，颜色/下划线继承菜单样式 */
  .menu-link {
    display: block;
    color: inherit;
    text-decoration: none;

    &:hover {
      color: inherit;
    }
  }
}

/* 高度交给 flex 分配：此前写死的 min-height: calc(100vh - 64px) 会把页脚
   推到视口下方整一屏（路线图 1.8）。 */
.doc-content {
  padding: 24px;
  background: var(--es-bg-page);
}

.content-wrapper {
  max-width: calc(var(--es-layout-max) - var(--es-sidebar-width));
  background: var(--es-bg);
  border-radius: 8px;
  padding: 32px;
}

/* 抽屉开关：宽屏常驻侧栏时不需要它 */
.nav-toggle {
  display: none;
}

/* 窄屏（<992px，与 a-layout-sider 的 breakpoint="lg" 对齐）：
   侧栏改为浮层抽屉，正文占满；顶栏只留品牌、开关与切站图标。 */
@media (max-width: 991px) {
  .nav-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-right: 4px;
    font-size: 18px;
  }

  .doc-header {
    padding: 0 12px;
    height: 56px;
    line-height: 56px;
  }

  .header-left .logo-text {
    display: none;
  }

  /* 抽屉：脱离文档流，避免 260px 侧栏把正文压成一条缝 */
  .doc-sider {
    position: fixed;
    left: 0;
    top: 56px;
    bottom: 0;
    z-index: 90;
    height: auto;
    box-shadow: 2px 0 16px rgba(0, 0, 0, 0.12);
  }

  /* 收起时宽度为 0，阴影会变成一条压在正文左缘的暗线 */
  .doc-sider.ant-layout-sider-collapsed {
    box-shadow: none;
  }

  .doc-content {
    padding: 12px;
  }

  .content-wrapper {
    padding: 16px;
  }

  /* 顶栏右键组在 390px 下原本超出视口 37px（页面因此横向滚动）：
     切站只留图标（完整名称在下拉里），版本号让位。 */
  .site-label-text,
  .version-chip {
    display: none;
  }
}

@media (max-width: 576px) {
  .github-text {
    display: none;
  }
}
</style>
