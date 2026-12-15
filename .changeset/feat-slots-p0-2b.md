---
"@es-plus/vue3": minor
"@es-plus/vue2": minor
"@es-plus/adapter-antdv": minor
---

P0-2b-3（组合审计落地第五批）：slot 矩阵补齐——`EsTable` `empty` 槽 + `EsDialog` `title` 槽。

## 为什么（S-07 / S-06）

- `EsTable`：三种引擎对空态的处理不一致 —— vxe / 虚拟引擎**已经**通过 `parent-slots` 消费宿主传的 `#empty`
  （`namedParentSlots['empty']`），但默认引擎（vue3/vue2 的 `el-table`、antdv 的 `a-table`）把内建空态
  **硬编码**在 `#empty` / `#emptyText` 里，宿主传 `#empty` 在默认引擎上被静默忽略；`defineSlots` 也只声明了
  `default`，模板 ref/类型层面看不到 `empty`。
- `EsDialog`：`title` 槽只有 antdv 有，vue3 / vue2 只能走 `renderHeader` 整块替换头部（会丢掉内置全屏/关闭按钮），
  同一个组件能力三端不对称。

## 改动

### `EsTable` `empty` 槽（三端）
- vue3：`#empty` 内建空态外包 `<slot name="empty">`（不传回退原空态）；`defineSlots` 增加 `empty?: () => any`。
- antdv：`#emptyText` 内建空态外包 `<slot name="empty">`；vxe 分支维持既有 `namedParentSlots['empty']` 逻辑。
- vue2：`#empty` 内建空态外包 `<slot name="empty">`；vxe 分支同样经 `parentSlots` 消费。
- 结果：默认引擎与 vxe / 虚拟引擎对 `#empty` 的语义一致——**传了用它、不传用内建**。

### `EsDialog` `title` 槽（三端同形）
- vue3 / vue2：`<span class="dialog-title"><slot name="title">{{ title }}</slot></span>`（不传回退 `title` prop）。
- antdv：本来就有 `<slot name="title">{{ dialogTitle }}</slot>`，本次补文档与测试对齐。
- `renderHeader` 仍优先于 `title` 槽（自定义整块头部）；内置全屏/关闭按钮保留。

### 文档与示例
- `component-doc.data.ts`：es-table Slots 表补 `empty`；es-dialog Slots 表补 `title`；`title` prop 说明同步
  （不再写「或 antdv 的 title 插槽」，改「title 插槽（三端同形）」）。
- 声明式弹窗示例 `dialog/14-declarative` 增加 `#title` 槽：标题随表单姓名联动（`声明式弹窗 · 张三`），
  演示插槽的响应式；示例描述同步；`llms` 生成物（es-table.md / es-dialog.md）重生成。

## 验证

- 单测（含既有 dialog/table 回归）：
  - vue3 **94/94**（新增 `es-table.spec` empty 槽 1 例、`es-dialog-slots.spec` 2 例）；
  - antdv **20/20**（新增 `es-dialog-slots.spec` 2 例：真实 a-modal + document.body，回退/自定义）；
  - vue2 **57/57**（既有 dialog/table；title 槽由浏览器 e2e 验收）。
- **真实浏览器 e2e 29/29**：
  - `table-vue3.spec.ts` 8/8、`table-antdv.spec.ts` 13/13：新增「empty 插槽：宿主提供 #empty 时替换内建空态」
    （`?empty=1&emptySlot=1`；自定义内容可见、内建 `.es-empty` / `.es-table__empty` 不再出现）；
  - `vue2-crud.spec.ts` 8/8：新增「dialog title 插槽（vue2）：自定义标题替换默认标题」（真实 Element UI 弹窗）。
- **文档站浏览器验收 5/5**：打开声明式弹窗 → 标题渲染 `声明式弹窗`；填姓名后同步变为 `声明式弹窗 · 张三`；
  无本站资源失败、无 JS 错误；截图 `.tmp-p02b3/shots/dialog-title-slot.png`。
- 守卫：`check:component-api` / `check:feature-coverage` / `check:token-references` / `check:demo-residue` /
  `check:example-inline-style` / `check:parity` / `check:site-api-drift` / `check:api` / `check:threeway` /
  `check:llms` / `check:sitemap` 全绿；三端构建通过；**一致性链 185/185**。
