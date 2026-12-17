<template>
  <section class="comp-lab" data-testid="comp-run">
    <div class="comp-lab__bar">
      <div v-if="mode === 'both'" class="comp-lab__modes" role="tablist" aria-label="运行方式">
        <button
          type="button"
          role="tab"
          class="comp-lab__mode"
          :class="{ 'is-active': activeMode === 'generated' }"
          :aria-selected="activeMode === 'generated'"
          data-testid="comp-mode-generated"
          @click="switchMode('generated')"
        >生成页 Page.vue</button>
        <button
          type="button"
          role="tab"
          class="comp-lab__mode"
          :class="{ 'is-active': activeMode === 'handwritten' }"
          :aria-selected="activeMode === 'handwritten'"
          data-testid="comp-mode-handwritten"
          @click="switchMode('handwritten')"
        >手写 useComposition</button>
      </div>
      <div class="comp-lab__actions">
        <span class="comp-lab__event">
          页面事件：<code data-testid="comp-last-event">{{ lastEvent || '（尚未触发）' }}</code>
        </span>
        <button type="button" class="comp-lab__reset" data-testid="comp-reset" @click="reset">重置演示数据</button>
      </div>
    </div>

    <div class="comp-lab__meta">
      <p class="comp-lab__note">
        本地内存 mock 后端，<strong>不连真实网络</strong>；请求由宿主在挂载期注入全局 <code>httpRequest</code>
        （与真实项目入口同一条接法），离开页面恢复原值。{{ activeMode === 'generated'
          ? '当前是 generate_composition 产出的 Page.vue：原字节落盘、import 即运行，宿主只填 #header 并接收页面事件。'
          : '当前是手写等价页：同一批片段 + HostChart，布局与 wires 手写，useComposition({debug:true}) 负责接线与调试三视图。' }}
      </p>
      <ol class="comp-lab__steps" data-testid="comp-run-steps">
        <li>查询「云启」→ 表格变 2 行；重置回 6 行</li>
        <li>待处理行「编辑」→ 改客户 → 保存 → 表格刷新显示新值</li>
        <li>非待处理行「编辑」→ 被 guard 拦截：不弹窗、无 PUT（手写页 debug 里可见 <code>blocked: guard</code>）</li>
        <li>切「insight」点柱子 → 页面事件 <code>chart-point-click</code>；切回行「刷新图表」→ 图表刷新次数 +1</li>
      </ol>
    </div>

    <div class="comp-lab__stage" data-testid="comp-run-stage">
      <OrderOpsGenerated
        v-if="activeMode === 'generated'"
        :key="`gen-${resetKey}`"
        @observe="onObserve"
        @event="onGeneratedEvent"
      >
        <template #header><OrderOpsHeader /></template>
      </OrderOpsGenerated>
      <OrderOpsHandwritten
        v-else
        :key="`hand-${resetKey}`"
        @debug="onHandDebug"
        @event="onHandEvent"
      >
        <template #header><OrderOpsHeader /></template>
      </OrderOpsHandwritten>
    </div>

    <CompositionDebugPanel
      :source="panel.source"
      :resolution="panel.resolution"
      :wiring="panel.wiring"
      :dispatches="panel.dispatches"
      :note="panel.note"
    />
  </section>
</template>

<script setup lang="ts">
/**
 * 运行区：生成页 / 手写页 + 调试面板。
 *
 * 两个页面都真实挂载、各自创建独立内存后端（切换时重建，状态互不串）；全局 httpRequest 由宿主设置并
 * 在卸载时恢复。调试面板的来源随模式切换，文案明确区分「构建期同源快照 + 宿主观测」与「运行时 debug」。
 */
import { computed, ref } from 'vue'
import artifacts from './generated/artifacts.json'
import OrderOpsGenerated from './OrderOpsGenerated.vue'
import OrderOpsHandwritten from './OrderOpsHandwritten.vue'
import OrderOpsHeader from './OrderOpsHeader.vue'
import CompositionDebugPanel from './CompositionDebugPanel.vue'

