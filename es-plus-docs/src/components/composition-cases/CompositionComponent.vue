<template>
  <div class="case-component">
    <case-filter ref="filterRef" @query="page.onQuery" @reset="page.onReset" @submit="page.onSubmit" />
    <case-table
      ref="ordersRef"
      title="工单列表"
      :rows="WORK_ORDERS"
      :row-buttons="[
        { name: '编辑', key: 'edit', type: 'primary' },
        { name: '刷新图表', key: 'chart' }
      ]"
      @row-action="page.rowActionHandlers['orders']"
    />
    <case-chart ref="chartRef" title="宿主组件 + 插槽" @point-click="page.componentHandlers['chart']['point-click']">
      <template #extra>
        <p class="case-component__slot">这是宿主通过 #extra 插槽放进 component 节点的内容。</p>
      </template>
    </case-chart>
    <case-edit-dialog ref="editRef" />
    <p class="case-component__event">页面事件：{{ lastEvent }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'
import CaseFilter from './fragments/CaseFilter.vue'
import CaseTable from './fragments/CaseTable.vue'
import CaseEditDialog from './fragments/CaseEditDialog.vue'
import CaseChart from './fragments/CaseChart.vue'
import { WORK_ORDERS } from './fragments/case-data.js'

const filterRef = ref(null)
const ordersRef = ref(null)
const chartRef = ref(null)
const editRef = ref(null)
const lastEvent = ref('自定义图表通过 component manifest 参与接线；组件内部仍可由宿主通过插槽定制内容。')

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit', 'chart'] },
    chart: { artifact: 'component', ref: chartRef, manifest: { exposes: ['refresh'], emits: ['point-click'] } },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑工单' }
  },
  wires: [
    {
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'chart', channel: 'refresh' },
      when: { rowAction: 'chart' }
    }
  ],
  emit: (event, payload) => {
    lastEvent.value = `${event}：${JSON.stringify(payload)}`
  }
})
</script>

<style scoped>
.case-component {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}

.case-component__slot {
  margin: var(--es-space-2) 0 0;
  color: var(--text-color-secondary);
  font-size: var(--es-text-sm);
}

.case-component__event {
  margin: 0;
  color: var(--text-color-secondary);
  font-size: var(--es-text-sm);
}
</style>
