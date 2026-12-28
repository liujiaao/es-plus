# @es-plus/vue2

## 1.8.0

### Minor Changes

- ee2dc2e: Public type hardening (`FormItemOptionOf<T, Attrs>`, `EsFormModel<T>`, 46 contract types) plus vue2/antdv SSR and three-end loading parity tests; vue2 vxe parent-slot handling now filters undefined entries.

### Patch Changes

- Updated dependencies [ee2dc2e]
  - @es-plus/core@1.7.0

## 1.7.1

### Patch Changes

- 启用 TypeScript `strict`：修复 render prop / 对话框返回类型 / checkbox handler / #file 插槽等类型问题；`@es-plus/vue3` 的 `FormItemOption` 统一为 `@es-plus/core` 单源（公开类型现与 core 一致）；运行时行为不变。

## 1.7.0

### Minor Changes

- fb7b196: P1-4b-2c-2b：组合 `@4` 支持 **vue2**（Options API 内联页面）—— component / slot / layout / guard 三端齐备。

  ## `@es-plus/shared`

  - `emitCompositionV4` 不再拒绝 vue2：`target:'vue2'` 生成 Options API 内联 `Page.vue`：
    - `<script>`（非 `<script setup>`）：片段 / 组件 import、`import { evalExpr } from '@es-plus/vue2'`、常量
      `REFS` / `DIALOG_TITLES` / `COMPONENT_IDS` / `MULTI_TABLE` / `WIRES`（JSON，含 guard）；`data()`（tabs 的 `activeTab`）；
    - `methods`：`__guard`（`evalExpr` 求值，异常 fail-closed）、`__dispatch(node, channel, ctx)`（按 WIRES 匹配 from/
      when、guard 门控、目标为 dialog `open` 时传标题 + `(data)=>dispatch(onSuccess)`、`to.model` 映射、行整行透传、
      component emit payload 透传、页面事件统一 `{id,data}` / row-action 转发 / reset 无参）、`onRowAction` / `onQuery` /
      `onSubmit` / `onReset` / `onComponentEmit`；按 `faces.expose` 生成 `refresh`/`reload`/`<camel>Refresh`/`<camel>Reload`/`open`；
    - `<template>`：与 vue3 同构的 layout（stack/grid/tabs + `data-region`）、`<slot name>` / `<slot />`、component 标签 +
      `@emit="onComponentEmit('<id>', '<emit>', $event)"`、片段表/表单事件绑定；`$refs` 与 `REFS` 对齐；
    - 来源注释写回完整 v4 plan（`read_page` 回放逐字节相同）。
  - `layoutTemplate` 支持 vue2 绑定变体；组件/slot 无意图、无内省、不生成逻辑的约束不变。
  - 旧 @3 `emitComposition`（含 vue2+guard 显式拒绝）保持不变。

  ## `@es-plus/vue2` / `@es-plus/vue3` / `@es-plus/adapter-antdv`

  - 三端对称导出 `evalExpr`（来自 `@es-plus/core`）：@4 生成的 vue2 内联页用它现场求值 guard；宿主手写组合页也可用
    （与 `isHidden` 同一套 JSONLogic 子集 / `validateExpr`）。

  ## `@es-plus/mcp-server`

  - `generate_composition` 的 @4 路由支持 `target:'vue2'`（不再报「vue2 + @4」错误）；工具描述同步；
    `mcp-server.md` 工具表 + 组合小节、`AI-NATIVE-ARCHITECTURE.md` 矩阵 #3 更新。
  - 工具面快照与预算：描述微调后仍在前门 30 / full 355 预算内。

  ## 验证

  - `scripts/check-composition-contract.mjs`（扩展 `scripts/lib/composition-v4-guard.mjs`）：新增 **vue2 @4** 用例
    （component + slot + grid + guard，编译走 vue@2.7 compiler-sfc），@4 用例 3 → **4 组**；结构化拒绝把「vue2 + @4」
    换成「vue2 + composable 弹窗」；总结果 **48 组（含 4 组 @4）/ 拒绝 18 + 10**。
  - `packages/shared/__tests__/composition-v4-emit.spec.ts`：vue2 用例改为生成 + 模板编译 + Options API/绑定点/guard 断言
    （**4/4**）；`generate-composition.spec.ts` 新增 vue2 @4 工具调用 + `read_page` 回放逐字节相同（**15/15**）。
  - shared **1133/1133**；MCP **456/456**；vue2 **470/470**；core/shared/vue2/vue3/antdv 构建通过；
    `check:exports` / `check:api` / `check:readme` / `check:doc-drift` / `check:doc-numbers` / `check:tool-surface` /
    `check:surface-budget` / `check:llms` 绿；一致性链 **185/185**。

  ## 未包含（P1-4c）

  组合页 AI eval 腿（≥20 条：master-detail / 多弹窗 / slot / 不透明组件）进一致性链；`check:eval-freshness` 约束下只增确定性/冻结语料。

- e749c24: P1-1b（统一模型第二批）：`<es-crud-page :ir>` 运行时 —— 三端接受单一 `CrudPageIR`，写请求由 `data.write` 自动执行。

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

- d9ee3c3: P1-2a（声明式请求第一批）：`defineCrudService` —— 接后端三件套 + 错误三通道收敛。

  ## 新增 API（`@es-plus/core`，三端与 shared 再导出）

  `defineCrudService(options)` 把 CRUD 接后端的三件套（`httpRequest` / `apiParams` / `configTableOut`）与错误处理
  收进一份声明：

  ```ts
  const service = defineCrudService({
    baseUrl: "/api",
    resource: "/users",
    rowkey: "id",
    response: {
      total: "total",
      tableData: "list",
      pageSize: "pageSize",
      current: "pageIndex",
    },
    transport: async ({ url, method, query, data }) => {
      /* axios / fetch */
    },
    onError: (err) => ElMessage.error(err.message),
  });
  // 全局：app.use(ESPlus, { httpRequest: service.httpRequest })
  // schema：tableOptions: { ...service.tableOptions }；:ir：data: service.requestSpec('list'|'add'|'edit'|'delete')
  ```

  - **transport 契约**：`({ url, method, query?, data?, headers? }) => Promise<data>`。列表的
    `{ formParams, pageIndex, pageSize }`（core 表直连）与 `{ params: {...} }`（wrapper 的 `fetchData`）
    两种形状都归并成 `query`（`pageIndex/pageSize` 顶层优先，其次 `params`/`formParams`）；写请求
    `{ url, method, data }` 原样透传。业务代码**零 `formParams` 手工拼装**。
  - **同源产物**：`httpRequest`、`apiParams`、`configTableOut`、`tableOptions`（合并好的
    `{ apiParams, configTableOut? }`）、`endpoints`、`urlOf(action, row?)`（`:rowkey` 取值并 URL 编码）、
    `requestSpec(action, { onSuccess?, body?, method? })`（add/edit/delete/list/自定义端点 → `RequestSpec`，
    可直接作 `CrudPageIR.data.list/write`）。
  - **错误三通道收敛**：transport 抛错（无 status）→ `CrudServiceError.kind='transport'`；带
    `status`/`statusCode`/`response.status` 或 fetch 形状 `{ ok:false, status }` → `kind:'http'` + `status`；
    业务信封 `{ code: 非成功码 }` 或 `{ success:false }`/`{ ok:false }` → `kind:'business'` + `code`。
    三者统一：`onError(CrudServiceError)` 调一次（自身抛错不掩盖原错误）→ 仍 reject，继续交给表格既有
    `requestError` + `request-error` + Promise 拒绝展示链，不另造通道。成功信封（`code:0/200`、`success:true`、
    纯列表信封）原样返回。
  - 入口校验：缺 `transport` / 缺 `resource` 与 `endpoints.list` 直接抛错；未知动作 `urlOf`/`requestSpec`
    直接抛错（不静默）。

  ## 示例替换（验收）

  - `usage.md` 新增「接后端：defineCrudService（三件套 + 错误三通道，P1-2）」章节、`crud-page.md` 同步；
    示例 transport 只做 `fetch(url + query)`，**零 `formParams` 手工拼装**；`crud-page.md` 的内存示例保留原样
    并加指向新章节的说明。
  - 集成验证（vue3 `define-crud-service.spec.ts`，真实 EsCrudPage/EsTable/EsForm/useDialog）：
    - 三件套路径：`httpRequest: service.httpRequest` + `tableOptions: service.tableOptions` → 挂载拉数、查询带
      query、`configTableOut` 信封映射；断言 transport 收到的请求只含 `{url, method, query?|data?}` 四键，
      **没有 `formParams`/`params` 透传**；
    - `:ir` 路径：`service.requestSpec` 直接生成 `CrudPageIR.data`，新增/编辑/删除全部经 transport，
      写后自动 refresh（POST/PUT/DELETE 的 URL/method/body 逐条断言）。
  - 单元：`packages/core/__tests__/crud-service.spec.ts` **16/16**（端点解析、两种列表形状归并、写请求、
    三通道错误 + onError 一次 + onError 自身抛错、成功信封、urlOf/requestSpec）。

  ## 未包含（P1-2b，下一批）

  `actionsDetail` 进 `StructuredCrudConfig`（`request` / `visibleWhen` / `confirm` / `permissionValue`）；
  删除 schema/sfc 生成器里的 `key==='add'?POST:PUT` 与 `title==='新增'?POST:PUT` 约定分支（旧约定保留为
  deprecated 告警回退）；`approve` 自定义请求在 schema/sfc/IR 三处一致生成；i18n 切换不影响 method；
  `defineCrudService.requestSpec` 与 `actionsDetail` 同源；`actionsDetail` 进 render-plan / IR_ROUTES / 文档。

- 74fe6df: P0-2b-2（组合审计落地第四批）：`EsForm` 提交管道——`configBtn key='submit'` 的 opt-in 校验结果事件。

  ## 为什么（S-05）

  此前 EsForm **零 emits**：`clickBtn` 里的 `await refs.value.validate()` 被注释，宿主想「校验通过才提交」只能
  在每个 `configBtn[].click` 里手写 `validate()` + try/catch，三端各写一遍且写法各异；`EsForm` 也没有
  `submit` / `invalid` 事件可监听。审计把它列为「校验与提交语义不在组件契约里」的核心缺口。

  ## 设计：opt-in，不改变既有行为

  - `configBtn` 中 **`key: 'submit'`** 的按钮启用内建提交管道（与既有 `key: 'query' / 'rest'` + `triggerEvent`
    的键约定同构，无需新增 BtnConfig 字段）：
    1. 先校验（`getFormRef().validate()`）；
    2. 通过 → `emit('submit', { model })`；若按钮同时配了 `click`，随后调用（兼容旧写法）；
    3. 失败 → 只 `emit('invalid', { errors })`，**不发 submit、不调用 click**；
    4. 进行中重复点击被忽略；提交按钮自动 `loading` + `disabled`（三端一致）。
  - **普通按钮**（无 `key: 'submit'`）与 `query` / `rest` 行为完全不变——既有示例把校验写在 `click` 里，
    不被内置校验改变语义；`confirm` / `reset` 仍然不派发。
  - 三端实现同形：vue3 `notify` 统一分支、antdv 复用 `resolveBtnDisabled`、vue2 补齐 setup return 的
    `resolveBtnLoading`（真实浏览器抓到的漏返回）。

  ## 改动

  - **三端 EsForm**：`defineEmits`/`emits` 增加 `submit` / `invalid`；`clickBtn` 增加 `key==='submit'` 分支；
    本地 `submitting` 闸门 + 按钮 loading/disabled 联动；vue2 新增 `emits: ['submit','invalid']`。
  - **契约**：`EMIT_CONTRACT['es-form'].expected = ['submit','invalid']`（查询/重置仍不向外派发）。
  - **文档**：三站 API 表补齐（vue3 `component-doc.data.ts` events、es-pc `EsForm.vue` 的 `formEvents` 表、
    es-eui `EsFormDocs` Events 表）；`check-site-api-drift` 移除两处 `noEmits: true` 并登记 es-pc 事件数组；
    BtnConfig `key` 说明补 `submit` 语义（docsData + es-pc 表单按钮表）；`llms` 生成物重生成。
  - **新示例** `form/24-submit`（`Submit.vue`）：`configBtn key: 'submit'` + `@submit` / `@invalid`，
    页面实时显示「校验未通过 → invalid」/「校验通过 → submit：{model}」；登记 `docsData` + `feature-coverage`
    - `llms`（示例在「上传与按钮」组）。

  ## 验证

  - 单测：vue3 `es-form.spec.ts` **33/33**（新增 submit 管道 2 例：校验失败 →invalid/不调 click；通过 →
    submit+click 且同 tick 连点只发一次；环境注记：happy-dom 下 EP `validate()` 对必填也 resolve true，
    故失败分支在单测中覆写 validate reject 验证接线）；antdv **25/25**；vue2 **30/30**。
  - **真实浏览器 e2e 12/12**（vue3 / antdv / vue2 三端 `form-behavior.spec.ts` 新增 submit 用例：
    空必填 → 只发 invalid、不发 submit；填好 → 发 submit 含 model；三端 FormApp 夹具各加 submit 表单）。
  - **文档站浏览器验收 9/9**（新示例：初始待提交 → 空提交 invalid + 真实校验错误文案「请输入标题/请输入负责人」
    → 填好后 submit 含 `{"title":"季度复盘","owner":"张三"}`；无本站资源失败、无 JS 错误；截图
    `.tmp-p02b2/shots/submit-example.png`）。
  - 守卫：`check:parity` / `check:site-api-drift` / `check:component-api` / `check:api` / `check:threeway` /
    `check:feature-coverage` / `check:token-references` / `check:demo-residue` / `check:example-inline-style` /
    `check:llms` / `check:sitemap` 全绿；**一致性链 185/185**；三端构建通过。

