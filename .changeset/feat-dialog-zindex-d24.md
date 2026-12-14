---
"@es-plus/core": minor
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

D24：给三端 `es-dialog` 加 z-index 策略（我们自己的 dialog 之间保证「后开的在上」）。

## 缺陷（已确认）

三端 dialog 组件（606 / 816 / 683 行）**没有任何 z-index 管理**（grep 零命中）。
多层弹窗（A 打开 B）时顺序取决于底层 UI 库内部行为；与 `useDialog` 命令式 API 混用时，
可能出现「新弹窗在老弹窗下面」。

## 修法（决策文档里的方案 B，不做方案 A）

`packages/core/src/z-index.ts`（新）：

- `Z_INDEX_BASE = 2000`，首个号码 2001；
- `nextZIndex()` 自增并记入活跃集合 → **后取的号码一定大于未归还的旧号码**；
- `releaseZIndex(z)` 归还（重复/未知号码是空操作），活跃集合清空时基准复位（长跑不无限增长）；
- `resetZIndex()` 测试用。

三端接入（结构一致，均为 `dialogZIndex` ref + 幂等 acquire/release）：

- 取号：`visible` false→true（含 `immediate` 与 SSR hydrate 后的补取）；SSR 下（无 `window`）不取；
- 归还：true→false 归还，`onBeforeUnmount` 兜底；
- 下发 prop：vue3 `ElDialog/ElDrawer` 的 `zIndex`；antdv `a-modal/a-drawer` 的 `zIndex`；
  vue2 `el-dialog/el-drawer` 的 `zIndex`（`Popup` mixin 声明了它，`PopupManager` 会采用）；
- **不接管**底层库的全局 z-index 上下文（那是方案 A，与 popup 层级冲突风险高）。
  已知边界：宿主绕过本组件直接开原生 dialog 时，号码区间可能重叠。

## 验证

- core 单测 **681**（675 + 新增 6：递增 / 基准高于库 / 归还后仍大于活跃旧号 /
  未知与重复归还被忽略 / 栈空复位 / reset）；
- vue3 752 / vue2 467 / adapter-antdv 797 全绿（无回归）；
- vue3 typecheck 通过；
- **反向验证**：把 `nextZIndex()` 改成固定返回基准+1 → core 3 条断言红
  （含 `expected 2001 to be greater than 2001`），还原后 681 全绿。
