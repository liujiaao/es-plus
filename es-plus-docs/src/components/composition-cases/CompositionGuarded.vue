<template>
  <div class="case-composition">
    <case-filter ref="filterRef" @query="page.onQuery" @reset="page.onReset" @submit="page.onSubmit" />
    <case-table
      ref="ordersRef"
      title="工单列表"
      :rows="WORK_ORDERS"
      :row-buttons="[
        { name: '编辑', key: 'edit', type: 'primary' },
        { name: '审批', key: 'approve', type: 'success' },
        { name: '刷新图表', key: 'chart' }
      ]"
      @row-action="page.rowActionHandlers['orders']"
    />
    <case-chart ref="chartRef" title="审批趋势" @point-click="page.componentHandlers['chart']['point-click']" />
    <case-edit-dialog ref="editRef" />
    <case-approval-dialog ref="approveRef" />
    <p class="case-composition__event">只有「待处理」行的审批能打开；图表由行按钮显式 refresh，点击图表向页面 emit。</p>
    <p class="case-composition__event">页面事件：{{ lastEvent }}</p>
    <p class="case-composition__event">调试接线数：{{ page.debug?.wiring?.wires?.length ?? 0 }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'
import CaseFilter from './fragments/CaseFilter.vue'
import CaseTable from './fragments/CaseTable.vue'
import CaseEditDialog from './fragments/CaseEditDialog.vue'
import CaseApprovalDialog from './fragments/CaseApprovalDialog.vue'
import CaseChart from './fragments/CaseChart.vue'
import { WORK_ORDERS } from './fragments/case-data.js'

const filterRef = ref(null)
const ordersRef = ref(null)
const chartRef = ref(null)
const editRef = ref(null)
const approveRef = ref(null)
const lastEvent = ref('')

const page = useComposition({
  debug: true,
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit', 'approve', 'chart'] },
    chart: { artifact: 'component', ref: chartRef, manifest: { exposes: ['refresh'], emits: ['point-click'] } },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑工单' },
    approve: { artifact: 'dialog-component', ref: approveRef, title: '审批工单' }
  },
  wires: [
    {
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'approve', channel: 'open' },
      when: { rowAction: 'approve' },
      guard: { '==': [{ var: 'row.status' }, 'pending'] }
    },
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
