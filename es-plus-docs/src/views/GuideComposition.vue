<template>
  <div class="gc-page" data-testid="guide-composition-page">
    <header class="gc-hero">
      <span class="gc-eyebrow">组合指南</span>
      <h1 data-testid="guide-composition-title">自由组合：用片段、组件与 slot 装配多区块页面</h1>
      <p class="gc-lead">
        composition@4 把「查询表单 + 表格 + 弹窗 + 手写组件 + 插槽」装进一张可运行的 <code>Page.vue</code>；
        手写页用同一个 <code>useComposition</code> 运行时接线。不是任意画布，也不替代整页 CRUD。
      </p>
      <ul class="gc-chips" aria-label="本页主题">
        <li v-for="chip in ['composition@4', 'useComposition', 'layout', 'component', 'slot', 'wires / guard', 'debug']" :key="chip" class="gc-chip">
          {{ chip }}
        </li>
      </ul>
      <div class="gc-actions">
        <router-link to="/demos/composition" class="gc-btn gc-btn--primary">打开组合工作台</router-link>
        <router-link to="/advanced/use-composition" class="gc-btn">手写 useComposition</router-link>
        <router-link to="/fragment-dashboard" class="gc-btn">片段拼装看板</router-link>
        <router-link to="/ai-gallery/composition" class="gc-btn">组合画廊 18 例（事实检视）</router-link>
      </div>
    </header>

    <nav class="gc-toc" aria-label="本页目录">
      <button
        v-for="item in toc"
        :key="item.id"
        type="button"
        class="gc-toc-btn"
        @click="scrollTo(item.id)"
      >
        {{ item.label }}
      </button>
    </nav>

    <section id="gc-what" class="gc-section" aria-labelledby="gc-what-title">
      <div class="gc-section-head">
        <h2 id="gc-what-title">先分清三件事：整页 CRUD、自由组合、片段拼装</h2>
        <p>
          三者共用同一套渲染器与契约底座，但输入、产物与修改方式不同。把「自由组合」当成「任意布局」或「整页 CRUD 的另一种写法」都会选错工具。
        </p>
      </div>
      <div class="gc-three">
        <article v-for="item in threeWays" :key="item.title" class="gc-card">
          <h3>{{ item.title }}</h3>
          <p class="gc-card-lead">{{ item.lead }}</p>
          <dl class="gc-kv">
            <div v-for="kv in item.kv" :key="kv.k"><dt>{{ kv.k }}</dt><dd>{{ kv.v }}</dd></div>
          </dl>
          <router-link :to="item.to" class="gc-inline-link">{{ item.linkLabel }}<span aria-hidden="true"> →</span></router-link>
        </article>
      </div>
      <div class="gc-callout">
        <strong>一句话判断：</strong>
        标准「查询 + 表格 + 弹窗」列表页走整页 CRUD；需要多区块、自定义布局或嵌手写组件时走自由组合；
        已有手写页面只想复用现成片段时走片段拼装。组合不会生成登录 / 菜单 / 路由，整页 CRUD 也不能把组合节点塞进 schema。
      </div>
    </section>

    <section id="gc-concepts" class="gc-section" aria-labelledby="gc-concepts-title">
      <div class="gc-section-head">
        <h2 id="gc-concepts-title">概念与约束</h2>
        <p>生成侧（composition@4）与运行时（useComposition）共享同一张通道表 <code>ARTIFACT_RUNTIME</code>；下面的约束来自源码校验，不是文档约定。</p>
      </div>
      <div class="gc-table-wrap">
        <table class="gc-table">
          <thead>
            <tr><th scope="col">概念</th><th scope="col">是什么</th><th scope="col">硬约束</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in concepts" :key="row.name">
              <th scope="row"><code>{{ row.name }}</code></th>
              <td>{{ row.what }}</td>
              <td>{{ row.rule }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="gc-callout gc-callout--warn">
        <strong>组合不是：</strong>
        任意画布 / 拖拽编排 / BI 大屏；自动生成后台壳（登录、菜单、路由守卫、布局）；跨片段自动取数（<code>data-wiring</code> 只派生接线，不发 HTTP 请求）；
        任意布局（<code>layout</code> 只有 <code>stack</code> / <code>grid</code> / <code>tabs</code>）。要内建增删改查请求，用整页 CRUD 的 <code>scene: 'crud'</code>。
      </div>
    </section>

    <section id="gc-two-ways" class="gc-section" aria-labelledby="gc-two-ways-title">
      <div class="gc-section-head">
        <h2 id="gc-two-ways-title">两种写法：生成式与手写式</h2>
        <p>生成式从 composition intent 出 <code>Page.vue</code>；手写式从模板 + refs 出发，用同一个运行时接线。两者可以等价，但不是把生成器的节点形状直接交给运行时。</p>
      </div>
      <div class="gc-two-col">
        <article class="gc-card">
          <h3>写法 A · 生成式</h3>
          <ol class="gc-steps">
            <li v-for="(step, index) in generatedSteps" :key="step">{{ step }}</li>
          </ol>
          <pre class="gc-code" tabindex="0" aria-label="generate_composition 调用"><code>{{ snippets.genCall }}</code></pre>
          <p class="gc-note">
            生成物：<code>Page.vue</code> + 每个片段节点一份文件（片段文件字节与单独 <code>emitSceneArtifact</code> 相同）；<code>component</code> / <code>slot</code> 没有节点文件。
            <code>Page.vue</code> 自带 <code>// __esPlusCompositionSource:</code> 出处，可用 <code>read_page</code> 取回 <code>compositionPlan</code>。
          </p>
        </article>
        <article class="gc-card">
          <h3>写法 B · 手写式</h3>
          <p class="gc-note">
            模板与布局归你；运行时只负责把节点通道接起来。下面这段是真实 API：<code>refs</code> + <code>useComposition</code> + <code>emit</code>，省略 <code>wires</code> 时按生成器同一规则派生。
          </p>
          <pre class="gc-code" tabindex="0" aria-label="手写 useComposition 脚本"><code>{{ snippets.handwrittenScript }}</code></pre>
          <pre class="gc-code" tabindex="0" aria-label="手写组合页模板"><code>{{ snippets.handwrittenTemplate }}</code></pre>
        </article>
      </div>
      <div class="gc-callout">
        <strong>别把两者混淆：</strong>
        生成器的节点是 <code>{ id, kind, scene, intent }</code> / <code>{ id, kind: 'component', component, importFrom }</code> / <code>{ id, kind: 'slot', slot }</code>；
        运行时的节点是 <code>{ [id]: { artifact, ref | open, role?, rowActions?, manifest? } }</code>。<code>layout</code> 只存在于生成侧；手写页的布局就是你自己的模板。
        运行时不接受 <code>nodes: []</code>，也不要传 <code>scene</code> / <code>intent</code>（那是生成侧的形状）。
      </div>
    </section>

    <section id="gc-layout" class="gc-section" aria-labelledby="gc-layout-title">
      <div class="gc-section-head">
        <h2 id="gc-layout-title">layout：stack / grid / tabs</h2>
        <p><code>layout = { type, regions }</code>，<code>regions = [{ id, children }]</code>；<code>children</code> 是节点 id 或 <code>@slot</code>（默认插槽占位，全页至多一次）。每个节点必须恰好放置一次。</p>
      </div>
      <div class="gc-two-col">
        <div>
          <pre class="gc-code" tabindex="0" aria-label="tabs 布局示例"><code>{{ snippets.layout }}</code></pre>
          <p class="gc-note">
            省略 <code>layout</code> 时按节点声明顺序生成默认 <code>stack</code>（每个节点一个 region），生成器给一条 warning。
          </p>
        </div>
        <div>
          <ul class="gc-list">
            <li><strong>stack</strong>：每个 region 一个块，按顺序纵向排列。</li>
            <li><strong>grid</strong>：region 生成 <code>es-grid-region</code> 容器；网格样式由宿主 CSS 决定，生成器不写列数。</li>
            <li><strong>tabs</strong>：每个 region 是一个标签页；生成 <code>activeTab</code> ref、<code>role="tablist"</code> 的按钮与 <code>data-region</code> 面板，面板用 <code>v-show</code> 切换。</li>
          </ul>
          <div class="gc-callout gc-callout--warn">
            只到 <code>stack</code> / <code>grid</code> / <code>tabs</code> + region 语义。没有自由定位、嵌套布局、响应式栅格配置或拖拽编排；那些属于低代码平台 / 画布，不在这里。
          </div>
        </div>
      </div>
    </section>

    <section id="gc-component-slot" class="gc-section" aria-labelledby="gc-component-slot-title">
      <div class="gc-section-head">
        <h2 id="gc-component-slot-title">component 与 slot：把宿主的东西放进组合页</h2>
        <p>组件节点不透明：只声明 <code>component</code> / <code>importFrom</code> / <code>manifest{ exposes, emits }</code>；es-plus 不生成它的逻辑，也不内省它。</p>
      </div>
      <div class="gc-two-col">
        <div>
          <pre class="gc-code" tabindex="0" aria-label="component 与 slot 节点示例"><code>{{ snippets.component }}</code></pre>
          <ul class="gc-list">
            <li><strong>component</strong>：组件名必须是 PascalCase；<code>importFrom</code> 只接受项目内路径（拒绝 URL、盘符、<code>..</code>、反斜杠）；同名组件不能出现两次。</li>
            <li><strong>manifest</strong>：<code>exposes</code> 是页面可调用 / 可接线的方法；<code>emits</code> 是组件能派发的事件。未声明的通道会在生成 / setup 期被拒绝。</li>
            <li><strong>未接线的 emit</strong> 自动升级为页面事件 <code>&lt;node&gt;:&lt;emit&gt;</code>；显式接线优先。</li>
            <li><strong>slot</strong>：只有插槽名（<code>default</code> 渲染 <code>&lt;slot /&gt;</code>）；没有任何通道，不能作为 wire 的 <code>from</code> / <code>to</code>。</li>
          </ul>
        </div>
        <div>
          <p class="gc-note">生成页的模板会这样使用节点（由生成器写出，不需要手写）：</p>
          <pre class="gc-code" tabindex="0" aria-label="生成页里的 component 与 slot 写法"><code>{{ snippets.generatedNodes }}</code></pre>
          <p class="gc-note">宿主挂载生成页时填插槽（<code>header</code> 是示例里的命名插槽；<code>@slot</code> 占位由默认插槽内容填充）：</p>
          <pre class="gc-code" tabindex="0" aria-label="宿主填充 slot"><code>{{ snippets.slotHost }}</code></pre>
        </div>
      </div>
    </section>

    <section id="gc-wires" class="gc-section" aria-labelledby="gc-wires-title">
      <div class="gc-section-head">
        <h2 id="gc-wires-title">wires 与 guard：接线由契约派生，显式覆盖派生</h2>
        <p>通道词表来自 <code>ARTIFACT_RUNTIME</code>；生成器与运行时共用 <code>deriveCompositionWiring</code>，错误文案逐字一致。</p>
      </div>
      <h3 class="gc-h3">节点能触发什么、能接什么</h3>
      <div class="gc-table-wrap">
        <table class="gc-table">
          <thead>
            <tr><th scope="col">artifact</th><th scope="col">from（触发）</th><th scope="col">to（可调用）</th><th scope="col">宿主可见（expose）</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in channels" :key="row.artifact">
              <th scope="row"><code>{{ row.artifact }}</code></th>
              <td>{{ row.from }}</td>
              <td>{{ row.to }}</td>
              <td>{{ row.expose }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 class="gc-h3">默认派生（<code>behavior: 'data-wiring'</code>）</h3>
      <div class="gc-table-wrap">
        <table class="gc-table">
          <thead>
            <tr><th scope="col">触发</th><th scope="col">有默认表时</th><th scope="col">无默认表 / <code>ui-only</code></th></tr>
          </thead>
          <tbody>
            <tr v-for="row in derived" :key="row.from">
              <th scope="row">{{ row.from }}</th>
              <td>{{ row.withTable }}</td>
              <td>{{ row.withoutTable }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul class="gc-list">
        <li><strong>默认表</strong>：<code>role: 'master'</code> 的表；没有 master 时，唯一一张表就是默认表。多表且无 master 时，数据通道升级为页面事件（query / reset / success），生成器给 warning，页面暴露每张表的 <code>&lt;camel&gt;Refresh</code> / <code>&lt;camel&gt;Reload</code>。</li>
        <li><strong>表单开关</strong>：一个页面至多一个 <code>form</code> 节点。表单片段的 <code>buttons</code> 只能是 <code>none</code> / <code>query</code> / <code>submit</code>（选 <code>query</code> 就只渲染查询 / 重置，<code>submit</code> 接线永远等不到触发，生成器会给出 warning；需要保存动作时改用 <code>submit</code> 表单或自定义按钮）。</li>
        <li><strong>行为档位</strong>：<code>data-wiring</code>（默认）派生数据接线；<code>ui-only</code> 只保留「行按钮 → 弹窗」这类界面接线，把 query / reset / success 升级为页面事件，由宿主自己请求。两种档位都不发 HTTP 请求。</li>
      </ul>

      <h3 class="gc-h3">显式 wires</h3>
      <div class="gc-two-col">
        <pre class="gc-code" tabindex="0" aria-label="显式 wires 示例"><code>{{ snippets.wires }}</code></pre>
        <ul class="gc-list">
          <li>手写运行时接受字符串简写（<code>'filters:query'</code> / <code>'page:emit:order-cancel'</code>）与完整对象；生成 intent 用完整对象 <code>{ from: { node, channel }, to: { node, channel } | { page: 'emit', event } }</code>。</li>
          <li><code>when.rowAction</code>（手写简写 <code>when.key</code>）只用于 <code>row-action</code> 源；显式 <code>row-action</code> 接线必须带 <code>when</code>，且 key 必须在源表 <code>rowButtons</code> / <code>rowActions</code> 里声明，否则是死分支。</li>
          <li><code>to.model</code> 只用于 <code>row-action</code> → <code>reload</code>，值为单层行字段 <code>$row.&lt;field&gt;</code>；省略即整行透传。</li>
          <li>同一触达点（<code>from.node + from.channel + when.rowAction</code>）只允许一条显式接线；显式接线覆盖同触点的派生接线，不重复。</li>
          <li><code>open</code> 只能由 <code>row-action</code> 源触发；composable 弹窗（<code>mode: 'composable'</code>）没有模板 ref，在 wire 里只能被 <code>row-action</code> → <code>open</code> 触发。宿主也可以直接调用页面暴露的 <code>open(id, options)</code>（不经过 wire）。</li>
        </ul>
      </div>

      <h3 class="gc-h3">guard：JSONLogic 子集，求值异常 fail-closed</h3>
      <div class="gc-two-col">
        <div>
          <pre class="gc-code" tabindex="0" aria-label="guard 示例"><code>{{ snippets.guard }}</code></pre>
          <p class="gc-note">上下文：<code>{ action, node, row, payload }</code>。行按钮：<code>row</code> 是当前行、<code>payload</code> 是 <code>{ key, row }</code>；组件 emit：<code>payload</code> 是组件事件载荷；表单：<code>payload</code> 是 model；弹窗成功：<code>row</code> 与 <code>payload</code> 都是回调数据。</p>
        </div>
        <ul class="gc-list">
          <li>guard 为假：该条接线不执行（目标不被调用、事件不派发）；<code>debug: true</code> 时记录 <code>blocked: 'guard'</code>。</li>
          <li>guard 求值抛错：按失败处理（fail-closed），不把异常抛给宿主。</li>
          <li>非法表达式（非 JSONLogic 子集、不可序列化）在生成 / setup 期就被拒绝，不会留到运行期。</li>
          <li>生成 Vue2 页面时 guard 由内联 <code>evalExpr</code> 求值；Vue3 / AntDV 走 <code>useComposition</code> 的同一判据。</li>
        </ul>
      </div>
    </section>

    <section id="gc-runtime" class="gc-section" aria-labelledby="gc-runtime-title">
      <div class="gc-section-head">
        <h2 id="gc-runtime-title">useComposition 运行时 API</h2>
        <p>从 <code>@es-plus/vue3</code> 或 <code>@es-plus/adapter-antdv</code> 导出；运行时无 Vue 依赖，refs 由调用方传入并按 <code>__v_isRef</code> 解包。</p>
      </div>
      <div class="gc-table-wrap">
        <table class="gc-table">
          <thead>
            <tr><th scope="col">选项</th><th scope="col">类型</th><th scope="col">说明</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in options" :key="row.name">
              <th scope="row"><code>{{ row.name }}</code></th>
              <td><code>{{ row.type }}</code></td>
              <td>{{ row.text }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h3 class="gc-h3">节点句柄</h3>
      <div class="gc-table-wrap">
        <table class="gc-table">
          <thead>
            <tr><th scope="col">artifact</th><th scope="col">形状</th><th scope="col">说明</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in nodeShapes" :key="row.artifact">
              <th scope="row"><code>{{ row.artifact }}</code></th>
              <td><code>{{ row.shape }}</code></td>
              <td>{{ row.text }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h3 class="gc-h3">返回值</h3>
      <div class="gc-table-wrap">
        <table class="gc-table">
          <thead>
            <tr><th scope="col">字段</th><th scope="col">用途</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in runtimeResult" :key="row.name">
              <th scope="row"><code>{{ row.name }}</code></th>
              <td>{{ row.text }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul class="gc-list">
        <li><strong>模板绑定</strong>：表单 <code>@query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset"</code>；表格 <code>@row-action="page.rowActionHandlers['orders']"</code>；组件 <code>@point-click="page.componentHandlers['chart']['point-click']"</code>；弹窗 <code>ref="editRef"</code>（component 模式）或传 <code>open</code> 函数（composable 模式）。</li>
        <li><strong>对外暴露</strong>：<code>defineExpose(page.expose)</code>；生成页写成逐项映射 <code>defineExpose({ refresh: page.expose.refresh, … })</code>。宿主可通过页面 ref 调用 <code>open(id, options)</code>、<code>refresh()</code> / <code>reload()</code>（多表用 <code>&lt;camel&gt;Refresh</code> / <code>&lt;camel&gt;Reload</code>）。</li>
        <li><strong>错误策略</strong>：能静态判定的问题在 setup 期抛错（未知节点 / 非法通道 / 不可调用目标 / 缺 ref / 缺 open / 缺 emit / 非法 when / 非法 guard）；模板 ref 尚未挂载时的调用是 no-op；<code>open(id)</code> 指向非弹窗 id 返回 <code>false</code>。</li>
        <li><strong>简写</strong>：可传 <code>nodes: { filter: filterRef }</code> + <code>artifacts: { filter: 'form' }</code>；composable 弹窗可传 open 函数。正式代码建议写完整节点形状，便于审阅。</li>
      </ul>
    </section>

    <section id="gc-generate" class="gc-section" aria-labelledby="gc-generate-title">
      <div class="gc-section-head">
        <h2 id="gc-generate-title">generate_composition：intent 形状与生成物</h2>
        <p>任一节点声明合法 <code>kind</code>（<code>fragment</code> / <code>component</code> / <code>slot</code>），或使用 <code>component</code> / <code>slot</code> 字段，或提供 <code>layout</code> 时走 @4 发射器；纯旧形状（无这些字段）仍走 @3。新页面请显式写 <code>kind</code>。</p>
      </div>
      <div class="gc-two-col">
        <div>
          <h3 class="gc-h3">完整 intent（OrderOps 工作台）</h3>
          <pre class="gc-code" tabindex="0" aria-label="OrderOps composition intent"><code>{{ snippets.intent }}</code></pre>
        </div>
        <div>
          <h3 class="gc-h3">结构与产物</h3>
          <ul class="gc-list">
            <li><strong>顶层</strong>：<code>name?</code>、<code>target?</code>（<code>vue3</code> / <code>vue2</code> / <code>antdv</code>，缺省取首个片段 intent.target，再缺省 <code>vue3</code>）、<code>behavior?</code>、<code>nodes</code>（非空）、<code>layout?</code>、<code>wires?</code>。</li>
            <li><strong>fragment 节点</strong>：<code>{ id, kind: 'fragment', scene: 'table' | 'form' | 'dialog', intent, role? }</code>；<code>intent</code> 就是该场景独立工具的同一份形状。</li>
            <li><strong>component 节点</strong>：<code>{ id, kind: 'component', component, importFrom, manifest?, role? }</code>。</li>
            <li><strong>slot 节点</strong>：<code>{ id, kind: 'slot', slot, role? }</code>。</li>
            <li><strong>节点 id</strong>：kebab-case（小写字母开头）；同时是文件名、模板 ref 来源与 action 绑定键；<code>id: 'page'</code> 保留禁用；同一作用域内 <code>role</code> 唯一。</li>
            <li><strong>产物文件</strong>：<code>Page.vue</code> + 每个片段节点一份 <code>&lt;id&gt;.vue</code>（本示例：<code>filters.vue</code> / <code>orders.vue</code> / <code>edit.vue</code> + <code>Page.vue</code>）；component / slot 没有节点文件。</li>
            <li><strong>组合信封</strong>：<code>contract: 'es-plus.composition@4'</code>、<code>nodes</code>（片段节点的 artifact@3 信封）、<code>components</code>、<code>slots</code>、<code>layout</code>、<code>roles</code>、<code>wires</code>、<code>faces</code>、<code>page</code>、<code>warnings</code>、<code>fingerprint</code>（组合信封为 16 位 FNV；节点信封为 SHA-256）。</li>
            <li><strong>host 块</strong>：MCP 在成功信封上附加 <code>esplus.host@1</code>（不参与指纹）；<code>next</code> 给出 <code>verify_artifact</code> 与重新 <code>generate_composition</code>；<code>runtime.mode = 'composition'</code>。</li>
          </ul>
          <div class="gc-callout">
            <strong>示例会出现的 warning：</strong>
            <code>filters</code> 是 <code>buttons: 'query'</code> 的查询表单，因此派生的 <code>submit → save</code> 永远等不到触发（页面仍会声明 <code>emit</code> 与接线）。这是真实限制，不是错误；需要保存动作时把表单改成 <code>buttons: 'submit'</code>，或用自定义按钮 + 页面事件。
          </div>
        </div>
      </div>
      <h3 class="gc-h3">生成的 Page.vue（关键段，由真实发射器产出）</h3>
      <div class="gc-two-col">
        <pre class="gc-code" tabindex="0" aria-label="生成 Page.vue 脚本关键段"><code>{{ snippets.generatedScript }}</code></pre>
        <pre class="gc-code" tabindex="0" aria-label="生成 Page.vue 模板关键段"><code>{{ snippets.generatedTemplate }}</code></pre>
      </div>
      <h3 class="gc-h3">挂进你自己的路由（壳由宿主负责）</h3>
      <div class="gc-two-col">
        <pre class="gc-code" tabindex="0" aria-label="挂载生成页示例"><code>{{ snippets.mount }}</code></pre>
        <ul class="gc-list">
          <li>生成的是可挂载组件，不是路由记录；es-plus 不生成登录、菜单、布局、路由守卫。</li>
          <li>片段用相对路径 import（<code>./filters.vue</code>），搬动 <code>Page.vue</code> 时连片段文件一起搬。</li>
          <li><code>component</code> 的 <code>importFrom</code> 是原样写进 <code>Page.vue</code> 的导入路径；宿主工程要能解析它，并提供组件与 slot 内容。</li>
          <li>需要页面级能力（<code>refresh</code> / <code>reload</code> / <code>open</code>）时，宿主通过页面 ref 调用 <code>page.expose</code> 暴露的方法。</li>
        </ul>
      </div>
    </section>

    <section id="gc-debug" class="gc-section" aria-labelledby="gc-debug-title">
      <div class="gc-section-head">
        <h2 id="gc-debug-title">debug 三视图：resolution / wiring / dispatches</h2>
        <p>只在手写 <code>useComposition({ debug: true })</code> 时返回 <code>debug</code> 快照；关闭时返回形状与行为不变。</p>
      </div>
      <div class="gc-two-col">
        <pre class="gc-code" tabindex="0" aria-label="debug 三视图"><code>{{ snippets.debug }}</code></pre>
        <ul class="gc-list">
          <li><strong>resolution</strong>：解析后的 <code>behavior</code>、节点（id / artifact / role）、<code>defaultTableId</code>、<code>faces</code>；与 <code>planComposition</code> 同形。</li>
          <li><strong>wiring</strong>：最终 <code>wires</code> + 按来源分组的路由表（<code>rowRoutes</code> / <code>componentRoutes</code> / <code>formRoutes</code> / <code>dialogSuccessRoutes</code>）+ <code>pageEvents</code>；<code>when</code> 与 <code>guard</code> 原样保留。</li>
          <li><strong>dispatches</strong>：每次行按钮 / 组件 emit / 表单通道 / 弹窗成功 / <code>open()</code> / <code>expose</code> 的 <code>from → to</code>；guard 拦截记 <code>blocked: 'guard'</code>；只保留最近 200 条，<code>clear()</code> 只清派发记录。</li>
          <li><strong>生成页</strong>：<code>Page.vue</code> 默认<b>不传</b> <code>debug</code>；要在生成页上排查，可在本地副本的 <code>useComposition</code> 调用里加 <code>debug: true</code>，或对照 <router-link to="/advanced/use-composition">手写等价页</router-link>。</li>
          <li><strong>Vue2</strong>：生成页是 Options API 内联派发，不经过 <code>useComposition</code>，因此没有 debug 快照；产物为 2.7 形状 + 片段默认 TS（P0 已修 @4 Page <code>components</code>）。Vue 2.7 原生（设 <code>typescript:false</code> 或 TS loader）；Vue 2.6 经构建期映射（<code>vue$</code>→<code>@es-plus/vue2/vue26</code> + <code>typescript:false</code>）已在 es-eui <a href="https://esui.esplus-ai.com/#/demos/composition" target="_blank" rel="noopener">/demos/composition</a> 真实运行；as-is 仍 <code>not-runnable-as-is</code>；手写 <code>useComposition</code> 在 2.6 需传 <code>isRef</code> 或 plain handle。</li>
        </ul>
      </div>
    </section>

    <section id="gc-change" class="gc-section" aria-labelledby="gc-change-title">
      <div class="gc-section-head">
        <h2 id="gc-change-title">改与接管：read_page → 重生成 / 接管 / verify</h2>
        <p>组合页的修改对象是 intent / 节点与源码，不是整页 CRUD 的 config patch。两套修改路径不要混用。</p>
      </div>
      <div class="gc-two-col">
        <div>
          <h3 class="gc-h3">回读与重生成</h3>
          <pre class="gc-code" tabindex="0" aria-label="read_page 与 verify_artifact"><code>{{ snippets.readPage }}</code></pre>
          <ul class="gc-list">
            <li><code>read_page</code> 认组合出处：返回 <code>kind: 'composition'</code>、<code>contract: 'es-plus.composition-source@1'</code> 与完整 <code>compositionPlan</code>，可直接回灌 <code>generate_composition</code>；它<strong>不</strong>投影 <code>surfaces</code>，也没有单页 CRUD IR。</li>
            <li>改 intent / 节点 / 布局 / 接线后重新 <code>generate_composition</code>；核对 <code>warnings</code> 与 <code>faces</code> 是否变化。</li>
            <li><code>verify_artifact</code> 传 <code>files</code>（含 <code>Page.vue</code> 与片段文件）+ <code>target</code> + <code>mode: 'composition'</code>；它只判文件形状、路径安全、target / mode、<code>.vue</code> 结构与 <code>compileLog</code> 错误特征，<strong>不编译、不执行</strong>。</li>
            <li>宿主编译并运行 <code>Page.vue</code>；把真实编译日志作为 <code>compileLog</code> 交给 <code>verify_artifact</code> 才会进入检查。</li>
          </ul>
        </div>
        <div>
          <h3 class="gc-h3">接管方式（与整页 CRUD 的区别）</h3>
          <div class="gc-callout gc-callout--warn">
            <strong>常被误解的一点：</strong><code>handoff@1</code>、<code>esplus_claim</code>、<code>esplus_eject</code> 目前只支持 <code>scene: 'crud'</code> 的 handoff 页面（SFC / schema）。
            组合页没有 <code>base</code> / handoff 重生成通道，<code>generate_composition</code> 也不接收 <code>base</code>；不要对组合页调用 claim / eject。
          </div>
          <ul class="gc-list">
            <li><strong>继续生成</strong>：改 intent 重生成；适合大部分调整。</li>
            <li><strong>直接接管</strong>：把生成的 <code>Page.vue</code> 与片段文件当普通源码维护，删掉出处注释或忽略重生成；es-plus 不覆盖你的文件。</li>
            <li><strong>手写化</strong>：保留片段，把 <code>Page.vue</code> 换写成模板 + <code>useComposition</code>（本页写法 B），获得完全自由的布局。</li>
            <li>整页 CRUD 才使用 <code>patch@1</code> / <code>patch_config</code> / <code>$id</code> / handoff；细节见 <router-link to="/guide/ai-delivery">AI 可验证交付</router-link> 与 <router-link to="/guide/crud-page">crud-page 指南</router-link>。</li>
          </ul>
        </div>
      </div>
    </section>

    <section id="gc-errors" class="gc-section" aria-labelledby="gc-errors-title">
      <div class="gc-section-head">
        <h2 id="gc-errors-title">错误与常见错误</h2>
        <p>组合没有数字错误码：生成侧直接返回带节点 / 字段路径的错误文本，运行侧在 setup 期抛错。先用 <code>debug: true</code> 定位解析、接线与派发三层，再对照下表。</p>
      </div>
      <div class="gc-table-wrap">
        <table class="gc-table">
          <thead>
            <tr><th scope="col">现象 / 错误</th><th scope="col">原因与处理</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in errors" :key="row.symptom">
              <th scope="row">{{ row.symptom }}</th>
              <td>{{ row.fix }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section id="gc-boundaries" class="gc-section" aria-labelledby="gc-boundaries-title">
      <div class="gc-section-head">
        <h2 id="gc-boundaries-title">边界与三端差异</h2>
        <p>把「能到什么程度」说清楚，比把「自由」说大更有用。</p>
      </div>
      <ul class="gc-boundary-list">
        <li v-for="item in boundaries" :key="item">{{ item }}</li>
      </ul>
    </section>

    <section id="gc-choose" class="gc-section" aria-labelledby="gc-choose-title">
      <div class="gc-section-head">
        <h2 id="gc-choose-title">选择表：什么时候用哪条路</h2>
        <p>同一工程可以混用：标准页走整页 CRUD，非标页走组合，已有页面只嵌片段。</p>
      </div>
      <div class="gc-table-wrap">
        <table class="gc-table">
          <thead>
            <tr><th scope="col">你要做的事</th><th scope="col">选什么</th><th scope="col">入口</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in selection" :key="row.need">
              <th scope="row">{{ row.need }}</th>
              <td>{{ row.choice }}</td>
              <td><router-link :to="row.to" class="gc-inline-link">{{ row.linkLabel }}<span aria-hidden="true"> →</span></router-link></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section id="gc-read" class="gc-section" aria-labelledby="gc-read-title">
      <div class="gc-section-head">
        <h2 id="gc-read-title">继续读与运行示例</h2>
        <p>本页是概念与 API 参考；运行、代码与证据在下面这些页面。</p>
      </div>
      <div class="gc-links">
        <router-link v-for="link in readLinks" :key="link.to" :to="link.to" class="gc-link-card">
          <strong>{{ link.label }}</strong>
          <span>{{ link.text }}</span>
        </router-link>
      </div>
      <div class="gc-callout">
        <strong>关于 /ai-gallery/composition：</strong>
        那 18 例是 CRUD 多面归并的组合事实与三端产物检视（同一意图表如何归并成员、派生动作与弹窗），<strong>不是</strong> composition@4 的 layout / component / slot 运行示例。
        真正运行中的组合页看 <router-link to="/demos/composition">组合工作台</router-link> 与手写等价页 <router-link to="/advanced/use-composition">useComposition</router-link>。
      </div>
      <p class="gc-source">
        本页的 API 与约束来自 <code>packages/core/src/composition-runtime.ts</code>、<code>packages/core/src/composition-wiring.ts</code>、
        <code>packages/shared/src/scene/composition-v4.ts</code>、<code>composition-v4-emit.ts</code> 与 <code>packages/mcp-server/src/tools/generate-composition.ts</code>。
        最小抄写版与错误码速查另见 <router-link to="/guide/usage">使用文档</router-link>。
      </p>
    </section>
  </div>
</template>

<script setup lang="ts">
import { PAGE_META, usePageMeta } from '@/utils/page-meta'

const toc = [
  { id: 'gc-what', label: '三件事' },
  { id: 'gc-concepts', label: '概念' },
  { id: 'gc-two-ways', label: '两种写法' },
  { id: 'gc-layout', label: 'layout' },
  { id: 'gc-component-slot', label: 'component / slot' },
  { id: 'gc-wires', label: 'wires / guard' },
  { id: 'gc-runtime', label: '运行时 API' },
  { id: 'gc-generate', label: 'generate_composition' },
  { id: 'gc-debug', label: 'debug' },
  { id: 'gc-change', label: '改与接管' },
  { id: 'gc-errors', label: '错误' },
  { id: 'gc-boundaries', label: '边界' },
  { id: 'gc-choose', label: '选择表' },
]

function scrollTo(id: string): void {
  if (typeof document === 'undefined') return
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const threeWays = [
  {
    title: '整页 CRUD',
    lead: '标准列表页：查询 + 表格 + 弹窗 + 动作 / 权限 / i18n。',
    kv: [
      { k: '输入', v: 'StructuredCrudConfig 或 surfaces 意图' },
      { k: '产物', v: 'Page.vue + CrudPageSchema + CrudPageIR + artifact@3' },
      { k: '修改', v: 'read_page → patch@1（$id / diff）→ 重新生成；handoff@1 保留宿主区' },
    ],
    to: '/demos/crud',
    linkLabel: '看整页 CRUD 完整示例',
  },
  {
    title: '自由组合',
    lead: '多区块 / 受限自定义布局：片段 + 手写组件 + slot + wires / guard。',
    kv: [
      { k: '输入', v: 'composition intent，或手写模板 + refs + useComposition' },
      { k: '产物', v: 'Page.vue + 片段文件 + compositionPlan + 组合信封' },
      { k: '修改', v: '改 intent 重生成 / 直接接管源码；或改用 useComposition 手写页' },
    ],
    to: '/demos/composition',
    linkLabel: '打开组合工作台',
  },
  {
    title: '片段拼装',
    lead: '已有手写页面，只嵌入若干现成片段。',
    kv: [
      { k: '输入', v: 'generate_form / generate_table / generate_dialog 的独立片段' },
      { k: '产物', v: '片段 SFC；宿主自己排版、取数、接图表与弹窗' },
      { k: '修改', v: '宿主代码；片段不自取数，也不做跨片段接线' },
    ],
    to: '/fragment-dashboard',
    linkLabel: '打开片段拼装看板',
  },
]

const generatedSteps = [
  '写 composition intent：nodes（fragment / component / slot）+ layout + wires / guard。',
  '调 generate_composition：生成 Page.vue、每个片段一份文件、组合信封与 host 块。',
  '把 Page.vue 与片段文件放进宿主工程；挂进宿主路由，并提供 component 与 slot 内容。',
  '需要修改时：read_page 取回 compositionPlan → 改 intent 重生成；或直接接管源码。',
]

const concepts = [
  {
    name: 'fragment',
    what: '独立片段节点：table / form / dialog，intent 就是该场景独立工具的同一份形状。',
    rule: '一个页面至多一个 form；crud 节点不能参与组合；vue2 页面弹窗只支持 mode: \'component\'。',
  },
  {
    name: 'component',
    what: '宿主不透明组件：只声明 component / importFrom / manifest{ exposes, emits }。',
    rule: '无意图、无内省、不生成逻辑；通道只来自 manifest；importFrom 只接受项目内路径；组件名 PascalCase 且不重复。',
  },
  {
    name: 'slot',
    what: '宿主插槽：只声明插槽名，生成 <slot name="…" />（default → <slot />）。',
    rule: '没有通道，不能作为 wire 的 from / to；layout 里的 @slot 默认占位全页至多一次。',
  },
  {
    name: 'layout',
    what: 'stack / grid / tabs + regions[{ id, children }]。',
    rule: 'children 是节点 id 或 @slot；每个节点必须恰好放置一次；省略 layout 时生成默认 stack。',
  },
  {
    name: 'wires',
    what: '片段 / 组件 / 页面事件之间的接线；可由 ARTIFACT_RUNTIME 派生，也可显式覆盖。',
    rule: '同一触达点只允许一条显式接线；行按钮必须 when.rowAction；open 只能来自 row-action；to.model 只用于 row-action → reload。',
  },
  {
    name: 'guard',
    what: '单条 wire 的 JSONLogic 子集条件，运行时用 { action, node, row, payload } 求值。',
    rule: '为假则不派发；求值异常 fail-closed；非法/不可序列化在生成或 setup 期被拒绝。',
  },
  {
    name: 'faces',
    what: '组合页对外的两个面：expose（refresh / reload / open / 多表 camel 名）与 emit（页面事件）。',
    rule: '连线产生页面事件时必须在运行时提供 emit；生成的 Page.vue 用 defineEmits 声明并传给 useComposition。',
  },
  {
    name: 'role / master',
    what: '表的角色标签；role: \'master\' 指定默认表。',
    rule: '同一场景作用域内 role 唯一；无 master 时唯一表即默认表；多表且无 master 时数据通道升级为页面事件并告警。',
  },
  {
    name: 'behavior',
    what: 'data-wiring（默认）或 ui-only。',
    rule: 'data-wiring 派生 query/reset → reload、onSuccess → refresh；ui-only 只保留界面接线，其余升级为页面事件；两者都不发 HTTP 请求。',
  },
]

const channels = [
  { artifact: 'table', from: 'row-action', to: 'refresh / reload', expose: 'refresh / reload' },
  { artifact: 'form', from: 'submit / query / reset', to: 'validate / resetFields', expose: 'model（数据） / validate / resetFields' },
  { artifact: 'dialog-component', from: 'onSuccess（回调）', to: 'open / close', expose: 'open / close' },
  { artifact: 'dialog-composable', from: 'onSuccess（回调）', to: 'open（仅 row-action → open）', expose: 'open（无模板 ref）' },
  { artifact: 'component', from: 'manifest.emits', to: 'manifest.exposes', expose: 'manifest.exposes' },
  { artifact: 'slot', from: '—', to: '—', expose: '—（无通道）' },
]

const derived = [
  { from: 'form query', withTable: '默认表 reload', withoutTable: '页面事件 query' },
  { from: 'form reset', withTable: '默认表 reload', withoutTable: '页面事件 reset' },
  { from: 'form submit', withTable: '页面事件 save', withoutTable: '页面事件 save' },
  { from: 'dialog onSuccess', withTable: '默认表 refresh', withoutTable: '页面事件 success' },
  { from: '行按钮 key 命中弹窗节点 id', withTable: '该弹窗 open', withoutTable: '该弹窗 open（ui-only 也派生）' },
  { from: '行按钮其他 key', withTable: '页面事件 row-action', withoutTable: '页面事件 row-action' },
  { from: 'component emit（未显式接线）', withTable: '页面事件 <node>:<emit>', withoutTable: '页面事件 <node>:<emit>' },
]

const options = [
  { name: 'nodes', type: 'Record<string, CompositionRuntimeNode | unknown>', text: '必填；每个节点是 { artifact, ref | open, role?, rowActions?, title?, manifest? }，或用 artifacts 简写。' },
  { name: 'artifacts', type: 'Record<string, RuntimeArtifactKind | "component">', text: '可选；配合纯句柄 nodes 使用（如 { filter: filterRef } + { filter: "form" }）。' },
  { name: 'wires', type: 'CompositionRuntimeWireInput[]', text: '可选；字符串简写或完整对象；省略时按 ARTIFACT_RUNTIME 派生。' },
  { name: 'behavior', type: '"data-wiring" | "ui-only"', text: '可选，默认 data-wiring；ui-only 把数据通道升级为页面事件。' },
  { name: 'emit', type: '(event, ...args) => void', text: '有页面事件时必须提供（defineEmits 的返回值）；缺 emit 在 setup 期抛错。' },
  { name: 'debug', type: 'boolean', text: '可选，默认 false；true 时返回值多一个 debug 快照（三视图），关闭时返回形状不变。' },
]

const nodeShapes = [
  { artifact: 'table', shape: "{ artifact: 'table', ref, role?, rowActions? }", text: 'rowActions 是行按钮 key（key ?? name）；声明后启用未声明 key 校验与行接线派生；省略则不校验也不派生行接线。' },
  { artifact: 'form', shape: "{ artifact: 'form', ref, role? }", text: '一个页面至多一个；模板事件接 page.onQuery / onSubmit / onReset。' },
  { artifact: 'dialog-component', shape: "{ artifact: 'dialog-component', ref, role?, title? }", text: '有模板 ref；open(title, row, onSuccess?)，宿主也可通过 page.open(id, options) 打开。' },
  { artifact: 'dialog-composable', shape: "{ artifact: 'dialog-composable', open, role?, title? }", text: '没有模板 ref；open 来自 useXxxDialog()；只有 row-action → open 或页面 open 能调用。' },
  { artifact: 'component', shape: "{ artifact: 'component', ref, role?, manifest? }", text: 'manifest 声明 exposes / emits；模板绑 page.componentHandlers[id][channel]。' },
]

const runtimeResult = [
  { name: 'rowActionHandlers', text: '每张有行接线的表 → (payload) => void；模板 @row-action 绑它。' },
  { name: 'componentHandlers', text: '每个有 emits 的组件 → { [emit]: (payload) => void }；模板按通道绑定。' },
  { name: 'onRowAction', text: '单表页面的快捷别名（== rowActionHandlers[tableId]）。' },
  { name: 'onQuery / onSubmit / onReset', text: '表单通道处理器；表单节点存在时提供。' },
  { name: 'open', text: '(id, options?) => boolean；options 支持 title / row / onSuccess；有弹窗节点时提供。' },
  { name: 'refresh / reload', text: '默认表快捷别名（faces.expose 包含时）；多表直接别名如 ordersRefresh / ordersReload。' },
  { name: 'expose', text: '与生成页 defineExpose 同源的对象；直接 defineExpose(page.expose)。' },
  { name: 'faces / wires / defaultTableId', text: '最终对外两面、最终接线、默认表 id；用于断言与调试。' },
  { name: 'debug', text: '仅 debug: true 时存在：{ resolution, wiring, dispatches, clear }。' },
]

const errors = [
  {
    symptom: '未知节点 / 不存在的通道 / 不存在的暴露面',
    fix: '节点 id 或通道名与声明不符。先对照上面的通道表：片段通道来自 ARTIFACT_RUNTIME，组件通道只来自 manifest。',
  },
  {
    symptom: '目标通道不可调用（如 form.model）',
    fix: 'expose 里不全是方法（form.model 是数据）；只有 invokable 子集能被接线调用。改接 validate / resetFields，或升级为页面事件。',
  },
  {
    symptom: 'open 只能由 row-action 源触发 / composable 弹窗无法接线',
    fix: '在 wire 里，行按钮 → open 是唯一带行的路径；composable 弹窗没有模板 ref，只接受 row-action → open。需要从别处打开时，让宿主直接调用页面暴露的 open(id, options)，或升级为页面事件由宿主处理。',
  },
  {
    symptom: '缺 ref / 缺 open / 缺 emit',
    fix: '每个非 composable 节点必须有模板 ref（const x = ref(null) + 模板 ref="x"）；composable 弹窗传 open 函数；有页面事件时传 defineEmits 的 emit。',
  },
  {
    symptom: 'when 非法 / row-action 必须声明 when.rowAction',
    fix: 'when 只用于 row-action，且只能有 rowAction（手写简写 key）；key 必须在源表 rowButtons / rowActions 中声明。',
  },
  {
    symptom: 'to.model 非法 / 不是可调用通道',
    fix: 'to.model 只用于 row-action → reload，值写单层 $row.<field>，不能为空对象；其他通道不接受 model 映射。',
  },
  {
    symptom: 'guard 非法',
    fix: '只用 JSONLogic 子集（与 isHidden 同一套算子），且必须可 JSON 序列化；错误会带 wires[i].guard 路径。',
  },
  {
    symptom: 'layout 漏放 / 重复放置 / 引用不存在的节点 / @slot 出现两次',
    fix: '每个节点必须恰好出现在一个 region 的 children 一次；@slot 全页至多一次；region id 与节点 id 均为 kebab-case。',
  },
  {
    symptom: 'crud 节点不能参与组合 / 一个页面只能有一个 form',
    fix: '整页 CRUD 是完整产物，不能再当片段装配；多表单的 submit / save 语义无法确定性区分，拆成两张页面或用组件 / slot 承载。',
  },
  {
    symptom: 'component 名称 / importFrom / manifest 非法',
    fix: 'component 用 PascalCase；importFrom 用项目内路径（@/... 或 ./...），不能是 URL / 盘符 / 上跳路径；manifest 只接受 exposes / emits，通道不重复。',
  },
  {
    symptom: '表单 submit 接线等不到触发',
    fix: '表单片段 buttons 是 none / query / submit 三选一；buttons: \'query\' 只渲染查询 / 重置。需要保存时用 buttons: \'submit\'，或用自定义按钮发页面事件。',
  },
  {
    symptom: '运行期 guard 为假 / 抛错，目标没被调用',
    fix: '这是设计行为：guard 为假或求值异常都 fail-closed。用 debug: true 看 dispatches 里是否有 blocked: \'guard\'，再检查表达式与上下文。',
  },
  {
    symptom: 'read_page 对组合页返回 compositionPlan 而不是 config',
    fix: '组合页有独立出处契约（composition-source@1），不投影 surfaces、没有单页 CRUD IR；把 compositionPlan 回灌 generate_composition 即可重放。手写页没有出处，read_page 会明确报错而不是猜。',
  },
]

const boundaries = [
  'layout 只支持 stack / grid / tabs + regions；不是任意画布、BI 大屏、拖拽编排或低代码平台。整页 CRUD 也不做任意布局。',
  '不生成后台外壳：没有登录、菜单、路由守卫或布局；生成的是可挂载的 Page.vue 与片段 / 组件，壳由宿主工程负责。',
  '片段不自取数；data-wiring 只派生接线，不发起 HTTP 请求。需要内建增删改查请求时用整页 CRUD 的 scene: \'crud\'。',
  'component 的逻辑与数据由宿主提供；slot 由宿主填充；es-plus 不生成、不内省组件，也不代管组件内部状态。',
  '运行时只负责接线与派发，不负责布局；手写页的布局就是你自己的模板（生成页的 tabs / grid / stack 是生成器写出的模板）。',
  '一个页面至多一个 form；crud 节点不能参与组合；vue2 页面的弹窗只支持 mode: \'component\'，且 Vue2 生成页是 Options API 内联派发（不经过 useComposition、无 debug）。',
  'handoff@1 / claim / eject 只支持 scene: \'crud\' 的 handoff 页面；组合页没有 handoff base，修改靠重生成或接管源码。',
  'debug 只在手写 useComposition({ debug: true }) 时存在；生成页默认不传 debug；dispatches 只保留最近 200 条。',
  '三端差异：主站（Vue 3 + Element Plus）、es-pc（Ant Design Vue）与 es-eui（Vue 2.6.14 映射版，/demos/composition）的同场景生成页均已真实运行；Vue2 生成页是 2.7 形状的 Options API 内联页 + composition-api 片段；P0 已修 @4 Page 缺 components 与 target 继承。es-eui 无映射时 as-is 仍 not-runnable-as-is（片段默认 TS、2.6 的 vue 不导出 defineComponent/ref）；C 方案用构建期 vue$→@es-plus/vue2/vue26 映射 + typescript:false 运行；2.7 原生同样需处理 TS。手写 useComposition 在 2.6 需 isRef 或 plain handle（comp-api ref 被 Object.seal，补不了 __v_isRef）。三端是同一契约可编译运行，不是视觉一致；Vue2 已 EOL。',
  'AI 画廊 /ai-gallery/composition 的 18 例是 CRUD 多面归并的事实检视，不是 composition@4 布局组合；目前没有 origin=ai 的冻结组合案例。',
  'verify_artifact（mode: \'composition\'）只检查文件形状、路径、target / mode、.vue 结构与 compileLog 错误特征；不编译、不执行、不证明运行时行为。',
  'Page.vue 是可挂载组件，不是自动生成的路由；挂载、权限、后端与部署由宿主负责。',
]

const selection = [
  { need: '标准「查询 + 表格 + 弹窗 + 动作 / 权限 / i18n」列表页', choice: '整页 CRUD', to: '/demos/crud', linkLabel: '整页 CRUD 示例' },
  { need: '多区块 + 自定义布局（tabs / grid / stack），想从 intent 生成', choice: '生成式组合（composition@4）', to: '/demos/composition', linkLabel: '组合工作台' },
  { need: '已有手写模板 / 复杂布局，只想让运行时自动接线', choice: '手写 useComposition', to: '/advanced/use-composition', linkLabel: '手写组合页' },
  { need: '已有手写页面，只嵌几个现成片段', choice: '片段拼装', to: '/fragment-dashboard', linkLabel: '片段拼装看板' },
  { need: '任意 UI / 大屏 / 画布 / 拖拽编排', choice: '原生 / render 或选平台；不适用', to: '/advanced/linkage', linkLabel: 'render 与手写示例' },
  { need: '只是看 CRUD 多面归并的事实与三端产物', choice: '组合画廊 18 例（不是 composition@4）', to: '/ai-gallery/composition', linkLabel: '组合画廊' },
]

const readLinks = [
  { label: '组合工作台', to: '/demos/composition', text: '运行中的生成式组合、手写等价页、debug 三视图与 verify 结果。' },
  { label: '手写 useComposition 页面', to: '/advanced/use-composition', text: '不经过生成器，用模板 refs + useComposition 装配多区块页面。' },
  { label: '片段拼装看板', to: '/fragment-dashboard', text: '三个生成片段拼进非 CRUD 分析页：宿主取数、排版与原生图表。' },
  { label: '组合画廊 18 例', to: '/ai-gallery/composition', text: 'CRUD 多面归并的组合事实与三端产物检视（不是 composition@4）。' },
  { label: '实战配方 5–7', to: '/guide/recipes', text: '主从表 / 组合页、手写组件嵌入组合页、handoff@1 宿主区。' },
  { label: '使用文档（组合段）', to: '/guide/usage', text: '最小抄写版、debug 与错误码速查。' },
  { label: 'AI 可验证交付', to: '/guide/ai-delivery', text: 'artifact@3 / patch@1 / host-protocol@1 / verify_artifact / eval 口径。' },
  { label: '两条主线总览', to: '/two-routes', text: '整页 CRUD 与自由组合的选型、对照表与边界。' },
]

const snippets = {
  genCall: [
    '// MCP 工具调用（由宿主 LLM / 工具层执行）',
    'generate_composition({',
    "  name: 'OrderOps',",
    "  target: 'vue3',",
    '  nodes: [ /* filters / orders / edit / chart / header */ ],',
    "  layout: { type: 'tabs', regions: [ /* ... */ ] },",
    '  wires: [ /* ... */ ],',
    '})',
    '// 返回：文本 + structuredContent.envelope（es-plus.composition@4）',
    '//       + structuredContent.host（esplus.host@1）',
  ].join('\n'),
  handwrittenScript: [
    "import { ref } from 'vue'",
    "import { useComposition } from '@es-plus/vue3'",
    "import Filters from './filters.vue'",
    "import Orders from './orders.vue'",
    "import Edit from './edit.vue'",
    "import HostChart from '@/components/HostChart'",
    '',
    'const filtersRef = ref(null)',
    'const ordersRef = ref(null)',
    'const editRef = ref(null)',
    'const chartRef = ref(null)',
    "const emit = defineEmits(['order-cancel', 'save'])",
    '',
    'const page = useComposition({',
    '  nodes: {',
    "    filters: { artifact: 'form', ref: filtersRef },",
    "    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit', 'cancel'] },",
    "    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑订单' },",
    "    chart: { artifact: 'component', ref: chartRef, manifest: { exposes: ['refresh'], emits: ['point-click'] } },",
    '  },',
    '  emit,',
    '  debug: true,',
    '})',
    'defineExpose(page.expose)',
  ].join('\n'),
  handwrittenTemplate: [
    '<template>',
    '  <Filters ref="filtersRef" @query="page.onQuery" @reset="page.onReset" @submit="page.onSubmit" />',
    '  <Orders ref="ordersRef" @row-action="page.rowActionHandlers.orders" />',
    '  <Edit ref="editRef" />',
    '  <HostChart ref="chartRef" @point-click="page.componentHandlers.chart[\'point-click\']" />',
    '</template>',
  ].join('\n'),
  layout: [
    '{',
    '  "type": "tabs",',
    '  "regions": [',
    '    { "id": "orders", "children": ["filters", "orders", "edit"] },',
    '    { "id": "insight", "children": ["header", "chart"] }',
    '  ]',
    '}',
  ].join('\n'),
  component: [
    '{',
    '  "id": "chart",',
    '  "kind": "component",',
    '  "component": "HostChart",',
    '  "importFrom": "@/components/HostChart",',
    '  "manifest": { "exposes": ["refresh"], "emits": ["point-click"] }',
    '}',
    '',
    '{ "id": "header", "kind": "slot", "slot": "header" }',
  ].join('\n'),
  generatedNodes: [
    '<HostChart ref="chartRef" @point-click="page.componentHandlers[\'chart\'][\'point-click\']" />',
    '<slot name="header" />',
    '<slot />',
  ].join('\n'),
  slotHost: [
    '<OrderOpsPage>',
    '  <template #header>',
    '    <h2>订单运营</h2>',
    '  </template>',
    '  <!-- @slot 占位由默认插槽内容填充 -->',
    '</OrderOpsPage>',
  ].join('\n'),
  wires: [
    'const page = useComposition({',
    '  nodes,',
    '  wires: [',
    "    { from: 'filters:query', to: 'orders:reload' },",
    "    { from: 'orders:row-action', when: { key: 'edit' }, to: 'edit:open' },",
    "    { from: 'orders:row-action', when: { key: 'cancel' }, to: 'page:emit:order-cancel' },",
    '    {',
    "      from: 'chart:point-click',",
    "      to: { node: 'orders', channel: 'reload' },",
    "      guard: { '==': [{ var: 'payload.kind' }, 'row'] },",
    '    },',
    '  ],',
    '  emit,',
    '})',
  ].join('\n'),
  guard: [
    "// 行按钮：仅「待处理」行可点",
    "guard: { '==': [{ var: 'row.status' }, 'pending'] }",
    '',
    "// 组件 emit：仅 kind=row 的点击触发接线",
    "guard: { '==': [{ var: 'payload.kind' }, 'row'] }",
  ].join('\n'),
  debug: [
    'const page = useComposition({ nodes, wires, emit, debug: true })',
    '',
    'page.debug?.resolution // { behavior, nodes, defaultTableId?, faces }',
    'page.debug?.wiring     // { wires, rowRoutes, componentRoutes, formRoutes, dialogSuccessRoutes, pageEvents }',
    'page.debug?.dispatches // [{ kind, from, to, blocked? }]',
    'page.debug?.clear()    // 只清派发记录，不动解析 / 接线',
  ].join('\n'),
  readPage: [
    "read_page({ code: pageSource })",
    "// → { ok: true, kind: 'composition', contract: 'es-plus.composition-source@1', compositionPlan }",
    '',
    "verify_artifact({ files, target: 'vue3', mode: 'composition', compileLog })",
    '// → { contract: "esplus.verify@1", passed, checks[], failures[], summary }',
  ].join('\n'),
  intent: [
    '{',
    '  "name": "OrderOps",',
    '  "target": "vue3",',
    '  "nodes": [',
    '    {',
    '      "id": "filters",',
    '      "kind": "fragment",',
    '      "scene": "form",',
    '      "intent": {',
    '        "fields": [{ "prop": "keyword", "label": "关键字", "formtype": "Input" }],',
    '        "buttons": "query"',
    '      }',
    '    },',
    '    {',
    '      "id": "orders",',
    '      "kind": "fragment",',
    '      "scene": "table",',
    '      "role": "master",',
    '      "intent": {',
    '        "fields": [',
    '          { "prop": "orderNo", "label": "订单号", "formtype": "Input" },',
    '          { "prop": "status", "label": "状态", "formtype": "Input" }',
    '        ],',
    '        "rowButtons": [',
    '          { "key": "edit", "name": "编辑" },',
    '          { "key": "cancel", "name": "取消" }',
    '        ]',
    '      }',
    '    },',
    '    {',
    '      "id": "edit",',
    '      "kind": "fragment",',
    '      "scene": "dialog",',
    '      "intent": {',
    '        "fields": [{ "prop": "orderNo", "label": "订单号", "formtype": "Input" }],',
    '        "mode": "component",',
    '        "defaultTitle": "编辑订单"',
    '      }',
    '    },',
    '    {',
    '      "id": "chart",',
    '      "kind": "component",',
    '      "component": "HostChart",',
    '      "importFrom": "@/components/HostChart",',
    '      "manifest": { "exposes": ["refresh"], "emits": ["point-click"] }',
    '    },',
    '    { "id": "header", "kind": "slot", "slot": "header" }',
    '  ],',
    '  "layout": {',
    '    "type": "tabs",',
    '    "regions": [',
    '      { "id": "orders", "children": ["filters", "orders", "edit"] },',
    '      { "id": "insight", "children": ["header", "chart"] }',
    '    ]',
    '  },',
    '  "wires": [',
    '    {',
    '      "from": { "node": "chart", "channel": "point-click" },',
    '      "to": { "node": "orders", "channel": "reload" },',
    '      "guard": { "==": [{ "var": "payload.kind" }, "row"] }',
    '    },',
    '    {',
    '      "from": { "node": "orders", "channel": "row-action" },',
    '      "to": { "node": "edit", "channel": "open" },',
    '      "when": { "rowAction": "edit" }',
    '    },',
    '    {',
    '      "from": { "node": "orders", "channel": "row-action" },',
    '      "to": { "page": "emit", "event": "order-cancel" },',
    '      "when": { "rowAction": "cancel" }',
    '    }',
    '  ]',
    '}',
  ].join('\n'),
  generatedScript: [
    '<script setup lang="ts">',
    '// __esPlusCompositionSource: {"contract":"es-plus.composition-source@1", ...}',
    "import { ref } from 'vue'",
    "import { useComposition } from '@es-plus/vue3'",
    "import Filters from './filters.vue'",
    "import Orders from './orders.vue'",
    "import Edit from './edit.vue'",
    "import HostChart from '@/components/HostChart'",
    '',
    'const emit = defineEmits(["order-cancel", "save"])',
    'const chartRef = ref(null)',
    'const filtersRef = ref(null)',
    'const ordersRef = ref(null)',
    'const editRef = ref(null)',
    'const activeTab = ref("orders")',
    '',
    'const page = useComposition({',
    '  behavior: "data-wiring",',
    '  nodes: { /* filters / orders / edit / chart */ },',
    '  wires: [ /* 最终接线：显式 + 派生 */ ],',
    '  emit,',
    '})',
    'defineExpose({ refresh: page.expose.refresh, reload: page.expose.reload, open: page.expose.open })',
    '<\/script>',
  ].join('\n'),
  generatedTemplate: [
    '<template>',
    '  <div class="es-composed-page" data-layout="tabs">',
    '    <div class="es-tabs-nav" role="tablist">',
    '      <button type="button" role="tab" :class="{ \'is-active\': activeTab === \'orders\' }" @click="activeTab = \'orders\'">orders</button>',
    '      <button type="button" role="tab" :class="{ \'is-active\': activeTab === \'insight\' }" @click="activeTab = \'insight\'">insight</button>',
    '    </div>',
    '    <div v-show="activeTab === \'orders\'" class="es-region es-tab-panel" data-region="orders" role="tabpanel">',
    '      <Filters ref="filtersRef" @query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset" />',
    '      <Orders ref="ordersRef" @row-action="page.rowActionHandlers[\'orders\']" />',
    '      <Edit ref="editRef" />',
    '    </div>',
    '    <div v-show="activeTab === \'insight\'" class="es-region es-tab-panel" data-region="insight" role="tabpanel">',
    '      <slot name="header" />',
    '      <HostChart ref="chartRef" @point-click="page.componentHandlers[\'chart\'][\'point-click\']" />',
    '    </div>',
    '  </div>',
    '</template>',
  ].join('\n'),
  mount: [
    '// 1) 把 Page.vue 与片段文件放到 src/views/order-ops/（保持相对 import）',
    '// 2) 宿主工程提供 HostChart 与命名 / 默认插槽内容',
    '// 3) 挂进你自己的路由；登录、菜单、布局、路由守卫由宿主负责',
    '// router/index.ts',
    '{',
    "  path: '/ops/orders',",
    "  name: 'ops-orders',",
    "  component: () => import('@/views/order-ops/OrderOpsPage.vue'),",
    '}',
  ].join('\n'),
}

const pageMeta = PAGE_META['guide-composition']
usePageMeta(
  () =>
    pageMeta ?? {
      title: '组合指南',
      description:
        '自由组合完整指南：概念、生成式与手写式两种写法、layout/component/slot/wires/guard、useComposition API、debug、handoff/eject 与边界。',
    },
)
</script>

<style scoped>
.gc-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: var(--es-space-5) var(--es-space-5) var(--es-space-8);
  color: var(--es-text-primary);
}

.gc-hero {
  padding: var(--es-space-6) var(--es-space-5) var(--es-space-5);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-lg);
  background: linear-gradient(160deg, var(--es-brand-tint), var(--es-bg) 62%);
}

.gc-eyebrow {
  display: inline-block;
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-bg);
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 600;
}

.gc-hero h1 {
  margin: var(--es-space-4) 0 var(--es-space-3);
  font-size: var(--es-text-32);
  line-height: var(--es-leading-tight);
  letter-spacing: -0.01em;
}

.gc-lead {
  margin: 0;
  max-width: 880px;
  font-size: var(--es-text-lg);
  line-height: var(--es-leading-relaxed);
  color: var(--es-text-regular);
}

.gc-lead code,
.gc-note code,
.gc-callout code,
.gc-list code,
.gc-table code,
.gc-source code,
.gc-card code,
.gc-link-card code {
  font-family: var(--es-font-mono);
  font-size: var(--es-text-xs);
  overflow-wrap: anywhere;
}

.gc-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin: var(--es-space-4) 0 0;
  padding: 0;
  list-style: none;
}

.gc-chip {
  padding: var(--es-space-1) var(--es-space-3);
  border-radius: var(--es-radius-full);
  background: var(--es-fill);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
}

.gc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-3);
  margin-top: var(--es-space-5);
}

.gc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(--es-space-2) var(--es-space-4);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-sm);
  background: var(--es-bg);
  color: var(--es-text-primary);
  font-size: var(--es-text-base);
  font-weight: 500;
  text-decoration: none;
  transition:
    border-color var(--es-duration-base) var(--es-ease),
    color var(--es-duration-base) var(--es-ease),
    background var(--es-duration-base) var(--es-ease);
}

