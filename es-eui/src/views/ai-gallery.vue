<template>
  <div class="ai-gallery">
    <!-- 详情：一个通用宿主渲染单个案例（/ai-gallery/:id）。:key 保证换案例时整页重建
         （宿主的 entry 取自 data()，Vue2 不会因 prop 变化重新求值）。 -->
    <template v-if="caseId">
      <div class="ai-gallery-nav">
        <router-link to="/ai-gallery" class="ai-gallery-back">← 全部 AI 案例</router-link>
        <span v-if="entry" class="ai-gallery-hint">
          本页由 <code>src/cases/generated/registry.js</code>（manifest 生成）驱动，宿主代码不含业务规则
        </span>
      </div>
      <!-- composition@4 案例：只展示来源/取证/产物；es-eui（Vue 2.6）上生成物
           not-runnable-as-is，故本站不提供运行入口（运行页在主站 / es-pc 的 /demos/composition）。 -->
      <ai-composition-case
        v-if="entry && entry.replay === 'composition-plan' && compositionArtifacts"
        :key="caseId"
        :case-id="caseId"
        :entry="entry"
        :plan="compositionArtifacts.plan"
        :meta="compositionArtifacts.meta"
        :generated="compositionArtifacts.generated"
        run-route=""
        guide-route=""
      />
      <div v-else-if="entry && entry.replay === 'composition-plan'" class="ai-gallery-empty">
        <p>composition 案例「{{ entry.title || caseId }}」的产物未登记（登记表里没有 {{ caseId }}）</p>
      </div>
      <!-- 只有 generic 宿主才由本页渲染；custom 宿主有专属页面（如 purchase-approval →
           /ai-generated）。此前未区分，直接访问 /ai-gallery/purchase-approval 会拿
           undefined schema 渲染 EsCrudPage，整页白屏（2026-12-10 全站审计）。 -->
      <ai-case-host v-else-if="entry && entry.host && entry.host.kind === 'generic'" :key="caseId" :case-id="caseId" />
      <div v-else-if="entry" class="ai-gallery-custom" data-testid="gallery-custom-detail">
        <h1 class="ai-gallery-detail-title">{{ entry.title || caseId }}</h1>
        <div class="ai-gallery-custom-tags">
          <span class="ai-card-origin" :class="'origin-' + entry.origin">{{ originLabel(entry) }}</span>
          <span class="ai-card-claim" :class="'claim-' + siteClaim(entry)">{{ claimLabel(siteClaim(entry)) }}</span>
          <span class="ai-card-replay" :class="{ ok: isReplayable(entry.replay) }">{{ replayLabel(entry.replay) }}</span>
        </div>
        <p class="ai-gallery-custom-note">
          该案例由独立专属页 <code>{{ (entry.host && entry.host.route) || '—' }}</code> 承载：画廊这里只列出出处、本端 claim 与可下载产物；
          运行与完整取证请看专属页（画廊不复制一份宿主，也不把它说成通用案例）。
        </p>
        <dl class="ai-gallery-custom-facts">
          <div><dt>三站主张</dt><dd>{{ siteClaimText(entry) }}</dd></div>
          <div><dt>能力簇</dt><dd>{{ clusterText(entry) }}</dd></div>
          <div><dt>e2e</dt><dd>{{ entry.e2e && entry.e2e.length ? entry.e2e.join('、') : '（无浏览器 e2e；claim 封顶 compile，由静态守卫承担）' }}</dd></div>
        </dl>
        <p class="ai-gallery-custom-actions">
          <router-link :to="(entry.host && entry.host.route) || '/ai-gallery'">
            <el-button type="primary" size="mini">打开专属页面</el-button>
          </router-link>
          <router-link to="/ai-gallery"><el-button size="mini">返回画廊</el-button></router-link>
          <el-button v-if="entry.schema" size="mini" @click="download(entry.id + '.json', entry.schema)">下载 schema</el-button>
        </p>
      </div>
      <div v-else class="ai-gallery-empty">
        <h1 class="ai-gallery-detail-title">未找到案例</h1>
        <p>没有 id 为「{{ caseId }}」的案例</p>
        <router-link to="/ai-gallery"><el-button type="primary" size="mini">返回画廊</el-button></router-link>
      </div>
    </template>

    <!-- 列表：按能力簇分组（分组标题来自 manifest.clusters，单一真源）。 -->
    <template v-else>
      <header class="ai-gallery-hero">
        <span class="ai-gallery-badge">AI 与配置案例画廊</span>
        <h1>每个案例都标清出处：AI 生成 / 冻结配置 / 手写</h1>
        <p>
          全部条目来自单源 <code>docs/cases/ai-cases.json</code>。每张卡片标注 <strong>origin</strong>（AI 生成 / 冻结配置 / 手写页）、
          <strong>本端 claim</strong> 与 <strong>replay</strong>；只有 origin=ai 的条目由模型生成，其余是手写配置/手写页的确定性产物。
        </p>
        <p class="ai-gallery-legend">
          claim 分级：可交互（有 e2e） &gt; 产物可编译 &gt; 仅被度量；三站各自显示，不用三站最大值代表本端。
          replay：可机械重放 = 产物 = 编译(冻结配置) 或 真 <code>generate_composition</code>(冻结 intent)；手写页/不可重放的原因见条目。
        </p>
        <p class="ai-gallery-composition-note" data-testid="gallery-composition-note">
          其中 <router-link to="/ai-gallery/order-ops-composition"><code>order-ops-composition</code></router-link>
          是 composition@4 案例：手写 intent → 真 <code>generate_composition</code> → 与主站
          <code>/demos/composition</code> 正在运行的生成页逐字节相同，<strong>origin=config（非模型）</strong>。
          AI 组合（模型写 intent）尚无真实冻结记录：本画廊不把非 AI 来路标成 origin=ai，待真实模型会话补证。
          es-eui 为 Vue 2.6.14，组合生成物实测 not-runnable-as-is，本站只展示来源与产物。
        </p>
      </header>

      <!-- 筛选 / 搜索：只筛清单，不改变卡片内容；默认无筛选 = 全部 manifest 条目。 -->
      <div class="ai-gallery-filter" role="search" data-testid="gallery-filter">
        <label class="ai-gallery-filter-field">
          <span>搜索</span>
          <input
            v-model="query"
            type="search"
            placeholder="标题 / id / 能力簇 / 令牌"
            aria-label="搜索案例"
            data-testid="gallery-search"
          />
        </label>
        <label class="ai-gallery-filter-field">
          <span>出处</span>
          <select v-model="originFilter" data-testid="gallery-origin-filter" aria-label="按出处筛选">
            <option value="all">全部</option>
            <option value="ai">AI 生成</option>
            <option value="config">冻结配置 · 非模型</option>
            <option value="handcrafted">手写页</option>
          </select>
        </label>
        <label class="ai-gallery-filter-field">
          <span>能力簇</span>
          <select v-model="clusterFilter" data-testid="gallery-cluster-filter" aria-label="按能力簇筛选">
            <option value="all">全部</option>
            <option v-for="(label, key) in AI_CLUSTERS" :key="key" :value="key">{{ key }} {{ label }}</option>
          </select>
        </label>
        <span class="ai-gallery-filter-count" data-testid="gallery-count">{{ shownCount }} / {{ totalCount }} 例</span>
        <button v-if="hasFilter" type="button" class="ai-gallery-filter-reset" data-testid="gallery-reset" @click="resetFilters">
          清空筛选
        </button>
      </div>

      <!-- S2 组合画廊：组合（多面归并）不是一个案例页能表达的 —— 一页 18 例
           （6 个逻辑案例 × 3 端），组合事实与产物由评测同一个函数算好。 -->
      <router-link to="/ai-gallery/composition" class="ai-gallery-comp">
        <span class="ai-gallery-comp-tag">S2</span>
        <strong>组合画廊</strong>
        <span class="ai-gallery-comp-desc">
          同一份意图表如何归并成成员关系、派生动作与弹窗，三端产物逐字节对照（18 例）
        </span>
        <em>打开 →</em>
      </router-link>

      <!-- S3 工具工作流：15 次真工具调用的入参与出参（此前只有文案、没有页面）。 -->
      <router-link to="/ai-gallery/workflows" class="ai-gallery-comp">
        <span class="ai-gallery-comp-tag">S3</span>
        <strong>工具工作流</strong>
        <span class="ai-gallery-comp-desc">
          探测→出页→纠偏、脚手架→体检、接管既有表单、片段拆装、handoff 宿主区：15 次真 handler 调用，14 个此前只有文档的工具全覆盖
        </span>
        <em>打开 →</em>
      </router-link>

      <section v-for="group in groups" :key="group.key" class="ai-gallery-group">
        <h2>
          <span class="ai-gallery-cluster">{{ group.key }}</span>
          {{ group.label }}
        </h2>
        <div class="ai-gallery-grid">
          <article v-for="item in group.items" :key="item.id" class="ai-card">
                        <div class="ai-card-head">
              <span class="ai-card-origin" :class="'origin-' + item.origin">{{ originLabel(item) }}</span>
              <span class="ai-card-claim" :class="'claim-' + siteClaim(item)" :title="siteClaimText(item)">{{ claimLabel(siteClaim(item)) }}</span>
              <span class="ai-card-replay" :class="{ ok: isReplayable(item.replay) }">{{ replayLabel(item.replay) }}</span>
            </div>
            <h3>{{ item.title }}</h3>
            <p class="ai-card-id"><code>{{ item.id }}</code></p>
            <p class="ai-card-sites">{{ siteClaimText(item) }}</p>
            <p class="ai-card-tokens">
              <span v-for="t in item.tokens" :key="t" class="ai-card-token">{{ t }}</span>
            </p>
            <p class="ai-card-clusters">{{ clusterText(item) }}</p>
            <p class="ai-card-actions">
              <router-link :to="item.route">
                <el-button size="mini" type="primary">{{ cardActionLabel(item) }}</el-button>
              </router-link>
              <el-button v-if="item.schema" size="mini" @click="download(item.id + '.json', item.schema)">
                下载 schema
              </el-button>
              <el-button v-if="item.config" size="mini" @click="download(item.id + '.config.json', item.config)">
                下载配置
              </el-button>
            </p>
          </article>
        </div>
      </section>

      <div v-if="shownCount === 0" class="ai-gallery-empty" data-testid="gallery-empty">
        <p>没有匹配的案例：</p>
        <button type="button" class="ai-gallery-filter-reset" @click="resetFilters">清空筛选</button>
      </div>
    </template>
  </div>
