// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。
// 源：docs/product/quickstart-cases.json
export default {
  "hero": {
    "title": "三个案例看懂「配置驱动」",
    "lead": "三个案例看懂 es-plus 的「配置驱动」——<strong>一行配置一个字段、列配置 + 操作列、函数式弹窗</strong>。",
    "sub": "每个案例读完约 30 秒，完整实现见下方链接。",
    "titleEn": "Three examples that show what \"config-driven\" means",
    "leadEn": "Three examples to see what <strong>config-driven</strong> means in es-plus: <strong>one line of config per field, column config + action column, function-style dialogs</strong>.",
    "subEn": "Each example takes about 30 seconds; full implementations are linked below."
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
    }
  ]
}
