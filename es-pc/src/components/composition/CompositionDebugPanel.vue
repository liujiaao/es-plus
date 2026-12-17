<template>
  <section class="cmp-debug" data-testid="comp-debug" aria-label="组合调试面板">
    <header class="cmp-debug__head">
      <div>
        <h3 class="cmp-debug__title">调试面板 <span class="cmp-debug__badge">{{ source === 'generated' ? '生成页 · 宿主观测' : '手写页 · useComposition({debug:true})' }}</span></h3>
        <p class="cmp-debug__note" data-testid="comp-debug-note">{{ note }}</p>
      </div>
      <div class="cmp-debug__tabs" role="group" aria-label="调试视图">
        <button
          v-for="t in TABS"
          :key="t.key"
          type="button"
          class="cmp-debug__tab"
          :class="{ 'is-active': tab === t.key }"
          :aria-pressed="tab === t.key"
          :data-testid="`comp-debug-tab-${t.key}`"
          @click="tab = t.key"
        >{{ t.label }}</button>
      </div>
    </header>

    <!-- ① resolution：组合解析结果 -->
    <div v-if="tab === 'resolution'" class="cmp-debug__body" data-testid="comp-debug-resolution">
      <p v-if="!resolution" class="cmp-debug__empty">运行区挂载后出现解析结果。</p>
      <template v-else>
        <dl class="cmp-debug__facts">
          <div><dt>behavior</dt><dd><code>{{ resolution.behavior }}</code></dd></div>
          <div><dt>defaultTableId</dt><dd><code>{{ resolution.defaultTableId || '（无）' }}</code></dd></div>
          <div><dt>faces.expose</dt><dd><code>{{ (resolution.faces?.expose || []).join(', ') || '（无）' }}</code></dd></div>
          <div><dt>faces.emit</dt><dd><code>{{ (resolution.faces?.emit || []).join(', ') || '（无）' }}</code></dd></div>
        </dl>
        <table class="cmp-debug__table">
          <thead><tr><th>节点</th><th>artifact</th><th>role</th></tr></thead>
          <tbody>
            <tr v-for="n in resolution.nodes || []" :key="n.id">
              <td><code>{{ n.id }}</code></td>
              <td><code>{{ n.artifact }}</code></td>
              <td>{{ n.role || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </template>
    </div>

    <!-- ② wiring：最终接线 / 路由表 / 页面事件 -->
    <div v-else-if="tab === 'wiring'" class="cmp-debug__body" data-testid="comp-debug-wiring">
      <p v-if="!wiring" class="cmp-debug__empty">运行区挂载后出现接线路由表。</p>
      <template v-else>
        <p class="cmp-debug__sub">
          最终 wires（显式 + 按 <code>ARTIFACT_RUNTIME</code> 派生；与生成页内嵌的那份逐字相同）：
        </p>
        <table class="cmp-debug__table">
          <thead><tr><th>from</th><th>when</th><th>guard</th><th>to</th></tr></thead>
          <tbody>
            <tr v-for="(w, i) in wiring.wires || []" :key="i" :data-testid="`comp-wire-${i}`">
              <td><code>{{ w.from.node }}:{{ w.from.channel }}</code></td>
              <td><code>{{ w.when?.rowAction || '—' }}</code></td>
              <td><code>{{ w.guard === undefined ? '—' : JSON.stringify(w.guard) }}</code></td>
              <td><code>{{ toText(w.to) }}</code></td>
            </tr>
          </tbody>
        </table>
        <p class="cmp-debug__sub">按来源分组：</p>
        <ul class="cmp-debug__routes">
          <li v-for="r in groupedRoutes" :key="r.key">
            <span class="cmp-debug__route-label">{{ r.label }}</span>
            <code v-for="(item, i) in r.items" :key="i">{{ item }}</code>
            <span v-if="!r.items.length" class="cmp-debug__muted">（无）</span>
          </li>
          <li>
            <span class="cmp-debug__route-label">pageEvents</span>
            <code v-for="e in wiring.pageEvents || []" :key="e">{{ e }}</code>
            <span v-if="!(wiring.pageEvents || []).length" class="cmp-debug__muted">（无）</span>
          </li>
        </ul>
        <p v-if="source === 'generated'" class="cmp-debug__hint">
          生成页没有传 <code>debug:true</code>；这两块由构建脚本用**同一运行时**
          <code>useComposition({debug:true})</code> 在同一份 wires 上算出（见 <code>runtime-debug.json</code>）。
          切到「手写 useComposition」可看真实运行时快照。
        </p>
      </template>
    </div>

    <!-- ③ dispatches：请求 / 派发记录（手写页含 blocked） -->
    <div v-else class="cmp-debug__body" data-testid="comp-debug-dispatches">
      <p v-if="!dispatches.length" class="cmp-debug__empty" data-testid="comp-debug-empty">
        {{ source === 'generated'
          ? '还没有宿主观测记录：试试查询、编辑待处理行、点图表。'
          : '还没有派发记录：试试查询 / 编辑待处理行 / 点非待处理行「编辑」看 guard 拦截。' }}
      </p>
      <ul v-else class="cmp-debug__dispatches">
        <li
          v-for="(d, i) in dispatches"
          :key="i"
          :data-testid="d.blocked ? 'comp-debug-blocked' : 'comp-debug-dispatch'"
          :data-blocked="d.blocked || ''"
          :class="{ 'is-blocked': !!d.blocked }"
        >
          <span class="cmp-debug__kind">{{ d.kind }}</span>
          <code>{{ d.from }}</code>
          <span aria-hidden="true">→</span>
          <code>{{ d.to }}</code>
          <span v-if="d.blocked" class="cmp-debug__blocked">blocked: {{ d.blocked }}（目标未被调用）</span>
        </li>
      </ul>
      <p v-if="source === 'generated'" class="cmp-debug__hint">
        生成页未内置 debug：这里是**宿主观测**（mock 后端请求 + 页面事件），不是运行时内部的 dispatch 日志；
        guard 拦截在生成页表现为「无弹窗、无请求」，内部 <code>blocked</code> 记录见手写页。
      </p>
      <p v-else class="cmp-debug__hint">
        来自 <code>page.debug.dispatches</code>（最多保留最近 200 条）；<code>blocked: guard</code> 表示 guard 求值为假，目标未被调用。
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * 组合调试面板（三视图：resolution / wiring / dispatches）。
 *
 * 同一个展示组件吃两种来源，但**不混称**：
 *   - generated：resolution/wiring 是构建期同一运行时快照；dispatches 是宿主观测（mock 请求/页面事件）；
 *   - handwritten：三块全部来自真实 `useComposition({debug:true})`（含 guard blocked）。
 */
import { computed, ref } from 'vue'

const props = defineProps<{
  source: 'generated' | 'handwritten'
  resolution: any
  wiring: any
  dispatches: Array<{ kind: string; from: string; to: string; blocked?: string }>
  note: string
}>()

const TABS = [
  { key: 'resolution', label: '① resolution 解析' },
  { key: 'wiring', label: '② wiring 接线' },
  { key: 'dispatches', label: '③ dispatches 派发' },
] as const

const tab = ref<'resolution' | 'wiring' | 'dispatches'>('resolution')

function toText(to: any): string {
  if (!to) return '—'
  if ('page' in to) return `page:emit:${to.event}`
  return `${to.node}:${to.channel}`
}

const groupedRoutes = computed(() => {
  const w = props.wiring || {}
  const fmt = (r: any) => `${r.from}${r.when ? `#${r.when}` : ''} → ${r.to}${r.guard !== undefined ? ' [guard]' : ''}`
  return [
    { key: 'row', label: 'rowRoutes', items: (w.rowRoutes || []).map(fmt) },
    { key: 'form', label: 'formRoutes', items: (w.formRoutes || []).map(fmt) },
    { key: 'dialog', label: 'dialogSuccessRoutes', items: (w.dialogSuccessRoutes || []).map(fmt) },
    { key: 'component', label: 'componentRoutes', items: (w.componentRoutes || []).map(fmt) },
  ]
})
</script>

<style scoped>
.cmp-debug {
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  padding: var(--es-space-4);
}
.cmp-debug__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--es-space-3);
  flex-wrap: wrap;
  margin-bottom: var(--es-space-3);
}
.cmp-debug__title {
  margin: 0;
  font-size: var(--es-text-md);
  color: var(--es-text-primary);
  display: flex;
  align-items: center;
  gap: var(--es-space-2);
  flex-wrap: wrap;
}
.cmp-debug__badge {
  font-size: var(--es-text-xs);
  font-weight: 500;
  color: var(--es-info-text);
  background: var(--es-info-tint);
  border-radius: var(--es-radius-full);
  padding: var(--es-space-1) var(--es-space-2);
}
.cmp-debug__note {
  margin: var(--es-space-1) 0 0;
  font-size: var(--es-text-xs);
  line-height: 1.7;
  color: var(--es-text-secondary);
  max-width: 70ch;
}
.cmp-debug__tabs {
  display: flex;
  gap: var(--es-space-1);
  flex-wrap: wrap;
}
.cmp-debug__tab {
  appearance: none;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  cursor: pointer;
  white-space: nowrap;
}
.cmp-debug__tab.is-active {
  color: var(--es-info-text);
  border-color: var(--es-brand-primary);
  background: var(--es-info-tint);
  font-weight: 600;
}
.cmp-debug__facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--es-space-2) var(--es-space-4);
  margin: 0 0 var(--es-space-3);
}
.cmp-debug__facts > div {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-1);
}
.cmp-debug__facts dt {
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}
.cmp-debug__facts dd {
  margin: 0;
}
.cmp-debug__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--es-text-xs);
}
.cmp-debug__table th,
.cmp-debug__table td {
  text-align: left;
  padding: var(--es-space-2);
  border-bottom: 1px solid var(--es-border-lighter);
  vertical-align: top;
  word-break: break-word;
}
.cmp-debug__table th {
  color: var(--es-text-secondary);
  font-weight: 600;
  background: var(--es-bg-subtle);
}
.cmp-debug__sub {
  margin: var(--es-space-3) 0 var(--es-space-2);
  font-size: var(--es-text-sm);
  color: var(--es-text-regular);
}
.cmp-debug__routes {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  font-size: var(--es-text-xs);
}
.cmp-debug__routes li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-2);
}
.cmp-debug__routes code {
  background: var(--es-bg-subtle);
  border-radius: var(--es-radius-xs);
  padding: 0 var(--es-space-1);
}
.cmp-debug__route-label {
  min-width: 12ch;
  color: var(--es-text-secondary);
  font-family: var(--es-font-mono);
}
.cmp-debug__muted {
  color: var(--es-text-tertiary);
}
.cmp-debug__dispatches {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  font-size: var(--es-text-xs);
  max-height: 320px;
  overflow: auto;
}
.cmp-debug__dispatches li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-2);
  padding: var(--es-space-2);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg-subtle);
}
.cmp-debug__dispatches li.is-blocked {
  border-color: var(--es-warning);
  background: var(--es-warning-tint);
}
.cmp-debug__kind {
  font-family: var(--es-font-mono);
  font-weight: 600;
  color: var(--es-text-primary);
}
.cmp-debug__blocked {
  color: var(--es-warning-text);
  font-weight: 600;
}
.cmp-debug__empty {
  margin: 0;
  padding: var(--es-space-3);
  border: 1px dashed var(--es-border);
  border-radius: var(--es-radius-sm);
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
}
.cmp-debug__hint {
  margin: var(--es-space-3) 0 0;
  font-size: var(--es-text-xs);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
</style>
