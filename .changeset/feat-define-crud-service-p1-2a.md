---
"@es-plus/core": minor
"@es-plus/shared": minor
"@es-plus/vue3": minor
"@es-plus/adapter-antdv": minor
"@es-plus/vue2": minor
---

P1-2a（声明式请求第一批）：`defineCrudService` —— 接后端三件套 + 错误三通道收敛。

## 新增 API（`@es-plus/core`，三端与 shared 再导出）

`defineCrudService(options)` 把 CRUD 接后端的三件套（`httpRequest` / `apiParams` / `configTableOut`）与错误处理
收进一份声明：

```ts
const service = defineCrudService({
  baseUrl: '/api', resource: '/users', rowkey: 'id',
  response: { total: 'total', tableData: 'list', pageSize: 'pageSize', current: 'pageIndex' },
  transport: async ({ url, method, query, data }) => { /* axios / fetch */ },
  onError: (err) => ElMessage.error(err.message),
})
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