.gc-btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-strong);
}

.gc-btn--primary {
  border-color: var(--es-brand-strong);
  background: var(--es-brand-strong);
  color: var(--es-bg);
}

.gc-btn--primary:hover {
  color: var(--es-bg);
  filter: brightness(1.06);
}

.gc-btn:focus-visible,
.gc-toc-btn:focus-visible,
.gc-inline-link:focus-visible,
.gc-link-card:focus-visible,
.gc-list a:focus-visible,
.gc-callout a:focus-visible,
.gc-source a:focus-visible,
.gc-note a:focus-visible {
  outline: 2px solid var(--es-brand-primary);
  outline-offset: 2px;
}

.gc-toc {
  display: flex;
  flex-wrap: wrap;
  gap: var(--es-space-2);
  margin-top: var(--es-space-4);
  padding: var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.gc-toc-btn {
  padding: var(--es-space-1) var(--es-space-3);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-full);
  background: var(--es-bg-subtle);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  cursor: pointer;
}

.gc-toc-btn:hover {
  border-color: var(--es-brand-primary);
  color: var(--es-brand-strong);
}

.gc-section {
  margin-top: var(--es-space-7);
  scroll-margin-top: var(--es-space-8);
}

.gc-section-head {
  margin-bottom: var(--es-space-4);
}

