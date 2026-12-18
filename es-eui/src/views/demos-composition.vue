<template>
  <div class="eui-comp" data-testid="demos-composition-eui">
    <header class="eui-comp__hero">
      <div class="eui-comp__badges">
        <span class="eui-comp__badge">自由组合 · composition@4</span>
        <span class="eui-comp__badge eui-comp__badge--muted">target=vue2</span>
        <span class="eui-comp__badge eui-comp__badge--muted">Vue {{ host.vue }} + vue26 映射</span>
        <span class="eui-comp__badge eui-comp__badge--muted">真实生成 Page.vue</span>
        <span class="eui-comp__badge eui-comp__badge--muted">本地 mock 后端</span>
      </div>
      <h1>同一份 OrderOps 意图，在 Vue 2.6 上通过 host 映射真实运行</h1>
      <p class="eui-comp__lead">
        这是主站 <a
          href="https://main.esplus-ai.com/#/demos/composition"
          target="_blank"
          rel="noopener"
        >/demos/composition</a> 与 es-pc 同名页的 <strong>Vue 2.6 映射实例</strong>：同一份意图表（5 个节点 / tabs 布局 /
        3 条显式 wire / 同一条 guard）经真实
        <code>generate_composition({ target: 'vue2', typescript: false })</code> 生成（所有片段 intent 显式
        <code>target: 'vue2'</code>），<strong>Page.vue 与三个片段原字节落盘</strong>，在本站 import 即运行。
        es-eui <strong>没有升级到 Vue 2.7</strong>：它保持 <code>vue {{ host.vue }}</code> +
        <code>@vue/composition-api {{ host.compositionApi }}</code>，靠构建期
        <code>vue$ → @es-plus/vue2/vue26</code> 映射，把生成物里 <code>from 'vue'</code> 的
        <code>defineComponent / ref / reactive</code> 接到 composition-api；默认导出仍是真实 Vue 2.6。
      </p>
      <p class="eui-comp__note">
        生成页的 <code>components</code> 由生成器产出（P0 修复，<strong>不是手改生成物补齐</strong>）：
        <code>{{ componentsText }}</code>。下面运行区里的交互都是真的：查询→刷新、待处理行编辑→弹窗→保存→刷新、
        非待处理行被 guard 拦截、图表 emit→页面事件、行「刷新图表」→ <code>chart.refresh()</code>、slot 页头。
      </p>
      <div class="eui-comp__cta">
        <button type="button" class="eui-comp__btn eui-comp__btn--primary" @click="scrollTo('eui-comp-run')">
          运行工作台
        </button>
        <button type="button" class="eui-comp__btn" @click="scrollTo('eui-comp-artifacts')">看生成物</button>
        <a
          class="eui-comp__btn"
          href="https://main.esplus-ai.com/#/demos/composition"
          target="_blank"
          rel="noopener"
        >主站对照（Element Plus）</a>
        <a
          class="eui-comp__btn"
          href="https://antdv.esplus-ai.com/#/demos/composition"
          target="_blank"
          rel="noopener"
        >es-pc 对照（AntDV）</a>
        <router-link class="eui-comp__btn eui-comp__btn--ghost" to="/fragment-dashboard">片段拼装</router-link>
        <router-link class="eui-comp__btn eui-comp__btn--ghost" to="/guide/vue2-eol">Vue 2 支持周期</router-link>
      </div>
    </header>

    <!-- 运行区 -->
    <section id="eui-comp-run" class="eui-comp__section">
      <div class="eui-comp__head">
        <span class="eui-comp__step">01</span>
        <h2>运行区：真实挂载的 Vue 2.6 映射生成页</h2>
      </div>
      <p class="eui-comp__p">
        本地内存 mock 后端（<strong>不连真实网络</strong>）由宿主在 <code>created()</code> 里注入全局
        <code>httpRequest</code>（请求栈），页面销毁时恢复；<code>#header</code> 填生成页的 slot 节点；
        页面事件 <code>chart-point-click</code> 由宿主接收。生成页自身<strong>没有内置 debug</strong>，
        这里展示的是宿主观测（mock 请求 + 页面事件）与构建期同源快照（见「映射与证据」）。
      </p>
      <div class="eui-comp__bar">
        <span class="eui-comp__event">
          页面事件：<code data-testid="eui-comp-last-event">{{ lastEvent || '（尚未触发）' }}</code>
        </span>
        <button type="button" class="eui-comp__reset" data-testid="eui-comp-reset" @click="reset">
          重置演示数据
        </button>
      </div>
      <p class="eui-comp__hint">
        试试：查询「云启」→ 表格 2 行；重置回 6 行；点 <strong>SO-2026-1002（处理中）</strong>行「编辑」→ 不弹窗（guard 拦截）；
        点 <strong>SO-2026-1001（待处理）</strong>行「编辑」→ 改客户 → 确定 → PUT 后表格刷新；切「insight」点柱子或
        「emit point-click」→ 页面事件；行「刷新图表」→ 图表 refresh 计数 +1。
      </p>
      <div class="eui-comp__stage" data-testid="eui-comp-stage">
        <div data-testid="eui-comp-generated-page">
          <Page :key="resetKey" @chart-point-click="onChartPointClick" @save="onSave">
            <template #header>
              <OrderOpsHeader />
            </template>
          </Page>
        </div>
      </div>

      <div class="eui-comp__debug" data-testid="eui-comp-debug">
        <div class="eui-comp__debug-head">
          <h3>宿主观测（生成页未开 debug）</h3>
          <span class="eui-comp__debug-meta">mock 请求 + 页面事件 · 共 {{ observed.length }} 条</span>
        </div>
        <p class="eui-comp__note">
          请求来自宿主注入的 mock（<code>GET</code> 列表 / <code>PUT</code> 保存）；<code>event</code> 行是生成页 emit 的页面事件。
          guard 拦截没有独立事件：它的证据是「没有弹窗、没有 PUT」。
        </p>
        <ol v-if="observed.length" class="eui-comp__observed" data-testid="eui-comp-observed">
          <li
            v-for="(entry, i) in observed"
            :key="i"
            class="eui-comp__observed-row"
            data-testid="eui-comp-observed-row"
          >
            <span class="eui-comp__observed-kind" :class="'is-' + entry.kind">{{ entry.kind === 'event' ? 'event' : 'http' }}</span>
            <code>{{ entry.text }}</code>
          </li>
        </ol>
        <p v-else class="eui-comp__empty" data-testid="eui-comp-observed-empty">还没有请求或页面事件。</p>
      </div>
    </section>

    <!-- 意图与生成物 -->
    <section id="eui-comp-artifacts" class="eui-comp__section">
      <div class="eui-comp__head">
        <span class="eui-comp__step">02</span>
        <h2>意图与生成物：同一份 plan，es-eui 的映射产物</h2>
      </div>
      <p class="eui-comp__p">
        意图直接读 <code>docs/demos/composition/intent.json</code>（与主站 / es-pc 同一份，只改
        <code>target: 'vue2'</code> 与每个片段的 <code>typescript: false</code>），由
        <code>scripts/gen-eui-composition-demo.mjs</code> 调真实 <code>generate_composition</code> 落盘到
        <code>es-eui/src/components/composition/generated-vue2/</code>（Page.vue、filters/orders/edit.vue、manifest.json）。
        源码 tabs 读 <code>manifest.sources</code>（与落盘文件逐字节一致，<code>--check</code> 重放校验）。
      </p>

      <div class="eui-comp__tabs" role="tablist" aria-label="生成物">
        <button
          v-for="t in tabs"
          :key="t.id"
          type="button"
          role="tab"
          class="eui-comp__tab"
          :class="{ 'is-active': tab === t.id }"
          :aria-selected="tab === t.id ? 'true' : 'false'"
          :data-testid="'eui-comp-tab-' + t.id"
          @click="tab = t.id"
        >{{ t.label }}<span class="eui-comp__tab-note">{{ t.note }}</span></button>
      </div>

      <div class="eui-comp__panel" data-testid="eui-comp-panel">
        <div v-if="tab === 'page'" data-testid="eui-comp-panel-page">
          <p class="eui-comp__p eui-comp__p--tight">
            <code>generated-vue2/Page.vue</code>（<code>generate_composition</code> 原字节，target=vue2）：
            Options API 内联接线、<code>components</code> 注册全部片段与 <code>HostChart</code>、guard 用
            <code>@es-plus/vue2</code> 的 <code>evalExpr</code>；片段从 <code>'vue'</code> 导入 Composition API，
            由宿主构建期映射到 <code>@vue/composition-api</code>。
          </p>
          <pre class="eui-comp__code" data-testid="eui-comp-page-source" tabindex="0">{{ pageSource }}</pre>
        </div>

        <div v-else-if="tab === 'fragments'" data-testid="eui-comp-panel-fragments">
          <p class="eui-comp__p eui-comp__p--tight">
            三个片段（<code>emitSceneArtifact</code> 原字节；<code>typescript:false</code> → 无
            <code>&lt;script lang="ts"&gt;</code>，但仍是 <code>from 'vue'</code> 的 Vue 2.7 形状）：
          </p>
          <div class="eui-comp__subtab-row">
            <button
              v-for="f in fragmentTabs"
              :key="f.id"
              type="button"
              class="eui-comp__subtab"
              :class="{ 'is-active': fragTab === f.id }"
              :data-testid="'eui-comp-frag-tab-' + f.id"
              @click="fragTab = f.id"
            >{{ f.label }}</button>
          </div>
          <p class="eui-comp__p eui-comp__p--tight">
            <code>{{ activeFragment.path }}</code> · {{ activeFragment.meta.lines }} 行 ·
            {{ activeFragment.meta.bytes }} 字节 · sha256 <code>{{ activeFragment.meta.sha256.slice(0, 16) }}…</code>
          </p>
          <pre class="eui-comp__code" data-testid="eui-comp-frag-source" tabindex="0">{{ activeFragment.code }}</pre>
        </div>

        <div v-else-if="tab === 'intent'" data-testid="eui-comp-panel-intent">
          <p class="eui-comp__p eui-comp__p--tight">
            传给 <code>generate_composition</code> 的完整入参（与 <code>docs/demos/composition/intent.json</code>
            节点/字段/wires 逐字相同；仅页面与 3 个片段 intent 的 <code>target</code> 改为 <code>vue2</code>、
            片段 intent 加 <code>typescript: false</code>）。5 节点 · tabs 布局 · 3 条显式 wire · guard
            <code>row.status == 'pending'</code>。
          </p>
          <pre class="eui-comp__code" data-testid="eui-comp-intent" tabindex="0">{{ intentText }}</pre>
        </div>

        <div v-else-if="tab === 'verify'" data-testid="eui-comp-panel-verify">
          <p class="eui-comp__p eui-comp__p--tight">
            <code>verify_artifact</code>（<code>target: 'vue2'</code>、<code>mode: 'composition'</code>，用实际落盘文件名）：
            <span class="eui-comp__ok" data-testid="eui-comp-verify-passed">passed: {{ verify.passed }}</span>
            （{{ verify.checks.length }} 项，failures {{ verify.failures.length }}）。
            它只判文件形状 / 路径 / 结构，<strong>不编译、不运行，不能当可运行证据</strong>——运行证据在下方边界与
            subsite-eui e2e。
          </p>
          <pre class="eui-comp__code" data-testid="eui-comp-verify" tabindex="0">{{ verifyText }}</pre>
        </div>

        <div v-else-if="tab === 'mapping'" data-testid="eui-comp-panel-mapping">
          <p class="eui-comp__p eui-comp__p--tight">
            宿主映射与生成证据（全部来自 <code>manifest.json</code> 的实测记录；<code>--check</code> 会重算比对）。
          </p>
          <dl class="eui-comp__facts" data-testid="eui-comp-mapping-evidence">
            <div class="eui-comp__fact">
              <dt>es-eui 实际 Vue</dt>
              <dd><code>{{ host.vue }}</code>（保持 2.6，不升级 2.7）</dd>
            </div>
            <div class="eui-comp__fact">
              <dt>Composition API 来源</dt>
              <dd><code>@vue/composition-api {{ host.compositionApi }}</code>（经 shim 映射）</dd>
            </div>
            <div class="eui-comp__fact">
              <dt>构建期映射</dt>
              <dd><code>{{ host.mapping }}</code></dd>
            </div>
            <div class="eui-comp__fact">
              <dt>vue.config.js 的 vue$</dt>
              <dd><code>{{ host.vueAlias || '（未配置）' }}</code></dd>
            </div>
            <div class="eui-comp__fact">
              <dt>真实 Vue 运行时 pin</dt>
              <dd><code>{{ host.runtimePin || '（未 pin）' }}</code></dd>
            </div>
            <div class="eui-comp__fact">
              <dt>映射/产物状态</dt>
              <dd>
                mappingConfigured <strong :class="host.mappingConfigured ? 'eui-comp__ok' : 'eui-comp__bad'">{{ host.mappingConfigured }}</strong> ·
                runtimeBoundToEuiVue <strong :class="host.runtimeBoundToEuiVue ? 'eui-comp__ok' : 'eui-comp__bad'">{{ host.runtimeBoundToEuiVue }}</strong> ·
                shimBuilt <strong :class="host.shimBuilt ? 'eui-comp__ok' : 'eui-comp__bad'">{{ host.shimBuilt }}</strong>
              </dd>
            </div>
            <div class="eui-comp__fact">
              <dt>Page.vue 组件注册（生成器产出）</dt>
              <dd><code>{{ componentsText }}</code></dd>
            </div>
            <div class="eui-comp__fact">
              <dt>读取 → 回放</dt>
              <dd>
                read_page 回读 plan 再生成：fingerprintEqual
                <strong :class="manifest.replay.fingerprintEqual ? 'eui-comp__ok' : 'eui-comp__bad'">{{ manifest.replay.fingerprintEqual }}</strong> ·
                pageIdentical
                <strong :class="manifest.replay.pageIdentical ? 'eui-comp__ok' : 'eui-comp__bad'">{{ manifest.replay.pageIdentical }}</strong>
                · fingerprint <code>{{ manifest.meta.fingerprint }}</code>
              </dd>
            </div>
            <div class="eui-comp__fact">
              <dt>Vue 2.6 模板编译见证</dt>
              <dd>
                vue-template-compiler@<code>{{ manifest.compile.compiler }}</code>：{{ compiledFileCount }} 个 SFC 模板编译通过
                （只证明 2.6 模板语法可编译，运行由 e2e 证明）
              </dd>
            </div>
          </dl>

          <h3 class="eui-comp__h3">生成物指纹（sha256；--check 逐字节重放）</h3>
          <div class="eui-comp__table-wrap">
            <table class="eui-comp__table">
              <thead>
                <tr><th>文件</th><th>行</th><th>字节</th><th>sha256</th></tr>
              </thead>
              <tbody>
                <tr v-for="f in manifest.files" :key="f.path">
                  <td><code>{{ f.path }}</code></td>
                  <td>{{ f.lines }}</td>
                  <td>{{ f.bytes }}</td>
                  <td><code>{{ f.sha256.slice(0, 24) }}…</code></td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3 class="eui-comp__h3">MCP 调用（真实 handler，无 LLM）</h3>
          <div class="eui-comp__table-wrap">
            <table class="eui-comp__table">
              <thead>
                <tr><th>工具</th><th>结果</th><th>摘要</th></tr>
              </thead>
              <tbody>
                <tr v-for="(c, i) in manifest.mcp.calls" :key="i">
                  <td><code>{{ c.tool }}</code></td>
                  <td><span :class="c.ok ? 'eui-comp__ok' : 'eui-comp__bad'">{{ c.ok ? 'ok' : 'failed' }}</span></td>
                  <td><code>{{ callSummary(c) }}</code></td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3 class="eui-comp__h3">构建期同源快照（真实 useComposition({ debug: true })）</h3>
          <p class="eui-comp__note">
            生成页自身未开 debug；下面是在同一份 wires 上用运行时 debug 快照算出的 resolution / wiring（Node 侧、无 DOM）。
            真实交互的宿主观测见运行区。
          </p>
          <pre class="eui-comp__code" data-testid="eui-comp-runtime-debug" tabindex="0">{{ runtimeDebugText }}</pre>
        </div>
      </div>
    </section>

    <!-- 边界 -->
    <section id="eui-comp-boundaries" class="eui-comp__section">
      <div class="eui-comp__head">
        <span class="eui-comp__step">03</span>
        <h2>边界：as-is 不可运行，映射后运行（如实）</h2>
      </div>
      <div class="eui-comp__grid" data-testid="eui-comp-boundaries">
        <article class="eui-comp__card eui-comp__card--warn" data-testid="eui-comp-boundary-as-is">
          <h3>as-is 不可运行（默认生成物在 2.6 上跑不起来）</h3>
          <ul class="eui-comp__list">
            <li>
              <strong>缺省生成物</strong>是 Vue 2.7 形状：片段 <code>import { defineComponent, ref } from 'vue'</code>，
              且默认 <code>&lt;script lang="ts"&gt;</code>。es-eui 是 <code>vue {{ host.vue }}</code> 且无 TS loader：
              TS 会先挂，2.6 的 <code>vue</code> 也不导出 <code>defineComponent / ref</code>。
            </li>
            <li>
              <strong>2.6 运行时支持 ≠ 2.6 上生成物默认支持</strong>：<code>@es-plus/vue2</code> 的组件 / 手写 Options API
              在 2.6 上可用；生成片段 / 整页 CRUD / 组合页是 2.7 形状，需要宿主映射。
            </li>
            <li>
              <strong>组合页不支持 handoff@1</strong>：<code>esplus_claim / esplus_eject</code> 真实报
              <code>no-handoff-meta</code>；<code>verify_artifact</code> 只判结构，不证明业务正确。
            </li>
            <li>
              <strong>不修改生成物</strong>：本页没有手工在 Page.vue 里补 <code>components</code> 或改导入；
              缺了就让生成脚本失败。
            </li>
          </ul>
        </article>
        <article class="eui-comp__card" data-testid="eui-comp-boundary-mapped">
          <h3>映射后运行（本页实例）</h3>
          <ul class="eui-comp__list">
            <li>
              <strong>三条件</strong>：① <code>es-eui/vue.config.js</code> 的 <code>vue$ → @es-plus/vue2/vue26</code>
              （并把 <code>vue/dist/vue.runtime.esm.js$</code> pin 到 es-eui 的 Vue 2.6）；② 片段 intent
              <code>typescript: false</code>；③ P0 的 <code>components</code> 注册（生成器产出）。
            </li>
            <li>
              <strong>Vue 2.7 无需 shim</strong>：原生就有 <code>defineComponent / ref</code> 等 Composition API
              （Vue 2.7 e2e 见 <code>__tests__/e2e-runtime/tests/vue2-order-ops.spec.ts</code>）；仍需要
              <code>typescript: false</code>（或 TS loader）与同样的 <code>components</code> 修复。
            </li>
            <li>
              <strong>映射只作用在宿主构建期</strong>：生成器输入/产物没有变（仍是 <code>from 'vue'</code> 的 2.7 形状）；
              其他 2.6 宿主需按 <code>@es-plus/vue2/vue26</code> 的 README 配同样的 alias 与 runtime pin。
            </li>
            <li>
              <strong>不是三端一致界面</strong>：同 plan 三端产物组件与视觉随 UI 库（Element UI / Element Plus / AntDV），
              接线与 guard 同一份；本页只证明 Vue 2.6 + Element UI 端真实运行。
            </li>
            <li>
              <strong>生成页无 debug</strong>：本页用「宿主观测 + 构建期同源快照」；真实运行时 dispatches（含
              guard blocked）见主站手写页。
            </li>
          </ul>
        </article>
      </div>
      <p class="eui-comp__note">
        与主站同一份生成物对照：主站三端与 Vue2 实测、意图表、手写等价页、改与接管（read_page → 改 guard → 重生成）见
        <a href="https://main.esplus-ai.com/#/demos/composition" target="_blank" rel="noopener">
          main.esplus-ai.com/#/demos/composition</a>；
        es-pc 的 AntDV 运行实例见
        <a href="https://antdv.esplus-ai.com/#/demos/composition" target="_blank" rel="noopener">
          antdv.esplus-ai.com/#/demos/composition</a>；
        手写组合入口见
        <a href="https://main.esplus-ai.com/#/advanced/use-composition" target="_blank" rel="noopener">
          /advanced/use-composition</a>。
      </p>
    </section>

    <section id="eui-comp-next" class="eui-comp__section">
      <div class="eui-comp__head">
        <span class="eui-comp__step">04</span>
        <h2>继续读</h2>
      </div>
      <div class="eui-comp__links">
        <router-link class="eui-comp__link" to="/component/combination">
          <strong>高级联动组合</strong>
          <span>本站的 Options API 组合示例（手写父子联动）；与生成式组合工作台互补。</span>
        </router-link>
        <router-link class="eui-comp__link" to="/fragment-dashboard">
          <strong>片段拼装看板</strong>
          <span>三个生成片段 + 原生 SVG 图表；本页之前它在 es-eui 只做编译验证。</span>
        </router-link>
        <router-link class="eui-comp__link" to="/guide/vue2-eol">
          <strong>Vue 2 支持周期</strong>
          <span>2.6 运行时 + 手写 vs 生成产物 2.7 形状的边界，以及 host 映射的前提。</span>
        </router-link>
        <a class="eui-comp__link" href="https://main.esplus-ai.com/#/guide/composition" target="_blank" rel="noopener">
          <strong>组合指南（主站）</strong>
          <span>generate_composition / useComposition 的完整契约与边界。</span>
        </a>
      </div>
      <p class="eui-comp__footer">
        生成物单源：<code>docs/demos/composition/intent.json</code> →
        <code>scripts/gen-eui-composition-demo.mjs</code> →
        <code>es-eui/src/components/composition/generated-vue2/</code>（Page.vue / 三个片段 / manifest.json）。
        重跑：<code>node scripts/gen-eui-composition-demo.mjs</code>；校验：<code>node scripts/gen-eui-composition-demo.mjs --check</code>。
        交互 e2e：<code>__tests__/e2e-runtime/tests/subsites.spec.ts</code>（<code>--project=subsite-eui</code>）。
      </p>
    </section>
  </div>
