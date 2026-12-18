<template>
  <div class="ai-comp-case" data-testid="ai-composition-case">
    <header class="acc-hero">
      <div class="acc-head">
        <span class="acc-badge">composition@4</span>
        <span class="acc-origin" :class="'origin-' + entry.origin" data-testid="acc-origin">{{ originLabel }}</span>
        <span class="acc-claim" data-testid="acc-claim">{{ claimText }}</span>
        <span class="acc-replay" data-testid="acc-replay">可机械重放（冻结 intent）</span>
      </div>
      <h1>{{ meta.title }}</h1>
      <p class="acc-lead">{{ meta.originNote }}</p>
      <p class="acc-boundary" data-testid="acc-non-ai">{{ meta.nonAiBoundary }}</p>
      <div class="acc-actions">
        <router-link v-if="runRoute" :to="runRoute" class="acc-btn acc-btn--primary" data-testid="acc-run-link">
          打开运行中的组合工作台 →
        </router-link>
        <router-link v-if="guideRoute" :to="guideRoute" class="acc-btn" data-testid="acc-guide-link">
          组合指南 →
        </router-link>
        <button type="button" class="acc-btn" data-testid="acc-download-plan" @click="downloadPlan">
          下载 intent（plan.json）
        </button>
        <button type="button" class="acc-btn" data-testid="acc-download-page" @click="downloadPage">
          下载 Page.vue
        </button>
        <button type="button" class="acc-btn" data-testid="acc-download-bundle" @click="downloadBundle">
          下载产物包
        </button>
      </div>
      <p v-if="runNote" class="acc-run-note" data-testid="acc-run-note">{{ runNote }}</p>
      <p v-if="meta.workbench" class="acc-run-note">
        运行页：<code>{{ meta.workbench.route }}</code>（{{ runRoute ? '本站' : '主站' }}）；e2e：
        <code>{{ meta.workbench.e2e }}</code>。画廊详情不复制运行宿主，只展示来源/取证/产物并指向运行页。
      </p>
    </header>

    <section class="acc-section">
      <h2>来源与取证</h2>
      <table class="acc-table" data-testid="acc-evidence">
        <tbody>
          <tr>
            <th>origin</th>
            <td><code>config</code> · 手写冻结 intent，非模型（0 次 LLM 调用）</td>
          </tr>
          <tr>
            <th>冻结输入</th>
            <td><code>{{ meta.provenance.intent }}</code>（与 <code>/demos/composition</code> 工作台同一份）</td>
          </tr>
          <tr>
            <th>生成器</th>
            <td><code>{{ meta.provenance.generator }}</code> · 真 handler，非手抄</td>
          </tr>
          <tr>
            <th>contract / 指纹</th>
            <td>
              <code>{{ meta.contract }}</code> / <code data-testid="acc-fingerprint">{{ meta.fingerprint }}</code>
            </td>
          </tr>
          <tr>
            <th>verify_artifact</th>
            <td data-testid="acc-verify">
              {{ meta.verify.passed ? '通过' : '未通过' }}（{{ meta.verify.checks }} 项，{{ meta.verify.contract }}）
            </td>
          </tr>
          <tr>
            <th>read_page 回放</th>
            <td data-testid="acc-read-page">
              {{ meta.readPageReplay.kind }} · 页面逐字节相同={{ meta.readPageReplay.pageIdentical }} ·
              指纹一致={{ meta.readPageReplay.fingerprintEqual }}（<code>{{ meta.readPageReplay.contract }}</code>）
            </td>
          </tr>
          <tr>
            <th>三端</th>
            <td data-testid="acc-compat">
              vue3 主站运行 · antdv es-pc 运行 · vue2 产物过 Vue 2.7 编译；es-eui
              {{ meta.compat.esEui.vue }} + composition-api {{ meta.compat.esEui.compositionApi }} →
              <code>{{ meta.compat.esEui.verdict }}</code>（Vue 2.6 不可直接运行）
            </td>
          </tr>
          <tr>
            <th>handoff</th>
            <td data-testid="acc-handoff">
              {{ meta.handoff.supported ? '支持' : '不支持' }}：esplus_claim / esplus_eject 真实返回
              no-handoff-meta（未伪造成功）
            </td>
          </tr>
          <tr>
            <th>e2e</th>
            <td>
              <code v-for="s in meta.e2e" :key="s" class="acc-inline-code">{{ s }}</code>
            </td>
          </tr>
        </tbody>
      </table>
      <p class="acc-evidence-paths">
        证据文件：
        <code v-for="(v, k) in meta.evidence" :key="k" class="acc-inline-code">{{ v }}</code>
      </p>
    </section>

    <section class="acc-section">
      <h2>组成（来自冻结 intent）</h2>
      <p class="acc-sub">
        <code>{{ plan.name }}</code> · behavior <code>{{ plan.behavior }}</code> · layout
        <code>{{ layoutType }}</code> · {{ plan.nodes.length }} 节点 · {{ plan.wires.length }} 条显式 wire
      </p>
      <ul class="acc-nodes">
        <li v-for="n in plan.nodes" :key="n.id">
          <code>{{ n.id }}</code>
          <span class="acc-kind">{{ n.kind || 'fragment' }}{{ n.scene ? ' · ' + n.scene : '' }}</span>
          <span v-if="n.role" class="acc-tag">role: {{ n.role }}</span>
          <span v-if="n.component" class="acc-tag">{{ n.component }} ← {{ n.importFrom }}</span>
          <span v-if="n.kind === 'slot'" class="acc-tag">slot: {{ n.slot }}</span>
        </li>
      </ul>
      <h3>接线（显式 wires；其余由运行时契约派生）</h3>
      <ul class="acc-wires">
        <li v-for="(w, i) in plan.wires" :key="i">
          <code>{{ wireText(w) }}</code>
          <span v-if="w.guard" class="acc-tag">guard: {{ JSON.stringify(w.guard) }}</span>
        </li>
      </ul>
    </section>

    <section class="acc-section">
      <h2>产物（与工作台运行文件逐字节相同）</h2>
      <table class="acc-table">
        <thead>
          <tr><th>文件</th><th>行</th><th>字节</th><th>sha256</th></tr>
        </thead>
        <tbody>
          <tr v-for="f in generated.files" :key="f.path">
            <td><code>{{ f.path }}</code></td>
            <td>{{ f.lines }}</td>
            <td>{{ f.bytes }}</td>
            <td><code>{{ f.sha256.slice(0, 16) }}…</code></td>
          </tr>
        </tbody>
      </table>
      <details open class="acc-details" data-testid="acc-page">
        <summary>Page.vue（{{ pageFile ? pageFile.lines : 0 }} 行）—— generate_composition 生成，工作台按原字节 import 运行</summary>
        <pre>{{ pageFile ? pageFile.code : '' }}</pre>
      </details>
      <details v-for="f in fragmentFiles" :key="f.path" class="acc-details" :data-testid="'acc-file-' + f.path">
        <summary>{{ f.path }}（{{ f.lines }} 行）</summary>
        <pre>{{ f.code }}</pre>
      </details>
    </section>

    <details class="acc-details acc-section" data-testid="acc-plan">
      <summary>冻结 intent JSON（{{ meta.provenance.intent }}）</summary>
      <pre>{{ planText }}</pre>
    </details>
  </div>
