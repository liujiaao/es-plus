---
title: '实战配方'
route: '/guide/recipes'
canonical: 'https://main.esplus-ai.com/guide/recipes/'
source: 'es-plus-docs/src/docs/recipes.md'
type: 'guide'
---
# 实战配方（Recipes）

十个可以直接抄的配方：每个都给出**什么时候用**、**最小可用配置**、**常见错误**、**上线前要改什么**。
配方里的配置都是 `StructuredCrudConfig`（或组合/补丁 API）的真实形状 —— 可直接喂
`generateFromConfig` / `generate_scene`，也可作为 `es-plus patch` 的基底。

> 概念分层：`必需` = 第一天就会用；`进阶` = 有权限/审批/多弹窗时用；`逃生舱` = 生成器不覆盖的部分，
> 明确交回宿主手写（组件节点、render/formatter 源码串）。

---

## 1. 标准 CRUD（列表 + 查询 + 新增/编辑/删除）〔必需〕

**什么时候用**：90% 的中后台列表页 —— 查询表单、表格、新增/编辑弹窗、删除确认。

```json
{
  "name": "OrderManage",
  "apiUrl": "/api/orders",
  "fields": [
    { "prop": "no", "label": "订单号", "formtype": "Input", "inQuery": true, "inTable": true, "inForm": true },
    { "prop": "amount", "label": "金额", "formtype": "InputNumber", "inQuery": false, "inTable": true, "inForm": true },
    { "prop": "status", "label": "状态", "formtype": "Select", "inQuery": true, "inTable": true, "inForm": true }
  ],
  "actions": ["add", "edit", "delete"],
  "toolbarBtns": [{ "name": "新增", "key": "add", "type": "primary", "dialogKey": "add" }],
  "operationColumn": { "label": "操作", "btns": [{ "name": "编辑", "key": "edit", "dialogKey": "edit" }, { "name": "删除", "key": "delete" }] },
  "dialogs": {
    "add": { "title": "新增订单", "formItems": [{ "prop": "no", "label": "订单号", "formtype": "Input" }] },
    "edit": { "title": "编辑订单", "formItems": [{ "prop": "no", "label": "订单号", "formtype": "Input" }] }
  },
  "actionsDetail": {
    "add": { "request": { "method": "POST", "url": "/api/orders", "body": "form", "onSuccess": "refresh" } },
    "edit": { "request": { "method": "PUT", "url": "/api/orders/:id", "body": "form", "onSuccess": "refresh" } },
    "delete": { "request": { "method": "DELETE", "url": "/api/orders/:id", "onSuccess": "refresh" } }
  }
}
```

**常见错误**
- 只写 `fields` 不写 `dialogs` / `operationColumn`：按钮没有弹窗可开，页面点「编辑」没反应。
- 用 `type: "add"` 之类旧 `actions` 约定；新契约用 `toolbarBtns` / `operationColumn` + `dialogs`。
- `apiUrl` 写成完整域名或漏掉 `/api` 前缀 —— 生成物直接拼 URL，约定是相对基础地址。

**上线前要改什么**
- 把 `apiUrl` 与 `actionsDetail[*].request.url` 换成真实接口；`:id` 由 `rowkey`（默认 `id`）填充。
- 给写请求补 `permissions` 或按钮级 `permissionValue`；删除按钮加 `confirm`。
- 用 `defineCrudService` 接真实 `httpRequest`（见配方 10）。

---

## 2. 只读报表（无写操作）〔必需〕

**什么时候用**：纯查询/分析页 —— 只读、没有新增/编辑/删除。

```json
{
  "name": "SalesReport",
  "apiUrl": "/api/reports/sales",
  "fields": [
    { "prop": "region", "label": "大区", "formtype": "Select", "inQuery": true, "inTable": true, "inForm": false },
    { "prop": "amount", "label": "销售额", "formtype": "InputNumber", "inQuery": false, "inTable": true, "inForm": false }
  ],
  "actions": ["export"],
  "toolbarBtns": [{ "name": "导出", "key": "export", "actionType": "export" }]
}
```

