<template>
  <div class="quickstart-page">
    <div class="qs-hero">
      <!-- 中英切换：本站没有 i18n 基建（只有两页需要英文），所以用**页面级**语言选择，
           存 localStorage 跟着读者走。文案本身在单源 quickstart-cases.json 里带 *En 字段。 -->
      <div class="qs-lang">
        <button
          v-for="opt in LANGS"
          :key="opt.value"
          class="qs-lang-btn"
          :class="{ 'is-active': lang === opt.value }"
          :aria-pressed="lang === opt.value"
          @click="setLang(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
      <h1>{{ pick(QUICKSTART.hero.title, QUICKSTART.hero.titleEn) }}</h1>
      <p v-html="pick(QUICKSTART.hero.lead, QUICKSTART.hero.leadEn)" />
      <p class="qs-sub">{{ pick(QUICKSTART.hero.sub, QUICKSTART.hero.subEn) }}</p>
    </div>

    <a-divider />

    <div class="case" v-for="c in cases" :key="c.id">
      <div class="case-header">
        <span class="case-time">⏱ 30 秒</span>
        <h2>{{ pick(c.title, c.titleEn) }}</h2>
      </div>
      <div class="case-pain">
        <strong>{{ pick('痛点：', 'Pain:') }}</strong>{{ pick(c.pain, c.painEn) }}
      </div>
      <div class="case-win">
        <strong>{{ pick('优势：', 'Win:') }}</strong>{{ pick(c.win, c.winEn) }}
      </div>
      <details class="code-details">
        <summary class="code-summary">
          {{ pick('展开代码', 'Show code') }}（{{ c.code.split('\n').length }} {{ pick('行', 'lines') }}）
        </summary>
        <a-card class="code-block">
          <pre><code>{{ c.code }}</code></pre>
        </a-card>
      </details>
      <a-button type="link" @click="$router.push(c.route)">{{ pick(c.linkText, c.linkTextEn) || pick('查看完整案例', 'Open the full example') }} →</a-button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import QUICKSTART from '@/data/generated/quickstart-cases.js'
// 案例数据来自单源 JSON（docs/product/quickstart-cases.json）→ gen-site-data.mjs
const { cases } = QUICKSTART

/**
 * 页面级语言选择（S20）。
 * 本站没有 i18n 基建；需要英文的只有快速开始与安装两页。为了不引入整套 i18n，
 * 这里做最小实现：lang 存 localStorage，pick() 按 lang 取单源里的 *En 字段。
 */
const LANGS = [
  { value: 'zh', label: '中文' },
  { value: 'en', label: 'English' },
]
const STORAGE_KEY = 'es-plus-lang'
const readLang = () => {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'en' ? 'en' : 'zh'
  } catch {
    return 'zh'
  }
}
const lang = ref(readLang())
const setLang = (v) => {
  lang.value = v
  try {
    localStorage.setItem(STORAGE_KEY, v)
  } catch {
    /* 隐私模式下写不进去，不影响显示 */
  }
}
/** 按当前语言取文案；英文缺失时回落中文（不能显示空白） */
const pick = (zh, en) => (lang.value === 'en' ? (en ?? zh) : zh)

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
  padding: var(--es-space-1) var(--es-space-2);
  font-size: var(--es-text-xs);
}
.qs-lang-btn.is-active {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
  font-weight: 600;
}
.qs-sub {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
}
.quickstart-page {
  max-width: 860px;
}

.qs-hero {
  text-align: center;
  padding: 24px 0 8px;
}

.qs-hero h1 {
  font-size: var(--es-text-32);
  font-weight: 700;
  color: var(--es-doc-heading);
  margin-bottom: 12px;
}

.qs-hero p {
  color: var(--es-text-secondary);
  line-height: 1.8;
}

.case {
  margin-bottom: 40px;
}

.case-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.case-time {
  display: inline-block;
  padding: 2px 10px;
  background: var(--es-brand-primary-light);
  color: var(--es-brand-primary);
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
}

.case-header h2 {
  font-size: 20px;
  font-weight: 600;
  color: var(--es-doc-heading);
  margin: 0;
}

.case-pain,
.case-win {
  color: var(--es-text-secondary);
  line-height: 1.7;
  margin: 4px 0;
}

.case-pain strong {
  color: #f56c6c;
}

.case-win strong {
  color: #52c41a;
}

.code-block {
  margin: var(--es-space-3) 0;
  background: #1e1e2e;
  border-radius: 8px;
  border: none;
}

.code-block pre {
  margin: 0;
  padding: 16px;
  overflow-x: auto;
}

.code-block code {
  color: #e0e0e0;
  font-family: 'Fira Code', Consolas, monospace;
  font-size: 13px;
  line-height: 1.8;
  white-space: pre;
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
