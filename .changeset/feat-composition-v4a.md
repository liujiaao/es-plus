---
"@es-plus/core": minor
"@es-plus/shared": minor
---

P1-4a（`composition@4` 第一批）：组合 v4 计划层 —— 节点种类（fragment / component / slot）+ `layout` + wire `guard` 的归一与校验。

## `@es-plus/core`

- `expr.ts` 新增导出 `validateExpr(node, path?)`：不依赖 model 的 JSONLogic 子集结构校验（与 `evalExpr` 同一套
  `EXPR_OPS` / arity 判据；拒绝未知算子、错 arity、空 `var`、函数/symbol 等非 JSON 值；带路径抛 `ExprEvalError`）。
  生成期即可拒绝非法守卫表达式，不必等运行时；`ExprEvalError` 一并从 core 导出。

## `@es-plus/shared`（`scene/composition-v4.ts`）

- 新增 `normalizeCompositionPlanV4(plan)`（纯函数；发射器/运行时/eval 接线在 P1-4b/c）：
  - **节点**：`kind:'fragment'`（`scene` + `intent`；旧 `{ id, plan }` 形状继续接受并归一 + warning）、
    `kind:'component'`（`component` 归一 `<HostChart>`→`HostChart`；`importFrom` 拒绝 URL/盘符/`..`；
    `manifest{exposes,emits}` 缺省空数组；无意图/无内省/不生成逻辑）、`kind:'slot'`（`slot` 名；`default` 表示默认插槽）；
    节点 id 仍为 kebab-case 且唯一、组件名唯一、role 同作用域唯一、crud 节点拒绝、target 一致性 / vue2+composable 检查沿用 @3 判据。
  - **`layout`**：`stack | grid | tabs` + `regions[{ id, children }]`；`children` 为节点 id 或 `@slot`（默认插槽占位，全页
    至多一次）；每个节点必须**恰好放置一次**（漏放/重复/未知节点/重复 region/非法 region id 均带路径报错）；
    省略 layout 时按声明顺序生成默认 stack（并 warning）。`layoutExplicit` 标记来源。
  - **wire `guard`**：可选 JSONLogic 子集（`validateExpr` 校验 + 可 JSON 序列化），原样保留在归一结果；不满足时该条
    接线不执行（运行时求值在 P1-4b）。`when.rowAction` 必须是源表 `rowButtons` 已声明 key（死分支校验）。
  - **通道校验**：component 的 `from` 通道必须 ∈ `manifest.emits`、`to` 通道必须 ∈ `manifest.exposes`；slot 无通道
    （作为端点直接报错）；fragment 的通道按 `ARTIFACT_RUNTIME`（`from` ∈ emits ∪ success.name；`to` ∈ invokable）；
    `to.model` 仍要求 `$row.<字段>` 路径；未知键不静默忽略。
- 导出 `COMPOSITION_V4_CONTRACT = 'es-plus.composition@4'`、`COMPOSITION_LAYOUT_TYPES`、`COMPOSITION_DEFAULT_SLOT` 与全部
  v4 类型（`CompositionPlanV4` / `CompositionNodeV4` / `CompositionLayoutV4` / `CompositionWireV4` / `NormalizedCompositionV4` 等）。

## 未包含（P1-4b / P1-4c）

- **P1-4b**：`emitComposition` 切换到 `es-plus.composition@4`：component/slot 节点页面生成（三端）、`layout` 渲染、
  wire `guard` 在生成页与 `useComposition` 运行时求值（复用 `validateExpr` / `evalExpr`）；`generate_composition` 工具
  形状、`composition-source` 回读、provenance 重建与三端编译守卫。
- **P1-4c**：组合页 AI eval 腿（≥20 条：master-detail / 多弹窗 / slot / 不透明组件）+ 逐通道「接上或升级为页面事件」
  守卫扩展 + 组合 eval 进一致性链。

## 验证

- 新增 `packages/shared/__tests__/composition-v4.spec.ts` **10/10**：旧 @3 节点归一与 warning / 三节点与 manifest 缺省 /
  layout 合法与非法（类型/空/重复/漏放/多放/@slot 两次）/ 节点非法（crud、kind、component、importFrom、重复名、slot、未知键）/
  target 与 vue2 弹窗、role 唯一 / 通道校验（component emit·expose、slot 端点、死分支 rowAction、未知节点、未知键）/
  guard 合法·非法（未知算子、arity、空 var、函数）/ `to.model` 与旧 wire。
- shared 全量 **1119/1119**（根 cwd）；core 新增 `validateExpr` + `ExprEvalError` 导出；`check:exports` / `check:api` /
  `check:readme` / `check:contract` / `check:doc-drift` / `check:render-plan` 绿；一致性链 **185/185**。
- 本批不改变任何既有生成物 / 工具面 / prompt（contract 常量仍为 `es-plus.composition@3`，发射器在 P1-4b 切换）。
