<template>
  <!--
    性能与准确率基准（S23）——**薄模板**（Vue 2 版）。

    正文来自主站的 markdown 单源：`es-plus-docs/src/docs/benchmark.md`
      → `node scripts/gen-subsite-docs.mjs`
      → `es-eui/src/docs/generated/benchmark.js`
      → 这里 `v-html` 渲染。

    为什么不手写一遍：三站各写一份必然分叉（审计 S21 记的就是这件事）。
    生成物是派生物，`scripts/check-subsite-docs.mjs` 会校验它是否最新 —— 不要手改。
  -->
  <div class="benchmark-page">
    <section class="hero-section">
      <div class="hero-badge">
        <i class="el-icon-data-line" />
        <span>可复现的数字</span>
      </div>
      <h1 class="hero-title">
        性能与准确率基准
      </h1>
      <p class="hero-desc">
        这一页只放能被复现的数字：每个数字后面都写口径、写命令、写日期。本站是
        <code>@es-plus/vue2</code>（Vue 2 + Element UI）渲染端；正文里的 es-pc / es-eui
        是三站的实测口径，内容与主站同一份来源。
      </p>
    </section>

    <section class="section">
      <div class="markdown-content es-doc-content" v-html="content" />
    </section>
  </div>
</template>

<script>
// 构建期生成的 HTML 片段作为普通 JS 模块 import（webpack / Vite 都支持）
import content from '@/docs/generated/benchmark.js'

export default {
  name: 'GuideBenchmark',
  data() {
    return { content }
  }
}
</script>

<style lang="scss" scoped>
.benchmark-page {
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
