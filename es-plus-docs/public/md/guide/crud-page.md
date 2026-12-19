---
title: '整页 CRUD（EsCrudPage）'
route: '/guide/crud-page'
canonical: 'https://main.esplus-ai.com/guide/crud-page/'
source: 'es-plus-docs/src/docs/crud-page.md'
type: 'guide'
---
# EsCrudPage 一站式 CRUD 页面

`EsCrudPage` 是基于 EsTable + EsForm + useDialog 封装的高级组件，通过一份 JSON Schema 即可生成完整的查询表单 + 数据表格 + 多弹窗交互页面。

## 核心特性

- **Schema 驱动** — 一份 JSON 定义整页功能（查询、表格、弹窗）
- **多弹窗架构** — 支持多个独立弹窗，按钮通过 `dialogKey` 声明式绑定
- **灵活按钮配置** — 工具栏和操作列按钮完全自定义
- **自定义弹窗内容** — 支持表单模式和自定义 render 模式
- **向后兼容** — 旧版 `actions` + `dialogFormItems` 配置仍可使用

---

## `:ir` 模式：一份 `CrudPageIR` 同时表达渲染与请求（P1-1）

`:schema` 只描述**怎么渲染**；增删改发什么请求由宿主 wrapper 的 `@btn-click` / `@delete` 处理。
`:ir` 把请求也收进同一份 JSON（`data: { list, write }`），由运行时自动执行 —— 与手写 schema 共用
**同一条渲染路径**，不是第二套模板：

```vue
<template>
  <es-crud-page :ir="ir" :http-request="httpRequest" />
</template>

<script setup lang="ts">
import { httpRequest } from '@es-plus/vue3'
import type { CrudPageIR } from '@es-plus/core'

const ir: CrudPageIR = {
  contract: 'es-plus.crud@4',
  data: {
    list: { method: 'GET', url: '/api/users' },
    write: {
      add: { method: 'POST', url: '/api/users', body: 'form', onSuccess: 'refresh' },
      edit: { method: 'PUT', url: '/api/users/:id', body: 'form', onSuccess: 'refresh' },
      delete: { method: 'DELETE', url: '/api/users/:id', body: 'row', onSuccess: 'reload' },
    },
  },
  fields: [
    { prop: 'keyword', label: '关键词', inQuery: true, inTable: false, inForm: false },
    { prop: 'name', label: '姓名', inQuery: true, inTable: true, inForm: true, required: true },
    { prop: 'status', label: '状态', formtype: 'Select', inQuery: true, inTable: true, inForm: true,
      dataOptions: [{ label: '启用', value: 'active' }, { label: '停用', value: 'disabled' }] },
    { prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false, width: 60 },
  ],
  buttons: {
    toolbar: [{ key: 'add', name: '新增', type: 'primary', dialogKey: 'add' }],
    row: [{ key: 'edit', name: '编辑', dialogKey: 'edit' }, { key: 'delete', name: '删除', confirm: '确认删除？' }],
    operationColumn: { label: '操作', width: 160 },
  },
  dialogs: {
    add: { title: '新增用户', width: 520, buttons: [{ name: '取消', action: 'cancel' }, { name: '保存', type: 'primary', action: 'confirm' }] },
    edit: { title: '编辑用户', width: 520, buttons: [{ name: '取消', action: 'cancel' }, { name: '保存', type: 'primary', action: 'confirm' }] },
  },
}
</script>
```

<demo name="crud-ir-mode" />

- **字段三面投影**：`inQuery`（查询表单）/ `inTable`（表格列）/ `inForm`（弹窗表单，可被所有弹窗继承；
  弹窗也可用 `dialogs[k].fields` 各自声明，二选一）。
- **写请求自动执行**：弹窗确认 → `data.write[弹窗 key]`（`body:'form'`）；无 `dialogKey` 的行/工具栏按钮 →
  `data.write[按钮 key]`（行按钮 `body:'row'`，工具栏 `body:'form'` 为查询模型）。`:url` 里的 `:id`
  从行/表单取值（取不到直接报错，不会发出带字面量 `:id` 的请求）。
- **`onSuccess`**：`refresh`（缺省，保留条件重取当前页）/ `reload`（回第 1 页）/ `patch-row`（不重取，
  把表单或返回对象合并进当前行）/ `none`。
- **失败不静默**：请求失败时弹窗保持打开并提示错误；行/工具栏按钮失败走错误提示，不产生 unhandled rejection。
- **接线与 `:schema` 同源**：IR 先经 `toCrudPageSchema` 投影成 `CrudPageSchema`（与生成器同一套默认栅格 /
  `attrs.clearable` / `required` 规则 / `dataOptions` 列投影 / `tableOptions` 默认值），再走同一渲染路径；
  投影损失（如 `render` / `formatter` / 自定义按钮 click 等逃生舱）由 `fromCrudPageSchema` 逐条记入 `losses`。
- **与 `:schema` 二选一**：同时传或都不传会在渲染期抛错（不静默挑一个）。
- `CrudPageIR` 从 `@es-plus/core` 导入（渲染器包不重复导出该类型）；`schema` 与 `ir` 的类型见
  `CrudPageProps`。`bindCrudIrSchema` / `runCrudIrWrite` / `toCrudPageSchema` / `fromCrudPageSchema` /
  `resolveCrudRequest` 均从 `@es-plus/core` 导出，宿主可自行复用同一套装配。
- **从上一轮生成物得到 IR（P1-1d）**：`read_page({ code, ir: true })` 在回读出处的同时返回
  `CrudPageIR`（`es-plus.crud@4`，与 `crudIrFromConfig(config).ir` / `generateFromConfig(config,{mode:'schema'}).ir`
  同一份；含 `data.list`/`data.write`/`fields`/`buttons`/`dialogs` 与 `losses`）。默认（不传 `ir`）输出不变；
  组合页没有单页 CRUD IR（会明确说明，请用 `compositionPlan` 重放）。

### 生成器直接产出 IR（P1-1c）

- `generateFromConfig({ ...config, mode: 'schema' })` 的返回在 schema 模式附带 `ir` 与 `irLosses`：IR 由**同一次**
  生成的 `pageSchema` 读回，写请求按 wrapper 约定构造；`mode:'sfc'` 不附带（SFC 的模板不是数据）。
- 只要 IR：`import { crudIrFromConfig } from '@es-plus/shared'` → `{ ir, host, losses, warnings }`
  （与 `generateFromConfig` 的 `ir` 同一份；`host` 是列表/写请求规格）。
