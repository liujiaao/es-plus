---
"@es-plus/shared": patch
"@es-plus/mcp-server": patch
---

P1-2d 遗留小清理：文档口径 / 历史段落 / `RowBtnSchema.hidden` / `visibleWhen` 三端真实浏览器 e2e。

## 内容

- **`crud-page.md` `patch-row` 口径修正**：删掉「`onSuccess:'patch-row'` 在生成物暂按 `refresh` 处理」的过期描述 ——
  生成器 `runAction` 已实现 `patch-row` 就地合并（与 `:ir` 同语义）。
- **`ES-PLUS-DEFECT-STATUS.md` 尾部历史段落标注**：P1-4b 途中 / P1-2d 早期遗留的「下一步 / 剩余」笔记加「历史记录」
  块引用（当前状态以上方最新完成块为准），避免与已完成状态冲突。
- **`RowBtnSchema.hidden` 纳入配置契约**：`StructuredCrudConfig` 的显式行按钮现正式接受 `hidden: boolean`（配置 JSON 仅布尔；
  按行函数用于手写 `CrudPageSchema` / SFC）。此前写 `hidden: true` 会触发 `collectUnknownKeys`「未知键会被忽略」告警，
  而 schema 实际原样透传 —— 告警与行为不一致；现在不再误报，schema / IR 均保留，`validateCrudIR` 通过。
  `crud-page.md` 行按钮属性表同步注明「配置 JSON 仅布尔」。
- **`visibleWhen` / `hidden` 三端真实浏览器 e2e**（补 P1-2d-2b 的运行时验证缺口）：
  - fixture：`__tests__/e2e-runtime/table/src/ParityApp.vue`（vue3 + antdv 共用）与 `vue2/src/ParityApp.vue` 新增
    `#case-visible-when` 表（待审行 / 已批行 / 已关行；审批 = `row.status` 表达式、查看 = `status` 表达式、编辑 = hidden 函数、
    删除 = hidden 布尔）；
  - 新 spec `__tests__/e2e-runtime/tests/visible-when.spec.ts`：按行断言真实 DOM 中按钮有无；
  - Playwright 配置：`visible-when` 纳入 `vue3-table` / `antdv-table`，`vue2` 项目默认包含；spec 按 project 显式选择 `?lib=`，
    确保 antdv 腿真正跑 antdv 渲染器（不依赖 `parity-table` 的默认 lib）。
  - 结果：**3/3**（vue2 / vue3-table / antdv-table，真实 Chromium + 真实 Element Plus / Ant Design Vue / Element UI）。
- `tools-list.snapshot.json` 刷新（`RowBtnSchema.hidden` 进 configShape）。

## 验证

- shared **1147/1147**（`actions-detail-wiring` 新增 hidden 契约用例 → 13/13）。
- Playwright `visible-when.spec.ts`：**3/3**。
- `check:surface-budget` / `check:tool-surface` / `check:doc-numbers` / `check:doc-drift` / `check:llms` 绿；
  一致性链 **186/186**。
