---
"@es-plus/shared": minor
"@es-plus/vue2": minor
"@es-plus/vue3": minor
"@es-plus/adapter-antdv": minor
"@es-plus/mcp-server": patch
---

P1-4b-2c-2b：组合 `@4` 支持 **vue2**（Options API 内联页面）—— component / slot / layout / guard 三端齐备。

## `@es-plus/shared`

- `emitCompositionV4` 不再拒绝 vue2：`target:'vue2'` 生成 Options API 内联 `Page.vue`：
  - `<script>`（非 `<script setup>`）：片段 / 组件 import、`import { evalExpr } from '@es-plus/vue2'`、常量
    `REFS` / `DIALOG_TITLES` / `COMPONENT_IDS` / `MULTI_TABLE` / `WIRES`（JSON，含 guard）；`data()`（tabs 的 `activeTab`）；
  - `methods`：`__guard`（`evalExpr` 求值，异常 fail-closed）、`__dispatch(node, channel, ctx)`（按 WIRES 匹配 from/
    when、guard 门控、目标为 dialog `open` 时传标题 + `(data)=>dispatch(onSuccess)`、`to.model` 映射、行整行透传、
    component emit payload 透传、页面事件统一 `{id,data}` / row-action 转发 / reset 无参）、`onRowAction` / `onQuery` /
    `onSubmit` / `onReset` / `onComponentEmit`；按 `faces.expose` 生成 `refresh`/`reload`/`<camel>Refresh`/`<camel>Reload`/`open`；
  - `<template>`：与 vue3 同构的 layout（stack/grid/tabs + `data-region`）、`<slot name>` / `<slot />`、component 标签 +
    `@emit="onComponentEmit('<id>', '<emit>', $event)"`、片段表/表单事件绑定；`$refs` 与 `REFS` 对齐；
  - 来源注释写回完整 v4 plan（`read_page` 回放逐字节相同）。
- `layoutTemplate` 支持 vue2 绑定变体；组件/slot 无意图、无内省、不生成逻辑的约束不变。
- 旧 @3 `emitComposition`（含 vue2+guard 显式拒绝）保持不变。

## `@es-plus/vue2` / `@es-plus/vue3` / `@es-plus/adapter-antdv`

- 三端对称导出 `evalExpr`（来自 `@es-plus/core`）：@4 生成的 vue2 内联页用它现场求值 guard；宿主手写组合页也可用
  （与 `isHidden` 同一套 JSONLogic 子集 / `validateExpr`）。

## `@es-plus/mcp-server`

- `generate_composition` 的 @4 路由支持 `target:'vue2'`（不再报「vue2 + @4」错误）；工具描述同步；
  `mcp-server.md` 工具表 + 组合小节、`AI-NATIVE-ARCHITECTURE.md` 矩阵 #3 更新。
- 工具面快照与预算：描述微调后仍在前门 30 / full 355 预算内。

## 验证

- `scripts/check-composition-contract.mjs`（扩展 `scripts/lib/composition-v4-guard.mjs`）：新增 **vue2 @4** 用例
  （component + slot + grid + guard，编译走 vue@2.7 compiler-sfc），@4 用例 3 → **4 组**；结构化拒绝把「vue2 + @4」
  换成「vue2 + composable 弹窗」；总结果 **48 组（含 4 组 @4）/ 拒绝 18 + 10**。
- `packages/shared/__tests__/composition-v4-emit.spec.ts`：vue2 用例改为生成 + 模板编译 + Options API/绑定点/guard 断言
  （**4/4**）；`generate-composition.spec.ts` 新增 vue2 @4 工具调用 + `read_page` 回放逐字节相同（**15/15**）。
- shared **1133/1133**；MCP **456/456**；vue2 **470/470**；core/shared/vue2/vue3/antdv 构建通过；
  `check:exports` / `check:api` / `check:readme` / `check:doc-drift` / `check:doc-numbers` / `check:tool-surface` /
  `check:surface-budget` / `check:llms` 绿；一致性链 **185/185**。

## 未包含（P1-4c）

组合页 AI eval 腿（≥20 条：master-detail / 多弹窗 / slot / 不透明组件）进一致性链；`check:eval-freshness` 约束下只增确定性/冻结语料。
