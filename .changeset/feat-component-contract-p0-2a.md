---
"@es-plus/vue3": minor
"@es-plus/core": patch
"@es-plus/adapter-antdv": patch
---

P0-2a（组合审计落地第二批）：组件契约补齐——类型化句柄、es-dialog defineExpose、`selection-change` 显式 emit。

## 依据（先核对源码，两处推翻了原计划）

1. **不能只给 vue3 加 `defineEmits(['selection-change'])`**：`scripts/renderer-contract.mjs` 把
   `selection-change` 登记为 vue3/vue2 的 **forwarded**（内层原生事件经 attrs 透传），并规定
   「已登记 forwarded 的端不得再声明它（投递方式互斥）」。只加声明会造成**双触发**
   （宿主 `onSelectionChange` 仍被 `tableBindAttrs`/`vxePassthroughAttrs` 传给内层表格）。
   → 正确做法是**同时改投递**：vue3 改为显式 emit，并把 `onSelectionChange` 从两条透传管道剔除；
   vue2 保持 `$listeners` 透传（不改）；antdv 一直显式 emit。
2. **三端 expose 面实际一致**（table 22 项 / form 8 项），只是 `Es*Instance` 类型落后（只写了
   10 / 3 项）。所以类型对齐是「补真话」，无需三端分叉。

## 改动

### 1) `EsTableInstance` / `EsFormInstance` 对齐真实 expose（core + vue3 + antdv）
- `EsTableInstance` 10 → **22** 项：补 `getSelectionRows` / `removeSelection` / `scrollToRow` /
  `getUpdateRecords` / `getInsertRecords` / `getRemoveRecords` / `revertData` / `clearActived` /
  `clearValidate` / `validate` / `vxeInstance` / `requestError`；
- `EsFormInstance` 3 → **8** 项：补 `validateField` / `scrollToField` / `getFormRef` /
  `formItmeRequestInstance` / `syncA11y`；
- `clearValidate` 签名补可选 `props`（与实现一致）；三端成员名一致（`check:exports` 成员级比对通过）；
- `packages/mcp-server/bundled/types.d.ts` 由 `bundle-types` 重新生成（不手改）。

### 2) `EsDialog`：运行时 `instance.exposed` → `defineExpose`
- 语义完全等价，但编译产物 d.ts 现在真的带 `close / closed / toggleFullscreen / doClose`（此前暴露位是 `{}`）；
- `scripts/check-exposed-api.mjs` 的 vue3 EsDialog 锚点同步改为 `defineExpose({`；
- 新增 `es-dialog-expose.spec.ts`：模板 ref 上四个方法可调用、`close()` 走闸门回写 `update:visible=false`。

### 3) `selection-change`：vue3 显式 emit（先更新内部选区，再派发）
- `defineEmits` 增加 `'selection-change': [rows]`；三条引擎链路统一走 `notifySelectionChange`：
  先 `handleSelectionChange(...)` 再 `emit('selection-change', rows)`，**只触发一次**；
- `tableBindAttrs` 与 `VXE_SKIP_EVENTS` 剔除 `onSelectionChange`，避免与原生事件双触发；
- `renderer-contract.mjs`：删除 `forwarded.vue3['selection-change']`，并在「已裁决偏差」登记原因；
- `check-site-api-drift.mjs`：`FORWARDED_EVENTS['selection-change']` 只保留 vue2；
  `VUE3_COMPONENTS['es-table'].forwarded` 移除（文档事件表现与 `defineEmits` 直接对账）；
- `component-doc.data.ts` 的 `selection-change` 描述补一句「回调里可同步读 `getSelectionRows()`」。

## 验证

- **vue3 单测 755/755**（新增 2 组：selection-change 显式 emit 时序/载荷/单次；dialog expose）；
- **真实浏览器 e2e 7/7**（`table-vue3.spec.ts`：新增「选择事件单次触发 + 回调内 getSelectionRows() 已同步」
  用例；排序/分页/导出/行内编辑/空态全过）；
- 守卫：`check:exports` / `check:parity` / `check:api` / `check:threeway` / `check:component-api` /
  `check:site-api-drift` / `check:option-shape` 全绿；
- **一致性链 185/185**；core/vue3/antdv/vue2 构建通过。
