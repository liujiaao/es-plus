<template>
  <!--
    实战配方（P2-3b）——**薄模板**（Vue 2 版）。

    正文来自主站的 markdown 单源：`es-plus-docs/src/docs/recipes.md`
      → `node scripts/gen-subsite-docs.mjs`
      → `es-eui/src/docs/generated/recipes.html`
      → 这里 `v-html` 渲染。

    为什么不手写一遍：三站各写一份必然分叉（审计 S21）；生成物是派生物，
    `scripts/check-subsite-docs.mjs` 会校验它是否最新 —— 不要手改。
  -->
  <div class="recipes-page">
    <section class="hero-section">
      <div class="hero-badge">
        <i class="el-icon-reading" />
        <span>可直接抄</span>
      </div>
      <h1 class="hero-title">
        实战配方
      </h1>
      <p class="hero-desc">
        十个可以直接抄的配方：每个都给出「什么时候用 / 最小配置 / 常见错误 / 上线前要改什么」。
        本站是 <code>@es-plus/vue2</code>（Element UI 2.x）渲染端，内容与主站同一份来源。
      </p>
    </section>

    <section class="section">
      <div class="markdown-content es-doc-content" v-html="content" />
    </section>
  </div>
</template>

<script>
// 构建期生成的 HTML 片段作为普通 JS 模块 import（webpack / Vite 都支持）
import content from '@/docs/generated/recipes.js'

export default {
  name: 'GuideRecipes',
  data() {
    return { content }
  }
}
</script>

<style lang="scss" scoped>
.recipes-page {
  .hero-title {
    // 用令牌而不是字面量：三站字号同源（设计令牌守卫会咬字面量）
    font-size: var(--es-text-xl, 28px);
    margin: var(--es-space-1) 0 var(--es-space-2);
  }
  .hero-desc {
    line-height: 1.8;
    color: var(--es-text-secondary);
  }
}
</style>
