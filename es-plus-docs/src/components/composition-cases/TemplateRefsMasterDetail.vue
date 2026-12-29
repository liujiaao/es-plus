<template>
  <div class="case-composition">
    <case-filter ref="filterRef" @query="page.onQuery" @reset="page.onReset" @submit="page.onSubmit" />
    <case-table
      ref="ordersRef"
      title="工单列表"
      :rows="WORK_ORDERS"
      :row-buttons="[
        { name: '查看明细', key: 'detail', type: 'primary' },
        { name: '编辑', key: 'edit', type: 'primary' }
      ]"
      @row-action="page.rowActionHandlers['orders']"
    />
    <case-table
      ref="logsRef"
      title="相关日志"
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
const lastEvent = ref('查询刷新主表；点「查看明细」把当前行负责人映射给明细表 reload。')

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['detail', 'edit'] },
    logs: { artifact: 'table', ref: logsRef, role: 'detail' },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑工单' }
  },
  wires: [
    {
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'logs', channel: 'reload', model: { owner: '$row.owner' } },
      when: { rowAction: 'detail' }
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
