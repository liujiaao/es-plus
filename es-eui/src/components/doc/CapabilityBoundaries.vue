<template>
  <!--
    能力边界（WP-S5 · S27）—— es-eui 版（Vue 2 + Element UI）。

    与主站、es-pc 展示**同一份数据**（`@/data/generated/component-boundaries`，
    由 `gen-component-boundaries.mjs` 从三端契约 `renderer-contract.mjs` 派生）。
    Vue 2 无法复用另两站的组件，所以模板手写、数据共享 —— 这是计划对 es-eui 的既定策略。
  -->
  <section
    v-if="rows.length"
    class="capability-boundaries"
  >
    <el-divider />
    <h2 :id="`boundaries-${component}`">
      能力边界
    </h2>
    <p class="cb-note">
      下列 {{ rows.length }} 条差异/限制来自三端契约登记（<code>scripts/renderer-contract.mjs</code>），
      由脚本生成 —— 与主站组件页同一份数据。
    </p>

    <!-- 原生 <details>：ElCollapse 会进 webpack 入口同步 chunk，为一个折叠控件不值得。
         <details>/<summary> 语义即「可展开分组」，键盘与屏幕阅读器原生支持。 -->
    <details class="cb-details">
      <summary class="cb-summary">展开查看三端差异与已知限制</summary>
      <el-table
        :data="rows"
        size="mini"
        border
      >
        <el-table-column
          prop="kindLabel"
          label="类型"
          width="100"
        />
        <el-table-column
          prop="renderer"
          label="渲染端"
          width="90"
        />
        <el-table-column
          prop="item"
          label="差异点"
          width="180"
        />
        <el-table-column
          prop="reason"
          label="说明"
        />
      </el-table>
    </details>
  </section>
</template>

<script>
import boundaries from '@/data/generated/component-boundaries.js'

export default {
  name: 'CapabilityBoundaries',
  props: {
    /** 组件 slug（`es-form` / `es-table`），与生成物里的 key 同名 */
    component: { type: String, required: true }
  },
  computed: {
    rows() {
      const bag = boundaries.byComponent || {}
      return (bag[this.component] || []).map((r) => ({
        kindLabel: r.kindLabel,
        renderer: r.renderer,
        item: r.key,
        reason: r.reason
      }))
    }
  }
}
</script>

<style lang="scss" scoped>
.cb-summary {
  cursor: pointer;
  padding: var(--es-space-2) 0;
  color: var(--es-text-primary);
  font-weight: 500;
}
.cb-details[open] .cb-summary {
  margin-bottom: var(--es-space-2);
}
.cb-note {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  margin-bottom: var(--es-space-2);
}
</style>