- **写请求约定与生成的 wrapper 对齐**：`add` → `POST apiUrl`（`body:'form'`）；其余非 `view` 弹窗 →
  `PUT apiUrl/:rowkey`（`body:'form'`）；`delete` → `DELETE apiUrl/:rowkey`（无 body）；`view` 与
  `hasCustomRender` 弹窗不发写请求；行/工具栏的其它按钮不产生请求（wrapper 的 `handleBtnClick` 只处理
  export/import）。
- **覆盖范围**：多弹窗模式与默认 CRUD。旧版 `dialogFormItems` 模式不保证 `:ir` 等价 —— `irLosses` 会点名
  `dialogFormItems`（IR 不承载旧版弹窗字段），需要 `:ir` 等价时请迁移到 `dialogs`。
- **生成物 wrapper 的两处修复（P1-1c）**：
  - `@dialog-open` 捕获打开弹窗时的行；`edit` 弹窗表单不含 rowkey 字段时，PUT URL 的 rowkey 从该行回落
    （此前生成物会 `PUT /api/users/undefined`）；
  - 宿主监听 `btn-click` / `dialog-confirm` 时组件不再自行 `refresh()`（此前 wrapper 写后会刷两次列表；
    现在生成物与 `:ir` 的列表请求次数逐项一致）。
- **e2e 等价**：`packages/vue3/__tests__/actions-detail-parity.spec.ts` —— 同一内存后端走审批（自定义 approve，
  body 映射）→ 编辑（`:id` 由打开行回落）→ 新增 → 删除（`onSuccess:'none'`）；wrapper 与 `:ir` 的写请求逐条、
  列表次数轨迹 `[1,2,3,4,4]`、最终数据与页面文本逐项相等。
- **对账**：`check:render-plan` 增加 **IR 路由表**（`IR_ROUTES`，键集必须与顶层配置键一致，漏登记即红）；
  每个非 meta 键在 `ir` / `loss` / `warning` 里必须有登记的证据 token，且 `ir` 路由的 token 必须同时出现在
  同一次生成的 `pageSchema` 里（IR × schema 同源）。e2e 等价见
  `packages/vue3/__tests__/ir-vs-schema-parity.spec.ts`：同一内存后端下走完查询→新增→编辑→删除，
  列/按钮/弹窗标题、写请求逐条（method/url/data）、列表次数轨迹与最终数据逐项一致。

---

### 声明式写请求：`actionsDetail`（P1-2b 契约 + P1-2c 生成物接线）

把「写」从 key/title 约定变成数据：`actionsDetail` 按动作 key（`add` / `edit` / `delete` / 自定义 `approve`…）
声明 `RequestSpec`；同一份 request 既进 `CrudPageIR.data.write`，也用于生成器的显式请求表。

```ts
const config = {
  // ...
  actionsDetail: {
    add: { request: { method: 'POST', url: '/api/orders' } },
    edit: { request: { method: 'PUT', url: '/api/orders/:id', body: 'form', onSuccess: 'reload' } },
    approve: {
      request: { method: 'POST', url: '/api/orders/:id/approve', body: { id: 'row.id', note: 'form.note' } },
    },
    delete: { request: { method: 'DELETE', url: '/api/orders/:id' } },
  },
}
// 或与 defineCrudService 同源：actionsDetail: { approve: { request: service.requestSpec('approve', { onSuccess: 'reload' }) } }
```

- **RequestSpec**（与 `CrudPageIR` / `defineCrudService.requestSpec` 同形）：`method`（GET/POST/PUT/PATCH/DELETE）、
  `url`（可带 `:param`，从行或表单字段解析）、`body`（`'form'` / `'row'` / `{ 字段: 'row.x' | 'form.x' }`；缺省 = 不发送请求体）、
  `onSuccess`（`'refresh'` 缺省 / `'reload'` / `'patch-row'` / `'none'`）。
- **覆盖范围（P1-2b 契约 + P1-2c 生成物）**：同一份 request 驱动三处 —— ① **IR 写请求面**
  （`crudIrFromConfig` / `generateFromConfig(mode:'schema').ir.data.write`，含自定义 `approve`）；
  ② **schema wrapper** 的显式 `ACTION_REQUESTS` 表 + 通用 `runAction`（`@dialog-confirm` / `@delete` /
  自定义 `btn-click`）；③ **SFC** 的显式 `ACTION_REQUESTS` 表 + `runAction`（`DIALOG_ACTION_KEYS` 把弹窗标题
  映射到动作 key；自定义动作暴露 `handleAction`）。生成物里**不再有** `key === 'add' ? 'POST' : 'PUT'` 与
  `title === '新增' ? 'POST' : 'PUT'` 约定分支；`i18n` 开/关不改 method/url（请求表逐字节相同）。
- **自定义动作（`approve`）**：schema 模式在 `toolbarBtns` / `operationColumn.btns` 声明 `key: 'approve'`
  （行按钮 payload = 行；工具栏 payload = 查询模型；`:param` 从 row 优先、form 回落解析）；SFC 模式不自动造按钮，
  经 `defineExpose` / `setup` 返回值暴露的 `handleAction(key, row?, form?)` 调用（生成时显式告警）；
  IR 模式经按钮 click → `data.write`。未在按钮面出现的自定义动作会被告警「不会自动触发」。
- **`onSuccess`（生成物与 IR 同语义）**：`refresh`（缺省，保留页码） / `reload`（回第 1 页） /
  `patch-row`（就地合并、不重取） / `none`（不动表格）。生成物 `runAction` 与 `:ir` 的 `runCrudIrWrite` 对齐：
  URL `:param` 从 row 优先、form 回落；`body` 支持 `'form'` / `'row'` / 字段映射（缺值报错）；失败提示并保持弹窗打开。
- **旧约定保留（deprecated 回退）**：未声明 `actionsDetail` 的配置静默沿用旧约定（add → POST apiUrl；其它弹窗 →
  PUT apiUrl/:rowkey；delete → DELETE apiUrl/:rowkey）；**一旦声明了 `actionsDetail`**，缺失的 key 回退旧约定并给出
  `deprecated` 告警，建议显式声明 `request`。
