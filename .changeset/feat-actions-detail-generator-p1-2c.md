---
"@es-plus/shared": minor
---

P1-2c（声明式请求第三批）：生成物显式请求表 —— 写请求从 key/title 约定变为数据，`approve` 在 schema / SFC / IR 三处一致。

## 生成器（`generateFromConfig` wrapper / SFC）

- 新增 `ACTION_REQUESTS` 显式请求表 + 通用 `runAction`：
  - **schema 新/旧 wrapper**：`@dialog-confirm` / `@delete` / 自定义 `btn-click` 统一查表 → 解析 `:param` → 组装 body →
    `httpRequest` → 成功提示 → `onSuccess`；**删除** `key === 'add' ? 'POST' : 'PUT'` 约定分支与手写 URL 拼接。
  - **SFC**：`DIALOG_ACTION_KEYS` 把弹窗标题映射到动作 key（`['新增']: 'add', ['编辑']: 'edit'`，生成期数据，
    不是 method 约定），弹窗确认/删除统一走 `runAction`；**删除** `title === '新增' ? 'POST' : 'PUT'`。
- **自定义动作 `approve`**：
  - schema：按钮 `key: 'approve'`（行/工具栏）→ `handleBtnClick` → `runAction('approve', payload, payload)`；
  - SFC：生成并暴露 `handleAction(key, row?, form?)`（vue3 `defineExpose` / vue2 `setup` 返回值），生成时显式告警
    「SFC 不自动造按钮」；
  - IR：`data.write.approve` + 按钮 click（P1-2b 已生效）；三处共用 `planActionRequests` 解析。
  - 未在按钮面声明对应 key 的自定义动作 → 告警「不会自动触发」（不静默）。
- **请求语义与 `:ir` 对齐**：`:param` 从 row 优先、form 回落；`body` 支持 `'form'` / `'row'` / `{字段:'row.x'|'form.x'}`
  （映射缺值报错）；`onSuccess`：`refresh`（缺省，保留页码）/ `reload`（回第 1 页）/ `patch-row`（就地合并、不重取）/
  `none`（不动表格）；失败提示并保持弹窗打开。`patch-row` 不再降级为 refresh（移除 P1-2b 告警）。
- **SFC 默认写后刷新**改为与 wrapper / `:ir` 一致的 `refresh`（保留当前页；`reload` 才回第 1 页）。
- **i18n 不变性**：i18n 开/关的 `ACTION_REQUESTS` 逐字节相同（method/url 是数据，不受标签/标题影响）。
- 旧约定保留：未声明 `actionsDetail` 的配置仍按旧约定解析进表（静默）；已声明但缺 key → 回退 + `deprecated` 告警。

## 验证

- shared 新增 `actions-detail-generation.spec.ts` **9/9**（表内容/映射体/onSuccess 接线/无 key/title 约定/
  i18n 不变性/旧约定回退与告警/旧 wrapper add-confirm·edit-confirm/SFC DIALOG_ACTION_KEYS·handleAction·vue2 暴露）；
  全量 **1089/1089**（根 cwd）。
- vue3 新增 `actions-detail-parity.spec.ts` **1/1**：审批（`POST /api/orders/1/approve`，body 映射 `{id,no}`）→
  编辑（`PUT /api/orders/2`，`:id` 由 `@dialog-open` 行回落；弹窗无 id）→ 新增 → 删除（`onSuccess:'none'` 不刷新），
  wrapper 与 `:ir` 的写请求逐条、列表次数轨迹 `[1,2,3,4,4]`、最终数据与页面文本逐项相等。
- `check:generated-typecheck` 12 份产物类型全绿；vue3 / antdv / vue2 / MCP 全量；一致性链 **185/185**。
- 文档：`crud-page.md` actionsDetail 小节更新为「P1-2b 契约 + P1-2c 生成物接线」（三处生效面、自定义动作、onSuccess、
  e2e 证据、预留字段仍未接线）。

## 未包含（P1-2d）

`fragment` 对话框（`generate_dialog` / `useXxxDialog`）仍按 `open(title,row)` 的标题约定（`'新增'→POST`）——
另一套公开签名，涉及 API 兼容与调用点改造，单独评估；`actionsDetail.confirm/visibleWhen/permissionValue` 仍未接线。
