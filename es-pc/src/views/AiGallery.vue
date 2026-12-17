<template>
  <div class="ai-gallery">
    <!-- 详情：一个通用宿主渲染单个案例（/ai-gallery/:id）。 -->
    <template v-if="caseId">
      <div class="ai-gallery-nav">
        <router-link to="/ai-gallery" class="ai-gallery-back">← 全部 AI 案例</router-link>
        <span v-if="entry" class="ai-gallery-hint">
          本页由 <code>src/cases/generated/registry.js</code>（manifest 生成）驱动，宿主代码不含业务规则
        </span>
      </div>
      <!-- :key 绑 caseId：/ai-gallery/a → /ai-gallery/b 复用同一路由组件，不重建宿主的话
           <es-crud-page> 会拿旧的 schema 实例配新的 columns —— 表头变了、行还是上一个案例的
           （实测表现：新列全渲染成「-」）。三端一致，语出 es-eui 的同名写法。 -->
      <!-- 只有 generic 宿主的案例才由本页渲染；custom 宿主有专属页面（如
           purchase-approval → /ai-generated）。此前未区分，直接访问
           /ai-gallery/purchase-approval 会拿 undefined schema 渲染 EsCrudPage，
           整页白屏 + es-crud-page.vue 抛 formItems 错误（2026-12-10 审计）。 -->
      <ai-case-host v-if="entry && entry.host?.kind === 'generic'" :key="caseId" :case-id="caseId" />
      <a-empty
        v-else-if="entry"
        :description="`案例「${entry.title || caseId}」有独立专属页面，不在通用画廊详情内`"
      >
        <router-link :to="entry.host?.route || '/ai-gallery'">
          <a-button type="primary">打开专属页面</a-button>
        </router-link>
      </a-empty>
      <a-empty v-else :description="`没有 id 为「${caseId}」的案例`">
        <router-link to="/ai-gallery"><a-button type="primary">返回画廊</a-button></router-link>
      </a-empty>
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
          replay：可机械重放 = 产物 = 编译(冻结配置)；手写页/不可重放的原因见条目。
        </p>
      </header>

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
              <span class="ai-card-claim" :class="'claim-' + siteClaim(item)" :title="siteClaimText(item)">{{ CLAIM_LABEL[siteClaim(item)] }}</span>
              <span class="ai-card-replay" :class="{ ok: item.replay === 'frozen-config' }">{{ replayLabel(item.replay) }}</span>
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
                <a-button size="small" type="primary">{{ item.host.kind === 'generic' ? '打开案例' : '打开专属页' }}</a-button>
              </router-link>
              <a-button v-if="item.schema" size="small" @click="download(`${item.id}.json`, item.schema)">
                下载 schema
              </a-button>
              <a-button v-if="item.config" size="small" @click="download(`${item.id}.config.json`, item.config)">
                下载配置
              </a-button>
            </p>
          </article>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
