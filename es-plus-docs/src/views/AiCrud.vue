<template>
  <div class="ai-crud-page">
    <div class="ai-crud-header">
      <h1 class="ai-crud-title">{{ t('aiCrud.title') }}</h1>
      <p class="ai-crud-banner">{{ t('aiCrud.banner') }}</p>
      <!--
        这条提示只在**真的会用 AI 路径**时才出现（已填 Key 且 base 仍指向 dev 代理）。
        此前是「只要 base 是 /openai 就显示」，而那是默认值 —— 于是每个访客首屏第一眼
        看到的都是「生产环境需自备 CORS 网关」。没填 Key 的人走的是本地规则引擎，
        与这条提示毫不相干，不该被它挡住；设置弹窗里的说明已经覆盖了他们。
      -->
      <el-alert
        v-if="isDevProxyBase && useAI"
        class="ai-crud-proxy-notice"
        type="warning"
        :closable="false"
        show-icon
      >
        <template #title>{{ t('aiCrud.proxyNotice') }}</template>
      </el-alert>
      <div class="ai-crud-toolbar">
        <!-- 引擎标签跟随**实际**走通的路径，而不是「有没有填 key」：
             填了 key 但 OpenAI 报错时会回退到规则引擎，此时标「AI 引擎」就是假话。 -->
        <el-tooltip :disabled="!fallbackReason" :content="fallbackReason || ''" placement="bottom">
          <el-tag :type="engineTag.type" class="engine-tag" data-testid="engine-tag">{{ engineTag.label }}</el-tag>
        </el-tooltip>
        <!-- 渲染端选择：es-plus 的头号卖点是「同一份配置 → 三端」，不带这个开关的
             生成器演示只能说明「自然语言 → 一个 Vue 3 页面」。选择会同时作用于
             离线（generateCrudSchema 的 target 参数）与 AI（覆盖 config.target）两条路径。 -->
        <div class="target-picker">
          <span class="target-label">{{ t('aiCrud.targetLabel') }}</span>
          <el-radio-group v-model="target" size="small">
            <el-radio-button
              v-for="opt in TARGETS"
              :key="opt.value"
              :value="opt.value"
            >{{ opt.label }}</el-radio-button>
          </el-radio-group>
        </div>
        <el-button data-testid="replay-open" @click="openReplay" :icon="VideoPlay">{{ t('aiCrud.replayOpen') }}</el-button>
        <el-button @click="showSettings = true" :icon="Setting">{{ t('aiCrud.settings') }}</el-button>
      </div>
    </div>

    <el-alert
      v-if="engine === 'rule-fallback' && fallbackReason"
      type="warning"
      :closable="false"
      show-icon
      class="fallback-banner"
      data-testid="fallback-banner"
    >
      <template #title>{{ t('aiCrud.fallbackBannerTitle') }}</template>
      <div class="fallback-banner__body">
        <span>{{ fallbackReason }}</span>
        <el-button link type="primary" @click="showSettings = true">
          {{ t('aiCrud.openSettings') }}
        </el-button>
      </div>
    </el-alert>

    <div class="ai-crud-content">
      <!-- Left: chat + preset picker -->
      <div class="ai-crud-chat-pane">
        <ChatComposer
          :messages="messages"
          :loading="loading"
          :presets="visiblePresets"
          @send="handleSend"
          @select-preset="handlePreset"
          @reset="handleReset"
          @abort="handleAbort"
          @highlight-traces="handleHighlight"
        />
      </div>

      <!-- Right: tabs (trace default) -->
      <div class="ai-crud-output-pane">
        <el-tabs v-model="activeTab" class="output-tabs">
          <el-tab-pane :label="t('aiCrud.tabTrace')" name="trace">
            <!-- 生成成功后自动切到预览（见 runFlow）；用户切回 Trace 时仍可一键回到成品。 -->
            <TraceTab
              :traces="traces"
              :highlighted-ids="highlightedIds"
              :has-preview="!!generatedCode"
              @view-preview="activeTab = 'preview'"
            />
          </el-tab-pane>

          <el-tab-pane :label="t('aiCrud.tabPreview')" name="preview">
            <div class="preview-area" data-testid="preview-area" v-if="fragmentResult || previewSchema">
              <!-- 离线兜底的边界：规则引擎与 CLI `es-plus create` 同源，只产 CRUD 整页。
                   不说这句话，用户会以为「只做一个表单」被生成错了。 -->
              <el-alert
                v-if="showOfflineScope"
                type="info"
                :closable="false"
                show-icon
                class="feature-hints"
                :title="t('aiCrud.offlineScopeNote')"
              />
              <!-- 已知边界（配置里有、预览画不出来）：来自 shared 的
                   describeUnrenderedFeatures，与 MCP 工具摘要同一份判据。
                   与「生成器丢了需求」严格区分 —— 后者是 bug，前者是事实。 -->
              <el-alert
                v-if="previewHints.length > 0"
                type="warning"
                :closable="false"
                show-icon
                class="feature-hints"
              >
                <template #title>
                  <strong>{{ t('aiCrud.hintsTitle') }}</strong>
                </template>
                <ul class="feature-hints-list">
                  <li v-for="(h, idx) in previewHints" :key="idx">{{ h }}</li>
                </ul>
              </el-alert>
              <!-- 生成路径**表达不了**的诉求（如 schema 无法内联的 render）：
                   产物里已经不存在，必须与上面的「预览边界」分开说。 -->
              <el-alert
                v-if="previewWarnings.length > 0"
                type="info"
                :closable="false"
                show-icon
                class="feature-hints"
              >
                <template #title>
                  <strong>{{ t('aiCrud.warningsTitle') }}</strong>
                </template>
                <ul class="feature-hints-list">
                  <li v-for="(w, idx) in previewWarnings" :key="idx">{{ w }}</li>
                </ul>
              </el-alert>
              <!-- B1/B2：需求覆盖 + 欠定决策。放在预览上方，因为它们是「这份产物与
                   你原话的关系」，不是预览渲染的边界。 -->
              <el-alert
                v-if="coverage && coverage.detected.length > 0"
                type="warning"
                :closable="false"
                show-icon
                class="feature-hints"
                data-testid="coverage-panel"
              >
                <template #title>
                  <strong>
                    {{ t('aiCrud.coverageTitle', { covered: coverage.covered.length, total: coverage.detected.length }) }}
                  </strong>
                </template>
                <ul class="feature-hints-list">
                  <li v-for="m in coverage.missing" :key="m.token">{{ m.token }} — {{ m.evidence }}</li>
                  <li v-for="u in coverage.unsupported" :key="u.token">{{ u.token }}（声明式 schema 不支持）</li>
                </ul>
              </el-alert>
              <el-alert
                v-if="assumptions.length > 0"
                type="info"
                :closable="false"
                show-icon
                class="feature-hints"
                data-testid="assumptions-panel"
              >
                <template #title>
                  <strong>{{ t('aiCrud.assumptionsTitle', { n: assumptions.length }) }}</strong>
                </template>
                <ul class="feature-hints-list">
                  <li v-for="a in assumptions.slice(0, 3)" :key="a.path">{{ a.question }}</li>
                </ul>
                <p class="coverage-hint">{{ t('aiCrud.assumptionsHint') }}</p>
              </el-alert>
              <!-- 预览渲染的是**生成物本身**：整页交给真正的 es-crud-page；单场景
                   片段交给片段预览（同一份 fields 经 buildFormItem/buildTableColumn）。 -->
              <FragmentPreview
                v-if="fragmentResult"
                :key="`frag-${previewKey}`"
                :kind="fragmentResult.kind"
                :config="fragmentResult.config"
              />
              <es-crud-page
                v-else
                :key="`crud-${previewKey}`"
                :schema="previewSchema"
                :http-request="mockHttpRequest"
                auto-load
              />
            </div>
            <div v-else class="empty-state">
              <el-empty :description="t('aiCrud.emptyPreview')" />
            </div>
          </el-tab-pane>

          <el-tab-pane :label="t('aiCrud.tabCode')" name="code">
            <div class="code-area" v-if="generatedCode">
              <!-- 把本次实际使用的渲染端与对应包名摆在代码上方：这是「同一份配置 → 三端」
                   最直接的证据 —— 切一次渲染端，这里的 import 包名就会变。 -->
              <div class="code-meta">
                <span class="code-target">
                  {{ t('aiCrud.codeTarget') }}
                  <el-tag size="small" type="primary">{{ generatedTarget }}</el-tag>
                </span>
                <code class="code-pkg">{{ generatedPkg }}</code>
              </div>
              <!-- schema 模式真实产出是**两个文件**：App.vue（含模板）+ schema.ts（数据）。
                   只展示一个文件会让人以为「没生成组件模板」，故按文件切换。 -->
              <el-radio-group
                v-if="codeFiles.length > 1"
                v-model="activeCodeName"
                size="small"
                class="code-files"
                data-testid="code-file-switcher"
              >
                <el-radio-button v-for="f in codeFiles" :key="f.name" :label="f.name">
                  {{ f.name }}
                </el-radio-button>
              </el-radio-group>
              <!-- 复用 DemosComposition / UseComposition 同一份 CodePanel：行号 + 复制 + 下载；
                   每个生成文件按自己的文件名下载，不另造一套复制/下载实现（M-06）。 -->
              <CodePanel
                :code="activeCode"
                :label="activeCodeName || 'App.vue'"
                :download-name="activeCodeName || 'App.vue'"
                testid="ai-code"
              />
            </div>
            <div v-else class="empty-state">
              <el-empty :description="t('aiCrud.emptyCode')" />
            </div>
          </el-tab-pane>

          <el-tab-pane :label="t('aiCrud.tabJson')" name="json">
            <div class="code-area" v-if="generatedConfig">
              <CodePanel
                :code="jsonText"
                label="config.json"
                lang="json"
                download-name="config.json"
                testid="ai-json"
              />
            </div>
            <div v-else class="empty-state">
              <el-empty :description="t('aiCrud.emptyJson')" />
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </div>

    <!-- 冻结配置回放：零 key、零成本的「AI 路径」演示（只列 origin=ai 的冻结配置）。
         它重放的是模型生成后冻结下来的配置，仍走同一条校验/生成/预览链路 ——
         页面上必须写清「这是回放 / 不是刚调用模型」，且不得把 config-origin 手写配置混进来。 -->
    <el-dialog v-model="showReplay" :title="t('aiCrud.replayTitle')" width="560px">
      <el-alert type="info" :closable="false" show-icon style="margin-bottom: 16px">
        {{ t('aiCrud.replayDialogNotice') }}
      </el-alert>
      <el-select
        v-model="replayId"
        :loading="replayLoading"
        :placeholder="t('aiCrud.replayPick')"
        style="width: 100%"
        data-testid="replay-select"
      >
        <el-option v-for="e in replayEntries" :key="e.id" :label="e.title" :value="e.id" />
      </el-select>
      <p v-if="selectedReplay" class="replay-meta" data-testid="replay-meta">
        {{ t('aiCrud.replayMeta', { model: selectedReplay.model || '—', date: selectedReplay.generatedAt || '—' }) }}
      </p>
      <template #footer>
        <el-button @click="showReplay = false">{{ t('aiCrud.cancel') }}</el-button>
        <el-button
          type="primary"
          :disabled="!replayId || loading"
          data-testid="replay-run"
          @click="handleReplay"
        >
          {{ t('aiCrud.replayRun') }}
        </el-button>
      </template>
    </el-dialog>

    <!-- AI Settings Dialog (unchanged) -->
    <el-dialog v-model="showSettings" :title="t('aiCrud.settings')" width="500px">
      <el-form label-position="top">
        <!-- 中继模式下「请自备 CORS 网关」这句话是错的：本站代理已经就位。
             两种宿主给两种说明，而不是一句永远正确、实际无用的免责声明。 -->
        <el-alert
          v-if="RELAY_MODE"
          type="success"
          :closable="false"
          show-icon
          class="relay-notice"
          style="margin-bottom: 16px"
        >
          {{ t('aiCrud.relayNotice') }}
        </el-alert>
        <el-alert
          v-else
          type="info"
          :closable="false"
          show-icon
          style="margin-bottom: 16px"
        >
          {{ t('aiCrud.settingsAlert') }}
        </el-alert>
        <el-form-item label="API Key">
          <el-input v-model="aiConfig.apiKey" placeholder="sk-..." show-password />
        </el-form-item>
        <el-form-item label="Base URL">
          <el-input v-model="aiConfig.baseUrl" placeholder="/openai/v1 或 https://your-gateway.example.com/v1" />
        </el-form-item>
        <el-form-item label="Model">
          <el-input v-model="aiConfig.model" placeholder="gpt-4o-mini" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showSettings = false">{{ t('aiCrud.cancel') }}</el-button>
        <el-button type="primary" :loading="settingsSaving" @click="saveSettings">{{ t('aiCrud.save') }}</el-button>
      </template>
    </el-dialog>
    <p class="ai-crud-model-note" data-testid="demo-model-note">
      {{ t('aiCrud.modelNote', { demo: aiConfig.model || DEFAULT_AI_MODEL }) }}
    </p>
  </div>
