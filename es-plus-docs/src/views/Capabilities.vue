<template>
  <div class="cp-page" data-testid="capabilities-page">
    <header class="cp-hero">
      <span class="cp-eyebrow">能力地图</span>
      <h1 data-testid="capabilities-title">{{ meta.title }}</h1>
      <p class="cp-lead">{{ meta.lead }}</p>
      <p class="cp-meta">
        更新于 {{ meta.updatedAt }} · 单源 <code>docs/product/capability-map.json</code> · 能力状态以 master 源码与仓库证据为准
      </p>
      <div class="cp-summary" data-testid="cap-summary">
        <span
          v-for="status in statuses"
          :key="status.id"
          class="cp-sum-pill"
          :class="'cp-sum-pill--' + status.id"
        >
          <strong>{{ statusCounts[status.id] || 0 }}</strong> {{ status.label }}
        </span>
      </div>
    </header>

    <section class="cp-note" aria-label="状态口径">
      <p>{{ meta.statusNote }}</p>
      <p class="cp-note-release">
        <strong>发布态：</strong>{{ meta.releaseNote }}
        <router-link to="/guide/ai-delivery">查看发布态说明<span aria-hidden="true"> →</span></router-link>
      </p>
    </section>

    <section class="cp-pending" aria-labelledby="cp-pending-title" data-testid="cap-pending">
      <div class="cp-pending-head">
        <h2 id="cp-pending-title">待补与规划（{{ pendingRows.length }} 项）</h2>
        <p>以下能力<strong>尚未达到「已验证」</strong>，不要按已完成来规划；每项都写明了缺什么。</p>
      </div>
      <ul class="cp-pending-list">
        <li v-for="row in pendingRows" :key="row.id">
          <span class="cp-status" :class="'cp-status--' + row.status">{{ statusLabel(row.status) }}</span>
          <strong>{{ row.capability }}</strong>
          <span class="cp-pending-why">{{ pendingWhy(row) }}</span>
        </li>
      </ul>
    </section>

    <section class="cp-controls" aria-label="筛选能力">
      <div class="cp-search-row">
        <label class="cp-filter-label" for="cap-search">搜索</label>
        <input
          id="cap-search"
          v-model="query"
          class="cp-search"
          type="search"
          placeholder="搜索能力、边界或证据（如 vxe、handoff、画布）"
          data-testid="cap-search"
          autocomplete="off"
        />
        <!-- 默认不筛选（全部 37 项）时没有「筛选」可重置，按钮只在真的筛过之后出现
             （M-05：此前默认按首个域筛选，首屏只显示 8/37 且重置按钮初始就挂着）。 -->
        <button
          v-if="hasFilter"
          type="button"
          class="cp-reset"
          data-testid="cap-reset"
          @click="resetFilters"
        >
          重置筛选
        </button>
        <span class="cp-count" data-testid="cap-count" aria-live="polite">
          显示 {{ filteredRows.length }} / <span data-testid="cap-total">{{ rows.length }}</span> 项
        </span>
      </div>

      <div class="cp-filter-row">
        <span class="cp-filter-label">域</span>
        <div class="cp-chips" role="group" aria-label="按域筛选">
          <button
            type="button"
            class="cp-chip"
            :class="{ 'is-active': activeDomain === 'all' }"
            :aria-pressed="activeDomain === 'all'"
            data-testid="cap-domain-all"
            @click="activeDomain = 'all'"
          >
            全部 <em>{{ rows.length }}</em>
          </button>
          <button
            v-for="domain in domains"
            :key="domain.id"
            type="button"
            class="cp-chip"
            :class="{ 'is-active': activeDomain === domain.id }"
            :aria-pressed="activeDomain === domain.id"
            :data-testid="'cap-domain-' + domain.id"
            @click="activeDomain = domain.id"
          >
            {{ domain.label }} <em>{{ domainCounts[domain.id] || 0 }}</em>
          </button>
        </div>
      </div>

      <div class="cp-filter-row">
        <span class="cp-filter-label">状态</span>
        <div class="cp-chips" role="group" aria-label="按状态筛选">
          <button
            type="button"
            class="cp-chip"
            :class="{ 'is-active': activeStatus === 'all' }"
            :aria-pressed="activeStatus === 'all'"
            data-testid="cap-status-all"
            @click="activeStatus = 'all'"
          >
            全部 <em>{{ rows.length }}</em>
          </button>
          <button
            v-for="status in statuses"
            :key="status.id"
            type="button"
            class="cp-chip"
            :class="{ 'is-active': activeStatus === status.id }"
            :aria-pressed="activeStatus === status.id"
            :data-testid="'cap-status-' + status.id"
            @click="activeStatus = status.id"
          >
            {{ status.label }} <em>{{ statusCounts[status.id] || 0 }}</em>
          </button>
        </div>
      </div>
    </section>

    <div class="cp-list">
      <template v-if="grouped.length">
        <section
          v-for="group in grouped"
          :key="group.id"
          class="cp-domain"
          :data-testid="'cap-domain-section-' + group.id"
        >
          <div class="cp-domain-head">
            <div class="cp-domain-title">
              <h2>{{ group.label }}</h2>
              <span class="cp-domain-count">{{ group.rows.length }} 项</span>
            </div>
            <p>{{ group.hint }}</p>
          </div>
          <div class="cp-rows">
            <article
              v-for="row in group.rows"
              :key="row.id"
              class="cp-row"
              :class="'cp-row--' + row.status"
              data-testid="cap-row"
              :data-id="row.id"
              :data-domain="row.domain"
              :data-status="row.status"
            >
              <header class="cp-row-head">
                <h3>{{ row.capability }}</h3>
                <span class="cp-status" :class="'cp-status--' + row.status">{{ statusLabel(row.status) }}</span>
              </header>
              <p class="cp-row-id"><code>{{ row.id }}</code> · {{ domainLabel(row.domain) }}</p>
              <p class="cp-row-summary">{{ row.summary }}</p>
              <p class="cp-row-boundary"><strong>边界</strong> {{ row.boundary }}</p>
              <div class="cp-evidence">
                <span class="cp-ev-label">证据</span>
                <ul>
                  <li v-for="item in row.evidence" :key="item">
                    <span class="cp-ev-kind">{{ evidenceKind(item) }}</span>
                    <code>{{ evidenceText(item) }}</code>
                  </li>
                </ul>
              </div>
              <div class="cp-row-links">
                <router-link v-if="row.demo" :to="row.demo" class="cp-link cp-link--demo">
                  看示例<span aria-hidden="true"> →</span>
                </router-link>
                <router-link v-if="row.docs" :to="row.docs" class="cp-link">
                  看文档<span aria-hidden="true"> →</span>
                </router-link>
              </div>
            </article>
          </div>
        </section>
      </template>
      <div v-else class="cp-empty" data-testid="cap-empty">
        <p>没有匹配的能力。试试清空搜索，或换一个域 / 状态。</p>
        <button type="button" class="cp-reset" @click="resetFilters">重置筛选</button>
      </div>
    </div>

    <section class="cp-ledger" data-testid="cap-ledger" aria-labelledby="cp-ledger-title">
      <div class="cp-ledger-head">
        <span class="cp-eyebrow">MCP 同源</span>
        <h2 id="cp-ledger-title">AI 意图键台账</h2>
        <p>
          与 MCP 资源 <code>esplus://capabilities</code> 共用 <code>capabilityLedger()</code>；由脚本生成，禁止手改。
          生成前先看 accepted / required；生成后由 <code>validate_intent</code> 逐键判定 accepted / degraded / unsupported / missing。
        </p>
      </div>
      <div class="cp-ledger-scenes">
        <article v-for="scene in ledger.scenes" :key="scene.scene" class="cp-ledger-scene">
          <h3>{{ scene.scene }} <small>{{ scene.artifacts.join(' / ') }}</small></h3>
          <p><strong>required</strong> <code v-for="k in scene.required" :key="k">{{ k }}</code></p>
          <p><strong>accepted</strong> <code v-for="k in scene.accepted" :key="k">{{ k }}</code></p>
          <p class="cp-ledger-meta">
            targets: {{ scene.targets.join(' / ') }} · modes:
            {{ scene.modes.map((m) => m ?? '—').join(' / ') }}
          </p>
        </article>
      </div>
      <div class="cp-ledger-grid">
        <div>
          <h3>CRUD 键落位（schema / sfc）</h3>
          <div class="cp-ledger-table-wrap">
            <table>
              <thead>
                <tr><th>key</th><th>schema</th><th>sfc</th><th>说明</th></tr>
              </thead>
              <tbody>
                <tr v-for="row in ledger.crudKeys" :key="row.key">
                  <td><code>{{ row.key }}</code></td>
                  <td>{{ row.schema }}</td>
                  <td>{{ row.sfc }}</td>
                  <td>{{ row.reason ?? '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <h3>无表分支</h3>
          <p><strong>accepted</strong> <code v-for="k in ledger.crudWithoutTable.accepted" :key="k">{{ k }}</code></p>
          <p><strong>degraded</strong> <code v-for="k in ledger.crudWithoutTable.degraded" :key="k">{{ k }}</code></p>
          <p class="cp-ledger-meta">
            carriers:
            <code v-for="c in ledger.crudWithoutTable.carriers" :key="c.key">{{ c.key }} ({{ c.when }})</code>
          </p>
        </div>
      </div>
      <details class="cp-ledger-matrix">
        <summary>target × key 能力矩阵（{{ ledger.targetMatrix.length }} 项）</summary>
        <div class="cp-ledger-table-wrap">
          <table>
            <thead>
              <tr><th>key</th><th>vue3</th><th>vue2</th><th>antdv</th></tr>
            </thead>
            <tbody>
              <tr v-for="row in ledger.targetMatrix" :key="row.key">
                <td><code>{{ row.key }}</code></td>
                <td
                  v-for="t in ['vue3', 'vue2', 'antdv']"
                  :key="t"
                  :class="'cp-level--' + (row.targets[t]?.level ?? 'none')"
                  :title="row.targets[t]?.note ?? ''"
                >
                  {{ row.targets[t]?.level ?? '—' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>
    </section>

    <footer class="cp-foot">
      <p>
        证据口径：{{ meta.evidenceLegend }} 本页由单源 <code>docs/product/capability-map.json</code> 驱动；
        修改后运行 <code>npm run site-data:gen</code> 同步生成物，e2e 会核对行数与筛选结果。
      </p>
      <div class="cp-foot-links">
        <router-link to="/two-routes">两条主线总览<span aria-hidden="true"> →</span></router-link>
        <router-link to="/guide/comparison">对比与边界<span aria-hidden="true"> →</span></router-link>
        <router-link to="/guide/ai-delivery">AI 可验证交付<span aria-hidden="true"> →</span></router-link>
        <router-link to="/guide/benchmark">评测口径<span aria-hidden="true"> →</span></router-link>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { PAGE_META, usePageMeta } from '@/utils/page-meta'
import CAPABILITY_MAP from '@/data/generated/capability-map.js'
import CAPABILITY_LEDGER from '@/data/generated/capability-ledger.js'

type CapabilityStatus = 'verified' | 'partial' | 'roadmap' | 'not-supported'

interface CapabilityRow {
  id: string
  domain: string
  capability: string
  status: CapabilityStatus
  summary: string
  demo: string | null
  docs: string | null
  evidence: string[]
  boundary: string
}

interface CapabilityDomain {
  id: string
  label: string
  hint: string
}

interface CapabilityStatusMeta {
  id: CapabilityStatus
  label: string
  hint: string
}

const data = CAPABILITY_MAP as {
  meta: {
    title: string
    lead: string
    updatedAt: string
    source: string
    statusNote: string
    releaseNote: string
    evidenceLegend: string
  }
  domains: CapabilityDomain[]
  statuses: CapabilityStatusMeta[]
  rows: CapabilityRow[]
}

const { meta, domains, statuses, rows } = data

interface CapabilityLedgerScene {
  scene: string
  artifacts: string[]
  targets: string[]
  modes: Array<string | null>
  required: string[]
  accepted: string[]
}

interface CapabilityLedgerKey {
  key: string
  schema: string
  sfc: string
  reason?: string
}

interface CapabilityLedgerMatrixRow {
  key: string
  targets: Record<string, { level: string; note: string }>
}

const ledger = CAPABILITY_LEDGER as {
  contract: string
  scenes: CapabilityLedgerScene[]
  crudKeys: CapabilityLedgerKey[]
  crudWithoutTable: {
    accepted: string[]
    degraded: string[]
    carriers: Array<{ key: string; when: string }>
  }
  targetMatrix: CapabilityLedgerMatrixRow[]
}

const query = ref('')
// M-05：首屏默认显示全部 37 项（不按首个域预筛）；域/状态筛选由用户主动触发。
const activeDomain = ref<string>('all')
const activeStatus = ref<string>('all')

const normalizedQuery = computed(() => query.value.trim().toLowerCase())

const hasFilter = computed(
  () => normalizedQuery.value !== '' || activeDomain.value !== 'all' || activeStatus.value !== 'all',
)

const domainCounts = computed<Record<string, number>>(() => {
  const counts: Record<string, number> = {}
  for (const row of rows) counts[row.domain] = (counts[row.domain] ?? 0) + 1
  return counts
})

const statusCounts = computed<Record<string, number>>(() => {
  const counts: Record<string, number> = {}
  for (const row of rows) counts[row.status] = (counts[row.status] ?? 0) + 1
  return counts
})

const filteredRows = computed(() =>
  rows.filter((row) => {
    if (activeDomain.value !== 'all' && row.domain !== activeDomain.value) return false
    if (activeStatus.value !== 'all' && row.status !== activeStatus.value) return false
    if (normalizedQuery.value && !JSON.stringify(row).toLowerCase().includes(normalizedQuery.value)) return false
    return true
  }),
)

const grouped = computed(() =>
  domains
    .map((domain) => ({
      ...domain,
      rows: filteredRows.value.filter((row) => row.domain === domain.id),
    }))
    .filter((group) => group.rows.length > 0),
)

const pendingRows = computed(() =>
  rows.filter((row) => row.status === 'partial' || row.status === 'roadmap'),
)

function statusLabel(id: string): string {
  return statuses.find((status) => status.id === id)?.label ?? id
}

function domainLabel(id: string): string {
  return domains.find((domain) => domain.id === id)?.label ?? id
}

function pendingWhy(row: CapabilityRow): string {
  if (row.status === 'roadmap') return '尚未建立可复跑的测量装置；当前不引用数字。'
  return row.boundary.replace(/^状态为部分：/, '')
}

function evidenceKind(item: string): string {
  const index = item.indexOf(':')
  return index > 0 ? item.slice(0, index).trim() : 'note'
}

function evidenceText(item: string): string {
  const index = item.indexOf(':')
  return index > 0 ? item.slice(index + 1).trim() : item
}

function resetFilters(): void {
  query.value = ''
  activeDomain.value = 'all'
  activeStatus.value = 'all'
}

const pageMeta = PAGE_META['capabilities']
usePageMeta(
  () =>
    pageMeta ?? {
      title: '能力地图',
      description:
        'es-plus 能力全景：整页 CRUD、自由组合、AI 可验证交付、三端渲染、迁移与上线，以及明确不支持的边界；每行带演示/文档/证据。',
    },
)
</script>

<style scoped>
.cp-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--es-space-5) var(--es-space-5) var(--es-space-8);
  color: var(--es-text-primary);
}

.cp-hero {
  padding: var(--es-space-6) var(--es-space-5) var(--es-space-5);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-lg);
  background: linear-gradient(160deg, var(--es-brand-tint), var(--es-bg) 62%);
}

.cp-eyebrow {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 600;
}

.cp-hero h1 {
  margin: var(--es-space-4) 0 var(--es-space-3);
  font-size: var(--es-text-32);
  line-height: var(--es-leading-tight);
  letter-spacing: -0.01em;
}

.cp-lead {
  margin: 0;
  max-width: 880px;
  font-size: var(--es-text-lg);
  line-height: var(--es-leading-relaxed);
  color: var(--es-text-regular);
}

.cp-meta {
  margin: var(--es-space-3) 0 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
}

.cp-meta code {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
}

.cp-summary {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-4);
}

