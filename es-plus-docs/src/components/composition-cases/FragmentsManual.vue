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
    <case-edit-dialog ref="editRef" />
    <p class="case-fragments__event">宿主日志：{{ lastEvent }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import CaseFilter from './fragments/CaseFilter.vue'
import CaseTable from './fragments/CaseTable.vue'
import CaseEditDialog from './fragments/CaseEditDialog.vue'
import { WORK_ORDERS } from './fragments/case-data.js'

const tableRef = ref(null)
const editRef = ref(null)
const lastEvent = ref('宿主自己接：query → table.reload、row-action → dialog.open、onSuccess → table.refresh。')

const handleQuery = (model) => {
  tableRef.value?.reload?.(model)
  lastEvent.value = `query：${JSON.stringify(model)}`
}
const handleReset = () => {
  tableRef.value?.reload?.({})
  lastEvent.value = 'reset：表格回到无筛选状态'
}
const handleSubmit = (model) => {
  lastEvent.value = `submit：${JSON.stringify(model)}（片段不自己保存）`
}
const handleRowAction = ({ key, row }) => {
  if (key !== 'edit') return
  editRef.value?.open?.("编辑工单", row, () => {
    tableRef.value?.refresh?.()
    lastEvent.value = `onSuccess：${row.code}；宿主刷新表格`
  })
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
