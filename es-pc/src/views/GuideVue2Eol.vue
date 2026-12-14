<template>
  <!--
    Vue 2 支持周期（S23）——**薄模板**。

    正文来自主站的 markdown 单源：`es-plus-docs/src/docs/vue2-eol.md`
      → `node scripts/gen-subsite-docs.mjs`
      → `es-pc/src/docs/generated/vue2-eol.js`
      → 这里 `v-html` 渲染。

    为什么不手写一遍：三站各写一份必然分叉（审计 S21 记的就是这件事）。
    生成物是派生物，`scripts/check-subsite-docs.mjs` 会校验它是否最新 —— 不要手改。
  -->
  <article class="guide-page vue2-eol-page">
    <h1 class="vue2-eol-title">
      Vue 2 支持周期
    </h1>
    <p class="vue2-eol-lead">
      Vue 2 已于 2023-12-31 停止官方维护。这一页说明 <code>@es-plus/vue2</code>
      现在实际支持什么、代价是什么、什么时候该迁走。本站是
      <code>@es-plus/adapter-antdv</code>（Ant Design Vue）渲染端——迁移那一节讲的
      「换渲染端而不是改页面」正是三端同 schema 的意义，正文与主站同一份来源。
    </p>
    <div class="markdown-content es-doc-content" v-html="content" />
  </article>
</template>

<script setup>
// 构建期生成的 HTML 片段作为普通 JS 模块 import（两个子站打包器都支持）
import content from '@/docs/generated/vue2-eol.js'
</script>

<style scoped>
.vue2-eol-title {
  margin-bottom: 8px;
}
.vue2-eol-lead {
  margin-bottom: 20px;
  color: var(--es-text-secondary);
  line-height: 1.8;
}
</style>