</template>

<script setup lang="tsx">
import { ref, reactive, computed, watch, getCurrentInstance } from 'vue'
import { useI18n } from 'vue-i18n'
// S16：读 ?target= 预设（hash 路由下 query 在 hash 里，只能用 route.query）
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Setting, VideoPlay } from '@element-plus/icons-vue'
import { EsCrudPage } from 'es-plus'
import { mcpFlow, type ChatMessage, type ReplaySource, type TraceEntry } from '@/utils/mcp-flow'
// 「免 key（中继）」/「本地代理」/「自带网关」三种宿主的唯一判断处
import { resolveAiEndpoint, probeAiEndpoint, normalizeAiBaseUrl } from '@/utils/ai-endpoint'
// 渲染端选项与称呼来自三站清单（与顶栏切换器、案例卡互链同一份）
import { SITES } from '@/utils/sites'
import type { StructuredCrudConfig, TargetFramework } from '@es-plus/shared'
import { PRESETS, type Preset } from '@/utils/preset-examples'
import ChatComposer from '@/components/ai-crud/ChatComposer.vue'
import FragmentPreview from '@/components/ai-crud/FragmentPreview.vue'
import TraceTab from '@/components/ai-crud/TraceTab.vue'
// 代码/JSON 的复制 + 下载复用同一份 CodePanel（DemosComposition / UseComposition 也在用）
import CodePanel from '@/components/composition/CodePanel.vue'
// vxe 引擎按需加载（344 KB gz 不在 /ai-crud 的首屏预算里；只有产物真的用 vxe 时才拉）
import { ensureVxe } from '@/utils/vxe-loader'

