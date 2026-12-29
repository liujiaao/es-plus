<template>
  <div class="case-composition">
    <case-filter ref="filterRef" @query="page.onQuery" @reset="page.onReset" @submit="page.onSubmit" />
    <case-table
      ref="ordersRef"
      title="工单列表"
      :rows="WORK_ORDERS"
      :row-buttons="[
        { name: '编辑', key: 'edit', type: 'primary' },
        { name: '审批', key: 'approve', type: 'success' }
      ]"
      @row-action="page.rowActionHandlers['orders']"
    />
    <case-edit-dialog ref="editRef" />
    <case-approval-dialog ref="approveRef" />
    <p class="case-composition__event">页面事件：{{ lastEvent }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'
import CaseFilter from './fragments/CaseFilter.vue'
import CaseTable from './fragments/CaseTable.vue'
import CaseEditDialog from './fragments/CaseEditDialog.vue'
import CaseApprovalDialog from './fragments/CaseApprovalDialog.vue'
import { WORK_ORDERS } from './fragments/case-data.js'

const filterRef = ref(null)
const ordersRef = ref(null)
const editRef = ref(null)
const approveRef = ref(null)
const lastEvent = ref('一个主表自动分派到两个弹窗：编辑 → 表单弹窗，审批 → 审批弹窗；两者成功后都会刷新主表。')

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit', 'approve'] },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑工单' },
    approve: { artifact: 'dialog-component', ref: approveRef, title: '审批工单' }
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
