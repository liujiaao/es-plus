<template>
  <div class="dc" data-testid="comp-demo-page">
    <!-- ── Hero ─────────────────────────────────────────────── -->
    <header class="dc-hero">
      <div class="dc-badges">
        <span class="dc-badge">自由组合 · composition@4</span>
        <span class="dc-badge dc-badge--muted">真实生成 Page.vue</span>
        <span class="dc-badge dc-badge--muted">手写 useComposition</span>
        <span class="dc-badge dc-badge--muted">本地 mock 后端</span>
      </div>
      <h1>运营工作台 · OrderOps：把查询、表格、弹窗、图表与页头装进一张页面</h1>
      <p class="dc-lead">
        这是<strong>真正跑起来的自由组合</strong>：<code>Page.vue</code> 由真实
        <code>generate_composition</code>（composition@4）在构建期生成、原字节落盘，主站
        <code>import</code> 即运行；旁边是<strong>同一场景的手写等价页</strong>（模板 refs +
        <code>useComposition</code>）。两者共用同一批片段与同一个 <code>HostChart</code>，
        差别只在「页面壳与接线是生成的还是手写的」。
      </p>
      <p class="dc-hero-note">
        5 个节点（查询表单 / 表格 / 编辑弹窗 / 自定义 SVG 图表 / 页头 slot）· layout
        <code>tabs</code>（orders / insight）· 3 条显式 wire + 4 条契约派生 wire · 一条
        JSONLogic guard（仅待处理行可编辑）· 数据是宿主注入的本地内存 mock，<strong>不连真实网络</strong>。
      </p>
      <div class="dc-cta">
        <router-link class="dc-btn dc-btn--primary" to="/demos/composition#run">运行工作台</router-link>
        <router-link class="dc-btn" to="/demos/composition#artifacts">看生成物</router-link>
        <router-link class="dc-btn" to="/demos/composition#handwritten">看手写等价</router-link>
        <router-link class="dc-btn" to="/guide/composition">读组合指南</router-link>
        <router-link class="dc-btn dc-btn--ghost" to="/advanced/use-composition">独立手写示例</router-link>
      </div>
      <ul class="dc-hero-facts">
        <li><strong>生成</strong>：<code>generate_composition</code> 真实调用（<code>{{ artifacts.meta.contract }}</code>，指纹 <code>{{ artifacts.envelope.fingerprint }}</code>）</li>
        <li><strong>校验</strong>：<code>verify_artifact</code> 真实通过（{{ artifacts.verify.checks.length }} 项）· <code>read_page</code> 回放逐字节相同</li>
        <li><strong>运行</strong>：主站 vue3 + Element Plus 真实挂载；es-pc 同场景 antdv 生成页真实运行；浏览器 e2e 覆盖查询 / 编辑 / guard / 图表事件 / slot / debug</li>
        <li><strong>不声称</strong>：不是任意画布 / BI / 大屏；不生成路由 / 登录 / 菜单；三端是「同 plan 可生成、各自过编译」，不是「三端一致界面」</li>
      </ul>
    </header>

    <!-- ── 1. 运行区 ─────────────────────────────────────────── -->
    <section id="run" class="dc-section">
      <div class="dc-section-head">
        <span class="dc-step">01</span>
        <h2>运行区：同一场景，两种写法</h2>
      </div>
      <p class="dc-p">
        先切到「生成页 Page.vue」亲手走一遍；再切到「手写 useComposition」做同样的操作，对比调试面板。
        生成页的 <code>resolution / wiring</code> 由同一运行时在同一份 wires 上构建期算出，
        <code>dispatches</code> 是宿主观测（mock 请求 + 页面事件）；手写页的调试三视图全部来自真实的
        <code>useComposition({ debug: true })</code>，能直接看到 guard 拦截的 <code>blocked: guard</code>。
      </p>
      <CompositionLab />
      <p class="dc-note">
        <strong>为什么生成页不直接开 debug？</strong>当前 <code>emitCompositionV4</code> 没有 debug 选项
        （页面固定 <code>useComposition({ … })</code>），所以本页不伪造一个运行时内部日志：生成页用
        「构建期同源快照 + 宿主观测」，运行时内部 <code>dispatches</code> 由手写等价页提供真实证据。
        这是源码现状，已列入下方「边界」。
      </p>
    </section>

    <!-- ── 2. 意图表 ─────────────────────────────────────────── -->
    <section id="intent" class="dc-section">
      <div class="dc-section-head">
        <span class="dc-step">02</span>
        <h2>意图表：节点、布局、接线与 guard</h2>
      </div>
      <p class="dc-p">
        这份 JSON 就是传给 <code>generate_composition</code> 的全部输入（节点 <code>intent</code> 还会过各自场景的
        Zod 形状）。五个节点各司其职：三个<strong>生成片段</strong>、一个<strong>宿主不透明组件</strong>、
        一个<strong>slot</strong>；布局只有 <code>stack / grid / tabs</code>，这里用 <code>tabs</code>。
      </p>

      <div class="dc-table-wrap">
        <table class="dc-table" data-testid="comp-node-table">
          <thead><tr><th>节点</th><th>kind / 产物</th><th>职责</th><th>通道</th></tr></thead>
          <tbody>
            <tr v-for="n in nodeRows" :key="n.id">
              <td><code>{{ n.id }}</code><span v-if="n.role" class="dc-chip">role: {{ n.role }}</span></td>
              <td><code>{{ n.kind }}</code> · {{ n.artifact }}</td>
              <td>{{ n.what }}</td>
              <td><code>{{ n.channels }}</code></td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 class="dc-h3">最终接线（显式 + 契约派生）</h3>
      <p class="dc-p dc-p--tight">
        显式 wire 覆盖同源派生；其余由 <code>ARTIFACT_RUNTIME</code> 派生。运行时（生成页内嵌 / 手写页显式）与
        本表使用<strong>同一份最终 wires</strong>（<code>{{ artifacts.runtimeDebug.wiring.wires.length }}</code> 条）。
      </p>
      <div class="dc-table-wrap">
        <table class="dc-table" data-testid="comp-wire-table">
          <thead><tr><th>from</th><th>when</th><th>guard</th><th>to</th><th>来源</th></tr></thead>
          <tbody>
            <tr v-for="(w, i) in wireRows" :key="i" :data-testid="`comp-wire-row-${i}`">
              <td><code>{{ w.from }}</code></td>
              <td><code>{{ w.when }}</code></td>
              <td><code>{{ w.guard }}</code></td>
              <td><code>{{ w.to }}</code></td>
              <td><span class="dc-chip" :class="w.source === '显式' ? 'dc-chip--accent' : ''">{{ w.source }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>

      <details class="dc-details" open>
        <summary>意图表 JSON（<code>docs/demos/composition/intent.json</code>）</summary>
        <CodePanel :code="intentText" label="intent.json" lang="json" download-name="intent.json" testid="comp-intent" />
      </details>

      <div class="dc-grid-2">
        <article class="dc-card">
          <h3>为什么这样拆</h3>
          <ul class="dc-list">
            <li><strong>filters / orders / edit 用片段</strong>：查询、表格、弹窗是标准件，交给 <code>generate_form / generate_table / generate_dialog</code>；组合页只负责把它们接起来。</li>
            <li><strong>chart 用 component</strong>：原生 SVG 图表是自己写的，生成器不内省它；只声明 <code>manifest: { exposes: ['refresh'], emits: ['point-click'] }</code>，通道之外没有魔法。</li>
            <li><strong>header 用 slot</strong>：页头内容归宿主（本页由 <code>#header</code> 注入）；slot 没有任何通道，不能当 wire 端点。</li>
            <li><strong>tabs 而不是自由画布</strong>：订单区（页头 + 查询 + 表格 + 弹窗）与看板区（图表）按 region 切换；布局类型只有三种，没有绝对定位 / 拖拽。</li>
          </ul>
        </article>
        <article class="dc-card">
          <h3>guard 与派生规则</h3>
          <ul class="dc-list">
            <li><strong>guard</strong>：<code>{{ guardText }}</code> —— 求值上下文 <code>{ action, node, row, payload }</code>；假值直接跳过（fail-closed），目标不会被调用。</li>
            <li><strong>派生</strong>：<code>filters.query / reset → orders.reload</code>、<code>edit.onSuccess → orders.refresh</code>（master 表）；<code>filters.submit → 页面事件 save</code> 也会派生，但 <code>buttons:'query'</code> 没有提交按钮 —— 见生成提示。</li>
            <li><strong>显式</strong>：<code>orders.row-action#edit → edit.open</code>（带 guard）、<code>orders.row-action#sync-chart → chart.refresh</code>、<code>chart.point-click → page:emit chart-point-click</code>。</li>
            <li><strong>多表无 master</strong>：派生会降级为页面事件；本页只有一张表并声明 <code>role:'master'</code>，所以 query/reset/onSuccess 有确定目标。</li>
          </ul>
        </article>
      </div>
    </section>

    <!-- ── 3. 生成物 ─────────────────────────────────────────── -->
    <section id="artifacts" class="dc-section">
      <div class="dc-section-head">
        <span class="dc-step">03</span>
        <h2>生成物：真实工具输出，逐字节落盘</h2>
      </div>
      <p class="dc-p">
        下面每一块都来自构建脚本 <code>scripts/gen-composition-demo.mjs</code> 的真实调用结果（落盘在
        <code>docs/demos/composition/</code> 与 <code>es-plus-docs/src/components/composition/generated/</code>）；
        页面直接 <code>import</code> 生成文件与 <code>?raw</code> 源码，<strong>没有手抄生成代码</strong>。
      </p>

      <div class="dc-tabs" role="tablist" aria-label="生成物">
        <button
          v-for="t in artifactTabs"
          :key="t.key"
          type="button"
          role="tab"
          class="dc-tab"
          :class="{ 'is-active': artifactTab === t.key }"
          :aria-selected="artifactTab === t.key"
          :data-testid="`comp-artifact-tab-${t.key}`"
          @click="artifactTab = t.key"
        >{{ t.label }}<span class="dc-tab__note">{{ t.note }}</span></button>
      </div>

      <div class="dc-panel" data-testid="comp-artifact-panel">
        <!-- Page.vue -->
        <div v-if="artifactTab === 'page'" data-testid="comp-artifact-panel-page">
          <p class="dc-p dc-p--tight">
            <strong><code>generated/Page.vue</code></strong> —— <code>generate_composition</code> 产出的页面壳：
            <code>useComposition</code> 驱动、内嵌最终 wires 与节点表、<code>defineEmits</code> /
            <code>defineExpose</code> 与 <code>faces</code> 一致。主站运行区挂载的就是它（<code>OrderOpsGenerated.vue</code> 只负责注入 mock 与接事件）。
          </p>
          <CodePanel :code="pageSource" label="generated/Page.vue" lang="vue" download-name="Page.vue" testid="comp-page" />
        </div>

        <!-- fragments -->
        <div v-else-if="artifactTab === 'fragments'" data-testid="comp-artifact-panel-fragments">
          <p class="dc-p dc-p--tight">
            三个片段是<code>emitSceneArtifact</code> 的原始单文件产物（与单独生成逐字节相同），组合时只改名为
            <code>&lt;nodeId&gt;.vue</code> 供 <code>Page.vue</code> 相对导入。切到「手写等价」用的也是这三份文件。
          </p>
          <div class="dc-subtabs" role="tablist" aria-label="片段">
            <button
              v-for="f in fragmentTabs"
              :key="f.key"
              type="button"
              role="tab"
              class="dc-subtab"
              :class="{ 'is-active': fragTab === f.key }"
              :aria-selected="fragTab === f.key"
              :data-testid="`comp-frag-tab-${f.key}`"
              @click="fragTab = f.key"
            >{{ f.label }}</button>
          </div>
          <CodePanel :code="activeFragment.code" :label="activeFragment.path" lang="vue" :download-name="activeFragment.path" testid="comp-frag" />
        </div>

        <!-- compositionPlan -->
        <div v-else-if="artifactTab === 'plan'" data-testid="comp-artifact-panel-plan">
          <p class="dc-p dc-p--tight">
            <strong><code>read_page</code> 回读的 <code>compositionPlan</code></strong>（<code>es-plus.composition-source@1</code>）：
            生成器把自己的完整输入写进 <code>// __esPlusCompositionSource:</code> 注释，<code>read_page</code> 只解压、不猜。
            把它原样回灌 <code>generate_composition</code> → 逐字节相同（见「改与接管」）。
          </p>
          <CodePanel :code="planText" label="compositionPlan（read_page 回读）" lang="json" download-name="compositionPlan.json" testid="comp-plan" />
        </div>

        <!-- envelope -->
        <div v-else-if="artifactTab === 'envelope'" data-testid="comp-artifact-panel-envelope">
          <p class="dc-p dc-p--tight">
            <strong><code>es-plus.composition@4</code> 信封</strong>：含 <code>layout / components / slots / roles /
            wires / faces / page / nodes</code> 与内容指纹；<code>nodes</code> 里每个片段的信封是
            <code>es-plus.artifact@3</code>（SHA-256 指纹、<code>generator</code>、<code>regionHashes</code>）。
          </p>
          <p class="dc-warn">
            <strong>口径差异（源码现状）</strong>：v4 信封里 <code>nodes[].files[].path</code> 仍是片段生成器的内部名
            （<code>{{ nodeOriginalNames }}</code>），而 <code>Page.vue</code> 实际导入 / 落盘的是
            <code>&lt;nodeId&gt;.vue</code>（<code>filters.vue</code> / <code>orders.vue</code> / <code>edit.vue</code>）。
            <code>host.runtime.files</code> 取自信封，所以也带着内部名。本页的 <code>verify_artifact</code> 用
            <strong>实际落盘文件名</strong>调用；这处不一致没有在本批改源码，如实展示。
          </p>
          <CodePanel :code="envelopeText" label="envelope.json" lang="json" download-name="envelope.json" testid="comp-envelope" />
        </div>

        <!-- host -->
        <div v-else-if="artifactTab === 'host'" data-testid="comp-artifact-panel-host">
          <p class="dc-p dc-p--tight">
            <strong><code>esplus.host@1</code> 宿主块</strong>（由 MCP 层附加在成功信封上，不参与指纹）：
            <code>state</code> / <code>ownership</code> / <code>preflight</code> / <code>runtime</code> /
            <code>preview</code> / <code>verify</code> / <code>next[]</code> / <code>budget</code>。
            <code>next[]</code> 指向 <code>verify_artifact</code> 与 <code>generate_composition</code>。
          </p>
          <CodePanel :code="hostText" label="host.json" lang="json" download-name="host.json" testid="comp-host" />
        </div>

        <!-- verify -->
        <div v-else-if="artifactTab === 'verify'" data-testid="comp-artifact-panel-verify">
          <p class="dc-p dc-p--tight">
            <strong><code>verify_artifact</code></strong>（只判不改，0 模型调用）用实际落盘文件调用：target
            <code>vue3</code>、mode <code>composition</code>。结果
            <span class="dc-ok" data-testid="comp-verify-passed">passed: {{ artifacts.verify.passed }}</span>。
            注意它只校验文件形状 / 路径 / 结构 / 编译日志特征，<strong>不证明业务正确</strong>；业务交互由 e2e 证明。
          </p>
          <div class="dc-table-wrap">
            <table class="dc-table">
              <thead><tr><th>check</th><th>结果</th><th>detail</th></tr></thead>
              <tbody>
                <tr v-for="c in artifacts.verify.checks" :key="c.id">
                  <td><code>{{ c.id }}</code></td>
                  <td :class="c.ok ? 'dc-ok' : 'dc-bad'">{{ c.ok ? '✓' : '✗' }}</td>
                  <td>{{ c.detail || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <CodePanel :code="verifyText" label="verify.json" lang="json" download-name="verify.json" testid="comp-verify" />
        </div>

        <!-- handoff -->
        <div v-else-if="artifactTab === 'handoff'" data-testid="comp-artifact-panel-handoff">
          <p class="dc-p dc-p--tight">
            <strong><code>esplus_claim</code> / <code>esplus_eject</code> 的真实结果</strong>：
            两者都返回 <code>isError: true</code>、<code>[no-handoff-meta]</code>。这不是演示失败 ——
            <code>handoff@1</code> 目前只覆盖整页 CRUD（<code>generate_scene({ scene:'crud', handoff:true })</code>），
            组合页没有 host 区 / eject 元数据，所以组合的「接管」路径是 <code>read_page</code> 取回 plan 后自行维护。
            相关契约与 CRUD 侧的 handoff 闭环见 <router-link to="/guide/ai-delivery">AI 可验证交付</router-link> 与
            <router-link to="/demos/crud">整页 CRUD 示例</router-link>。
          </p>
          <div class="dc-grid-2">
            <article class="dc-card">
              <h3>esplus_claim <span class="dc-bad">isError</span></h3>
              <pre class="dc-pre dc-pre--error" data-testid="comp-claim-result">{{ artifacts.handoff.claim.text }}</pre>
            </article>
            <article class="dc-card">
              <h3>esplus_eject <span class="dc-bad">isError</span></h3>
              <pre class="dc-pre dc-pre--error" data-testid="comp-eject-result">{{ artifacts.handoff.eject.text }}</pre>
            </article>
          </div>
          <CodePanel :code="handoffText" label="handoff.json" lang="json" download-name="handoff.json" testid="comp-handoff" />
        </div>

        <!-- warnings -->
        <div v-else data-testid="comp-artifact-panel-warnings">
          <p class="dc-p dc-p--tight">
            生成器返回的<strong>非阻塞提示</strong>（原样展示，不是错误）：
          </p>
          <ul class="dc-list dc-list--warn" data-testid="comp-warnings">
            <li v-for="(w, i) in artifacts.warnings" :key="i">{{ w }}</li>
          </ul>
          <p class="dc-note">
            第二条不是本页的配置错误，而是组合派生规则的一条真实限制：<code>form</code> 片段的
            <code>buttons</code> 只有 <code>'none' | 'query' | 'submit'</code>，<code>buttons:'query'</code>
            只渲染查询/重置，运行时仍会为 <code>submit</code> 派生 <code>→ 页面事件 save</code>，于是
            <code>save</code> 出现在 <code>faces.emit</code> 里却永远触发不了。查询与提交按钮不能同时出现；
            要提交请另设表单片段或改用手写页（手写页也有这条派生，只是调试面板会如实显示它没被触发）。
          </p>
        </div>
      </div>
    </section>

    <!-- ── 4. 手写等价 ─────────────────────────────────────────── -->
    <section id="handwritten" class="dc-section">
      <div class="dc-section-head">
        <span class="dc-step">04</span>
        <h2>手写等价：模板 refs + useComposition，布局归你</h2>
      </div>
      <p class="dc-p">
        手写页 <code>OrderOpsHandwritten.vue</code> 与生成页共用同一批片段（<code>generated/filters.vue</code> /
        <code>orders.vue</code> / <code>edit.vue</code>）和同一个 <code>HostChart.vue</code>；手写的是
        <strong>页面模板、tabs 布局、wires 与宿主事件</strong>。接线全部交给运行时：
        <code>filters.query → orders.reload</code>、<code>edit.onSuccess → orders.refresh</code> 等由
        <code>ARTIFACT_RUNTIME</code> 派生；显式 3 条与生成页逐条相同。它已在运行区「手写 useComposition」tab 真实运行。
      </p>

      <div class="dc-grid-2">
        <article class="dc-card">
          <h3>模板关键段</h3>
          <pre class="dc-pre" data-testid="comp-hand-template">{{ handTemplate }}</pre>
        </article>
        <article class="dc-card">
          <h3>挂在运行时上的 4 个 ref</h3>
          <ul class="dc-list">
            <li><code>filtersRef</code> / <code>ordersRef</code> / <code>editRef</code> / <code>chartRef</code> —— 传给 <code>useComposition({ nodes })</code>。</li>
            <li>模板里 <code>@query="onQuery"</code>、<code>@row-action="onRowAction"</code>、<code>@point-click="onChartPointClick"</code> 都只是薄包装：调用 <code>page.*</code> 再同步 debug 快照。</li>
            <li><code>page.componentHandlers['chart']['point-click']</code> 与生成页模板里的绑定<strong>同一个 handler</strong>；<code>page.rowActionHandlers['orders']</code> 同理。</li>
            <li><code>emit</code> 回调接收页面事件（如 <code>chart-point-click</code>，payload <code>{ id, data }</code>），不传 <code>emit</code> 且会产生页面事件时 setup 期直接报错。</li>
            <li><strong>不要把生成侧节点形状直接交给运行时</strong>：<code>kind:'component' / importFrom / layout / @slot</code> 是生成器词汇；运行时只认 <code>{ artifact, ref | open, role, rowActions, manifest }</code> 与 wires。</li>
          </ul>
        </article>
      </div>

      <div class="dc-subtabs" role="tablist" aria-label="手写源码">
        <button
          v-for="t in handTabs"
          :key="t.key"
          type="button"
          role="tab"
          class="dc-subtab"
          :class="{ 'is-active': handCodeTab === t.key }"
          :aria-selected="handCodeTab === t.key"
          :data-testid="`comp-hand-tab-${t.key}`"
          @click="handCodeTab = t.key"
        >{{ t.label }}</button>
      </div>
      <CodePanel :code="activeHandCode.code" :label="activeHandCode.path" lang="vue" :download-name="activeHandCode.download" :testid="`comp-hand-${handCodeTab}`" />

      <p class="dc-note">
        独立入口：<router-link to="/advanced/use-composition">/advanced/use-composition</router-link>
        只保留手写示例与调试三视图，适合第一次接触 <code>useComposition</code> 的读者；本页的「运行区 → 手写 useComposition」tab 是同一个组件的另一处挂载。
      </p>
    </section>

    <!-- ── 5. 改与接管 ─────────────────────────────────────────── -->
    <section id="change" class="dc-section">
      <div class="dc-section-head">
        <span class="dc-step">05</span>
        <h2>改与接管：read_page → 改 plan → 重生成 → verify</h2>
      </div>
      <p class="dc-p">
        组合页没有单页 CRUD IR，也不该用 <code>patch_config</code> / <code>$id</code> 那套（那是整页 CRUD 配置的改法）。
        组合的改法是：<code>read_page</code> 取回 <code>compositionPlan</code> → 改 plan → 回灌 <code>generate_composition</code>。
        下面全部来自真实工具调用；<strong>不写盘</strong>，页面展示的仍是原始「仅 pending 可编辑」版本。
      </p>

      <ol class="dc-flow" data-testid="comp-change-flow">
        <li>
          <strong>read_page</strong>：<code>kind: composition</code>，返回 plan（5 节点 / tabs / 3 显式 wire）。
          原样回放 <code>generate_composition</code> → <code>Page.vue</code> 逐字节相同、指纹相同
          （<code>{{ artifacts.replay.fingerprintEqual ? '一致' : '不一致' }}</code>：<code>{{ artifacts.replay.fingerprintBefore }}</code>）。
        </li>
        <li>
          <strong>改一次</strong>：把「编辑」行按钮的 guard 从
          <code>{{ JSON.stringify(artifacts.change.guard.before) }}</code>
          放宽为 <code>{{ JSON.stringify(artifacts.change.guard.after) }}</code>（待处理或处理中都可编辑）。
        </li>
        <li>
          <strong>重新生成</strong>：指纹
          <code>{{ artifacts.change.before.fingerprint }}</code> → <code>{{ artifacts.change.after.fingerprint }}</code>
          （<code>{{ artifacts.change.fingerprintChanged ? '已变化' : '未变化' }}</code>），只有 <code>Page.vue</code> 变；
          <code>verify_artifact</code> 再次通过（<code>passed: {{ artifacts.change.verifyAfter.passed }}</code>）。
        </li>
        <li>
          <strong>接管</strong>：<code>esplus_claim</code> / <code>esplus_eject</code> 真实返回
          <code>no-handoff-meta</code>（组合页暂无 handoff@1）—— 所以组合的接管 = 保存 plan + 自己维护生成文件；
          需要受管分区 / eject 时用整页 CRUD 的 handoff 链（见 <router-link to="/guide/ai-delivery">/guide/ai-delivery</router-link>）。
        </li>
      </ol>

      <div class="dc-grid-2" data-testid="comp-change">
        <article class="dc-card">
          <h3>guard 变更（语义）</h3>
          <div class="dc-kv">
            <div><span class="dc-kv__k">before</span><code>{{ JSON.stringify(artifacts.change.guard.before) }}</code></div>
            <div><span class="dc-kv__k">after</span><code>{{ JSON.stringify(artifacts.change.guard.after) }}</code></div>
            <div><span class="dc-kv__k">改后页面行数</span><code>{{ artifacts.change.before.pageLines }} → {{ artifacts.change.after.pageLines }}</code></div>
            <div><span class="dc-kv__k">diff 变更行</span><code>{{ artifacts.change.diff.changedLines }}</code><span v-if="artifacts.change.diff.foldedSource" class="dc-muted">（含来源注释整行，已折叠）</span></div>
          </div>
          <p class="dc-note">
            <code>Page.vue</code> 的 diff（省略 <code>// __esPlusCompositionSource:</code> 来源注释整行；它随 plan 一起变化，完整 plan 见上方意图表）。
          </p>
          <CodePanel :code="diffText" label="Page.vue diff（仅展示）" lang="diff" download-name="Page.vue.diff" testid="comp-change-diff" />
        </article>
        <article class="dc-card">
          <h3>工具调用序列（真实结果）</h3>
          <div class="dc-table-wrap">
            <table class="dc-table">
              <thead><tr><th>#</th><th>tool</th><th>结果</th><th>说明</th></tr></thead>
              <tbody>
                <tr v-for="(c, i) in artifacts.mcp.calls" :key="i">
                  <td>{{ i + 1 }}</td>
                  <td><code>{{ c.tool }}</code></td>
                  <td :class="c.ok ? 'dc-ok' : 'dc-bad'">{{ c.ok ? 'ok' : 'isError' }}</td>
                  <td>{{ callNote(c) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="dc-note">
            <strong>AI 来路</strong>：本页产物<strong>没有调用 LLM</strong> —— 构建脚本直接驱动 mcp-server 的真实工具
            handler（入参过各自 zod shape）。接入 LLM 时，模型只需填同一份 plan；之后的
            <code>generate_composition → read_page → verify_artifact</code> 完全确定性。真实 MCP 调用链见
            <router-link to="/ai-gallery/workflows">/ai-gallery/workflows</router-link> 与
            <router-link to="/guide/ai-delivery">/guide/ai-delivery</router-link>。
          </p>
        </article>
      </div>
    </section>

    <!-- ── 6. 边界 ─────────────────────────────────────────────── -->
    <section id="boundaries" class="dc-section">
      <div class="dc-section-head">
        <span class="dc-step">06</span>
        <h2>边界：能做什么、不做什么、缺口在哪</h2>
      </div>
      <div class="dc-grid-2" data-testid="comp-boundaries">
        <article class="dc-card dc-card--ok">
          <h3>本页已证明</h3>
          <ul class="dc-list">
            <li>composition@4 的 <code>fragment / component / slot</code> 节点、<code>tabs</code> 布局、显式 + 派生 wires、JSONLogic guard 在<strong>真实浏览器</strong>里跑通。</li>
            <li>查询 → 表格刷新；待处理行编辑 → 弹窗 → 保存（PUT）→ 刷新；非待处理行编辑被 guard 拦截；图表 emit → 页面事件；表格行 → <code>chart.refresh()</code>；slot 页头可见。</li>
            <li><code>read_page</code> 回放逐字节相同；改 guard 后指纹变化且 <code>verify_artifact</code> 通过；<code>claim/eject</code> 的真实拒绝结果。</li>
            <li>手写 <code>useComposition({debug:true})</code> 三视图可观测（含 <code>blocked: guard</code>）。</li>
          </ul>
        </article>
        <article class="dc-card dc-card--warn">
          <h3>不做什么 / 没做</h3>
          <ul class="dc-list">
            <li><strong>不是画布</strong>：layout 只有 <code>stack / grid / tabs</code>；没有自由拖拽、绝对定位、BI 大屏、仪表盘编排。</li>
            <li><strong>不生成页面壳</strong>：<code>Page.vue</code> 是页面组件，不生成路由 / 登录 / 菜单 / 权限守卫；挂进路由与布局是宿主的事（见下方挂载片段）。</li>
            <li><strong>不生成 HTTP</strong>：组合只接线；取数来自片段自己的 <code>apiUrl</code> / 组件 / 宿主注入。本页 mock 是宿主的内存后端，不是真实接口。</li>
            <li><strong>不是任意组件编排</strong>：component 只声明 manifest 通道，无意图、无内省、不生成逻辑；slot 无通道；form 至多一个。</li>
            <li><strong>三端不冒称一致界面</strong>：同一 plan 可生成 vue3 / antdv / vue2 并由各自编译器验证；渲染包、组件能力与视觉由 UI 库决定，见下方兼容表。</li>
            <li><strong>生成页无内置 debug</strong>：发射器目前没有 debug 选项；运行时内部派发由手写页提供。</li>
            <li><strong>生成的 tabs 只带 <code>role="tab"</code> + <code>is-active</code></strong>：没有 <code>aria-selected</code> / <code>aria-controls</code>（手写页补了 <code>aria-selected</code>）；宿主只补了外观样式，未改生成物。</li>
            <li><strong>handoff 未覆盖组合</strong>：<code>claim/eject</code> 报 <code>no-handoff-meta</code>；组合接管靠 plan + 人工。</li>
            <li><strong>v4 信封文件命名口径差异</strong>：<code>host.runtime.files</code> / <code>nodes[].files[].path</code> 是片段内部名（FormBlock.vue 等），与 Page.vue 实际导入的 <code>&lt;nodeId&gt;.vue</code> 不一致；<code>verify</code> 用实际文件调用。</li>
          </ul>
        </article>
      </div>

      <div class="dc-grid-2">
        <article class="dc-card">
          <h3>挂载片段（宿主手写，不是生成器产物）</h3>
          <pre class="dc-pre" data-testid="comp-mount-snippet">{{ mountSnippet }}</pre>
          <p class="dc-note">
            本页运行区的真实接法就是 <code>OrderOpsGenerated.vue</code>（<code>import Page.vue</code>、注入全局
            <code>httpRequest</code>、接 <code>@chart-point-click</code>、用 <code>#header</code> 填 slot）——
            路由仍由站点 <code>es-plus-docs/src/router/index.ts</code> 提供，生成器不碰路由。
          </p>
        </article>
        <article class="dc-card" data-testid="comp-compat">
          <h3>三端与 Vue 2 兼容性（实测）</h3>
          <div class="dc-table-wrap">
            <table class="dc-table" data-testid="comp-compat-table">
              <thead><tr><th>target</th><th>产物</th><th>SFC 编译</th><th>本页运行</th></tr></thead>
              <tbody>
                <tr v-for="t in artifacts.compat.targets" :key="t.target">
                  <td><code>{{ t.target }}</code></td>
                  <td><code>{{ (t.files || []).join(', ') }}</code></td>
                  <td :class="t.compiled ? 'dc-ok' : 'dc-bad'">{{ t.compiled ? '✓ 通过' : '✗ 失败' }}</td>
                  <td>{{ t.target === 'vue3' ? '✓ 主站运行' : t.target === 'antdv' ? '✓ es-pc 运行' : '— 未运行（仅生成 + 编译）' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="dc-p dc-p--tight">
            <strong>es-pc（Ant Design Vue）</strong>：同一 intent 的 <code>antdv</code> 产物已在 es-pc
            <a href="https://antdv.esplus-ai.com/#/demos/composition" target="_blank" rel="noopener">/demos/composition</a>
            真实运行（同一套 mock 后端 / 宿主接法 / <code>#header</code> / 页面事件；路由由 es-pc 站点提供，见
            <code>es-pc/src/views/DemosComposition.vue</code>）；本页只运行 vue3。两端共用同一份意图表，
            <code>wires</code> 逐字相同，产物包名与 UI 组件按端适配。
          </p>
          <p class="dc-p dc-p--tight">
            <strong>es-eui（Vue 2.6）结论：as-is 不能原样运行</strong>（<span class="dc-bad">not-runnable-as-is</span>）；
            <strong>C 方案（host 映射）已真实运行</strong>。实测：es-eui 是 <code>vue {{ artifacts.compat.esEui.vue }}</code> +
            <code>@vue/composition-api {{ artifacts.compat.esEui.compositionApi }}</code>；
            <code>vue.defineComponent = {{ artifacts.compat.esEui.vueExports.defineComponent }}</code>、
            <code>vue.ref = {{ artifacts.compat.esEui.vueExports.ref }}</code>；
            composition-api ref 没有 <code>__v_isRef</code>（<code>isRef()=true</code>）：交给真实
            <code>useComposition</code> 时 <code>refresh()</code> 调用次数为
            <code>{{ artifacts.compat.esEui.useCompositionRefProbe.compApiRef.refreshCalls }}</code>，传
            <code>isRef</code> 后为 <code>{{ artifacts.compat.esEui.useCompositionRefProbe.compApiRefWithIsRef.refreshCalls }}</code>，
            plain handle 为 <code>{{ artifacts.compat.esEui.useCompositionRefProbe.plainHandle.refreshCalls }}</code>。
            同 plan 生成的 vue2 片段从 <code>'vue'</code> 导入
            <code>{{ artifacts.compat.esEui.generatedVue2FragmentImports.join(' / ') }}</code>（Vue 2.7 形状）；
            @4 <code>Page.vue</code> 缺 <code>components</code> 已由 P0 修复（当前注册
            <code>{{ artifacts.compat.esEui.generatedVue2PageComponents.join(' / ') }}</code>，未注册
            <code>{{ artifacts.compat.esEui.generatedVue2UnregisteredComponents.length }}</code> 个）。
            生成页 as-is 阻塞：<code>{{ artifacts.compat.esEui.pageBlockers.join(' / ') }}</code>；手写 useComposition 另需 isRef / plain handle（<code>{{ artifacts.compat.esEui.handwrittenBlockers.join(' / ') }}</code>）。
          </p>
          <p v-if="artifacts.compat.esEui.withMapping" class="dc-p dc-p--tight">
            <strong>映射版实测（C）</strong>：es-eui 保持 Vue 2.6，构建期把 <code>vue$</code> 映射到
            <code>@es-plus/vue2/vue26</code>、生成时 <code>typescript:false</code>；
            <a href="https://esui.esplus-ai.com/#/demos/composition" target="_blank" rel="noopener">es-eui /demos/composition</a>
            真实运行（{{ artifacts.compat.esEui.withMapping.status }} · {{ artifacts.compat.esEui.withMapping.e2e?.test || 'e2e' }} ·
            {{ artifacts.compat.esEui.withMapping.verifiedAt }}）。as-is 仍不可运行；Vue 2.7 原生且同样需处理 TS。
          </p>
          <ul class="dc-list">
            <li v-for="(r, i) in artifacts.compat.esEui.requirements" :key="i">{{ r }}</li>
          </ul>
          <p class="dc-note">
            Vue 2 支持策略与迁移见 <router-link to="/guide/vue2">/guide/vue2</router-link> 与
            <router-link to="/guide/vue2-eol">/guide/vue2-eol</router-link>。
          </p>
        </article>
      </div>

      <p class="dc-note">
        选择建议：标准列表 / 查询 + 表格 + 增删改弹窗 → 用<strong>整页 CRUD</strong>（见
        <router-link to="/demos/crud">/demos/crud</router-link>）；一张页面要装多个独立区块、要自定义布局或接入自己的组件 →
        用<strong>自由组合</strong>；只要片段本身、由宿主自己编排 → 看
        <router-link to="/fragment-dashboard">/fragment-dashboard</router-link>。
      </p>
    </section>

    <!-- ── 7. 继续读 ─────────────────────────────────────────── -->
    <section id="next" class="dc-section">
      <div class="dc-section-head">
        <span class="dc-step">07</span>
        <h2>继续读</h2>
      </div>
      <div class="dc-links">
        <router-link class="dc-link" to="/guide/composition">
          <strong>组合指南</strong>
          <span>概念、两种写法、layout / component / slot / wires / guard、useComposition API、debug、handoff 边界与选择表。</span>
        </router-link>
        <router-link class="dc-link" to="/advanced/use-composition">
          <strong>useComposition 手写组合页</strong>
          <span>只留手写示例 + 模板 refs + debug 三视图的独立入口。</span>
        </router-link>
        <router-link class="dc-link" to="/fragment-dashboard">
          <strong>片段拼装 · 分析看板</strong>
          <span>三个生成片段 + 原生 SVG 图表 + 宿主手写编排：证明「片段作为组件」，但不走 useComposition 自动接线。</span>
        </router-link>
        <router-link class="dc-link" to="/ai-gallery/composition">
          <strong>组合画廊 · 事实检视（18 例）</strong>
          <span>CRUD 多面归并的组合事实与三端产物检视；不是 composition@4 布局组合，本页才是运行中的组合工作台。</span>
        </router-link>
        <router-link class="dc-link" to="/guide/recipes">
          <strong>实战配方</strong>
          <span>可直接抄的组合 / 服务 / 补丁 / handoff 配方；含「什么时候用 + 常见错误 + 上线前要改什么」。</span>
        </router-link>
        <router-link class="dc-link" to="/ai-gallery/workflows">
          <strong>MCP 工具工作流</strong>
          <span>真实工具调用链（含 handoff 的 generate_scene → claim → eject）；对照本页的工具序列。</span>
        </router-link>
        <router-link class="dc-link" to="/guide/ai-delivery">
          <strong>AI 可验证交付</strong>
          <span>artifact@3 / patch@1 / host-protocol@1 / verify_artifact / handoff / eval：保证什么、不保证什么。</span>
        </router-link>
        <router-link class="dc-link" to="/two-routes">
          <strong>两条主线</strong>
          <span>整页 CRUD 与自由组合怎么选、共享什么底座、边界在哪。</span>
        </router-link>
      </div>
      <p class="dc-footer-note">
        生成物单源：<code>docs/demos/composition/</code>（intent / read-page / envelope / host / verify / handoff /
        change / runtime-debug / compat / mcp-calls / generated）与
        <code>es-plus-docs/src/components/composition/generated/</code>（页面 import 的 Page.vue、三个片段、artifacts.json）。
        重跑：<code>node scripts/gen-composition-demo.mjs</code>；校验：<code>node scripts/gen-composition-demo.mjs --check</code>。
        本页交互由 Playwright <code>composition-demo.spec.ts</code> 覆盖。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * 自由组合工作台（/demos/composition）—— 真实运行 composition@4 生成页 + 手写 useComposition 等价页。
 *
 * 数据来源（不手抄生成物）：
 *   - 生成页与片段：`@/components/composition/generated/*.vue`（构建期由 generate_composition 产出，原字节）；
 *   - 生成物的代码/JSON 展示：`?raw` 源码 + `generated/artifacts.json`（构建脚本从真实 MCP 输出落盘）；
 *   - 运行区：`CompositionLab.vue`（生成页 / 手写页 + debug 面板，mock 后端由宿主注入）；
 *   - 手写示例源码：`OrderOpsHandwritten.vue?raw`、`HostChart.vue?raw`、`mock-ops.ts?raw`。
 */
import { computed, ref } from 'vue'
import artifacts from '@/components/composition/generated/artifacts.json'
import CompositionLab from '@/components/composition/CompositionLab.vue'
import CodePanel from '@/components/composition/CodePanel.vue'
import pageSource from '@/components/composition/generated/Page.vue?raw'
import filtersSource from '@/components/composition/generated/filters.vue?raw'
import ordersSource from '@/components/composition/generated/orders.vue?raw'
import editSource from '@/components/composition/generated/edit.vue?raw'
import handwrittenSource from '@/components/composition/OrderOpsHandwritten.vue?raw'
import chartSource from '@/components/composition/HostChart.vue?raw'
import mockSource from '@/components/composition/mock-ops.ts?raw'

const data = artifacts as any
const intent = data.intent as any

// ── 意图表表格 ──
const nodeRows = computed(() =>
  (intent.nodes ?? []).map((n: any) => {
    if (n.kind === 'fragment') {
      if (n.scene === 'form') {
        return { id: n.id, role: n.role, kind: 'fragment', artifact: 'form', what: '查询表单：关键词 + 状态；渲染查询 / 重置按钮', channels: 'query / reset / submit（派生 → orders.reload / 页面事件 save）' }
      }
      if (n.scene === 'table') {
        return { id: n.id, role: n.role, kind: 'fragment', artifact: 'table', what: '订单表：5 列 + 编辑 / 刷新图表两个行按钮；经全局 httpRequest 取数', channels: 'row-action、refresh / reload（master 表）' }
      }
      return { id: n.id, role: n.role, kind: 'fragment', artifact: 'dialog-component', what: '编辑订单弹窗（component 模式，无 JSX）：校验通过后 PUT 保存并回调 onSuccess', channels: 'open / close、onSuccess' }
    }
    if (n.kind === 'component') {
      return { id: n.id, role: n.role, kind: 'component', artifact: `HostChart（${n.component}）`, what: `自定义原生 SVG 图表（宿主组件，不透明）；importFrom: ${n.importFrom}`, channels: `emits: ${(n.manifest?.emits ?? []).join(', ')} / exposes: ${(n.manifest?.exposes ?? []).join(', ')}` }
    }
    return { id: n.id, role: n.role, kind: 'slot', artifact: 'slot', what: '页头插槽：内容由宿主通过 #header 注入；页头不是 wire 节点', channels: '无（slot 不能作为 wire 端点）' }
  }),
)

// ── 最终接线（显式 + 派生）──
const explicitKeys = computed(() => {
  const set = new Set<string>()
  for (const w of intent.wires ?? []) {
    set.add(`${w.from.node}.${w.from.channel}${w.when?.rowAction ? `#${w.when.rowAction}` : ''}`)
  }
  return set
})
const wireRows = computed(() =>
  (data.runtimeDebug.wiring.wires ?? []).map((w: any) => {
    const key = `${w.from.node}.${w.from.channel}${w.when?.rowAction ? `#${w.when.rowAction}` : ''}`
    return {
      from: `${w.from.node}:${w.from.channel}`,
      when: w.when?.rowAction || '—',
      guard: w.guard === undefined ? '—' : JSON.stringify(w.guard),
      to: 'page' in w.to ? `page:emit:${w.to.event}` : `${w.to.node}:${w.to.channel}`,
      source: explicitKeys.value.has(key) ? '显式' : '派生',
    }
  }),
)
const guardText = computed(() => JSON.stringify(intent.wires?.[0]?.guard ?? null))

// ── 代码 tabs ──
const artifactTab = ref('page')
const artifactTabs = [
  { key: 'page', label: 'Page.vue', note: '生成页' },
  { key: 'fragments', label: '片段', note: '3 个生成物' },
  { key: 'plan', label: 'compositionPlan', note: 'read_page 回读' },
  { key: 'envelope', label: 'artifact@4 信封', note: '真实信封' },
  { key: 'host', label: 'host@1', note: '宿主块' },
  { key: 'verify', label: 'verify_artifact', note: '真实校验' },
  { key: 'handoff', label: 'claim / eject', note: '真实结果' },
  { key: 'warnings', label: '生成提示', note: `${data.warnings.length} 条` },
]

const fragTab = ref('filters')
const fragmentTabs = [
  { key: 'filters', label: 'filters.vue · 查询表单', path: 'filters.vue', code: filtersSource },
  { key: 'orders', label: 'orders.vue · 订单表', path: 'orders.vue', code: ordersSource },
  { key: 'edit', label: 'edit.vue · 编辑弹窗', path: 'edit.vue', code: editSource },
]
const activeFragment = computed(() => fragmentTabs.find((f) => f.key === fragTab.value) ?? fragmentTabs[0])

const intentText = computed(() => JSON.stringify(intent, null, 2))
const planText = computed(() => JSON.stringify(data.readPage.compositionPlan, null, 2))
const envelopeText = computed(() => JSON.stringify(data.envelope, null, 2))
const hostText = computed(() => JSON.stringify(data.host, null, 2))
const verifyText = computed(() => JSON.stringify(data.verify, null, 2))
const handoffText = computed(() => JSON.stringify(data.handoff, null, 2))
const nodeOriginalNames = computed(() => {
  const names = (data.envelope.nodes ?? []).flatMap((n: any) => (n.files ?? []).map((f: any) => f.path))
  return [...new Set(names)].join(', ')
})

// ── 手写源码 tabs ──
const handCodeTab = ref('page')
const handTabs = [
  { key: 'page', label: 'OrderOpsHandwritten.vue', path: 'OrderOpsHandwritten.vue', download: 'OrderOpsHandwritten.vue', code: handwrittenSource },
  { key: 'chart', label: 'HostChart.vue', path: 'HostChart.vue', download: 'HostChart.vue', code: chartSource },
  { key: 'mock', label: 'mock-ops.ts', path: 'mock-ops.ts', download: 'mock-ops.ts', code: mockSource },
]
const activeHandCode = computed(() => handTabs.find((t) => t.key === handCodeTab.value) ?? handTabs[0])

/** 从手写页源码里截出模板关键段（真实文件内容，不是另写的示例）。 */
const handTemplate = computed(() => {
  const m = /<template>([\s\S]*?)<\/template>/.exec(handwrittenSource)
  return m ? `<template>${m[1]}</template>` : ''
})

// ── 改与接管 ──
const diffText = computed(() => {
  const hunks = data.change.diff.hunks as Array<Array<{ type: string; text: string }>>
  return hunks
    .map((hunk) => hunk.map((op) => (op.type === 'add' ? `+${op.text}` : op.type === 'del' ? `-${op.text}` : ` ${op.text}`)).join('\n'))
    .join('\n…\n')
})

function callNote(c: any): string {
  if (c.tool === 'generate_composition') {
    if (c.summary?.replay) return `回放 read_page 的 plan；指纹一致=${c.summary.pageIdentical}`
    if (c.summary?.changed) return `改 guard 后重生成；指纹 ${c.summary.fingerprint}`
    return `产出 ${c.summary?.files?.length ?? 0} 个文件；指纹 ${c.summary?.fingerprint}；warning ${c.summary?.warnings ?? 0} 条`
  }
  if (c.tool === 'read_page') return '回读 compositionPlan（只解压、不猜）'
  if (c.tool === 'verify_artifact') return `passed=${c.summary?.passed}；${c.summary?.checks ?? 0} 项检查`
  if (c.tool === 'esplus_claim') return '真实拒绝：no-handoff-meta（组合页暂无 handoff@1）'
  if (c.tool === 'esplus_eject') return '真实拒绝：no-handoff-meta'
  return ''
}

// ── 挂载片段（宿主手写；与 OrderOpsGenerated.vue / 路由的真实接法一致）──
const mountSnippet = `// 1) 把生成的 Page.vue 挂进路由（路由是宿主自己的，生成器不产出）
import { createRouter, createWebHashHistory } from 'vue-router'
import OrderOpsPage from '@/components/composition/generated/Page.vue'

export const routes = [
  { path: '/ops/orders', name: 'ops-orders', component: OrderOpsPage },
]
export const router = createRouter({ history: createWebHashHistory(), routes })

// 2) 宿主页：填 slot、接页面事件、注入全局 httpRequest（本页真实接法见 OrderOpsGenerated.vue）
// <OrderOpsPage @chart-point-click="onChartPointClick" @save="onSave">
//   <template #header><OpsHeader /></template>
// </OrderOpsPage>
// configureEsPlus({ httpRequest: (params) => backend.httpRequest(params) })  // 挂载期注入，离开恢复`

// 逐页 title / description：单一来源在 utils/page-meta.ts（check:page-meta 静态核对）。
import { usePageMeta } from '@/utils/page-meta'

usePageMeta('demos-composition')
</script>

<style scoped>
.dc {
  max-width: 1240px;
  margin: 0 auto;
  padding: var(--es-space-2) var(--es-space-5) var(--es-space-7);
  color: var(--es-text-primary);
}

/* ── Hero ── */
.dc-hero {
  padding: var(--es-space-4) 0 var(--es-space-5);
  border-bottom: 1px solid var(--es-border);
}
.dc-badges {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-3);
}
.dc-badge {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  font-size: var(--es-text-xs);
  font-weight: 600;
  color: var(--es-info-text);
  background: var(--es-info-tint);
}
.dc-badge--muted {
  font-weight: 500;
  color: var(--es-text-secondary);
  background: var(--es-bg-subtle);
  border: 1px solid var(--es-border-light);
}
.dc-hero h1 {
  margin: var(--es-space-2) 0 var(--es-space-3);
  font-size: var(--es-text-3xl);
  line-height: 1.35;
}
.dc-lead {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-md);
  line-height: 1.9;
  color: var(--es-text-regular);
}
.dc-hero-note {
  margin: 0 0 var(--es-space-4);
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.dc-cta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-bottom: var(--es-space-4);
}
.dc-btn {
  display: inline-flex;
  align-items: center;
  padding: var(--es-space-2) var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  text-decoration: none;
  transition: border-color var(--es-duration-fast) var(--es-ease), color var(--es-duration-fast) var(--es-ease);
}
.dc-btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-primary);
}
.dc-btn--primary {
  background: var(--es-info-tint);
  border-color: var(--es-brand-primary);
  color: var(--es-info-text);
  font-weight: 600;
}
.dc-btn--ghost {
  background: transparent;
  border-style: dashed;
}
.dc-hero-facts {
  margin: 0;
  padding-left: var(--es-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--es-space-1);
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-secondary);
}

/* ── Sections ── */
.dc-section {
  padding: var(--es-space-6) 0 var(--es-space-2);
  border-bottom: 1px solid var(--es-border);
  scroll-margin-top: 88px;
}
.dc-section:last-of-type {
  border-bottom: 0;
}
.dc-section-head {
  display: flex;
  align-items: baseline;
  gap: var(--es-space-3);
  margin-bottom: var(--es-space-3);
}
.dc-step {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-sm);
  font-weight: 700;
  color: var(--es-info-text);
}
.dc-section-head h2 {
  margin: 0;
  font-size: var(--es-text-2xl);
  line-height: 1.4;
}
.dc-h3 {
  margin: var(--es-space-5) 0 var(--es-space-2);
  font-size: var(--es-text-lg);
}
.dc-p {
  margin: 0 0 var(--es-space-3);
  font-size: var(--es-text-base);
  line-height: 1.9;
  color: var(--es-text-regular);
}
.dc-p--tight {
  margin-bottom: var(--es-space-2);
}
.dc-note {
  margin: var(--es-space-3) 0 0;
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-secondary);
}
.dc-warn {
  margin: 0 0 var(--es-space-3);
  padding: var(--es-space-3);
  border-left: 3px solid var(--es-warning);
  border-radius: var(--es-radius-sm);
  background: var(--es-warning-tint);
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-regular);
}
.dc-details {
  margin-top: var(--es-space-3);
}
.dc-details summary {
  cursor: pointer;
  font-size: var(--es-text-sm);
  color: var(--es-text-regular);
  margin-bottom: var(--es-space-2);
}
.dc-ok {
  color: var(--es-success-text);
  font-weight: 600;
}
.dc-bad {
  color: var(--es-danger-text);
  font-weight: 600;
}
.dc-muted {
  color: var(--es-text-tertiary);
}

