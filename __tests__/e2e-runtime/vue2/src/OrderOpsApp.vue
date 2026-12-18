<template>
  <div class="order-ops-app" data-testid="vue2-order-ops-app">
    <header class="order-ops-app__head">
      <h1>Vue 2.7 生成组合页 · OrderOps 真挂载</h1>
      <p class="order-ops-app__sub">
        Vue {{ vueVersion }} · Element UI · <code>@es-plus/vue2</code> dist · 生成页来自真实
        <code>generate_composition</code>（composition@4 / target=vue2 / typescript:false）
      </p>
      <p class="order-ops-app__meta">
        产物指纹 <code data-testid="generated-fingerprint">{{ manifest.fingerprint }}</code> ·
        已注册组件 <code data-testid="registered-components">{{ manifest.components.join(', ') }}</code>
      </p>
    </header>

    <section class="host-panel" data-testid="host-panel" aria-label="宿主观测面板">
      <div class="host-panel__grid">
        <div class="host-panel__item">
          <span class="host-panel__label">页面事件</span>
          <code data-testid="page-events">{{ pageEventsText }}</code>
        </div>
        <div class="host-panel__item">
          <span class="host-panel__label">chart-point-click 计数</span>
          <strong data-testid="chart-point-click-count">{{ chartPointClickCount }}</strong>
        </div>
        <div class="host-panel__item">
          <span class="host-panel__label">最近事件 payload</span>
          <code data-testid="last-payload">{{ payloadText }}</code>
        </div>
        <div class="host-panel__item">
          <span class="host-panel__label">请求数（GET / PUT）</span>
          <strong data-testid="request-count">{{ counts.list + counts.update }}</strong>
          <span class="host-panel__hint">GET {{ counts.list }} · PUT {{ counts.update }}</span>
        </div>
        <div class="host-panel__item">
          <span class="host-panel__label">请求栈深度</span>
          <strong data-testid="stack-depth">{{ stackDepth }}</strong>
          <span class="host-panel__hint">基线回落 {{ counts.fallback }} 次</span>
        </div>
        <div class="host-panel__item">
          <span class="host-panel__label">全局 httpRequest 探测</span>
          <code data-testid="probe-result">{{ probeResult || '（尚未探测）' }}</code>
        </div>
      </div>

      <div class="host-panel__actions">
        <button type="button" data-testid="unmount-page" :disabled="!showPage" @click="unmountPage">
          卸载生成页（出栈 mock）
        </button>
        <button type="button" data-testid="remount-page" :disabled="showPage" @click="remountPage">
          重新挂载生成页
        </button>
        <button type="button" data-testid="probe-http" @click="probeHttp">
          探测全局 httpRequest
        </button>
      </div>

      <ol class="host-panel__requests" data-testid="request-log">
        <li v-for="(line, i) in requestLog" :key="i" class="host-panel__request">{{ line }}</li>
      </ol>
      <p v-if="!requestLog.length" class="host-panel__empty">尚无请求</p>
    </section>

    <order-ops-host
      v-if="showPage"
      @chart-point-click="onChartPoint"
      @save="onSave"
    />
    <p v-else class="order-ops-app__unmounted" data-testid="page-unmounted">
      生成页已卸载：mock 出栈，全局 httpRequest 回落到基线（可点「探测全局 httpRequest」验证）。
    </p>
  </div>
</template>

<script>
/**
 * Vue 2.7 生成组合页 e2e 的宿主应用。
 *
 * 只做宿主该做的事：
 *   - 挂载真实生成页（`OrderOpsHost` → `generated-composition/Page.vue`）；
 *   - 接住页面事件（`chart-point-click` / `save`）并显示计数与最近 payload；
 *   - 观测请求栈/请求日志（由 `order-ops-backend.ts` 维护），并验证卸载后全局
 *     `httpRequest` 真的恢复；
 *   - 提供「卸载 / 重新挂载」按钮，让请求栈恢复可被真实断言。
 */
