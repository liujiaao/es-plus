<template>
  <!--
    与其它方案对比（S23）——**薄模板**。

    正文来自主站的 markdown 单源：`es-plus-docs/src/docs/comparison.md`
      → `node scripts/gen-subsite-docs.mjs`
      → `es-pc/src/docs/generated/comparison.js`
      → 这里 `v-html` 渲染。

    为什么不手写一遍：三站各写一份必然分叉（审计 S21 记的就是这件事）。
    生成物是派生物，`scripts/check-subsite-docs.mjs` 会校验它是否最新 —— 不要手改。
  -->
  <article class="guide-page comparison-page">
    <h1 class="comparison-title">
      与其它方案对比
    </h1>
    <p class="comparison-lead">
      只对比结构差异与可验证的数字，不裁断谁更好。本站是
      <code>@es-plus/adapter-antdv</code>（Ant Design Vue）渲染端；对比的是项目整体，
      结论不因站点而变，正文与主站同一份来源。
    </p>
    <div class="markdown-content es-doc-content" v-html="content" />
  </article>
</template>

<script setup>
// 构建期生成的 HTML 片段作为普通 JS 模块 import（两个子站打包器都支持）
import content from '@/docs/generated/comparison.js'
</script>

<style scoped>
.comparison-title {
  margin-bottom: 8px;
}
.comparison-lead {
  margin-bottom: 20px;
  color: var(--es-text-secondary);
  line-height: 1.8;
}
</style>
