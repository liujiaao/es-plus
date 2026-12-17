<template>
  <div class="quickstart-page">
    <div class="container">
      <div class="qs-hero">
        <!-- 中英切换（S20）：本站没有 i18n 基建，只有这一页需要英文，
             所以用页面级语言选择 + localStorage。文案在单源 JSON 里带 *En 字段。 -->
        <div class="qs-lang">
          <button
            v-for="opt in LANGS"
            :key="opt.value"
            class="qs-lang-btn"
            :class="{ 'is-active': lang === opt.value }"
            :aria-pressed="String(lang === opt.value)"
            @click="setLang(opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>
        <h1 class="content-title">{{ pickZhEn(hero.title, hero.titleEn) }}</h1>
        <!-- eslint-disable-next-line vue/no-v-html -->
        <p class="qs-subtitle" v-html="pickZhEn(hero.lead, hero.leadEn)" />
        <p class="qs-subtitle qs-sub">
          {{ pickZhEn(hero.sub, hero.subEn) }}
        </p>
      </div>

      <div
        v-for="c in cases"
        :key="c.id"
        class="case"
      >
        <div class="case-header">
          <span class="case-time">⏱ 30 秒</span>
          <h2 class="content-subtitle">{{ pickZhEn(c.title, c.titleEn) }}</h2>
        </div>
        <p class="case-pain">
          <strong>{{ pickZhEn('痛点：', 'Pain:') }}</strong>{{ pickZhEn(c.pain, c.painEn) }}
        </p>
        <p class="case-win">
          <strong>{{ pickZhEn('优势：', 'Win:') }}</strong>{{ pickZhEn(c.win, c.winEn) }}
        </p>
        <details class="code-details">
          <summary class="code-summary">
            {{ pickZhEn('展开代码', 'Show code') }}（{{ c.code.split('\n').length }} {{ pickZhEn('行', 'lines') }}）
          </summary>
          <div class="code-block">
            <pre><code>{{ c.code }}</code></pre>
          </div>
        </details>
        <router-link
          :to="c.route"
          class="case-link"
        >
          {{ pickZhEn(c.linkText, c.linkTextEn) || pickZhEn('查看完整案例', 'Open the full example') }} →
        </router-link>
      </div>
    </div>
  </div>
</template>

<script>
// 案例数据来自单源 JSON（docs/product/quickstart-cases.json）→ gen-site-data.mjs
import QUICKSTART from '@/data/generated/quickstart-cases.js'
const STORAGE_KEY = 'es-plus-lang'

export default {
  name: 'QuickStart',
  data() {
    return {
      cases: QUICKSTART.cases,
      hero: QUICKSTART.hero,
      LANGS: [
        { value: 'zh', label: '中文' },
        { value: 'en', label: 'English' }
      ],
      // 中英切换（S20）：本站无 i18n 基建，只有这一页需要英文 → 页面级选择 + localStorage
      lang: (() => {
        try {
          return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'zh'
        } catch (e) {
          return 'zh'
        }
      })()
    }
  },
  methods: {
    setLang(v) {
      this.lang = v
      try {
        localStorage.setItem(STORAGE_KEY, v)
      } catch (e) {
        /* 隐私模式下写不进去，不影响显示 */
      }
    },
    /** 按当前语言取文案；英文缺失时回落中文（不能显示空白） */
    pickZhEn(zh, en) {
      return this.lang === 'en' ? en || zh : zh
    }
  }
}
</script>

<style scoped>
.qs-lang {
  display: flex;
  gap: var(--es-space-1);
  justify-content: flex-end;
}
.qs-lang-btn {
  cursor: pointer;
  border: 1px solid var(--es-border-light);
  background: transparent;
  color: var(--es-text-secondary);
  border-radius: var(--es-radius-sm);
  padding: 2px var(--es-space-2);
  font-size: var(--es-text-xs);
}
.qs-lang-btn.is-active {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
  font-weight: 600;
}
.qs-sub {
  font-size: var(--es-text-sm);
}
.quickstart-page {
  padding: 40px 20px;
}

.container {
  max-width: 860px;
  margin: 0 auto;
}

.qs-hero {
  text-align: center;
  margin-bottom: 32px;
}

.qs-subtitle {
  color: #606266;
  line-height: 1.8;
}

.case {
  margin: 32px 0 40px;
}

.case-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.case-header .content-subtitle {
  margin: 0;
}

.case-time {
  display: inline-block;
  padding: 2px 10px;
  background: #dbeafe;
  color: #3b82f6;
  border-radius: 20px;
  font-size: var(--es-text-xs);
  font-weight: 600;
}

.case-pain,
.case-win {
  color: #606266;
  line-height: 1.7;
  margin: 4px 0;
}

.case-pain strong {
  color: #f56c6c;
}

.case-win strong {
  color: #67c23a;
}

.code-block {
  margin: var(--es-space-3) 0;
  background: #1e1e1e;
  border-radius: 8px;
  overflow: hidden;
}

.code-block pre {
  margin: 0;
  padding: 16px 20px;
  overflow-x: auto;
}

.code-block code {
  color: #d4d4d4;
  font-family: 'Fira Code', Consolas, monospace;
  font-size: var(--es-text-sm);
  line-height: 1.8;
  white-space: pre;
}

.case-link {
  font-size: 14px;
  color: var(--es-brand-primary);
  font-weight: 500;
  text-decoration: none;
}

.case-link:hover {
  text-decoration: underline;
}
.code-details {
  margin: var(--es-space-3) 0;
}

.code-summary {
  cursor: pointer;
  padding: var(--es-space-1) 0;
  color: var(--es-accent-text);
  font-size: var(--es-text-sm);
  font-weight: 600;
}

.code-details .code-block {
  margin-top: var(--es-space-2);
}
</style>