- **按钮级字段（P1-2d）**：`confirm` / `permissionValue` 已接线 ——
  - **显式按钮面**（`toolbarBtns` / `tableBtns` / `operationColumn.btns`）：按动作 key（`key`/`dialogKey`/`actionType`/`name`）
    匹配的按钮自动合并；**按钮自带值优先**（不一致时告警，不覆盖）；
  - **SFC 派生按钮**：`add`/`export`/`import`（queryBtns）与 `view`/`edit`/`delete`（行按钮）直接消费；`delete.confirm`
    为字符串时改确认文案、为 `false` 时跳过确认；
  - **schema/IR 派生按钮**（没有显式按钮）暂不接线：生成时明确告警「需在 toolbarBtns / tableBtns / operationColumn.btns
    显式声明 key」，不静默；
  - **`visibleWhen`（P1-2d-2b）**：行按钮 JSONLogic 条件显隐（真值 = 可见；模型 `{ ...row, row }`，与 `isHidden` 同一套算子）；
    只接受**单个** JSONLogic 表达式对象（数组 / 旧 `{field,op,value}` 不接线并告警）；显式 `operationColumn.btns` 行按钮直接合并
    （按钮自带值优先），SFC 模式 `view`/`edit`/`delete` 派生行按钮直接消费；schema/IR 派生行按钮与工具栏动作（`add`/`export`/`import`）
    需显式行按钮或另用按钮层能力（告警不静默）。
- `view` / `export` / `import` 的 `request` 不生成写请求（告警）；`onSuccess:'patch-row'` 在生成物
  `runAction` 与 `:ir` 均就地合并（不重取）。
- 入口校验：非法 `method` / `body` 映射（必须是单层 `row.<字段>` / `form.<字段>`）/ `onSuccess` 被 Zod 拒绝；
  `planActionRequests(config)`（`@es-plus/shared` 导出）给出规范化后的 `entries` / `warnings` / `customKeys`，
  生成器与 IR 写请求面共用这一份解析（`@es-plus/shared`）。

---

### 托管分区：`handoff@1`（P1-3a 契约 + P1-3b MCP 接线）

生成页落盘后宿主一定会手改。`handoff@1` 把页面分成 **managed 区**（生成器拥有，重生成整体重写）与
**host 区**（宿主拥有，重生成逐字节保留）；两者都写在页面自己身上，不另发文件：

- **host 区标记**（HTML 注释对，默认一块 `toolbar`）：
  `<!-- <es-plus:region id="toolbar" kind="host" generator="preserve"> -->` … `<!-- </es-plus:region id="toolbar"> -->`；
  生成器把它插在 schema wrapper 的 `<es-crud-page …>` 开标签之后 / SFC 整页的 `<template>` 之后。其余代码为 managed 区。
- **元数据**：页面 `<script>` 内一行 `// __esPlusHandoff: {…}`（`es-plus.handoff@1`），记录逐文件分区
  （`{id, kind, contentHash}`）、`claimed`、`ejected`；managed 哈希 = 去掉元数据与 region 块后的代码哈希。

```ts
import { generateFromConfig } from '@es-plus/shared'

const first = generateFromConfig(config, { handoff: true }) // 注入 host 区 + 元数据；不传 = 与历史逐字节相同
const next = generateFromConfig(newConfig, {
  handoff: {
    base: [
      { path: 'schema.ts', code: first.code },
      { path: 'Page.vue', code: first.wrapperCode! },
    ],
  },
})
// SFC 模式 base 直接传页面字符串：generateFromConfig(sfcConfig, { handoff: { base: first.code } })
```

- **重生成语义**：managed 区整体重写；base 的 host 区正文**逐字节保留**；无宿主编辑且配置未变 → 与当前产物
  **逐字节相同**；配置变了也能带着宿主区正常重生成。
- **冲突/错误**（`HandoffError`，`code` 机器可读、message 以 `[code]` 开头）：
  - `region-modified`：base 的 managed 区被手改（页面或 `schema.ts`）→ 生成器拒绝覆盖；
  - `ejected`：页面已被 `ejectPage` 接管 → 拒绝覆盖；
  - `region-claimed`：`claimRegion` 声明了 managed 区 → 拒绝覆盖；
  - `no-handoff-meta` / `invalid-base` / `region-not-found`。
- **`claimRegion(code, regionId)`**：认领 host 区（写入 `claimed`，重生成保留）；声明 managed 区 → 后续重生成
  `region-claimed`；未知区 `region-not-found`。
- **`ejectPage(code, files?)`**：宿主接管整页（`ejected: true`，可选 `ejectedFiles`）→ 后续重生成 `ejected`。
- **纯函数导出**：`inspectHandoff` / `extractHostRegions` / `regionFreeCode` / `insertHostRegion` /
  `readHandoffMeta` / `writeHandoffMeta` / `handoffHash` / `HANDOFF_CONTRACT` 等（`@es-plus/shared`）；
  `ArtifactFile.regions` 已预留（不参与旧产物 fingerprint）。
- **MCP 接线（P1-3b）**：`generate_scene({ scene:'crud', handoff:true })` 产出带 host 区/元数据的页面，信封
  `files[].regions` 给出逐文件分区与哈希；`generate_scene({ scene:'crud', base })` 重生成（`base` 为 SFC 页面
  字符串，或 schema 模式 `[{path,code}]`）—— 宿主区逐字节保留、managed 区重写；`region-modified` / `ejected` /
  `region-claimed` 等以 `isError`（文本含错误码）返回、**不产出信封**；非 `crud` 场景传 handoff 也会明确报错。
  配套工具 `esplus_claim({ pageRef, regionId })`（认领 host 区 / 声明 managed 区接管）与
  `esplus_eject({ pageRef, files? })`（接管整页），均接收 `handoff@1` 整页源码并返回更新后的整页源码；
  页面缺 handoff 元数据 → `no-handoff-meta`（不猜测）。

---

## 增量修改：`patch@1`（配置级 JSON-Patch，P2-1 起步）

生成页是确定性的 `config → 代码`：改一列 / 加一个按钮**不必做源码补丁** —— 对 `StructuredCrudConfig` 打 JSON-Patch
子集，再走同一条生成器，产物与手写新 config 逐字节相同（`check:patch-roundtrip` 的 golden 往返守住这一点）。

```ts
import { applyConfigPatch, configHash } from '@es-plus/shared'

const res = applyConfigPatch(currentConfig, [
  { op: 'replace', path: '/config/fields/0/label', value: '订单号' },
  { op: 'add', path: '/config/fields/-', value: { prop: 'remark', label: '备注', formtype: 'Input' } },
], { baseHash: lastHash }) // lastHash = 上次结果里的 nextHash

if (res.status === 'applied') {
  save(res.config)          // 新 config
  lastHash = res.nextHash   // 传给下一次 baseHash
}
```