const { t, locale } = useI18n()

// 产物要 vxe 时用它按需注册。setup 期取一次 —— 之后事件回调里 getCurrentInstance() 为 null。
const appInstance = getCurrentInstance()?.appContext.app

// ─── chat / trace state ──────────────────────────────────────────────────
const messages = ref<ChatMessage[]>([])
const traces = ref<TraceEntry[]>([])
const highlightedIds = ref<string[]>([])
const loading = ref(false)
const activeTab = ref<'trace' | 'preview' | 'code' | 'json'>('trace')

// Last AI-mode StructuredCrudConfig — only set when AI path succeeded; used to
// seed next-turn AI context. Offline path leaves this null (offline runs are
// stateless because there's no model to leverage prior context anyway).
const currentStructuredConfig = ref<StructuredCrudConfig | null>(null)

let abortController: AbortController | null = null

// ─── derived display state (drives the 3 right-side tabs) ─────────────────
const generatedCode = ref('')
/**
 * 生成代码的多文件视图。schema 模式真实产物 = `App.vue`（wrapper SFC，含模板）
 * + `schema.ts`（pageSchema 数据）；`generatedCode` 只是其中一个文件。
 */
const codeFiles = ref<Array<{ name: string; content: string }>>([])
const activeCodeName = ref('')
const activeCode = computed(
  () => codeFiles.value.find((f) => f.name === activeCodeName.value)?.content ?? generatedCode.value,
)
const generatedConfig = ref<unknown>(null)
const jsonText = computed(() => (generatedConfig.value ? JSON.stringify(generatedConfig.value, null, 2) : ''))
/**
 * 实时预览的数据源：**生成物本身的 CrudPageSchema**，交给 `<es-crud-page>` 渲染。
 * 不在浏览器里另做字段映射 —— 预览与「生成代码」必须是同一份 schema 的两种视图。
 */