import Vue from 'vue'
import host from './order-ops-backend'
import OrderOpsHost from './OrderOpsHost.vue'
import manifest from './generated-composition/manifest.json'

export default {
  name: 'OrderOpsApp',
  components: { OrderOpsHost },
  data() {
    return {
      vueVersion: Vue.version,
      manifest,
      showPage: true,
      pageEvents: [],
      lastPayload: null,
      requestLog: [],
      stackDepth: 0,
      counts: { list: 0, update: 0, fallback: 0 },
      probeResult: '',
      unsubscribe: null,
    }
  },
  computed: {
    pageEventsText() {
      return this.pageEvents.length ? this.pageEvents.join(',') : '（无）'
    },
    chartPointClickCount() {
      return this.pageEvents.filter((e) => e === 'chart-point-click').length
    },
    payloadText() {
      return this.lastPayload ? JSON.stringify(this.lastPayload) : '（无）'
    },
  },
  created() {
    this.unsubscribe = host.subscribe(() => this.sync())
    this.sync()
  },
  beforeDestroy() {
    if (this.unsubscribe) this.unsubscribe()
    this.unsubscribe = null
  },
  methods: {
    sync() {
      const s = host.state
      this.requestLog = s.requests.map((e) => `${e.method} ${e.url}${e.query ? `?${e.query}` : ''}`)
      this.stackDepth = s.stackDepth
      this.counts = { list: s.listCalls, update: s.updateCalls, fallback: s.fallbackCalls }
    },
    onChartPoint(payload) {
      this.pageEvents.push('chart-point-click')
      this.lastPayload = payload
    },
    onSave(payload) {
      this.pageEvents.push('save')
      this.lastPayload = payload
    },
    unmountPage() {
      this.showPage = false
      this.$nextTick(() => this.sync())
    },
    remountPage() {
      this.showPage = true
    },
    async probeHttp() {
      const result = await host.probe()
      this.probeResult = JSON.stringify(result)
      this.sync()
    },
  },
}
</script>

<style scoped>
.order-ops-app {
  max-width: 1180px;
  margin: 0 auto;
  padding: 16px;
  font-family: -apple-system, 'Segoe UI', 'Microsoft YaHei', sans-serif;
  color: #303133;
}
.order-ops-app__head h1 {
  margin: 0 0 6px;
  font-size: 18px;
}
.order-ops-app__sub,
.order-ops-app__meta {
  margin: 0 0 4px;
  font-size: 12px;
  color: #606266;
  line-height: 1.7;
}
.order-ops-app__meta code {
  color: #409eff;
}
.host-panel {
  margin: 12px 0;
  padding: 12px;
  border: 1px solid #dcdfe6;
  border-radius: 6px;
  background: #fff;
}
.host-panel__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px 16px;
}
.host-panel__item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
}
.host-panel__label {
  color: #909399;
}
.host-panel__item code,
.host-panel__item strong {
  color: #303133;
  font-size: 12px;
  word-break: break-all;
}
.host-panel__hint {
  color: #909399;
}
.host-panel__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0 8px;
}
.host-panel__actions button {
  padding: 5px 12px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  background: #fff;
  color: #606266;
  font-size: 12px;
  cursor: pointer;
}
.host-panel__actions button:disabled {
  color: #c0c4cc;
  cursor: not-allowed;
}
.host-panel__requests {
  margin: 8px 0 0;
  padding-left: 18px;
  font-size: 12px;
  color: #606266;
  line-height: 1.8;
  max-height: 120px;
  overflow: auto;
}
.host-panel__empty {
  margin: 8px 0 0;
  font-size: 12px;
  color: #909399;
}
.order-ops-app__unmounted {
  margin: 12px 0;
  padding: 12px;
  border: 1px dashed #dcdfe6;
  border-radius: 6px;
  font-size: 12px;
  color: #909399;
}
</style>
