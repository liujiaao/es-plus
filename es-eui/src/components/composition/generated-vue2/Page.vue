<script>
// __esPlusCompositionSource: {"contract":"es-plus.composition-source@1","generator":"es-plus","scene":"composition","plan":{"name":"OrderOps","target":"vue2","behavior":"data-wiring","nodes":[{"id":"filters","kind":"fragment","scene":"form","intent":{"fields":[{"prop":"keyword","label":"关键词","formtype":"Input"},{"prop":"status","label":"状态","formtype":"Select","dataOptions":[{"label":"待处理","value":"pending","tagType":"warning"},{"label":"处理中","value":"processing","tagType":"info"},{"label":"已完成","value":"done","tagType":"success"}]}],"target":"vue2","typescript":false,"i18n":false,"context":"query","buttons":"query","formLayout":{"labelWidth":"80px"}}},{"id":"orders","kind":"fragment","scene":"table","intent":{"fields":[{"prop":"orderNo","label":"订单号","formtype":"Input"},{"prop":"customer","label":"客户","formtype":"Input"},{"prop":"amount","label":"金额","formtype":"InputNumber","align":"right"},{"prop":"status","label":"状态","formtype":"Select","dataOptions":[{"label":"待处理","value":"pending","tagType":"warning"},{"label":"处理中","value":"processing","tagType":"info"},{"label":"已完成","value":"done","tagType":"success"}]},{"prop":"owner","label":"负责人","formtype":"Input"}],"apiUrl":"/api/demo/ops-orders","target":"vue2","typescript":false,"i18n":false,"tableOptions":{"border":true,"stripe":true,"rowkey":"id","configTableOut":{"total":"total","tableData":"data","pageSize":"pageSize","current":"pageIndex"}},"rowButtons":[{"name":"编辑","type":"primary","key":"edit"},{"name":"刷新图表","key":"sync-chart"}],"rowkey":"id"},"role":"master"},{"id":"edit","kind":"fragment","scene":"dialog","intent":{"fields":[{"prop":"orderNo","label":"订单号","formtype":"Input"},{"prop":"customer","label":"客户","formtype":"Input"},{"prop":"amount","label":"金额","formtype":"InputNumber"},{"prop":"status","label":"状态","formtype":"Select","dataOptions":[{"label":"待处理","value":"pending","tagType":"warning"},{"label":"处理中","value":"processing","tagType":"info"},{"label":"已完成","value":"done","tagType":"success"}]},{"prop":"owner","label":"负责人","formtype":"Input"}],"apiUrl":"/api/demo/ops-orders","rowkey":"id","target":"vue2","typescript":false,"i18n":false,"mode":"component","defaultTitle":"编辑订单","options":{"width":520}}},{"id":"chart","kind":"component","component":"HostChart","importFrom":"@/components/composition/HostChart.vue","manifest":{"exposes":["refresh"],"emits":["point-click"]}},{"id":"header","kind":"slot","slot":"header"}],"layout":{"type":"tabs","regions":[{"id":"orders","children":["header","filters","orders","edit"]},{"id":"insight","children":["chart"]}]},"wires":[{"from":{"node":"orders","channel":"row-action"},"to":{"node":"edit","channel":"open"},"when":{"rowAction":"edit"},"guard":{"==":[{"var":"row.status"},"pending"]}},{"from":{"node":"orders","channel":"row-action"},"to":{"node":"chart","channel":"refresh"},"when":{"rowAction":"sync-chart"}},{"from":{"node":"chart","channel":"point-click"},"to":{"page":"emit","event":"chart-point-click"}}]}}
import Filters from './filters.vue'
import Orders from './orders.vue'
import Edit from './edit.vue'
import HostChart from '@/components/composition/HostChart.vue'
import { evalExpr } from '@es-plus/vue2'

const REFS = {"filters":"filtersRef","orders":"ordersRef","edit":"editRef","chart":"chartRef"}
const DIALOG_TITLES = {"edit":"编辑订单"}
const COMPONENT_IDS = ["chart"]
const MULTI_TABLE = false
const WIRES = [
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
]

