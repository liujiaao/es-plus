---
"@es-plus/mcp-server": minor
---

P1-4b-2c-1：`generate_composition` MCP 入口支持 **@4**（component / slot / layout / wire guard）并路由 `emitCompositionV4`。

## 工具（`generate_composition`）

- 节点形状扩展（旧 `{ id, role?, scene, intent }` 继续接受、行为逐字节不变）：
  - `{ kind:'fragment', scene, intent }`（显式 @4 片段；`kind` 省略即旧形状）；
  - `{ kind:'component', component, importFrom, manifest:{exposes,emits} }`（不透明宿主组件，无意图/无内省/不生成逻辑）；
  - `{ kind:'slot', slot }`（`default` → `<slot />`）。
- 新增入参 `layout`：`{ type:'stack'|'grid'|'tabs', regions:[{id, children}] }`（children = 节点 id 或 `@slot`；每个节点恰好放置一次；省略即默认 stack）。
- wire 新增 `guard`（JSONLogic 子集；运行时上下文 `{action,node,row,payload}`；不满足不执行）。
- 路由：显式 `kind` / `component` / `slot` / `layout` 任一出现 → `emitCompositionV4`（`es-plus.composition@4` 信封，含
  `layout` / `components` / `slots`）；纯旧形状仍走 `emitComposition`（`es-plus.composition@3`）。
- 结构化拒绝原样透出：未知 component emit（manifest 未声明）、layout 漏放/多放、vue2 + @4、非法 guard 等均 `isError` 且无文件/信封。
- `read_page` 回读的 v4 `compositionPlan` 可原样重放：`Page.vue` 逐字节相同（新增测试钉住）。
- 工具描述与入参 `.describe()` 同步；`tools-list.snapshot.json` 刷新；`_artifact-content` 接受 `CompositionV4Envelope` 且 contract 描述改为
  `es-plus.artifact@2 or es-plus.composition@3/@4`。

## 工具面 / 文档

- 实测增长：front-door **26.8 → 29.1 KB**、full **351.3 → 353.7 KB**（`generate_composition` 单工具 7.3 → 9.7 KB）。
  按实测重定预算线：front-door 27 → **30**、full 352 → **355**（余量 ~0.9 / ~1.3 KB；棘轮照旧只许降）。
- `README.md` / `README.en.md` 数字改为 `~353.7 KB` → `~29.1 KB`；`server.json` 改为 `~354 KB` → `~29 KB`（均与实测同源）。
- `es-plus-docs/src/docs/mcp-server.md` 工具表 + 「generate_composition」小节补 @4 说明；`AI-NATIVE-ARCHITECTURE.md` 矩阵 #3 与标题同步。

## 验证

- `packages/mcp-server/__tests__/generate-composition.spec.ts` 新增 4 例（**14/14**）：@4 工具调用（信封/页面/guard/auto-upgrade）；
  `read_page` → `compositionPlan` 原样重放逐字节相同；未知 emit / 漏放节点 / vue2 结构化拒绝；旧形状仍 @3。
- MCP 全量 **455/455**；`check:surface-budget`（29.1 / 30、353.7 / 355）、`check:tool-surface`、`check:doc-drift`、`check:doc-numbers`、
  `check:llms` 绿；一致性链 **185/185**。

## 未包含（P1-4b-2c-2 / P1-4c）

vue2 的 @4 内联页面（layout/slot/component + inline guard）、`check-composition-contract` 的 @4 扩展；P1-4c 组合页 AI eval 腿（≥20 条）。
