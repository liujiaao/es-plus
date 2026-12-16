---
"@es-plus/core": minor
"@es-plus/shared": patch
---

P1-4b-1：组合 wire `guard`（JSONLogic 子集）—— 计划校验、生成物与 `useComposition` 运行时门控（vue3 / antdv；vue2 显式拒绝）。

## `@es-plus/core`

- `CompositionWire` 新增 `guard?: unknown`（JSONLogic 子集，与 `isHidden` 同一套 `EXPR_OPS`）。
- `deriveCompositionWiring`：显式 wire 允许 `guard` 键，用 `validateExpr` 校验（未知算子 / 错 arity / 函数等非 JSON 值
  带路径报错）+ 可 JSON 序列化校验；显式 wires 原样保留 guard（派生 wires 仍无 guard）。
- `useComposition` 运行时：`normalizeWire` 接受 `guard` 并在执行前求值（缺省通过、求值异常按不通过）；
  门控点覆盖 **row-action**（上下文 `{ action:'row-action', node, row: payload.row, payload }`）、**dialog onSuccess**
  （`{ action:'onSuccess', node, row: data, payload: data }`）、**form query/submit**（`{ action: channel, node, row: undefined, payload: model }`）；
  guard 不满足时该条接线不执行（dialog 的 hostCallback 仍由宿主回调照常触发）。

## `@es-plus/shared`

- `planComposition` 保留合法 guard 到 `analysis.wires`（生成页 wires JSON、组合信封 `wires[]`、fingerprint 一并纳入）。
- **vue2 + guard 显式报错**（`emitComposition` → `isError`；`planComposition` 抛错）：vue2 是内联页面，guard 接线在
  P1-4b-2，先拒绝而不是静默忽略；vue3 / antdv 运行时页已由 `useComposition` 门控。

## 验证

- 新增 `packages/shared/__tests__/composition-guard.spec.ts` **6/6**：合法 guard 保留 / 非法 guard 拒绝；emit(vue3) 页面与
  信封带 guard 且指纹随 guard 变化；vue2 显式拒绝；运行时 row-action / form / dialog 三处门控（不满足不执行、满足才执行）。
- shared 全量 **1125/1125**；core / shared 构建通过；一致性链 **185/185**。

## 未包含（P1-4b-2）

component / slot 节点与 `layout` 的页面生成（三端）、`es-plus.composition@4` 版本切换与 `generate_composition` 工具形状；
vue2 内联页面的 guard 接线；`composition-source` 回读/provenance 对 v4 的适配；P1-4c 组合 eval 腿与逐通道守卫。