</template>

<script>
/**
 * AI 案例画廊（es-eui：Vue 2 + Element UI）。
 *
 * 与另两站同一份逻辑：列清单（manifest 生成的 registry）、打开案例（通用宿主）、
 * 下载产物。claim 徽章只是如实显示 manifest 的值 —— 边界由 `npm run check:ai-cases` 守。
 *
 * 站点差异只在框架层：Options API、el-button 的 `size="mini"`（Element UI 称呼）、
 * 以及没有 a-empty / el-empty 一致外形，故「案例不存在」用一小段文本兜底。
 */
import { AI_CASE_LIST, AI_CASES, AI_CLUSTERS } from '@/cases/generated/registry.js'
import AiCaseHost from '../components/ai-case-host.vue'
import AiCompositionCase from '../components/ai-composition-case.vue'
// composition@4 案例产物由宿主画廊直接 import（check:ai-cases 断言 8 要求宿主引用本案例产物）。
import orderOpsCompositionPlan from '@/cases/order-ops-composition.plan.json'
import orderOpsCompositionMeta from '@/cases/order-ops-composition.meta.json'
import orderOpsCompositionGenerated from '@/cases/order-ops-composition.generated.json'

const SITE_CLAIM = 'es-eui'
const CLAIM_LABEL = { execute: '可交互（有 e2e）', compile: '产物可编译', measure: '仅被度量' }
const ORIGIN_LABEL = { ai: 'AI 生成', config: '冻结配置 · 非模型', handcrafted: '手写页' }
const SITE_LABEL = { 'es-plus-docs': '主站', 'es-pc': 'es-pc', 'es-eui': 'es-eui' }
const COMPOSITION_ARTIFACTS = {
  'order-ops-composition': {
    plan: orderOpsCompositionPlan,
    meta: orderOpsCompositionMeta,
    generated: orderOpsCompositionGenerated,
  },
}

