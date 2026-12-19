<template>
  <el-dialog
    v-model="dialogVisible"
    :show-close="false"
    :title="t('search.dialogTitle')"
    width="600px"
    class="doc-search-dialog"
    @open="handleOpen"
  >
    <!-- 面板内任意焦点按 Esc 都关闭（输入框/快捷按钮/结果项）；el-dialog 自身的 Esc 行为保留。 -->
    <div class="search-container" @keydown.esc.stop.prevent="closeSearch">
      <div class="search-input-wrapper">
        <el-icon class="search-icon"><Search /></el-icon>
        <input
          ref="searchInputRef"
          v-model="searchQuery"
          type="text"
          class="search-input"
          role="combobox"
          aria-autocomplete="list"
          aria-controls="doc-search-results"
          :aria-expanded="searchQuery && results.length > 0 ? 'true' : 'false'"
          :aria-activedescendant="searchQuery && results.length > 0 ? `doc-search-option-${selectedIndex}` : undefined"
          :placeholder="t('search.placeholder')"
          :aria-label="t('search.placeholder')"
          @keydown.up.prevent="moveSelection(-1)"
          @keydown.down.prevent="moveSelection(1)"
          @keydown.enter.prevent="confirmSelection"
        />
        <div class="search-shortcut">ESC</div>
      </div>

      <!-- 索引 chunk 加载失败时给出可感知提示 + 重试；输入框仍在，不静默崩成「没有结果」。 -->
      <div v-if="indexError" class="search-index-error" role="alert" data-testid="search-index-error">
        <p>{{ t('search.indexError') }}</p>
        <button type="button" class="search-retry-btn" data-testid="search-index-retry" @click="retryIndex">
          {{ t('search.retry') }}
        </button>
      </div>

      <div class="search-results" v-if="searchQuery">
        <div v-if="results.length === 0 && !indexError" class="no-results">
          <p>{{ t('search.noResults') }}</p>
          <!-- 空结果也给出下一步：空态的建议词在这里同样可点，不让用户对着「没找到」发呆 -->
          <div class="quick-links suggest-links">
            <button
              v-for="s in suggestions"
              :key="s"
              type="button"
              class="suggestion-chip"
              @click="searchQuery = s"
            >
              {{ s }}
            </button>
          </div>
        </div>
        <div
          v-else-if="results.length"
          id="doc-search-results"
          ref="resultsListRef"
          class="results-list"
          role="listbox"
          :aria-label="t('search.resultsLabel')"
        >
          <div
            v-for="(result, index) in results"
            :id="`doc-search-option-${index}`"
            :key="index"
            class="result-item"
            role="option"
            :aria-selected="index === selectedIndex"
            :class="{ 'is-selected': index === selectedIndex }"
            @click="handleSelect(result)"
            @mouseenter="selectedIndex = index"
          >
            <div class="result-row">
              <span class="result-category" :class="`cat-${result.category}`">{{ categoryLabel(result.category) }}</span>
              <span class="result-title" v-html="highlight(result.title)" />
            </div>
            <div v-if="result.content" class="result-snippet" v-html="highlight(result.content)" />
            <div class="result-path">{{ result.path }}</div>
          </div>
        </div>
      </div>

      <div class="search-tips" v-else>
        <template v-if="recentQueries.length">
          <div class="tips-title">
            <span>{{ t('search.recent') }}</span>
            <button type="button" class="clear-recent-btn" @click="clearRecent">{{ t('search.clear') }}</button>
          </div>
          <div class="recent-list">
            <button
              v-for="(q, i) in recentQueries"
              :key="i"
              type="button"
              class="recent-item"
              @click="searchQuery = q"
            >
              <el-icon><Search /></el-icon>
              <span>{{ q }}</span>
            </button>
          </div>
        </template>
        <div class="tips-title">{{ t('search.quickLinks') }}</div>
        <div class="quick-links">
          <!-- 快捷入口必须是真按钮：此前是带 @click 的 div，键盘 Tab 到不了（P1-6）。 -->
          <button type="button" class="quick-link" @click="navigateTo('/guide/getting-started')">
            <el-icon><Document /></el-icon>
            <span>{{ t('search.quickGettingStarted') }}</span>
          </button>
          <button type="button" class="quick-link" @click="navigateTo('/components/es-form')">
            <el-icon><Edit /></el-icon>
            <span>{{ t('search.quickEsForm') }}</span>
          </button>
          <button type="button" class="quick-link" @click="navigateTo('/components/es-table')">
            <el-icon><Grid /></el-icon>
            <span>{{ t('search.quickEsTable') }}</span>
          </button>
          <button type="button" class="quick-link" @click="navigateTo('/advanced/use-dialog')">
            <el-icon><ChatDotRound /></el-icon>
            <span>{{ t('search.quickUseDialog') }}</span>
          </button>
          <button type="button" class="quick-link" @click="navigateTo('/cases')">
            <el-icon><Files /></el-icon>
            <span>{{ t('search.quickCases') }}</span>
          </button>
          <button type="button" class="quick-link" @click="navigateTo('/ai-crud')">
            <el-icon><MagicStick /></el-icon>
            <span>{{ t('search.quickAiCrud') }}</span>
          </button>
          <button type="button" class="quick-link" @click="navigateTo('/playground')">
            <el-icon><Cpu /></el-icon>
            <span>{{ t('search.quickPlayground') }}</span>
          </button>
        </div>
        <div class="tips-title">{{ t('search.trySearch') }}</div>
        <div class="quick-links suggest-links">
          <button
            v-for="s in suggestions"
            :key="s"
            type="button"
            class="suggestion-chip"
            @click="searchQuery = s"
          >
            {{ s }}
          </button>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, watch, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
