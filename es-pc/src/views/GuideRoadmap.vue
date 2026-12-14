<template>
  <!--
    路线图与版本策略（S23）——**薄模板**。

    正文来自主站的 markdown 单源：`es-plus-docs/src/docs/roadmap.md`
      → `node scripts/gen-subsite-docs.mjs`
      → `es-pc/src/docs/generated/roadmap.js`
      → 这里 `v-html` 渲染。

    为什么不手写一遍：三站各写一份必然分叉（审计 S21 记的就是这件事）。
    生成物是派生物，`scripts/check-subsite-docs.mjs` 会校验它是否最新 —— 不要手改。
  -->
  <article class="guide-page roadmap-page">
    <h1 class="roadmap-title">
      路线图与版本策略
    </h1>
    <p class="roadmap-lead">
      写在这里的事要么有守卫脚本，要么有明确的验收口径。本站是
      <code>@es-plus/adapter-antdv</code>（Ant Design Vue）渲染端；路线图讲的是项目整体，
      结论不因站点而变，正文与主站同一份来源。
    </p>
    <div class="markdown-content es-doc-content" v-html="content" />
  </article>
</template>

<script setup>
// 构建期生成的 HTML 片段作为普通 JS 模块 import（两个子站打包器都支持）
import content from '@/docs/generated/roadmap.js'
</script>

<style scoped>
.roadmap-title {
  margin-bottom: 8px;
}
.roadmap-lead {
  margin-bottom: 20px;
  color: var(--es-text-secondary);
  line-height: 1.8;
}
</style>
