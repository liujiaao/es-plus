<template>
  <!--
    上线检查清单（阶段 4 / WP-S4 / S26）——**薄模板**。

    正文来自主站的 markdown 单源：`es-plus-docs/src/docs/go-live-checklist.md`
      → `node scripts/gen-subsite-docs.mjs`
      → `es-pc/src/docs/generated/go-live-checklist.html`
      → 这里 `v-html` 渲染。

    为什么不手写一遍：三站各写一份必然分叉（审计 S21 记的就是这件事）。
    生成物是派生物，`scripts/check-subsite-docs.mjs` 会校验它是否最新 —— 不要手改。
  -->
  <article class="guide-page checklist-page">
    <h1 class="checklist-title">上线检查清单</h1>
    <p class="checklist-lead">
      这份清单回答：<strong>项目用 ES-Plus 写完、准备上线了，有没有漏配的东西？</strong>
      每一项都写明「不配会怎样」与「怎么自查」。本站是
      <code>@es-plus/adapter-antdv</code> 渲染端，内容与主站同一份来源。
    </p>
    <div class="markdown-content es-doc-content" v-html="content" />
  </article>
</template>

<script setup>
// 构建期生成的 HTML 片段作为普通 JS 模块 import（两个子站打包器都支持）
import content from '@/docs/generated/go-live-checklist.js'
</script>

<style scoped>
.checklist-title {
  margin-bottom: 8px;
}
.checklist-lead {
  margin-bottom: 20px;
  color: var(--es-text-secondary);
  line-height: 1.8;
}
</style>