const previewSchema = ref<any>(null)
/**
 * 单场景片段的产物（表格 / 表单 / 弹窗）。与 previewSchema 互斥：整页走
 * `<es-crud-page>`，片段走 `<FragmentPreview>`。此前所有诉求都被塞进整页预览，
 * 「只做一个筛选表单」的用户会看到一整套 CRUD 外壳并以为生成错了。
 */
const fragmentResult = ref<{
  kind: 'table' | 'form' | 'dialog'
  config: Record<string, any>
  code: string
  summary: string
} | null>(null)
/** 强制重挂载：同一份 schema 再次生成时也要重建组件内部状态（分页/弹窗） */
const previewKey = ref(0)
const mockData = ref<any[]>([])
/**
 * 配置里有、但实时预览画不出来 / 需宿主补一步的事实（shared 的
 * describeUnrenderedFeatures 是唯一判据）。与「生成器丢了需求」严格区分。
 */
const previewHints = ref<string[]>([])
/** 本次生成被降级/剥离的诉求（如 schema 无法内联的 render） */
const previewWarnings = ref<string[]>([])
/** B1/B2：需求覆盖与欠定决策（AI 路径；无 spec 时为空）。 */
const coverage = ref<{ detected: unknown[]; covered: unknown[]; missing: { token: string; evidence: string }[]; unsupported: { token: string }[] } | null>(null)
const assumptions = ref<{ path: string; question: string }[]>([])
/**
 * 本次**实际**走通的引擎。标签不能只看「有没有填 key」：
 * 填了 key 但 OpenAI 报错时走的是规则引擎，标成「AI 引擎」就是假话。
 */
const engine = ref<'ai' | 'rule' | 'rule-fallback' | 'replay' | null>(null)
const fallbackReason = ref<string | undefined>(undefined)
/**
 * 本次回放的来源。`ai` = 模型生成后冻结的配置（录制回放）；
 * `config` = 手写冻结配置（从画廊「回放」深链进来时）—— 两者都走同一条生成/预览管线，
 * 但标签必须如实区分，不能把非模型配置说成「AI 冻结配置」。
 */
const replayOrigin = ref<'ai' | 'config'>('ai')

/**
 * 是否展示「离线只产 CRUD 整页」的边界说明。
 * 回放走的是 AI 链路（能出片段与复杂配置），所以它与 ai 一样不算离线。
 */
const showOfflineScope = computed(() =>
  engine.value ? engine.value !== 'ai' && engine.value !== 'replay' : !useAI.value,
)

/**
 * 引擎标签：`null`（还没生成）时按「是否填了 key」预告，一旦有结果就**只信事实**。
 * 回放必须单独成一种标签 —— 它展示的是真管线的输出，但不是这一次的模型回答。
 */
const engineTag = computed<{ label: string; type: 'success' | 'info' | 'warning' | 'primary' }>(() => {
  if (engine.value === 'ai') return { label: t('aiCrud.engineAi'), type: 'success' }
  if (engine.value === 'replay') {
    return replayOrigin.value === 'config'
      ? { label: t('aiCrud.engineReplayConfig'), type: 'primary' }
      : { label: t('aiCrud.engineReplay'), type: 'primary' }
  }
  if (engine.value === 'rule') return { label: t('aiCrud.engineRule'), type: 'info' }
  if (engine.value === 'rule-fallback') {
    return { label: t('aiCrud.engineRuleFallback'), type: 'warning' }
  }
  return useAI.value
    ? { label: t('aiCrud.engineAi'), type: 'success' }
    : { label: t('aiCrud.engineRule'), type: 'info' }
})

/**
 * 预览用的假接口。
 *
 * 响应形状必须匹配 es-table 的**默认**字段映射（core 的
 * `DEFAULT_CONFIG_FORM_FIELD_OUT`：列表 `rows`、总数 `records`），
 * 不是 `{data,total}` —— 后者会被 formatConfigOut 判成空列表，
 * 于是「预览有表头没数据」。真实项目里在 apiParams.configFormOut 里覆盖。
 */
const mockHttpRequest = () =>
  Promise.resolve({ rows: mockData.value, records: mockData.value.length })

// ─── AI config ──────────────────────────────────────────────────────────
/**
 * Base URL 的默认值必须区分「本地」与「线上」：
 *
 *  - 本地 `npm run dev` 有 vite 同源代理（/openai → api.openai.com），可以直接用；
 *  - 线上是纯静态托管（GitHub Pages），**没有代理** —— 默认给 `/openai/v1`
 *    等于给每个访客一个必然 404 的默认值。
 *
 * 所以线上默认留空（强制用户填自己的 CORS 网关），或用构建时注入的
 * `VITE_AI_BASE_URL`（部署了 infra/ai-relay 时配 `VITE_AI_RELAY=true`，
 * 访客就**不需要**自备 key）。判断集中在 `resolveAiEndpoint`，本站只有这一处。
 * Key 永不落盘（只在内存），base/model 落 localStorage 以免每次重填。
 */
const AI_ENDPOINT = resolveAiEndpoint({
  VITE_AI_BASE_URL: import.meta.env.VITE_AI_BASE_URL as string | undefined,
  VITE_AI_MODEL: import.meta.env.VITE_AI_MODEL as string | undefined,
  VITE_AI_RELAY: import.meta.env.VITE_AI_RELAY as string | undefined,
  DEV: import.meta.env.DEV,
})
const RELAY_MODE = AI_ENDPOINT.relay
const DEFAULT_AI_BASE = AI_ENDPOINT.baseUrl
const DEFAULT_AI_MODEL = AI_ENDPOINT.model
const AI_CONFIG_STORAGE_KEY = 'es-plus:ai-endpoint'