</template>

<script setup>
/**
 * composition@4 案例详情（AI 画廊）—— 只读：来源 / 取证 / 产物 / 运行页入口。
 *
 * 它**不运行**生成页：真正运行的是 `/demos/composition` 工作台（主站 / es-pc），本组件只
 * 展示与运行页同源的冻结 intent、产物包与证据，并给出明确入口。这样画廊与工作台不会
 * 各跑一份、各说一套；`check:ai-cases` 保证这里的产物包 == 工作台正在跑的文件。
 *
 * 数据（plan / meta / generated）由宿主画廊按案例传入，而不是组件自己再 import 一份 ——
 * 画廊是唯一接线点（`check:ai-cases` 断言 8 检查宿主确实引用了本案例产物）。
 */
import { computed } from 'vue'

const props = defineProps({
  caseId: { type: String, required: true },
  entry: { type: Object, required: true },
  plan: { type: Object, required: true },
  meta: { type: Object, required: true },
  generated: { type: Object, required: true },
  runRoute: { type: String, default: '' },
  guideRoute: { type: String, default: '' },
  runNote: { type: String, default: '' },
})

const ORIGIN_LABEL = { ai: 'AI 生成', config: '冻结配置 · 非模型', handcrafted: '手写页' }
const CLAIM_LABEL = { execute: '可交互（有 e2e）', compile: '产物可编译', measure: '仅被度量' }
const SITE_CLAIM = 'es-plus-docs'
const SITE_LABEL = { 'es-plus-docs': '主站', 'es-pc': 'es-pc', 'es-eui': 'es-eui' }