export default {
  name: 'AiGallery',
  components: { AiCaseHost, AiCompositionCase },
  data() {
    return {
      query: '',
      originFilter: 'all',
      clusterFilter: 'all',
    }
  },
  computed: {
    caseId() {
      return this.$route.params.id ? String(this.$route.params.id) : ''
    },
    entry() {
      return this.caseId ? AI_CASES[this.caseId] || null : null
    },
    compositionArtifacts() {
      return this.caseId ? COMPOSITION_ARTIFACTS[this.caseId] || null : null
    },
    totalCount() {
      return AI_CASE_LIST.length
    },
    hasFilter() {
      return this.query.trim() !== '' || this.originFilter !== 'all' || this.clusterFilter !== 'all'
    },
    filteredCases() {
      const q = this.query.trim().toLowerCase()
      return AI_CASE_LIST.filter((c) => {
        if (this.originFilter !== 'all' && c.origin !== this.originFilter) return false
        if (this.clusterFilter !== 'all' && !(c.clusters || []).includes(this.clusterFilter)) return false
        if (!q) return true
        const hay = [
          c.id,
          c.title,
          c.origin,
          ORIGIN_LABEL[c.origin] || '',
          ...(c.tokens || []),
          ...(c.clusters || []).map((k) => k + ' ' + (AI_CLUSTERS[k] || '')),
        ]
          .join(' ')
          .toLowerCase()
        return hay.includes(q)
      })
    },
    shownCount() {
      return this.filteredCases.length
    },
    groups() {
      return Object.keys(AI_CLUSTERS)
        .map((key) => ({
          key,
          label: AI_CLUSTERS[key],
          items: this.filteredCases
            .filter((c) => c.clusters[0] === key)
            .map((c) => ({
              ...c,
              route:
                c.host.kind === 'generic' || c.replay === 'composition-plan'
                  ? '/ai-gallery/' + c.id
                  : c.host.route,
            })),
        }))
        .filter((g) => g.items.length > 0)
    },
  },
  methods: {
    originLabel(item) {
      return ORIGIN_LABEL[item.origin] || item.origin
    },
    claimLabel(claim) {
      return CLAIM_LABEL[claim] || claim
    },
    siteClaim(item) {
      return (item.sites && item.sites[SITE_CLAIM]) || item.claim
    },
    siteClaimText(item) {
      return (
        '三站主张：' +
        ['es-plus-docs', 'es-pc', 'es-eui']
          .map((k) => SITE_LABEL[k] + ' ' + (CLAIM_LABEL[(item.sites && item.sites[k]) || item.claim] || item.claim))
          .join(' · ')
      )
    },
    replayLabel(kind) {
      return (
        {
          'frozen-config': '可机械重放',
          'composition-plan': '可机械重放',
          handcrafted: '手写页',
          unavailable: '不可重放',
        }[kind] || kind
      )
    },
    isReplayable(kind) {
      return kind === 'frozen-config' || kind === 'composition-plan'
    },
    cardActionLabel(item) {
      return item.replay === 'composition-plan' ? '查看案例' : item.host.kind === 'generic' ? '打开案例' : '打开专属页'
    },
    resetFilters() {
      this.query = ''
      this.originFilter = 'all'
      this.clusterFilter = 'all'
    },
    clusterText(item) {
      return (item.clusters || []).map((k) => (k + ' ' + (AI_CLUSTERS[k] || '')).trim()).join(' · ')
    },
    /** 下载纯 JSON 产物（内存 Blob，不需要把文件发布到 public/）。 */
    download(name, data) {
      if (!data) return
      const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      URL.revokeObjectURL(url)
    },
  },
}
</script>

