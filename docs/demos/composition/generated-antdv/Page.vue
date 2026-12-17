<script setup lang="ts">
// __esPlusCompositionSource: {"contract":"es-plus.composition-source@1","generator":"es-plus","scene":"composition","plan":{"name":"OrderOps","target":"antdv","behavior":"data-wiring","nodes":[{"id":"filters","kind":"fragment","scene":"form","intent":{"fields":[{"prop":"keyword","label":"关键词","formtype":"Input"},{"prop":"status","label":"状态","formtype":"Select","dataOptions":[{"label":"待处理","value":"pending","tagType":"warning"},{"label":"处理中","value":"processing","tagType":"info"},{"label":"已完成","value":"done","tagType":"success"}]}],"target":"antdv","typescript":true,"i18n":false,"context":"query","buttons":"query","formLayout":{"labelWidth":"80px"}}},{"id":"orders","kind":"fragment","scene":"table","intent":{"fields":[{"prop":"orderNo","label":"订单号","formtype":"Input"},{"prop":"customer","label":"客户","formtype":"Input"},{"prop":"amount","label":"金额","formtype":"InputNumber","align":"right"},{"prop":"status","label":"状态","formtype":"Select","dataOptions":[{"label":"待处理","value":"pending","tagType":"warning"},{"label":"处理中","value":"processing","tagType":"info"},{"label":"已完成","value":"done","tagType":"success"}]},{"prop":"owner","label":"负责人","formtype":"Input"}],"apiUrl":"/api/demo/ops-orders","target":"antdv","typescript":true,"i18n":false,"tableOptions":{"border":true,"stripe":true,"rowkey":"id","configTableOut":{"total":"total","tableData":"data","pageSize":"pageSize","current":"pageIndex"}},"rowButtons":[{"name":"编辑","type":"primary","key":"edit"},{"name":"刷新图表","key":"sync-chart"}],"rowkey":"id"},"role":"master"},{"id":"edit","kind":"fragment","scene":"dialog","intent":{"fields":[{"prop":"orderNo","label":"订单号","formtype":"Input"},{"prop":"customer","label":"客户","formtype":"Input"},{"prop":"amount","label":"金额","formtype":"InputNumber"},{"prop":"status","label":"状态","formtype":"Select","dataOptions":[{"label":"待处理","value":"pending","tagType":"warning"},{"label":"处理中","value":"processing","tagType":"info"},{"label":"已完成","value":"done","tagType":"success"}]},{"prop":"owner","label":"负责人","formtype":"Input"}],"apiUrl":"/api/demo/ops-orders","rowkey":"id","target":"antdv","typescript":true,"i18n":false,"mode":"component","defaultTitle":"编辑订单","options":{"width":520}}},{"id":"chart","kind":"component","component":"HostChart","importFrom":"@/components/composition/HostChart.vue","manifest":{"exposes":["refresh"],"emits":["point-click"]}},{"id":"header","kind":"slot","slot":"header"}],"layout":{"type":"tabs","regions":[{"id":"orders","children":["header","filters","orders","edit"]},{"id":"insight","children":["chart"]}]},"wires":[{"from":{"node":"orders","channel":"row-action"},"to":{"node":"edit","channel":"open"},"when":{"rowAction":"edit"},"guard":{"==":[{"var":"row.status"},"pending"]}},{"from":{"node":"orders","channel":"row-action"},"to":{"node":"chart","channel":"refresh"},"when":{"rowAction":"sync-chart"}},{"from":{"node":"chart","channel":"point-click"},"to":{"page":"emit","event":"chart-point-click"}}]}}
import { ref } from 'vue'
import { useComposition } from '@es-plus/adapter-antdv'
import Filters from './filters.vue'
import Orders from './orders.vue'
import Edit from './edit.vue'
import HostChart from '@/components/composition/HostChart.vue'

const emit = defineEmits(["chart-point-click", "save"])

const chartRef = ref(null)
const filtersRef = ref(null)
const ordersRef = ref(null)
const editRef = ref(null)
const activeTab = ref("orders")

const page = useComposition({
  behavior: "data-wiring",
  nodes: {
    "filters": { artifact: "form", ref: filtersRef },
    "orders": { artifact: "table", ref: ordersRef, role: "master", rowActions: ["edit","sync-chart"] },
    "edit": { artifact: "dialog-component", ref: editRef, title: "编辑订单" },
    "chart": { artifact: 'component', ref: chartRef, manifest: { exposes: ["refresh"], emits: ["point-click"] } },
  },
  wires: [
    {
      "from": {
        "node": "orders",
        "channel": "row-action"
      },
      "to": {
        "node": "edit",
        "channel": "open"
      },
      "when": {
        "rowAction": "edit"
      },
      "guard": {
        "==": [
          {
            "var": "row.status"
          },
          "pending"
        ]
      }
    },
    {
      "from": {
        "node": "orders",
        "channel": "row-action"
      },
      "to": {
        "node": "chart",
        "channel": "refresh"
      },
      "when": {
        "rowAction": "sync-chart"
      }
    },
    {
      "from": {
        "node": "chart",
        "channel": "point-click"
      },
      "to": {
        "page": "emit",
        "event": "chart-point-click"
      }
    },
    {
      "from": {
        "node": "filters",
        "channel": "query"
      },
      "to": {
        "node": "orders",
        "channel": "reload"
      }
    },
    {
      "from": {
        "node": "filters",
        "channel": "submit"
      },
      "to": {
        "page": "emit",
        "event": "save"
      }
    },
    {
      "from": {
        "node": "filters",
        "channel": "reset"
      },
      "to": {
        "node": "orders",
        "channel": "reload"
      }
    },
    {
      "from": {
        "node": "edit",
        "channel": "onSuccess"
      },
      "to": {
        "node": "orders",
        "channel": "refresh"
      }
    }
  ],
  emit,
})

defineExpose({ refresh: page.expose.refresh, reload: page.expose.reload, open: page.expose.open })
</script>

<template>
  <div class="es-composed-page" data-layout="tabs">
    <div class="es-tabs-nav" role="tablist">
      <button type="button" role="tab" :class="{ 'is-active': activeTab === 'orders' }" @click="activeTab = 'orders'">orders</button>
      <button type="button" role="tab" :class="{ 'is-active': activeTab === 'insight' }" @click="activeTab = 'insight'">insight</button>
    </div>
    <div v-show="activeTab === 'orders'" class="es-region es-tab-panel" data-region="orders" role="tabpanel">
      <slot name="header" />
      <Filters ref="filtersRef" @query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset" />
      <Orders ref="ordersRef" @row-action="page.rowActionHandlers['orders']" />
      <Edit ref="editRef" />
    </div>
    <div v-show="activeTab === 'insight'" class="es-region es-tab-panel" data-region="insight" role="tabpanel">
      <HostChart ref="chartRef" @point-click="page.componentHandlers['chart']['point-click']" />
    </div>
  </div>
</template>