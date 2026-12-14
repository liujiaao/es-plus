<template>
  <!--
    组件总览（阶段 4 / WP-S1 · S9）。

    为什么需要这一页：此前读者要从侧栏一列条目里自己数「有哪些组件」，
    再去猜每个组件解决什么问题。总览页回答的正是这两个问题。

    数据来自单源 `docs/product/components.json` → gen-component-catalog.mjs
    → `@/data/generated/components`。其中 `renderers` 由三端包目录**机械检测**，
    不是手写声明 —— 页面因此不会对用户撒谎。
  -->
  <div class="components-index-page">
    <section class="ci-hero">
      <h1>组件总览</h1>
      <p class="ci-lead">
        ES-Plus 用<strong>一份配置</strong>驱动中后台最常见的六类交互。
        每个组件解决的都是同一类问题：<strong>把模板胶水换成声明式配置</strong>。
      </p>
      <p class="ci-sub">
        三端（Element Plus / Element UI 2.x / Ant Design Vue）的组件实现与 API 一致，
        只有底层 UI 库不同 —— 换渲染端不需要重写业务代码。
      </p>
    </section>

    <section class="ci-grid">
      <a v-for="c in components" :key="c.id" class="ci-card" :href="`#${c.docsPath}`">
        <div class="ci-card-head">
          <code class="ci-name">{{ c.name }}</code>
          <span v-if="c.allRenderers" class="ci-badge" title="三端实现一致">三端一致</span>
          <span v-else class="ci-badge ci-badge-partial" title="部分渲染端未实现">部分端</span>
        </div>
        <p class="ci-tagline">{{ c.tagline }}</p>
        <p class="ci-problem"><span class="ci-problem-label">解决</span>{{ c.problem }}</p>
        <span class="ci-more">查看 API →</span>
      </a>
    </section>

    <section class="ci-foot">
      <h2>不知道从哪开始？</h2>
      <p>
        想先跑起来看效果，去<a href="#/quickstart">30 秒上手</a>；
        想直接要一份能用的整页 CRUD，去<a href="#/playground">在线生成器</a>；
        想了解为什么这么设计，看<a href="#/guide/why-es-plus">为什么用 ES-Plus</a>。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
// 标题 / 描述 / 结构化数据：与其它页面同一套（check-page-meta 守着）
import { usePageMeta } from '@/utils/page-meta'

usePageMeta('components-index')
import catalog from '@/data/generated/components.js'

const components = computed(() => catalog.components)
</script>

<style scoped>
.components-index-page {
  max-width: 1080px;
  margin: 0 auto;
  padding: var(--es-space-4) var(--es-space-3);
}
.ci-hero h1 {
  font-size: var(--es-text-2xl);
  margin-bottom: var(--es-space-2);
}
.ci-lead,
.ci-sub {
  color: var(--es-text-secondary);
  line-height: var(--es-leading-relaxed);
}
.ci-sub {
  margin-top: var(--es-space-1);
  font-size: var(--es-text-sm);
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
  border-radius: var(--es-radius-lg);
  padding: var(--es-space-3);
  text-decoration: none;
  color: inherit;
  transition: box-shadow var(--es-duration-base) var(--es-ease);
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
  font-size: var(--es-text-lg);
  font-weight: 600;
}
.ci-badge {
  font-size: var(--es-text-xs);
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
  line-height: var(--es-leading-relaxed);
}
.ci-problem-label {
  display: inline-block;
  margin-right: 6px;
  padding: 0 var(--es-space-1);
  border-radius: var(--es-radius-sm);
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
  font-size: var(--es-text-lg);
  margin-bottom: var(--es-space-1);
}
</style>
