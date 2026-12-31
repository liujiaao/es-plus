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
    <case-table
      ref="logsRef"
      title="信息日志"
      :rows="AUDIT_LOGS"
      :labels="{ code: '日志编号', title: '动作', owner: '负责人' }"
      :row-buttons="[]"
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
import { WORK_ORDERS, AUDIT_LOGS } from './fragments/case-data.js'

const filterRef = ref(null)
const ordersRef = ref(null)
const logsRef = ref(null)
const editRef = ref(null)
const lastEvent = ref('同一份查询同时刷新「工单」和「信息日志」两张表；行编辑保存后会刷新主表。')

const page = useComposition({
  behavior: 'ui-only',
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit'] },
    logs: { artifact: 'table', ref: logsRef, role: 'detail' },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑工单' }
  },
  emit: (event, payload) => {
    if (event === 'query') {
      ordersRef.value?.reload?.(payload)
      logsRef.value?.reload?.(payload)
    }
    if (event === 'reset') {
      ordersRef.value?.reload?.({})
      logsRef.value?.reload?.({})
    }
    if (event === 'success') {
      ordersRef.value?.refresh?.()
      logsRef.value?.refresh?.()
    }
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