// 类型可以静态引入（编译后消失），实现必须按需 —— 见下面 ensureEngine()
import type { SearchCategory, SearchEntry } from '@/utils/search-index'

const { t, tm, locale } = useI18n()

const RECENT_KEY = 'es-plus-doc-recent-search'
const RECENT_MAX = 5

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
}>()

const router = useRouter()

const searchQuery = ref('')
const searchInputRef = ref<HTMLInputElement>()
const resultsListRef = ref<HTMLElement>()
const selectedIndex = ref(0)

const loadRecent = (): string[] => {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    return raw ? (JSON.parse(raw) as string[]).slice(0, RECENT_MAX) : []
  } catch {
    return []
  }
}
const recentQueries = ref<string[]>(loadRecent())

const persistRecent = (q: string) => {
  const trimmed = q.trim()
  if (!trimmed) return
  const next = [trimmed, ...recentQueries.value.filter((r) => r !== trimmed)].slice(0, RECENT_MAX)
  recentQueries.value = next
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {}
}

const clearRecent = () => {
  recentQueries.value = []
  try {
    localStorage.removeItem(RECENT_KEY)
  } catch {}
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const highlight = (text: string) => {
  const q = searchQuery.value.trim()
  if (!q) return escapeHtml(text)
  const parts = q.split(/\s+/).filter(Boolean).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (parts.length === 0) return escapeHtml(text)
  const pattern = new RegExp(`(${parts.join('|')})`, 'gi')
  return escapeHtml(text).replace(pattern, '<mark>$1</mark>')
}

// 搜索索引**不在首屏**：它装着全部指南正文（343 KB 原文）。实现放在
// utils/search-engine.ts，第一次打开搜索时才 await import；之后走浏览器缓存。
// 这里只做三件事：装载、把查询交给引擎、交互。
let engine: typeof import('@/utils/search-engine') | null = null
let unsubscribe: (() => void) | null = null
const results = ref<SearchEntry[]>([])
// 索引装载失败（如懒加载 chunk 网络失败）不能静默成「没有结果」：给提示与重试（P1-6）。
const indexError = ref(false)

const categoryLabel = (category: SearchCategory) => t(`search.cat.${category}`)

const runQuery = () => {
  results.value = engine && searchQuery.value ? engine.search(searchQuery.value) : []
}

const ensureEngine = async () => {
  try {
    if (!engine) {
      const mod = await import('@/utils/search-engine')
      engine = mod
      // 示例索引（680 KB 示例源码）在后台补：回来之后把当前查询重跑一遍
      unsubscribe = mod.onIndexUpdate(runQuery)
    }
    await engine.ensureIndex(locale.value, categoryLabel)
    indexError.value = false
    runQuery()
  } catch (err) {
    indexError.value = true
    console.error('[DocSearch] 搜索索引加载失败', err)
  }
}

const retryIndex = () => {
  // 与 Doc.vue 同理：失败的动态 import 会被浏览器模块表记住，就地重新 import 同一 URL
  // 不可靠；重试即刷新页面，用户回来后重新打开搜索即可（索引 chunk 会重新请求）。
  window.location.reload()
}

// 空态建议词：中英各一份，写在 locale 里，改文案不用改组件
const suggestions = computed<string[]>(() => {
  const list = tm('search.suggestions')
  return Array.isArray(list) ? (list as string[]) : []
})

// 一边打字一边装载：首次打开时 lazy chunk 还在路上，不能等用户关掉重开才可搜
watch(searchQuery, (q) => {
  if (!q) {
    results.value = []
    return
  }
  ensureEngine()
})

// 语言切换后重建索引，否则英文站搜到的仍是中文正文
watch(locale, () => {
  if (engine) ensureEngine()
})

onBeforeUnmount(() => {
  unsubscribe?.()
  unsubscribe = null
})

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const closeSearch = () => {
  dialogVisible.value = false
}

const handleOpen = () => {
  searchQuery.value = ''
  selectedIndex.value = 0
  recentQueries.value = loadRecent()
  // 打开即装载索引（用户此时还没打字，数据在路上，输入时基本已就绪）
  ensureEngine()
  setTimeout(() => {
    searchInputRef.value?.focus()
  }, 100)
}

const moveSelection = (delta: number) => {
  if (results.value.length === 0) return
  const len = results.value.length
  selectedIndex.value = (selectedIndex.value + delta + len) % len
  nextTick(() => {
    const el = resultsListRef.value?.children[selectedIndex.value] as HTMLElement | undefined
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' })
    }
  })
}

