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
        <p class="qs-vue2-note">
          {{ pickZhEn(
            'Vue 2.6 说明：生成器产物为 Vue 2.7 形状 + 片段默认 TS；本站 /demos/composition 是 C 映射实例（vue$→@es-plus/vue2/vue26 + typescript:false），案例 ③ 的生成式组合可到本站映射页看真实运行；案例 ④ 手写 useComposition 需 isRef/plain handle，运行示例在主站（Vue 3）。',
            'Vue 2.6 note: generator output is Vue 2.7-shaped with TS by default; this site runs the C mapping at /demos/composition (vue$→@es-plus/vue2/vue26 + typescript:false). Case ③ (generated composition) runs there; case ④ (hand-written useComposition) needs isRef/plain handle on 2.6 and its runnable example is on main (Vue 3).'
          ) }}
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
        <a
          v-if="c.external"
          :href="c.route"
          target="_blank"
          rel="noopener"
          class="case-link"
        >
          {{ pickZhEn(c.linkText, c.linkTextEn) }} →
        </a>
        <router-link
          v-else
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
      // 组合两例在 Vue 2.6 不可运行：CTA 指向主站运行页，不落到 /component/combination（audit-sub P1-5）
      cases: QUICKSTART.cases.map((c) => {
        if (c.id === 'composition-generated') {
          return {
            ...c,
            external: false,
            route: '/demos/composition',
            linkText: '查看本站组合工作台（Vue 2.6 映射运行）',
            linkTextEn: 'Open this site\'s composition lab (Vue 2.6 mapped run)'
          }
        }
        if (c.id === 'composition-handwritten') {
          return {
            ...c,
            external: true,
            route: 'https://main.esplus-ai.com/#/advanced/use-composition',
            linkText: '查看主站手写 useComposition（Vue 3）',
            linkTextEn: 'Open hand-written useComposition on main (Vue 3)'
          }
        }
        return c
      }),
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
  border-color: var(--es-brand-strong);
  color: var(--es-brand-strong);
  font-weight: 600;
}
.qs-sub {
  font-size: var(--es-text-sm);
}
.qs-vue2-note {
  margin: var(--es-space-4) auto 0;
  max-width: 720px;
  padding: var(--es-space-3) var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-left: 3px solid var(--es-brand-accent);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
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
  color: var(--es-brand-strong);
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