**常见错误**
- 只读页写 `actions: []` 或省略 `actions` → schema 不通过（`actions` 必须是非空数组）；纯只读用 `["export"]`（或 `["view"]` + 查看弹窗），不要保留 add/edit/delete。
- 保留 `actions: ["add","edit","delete"]` 却删掉 `dialogs` → 工具栏出现按钮但无弹窗。
- `inQuery: false` 又依赖查询表单的字段做筛选 —— 查询面只渲染 `inQuery: true` 的字段。
- 金额/日期用 `Input` 展示，失去数值/日期格式与范围筛选。

**上线前要改什么**
- `amount` 视需要加 `width`/`align`/`formatter`（`formatter` 属逃生舱，仅 SFC 模式内联；schema 模式会降级并告警）。
- 大列表加分页 `pagination: { pageSize: 20, pageSizes: [10,20,50,100] }`。
- 报表接口若慢，确认 `tableOptions` 的加载/骨架配置与宿主 loading 文案。

---

## 3. 自定义动作（审批/关闭/导出）〔进阶〕

**什么时候用**：非 CRUD 的写动作，例如「审批通过」「关闭工单」「导出」。

```json
{
  "name": "TicketManage",
  "apiUrl": "/api/tickets",
  "fields": [{ "prop": "title", "label": "标题", "formtype": "Input" }],
  "actions": ["edit"],
  "operationColumn": {
    "label": "操作",
    "btns": [
      { "name": "编辑", "key": "edit", "dialogKey": "edit" },
      { "name": "关闭", "key": "close", "confirm": "确认关闭该工单？" }
    ]
  },
  "dialogs": { "edit": { "title": "编辑工单", "formItems": [{ "prop": "title", "label": "标题", "formtype": "Input" }] } },
  "actionsDetail": {
    "edit": { "request": { "method": "PUT", "url": "/api/tickets/:id", "body": "form", "onSuccess": "refresh" } },
    "close": { "request": { "method": "POST", "url": "/api/tickets/:id/close", "body": "row", "onSuccess": "refresh" } }
  }
}
```

**常见错误**
- 只加按钮不写 `actionsDetail` → 点击只发事件/无请求；自定义动作必须声明 `request`。
- `body: "row"` 与 `body: "form"` 选错：行内动作传当前行用 `"row"`；弹窗提交用 `"form"`。
- `onSuccess` 留空期望默认刷新：写请求请显式写 `refresh` / `reload` / `patch-row` / `none`。

**上线前要改什么**
- 动作权限：按钮 `permissionValue` 或 `permissions` 映射；后端也要鉴权，不靠前端隐藏。
- 失败提示与重试：`defineCrudService` 的 `onError` 三通道（transport / 非 2xx / 业务码）。
- 确认文案与危险操作样式（`type: "danger"`）。

---

## 4. 多弹窗（每个弹窗独立字段/标题/宽度）〔进阶〕

**什么时候用**：新增、编辑、查看、审批各自字段不同，或弹窗标题/宽度要单独控制。

```json
{
  "name": "ContractManage",
  "apiUrl": "/api/contracts",
  "fields": [
    { "prop": "title", "label": "合同名", "formtype": "Input" },
    { "prop": "amount", "label": "金额", "formtype": "InputNumber" },
    { "prop": "remark", "label": "备注", "formtype": "Input" }
  ],
  "actions": ["add", "edit", "view"],
  "toolbarBtns": [{ "name": "新增", "key": "add", "dialogKey": "add", "type": "primary" }],
  "operationColumn": {
    "label": "操作",
    "btns": [
      { "name": "查看", "key": "view", "dialogKey": "view" },
      { "name": "编辑", "key": "edit", "dialogKey": "edit" }
    ]
  },
  "dialogs": {
    "add": { "title": "新增合同", "width": "640px", "formItems": [{ "prop": "title", "label": "合同名", "formtype": "Input" }] },
    "edit": { "title": "编辑合同", "width": "640px", "formItems": [{ "prop": "title", "label": "合同名", "formtype": "Input" }, { "prop": "amount", "label": "金额", "formtype": "InputNumber" }] },
    "view": { "title": "合同详情", "width": "520px", "formItems": [{ "prop": "title", "label": "合同名", "formtype": "Input" }, { "prop": "amount", "label": "金额", "formtype": "InputNumber" }, { "prop": "remark", "label": "备注", "formtype": "Input" }] }
  }
}
```

