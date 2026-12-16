---
"@es-plus/core": minor
"@es-plus/shared": minor
"@es-plus/vue3": minor
"@es-plus/vue2": minor
"@es-plus/adapter-antdv": minor
"@es-plus/mcp-server": patch
---

P1-2d-2b：`actionsDetail.visibleWhen` 行按钮 JSONLogic 条件显隐全链路接线 —— P1-2d 收尾，P1-2 代码遗留清空。

## 契约

- **IR**：`CrudRowButtonSpec.visibleWhen?: JsonValue`；`ROW_BUTTON_KEYS` / `ROW_BUTTON_KNOWN` 纳入 `visibleWhen`；
  `validateCrudIR` 校验为**单个 JSONLogic 表达式对象**（`validateExpr`，与 `isHidden` 同一套子集），非法即入口报错；
  `hidden` 仍只收布尔。`fromCrudPageSchema` 投影保留 `visibleWhen`（schema ↔ IR 往返不丢）。
- **Schema**：`RowBtnSchema.visibleWhen`（宽松 record + `superRefine` 单表达式校验，避免递归 JSONLogic schema 在工具
  JSON Schema 里重复膨胀）；`actionsDetail.visibleWhen` 仍以 `HiddenConditionListSchema` 校验，但只接线单个表达式
  （数组 / 旧 `{field,op,value}` 明确告警、不接线）。
- **运行时**：core 新增 `isRowButtonVisible(button, row)`（三端 operate 列共用）：
  - `hidden`（布尔 / 按行函数）语义不变：`true` 或函数返回 `true` = 隐藏；
  - `visibleWhen`：**真值 = 可见**；求值模型 `{ ...row, row }`（`var:'status'` 与 `var:'row.status'` 都可用）；
    求值抛错 **fail-closed 隐藏**；`hidden` 与 `visibleWhen` 同时存在时 `hidden` 优先；
  - 三端 `es-table` operate 列（vue3 / vue2 / antdv 含 vxe 与 `getOperateBtns` 两处）统一改走该 helper。
- **类型**：`ColumnConfig.btns` 显式声明 `hidden` / `visibleWhen`。

## 生成器接线

- **显式行按钮**（`operationColumn.btns`）：`applyActionsDetailToButtons` 合并 `visibleWhen`（仅行按钮；工具栏/表格按钮
  不作为目标）；按钮自带 `visibleWhen` 优先并告警冲突；进入 schema、wrapper、SFC（显式面）与 `:ir`。
- **SFC 派生行按钮**（`view` / `edit` / `delete`）：`buildActionBtns` 直接发射 `visibleWhen` JSON；三端 operate 列求值。
- **schema/IR 派生行按钮**：无显式行按钮时不静默 —— 告警要求 `operationColumn.btns` 显式声明 key；
  工具栏动作（`add`/`export`/`import`）的 `visibleWhen` 告警「仅行按钮支持」；SFC 模式显式行按钮不消费亦如实告警。
- 按钮级字段告警重构为**独立遍历全部 `actionsDetail` key**（原先挂写请求候选循环，`view`/`export`/`import` 的
  confirm/permissionValue/visibleWhen 告警会被漏掉）；`export` 等非写动作的告警现可如实出现。

## 文档

- `crud-page.md`：actionsDetail 按钮级字段更新（`visibleWhen` 已接线、单表达式约束、显式/SFC 派生/未支持边界）；
  行按钮示例与属性表新增 `visibleWhen`（`hidden` 注明函数返回 true = 隐藏）。
- `ActionDetailSchema.visibleWhen` 描述更新；`crud-ir` 相关 loss 文案更新为「声明式条件显隐请用 visibleWhen」。

## 工具面

- `tools-list.snapshot.json` 刷新：前门 **29.2 KB / 15 工具**（预算 30 KB），full **354.6 KB / 21 工具**（预算 355 KB）。
  为守住预算，`RowBtnSchema.visibleWhen` 采用宽松 record + `superRefine`（而非重复嵌入递归 `HiddenExprNodeSchema`），
  校验严格度不降（入口非法即报错）。

## 验证

- shared 新增 `P1-2d-2b` **5** 用例（显式行按钮 schema/wrapper/IR 携带；按钮自带值优先+冲突；数组/旧条件不接线 +
  `validateCrudIR` 拒绝非法表达式；SFC 派生 view/edit/delete 消费 + 工具栏动作告警；`isRowButtonVisible` 布尔/函数/
  visibleWhen/坏表达式/优先级）；`actions-detail-wiring.spec` **12/12**、`action-requests.spec` **10/10**。
- shared **1146/1146**；core **778/778**；MCP **456/456**；vue3 **770/770**；adapter-antdv **802/802**；vue2 **470/470**。
- 三端 `es-crud-page` 行按钮透传测试补 `visibleWhen` 断言（vue3 52/13/9 定向 + 全量绿）；`check:eval-freshness` / `check:prd` /
  `check:doc-numbers` / `check:doc-drift` / `check:llms` / `check:tool-surface` / `check:surface-budget` 绿；一致性链 **186/186**。

## 收尾状态

P1-2d（`actionsDetail` 按钮字段 + fragment 对话框显式请求）全部完成。P1-2 仅剩外部项：changeset version/publish、CI、
ai-relay 部署、发布三站、`LLM_API_KEY` eval 重测、vue2 host locale。