- 178c21f: P1-2d-2b：`actionsDetail.visibleWhen` 行按钮 JSONLogic 条件显隐全链路接线 —— P1-2d 收尾，P1-2 代码遗留清空。

  ## 契约

  - **IR**：`CrudRowButtonSpec.visibleWhen?: JsonValue`；`ROW_BUTTON_KEYS` / `ROW_BUTTON_KNOWN` 纳入 `visibleWhen`；
    `validateCrudIR` 校验为**单个 JSONLogic 表达式对象**（`validateExpr`，与 `isHidden` 同一套子集），非法即入口报错；
    `hidden` 仍只收布尔。`fromCrudPageSchema` 投影保留 `visibleWhen`（schema ↔ IR 往返不丢）。
  - **Schema**：`RowBtnSchema.visibleWhen`（宽松 record + `superRefine` 单表达式校验，避免递归 JSONLogic schema 在工具
    JSON Schema 里重复膨胀）；`actionsDetail.visibleWhen` 仍以 `HiddenConditionListSchema` 校验，但只接线单个表达式
    （数组 / 旧 `{field,op,value}` 明确告警、不接线）。
  - **运行时**：core 新增 `isRowButtonVisible(button, row)`（三端 operate 列共用）：
    - `hidden`（布尔 / 按行函数）语义不变：`true` 或函数返回 `true` = 隐藏；
    - `visibleWhen`：**真值 = 可见**；求值模型 `{ ...row, row }`（`var:'status'` 与 `var:'row.status'` 都可用）；
      求值抛错 **fail-closed 隐藏**；`hidden` 与 `visibleWhen` 同时存在时 `hidden` 优先；
    - 三端 `es-table` operate 列（vue3 / vue2 / antdv 含 vxe 与 `getOperateBtns` 两处）统一改走该 helper。
  - **类型**：`ColumnConfig.btns` 显式声明 `hidden` / `visibleWhen`。

  ## 生成器接线

  - **显式行按钮**（`operationColumn.btns`）：`applyActionsDetailToButtons` 合并 `visibleWhen`（仅行按钮；工具栏/表格按钮
    不作为目标）；按钮自带 `visibleWhen` 优先并告警冲突；进入 schema、wrapper、SFC（显式面）与 `:ir`。
  - **SFC 派生行按钮**（`view` / `edit` / `delete`）：`buildActionBtns` 直接发射 `visibleWhen` JSON；三端 operate 列求值。
  - **schema/IR 派生行按钮**：无显式行按钮时不静默 —— 告警要求 `operationColumn.btns` 显式声明 key；
    工具栏动作（`add`/`export`/`import`）的 `visibleWhen` 告警「仅行按钮支持」；SFC 模式显式行按钮不消费亦如实告警。
  - 按钮级字段告警重构为**独立遍历全部 `actionsDetail` key**（原先挂写请求候选循环，`view`/`export`/`import` 的
    confirm/permissionValue/visibleWhen 告警会被漏掉）；`export` 等非写动作的告警现可如实出现。

  ## 文档

  - `crud-page.md`：actionsDetail 按钮级字段更新（`visibleWhen` 已接线、单表达式约束、显式/SFC 派生/未支持边界）；
    行按钮示例与属性表新增 `visibleWhen`（`hidden` 注明函数返回 true = 隐藏）。
  - `ActionDetailSchema.visibleWhen` 描述更新；`crud-ir` 相关 loss 文案更新为「声明式条件显隐请用 visibleWhen」。

  ## 工具面

  - `tools-list.snapshot.json` 刷新：前门 **29.2 KB / 15 工具**（预算 30 KB），full **354.6 KB / 21 工具**（预算 355 KB）。
    为守住预算，`RowBtnSchema.visibleWhen` 采用宽松 record + `superRefine`（而非重复嵌入递归 `HiddenExprNodeSchema`），
    校验严格度不降（入口非法即报错）。

  ## 验证

  - shared 新增 `P1-2d-2b` **5** 用例（显式行按钮 schema/wrapper/IR 携带；按钮自带值优先+冲突；数组/旧条件不接线 +
    `validateCrudIR` 拒绝非法表达式；SFC 派生 view/edit/delete 消费 + 工具栏动作告警；`isRowButtonVisible` 布尔/函数/
    visibleWhen/坏表达式/优先级）；`actions-detail-wiring.spec` **12/12**、`action-requests.spec` **10/10**。
  - shared **1146/1146**；core **778/778**；MCP **456/456**；vue3 **770/770**；adapter-antdv **802/802**；vue2 **470/470**。
  - 三端 `es-crud-page` 行按钮透传测试补 `visibleWhen` 断言（vue3 52/13/9 定向 + 全量绿）；`check:eval-freshness` / `check:prd` /
    `check:doc-numbers` / `check:doc-drift` / `check:llms` / `check:tool-surface` / `check:surface-budget` 绿；一致性链 **186/186**。

  ## 收尾状态

  P1-2d（`actionsDetail` 按钮字段 + fragment 对话框显式请求）全部完成。P1-2 仅剩外部项：changeset version/publish、CI、
  ai-relay 部署、发布三站、`LLM_API_KEY` eval 重测、vue2 host locale。

- cff4e0d: P0-2b-1（组合审计落地第三批）：`EsTable` 新增 `update:selection`（归一化选中行键)事件。

  ## 为什么需要它（S-01）

  `selection-change` 的载荷是**当前页选中行对象数组**；宿主做批量操作 / 跨页选择 / 只存选中 id 时，
  只能「拿 ref 读 `getSelectionRows()` + 等 tick」或自己从整行对象里抽主键。审计把这列成
  「选择契约不成契约」的核心缺口。本批补一条**可序列化的键数组**通道，与 `selection-change`
  同源同时序（组件先更新内部选区再 emit），不改变既有载荷语义。

  ## 改动

  - **三端 `EsTable`**：`defineEmits`/`emits` 增加 `'update:selection': [keys]`；在各自的选择变化出口
    与 `selection-change` 一起 emit：
    - vue3：`notifySelectionChange`（el-table / vxe / virtual 三引擎统一出口）；
    - antdv：`rowSelection.onChange` 与 vxe 分支 `handleVxeSelectionChange`；
    - vue2：`handleTableSelectionChange`（el-table / vxe 共用）；并把 `update:selection` 从
      `elTableListeners()` / `vxeListeners()` 的 `$listeners` 透传里剔除（避免宿主监听被当原生事件转发）。
  - **keys 归一化**：按 `options.rowkey` 取键（`rows.map(r => r[rowkey])`）；未配 `rowkey` 时回落为行对象
    本身（不静默丢载荷）。与 `getSelectionRows()` 一样是「当前页」；跨页全集请配合 `cachePageSelection`
    与 `getSelectionRows()` 使用。
  - **契约**：`renderer-contract.mjs` 的 `EMIT_CONTRACT['es-table'].expected` 增加 `update:selection`；
    三端均显式 emit（不再是 forwarded）。
  - **三站文档**：vue3 `component-doc.data.ts`、es-pc `EsTable.vue` 的 `tableEvents`、es-eui
    `EsTableDocs.vue` Events 表均补行（`check-site-api-drift` 对账通过）。
  - 顺手把 antdv 里「vue3 没有把 selection-change 声明进 emits」的过期注释更新为 2026-12-14 现状。

  ## 验证

  - vue3 单测：`es-table.spec.ts` 67/67（新增断言 `update:selection` keys = `['张三']`，与
    `selection-change` 同时触发一次）；**antdv**：`es-table.spec.ts` 81/81（新增 a-table
    `rowSelection.onChange → selection-change + update:selection` 用例）；**vue2**：`es-table.spec.ts` 40/40；
  - 真实浏览器 e2e：`table-vue3.spec.ts` **7/7**（选择事件用例追加 `selectionKeyEvents = [[1],[1,2]]` 断言）；
  - 守卫：`check:parity` / `check:site-api-drift` / `check:component-api` / `check:api` / `check:threeway` 全绿；
  - **一致性链 185/185**；vue3 / antdv / vue2 构建通过。

  ## 边界（未做，留给后续）

  `v-model:selection` 的**受控回填**（初始值自动勾选）本次未做：需要 `selection` prop + 与
  `cachePageSelection` 的回勾/回收状态机集成；当前提供的是 `@update:selection` 单向同步通道
  （宿主 `ids = keys` 即可），避免半受控语义造成「传了初始值却不生效」的假象。

- 3ee23fb: P0-2b-3（组合审计落地第五批）：slot 矩阵补齐——`EsTable` `empty` 槽 + `EsDialog` `title` 槽。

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

- 19981e7: P0-3a（组合审计落地第六批）：`useComposition` 运行时组合 SDK —— 契约/校验/派生单源到 `@es-plus/core`。

  ## 为什么（S-09 / 审计 P0-3）

  组合页此前只有**生成器**会接线：手写一张「查询表单 + 表格 + 弹窗」页面仍要自己写 50–125 行胶水
  （`ref.value?.reload(...)`、按 `payload.key` 分派、弹窗 `onSuccess` 刷表……），写错一处仍能编译、页面仍能打开。
  审计要求把「宿主」从人变成 **`useComposition`**：channel 词表复用 `ARTIFACT_RUNTIME`、非法通道在 setup 期抛错、
  且 `emitComposition` 的生成页与手写页共用一条运行时实现。本批先落运行时底座（生成页切换与示例替换见紧随的
  P0-3b / P0-3c）。

  ## 架构：为什么把运行时契约下移到 core

  - `@es-plus/vue3` 只依赖零依赖的 `@es-plus/core`；`@es-plus/shared` 带生成器重依赖（ajv / esbuild / zod）。
    要让渲染器与生成器读**同一张** `ARTIFACT_RUNTIME` 并用**同一份**校验，契约只能住在 core。
  - 于是把 `ARTIFACT_RUNTIME` / `composition` 的**纯函数**部分下移：
    - `packages/core/src/artifact-runtime.ts`：`ARTIFACT_RUNTIME`、`runtimeOf`、类型（原 shared `scene/runtime.ts`）；
    - `packages/core/src/composition-wiring.ts`：`CompositionWire` / `CompositionFaces` / `CompositionBehavior`、
      `validateCompositionDescriptors`、`deriveCompositionWiring`（逐字保留原校验错误文案）；
    - `packages/shared/src/scene/runtime.ts` 改为再导出；`composition.ts` 的 `planComposition` 改为调用
      `deriveCompositionWiring`（公开类型/常量再导出，调用方 import 路径不变）；shared 新增 `@es-plus/core` 依赖。
  - 派生/校验只有一份实现：**手写页 setup 期抛出的错误与 `planComposition` 逐字相同**（由 parity 测试锁定）。

  ## `useComposition`（新 API，三端再导出）

  ```ts
  const page = useComposition({
    nodes: {
      filter: { artifact: "form", ref: filterRef },
      users: {
        artifact: "table",
        ref: usersRef,
        role: "master",
        rowActions: ["edit", "remove"],
      },
      edit: { artifact: "dialog-component", ref: editRef, title: "编辑" },
    },
    wires: [
      { from: "filter:query", to: "users:reload" },
      { from: "users:row-action", when: { key: "edit" }, to: "edit:open" },
      {
        from: "users:row-action",
        when: { key: "remove" },
        to: "page:emit:remove",
      },
    ],
    emit, // defineEmits 返回的 emit；有 page emit 接线时必须提供
  });
  ```

  - `nodes` 支持显式 `{ artifact, ref | open, role?, rowActions?, title? }`；也支持 `nodes: { users: usersRef }`
    - `artifacts: { users: 'table' }` 的简写（composable 弹窗传 `open` 函数）。
  - `wires` 支持完整 `CompositionWire` 对象与字符串简写（`'filter:query'` / `'users:reload'` / `'page:emit:event'`，
    `when` 接受 `{ key }` 或 `{ rowAction }`）；**省略 `wires` 时按生成器规则派生**（master/唯一表、data-wiring/ui-only、
    行按钮 key 命中弹窗 id → `open` 否则页面事件 `row-action`、表单 query/reset → reload、submit → save、onSuccess → refresh）。
  - 返回：`rowActionHandlers`（按表 id）、`onRowAction`（单表别名）、`onQuery/onSubmit/onReset`、`open(id, options)`、
    `refresh/reload`（默认表）、`expose`（与生成器 `faces.expose` 同名同序：refresh/reload/open/多表 `<camel>Refresh|Reload`）、
    `faces`、`wires`、`defaultTableId`。
  - setup 期错误：未知节点 / 非法或不可调用通道 / `to.model` 规则 / 未声明行按钮 key / 未声明 `when` / 缺少 `ref`/`open` /
    多表单 / 会产生页面事件却未传 `emit` 一律抛错；模板 ref 未挂载时保持与生成页一致的静默可选调用。
  - 三端 `@es-plus/vue3`、`@es-plus/adapter-antdv`、`@es-plus/vue2` 均再导出 `useComposition`（Vue 2.7 可在 `setup()` 中使用；
    生成的 vue2 组合页仍为 Options API 内联接线，切换见 P0-3b）。

  ## 验证

  - **core 单测 15/15**（新增 `composition-runtime.spec.ts`）：三节点不写 wires 复现生成器 7 条派生接线；
    query/submit/reset、行按钮 open/页面事件、open 的宿主回调顺序、`to.model` 映射、多表 expose 命名、
    ui-only、composable 弹窗、字符串简写、`when.key`、纯句柄+artifacts 简写；全部 setup 期拒绝分支。
  - **shared parity 17/17**（新增 `composition-runtime-parity.spec.ts`）：6 组组合（三节点 / ui-only / 多表+master+to.model /
    显式覆盖 / composable 弹窗 / 无表格）的 wires 与 faces 与 `planComposition` 逐字相同；11 组非法接线两边错误文案**逐字相同**。
  - 既有回归：shared `scene-composition.spec.ts` 53/53；`check:composition-contract`（44 组组合/18 例结构化拒绝）绿；
    `check:composition` / `check:composition-gallery` / `check:artifact-envelope` / `check:artifact-runtime` /
    `check:parity` / `check:deps` / `check:exports` 全绿；core/shared/vue3/vue2/antdv 构建通过；**一致性链 185/185**。
  - `packages/shared/vitest.config.ts` 增加 `@es-plus/core → core/src` 别名（单测直接吃 core 源码，不依赖构建产物）；
    `package-lock.json` 已随 shared 新依赖更新。

- e98cafa: feat(vue2): P0+C — Vue2 组合兼容（Vue 2.6 映射 + Vue 2.7 原生）

  - shared：@4 Vue2 Page 注册 `components`（片段 + component；重名结构化拒绝）；Vue2 target 产物 warning（2.7 形状 + TS + 2.6 映射提示）；`VUE2_TARGET_WARNING` 导出。
  - mcp-server：`generate_composition` 页面 target 向未显式声明 target 的节点 intent 继承（parse 前注入；显式冲突仍报错）；target 描述修正；tools/list 快照更新。
  - core：`useComposition` 新增 `isRef` 选项（Vue 2.6 `@vue/composition-api` sealed ref 解包；默认 `__v_isRef` / plain handle 行为不变）。
  - vue2：新增 `@es-plus/vue2/vue26` host shim 子路径（默认导出真实 Vue 运行时 + 命名导出取自 `@vue/composition-api`；2.6 自动安装 polyfill；2.7 原生安全）；README 补 C 映射用法。
  - 站点/文档：es-eui 保持 Vue 2.6，`vue$`→`@es-plus/vue2/vue26` + `typescript:false` 新增 `/demos/composition` 映射运行实例；Vue 2.7 生成页真挂载 e2e；compat/能力地图/why/comparison/migration/README 口径更新（as-is 2.6 不可运行；C 映射已实测；2.7 原生；能力行仍 partial）。

### Patch Changes

- 1df605f: 守卫加固第二批：类型文本比对、文档数字绑定、pre-commit 快速门禁。

  ## G5：`check:type-exports` 不再跳过非对象类型（24 处 → 0）

  此前「两端都不是对象」（联合 / 工具类型）直接 `aliasSkipped++` 跳过 —— **24 处类型
  因此在三端之间完全没有被比对过**：`EsButtonSize`、`EsTableSize`、`EsButtonType`、
  `ModelData`、`RenderFn`、`AnyVNode`、`FormType`、`ColumnFilterMode`、`DialogCallOptions`。

  这不是理论风险：`FormType` 是 16 个字面量的联合，漏一个就是「换 import 路径即编译错」；
  `DialogCallOptions` 在 vue3 与 antdv **各写了一份**本该从 core 再导出的联合。

  现在改为比对**归一化后的类型文本**（抹掉空白/引号风格/行尾分号等纯排版差异），
  并新增：`ALIAS_EQUIVALENTS` 登记表（语义等价时的唯一合法出口，必须写理由）、
  登记表过期检测、`aliasUnresolved`（取不到类型右侧时判红而不是装作比过了）。
  反向验证：删掉 vue3 `DialogCallOptions` 的一个联合成员 → 守卫精确报出
  `core: DialogModalOptions|DialogDrawerOptions / 本端: DialogModalOptions`。

  顺带修掉一个真实缺陷：`viaCore` 分支（从 core 再导出的端）此前不返回 alias，
  导致新的比对路径拿到 `undefined`。现在它回填 core 的那一份。

  ## G10：新增 `check:doc-numbers`

  `check:readme` 只绑了 5 类数字，其余手写数字**没有任何守卫**。审计实测的漂移已经
  发生过（`tools/index.ts` 注释写 generate_crud 80.9 KB、实际 132.3 KB；架构文档写
  语料 188 条、实际 227；写 front-door 12 工具、实际 13）。

  现在把「文档数字」与「可计算事实」做相等性断言：工具数（full / front-door）、
  `tools/list` 体积（UTF-8 字节，与 `check-surface-budget` 同口径）、契约类型数、
  formtype 数、AI 语料规模。锚点命中不到也判红（文案被改写 MUST 同步守卫，
  否则守卫守的是一句已不存在的话）。反向验证：把 README 的「19 个工具」改成 17 → 红。

  ## G12：pre-commit 加 lint + 受影响包的 typecheck

  此前本地提交只查 lockfile，什么都不跑；完整 159 步要 100+ 秒且依赖三站安装，
  结果大家直接 `--no-verify`。现在只跑两件便宜且高频的：eslint（仅改动文件、秒级）

  - 改动包的 tsc（单包十秒级）。完整守卫仍只在 CI。

