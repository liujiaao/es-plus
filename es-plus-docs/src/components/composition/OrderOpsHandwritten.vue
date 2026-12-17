<template>
  <div class="ops-hand" data-testid="comp-handwritten-page" data-layout="tabs">
    <!--
      手写等价页：布局（tabs / 页头位 / 两个 region）和接线（wires）都是手写的；
      片段与 HostChart 与生成页是同一批文件；接线由 useComposition 运行时执行。
    -->
    <div class="ops-hand__tabs" role="tablist" aria-label="订单 / 看板">
      <button
        type="button"
        role="tab"
        class="ops-hand__tab"
        :class="{ 'is-active': handTab === 'orders' }"
        :aria-selected="handTab === 'orders'"
        data-testid="hand-tab-orders"
        @click="handTab = 'orders'"
      >orders</button>
      <button
        type="button"
        role="tab"
        class="ops-hand__tab"
        :class="{ 'is-active': handTab === 'insight' }"
        :aria-selected="handTab === 'insight'"
        data-testid="hand-tab-insight"
        @click="handTab = 'insight'"
      >insight</button>
    </div>

    <div v-show="handTab === 'orders'" class="ops-hand__region" data-region="orders" role="tabpanel">
      <slot name="header"><OrderOpsHeader /></slot>
      <Filters ref="filtersRef" @query="onQuery" @submit="onSubmit" @reset="onReset" />
      <Orders ref="ordersRef" @row-action="onRowAction" />
      <Edit ref="editRef" />
    </div>

    <div v-show="handTab === 'insight'" class="ops-hand__region" data-region="insight" role="tabpanel">
      <HostChart ref="chartRef" @point-click="onChartPointClick" />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 手写等价页（OrderOps）—— 与生成页同场景、同片段、同运行时，但页面壳是人写的：
 *
 *   - 4 个模板 ref + 1 个 `useComposition({ nodes, wires, emit, debug: true })`；
 *   - 布局（tabs / header slot / 两个 region）由模板决定，运行时**不管布局**；
 *   - 生成器词汇（kind:'component' / slot / layout / importFrom）不进运行时：
 *     运行时只认 `{ artifact, ref, role, rowActions, manifest }` 与 wires；
 *   - 接线与生成页逐条相同：filters.query/reset → orders.reload、edit.onSuccess → orders.refresh、
 *     orders.row-action#edit → edit.open（guard 仅 pending）、orders.row-action#sync-chart →
 *     chart.refresh、chart.point-click → 页面事件 chart-point-click；
 *   - debug:true 的 `page.debug` 给出 resolution / wiring / dispatches 三视图；guard 拦截记为
 *     `blocked: 'guard'` 且不调用目标（生成页没开 debug，所以由这一页提供运行时内部派发证据）。
 */
import { onMounted, onUnmounted, ref } from 'vue'
import { configureEsPlus, useComposition } from '@es-plus/vue3'
import { getGlobalConfig } from '@es-plus/core'
import Filters from './generated/filters.vue'
import Orders from './generated/orders.vue'
import Edit from './generated/edit.vue'
import HostChart from './HostChart.vue'
import OrderOpsHeader from './OrderOpsHeader.vue'
import { createOpsBackend, formatRequest } from './mock-ops'

type DebugSnapshot = {
  resolution: unknown
  wiring: unknown
  dispatches: Array<{ kind: string; from: string; to: string; blocked?: 'guard' }>
}

const emit = defineEmits<{
  (e: 'debug', snapshot: DebugSnapshot): void
  (e: 'event', payload: { event: string; payload: unknown }): void
}>()

const handTab = ref<'orders' | 'insight'>('orders')
const filtersRef = ref(null)
const ordersRef = ref(null)
const editRef = ref(null)
const chartRef = ref(null)