</template>

<script>
/**
 * es-eui 的「映射版组合工作台」（/demos/composition）—— Vue 2.6 + host 映射真实运行。
 *
 * 与本页的关系（不手抄生成物）：
 *   - 生成页与片段：`@/components/composition/generated-vue2/*.vue`（构建期由
 *     `scripts/gen-eui-composition-demo.mjs` 调真实 generate_composition({target:'vue2'}) 产出，原字节）；
 *   - 源码 / 证据：`generated-vue2/manifest.json`（同一脚本落盘；sources 与 .vue 文件逐字节一致）；
 *   - 运行区：本页在 created() 里装全局 mock httpRequest（请求栈，beforeDestroy 恢复），
 *     页面事件与请求记录到「宿主观测」；`#header` slot 注入 OrderOpsHeader。
 *
 * 为什么是 Options API：es-eui 是 Vue 2.6.14；页面自身不依赖映射，映射只服务生成物里的
 * `from 'vue'` Composition API 导入（见 vue.config.js 的 vue$ → @es-plus/vue2/vue26）。
 */
import Page from '@/components/composition/generated-vue2/Page.vue'
import OrderOpsHeader from '@/components/composition/OrderOpsHeader.vue'
import manifest from '@/components/composition/generated-vue2/manifest.json'
import { configureEsPlus } from '@es-plus/vue2'
import { getGlobalConfig } from '@es-plus/core'
import { createOpsBackend, formatRequest, installMockRequest } from '@/components/composition/mock-ops'

