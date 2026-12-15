---
"@es-plus/core": minor
"@es-plus/vue3": minor
"@es-plus/adapter-antdv": minor
"@es-plus/vue2": minor
"@es-plus/mcp-server": patch
---

P1-1b（统一模型第二批）：`<es-crud-page :ir>` 运行时 —— 三端接受单一 `CrudPageIR`，写请求由 `data.write` 自动执行。

## 运行时

- **`:ir` prop（三端）**：`schema` 与 `ir` 二选一（同时传 / 都不传 → 渲染期明确抛错）。
  `:ir` 模式内部 `bindCrudIrSchema(ir, hooks)` → `toCrudPageSchema(ir)` 得到与 `:schema` **同一份**
  `CrudPageSchema`，再走同一条渲染路径；不另写模板。`schema` 变为可选，`CrudPageProps` 增加
  `ir?: CrudPageIR`、`schema?: CrudPageSchema`。
- **写请求自动执行**：
  - 弹窗确认 → `data.write[弹窗 key]`（`body:'form'`；成功后 `context.close()`；失败保持弹窗打开并提示）；
  - 无 `dialogKey` 的行按钮 → `data.write[key]`（`body:'row'`）；工具栏 / 表格工具栏按钮 → `data.write[key]`
    （`body:'form'` 为查询模型）；
  - 键取值与组件既有分派一致：行按钮 `key || name`，工具栏 `key || actionType || name`，弹窗用弹窗 key；
  - 没有 `data.write[key]` 的弹窗/按钮保持原行为（宿主 `@btn-click` / legacy emit），不猜。
- **`onSuccess`**：缺省 `refresh`（保留条件重取当前页）；`reload` 回第 1 页；`patch-row` 不重取 ——
  有 `row` 时把 `form`（对话框编辑）或返回对象（行内写）合并进该行；`none` 不动表格。
- **失败不静默**：错误经目标 UI 库提示（vue3 `ElMessage` / antdv `message` / vue2 `MessageBox.alert`）；
  行/工具栏按钮失败被捕获（不产生 unhandled rejection）；弹窗确认失败会重新抛出以保持打开。
- **既有扩展点**：工具栏/表格按钮复用既有 `BtnConfig.click`（`es-crud-page` 此前从未调用它；P1-1b 起
  在 confirm 之后、dialogKey 之前 `await btn.click(model, { refresh, reload, getSelectedRows, openDialog })`，
  第 2 参传 CRUD 上下文；`:ir` 写请求与宿主自定义 click 都走这里）。`RowBtnContext` / `DialogActionContext` 新增
  `reload: () => void`（回第 1 页重取）。三端 `types.ts` 与组件实现同步。

## 新增 core API

- `runCrudIrWrite(ir, key, { httpRequest, refresh?, reload?, row?, form? })`：`resolveCrudRequest` →
  `httpRequest` → `onSuccess`；缺 `data.write[key]` / URL 参数解析失败 / 请求抛错均原样抛，不执行 onSuccess。
- `bindCrudIrSchema(ir, { httpRequest, refresh?, reload?, onError? })`：把 IR 投影为可喂给
  `<es-crud-page :schema>` 的运行时 schema，并按既有扩展点（弹窗 `onConfirm`、按钮 `click`）挂写请求闭包。
- `CrudRowButtonSpec.hidden` 收紧为**布尔**（表格 operate 列只认 boolean/function；JSONLogic 对象会被当常真）；
  读回时函数/对象 hidden 记 loss。行显隐条件留给 P1-2 `visibleWhen`。
- `toCrudPageSchema` 新增 loss：弹窗有确认按钮（显式 confirm，或省略 `buttons` 时组件自动生成「确定」）但
  `data.write` 无该 key → `dialogs.<key>.write`（`:ir` 会退回宿主 btn-click 事件，不静默假装已接）。

## 验证

- core `crud-ir.spec.ts` **66/66**（新增 `runCrudIrWrite` 9 例 + `bindCrudIrSchema` 7 例 + 行按钮 hidden /
  弹窗无写请求 loss）；core 全量 **744+**。
- vue3 `crud-ir-runtime.spec.ts` **6/6**（真实 EsCrudPage/EsTable/EsForm/useDialog + 内存后端：只给 IR
  渲染列表，新增 POST、编辑 PUT、删除 DELETE+confirm、工具栏写按钮、写失败保持弹窗打开）；
  antdv `crud-ir-runtime.spec.ts` **2/2**；vue2 `crud-ir-runtime.spec.ts` **3/3**（stub 挂载：activeSchema
  投影 + 弹窗/行按钮写请求 + refresh/close）。
- 既有 CRUD 测试无回归：vue3 82/82、antdv 51/51、vue2 9/9；三端构建通过。
- `usage`/`crud-page.md`/`component-doc.data.ts`/MCP `get-component-api` 同步 `:ir` 与 `CrudPageProps`。

## 未包含（P1-1c，下一批）

`render-plan` 升级为对账 `IR × 两个投影`（漏登记即红）；`ir→schema` 与 `mode:'schema'` 生成物在 e2e 下
按钮/列/弹窗/请求次数逐项等价（生成 wrapper + 同一内存后端浏览器对比）；`generate_crud`/`generateFromConfig`
直接产出 IR；文档示例与截图。