.cp-sum-pill {
  display: inline-flex;
  align-items: baseline;
  gap: var(--es-space-1);
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  font-size: var(--es-text-sm);
  color: var(--es-text-regular);
}

.cp-sum-pill strong {
  font-size: var(--es-text-md);
}

.cp-sum-pill--verified strong {
  color: var(--es-success-text);
}

.cp-sum-pill--partial strong {
  color: var(--es-warning-text);
}

.cp-sum-pill--roadmap strong {
  color: var(--es-info-text);
}

.cp-sum-pill--not-supported strong {
  color: var(--es-danger-text);
}

.cp-note {
  margin-top: var(--es-space-4);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.cp-note p {
  margin: 0;
}

.cp-note-release {
  margin-top: var(--es-space-2) !important;
}

.cp-note a {
  color: var(--es-brand-strong);
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
}

.cp-note a:hover {
  text-decoration: underline;
}

.cp-pending {
  margin-top: var(--es-space-5);
  padding: var(--es-space-5);
  border: 1px solid var(--es-border-light);
  border-left: 4px solid var(--es-warning);
  border-radius: var(--es-radius-md);
  background: var(--es-warning-tint);
}

.cp-pending-head h2 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-lg);
}

.cp-pending-head p {
  margin: 0;
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.cp-pending-list {
  display: grid;
  gap: var(--es-space-2);
  margin: var(--es-space-3) 0 0;
  padding: 0;
  list-style: none;
}

.cp-pending-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--es-space-2);
  padding: var(--es-space-2) var(--es-space-3);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  font-size: var(--es-text-sm);
}

