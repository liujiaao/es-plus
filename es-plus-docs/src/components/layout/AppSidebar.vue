<template>
  <transition name="sidebar-overlay">
    <div v-if="mobileOpen" class="sidebar-overlay" @click="$emit('close')" />
  </transition>
  <aside id="es-sidebar" class="app-sidebar" :class="{ 'mobile-open': mobileOpen }" aria-label="文档目录">
    <div class="sidebar-content">
      <div v-for="section in sections" :key="section.id" class="nav-section">
        <div class="nav-title">{{ sectionTitle(section) }}</div>
        <ul class="nav-list">
          <li v-for="item in section.items" :key="item.path" class="nav-item">
            <router-link
              :to="item.path"
              class="nav-link"
              :aria-current="route.path === item.path ? 'page' : undefined"
            >
              <span class="nav-icon"><el-icon><component :is="iconOf(item.icon)" /></el-icon></span>
              {{ itemLabel(item) }}
            </router-link>
          </li>
        </ul>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, markRaw, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  ChatDotRound, Collection, Connection, Cpu, Document, Edit, Finished, Grid, Lock,
  MagicStick, Menu, Monitor, Odometer, Picture, Promotion, Reading, SetUp, StarFilled,
  Switch, Tools,
} from '@element-plus/icons-vue'
import { NAV_SECTIONS } from '@/data/generated/navigation.js'

const props = defineProps<{
  mobileOpen?: boolean
}>()

const emit = defineEmits(['close'])

const route = useRoute()
const { locale } = useI18n()
const isEn = computed(() => String(locale.value).startsWith('en'))

// 7 组导航（单源 docs/product/navigation.json → data/generated/navigation.js）。
// 组名/顺序与顶栏一级组同名同序；旧「按文档类型分组」由「按用户旅程 + 主线 + 能力」取代。
const sections = NAV_SECTIONS
const ICONS = {
  ChatDotRound, Collection, Connection, Cpu, Document, Edit, Finished, Grid, Lock,
  MagicStick, Menu, Monitor, Odometer, Picture, Promotion, Reading, SetUp, StarFilled,
  Switch, Tools,
}
const iconOf = (name) => markRaw(ICONS[name] || Odometer)
const sectionTitle = (section) => (isEn.value ? section.titleEn : section.title)
const itemLabel = (item) => (isEn.value ? item.labelEn : item.label)

// Navigate on mobile closes sidebar
watch(() => route.path, () => {
  if (props.mobileOpen) {
    emit('close')
  }
})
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
    color: var(--es-brand-strong);
    background-color: var(--fill-color-light);
  }

  &.router-link-active {
    /* 激活项：文字用 --es-brand-strong（白底 5.17:1），底色从 primary-light
       换成 --es-brand-tint，避免 brand-strong 压在 primary-light 上只有 4.24:1。 */
    color: var(--es-brand-strong);
    background-color: var(--es-brand-tint);
    border-left-color: var(--es-brand-strong);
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