- **操作**：JSON-Patch 子集 `add` / `remove` / `replace` / `test`；`path` 必须为 `/config/...`
  （不允许替换整个 config；`__proto__` / `constructor` / `prototype` 段拒绝）；`value` 只收纯 JSON 值。
- **乐观并发**：`baseHash` 与当前 config 的 `configHash` 不匹配 → `rejected / stale-base`，不返回 config；
  传上次结果里的 `nextHash` 即可。
- **原子性**：按顺序应用到克隆；任何一步失败 → `rejected`，不返回半截修改。
- **幂等**：应用后与 base 规范形相同 → `no-change`（`nextHash === baseHash`）；同一补丁在已应用过的 config 上
  再来一次也是 `no-change`（补丁用 replace / 同值 add 时）。
- **区域哈希**：`regionHashes` / `changedRegions` 按 config **顶层键**计算 —— 改一列只变 `fields`，改
  `apiUrl` 只变 `apiUrl`；`fieldDiff` 报 `added / removed / changed / renamed`。字段带**同一个 `$id`** 时
  按 `$id` 匹配：prop 变了 → `renamed`（不误报 remove+add）；没有 `$id` 时仍按 `prop` 匹配，rename 只能
  表现为 remove + add（不猜）。
- **`fields[].$id` 出处（P2-1b）**：`config.fields[].$id` / `dialogs[*].formItems[].$id` 是稳定字段 id
  （**只进出处**）：进 `CrudPageIR.fields[].$id` 供 `read_page({ir:true})` 消费，也供 `fieldDiff` 区分
  rename vs 增删；**不渲染**进 `pageSchema` / 生成代码（前门 `surfaces` 形状也不暴露它，prompt 不变）。
  同一 `$id` 被**不同 prop** 使用时视为歧义、不附加；同一字段在 `fields` 与弹窗 `formItems` 复用同一
  `$id`（同 prop）是正常写法 —— rename 时两处要同步改。守卫 `check:artifact-ref`（21 项）钉住出处 /
  渲染隔离 / rename·add·remove / 歧义回退。
- **内容哈希**：`configHash` = SHA-256(canonical JSON)（纯 JS、浏览器/Node 同结果）；`sha256Hex` /
  `stableStringify` 也从 `@es-plus/shared` 导出。
- **已包含**：`applyConfigPatch` / `configHash` / `configRegionHashes` / `CONFIG_PATCH_CONTRACT`（`es-plus.patch@1`）；
  `artifact@3`（SHA-256 指纹 / `regionHashes` / `generator.version` + contract 集合，P2-1b）；
  `fields[].$id` 出处 + `check:artifact-ref`（P2-1b）；`host-protocol@1` + `verify_artifact`（P2-2）。
- **入口**：CLI `es-plus patch <config> --ops <ops.json>`（`--base` / `--out` 只 applied 写 / `--json`）；MCP `patch_config({ config, ops, baseHash? })`（只返回新 config、不写盘；`host.ownership.patch` 指向它）。两者与 `applyConfigPatch` 同源。

---

## 接后端：`defineCrudService`（三件套 + 错误三通道，P1-2）

`httpRequest` / `apiParams` / `configTableOut` 三件套与三类失败（transport 抛错 / HTTP 非 2xx / 业务码非 0）
收敛成**一份声明**。业务代码只写 transport，不再手拼 `formParams` / `pageIndex` / `pageSize`：

```ts
import { defineCrudService } from '@es-plus/vue3'

const service = defineCrudService({
  baseUrl: import.meta.env.VITE_API ?? '/api',
  resource: '/users',                 // list=/users；create=/users；update/remove=/users/:rowkey
  rowkey: 'id',
  response: { total: 'total', tableData: 'list', pageSize: 'pageSize', current: 'pageIndex' },
  // transport 只收规范化请求：列表的查询模型/分页/排序已归并进 query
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
  // 三类失败统一归一为 CrudServiceError（kind: transport | http | business）；提示/上报只写这一处
  onError: (err) => ElMessage.error(err.message),
})

// 全局：app.use(ESPlus, { httpRequest: service.httpRequest })
// 页面 schema：tableOptions: { ...service.tableOptions }（= apiParams + configTableOut）
// 或 <es-crud-page :http-request="service.httpRequest" :schema="schema" />
// :ir 的 data：list: service.requestSpec('list')；write: { add/edit/delete: service.requestSpec(...) }
```

- **transport 契约**：`({ url, method, query?, data?, headers? }) => Promise<data>` —— 与 axios/fetch 一一对应；
  列表的 `{ formParams, pageIndex, pageSize }` 与 wrapper 的 `{ params: {...} }` 两种形状都会被归并成
  `query`（不会把 `formParams` 原样丢给后端）。
- **错误三通道收敛**：transport 抛错（无 status）→ `kind:'transport'`；带 `status` / `response.status` /
  fetch 的 `{ ok:false, status }` → `kind:'http'` + `status`；业务信封 `{ code: 非0 }` 或
  `{ success:false }` → `kind:'business'` + `code`。三者都：调一次 `onError(CrudServiceError)` → 仍 reject，
  继续交给表格既有的 `requestError` + `request-error` + Promise 拒绝展示链（不另造通道）。
- **同源产物**：`apiParams`、`configTableOut`、`tableOptions`、`httpRequest`、`urlOf(action,row)`、
  `requestSpec(action, opts?)`（add/edit/delete/list/自定义端点的 `RequestSpec`，可直接作
  `CrudPageIR.data.list/write`）。`:ir` 示例见 `packages/vue3/__tests__/define-crud-service.spec.ts`。

---

## 基础用法

### 最小配置

```vue
<template>
  <es-crud-page ref="crudRef" :schema="schema" @dialog-confirm="handleConfirm" />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { CrudPageSchema } from '@es-plus/vue3'

const crudRef = ref()

const schema: CrudPageSchema = {
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select',
      dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
  ],
  columns: [
    { prop: 'name', label: '姓名', width: 120 },
    { prop: 'status', label: '状态' },
    { prop: 'createTime', label: '创建时间' }
  ],
  tableOptions: {
    border: true,
    apiParams: { url: '/api/users' }
  },
  // 按钮面与弹窗表显式声明：按钮通过 dialogKey 指向 dialogs 里的键
  toolbarBtns: [
    { name: '新增', type: 'primary', dialogKey: 'add' }
  ],
  operationColumn: {
    label: '操作',
    btns: [
      { name: '编辑', type: 'primary', dialogKey: 'edit' },
      { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除该用户吗？' }
    ]
  },
  dialogs: {
    add: {
      title: '新增用户',
      width: '480px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input',
          formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] } },
        { prop: 'status', label: '状态', formtype: 'Select',
          dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
      ]
    },
    edit: {
      title: '编辑用户',
      width: '480px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input',
          formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] } },
        { prop: 'status', label: '状态', formtype: 'Select',
          dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
      ]
    }
  }
}

// 校验通过后组件发出 dialog-confirm(key, data)：落库后刷新当前页（保留页码）
function handleConfirm(dialogKey: string, data: Record<string, unknown>) {
  console.log(`弹窗 ${dialogKey} 确认:`, data)
  crudRef.value?.refresh?.()
}
</script>
```