.gc-section-head h2 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-2xl);
  line-height: var(--es-leading-snug);
}

.gc-section-head p {
  margin: 0;
  max-width: 900px;
  color: var(--es-text-secondary);
  line-height: var(--es-leading-relaxed);
}

.gc-h3 {
  margin: var(--es-space-5) 0 var(--es-space-3);
  font-size: var(--es-text-lg);
}

.gc-three {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: var(--es-space-4);
}

.gc-card {
  min-width: 0;
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.gc-card h3 {
  margin: 0 0 var(--es-space-2);
  font-size: var(--es-text-lg);
}

.gc-card-lead {
  margin: 0 0 var(--es-space-3);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.gc-kv {
  display: grid;
  gap: var(--es-space-2);
  margin: 0;
}

.gc-kv div {
  display: grid;
  grid-template-columns: 3.5em minmax(0, 1fr);
  gap: var(--es-space-2);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-normal);
}

.gc-kv dt {
  color: var(--es-text-tertiary);
}

.gc-kv dd {
  margin: 0;
  color: var(--es-text-secondary);
}

.gc-inline-link {
  color: var(--es-brand-strong);
  font-size: var(--es-text-sm);
  font-weight: 500;
  text-decoration: none;
}

.gc-inline-link:hover {
  text-decoration: underline;
}

.gc-card > .gc-inline-link {
  display: inline-block;
  margin-top: var(--es-space-3);
}

.gc-callout {
  margin-top: var(--es-space-4);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-left: 4px solid var(--es-brand-primary);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
  color: var(--es-text-regular);
  font-size: var(--es-text-base);
  line-height: var(--es-leading-relaxed);
}

.gc-callout--warn {
  border-left-color: var(--es-warning);
  background: var(--es-warning-tint);
}

.gc-callout a {
  color: var(--es-brand-strong);
  font-weight: 500;
  text-decoration: none;
}

.gc-callout a:hover {
  text-decoration: underline;
}

.gc-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
}