**常见错误**
- 用旧 `dialogFormItems` 给所有弹窗共用字段 —— 旧模式会进 `irLosses`，且多弹窗字段无法分化。
- 弹窗 key 与 `operationColumn.btns[].dialogKey` 拼写不一致 → 点按钮无弹窗。
- 忘记 `view` 弹窗默认只读：需按生成器约定给只读字段/禁用态，或宿主自定义。

**上线前要改什么**
- 每个弹窗的 `formItems` 与接口字段核对（尤其 `edit` 是否要带 `id`）。
- 只读查看弹窗的字段宽度/禁用态与文案（`title`、`width`、`fullscreen`）。
- `width` 不要写死像素影响移动端：小屏仍会按弹窗组件的响应式处理。

---

## 5. 主从表 / 组合页（table + form + dialog）〔进阶〕

**什么时候用**：一张页面要放多个独立片段（查询表单 + 列表 + 编辑弹窗），或需要自定义布局/接线。

```ts
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'

// 片段组件由模板 ref 交给运行时：useComposition 收 artifact + ref（scene/intent 是生成器的入参）
const filterRef = ref(null)
const ordersRef = ref(null)
const editRef = ref(null)

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit'] },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑订单' },
  },
  // 页面事件（submit → save 等）必须由宿主接收；缺 emit 会 setup 期报错
  emit: (event, payload) => console.log(event, payload),
})
// 模板：<EsForm ref="filterRef" /> <EsTable ref="ordersRef" @row-action="page.rowActionHandlers.orders" /> <EsDialog ref="editRef" />
// 行按钮 key=edit → 自动打开 edit 弹窗；查询/重置/弹窗成功按运行时契约接表
```

**常见错误**
- 把整页 CRUD 硬拆成手工 `generate_table` + `generate_form` + 手写 `useComposition` —— 标准 CRUD 直接用
  `generate_scene(scene:'crud')`；只有多区块/自定义布局才用组合。
- 节点 `id` 与行按钮 `key` 对不上 → 默认接线不会把按钮接到弹窗；显式 `wires` 才可覆盖。
- 多表没有 `role: 'master'` → 数据通道升级为页面事件（不猜主表）；需要派生接线时声明 master。

**上线前要改什么**
- 检查 `debug.resolution.defaultTableId` / `debug.wiring` 与预期一致（`useComposition({ debug: true })` 才返回 `debug` 三视图）。
- 弹窗成功后刷新哪张表、行操作参数（`to.model`）按真实接口调整。
- `behavior: 'ui-only'` 时宿主自行发请求：确认 query/submit/reset 的事件处理都接上了。

---

## 6. 手写组件嵌入组合页（component；slot/layout 在生成侧）〔逃生舱〕

**什么时候用**：图表、富文本、自定义工具栏等生成器不覆盖的区块，和片段拼在同一页。

```ts
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'

const filterRef = ref(null)
const chartRef = ref(null)

const page = useComposition({
  nodes: {
    filters: { artifact: 'form', ref: filterRef },
    // 手写组件：artifact:'component' + ref + manifest（模板里绑 page.componentHandlers.chart）
    chart: {
      artifact: 'component',
      ref: chartRef,
      manifest: { exposes: ['refresh'], emits: ['point-click'] },
    },
  },
  emit: (event, payload) => console.log(event, payload),
})
// 模板：<HostChart ref="chartRef" @point-click="page.componentHandlers.chart['point-click']" />
// 生成侧（generate_composition / composition@4）才用 kind:'component'|'slot' + importFrom + layout；
// 不要把生成器节点形状直接传给 useComposition。
```

**常见错误**
- 把生成侧的 `kind:'component'|'slot'` / `importFrom` / `layout` 直接传给 `useComposition` → 运行时只认
  `{ artifact:'component', ref, manifest }`（手写页）；生成侧节点请交给 `generate_composition`。
- `manifest.exposes` / `emits` 与实际组件不符 → 接线调不到方法、事件不会上抛。
- 生成侧 `importFrom` 写成 URL / 盘符 / `..` 会被拒绝（只接受 `@/...` 或 `./...`）；`slot` 节点不生成逻辑，
  需在生成页/宿主提供插槽内容。

