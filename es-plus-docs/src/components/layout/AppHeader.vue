<template>
  <header class="app-header">
    <div class="header-left">
      <button
        class="hamburger-btn"
        :aria-label="mobileOpen ? '关闭菜单' : '打开菜单'"
        :aria-expanded="String(mobileOpen)"
        aria-controls="es-sidebar"
        @click="toggleMobileMenu"
      >
        <el-icon :size="20"><component :is="mobileOpen ? 'Close' : 'Expand'" /></el-icon>
      </button>
      <router-link to="/" class="logo">
        <span class="logo-icon">ES</span>
        <span class="logo-text">ES-Plus</span>
      </router-link>
      <nav class="header-nav" :aria-label="t('header.nav')">
        <router-link
          v-for="link in NAV_TOP"
          :key="link.path"
          :to="link.path"
          class="nav-item"
          :aria-current="route.path === link.path ? 'page' : undefined"
        >{{ navLabel(link) }}</router-link>
      </nav>
    </div>
    <div class="header-right">
      <button class="search-btn" data-track="search-open" @click="searchVisible = true" title="搜索 (Ctrl+K)">
        <el-icon :size="18"><Search /></el-icon>
        <span class="search-shortcut-text">Ctrl K</span>
      </button>
      <el-dropdown trigger="click" @command="changeLocale">
        <button class="lang-btn" title="语言 / Language">
          <el-icon :size="18"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></el-icon>
          <span class="lang-label">{{ currentLocaleLabel }}</span>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="zh-CN" :class="{ 'is-active': currentLocale === 'zh-CN' }">中文</el-dropdown-item>
            <el-dropdown-item command="en-US" :class="{ 'is-active': currentLocale === 'en-US' }">English</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
      <button class="theme-btn" @click="toggleTheme" :title="isDark ? '切换亮色' : '切换暗色'">
        <el-icon :size="18"><component :is="isDark ? 'Sunny' : 'Moon'" /></el-icon>
      </button>
      <el-dropdown trigger="click" @command="switchSite">
        <button class="site-btn" title="切换站点 / Switch site">
          <el-icon :size="18"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg></el-icon>
          <span class="site-label">{{ currentSiteLabel }}</span>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item v-for="s in SITES" :key="s.key" :command="s">
              {{ s.key === currentSite ? '✓ ' : '' }}{{ s.label }}
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
      <a href="https://github.com/liujiaao/es-plus" target="_blank" rel="noopener" class="github-link" aria-label="GitHub 仓库（新窗口打开）">
        <el-icon :size="20"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0012 2z"/></svg></el-icon>
      </a>
    </div>
  </header>
  <DocSearch v-model:visible="searchVisible" />
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Search, Close, Expand, Sunny, Moon } from '@element-plus/icons-vue'
import DocSearch from '../doc/DocSearch.vue'
import { useThemeStore } from '@/stores/theme'
// 三端站点清单：与案例卡跨端互链共用一份（见 utils/sites.ts 的说明）
import { SITES, SITE_KEY } from '@/utils/sites'
import { NAV_TOP } from '@/data/generated/navigation.js'

const themeStore = useThemeStore()
const route = useRoute()
const isDark = ref(themeStore.isDark)
const searchVisible = ref(false)

/**
 * 抽屉开合状态**只有一个真源**，在 `App.vue`。
 *
 * 这里曾经自己存了一份 `mobileMenuOpen = ref(false)`，与父组件的 `mobileMenuOpen`
 * 各记各的：侧栏的「点遮罩关闭」和「点导航项自动收起」都只改父组件那份，于是抽屉关上了、
 * 开关的 `aria-expanded` 还是 true、图标还画着 ×。读屏软件报「菜单已展开」而视觉上
 * 根本没有菜单；下一次点击又只翻转本地那份（父组件收到 false，无变化），要再点一次
 * 才真的打开 —— 开关从「一次点击」退化成「两次点击」，而这个退化只在窄屏出现。
 * 由 `mobile-open` 单选父状态、点击只发意图（`!props.mobileOpen`）就没有第二份状态可漂。
 * 回归断言见 `__tests__/e2e-runtime/tests/mobile.spec.ts`（点遮罩/点导航项后 aria-expanded 归 false）。
 */
