// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/capability-map.json
export default {
  "meta": {
    "title": "能力地图",
    "lead": "es-plus 能做什么、做到什么程度、哪里明确不做：37 项能力按域分组，每项带状态、演示 / 文档入口、可复跑证据与边界。",
    "updatedAt": "2026-12-21",
    "source": "docs/product/capability-map.json",
    "statusNote": "状态口径：verified = 源码实现 + 至少一条可复跑证据（e2e / 守卫 / 单测 / 评测）且有入口；partial = 已实现但存在明确边界，或演示 / 跨端验证覆盖不完整；roadmap = 尚未建立可复跑测量或尚未实现；not-supported = 明确不做，给出替代方案。",
    "releaseNote": "能力状态以 master 分支源码与仓库证据为准。2026-12-21 已发布 2.1.1 批次：@es-plus/adapter-antdv 1.7.0 / @es-plus/vue2 1.7.1 / @es-plus/vue3 1.10.1；@es-plus/shared 2.1.0 / @es-plus/mcp-server 2.1.0 / @es-plus/cli 2.1.0 / @es-plus/core 1.6.0 / create-es-plus 0.2.0 保持 2.1.0 系列；npm latest 的 @es-plus/mcp-server 2.1.0 含 23 个工具（17 个前门），组合 / patch@1 / artifact@3 / host-protocol@1 等能力随 2.1.0 系列发布；P1-7 图标按需注册、P1-5 英文 21/21、strict 类型 / FormItemOption core 单源随 2.1.1 批次发布；剩余项见 release-state 行边界与 RELEASE.md §11。",
    "evidenceLegend": "evidence 前缀：e2e = Playwright 用例；guard = npm run check:* 守卫；test = 单测；source = 源码路径；data = 单源数据；command = 复跑命令；docs = 文档源文件。"
  },
  "domains": [
    {
      "id": "crud",
      "label": "整页 CRUD · 两条主线",
      "hint": "配置 / 意图生成整页页面、标准业务能力与两条主线的选型。"
    },
    {
      "id": "composition",
      "label": "自由组合",
      "hint": "composition@4 生成式组合、useComposition 运行时、layout / component / slot / wires / guard 与 debug。"
    },
    {
      "id": "ai",
      "label": "AI 可验证交付",
      "hint": "MCP 工具链、origin / claim、artifact / patch / host / verify、handoff 与 eval。"
    },
    {
      "id": "three-end",
      "label": "三端与组件",
      "hint": "三套渲染端、核心组件、片段拼装，以及尚未测量的性能基准。"
    },
    {
      "id": "migration",
      "label": "迁移与上线",
      "hint": "Vue2 迁移 / EOL 路径与发布态提示。"
    },
    {
      "id": "not-supported",
      "label": "明确不支持",
      "hint": "不在范围内的场景与能力；把边界写清楚，选型才省时间。"
    }
  ],
  "statuses": [
    {
      "id": "verified",
      "label": "已验证",
      "hint": "源码实现 + 至少一条可复跑证据（e2e / 守卫 / 单测 / 评测）且有演示或文档入口。"
    },
    {
      "id": "partial",
      "label": "部分 / 待补",
      "hint": "已实现但有明确边界，或演示 / 跨端验证覆盖不完整。"
    },
    {
      "id": "roadmap",
      "label": "规划 / 未测",
      "hint": "尚未实现，或尚未建立可复跑的测量装置。"
    },
    {
      "id": "not-supported",
      "label": "明确不支持",
      "hint": "不在范围内；给出替代方向与边界说明。"
    }
  ],
  "rows": [
    {
      "id": "two-routes",
      "domain": "crud",
      "capability": "两条主线的选型与入口",
      "status": "verified",
      "summary": "整页 CRUD、自由组合、片段拼装、render / 原生四种做法按需求形状分流；决策表、最小代码对照与边界集中在 /two-routes。",
      "demo": "/two-routes",
      "docs": "/guide/getting-started",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/guide-pages.spec.ts",
        "data: docs/product/two-routes.json",
        "guard: npm run check:site-data"
      ],
      "boundary": "两条线共享底座，但生成与运行时契约不同：整页用 CrudPageSchema / CrudPageIR，组合用 compositionPlan / useComposition，不互相冒充；共享的是渲染器、契约与证据链。"
    },
    {
      "id": "crud-config-to-page",
      "domain": "crud",
      "capability": "配置 / 意图 → 整页 CRUD",
      "status": "verified",
      "summary": "StructuredCrudConfig 或 surfaces 意图经确定性生成器产出 Page.vue + CrudPageSchema + CrudPageIR + artifact@3；generate_scene({ scene: 'crud' }) 与 generate_crud_from_config 共用同一生成路径。",
      "demo": "/demos/crud",
      "docs": "/guide/crud-page",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/crud-demo.spec.ts",
        "guard: npm run check:scene-parity",
        "test: packages/shared/__tests__/scene-artifact.spec.ts",
        "source: packages/shared/src/scene/emit.ts"
      ],
      "boundary": "页面组件消费的是编译产物（pageSchema / IR），不是把 StructuredCrudConfig 直接塞给 EsCrudPage；站点示例使用本地 mock，不连真实后端。"
    },
    {
      "id": "crud-query-table-dialog",
      "domain": "crud",
      "capability": "查询 / 表格 / 弹窗零事件联动与字段能力",
      "status": "verified",
      "summary": "查询、重置、翻页、取数由配置驱动，模板不写事件胶水；弹窗新增 / 编辑 / 查看与表格刷新联动；reactions、远程下拉、条件显隐、码值标签与单层嵌套字段由同一份配置表达。",
      "demo": "/demos/crud",
      "docs": "/guide/crud-page",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/crud-demo.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/flagship-dialogs.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/ai-gallery.spec.ts (employee-roster / purchase-approval)",
        "guard: npm run check:crud-actions",
        "guard: npm run check:crud-fairness"
      ],
      "boundary": "动态取数、远端选项与自定义请求由宿主或 configTableOut 提供；站点 demo 全为本地 mock；嵌套字段仅一层 children。"
    },
    {
      "id": "crud-actions-dialogs",
      "domain": "crud",
      "capability": "自定义动作 / 批量审批 / 多弹窗 / 跨页选择",
      "status": "verified",
      "summary": "自定义动作与审批请求由 actionsDetail 声明；多个弹窗可并行管理；表格支持跨页勾选与批量动作；行点击、行内按钮与弹窗切换互不抢占。",
      "demo": "/flagship-approval",
      "docs": "/guide/recipes",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/flagship-dialogs.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/ai-gallery.spec.ts (订单批量)",
        "guard: npm run check:generated-case",
        "guard: npm run check:flagship-case"
      ],
      "boundary": "批量动作与审批是宿主发起的请求，es-plus 不提供跨请求事务；弹窗内容为自定义 render 时由宿主代码负责。"
    },
    {
      "id": "crud-permissions-i18n",
      "domain": "crud",
      "capability": "行 / 列权限、按钮显隐与 i18n",
      "status": "verified",
      "summary": "权限可按按钮 / 行 / 列配置，行按钮支持 visibleWhen / hidden；i18n 文案与 locale 切换走配置与词条，不散落在模板里。",
      "demo": "/flagship-approval",
      "docs": "/guide/permission-i18n",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/visible-when.spec.ts",
        "guard: npm run check:i18n-literals",
        "guard: npm run check:generated-case",
        "e2e: __tests__/e2e-runtime/tests/flagship-dialogs.spec.ts"
      ],
      "boundary": "权限是 UI fail-closed（隐藏 / 禁用），不是后端安全边界；后端鉴权与数据权限仍由宿主负责；主站没有独立的权限 live 专题页。"
    },
    {
      "id": "crud-vxe-engine",
      "domain": "crud",
      "capability": "vxe 引擎：虚拟滚动 / 行内编辑 / 树表 / 展开行 / 合并 / 多级表头 / 导出",
      "status": "verified",
      "summary": "options.engine: 'vxe' 一行切换高性能引擎；虚拟滚动、行内编辑、树表、展开行、合并单元格、多级表头、工具栏与导出均有对应示例与配置键。",
      "demo": "/advanced/vxe-table",
      "docs": "/guide/recipes",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/ai-gallery.spec.ts (engine-lab / org-tree-table / expand-row / grouped-report)",
        "e2e: __tests__/e2e-runtime/tests/table-vue3.spec.ts",
        "guard: npm run check:capability-parity"
      ],
      "boundary": "能力存在端差异：virtual 仅 Vue3；editConfig 等行内编辑仅 vxe；antdv / vue2 无虚拟滚动；没有渲染性能基准（未测）。"
    },
    {
      "id": "crud-render-escape",
      "domain": "crud",
      "capability": "render 逃生舱与自定义单元格",
      "status": "verified",
      "summary": "列 / 弹窗支持 render 函数返回自定义 VNode；可接第三方控件与原生图表；配置覆盖不到的地方不必等 DSL 长出新能力。",
      "demo": "/advanced/linkage",
      "docs": "/guide/usage",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/table-vue3.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/parity-table.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/form-behavior.spec.ts",
        "source: packages/vue3/src/components/es-table"
      ],
      "boundary": "render 是代码逃生舱：函数不可 JSON 序列化，schema 模式会丢失或需用 SFC / 宿主实现；它不是配置能力。"
    },
    {
      "id": "crud-backend",
      "domain": "crud",
      "capability": "后端适配：configTableOut / defineCrudService / 错误三通道",
      "status": "partial",
      "summary": "支持通过 configTableOut 适配异构返回信封；defineCrudService 统一请求与错误三通道；配方 10 给出接入真实后端的写法。",
      "demo": "/ai-gallery/legacy-erp-api",
      "docs": "/guide/recipes",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/ai-gallery.spec.ts (异构后端)",
        "source: packages/core/src/crud-service.ts",
        "docs: es-plus-docs/src/docs/recipes.md (配方 10)"
      ],
      "boundary": "状态为部分：站点演示的数据均为本地 mock，没有真实后端联调演示；错误三通道是宿主约定，不内置鉴权、重试或事务。"
    },
    {
      "id": "composition-v4-generate",
      "domain": "composition",
      "capability": "composition@4：intent → Page.vue",
      "status": "verified",
      "summary": "generate_composition 消费 composition intent（nodes / layout / wires / guard），确定性生成可运行的 Page.vue 与每个节点一份文件；片段文件与单独生成逐字节相同。",
      "demo": "/demos/composition",
      "docs": "/guide/composition",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/composition-demo.spec.ts",
        "guard: npm run check:composition-contract",
        "test: packages/shared/__tests__/composition-v4-emit.spec.ts",
        "guard: npm run check:composition-eval"
      ],
      "boundary": "crud 节点不能参与组合（整页产物不能再装配）；一个页面至多一个 form；省略 layout 时生成默认 stack；不是任意布局 / 画布。"
    },
    {
      "id": "composition-runtime",
      "domain": "composition",
      "capability": "useComposition 运行时（refs / 自动接线 / 页面事件）",
      "status": "verified",
      "summary": "手写页用 { artifact, ref | open } 声明节点，运行时按 ARTIFACT_RUNTIME 派生接线并返回 onQuery / onSubmit / onReset / rowActionHandlers / componentHandlers / open / expose；与生成器共用同一份 deriveCompositionWiring。",
      "demo": "/advanced/use-composition",
      "docs": "/guide/composition",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/composition-demo.spec.ts",
        "guard: npm run check:composition-contract",
        "test: packages/core/__tests__/composition-runtime.spec.ts",
        "guard: npm run check:artifact-runtime"
      ],
      "boundary": "运行时只负责接线与派发，不负责布局与数据请求；缺 ref / open / emit、未知通道、不可调用目标在 setup 期抛错；模板 ref 尚未挂载时调用为 no-op。"
    },
    {
      "id": "composition-layout",
      "domain": "composition",
      "capability": "layout：stack / grid / tabs",
      "status": "verified",
      "summary": "layout 由 type 与 regions[{ id, children }] 组成；children 是节点 id 或 '@slot'，每个节点必须恰好放置一次；tabs 生成 activeTab 切换，省略 layout 时按声明顺序生成默认 stack。",
      "demo": "/demos/composition",
      "docs": "/guide/composition",
      "evidence": [
        "test: packages/shared/__tests__/composition-v4.spec.ts",
        "test: packages/shared/__tests__/composition-v4-emit.spec.ts",
        "guard: npm run check:composition-eval"
      ],
      "boundary": "只支持 stack / grid / tabs 三种布局与 region 语义；不支持自由定位、拖拽、嵌套网格、BI 大屏或任意画布。"
    },
    {
      "id": "composition-component-slot",
      "domain": "composition",
      "capability": "component / slot 节点",
      "status": "verified",
      "summary": "component 节点只声明 component / importFrom / manifest{ exposes, emits }，不透明、无内省；slot 节点声明插槽名（default 渲染 <slot />）；@slot 在 layout 中全页至多一次。",
      "demo": "/demos/composition",
      "docs": "/guide/composition",
      "evidence": [
        "test: packages/shared/__tests__/composition-component.spec.ts",
        "test: packages/shared/__tests__/composition-v4-emit.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/composition-demo.spec.ts"
      ],
      "boundary": "组件逻辑与数据由宿主提供，es-plus 不生成；importFrom 只接受项目内路径（拒绝 URL / 盘符 / 上跳路径）；slot 没有通道，不能作为 wire 的 from / to。"
    },
    {
      "id": "composition-wires-guard",
      "domain": "composition",
      "capability": "wires / guard / 主从与页面事件",
      "status": "verified",
      "summary": "派生接线：query / reset → 默认表 reload、submit → 页面事件 save、dialog onSuccess → refresh、行按钮 key 命中弹窗 id → open、组件未接线 emit → 页面事件 <node>:<emit>；显式 wires 支持 when.rowAction、to.model、页面事件与 JSONLogic guard。",
      "demo": "/demos/composition",
      "docs": "/guide/composition",
      "evidence": [
        "test: packages/core/__tests__/composition-runtime.spec.ts",
        "test: packages/shared/__tests__/composition-guard.spec.ts",
        "test: packages/shared/__tests__/composition-component.spec.ts",
        "guard: npm run check:composition-contract"
      ],
      "boundary": "open 只能由 row-action 源触发；to.model 只用于 row-action → reload；同一触达点只允许一条显式接线；guard 是 JSONLogic 子集，求值异常 fail-closed；多表主从见配方 5 与单测，组合工作台示例以单表 + component + slot 为主。"
    },
    {
      "id": "composition-debug",
      "domain": "composition",
      "capability": "debug 三视图（resolution / wiring / dispatches）",
      "status": "verified",
      "summary": "useComposition({ debug: true }) 返回 resolution（behavior / nodes / defaultTableId / faces）、wiring（最终 wires + 分组路由 + pageEvents）、dispatches（from → to，guard 拦截记 blocked: 'guard'）与 clear()。",
      "demo": "/advanced/use-composition",
      "docs": "/guide/composition",
      "evidence": [
        "guard: npm run check:debug-catalog",
        "test: packages/core/__tests__/composition-runtime.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/composition-demo.spec.ts"
      ],
      "boundary": "仅 debug: true 时存在，关闭时返回形状不变；dispatches 只保留最近 200 条；生成器产出的 Page.vue 默认不传 debug；Vue2 生成页是 Options API 内联派发，不经过 useComposition，没有 debug 快照。"
    },
    {
      "id": "composition-three-end",
      "domain": "composition",
      "capability": "组合页三端运行（Vue3 EP / Vue3 AntDV / Vue2）",
      "status": "partial",
      "summary": "主站（Vue 3 + Element Plus）与 es-pc（Ant Design Vue）真实运行生成式组合/手写 useComposition；Vue2 生成页是 Vue 2.7 形状的 Options API 内联页（片段为 composition-api，from 'vue'）；P0 已修 @4 Page 缺 components 与 target 继承。es-eui（Vue 2.6.14 + @vue/composition-api 1.7.2）保持 Vue 2.6，经构建期 vue$→@es-plus/vue2/vue26 映射 + typescript:false 已在 /demos/composition 真实运行（C，e2e）；无映射时 as-is 仍 not-runnable-as-is（片段默认 TS、2.6 的 vue 不导出 defineComponent/ref、手写 useComposition 需 isRef/plain handle）。",
      "demo": "/demos/composition",
      "docs": "/guide/composition",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/composition-demo.spec.ts (主站运行 + mock 泄漏 + compat 断言)",
        "e2e: __tests__/e2e-runtime/tests/pc-composition.spec.ts（es-pc AntDV 生成页真实运行）",
        "e2e: __tests__/e2e-runtime/tests/subsites.spec.ts（es-eui Vue 2.6 映射版 /demos/composition 真实交互）",
        "e2e: __tests__/e2e-runtime/tests/vue2-order-ops.spec.ts（Vue 2.7 生成页真挂载）",
        "data: docs/demos/composition/compat.json（as-is 阻塞 + withMapping 证据）",
        "test: packages/shared/__tests__/composition-v4-emit.spec.ts（components 注册/唯一名）",
        "test: packages/core/__tests__/composition-runtime.spec.ts（isRef / plain handle）",
        "test: packages/mcp-server/__tests__/generate-composition.spec.ts（target 继承）",
        "test: packages/adapter-antdv/__tests__/composition-runtime.spec.ts"
      ],
      "boundary": "状态保持 partial：2.6 不是 as-is 开箱即用 —— 需 host 映射（vue$→@es-plus/vue2/vue26）+ typescript:false（或 TS loader）；2.7 原生但也需 typescript:false 或 TS loader；手写 useComposition 在 2.6 需传 isRef 或 plain handle（composition-api ref 被 Object.seal、补不了 __v_isRef）；生成页是 Options API 内联页（无 useComposition / debug），片段是 composition-api；vue2 弹窗只支持 mode:'component'；三端是同一契约可编译运行，不是视觉一致；Vue2 已 EOL。"
    },
    {
      "id": "composition-ai",
      "domain": "composition",
      "capability": "AI / MCP 生成组合页（generate_composition）",
      "status": "partial",
      "summary": "generate_composition 已注册为 MCP 工具，host 块给出 verify_artifact 与重新组合的 next；组合工作台由真实 composition intent 生成；AI 画廊已登记 composition@4 案例 order-ops-composition（origin=config：手写 intent → 确定性生成，可机械重放，已运行 + e2e），但尚无 origin=ai 的冻结组合案例。",
      "demo": "/demos/composition",
      "docs": "/guide/composition",
      "evidence": [
        "guard: npm run check:tool-surface",
        "guard: npm run check:ai-cases（composition-plan 重放：产物包 == 真 handler(冻结 intent) == 工作台运行文件）",
        "test: packages/mcp-server/__tests__/generate-composition.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/composition-demo.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/pc-composition.spec.ts（AntDV 端真实运行）",
        "e2e: __tests__/e2e-runtime/tests/ai-gallery.spec.ts（画廊卡片/详情/打开运行工作台）",
        "data: docs/cases/ai-cases.json#order-ops-composition（origin=config，手写 intent，非模型）"
      ],
      "boundary": "状态为部分：AI 组合（模型写 composition intent）仍缺真实冻结记录 —— 现有 composition@4 案例是手写 intent 的 origin=config，不冒充 origin=ai；组合页不走 patch_config / $id，也不投影单页 CRUD IR；修改靠改 intent 重生成或直接改源码；Vue2 生成物在 es-eui（Vue 2.6）实测 not-runnable-as-is。"
    },
    {
      "id": "ai-mcp-tools",
      "domain": "ai",
      "capability": "MCP 工具面 / 资源 / CLI / 离线路径",
      "status": "verified",
      "summary": "MCP 23 个工具（17 个前门工具）与资源族（host-protocol / conventions / types 等）；CLI 覆盖 create / validate / generate / patch；本地规则引擎与宿主 LLM 两条路径，不内置模型、确定性步骤可离线跑。",
      "demo": "/ai-gallery/workflows",
      "docs": "/guide/mcp-server",
      "evidence": [
        "guard: npm run check:tool-surface",
        "guard: npm run check:host-protocol",
        "e2e: __tests__/e2e-runtime/tests/ai-crud.spec.ts (离线兜底)",
        "data: packages/mcp-server/tools-list.snapshot.json"
      ],
      "boundary": "已发布 2.1.0 的 mcp-server 含 23 个工具（17 前门）；本地规则覆盖有限，质量不代表 LLM 路径；工作流记录覆盖 15 个工具 / 15 次真实 handler 调用。"
    },
    {
      "id": "ai-crud",
      "domain": "ai",
      "capability": "NL → 整页 CRUD / 片段（AI 工坊、AI 生成、AI 画廊）",
      "status": "verified",
      "summary": "自然语言经约束式 steering 产出 surfaces / 配置，再由确定性生成器出页；AI 工坊支持本地规则与 OpenAI 兼容接口两条路径，展示 trace、preview 与 code；purchase-approval 与 employee-roster 为 origin=ai。",
      "demo": "/ai-crud",
      "docs": "/guide/ai-delivery",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/ai-crud.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/ai-gallery.spec.ts",
        "guard: npm run check:generated-case",
        "guard: npm run check:ai-cases"
      ],
      "boundary": "只覆盖受约束的后台 CRUD / 片段意图；AI 画廊 11 个案例中 origin=ai 仅 2 个，config 7 个、handcrafted 2 个；单模型 + 固定语料，不是任意自然语言，也不是业务正确率。"
    },
    {
      "id": "ai-origin-claim",
      "domain": "ai",
      "capability": "origin / 本端 claim / replay 如实标注",
      "status": "verified",
      "summary": "AI 画廊逐条标注 origin（ai / config / handcrafted）、本端 claim 与 replay；claim 只在有 e2e 的端标 execute，子站封顶 compile；可机械重放的是「产物 → 渲染」这一段。",
      "demo": "/ai-gallery",
      "docs": "/guide/ai-delivery",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/ai-gallery.spec.ts",
        "guard: npm run check:ai-evidence",
        "guard: npm run check:ai-cases",
        "data: docs/cases/ai-cases.json"
      ],
      "boundary": "只有 origin=ai 的条目由模型生成；purchase-approval 的历史冻结配置不可机械重放；flagship-approval / purchase-approval 当前 claim=compile；11 例为当前全部案例，不代表覆盖所有后台场景。"
    },
    {
      "id": "ai-artifact",
      "domain": "ai",
      "capability": "artifact@3：SHA-256 / regionHashes / generator / 7 contracts",
      "status": "verified",
      "summary": "整页与片段产物信封为 es-plus.artifact@3：指纹用 SHA-256，纳入 regionHashes；generator 记录 version 2.1.0 与 7 个契约；host 块不参与指纹。",
      "demo": "/demos/crud",
      "docs": "/guide/ai-delivery",
      "evidence": [
        "guard: npm run check:artifact-envelope",
        "guard: npm run check:artifact-freshness",
        "test: packages/shared/__tests__/scene-artifact.spec.ts",
        "source: packages/shared/src/scene/artifact.ts"
      ],
      "boundary": "指纹是内容身份，不是防篡改签名；host / capability / generator 不参与指纹；组合 @4 信封的指纹是 FNV（其节点信封为 SHA-256）；信封不证明产物可编译或运行正确。"
    },
    {
      "id": "ai-patch",
      "domain": "ai",
      "capability": "patch@1 / patch_config / $id / stale-base",
      "status": "verified",
      "summary": "applyConfigPatch 对 StructuredCrudConfig 应用 add / remove / replace / test 的 JSON-Patch 子集；返回 status（applied / no-change / rejected）、baseHash / nextHash、regionHashes / changedRegions 与 fieldDiff（含 renamed）；同一引擎用于 MCP patch_config 与 CLI。",
      "demo": "/demos/crud",
      "docs": "/guide/ai-delivery",
      "evidence": [
        "guard: npm run check:patch-roundtrip",
        "test: packages/shared/__tests__/config-patch.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/crud-demo.spec.ts",
        "source: packages/shared/src/config-patch.ts"
      ],
      "boundary": "只改配置、只返回新 config 与 diff，不写盘；path 限 /config/...；stale-base 表示 baseHash 不匹配；rename 依赖字段唯一 $id，没有 $id 只能表现为 remove + add；不适用于组合页 / 源码。"
    },
    {
      "id": "ai-host-verify",
      "domain": "ai",
      "capability": "host-protocol@1 状态机 + verify_artifact",
      "status": "verified",
      "summary": "成功信封带 host 块（esplus.host@1）：state / states / ownership / preflight / runtime / preview / verify / next / budget；状态机为 draft → validated → generated → read / patched → verified；verify_artifact（esplus.verify@1）只判不改。",
      "demo": "/demos/crud",
      "docs": "/guide/ai-delivery",
      "evidence": [
        "guard: npm run check:host-protocol",
        "test: packages/mcp-server/__tests__/host-protocol.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/crud-demo.spec.ts",
        "source: packages/mcp-server/src/host-protocol.ts"
      ],
      "boundary": "verify_artifact 只检查文件形状、唯一且安全的相对路径、target 与 mode、.vue 的 <template> 与 <script>、compileLog 错误特征；不编译、不执行、不读盘、不调模型；状态机是协议与纯函数，不是服务端强制；不证明运行时行为或业务正确。"
    },
    {
      "id": "ai-handoff-claim",
      "domain": "ai",
      "capability": "handoff@1 / esplus_claim / esplus_eject",
      "status": "verified",
      "summary": "handoff@1 页面把文件拆成 managed 区与 host 区；宿主改 host 区在重生成时逐字节保留；esplus_claim 认领区域，esplus_eject 接管整页；重生成遇到 region-modified / ejected / region-claimed 会拒绝覆盖。",
      "demo": "/ai-gallery/workflows",
      "docs": "/guide/ai-delivery",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/ai-gallery.spec.ts (S3 工具工作流)",
        "test: packages/shared/__tests__/handoff.spec.ts",
        "test: packages/mcp-server/__tests__/handoff-tools.spec.ts",
        "guard: npm run check:host-protocol"
      ],
      "boundary": "handoff@1 目前只支持 scene='crud' 的页面（SFC / schema）；组合页不走 handoff base；没有 handoff 元数据的旧产物 / 手写页会报 no-handoff-meta，不猜测。"
    },
    {
      "id": "ai-eval",
      "domain": "ai",
      "capability": "AI 评测：四口径 / 弱维 / 固定语料",
      "status": "verified",
      "summary": "当前实测（2026-12-16，deepseek-flash，baseline v9，corpusHash 98ead2e9d6c56485，commit 6bf0912a）：definition95 95.35%（205/215，零编辑 84.65% + 3 轮内收敛 23）、scoped 84.65%、core 47.44%、exactIntentFull 32.56%、en 75.79%、compile 100%（453/453）、typecheck 99.58%（238/239）、vxe 3/3。",
      "demo": "/guide/ai-delivery",
      "docs": "/guide/benchmark",
      "evidence": [
        "guard: npm run check:eval-freshness",
        "guard: npm run check:ratchet",
        "data: __tests__/golden/last-accuracy.json",
        "command: npm run eval:llm"
      ],
      "boundary": "单模型（deepseek-flash）+ 固定 golden 语料（239 / 留出 215）；definition95 含 23 条 ≤3 轮脚本化收敛；弱维 permissions 40%、tableBtns 48%、operationColumn 60%、membership 64.65%、dataOptions 52.94%；不是业务正确率 / 可用率保证。"
    },
    {
      "id": "three-renderers",
      "domain": "three-end",
      "capability": "同一配置 / 同一 pageSchema 三端运行",
      "status": "verified",
      "summary": "Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI 三端加载同一份配置 / pageSchema 可运行；wrapper、事件与组件按端适配；三站是真实渲染端，有实拍与 e2e 矩阵。",
      "demo": "/flagship-approval",
      "docs": "/guide/comparison",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/subsites.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/parity-table.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/parity-vue2.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/vue2-crud.spec.ts",
        "guard: npm run check:capability-parity"
      ],
      "boundary": "是同一配置可运行 + 行为 / 结构契约 + 按端适配，不是视觉一致、不是字节级相同、不是「只差一行 import」；能力有硬差异（virtual 仅 Vue3、editConfig 仅 vxe 等）；Vue2 已 EOL；组合页主站与 es-pc（AntDV）已运行，es-eui（Vue 2.6）实测 not-runnable-as-is（见「组合页三端运行」）。"
    },
    {
      "id": "components-core",
      "domain": "three-end",
      "capability": "核心组件：EsForm / EsTable / EsCrudPage / EsDialog / EsErrorBoundary / SvgIcon / useDialog",
      "status": "verified",
      "summary": "六个核心组件与 useDialog；EsForm 覆盖 16 种常用 formtype；EsTable 支持分页、选择、行操作与 render；EsCrudPage 吃 CrudPageSchema / CrudPageIR；EsDialog 支持 dialog / drawer 与缓存实例。",
      "demo": "/components",
      "docs": "/components/es-crud-page",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/form-behavior.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/table-vue3.spec.ts",
        "e2e: __tests__/e2e-runtime/tests/a11y.spec.ts",
        "guard: npm run check:component-catalog",
        "guard: npm run check:component-api"
      ],
      "boundary": "组件视觉 / 交互受 Element Plus / AntDV / Element UI 约束；不提供移动端卡片模式与严格键盘网格；SSR 仅声明式组件，useDialog 等命令式能力仅客户端。"
    },
    {
      "id": "fragments",
      "domain": "three-end",
      "capability": "片段生成与片段拼装（form / table / dialog + 宿主页）",
      "status": "verified",
      "summary": "generate_form / generate_table / generate_dialog 产出独立片段；片段只贡献字段与长相、不自取数，宿主负责取数、布局与图表；/fragment-dashboard 展示三个片段拼成的非 CRUD 分析页。",
      "demo": "/fragment-dashboard",
      "docs": "/guide/recipes",
      "evidence": [
        "e2e: __tests__/e2e-runtime/tests/ai-gallery.spec.ts (A8 片段拼装)",
        "guard: npm run check:fragment-dashboard",
        "source: packages/shared/src/fragment-generator.ts"
      ],
      "boundary": "片段之间没有自动接线；需要跨片段自动接线时用 useComposition / composition@4；片段不生成页面壳或数据源。"
    },
    {
      "id": "perf-benchmark",
      "domain": "three-end",
      "capability": "渲染性能基准（首屏 / 滚动帧率 / 大数据量）",
      "status": "roadmap",
      "summary": "当前没有渲染性能测量装置与数字；vxe 虚拟滚动是真实优势，但未建立固定设备 / 浏览器 / 数据规模的基准，benchmark 页明确写「渲染性能：没测」。",
      "demo": null,
      "docs": "/guide/benchmark",
      "evidence": [
        "source: es-plus-docs/src/docs/benchmark.md",
        "data: docs/product/fit-guide.json"
      ],
      "boundary": "规划 / 未测：不引用任何渲染耗时或帧率数字；需要固定设备、浏览器版本与数据规模后才能比较。"
    },
    {
      "id": "migration-vue2",
      "domain": "migration",
      "capability": "Vue2 → Vue3 迁移路径（包重命名 / 原生 Element→es-plus / Vue2 EOL）",
      "status": "partial",
      "summary": "提供 Vue2 指南、迁移指南与 Vue2 EOL 说明：包重命名、原生 Element → es-plus 配置化、同 schema 迁移；es-eui 为 Vue2 渲染端站点。",
      "demo": null,
      "docs": "/guide/migration",
      "evidence": [
        "guard: npm run check:eol-hygiene",
        "guard: npm run check:subsite-facts",
        "docs: es-plus-docs/src/docs/migration.md",
        "docs: es-plus-docs/src/docs/vue2-eol.md"
      ],
      "boundary": "状态为部分：只覆盖包重命名、原生 Element → es-plus 与 Vue2 EOL；不自动迁移其它 CRUD 框架或存量 SFC 的壳 / 路由 / 组件库；webpack 与 Vue2 运行时的差异仍需处理；es-eui 是 Vue 2.6.14 + @vue/composition-api，Vue 2.7 形状的组合生成物不能直接运行（需升级 Vue 2.7 或做导入映射）；Vue2 已 EOL。"
    },
    {
      "id": "release-state",
      "domain": "migration",
      "capability": "发布态与版本提示（2026-12-21 已发布 2.1.1 批次）",
      "status": "verified",
      "summary": "站点与 README 统一提示：2026-12-21 已发布 2.1.1 批次；npm latest 为 @es-plus/shared 2.1.0、@es-plus/mcp-server 2.1.0、@es-plus/cli 2.1.0、@es-plus/vue3 1.10.1、@es-plus/vue2 1.7.1、@es-plus/adapter-antdv 1.7.0、@es-plus/core 1.6.0、create-es-plus 0.2.0；published mcp 为 23 工具 / 17 前门；组合 / patch@1 / artifact@3 等随 2.1.0 系列发布，P1-7 图标按需注册 / P1-5 英文 21/21 / strict 类型与 FormItemOption core 单源随 2.1.1 批次发布；发布记录见 RELEASE.md §11。",
      "demo": "/guide/ai-delivery",
      "docs": "/guide/installation",
      "evidence": [
        "guard: npm run check:release-state",
        "command: npm run release:preflight",
        "data: docs/product/release-state.json",
        "data: docs/product/facts.json",
        "source: es-plus-docs/src/components/layout/ReleaseBanner.vue"
      ],
      "boundary": "发布态以 docs/product/release-state.json（发布态）与 docs/product/facts.json（派生事实）为准（截至 2026-12-21，status=released，2.1.1 批次）；本批次 npm 3 包 / 23·17 / per-package tags 已核对（RELEASE.md §11）；三站部署与实网 gate 见 §11；剩余：Vue2 组合 A（升级 2.7）未做、origin=ai 仍缺、composition-three-end 仍为 partial；组件 6 + 高级 3 英文未译；eval 沿用 2026-12-16 本地读数（issue #9 401）；规范域 EdgeOne 停更待控制台重建。"
    },
    {
      "id": "ns-shell",
      "domain": "not-supported",
      "capability": "后台外壳 / 多页路由 / 登录 / 菜单 / 路由守卫",
      "status": "not-supported",
      "summary": "不提供登录、菜单、布局、路由守卫或多页路由壳；生成的是可挂载的 Page.vue / 片段 / 组件；create-es-plus 只是示例脚手架，不是后台壳生成器。",
      "demo": "/two-routes",
      "docs": "/guide/comparison",
      "evidence": [
        "data: docs/product/fit-guide.json",
        "docs: es-plus-docs/src/docs/comparison.md"
      ],
      "boundary": "明确不做：需要完整后台骨架时用 vue-vben-admin / soybean-admin / Ant Design Pro 等模板，es-plus 作为「每个业务页」的配置层嵌入现有工程；不宣称「自动生成完整后台」。"
    },
    {
      "id": "ns-canvas",
      "domain": "not-supported",
      "capability": "任意画布 / BI 大屏 / 拖拽编排 / 低代码平台",
      "status": "not-supported",
      "summary": "组合只支持 stack / grid / tabs + regions + component / slot，不是自由画布；整页 CRUD 也不做任意布局；不提供可视化拖拽、大屏或低代码平台。",
      "demo": null,
      "docs": "/guide/comparison",
      "evidence": [
        "source: packages/shared/src/scene/composition-v4.ts",
        "data: docs/product/fit-guide.json"
      ],
      "boundary": "明确不做：任意 BI 大屏、画布、拖拽编排、低代码平台请选 amis / Appsmith / ToolJet 类平台或自研；es-plus 聚焦 Vue 中后台的受限 CRUD 与组合。"
    },
    {
      "id": "ns-form-array",
      "domain": "not-supported",
      "capability": "表单数组 / 子表单（超过一层 children）",
      "status": "not-supported",
      "summary": "不做表单数组、子表单与深层嵌套；嵌套字段只支持一层 children；复杂表单 / 数组应使用 Formily 类方案或自研 SFC。",
      "demo": null,
      "docs": "/guide/comparison",
      "evidence": [
        "source: packages/core/src/form-nested.ts",
        "docs: es-plus-docs/src/docs/crud-page.md"
      ],
      "boundary": "明确不做：数组增删、子表校验、跨行联动等不内建；配置里的 children 只有一层；表单重度产品不推荐选 es-plus。"
    },
    {
      "id": "ns-mobile-pixel",
      "domain": "not-supported",
      "capability": "移动端优先 / 像素级三端一致 / 严格键盘网格",
      "status": "not-supported",
      "summary": "没有移动端卡片模式、三端像素级快照或严格键盘网格（行不可聚焦）；三端是同一配置 / pageSchema 可运行 + 行为与结构契约一致，视觉随组件库。",
      "demo": null,
      "docs": "/guide/comparison",
      "evidence": [
        "source: docs/tri-render/README.md",
        "guard: npm run check:mobile",
        "source: es-plus-docs/src/docs/benchmark.md"
      ],
      "boundary": "明确不做：移动端优先、像素级三端一致、键盘网格；窄屏 / 触屏页面需宿主自行适配；三端差异见能力矩阵。"
    },
    {
      "id": "ns-backend-security",
      "domain": "not-supported",
      "capability": "后端鉴权 / 数据权限 / 跨请求事务",
      "status": "not-supported",
      "summary": "权限只做 UI fail-closed（按钮 / 行 / 列显隐）；后端鉴权、数据权限、跨请求事务与批量审批的原子性由宿主实现。",
      "demo": "/flagship-approval",
      "docs": "/guide/permission-i18n",
      "evidence": [
        "docs: es-plus-docs/src/docs/permission-i18n.md",
        "source: packages/core/src/crud-service.ts"
      ],
      "boundary": "明确不做：UI 权限不是安全边界；不要把按钮显隐当鉴权；事务与批量审批请求由宿主后端保证，es-plus 不提供跨请求事务。"
    },
    {
      "id": "ns-ai-any",
      "domain": "not-supported",
      "capability": "任意自然语言 → 任意 UI / 自由代码生成 / 业务正确率保证",
      "status": "not-supported",
      "summary": "AI 只写受约束的配置 / 意图，由确定性生成器出页；评测是固定语料 + 单模型上的度量；不生成任意 UI、营销页、React 应用或自由代码，也不保证业务正确率。",
      "demo": "/ai-crud",
      "docs": "/guide/ai-delivery",
      "evidence": [
        "data: __tests__/golden/last-accuracy.json",
        "source: packages/mcp-server/src/instructions.ts",
        "guard: npm run check:eval-freshness"
      ],
      "boundary": "明确不做：任意 NL、自由代码、未见布局、无人工 review 的全自动合入；AI 输出必须经 validate / read_page / patch / verify / 人工审查；不承诺可用率或准确率保证。"
    },
    {
      "id": "ns-other-ui",
      "domain": "not-supported",
      "capability": "Element Plus / Element UI / Ant Design Vue 之外的 UI 栈",
      "status": "not-supported",
      "summary": "只绑定三套渲染端：Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI；不替换现有设计系统，也不支持 React、Naive UI 等其它 UI 栈。",
      "demo": null,
      "docs": "/guide/comparison",
      "evidence": [
        "source: packages/shared/src/target.ts",
        "data: docs/product/fit-guide.json"
      ],
      "boundary": "明确不做：不使用这三套 UI 库的团队不适合；组件视觉与交互受底座约束；vxe-table 是可选表格引擎，不是第四套渲染端。"
    }
  ]
}