export default {
  name: 'DemosComposition',
  components: { Page, OrderOpsHeader },
  data() {
    return {
      manifest,
      host: manifest.host,
      componentsText: manifest.components.registered.join(' / '),
      pageSource: manifest.sources['Page.vue'],
      tabs: [
        { id: 'page', label: 'Page.vue', note: 'vue2 生成页' },
        { id: 'fragments', label: '片段', note: '3 个生成物' },
        { id: 'intent', label: '意图', note: 'target=vue2 + typescript:false' },
        { id: 'verify', label: 'verify_artifact', note: '结构校验' },
        { id: 'mapping', label: '映射与证据', note: 'host / 回放 / 指纹' }
      ],
      tab: 'page',
      fragTab: 'filters',
      fragmentTabs: [
        { id: 'filters', label: 'filters.vue · 查询表单', path: 'filters.vue' },
        { id: 'orders', label: 'orders.vue · 订单表', path: 'orders.vue' },
        { id: 'edit', label: 'edit.vue · 编辑弹窗', path: 'edit.vue' }
      ],
      // 运行区状态
      resetKey: 0,
      observed: [],
      lastEvent: '',
      backend: null,
      restoreRequest: null
    }
  },
  computed: {
    activeFragment() {
      const picked = this.fragmentTabs.find((f) => f.id === this.fragTab) || this.fragmentTabs[0]
      return {
        ...picked,
        code: this.manifest.sources[picked.path],
        meta: this.manifest.files.find((f) => f.path === picked.path) || { lines: 0, bytes: 0, sha256: '' }
      }
    },
    intentText() {
      return JSON.stringify(this.manifest.intent, null, 2)
    },
    verify() {
      return this.manifest.verify
    },
    verifyText() {
      return JSON.stringify(this.verify, null, 2)
    },
    compiledFileCount() {
      return Object.values(this.manifest.compile.files).filter((f) => f.template && !(f.errors || []).length).length
    },
    runtimeDebugText() {
      return JSON.stringify(this.manifest.runtimeDebug, null, 2)
    }
  },
  created() {
    this.installBackend()
  },
  beforeDestroy() {
    this.restoreBackend()
  },
  methods: {
    /** 建一份内存 mock 后端并把它接到全局 httpRequest（请求栈：栈空才恢复基线）。 */
    installBackend() {
      this.backend = createOpsBackend({
        delay: 90,
        onRequest: (entry) => {
          this.observe({ kind: 'http', text: formatRequest(entry) })
        }
      })
      // 每次请求都走 this.backend，因此 reset() 换一份后端时无需换函数身份。
      const myRequest = (params) => this.backend.httpRequest(params)
      this.restoreRequest = installMockRequest(
        myRequest,
        () => getGlobalConfig().httpRequest,
        (fn) => configureEsPlus({ httpRequest: fn })
      )
    },
    /** 恢复站点基线 httpRequest（幂等；离开路由时调用，避免 mock 泄漏到全站）。 */
    restoreBackend() {
      if (this.restoreRequest) {
        this.restoreRequest()
        this.restoreRequest = null
      }
    },
    observe(entry) {
      this.observed.push(entry)
      if (this.observed.length > 80) this.observed.shift()
    },
    onChartPointClick(payload) {
      const body = `chart-point-click ${JSON.stringify(payload)}`
      this.lastEvent = body
      this.observe({ kind: 'event', text: body })
    },
    onSave(payload) {
      // 生成器按表单节点派生的 save 事件：当前 buttons:'query' 没有提交按钮，所以它声明了但不会被触发。
      const body = `save ${JSON.stringify(payload)}`
      this.lastEvent = body
      this.observe({ kind: 'event', text: body })
    },
    reset() {
      // 卸载旧 mock → 重置观测/事件 → 换一份新后端 → 重新挂载生成页（图表计数与弹窗状态归零）。
      this.restoreBackend()
      this.observed = []
      this.lastEvent = ''
      this.resetKey += 1
      this.installBackend()
    },
    scrollTo(id) {
      const el = document.getElementById(id)
      if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    },
    callSummary(call) {
      return JSON.stringify(call.summary)
    }
  }
}
</script>

