---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：操作列同时接受 `prop: 'operate'` 与 `prop: 'action'`（D1）。

AI 契约（CrudPage schema 模式）约定操作列 `prop: 'action'`，而三端渲染器此前只认字面量
`'operate'` —— 按约定写出的 `{ prop: 'action', btns: [...] }` 被当成普通数据列，行内按钮
一个都不渲染，也没有告警。

- core 新增 `isOperationColumn(col)` 与 `OPERATION_COLUMN_PROPS`，三端表格（默认引擎 / vxe /
  antdv 适配列）与 CSV 导出统一经由它判定；
- `'operate'` 仍按名字判定（与历史行为一致）；`'action'` 同时是常见业务字段名，因此只有
  **同时带 `btns` 数组**时才视为操作列，否则照常作为数据列显示与导出；
- AI 契约、生成器与已生成代码无需改动。
