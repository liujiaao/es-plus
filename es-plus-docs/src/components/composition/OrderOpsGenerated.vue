<template>
  <div class="ops-generated" data-testid="comp-generated-page">
    <!--
      真实生成的 Page.vue（由 scripts/gen-composition-demo.mjs 用 generate_composition 产出，原字节落盘）。
      宿主在这里只做三件「真实项目入口也会做」的事：
        1. 注入全局 httpRequest（本地 mock，不连真实网络）；
        2. 接收页面事件（chart-point-click / save）；
        3. 通过 #header 填 slot 节点要求的内容（slot 不参与 wires）。
      不改生成页一行。
    -->
    <Page ref="pageRef" @chart-point-click="onChartPointClick" @save="onSave">
      <template #header>
        <slot name="header"><OrderOpsHeader /></slot>
      </template>
    </Page>
  </div>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { configureEsPlus } from '@es-plus/vue3'
import { getGlobalConfig } from '@es-plus/core'
import Page from './generated/Page.vue'
import OrderOpsHeader from './OrderOpsHeader.vue'
import { createOpsBackend, formatRequest, installMockRequest } from './mock-ops'

const emit = defineEmits<{
  (e: 'observe', entry: { kind: 'http' | 'event'; from: string; to: string }): void
  (e: 'event', payload: { event: string; payload: unknown }): void
}>()

const pageRef = ref(null)

const backend = createOpsBackend({
  delay: 90,
  onRequest: (entry) => emit('observe', { kind: 'http', from: 'host', to: formatRequest(entry) }),
})

// setup 期同步写入全局配置：子组件 Page 的挂载请求（表格/图表）会立刻读到它。
// 离开时恢复站点原来的 httpRequest（与 AiCaseHost 同一套纪律，避免泄漏到别的页）。
// 切换「生成页 ↔ 手写页」时新旧宿主交替挂载：只有「当前全局配置仍是自己」才恢复，
// 否则会把刚挂上的新宿主配置覆盖回站点 demo 请求。
const myRequest = (params: Record<string, any>) => backend.httpRequest(params)
// 请求栈：与手写页/其它演示组件嵌套挂载时按任意顺序卸载都不会把已卸载的 mock 泄漏给别的页面
const restoreRequest = installMockRequest(
  myRequest,
  () => getGlobalConfig().httpRequest,
  (fn) => configureEsPlus({ httpRequest: fn }),
)
onUnmounted(restoreRequest)

function onChartPointClick(payload: unknown) {
  emit('observe', { kind: 'event', from: 'page', to: `chart-point-click ${JSON.stringify(payload)}` })
  emit('event', { event: 'chart-point-click', payload })
}

function onSave(payload: unknown) {
  // 生成器按表单节点派生的 save 事件：当前 buttons:'query' 没有提交按钮，所以它声明了但不会被触发。
  emit('observe', { kind: 'event', from: 'page', to: `save ${JSON.stringify(payload)}` })
  emit('event', { event: 'save', payload })
}
</script>

<style scoped>
.ops-generated {
  min-width: 0;
}

/*
 * 生成页只带结构（.es-tabs-nav / .es-region / .es-tab-panel），不带样式 —— 视觉由宿主决定。
 * 这里给 tabs 补上站点的 tab 外观，并让 region 内的区块有间距；不改生成物字节。
 */
.ops-generated :deep(.es-tabs-nav) {
  display: flex;
  gap: var(--es-space-1);
  border-bottom: 1px solid var(--es-border);
  margin-bottom: var(--es-space-3);
}
.ops-generated :deep(.es-tabs-nav button) {
  appearance: none;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  padding: var(--es-space-2) var(--es-space-4);
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
  cursor: pointer;
}
.ops-generated :deep(.es-tabs-nav button.is-active) {
  color: var(--es-brand-strong);
  border-bottom-color: var(--es-brand-strong);
  font-weight: 600;
}
.ops-generated :deep(.es-region) {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}
</style>
