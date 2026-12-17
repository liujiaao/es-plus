<template>
  <div class="pc-comp" data-testid="demos-composition-pc">
    <header class="pc-hero">
      <div class="pc-badges">
        <span class="pc-badge">自由组合 · composition@4</span>
        <span class="pc-badge pc-badge--muted">target=antdv</span>
        <span class="pc-badge pc-badge--muted">真实生成 Page.vue</span>
        <span class="pc-badge pc-badge--muted">本地 mock 后端</span>
      </div>
      <h1>同一份 OrderOps 意图，在 Ant Design Vue 端真实运行</h1>
      <p class="pc-lead">
        这是主站 <a href="https://main.esplus-ai.com/#/demos/composition" target="_blank" rel="noopener">/demos/composition</a>
        的 <strong>AntDV 端对应页</strong>：同一份意图表（5 个节点 / tabs 布局 / 3 条显式 wire / 同一条 guard）经真实
        <code>generate_composition({ target: 'antdv' })</code> 生成，<strong>Page.vue 与三个片段原字节落盘</strong>，
        在本站 import 即运行。下面运行区里的交互都是真的：查询→刷新、待处理行编辑→弹窗→保存→刷新、
        非待处理行被 guard 拦截、图表 emit→页面事件、行「刷新图表」→ <code>chart.refresh()</code>、slot 页头。
      </p>
      <p class="pc-note">
        antdv 产物与主站 vue3 产物的差异只在渲染端：页面从 <code>@es-plus/adapter-antdv</code> 导入
        <code>useComposition</code>、片段用 Ant Design Vue 组件；wires / guard / 节点表逐字相同
        （脚本会断言两端的 <code>wires</code> 相等）。视觉与组件行为由 Ant Design Vue 决定 —— 不是「三端一致界面」。
      </p>
      <div class="pc-cta">
        <router-link class="pc-btn pc-btn--primary" to="/demos/composition#run">运行工作台</router-link>
        <router-link class="pc-btn" to="/demos/composition#artifacts">看生成物</router-link>
        <a class="pc-btn" href="https://main.esplus-ai.com/#/demos/composition" target="_blank" rel="noopener">主站对照（Element Plus）</a>
        <router-link class="pc-btn pc-btn--ghost" to="/fragment-dashboard">片段拼装</router-link>
        <router-link class="pc-btn pc-btn--ghost" to="/ai-gallery/composition">组合画廊</router-link>
        <a class="pc-btn pc-btn--ghost" href="https://main.esplus-ai.com/#/guide/composition" target="_blank" rel="noopener">组合指南</a>
      </div>
    </header>

    <!-- 运行区 -->
    <section id="run" class="pc-section">
      <div class="pc-head">
        <span class="pc-step">01</span>
        <h2>运行区：真实挂载的 antdv 生成页</h2>
      </div>
      <p class="pc-p">
        本地内存 mock 后端（<strong>不连真实网络</strong>）由宿主在挂载期注入全局 <code>httpRequest</code>，离开恢复；
        <code>#header</code> 填生成页的 slot 节点；页面事件 <code>chart-point-click</code> 由宿主接收。
      </p>
      <div class="pc-bar">
        <span class="pc-event">页面事件：<code data-testid="comp-last-event">{{ lastEvent || '（尚未触发）' }}</code></span>
        <button type="button" class="pc-reset" data-testid="comp-reset" @click="reset">重置演示数据</button>
      </div>
      <p class="pc-hint">
        试试：查询「云启」→ 表格 2 行；重置回 6 行；点非待处理行「编辑」→ 无弹窗（guard 拦截）；
        点待处理行「编辑」→ 改客户 → 确定 → 表格刷新；切「insight」点柱子 → 页面事件；
        行「刷新图表」→ 图表刷新次数 +1。
      </p>
      <div class="pc-stage" data-testid="comp-run-stage">
        <OrderOpsGenerated :key="resetKey" @observe="onObserve" @event="onEvent">
          <template #header><OrderOpsHeader /></template>
        </OrderOpsGenerated>
      </div>
      <CompositionDebugPanel
        source="generated"
        :resolution="data.runtimeDebug.resolution"
        :wiring="data.runtimeDebug.wiring"
        :dispatches="observed"
        note="生成页自身未开 debug：resolution / wiring 由同一运行时 useComposition({debug:true}) 在同一份 wires 上构建期算出；dispatches 为宿主观测（mock 后端请求 + 页面事件）。运行时内部 dispatches（含 guard blocked）见主站手写页。"
      />
      <p class="pc-note">
        与主站对照：主站同一页还有「手写 useComposition」等价页（同片段 + 同 <code>HostChart</code>，手写布局/wires，真实 debug 三视图）。
        本页跑的是生成式；两份产物使用同一份意图表，wires 相同、指纹不同（target 参与内容身份）。
      </p>
    </section>

    <!-- 意图与生成物 -->
    <section id="artifacts" class="pc-section">
      <div class="pc-head">
        <span class="pc-step">02</span>
        <h2>意图与生成物：同一份 plan，antdv 真实产物</h2>
      </div>
      <p class="pc-p">
        意图表与主站逐字相同（见主站 <a href="https://main.esplus-ai.com/#/demos/composition#intent" target="_blank" rel="noopener">意图表</a>）。
        本页落盘：<code>es-pc/src/components/composition/generated/</code>（Page.vue、filters/orders/edit.vue、artifacts.json）
        与 <code>docs/demos/composition/generated-antdv/</code>、<code>targets/antdv/</code>（envelope / host / verify）。
      </p>

      <div class="pc-tabs" role="tablist" aria-label="生成物">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          class="pc-tab"
          :class="{ 'is-active': tab === t.key }"
          :aria-selected="tab === t.key"
          :data-testid="`comp-artifact-tab-${t.key}`"
          @click="tab = t.key"
        >{{ t.label }}<span class="pc-tab__note">{{ t.note }}</span></button>
      </div>

      <div class="pc-panel" data-testid="comp-artifact-panel">
        <div v-if="tab === 'page'" data-testid="comp-artifact-panel-page">
          <p class="pc-p pc-p--tight">
            <code>generated/Page.vue</code>（<code>generate_composition</code> 产出，antdv 端）：从
            <code>@es-plus/adapter-antdv</code> 导入 <code>useComposition</code>，内嵌节点表与最终 wires。
          </p>
          <CodePanel :code="pageSource" label="generated/Page.vue（antdv）" lang="vue" download-name="Page.vue" testid="comp-page" />
        </div>
        <div v-else-if="tab === 'fragments'" data-testid="comp-artifact-panel-fragments">
          <p class="pc-p pc-p--tight">
            三个片段（<code>emitSceneArtifact</code> 原字节；与主站 vue3 片段仅渲染端包名 / 组件差异）：
          </p>
          <div class="pc-subtabs">
            <button
              v-for="f in fragmentTabs"
              :key="f.key"
              type="button"
              class="pc-subtab"
              :class="{ 'is-active': fragTab === f.key }"
              :data-testid="`comp-frag-tab-${f.key}`"
              @click="fragTab = f.key"
            >{{ f.label }}</button>
          </div>
          <CodePanel :code="activeFragment.code" :label="activeFragment.path" lang="vue" :download-name="activeFragment.path" testid="comp-frag" />
        </div>
        <div v-else-if="tab === 'envelope'" data-testid="comp-artifact-panel-envelope">
          <p class="pc-p pc-p--tight">
            <code>es-plus.composition@4</code> 信封（antdv）：指纹
            <code>{{ data.envelope.fingerprint }}</code>；<code>wires</code> 与 vue3 端逐字相同。
          </p>
          <CodePanel :code="envelopeText" label="targets/antdv/envelope.json" lang="json" download-name="envelope.antdv.json" testid="comp-envelope" />
        </div>
        <div v-else-if="tab === 'host'" data-testid="comp-artifact-panel-host">
          <p class="pc-p pc-p--tight">
            <code>esplus.host@1</code> 宿主块（antdv）：<code>runtime.target = antdv</code>、<code>runtime.mode = composition</code>。
          </p>
          <CodePanel :code="hostText" label="targets/antdv/host.json" lang="json" download-name="host.antdv.json" testid="comp-host" />
        </div>
        <div v-else-if="tab === 'verify'" data-testid="comp-artifact-panel-verify">
          <p class="pc-p pc-p--tight">
            <code>verify_artifact</code>（<code>target: 'antdv'</code>、<code>mode: 'composition'</code>；实际落盘文件名）：
            <span class="pc-ok" data-testid="comp-verify-passed">passed: {{ data.verify.passed }}</span>（{{ data.verify.checks.length }} 项）。
            它只判文件形状 / 路径 / 结构，<strong>不证明业务正确</strong>。
          </p>
          <CodePanel :code="verifyText" label="targets/antdv/verify.json" lang="json" download-name="verify.antdv.json" testid="comp-verify" />
        </div>
        <div v-else-if="tab === 'warnings'" data-testid="comp-artifact-panel-warnings">
          <ul class="pc-list pc-list--warn" data-testid="comp-warnings">
            <li v-for="(w, i) in data.warnings" :key="i">{{ w }}</li>
          </ul>
          <p class="pc-note">
            与主站相同的两条真实提示：<code>mode=component</code> 弹窗需宿主全局装配 es-plus；<code>buttons:'query'</code>
            时派生出的 <code>submit → 页面事件 save</code> 是不可达分支（form 的 buttons 只有 none/query/submit）。
          </p>
        </div>
      </div>
    </section>

    <!-- 边界 -->
    <section id="boundaries" class="pc-section">
      <div class="pc-head">
        <span class="pc-step">03</span>
        <h2>三端与边界（如实）</h2>
      </div>
      <div class="pc-grid">
        <article class="pc-card">
          <h3>同 plan 三端产物</h3>
          <div class="pc-table-wrap">
            <table class="pc-table" data-testid="comp-compat-table">
              <thead><tr><th>target</th><th>产物</th><th>SFC 编译</th><th>运行</th></tr></thead>
              <tbody>
                <tr v-for="t in data.compat.targets" :key="t.target">
                  <td><code>{{ t.target }}</code></td>
                  <td><code>{{ (t.files || []).join(', ') }}</code></td>
                  <td :class="t.compiled ? 'pc-ok' : 'pc-bad'">{{ t.compiled ? '✓' : '✗' }}</td>
                  <td>{{ t.target === 'vue3' ? '主站' : t.target === 'antdv' ? 'es-pc（本页）' : '未运行' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="pc-note">
            <strong>es-pc（本页）</strong>：antdv 生成页真实运行；本地内存 mock 由宿主注入，不连真实网络。
            <strong>es-eui（Vue 2.6）</strong>：当前不能原样运行（<span class="pc-bad">not-runnable-as-is</span>）——
            es-eui 为 <code>vue {{ data.compat.esEui.vue }}</code> + <code>@vue/composition-api</code>，
            <code>vue</code> 不导出 <code>defineComponent/ref</code>，生成的 vue2 片段按 Vue 2.7 形状从 <code>'vue'</code> 导入；
            手写 <code>useComposition</code> 也不会解包 composition-api 的 ref（无 <code>__v_isRef</code>，实测 refresh 调用 0 次）。
            详见主站边界的实测表与 <a href="https://main.esplus-ai.com/#/guide/vue2" target="_blank" rel="noopener">Vue 2 指南</a>。
          </p>
        </article>
        <article class="pc-card pc-card--warn">
          <h3>本页边界</h3>
          <ul class="pc-list">
            <li><strong>不是画布</strong>：layout 只有 <code>stack / grid / tabs</code>；本页用 <code>tabs</code>（orders / insight）。</li>
            <li><strong>不生成页面壳</strong>：Page.vue 是页面组件；路由 / 菜单 / 布局归宿主。本页路由由 es-pc 站点提供。</li>
            <li><strong>不生成 HTTP</strong>：组合只接线；mock 由宿主注入。<code>pageSize</code> 等请求参数来自片段与 mock 约定。</li>
            <li><strong>不声称三端一致界面</strong>：同 plan 可生成三端产物，组件与视觉随 UI 库；wires/guard 同一份。</li>
            <li><strong>handoff@1 只覆盖整页 CRUD</strong>：组合页 <code>esplus_claim / esplus_eject</code> 真实报 <code>no-handoff-meta</code>；组合接管 = read_page 取回 plan 后人工维护。</li>
            <li><strong>生成页无内置 debug</strong>：本页用「构建期同源快照 + 宿主观测」；真实运行时 dispatches 见主站手写页。</li>
          </ul>
          <p class="pc-note">
            与主站同一份生成物：主站三端与 Vue2 实测、意图表、手写等价页、改与接管（read_page → 改 guard → 重生成）
            见 <a href="https://main.esplus-ai.com/#/demos/composition" target="_blank" rel="noopener">/demos/composition</a>；
            手写组合入口见 <a href="https://main.esplus-ai.com/#/advanced/use-composition" target="_blank" rel="noopener">/advanced/use-composition</a>。
          </p>
        </article>
      </div>
    </section>

    <section id="next" class="pc-section">
      <div class="pc-head">
        <span class="pc-step">04</span>
        <h2>继续读</h2>
      </div>
      <div class="pc-links">
        <router-link class="pc-link" to="/fragment-dashboard">
          <strong>片段拼装 · 分析看板（AntDV）</strong>
          <span>三个生成片段 + 原生 SVG 图表 + 宿主手写编排；证明片段作为组件。</span>
        </router-link>
        <router-link class="pc-link" to="/ai-gallery/composition">
          <strong>组合画廊 · 事实检视（18 例）</strong>
          <span>CRUD 多面归并的组合事实与三端产物；不是 composition@4 布局组合。</span>
        </router-link>
        <router-link class="pc-link" to="/recipes">
          <strong>实战配方</strong>
          <span>可直接抄的组合 / 服务 / 补丁 / handoff 配方。</span>
        </router-link>
        <router-link class="pc-link" to="/advanced">
          <strong>高级联动</strong>
          <span>本站高级示例与 useComposition 原生写法。</span>
        </router-link>
      </div>
      <p class="pc-footer">
        生成物单源：<code>docs/demos/composition/</code>（含 <code>generated-antdv/</code> 与 <code>targets/antdv/</code>）→
        <code>es-pc/src/components/composition/generated/</code>（Page.vue / 三个片段 / artifacts.json）。
        重跑：<code>node scripts/gen-composition-demo.mjs</code>；校验：<code>node scripts/gen-composition-demo.mjs --check</code>。
        主站交互 e2e：<code>__tests__/e2e-runtime/tests/composition-demo.spec.ts</code>（ai-gallery-docs）。
      </p>
    </section>
  </div>
</template>

<script setup>
/**
 * es-pc 的自由组合工作台（/demos/composition，由站点路由注册）—— Ant Design Vue 端真实运行。
 *
 * 数据来源（不手抄生成物）：
 *   - 生成页与片段：`@/components/composition/generated/*.vue`（构建期由 generate_composition target=antdv 产出，原字节）；
 *   - 代码/JSON：`?raw` + `generated/artifacts.json`（构建脚本从真实 MCP 输出落盘）；
 *   - 运行区：`OrderOpsGenerated.vue`（宿主注入 mock、接页面事件、填 #header）。
 *
 * 与主站差异：仅渲染端（`@es-plus/adapter-antdv` + Ant Design Vue 组件）；同一份意图表、同一套 wires/guard。
 */
import { computed, ref } from 'vue'
import artifacts from '@/components/composition/generated/artifacts.json'
import OrderOpsGenerated from '@/components/composition/OrderOpsGenerated.vue'
import OrderOpsHeader from '@/components/composition/OrderOpsHeader.vue'
import CompositionDebugPanel from '@/components/composition/CompositionDebugPanel.vue'
import CodePanel from '@/components/composition/CodePanel.vue'
import pageSource from '@/components/composition/generated/Page.vue?raw'
import filtersSource from '@/components/composition/generated/filters.vue?raw'
import ordersSource from '@/components/composition/generated/orders.vue?raw'
import editSource from '@/components/composition/generated/edit.vue?raw'

const data = artifacts
const tab = ref('page')
const tabs = [
  { key: 'page', label: 'Page.vue', note: 'antdv 生成页' },
  { key: 'fragments', label: '片段', note: '3 个生成物' },
  { key: 'envelope', label: 'artifact@4 信封', note: '真实信封' },
  { key: 'host', label: 'host@1', note: '宿主块' },
  { key: 'verify', label: 'verify_artifact', note: 'antdv 校验' },
  { key: 'warnings', label: '生成提示', note: `${data.warnings.length} 条` },
]

const fragTab = ref('filters')
const fragmentTabs = [
  { key: 'filters', label: 'filters.vue · 查询表单', path: 'filters.vue', code: filtersSource },
  { key: 'orders', label: 'orders.vue · 订单表', path: 'orders.vue', code: ordersSource },
  { key: 'edit', label: 'edit.vue · 编辑弹窗', path: 'edit.vue', code: editSource },
]
const activeFragment = computed(() => fragmentTabs.find((f) => f.key === fragTab.value) ?? fragmentTabs[0])

const envelopeText = computed(() => JSON.stringify(data.envelope, null, 2))
const hostText = computed(() => JSON.stringify(data.host, null, 2))
const verifyText = computed(() => JSON.stringify(data.verify, null, 2))

// 运行区：记录生成页宿主可观测的请求 / 页面事件，供调试面板展示（生成页自身未开 debug）。
const resetKey = ref(0)
const observed = ref([])
const lastEvent = ref('')

function onObserve(entry) {
  observed.value.push(entry)
  if (observed.value.length > 80) observed.value.shift()
}

function onEvent({ event, payload }) {
  const body = payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload
  lastEvent.value = `${event} ${JSON.stringify(body)}`
}

function reset() {
  resetKey.value += 1
  observed.value = []
  lastEvent.value = ''
}
</script>

<style scoped>
.pc-comp {
  max-width: 1240px;
  margin: 0 auto;
  padding: var(--es-space-2) var(--es-space-5) var(--es-space-7);
  color: var(--es-text-primary);
}
.pc-hero {
  padding: var(--es-space-4) 0 var(--es-space-5);
  border-bottom: 1px solid var(--es-border);
}
.pc-badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-3);
}
.pc-badge {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  font-size: var(--es-text-xs);
  font-weight: 600;
  color: var(--es-info-text);
  background: var(--es-info-tint);
}
.pc-badge--muted {
  font-weight: 500;
  color: var(--es-text-secondary);
  background: var(--es-bg-subtle);
  border: 1px solid var(--es-border-light);
}
.pc-hero h1 {
  margin: var(--es-space-2) 0 var(--es-space-3);
  font-size: var(--es-text-3xl);
  line-height: 1.35;
}
.pc-lead {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-md);
  line-height: 1.9;
  color: var(--es-text-regular);
}
.pc-note {
  margin: var(--es-space-2) 0 0;
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-secondary);
}
.pc-cta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-4);
}
.pc-btn {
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
.pc-btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
}
.pc-btn--primary {
  background: var(--es-info-tint);
  border-color: var(--es-brand-primary);
  color: var(--es-info-text);
  font-weight: 600;
}
.pc-btn--ghost {
  background: transparent;
  border-style: dashed;
}
.pc-section {
  padding: var(--es-space-6) 0 var(--es-space-2);
  border-bottom: 1px solid var(--es-border);
  scroll-margin-top: 88px;
}
.pc-section:last-of-type {
  border-bottom: 0;
}
.pc-head {
  display: flex;
  align-items: baseline;
  gap: var(--es-space-3);
  margin-bottom: var(--es-space-3);
}
.pc-step {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-sm);
  font-weight: 700;
  color: var(--es-info-text);
}
.pc-head h2 {
  margin: 0;
  font-size: var(--es-text-2xl);
  line-height: 1.4;
}
.pc-p {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-base);
  line-height: 1.9;
  color: var(--es-text-regular);
}
.pc-p--tight {
  margin-bottom: var(--es-space-2);
}
.pc-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--es-space-3);
  flex-wrap: wrap;
  margin-bottom: var(--es-space-2);
}
.pc-event {
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}
.pc-event code {
  color: var(--es-text-primary);
  max-width: 60ch;
  display: inline-block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
.pc-reset {
  appearance: none;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  cursor: pointer;
}
.pc-reset:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
}
.pc-hint {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-xs);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.pc-stage {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  margin-bottom: var(--es-space-3);
  min-height: 160px;
}
.pc-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-1);
  margin: var(--es-space-3) 0 var(--es-space-2);
}
.pc-tab {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: var(--es-space-2);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-sm);
  cursor: pointer;
}
.pc-tab.is-active {
  border-color: var(--es-brand-primary);
  background: var(--es-info-tint);
  color: var(--es-info-text);
  font-weight: 600;
}
.pc-tab__note {
  font-size: var(--es-text-xs);
  font-weight: 400;
  color: var(--es-text-tertiary);
}
.pc-subtabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-1);
  margin: var(--es-space-2) 0 var(--es-space-3);
}
.pc-subtab {
  appearance: none;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  cursor: pointer;
}
.pc-subtab.is-active {
  color: var(--es-info-text);
  border-color: var(--es-brand-primary);
  background: var(--es-info-tint);
  font-weight: 600;
}
.pc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: var(--es-space-4);
  margin-top: var(--es-space-3);
}
.pc-card {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  min-width: 0;
}
.pc-card--warn {
  border-left: 3px solid var(--es-warning);
}
.pc-card h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-md);
  line-height: 1.5;
}
.pc-list {
  margin: 0;
  padding-left: var(--es-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-regular);
}
.pc-list--warn li {
  color: var(--es-text-regular);
}
.pc-table-wrap {
  overflow-x: auto;
  margin: var(--es-space-2) 0 var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
}
.pc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--es-text-xs);
  line-height: 1.7;
}
.pc-table th,
.pc-table td {
  text-align: left;
  padding: var(--es-space-2) var(--es-space-3);
  border-bottom: 1px solid var(--es-border-lighter);
  vertical-align: top;
  word-break: break-word;
}
.pc-table th {
  font-weight: 600;
  color: var(--es-text-secondary);
  background: var(--es-bg-subtle);
  white-space: nowrap;
}
.pc-table tr:last-child td {
  border-bottom: 0;
}
.pc-ok {
  color: var(--es-success-text);
  font-weight: 600;
}
.pc-bad {
  color: var(--es-danger-text);
  font-weight: 600;
}
.pc-links {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: var(--es-space-3);
}
.pc-link {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-1);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  text-decoration: none;
  color: var(--es-text-regular);
}
.pc-link:hover {
  border-color: var(--es-brand-primary);
}
.pc-link strong {
  font-size: var(--es-text-base);
  color: var(--es-text-primary);
}
.pc-link span {
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.pc-footer {
  margin: var(--es-space-4) 0 0;
  font-size: var(--es-text-xs);
  line-height: 1.9;
  color: var(--es-text-secondary);
}
@media (max-width: 640px) {
  .pc-hero h1 {
    font-size: var(--es-text-2xl);
  }
  .pc-head h2 {
    font-size: var(--es-text-xl);
  }
}
</style>