.cp-pending-why {
  flex: 1 1 320px;
  min-width: 0;
  color: var(--es-text-secondary);
  line-height: var(--es-leading-normal);
}

.cp-controls {
  margin-top: var(--es-space-5);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.cp-search-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-3);
}

.cp-filter-label {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  font-weight: 600;
  white-space: nowrap;
}

.cp-search {
  flex: 1 1 260px;
  min-width: 0;
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-primary);
  font-size: var(--es-text-base);
}

.cp-search:focus-visible,
.cp-chip:focus-visible,
.cp-reset:focus-visible,
.cp-link:focus-visible,
.cp-note a:focus-visible,
.cp-foot-links a:focus-visible {
  outline: 2px solid var(--es-brand-primary);
  outline-offset: 2px;
}

.cp-search::placeholder {
  color: var(--es-text-tertiary);
}

.cp-reset {
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-primary);
  font-size: var(--es-text-sm);
  cursor: pointer;
}

.cp-reset:hover:not(:disabled) {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-strong);
}

.cp-reset:disabled {
  opacity: 0.5;
  cursor: default;
}

.cp-count {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  white-space: nowrap;
}

.cp-filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-3);
  margin-top: var(--es-space-3);
}

.cp-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
}

.cp-chip {
  display: inline-flex;
  align-items: baseline;
  gap: var(--es-space-1);
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  cursor: pointer;
  transition:
    border-color var(--es-duration-base) var(--es-ease),
    background var(--es-duration-base) var(--es-ease),
    color var(--es-duration-base) var(--es-ease);
}

