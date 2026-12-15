---
"@es-plus/core": minor
---

P1-1a（统一模型第一批）：单一 `CrudPageIR`（合同 `es-plus.crud@4`）与 `CrudPageSchema` 的双向投影。

## 为什么

审计 P1-1：CRUD 页面过去有三套模型 —— 生成器输入 `StructuredCrudConfig`、运行时 `CrudPageSchema`、
组合页 `CompositionPlan`。三套模型各自演进，「配置里有、schema 里没有」「schema 里有的、读回时不知道」
反复出现（成组的 AI-xx / AN-xx 缺陷根因）。本批落下**一个 JSON-safe 的页面 IR** 与双向投影：

```ts
CrudPageIR {
  contract: 'es-plus.crud@4'
  data: { list: RequestSpec; write: Record<string, RequestSpec> }   // 请求面是数据
  fields: CrudFieldSpec[]        // 三面投影 inQuery / inTable / inForm（显式布尔）
  buttons: { toolbar?; table?; row?; operationColumn? }
  dialogs?: Record<string, CrudDialogSpec>
  actions?; pagination?; table?; formLayout?; layout?（P1-4 预留）
}
RequestSpec { method; url（支持 /api/orders/:id）; body?: 'form'|'row'|{字段: 'row.x'|'form.x'}; onSuccess? }
```

## 新增 API（`@es-plus/core`）

- `CRUD_PAGE_IR_CONTRACT = 'es-plus.crud@4'` 与 IR 类型（`CrudPageIR` / `CrudFieldSpec` / `RequestSpec` /
  `CrudDialogSpec` / `CrudButtonSpec` / `CrudRowButtonSpec` / `CrudHostSpec` / `CrudProjectionLoss` …）。
- `validateCrudIR(ir)`：入口校验（**不静默**）—— 未知键、非 JSON 值（函数/Date/Map/…）、非法 prop 路径段、
  三面全 false、非法 HTTP 方法 / `body` 映射语法 / `onSuccess`、悬空 `dialogKey`、`inForm` 无弹窗承载、
  全局 `inForm` 与弹窗自有 `fields` 混用、`operationColumn=false` + 行按钮、弹窗按钮 `action` 不是
  `confirm/cancel`（schema 模式会变成死按钮）等，全部以 `CrudPageIR:` 前缀抛错。
- `toCrudPageSchema(ir, { i18n? })` → `{ schema, host, losses }`：
  - 映射与生成器 `buildFormItem` / `buildTableColumn` / schema 模式弹窗装配同一套规则（默认查询栅格
    6、Date/Time picker 8、弹窗 24、`attrs.clearable:true`、`required` 自动规则消息/触发器、
    `dataOptions` 列投影只留 `label/value/tagType`、`tableOptions` 默认值、`pagination.pageSize` 默认 10、
    数据列派生、操作列/按钮面、`actions` 显式才发射）；
  - `host` 原样携带 `{ list, write }`（写请求不塞进渲染 schema）；
  - 声明了但不投影的字段面属性、`layout.blocks`（P1-4）、空 `dialog.fields` 等逐条记 `losses`。
- `fromCrudPageSchema(schema, { host? })` → `{ ir, losses }`：
  - 读回规范形 JSON 子集（字段三面合并 / 弹窗字段提升为全局 `inForm` / 按钮 / 弹窗 / 分页 / 表格选项 /
    `actions` / `formLayout`）；`host.write` 存在时恢复 `data.write`；
  - 函数式逃生舱（`render` / `formatter` / `click` / `onConfirm` / 自定义弹窗渲染 / 列内 `btns` /
    动态 `title` / 自定义按钮 …）、旧版键（`queryBtns` / `dialogFormItems` / `dialogOptions`）、
    出处键 `__esPlusSource`、`data.write`（无 host 时）等**逐条记 loss**；
  - 结构不成立（缺 `columns` / 缺 `apiParams.url`）时返回 `ir: null` 并说明原因。
- `resolveCrudRequest(spec, { row?, form? })`：解析 `:param`（row → form，取不到直接抛错，不发带字面量
  `:id` 的请求）、`body:'form'|'row'|映射`，产出 `{ url, method, data }`；供 P1-1b 的 host / `:ir` 运行时使用。

## 规范形与无损往返

- **规范形 IR**：默认值省略；字段顺序 = 查询面顺序 → 仅表格字段（列顺序）→ 仅弹窗字段（弹窗顺序）。
- `from(to(ir).schema, { host: to(ir).host })` 对规范形 IR **逐键无损**（`losses: []`）；显式写默认值的 IR
  会被规范化（`attrs.clearable:true`、`querySpan` 默认、`formSpan:24`、`formtype:'Input'`、派生
  `labelKey`、`table` 默认值、`pagination.pageSize:10`）—— 有测试锁定。
- 弹窗字段：所有弹窗一致且与查询面兼容 → 读回提升为全局 `inForm`；否则按弹窗各自 `fields` 保留
  （测试覆盖两种规范形与混合拒绝）。

## 验证

- 新增 `packages/core/__tests__/crud-ir.spec.ts`：**48/48**（校验 18 例、to 映射、规范形往返 / 二次往返 /
  显式默认规范化 / per-dialog / 仅弹窗字段 / 表格-only / 隐藏操作列 / 最小页面、损失账本、`resolveCrudRequest`）。
- core 全量单测 **744/744**；core build 通过；`check:exports` / `check:api` / `check:typecheck-leg` /
  `check:contract` / `contract:check` / `check:readme` / `check:lint` 绿；一致性链 **185/185**。

## 未包含（P1-1b，下一批）

`<es-crud-page :ir>` 运行时（三端 `:ir` 与 `:schema` 共用渲染路径 + host 写请求执行 + `onSuccess`）、
`render-plan` 升级为对账 `IR × 两个投影`（漏登记即红）、`ir → schema` 与 `mode:'schema'` 生成物的 e2e
按钮/列/弹窗/请求次数逐项等价、`useComposition` 与 IR 的衔接、文档/示例与 `generate_crud` 输出 IR。