function loadSavedEndpoint(): { baseUrl?: string; model?: string } {
  try {
    const raw = localStorage.getItem(AI_CONFIG_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as { baseUrl?: string; model?: string }) : {}
  } catch {
    return {}
  }
}
const savedEndpoint = loadSavedEndpoint()

const aiConfig = reactive({
  apiKey: '',
  baseUrl: savedEndpoint.baseUrl ?? DEFAULT_AI_BASE,
  model: savedEndpoint.model ?? DEFAULT_AI_MODEL,
})
// 中继模式免 key：密钥在中继侧，浏览器发的是「无 Authorization」的同源请求。
// 其余情况（本地代理 / 访客自带网关）仍然必须自己填 key。
const useAI = computed(() => RELAY_MODE || !!aiConfig.apiKey)

/**
 * 可见的预设。`requiresAi` 的预设（单场景片段）只在配置了模型时出现：
 * 片段路由由模型按信封协议选择，离线规则引擎**只产 CRUD 整页**，给出这些
 * 预设只会得到和标题不符的产物。
 */
const visiblePresets = computed(() =>
  useAI.value ? PRESETS : PRESETS.filter((p) => !p.requiresAi),
)

/**
 * 目标渲染端。三端是 es-plus 的头号卖点，所以它是**用户可选**的，而不是让模型猜。
 * 三条链路都会用到它：
 *  - 离线：generateCrudSchema(description, target) —— 与 MCP/CLI 同一个函数；
 *  - AI：校验通过后覆盖 config.target（generateFromConfig 从 config 读它）；
 *  - 提示词：把选择写进 system prompt 的上下文，减少模型自作主张。
 *
 * 选项直接来自三站清单（`SITES.short`），不在这里再写一遍渲染端名字 ——
 * 顶栏切换器、案例卡互链、本页选择器用的应当是同一组称呼。
 */
const TARGETS = SITES.map((s) => ({ value: s.key, label: s.short }))
/**
 * 初始 target 可由 URL 预设（S16）：子站的「AI 生成器」链接带 ?target=antdv/vue2，
 * 点过来就落在本站渲染端上，不用读者自己再选一次 —— 选错端是新手最常见的首次失败。
 * 非法值回落到默认，不报错（外部链接可能被改坏）。
 */
const route = useRoute()
/**
 * 主站是 **hash 路由**：`#/ai-crud?target=antdv` 的查询串在 hash 里，
 * `window.location.search` 永远是空串 —— 第一版读的就是它，功能等于没接线。
 */
const QUERY_TARGET = (() => {
  const q = String(route.query.target ?? '')
  return q === 'vue3' || q === 'vue2' || q === 'antdv' ? q : null
})()
const target = ref<'vue3' | 'vue2' | 'antdv'>(QUERY_TARGET ?? 'vue3')

/** 本次生成实际使用的渲染端（来自 FlowResult.target，不由界面假设 —— 便于发现不一致） */
const generatedTarget = ref<TargetFramework>('vue3')
/** 该渲染端对应的包名，摆在生成代码上方作为「三端」的直接证据 */
const PACKAGE_OF: Record<TargetFramework, string> = {
  vue3: '@es-plus/vue3 + element-plus',
  vue2: '@es-plus/vue2 + element-ui',
  antdv: '@es-plus/adapter-antdv + ant-design-vue',
}
const generatedPkg = computed(() => PACKAGE_OF[generatedTarget.value])
// 当前是否在使用开发态同源代理路径（生产无此代理，需用户自备网关）。
const isDevProxyBase = computed(() => aiConfig.baseUrl.startsWith('/openai'))
const showSettings = ref(false)

// ─── 录制回放（B6）──────────────────────────────────────────────────────
/**
 * 回放条目直接来自案例清单（`src/cases/generated/registry.js`，由 manifest 生成）：
 * 画廊页与工作台看的是同一批「冻结配置」，不存在第二份清单 —— 这也是 B8「把静态
 * 冻结页统一成回放入口」的做法：不是再建一个列表，而是让两者都读同一份。
 *
 * 用动态 import：清单会连带 schema/config，静态引入会把整套案例塞进
 * /ai-crud 的路由 chunk，而只有点了「回放」的人才需要它们。
 *
 * 两个入口的集合不同，但都来自同一份 registry：
 *   · 对话框下拉只列 origin=ai 的冻结配置（模型生成后保存的配置）；把 origin=config
 *     的手写配置混进来再叫「AI 回放」就是失实（审查报告 §4.1.4）。
 *   · 画廊「可机械重放」还包含 origin=config 的手写冻结配置，它们同样有 config、能走
 *     完整生成/预览；`?replay=<id>` 深链允许回放它们，但引擎标签与 trace 会如实写
 *     「冻结配置 · 非模型」，不冒充模型录制产物。
 */
interface ReplayEntry {
  id: string
  title: string
  nl: string
  origin: string
  model?: string
  generatedAt?: string
  config: Record<string, unknown>
}
const showReplay = ref(false)
const replayLoading = ref(false)
const replayEntries = ref<ReplayEntry[]>([])
const replayId = ref('')
const selectedReplay = computed(() => replayEntries.value.find((e) => e.id === replayId.value))

const loadReplayEntries = async (includeConfigOrigin = false): Promise<ReplayEntry[]> => {
  const { AI_CASES } = await import('@/cases/generated/registry.js')
  return Object.values(AI_CASES as Record<string, any>)
    .filter((c) => c.replay === 'frozen-config' && c.config && (includeConfigOrigin || c.origin === 'ai'))
    .map((c) => ({
      id: c.id,
      title: c.title,
      nl: c.meta?.nl ?? '',
      origin: c.origin,
      model: c.meta?.model,
      generatedAt: c.meta?.generatedAt,
      config: c.config,
    }))
}

