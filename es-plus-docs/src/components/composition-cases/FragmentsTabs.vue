<template>
  <div class="case-tabs">
    <div class="case-tabs__nav" role="tablist" aria-label="片段工作区">
      <button
        type="button"
        role="tab"
        class="case-tabs__tab"
        :class="{ 'is-active': activeTab === 'todo' }"
        :aria-selected="activeTab === 'todo'"
        @click="activeTab = 'todo'"
      >
        待处理工单
      </button>
      <button
        type="button"
        role="tab"
        class="case-tabs__tab"
        :class="{ 'is-active': activeTab === 'log' }"
        :aria-selected="activeTab === 'log'"
        @click="activeTab = 'log'"
      >
        信息日志
      </button>
    </div>
    <div v-show="activeTab === 'todo'" class="case-tabs__panel" role="tabpanel">
      <case-filter @query="handleTodoQuery" @reset="handleTodoReset" @submit="handleSubmit" />
      <case-table
        ref="todoTableRef"
        title="工单列表"
        :rows="WORK_ORDERS"
        :row-buttons="[{ name: '编辑', key: 'edit', type: 'primary' }]"
        @row-action="handleRowAction"
      />
    </div>
    <div v-show="activeTab === 'log'" class="case-tabs__panel" role="tabpanel">
      <case-filter @query="handleLogQuery" @reset="handleLogReset" @submit="handleSubmit" />
      <case-table
        ref="logTableRef"
        title="信息日志"
        :rows="AUDIT_LOGS"
        :labels="{ code: '日志编号', title: '动作', owner: '负责人' }"
        :row-buttons="[]"
      />
    </div>
    <case-edit-dialog ref="editRef" />
    <p class="case-tabs__event">宿主日志：{{ lastEvent }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import CaseFilter from './fragments/CaseFilter.vue'
import CaseTable from './fragments/CaseTable.vue'
import CaseEditDialog from './fragments/CaseEditDialog.vue'
import { WORK_ORDERS, AUDIT_LOGS } from './fragments/case-data.js'

const activeTab = ref('todo')
const todoTableRef = ref(null)
const logTableRef = ref(null)
const editRef = ref(null)
const lastEvent = ref('两个页签各自持有独立片段实例；切换页签时状态保留，宿主分别接线。')

const handleTodoQuery = (model) => {
  todoTableRef.value?.reload?.(model)
  lastEvent.value = `todo query：${JSON.stringify(model)}`
}
const handleTodoReset = () => {
  todoTableRef.value?.reload?.({})
  lastEvent.value = 'todo reset'
}
const handleLogQuery = (model) => {
  logTableRef.value?.reload?.(model)
  lastEvent.value = `log query：${JSON.stringify(model)}`
}
const handleLogReset = () => {
  logTableRef.value?.reload?.({})
  lastEvent.value = 'log reset'
}
const handleSubmit = (model) => {
  lastEvent.value = `submit：${JSON.stringify(model)}`
}
const handleRowAction = ({ key, row }) => {
  if (key !== 'edit') return
  editRef.value?.open?.("编辑工单", row, () => {
    todoTableRef.value?.refresh?.()
    lastEvent.value = `onSuccess：${row.code}`
  })
}
</script>

<style scoped>
.case-tabs {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}

.case-tabs__nav {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
}

.case-tabs__tab {
  padding: var(--es-space-2) var(--es-space-4);
  border: 1px solid var(--border-color-lighter);
  border-radius: var(--es-radius-full);
  background: transparent;
  color: var(--text-color-regular);
  font-size: var(--es-text-sm);
  cursor: pointer;
}

.case-tabs__tab.is-active {
  border-color: var(--primary-color);
  color: var(--primary-color);
  background: var(--es-brand-tint);
}

.case-tabs__panel {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}

.case-tabs__event {
  margin: 0;
  color: var(--text-color-secondary);
  font-size: var(--es-text-sm);
}
</style>