const confirmSelection = () => {
  const result = results.value[selectedIndex.value]
  if (!result) return
  handleSelect(result)
}

const handleSelect = (result: SearchEntry) => {
  persistRecent(searchQuery.value)
  router.push(result.path)
  dialogVisible.value = false
}

const navigateTo = (path: string) => {
  router.push(path)
  dialogVisible.value = false
}

watch(searchQuery, () => {
  selectedIndex.value = 0
})
</script>

<style lang="scss" scoped>
.search-container {
  padding: 8px 0;
}

.search-input-wrapper {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  background-color: var(--fill-color);
  border-radius: 8px;
  gap: 12px;

  .search-icon {
    font-size: 20px;
    color: var(--text-color-secondary);
  }

  .search-input {
    flex: 1;
    border: none;
    outline: none;
    background: transparent;
    font-size: 16px;
    color: var(--text-color-primary);

    &::placeholder {
      color: var(--text-color-secondary);
    }

    /* 输入框本身去掉了 outline（描边在外层搜索框上），键盘焦点得在这里补回来 */
    &:focus-visible {
      outline: 2px solid var(--es-link);
      outline-offset: 2px;
    }
  }

  .search-shortcut {
    padding: 4px 8px;
    font-size: 12px;
    color: var(--text-color-secondary);
    background-color: var(--bg-color);
    border-radius: 4px;
    border: 1px solid var(--border-color-lighter);
  }
}

.search-results {
  margin-top: 16px;
  max-height: 400px;
  overflow-y: auto;
}

/* 索引加载失败：留在搜索面板里可见、可重试，而不是静默显示「没有结果」。 */
.search-index-error {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-3);
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px solid var(--es-danger);
  border-left: 4px solid var(--es-danger);
  border-radius: var(--es-radius-sm);
  background: var(--es-danger-tint);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-normal);
}

.search-index-error p {
  margin: 0;
  flex: 1 1 220px;
}

.search-retry-btn {
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-danger);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-danger-text);
  font-family: inherit;
  font-size: var(--es-text-xs);
  font-weight: 600;
  cursor: pointer;
}

.search-retry-btn:hover {
  background: var(--es-bg-subtle);
}

.no-results {
  padding: 24px;
  text-align: center;
  color: var(--text-color-secondary);
}

.results-list {
  display: flex;
  flex-direction: column;
}