> 旧版 `actions` + `dialogFormItems` 的最小写法仍被兼容（见文末「向后兼容」），但**新代码请用上面的
> `toolbarBtns` / `operationColumn` / `dialogs` 显式契约**：按钮到弹窗的绑定、按钮面分工与弹窗表都由你掌控。

### 零后端也能跑（复制即用）

上面的 `apiParams` 指向真实接口，**没有后端时表格是空的** —— 这是新用户最容易卡住的地方。
下面这份是同一页的**自包含版本**：用一个内存数组当数据源，复制进任意 Vue 3 + Element Plus
工程即可看到完整的查询 / 翻页 / 新增 / 编辑 / 删除。

```vue
<template>
  <es-crud-page
    ref="crudRef"
    :schema="schema"
    @dialog-open="handleDialogOpen"
    @dialog-confirm="handleConfirm"
    @delete="handleDelete"
  />
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import type { CrudPageSchema } from '@es-plus/vue3'
import { ElMessage } from 'element-plus'

// 内存数据源：真实项目里把 httpRequest 换成你的接口即可
type Row = { id: number; name: string; status: number; createTime: string }
const db = reactive<Row[]>([
  { id: 1, name: '张三', status: 1, createTime: '2024-01-01' },
  { id: 2, name: '李四', status: 0, createTime: '2024-02-01' }
])
const crudRef = ref()

// 新增/编辑弹窗共用的表单（带必填校验）
const dialogFormItems = [
  { prop: 'name', label: '姓名', formtype: 'Input',
    formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] } },
  { prop: 'status', label: '状态', formtype: 'Select',
    dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
]

const schema: CrudPageSchema = {
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select',
      dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
  ],
  columns: [
    { prop: 'name', label: '姓名' },
    { prop: 'status', label: '状态' },
    { prop: 'createTime', label: '创建时间' }
  ],
  tableOptions: {
    border: true,
    rowkey: 'id',
    // 查询条件在 formParams 里；返回 { data, total }，configTableOut 负责字段映射
    httpRequest: async ({ pageIndex, pageSize, formParams }: any) => {
      const kw = String(formParams?.name ?? '')
      const status = formParams?.status
      const list = db.filter((r) =>
        (!kw || r.name.includes(kw)) && (status === undefined || status === '' || r.status === status)
      )
      const start = (pageIndex - 1) * pageSize
      return { data: list.slice(start, start + pageSize), total: list.length, pageIndex, pageSize }
    },
    configTableOut: { tableData: 'data', total: 'total', current: 'pageIndex', pageSize: 'pageSize' }
  },
  toolbarBtns: [
    { name: '新增', type: 'primary', dialogKey: 'add' }
  ],
  operationColumn: {
    label: '操作',
    btns: [
      { name: '编辑', type: 'primary', dialogKey: 'edit' },
      { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除该员工吗？' }
    ]
  },
  dialogs: {
    add: { title: '新增员工', width: '460px', formItems: dialogFormItems },
    edit: { title: '编辑员工', width: '460px', formItems: dialogFormItems }
  }
}

// 编辑时靠「打开弹窗的那一行」定位（弹窗表单不含 id）
let editingRow: Row | null = null
const handleDialogOpen = (key: string, row?: Row) => {
  if (key === 'edit') editingRow = row || null
}

const handleConfirm = (dialogKey: string, data: Record<string, unknown>) => {
  if (dialogKey === 'add') {
    db.push({
      ...(data as Row),
      id: Math.max(0, ...db.map((r) => r.id)) + 1,
      createTime: new Date().toISOString().slice(0, 10)
    })
    ElMessage.success('已新增（内存数据源，刷新即还原）')
  }
  if (dialogKey === 'edit' && editingRow) {
    Object.assign(editingRow, data)
    ElMessage.success('已保存（内存数据源，刷新即还原）')
  }
  crudRef.value?.refresh?.()
}

const handleDelete = (row: Row) => {
  const index = db.findIndex((r) => r.id === row.id)
  if (index > -1) db.splice(index, 1)
  crudRef.value?.refresh?.()
  ElMessage.warning('已删除（内存数据源，刷新即还原）')
}
</script>
```

:::tip 想看它跑起来
本站组件页的 [EsCrudPage 示例](/components/es-crud-page) 就是这份自包含写法（46 行内存数据），
可以边改配置边看效果；[Playground](/playground) 里也能直接编辑 `formItems` / `columns`。
:::

---

## 多弹窗模式（推荐）

v1.4+ 推荐使用显式声明模式，完全控制按钮和弹窗的对应关系：

### 完整示例

