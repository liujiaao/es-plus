---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
---

跨页选择状态机下沉 core（WP-C5 燃尽第二项）：`use-table-selection` 共享行 39 → 2。

## 缺陷

vue3 / vue2 两份 `use-table-selection.ts`（143 / 146 行）除 `ref` / `nextTick` 的来源
（`vue` vs `vue-compat`）**逐字相同** —— 典型的三端副本。选择集合的合并、去重、回显、
回收本来全在 core 的纯函数里（D7 已沉淀），缺的只是「把纯函数接到响应式状态上」的胶水。

## 收敛

core 新增 `createTableSelectionBridge(deps, rowkeyInput, cacheInput)`（`table-selection-bridge.ts`）：

- **不 import 任何框架**：`ref` / `nextTick` 由调用方注入；
- 返回类型用泛型 `R` 保留调用方的 ref 类型，模板/computed 里照常用 `.value`；
- 对外 API 与三端原 composable 逐项一致（含 D7 的 `removeSelection` / `pruneSelection`）。

vue3 / vue2 各自缩成约 20 行绑定层，**唯一差别是那一行 import**。

antdv **不动**：它有真正的差异（声明式 `rowSelection`、`selectedRowKeys` 镜像、
`toggleRowSelection` 的无 rowkey 告警与 no-op 语义、`clearSelection` 与 `clearAllSelection`
不同语义）。为收敛而抹平这些差异是倒退 —— 已在守卫里以「语义不同」保留。

## 指标

- `use-table-selection` 三端共享行：**39 → 2**；
- 三端共享行合计：**198 → 161**（占并集 14.5%）；
- 守卫棘轮随之收紧（39→2、198→161），两条「请下调」提醒按设计触发。

## 一个连带的指针漂移（被守门人抓住）

`capability-witnesses.data.mjs` 里 vue2 的 `cachePageSelection` 见证用**源码锚点**
（`restoreSelectionForPage\(` 出现在 `packages/vue2/src/composables/use-table-selection.ts`）。
逻辑搬到 core 后该锚点失效，`check:capability-witnesses` 立刻红（`锚点未命中`）。

修法是把指针指向真正落地的地方（`packages/core/src/table-selection-bridge.ts`）并写明原因 ——
**指向已删掉的本地实现会让见证变假**，这正是这类「证词」最该守住的。

修的过程还踩了一次自己的坑：替换脚本里的正则转义被模板吃掉一层，写成了
`'restoreSelectionForPage\('`（编译出未闭合分组 `(`），守卫报 `pattern 不是合法正则`。
文件里需要的是 `\\(`。

## 测试

`packages/core/__tests__/table-selection-bridge.spec.ts` 9 条，重点钉 D7 修过的三条语义：

- **rowkey 当场读**：getter 在运行期切换后开始真正跨页累积（快照实现会一直用旧键）；
- **回收同时清缓存**：`removeSelection` 后再次触发变化，被删行**不得复活**；
- **`isInitChange` 必须复位**：残留 `true` 等于「用户再也选不中任何行」；
  另含 `pruneSelection` 只清当前页、`cachePageSelection=false` 退化为单页、
  无 tableRef 不挂起、`handleSelectData` 回显只勾命中行。

反向验证：把 rowkey 改成快照 → 「rowkey 是 getter → 运行期切换生效」精确红。