type RunMode = 'generated' | 'handwritten'
type DispatchRow = { kind: string; from: string; to: string; blocked?: string }
type DebugSnapshot = { resolution: unknown; wiring: unknown; dispatches: DispatchRow[] }

const props = withDefaults(defineProps<{ mode?: 'both' | 'handwritten' }>(), { mode: 'both' })

const activeMode = ref<RunMode>(props.mode === 'handwritten' ? 'handwritten' : 'generated')
const resetKey = ref(0)
const observed = ref<DispatchRow[]>([])
const handDebug = ref<DebugSnapshot | null>(null)
const lastEvent = ref('')

const panel = computed(() => {
  if (activeMode.value === 'generated') {
    return {
      source: 'generated' as const,
      resolution: (artifacts as any).runtimeDebug.resolution,
      wiring: (artifacts as any).runtimeDebug.wiring,
      dispatches: observed.value,
      note: '生成页自身未开 debug：resolution / wiring 由同一运行时 useComposition({debug:true}) 在同一份 wires 上构建期算出；dispatches 为宿主观测（mock 后端请求 + 页面事件），不是运行时内部日志。',
    }
  }
  const dbg = handDebug.value
  return {
    source: 'handwritten' as const,
    resolution: dbg?.resolution ?? null,
    wiring: dbg?.wiring ?? null,
    dispatches: dbg?.dispatches ?? [],
    note: '三视图全部来自手写页真实的 useComposition({debug:true})：resolution / wiring / dispatches；guard 拦截记为 blocked: guard 且不调用目标。',
  }
})

function describeEvent(event: string, payload: unknown): string {
  const data = payload && typeof payload === 'object' && 'data' in (payload as Record<string, unknown>)
    ? (payload as Record<string, unknown>).data
    : payload
  return `${event} ${JSON.stringify(data)}`
}

function onObserve(entry: { kind: 'http' | 'event'; from: string; to: string }) {
  observed.value.push(entry)
  if (observed.value.length > 80) observed.value.shift()
}

function onGeneratedEvent(payload: { event: string; payload: unknown }) {
  lastEvent.value = describeEvent(payload.event, payload.payload)
}

function onHandEvent(payload: { event: string; payload: unknown }) {
  lastEvent.value = describeEvent(payload.event, payload.payload)
}

function onHandDebug(snapshot: DebugSnapshot) {
  handDebug.value = snapshot
}

function switchMode(mode: RunMode) {
  if (activeMode.value === mode) return
  activeMode.value = mode
  observed.value = []
  handDebug.value = null
  lastEvent.value = ''
}

function reset() {
  resetKey.value += 1
  observed.value = []
  handDebug.value = null
  lastEvent.value = ''
}
</script>

<style scoped>
.comp-lab {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}
.comp-lab__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--es-space-3);
  flex-wrap: wrap;
}
.comp-lab__modes {
  display: inline-flex;
  gap: var(--es-space-1);
  padding: var(--es-space-1);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-full);
  background: var(--es-bg-subtle);
}
.comp-lab__mode {
  appearance: none;
  border: 0;
  border-radius: var(--es-radius-full);
  background: transparent;
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-sm);
  cursor: pointer;
}
.comp-lab__mode.is-active {
  background: var(--es-info-tint);
  color: var(--es-info-text);
  font-weight: 600;
}
.comp-lab__actions {
  display: flex;
  align-items: center;
  gap: var(--es-space-3);
  flex-wrap: wrap;
}
.comp-lab__event {
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}
.comp-lab__event code {
  color: var(--es-text-primary);
  max-width: 48ch;
  display: inline-block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
.comp-lab__reset {
  appearance: none;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  cursor: pointer;
}
.comp-lab__reset:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
}
.comp-lab__meta {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
}
.comp-lab__note {
  margin: 0;
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.comp-lab__steps {
  margin: 0;
  padding-left: var(--es-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--es-space-1);
  font-size: var(--es-text-xs);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.comp-lab__stage {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  min-height: 160px;
}
</style>