const originLabel = computed(() => ORIGIN_LABEL[props.entry.origin] || props.entry.origin)
const claimText = computed(() => {
  const sites = props.entry.sites || {}
  return (
    'claim：' +
    ['es-plus-docs', 'es-pc', 'es-eui']
      .map((k) => `${SITE_LABEL[k]} ${CLAIM_LABEL[sites[k] || props.entry.claim] || sites[k] || props.entry.claim}`)
      .join(' · ')
  )
})
void SITE_CLAIM

const layoutType = computed(() => props.plan.layout?.type || 'stack')
const pageFile = computed(() => props.generated.files.find((f) => f.path === (props.generated.page || 'Page.vue')) || null)
const fragmentFiles = computed(() => props.generated.files.filter((f) => f.path !== (props.generated.page || 'Page.vue')))
const planText = computed(() => JSON.stringify(props.plan, null, 2))

function wireText(w) {
  const from = `${w.from?.node ?? '?'}.${w.from?.channel ?? '?'}${w.when?.rowAction ? `#${w.when.rowAction}` : ''}`
  const to = w.to?.node ? `${w.to.node}.${w.to.channel}` : `page:emit ${w.to?.event ?? '?'}`
  return `${from} → ${to}`
}

function save(name, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}
function downloadPlan() {
  save(`${props.caseId}.plan.json`, `${planText.value}\n`)
}
function downloadPage() {
  if (pageFile.value) save('Page.vue', pageFile.value.code)
}
function downloadBundle() {
  save(`${props.caseId}.generated.json`, `${JSON.stringify(props.generated, null, 2)}\n`)
}
</script>

<style scoped>
/* composition@4 案例详情 —— 全部走设计令牌（check:design-tokens 对新增文件按 0 字面量判）。
   三站组件（主站 / es-pc / es-eui）共用同一份类名与样式值；差异只在模板/脚本框架层。 */
.ai-comp-case {
  color: var(--es-text-primary);
}