/* ── Cards / grids ── */
.dc-grid-2 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: var(--es-space-4);
  margin-top: var(--es-space-4);
}
.dc-card {
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  min-width: 0;
}
.dc-card h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-md);
  line-height: 1.5;
}
.dc-card--ok {
  border-left: 3px solid var(--es-success);
}
.dc-card--warn {
  border-left: 3px solid var(--es-warning);
}
.dc-list {
  margin: 0;
  padding-left: var(--es-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-regular);
}
.dc-list--warn li {
  color: var(--es-text-regular);
}
.dc-chip {
  display: inline-block;
  margin-left: var(--es-space-2);
  padding: 0 var(--es-space-2);
  border-radius: var(--es-radius-full);
  font-size: var(--es-text-xs);
  color: var(--es-text-secondary);
  background: var(--es-bg-subtle);
  border: 1px solid var(--es-border-light);
}
.dc-chip--accent {
  color: var(--es-info-text);
  background: var(--es-info-tint);
  border-color: var(--es-brand-primary);
}

/* ── Tables ── */
.dc-table-wrap {
  overflow-x: auto;
  margin: var(--es-space-2) 0 var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
}
.dc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--es-text-xs);
  line-height: 1.7;
}
.dc-table th,
.dc-table td {
  text-align: left;
  padding: var(--es-space-2) var(--es-space-3);
  border-bottom: 1px solid var(--es-border-lighter);
  vertical-align: top;
  word-break: break-word;
}
.dc-table th {
  font-weight: 600;
  color: var(--es-text-secondary);
  background: var(--es-bg-subtle);
  white-space: nowrap;
}
.dc-table tr:last-child td {
  border-bottom: 0;
}

