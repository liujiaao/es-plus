---
"@es-plus/core": patch
"@es-plus/shared": minor
"@es-plus/vue3": patch
"@es-plus/adapter-antdv": patch
"@es-plus/vue2": patch
---

P1-1c（统一模型第三批）：IR × 两个投影对账、`:ir` 与 `mode:'schema'` 生成物 e2e 等价、生成器直接产出 IR。

## 生成器 IR 出口（`@es-plus/shared`）

- `generateFromConfig({ ...config, mode: 'schema' })` 返回新增 `ir?: CrudPageIR` 与 `irLosses`：IR 由**同一次**
  生成的 `pageSchema` 读回（`fromCrudPageSchema(schema, { host })`），写请求面按生成 wrapper 的约定构造
  （`add` → `POST apiUrl`；其余非 `view` / 非 `hasCustomRender` 弹窗 → `PUT apiUrl/:rowkey`；`delete` →
  `DELETE apiUrl/:rowkey` 无 body；`actions` 不含 delete 不派生 delete 写）；`mode:'sfc'` 不附带。
- 新增导出：`crudIrFromConfig(config)` → `{ ir, host, losses, warnings }`（只要 IR 时用）、
  `buildCrudHostFromConfig(config)`、`crudIrFromSchema(schema, config)`。
- 投影损失如实入账：`__esPlusSource`、旧版 `dialogFormItems`/`queryBtns`、`render`（schema → 列 `scopedSlots`）、
  显式 `columns` 与查询面不一致、`expandConfig` 非数据列、工具栏按钮 `position` 等；旧版 `dialogFormItems`
  模式不保证 `:ir` 等价（losses 点名，不伪造 add/edit 写请求）。
- i18n：`fromCrudPageSchema` 对**派生** `labelKey`（`field.<prop>`）读回时省略并记 `normalized` loss
  （IR 不携带 i18n 选项），不再静默丢失 i18n 语义。

## 生成物 wrapper 修复（P1-1c，e2e 暴露）

- **edit 写请求 rowkey 兜底**：生成的 wrapper（新/旧两套）监听 `@dialog-open` 捕获打开弹窗时的行；
  `edit`/自定义弹窗的 PUT URL 用 `data[rowkey] ?? dialogRows[dialogKey][rowkey]`。此前弹窗表单不含 rowkey
  字段（如 `edit` 弹窗只放业务字段的 golden 配置 05）会生成 `PUT /api/.../undefined`。
  - vue2 wrapper 的 `setup()` 返回值补 `handleDialogOpen`（否则模板取不到，`check:generated-typecheck` 报
    `TS2339`）；TS 模式下 `dialogRows` 标为 `Record<string, any>`（避免 `{}` 索引错误）。
- **写后只刷一次列表**：组件 legacy 确认分支（无 `onConfirm`）在宿主监听 `btn-click` 或 `dialog-confirm`
  时不再自行 `refresh()` —— 此前生成的 wrapper 写请求 + 组件自动刷新 + wrapper 刷新共打两次列表请求；
  现在生成物与 `:ir`（`onSuccess:'refresh'`）列表请求次数逐项一致。无宿主监听时保持原自动刷新行为。

## 对账与 e2e（`check:render-plan` + vue3 spec）

- `scripts/check-render-plan.mjs` 新增 **IR 路由表** `IR_ROUTES`：键集必须与 `StructuredCrudConfig` 顶层键
  一致（漏登记即红）；每个非 meta 键在 `ir` / `loss` / `warning` 中有登记 token；`ir` 路由 token 还必须出现在
  同一次生成的 `pageSchema` 里（IR × schema 同源）。反向验证：移除 `mergeConfig` 路由 → 守卫红；还原 → 绿。
- 新增 `packages/vue3/__tests__/ir-vs-schema-parity.spec.ts`：同一份 config 分别走
  `generateFromConfig` 的真实 wrapper SFC（动态 import）+ `schema.ts` 与 `generateFromConfig().ir` 的
  `<es-crud-page :ir>`，同一内存后端执行**查询 → 新增 → 编辑 → 删除**，逐项比较列头 / 工具栏 / 行按钮 /
  弹窗标题 / 编辑回填 / 列表次数轨迹（`[1,2,3,4,5]`）/ 写请求逐条（method/url/data）/ 最终内存数据与页面文本。
- 新增 `packages/shared/__tests__/crud-ir-from-config.spec.ts`（9 例）：IR 出口与 `crudIrFromConfig` 同一份、
  IR 渲染面、`to(ir)` 与生成 schema 语义相等、写请求约定（自定义弹窗/view/hasCustomRender/无 delete）、
  旧版模式与逃生舱的 losses、wrapper rowkey 兜底文本。

## 验证

- core `crud-ir.spec` **66/66**（新增 i18n labelKey loss）；shared 新增 **9/9**；shared 全量 **1070/1070**
  （其中 `a7`/`a19` 需在仓库根 cwd 下运行，`--root packages/shared` 验证通过；与本批无关的既有 cwd 依赖）；
- vue3 CRUD **89/89**（含 parity 1/1、generated 18/18、ir runtime 6/6）；antdv **53/53**；vue2 **12/12**；
- `check:render-plan` 绿（含 IR 路由反向验证）；三端构建通过；一致性链 **185/185**。
