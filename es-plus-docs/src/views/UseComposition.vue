<template>
  <div class="uc" data-testid="use-composition-page">
    <header class="uc-hero">
      <span class="uc-badge">手写组合页 · useComposition</span>
      <h1>不用生成器：模板 refs + useComposition，布局归你</h1>
      <p class="uc-lead">
        同一个「运营工作台 · OrderOps」场景，这一次<strong>不经过 <code>generate_composition</code></strong>：
        页面模板、tabs 布局、页头位、显式 wires 都是手写的；查询表单 / 订单表 / 编辑弹窗三个片段与
        <code>HostChart</code> 由模板 ref 交给 <code>useComposition</code>，接线（查询 → 刷新、行编辑 → 弹窗、
        弹窗成功 → 刷新）按 <code>ARTIFACT_RUNTIME</code> 契约派生，跨组件 <code>ref.value?.xxx()</code> 一行不写。
      </p>
      <p class="uc-hero-note">
        运行时只负责接线：<code>useComposition({ nodes, wires?, emit, debug })</code> 返回
        <code>rowActionHandlers</code> / <code>componentHandlers</code> / <code>onQuery</code> /
        <code>onReset</code> / <code>expose</code>；布局、样式、页面事件消费仍是宿主的事。
        另：手写侧不接收生成器节点形状（<code>kind / importFrom / layout / @slot</code> 是生成器词汇）。
      </p>
      <div class="uc-cta">
        <router-link class="uc-btn uc-btn--primary" to="/advanced/use-composition#run">运行示例</router-link>
        <router-link class="uc-btn" to="/advanced/use-composition#code">看模板与接线</router-link>
        <router-link class="uc-btn" to="/demos/composition">回完整工作台（生成页对照）</router-link>
        <router-link class="uc-btn uc-btn--ghost" to="/guide/composition">读组合指南</router-link>
      </div>
    </header>

    <section id="run" class="uc-section">
      <div class="uc-head">
        <span class="uc-step">01</span>
        <h2>运行：真实挂载的手写组合页 + debug 三视图</h2>
      </div>
      <p class="uc-p">
        本地内存 mock 后端（<strong>不连真实网络</strong>）由宿主在挂载期注入全局 <code>httpRequest</code>；离开时恢复。
        试试：查询「云启」→ 2 行；点非待处理行「编辑」→ 被 guard 拦截（调试面板 <code>dispatches</code> 出现
        <code>blocked: guard</code>）；点待处理行「编辑」→ 保存 → 表格刷新；切「insight」点柱子 → 页面事件
        <code>chart-point-click</code>；行「刷新图表」→ <code>chart.refresh()</code>。
      </p>
      <CompositionLab mode="handwritten" />
      <p class="uc-note">
        调试三视图（<code>resolution</code> / <code>wiring</code> / <code>dispatches</code>）全部来自真实
        <code>useComposition({ debug: true })</code>；<code>blocked: guard</code> 表示 guard 求值为假、目标未被调用。
        生成页的对照（同一个场景、同一批片段）在
        <router-link to="/demos/composition#run">/demos/composition#run</router-link>。
      </p>
    </section>

    <section id="code" class="uc-section">
      <div class="uc-head">
        <span class="uc-step">02</span>
        <h2>模板与接线：4 个 ref、一次 useComposition</h2>
      </div>
      <div class="uc-grid">
        <article class="uc-card">
          <h3>模板关键段 <span class="uc-muted">（来自真实文件）</span></h3>
          <pre class="uc-pre" data-testid="uc-hand-template">{{ handTemplate }}</pre>
        </article>
        <article class="uc-card">
          <h3>运行时接线</h3>
          <ul class="uc-list">
            <li><strong>四个 ref</strong>：<code>filtersRef</code> / <code>ordersRef</code> / <code>editRef</code> / <code>chartRef</code>，分别对应 <code>artifact: 'form' | 'table' | 'dialog-component' | 'component'</code>。</li>
            <li><strong>派生</strong>：不写 <code>filters.query / reset → orders.reload</code> 与 <code>edit.onSuccess → orders.refresh</code>，运行时按 <code>ARTIFACT_RUNTIME</code> 从 master 表派生。</li>
            <li><strong>显式 wires</strong>：guard（仅 <code>row.status === 'pending'</code> 可编辑）、<code>row-action#sync-chart → chart.refresh</code>、<code>chart.point-click → 页面事件 chart-point-click</code>。</li>
            <li><strong>模板绑定</strong>：<code>@query="onQuery"</code> / <code>@reset="onReset"</code>、<code>@row-action="onRowAction"</code>、<code>@point-click="onChartPointClick"</code>；它们只调用 <code>page.*</code> 并同步 debug 快照。</li>
            <li><strong>emit</strong>：页面事件由宿主 <code>emit</code> 回调接收；不传 <code>emit</code> 且接线会产生页面事件时 setup 期直接报错。</li>
            <li><strong>debug:true</strong>：返回的 <code>page.debug</code> 含 <code>resolution</code> / <code>wiring</code> / <code>dispatches</code> / <code>clear()</code>；关闭时返回形状不变、零开销。</li>
          </ul>
          <p class="uc-note">
            最小形状：<code>useComposition({ nodes: { filters: { artifact: 'form', ref: filtersRef }, orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit', 'sync-chart'] }, edit: { artifact: 'dialog-component', ref: editRef, title: '编辑订单' }, chart: { artifact: 'component', ref: chartRef, manifest: { exposes: ['refresh'], emits: ['point-click'] } } }, wires: [...], emit, debug: true })</code>
          </p>
        </article>
      </div>

      <div class="uc-subtabs" role="tablist" aria-label="手写源码">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          class="uc-subtab"
          :class="{ 'is-active': tab === t.key }"
          :aria-selected="tab === t.key"
          :data-testid="`uc-tab-${t.key}`"
          @click="tab = t.key"
        >{{ t.label }}</button>
      </div>
      <CodePanel :code="active.code" :label="active.path" lang="vue" :download-name="active.path" :testid="`uc-${tab}`" />
    </section>

    <section class="uc-section">
      <div class="uc-head">
        <span class="uc-step">03</span>
        <h2>什么时候手写、什么时候用生成器</h2>
      </div>
      <div class="uc-grid">
        <article class="uc-card uc-card--ok">
          <h3>手写 useComposition 适合</h3>
          <ul class="uc-list">
            <li>页面壳/布局已经很明确，想自己控制模板与样式，只想省掉跨组件接线胶水。</li>
            <li>需要把查询表单、表格、弹窗、自己的组件按任意视觉结构组合（本页 tabs 只是其中一种）。</li>
            <li>希望运行时行为可调试：<code>debug:true</code> 看解析 / 路由表 / 每次派发与 guard 拦截。</li>
          </ul>
        </article>
        <article class="uc-card uc-card--warn">
          <h3>生成器（generate_composition）适合</h3>
          <ul class="uc-list">
            <li>希望从一份意图表（节点 + layout + wires）直接得到可审、可回放的 <code>Page.vue</code> 与信封/宿主块。</li>
            <li>需要 <code>read_page</code> 回放、<code>verify_artifact</code>、handoff/claim/eject 等可验证交付链（组合目前到 plan 回放 + verify；handoff 仅整页 CRUD）。</li>
            <li>对照与完整故事链：<router-link to="/demos/composition">/demos/composition</router-link>。</li>
          </ul>
        </article>
      </div>
      <p class="uc-note">
        两者共用同一批片段组件与同一个 <code>useComposition</code> 运行时；生成器只是把「节点表 + 布局 + wires」
        编译成手写页会写的那段模板与接线。运行时版本见
        <router-link to="/demos/composition">/demos/composition</router-link>，概念与 API 见
        <router-link to="/guide/composition">/guide/composition</router-link>，配方见
        <router-link to="/guide/recipes">/guide/recipes</router-link>。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * /advanced/use-composition —— 手写组合页独立入口。
 *
 * 运行区复用 `CompositionLab mode="handwritten"`（真实手写页 + 真实 debug 三视图）；
 * 代码 tabs 直接 `?raw` 展示真实源文件（OrderOpsHandwritten.vue / HostChart.vue / mock-ops.ts），不复制粘贴第二份。
 * 完整对照（生成 Page.vue vs 手写页、意图表、改与接管、边界）见 /demos/composition。
 */
import { computed, ref } from 'vue'
import CompositionLab from '@/components/composition/CompositionLab.vue'
import CodePanel from '@/components/composition/CodePanel.vue'
import handwrittenSource from '@/components/composition/OrderOpsHandwritten.vue?raw'
import chartSource from '@/components/composition/HostChart.vue?raw'
import mockSource from '@/components/composition/mock-ops.ts?raw'

const tabs = [
  { key: 'page', label: 'OrderOpsHandwritten.vue', path: 'OrderOpsHandwritten.vue', code: handwrittenSource },
  { key: 'chart', label: 'HostChart.vue', path: 'HostChart.vue', code: chartSource },
  { key: 'mock', label: 'mock-ops.ts', path: 'mock-ops.ts', code: mockSource },
]
const tab = ref('page')
const active = computed(() => tabs.find((t) => t.key === tab.value) ?? tabs[0])

/** 模板关键段：从真实手写页源码截取（不是另写的示例）。 */
const handTemplate = computed(() => {
  const m = /<template>([\s\S]*?)<\/template>/.exec(handwrittenSource)
  return m ? `<template>${m[1]}</template>` : ''
})

// 逐页 title / description：单一来源在 utils/page-meta.ts（check:page-meta 静态核对）。
import { usePageMeta } from '@/utils/page-meta'

usePageMeta('advanced-use-composition')
</script>

<style scoped>
.uc {
  max-width: 1240px;
  margin: 0 auto;
  padding: var(--es-space-2) var(--es-space-5) var(--es-space-7);
  color: var(--es-text-primary);
}
.uc-hero {
  padding: var(--es-space-4) 0 var(--es-space-5);
  border-bottom: 1px solid var(--es-border);
}
.uc-badge {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  font-size: var(--es-text-xs);
  font-weight: 600;
  color: var(--es-info-text);
  background: var(--es-info-tint);
}
.uc-hero h1 {
  margin: var(--es-space-2) 0 var(--es-space-3);
  font-size: var(--es-text-3xl);
  line-height: 1.35;
}
.uc-lead {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-md);
  line-height: 1.9;
  color: var(--es-text-regular);
}
.uc-hero-note {
  margin: 0 0 var(--es-space-4);
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.uc-cta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
}
.uc-btn {
  display: inline-flex;
  align-items: center;
  padding: var(--es-space-2) var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  text-decoration: none;
}
.uc-btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
}
.uc-btn--primary {
  background: var(--es-info-tint);
  border-color: var(--es-brand-primary);
  color: var(--es-info-text);
  font-weight: 600;
}
.uc-btn--ghost {
  background: transparent;
  border-style: dashed;
}
.uc-section {
  padding: var(--es-space-6) 0 var(--es-space-2);
  border-bottom: 1px solid var(--es-border);
  scroll-margin-top: 88px;
}
.uc-section:last-of-type {
  border-bottom: 0;
}
.uc-head {
  display: flex;
  align-items: baseline;
  gap: var(--es-space-3);
  margin-bottom: var(--es-space-3);
}
.uc-step {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-sm);
  font-weight: 700;
  color: var(--es-info-text);
}
.uc-head h2 {
  margin: 0;
  font-size: var(--es-text-2xl);
  line-height: 1.4;
}
.uc-p {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-base);
  line-height: 1.9;
  color: var(--es-text-regular);
}
.uc-note {
  margin: var(--es-space-3) 0 0;
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-secondary);
}
.uc-muted {
  color: var(--es-text-tertiary);
  font-weight: 400;
  font-size: var(--es-text-xs);
}
.uc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: var(--es-space-4);
  margin: var(--es-space-3) 0 var(--es-space-4);
}
.uc-card {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  min-width: 0;
}
.uc-card--ok {
  border-left: 3px solid var(--es-success);
}
.uc-card--warn {
  border-left: 3px solid var(--es-warning);
}
.uc-card h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-md);
  line-height: 1.5;
}
.uc-list {
  margin: 0;
  padding-left: var(--es-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-regular);
}
.uc-pre {
  margin: 0;
  padding: var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-code-bg);
  color: var(--es-text-primary);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  line-height: 1.7;
  overflow: auto;
  max-height: 420px;
  white-space: pre;
}
.uc-subtabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-1);
  margin: var(--es-space-2) 0 var(--es-space-3);
}
.uc-subtab {
  appearance: none;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  cursor: pointer;
}
.uc-subtab.is-active {
  color: var(--es-info-text);
  border-color: var(--es-brand-primary);
  background: var(--es-info-tint);
  font-weight: 600;
}
@media (max-width: 640px) {
  .uc-hero h1 {
    font-size: var(--es-text-2xl);
  }
  .uc-head h2 {
    font-size: var(--es-text-xl);
  }
}
</style>
