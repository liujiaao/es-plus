<template>
  <div class="case-composition">
    <case-filter ref="filterRef" @query="page.onQuery" @reset="page.onReset" @submit="page.onSubmit" />
    <case-table
      ref="tableRef"
      title="工单列表"
      :rows="WORK_ORDERS"
      :row-buttons="[{ name: '编辑', key: 'edit', type: 'primary' }]"
      @row-action="page.rowActionHandlers['orders']"
    />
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
import { WORK_ORDERS } from './fragments/case-data.js'

const filterRef = ref(null)
const tableRef = ref(null)
const editRef = ref(null)
const lastEvent = ref('点查询会重新加载表格；点行编辑 → 弹窗保存后自动刷新表格。')

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: tableRef, role: 'master', rowActions: ['edit'] },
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
