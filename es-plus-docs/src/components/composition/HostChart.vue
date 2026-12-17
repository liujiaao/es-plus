<template>
  <section class="host-chart" data-testid="host-chart" aria-label="按状态分布的原生 SVG 图表">
    <header class="host-chart__head">
      <div>
        <h3 class="host-chart__title">订单状态分布</h3>
        <p class="host-chart__sub">
          原生 <code>&lt;svg&gt;</code> · 不经 es-plus；数据经全局 <code>httpRequest</code> 从本地 mock 聚合
        </p>
      </div>
      <span class="host-chart__meta" data-testid="host-chart-refresh-count">已刷新 {{ refreshCount }} 次</span>
    </header>

    <p v-if="error" class="host-chart__error" role="alert">{{ error }}</p>
    <svg v-else class="host-chart__svg" viewBox="0 0 320 180" role="img" aria-label="各状态订单数与金额">
      <g v-for="(bar, i) in bars" :key="bar.status">
        <rect
          :x="24 + i * 100"
          :y="140 - bar.height"
          width="56"
          :height="bar.height"
          rx="4"
          class="host-chart__bar"
          :class="'host-chart__bar--' + bar.status"
          role="button"
          tabindex="0"
          :aria-label="`${bar.label}：${bar.count} 单，金额 ${bar.amount} 元；点击派发 point-click`"
          :data-testid="'host-chart-bar-' + bar.status"
          @click="pick(bar)"
          @keydown.enter.prevent="pick(bar)"
          @keydown.space.prevent="pick(bar)"
        />
        <text :x="52 + i * 100" :y="158" text-anchor="middle" class="host-chart__label">{{ bar.label }}</text>
        <text :x="52 + i * 100" :y="132 - bar.height" text-anchor="middle" class="host-chart__value">
          {{ bar.count }} 单
        </text>
      </g>
      <line x1="10" y1="140" x2="310" y2="140" class="host-chart__axis" />
    </svg>

    <p class="host-chart__hint">
      点击柱子 → <code>emit('point-click', { status, label, count, amount })</code> →
      生成页/手写页把它接到页面事件 <code>chart-point-click</code>；表格行「刷新图表」→
      <code>chart.refresh()</code>（manifest.exposes 声明，wire 目标）。
    </p>
  </section>
</template>

<script setup lang="ts">
/**
 * HostChart —— 演示「自定义组件节点」的不透明宿主组件（composition@4 `kind:'component'`）。
 *
 * 契约只有 manifest 里声明的两条通道：
 *   - exposes: ['refresh']  —— 页面经模板 ref 调用（wire 目标）；重新拉取并聚合；
 *   - emits: ['point-click'] —— 柱子点击时派发；生成页绑到
 *     `page.componentHandlers['chart']['point-click']`，手写页绑同一个 handler。
 *
 * 它不 import 任何 es-plus 组件；只借全局 `httpRequest` 取数。manifest 之外没有隐藏通道：
 * 生成器不读它的源码/状态，只认 manifest。
 */
import { computed, onMounted, ref } from 'vue'
import { httpRequest } from '@es-plus/core'
import type { OpsOrder, OpsStatus } from './mock-ops'

const emit = defineEmits<{ (e: 'point-click', payload: { status: OpsStatus; label: string; count: number; amount: number }): void }>()

const STATUS_META: Array<{ status: OpsStatus; label: string }> = [
  { status: 'pending', label: '待处理' },
  { status: 'processing', label: '处理中' },
  { status: 'done', label: '已完成' },
]

const rows = ref<OpsOrder[]>([])
const refreshCount = ref(0)
const error = ref('')

async function load() {
  error.value = ''
  try {
    const res = (await httpRequest({
      url: '/api/demo/ops-orders',
      method: 'GET',
      formParams: { pageIndex: 1, pageSize: 100 },
    })) as { data?: OpsOrder[] }
    rows.value = res?.data ?? []
    refreshCount.value += 1
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err)
  }
}

const bars = computed(() => {
  const sums = STATUS_META.map((m) => {
    const matched = rows.value.filter((r) => r.status === m.status)
    return {
      ...m,
      count: matched.length,
      amount: matched.reduce((acc, r) => acc + Number(r.amount || 0), 0),
    }
  })
  const max = Math.max(1, ...sums.map((s) => s.count))
  return sums.map((s) => ({ ...s, height: Math.round((s.count / max) * 88) }))
})

function pick(bar: { status: OpsStatus; label: string; count: number; amount: number }) {
  emit('point-click', { status: bar.status, label: bar.label, count: bar.count, amount: bar.amount })
}

onMounted(() => void load())

defineExpose({ refresh: load })
</script>

<style scoped>
.host-chart {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}
.host-chart__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--es-space-3);
  flex-wrap: wrap;
}
.host-chart__title {
  margin: 0;
  font-size: var(--es-text-md);
  color: var(--es-text-primary);
}
.host-chart__sub {
  margin: var(--es-space-1) 0 0;
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
  line-height: 1.7;
}
.host-chart__meta {
  font-size: var(--es-text-xs);
  color: var(--es-info-text);
  background: var(--es-info-tint);
  border-radius: var(--es-radius-full);
  padding: var(--es-space-1) var(--es-space-3);
  white-space: nowrap;
}
.host-chart__svg {
  display: block;
  width: 100%;
  max-width: 560px;
  height: auto;
  margin: var(--es-space-3) auto var(--es-space-2);
}
.host-chart__bar {
  cursor: pointer;
  transition: opacity var(--es-duration-fast) var(--es-ease);
}
.host-chart__bar:hover,
.host-chart__bar:focus-visible {
  opacity: 0.78;
  outline: none;
}
.host-chart__bar--pending {
  fill: var(--es-warning);
}
.host-chart__bar--processing {
  fill: var(--es-brand-primary);
}
.host-chart__bar--done {
  fill: var(--es-success);
}
.host-chart__label {
  fill: var(--es-text-secondary);
  font-size: var(--es-text-xs);
}
.host-chart__value {
  fill: var(--es-text-primary);
  font-size: var(--es-text-xs);
  font-weight: 600;
}
.host-chart__axis {
  stroke: var(--es-border);
  stroke-width: 1;
}
.host-chart__hint {
  margin: var(--es-space-2) 0 0;
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.host-chart__error {
  margin: var(--es-space-3) 0;
  color: var(--es-danger-text);
  font-size: var(--es-text-sm);
}
</style>