.result-item {
  padding: 12px 16px;
  cursor: pointer;
  border-radius: 4px;
  transition: background-color var(--es-duration-base) var(--es-ease);

  &:hover {
    background-color: var(--fill-color-light);
  }

  &.is-selected {
    background-color: var(--primary-color-light, rgba(64, 158, 255, 0.12));
    box-shadow: inset 2px 0 0 var(--primary-color);
  }

  :deep(mark) {
    background: rgba(255, 215, 0, 0.4);
    color: inherit;
    padding: 0 2px;
    border-radius: 2px;
  }

  .result-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }

  .result-category {
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 10px;
    background-color: var(--primary-color-light);
    color: var(--primary-color);
    flex-shrink: 0;

    // 分类色按「内容层级」分组：文档类用中性色，组件/高级用品牌绿，案例/AI 用紫色系
    &.cat-component,
    &.cat-advanced {
      background-color: rgba(103, 194, 58, 0.12);
      color: var(--success-color, var(--es-success));
    }

    &.cat-case {
      background-color: rgba(230, 162, 60, 0.14);
      color: #b88230;
    }

    &.cat-ai {
      background-color: var(--es-brand-tint);
      color: var(--es-brand-strong);
    }

    &.cat-tool {
      background-color: rgba(144, 147, 153, 0.16);
      color: var(--text-color-secondary);
    }
  }

  .result-title {
    font-size: 14px;
    font-weight: 500;
    color: var(--text-color-primary);
  }

  .result-snippet {
    font-size: 12px;
    color: var(--text-color-regular);
    margin-bottom: 4px;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    line-height: 1.5;
  }

  .result-path {
    font-size: 11px;
    color: var(--text-color-secondary);
    font-family: 'SFMono-Regular', Consolas, monospace;
  }
}

.search-tips {
  margin-top: 16px;

  .tips-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 16px;
    font-size: 12px;
    color: var(--text-color-secondary);
  }
}

.clear-recent-btn {
  background: none;
  border: none;
  font-size: 12px;
  color: var(--es-brand-strong);
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
  transition: background-color var(--es-duration-fast) var(--es-ease);

  &:hover {
    background-color: var(--fill-color-light);
  }
}

.clear-recent-btn:focus-visible,
.quick-link:focus-visible,
.recent-item:focus-visible,
.suggestion-chip:focus-visible,
.search-retry-btn:focus-visible {
  outline: 2px solid var(--es-link);
  outline-offset: 2px;
}

.recent-list {
  display: flex;
  flex-direction: column;
  padding: 0 8px 8px;
}

.recent-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 12px;
  border: 0;
  background: transparent;
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  color: var(--text-color-regular);
  border-radius: 4px;
  cursor: pointer;
  transition: background-color var(--es-duration-fast) var(--es-ease);

  &:hover {
    background-color: var(--fill-color-light);
    color: var(--es-brand-strong);
  }

  .el-icon {
    font-size: 14px;
    color: var(--text-color-secondary);
  }
}

.quick-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 16px;
}

.quick-link {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: 0;
  background-color: var(--fill-color);
  font-family: inherit;
  text-align: left;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  color: var(--text-color-regular);
  transition: color var(--es-duration-base) var(--es-ease), background-color var(--es-duration-base) var(--es-ease), border-color var(--es-duration-base) var(--es-ease), box-shadow var(--es-duration-base) var(--es-ease), transform var(--es-duration-base) var(--es-ease), opacity var(--es-duration-base) var(--es-ease);

  &:hover {
    background-color: var(--fill-color-light);
    color: var(--es-brand-strong);
  }
}

/* 建议词：点一下就把词填进输入框，比「自己再想一个关键词」省一步 */
.suggest-links {
  margin-top: 8px;
}

.suggestion-chip {
  padding: 6px 12px;
  border: 1px dashed var(--border-color-lighter);
  border-radius: 14px;
  background: transparent;
  color: var(--es-brand-strong);
  font-size: 13px;
  cursor: pointer;
  transition: color var(--es-duration-base) var(--es-ease), background-color var(--es-duration-base) var(--es-ease), border-color var(--es-duration-base) var(--es-ease), box-shadow var(--es-duration-base) var(--es-ease), transform var(--es-duration-base) var(--es-ease), opacity var(--es-duration-base) var(--es-ease);

  &:hover {
    border-style: solid;
    border-color: var(--primary-color);
    background-color: var(--fill-color-light);
  }
}

:deep(.el-dialog__header) {
  display: none;
}

:deep(.el-dialog__body) {
  padding: 0;
}
</style>

<!-- 全局：el-dialog teleport 到 body，scoped 选择器够不到。600px 固定宽在 390px
     视口下左侧被裁掉（搜索框图标与首字看不见），按视口收窄。 -->
<style>
.doc-search-dialog {
  max-width: calc(100vw - 24px);
}
</style>