.acc-hero {
  padding: var(--es-space-3) 0 var(--es-space-4);
  border-bottom: 1px solid var(--es-border);
}
.acc-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-2);
  font-size: var(--es-text-xs);
}
.acc-badge {
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-full);
  color: var(--es-bg);
  background: linear-gradient(135deg, var(--es-brand-primary), var(--es-brand-accent));
}
.acc-origin {
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-full);
  color: var(--es-info-text);
  background: var(--es-info-tint);
}
.acc-claim {
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-full);
  color: var(--es-bg);
  background: var(--es-brand-strong);
}
.acc-replay {
  color: var(--es-success-text);
}
.acc-hero h1 {
  margin: var(--es-space-2) 0;
  font-size: var(--es-text-2xl);
  line-height: 1.35;
}
.acc-lead {
  margin: var(--es-space-1) 0;
  line-height: 1.9;
  color: var(--es-text-secondary);
}
.acc-boundary {
  margin: var(--es-space-2) 0;
  padding: var(--es-space-2) var(--es-space-3);
  border-left: 3px solid var(--es-warning);
  border-radius: var(--es-radius-xs);
  background: var(--es-warning-tint);
  font-size: var(--es-text-sm);
  line-height: 1.75;
}
.acc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-3);
}
.acc-btn {
  display: inline-flex;
  align-items: center;
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-primary);
  font-size: var(--es-text-sm);
  text-decoration: none;
  cursor: pointer;
}
.acc-btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
}
.acc-btn--primary {
  border-color: var(--es-brand-primary);
  background: var(--es-brand-primary);
  color: var(--es-bg);
}
.acc-btn--primary:hover {
  color: var(--es-bg);
  opacity: 0.92;
}
.acc-run-note {
  margin: var(--es-space-2) 0 0;
  font-size: var(--es-text-xs);
  line-height: 1.8;
  color: var(--es-text-secondary);
}

.acc-section {
  margin-top: var(--es-space-5);
  padding-top: var(--es-space-4);
  border-top: 1px solid var(--es-border);
}
.acc-section h2 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-lg);
}
.acc-section h3 {
  margin: var(--es-space-3) 0 var(--es-space-1);
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
}
.acc-sub {
  margin: var(--es-space-1) 0 var(--es-space-2);
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
}
.acc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--es-text-sm);
  line-height: 1.7;
}
.acc-table th,
.acc-table td {
  padding: var(--es-space-1) var(--es-space-2);
  border-bottom: 1px solid var(--es-border);
  text-align: left;
  vertical-align: top;
}
.acc-table th {
  width: 132px;
  font-weight: 600;
  color: var(--es-text-secondary);
}
.acc-table thead th {
  width: auto;
  background: var(--es-bg-subtle);
}
.acc-inline-code {
  display: inline-block;
  margin: 0 var(--es-space-1) var(--es-space-1) 0;
  padding: 0 var(--es-space-1);
  border-radius: var(--es-radius-xs);
  background: var(--es-bg-subtle);
  font-size: var(--es-text-xs);
  word-break: break-all;
}
.acc-evidence-paths {
  margin: var(--es-space-2) 0 0;
  font-size: var(--es-text-xs);
  line-height: 1.9;
  color: var(--es-text-secondary);
}
.acc-nodes,
.acc-wires {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--es-text-sm);
  line-height: 1.9;
}
.acc-nodes li,
.acc-wires li {
  padding: var(--es-space-1) 0;
  border-bottom: 1px dashed var(--es-border);
}
.acc-kind {
  margin-left: var(--es-space-1);
  color: var(--es-text-secondary);
  font-size: var(--es-text-xs);
}
.acc-tag {
  display: inline-block;
  margin-left: var(--es-space-1);
  padding: 0 var(--es-space-1);
  border-radius: var(--es-radius-xs);
  background: var(--es-bg-subtle);
  font-size: var(--es-text-xs);
  word-break: break-all;
}
.acc-details {
  margin: var(--es-space-2) 0;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
}
.acc-details summary {
  padding: var(--es-space-2) var(--es-space-3);
  cursor: pointer;
  font-size: var(--es-text-sm);
  color: var(--es-text-primary);
}
.acc-details pre {
  max-height: 420px;
  margin: 0;
  padding: var(--es-space-2) var(--es-space-3);
  overflow: auto;
  border-top: 1px solid var(--es-border);
  border-radius: 0 0 var(--es-radius-sm) var(--es-radius-sm);
  background: var(--es-code-bg);
  font-size: var(--es-text-xs);
  line-height: 1.6;
}
</style>
