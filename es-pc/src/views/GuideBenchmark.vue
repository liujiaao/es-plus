<template>
  <!--
    性能与准确率基准（S23）——**薄模板**。

    正文来自主站的 markdown 单源：`es-plus-docs/src/docs/benchmark.md`
      → `node scripts/gen-subsite-docs.mjs`
      → `es-pc/src/docs/generated/benchmark.js`
      → 这里 `v-html` 渲染。

    为什么不手写一遍：三站各写一份必然分叉（审计 S21 记的就是这件事）。
    生成物是派生物，`scripts/check-subsite-docs.mjs` 会校验它是否最新 —— 不要手改。
  -->
  <article class="guide-page benchmark-page">
    <h1 class="benchmark-title">
      性能与准确率基准
    </h1>
    <p class="benchmark-lead">
      这一页只放能被复现的数字：每个数字后面都写口径、写命令、写日期。本站是
      <code>@es-plus/adapter-antdv</code>（Ant Design Vue）渲染端；正文里的 es-pc / es-eui
      是三站的实测口径，内容与主站同一份来源。
    </p>
    <div class="markdown-content es-doc-content" v-html="content" />
  </article>
</template>

<script setup>
// 构建期生成的 HTML 片段作为普通 JS 模块 import（两个子站打包器都支持）
import content from '@/docs/generated/benchmark.js'
</script>

<style scoped>
.benchmark-title {
  margin-bottom: 8px;
}
.benchmark-lead {
  margin-bottom: 20px;
  color: var(--es-text-secondary);
  line-height: 1.8;
}
</style>
