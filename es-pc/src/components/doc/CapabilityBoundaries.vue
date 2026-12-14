<template>
  <!--
    能力边界（WP-S5 · S27）—— es-pc 版（Ant Design Vue）。

    数据来自 `@/data/generated/component-boundaries`：由 `gen-component-boundaries.mjs`
    从 `scripts/renderer-contract.mjs` 的 `deviation` / `knownGaps` **派生**，
    与主站组件页展示的是同一份内容。手写第二份清单必然与契约分叉，而分叉那天没有守卫会红。

    默认折叠：差异说明较长，全展开会把组件文档页推过布局预算；
    需要时点开看，与主站组件页一致。
  -->
  <section v-if="rows.length" class="capability-boundaries">
    <a-divider />
    <h2 :id="`boundaries-${component}`">能力边界</h2>
    <p class="cb-note">
      下列 {{ rows.length }} 条差异/限制来自三端契约登记（<code>scripts/renderer-contract.mjs</code>），
      由脚本生成 —— 与主站组件页同一份数据。
    </p>

    <!--
      用原生 <details> 而不是 a-collapse：Collapse 会把它自己和 CollapseTransition 打进
      首屏 vendor（实测 antd vendor 318 → 331.5 KB gz，直接顶破 630 的回归线）。
      这个折叠面板只在组件页出现，为一个折叠控件把首屏抬高十几 KB 不值得 ——
      <details> 语义上就是「可展开的分组」，键盘与屏幕阅读器也都原生支持。
    -->
    <details class="cb-details">
      <summary class="cb-summary">展开查看三端差异与已知限制</summary>
      <a-table
        :columns="columns"
        :data-source="rows"
        :pagination="false"
        size="small"
        row-key="reason"
      />
    </details>
  </section>
</template>

<script setup>
/**
 * props.component：组件 slug（`es-form` / `es-table`），与生成物里的 key 同名。
 * 映射不上就没有小节 —— 无差异的组件不该硬造一段空表。
 */
import { computed } from 'vue'
import boundaries from '@/data/generated/component-boundaries.js'

const props = defineProps({
  component: { type: String, required: true },
})

const rows = computed(() => {
  const bag = boundaries.byComponent || {}
  return (bag[props.component] || []).map((r) => ({
    key: `${r.contract}-${r.key}-${r.renderer}`,
    kindLabel: r.kindLabel,
    renderer: r.renderer,
    item: r.key,
    reason: r.reason,
  }))
})

const columns = [
  { title: '类型', dataIndex: 'kindLabel', key: 'kindLabel', width: 100 },
  { title: '渲染端', dataIndex: 'renderer', key: 'renderer', width: 90 },
  { title: '差异点', dataIndex: 'item', key: 'item', width: 180 },
  { title: '说明', dataIndex: 'reason', key: 'reason' },
]
</script>

<style scoped>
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