**上线前要改什么**
- 确认 `HostChart` 的 `ref` 暴露方法与 `emits` 名称（`defineExpose` / `defineEmits`），模板 ref 已绑。
- 组件 emits 没有 wire 时升级为页面事件 `<node>:<emit>`，宿主记得监听；生成侧条件接线用 `wire.guard`（JSONLogic 子集）。
- 生成侧布局 `regions[].children` 每个节点必须出现一次；`@slot` 最多一次。

---

## 7. 宿主保留区 + 重生成（handoff@1）〔进阶〕

**什么时候用**：生成页里要有一块宿主自己维护的区域（如自定义工具栏），重生成时不被覆盖。

```ts
import { emitSceneArtifact } from '@es-plus/shared'

// intent：CrudIntent（同 generate_scene 的 intent / surfaces 意图表）
// ① 生成带 host 区（toolbar）的页面：files 里的 Page.vue 带 // __esPlusHandoff
const first = emitSceneArtifact({ scene: 'crud', intent, handoff: true })
// ② 以 base 重生成：host 区逐字节保留、managed 区重新生成（base = 上一次认可的整页源码）
const pageSource = first.envelope?.files.find((f) => f.path === 'Page.vue')?.code ?? ''
const next = emitSceneArtifact({ scene: 'crud', intent, handoff: { enabled: true, base: pageSource } })
// MCP 侧等价调用：generate_scene({ scene: 'crud', intent, handoff: true }) / { ..., base: pageSource }
```

**常见错误**
- 手改 **managed** 区后拿旧 `base` 重生成 → `region-modified`（这是防覆盖，不是 bug）。
- 手改 **host** 区内容后不更新 `base` 文件 → 宿主区被旧 `base` 覆盖回去；改完要重新保存为 base。
- 用 `esplus_eject` 接管整页后仍期望重生成覆盖 → 会返回 `ejected` 冲突，需先解除接管。

**上线前要改什么**
- 把 `// __esPlusHandoff` 元数据与 host 区标记保留在文件里（勿手删）；`esplus_claim` 认领的区要在部署前核对。
- 确认宿主的 `base` 取自「最后一次认可」的页面源码（含 host 编辑）。
- 重生成流程接入 `patch@1` 时，先 `stale-base` 校验再落盘。

---

## 8. 增量修改（patch@1 + 稳定字段 `$id`）〔进阶〕

**什么时候用**：在已有 config 上改一列/加一个动作，且想区分「重命名」与「增删」。

```ts
import { applyConfigPatch } from '@es-plus/shared'

// currentConfig = 上一轮生成的 StructuredCrudConfig；lastNextHash = 上次结果里的 nextHash
const res = applyConfigPatch(currentConfig, [
  { op: 'replace', path: '/config/fields/0/prop', value: 'orderNo' },
  { op: 'add', path: '/config/fields/-', value: { $id: 'f-remark', prop: 'remark', label: '备注', formtype: 'Input' } },
], { baseHash: lastNextHash })

if (res.status === 'applied') lastNextHash = res.nextHash
// res.fieldDiff.renamed：同 $id 的 prop 变化；无 $id 时仍是 remove + add
```

**常见错误**
- 不传 `baseHash` 直接覆盖 → 并发修改丢失；`baseHash` 不匹配会 `stale-base` 且不返回新 config。
- 同一 `$id` 用在两个不同 `prop` 上 → 歧义、不附加；rename 时 `fields` 与弹窗 `formItems` 要同步改。
- 把 `$id` 当成渲染键写进 `pageSchema` —— 它只进 `CrudPageIR` / `fieldDiff`，不渲染。

**上线前要改什么**
- 给需要稳定追踪的字段补 `$id`（尤其跨 patch 版本重命名的字段）。
- 消费方检查 `fieldDiff.renamed` 而不是 `added/removed` 来触发迁移。
- 重跑 `check:patch-roundtrip` / `check:artifact-ref`，确认 golden 往返与出处一致。

---

## 9. 权限与 i18n〔进阶〕

**什么时候用**：按钮/字段需要按权限码或权限集合显隐；界面需要中英切换。

