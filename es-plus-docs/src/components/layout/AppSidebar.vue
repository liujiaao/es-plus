<template>
  <transition name="sidebar-overlay">
    <div v-if="mobileOpen" class="sidebar-overlay" @click="$emit('close')" />
  </transition>
  <aside id="es-sidebar" class="app-sidebar" :class="{ 'mobile-open': mobileOpen }" aria-label="文档目录">
    <div class="sidebar-content">
      <div v-for="section in sections" :key="section.titleKey" class="nav-section">
        <div class="nav-title">{{ t(section.titleKey) }}</div>
        <ul class="nav-list">
          <li v-for="item in section.items" :key="item.path" class="nav-item">
            <router-link :to="item.path" class="nav-link">
              <span class="nav-icon"><el-icon><component :is="item.icon" /></el-icon></span>
              {{ t(item.labelKey) }}
            </router-link>
          </li>
        </ul>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { watch, markRaw } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Edit, Grid, ChatDotRound, Connection, Monitor, Switch, MagicStick, Lock, Document, SetUp, Promotion, Box, Reading, Tools, StarFilled, Cpu, Odometer, Collection, Warning, Picture, Finished, Menu } from '@element-plus/icons-vue'

const props = defineProps<{
  mobileOpen?: boolean
}>()

const emit = defineEmits(['close'])

const route = useRoute()
const { t } = useI18n()

// Navigate on mobile closes sidebar
watch(() => route.path, () => {
  if (props.mobileOpen) {
    emit('close')
  }
})

const sections = [
  {
    titleKey: 'sidebar.section.start',
    items: [
      { path: '/quickstart', labelKey: 'sidebar.quickstart', icon: markRaw(Odometer) },
      { path: '/guide/getting-started', labelKey: 'sidebar.gettingStarted', icon: markRaw(Promotion) },
      { path: '/guide/installation', labelKey: 'sidebar.installation', icon: markRaw(Box) },
      { path: '/guide/usage', labelKey: 'sidebar.usage', icon: markRaw(Reading) },
      // 整页 CRUD 的完整指南紧跟在「使用」之后：usage 讲的是三个组件各怎么用，
      // 这一篇讲怎么用一份 schema 把三者拼成整页 —— 顺序即阅读顺序，也与
      // Doc.vue 的 NAV_ORDER 一致（上一页/下一页按钮按同一顺序走）。
      { path: '/guide/crud-page', labelKey: 'sidebar.crudPage', icon: markRaw(Document) },
      { path: '/guide/recipes', labelKey: 'sidebar.recipes', icon: markRaw(Collection) },
      { path: '/guide/why-es-plus', labelKey: 'sidebar.whyEsPlus', icon: markRaw(StarFilled) },
    ],
  },
  {
    titleKey: 'sidebar.section.cases',
    items: [
      { path: '/cases', labelKey: 'sidebar.cases', icon: markRaw(Collection) },
      { path: '/flagship-approval', labelKey: 'sidebar.flagship', icon: markRaw(StarFilled) },
      { path: '/ai-generated', labelKey: 'sidebar.aiGenerated', icon: markRaw(MagicStick) },
      { path: '/advanced/use-dialog', labelKey: 'sidebar.useDialog', icon: markRaw(ChatDotRound) },
      { path: '/advanced/linkage', labelKey: 'sidebar.linkage', icon: markRaw(Connection) },
    ],
  },
  {
    titleKey: 'sidebar.section.components',
    items: [
      // 总览放在组首：读者先看「有哪些组件」，再点进某一篇（S9）
      { path: '/components', labelKey: 'sidebar.componentsOverview', icon: markRaw(Menu) },
      { path: '/components/es-form', labelKey: 'sidebar.esForm', icon: markRaw(Edit) },
      { path: '/components/es-table', labelKey: 'sidebar.esTable', icon: markRaw(Grid) },
      { path: '/components/es-crud-page', labelKey: 'sidebar.esCrudPage', icon: markRaw(Document) },
      { path: '/components/es-error-boundary', labelKey: 'sidebar.esErrorBoundary', icon: markRaw(Warning) },
      { path: '/components/svg-icon', labelKey: 'sidebar.svgIcon', icon: markRaw(Picture) },
      // Playground 是 EsForm / EsTable / useDialog 的实时配置编辑器，按内容归到组件组；
      // 此前它挂在「AI 工具链」下与 MCP / CLI 并列 —— 那不是 AI 功能，分组会误导。
      { path: '/playground', labelKey: 'sidebar.playground', icon: markRaw(Monitor) },
    ],
  },
  {
    titleKey: 'sidebar.section.engine',
    items: [
      { path: '/advanced/vxe-table', labelKey: 'sidebar.vxeTable', icon: markRaw(Grid) },
    ],
  },
  {
    titleKey: 'sidebar.section.ai',
    items: [
      { path: '/guide/mcp-server', labelKey: 'sidebar.mcpServer', icon: markRaw(MagicStick) },
      { path: '/guide/cli', labelKey: 'sidebar.cli', icon: markRaw(Monitor) },
      { path: '/ai-crud', labelKey: 'sidebar.aiCrud', icon: markRaw(MagicStick) },
    ],
  },
  {
    // AI 证据页：此前这五页一条导航都没有，只有知道 URL 的人才进得来。
    // 「我们做得怎么样」是读者最想看的部分之一，藏起来等于没做。
    // 与上一组（工具：MCP / CLI / 生成器）刻意分开：那组是能用的东西，这组是证据。
    titleKey: 'sidebar.section.aiEvidence',
    items: [
      { path: '/ai-gallery', labelKey: 'sidebar.aiGallery', icon: markRaw(Picture) },
      { path: '/ai-gallery/composition', labelKey: 'sidebar.composition', icon: markRaw(Grid) },
      { path: '/ai-gallery/workflows', labelKey: 'sidebar.workflows', icon: markRaw(Connection) },
      { path: '/fragment-dashboard', labelKey: 'sidebar.fragmentDashboard', icon: markRaw(Odometer) },
      { path: '/native-vs-ai', labelKey: 'sidebar.nativeVsAi', icon: markRaw(Switch) },
    ],
  },
  {
    titleKey: 'sidebar.section.ecosystem',
    items: [
      { path: '/guide/vue2', labelKey: 'sidebar.vue2', icon: markRaw(SetUp) },
      { path: '/guide/adapter-antdv', labelKey: 'sidebar.adapterAntdv', icon: markRaw(Cpu) },
      { path: '/guide/migration', labelKey: 'sidebar.migration', icon: markRaw(Switch) },
      { path: '/guide/permission-i18n', labelKey: 'sidebar.permissionI18n', icon: markRaw(Lock) },
      { path: '/guide/schema-setup', labelKey: 'sidebar.schemaSetup', icon: markRaw(Tools) },
      { path: '/guide/changelog', labelKey: 'sidebar.changelog', icon: markRaw(Document) },
    ],
  },
  {
    // 关于（路线图 3.7）：这些页面回答「要不要采用、会不会烂尾、怎么参与」，
    // 与上一组（生态：怎么用某个渲染端）不是同一类问题，因此单独成组。
    // 组内顺序即阅读顺序：先疑问（FAQ / 对比），再证据（基准），再承诺（路线图），
    // 最后期限（Vue 2 周期）与参与方式（贡献）。
    titleKey: 'sidebar.section.about',
    items: [
      { path: '/guide/faq', labelKey: 'sidebar.faq', icon: markRaw(ChatDotRound) },
      { path: '/guide/comparison', labelKey: 'sidebar.comparison', icon: markRaw(Switch) },
      { path: '/guide/benchmark', labelKey: 'sidebar.benchmark', icon: markRaw(Odometer) },
      { path: '/guide/roadmap', labelKey: 'sidebar.roadmap', icon: markRaw(Promotion) },
      { path: '/version-matrix', labelKey: 'sidebar.versionMatrix', icon: markRaw(Collection) },
      { path: '/guide/vue2-eol', labelKey: 'sidebar.vue2Eol', icon: markRaw(SetUp) },
      { path: '/guide/contributing', labelKey: 'sidebar.contributing', icon: markRaw(Reading) },
      // 上线前自检：读者读完文档、写完配置后最需要的那一页（WP-S4 / S26）
      { path: '/guide/go-live-checklist', labelKey: 'sidebar.goLiveChecklist', icon: markRaw(Finished) },
    ],
  },
]
</script>

