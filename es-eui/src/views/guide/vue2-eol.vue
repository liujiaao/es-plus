<template>
  <!--
    Vue 2 支持周期（S23）——**薄模板**（Vue 2 版）。

    正文来自主站的 markdown 单源：`es-plus-docs/src/docs/vue2-eol.md`
      → `node scripts/gen-subsite-docs.mjs`
      → `es-eui/src/docs/generated/vue2-eol.js`
      → 这里 `v-html` 渲染。

    为什么不手写一遍：三站各写一份必然分叉（审计 S21 记的就是这件事）。
    生成物是派生物，`scripts/check-subsite-docs.mjs` 会校验它是否最新 —— 不要手改。
  -->
  <div class="vue2-eol-page">
    <section class="hero-section">
      <div class="hero-badge">
        <i class="el-icon-time" />
        <span>支持周期</span>
      </div>
      <h1 class="hero-title">
        Vue 2 支持周期
      </h1>
      <p class="hero-desc">
        Vue 2 已于 2023-12-31 停止官方维护。本站本身就跑在
        <code>@es-plus/vue2</code>（Vue 2 + Element UI）渲染端上 —— 这一页说明它现在
        实际支持什么、代价是什么、什么时候该迁走，正文与主站同一份来源。
      </p>
    </section>

    <section class="section">
      <div class="markdown-content es-doc-content" v-html="content" />
    </section>
  </div>
</template>

<script>
// 构建期生成的 HTML 片段作为普通 JS 模块 import（webpack / Vite 都支持）
import content from '@/docs/generated/vue2-eol.js'

export default {
  name: 'GuideVue2Eol',
  data() {
    return { content }
  }
}
</script>

<style lang="scss" scoped>
.vue2-eol-page {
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
