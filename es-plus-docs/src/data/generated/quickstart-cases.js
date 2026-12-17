// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/quickstart-cases.json
export default {
  "hero": {
    "title": "两条主路、四个案例看懂 es-plus",
    "lead": "两条主路：<strong>整页 CRUD</strong>（手写配置 / AI 一句话成页）与<strong>自由组合</strong>（useComposition 运行时 / 片段拼装多区块页）。",
    "sub": "每个案例读完约 30 秒，完整实现/运行示例见下方链接；两条主路共享同一套片段与三端渲染底座。",
    "titleEn": "Two routes and four examples that show how es-plus works",
    "leadEn": "Two routes: <strong>full CRUD page</strong> (hand-written config / AI one-sentence page) and <strong>free composition</strong> (useComposition runtime / fragment-assembled multi-block page).",
    "subEn": "Each example takes about 30 seconds; full implementations / live examples are linked below. Both routes share the same fragments and three-renderer base."
  },
  "cases": [
    {
      "id": "crud-manual",
      "title": "① 整页 CRUD · 手写配置",
      "pain": "查询 + 表格 + 弹窗 + 操作列 + 权限，手写要 150+ 行；分页、权限、i18n 一变还要逐页改。",
      "win": "一份配置同时决定查询/表格/弹窗/操作列；旗舰案例完整跑通跨页选择、批量审批、行/列权限。",
      "route": "/flagship-approval",
      "linkText": "打开旗舰完整案例",
      "linkTextEn": "Open the flagship case",
      "code": "{\n  \"name\": \"OrderManage\",\n  \"apiUrl\": \"/api/orders\",\n  \"fields\": [\n    {\n      \"prop\": \"no\",\n      \"label\": \"订单号\",\n      \"formtype\": \"Input\",\n      \"inQuery\": true,\n      \"inTable\": true,\n      \"inForm\": true\n    },\n    {\n      \"prop\": \"amount\",\n      \"label\": \"金额\",\n      \"formtype\": \"InputNumber\",\n      \"inQuery\": false,\n      \"inTable\": true,\n      \"inForm\": true\n    },\n    {\n      \"prop\": \"status\",\n      \"label\": \"状态\",\n      \"formtype\": \"Select\",\n      \"inQuery\": true,\n      \"inTable\": true,\n      \"inForm\": true\n    }\n  ],\n  \"actions\": [\n    \"add\",\n    \"edit\",\n    \"delete\"\n  ],\n  \"toolbarBtns\": [\n    {\n      \"name\": \"新增\",\n      \"key\": \"add\",\n      \"type\": \"primary\",\n      \"dialogKey\": \"add\"\n    }\n  ],\n  \"operationColumn\": {\n    \"label\": \"操作\",\n    \"btns\": [\n      {\n        \"name\": \"编辑\",\n        \"key\": \"edit\",\n        \"dialogKey\": \"edit\"\n      },\n      {\n        \"name\": \"删除\",\n        \"key\": \"delete\"\n      }\n    ]\n  },\n  \"dialogs\": {\n    \"add\": {\n      \"title\": \"新增订单\",\n      \"formItems\": [\n        {\n          \"prop\": \"no\",\n          \"label\": \"订单号\",\n          \"formtype\": \"Input\"\n        }\n      ]\n    },\n    \"edit\": {\n      \"title\": \"编辑订单\",\n      \"formItems\": [\n        {\n          \"prop\": \"no\",\n          \"label\": \"订单号\",\n          \"formtype\": \"Input\"\n        }\n      ]\n    }\n  }\n}",
      "titleEn": "① Full CRUD page · hand-written config",
      "painEn": "Query, table, dialogs, action column and permissions take 150+ lines by hand; pagination, permissions and i18n changes touch every page.",
      "winEn": "One config drives query / table / dialogs / actions; the flagship case runs cross-page selection, batch approval and row/column permissions end to end."
    },
    {
      "id": "crud-ai",
      "title": "② 整页 CRUD · AI 一句话成页",
      "pain": "让 AI 直接写模板：容易猜错组件 API、风格不一致、改不动、没人敢直接合。",
      "win": "LLM 只写配置/意图，确定性生成器产出可运行页面；origin/claim、artifact/patch/verify 证据见 AI 证据。",
      "route": "/ai-generated",
      "linkText": "打开 AI 生成页",
      "linkTextEn": "Open the AI-generated page",
      "code": "// MCP 工具调用（由宿主 LLM 执行，不是 JS import）\ngenerate_scene({\n  scene: 'crud',\n  intent: {\n    name: '采购申请',\n    fields: [\n      { prop: 'no', label: '申请单号', formtype: 'Input', inQuery: true, inTable: true },\n      { prop: 'status', label: '状态', formtype: 'Select', inQuery: true, inTable: true },\n    ],\n    actions: ['add', 'edit', 'view'],\n  },\n})\n// 返回 Page.vue + artifact/host；页面与 origin/claim 见「AI 生成」与「AI 案例画廊」",
      "titleEn": "② Full CRUD page · AI one-sentence page",
      "painEn": "Asking AI to write templates directly: it guesses component APIs, drifts in style, is hard to edit, and nobody dares to merge it.",
      "winEn": "The LLM only writes config/intent; the deterministic compiler emits a runnable page. origin/claim, artifact/patch/verify evidence: see AI evidence."
    },
    {
      "id": "composition",
      "title": "③ 自由组合 · 手写运行时（useComposition）",
      "pain": "查询表单、列表与编辑弹窗要装进同一页，还要接好刷新/弹窗/行操作 —— 手写胶水 50–125 行。",
      "win": "useComposition 用 artifact + ref 装配片段，接线由运行时契约自动派生；复杂区块再用 component/slot 接入。",
      "route": "/advanced/linkage#demo-use-composition",
      "linkText": "看自由组合运行示例",
      "linkTextEn": "See the composition example",
      "code": "import { ref } from 'vue'\nimport { useComposition } from '@es-plus/vue3'\n\nconst filterRef = ref(null)\nconst ordersRef = ref(null)\nconst editRef = ref(null)\n\nconst page = useComposition({\n  nodes: {\n    filter: { artifact: 'form', ref: filterRef },\n    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit'] },\n    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑订单' },\n  },\n  emit: (event, payload) => console.log(event, payload),\n})\n// 模板：<EsForm ref=\"filterRef\" /> <EsTable ref=\"ordersRef\" /> <EsDialog ref=\"editRef\" />\n// 运行时按契约派生 查询/重置→reload、行按钮 edit→弹窗、弹窗成功→refresh",
      "titleEn": "③ Free composition · hand-written runtime (useComposition)",
      "painEn": "A query form, a list and an edit dialog must live in one page with refresh / dialog / row-action wiring — 50–125 lines of glue by hand.",
      "winEn": "useComposition wires fragments via artifact + ref and derives wiring from the runtime contract; complex blocks plug in as component/slot."
    },
    {
      "id": "fragments",
      "title": "④ 自由组合 · 片段拼装（宿主多区块页）",
      "pain": "非 CRUD 页面要嵌表单/表格/弹窗，还得自己接查询、行点击和弹窗 —— 要么全手写，要么被低代码 DSL 绑死。",
      "win": "片段只负责字段与长相，布局/取数/图表归宿主；不被 DSL 锁死，也不重复造表单表格。",
      "route": "/fragment-dashboard",
      "linkText": "打开片段拼装看板",
      "linkTextEn": "Open the fragment dashboard",
      "code": "// MCP 工具调用：生成三个片段，宿主自己排版/取数（运行页见片段拼装看板）\ngenerate_form({ fields: [{ prop: 'keyword', label: '关键字', formtype: 'Input' }] })\ngenerate_table({ fields: [{ prop: 'name', label: '名称', formtype: 'Input' }] })\ngenerate_dialog({ fields: [{ prop: 'name', label: '名称', formtype: 'Input' }] })\n// 片段不自取数也不做 layout；查询/行点击/弹窗/图表由宿主接",
      "titleEn": "④ Free composition · fragment assembly (host multi-block page)",
      "painEn": "A non-CRUD page embeds a form, a table and a dialog — and still has to wire query, row clicks and dialogs by hand. Either write everything or get locked into a low-code DSL.",
      "winEn": "Fragments only own fields and looks; layout, data fetching and charts stay with the host. No DSL lock-in, no rebuilding forms/tables."
    }
  ]
}