- 1df605f: 修复：`--target` 之外的可复现性——`initTabHeight` 明确标注废弃。

  三端都声明并给了默认值 `400`，但**没有任何一处读取它**（初始高度由
  `options.tabHeight` / `options.height` + `heightType` 决定）。README 与组件页却仍在
  「初始表格高度」一栏把它当能力宣传。

  本次只做文档与类型上的诚实化：源码加 `@deprecated` 说明，文档标明「不再被读取，
  下一个 major 移除」。保留声明是为了不破坏既有调用。

- 75d773b: P1-1c（统一模型第三批）：IR × 两个投影对账、`:ir` 与 `mode:'schema'` 生成物 e2e 等价、生成器直接产出 IR。

  ## 生成器 IR 出口（`@es-plus/shared`）

  - `generateFromConfig({ ...config, mode: 'schema' })` 返回新增 `ir?: CrudPageIR` 与 `irLosses`：IR 由**同一次**
    生成的 `pageSchema` 读回（`fromCrudPageSchema(schema, { host })`），写请求面按生成 wrapper 的约定构造
    （`add` → `POST apiUrl`；其余非 `view` / 非 `hasCustomRender` 弹窗 → `PUT apiUrl/:rowkey`；`delete` →
    `DELETE apiUrl/:rowkey` 无 body；`actions` 不含 delete 不派生 delete 写）；`mode:'sfc'` 不附带。
  - 新增导出：`crudIrFromConfig(config)` → `{ ir, host, losses, warnings }`（只要 IR 时用）、
    `buildCrudHostFromConfig(config)`、`crudIrFromSchema(schema, config)`。
  - 投影损失如实入账：`__esPlusSource`、旧版 `dialogFormItems`/`queryBtns`、`render`（schema → 列 `scopedSlots`）、
    显式 `columns` 与查询面不一致、`expandConfig` 非数据列、工具栏按钮 `position` 等；旧版 `dialogFormItems`
    模式不保证 `:ir` 等价（losses 点名，不伪造 add/edit 写请求）。
  - i18n：`fromCrudPageSchema` 对**派生** `labelKey`（`field.<prop>`）读回时省略并记 `normalized` loss
    （IR 不携带 i18n 选项），不再静默丢失 i18n 语义。

  ## 生成物 wrapper 修复（P1-1c，e2e 暴露）

  - **edit 写请求 rowkey 兜底**：生成的 wrapper（新/旧两套）监听 `@dialog-open` 捕获打开弹窗时的行；
    `edit`/自定义弹窗的 PUT URL 用 `data[rowkey] ?? dialogRows[dialogKey][rowkey]`。此前弹窗表单不含 rowkey
    字段（如 `edit` 弹窗只放业务字段的 golden 配置 05）会生成 `PUT /api/.../undefined`。
    - vue2 wrapper 的 `setup()` 返回值补 `handleDialogOpen`（否则模板取不到，`check:generated-typecheck` 报
      `TS2339`）；TS 模式下 `dialogRows` 标为 `Record<string, any>`（避免 `{}` 索引错误）。
  - **写后只刷一次列表**：组件 legacy 确认分支（无 `onConfirm`）在宿主监听 `btn-click` 或 `dialog-confirm`
    时不再自行 `refresh()` —— 此前生成的 wrapper 写请求 + 组件自动刷新 + wrapper 刷新共打两次列表请求；
    现在生成物与 `:ir`（`onSuccess:'refresh'`）列表请求次数逐项一致。无宿主监听时保持原自动刷新行为。

  ## 对账与 e2e（`check:render-plan` + vue3 spec）

  - `scripts/check-render-plan.mjs` 新增 **IR 路由表** `IR_ROUTES`：键集必须与 `StructuredCrudConfig` 顶层键
    一致（漏登记即红）；每个非 meta 键在 `ir` / `loss` / `warning` 中有登记 token；`ir` 路由 token 还必须出现在
    同一次生成的 `pageSchema` 里（IR × schema 同源）。反向验证：移除 `mergeConfig` 路由 → 守卫红；还原 → 绿。
  - 新增 `packages/vue3/__tests__/ir-vs-schema-parity.spec.ts`：同一份 config 分别走
    `generateFromConfig` 的真实 wrapper SFC（动态 import）+ `schema.ts` 与 `generateFromConfig().ir` 的
    `<es-crud-page :ir>`，同一内存后端执行**查询 → 新增 → 编辑 → 删除**，逐项比较列头 / 工具栏 / 行按钮 /
    弹窗标题 / 编辑回填 / 列表次数轨迹（`[1,2,3,4,5]`）/ 写请求逐条（method/url/data）/ 最终内存数据与页面文本。
  - 新增 `packages/shared/__tests__/crud-ir-from-config.spec.ts`（9 例）：IR 出口与 `crudIrFromConfig` 同一份、
    IR 渲染面、`to(ir)` 与生成 schema 语义相等、写请求约定（自定义弹窗/view/hasCustomRender/无 delete）、
    旧版模式与逃生舱的 losses、wrapper rowkey 兜底文本。

  ## 验证

  - core `crud-ir.spec` **66/66**（新增 i18n labelKey loss）；shared 新增 **9/9**；shared 全量 **1070/1070**
    （其中 `a7`/`a19` 需在仓库根 cwd 下运行，`--root packages/shared` 验证通过；与本批无关的既有 cwd 依赖）；
  - vue3 CRUD **89/89**（含 parity 1/1、generated 18/18、ir runtime 6/6）；antdv **53/53**；vue2 **12/12**；
  - `check:render-plan` 绿（含 IR 路由反向验证）；三端构建通过；一致性链 **185/185**。

- 1df605f: D24：给三端 `es-dialog` 加 z-index 策略（我们自己的 dialog 之间保证「后开的在上」）。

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

- 1df605f: 新增三端镜像率守卫（WP-C5），并收敛 `locale.ts` 这个镜像率最高的运行时文件。

  ## 一、先把「镜像率」变成可度量、只许降的数字

  `scripts/check-mirror-rate.mjs`：

  - **逐文件**：三对端（vue3↔vue2 / vue3↔antdv / vue2↔antdv）的「有意义代码行」集合做
    Jaccard，取三对平均；
  - **汇总**：**行加权**（Σ 交集 / Σ 并集）而不是文件平均 —— 小文件只有 3 行，差 1 行比率
    就跳 33%，按文件平均会被噪声主导；
  - 「有意义代码行」= 去空行、去纯注释行。排除注释是因为三端注释是**各自**的说明
    （常常在讲「本端与另两端的差异」），拿它算重合会把说明当镜像。

  当前基线：**行加权 29.0%**（审计目标 < 20%），7 个实现类同名文件 + 10 个登记排除项。
  最高三位：`use-table-resize.ts 81%` / `locale.ts 67%` / `use-table-selection.ts 49%`。

  守卫的三条硬判据：

  1. **未归类的三端同名文件 → 红**：新副本必须显式说明「要收敛」（进 SCOPE）还是
     「设计如此」（进 EXEMPT 并写原因）；
  2. 逐文件镜像率超过登记上限 → 红；
  3. 行加权总率超过上限 → 红。

  外加两条**棘轮提醒**：某文件明显降了（>3pp）却没下调登记值、或登记的条目已不是同名文件
  （改名/合并后忘了删）—— 都会点名，避免棘轮失效。

  已进 `check:consistency`（162 步）。

  ### 为什么排除项也是资产

  `vxe-types-augment.ts` 100% 看起来最刺眼，但它是**按 target 的 vxe 大版本分叉**的
  （vue2 → v3.x，vue3/antdv → v4.x），且各自列出的「已在 core 定义」的键不同 ——
  不是可合并的副本。把它显式排除并写明理由，比追求一个好看的数字更有价值。

  ## 二、收敛 `locale.ts`（91.7% → 66.7%）

  三端 `locale.ts` 各写约 20 行同样的逻辑，差异只有 `ref` 的来源（`vue` vs `vue-compat`）。
  core 新增 `createReactiveLocaleBridge({ ref })`（独立模块 `locale-bridge.ts`），
  三端各自只剩两行：

  ```ts
  import { ref } from "vue"; // 或 './vue-compat'
  import { createReactiveLocaleBridge } from "@es-plus/core";
  export const { resolveBuiltinText } = createReactiveLocaleBridge({ ref });
  ```

  放在独立模块而不是塞进 `locale.ts`：`config.ts`（locale 版本号）与 `locale.ts`（读全局配置）
  之间已有一处循环引用，本模块同时需要两者，单独成文件避免把循环加深。

  ## 测试

  - `packages/core/__tests__/locale-bridge.spec.ts` 4 条：读当前语言、**热切换后立刻拿新语言**、
    订阅把新版本号写回 ref（依赖登记的前提）、单键 `messages` 覆盖仍优先；
  - 守卫反向验证两个方向：
    ① 把 `use-table-resize` 三端复制成完全一致 → `镜像率 100.0% 超过登记上限 82%`；
    ② 三端注入同一相对路径的新文件 → `未归类 —— 在 SCOPE 登记…或在 EXEMPT 登记`。

  （第 ② 项第一次验证没触发，因为三端注入的路径层级不同、根本不算「同名」——
  修正为同一相对路径后才红。这类「探针自己写错」的教训按惯例记在这里。）

- 1df605f: 修复：跨页选择的三处缺陷（D7）—— 新增 `removeSelection`、自动回收失效行、rowkey 不再是快照。

  ## 1. 新增 `removeSelection(keys)`（三端同名同义）

  修前只有 `clearSelection()` / `clearAllSelection()` 这一个出口，语义是**清空全部**。
  宿主删掉一行之后要么自己 filter、要么把用户的其它勾选一起清掉 —— 两者都不对。

  现在可以精确剔除：`tableRef.value.removeSelection([2, 3])`，返回实际移除的行数。
  `selectionsByPage` 与 `multipleSelection` 同时更新（只改后者会在下一次
  `applySelectionChange` 被旧缓存**复活**）。

  **实现要点**：必须同时**取消 DOM 勾选**。只改内部状态的话，那些行的复选框仍是选中态，
  下一次 `selection-change` 的载荷里还带着它们，`applySelectionChange` 会把它们拼回全集 ——
  实测就是「删了又复活」。反向验证过：注释掉取消勾选那一行，`removeSelection` 用例立刻红
  （`Received array: [1, 2, 3, 4, 5]`，被删的 2 又回来了）。

  ## 2. 数据刷新后自动剔除本页已不存在的行

  删一条记录再 `refresh()` 时，那行的对象仍在 `selectionsByPage` 里，
  `getSelectionRows()` 继续返回它 —— 拿它去批量删除会打到 404。现在 `dataSource` 变化时
  先 `pruneSelection` 再回显（顺序不能反，否则被删的行会先被勾上、视觉闪一下）。

  刻意**只清理当前页**：其它页的行不在本次 `dataList` 里，跨页缓存要保留。
  本页拿到**空数据**时也不清 —— 空页可能是请求失败/筛选无结果，不代表行被删。
  两条不对称的取舍都写在 core 的注释里，因为「误清 = 用户勾选丢失且无提示」的代价更大。

  ## 3. `rowkey` / `cachePageSelection` 改为运行期读取

  旧签名在 `setup()` 里传 `tableOptions.value.rowkey` —— 那是**取值那一刻的快照**。于是
  `options` 异步到达（从接口取 UI 配置）时 rowkey 永远是 `undefined`，跨页选择**静默退化成
  单页**；运行期改 rowkey 也不生效。三端里只有 antdv 传 getter 是对的。

  现在 vue3 / vue2 也接受 `string | (() => string)`，每次判据当场读。传字符串仍可用（向后兼容）。

  ## 测试

  - core 单测 10 条（含「删除后不复活」「其它页保留」「空页不清」「数字/字符串键等价」）；
  - e2e 6 条（vue3 + antdv 真实浏览器，断言落在 `getSelectionRows()` 到底还回不返回那一行）。

  `check-exposed-api` 的权威快照同步加入 `removeSelection`（三端同时新增 —— 这正是快照要求
  的形态）；三站 API 文档表与 `component-doc.data.ts` 一并补齐（`check-site-api-drift` 守着）。

  > vue2 的 e2e 未覆盖：其 e2e 项目跑的是 CRUD fixture，没有表格页与 `__fixture` 钩子。
  > 已在 playwright 配置里显式排除并写明原因，属待补项（需要给 vue2 建一个 table fixture）。

- 1df605f: D31（全屏定时器未清理）+ 127 项逐条状态台账。

  ## D31：三端 es-dialog 的全屏复位定时器未清理

  `closeFullscreen()` 用 `setTimeout(..., 500)` 等关闭动画结束后复位 `isFullscreen`，
  **但从不保存句柄、也从不清理**。危害不是报错，而是**状态串台**：

  - dialog 实例被 `useDialog` 复用时，上一次关闭时挂起的定时器会在**下一次打开后**
    把 `isFullscreen` 重置 —— 「刚打开就退出全屏」这种没有日志、难复现的怪现象；
  - 组件卸载后回调仍在写已卸载实例的 ref。

  修法（三端一致）：`fullscreenResetTimer` 保存句柄，重新调度前 `clearTimeout`，
  `onBeforeUnmount` 里清理。

  **验证边界（如实说明）**：我尝试补一条「卸载后定时器计数下降」的回归测试，
  连续三次都失败 —— 触发 `closeFullscreen` 的真实路径是 el-dialog 回写 `update:visible`
  → `dialogVisible` computed setter，靠公开 API 稳定触发要么依赖实现细节、要么测到的是
  Element Plus 自己的定时器。**撤掉了那条测试**（一条"测了个寂寞"的用例比没有更糟，
  它会给人已覆盖的错觉）。当前保护是：三端 `vue3 752 / vue2 467 / antdv 797` 全绿 +
  修复本身是「加句柄 + 清理」的模式改动。

  ## 127 项逐条状态台账（`ES-PLUS-DEFECT-STATUS.md`）

  发现一个**交付质量缺口**：把 127 项追溯矩阵与执行记录/收口文档逐条比对，
  **有 60 项从未在任何交付文档里出现过** —— 我的记录按工作包（WP-\*）写，
  个体缺陷没有留痕。读者拿不到「D31 到底修没修」这样的答案。

  本轮生成台账并**逐条回填 42 项**，每项的「依据」列写了判据（可复核）。状态只有四种：

  - **已修 / 已修（历史轮次）**：用代码探针复查过（例：D28 查 `@ts-nocheck` 已无；
    D18 查 `watch(tableData,{deep:true})` 零命中；D36 查高度算法已在 core）；
  - **已核实（有意降级 / 已满足）**：例 D34 的降级 formtype 已在能力边界表如实登记；
  - **未修（保留）**：核实后判定不需要改，理由写清（例 D32 的 `loadedApiProps` 是
    `Set<string>`，增长上界 = 不同 prop 名数量，有限且小）；
  - **未核实**：21 项（A32–A42、S3/S5/S8/S10/S11/S12/S23/S24/S28、G5），
    **不假设它们已修**。台账末尾明确列出清单，下一轮应逐条做代码核对。

  这个台账的价值不在「数字好看」，而在**把「我不知道」和「已修」分开**：
  之前 60 项是暧昧的沉默，现在是 21 项显式的待核实清单。