const openReplay = async () => {
  showReplay.value = true
  if (replayEntries.value.length > 0) return
  replayLoading.value = true
  try {
    replayEntries.value = await loadReplayEntries(false)
    replayId.value = replayEntries.value[0]?.id ?? ''
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : String(err))
  } finally {
    replayLoading.value = false
  }
}

/**
 * 重放：把冻结配置喂给**与实时 AI 完全相同**的 mcpFlow（校验 → 信封路由 →
 * generateFromConfig → 预览）。模型那一步是录像（或直接跳过），其余都是真管线。
 * 回放成功后由 runFlow 统一切到预览标签，而不是让访客再去点。
 */
const runReplayEntry = async (entry: ReplayEntry) => {
  if (!entry || loading.value) return
  showReplay.value = false
  replayOrigin.value = entry.origin === 'ai' ? 'ai' : 'config'
  await runFlow(entry.nl || entry.title, {
    replay: {
      content: entry.config,
      meta: {
        caseId: entry.id,
        model: entry.model,
        generatedAt: entry.generatedAt,
        origin: entry.origin,
      },
    },
  })
}

const handleReplay = async () => {
  const entry = selectedReplay.value
  if (!entry) return
  await runReplayEntry(entry)
}

/**
 * 画廊「回放」深链：`/ai-crud?replay=<id>`（hash 路由下 query 在 hash 里）。
 * 找到即直接回放（用户一操作就看到成品）；找不到则如实提示并打开回放对话框兜底。
 */
const applyQueryReplay = async (id: string) => {
  if (!id || loading.value) return
  try {
    const entries = await loadReplayEntries(true)
    const entry = entries.find((e) => e.id === id)
    if (!entry) {
      ElMessage.warning(t('aiCrud.replayNotFound'))
      await openReplay()
      return
    }
    // 深链换案例（同一 /ai-crud 组件内 query 变化）时先清掉上一次的消息 / trace / 预览，
    // 否则新案例的 Trace 会混着旧案例的录制信息，读起来像同一次回放。
    handleReset()
    replayId.value = entry.id
    await runReplayEntry(entry)
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : String(err))
  }
}

/**
 * 产物是否真的走 vxe 引擎（整页 schema 或片段 args 里任一声明 engine:'vxe'）。
 * 预览必须按产物渲染 —— 所以要在挂载 EsCrudPage / es-table **之前**把 vxe 装上。
 */
const previewNeedsVxe = (result: {
  previewSchema?: Record<string, unknown> | null
  fragment?: { config?: Record<string, unknown> | null } | null
}): boolean => {
  const engineOf = (s?: Record<string, unknown> | null) =>
    (s?.tableOptions as { engine?: string } | undefined)?.engine === 'vxe'
  return engineOf(result.previewSchema) || engineOf(result.fragment?.config)
}

// ─── handlers ──────────────────────────────────────────────────────────
/**
 * 一次生成的公共壳：实时 AI、录制回放、离线规则引擎走的是同一个 mcpFlow，
 * 区别只在 `ai` / `replay` 这个传输层选项。把提交结果的部分放在这里，
 * 是为了让「回放」不可能悄悄长成第二条展示链路 —— 它必须与实时调用同一条。
 */
const runFlow = async (
  text: string,
  transport: { ai?: typeof aiConfig; replay?: ReplaySource },
) => {
  if (loading.value) return

  // push user message + clear stale highlights
  const userMsg: ChatMessage = {
    id: `u-${Date.now()}`,
    ts: Date.now(),
    role: 'user',
    content: text,
  }
  messages.value.push(userMsg)
  highlightedIds.value = []
  loading.value = true
  abortController = new AbortController()

  try {
    const result = await mcpFlow(text, messages.value.slice(0, -1), {
      // 免 key 的中继模式下 apiKey 是空串：请求仍要发，Authorization 由中继补上
      ai: transport.ai,
      replay: transport.replay,
      onTrace: (entry) => traces.value.push(entry),
      signal: abortController.signal,
      currentConfig: currentStructuredConfig.value ?? undefined,
      target: target.value,
    })

    // 产物要 vxe 就先把引擎装上，再挂预览：/ai-crud 不在 vxe 首屏门里（utils/vxe-loader），
    // 不装的话 EsTable 会按「未安装 vxe」降级，用户会以为生成器把引擎弄丢了。
    // 加载失败不阻塞预览 —— 把原因塞进告警条，画面降到 el-table 但提示条说得清。
    let vxeWarning: string | undefined
    if (previewNeedsVxe(result) && appInstance) {
      try {
        await ensureVxe(appInstance)
      } catch (err) {
        vxeWarning = `引擎 vxe 加载失败，预览已降级为默认表格：${
          err instanceof Error ? err.message : String(err)
        }`
      }
    }

    // Commit assistant message + uniform preview state from FlowResult.
    messages.value.push(result.message)
    // 片段与整页配置是两种上下文：片段轮次没有 StructuredCrudConfig 快照，
    // 留着上一轮的配置会让「再加一列」被误当成整页 refin（模型看到的是旧 CRUD 配置）。
    if (result.fragment) currentStructuredConfig.value = null
    else if (result.structuredConfig) currentStructuredConfig.value = result.structuredConfig
    generatedTarget.value = result.target
    generatedCode.value = result.code
    codeFiles.value = result.codeFiles?.length
      ? result.codeFiles
      : [{ name: 'App.vue', content: result.code }]
    activeCodeName.value = codeFiles.value[0]?.name ?? ''
    generatedConfig.value = result.jsonView
    // 预览 = 生成物本身（同一份 CrudPageSchema），不再二次映射。
    // 单场景片段不是 CrudPageSchema —— 交给 FragmentPreview，二者互斥。
    fragmentResult.value = result.fragment
      ? {
          kind: result.fragment.kind,
          config: result.fragment.config,
          code: result.fragment.code,
          summary: result.fragment.summary,
        }
      : null
    previewSchema.value = result.fragment
      ? null
      : ((result.previewSchema ?? null) as Record<string, any> | null)
    previewKey.value += 1
    previewHints.value = result.featureHints ?? []
    previewWarnings.value = [...(result.warnings ?? []), ...(vxeWarning ? [vxeWarning] : [])]
    coverage.value = (result.coverage as typeof coverage.value) ?? null
    assumptions.value = result.assumptions ?? []
    engine.value = result.engine
    fallbackReason.value = result.fallbackReason
    mockData.value = result.fragment
      ? []
      : generateMockData(
          ((result.previewSchema?.columns as any[]) ?? result.columns ?? []) as any[]
        )
    // 生成/预设/回放成功后直接落到预览：用户点一下预设就能看到成品，
    // 不用再猜「结果在哪个标签」（M-06；此前默认停在 Trace）。
    // 仍可手动切回 Trace / 代码 / JSON，Trace 顶部也保留「查看实时预览」入口。
    activeTab.value = 'preview'
    // 回退不再只弹一次 toast：由模板里的常驻 fallback-banner 展示（含「打开 AI 设置」）。
  } catch (err) {
    const isAbort = err instanceof Error && (err.name === 'AbortError' || err.message === 'aborted')
    if (!isAbort) {
      ElMessage.error(err instanceof Error ? err.message : String(err))
    }
  } finally {
    loading.value = false
    abortController = null
  }
}

