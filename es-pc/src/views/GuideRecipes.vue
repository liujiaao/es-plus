<template>
  <!--
    实战配方（P2-3b）——**薄模板**。

    正文来自主站的 markdown 单源：`es-plus-docs/src/docs/recipes.md`
      → `node scripts/gen-subsite-docs.mjs`
      → `es-pc/src/docs/generated/recipes.js`
      → 这里 `v-html` 渲染。

    为什么不手写一遍：三站各写一份必然分叉（审计 S21）；生成物是派生物，
    `scripts/check-subsite-docs.mjs` 会校验它是否最新 —— 不要手改。
  -->
  <article class="guide-page recipes-page">
    <h1 class="recipes-title">实战配方</h1>
    <p class="recipes-lead">
      十个可以直接抄的配方：每个都给出「什么时候用 / 最小配置 / 常见错误 / 上线前要改什么」。
      本站是 <code>@es-plus/adapter-antdv</code> 渲染端，内容与主站同一份来源。
    </p>
    <div class="markdown-content es-doc-content" v-html="content" />
  </article>
</template>

<script setup>
// 构建期生成的 HTML 片段作为普通 JS 模块 import（两个子站打包器都支持）
import content from '@/docs/generated/recipes.js'
</script>

<style scoped>
.recipes-title {
  margin-bottom: 8px;
}
.recipes-lead {
  margin-bottom: 20px;
  color: var(--es-text-secondary);
  line-height: 1.8;
}
</style>
