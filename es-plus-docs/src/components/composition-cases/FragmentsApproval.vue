<template>
  <div class="case-fragments">
    <case-filter @query="handleQuery" @reset="handleReset" @submit="handleSubmit" />
    <case-table
      ref="tableRef"
      title="工单列表"
      :rows="WORK_ORDERS"
      :row-buttons="[
        { name: '编辑', key: 'edit', type: 'primary' },
        { name: '审批', key: 'approve', type: 'success' }
      ]"
      @row-action="handleRowAction"
    />
    <case-edit-dialog ref="editRef" />
    <case-approval-dialog ref="approveRef" />
    <p class="case-fragments__event">宿主日志：{{ lastEvent }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import CaseFilter from './fragments/CaseFilter.vue'
import CaseTable from './fragments/CaseTable.vue'
import CaseEditDialog from './fragments/CaseEditDialog.vue'
import CaseApprovalDialog from './fragments/CaseApprovalDialog.vue'
import { WORK_ORDERS } from './fragments/case-data.js'

const tableRef = ref(null)
const editRef = ref(null)
const approveRef = ref(null)
const lastEvent = ref('宿主自己分派两个弹窗，并在打开审批前做行状态检查。')

const handleQuery = (model) => {
  tableRef.value?.reload?.(model)
  lastEvent.value = `query：${JSON.stringify(model)}`
}
const handleReset = () => {
  tableRef.value?.reload?.({})
  lastEvent.value = 'reset：表格恢复'
}
const handleSubmit = (model) => {
  lastEvent.value = `submit：${JSON.stringify(model)}`
}
const handleRowAction = ({ key, row }) => {
  if (key === 'edit') {
    editRef.value?.open?.("编辑工单", row, () => {
      tableRef.value?.refresh?.()
      lastEvent.value = `edit onSuccess：${row.code}`
    })
  }
  if (key === 'approve') {
    if (row.status !== 'pending') {
      ElMessage.warning('只有待处理工单可以审批')
      return
    }
    approveRef.value?.open?.("审批工单", row, () => {
      tableRef.value?.refresh?.()
      lastEvent.value = `approve onSuccess：${row.code}`
    })
  }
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
