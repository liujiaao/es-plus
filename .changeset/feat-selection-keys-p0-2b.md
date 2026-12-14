---
"@es-plus/vue3": minor
"@es-plus/vue2": minor
"@es-plus/adapter-antdv": minor
---

P0-2b-1（组合审计落地第三批）：`EsTable` 新增 `update:selection`（归一化选中行键)事件。

## 为什么需要它（S-01）

`selection-change` 的载荷是**当前页选中行对象数组**；宿主做批量操作 / 跨页选择 / 只存选中 id 时，
只能「拿 ref 读 `getSelectionRows()` + 等 tick」或自己从整行对象里抽主键。审计把这列成
「选择契约不成契约」的核心缺口。本批补一条**可序列化的键数组**通道，与 `selection-change`
同源同时序（组件先更新内部选区再 emit），不改变既有载荷语义。

## 改动

- **三端 `EsTable`**：`defineEmits`/`emits` 增加 `'update:selection': [keys]`；在各自的选择变化出口
  与 `selection-change` 一起 emit：
  - vue3：`notifySelectionChange`（el-table / vxe / virtual 三引擎统一出口）；
  - antdv：`rowSelection.onChange` 与 vxe 分支 `handleVxeSelectionChange`；
  - vue2：`handleTableSelectionChange`（el-table / vxe 共用）；并把 `update:selection` 从
    `elTableListeners()` / `vxeListeners()` 的 `$listeners` 透传里剔除（避免宿主监听被当原生事件转发）。
- **keys 归一化**：按 `options.rowkey` 取键（`rows.map(r => r[rowkey])`）；未配 `rowkey` 时回落为行对象
  本身（不静默丢载荷）。与 `getSelectionRows()` 一样是「当前页」；跨页全集请配合 `cachePageSelection`
  与 `getSelectionRows()` 使用。
- **契约**：`renderer-contract.mjs` 的 `EMIT_CONTRACT['es-table'].expected` 增加 `update:selection`；
  三端均显式 emit（不再是 forwarded）。
- **三站文档**：vue3 `component-doc.data.ts`、es-pc `EsTable.vue` 的 `tableEvents`、es-eui
  `EsTableDocs.vue` Events 表均补行（`check-site-api-drift` 对账通过）。
- 顺手把 antdv 里「vue3 没有把 selection-change 声明进 emits」的过期注释更新为 2026-12-14 现状。

## 验证

- vue3 单测：`es-table.spec.ts` 67/67（新增断言 `update:selection` keys = `['张三']`，与
  `selection-change` 同时触发一次）；**antdv**：`es-table.spec.ts` 81/81（新增 a-table
  `rowSelection.onChange → selection-change + update:selection` 用例）；**vue2**：`es-table.spec.ts` 40/40；
- 真实浏览器 e2e：`table-vue3.spec.ts` **7/7**（选择事件用例追加 `selectionKeyEvents = [[1],[1,2]]` 断言）；
- 守卫：`check:parity` / `check:site-api-drift` / `check:component-api` / `check:api` / `check:threeway` 全绿；
- **一致性链 185/185**；vue3 / antdv / vue2 构建通过。

## 边界（未做，留给后续）

`v-model:selection` 的**受控回填**（初始值自动勾选）本次未做：需要 `selection` prop + 与
`cachePageSelection` 的回勾/回收状态机集成；当前提供的是 `@update:selection` 单向同步通道
（宿主 `ids = keys` 即可），避免半受控语义造成「传了初始值却不生效」的假象。