<style lang="scss" scoped>
.ai-gallery {
  max-width: 1200px;
  margin: 0 auto;
  padding: 8px clamp(12px, 3vw, 32px) 48px;
}

.ai-gallery-hero {
  padding: 16px 0;
  border-bottom: 1px solid #ebeef5;

  h1 {
    font-size: 24px;
    margin: 8px 0 10px;
    color: #1a1a2e;
  }

  p {
    color: #606266;
    line-height: 1.9;
    margin: 6px 0;
  }
}

.ai-gallery-badge {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 10px;
  font-size: 12px;
  color: #fff;
  background: var(--es-brand-strong);
}

.ai-gallery-legend {
  font-size: 13px;
  color: #909399;
}

.ai-gallery-composition-note {
  margin: var(--es-space-3) 0 var(--es-space-1);
  padding: var(--es-space-2) var(--es-space-3);
  border-left: 3px solid var(--es-brand-primary);
  border-radius: var(--es-radius-xs);
  background: var(--es-bg-subtle);
  font-size: var(--es-text-sm);
  line-height: 1.85;
}

.ai-gallery-filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-2) var(--es-space-4);
  margin: var(--es-space-3) 0 var(--es-space-1);
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg-subtle);
}

.ai-gallery-filter-field {
  display: inline-flex;
  align-items: center;
  gap: var(--es-space-1);
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);

  input,
  select {
    height: 28px;
    min-width: 0;
    padding: 0 var(--es-space-2);
    border: 1px solid var(--es-border);
    border-radius: var(--es-radius-xs);
    background: var(--es-bg);
    color: var(--es-text-primary);
    font-size: var(--es-text-xs);
  }

  input {
    width: 190px;
    max-width: 100%;
  }
}