.cp-chip em {
  font-style: normal;
  color: var(--es-text-tertiary);
  font-size: var(--es-text-xs);
}

.cp-chip:hover {
  border-color: var(--es-brand-primary);
}

.cp-chip.is-active {
  border-color: var(--es-brand-primary);
  background: var(--es-brand-tint);
  color: var(--es-brand-strong);
  font-weight: 600;
}

.cp-chip.is-active em {
  color: var(--es-brand-strong);
}

.cp-list {
  margin-top: var(--es-space-5);
}

.cp-domain {
  margin-top: var(--es-space-6);
}

.cp-domain:first-child {
  margin-top: 0;
}

.cp-domain-head {
  margin-bottom: var(--es-space-3);
}

.cp-domain-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--es-space-2);
}

.cp-domain-head h2 {
  margin: 0;
  font-size: var(--es-text-xl);
}

.cp-domain-count {
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-full);
  background: var(--es-fill);
  color: var(--es-text-secondary);
  font-size: var(--es-text-xs);
}

.cp-domain-head p {
  margin: var(--es-space-1) 0 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
}

.cp-rows {
  display: grid;
  gap: var(--es-space-3);
}

.cp-row {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.cp-row--not-supported {
  background: var(--es-bg-subtle);
}

.cp-row-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--es-space-2);
}