const backend = createOpsBackend({
  delay: 90,
  // 写请求成功后运行时还会派发 dialog-success；刷新请求发生在它之后，借这次请求把快照同步出来。
  onRequest: () => {
    setTimeout(syncDebug, 0)
  },
})
const prevRequest = getGlobalConfig().httpRequest
const myRequest = (params: Record<string, any>) => backend.httpRequest(params)
configureEsPlus({ httpRequest: myRequest })

const page = useComposition({
  behavior: 'data-wiring',
  nodes: {
    filters: { artifact: 'form', ref: filtersRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit', 'sync-chart'] },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑订单' },
    chart: { artifact: 'component', ref: chartRef, manifest: { exposes: ['refresh'], emits: ['point-click'] } },
  },
  wires: [
    // guard：只有待处理行可打开编辑弹窗；非待处理行被拦截（debug 里 blocked:'guard'）。
    {
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'edit', channel: 'open' },
      when: { rowAction: 'edit' },
      guard: { '==': [{ var: 'row.status' }, 'pending'] },
    },
    // 行按钮「刷新图表」→ 组件 expose 的 refresh（wire 目标来自 manifest.exposes）。
    {
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'chart', channel: 'refresh' },
      when: { rowAction: 'sync-chart' },
    },
    // 组件 emit → 页面事件（由宿主 emit 接收，payload 形如 { id, data }）。
    { from: { node: 'chart', channel: 'point-click' }, to: { page: 'emit', event: 'chart-point-click' } },
  ],
  emit: (event, payload) => {
    emit('event', { event, payload })
    syncDebug()
  },
  debug: true,
})

function syncDebug() {
  const snap = page.debug
  if (!snap) return
  emit('debug', {
    resolution: JSON.parse(JSON.stringify(snap.resolution)),
    wiring: JSON.parse(JSON.stringify(snap.wiring)),
    dispatches: snap.dispatches.map((d) => ({ ...d })),
  })
}

function bump<T extends (...args: any[]) => unknown>(fn: T) {
  return (...args: Parameters<T>) => {
    fn(...args)
    syncDebug()
  }
}

const onQuery = bump((model: Record<string, unknown>) => page.onQuery?.(model))
const onSubmit = bump((model: Record<string, unknown>) => page.onSubmit?.(model))
const onReset = bump(() => page.onReset?.())
const onRowAction = bump((payload: { key: string; row?: Record<string, unknown> }) => {
  page.rowActionHandlers['orders']?.(payload)
})
const onChartPointClick = bump((payload: unknown) => {
  page.componentHandlers['chart']?.['point-click']?.(payload)
})

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  syncDebug()
  // debug.dispatches 是运行时内部的普通数组（非 Vue 响应式）；为了在弹窗成功等异步派发后也能刷新面板，
  // 宿主每 200ms 比对一次快照（仅展示用；运行时本身不轮询）。
  timer = setInterval(syncDebug, 200)
})
onUnmounted(() => {
  if (timer) clearInterval(timer)
  // 与生成页宿主同一纪律：只有「当前全局配置仍是自己」才恢复，避免覆盖刚挂载的新宿主。
  if (getGlobalConfig().httpRequest === myRequest) configureEsPlus({ httpRequest: prevRequest })
})

// 让宿主（以及 e2e 调试）能拿到运行时对象；不参与模板渲染。
defineExpose({ page, backend })
</script>

<style scoped>
.ops-hand {
  min-width: 0;
}
.ops-hand__tabs {
  display: flex;
  gap: var(--es-space-1);
  border-bottom: 1px solid var(--es-border);
  margin-bottom: var(--es-space-3);
}
.ops-hand__tab {
  appearance: none;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  padding: var(--es-space-2) var(--es-space-4);
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
  cursor: pointer;
}
.ops-hand__tab.is-active {
  color: var(--es-brand-primary);
  border-bottom-color: var(--es-brand-primary);
  font-weight: 600;
}
.ops-hand__region {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}
</style>