.gc-table {
  width: 100%;
  min-width: 780px;
  border-collapse: collapse;
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-normal);
}

.gc-table th,
.gc-table td {
  padding: var(--es-space-3) var(--es-space-4);
  border-bottom: 1px solid var(--es-border-lighter);
  text-align: left;
  vertical-align: top;
}

.gc-table thead th {
  background: var(--es-table-header-bg);
  color: var(--es-text-secondary);
  font-size: var(--es-text-xs);
  font-weight: 600;
  white-space: nowrap;
}

.gc-table tbody tr:last-child th,
.gc-table tbody tr:last-child td {
  border-bottom: 0;
}

.gc-table tbody th {
  color: var(--es-text-primary);
  font-weight: 600;
}

.gc-table tbody td {
  color: var(--es-text-regular);
}

.gc-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--es-space-4);
  align-items: start;
}

.gc-two-col > * {
  min-width: 0;
}

.gc-code {
  margin: 0;
  padding: var(--es-space-3);
  overflow-x: auto;
  border: 1px solid var(--es-border-lighter);
  border-radius: var(--es-radius-sm);
  background: var(--es-code-bg);
  color: var(--es-text-primary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.gc-code + .gc-code {
  margin-top: var(--es-space-3);
}

.gc-code code {
  font-family: var(--es-font-mono);
  white-space: pre;
}

.gc-steps {
  margin: 0 0 var(--es-space-3);
  padding-left: var(--es-space-5);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.gc-steps li + li {
  margin-top: var(--es-space-1);
}

.gc-note {
  margin: var(--es-space-3) 0 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.gc-list {
  display: grid;
  gap: var(--es-space-2);
  margin: 0;
  padding-left: var(--es-space-5);
  color: var(--es-text-regular);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.gc-list a {
  color: var(--es-brand-strong);
  font-weight: 500;
  text-decoration: none;
}

.gc-list a:hover {
  text-decoration: underline;
}

.gc-boundary-list {
  display: grid;
  gap: var(--es-space-2);
  margin: 0;
  padding: var(--es-space-4) var(--es-space-4) var(--es-space-4) var(--es-space-6);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
  color: var(--es-text-regular);
  font-size: var(--es-text-base);
  line-height: var(--es-leading-relaxed);
}

.gc-links {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: var(--es-space-3);
}

.gc-link-card {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-2);
  padding: var(--es-space-4);
  border: 1px solid var(--es-border-light);
  border-radius: var(--es-radius-md);
  background: var(--es-bg);
  color: var(--es-text-primary);
  text-decoration: none;
  transition:
    border-color var(--es-duration-base) var(--es-ease),
    box-shadow var(--es-duration-base) var(--es-ease);
}

.gc-link-card:hover {
  border-color: var(--es-brand-primary);
  box-shadow: var(--es-shadow-sm);
}

.gc-link-card strong {
  font-size: var(--es-text-base);
}

.gc-link-card span {
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.gc-source {
  margin: var(--es-space-4) 0 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
  line-height: var(--es-leading-relaxed);
}

.gc-source a {
  color: var(--es-brand-strong);
  font-weight: 500;
  text-decoration: none;
}

.gc-source a:hover {
  text-decoration: underline;
}

@media (max-width: 960px) {
  .gc-two-col {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .gc-page {
    padding: var(--es-space-4) var(--es-space-4) var(--es-space-7);
  }

  .gc-hero {
    padding: var(--es-space-5) var(--es-space-4);
  }

  .gc-hero h1 {
    font-size: var(--es-text-26);
  }

  .gc-card,
  .gc-callout,
  .gc-boundary-list {
    padding: var(--es-space-3);
  }
}
</style>