<style scoped>
.eui-comp {
  max-width: 1240px;
  margin: 0 auto;
  padding: var(--es-space-2) var(--es-space-5) var(--es-space-7);
  color: var(--es-text-primary);
}
.eui-comp__hero {
  padding: var(--es-space-4) 0 var(--es-space-5);
  border-bottom: 1px solid var(--es-border);
}
.eui-comp__badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-3);
}
.eui-comp__badge {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  font-size: var(--es-text-xs);
  font-weight: 600;
  color: var(--es-info-text);
  background: var(--es-info-tint);
}
.eui-comp__badge--muted {
  font-weight: 500;
  color: var(--es-text-secondary);
  background: var(--es-bg-subtle);
  border: 1px solid var(--es-border-light);
}
.eui-comp__hero h1 {
  margin: var(--es-space-2) 0 var(--es-space-3);
  font-size: var(--es-text-3xl);
  line-height: 1.35;
}
.eui-comp__lead {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-md);
  line-height: 1.9;
  color: var(--es-text-regular);
}
.eui-comp__note {
  margin: var(--es-space-2) 0 0;
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-secondary);
}
.eui-comp__cta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-4);
}
.eui-comp__btn {
  display: inline-flex;
  align-items: center;
  padding: var(--es-space-2) var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  text-decoration: none;
  cursor: pointer;
}
.eui-comp__btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
}
.eui-comp__btn--primary {
  background: var(--es-info-tint);
  border-color: var(--es-brand-primary);
  color: var(--es-info-text);
  font-weight: 600;
}
.eui-comp__btn--ghost {
  background: transparent;
  border-style: dashed;
}
.eui-comp__section {
  padding: var(--es-space-6) 0 var(--es-space-2);
  border-bottom: 1px solid var(--es-border);
  scroll-margin-top: 88px;
}
.eui-comp__section:last-of-type {
  border-bottom: 0;
}
.eui-comp__head {
  display: flex;
  align-items: baseline;
  gap: var(--es-space-3);
  margin-bottom: var(--es-space-3);
}
.eui-comp__step {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-sm);
  font-weight: 700;
  color: var(--es-info-text);
}
.eui-comp__head h2 {
  margin: 0;
  font-size: var(--es-text-2xl);
  line-height: 1.4;
}
.eui-comp__h3 {
  margin: var(--es-space-5) 0 var(--es-space-2);
  font-size: var(--es-text-md);
  line-height: 1.5;
}
.eui-comp__p {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-base);
  line-height: 1.9;
  color: var(--es-text-regular);
}
.eui-comp__p--tight {
  margin-bottom: var(--es-space-2);
}
.eui-comp__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--es-space-3);
  flex-wrap: wrap;
  margin-bottom: var(--es-space-2);
}
.eui-comp__event {
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}
.eui-comp__event code {
  color: var(--es-text-primary);
  max-width: 62ch;
  display: inline-block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
.eui-comp__reset {
  appearance: none;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  cursor: pointer;
}
.eui-comp__reset:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
}
.eui-comp__hint {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-xs);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.eui-comp__stage {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  margin-bottom: var(--es-space-3);
  min-height: 160px;
  overflow-x: auto;
}
.eui-comp__debug {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
}
.eui-comp__debug-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--es-space-3);
  flex-wrap: wrap;
}
.eui-comp__debug-head h3 {
  margin: 0;
  font-size: var(--es-text-base);
  line-height: 1.5;
}
.eui-comp__debug-meta {
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}
.eui-comp__observed {
  margin: var(--es-space-3) 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: var(--es-space-1);
  max-height: 280px;
  overflow: auto;
}
.eui-comp__observed-row {
  display: flex;
  align-items: flex-start;
  gap: var(--es-space-2);
  font-size: var(--es-text-xs);
  line-height: 1.7;
  min-width: 0;
}
.eui-comp__observed-row code {
  color: var(--es-text-regular);
  word-break: break-all;
}
.eui-comp__observed-kind {
  flex: 0 0 auto;
  padding: 0 var(--es-space-2);
  border-radius: var(--es-radius-sm);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  background: var(--es-bg);
  border: 1px solid var(--es-border-light);
  color: var(--es-text-secondary);
}
.eui-comp__observed-kind.is-event {
  color: var(--es-info-text);
  background: var(--es-info-tint);
  border-color: var(--es-brand-primary);
}
.eui-comp__empty {
  margin: var(--es-space-3) 0 0;
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
}
.eui-comp__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-1);
  margin: var(--es-space-3) 0 var(--es-space-2);
}
.eui-comp__tab {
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
.eui-comp__tab.is-active {
  border-color: var(--es-brand-primary);
  background: var(--es-info-tint);
  color: var(--es-info-text);
  font-weight: 600;
}
.eui-comp__tab-note {
  font-size: var(--es-text-xs);
  font-weight: 400;
  color: var(--es-text-tertiary);
}
.eui-comp__panel {
  margin-top: var(--es-space-2);
}
.eui-comp__subtab-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-1);
  margin: var(--es-space-2) 0 var(--es-space-3);
}
.eui-comp__subtab {
  appearance: none;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  cursor: pointer;
}
.eui-comp__subtab.is-active {
  color: var(--es-info-text);
  border-color: var(--es-brand-primary);
  background: var(--es-info-tint);
  font-weight: 600;
}
.eui-comp__code {
  margin: 0;
  padding: var(--es-space-3);
  max-height: 520px;
  overflow: auto;
  background: var(--es-code-bg);
  color: var(--es-text-primary);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  line-height: 1.7;
  tab-size: 2;
  white-space: pre;
}
.eui-comp__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: var(--es-space-4);
  margin-top: var(--es-space-3);
}
.eui-comp__card {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  min-width: 0;
}
.eui-comp__card--warn {
  border-left: 3px solid var(--es-warning);
}
.eui-comp__card h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-md);
  line-height: 1.5;
}
.eui-comp__list {
  margin: 0;
  padding-left: var(--es-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-regular);
}
.eui-comp__facts {
  margin: var(--es-space-2) 0 0;
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
}
.eui-comp__fact {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg-subtle);
  font-size: var(--es-text-sm);
  line-height: 1.8;
}
.eui-comp__fact dt {
  flex: 0 0 auto;
  min-width: 14ch;
  color: var(--es-text-secondary);
  font-weight: 600;
}
.eui-comp__fact dd {
  flex: 1 1 auto;
  margin: 0;
  min-width: 0;
  color: var(--es-text-regular);
  word-break: break-word;
}
.eui-comp__table-wrap {
  overflow-x: auto;
  margin: var(--es-space-2) 0 var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
}
.eui-comp__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--es-text-xs);
  line-height: 1.7;
}
.eui-comp__table th,
.eui-comp__table td {
  text-align: left;
  padding: var(--es-space-2) var(--es-space-3);
  border-bottom: 1px solid var(--es-border-lighter);
  vertical-align: top;
  word-break: break-word;
}
.eui-comp__table th {
  font-weight: 600;
  color: var(--es-text-secondary);
  background: var(--es-bg-subtle);
  white-space: nowrap;
}
.eui-comp__table tr:last-child td {
  border-bottom: 0;
}
.eui-comp__ok {
  color: var(--es-success-text);
  font-weight: 600;
}
.eui-comp__bad {
  color: var(--es-danger-text);
  font-weight: 600;
}
.eui-comp__links {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: var(--es-space-3);
}
.eui-comp__link {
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
.eui-comp__link:hover {
  border-color: var(--es-brand-primary);
}
.eui-comp__link strong {
  font-size: var(--es-text-base);
  color: var(--es-text-primary);
}
.eui-comp__link span {
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.eui-comp__footer {
  margin: var(--es-space-4) 0 0;
  font-size: var(--es-text-xs);
  line-height: 1.9;
  color: var(--es-text-secondary);
}
@media (max-width: 640px) {
  .eui-comp__hero h1 {
    font-size: var(--es-text-2xl);
  }
  .eui-comp__head h2 {
    font-size: var(--es-text-xl);
  }
  .eui-comp__step {
    display: none;
  }
}
</style>
