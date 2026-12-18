<template>
  <section class="host-chart" data-testid="host-chart" aria-label="订单状态分布（宿主组件 HostChart）">
    <header class="host-chart__head">
      <div class="host-chart__intro">
        <h3 class="host-chart__title">订单状态分布</h3>
        <p class="host-chart__sub">
          原生 <code>&lt;svg&gt;</code> · 不经 es-plus；数据经全局 <code>httpRequest</code> 从本地 mock 聚合
        </p>
      </div>
      <span class="host-chart__meta" data-testid="chart-refresh-count">refresh 计数：{{ refreshes }}</span>
    </header>

    <p v-if="error" class="host-chart__error" role="alert">{{ error }}</p>
    <svg
      v-else
      class="host-chart__svg"
      viewBox="0 0 320 180"
      role="img"
      aria-label="各状态订单数与金额柱状图"
    >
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
          :data-testid="'chart-bar-' + bar.status"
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
      点柱子或「emit point-click」→ <code>emit('point-click', { status, label, count, amount })</code> →
      生成页把它接到页面事件 <code>chart-point-click</code>；行按钮「刷新图表」→ <code>chart.refresh()</code>
      （<code>manifest.exposes</code> 声明、wire 目标）。本组件由宿主提供，生成器不读它的源码，只认 manifest。
    </p>

    <div class="host-chart__actions">
      <button type="button" class="host-chart__btn" data-testid="chart-emit" @click="emitPoint">
        emit point-click
      </button>
      <button type="button" class="host-chart__btn host-chart__btn--ghost" data-testid="chart-refresh-button" @click="refresh">
        手动调用 refresh()
      </button>
    </div>
  </section>
</template>

<script>
/**
 * HostChart —— 组合页里「自定义组件节点」的不透明宿主组件（composition@4 `kind:'component'`）。
 *
 * 这是 es-eui 的 Options API 版本（Vue 2.6 可运行，无 setup / composition-api 依赖），与主站 /
 * es-pc 的 HostChart 同一份通道契约（manifest.exposes: ['refresh']、emits: ['point-click']）：
 *   - refresh()   —— 页面经模板 ref 调用（页面的 wire 目标）；重新经全局 httpRequest 取数并聚合，
 *                    refresh 计数 +1；
 *   - point-click —— 点柱子 / 点「emit point-click」时派发；生成页的 `onComponentEmit('chart',
 *                    'point-click', $event)` 再把它变成页面事件 `chart-point-click`。
 *
 * 它不 import 任何 es-plus 组件；只 import 全局 `httpRequest`（读 getGlobalConfig() 里宿主
 * 注入的 mock）。`refresh()` 与挂载时首次取数都走同一个全局入口，因此宿主的请求栈对它同样生效。
 */
import { httpRequest } from '@es-plus/vue2'
import { OPS_STATUS_META } from './mock-ops'

export default {
  name: 'HostChart',
  data() {
    return {
      rows: [],
      refreshes: 0,
      error: ''
    }
  },
  computed: {
    bars() {
      const sums = OPS_STATUS_META.map((meta) => {
        const matched = this.rows.filter((r) => r.status === meta.status)
        return {
          ...meta,
          count: matched.length,
          amount: matched.reduce((acc, r) => acc + Number(r.amount || 0), 0)
        }
      })
      const max = Math.max(1, ...sums.map((s) => s.count))
      return sums.map((s) => ({ ...s, height: Math.round((s.count / max) * 88) }))
    }
  },
  mounted() {
    this.load()
  },
  methods: {
    async load() {
      this.error = ''
      try {
        const res = await httpRequest({
          url: '/api/demo/ops-orders',
          method: 'GET',
          formParams: { pageIndex: 1, pageSize: 100 }
        })
        this.rows = (res && res.data) || []
      } catch (err) {
        this.error = err instanceof Error ? err.message : String(err)
      }
    },
    /**
     * wire 目标：`orders row-action sync-chart → chart.refresh`。
     * 生成页会传当前行进来（`handle.refresh(arg)`），这里忽略参数并重新聚合。
     */
    async refresh() {
      this.refreshes += 1
      await this.load()
      return this.refreshes
    },
    emitPoint() {
      const pending = this.bars.find((b) => b.status === 'pending') || {
        status: 'pending',
        label: '待处理',
        count: 0,
        amount: 0
      }
      this.pick(pending)
    },
    pick(bar) {
      this.$emit('point-click', {
        status: bar.status,
        label: bar.label,
        count: bar.count,
        amount: bar.amount
      })
    }
  }
}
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
.host-chart__intro {
  min-width: 0;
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
  transition: opacity var(--es-duration-base) var(--es-ease);
}
.host-chart__bar:hover,
.host-chart__bar:focus-visible {
  opacity: 0.78;
  outline: 2px solid var(--es-brand-primary);
  outline-offset: 2px;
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
.host-chart__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-3);
}
.host-chart__btn {
  appearance: none;
  border: 1px solid var(--es-brand-primary);
  border-radius: var(--es-radius-sm);
  background: var(--es-info-tint);
  color: var(--es-info-text);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  font-weight: 600;
  cursor: pointer;
}
.host-chart__btn:hover {
  border-color: var(--es-brand-strong);
  color: var(--es-brand-strong);
}
.host-chart__btn--ghost {
  background: var(--es-bg);
  border-color: var(--es-border);
  color: var(--es-text-regular);
  font-weight: 500;
}
</style>
