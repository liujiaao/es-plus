<template>
  <div class="case-tabs">
    <div class="case-tabs__nav" role="tablist" aria-label="组合工作区">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        role="tab"
        class="case-tabs__tab"
        :class="{ 'is-active': activeTab === tab.key }"
        :aria-selected="activeTab === tab.key"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}
      </button>
    </div>
    <div v-show="activeTab === 'list'" class="case-tabs__panel" role="tabpanel">
      <case-filter ref="filterRef" @query="page.onQuery" @reset="page.onReset" @submit="page.onSubmit" />
      <case-table
        ref="ordersRef"
        title="工单列表"
        :rows="WORK_ORDERS"
        :row-buttons="[{ name: '编辑', key: 'edit', type: 'primary' }]"
        @row-action="page.rowActionHandlers['orders']"
      />
    </div>
    <div v-show="activeTab === 'trend'" class="case-tabs__panel" role="tabpanel">
      <case-chart ref="chartRef" title="工单趋势" @point-click="page.componentHandlers['chart']['point-click']" />
    </div>
    <case-edit-dialog ref="editRef" />
    <p class="case-tabs__event">页面事件：{{ lastEvent }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'
import CaseFilter from './fragments/CaseFilter.vue'
import CaseTable from './fragments/CaseTable.vue'
import CaseEditDialog from './fragments/CaseEditDialog.vue'
import CaseChart from './fragments/CaseChart.vue'
import { WORK_ORDERS } from './fragments/case-data.js'

const activeTab = ref('list')
const tabs = [
  { key: 'list', label: '列表工作区' },
  { key: 'trend', label: '趋势工作区' }
]
const filterRef = ref(null)
const ordersRef = ref(null)
const chartRef = ref(null)
const editRef = ref(null)
const lastEvent = ref('Tabs 多页签：同一组合页持有两个工作区；切换页签不需要重建组件引用。')

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit'] },
    chart: { artifact: 'component', ref: chartRef, manifest: { exposes: ['refresh'], emits: ['point-click'] } },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑工单' }
  },
  emit: (event, payload) => {
    lastEvent.value = `${event}：${JSON.stringify(payload)}`
  }
})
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