<style lang="scss" scoped>
@use '../../styles/breakpoints' as bp;

.app-sidebar {
  width: var(--es-sidebar-width);
  height: calc(100vh - var(--header-height));
  position: fixed;
  left: 0;
  top: var(--header-height);
  background-color: var(--bg-color);
  border-right: 1px solid var(--border-color-lighter);
  overflow-y: auto;
  z-index: 100;
  transition: transform var(--es-duration-slow) var(--es-ease);
}

.sidebar-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 99;
}

.sidebar-overlay-enter-active,
.sidebar-overlay-leave-active {
  transition: opacity var(--es-duration-slow) var(--es-ease);
}

.sidebar-overlay-enter-from,
.sidebar-overlay-leave-to {
  opacity: 0;
}

.sidebar-content {
  padding: 16px 0;
}

.nav-section {
  margin-bottom: 24px;
}

.nav-title {
  padding: 8px 20px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-color-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.nav-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.nav-item {
  margin: 2px 0;
}

.nav-link {
  display: flex;
  align-items: center;
  padding: 10px 20px;
  color: var(--text-color-regular);
  text-decoration: none;
  font-size: 14px;
  transition: color var(--es-duration-base) var(--es-ease), background-color var(--es-duration-base) var(--es-ease), border-color var(--es-duration-base) var(--es-ease), box-shadow var(--es-duration-base) var(--es-ease), transform var(--es-duration-base) var(--es-ease), opacity var(--es-duration-base) var(--es-ease);
  border-left: 3px solid transparent;

  &:hover {
    color: var(--primary-color);
    background-color: var(--fill-color-light);
  }

  &.router-link-active {
    color: var(--primary-color);
    background-color: var(--primary-color-light);
    border-left-color: var(--primary-color);
    font-weight: 500;
  }
}

.nav-icon {
  display: flex;
  align-items: center;
  margin-right: 10px;
  color: inherit;
}

@media (max-width: bp.$nav-collapse) {
  .app-sidebar {
    transform: translateX(-100%);
    z-index: 200;

    &.mobile-open {
      transform: translateX(0);
    }
  }
}
</style>