/* ── Tabs ── */
.dc-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-1);
  margin: var(--es-space-3) 0 var(--es-space-2);
}
.dc-tab {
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
.dc-tab.is-active {
  border-color: var(--es-brand-primary);
  background: var(--es-info-tint);
  color: var(--es-info-text);
  font-weight: 600;
}
.dc-tab__note {
  font-size: var(--es-text-xs);
  font-weight: 400;
  color: var(--es-text-tertiary);
}
.dc-subtabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-1);
  margin: var(--es-space-2) 0 var(--es-space-3);
}
.dc-subtab {
  appearance: none;
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-text-regular);
  padding: var(--es-space-1) var(--es-space-3);
  font-size: var(--es-text-xs);
  cursor: pointer;
}
.dc-subtab.is-active {
  color: var(--es-info-text);
  border-color: var(--es-brand-primary);
  background: var(--es-info-tint);
  font-weight: 600;
}
.dc-panel {
  margin-top: var(--es-space-2);
}

/* ── Flow / diff / pre ── */
.dc-flow {
  margin: var(--es-space-2) 0 0;
  padding-left: var(--es-space-5);
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  font-size: var(--es-text-sm);
  line-height: 1.85;
  color: var(--es-text-regular);
}
.dc-kv {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  font-size: var(--es-text-xs);
  margin-bottom: var(--es-space-2);
}
.dc-kv > div {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--es-space-2);
  word-break: break-word;
}
.dc-kv__k {
  min-width: 9ch;
  color: var(--es-text-secondary);
}
.dc-pre {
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
  max-height: 360px;
  white-space: pre;
}
.dc-pre--error {
  border-color: var(--es-danger);
  background: var(--es-danger-tint);
  color: var(--es-danger-text);
  white-space: pre-wrap;
  max-height: 200px;
}

/* ── Links ── */
.dc-links {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: var(--es-space-3);
}
.dc-link {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-1);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  text-decoration: none;
  color: var(--es-text-regular);
  transition: border-color var(--es-duration-fast) var(--es-ease);
}
.dc-link:hover {
  border-color: var(--es-brand-primary);
}
.dc-link strong {
  font-size: var(--es-text-base);
  color: var(--es-text-primary);
}
.dc-link span {
  font-size: var(--es-text-sm);
  line-height: 1.8;
  color: var(--es-text-secondary);
}
.dc-footer-note {
  margin: var(--es-space-4) 0 0;
  font-size: var(--es-text-xs);
  line-height: 1.9;
  color: var(--es-text-secondary);
}

@media (max-width: 640px) {
  .dc-hero h1 {
    font-size: var(--es-text-2xl);
  }
  .dc-section-head h2 {
    font-size: var(--es-text-xl);
  }
}
</style>
