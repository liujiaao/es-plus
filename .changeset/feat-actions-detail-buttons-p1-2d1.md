---
"@es-plus/shared": minor
"@es-plus/mcp-server": patch
---

P1-2d-1：`actionsDetail.confirm / permissionValue` 接线到按钮面（`visibleWhen` 与 fragment 对话框显式请求仍待后续）。

## 接线范围

- **显式按钮面**（`toolbarBtns` / `tableBtns` / `operationColumn.btns`）：按动作 key（`key` / `dialogKey` /
  `actionType` / `name`）匹配的按钮自动合并 `confirm` / `permissionValue`；进入 schema 产物、wrapper、SFC（显式面）与
  `:ir`（`crudIrFromConfig` / `generateFromConfig().ir`）。
  - **按钮自带值优先**：显式按钮已有不同值时不被覆盖，生成冲突告警（`按钮值优先，未覆盖`）；
  - `applyActionsDetailToButtons(config)`（`@es-plus/shared` 内部导出）在 `generateFromConfig` 的入口归一步骤中执行，
    `pageSource` 记录的是**生效配置**（回读再生成幂等）。
- **SFC 派生按钮**：`add` / `export` / `import`（`queryBtns`）与 `view` / `edit` / `delete`（`buildActionBtns`）
  直接消费 `actionsDetail`；`permissionValue` 优先于旧的 `config.permissions`；`confirm` 作为按钮字段发射；
  `delete.confirm` 为字符串时进入确认块文案、为 `false` 时跳过确认（`async handleDelete` 直接 `runAction`）；
  schema wrapper 的 `handleDelete` 同样响应 `delete.confirm` 字符串 / `false`。
- **schema/IR 派生按钮**（没有显式按钮）：不静默 —— 告警明确要求「在 `toolbarBtns` / `tableBtns` /
  `operationColumn.btns` 显式声明 key」；SFC 模式下标准动作（add/view/edit/delete/export/import）已被派生按钮消费，
  不再误报。
- `visibleWhen` 仍显式告警（行按钮条件显隐需运行支持，当前不生效）。
- `ActionDetailSchema` 的 `confirm` / `permissionValue` 描述更新为「已接线 + 按钮值优先」；`tools-list.snapshot.json` 刷新
  （实测仍在前门 30 / full 355 预算内）。

## 验证

- 新增 `packages/shared/__tests__/actions-detail-wiring.spec.ts` **7/7**：显式按钮面（schema + IR，含 dialogKey/table/row 匹配）；
  按钮自带值优先 + 冲突告警；schema/IR 派生按钮告警 + `visibleWhen` 仍告警；SFC queryBtns 与行按钮消费 actionsDetail
  （confirm / permissionValue / delete 文案）；`delete.confirm=false` 跳过确认（SFC + schema wrapper）。
- `action-requests.spec.ts` 更新为 P1-2d 语义（10/10）；shared 全量 **1140/1140**；MCP 全量 **456/456**；
  `check:eval-freshness` / `check:prd` / `check:eval-prompt` 绿（未改已测量 prompt 指纹）；`check:surface-budget` /
  `check:tool-surface` / `check:doc-drift` / `check:doc-numbers` / `check:llms` 绿；一致性链 **186/186**。
- 文档：`crud-page.md` actionsDetail 小节更新为「按钮级字段（P1-2d）」接线说明。

## 未包含（P1-2d-2）

`actionsDetail.visibleWhen`（行按钮 JSONLogic 条件显隐的运行支持）；fragment 对话框 `open(title,row)` 的「`'新增'` → POST」
标题约定兼容路径（需在不改已测量 fragment prompt 输入的前提下提供显式请求覆盖）。
