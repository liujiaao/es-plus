<template>
  <section class="host-chart" data-testid="host-chart" aria-label="订单状态分布（宿主组件）">
    <header class="host-chart__head">
      <div>
        <h3 class="host-chart__title">订单状态分布</h3>
        <p class="host-chart__sub">
          原生 SVG · 不经 es-plus；由生成页经 <code>ref</code> 调用 <code>refresh()</code>、经
          <code>point-click</code> 派发事件
        </p>
      </div>
      <span class="host-chart__meta" data-testid="chart-refreshes">refreshes: {{ refreshes }}</span>
    </header>

    <div class="host-chart__bars">
      <div v-for="bar in bars" :key="bar.status" class="host-chart__bar">
        <span class="host-chart__bar-label">{{ bar.label }}</span>
        <span class="host-chart__bar-count">{{ bar.count }} 单</span>
      </div>
    </div>

    <button type="button" class="host-chart__emit" data-testid="chart-emit" @click="emitPoint">
      emit point-click
    </button>

    <p class="host-chart__hint">
      行按钮「刷新图表」→ 生成页 <code>__dispatch</code> → <code>chart.refresh()</code>（计数 +1）；
      点上面按钮 → <code>emit('point-click', …)</code> → 生成页派发页面事件
      <code>chart-point-click</code> → 宿主观测面板计数。
    </p>
  </section>
</template>

<script>
/**
 * HostChart —— 演示「自定义组件节点」的不透明宿主组件（composition@4 `kind:'component'`）。
 *
 * 契约只有 manifest 里声明的两条通道（与 demo 场景一致）：
 *   - exposes: ['refresh']  —— 页面经 `$refs.chartRef.refresh()` 调用；
 *   - emits: ['point-click'] —— `$emit('point-click', payload)`，生成页把它接到页面事件
 *     `chart-point-click`。
 *
 * 该组件不 import 任何 es-plus 组件；生成器不读它的源码/状态，只认 manifest。
 * 这里刻意不发起任何 HTTP 请求：本 fixture 的初始 GET 只来自生成表格，便于断言计数。
 */
export default {
  name: 'HostChart',
  data() {
    return {
      refreshes: 0,
      // 静态分布仅作可视化；数据聚合不在本 fixture 的断言范围内。
      bars: [
        { status: 'pending', label: '待处理', count: 2 },
        { status: 'processing', label: '处理中', count: 2 },
        { status: 'done', label: '已完成', count: 2 },
      ],
    }
  },
  methods: {
    refresh() {
      this.refreshes += 1
      return this.refreshes
    },
    emitPoint() {
      this.$emit('point-click', { status: 'pending', label: '待处理', count: 2, amount: 32600 })
    },
  },
}
</script>

<style scoped>
.host-chart {
  padding: 12px 16px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #fff;
}
.host-chart__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.host-chart__title {
  margin: 0;
  font-size: 14px;
  color: #303133;
}
.host-chart__sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: #909399;
}
.host-chart__meta {
  font-size: 12px;
  color: #409eff;
  background: #ecf5ff;
  border-radius: 10px;
  padding: 2px 10px;
  white-space: nowrap;
}
.host-chart__bars {
  display: flex;
  gap: 12px;
  margin: 12px 0;
}
.host-chart__bar {
  flex: 1;
  display: flex;
  justify-content: space-between;
  padding: 8px 10px;
  background: #f5f7fa;
  border-radius: 4px;
  font-size: 12px;
  color: #606266;
}
.host-chart__bar-count {
  color: #303133;
  font-weight: 600;
}
.host-chart__emit {
  padding: 6px 12px;
  border: 1px solid #409eff;
  border-radius: 4px;
  background: #fff;
  color: #409eff;
  cursor: pointer;
}
.host-chart__hint {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.7;
  color: #909399;
}
</style>