```vue
<template>
  <es-crud-page
    ref="crudRef"
    :schema="schema"
    @dialog-confirm="handleDialogConfirm"
    @dialog-cancel="handleDialogCancel"
    @btn-click="handleBtnClick"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { CrudPageSchema } from '@es-plus/vue3'
import ImportUploader from './ImportUploader.vue'

const crudRef = ref()

const schema: CrudPageSchema = {
  // ─── 查询区 ───
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'phone', label: '手机号', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select',
      dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] },
    { prop: 'createTime', label: '创建时间', formtype: 'DatePicker',
      attrs: { type: 'daterange', valueFormat: 'YYYY-MM-DD' } }
  ],
  formLayout: { labelWidth: '80px' },

  // ─── 表格列 ───
  columns: [
    { prop: 'name', label: '姓名', width: 120 },
    { prop: 'phone', label: '手机号', width: 140 },
    { prop: 'status', label: '状态', width: 100 },
    { prop: 'createTime', label: '创建时间' }
  ],
  tableOptions: {
    border: true,
    stripe: true,
    apiParams: { url: '/api/users' }
  },

  // ─── 工具栏按钮 ───
  toolbarBtns: [
    { name: '新增', type: 'primary', icon: 'Plus', dialogKey: 'add' },
    { name: '批量导入', icon: 'Upload', dialogKey: 'import' },
    { name: '导出', icon: 'Download', actionType: 'export' },
  ],

  // ─── 操作列 ───
  operationColumn: {
    label: '操作',
    width: 240,
    fixed: 'right',
    btns: [
      { name: '编辑', type: 'primary', dialogKey: 'edit' },
      { name: '审批', type: 'warning', dialogKey: 'approve' },
      { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除该条数据吗？' },
    ]
  },

  // ─── 多弹窗配置 ───
  dialogs: {
    add: {
      title: '新增用户',
      width: '600px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input',
          formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] } },
        { prop: 'phone', label: '手机号', formtype: 'Input',
          formItemOptions: { rules: [{ required: true, message: '请输入手机号' }] } },
        { prop: 'status', label: '状态', formtype: 'Select',
          dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
      ]
    },
    edit: {
      title: '编辑用户',
      width: '600px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input' },
        { prop: 'phone', label: '手机号', formtype: 'Input' },
        { prop: 'status', label: '状态', formtype: 'Select',
          dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
      ]
    },
    approve: {
      title: '审批',
      width: '500px',
      formItems: [
        { prop: 'result', label: '审批结果', formtype: 'Radio',
          dataOptions: [{ label: '通过', value: 1 }, { label: '拒绝', value: 0 }] },
        { prop: 'remark', label: '备注', formtype: 'Input', attrs: { type: 'textarea', rows: 4 } }
      ]
    },
    import: {
      title: '批量导入',
      width: '500px',
      render: (h, { close, refresh }) => h(ImportUploader, {
        onSuccess: () => { close(); refresh(); ElMessage.success('导入成功') }
      })
    }
  }
}

// 弹窗确认处理
async function handleDialogConfirm(dialogKey: string, data: Record<string, unknown>) {
  switch (dialogKey) {
    case 'add':
      await fetch('/api/users', { method: 'POST', body: JSON.stringify(data) })
      ElMessage.success('新增成功')
      crudRef.value.refresh()
      break
    case 'edit':
      await fetch(`/api/users/${data.id}`, { method: 'PUT', body: JSON.stringify(data) })
      ElMessage.success('编辑成功')
      crudRef.value.refresh()
      break
    case 'approve':
      await fetch(`/api/users/${data.id}/approve`, { method: 'POST', body: JSON.stringify(data) })
      ElMessage.success('审批完成')
      crudRef.value.refresh()
      break
  }
}

function handleDialogCancel(dialogKey: string) {
  console.log(`弹窗 ${dialogKey} 取消`)
}

// 非弹窗按钮处理
function handleBtnClick(key: string, payload?: Record<string, unknown>) {
  if (key === 'export') {
    window.open('/api/users/export?' + new URLSearchParams(payload as any))
  }
  if (key === 'delete') {
    fetch(`/api/users/${payload?.id}`, { method: 'DELETE' })
      .then(() => { ElMessage.success('删除成功'); crudRef.value.refresh() })
  }
}
</script>
```

---

## 按钮与弹窗绑定机制

核心设计思路：**按钮通过 `dialogKey` 声明打开哪个弹窗，弹窗通过 key 被按钮引用**。

```
toolbarBtns[0].dialogKey = 'add'  ──→  dialogs.add
operationColumn.btns[0].dialogKey = 'edit'  ──→  dialogs.edit
operationColumn.btns[1].dialogKey = 'approve'  ──→  dialogs.approve
```

### 工具栏按钮（toolbarBtns）

```typescript
toolbarBtns: [
  // 点击打开弹窗（dialogKey 指定弹窗 key）
  { name: '新增', type: 'primary', icon: 'Plus', dialogKey: 'add' },
  
  // 点击发出事件（actionType 指定事件 key）
  { name: '导出', icon: 'Download', actionType: 'export' },
  
  // 点击前确认
  { name: '批量删除', type: 'danger', confirm: '确定批量删除选中项？', actionType: 'batchDelete' },
]
```

### 操作列按钮（operationColumn）

```typescript
operationColumn: {
  label: '操作',
  width: 200,
  fixed: 'right',
  btns: [
    // 点击打开弹窗，自动将当前行数据传入弹窗
    { name: '编辑', type: 'primary', dialogKey: 'edit' },
    
    // 点击前确认 + 发出 btn-click 事件
    { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除吗？' },
    
    // 动态隐藏（hidden：布尔 / 按行函数；函数返回 true = 隐藏）
    { name: '审批', type: 'warning', dialogKey: 'approve',
      hidden: (row) => row.status !== 'pending' },

    // 条件显隐（P1-2d-2b：visibleWhen 为 JSONLogic，真值 = 可见；{ ...row, row } 模型，与 isHidden 同一套算子）
    { name: '通过', type: 'success', key: 'approve',
      visibleWhen: { '==': [{ var: 'row.status' }, 'pending'] } },
    
    // 自定义点击
    { name: '下载', click: (row, { refresh }) => downloadFile(row.fileUrl) },
  ]
}
```

隐藏操作列：设置 `operationColumn: false`。

---

## 弹窗配置（dialogs）

每个弹窗以唯一 key 标识，支持两种内容模式：

### 模式 1：表单弹窗（formItems）

适合新增、编辑、审批等标准表单场景：

```typescript
dialogs: {
  add: {
    title: '新增用户',
    width: '600px',
    formItems: [
      { prop: 'name', label: '姓名', formtype: 'Input',
        formItemOptions: { rules: [{ required: true, message: '请输入' }] } },
      { prop: 'email', label: '邮箱', formtype: 'Input',
        formItemOptions: { rules: [{ type: 'email', message: '格式错误' }] } }
    ],
    formLayout: { labelWidth: '80px' }
  }
}
```

### 模式 2：自定义渲染（render）

适合导入上传、详情预览、复杂交互等非标准场景：

```typescript
dialogs: {
  import: {
    title: '批量导入',
    width: '500px',
    isHiddenFooter: true,  // 隐藏默认底部按钮
    render: (h, context) => {
      // context: { row, model, registerRef, close, refresh }
      return h(ImportUploader, {
        onSuccess: () => {
          context.close()
          context.refresh()
        }
      })
    }
  },
  detail: {
    title: (row) => `${row?.name} 的详情`,  // 动态标题
    width: '800px',
    isHiddenFooter: true,
    render: (h, { row }) => h(UserDetail, { userId: row.id })
  }
}
```

### 弹窗生命周期