export default {
  name: 'ComposedPage',
  components: { Filters, Orders, Edit, HostChart },
  data() {
    return { activeTab: "orders" }
  },
  methods: {
    __guard(wire, ctx) {
      if (wire.guard === undefined) return true
      try { return !!evalExpr(wire.guard, ctx) } catch (e) { return false }
    },
    __dispatch(node, channel, ctx) {
      for (let i = 0; i < WIRES.length; i++) {
        const w = WIRES[i]
        if (w.from.node !== node || w.from.channel !== channel) continue
        if (channel === 'row-action') { if (!w.when || w.when.rowAction !== ctx.key) continue } else if (w.when) continue
        if (!this.__guard(w, { action: channel, node: node, row: ctx.row, payload: ctx.payload })) continue
        if (w.to.page) {
          if (channel === 'row-action') this.$emit(w.to.event, MULTI_TABLE ? Object.assign({ table: node }, ctx.payload) : ctx.payload)
          else if (channel === 'onSuccess') this.$emit(w.to.event, { id: node, data: ctx.payload })
          else if (COMPONENT_IDS.indexOf(node) >= 0) this.$emit(w.to.event, { id: node, data: ctx.payload })
          else if (channel === 'reset') this.$emit(w.to.event)
          else this.$emit(w.to.event, ctx.payload)
          return
        }
        const handle = this.$refs[REFS[w.to.node]]
        if (Object.prototype.hasOwnProperty.call(DIALOG_TITLES, w.to.node) && w.to.channel === 'open') {
          if (handle && typeof handle.open === 'function') {
            const row = ctx.row !== undefined ? ctx.row : ctx.payload
            handle.open(DIALOG_TITLES[w.to.node], row, (data) => this.__dispatch(w.to.node, 'onSuccess', { row: data, payload: data }))
          }
          return
        }
        let arg
        if (channel === 'row-action') {
          if (w.to.model) {
            const row = ctx.row || {}
            arg = {}
            const keys = Object.keys(w.to.model)
            for (let k = 0; k < keys.length; k++) arg[keys[k]] = row[w.to.model[keys[k]].slice(5)]
          } else arg = ctx.row
        } else if (channel === 'onSuccess') arg = undefined
        else if (channel === 'reset') arg = ''
        else arg = ctx.payload
        if (!handle || typeof handle[w.to.channel] !== 'function') return
        if (arg === undefined) handle[w.to.channel]()
        else handle[w.to.channel](arg)
        return
      }
    },
    onRowAction(id, payload) { this.__dispatch(id, 'row-action', { key: payload && payload.key, row: payload && payload.row, payload: payload }) },
    onQuery(id, model) { this.__dispatch(id, 'query', { payload: model }) },
    onSubmit(id, model) { this.__dispatch(id, 'submit', { payload: model }) },
    onReset(id) { this.__dispatch(id, 'reset', { payload: undefined }) },
    onComponentEmit(id, channel, payload) { this.__dispatch(id, channel, { payload: payload }) },
    refresh(model) { const h = this.$refs[REFS["orders"]]; return h && typeof h.refresh === 'function' ? h.refresh(model) : undefined },
    reload(model) { const h = this.$refs[REFS["orders"]]; return h && typeof h.reload === 'function' ? h.reload(model) : undefined },
    open(id, options) {
      const opts = options || {}
      const handle = this.$refs[REFS[id]]
      if (!handle || !Object.prototype.hasOwnProperty.call(DIALOG_TITLES, id)) return false
      const onSuccess = (data) => {
        this.__dispatch(id, 'onSuccess', { row: data, payload: data })
        if (opts.onSuccess) opts.onSuccess(data)
      }
      if (typeof handle.open === 'function') handle.open(opts.title || DIALOG_TITLES[id], opts.row || {}, onSuccess)
      return true
    },
  }
}
</script>

<template>
  <div class="es-composed-page" data-layout="tabs">
    <div class="es-tabs-nav" role="tablist">
      <button type="button" role="tab" :class="{ 'is-active': activeTab === 'orders' }" @click="activeTab = 'orders'">orders</button>
      <button type="button" role="tab" :class="{ 'is-active': activeTab === 'insight' }" @click="activeTab = 'insight'">insight</button>
    </div>
    <div v-show="activeTab === 'orders'" class="es-region es-tab-panel" data-region="orders" role="tabpanel">
      <slot name="header" />
      <Filters ref="filtersRef" @query="onQuery('filters', $event)" @submit="onSubmit('filters', $event)" @reset="onReset('filters')" />
      <Orders ref="ordersRef" @row-action="onRowAction('orders', $event)" />
      <Edit ref="editRef" />
    </div>
    <div v-show="activeTab === 'insight'" class="es-region es-tab-panel" data-region="insight" role="tabpanel">
      <HostChart ref="chartRef" @point-click="onComponentEmit('chart', 'point-click', $event)" />
    </div>
  </div>
</template>