.ai-gallery-filter-count {
  margin-left: auto;
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
  font-variant-numeric: tabular-nums;
}

.ai-gallery-filter-reset {
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-xs);
  background: var(--es-bg);
  color: var(--es-brand-strong);
  font-size: var(--es-text-xs);
  cursor: pointer;

  &:hover {
    border-color: var(--es-brand-primary);
  }
}

.ai-gallery-comp {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin: 14px 0 4px;
  padding: 10px 14px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fafafa;
  color: inherit;
  text-decoration: none;

  &:hover {
    border-color: var(--es-brand-strong);
  }

  .ai-gallery-comp-tag {
    margin-right: 10px;
    padding: 1px 8px;
    border-radius: 8px;
    font-size: 12px;
    color: #fff;
    background: var(--es-brand-strong);
  }

  strong {
    margin-right: 10px;
  }

  .ai-gallery-comp-desc {
    font-size: 13px;
    color: #909399;
  }

  em {
    margin-left: auto;
    font-style: normal;
    color: var(--es-brand-strong);
  }
}

.ai-gallery-chip {
  padding: 0 6px;
  border-radius: 4px;
  background: #fafafa;
  font-size: 12px;

  &.ok {
    color: var(--es-success-text);
    background: var(--es-success-tint);
  }
}

.ai-gallery-group {
  margin-top: 26px;

  h2 {
    font-size: 16px;
    color: #1a1a2e;
    margin: 0 0 12px;
  }
}

.ai-gallery-cluster {
  display: inline-block;
  min-width: 34px;
  margin-right: 6px;
  font-family: monospace;
  color: var(--es-brand-primary, #409eff);
}

.ai-gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
  gap: 14px;
}

.ai-card {
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 14px 16px;
  background: #fff;

  h3 {
    font-size: 15px;
    margin: 8px 0 4px;
    color: #1a1a2e;
  }
}

.ai-card-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}

.ai-card-claim {
  padding: 1px 8px;
  border-radius: 8px;
  color: #fff;
  background: var(--es-brand-primary);

  &.claim-compile {
    background: var(--es-success);
  }

  &.claim-measure {
    background: var(--es-text-secondary);
  }
}

.ai-card-replay {
  color: #909399;

  &.ok {
    color: var(--es-success-text);
  }
}

.ai-card-id,
.ai-card-tokens {
  margin: 4px 0;
  font-size: 12px;
  color: #909399;
}

.ai-card-token {
  display: inline-block;
  margin-right: 6px;
  padding: 0 6px;
  border-radius: 4px;
  background: #fafafa;
  font-family: monospace;
}

.ai-card-actions {
  margin: 10px 0 0;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.ai-gallery-nav {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #ebeef5;
  margin-bottom: 8px;
}

.ai-gallery-back {
  font-size: 13px;
  color: var(--es-brand-primary, #409eff);
  text-decoration: none;
}

.ai-gallery-hint {
  font-size: 12px;
  color: #909399;
}

.ai-gallery-empty {
  padding: 40px 0;
  text-align: center;
  color: #909399;
}

/* 专属页信息态（custom 宿主）与 composition 详情共用：详情页必须有一个 h1 作为页面主标题。 */
.ai-gallery-detail-title {
  margin: var(--es-space-4) 0 var(--es-space-3);
  font-size: var(--es-text-3xl);
  line-height: 1.35;
  color: var(--es-text-primary);
}

/* custom 宿主（flagship / purchase / fragment）：不是空态，而是「出处 + claim + e2e + 专属页 CTA」。 */
.ai-gallery-custom {
  padding: var(--es-space-3) 0 var(--es-space-4);
}
.ai-gallery-custom-tags {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-2);
}
.ai-gallery-custom-note {
  margin: var(--es-space-1) 0 var(--es-space-3);
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-secondary);
}
.ai-gallery-custom-facts {
  display: grid;
  gap: var(--es-space-1);
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-sm);
}
.ai-gallery-custom-facts div {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
}
.ai-gallery-custom-facts dt {
  min-width: 84px;
  color: var(--es-text-secondary);
}
.ai-gallery-custom-facts dd {
  margin: 0;
}
.ai-gallery-custom-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin: 0;
}

</style>