const handlePreset = (preset: Preset) => {
  const text = locale.value === 'en-US' ? preset.prompt.en : preset.prompt.zh
  handleSend(text)
}

const handleSend = async (text: string) => {
  // 填了 key 却没填 Base URL：给一个可执行的错误，而不是让 fetch 打到
  // 相对路径（线上会 404，本地会命中静态服务器）后只在 trace 里留一行。
  if (aiConfig.apiKey && !aiConfig.baseUrl.trim()) {
    ElMessage.error(t('aiCrud.baseUrlRequired'))
    showSettings.value = true
    return
  }
  await runFlow(text, { ai: useAI.value ? { ...aiConfig } : undefined })
}

const handleReset = () => {
  messages.value = []
  traces.value = []
  highlightedIds.value = []
  currentStructuredConfig.value = null
  generatedCode.value = ''
  codeFiles.value = []
  activeCodeName.value = ''
  generatedConfig.value = null
  previewSchema.value = null
  fragmentResult.value = null
  previewHints.value = []
  previewWarnings.value = []
  coverage.value = null
  assumptions.value = []
  engine.value = null
  fallbackReason.value = undefined
  replayOrigin.value = 'ai'
  mockData.value = []
}

const handleAbort = () => {
  abortController?.abort()
}

const handleHighlight = (ids: string[]) => {
  highlightedIds.value = ids
  // Switch to trace tab so highlight is visible
  activeTab.value = 'trace'
}

/**
 * 保存 AI 设置：**先规范化 + 探活，再落盘**。
 *
 * 2026-12-08 线上事故：Base URL 填了网关根地址（少 `/v1`），`/chat/completions` 返回
 * HTML 首页 → JSON 解析失败 → 静默回退规则引擎，用户以为「AI 没理解意图」。
 * 保存时就把这类配置挡掉，并给出「改成 /v1」这种可执行提示。
 */
const settingsSaving = ref(false)
const saveSettings = async () => {
  const base = normalizeAiBaseUrl(aiConfig.baseUrl)
  if (!base && (aiConfig.apiKey || RELAY_MODE)) {
    ElMessage.error(t('aiCrud.baseUrlRequired'))
    return
  }
  // 只有配置了 key（或中继模式）才需要探活；纯离线设置允许空 base。
  if (base && (aiConfig.apiKey || RELAY_MODE)) {
    settingsSaving.value = true
    try {
      const probe = await probeAiEndpoint(base, aiConfig.apiKey)
      if (!probe.ok) {
        ElMessage.error(probe.reason ?? t('aiCrud.baseUrlInvalid'))
        return // 不关闭弹窗，让用户就地修
      }
      aiConfig.baseUrl = probe.baseUrl
    } finally {
      settingsSaving.value = false
    }
  }
  showSettings.value = false
  // 只持久化 endpoint，不持久化 key —— 页面加载时 key 必须重新输入。
  try {
    localStorage.setItem(
      AI_CONFIG_STORAGE_KEY,
      JSON.stringify({ baseUrl: aiConfig.baseUrl, model: aiConfig.model })
    )
  } catch {
    // 隐私模式 / 配额满：持久化失败不影响本次使用
  }
  ElMessage.success(useAI.value ? t('aiCrud.settingsSavedAi') : t('aiCrud.settingsSavedRule'))
}

// Mock data for the live preview — adapts column types from prop/label hints.
const generateMockData = (cols: any[]): any[] => {
  const rows: any[] = []
  for (let i = 1; i <= 5; i++) {
    const row: Record<string, any> = { id: i }
    cols.forEach((col) => {
      if (/status|状态/.test(col.prop || '')) row[col.prop] = i % 2 === 0 ? 1 : 0
      else if (/time|Time|date|Date|时间|日期/.test(col.prop || col.label || ''))
        row[col.prop] = `2024-0${i}-1${i}`
      else if (/amount|price|金额|价格/.test(col.prop || col.label || ''))
        row[col.prop] = (Math.random() * 1000).toFixed(2)
      else if (/age|年龄/.test(col.prop || col.label || ''))
        row[col.prop] = 20 + i * 3
      else row[col.prop] = `${col.label || col.prop}_${i}`
    })
    rows.push(row)
  }
  return rows
}