.cp-row-head h3 {
  margin: 0;
  font-size: var(--es-text-md);
  line-height: var(--es-leading-snug);
}

.cp-status {
  display: inline-block;
  flex: 0 0 auto;
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-xs);
  font-size: var(--es-text-xs);
  font-weight: 600;
  white-space: nowrap;
}

.cp-status--verified {
  background: var(--es-success-tint);
  color: var(--es-success-text);
}

.cp-status--partial {
  background: var(--es-warning-tint);
  color: var(--es-warning-text);
}

.cp-status--roadmap {
  background: var(--es-info-tint);
  color: var(--es-info-text);
}

.cp-status--not-supported {
  background: var(--es-danger-tint);
  color: var(--es-danger-text);
}

.cp-row-id {
  margin: var(--es-space-2) 0 0;
  color: var(--es-text-tertiary);
  font-size: var(--es-text-xs);
}

.cp-row-id code {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
}

.cp-row-summary {
  margin: var(--es-space-2) 0 0;
  color: var(--es-text-regular);
  font-size: var(--es-text-base);
  line-height: var(--es-leading-relaxed);
}

.cp-row-boundary {
  margin: var(--es-space-2) 0 0;
  padding: var(--es-space-2) var(--es-space-3);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg-subtle);
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.cp-row-boundary strong {
  margin-right: var(--es-space-1);
  color: var(--es-text-primary);
}

