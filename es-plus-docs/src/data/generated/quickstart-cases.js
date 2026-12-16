// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/quickstart-cases.json
export default {
  "hero": {
    "title": "两条主路、四个案例看懂 es-plus",
    "lead": "两条主路：<strong>整页 CRUD</strong>（查询 + 表格 + 弹窗一体）与<strong>自由组合</strong>（片段 + 手写组件装进一页）—— 再加上配置化表单、列配置、函数式弹窗。",
    "sub": "每个案例读完约 30 秒，完整实现见下方链接；两条主路共用同一套片段与运行时契约。",
    "titleEn": "Two routes and four examples that show how es-plus works",
    "leadEn": "Two routes: <strong>full CRUD page</strong> (query + table + dialogs in one) and <strong>free composition</strong> (fragments + your own components in one page) — plus config-driven form, column config and function-style dialogs.",
    "subEn": "Each example takes about 30 seconds; full implementations are linked below. Both routes share the same fragments and runtime contract."
  },
  "cases": [
    {
      "id": "form",
      "title": "① 配置化表单",
      "pain": "8 字段查询表单要写 70 行模板。",
      "win": "一行配置一个字段，8 字段 = 8 行配置。",
      "route": "/components/es-form",
      "code": "// 一行配置一个字段\nconst items = [\n  { prop: 'name', label: '用户名', formtype: 'Input', span: 6 },\n  { prop: 'status', label: '状态', formtype: 'Select', span: 6, dataOptions: statusOptions },\n  { prop: 'phone', label: '手机号', formtype: 'Input', span: 6 },\n  { prop: 'dept', label: '部门', formtype: 'Select', span: 6, dataOptions: deptOptions },\n  // ... 共 8 行，替代 70 行模板\n]",
      "titleEn": "① Config-driven form",
      "painEn": "An 8-field query form takes ~70 lines of template.",
      "winEn": "One line of config per field — 8 fields = 8 lines of config."
    },
    {
      "id": "table",
      "title": "② 配置化表格",
      "pain": "列 + 操作列 + 分页要写 60 行。",
      "win": "列配置 + btns 操作列，分页内置自动处理。",
      "route": "/components/es-table",
      "code": "// 列配置（操作列的 btns 就是行内按钮）+ 分页内置\nconst columns = [\n  { prop: 'name', label: '用户名' },\n  { prop: 'email', label: '邮箱' },\n  { prop: 'amount', label: '金额' },\n  // 操作列：一个 btns 数组替代一列 of slot\n  {\n    prop: 'operate',\n    label: '操作',\n    btns: [{ label: '编辑', type: 'edit' }, { label: '删除', type: 'delete' }],\n  },\n]\n// 分页、排序、空状态内置 —— 无需再写 pagination / slot",
      "titleEn": "② Columns + action column",
      "painEn": "Column definitions, formatters, and row buttons are scattered across the template.",
      "winEn": "Columns and actions are data; the same config drives all three renderers."
    },
    {
      "id": "dialog",
      "title": "③ 编程式弹窗",
      "pain": "模板声明弹窗要 45 行（visible 变量 + 模板 + 事件）。",
      "win": "useDialog() 函数调用，一行打开弹窗。",
      "route": "/advanced/use-dialog",
      "code": "// 函数式调用，告别 visible 变量\nimport { useDialog } from '@es-plus/vue3'\n\nconst dialog = useDialog()\ndialog({\n  title: '提示',\n  render: () => h('p', '内容'),\n})",
      "titleEn": "③ Function-style dialog",
      "painEn": "Open/edit dialogs need their own component, state, and open/close plumbing.",
      "winEn": "One call opens a dialog and returns the result — no extra component or state."
    },
    {
      "id": "composition",
      "title": "④ 自由组合（useComposition）",
      "pain": "查询表单、列表与编辑弹窗要装进同一页，还要接好刷新/弹窗/行操作 —— 手写胶水代码 50–125 行。",
      "win": "useComposition 装配片段，接线由运行时契约确定性派生；一张页面、少写胶水代码，复杂区块用 component/slot 接进来。",
      "route": "/ai-gallery/composition",
      "code": "// 多个片段装成一页（useComposition）\nconst { resolution } = useComposition({\n  name: 'OrderWorkbench',\n  nodes: [\n    { id: 'filter', scene: 'form', intent: { fields: [{ prop: 'keyword', label: '关键字', formtype: 'Input' }] } },\n    { id: 'orders', scene: 'table', intent: { fields: [{ prop: 'no', label: '订单号', formtype: 'Input' }] } },\n    { id: 'edit', scene: 'dialog', intent: { fields: [{ prop: 'no', label: '订单号', formtype: 'Input' }] } },\n  ],\n})\n// 行按钮 key=edit 自动打开 edit 弹窗；查询/重置/弹窗成功按契约自动接表\n",
      "titleEn": "④ Free composition (useComposition)",
      "painEn": "A query form, a list and an edit dialog must live in one page with refresh / dialog / row-action wiring — 50–125 lines of glue by hand.",
      "winEn": "useComposition assembles fragments and derives wiring from the runtime contract deterministically; complex blocks plug in as component/slot nodes."
    }
  ]
}
