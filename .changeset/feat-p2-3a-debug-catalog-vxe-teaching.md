---
"@es-plus/core": minor
"@es-plus/shared": minor
---

P2-3a（开发体验第一批）：`useComposition` **调试三视图**、**错误码速查目录**、vxe `columnConfig` 教学（eval 回归处理）。

## `useComposition({ debug: true })` 三视图（`@es-plus/core`）

- 新增 **`debug?: boolean`** 选项（默认 `false`）：关闭时返回形状与行为**完全不变**（无 `debug` 键、零开销）。
- 开启后返回值多一个 `CompositionDebugSnapshot`：
  - **`resolution`**（组合解析结果）：`behavior` / `nodes` / `defaultTableId?` / `faces`；
  - **`wiring`**（接线）：最终 `wires` + `rowRoutes` / `componentRoutes` / `formRoutes` / `dialogSuccessRoutes` / `pageEvents`
    （行按钮 `when` 与每条接线的 `guard` 原样保留）；
  - **`dispatches`**（请求/派发）：运行时每次行按钮 / 组件 emit / 表单通道 / 弹窗成功 / 页面事件 / `open()` / `expose`
    的 `from → to`；**guard 求值为假**记 `blocked: 'guard'`（目标不被调用、事件不派发）；只保留最近 200 条；
    `debug.clear()` 只清派发记录。
- 导出类型：`CompositionDebugDispatch` / `CompositionDebugRoute` / `CompositionDebugSnapshot`（`@es-plus/core`）。
- 测试：`packages/core/__tests__/composition-runtime.spec.ts` 新增 2 例（debug 关闭无 `debug` 键；三视图 + guard 拦截 +
  clear）；core 全量 **780/780**。

## 错误码速查 + 调试文档（`es-plus-docs`）

- `usage.md` 新增「调试三视图（`debug: true`）」与「错误码速查（P2-3）」：按层列出配置/生成、CRUD IR（`CrudPageIR:` 前缀 +
  `losses[]`）、handoff@1（6 codes）、patch@1（7 codes）、组合接线/运行时（setup 抛错 + guard fail-closed + `visibleWhen`
  fail-closed）、MCP 工具（`isError` / profile），并标注各层文案真源文件。
- 门禁 `scripts/check-debug-catalog.mjs`（`npm run check:debug-catalog`，**19 项**）：从源码 esbuild 打包 `useComposition`
  （命中 `core/build` 即红），验证 debug 关闭/开启、三视图、行按钮/表单/弹窗成功/页面事件/expose/open 派发、guard 拦截
  不调用目标、`clear`；并校验错误码目录覆盖 handoff 6 + patch 7 + `CrudPageIR:` 且这些 code 存在于对应源码。
- 接链：`package.json` script + `check:consistency:legacy`（`check:composition-eval` 之后）+ `guard-groups.mjs`；
  `guards:index` 重生成（169 脚本）；一致性链 **187 → 188 步**；`check:guard-wiring` / `check:api` / `check:exports` /
  `check:composition-contract` / `check:composition-eval` / `check:doc-drift` / `check:llms` 绿。

## eval 回归处理：vxe `columnConfig` 教学（`@es-plus/shared`）

- 根因（第 113 轮全量）：`194-user-toolbar-vue3`（zh/en）要求「vxe 工具栏 + 列宽可拖拽」，gold 为
  `toolbarConfig{export,refresh,custom}` + `columnConfig{resizable:true}`；本次输出漏 `columnConfig`，导致
  `vxeConfig` 66.67%（2/3）< 基线 100% → 回归门红（准确率门 96.28% 已过）；prompt/corpus/ruler 指纹与基线一致，非代码回归。
- 修法：`teaching/table-vxe.ts` 新增 **`VXE_COLUMN_CONFIG_TEACHING`**（vxe 工具栏/列宽拖拽/键盘鼠标校验打印导出等纯 JSON
  options 建模；明确「toolbar 请求不蕴含 columnConfig、列宽拖拽必须发 `columnConfig:{resizable:true}`」），接入 CRUD prompt
  规则（`INLINE_EDITING_TEACHING` 之后）；`@es-plus/shared` 导出；B10b 教学单源块登记。
- `accuracy-baseline.json` 的 `promptFingerprint.crud` 更新为 `48093b349bbc2df3`（`updatedAt 2026-12-16`），使重跑按新
  prompt 与旧 rates 比较；`check:prompt-teaching` / `check:eval-prompt` 绿；`check:eval-freshness` 在重跑完成前为红（预期）。
- **全量重跑 `eval:llm` 进行中**：完成后写回 `last-accuracy.json`/badge、更新基线 rates/source，并跑全量一致性。
