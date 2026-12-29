<template>
  <div class="case-grid">
    <div class="case-grid__filters">
      <case-filter ref="filterRef" @query="page.onQuery" @reset="page.onReset" @submit="page.onSubmit" />
    </div>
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
    <case-chart ref="chartRef" title="工单趋势" @point-click="page.componentHandlers['chart']['point-click']" />
    <case-edit-dialog ref="editRef" />
    <p class="case-grid__event">页面事件：{{ lastEvent }}</p>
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
const lastEvent = ref('Grid 双栏：主表占主列，自定义图表占侧列；行「刷新图表」显式接线到 component.refresh。')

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
.case-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: var(--es-space-3);
  align-items: start;
}

.case-grid__filters {
  grid-column: 1 / -1;
}

.case-grid__event {
  grid-column: 1 / -1;
  margin: 0;
  color: var(--text-color-secondary);
  font-size: var(--es-text-sm);
}
</style>
