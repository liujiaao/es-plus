<template>
  <div class="case-fragments">
    <case-filter @query="handleQuery" @reset="handleReset" @submit="handleSubmit" />
    <case-table
      ref="tableRef"
      title="工单列表"
      :rows="WORK_ORDERS"
      :row-buttons="[{ name: '编辑', key: 'edit', type: 'primary' }]"
      @row-action="handleRowAction"
    />
    <case-chart ref="chartRef" title="宿主图表" @point-click="handlePointClick" />
    <case-edit-dialog ref="editRef" />
    <p class="case-fragments__event">宿主日志：{{ lastEvent }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import CaseFilter from './fragments/CaseFilter.vue'
import CaseTable from './fragments/CaseTable.vue'
import CaseEditDialog from './fragments/CaseEditDialog.vue'
import CaseChart from './fragments/CaseChart.vue'
import { WORK_ORDERS } from './fragments/case-data.js'

const tableRef = ref(null)
const chartRef = ref(null)
const editRef = ref(null)
const lastEvent = ref('宿主把片段和原生图表放进同一布局；图表刷新与点击事件都由宿主决定。')

const handleQuery = (model) => {
  tableRef.value?.reload?.(model)
  chartRef.value?.refresh?.()
  lastEvent.value = `query：${JSON.stringify(model)}`
}
const handleReset = () => {
  tableRef.value?.reload?.({})
  chartRef.value?.refresh?.()
  lastEvent.value = 'reset：表格与图表同步刷新'
}
const handleSubmit = (model) => {
  lastEvent.value = `submit：${JSON.stringify(model)}`
}
const handleRowAction = ({ key, row }) => {
  if (key !== 'edit') return
  editRef.value?.open?.("编辑工单", row, () => {
    tableRef.value?.refresh?.()
    chartRef.value?.refresh?.()
    lastEvent.value = `onSuccess：${row.code}；宿主刷新表格与图表`
  })
}
const handlePointClick = (payload) => {
  lastEvent.value = `chart point-click：${JSON.stringify(payload)}`
}
</script>

<style scoped>
.case-fragments {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}

.case-fragments__event {
  margin: 0;
  color: var(--text-color-secondary);
  font-size: var(--es-text-sm);
}
</style>