```typescript
dialogs: {
  edit: {
    title: '编辑',
    formItems: [...],
    onOpen: (row) => {
      console.log('弹窗打开，当前行:', row)
    },
    onConfirm: async (data, { close, refresh, row }) => {
      await api.updateUser(row.id, data)
      close()
      refresh()
    },
    onClose: () => {
      console.log('弹窗关闭')
    }
  }
}
```

### 自定义弹窗底部按钮

```typescript
dialogs: {
  review: {
    title: '审核',
    formItems: [...],
    configBtn: [
      { name: '取消', action: 'cancel' },
      { name: '拒绝', type: 'danger', action: 'custom',
        click: (_, { close }) => { rejectAction(); close() } },
      { name: '通过', type: 'primary', action: 'confirm' }
    ]
  }
}
```

---

## 事件

| 事件名 | 参数 | 说明 |
|--------|------|------|
| `dialog-confirm` | `(dialogKey: string, data: Record<string, unknown>)` | 弹窗确认按钮点击（表单校验通过后） |
| `dialog-cancel` | `(dialogKey: string)` | 弹窗取消按钮点击 |
| `dialog-open` | `(dialogKey: string, row?: Record<string, unknown>)` | 弹窗打开时 |
| `btn-click` | `(key: string, payload?: Record<string, unknown>)` | 非弹窗按钮点击 |
| `query` | `(model: Record<string, unknown>)` | 查询按钮点击（携带当前查询表单模型） |
| `row-click` | `(row: Record<string, unknown>)` | 表格行点击（三端一致；vue3/vue2 透传原生事件，ADV 由 a-table 的 `customRow` 翻译） |
| `add` | `()` | 新增按钮点击（向后兼容） |
| `edit` | `(row: Record<string, unknown>)` | 编辑按钮点击（向后兼容） |
| `delete` | `(row: Record<string, unknown>)` | 删除按钮点击（向后兼容） |
| `view` | `(row: Record<string, unknown>)` | 查看按钮点击（向后兼容） |
| `export` | `(model: Record<string, unknown>)` | 导出按钮点击（向后兼容） |
| `cell-edit` | `({ row, prop, value, oldValue })` | vxe 行内编辑提交（失焦 / 换行时）：每改一格发一条，未改值不发 |

---

## Props

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `schema` | `CrudPageSchema` | — | CRUD 页面完整配置（必填） |
| `httpRequest` | `(params) => Promise<any>` | — | 自定义 HTTP 请求方法 |
| `autoLoad` | `boolean` | `true` | 是否在挂载时自动请求数据 |

---

## Expose（组件实例方法）

通过 `ref` 获取组件实例后可调用：

| 方法/属性 | 类型 | 说明 |
|-----------|------|------|
| `refresh()` | `() => void` | 刷新表格数据 |
| `getSelectedRows()` | `() => Record<string, unknown>[]` | 获取表格选中行 |
| `openDialog(key, row?)` | `(key: string, row?: Record<string, unknown>) => void` | 主动打开弹窗 |
| `closeDialog(key)` | `(key: string) => void` | 主动关闭弹窗 |
| `tableRef` | `Ref` | 内部 EsTable 实例 |
| `formRef` | `Ref` | 内部 EsForm 实例 |
| `queryModel` | `Record<string, unknown>` | 当前查询表单模型（响应式） |

```typescript
// 用法示例
const crudRef = ref()

// 刷新数据
crudRef.value.refresh()

// 程序化打开弹窗
crudRef.value.openDialog('add')
crudRef.value.openDialog('edit', { id: 1, name: '张三' })

// 获取选中行
const rows = crudRef.value.getSelectedRows()
```

---

## CrudPageSchema 完整类型

```typescript
interface CrudPageSchema {
  // 查询区
  formItems?: FormItemOption[]
  formLayout?: { labelWidth?: string | number; minFoldRows?: number }
  
  // 工具栏按钮
  toolbarBtns?: CrudBtnConfig[]
  
  // 表格
  columns: TableColumn[]
  tableOptions?: Partial<TableOptions>
  pagination?: PaginationConfig
  
  // 操作列
  operationColumn?: OperationColumnConfig | false
  
  // 多弹窗
  dialogs?: Record<string, CrudDialogConfig>
  
  // 向后兼容（已废弃）
  actions?: CrudAction[]
  dialogFormItems?: FormItemOption[]
  dialogOptions?: Partial<DialogOptions>
  queryBtns?: BtnConfig[]
}
```

### CrudBtnConfig（工具栏按钮）

继承 `BtnConfig`，扩展以下属性：

| 属性 | 类型 | 说明 |
|------|------|------|
| `dialogKey` | `string` | 点击时打开的弹窗 key |
| `actionType` | `string` | 语义动作类型（btn-click 事件的 key） |
| `confirm` | `string \| boolean` | 点击前确认提示 |

### OperationColumnConfig（操作列）

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `label` | `string` | `'操作'` | 列标题 |
| `width` | `number \| string` | 自动计算 | 列宽 |
| `fixed` | `boolean \| 'left' \| 'right'` | `'right'` | 固定方向 |
| `btns` | `RowBtnConfig[]` | — | 行按钮列表（必填） |

### RowBtnConfig（行按钮）

| 属性 | 类型 | 说明 |
|------|------|------|
| `name` | `string` | 按钮文字 |
| `key` | `string` | 按钮标识（btn-click 事件的 key） |
| `type` | `string` | 按钮类型（primary/danger/warning 等） |
| `icon` | `string` | 图标名称 |
| `permissionValue` | `string` | 权限标识 |
| `dialogKey` | `string` | 点击时打开的弹窗 key，自动传入当前行数据 |
| `confirm` | `string \| boolean` | 点击前确认提示 |
| `hidden` | `boolean \| (row) => boolean` | 是否隐藏（函数返回 true = 隐藏；配置 JSON 仅布尔，按行函数用于手写 `CrudPageSchema` / SFC） |
| `visibleWhen` | JSONLogic 表达式对象 | P1-2d：条件显隐（真值 = 可见；模型 `{ ...row, row }`；与 `isHidden` 同一套算子；坏表达式 fail-closed 隐藏） |
| `click` | `(row, context) => void` | 自定义点击处理 |

### CrudDialogConfig（弹窗配置）

