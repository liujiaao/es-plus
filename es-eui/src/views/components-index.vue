<template>
  <!--
    组件总览（阶段 4 / WP-S1 · S9）—— es-eui 版（Vue 2 + Element UI 2.x）。

    与另两站**同一份数据**：`docs/product/components.json` → gen-component-catalog.mjs
    → `@/data/generated/components`。Vue 2 无法复用 Vue 3 的页面组件，
    所以模板手写、数据共享 —— 这是计划里对 es-eui 的既定策略。
  -->
  <div class="components-index-page">
    <section class="hero-section">
      <div class="hero-badge">
        <i class="el-icon-menu" />
        <span>组件总览</span>
      </div>
      <h1 class="hero-title">
        组件总览
      </h1>
      <p class="hero-desc">
        ES-Plus 用<strong>一份配置</strong>驱动中后台最常见的六类交互 ——
        本站展示的是 <code>@es-plus/vue2</code>（Element UI 2.x）渲染端。
      </p>
      <p class="ci-sub">
        三端组件实现与 API 一致，只有底层 UI 库不同；换渲染端不需要重写业务代码。
      </p>
    </section>

    <section class="ci-grid">
      <a v-for="c in components" :key="c.id" class="ci-card" :href="`#${c.docsPath}`">
        <div class="ci-card-head">
          <code class="ci-name">{{ c.name }}</code>
          <span v-if="c.allRenderers" class="ci-badge">三端一致</span>
          <span v-else class="ci-badge ci-badge-partial">部分端</span>
        </div>
        <p class="ci-tagline">{{ c.tagline }}</p>
        <p class="ci-problem"><span class="ci-problem-label">解决</span>{{ c.problem }}</p>
        <span class="ci-more">查看 API →</span>
      </a>
    </section>

    <section class="ci-foot">
      <h2>下一步</h2>
      <p>
        想看最小可运行示例：<a href="#/quickstart">30 秒上手</a>；
        想在生产前自查：<a href="#/guide/go-live-checklist">上线检查清单</a>。
      </p>
    </section>
  </div>
</template>

<script>
import catalog from '@/data/generated/components.js'

export default {
  name: 'ComponentsIndex',
  data() {
    return { components: catalog.components }
  }
}
</script>

<style lang="scss" scoped>
.components-index-page {
  max-width: 1080px;
  margin: 0 auto;
  padding: var(--es-space-4) var(--es-space-3);
}
.hero-title {
  font-size: var(--es-text-2xl, 28px);
  margin: var(--es-space-2) 0;
}
.hero-desc {
  line-height: var(--es-leading-relaxed, 1.8);
  color: var(--es-text-secondary);
}
.ci-sub {
  margin-top: var(--es-space-1);
  font-size: var(--es-text-sm, 13px);
  color: var(--es-text-secondary);
}
.ci-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: var(--es-space-3);
  margin: var(--es-space-4) 0;
}
.ci-card {
  display: block;
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-lg, 8px);
  padding: var(--es-space-3);
  text-decoration: none;
  color: inherit;
}
.ci-card:hover {
  box-shadow: var(--es-shadow-md);
}
.ci-card-head {
  display: flex;
  align-items: center;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-2);
}
.ci-name {
  font-size: var(--es-text-lg, 16px);
  font-weight: 600;
}
.ci-badge {
  font-size: var(--es-text-xs, 12px);
  padding: 0.1em var(--es-space-2);
  border-radius: var(--es-radius-lg);
  background: color-mix(in srgb, var(--es-success) 12%, transparent);
  color: var(--es-success);
}
.ci-badge-partial {
  background: color-mix(in srgb, var(--es-warning) 12%, transparent);
  color: var(--es-warning);
}
.ci-tagline {
  font-weight: 600;
  margin-bottom: var(--es-space-1);
}
.ci-problem {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm, 13px);
  line-height: var(--es-leading-relaxed, 1.7);
}
.ci-problem-label {
  display: inline-block;
  margin-right: 6px;
  padding: 0 var(--es-space-1);
  border-radius: var(--es-radius-sm, 4px);
  background: var(--es-fill-light);
  color: var(--es-text-regular);
}
.ci-more {
  display: inline-block;
  margin-top: var(--es-space-2);
  color: var(--es-link);
  font-size: var(--es-text-sm, 13px);
}
.ci-foot h2 {
  font-size: var(--es-text-lg, 16px);
  margin-bottom: var(--es-space-1);
}
</style>