- 1df605f: 修复：表单错误与控件之间**没有 aria 关联**（D29 / WP-C4）。

  ## 先说一条被证伪的结论

  审计列出三项 a11y 缺口：表头 `aria-sort`、表单错误 `aria-describedby`、弹窗焦点陷阱。
  **实测（真实浏览器）后只有第二项成立**：

  - **`aria-sort` 不是缺陷**：Element Plus / Ant Design Vue 在排序后都会给 `th` 设
    `aria-sort="ascending"`。我最初误判过一次 —— 点的是 `th` 而不是排序小三角，
    根本没触发排序，读到的 `aria-sort=""` 是假象。已把这条写成用例钉住（点击小三角后断言）。
  - **焦点陷阱**：三端弹窗底层（ElDialog / a-modal / el-dialog）自带焦点管理，未见缺口。

  ## 真缺陷：错误文案只有视觉用户可见

  真实浏览器校验失败后的实际读数：

  ```
  input:    { ariaDescribedby: null, ariaInvalid: null }
  错误元素: [ { id: '', role: null, txt: '请输入姓名' } ]
  ```

  **读屏用户听到「姓名，编辑框」，永远听不到错误文案** —— 视觉用户看到红字，
  键盘/读屏用户毫无感知。EP / ADV 只给表单项加 `is-error` / `ant-form-item-has-error` 类，
  既不建 `aria-describedby`，错误 div 也没有 id。

  ## 修法：core 里的无框架 DOM 后处理

  新增 `packages/core/src/a11y.ts` 的 `wireFormItemA11y(root, selectors)`：

  - 给错误节点补 id（**模块级自增**，保证全页唯一）；
  - 给控件设 `aria-invalid="true"` 并把错误 id 追加进 `aria-describedby`
    （**保留宿主已有的值**，不覆盖）；
  - 校验通过后**精确回收**：只移除我们自己加的那个 id 与 `aria-invalid`，
    宿主的 `aria-describedby` 原样保留；
  - 幂等，可反复调用。

  三端在 `es-form` 里接线（选择器各自不同：`.el-form-item` / `.ant-form-item`）：

  - 暴露方法 `validate` / `validateField` / `resetFields` / `clearValidate` 都包一层；
  - **MutationObserver** 盯表单项的 class 变化 —— 覆盖**库自己触发**的校验
    （`rules` 带 `trigger: 'blur'`、`reactions` 派生的必填规则），这类不走暴露方法；
  - 新增暴露方法 `syncA11y()`，供宿主自行渲染错误节点时手动触发。

  ## 三个被自己踩到的坑（都留了注释/用例）

  1. **id 撞车**：最初用「每次调用的局部序号 + `Date.now()`」，而一次校验会触发多次
     `syncA11y`（暴露方法 + observer），每次局部序号都从 0 开始 → 两个错误节点拿到**同一个 id**，
     `aria-describedby` 只指得到第一条错误，第二条被跳过。改成模块级自增。
  2. **e2e flaky**：恢复断言原先是立即断言，会在「DOM 已移除错误节点、我们的后处理还没跑」
     的窗口里偶发失败。改成 `expect.poll`（用 `--repeat-each=2` 连续两轮验证稳定）。
  3. **vue2 的 e2e 覆盖不了**：它的 e2e 项目跑的是 CRUD fixture（无排序列、无 `__fixtureReady`），
     已显式从 `testIgnore` 排除并写明原因 —— vue2 的接线由 core 单测 + 三端 typecheck 覆盖。

  ## 连带：新 API 的三端/三站同步

  `syncA11y` 是三端同时新增的暴露方法，`check-exposed-api` 的权威快照、主站
  `component-doc.data.ts`、es-pc 的 `formMethods`、es-eui 的 `EsFormDocs` 全部同步
  （`check-site-api-drift` 守着）。

  ## 测试

  - `packages/core/__tests__/a11y.spec.ts` 7 条（DOM 桩）：配对与 id、**id 互不相同**、
    保留宿主 describedby、精确回收、幂等、无错误态不动、null/非元素安全返回；
  - `__tests__/e2e-runtime/tests/a11y.spec.ts` 2 条 × vue3/antdv（真实浏览器）：
    排序后 `aria-sort="ascending"`；校验失败后 `aria-describedby` 指向错误 id 且
    `aria-invalid="true"`，填全必填项后 `aria-invalid` 被回收。

  反向验证：把 id 改成常量、去掉 aria-invalid 回收 → core 2 条红
  （`两个错误节点拿到同一个 id`）。

- 1df605f: 修复：`formatConfigOut` 三份副本收敛（D8 第二批）。

  ## 为什么第一批没动它

  `formatConfigOut` 和 `checkQueryFields` 不同：它**不是纯函数** —— 三端那份直接往组件
  ref（`tableData` / `paginationConfig` / `showPagination` / `hasRequested`）里写。而 core
  的同名函数走**内部** `listData` 约定、只返回映射结果。所以「core 版可复用」在这条上
  本来就不成立，硬换会打断响应式写入。

  ## 收敛方式：纯映射下沉，落地层留在各端

  新增 `core` 的 `mapConfigTableOut(row, configTableOut, keyList)`（**纯函数**），逐条对齐
  三端原语义：

  - 响应本身是数组且要 `tableData` → 整段作为列表，`total` 取长度（早先数组响应会得到空表）；
  - 取值优先 `row[mapped]`，缺失时回落 `findValueByKey` 深度查找；
  - `tableData` 强制数组；其它字段数字直通，否则 `parseInt` 失败为 0；
  - 只提取**被要求（keyList）且被映射**的键，避免把未映射字段写成 0。

  三端的本地函数改成薄层并**改名 `applyConfigOut`** —— 名字如实表达「把映射结果落到 ref」，
  不再是「又一份漏斗实现」。它保住了各端**无法共用**的差异：

  - vue3：`showPagination` 可直接赋值（返回 total 就点亮分页器）；
  - vue2：累积后**一次性替换** `paginationConfig.value`，避免逐键 setter 触发多轮渲染；
  - antdv：`showPagination` 是**只读 computed**（由 total 推导），不赋值。

  ## 守卫棘轮真的降了

  `check-request-single-source` 的 `ALLOW` 删掉 3 条 `formatConfigOut`，
  `DEBT_MAX` 6 → **3**，输出从「6/6 条」变成「3/3 条（仅 `queryTableListMethod` ×3）」。
  棘轮的价值就在这里：收敛必须伴随登记下调，否则守卫会因「登记多余」而红。

  ## 测试

  - `packages/core/__tests__/request-d8b-map.spec.ts` 10 条（数组快路径、深度回落、
    非数组退化、非法值 0、数字直通、keyList 过滤、未映射键不写、空映射不提取）；
  - 端到端（映射真的落到 DOM）复用既有 golden 用例 `generated-runtime.spec` 的
    `31-inventory-response-map`（配置正是 `{ tableData:'list', total:'totalCount' }`，
    断言渲染行数）—— 重构前后都绿，说明行为等价。**没有**再写一条脆弱的 httpRequest
    装配用例去重复验证同一件事（试过：组件里驱动漏斗的成本高且易受装配细节影响）。

  反向验证：让 vue3 落地层「拿到映射但什么都不写」→ `generated-runtime` 8 条红，
  其中映射断言精确报 `configTableOut 应把 list 映射到 tableData（否则这里恒为空）`。

- 1df605f: 修复：`getListenToCallBack` 三份副本收敛到 core（D8 同类副本）。

  ## 缺陷

  三端各写一份 `getListenToCallBack`（vue3 9 行 / vue2 7 行 / antdv 7 行），逻辑逐字相同，
  只有缩进不同。这类副本的代价不是行数，而是**改一处忘两端** ——
  比如某端给宿主回调加了保护，另两端就没有。

  ## 收敛

  core 新增 `invokeListenToCallBack(listenToCallBack, eventName, params)`：解析全部复用
  既有的 `getCallback`（含旧名别名 `brcb`/`qrcb`/`crtn`），本函数只补两条 ——
  没配置 → `undefined`；解析结果不是函数 → `undefined`。

  三端删掉本地定义，2 个调用点（`onBeforeRequest` / `onAfterResponse`）直接调 core；
  顺带把已无用的 `getCallback` 导入换成 `invokeListenToCallBack`。

  ## 一个差点写错的约定

  我最初在注释里写「`listenToCallBack` 支持单个函数对所有事件生效」。查 `getCallback`
  后确认**不成立**：它按属性名取值（`cb[name]`），函数上没有该属性 → 传裸函数会被静默跳过。
  这是既有约定，已改正注释并**用测试钉住**（`裸函数不对全部事件生效`），
  免得后来者按「单函数通用」的直觉改错。

  ## 守卫

  `check-request-single-source` 的受保护单源清单加入 `invokeListenToCallBack`，
  并把历史名 `getListenToCallBack` 一起纳入 —— 防止有人按老名字再写一份。
  债务仍是 0/0。

  ## 测试

  `packages/core/__tests__/request-d8d-listen-callback.spec.ts` 9 条：映射形态命中、
  未命中返回 undefined、裸函数不生效、旧名别名可用、新名优先于旧名、未配置多形态、
  返回值透传（含 falsy）、宿主抛错冒泡、参数引用透传。

  反向验证：把「按事件名解析」改成「取第一个函数」→ 2 条红
  （`expected { rewritten: true } to be 'after'` —— 事件名被忽略后调错了回调）。

- 1df605f: 修复：多级表头只渲染两层（D3）与 antdv 静默忽略函数式 `spanMethod`（D4）。

  ## D3：多级表头改为自递归，层级不再是常量

  README 的示例是三层（基本信息 → 地址 → 省份/城市），而 vue3 / vue2 的 `column-item`
  手写了**两层**：内层 `el-table-column` 不再看 `item.groups`。于是第三层被**静默丢弃**
  —— 不报错、不告警，只是列不见了。vxe 引擎与 antdv 端都递归到 N 层，所以同一份配置
  换个引擎/换个渲染器就少一列。

  - vue3：`column-item.vue` 自己渲染自己（额外挂一个普通 `<script>` 块导出 `name`，
    因为 `<script setup>` 在 Vue 3.2 里没有 `defineOptions`）；
  - vue2：Vue 2 的模板解析不按文件名自引用，用 `beforeCreate` 把 `$options` 注册进本地
    组件表（Vue 2 的标准自递归写法）。

  ## D4：antdv 支持函数式 `spanMethod`

  `spanMethod` 是 Tier-3 逃生舱（任意闭包），el-table / Element UI 直接支持；a-table 没有
  `span-method` prop，但可以用逐列 `customCell(record, rowIndex) => ({ rowSpan, colSpan })`
  承载同一语义。此前 antdv 只实现了声明式 `mergeConfig`，函数式**被静默忽略**。

  - core 新增 `normalizeSpanResult()`：数组 / `{rowspan,colspan}` / `{rowSpan,colSpan}`
    三种形态统一归一化；非法值按「不合并」处理且**不抛错**（它是渲染期代码，抛错会打掉整表）。
  - antdv 在列适配阶段把 `spanMethod` 翻译成 `customCell`，并把 a-table 的列形状补成
    `{ prop, label }`，让同一份 `spanMethod` 在三端都能读懂 `column.prop`。
  - 与 `mergeConfig` 并存时**显式 spanMethod 优先**并告警 —— 与 vue3 同规，不静默覆盖。

  ## 测试

  - core 单测 6 条（三种返回形态 + 非法值不抛错 + 字符串数字）；
  - vue3 单测 3 条（三层表头的第三层叶子列出现在表头与表体；两层写法回归）；
  - adapter-antdv 单测 4 条（`customCell` 的 rowSpan/colSpan；无 spanMethod 时不注入；
    `mergeConfig` 回归）；
  - e2e 2 条 × 三端（D3 三层表头、D4 `rowspan=2` 且被合并格真的消失），跑在真实
    Element Plus / Element UI / Ant Design Vue 上。

  **反向验证**：还原成两层表头 → `expected '基本信息姓名地址' to contain '省份'`；
  禁用 antdv 的 spanMethod 分支 → `expected 'undefined' to be 'function'`。

  > 途中记一笔：先在 e2e 层做 D4 的反向验证没生效 —— Playwright 的 `reuseExistingServer`
  > 复用了仍带旧 dist 的 dev server。结论是**浏览器级反向验证必须确认产物是新的**，
  > 不能只看「跑通了」。因此 D4 的反向验证改在单测层做（不经过 dev server 缓存）。

- 1df605f: 修复：操作列同时接受 `prop: 'operate'` 与 `prop: 'action'`（D1）。

  AI 契约（CrudPage schema 模式）约定操作列 `prop: 'action'`，而三端渲染器此前只认字面量
  `'operate'` —— 按约定写出的 `{ prop: 'action', btns: [...] }` 被当成普通数据列，行内按钮
  一个都不渲染，也没有告警。

  - core 新增 `isOperationColumn(col)` 与 `OPERATION_COLUMN_PROPS`，三端表格（默认引擎 / vxe /
    antdv 适配列）与 CSV 导出统一经由它判定；
  - `'operate'` 仍按名字判定（与历史行为一致）；`'action'` 同时是常见业务字段名，因此只有
    **同时带 `btns` 数组**时才视为操作列，否则照常作为数据列显示与导出；
  - AI 契约、生成器与已生成代码无需改动。

- 1df605f: 修复：`queryTableListMethod` 三份副本收敛到 core（D8 第三批，D8 收官）。

  ## 缺陷

  三端各写一份请求漏斗（vue3 92 行 / vue2 101 行 / antdv 86 行），**算法完全一致**，
  差异只有「怎么解包响应式值」（`toRaw(unref(x))` vs 普通对象）。core 里那份
  `queryTableListMethod` 不可复用：它没有序号淘汰、没有 hooks、没有 settle 归一、
  请求函数回落链也不同。这正是审计说的「请求漏斗三份副本，core 版不可复用」。

  ## 收敛

  core 新增 `runQueryTableList(ctx)` —— 三端唯一的请求漏斗，包含四条**曾经出过故障**的行为：

  1. **排序参数在漏斗内合并**：首屏 / 翻页 / 边界回退 / 表头重取四个构造点因此行为一致；
  2. **序号淘汰**：每次调用同步自增序号，只有最新序号的响应被采纳；
  3. **被淘汰的请求不得收起 loading** —— 否则会清掉仍在途的最新请求的加载态；
  4. **空/非对象响应归一为 `{}` 后仍调用 `success`** —— `httpRequestInstance` 的 Promise
     只在 success/fail 里 settle，漏掉会让表格加载**永久挂起**（代价：204 被视为空列表）。

  框架无关：core 不 import 任何 Vue API，响应式解包由调用方做（`formData` / `apiParams` /
  `sortState` 传进来时已是普通值）。三端的本地函数缩成 25–27 行的薄调用，改名
  **`requestTableList`** —— 名字如实表达「解包 + 交给 core」，不再冒充一份漏斗实现。

  ## 守卫棘轮归零

  `check-request-single-source` 的 `ALLOW` 清空、`DEBT_MAX` **3 → 0**；
  `runQueryTableList` 加入受保护单源清单（谁再在渲染器里重写它就红）。
  输出变成「已知债务 0/0 条」。

  ## 测试

  - core `request-d8c-runner.spec.ts` 12 条：payload 拼装（params/formData/model/headers/options）、
    `actionUrl` 优先、两条同步配置错误（`no url/apiParams configured` / `no httpRequest configured`
    且 `isCurrent=true` + 收起 loading）、三级请求函数回落、序号淘汰下旧响应 `isCurrent=false`、
    空响应 settle、数组响应原样交回、抛错透传、`beforeRequest`/`afterResponse` 钩子。
  - 既有三端单测与 e2e（82 条）全部保持绿 —— 请求漏斗是这些用例的核心路径，
    重构前后全绿是行为等价的最强证据。

  反向验证：把「空响应归一为 {}」改成「不回 {} 就不调 success」→
  `expected [] to have a length of 1 but got +0`（成功回调没被调用 = 加载会挂起）。

