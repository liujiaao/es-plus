---
"@es-plus/mcp-server": minor
---

P1-1d-1：MCP `read_page` 暴露 `CrudPageIR`（`ir: true`）。

## `read_page`（两个 profile 都注册）

- 新增可选参数 `ir?: boolean`（默认 `false`，**默认输出不变**）：为 `true` 时在回读结果后追加
  `## CrudPageIR（es-plus.crud@4）` JSON 段（以及 `losses[]` 投影损失清单）。
- IR 由**读回的 config** 推算：与 `crudIrFromConfig(config).ir` / `generateFromConfig(config, { mode:'schema' }).ir`
  **同一份**（含 `data.list` / `data.write` / `fields`（inQuery/inTable/inForm 显式布尔）/ `buttons` / `dialogs` /
  `table` / `actionsDetail` 等）；可直接喂 `<es-crud-page :ir>`。
- `buildReadPageResult` 对 schema/sfc 页面顺带投影 `ir` / `irLosses` / `irHost`（投影失败记 `irError`，**不拖垮读回**）；
  组合页（`kind:'composition'`）没有单页 CRUD IR：`ir:true` 时明确说明并保留 `compositionPlan` 重放。
- 工具描述与 `ir` 参数 `.describe()` 同步；`tools-list.snapshot.json` 刷新；`check:surface-budget` 绿
  （front-door 26.8 / 27 KB，full 351.3 / 352 KB）；`read_page` 不在 PRD prompt 指纹内 → `check:eval-freshness` 不受影响。

## 文档

- `crud-page.md`「`:ir` 模式」补「从上一轮生成物得到 IR（P1-1d）」；`mcp-server.md` 工具表、`AI-NATIVE` 矩阵 #19 同步。

## 验证

- `read-page-tool.spec.ts` 新增 2 例（**8/8**）：`buildReadPageResult` 的 `ir`（schema/sfc；组合页无 IR）；
  工具默认输出不含 IR、`ir:true` 追加 IR 段与损失、组合页明确说明。
- MCP 全量 **451/451**；`check:tool-surface` / `check:surface-budget` / `check:doc-drift` / `check:doc-numbers` /
  `check:llms` 绿；一致性链 **185/185**。

## 未包含（P1-1d-2）

站点 `:ir` 可运行示例与截图；CLI 暴露 IR（CLI 现无 generate 命令，需新增 `ir` 子命令或随 CLI 重构）。