const props = defineProps<{
  mobileOpen?: boolean
}>()

const { t, locale } = useI18n()
const navLabel = (link) => (locale.value === 'en-US' ? link.labelEn : link.label)
const currentLocale = computed(() => locale.value)
const currentLocaleLabel = computed(() => (locale.value === 'en-US' ? 'EN' : '中'))
const changeLocale = (lang) => {
  locale.value = lang
  try { localStorage.setItem('language', lang) } catch {}
}

const currentSite = SITE_KEY
const currentSiteLabel = SITES.find((s) => s.key === currentSite)?.label || '站点'
const switchSite = (site) => {
  if (site.key !== currentSite && site.url) {
    window.location.href = site.url
  }
}

const emit = defineEmits(['toggle-mobile-menu'])

// 只发「想要的下一态」，不自持状态（真源在 App.vue，见上方长注释）
const toggleMobileMenu = () => {
  emit('toggle-mobile-menu', !props.mobileOpen)
}

const toggleTheme = () => {
  themeStore.toggleTheme()
  isDark.value = themeStore.isDark
}

const handleKeydown = (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault()
    searchVisible.value = true
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<style lang="scss" scoped>
@use '../../styles/breakpoints' as bp;

.app-header {
  height: var(--header-height);
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1000;
  background-color: var(--bg-color);
  border-bottom: 1px solid var(--border-color-lighter);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 32px;
}

.hamburger-btn {
  display: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--text-color-regular);
  border-radius: 6px;
  transition: background-color var(--es-duration-base) var(--es-ease);

  &:hover {
    background-color: var(--fill-color-light);
  }
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;

  .logo-icon {
    width: 36px;
    height: 36px;
    background: linear-gradient(135deg, var(--primary-color) 0%, var(--brand-accent) 100%);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-weight: 700;
    font-size: 14px;
    box-shadow: 0 2px 8px rgba(59, 130, 246, 0.28);
  }

  .logo-text {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.5px;
    background: linear-gradient(120deg, var(--primary-color) 0%, var(--brand-accent) 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }
}

.header-nav {
  display: flex;
  align-items: center;
  gap: 32px;
}

.nav-item {
  position: relative;
  color: var(--text-color-regular);
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
  padding: 4px 2px;
  transition: color var(--es-duration-base) var(--es-ease);

  &:hover {
    color: var(--text-color-primary);
  }

  &::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 2px;
    background: linear-gradient(90deg, var(--primary-color), var(--brand-accent));
    border-radius: 2px;
    transform: scaleX(0);
    transform-origin: left;
    transition: transform var(--es-duration-slow) var(--es-ease);
  }

  &.router-link-active {
    /* 激活项对比度：品牌主色白底 3.68:1 不达 AA；改用可读版品牌色
       --es-brand-strong（浅色白底 5.17:1 / 深色暗底 6.57:1）。 */
    color: var(--es-brand-strong);
    font-weight: 600;

    &::after {
      transform: scaleX(1);
    }
  }
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid var(--border-color-lighter);
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  color: var(--text-color-secondary);
  font-size: 13px;
  transition: color var(--es-duration-base) var(--es-ease), background-color var(--es-duration-base) var(--es-ease), border-color var(--es-duration-base) var(--es-ease), box-shadow var(--es-duration-base) var(--es-ease), transform var(--es-duration-base) var(--es-ease), opacity var(--es-duration-base) var(--es-ease);

  &:hover {
    border-color: var(--primary-color);
    color: var(--es-brand-strong);
  }
}