/**
 * AI 案例画廊（es-pc：Vue3 + Ant Design Vue）。
 *
 * 与主文档站同一份逻辑：列清单（manifest 生成的 registry）、打开案例（通用宿主）、
 * 下载产物。claim 徽章只是如实显示 manifest 的值 —— 边界由 `npm run check:ai-cases` 守。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AiCaseHost from '@/components/AiCaseHost.vue'
import { AI_CASE_LIST, AI_CASES, AI_CLUSTERS } from '@/cases/generated/registry.js'

const route = useRoute()
const caseId = computed(() => (route.params.id ? String(route.params.id) : ''))
const entry = computed(() => (caseId.value ? AI_CASES[caseId.value] ?? null : null))

const SITE_CLAIM = 'es-pc'
const CLAIM_LABEL = { execute: '可交互（有 e2e）', compile: '产物可编译', measure: '仅被度量' }
const ORIGIN_LABEL = { ai: 'AI 生成', config: '冻结配置 · 非模型', handcrafted: '手写页' }
const SITE_LABEL = { 'es-plus-docs': '主站', 'es-pc': 'es-pc', 'es-eui': 'es-eui' }
const originLabel = (item) => ORIGIN_LABEL[item.origin] || item.origin
const siteClaim = (item) => (item.sites && item.sites[SITE_CLAIM]) || item.claim
const siteClaimText = (item) =>
  '三站主张：' +
  ['es-plus-docs', 'es-pc', 'es-eui']
    .map((k) => `${SITE_LABEL[k]} ${CLAIM_LABEL[(item.sites && item.sites[k]) || item.claim] || item.claim}`)
    .join(' · ')
const replayLabel = (kind) => ({ 'frozen-config': '可机械重放', handcrafted: '手写页', unavailable: '不可重放' }[kind] || kind)
const clusterText = (item) => (item.clusters || []).map((k) => `${k} ${AI_CLUSTERS[k] || ''}`.trim()).join(' · ')

const groups = computed(() =>
  Object.entries(AI_CLUSTERS)
    .map(([key, label]) => ({
      key,
      label,
      items: AI_CASE_LIST.filter((c) => c.clusters[0] === key).map((c) => ({
        ...c,
        route: c.host.kind === 'generic' ? `/ai-gallery/${c.id}` : c.host.route,
      })),
    }))
    .filter((g) => g.items.length > 0)
)

/** 下载纯 JSON 产物（内存 Blob，不需要把文件发布到 public/）。 */
function download(name, data) {
  if (!data) return
  const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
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
  border-bottom: 1px solid #f0f0f0;

  h1 {
    font-size: 24px;
    margin: 8px 0 10px;
    color: var(--es-text-primary);
  }

  p {
    color: var(--es-text-secondary);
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
  background: linear-gradient(135deg, var(--es-brand-primary), var(--es-brand-accent));
}

.ai-gallery-legend {
  font-size: 13px;
  color: #8c8c8c;
}

.ai-gallery-comp {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin: 14px 0 4px;
  padding: 10px 14px;
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  background: var(--es-fill-light);
  color: inherit;
  text-decoration: none;

  &:hover {
    border-color: var(--es-brand-primary);
  }

  .ai-gallery-comp-tag {
    padding: 1px 8px;
    border-radius: 8px;
    font-size: 12px;
    color: #fff;
    background: linear-gradient(135deg, var(--es-brand-primary), var(--es-brand-accent));
  }

  .ai-gallery-comp-desc {
    font-size: 13px;
    color: #8c8c8c;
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
  background: var(--es-fill-light);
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
    color: var(--es-text-primary);
    margin: 0 0 12px;
  }
}

.ai-gallery-cluster {
  display: inline-block;
  min-width: 34px;
  margin-right: 6px;
  font-family: monospace;
  color: #1677ff;
}

.ai-gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
  gap: 14px;
}

.ai-card {
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  padding: 14px 16px;
  background: var(--es-bg);

  h3 {
    font-size: 15px;
    margin: 8px 0 4px;
    color: var(--es-text-primary);
  }
}

.ai-card-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}

/* 填充式状态胶囊：白字压亮色在暗色下只有 1.9–2.8:1。
   浅色用加深一档的实色（白字 5.0+），深色反过来用浅色底 + 深色墨字。 */
.ai-card-claim {
  padding: 1px 8px;
  border-radius: 8px;
  color: #fff;
  background: var(--es-brand-strong);

  &.claim-compile {
    background: var(--es-success-text);
  }

  &.claim-measure {
    background: var(--es-text-secondary);
  }

  .dark & {
    color: var(--es-brand-tint);
    background: var(--es-brand-strong);

    &.claim-compile {
      color: var(--es-success-tint);
      background: var(--es-success);
    }

    &.claim-measure {
      color: var(--es-bg);
    }
  }
}

.ai-card-replay {
  color: #8c8c8c;

  &.ok {
    color: var(--es-success-text);
  }
}

.ai-card-id,
.ai-card-tokens {
  margin: 4px 0;
  font-size: 12px;
  color: #8c8c8c;
}

.ai-card-token {
  display: inline-block;
  margin-right: 6px;
  padding: 0 6px;
  border-radius: 4px;
  background: var(--es-fill-light);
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
  border-bottom: 1px solid #f0f0f0;
  margin-bottom: 8px;
}

.ai-gallery-back {
  font-size: 13px;
  color: #1677ff;
  text-decoration: none;
}

.ai-gallery-hint {
  font-size: 12px;
  color: #8c8c8c;
}

</style>