// 画廊「可机械重放」卡片/详情 → `/ai-crud?replay=<id>`（hash 路由下 query 在 hash 里）。
// 放在 runFlow / applyQueryReplay 定义之后：immediate 回调会立即执行，不能踩到它们的 TDZ。
watch(
  () => route.query.replay,
  (id) => {
    if (id) applyQueryReplay(String(id))
  },
  { immediate: true },
)

// 逐页 title / description：单一来源在 utils/page-meta.ts（check:page-meta 静态核对）。
// 放在脚本末尾不影响求值 —— ESM 的 import 声明会被提升，这样文件级注释与 import 分组都不被打断。
import { usePageMeta } from '@/utils/page-meta'

usePageMeta('ai-crud')
</script>

<style lang="scss" scoped>
.ai-crud-page {
  padding: var(--es-space-5);
  max-width: 1600px;
  margin: 80px auto;
}

/* S3：演示模型 ≠ 徽章读数的模型，必须常驻标注，避免把演示对话当成 eval 证据 */
.ai-crud-model-note {
  margin: var(--es-space-4) 0 0;
  font-size: var(--es-text-xs);
  /* 用站点 AA 级次要文字 token；Element 的 secondary 在页面底色上对比度不足 4.5 */
  color: var(--es-text-secondary);
}

/* P0-3：AI 回退必须常驻可见（一次 toast 会被划走），并给出「去设置」入口 */
.fallback-banner {
  margin-bottom: var(--es-space-4);
}
.fallback-banner__body {
  display: flex;
  gap: var(--es-space-3);
  align-items: center;
  flex-wrap: wrap;
}

/* 页头收进一块浅色卡：此前标题 + 说明 + 工具条直接铺在页面底色上，
   与下面两块面板之间只有一条头发丝线，整页读起来像「一堆控件」。
   现在顶部一角有品牌色雾面，工具条落了地，下面两块面板才是主角。 */
.ai-crud-header {
  position: relative;
  margin-bottom: var(--es-space-4);
  padding: var(--es-space-5) var(--es-space-6);
  border: 1px solid var(--es-border-lighter);
  border-radius: var(--es-radius-lg);
  background:
    radial-gradient(720px 220px at 0% 0%, rgba(59, 130, 246, 0.12), rgba(59, 130, 246, 0) 70%),
    var(--es-bg);
}

.ai-crud-title {
  margin: 0 0 var(--es-space-1);
  font-size: var(--es-text-3xl);
  line-height: var(--es-leading-tight);
  font-weight: 700;
  letter-spacing: -0.02em;
  /* 此前是品牌蓝 → 强调色渐变字：28px 字号下渐变端点的对比度不稳定，
     而且首页与三站标题都是纯色 —— 这里改回纯色。 */
  color: var(--es-text-primary);
}

.ai-crud-banner {
  margin: 0 0 var(--es-space-3);
  max-width: 900px;
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
  line-height: var(--es-leading-relaxed);
}

.ai-crud-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-3);
}

.engine-tag {
  font-size: 12px;
}

/* 渲染端选择器：紧挨着引擎标签，让「三端」和「引擎」一样是首屏可见的控制项 */
.target-picker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.target-label {
  font-size: 13px;
  color: var(--text-color-secondary);
}

/* 生成代码上方的元信息：本次目标 + 对应包名（切渲染端时这里会变） */
.code-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border-color-lighter);
  background: var(--fill-color-light);
}

.code-target {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-color-regular);
}

.code-pkg {
  font-family: 'SFMono-Regular', Consolas, monospace;
  font-size: 12px;
  color: var(--text-color-secondary);
}

.ai-crud-content {
  display: grid;
  grid-template-columns: minmax(360px, 40%) 1fr;
  gap: 16px;
  height: calc(100vh - 280px);
  min-height: 600px;
}

.ai-crud-chat-pane {
  min-width: 0;
  display: flex;
}

.ai-crud-output-pane {
  background: var(--bg-color);
  border: 1px solid var(--border-color-lighter);
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;

  .output-tabs {
    height: 100%;
    display: flex;
    flex-direction: column;

    :deep(.el-tabs__header) {
      padding: 0 16px;
      margin: 0;
      background: var(--fill-color-light);
    }

    :deep(.el-tabs__content) {
      flex: 1;
      overflow: auto;
      padding: 12px 16px;
    }

    :deep(.el-tab-pane) {
      height: 100%;
    }
  }
}

.code-area {
  height: 100%;
  overflow: auto;
}

/* 生成代码的文件切换（schema 模式 = App.vue + schema.ts） */
.code-files {
  margin-bottom: var(--es-space-2);
}

.preview-area {
  padding: 8px;
}

.feature-hints {
  margin-bottom: 12px;
}

.feature-hints-list {
  margin: 6px 0 0;
  padding-left: 20px;
  font-size: 13px;
  line-height: 1.7;

  li {
    margin: 2px 0;
  }
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 320px;
}

@media (max-width: 1024px) {
  .ai-crud-content {
    /* 同 FragmentDashboard：1fr 的 min-content 下限会把整页顶宽 */
    grid-template-columns: minmax(0, 1fr);
    height: auto;
  }
  .ai-crud-chat-pane {
    height: 480px;
  }
  .ai-crud-output-pane {
    height: 600px;
  }
}
</style>
