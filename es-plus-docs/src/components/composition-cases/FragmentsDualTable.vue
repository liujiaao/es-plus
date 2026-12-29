<template>
  <div class="case-fragments">
    <case-filter @query="handleQuery" @reset="handleReset" @submit="handleSubmit" />
    <case-table
      ref="ordersRef"
      title="工单列表"
      :rows="WORK_ORDERS"
      :row-buttons="[{ name: '编辑', key: 'edit', type: 'primary' }]"
      @row-action="handleRowAction"
    />
    <case-table
      ref="logsRef"
      title="信息日志"
      :rows="AUDIT_LOGS"
      :labels="{ code: '日志编号', title: '动作', owner: '负责人' }"
      :row-buttons="[]"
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
import { WORK_ORDERS, AUDIT_LOGS } from './fragments/case-data.js'

const ordersRef = ref(null)
const logsRef = ref(null)
const editRef = ref(null)
const lastEvent = ref('两张片段表由宿主共同刷新；弹窗保存成功后，宿主决定刷新两张表。')

const handleQuery = (model) => {
  ordersRef.value?.reload?.(model)
  logsRef.value?.reload?.(model)
  lastEvent.value = `query：${JSON.stringify(model)}`
}
const handleReset = () => {
  ordersRef.value?.reload?.({})
  logsRef.value?.reload?.({})
  lastEvent.value = 'reset：两张表回到无筛选状态'
}
const handleSubmit = (model) => {
  lastEvent.value = `submit：${JSON.stringify(model)}`
}
const handleRowAction = ({ key, row }) => {
  if (key !== 'edit') return
  editRef.value?.open?.("编辑工单", row, () => {
    ordersRef.value?.refresh?.()
    logsRef.value?.refresh?.()
    lastEvent.value = `onSuccess：${row.code}；宿主刷新两张表`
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
