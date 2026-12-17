<template>
  <div class="quickstart-page">
    <div class="qs-hero">
      <h1>{{ hero.title }}</h1>
      <!-- eslint-disable-next-line vue/no-v-html -->
      <p v-html="hero.lead" />
      <p class="qs-sub">{{ hero.sub }}</p>
    </div>

    <div class="case" v-for="c in cases" :key="c.id">
      <div class="case-header">
        <span class="case-time">⏱ 30 秒</span>
        <h2>{{ c.title }}</h2>
      </div>
      <p class="case-pain"><strong>痛点：</strong>{{ c.pain }}</p>
      <p class="case-win"><strong>优势：</strong>{{ c.win }}</p>
      <details class="code-details">
        <summary class="code-summary">展开代码（{{ c.code.split('\n').length }} 行） · 可直接复制</summary>
        <div class="code-block">
          <pre><code>{{ c.code }}</code></pre>
        </div>
      </details>
      <router-link :to="c.route" class="case-link">{{ c.linkText || '查看完整案例' }}<span class="arrow" aria-hidden="true">→</span></router-link>
    </div>
  </div>
</template>

<script setup lang="ts">
// 案例数据来自单源 JSON（docs/product/quickstart-cases.json）→ gen-site-data.mjs
const { hero, cases } = QUICKSTART

// 逐页 title / description：单一来源在 utils/page-meta.ts（check:page-meta 静态核对）。
// 放在脚本末尾不影响求值 —— ESM 的 import 声明会被提升，这样文件级注释与 import 分组都不被打断。
import QUICKSTART from '@/data/generated/quickstart-cases.js'
import { usePageMeta } from '@/utils/page-meta'

usePageMeta('quickstart')
</script>

<style lang="scss" scoped>
.quickstart-page {
  max-width: 880px;
  margin: 0 auto;
  padding: 8px clamp(16px, 4vw, 48px) 56px;
}

.qs-hero {
  text-align: center;
  padding: 32px 0 24px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--border-color-lighter);

  h1 {
    font-size: 34px;
    font-weight: 700;
    color: var(--text-color-primary);
    margin-bottom: 14px;
    letter-spacing: -0.5px;
  }

  .qs-sub {
    margin-top: var(--es-space-2);
    color: var(--text-color-secondary);
  }

  p {
    max-width: 640px;
    margin: 0 auto;
    color: var(--text-color-regular);
    font-size: 15px;
    line-height: 1.8;
  }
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

.case {
  margin: 28px 0;
  padding: 24px 28px;
  background: var(--bg-color);
  border: 1px solid var(--border-color-lighter);
  border-radius: 14px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  transition: box-shadow var(--es-duration-slow) var(--es-ease), transform var(--es-duration-slow) var(--es-ease), border-color var(--es-duration-slow) var(--es-ease);

  &:hover {
    border-color: var(--primary-color);
    box-shadow: 0 8px 28px rgba(0, 0, 0, 0.08);
    transform: translateY(-2px);
  }
}

.case-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;

  h2 {
    font-size: 20px;
    font-weight: 600;
    color: var(--text-color-primary);
    margin: 0;
  }
}

.case-time {
  display: inline-flex;
  align-items: center;
  padding: 3px 12px;
  background: var(--primary-color-light, rgba(59, 130, 246, 0.1));
  color: var(--primary-color);
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.case-pain,
.case-win {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin: 8px 0;
  padding: 10px 14px;
  border-radius: 10px;
  line-height: 1.7;
  color: var(--text-color-regular);
  font-size: 14px;
}

.case-pain {
  background: rgba(245, 108, 108, 0.06);
}

.case-win {
  background: rgba(103, 194, 58, 0.08);
}

.case-pain strong {
  color: var(--es-danger);
  flex-shrink: 0;
}

.case-win strong {
  color: var(--es-success);
  flex-shrink: 0;
}

.code-block {
  position: relative;
  margin: 16px 0 20px;
  background: #1e1e1e;
  border-radius: 10px;
  overflow: hidden;

  &::before {
    content: '';
    position: absolute;
    top: 14px;
    left: 16px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #ff5f56;
    box-shadow: 20px 0 0 #ffbd2e, 40px 0 0 #27c93f;
    z-index: 1;
  }

  pre {
    margin: 0;
    padding: 40px 20px 18px;
    overflow-x: auto;
  }

  code {
    color: #abb2bf;
    font-family: 'SFMono-Regular', Consolas, monospace;
    font-size: 13px;
    line-height: 1.8;
    white-space: pre;
  }
}

.case-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  color: var(--primary-color);
  font-weight: 500;
  text-decoration: none;
  /* 2.8：原来用 gap 4px→8px 做悬停反馈，gap 变一次整行就要重排一次。
     改成箭头自己 translateX —— 合成器处理，其余字号/位置都不动。 */
  transition: color var(--es-duration-base) var(--es-ease);

  .arrow {
    display: inline-block;
    margin-left: 4px;
    transition: transform var(--es-duration-base) var(--es-ease);
  }

  &:hover {
    text-decoration: underline;

    .arrow {
      transform: translateX(4px);
    }
  }
}
</style>