- 1df605f: 文档与守卫：删掉不存在的 EsForm `confirm` / `reset`，新增读者面 API 守卫。

  EsForm **从不 emit** `confirm` / `reset`（源码里没有 `defineEmits`），但 README 的 Events
  表与三站快速开始都在教 `@confirm` —— 宿主照抄过去得到的是永久静默：按钮点了、页面没反应、
  也没有任何报错。按「文档服从实现」处理，删除这些示例，改为文档化真实写法
  （`configBtn` 的 `click`，或 `triggerEvent` + `key: 'query' | 'rest'` 联动外层表格）。

  同时修掉同一类的另两处「读者面教了不存在/已废弃的东西」：

  - 快速开始与安装页仍 `import { EsPlusResolver } from 'es-plus-ui/resolver'`（v1.4 已改名
    `@es-plus/vue3`），新用户第一段复制粘贴即失败；`why-es-plus` 的示例同样；
  - 站点 Playground 的 EsForm 面板绑的是 `@confirm` / `@reset`，于是「提交结果」面板
    从来不会出现。

  新增 `check:reader-api` 守卫（进 `check:consistency` 的 site-docs 组）：面向读者的
  markdown / 站点视图里不得出现 `from 'es-plus-ui…'` 的 import、`<es-form>` 标签上不得挂
  `@confirm` / `@reset`；例外走带理由的白名单。守卫自带扫描数下限，避免改名后静默空转。

- 1df605f: 修复：请求漏斗判据三份副本且 core 版**不可复用**（D8 第一批）。附带记录一次误判与纠正。

  ## 缺陷

  `checkQueryFields` 在 core 与三个渲染器里**各有一份**，而且它们回答的不是同一个问题：

  | 位置                | 键集                                       | 语义                           |
  | ------------------- | ------------------------------------------ | ------------------------------ |
  | core `request.ts`   | total / pageSize / current / **listData**  | 要求 4 键**齐全**              |
  | vue3 / vue2 / antdv | total / pageSize / current / **tableData** | 只要求「对象里的键都在白名单」 |

  核心是**两套键**：`ConfigFormFieldOut`（内部约定）用 `listData`，用户面 `ConfigTableOut` 用
  `tableData`（更早版本里叫 `listData`，所以两者长得很像但不同义）。因此 core 的
  `checkQueryFields` **不能**被渲染器复用 —— 这正是审计写的「core 版不可复用」。

  收敛后：

  - `checkQueryFields`（内部）：文档化两套键的区别，语义保持不变（要求齐全）；
  - **新增 `checkConfigTableOut`**（用户面）：三端共用，语义保持不变（允许部分映射，
    白名单外键与非空字符串校验同旧实现）；
  - 导出 `CONFIG_FORM_FIELD_KEYS` / `CONFIG_TABLE_OUT_KEYS` 作为键集的唯一真源；
  - 三个渲染器删掉本地副本，改用 core。

  ## 一次误判（值得留档）

  我最初的判断是：三端本地判据「不要求键齐全」是个 bug —— 漏 `tableData` 的部分映射
  会被当成完整映射原样采用，`tableData` 为 undefined → 空表。我甚至用 vue3 单测证明了
  `configTableField.tableData === undefined`，然后把判据改成「要求 4 个键齐全」。

  **这个"修复"是回归。** `generated-runtime.spec` 的 golden 用例
  `31-inventory-response-map` 立刻变红：它的配置正是

  ```json
  "configTableOut": { "tableData": "list", "total": "totalCount" }
  ```

  只映射 2 个键 —— 因为**部分映射就是契约**：消费侧逐键遍历 `configTableField`，
  只映射出现的键，缺失的键保持默认。我那句「`tableData` undefined」观察是真的，
  但推论错了：那不是「映射被误用」，而是「这个键本来就没映射」。

  已有测试抓住了它，我把判据改回按历史行为保真，并把这个过程写进测试注释与
  changeset，避免后来者用同样的推理再改坏一次。

  顺带修掉一个真实的小洞：判据现在拒绝**空对象**。此前 `{}` 会被判为有效并被原样采用
  （什么都不映射），而 `fieldOutput` 那条调用支路没有额外的非空守卫。

  ## 守卫

  新增 `scripts/check-request-single-source.mjs`：禁止渲染器里再出现
  `checkQueryFields` / `checkConfigTableOut` / `formatConfigOut` / `queryTableListMethod`
  的本地定义。已进 `check:consistency`（161 步）。

  剩余的两类副本（`formatConfigOut` ×3、`queryTableListMethod` ×3）以**显式债务**登记在
  守卫的 `ALLOW` 里并带棘轮（`DEBT_MAX = 6`，只许降）—— 它们是 D8 的第二、三批，
  签名与回调形状差异较大（vue3 93 行 / vue2 48 行 / antdv 87 行），不适合和判据一起改。

  反向验证：往 vue2 加回一份本地 `checkQueryFields` → 守卫精确报红。

  ## 测试

  - `packages/core/__tests__/request-d8.spec.ts` 12 条（两套键集互不混用、部分映射通过、
    空对象拒绝、白名单外键拒绝、内部要求齐全）；
  - `packages/vue3/__tests__/d8-config-table-out.spec.ts` 3 条（部分映射被采用、空映射回落、
    拼错的键回落）。

- 1df605f: 修复：SSR 下弹窗的两个问题（D10 / WP-C4）。

  ## 一、vue3 在**渲染期**读 `window.innerHeight`

  `initDialogHeight` 是 computed，内部调 `getMaxContentHeight()` → `window.innerHeight`。
  computed 在渲染期求值，服务端没有 `window` —— 一个纯展示属性就能把整页 SSR 打挂。

  值得记一笔的对比：**vue2 / antdv 两端早就有** `typeof window !== 'undefined' ? window.innerHeight : 800`
  的守卫，只有 vue3 漏了 —— 典型的三端漂移。

  修法：视口高度改成 `ref`，SSR 用确定默认值（800），客户端 `onMounted` 后立即改正并监听
  `resize`。用 ref 而不是「在函数里判断 `typeof window`」，是因为后者在 computed 里**不可观察** ——
  值不会在客户端 hydrate 后自动重算。

  ## 二、`useDialog()` 在服务端只会得到裸 `ReferenceError`

  命令式弹窗要 `document.createElement` 造容器、挂 `document.body`、解析 `appendTo` 选择器。
  SSR 期调用得到的是 `document is not defined`，堆栈指不到本库 API，用户分不清
  「是我在 setup 里调了它」还是「库坏了」。

  core 新增 `assertClientSide(apiName, hint?)`，三端 `useDialog` 入口统一调用，抛**可操作**的错误：

  ```
  [@es-plus] `useDialog()` 只能在浏览器端调用：服务端渲染（SSR）时没有 document。
    · 把它放进 `onMounted()`、生命周期钩子之外的用户事件（click 等），或者只在客户端组件里调用；
    · SSR 页面可以正常渲染 EsForm / EsTable（纯声明式），但**弹窗是客户端能力**；
    · 若只想在 SSR 期跳过，用 `import.meta.env.SSR` / `process.server` 判断。
  ```

  判据用 `typeof document` 而不是 `typeof window`：有些运行时给了 window 但没有 document，
  而本库要的正是 document。

  ## 三、README 写清支持范围

  三端 README + 根 README 新增「SSR 支持范围」：**声明式组件 ✅ / 命令式 API ❌**，
  附正确写法（放进 `onMounted`）与「为什么这条边界是刻意的」。

  ## 测试

  - `packages/core/__tests__/d10-assert-client.spec.ts` 5 条：有 document 不抛、
    无 document 抛且信息含 API 名/SSR/document、给出正确做法、自定义 hint、
    **判据是 document 而非 window**；
  - `packages/vue3/__tests__/d10-ssr-dialog.spec.ts` 4 条：用真正的
    `@vue/server-renderer` 渲染（无 window 环境）。

  ## 两次「测试没有牙齿」，都记在注释里

  1. **`visible: false` 时 computed 根本不被求值** —— 有 bug 也是绿的。必须是 `visible: true`。
  2. **`delete globalThis.window` 在 happy-dom 下删不掉**（属性不可配置），
     「没有 window」的条件压根没建立。改成 `globalThis.window = undefined`。
  3. 另外 core 的 node 环境**本来就没有 document**，第一版测试写
     `expect(typeof document).not.toBe('undefined')` 直接依赖环境；改为**显式构造**两端。

  反向验证：把 `assertClientSide` 改成空实现 → 4 条红
  （`SSR 下调用 useDialog 竟没有报错 —— 会在别处以裸 ReferenceError 炸掉`）。
  中途还发现测试导入的是构建产物，破坏源码不会变红 → 改为从 `../src` 导入。

  ## 如实说明一处「审计说法未能在组件级复现」

  `ElDialog` 走 Teleport，纯 SSR 下插槽内容不渲染，因此**通过 `<EsDialog>` 声明式使用**时
  那个 computed 不会被求值 —— 审计描述的「SSR 报错」未必经此路径发生。
  但「渲染期读 window」这个不安全的形态确实存在（也确实是三端里唯一漏掉守卫的一端），
  已消除；判据从「组件级崩溃复现」退到「函数级 SSR 分支 + 真 SSR 渲染冒烟」，
  这个降级在此说明，不假装达到了更强的证明。

- 1df605f: 表格高度算法下沉 core（WP-C5 燃尽第一项），并修正镜像率守卫的**指标缺陷**。

  ## 一、先修守卫：比率会惩罚真正的去重

  上一版用 Jaccard 比率做棘轮，实测撞到反常：把 `use-table-resize` 里完全共享的 13 行
  算法下沉到 core 后，比率从 81% **涨到 83.7%** —— 删掉的正是「三端都有」的行，
  分子分母同减，比率上升。**比率会惩罚真正的去重**，拿它当棘轮会把人往反方向推。

  改成主指标 **三端共享行的绝对条数**（`|A∩B∩C|` 求和）：下沉共享代码它下降，
  往三端各抄一段它上升，方向与目标一致。比率仍打印，只作诊断。

  ### 还有一个局限，已写进守卫头注

  它把「不可避免的胶水」也算成共享行：算法下沉后，三端剩下的是结构相同的薄调用块
  （读几个 DOM 尺寸 → 调 core → 写回 ref），这些行本来就完全一致。实测 13 行算法下沉后
  共享行只从 84 降到 71 —— 因为新增调用块又贡献了约 10 行「相同」行。
  **数字降得慢不等于没做对**：判断收敛要看「共享行里还有多少是算法/判定逻辑」+
  「core 侧是否已有单源实现与测试」。

  ## 二、下沉内容

  core 新增 `table-height.ts`（纯函数，零依赖、无 DOM）：

  - `parseTabHeight(value)` → 三类：`px` / `measure`（有单位，必须量真实容器）/ `fallback`。
    历史 bug 就在这里：`parseInt('100%')` 得到 100（把「占满」当成 100px）、
    `parseInt('1.5rem')` 得到 1。
  - `computeTableHeight({...})` → 「容器高 − 表头 − 按钮条 − 分页器」的算式，含
    「容器比要减的还矮」时的兜底（`NEGATIVE_SLACK`），避免高度变负塌成一条线。
  - `extraHeight`：antdv 专用（a-table 的 `scroll.y` 只控制 body，表头是独立一块）。

  三端 `use-table-resize` 删掉 13 行本地算法，改为「量 DOM → 调 core」。

  ## 三、被既有测试抓住的一次回归

  我的批量替换**丢掉了 antdv 特有的表头扣减**（`.ant-table-header` / `.ant-table-thead`
  的 `getBoundingClientRect`），`adapter-antdv/__tests__/use-table-resize.spec.ts` 立刻红
  （`expected 600 to be 552`）。修法不是把逻辑塞回去，而是给 core 的入参加
  `extraHeight` 显式表达「额外固定占位」—— 顺带把 antdv 的差异变成了**有名字的契约**。
  另外替换脚本产生的多余空行也一并整理。

  ## 测试

  - `packages/core/__tests__/table-height.spec.ts` 20 条：三类解析（含
    `100%`/`1.5rem` 不被 parseInt 吃掉、NaN/Infinity → fallback）、算式各分支
    （px 优先 / height 或 measure 用容器高 / NaN 回退 450 / 负值兜底 / 整数结果 /
    `extraHeight` 参与扣减与兜底 / 常量是对外承诺）；
  - 三端既有 `use-table-resize` 用例（含 antdv 28 条）全绿；
  - 守卫反向验证：往三端各抄同一段 5 行 → `共享行 43 超过上限 39`、`合计 202 超过上限 198`。

  反向验证（算法层）：删掉 `measure` 分类 → `parseTabHeight` 用例精确红在
  「**有单位**的其它值 → measure」。

- 1df605f: 跨页选择状态机下沉 core（WP-C5 燃尽第二项）：`use-table-selection` 共享行 39 → 2。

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

- 1df605f: 修复：`formtype: 'Upload'` 在 vue3 / antdv 渲染成不可点击的空控件（D2）。

  `ElUpload` / `AUpload` 的**可点击区就是它们的默认插槽**。vue3 与 antdv 的渲染分支只在
  调用方给了 `triggerRender` 时才挂插槽 —— 于是按文档写 `{ prop: 'avatar', formtype: 'Upload' }`
  得到的是一块看不见、点不到的区域：配置合法、零告警、校验也照常，用户只会觉得「上传坏了」。
  vue2 端一直有默认「选择文件」按钮，三端因此行为不一致。

  - vue3 / antdv 补默认触发器（`el-button` / `a-button`，primary + small），
    `picture-card` 模式落到 `trigger` 插槽、其余落 `default`（ADV 无 `trigger`，落 `default`）；
  - 文案走新增的内置字典键 `selectFile`（zh: 选择文件 / en: Choose file）——
    顺带把 vue2 里写死的「选择文件」也收进字典，英文宿主不再拿到中文按钮；
  - 文案从**包内** locale 桥取（`../locale`），`configureEsPlus({ locale })` 后按钮文案会跟着重算。

  ## 同时：D11「数组路径校验失效」经实测**不成立**，已从缺陷清单更正

  审计把这条列为【推断】（依据是 vue3 模板 `:prop="item.prop"` 原样透传、而 antdv 写了
  `toAdvNamePath`）。真实浏览器实测：`user.name` 与 `list[0].code` 的必填校验在三端**都生效**
  （页面真的出现了「请输入姓名」「请输入编码」两条错误文案）。因此不做「修复」，只补用例钉住。

  ## 测试

  `__tests__/e2e-runtime` 新增 `tests/form-parity.spec.ts` 与三端 fixture 区块（D2 + D11），
  6 条用例跑在真实 Element Plus / Element UI / Ant Design Vue 上。

  反向验证：撤掉 vue3 的默认触发器并重构建 → D2 用例在真实浏览器里红（`toBeVisible() failed`）。

  > 途中两次单测探测给出相反结论（一次 `wrapper.vm.validate` 不存在、TypeError 被 catch 当成
  > 「拦住了」；一次连扁平字段都不校验）—— 这正是「必须用真实浏览器判定」与「探针要自证」的
  > 实例，已在 spec 头注里记下。