.search-shortcut-text {
  font-size: 12px;
  opacity: 0.6;
}

.theme-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--text-color-regular);
  border-radius: 6px;
  transition: color var(--es-duration-base) var(--es-ease), background-color var(--es-duration-base) var(--es-ease), border-color var(--es-duration-base) var(--es-ease), box-shadow var(--es-duration-base) var(--es-ease), transform var(--es-duration-base) var(--es-ease), opacity var(--es-duration-base) var(--es-ease);

  &:hover {
    background-color: var(--fill-color-light);
    color: var(--es-brand-strong);
  }
}

.lang-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 36px;
  padding: 0 10px;
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--text-color-regular);
  border-radius: 6px;
  transition: color var(--es-duration-base) var(--es-ease), background-color var(--es-duration-base) var(--es-ease), border-color var(--es-duration-base) var(--es-ease), box-shadow var(--es-duration-base) var(--es-ease), transform var(--es-duration-base) var(--es-ease), opacity var(--es-duration-base) var(--es-ease);
  font-size: 13px;
  font-weight: 500;

  &:hover {
    background-color: var(--fill-color-light);
    color: var(--es-brand-strong);
  }

  .lang-label {
    font-size: 12px;
  }
}

.site-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 36px;
  padding: 0 10px;
  border: none;
  background: transparent;
  cursor: pointer;
  color: var(--text-color-regular);
  border-radius: 6px;
  transition: color var(--es-duration-base) var(--es-ease), background-color var(--es-duration-base) var(--es-ease), border-color var(--es-duration-base) var(--es-ease), box-shadow var(--es-duration-base) var(--es-ease), transform var(--es-duration-base) var(--es-ease), opacity var(--es-duration-base) var(--es-ease);
  font-size: 13px;
  font-weight: 500;

  &:hover {
    background-color: var(--fill-color-light);
    color: var(--es-brand-strong);
  }

  .site-label {
    font-size: 12px;
    white-space: nowrap;
  }
}

.github-link {
  color: var(--text-color-regular);
  transition: color var(--es-duration-base) var(--es-ease);
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: var(--es-space-6);
  min-height: var(--es-space-6);

  &:hover {
    color: var(--text-color-primary);
  }
}

// 顶栏在平板宽度就要让位：7 个入口 + 右侧语言/主题/切站/仓库图标，
// 英文标签下 900px 左右即溢出（侧栏已经给出全部入口，顶栏只是快捷方式）。
@media (max-width: bp.$nav-collapse) {
  .hamburger-btn {
    display: flex;
  }

  .header-nav {
    display: none;
  }
}

@media (max-width: bp.$mobile) {
  .search-shortcut-text {
    display: none;
  }

  .header-left {
    gap: 12px;
  }

  .app-header {
    padding: 0 16px;
  }

  // 手机宽度下右侧控件组原本会把「切站」和「仓库」推出视口（390px 时溢出 124px）。
  // 仓库链接在页脚/Cases 页仍有；切站按钮保留但只留图标 —— 三端切换是这个产品的主线，
  // 不能因为窄屏就消失，而「Vue 3 · Element Plus」这行字在下拉里仍然完整可见。
  .header-right {
    gap: 8px;
  }

  .github-link {
    display: none;
  }

  .site-btn .site-label {
    display: none;
  }
}

// 360px 一类窄屏再收一档：语言只留地球图标（标题属性仍写明「语言 / Language」），
// 同时压掉各处内边距 —— 320px 下右键组只差 20px，收边距比砍功能更划算。
@media (max-width: 400px) {
  .lang-btn .lang-label {
    display: none;
  }

  .header-left {
    gap: 8px;
  }

  .app-header {
    padding: 0 12px;
  }

  .header-right {
    gap: 6px;
  }

  .search-btn,
  .lang-btn,
  .site-btn,
  .theme-btn {
    padding: 0 6px;
  }
}
</style>