.cp-evidence {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: var(--es-space-2);
  margin-top: var(--es-space-3);
}

.cp-ev-label {
  color: var(--es-text-secondary);
  font-size: var(--es-text-xs);
  font-weight: 600;
  padding-top: var(--es-space-1);
}

.cp-evidence ul {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.cp-evidence li {
  display: inline-flex;
  align-items: baseline;
  gap: var(--es-space-1);
  padding: var(--es-space-1) var(--es-space-2);
  border: 1px solid var(--es-border-lighter);
  border-radius: var(--es-radius-xs);
  background: var(--es-bg-subtle);
  font-size: var(--es-text-xs);
  max-width: 100%;
}

.cp-ev-kind {
  color: var(--es-text-tertiary);
  font-family: var(--es-font-mono);
  text-transform: uppercase;
}

.cp-evidence code {
  color: var(--es-text-regular);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  overflow-wrap: anywhere;
}

.cp-row-links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-3);
  margin-top: var(--es-space-3);
}

.cp-link {
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 500;
  text-decoration: none;
}

.cp-link:hover {
  text-decoration: underline;
}

.cp-link--demo {
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-sm);
  background: var(--es-brand-tint);
}

.cp-empty {
  padding: var(--es-space-6) var(--es-space-4);
  border: 1px dashed var(--es-border-strong);
  border-radius: var(--es-radius-md);
  text-align: center;
  color: var(--es-text-secondary);
}

.cp-empty p {
  margin: 0 0 var(--es-space-3);
}

.cp-foot {
  margin-top: var(--es-space-7);
  padding-top: var(--es-space-5);
  border-top: 1px solid var(--es-border-lighter);
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.cp-foot p {
  margin: 0;
}

.cp-foot code {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
}

.cp-foot-links {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-4);
  margin-top: var(--es-space-3);
}

.cp-foot-links a {
  color: var(--es-brand-strong);
  font-weight: 500;
  text-decoration: none;
}

.cp-foot-links a:hover {
  text-decoration: underline;
}

.cp-ledger {
  margin: var(--es-space-6) 0;
  padding: var(--es-space-5);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-lg);
  background: var(--es-bg-subtle);
}

.cp-ledger-head h2 {
  margin: 0 0 var(--es-space-2);
}

.cp-ledger-head p {
  color: var(--es-text-secondary);
  line-height: 1.7;
}

.cp-ledger-scenes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--es-space-3);
  margin: var(--es-space-4) 0;
}

.cp-ledger-scene {
  padding: var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.cp-ledger-scene h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-base);
}

.cp-ledger-scene small,
.cp-ledger-meta {
  color: var(--es-text-secondary);
  font-weight: 400;
}

.cp-ledger-scene code,
.cp-ledger-grid code {
  display: inline-block;
  margin: 0 var(--es-space-1) 0 0;
  padding: var(--es-space-1) var(--es-space-2);
  border-radius: var(--es-radius-sm);
  background: var(--es-code-bg);
  font-size: var(--es-text-xs);
  overflow-wrap: anywhere;
}

.cp-ledger-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: var(--es-space-4);
  margin-top: var(--es-space-4);
}

.cp-ledger-grid > * {
  min-width: 0;
}

.cp-ledger-grid h3,
.cp-ledger-matrix summary {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-base);
}

.cp-ledger-table-wrap {
  max-height: 420px;
  max-width: 100%;
  overflow: auto;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
}

.cp-ledger table {
  width: 100%;
  min-width: 520px;
  border-collapse: collapse;
  font-size: var(--es-text-sm);
}

.cp-ledger th,
.cp-ledger td {
  padding: var(--es-space-1) var(--es-space-2);
  border-bottom: 1px solid var(--es-border);
  text-align: left;
  vertical-align: top;
}

.cp-ledger thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--es-bg);
}

.cp-ledger-matrix {
  margin-top: var(--es-space-4);
}

.cp-level--full { color: var(--es-success-text); }
.cp-level--partial { color: var(--es-warning-text); }
.cp-level--none { color: var(--es-danger-text); }

@media (max-width: 760px) {
  .cp-ledger-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .cp-page {
    padding: var(--es-space-4) var(--es-space-4) var(--es-space-7);
  }

  .cp-hero {
    padding: var(--es-space-5) var(--es-space-4);
  }

  .cp-hero h1 {
    font-size: var(--es-text-26);
  }

  .cp-pending,
  .cp-controls,
  .cp-row {
    padding: var(--es-space-3);
  }
}
</style>