- 1df605f: 记录并收口：vue2 + Element UI 的 locale **无法由本库注入**（D9 的 vue2 端）。

  ## 结论先说：这一端不能用 vue3/antdv 的做法

  - vue3：`ElConfigProvider` + 可注入的 `localeContextKey` → 按子树注入（已做）；
  - antdv：`ConfigProvider` + 可注入的 `localeData` → 按子树注入（已做）；
  - **vue2 + Element UI 2.x：两者都没有。** 它的国际化是**全局单例** ——
    `element-ui/lib/locale` 里一个模块级 `lang` 变量，`use()` 改写它，所有组件通过 `t()` 读。

  ## 试过、不成立的两条路（都实测过）

  1. **深路径 `require('element-ui/lib/locale')`**：本包产物是 `es` + `umd` 双格式，
     `import` 条件解析到 ESM 文件，而 **ESM 里没有 `require`** —— 生产环境直接失效，
     `try/catch` 只会把它变成「静默不生效」。另外该模块加载时会 `require('vue')` 并操作
     `Vue.prototype`（vue-i18n 兼容层），在纯 Node ESM interop 下**加载即抛**
     （vitest 里就是这样：`Cannot read properties of undefined (reading 'prototype')`）。
  2. **静态 import 它**：会把 element-ui 的 utils 链打进本库产物；而且绕不开单例时序 ——
     宿主之后 `Vue.use(ElementUI, {locale})` 又会覆盖。

  ## 实际交付

  - `packages/vue2/src/element-locale.ts`：
    - `applyElementLocale(name, { apply })` —— 把解析出的 locale 名交给**宿主钩子**
      `elementLocaleApply`（宿主用自己的方式对齐 Element UI）。契约：返回 `false` = 对不齐，
      无返回值/`true` = 成功，钩子抛错也只降级为 `false`（不许让 `install` 失败）。
    - `elementLocaleHint(name)` —— 宿主没提供钩子时的**可操作告警**：点明是 Element UI 的文案、
      为什么本库代劳不了，并给出两条可直接复制的修法（`Vue.use(ElementUI, {locale})` /
      `locale.use(en)`），以及「两边都配会互相覆盖」的坑。
  - `install`：仅当宿主**显式传了 `locale`** 时才走这条路（没传就完全不干预，尊重宿主自己的配置）；
    对不齐时打一条告警，可用 `silenceLocaleNotice` 关掉。
  - 主站 `es-plus-docs/src/docs/vue2.md`：在「不支持」表里把这条写清楚（含钩子说明）。

  ## 测试

  `packages/vue2/__tests__/d9-element-locale.spec.ts` 10 条：钩子收到原样 locale 名、
  `false`/无返回值/`true` 三种返回、无钩子时 `false`（不假装能对齐）、钩子抛错不冒泡、
  告警文案必须点明原因 + 含两条可复制修法 + 提到互相覆盖的坑。

  反向验证：把钩子存在性检查改成恒真 → 5 条红（含「宿主没提供钩子 → false（本库不假装能对齐）」）。

  ## 一处被守卫纠正的记录

  告警文案里含 `import ElementUI from 'element-ui'` 的示例，用**普通字符串**写会被
  `check-bundle-sources` 判成「本模块从根入口 import」（它只把**模板字面量**当展示示例）。
  已改用模板字面量，并在函数注释里记下原因 —— 免得后来者又改回去。

  ## 待用户执行

  vue2 宿主若要用英文 UI 文案，需在 `main.js` 自行配置 Element UI 的全局 locale
  （或在 `Vue.use(EsPlus, { locale, elementLocaleApply })` 里提供对齐钩子）。
  这不是本库能代劳的事，已在文档与告警里写清。

- 1df605f: 测试：三端行为矩阵第一批（操作列两种写法），并让 5 个守卫不再「空集即绿」。

  ## 三端行为矩阵（WP-C1 第 1 批）

  `__tests__/e2e-runtime` 新增 parity fixture 与 spec：**同一份配置**在真实
  Element Plus / Element UI / Ant Design Vue 上各渲染一遍，断言只落在行为上。

  第一批覆盖 D1：`prop: 'operate'`（生成器 SFC 模式）与 `prop: 'action'`（AI 契约
  CrudPage 模式）必须**都**渲染出行内按钮；而 `action` 不带 `btns` 时必须仍按普通
  数据列显示业务值（审计日志式「操作类型」字段不能被吃掉）。

  为什么必须在浏览器里跑：单测能证明 `isOperationColumn()` 返回 true，证明不了
  「btns 真的变成了单元格里的按钮」—— D1 能长期存活，正是因为三层断言都止步于
  「列对象上有 btns」，中间那一步没人看。反向验证：撤掉修复后该用例在真实浏览器里
  变红（`expected 0 to be 3`）。

  ## 守卫加固（WP-G1/G2/G11）

  - 新增 `scripts/lib/guard-hardening.mjs`：`requireFloor`（扫描面下限）、
    `createSkipCounter`（跳过率上限）、`--bless` 语义（必须带 `--reason`，CI 禁用）。
  - 5 个「扫不到文件 ⇒ 循环 0 次 ⇒ 打印 ✅」的守卫加下限：
    `check-pc-large-data-guard`、`check-design-tokens`、`check-demo-validate-promise`、
    `check-code-block`，以及 `check-render-plan`（同一类结构）。
  - `--update` 改名 `--bless`：`check-design-tokens`、`check-render-plan` 两条基线守卫
    现在**先校验理由再写盘**（此前「忘了写理由」也会把基线/快照改掉），理由与日期
    落盘到基线文件的 `blessedReason` / `blessedAt`；旧参数名被调用时直接报错并给出指引。
  - `check-bundle-budget` 与 `gen-prerender --check` 从「只在合并到 master 后跑」
    前移到 PR 阶段的 docs-build job（它们需要真产物，而那里刚好构建完）。

- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [9df591e]
- Updated dependencies [1df605f]
- Updated dependencies [c551c8e]
- Updated dependencies [7036446]
- Updated dependencies [ec8f3ec]
- Updated dependencies [bec3885]
- Updated dependencies [75d773b]
- Updated dependencies [e749c24]
- Updated dependencies [d9ee3c3]
- Updated dependencies [1df605f]
- Updated dependencies [4886cf3]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [073d208]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [178c21f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [19981e7]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [e98cafa]
  - @es-plus/core@1.6.0

## 1.6.1

### Patch Changes

- e9c3efa: 修复 Vue 2.6 下 `import '@es-plus/vue2'` 即抛错（1.6.0 回归）

  1.6.0 把内置文案收敛到 core 的 `resolveBuiltinText` 后，`locale.ts` 在模块顶层执行
  `ref(getLocaleVersion())`。ES 模块的依赖先于使用方求值，所以这行发生在用户
  `Vue.use(EsPlus)` 之前；而 `@vue/composition-api` 的安装当时仍只在 `install()` 里，
  Vue 2.6 宿主因此在 import 阶段就命中：

  ```
  [vue-composition-api] must call Vue.use(VueCompositionAPI) before using any function.
  ```

  现在 `vue-compat` 在导出 `ref` 等 API 之前，按 `Vue.version` 判断并在模块求值阶段安装
  polyfill（Vue 2.7+ 走原生分支，不受影响），同时以 `__composition_api_installed__`
  标记避免 `install()` 二次安装。新增 `vue26-import-order.spec.ts` 回归覆盖安装时机。

  受影响范围：仅 Vue 2.6.x 宿主；Vue 2.7+ 行为不变。用户侧无需改代码。

- Updated dependencies [e2a0a8d]
  - @es-plus/core@1.5.1

## 1.6.0

### Minor Changes

- ae61615: 三端渲染器新能力：抽屉弹窗、表单详情/分组/嵌套、列筛选、内置文案单源

  三个渲染器同批落地（同一份配置，三端行为对齐）：

  - **弹窗**：新增 `type: 'drawer'` 抽屉底座；`useDialog` 的调用入参收窄为按 type 判别的
    `DialogCallOptions`（抽屉拒绝 `isDraggable` / `fullscreen` / `hiddenFullBtn` /
    `alignCenter` / `top`，弹窗拒绝 `direction`）。**类型行为变化**：这类误配此前能编译通过、
    运行时静默无效，现在 `tsc` 直接报错；`DialogOptions` 本身仍是扁平全量，配置槽与缓存合并
    不受影响。
  - **表单**：`mode="detail"` 只读详情模式；分组容器 Tabs / Steps / Collapse
    （`formLayout.layout` 与 `dialogs.<id>.formLayout.layout`）；嵌套对象容器（字段 `children`
    一层摊平 + 标题行）；新增 `TreeSelect` / `Autocomplete` 两种 formtype。
  - **表格**：列级 `autoFilters` 从 `dataOptions` 自动派生筛选（`ColumnFilterMode` 三端同规）；
    默认引擎的 `exportData()` 改为内置 CSV 兜底（此前是静默 no-op）；`import` 按钮发出专用
    事件；vxe-only 键在非 vxe 引擎上运行时剥离并告警。
  - **文案与无障碍**：内置按钮文案改走 core 的 `resolveBuiltinText`，支持运行期切换语言；
    三端补齐廉价可访问名（图标按钮、表单标签、表格操作列）。
  - **新增公开类型**：`FormGroupOption` / `FormGroupLayout` / `DialogModalOptions` /
    `DialogDrawerOptions` / `DialogCallOptions` / `ColumnFilterMode` / `TableColumnFilterOption`。
  - 依赖 `@es-plus/core` 的下限同步抬到 `^1.5.0`（上述能力由 core 新增模块提供）。

### Patch Changes

- Updated dependencies [a9ff37c]
- Updated dependencies [ae61615]
  - @es-plus/core@1.5.0

## 1.5.0

### Minor Changes

- 3b30d00: 三端渲染与列合成收口（AI 原生化 AN-06…AN-11）

  - **前导列合成单一真源**：选择列 / 序号列 / 展开列改由 core 的
    `synthesizeLeadingColumns` + `buildLeadingColumns` 生成，顺序统一为
    `selection → index → expand`。此前 8 条列产出路径（三端各自的默认 / 虚拟 / vxe 引擎，
    外加 antdv 的 `adaptColumns`）里，三份 vxe 适配器各写一份 if，两处默认引擎则完全没有
    —— 同一配置切换引擎就少一列，现在收敛到一处。
  - **幂等且不覆盖显式列**：已显式声明同类型列（含 `hidCol`）时不再注入；合成列不参与
    formatter 注入与 `width → minWidth` 转换。
  - **`ellipsis` / `defaultSort` 生效**：`ellipsis` 发射为 `column.showOverflowTooltip`
    （含 vxe 适配），`defaultSort` 三端映射。
  - **`multiSelect` / `snIndex` 运行时接线**：生成配置即可用，不再是「生成器懂、运行时不懂」。
  - **无静默丢弃**：字段/列级 `permissions`、`editConfig` 等此前被吞掉的配置现在要么生效、
    要么显式告警。
  - **antdv 的差异是消费者差异**：选择列由 `rowSelection`、展开列由 `expandedRowRender`
    渲染，二者都不进 `adaptedColumns`；只有序号列是真实列，其默认值改取 core 的
    `LEADING_COLUMN_DEFAULTS.index`，不再各写一份字面量。
  - 回归：三端 mount 测试与 vxe 引擎测试补齐（含「显式 index 不重复」「与选择列共存仍在
    首位」「antdv 序号列取 core 默认」），`check:capability-parity` 对账矩阵 ↔ schema ↔
    运行时消费点。

- b71d8c5: 扁平配置键、默认值层与 fail-closed 权限门（P5 / P5b / P6）

  这一批在 `ai-native-runtime` 之后落地，此前没有任何 changeset 覆盖 —— 本轮补记。

  > **行为变更（需要留意）**：`permission` 门由 fail-open 改为 **fail-closed**。
  > 只有「声明了 `permissionValue` 但宿主没配 `permission()`」这一种错配会从**放行**变成
  > **拒绝并告警**；既没声明门、或门与判定函数都配齐的项目行为不变。见下方 core 段落。

  **`@es-plus/core`**

  - 新增 `checkPermissionValue`：无 `permissionValue` 放行；声明了门且配了 `permission()`
    以函数结果为准；声明了门但宿主漏配判定函数 → **拒绝**，并按权限码告警一次
    （去重）。`filterButtonsByPermission` / `normalizeButtonsHideState` 改为委托它，
    此前"没配就放行"的回退已删除。
  - 新增 `normalizeSectionConfig`（写入时归一）：展平 `EsTable` / `EsForm` / `EsDialog`
    下的 `methods` 嵌套（同名键以 `methods` 内为准）、剥掉 `$httpRequest` 的 `$` 前缀但
    保留原名、把 `configQueryfieldOutput` 改名为 `configQueryFieldOutput`。
  - 新增 `resolveComponentConfig`：两条安装路径（`app.use(EsPlus, { EsTable: {...} })` 与
    `configureEsPlus`）写进「组件能读到的那份配置」的形状原本不同，现在统一为读时视图 ——
    安装之后再调 `configureEsPlus` 才真的能改到组件。
  - `TableOptions` 补上 `mergeConfig: { rowsBy: [...] }`（声明式合并单元格）：它早就被
    antdv 渲染器、schema 与 MCP 提示词消费，却从未在任何一份契约里声明过，用户照着写会撞
    TS2353。
  - `core` ↔ `shared` 同名契约常量加全等守卫，两边不再可能各自漂移。

  **三端渲染器（`@es-plus/vue3` / `@es-plus/vue2` / `@es-plus/adapter-antdv`）**

  - 接入扁平配置键与 **defaults 层**：`options` prop 默认值改为 `{}`，内置默认值移进
    `tableOptions` computed（`{ ...内置默认, ...全局 defaults, ...props.options }`）。
    此前每个键都算「显式传入」，**全局默认值永远赢不了内置值**；现在实例 > 全局 > 内置。
    模板与脚本统一读 `tableOptions`（vue3 约 40 处）。
  - `provide` 从安装时的快照改为读时视图（`createGlobalConfigView` /
    `createComponentConfigView`），`install` 之后调 `configureEsPlus` 才生效。
  - 三端 12 处本地 `checkPermission` / `hasPermission` 实现全部替换为 core 的单一真源。
  - `dataOptions` 形状三端统一：放行 `children` / `tagType`，前门校验通过的配置不再被
    本库自己的类型判红；新增逐键对账守卫。
  - `es-crud-page` 的 `formLayout.labelWidth` 落到**字段**（此前误取
    `layout.labelBtnWidth`，只改了空按钮行，查询字段标签宽度不变）；按钮行专用键保持独立。
  - `operationColumn.fixed` 不再用 `|| 'right'` 把显式 `fixed: false` 顶成右固定。
  - antdv 权限位与分页 `layout` 与 vue3 对齐。

### Patch Changes

- Updated dependencies [3b30d00]
- Updated dependencies [b71d8c5]
  - @es-plus/core@1.4.0

## 1.4.0

### Minor Changes

- 4541d3e: 移除 `DialogOptions.onSubmit` —— 该选项从未生效，请改用 `configBtn[].click`。

  **这不是「删功能」，是承认该 API 不存在。** 三端没有任何一个 dialog 组件 emit `submit`：
  vue3 声明了事件并写了一个**零引用**的 `handleConfirm`（唯一会 emit `submit` 的地方）；vue2 把
  `'submit'` 列进了 `emits` 却从不 emit；antdv 连声明都没有。而三端 `useDialog` 合计 17 处在包装
  `onSubmit`、4 个类型文件声明了它 —— 除最后一步外整条链都接好了，唯独没有触发点。

  因此升级后：

  - **运行时行为完全不变** —— 传 `onSubmit` 的代码本来就不会被调用（弹窗底部按钮只在 `configBtn`
    非空时渲染，写了 `onSubmit` 的调用其实一个按钮都没有）；
  - **类型上会看到错误** —— `DialogOptions` 不再有该字段，这是本次唯一的破坏性变更，故记 minor。

  迁移方式（把确认逻辑挂到按钮自己的 `click` 上）：

  ```ts
  dialog({
    render: (h) =>
      h(EsForm, {
        /* … */
      }),
    configBtn: [
      { name: "取消", click: (_, { close }) => close() },
      {
        name: "确定",
        type: "primary",
        click: (_, { close, getRefs }) => {
          getRefs("form")
            ?.validate()
            .then(() => close());
        },
      },
    ],
  });
  ```

  一并删除：三端 `useDialog` 里的 17 处包装、vue3 的 `submit` 事件声明与死代码 `handleConfirm`、
  vue2 `emits` 里的 `'submit'`、`dialog-options.schema.json` 里的 `onSubmit`（已同步三份副本）、
  `get_component_api` 中「exposed by the type but the runtime never wires it up」那条说明。

  文档站的 4 处示例与 API 表已迁移到上述写法（迁移前这些「点击确定」的示例其实点不动，因为压根
  没有按钮）。

### Patch Changes

- Updated dependencies [4541d3e]
  - @es-plus/core@1.3.0

## 1.3.0

### Minor Changes

- 修复三端同构中的「静默失效」类缺陷 —— 这些问题的共同点是**不报错、只是行为悄悄不对**，
  是同一份配置在某一端"没反应"时最难排查的一类。同时收敛若干跨端 API 差异。

  **`@es-plus/adapter-antdv`**

  - **EP 专有属性不再被静默吞掉**：`clearable` / `filterable` / `show-word-limit` / `collapse-tags`
    此前被原样透传给不认识它们的 Ant Design Vue 组件而失效（`grep allowClear` 曾为 0 命中）。
    现按 formtype 限定作用域映射为 `allowClear` / `showSearch` / `showCount` / `maxTagCount`；
    `collapse-tags-tooltip` 无等价物，改为**开发期一次性告警后丢弃**，不再无声消失。
  - **修复插件重复注册**：`install()` 补回 `isPlugin && Plugin` 守卫（vue3 早有针对该场景的守卫，
    本端遗漏且注释写着"完全对齐 vue3"），消除 dev 环境的
    `Component "EsForm" has already been registered` 告警。
  - **`useDialog` 返回值对齐三端的 `DialogResult`**：由裸 vNode 改为
    `{ instance, close, destroy }`，使 `const { close, instance } = dialog({...})` 这种
    在 vue3/vue2 与官方示例中通用的写法在本端也能工作。callable 上的 `.close()` / `.destroy()`
    保留不变，属纯增量变更。
  - **默认列对齐收敛为 `center`**：此前仅在显式配置时才设置 align，落到 a-table 默认的 `left`，
    造成"同一份配置三端三种对齐"，且与本包 vxe 引擎（center）自相矛盾。
  - **列 key 兜底改为确定性**：既无 `key` 又无 `prop` 的列此前用 `Math.random()` 生成身份，
    每次 computed 重算都产生新 key，破坏 a-table 的列状态（排序/筛选/列宽）并让快照失稳。
  - 自动 span 计算改回调用 `@es-plus/core` 的 `applyAutoSpan`，消除内联重写。

  **`@es-plus/vue2`**

  - **`validateField` 由 `void` 桥接为 Promise**：element-ui 的 `validateField` 是纯 callback 式，
    而 vue3(Element Plus) / antdv 返回 Promise。此前本端直接透传，导致
    `await form.validateField('name')` **立刻返回、完全不等待校验** —— 三端里唯独 vue2
    无法用 await 拦截字段级校验。现按 EP/ADV 语义桥接（通过 resolve、不通过 reject），
    并对"未匹配到字段"的情况直接放行，避免 Promise 永不 settle 造成调用方挂起。
  - `isFold` / `getBtnColSpan` / isFold 标注改回调用 core 的同名函数（逐行等价，纯去重）。

  **`@es-plus/shared` / `@es-plus/mcp-server`**

  - **`tableBtns` 接受 `position` 并归一化为 `code`**：schema 此前只声明 `code`，而 Zod 默认
    strip 未知键 —— 宿主 LLM 按 `esplus://crud-page-schema` 示例写 `position: 'right'` 时会被
    **静默改写成 `code: 1`（左侧）**：解析成功、零告警，按钮落到错误的一侧。
    现接受 `position`（渲染器契约里的推荐字段，三端 `BtnConfig` 均把 `code` 标为 deprecated）
    并通过 `.transform()` 归一化出与之一致的 `code`，保证下游读 `code` 的路径（生成物 JSON、
    golden 评分器）始终正确。
  - `toolbarBtns` 同样接受 `position`，不再被 strip。
  - **统一 `position` / `code` 的口径**：`esplus://conventions` 资源此前写着
    "Do NOT use a `position` field"，理由为"vue2 会忽略它"——**该理由不成立**（vue2 的
    `es-table/src/table-btns.vue` 与 `es-crud-page.vue` 都经由 core 的 `getButtonPosition`
    优先读取 `position`，已在源码上核实）。
    该错误口径与 `esplus://types`（标注 `code` 已 deprecated）、`esplus://crud-page-schema`
    （示例通篇用 `position`）三方互相矛盾，会把宿主 LLM 推向已废弃字段。三处口径现已统一。
  - NL→ 配置的 system prompt 同步修正按钮定位指引。

  > `tableBtns` 的 `position` 归一化同时被 `scripts/check-schema-contract.mjs` 守卫，
  > 并新增 golden 用例 `24-position-tablebtns.json` 覆盖该路径。

- 2d748f6: 修复表单透传逃生舱在 Vue 3 下静默失效的问题，并实现 item 级校验配置。

  **`props` / `on` 逃生舱（三端拉平）**

  - `props` 此前在 vue3 / adapter-antdv 从未被展开，而 core 的 `FormItemOption` 文档承诺
    「Vue 3 适配器中 `props` 与 `attrs` 会被合并透传」—— 同一份配置在 vue2 生效、在 Vue 3 静默丢弃。
  - `on` 此前为裸展开（`...row.on`）。Vue 3 的 `h()` 要求监听器是 `onXxx` 形式，裸键名会被当作普通
    prop，导致 14 种控件里只有 Upload 的 `on` 能生效。
  - 现在三端统一为：合并 `props` 与 `attrs` 透传，`on` 的事件名转换为 `onXxx`
    （已是 `onXxx` 的键名原样保留）。内部的 `onUpdate:modelValue` 等双向绑定仍然优先。

  **item 级校验（新能力）**

  - 新增 `FormItemOption.required` / `.rules`，注入到底层 form-item 的 `required` / `rules`。
  - 优先级：**`formItemOptions` 中的同名键优先**，`item.required` / `item.rules` 仅在前者未提供时注入
    （低层逃生舱优先，与 `attrs` > `placeholder`/`clearable`/`disabled` 的既有约定同构）。
  - item 级规则与 form 级规则是**叠加**关系（底层组件语义：item 级在前，消息优先）。

  **全局配置修复**

  - `EsPlusGlobalConfig.EsForm.rules` 此前是**死配置** —— 组件从未读取它，配置后静默不生效。
    现在它作为 form 级规则的兜底，与组件 `props.rules` 按字段名浅合并（组件同名键优先）。

  **其它**

  - core 新增导出 `resolveItemValidateProps` / `resolveFormRules`，三端共用同一份优先级实现。
  - 补齐 vue3 / adapter-antdv 的类型：`FormItemOption` 增加 `props` / `required` / `rules` /
    `formItemOptions`，`formtype` 联合补回漏掉的 `'InputNumber'`；`EsTableInstance` 补上运行时
    早已暴露但类型缺失的 `reload` / `doLayout`。
  - 修复 vue2 `EsErrorBoundary` 的模板：其根节点是两个 `<slot>`，违反 Vue 2 单根约束
    （编译器报 `Cannot use <slot> as component root element`），默认插槽为多节点时无法渲染。
    现包一层 `display: contents` 容器，不改变宿主布局。
  - 修复 vue3 vxe 引擎中 `<template v-for>` 的 `key` 放置位置。
  - 新增 vue2 SFC 模板编译守卫测试，防止单根类问题再次潜伏。

### Patch Changes

- db7eb46: 对齐三端表格同构缺陷，并移除从未生效的契约字段。

  **`@es-plus/core`**

  - **移除 `BtnConfig.nameKey`**：该字段自声明起就无任何读取（三端按钮均直接渲染 `name`），
    属「契约声明 ≠ 实际消费」。经评估接线需改约 30 处三端按钮渲染点、收益不成比例，故移除；
    同步更正 `config.ts` 的 `t` 注释与 `adapter-antdv/README.md` 的 i18n 说明
    （此前写作「labelKey / nameKey → text」）。
    说明：纯类型面移除，运行时行为不变（该字段从未生效）。

  **`@es-plus/vue2` / `@es-plus/adapter-antdv`**

  - **并发分页/请求竞态对齐 vue3**：`es-table` 的本地请求函数改为递增请求序号（requestTicket），
    只让最新请求写数据 / 清 `requestError` / 复位 loading；被淘汰请求静默 `resolve(undefined)`，
    不再误报 `request-error`；边界回退的递归请求不被序号机制误杀。
  - **`useTableResize` 运行期快照对齐 vue3**：`heightType` / `tabHeight` 支持 ref/getter，
    运行期修改生效；`heightType` 变化时重挂 ResizeObserver。
  - **（antdv）`useTableSelection` rowkey 运行期读取**：`rowkey` 支持 ref/getter，
    运行期切换后选择按新键判定。

  **本次复核补充修复（对抗式审计发现）**

  - **`dataOptions.disabled` 透传**（vue3 / adapter-antdv）：Select/Radio/Checkbox 选项此前丢弃
    `disabled`，禁用项仍可点；现随选项透传（vue2 本就已支持）。
  - **antdv 嵌套路径支持方括号**：`toAdvNamePath` / `nestDottedRuleKeys` 此前只按 `.` 切分，
    会破坏 schema 明确支持的 `prop: 'a[0].b'`（ADV 读 `model['a[0]']` → 校验必错）。
    改为复用 core 新增的**单源分词器** `parsePathSegments`（与 `getNestedValue/setNestedValue` 同源）。
  - **antdv 透传不得覆盖 v-model**：`rowPassThrough` 现在剔除 `value/checked/targetKeys/fileList`，
    用户经 `props/attrs` 透传的同名值不再覆盖内部 model 绑定（与 vue3 剔除 `modelValue` 同构）。
  - **左栏 / 单行按钮 `triggerEvent` 对齐**（vue3 / adapter-antdv）：此前只有右栏走 `clickBtn`，
    查询/重置在左栏或单行布局下不生效，与 vue2 不一致；现三端统一。
  - **表格请求提前返回不再卡 loading**（三端）：无 url / 无 httpRequest 的 fail 分支补收
    `loadingStatus`，避免上一请求在途时其 `finally` 因序号过期跳过复位而永久转圈。
  - **useTableResize 观察器不再在连续变更时泄漏**（三端）：仅 `heightType` 变化才重挂 observer，
    `tabHeight` 变化只重算；`startObserver` 幂等（先断开旧 observer）。
  - **vue2 `onlyInstance` 延迟销毁加 visible 守卫**：关闭后 300ms 内被重新打开不再误销毁。

  **门禁加固（脚本层，非发布包）**

  - `check-renderer-parity`：去注释后再匹配组件 token（此前把组件名写进注释即可绕过）。
  - `check-contract-consumption`：去注释 + 花括号深度识别字段（此前写死两格缩进、注释也算消费）。
  - 新增 `props` 到 `form-item.schema.json`（此前 MCP/LLM 按 schema 无法发现该逃生舱）。
  - CLI `isSafePathSegment` 拒绝 Windows 会规范化的结尾空格/点（`'.. '` 绕过）。

  **验证**：全量测试全绿；各修复均补回归测试并逐条反向验证。

- 146d155: 收尾修复审计剩余的三项跨端差异。

  **adapter-antdv**

  - **Upload `limit` → `maxCount`**：此前 `limit` 被静默忽略（ADV 用 `maxCount` 限制文件数），
    超限限制失效；现自动映射。`on-exceed` 在 ADV 无对应事件，改为显式告警而非静默透传无效 prop。
  - **DatePicker/TimePicker 回写统一为原生 `Date`**：未配置 `valueFormat` 时此前回写 dayjs，
    与 vue3/vue2 的 Element 语义（回写 Date）分歧，导致 `model.date.getTime()` 在 antdv 抛错。
    现统一回写 `Date`；配置 `valueFormat` 时仍回写字符串（对齐 EP value-format）。
    **行为变化**：依赖 antdv 侧拿到 dayjs 的代码需改为读 `Date`。

  **三端 `es-table`**

  - **裸数组响应直接作为表格数据**：此前只有 core 的 `formatConfigOut` 有数组直传路径，
    三端表格的本地映射没有，导致「接口直接返回数组」时渲染空表。现三端本地 `formatConfigOut`
    在收到数组时把数组作为 `tableData`、`total` 取长度。

  各修复均补回归测试并反向验证。

- 8d66e9b: 修复源码审计结构性档（`docs/source-audit-report.md` 第七节）中的 P1 缺陷。

  **vue3**

  - **分页/请求竞态**：`es-table` 此前用全局 `loadingStatus` 当互斥锁，在途时直接
    `fail(request already in progress)`；而翻页先改页码再发请求。现改为递增请求序号，
    只让最新请求写数据/清错误，被淘汰的请求静默 `resolve(undefined)`（不再误报 request-error）。
  - **`modelValue` 被透传覆盖**：`rowPassThrough` 现在剔除用户经 `props`/`attrs`/`on`
    透传的 `modelValue` 与 `onUpdate:modelValue`，保持内部双向绑定优先。
  - **运行期配置快照失效**：`useTableResize` 支持 ref/getter 并在 `heightType`/`tabHeight`
    变化时重挂 observer / 重算；`useVirtualSelection` / `useColumnAdapter` 的 `rowkey` 改为
    动态读取（支持 ref）。

  **adapter-antdv**

  - **Transfer**：补 `label→title`、`value→key` 映射，并让 `row.dataOptions` 成为数据源
    （优先级 `dataSource` > `data` > `dataOptions`）。
  - **`props` 参与字段映射**：新增 `mergedRowAttrs`（attrs 优先），使 `props.type`、
    `props['active-value']`、`props.texts/max`、`value-format` 等同名配置不再被忽略；
    保留「`attrs.type` 优先于 `props.type`」的历史回归守卫。
  - **嵌套 prop 校验**：`a-form-item` 的 `name` 改为数组 name path；form 级规则绑定前把
    `'user.name'` 展开为嵌套结构，item 级与 form 级嵌套规则同时生效。

  **vue2**

  - **单行/左栏按钮 `triggerEvent` 失效**：统一走 `clickBtn`，查询/重置按钮在任何布局下都生效。
  - **数组下标赋值非响应式**：远端字段 `dataOptions` 重载改为整体替换数组，视图正确刷新。
  - **use-dialog 延迟销毁竞态**：延迟回调只销毁自己那次创建的实例，关闭后 300ms 内重开不再误销毁新弹窗。

  **验证**：全量 1889 passed（7 包）、7 包 typecheck 全过、lint 0 error、
  `check:consistency` 22 项全绿；各修复均补回归测试并逐条反向验证。

- 2d748f6: 修复源码审计（`docs/source-audit-report.md`）中的 5 条「立即」级缺陷。

  **C1 请求 Promise 永久挂起（core + 三端）**

  - `queryTableListMethod` 此前仅在响应为非空对象/数组时调用 `success`，而非对象响应（204 空响应、
    拦截器 `return undefined`、原始值）既不触发 `success` 也不触发 `fail`，导致
    `httpRequestFormInstance` 的 Promise 永不 settle，`getEveryFormQueryField` 的 `Promise.all`
    整体挂起（远端下拉选项加载不出来且无报错）。现非对象响应归一为 `{}` 后仍调用 `success`。
  - **同类缺陷同时存在于三端表格组件的本地请求函数**：`isObject(res) && Object.keys(res).length`
    守卫会跳过空响应与数组响应，而 `httpRequestInstance` 的 Promise 只在 success/fail 中 settle
    → 表格加载永久挂起。三端一并修复。
    **行为变化**：空 / 非对象响应（如 204、拦截器 `return undefined`）现在会 settle 并被视为空列表
    （清空行、`total` 归 0），此前是 Promise 挂起；数组响应也会 settle，但表格本地映射不含数组直传分支，
    会渲染为空表（如需支持裸数组列表响应，是独立的后续需求）。

  **C2 antdv 代码生成不可编译（shared）**

  - `schema-generator` 的 Vue3/antdv 共用 `<script setup>` 分支此前漏调 `rewriteElementUsage`：
    import 已被映射为 `Modal` / `message`，代码体却仍引用 `ElMessageBox` / `ElMessage`。
    现该分支的删除确认块复用 `buildDeleteConfirmBlock`（antdv 走 `Modal.confirm` 对象式），
    并在返回前统一改写 UI 库命名；`summary` 的 target 文案同步修正（antdv 不再误标 Element Plus）。

  **C3 顶层快捷字段静默丢弃（core + 三端）**

  - `FormItemOption.placeholder` / `clearable` / `disabled` 文档承诺自动注入 `attrs`，但
    `normalizeFormItem` 除 core 自身外零调用，三端全部静默丢弃。现三端 `es-form` 的
    `formItemListFilter` 统一接入 `normalizeFormItem`。
  - `normalizeFormItem` / `normalizeFormItemList` 改为泛型，只约束真正使用的字段
    （新增 `FormItemShortcutSource`）—— 三端各自特化的 `render` / `isHidden` 签名与 core 的
    `FormItemOption` 不兼容，直接收完整类型会导致 antdv / vue2 编译失败。

  **C4 跨页选择列不渲染（shared）**

  - `crud-engine` 自然语言解析误写 `options.selection`（非法键），三端只识别 `options.multiSelect`。
    现改为 `multiSelect`，提示文案同步。

  **C8 CLI 路径穿越（cli + shared）**

  - `name` 此前只约束 `min(1)`，`toPascalCase` 不剥离分隔符，`--from-config` 载入不可信配置时
    可通过 `name: "../../evil"` 把产物写出输出目录。现：契约层对 `StructuredCrudConfigSchema.name`
    增加 refine 拒绝路径分隔符 / `.` / `..` / 盘符；CLI 侧新增 `isSafePathSegment` / `isPathInside`
    守卫（`create` 的 `[name]`、`--from-config` 两条路径，以及 `scaffold` 的 `[name]`），
    并在拼出文件路径后做输出目录越界兜底。

  **测试**

  - 全部修复均补回归测试，并逐条反向验证（临时拆掉修复后测试确实变红）：
    C1（core）、C2、C3（三端）、C4、C8（含 create / scaffold 接线级测试）、三端表格 settle。
  - 新增 `packages/vue2/__tests__/es-table.spec.ts`（此前 vue2 无表格挂载测试）。
  - 全量：core 244 / shared 277 / cli 42 / vue3 450 / vue2 285 / adapter-antdv 499 / mcp-server 59；
    7 包 typecheck 全过；lint 0 error；`check:consistency` 全绿。

- Updated dependencies [db7eb46]
- Updated dependencies [2d748f6]
- Updated dependencies [2d748f6]
  - @es-plus/core@1.2.0

## 1.2.0

### Minor Changes

- 9869180: 三端一致性修复：修复带校验字段输入被清空（reactive 键后补非响应式）、EsForm.validate 校验失败 reject、请求失败统一暴露且无 unhandled rejection；对齐 EsTable/EsForm/EsDialog 暴露 API 并补 SvgIcon。

### Patch Changes

- Updated dependencies [9869180]
  - @es-plus/core@1.1.0

## 1.1.5 — Remove .sync auto-emits (root cause of infinite update loop in Vue 2.6)

### ⚠️ Breaking change

- **`emit('update:dataSource')` and `emit('update:pagination')` removed.**
  es-table no longer emits `.sync`-style two-way binding events for
  `dataSource` and `pagination`. In Vue 2.6 + `@vue/composition-api`, these
  emits interact with Vue's internal reactivity system in a way that
  produces an infinite render-watcher loop ("[Vue warn]: You may have an
  infinite update loop in a component render function."). Vue 2.7+ is
  unaffected; the removal is for 2.6 compatibility.

  **Migration:** Use `v-model` pattern or the existing `@pagination-current-change`
  / `@size-change` events to maintain parent-side state. If you were using
  `:data-source.sync` / `:pagination.sync`, switch to one-way `:data-source`
  / `:pagination` and handle updates via events.

### Also fixed

- **`filteredColumns` no longer mutates the parent's reactive column objects.**
  Uses `.map(el => ({ ...el }))` to apply formatter/render on shallow copies.
- **ResizeObserver skipped for `heightType: 'auto'` tables.** Only set up
  when `heightType` is `'height'` or `'maxHeight'` — the only modes where
  `tableHeight` is actually bound to el-table. Eliminates unnecessary
  observer instances on pages with many es-table demos.

## 1.1.4 — Fix infinite update loop on tree/lazy tables + lazyLoad unmapped

### Fixed

- **Tree / lazy tree tables triggered "[Vue warn]: You may have an infinite update
  loop in a component render function."** The `watch(() => props.columns, ...,
{ deep: true })` detected mutations that `filteredColumns` made to the parent's
  column objects (setting `el.formatter`, `el.render`, `el.minWidth` during
  render). In Vue 2, props come from the parent's deeply observed data, so each
  property mutation fired the deep watcher → `columnRowList` reassign →
  `filteredColumns` recompute → repeat. Removed `deep: true` from the columns
  watcher: it now only reacts to array reference replacement (as intended).
  Vue 3 already avoids this because its props are shallow-reactive by default.
- **`lazyLoad` option was never mapped to Element UI's `load` prop.** el-table
  expects the lazy-load callback on the `load` prop; our public API calls it
  `lazyLoad`. The mapping is now applied in `tableAttrs` so `lazy: true +
lazyLoad(fn)` works correctly: clicking expand triggers `loadOrToggle →
loadData → user-provided callback → resolve(children)`.

No API or peer-dep changes. Pure bugfix release.

## 1.1.3 — EsTable height/refs fixes (last row clipped, exposed methods, pagination jitter)

### Fixed

- **`setRefs()` was not syncing `tbBtnRef` and `tableRef` from
  `proxy.$refs`.** Two consequences:
  1. `useTableResize` reads the toolbar height via `tbBtnRef.value.$el.offsetHeight`.
     Without the sync, `tbBtnHeight` was always `0`, so `tableHeight`
     overshot by ~one toolbar (~40px) and `el-table` rendered taller than
     the container's content area. With the also-new `overflow: hidden`
     on `.tableContainer` (see below), the last row was clipped.
  2. `expose({ clearSelection, refresh, scrollToRow, toggleSelection, ... })`
     all delegate to `tableRef.value`. With the ref left at `null`, every
     exposed table-instance method was a no-op.
- **Pagination bar jittered when an `EsForm` above the table expanded.**
  The flex item `.tableContainer` defaulted to `min-height: auto` (=
  `min-content`), so during the 1–2 frames between the form's height
  changing and the table's `height` prop catching up, the old (oversized)
  table content forced `.tableContainer` to grow, pushing the pagination
  bar out of the viewport before snapping back. Adding `min-height: 0`
  - `overflow: hidden` makes the flex child obey its allocated size
    strictly; the table is briefly clipped instead of shoving the
    pagination row.
- **`useTableResize` over-counted parent height by padding + border.**
  Was reading `element.parentElement.offsetHeight`, which includes the
  parent's padding, border, and scrollbar — so the table's `height` prop
  was set to a value that pushed `es-table` outside the parent's content
  box (visible as the table peeking under the parent's bottom padding /
  border). Replaced with a `getParentContentHeight()` helper that
  subtracts computed `paddingTop` + `paddingBottom` from `clientHeight`,
  matching what flex actually allocates.

No API or peer-dep changes. Pure bugfix release.

## 1.1.2 — Externalize @vue/composition-api + forward `<el-table>` native events

### Fixed

- **`[vue-composition-api] No vue dependency found.` in Vue 2.6 projects that
  also import from `@vue/composition-api` directly.** 1.1.1 inlined the
  polyfill into `dist/es-plus-vue2.js`, which produced **two separate JS
  module instances** at runtime: one inside our bundle, one in the consumer's
  `node_modules/@vue/composition-api` (the one the user's own `setup()`
  components import). Each instance keeps its registered Vue (`$e`) as a
  module-private variable, and `Vue.use(EsPlus)` could only initialize one of
  them — leaving the other to throw `No vue dependency found.` when the user's
  components called `reactive()` / `ref()` from their own import. The polyfill
  is now back to being an external rollup dep, so the consumer and our library
  share a single instance and a single `Vue.use()` call covers both.
- **`<es-table>` did not forward Element UI's native `Table` events**
  (`row-click`, `cell-click`, `select`, `header-click`, `row-dblclick`,
  `row-contextmenu`, etc.). The inner `<el-table>` was missing
  `v-on="$listeners"`, so listeners written on `<es-table>` only landed in the
  component's `$listeners` map and never propagated to the underlying
  `<el-table>`. Vue 2's `_g` (bindObjectListeners) merges `v-on="$listeners"`
  with the component's existing explicit `@sort-change` /
  `@selection-change` handlers into an array, so internal handling is
  preserved while user listeners now fire too.

### ⚠️ Breaking note for Vue 2.7+ users

`@vue/composition-api` is now a required `peerDependency` for **all** users
(the `peerDependenciesMeta.optional: true` flag is removed). Vue 2.6 users
already had to install it; Vue 2.7+ users who relied on the 1.1.1 promise
("no need to install the polyfill") must now add it:

```bash
npm i @vue/composition-api
```

The package's postinstall script redirects the polyfill to Vue 2.7's native
Composition API, so runtime behavior is unchanged. The trade-off is the only
way to fix the dual-instance bug without forking the polyfill.

### Bundle size impact

Reverses the 1.1.1 increase:

- `dist/es-plus-vue2.js` 33.61 KB gzip → **22.82 KB gzip** (−32%)
- `dist/es-plus-vue2.umd.cjs` 27.53 KB gzip → **18.16 KB gzip** (−34%)

## 1.1.1 — Inline @vue/composition-api into dist (fix UNRESOLVED_IMPORT in fresh Vue 2.7 projects)

### Fixed

- **Vue 2.7 fresh projects could not bundle the package.** In 1.1.0,
  `dist/es-plus-vue2.js` contained a static `import * as ... from '@vue/composition-api'`
  (because the polyfill was listed under `peerDependencies` and marked external in
  rollup output). When a Vue 2.7 user followed the README and skipped installing
  `@vue/composition-api`, vite/rollup raised `UNRESOLVED_IMPORT` at build time.
  This contradicted the 1.1.0 promise that "Vue 2.7+ users do not need to install
  the polyfill."
- The package now **inlines the polyfill into its dist** (rollup `external` no
  longer lists `@vue/composition-api`). Vue 2.7 users can install just `vue` +
  `element-ui` and the bundle will resolve. The runtime `vue-compat` switch is
  unchanged: Vue 2.7 still uses native Composition API; the inlined polyfill code
  is dead-but-resident in that branch.
- The peer dep is now declared `optional` via `peerDependenciesMeta`, so npm /
  pnpm no longer warn Vue 2.7 users about missing polyfill.

### Bundle size impact

- `dist/es-plus-vue2.js` 22.80 KB gzip → **33.61 KB gzip** (+47%)
- `dist/es-plus-vue2.umd.cjs` 18.15 KB gzip → **27.53 KB gzip** (+52%)

The increase is the cost of the universal-Vue-2.x compatibility guarantee. Future
major releases that drop Vue 2.6 support will be able to remove the polyfill
import entirely and reclaim the size.

### Validation

This release was gated on the e2e matrix:

- `(vue2, schema)` — passes (was failing in 1.1.0)
- `(vue2, sfc)` — passes (was failing in 1.1.0)
- `(vue3, schema)` / `(vue3, sfc)` — pass (no regression, vue3 package unchanged)
- `vue2` unit tests 20/20

## 1.1.0 — Vue 2.6 / 2.7 auto-compat + pagination text props

### Added

- **Runtime Vue version detection** in `vue-compat`: at module load the
  package now reads `Vue.version` and routes Composition API calls to
  either Vue 2.7's native exports or the `@vue/composition-api` polyfill.
  Eliminates the long-standing breakage where, in a Vue 2.7 project, the
  polyfill's `data()` wrapper and the native `setup()` would both run,
  producing `"setup binding ... already declared"` and
  `"inject() can only be used inside setup()"` warnings.
- **Auto-managed polyfill in `install()`**: on Vue 2.6 the install function
  now calls `Vue.use(VueCompositionAPI)` for you if it hasn't been installed
  yet. On Vue 2.7+ it detects an already-installed polyfill and logs a
  `console.warn` recommending its removal (no auto-uninstall — Vue has no
  reverse API for that).
- **`paginationLayout.prevText` / `paginationLayout.nextText`** in EsTable's
  global options: the strings are now forwarded to `<el-pagination>` as
  `:prev-text` / `:next-text`. Omit or set to empty string to keep the
  default `‹` / `›` arrow icons.

### Changed

- `peerDependencies.vue` widened from `^2.6.14` to `^2.6.14 || ^2.7.0` to
  match the install-time check above. No behavior change for existing
  Vue 2.6 / Vue 2.7 users; just a cleaner npm install signal.
- README "Setup" section rewritten: users no longer manually
  `Vue.use(VueCompositionAPI)`. Existing projects with that line should
  remove it on upgrade (the warning above will fire until they do).

### Migration

For projects coming from 1.0.x:

```diff
- import VueCompositionAPI from '@vue/composition-api'
- Vue.use(VueCompositionAPI)
  import EsPlus from '@es-plus/vue2'
  Vue.use(EsPlus, { /* options */ })
```

`@vue/composition-api` must remain in your `package.json` (it's still a
required peer dep — the dist contains a static `import * as ... from
'@vue/composition-api'` used as the Vue 2.6 fallback branch), but you
should no longer activate it as a plugin.

## 1.0.0 — First stable release

This release promotes @es-plus/vue2 from beta (0.9.x) to GA. The component
behavior has been frozen against the `es-eui` reference docs site for several
weeks; all components (EsForm / EsTable / EsDialog / EsCrudPage) share their
JSON config schema 1:1 with @es-plus/vue3, so the same `formItemList` /
`columns` / `options` / `CrudPageSchema` definitions work in both targets.

### Changes vs 0.9.0

- **Stable API contract**: the four core components + `useDialog` + the
  install function are considered stable. No breaking changes will land
  without a major bump.
- **Added** unit smoke tests for the install function, the legacy es-eui
  options-shape normalizer, and the export shape — drift between
  `package.json#version` and the runtime default-export version now fails CI.
- **Verified** by the end-to-end harness in the monorepo
  (`__tests__/e2e/scripts/run-e2e.mjs`): for every CRUD generator mode
  (schema / sfc) the produced SFC compiles cleanly in a fresh Vite + Vue 2.7
  - Element UI project against `@es-plus/vue2@1.0.0`.

### Limitations carried forward from 0.9.x

- `tableOptions.virtual: true` is silently ignored (Element UI has no
  `el-table-v2` equivalent). Use server-side pagination for large datasets.
- `scrollToRow` instance method is a no-op on this renderer.
- JSX in `<script setup lang="jsx">` requires the project to set up
  `@vue/babel-preset-jsx` — Vite + `@vitejs/plugin-vue2` handles this
  transparently.

### Upgrading from `es-eui`

`@es-plus/vue2` is the official successor to the `es-eui` demo package. To
migrate:

```diff
-import esEui from 'es-eui'
-Vue.use(esEui, { EsTable: { methods: { $httpRequest: ... } } })
+import ESPlus from '@es-plus/vue2'
+Vue.use(ESPlus, { EsTable: { methods: { $httpRequest: ... } } })
```

The install function preserves the legacy `{ methods: { ... } }` nested
options shape, so no JS changes are required beyond the import.
