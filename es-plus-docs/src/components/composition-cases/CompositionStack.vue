<template>
  <div class="case-composition">
    <case-filter ref="filterRef" @query="page.onQuery" @reset="page.onReset" @submit="page.onSubmit" />
    <case-table
      ref="ordersRef"
      title="工单列表"
      :rows="WORK_ORDERS"
      :row-buttons="[{ name: '编辑', key: 'edit', type: 'primary' }]"
      @row-action="page.rowActionHandlers['orders']"
    />
    <case-chart ref="chartRef" title="工单趋势" @point-click="page.componentHandlers['chart']['point-click']" />
    <case-edit-dialog ref="editRef" />
    <p class="case-composition__event">页面事件：{{ lastEvent }}</p>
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
const lastEvent = ref('Stack 纵向多区块：查询 → 表格 → 图表；查询与弹窗成功由运行时自动接线。')

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit'] },
    chart: { artifact: 'component', ref: chartRef, manifest: { exposes: ['refresh'], emits: ['point-click'] } },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑工单' }
  },
  emit: (event, payload) => {
    lastEvent.value = `${event}：${JSON.stringify(payload)}`
  }
})
</script>

<style scoped>
.case-composition {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}

.case-composition__event {
  margin: 0;
  color: var(--text-color-secondary);
  font-size: var(--es-text-sm);
}
</style>
