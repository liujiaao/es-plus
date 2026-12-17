// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/quickstart-cases.json
export default {
  "hero": {
    "title": "两条主路、四个案例看懂 es-plus",
    "lead": "两条主路：<strong>整页 CRUD</strong>（最小配置 / AI 一句话成页）与<strong>自由组合</strong>（生成式 composition@4 / 手写 useComposition）。",
    "sub": "每个案例读完约 30 秒，完整实现/运行示例见下方链接；两条主路共享同一套片段与三端渲染底座。",
    "titleEn": "Two routes and four examples that show how es-plus works",
    "leadEn": "Two routes: <strong>full CRUD page</strong> (minimal config / AI one-sentence page) and <strong>free composition</strong> (generative composition@4 / hand-written useComposition).",
    "subEn": "Each example takes about 30 seconds; full implementations / live examples are linked below. Both routes share the same fragments and three-renderer base."
  },
  "cases": [
    {
      "id": "crud-min",
      "title": "① 整页 CRUD · 最小配置",
      "pain": "查询 + 表格 + 弹窗 + 操作列 + 权限，手写要 150+ 行；分页、权限、i18n 一变还要逐页改。",
      "win": "一份 StructuredCrudConfig 同时决定查询/表格/弹窗/操作列；完整运行、patch 与 verify 见完整示例。",
      "route": "/component/escrudpage",
      "linkText": "打开整页 CRUD 完整示例",
      "linkTextEn": "Open the full CRUD example",
      "code": "{\n  \"name\": \"OrderManage\",\n  \"apiUrl\": \"/api/orders\",\n  \"fields\": [\n    {\n      \"prop\": \"no\",\n      \"label\": \"订单号\",\n      \"formtype\": \"Input\",\n      \"inQuery\": true,\n      \"inTable\": true,\n      \"inForm\": true\n    },\n    {\n      \"prop\": \"amount\",\n      \"label\": \"金额\",\n      \"formtype\": \"InputNumber\",\n      \"inQuery\": false,\n      \"inTable\": true,\n      \"inForm\": true\n    },\n    {\n      \"prop\": \"status\",\n      \"label\": \"状态\",\n      \"formtype\": \"Select\",\n      \"inQuery\": true,\n      \"inTable\": true,\n      \"inForm\": true\n    }\n  ],\n  \"actions\": [\n    \"add\",\n    \"edit\",\n    \"delete\"\n  ],\n  \"toolbarBtns\": [\n    {\n      \"name\": \"新增\",\n      \"key\": \"add\",\n      \"type\": \"primary\",\n      \"dialogKey\": \"add\"\n    }\n  ],\n  \"operationColumn\": {\n    \"label\": \"操作\",\n    \"btns\": [\n      {\n        \"name\": \"编辑\",\n        \"key\": \"edit\",\n        \"dialogKey\": \"edit\"\n      },\n      {\n        \"name\": \"删除\",\n        \"key\": \"delete\"\n      }\n    ]\n  },\n  \"dialogs\": {\n    \"add\": {\n      \"title\": \"新增订单\",\n      \"formItems\": [\n        {\n          \"prop\": \"no\",\n          \"label\": \"订单号\",\n          \"formtype\": \"Input\"\n        }\n      ]\n    },\n    \"edit\": {\n      \"title\": \"编辑订单\",\n      \"formItems\": [\n        {\n          \"prop\": \"no\",\n          \"label\": \"订单号\",\n          \"formtype\": \"Input\"\n        }\n      ]\n    }\n  }\n}",
      "titleEn": "① Full CRUD page · minimal config",
      "painEn": "Query, table, dialogs, action column and permissions take 150+ lines by hand; pagination, permissions and i18n changes touch every page.",
      "winEn": "One StructuredCrudConfig drives query / table / dialogs / actions; full run, patch and verify are in the full example."
    },
    {
      "id": "crud-ai",
      "title": "② 整页 CRUD · AI 一句话成页",
      "pain": "让 AI 直接写模板：容易猜错组件 API、风格不一致、改不动、没人敢直接合。",
      "win": "LLM 只写配置/意图，确定性生成器产出可运行页面；origin/claim、artifact/patch/verify 证据见 AI 证据。",
      "route": "/ai-generated",
      "linkText": "打开 AI 生成页",
      "linkTextEn": "Open the AI-generated page",
      "code": "// MCP 工具调用（由宿主 LLM 执行，不是 JS import）\ngenerate_scene({\n  scene: 'crud',\n  intent: {\n    name: '采购申请',\n    fields: [\n      { prop: 'no', label: '申请单号', formtype: 'Input', inQuery: true, inTable: true },\n      { prop: 'status', label: '状态', formtype: 'Select', inQuery: true, inTable: true },\n    ],\n    actions: ['add', 'edit', 'view'],\n  },\n})\n// 返回 Page.vue + artifact/host；页面与 origin/claim 见「AI 生成」与「AI 与配置案例画廊」",
      "titleEn": "② Full CRUD page · AI one-sentence page",
      "painEn": "Asking AI to write templates directly: it guesses component APIs, drifts in style, is hard to edit, and nobody dares to merge it.",
      "winEn": "The LLM only writes config/intent; the deterministic compiler emits a runnable page. origin/claim, artifact/patch/verify evidence: see AI evidence."
    },
    {
      "id": "composition-generated",
      "title": "③ 自由组合 · 生成式（composition@4）",
      "pain": "多区块/自定义布局：查询、表格、弹窗之外还要图表、手写组件与 slot —— 低代码 DSL 装不下，全手写又重复。",
      "win": "generate_composition 用 intent（nodes + layout + component/slot + wires/guard）生成真实 Page.vue；运行时 debug 三视图，支持 handoff/eject 接管。",
      "route": "/component/combination",
      "linkText": "打开组合工作台",
      "linkTextEn": "Open the composition lab",
      "code": "// MCP 工具调用（由宿主 LLM 执行，不是 JS import）\ngenerate_composition({\n  name: 'OrderOps',\n  target: 'vue3',\n  nodes: [\n    { id: 'filters', scene: 'form', intent: { fields: [{ prop: 'keyword', label: '关键字', formtype: 'Input' }], buttons: 'query' } },\n    { id: 'orders', scene: 'table', role: 'master', intent: { fields: [{ prop: 'no', label: '订单号', formtype: 'Input' }], rowButtons: [{ key: 'edit', name: '编辑' }] } },\n    { id: 'edit', scene: 'dialog', intent: { fields: [{ prop: 'no', label: '订单号', formtype: 'Input' }], mode: 'component', defaultTitle: '编辑订单' } },\n    { id: 'chart', kind: 'component', component: 'HostChart', importFrom: '@/components/composition/HostChart.vue', manifest: { exposes: ['refresh'], emits: ['point-click'] } },\n    { id: 'toolbar', kind: 'slot', slot: 'toolbar' },\n  ],\n  layout: { type: 'tabs', regions: [\n    { id: 'orders', children: ['filters', 'orders', 'edit'] },\n    { id: 'insight', children: ['toolbar', 'chart', '@slot'] },\n  ] },\n  wires: [\n    { from: { node: 'chart', channel: 'point-click' }, to: { node: 'orders', channel: 'reload' }, guard: { '==': [{ var: 'payload.kind' }, 'row'] } },\n  ],\n})\n// 返回 Page.vue + fragments + compositionPlan + artifact/host；运行、debug 与 handoff/verify 见组合工作台",
      "titleEn": "③ Free composition · generative (composition@4)",
      "painEn": "Multi-block / custom layouts need charts, your own components and slots beyond query/table/dialog — a low-code DSL does not fit, and writing everything by hand repeats too much.",
      "winEn": "generate_composition turns an intent (nodes + layout + component/slot + wires/guard) into a real Page.vue; the runtime shows debug views, with handoff/eject takeover."
    },
    {
      "id": "composition-handwritten",
      "title": "④ 自由组合 · 手写运行时（useComposition）",
      "pain": "页面布局想自己写，但查询刷新、行操作开弹窗、弹窗成功刷新这些接线不想每次手写。",
      "win": "useComposition 用 artifact + ref 装配片段，接线由运行时契约自动派生；布局归你，debug 三视图可查；复杂区块用 component/slot 接入。",
      "route": "/component/combination",
      "linkText": "看自由组合示例",
      "linkTextEn": "See the composition example",
      "code": "import { ref } from 'vue'\nimport { useComposition } from '@es-plus/vue2'\n\nconst filterRef = ref(null)\nconst ordersRef = ref(null)\nconst editRef = ref(null)\n\nconst page = useComposition({\n  nodes: {\n    filter: { artifact: 'form', ref: filterRef },\n    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit'] },\n    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑订单' },\n  },\n  emit: (event, payload) => console.log(event, payload),\n  debug: true,\n})\n// 模板：<EsForm ref=\"filterRef\" /> <EsTable ref=\"ordersRef\" /> <EsDialog ref=\"editRef\" />\n// 运行时按契约派生 查询/重置→reload、行按钮 edit→弹窗、弹窗成功→refresh；布局归你",
      "titleEn": "④ Free composition · hand-written runtime (useComposition)",
      "painEn": "You want to own the layout, but do not want to hand-write query refresh, row-action → dialog and dialog-success → refresh wiring every time.",
      "winEn": "useComposition wires fragments via artifact + ref and derives wiring from the runtime contract; you own layout, debug shows three views, complex blocks plug in as component/slot."
    }
  ]
}