```json
{
  "name": "EmployeeManage",
  "apiUrl": "/api/employees",
  "fields": [
    { "prop": "name", "label": "姓名", "formtype": "Input", "permissionValue": "employee:view" },
    { "prop": "salary", "label": "薪资", "formtype": "InputNumber", "inTable": true, "inForm": false }
  ],
  "actions": ["edit"],
  "operationColumn": {
    "label": "操作",
    "btns": [
      { "name": "编辑", "key": "edit", "permissionValue": "employee:edit", "dialogKey": "edit" }
    ]
  },
  "dialogs": { "edit": { "title": "编辑员工", "formItems": [{ "prop": "name", "label": "姓名", "formtype": "Input", "permissionValue": "employee:edit" }] } }
}
```

**常见错误**
- 把权限码写进 `label` 或注释而不是 `permissionValue` / `permissions`；运行时不会隐藏。
- 只在前端隐藏按钮，后端没鉴权；危险动作必须服务端校验。
- `labelKey` 与全局 `t()` 不匹配：`labelKey` 优先于 `label`；没有 i18n 时不要写 `labelKey`。

**上线前要改什么**
- 核对权限码与后端一致；`permissions` 映射（action → 权限码）与按钮 `permissionValue` 不要双写冲突。
- i18n 文案与 `labelKey` 对照；切换语言后请求 method/url 不应变化（生成器已保证，验收时抽查）。
- 字段级可见性（`permissionValue`）与 `isHidden` 条件显隐分清：权限是 RBAC，条件是业务状态。

---

## 10. 接真实后端（`defineCrudService` + 错误三通道）〔必需〕

**什么时候用**：把生成页从「能跑」接到真实接口 —— 用一份 `transport` + 响应映射 + `onError` 声明，产出
`httpRequest` / `apiParams` / `configTableOut` 三件套（并统一错误三通道），不再在各页手拼 `formParams`。

```ts
import { ElMessage } from 'element-plus'
import { defineCrudService } from '@es-plus/vue3'

const service = defineCrudService({
  baseUrl: import.meta.env.VITE_API ?? '/api',
  resource: '/orders', // list/create = /orders；update/remove = /orders/:id
  rowkey: 'id',
  response: { total: 'total', tableData: 'list', pageSize: 'pageSize', current: 'pageIndex' },
  // transport 只收规范化请求：列表的查询/分页/排序已归并进 query；写请求 body 在 data
  transport: async ({ url, method, query, data }) => {
    const qs = query && Object.keys(query).length ? `?${new URLSearchParams(query as any)}` : ''
    const res = await fetch(`${url}${qs}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data),
    })
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status })
    return res.json()
  },
  // 三类失败（transport / http / business）统一归一为 CrudServiceError；提示/上报只写这一处
  onError: (err) => {
    if (err.kind === 'transport') ElMessage.error('网络异常，请重试')
    else if (err.kind === 'http') ElMessage.error(`请求失败（${err.status}）`)
    else ElMessage.error(err.message || '操作失败')
  },
})
// 全局：app.use(ESPlus, { httpRequest: service.httpRequest })
// 表格：tableOptions: { ...service.tableOptions }（apiParams + configTableOut）；IR：service.requestSpec('list' / 'add' / ...)
```

**常见错误**
- 把旧三件套 `httpRequest` / `apiParams` / `configTableOut` 直接传给 `defineCrudService` → 缺 `transport` 报错；
  它**吃** `transport` + 响应映射 `response`，**产出**那三件套（`service.httpRequest` / `tableOptions` / `requestSpec`）。
- 在业务代码里手拼 `formParams` / `pageIndex` / `pageSize`，绕开 `defineCrudService` 的统一口径。
- 响应映射写成点号路径（按字段名递归查找，不支持 `a.b`）；先确认真实响应结构再填 `response`。
- 业务失败码当成功处理：`onError` 收到的 `CrudServiceError.kind` 区分 transport / http / business（带 `status` / `code`）。

**上线前要改什么**
- `baseUrl` / `resource` / `response` 按真实接口核对；鉴权头在 `transport` 统一加（如 `Authorization`）。
- 把产出物接到页面：`app.use(ESPlus, { httpRequest: service.httpRequest })`、`tableOptions: { ...service.tableOptions }`、
  `:ir` 的 `data.write` 用 `service.requestSpec(...)`。
- 错误文案与 traceId（若有）带上；重试放在 `transport` 层，不要在按钮里递归调用。
- 冒烟：查询、新增、编辑、删除各一次，确认表格刷新策略（`refresh` / `reload` / `patch-row`）符合预期。