| 属性 | 类型 | 说明 |
|------|------|------|
| `title` | `string \| (row?) => string` | 弹窗标题（支持动态） |
| `width` | `string \| number` | 弹窗宽度 |
| `formItems` | `FormItemOption[]` | 表单字段（简单模式） |
| `formLayout` | `{ labelWidth?, minFoldRows? }` | 表单布局（列宽由**字段级** `querySpan`/`formSpan` 决定，非此处） |
| `render` | `(h, context) => VNode` | 自定义渲染（复杂模式） |
| `configBtn` | `DialogBtnConfig[]` | 自定义底部按钮 |
| `isDraggable` | `boolean` | 可拖拽 |
| `maxHeight` | `string \| number` | 最大高度 |
| `fullscreen` | `boolean` | 全屏 |
| `isHiddenFooter` | `boolean` | 隐藏底部按钮区 |
| `onOpen` | `(row?) => void` | 打开回调 |
| `onConfirm` | `(data, context) => void \| Promise` | 确认回调 |
| `onClose` | `() => void` | 关闭回调 |

### DialogRenderContext（render 函数参数）

| 属性 | 类型 | 说明 |
|------|------|------|
| `row` | `Record<string, unknown>` | 打开弹窗时传入的行数据 |
| `model` | `Record<string, unknown>` | 响应式表单模型 |
| `registerRef` | `(name, el) => void` | 注册组件引用 |
| `close` | `() => void` | 关闭弹窗 |
| `refresh` | `() => void` | 刷新表格 |

### DialogActionContext（onConfirm 参数）

| 属性 | 类型 | 说明 |
|------|------|------|
| `close` | `() => void` | 关闭弹窗 |
| `refresh` | `() => void` | 刷新表格 |
| `getRefs` | `(name?) => any` | 获取弹窗内组件引用 |
| `row` | `Record<string, unknown>` | 当前行数据 |

---

## 向后兼容

旧版配置（`actions` + `dialogFormItems`）仍然可用，组件内部自动转换为新格式：

| 旧配置 | 自动转换为 |
|--------|-----------|
| `actions: ['add']` | `toolbarBtns: [{ name: '新增', dialogKey: 'add' }]` |
| `actions: ['edit', 'delete']` | `operationColumn.btns: [{ name: '编辑', dialogKey: 'edit' }, { name: '删除', confirm: '...' }]` |
| `actions: ['export']` | `toolbarBtns: [{ name: '导出', actionType: 'export' }]` |
| `dialogFormItems: [...]` | `dialogs: { add: { formItems: [...] }, edit: { formItems: [...] } }` |

旧版事件同样保持兼容：

```typescript
// 旧事件仍然正常触发
@add → 点击新增按钮时
@edit → 点击编辑按钮时
@delete → 点击删除按钮时
@btn-click="(key, data)" → key='add-confirm' / 'edit-confirm'
```

---

## 与 AI 工具集成

### 使用 MCP Server 生成

AI 编码工具通过 `generate_crud`（前门）生成 EsCrudPage 的完整配置 —— 你只需描述每个面要哪些字段，路由与三端编译由确定性代码完成；已持有类型化配置时可用 `generate_crud_from_config`（ADVANCED）直通，产物与前者相同。

```json
{
  "name": "UserManage",
  "apiUrl": "/api/users",
  "fields": [...],
  "toolbarBtns": [
    { "name": "新增", "type": "primary", "icon": "Plus", "dialogKey": "add" }
  ],
  "operationColumn": {
    "btns": [
      { "name": "编辑", "type": "primary", "dialogKey": "edit" },
      { "name": "删除", "type": "danger", "confirm": true }
    ]
  },
  "dialogs": {
    "add": { "title": "新增用户", "formItems": [...] },
    "edit": { "title": "编辑用户", "formItems": [...] }
  }
}
```

详见 [MCP Server 文档](/guide/mcp-server) 和 [CLI 工具文档](/guide/cli)。

---

## 常见问题

### Q: 弹窗打开后如何获取行数据？

操作列按钮（`operationColumn.btns`）点击时会自动将当前行传入弹窗。在 `formItems` 模式下，表单会自动用行数据填充。在 `render` 模式下，通过 `context.row` 访问。

### Q: 如何在弹窗中做异步校验？

使用 `onConfirm` 回调，它在表单校验通过后才触发：

```typescript
onConfirm: async (data, { close, refresh, getRefs }) => {
  const form = getRefs('dialogForm')
  // 表单已通过 validate，直接提交
  await submitData(data)
  close()
  refresh()
}
```

### Q: 如何隐藏操作列？

设置 `operationColumn: false`：

```typescript
const schema = {
  columns: [...],
  operationColumn: false,  // 不显示操作列
  toolbarBtns: [...]
}
```

### Q: 如何混用新旧模式？

不建议混用。如果提供了 `toolbarBtns`、`operationColumn` 或 `dialogs` 中的任一配置，组件将使用新模式。否则从 `actions` + `dialogFormItems` 推导。

> **空 `dialogs: {}` 等于没写**：它不表达「零个弹窗」，也不把页面切到新弹窗模式 —— 否则修掉 `dialogs.add: null` 之后会剩下一个空 record，页面进入多弹窗模式却又没有 `add` 弹窗，工具栏的「新增」按钮就成了点不开的死按钮。声明弹窗至少要有一个键。

### Q: 如何程序化控制弹窗？

通过组件 ref 调用 `openDialog` / `closeDialog`：

```typescript
const crudRef = ref()

// 打开新增弹窗
crudRef.value.openDialog('add')

// 打开编辑弹窗并传入数据
crudRef.value.openDialog('edit', { id: 1, name: '张三' })

// 关闭弹窗
crudRef.value.closeDialog('edit')
```

## 安全边界：函数字符串就是代码

- `formatter` / `render` / 按钮 `click` / `onConfirm` 等字段里的**函数源码**会被生成器原样拼进产物（只做语法检查），最终在宿主应用里执行；它不是 JSON 数据，也没有 AST 白名单或运行时沙箱。
- 只把**可信配置**交给这些字段：不要把来自不受信第三方、多租户或公开表单的字符串直接写入 `formatter` / `render` / `click`。AI 生成的配置也应当作「待审代码」而不是纯数据。
- 声明式字段（`prop`、`label`、列/查询/表单配置、`hidden` 布尔、校验规则等）是数据；JSON 表达式 DSL 只经白名单算子求值，不使用 `eval` / `new Function`。
- `verify_artifact`（MCP 工具）只校验文件结构、安全相对路径、`target`/`mode`、SFC 结构与宿主 `compileLog` 错误签名；它**不是**安全审计，也不证明配置语义或运行结果正确。
- 完整事实与决策见仓库 `docs/internal/security-boundaries-2026-12-19.md`（维护者文档，不随站点发布）。
