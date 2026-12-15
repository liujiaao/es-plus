---
"@es-plus/shared": minor
---

P1-2b（声明式请求第二批，契约 + IR 写请求面）：`actionsDetail` 进 `StructuredCrudConfig`，写请求从 key/title 约定变为数据。

## 配置契约

- 新增顶层 `actionsDetail: Record<string, { request?: RequestSpec; visibleWhen?: HiddenCondition; confirm?: string | boolean; permissionValue?: string }>`。
  `RequestSpec` 与 `CrudPageIR.data.write` / `defineCrudService.requestSpec` 同形：
  `{ method, url(:params from row/form), body?: 'form' | 'row' | { 字段: 'row.x' | 'form.x' }, onSuccess?: 'refresh' | 'reload' | 'patch-row' | 'none' }`。
  Zod 拒绝非法 method / body 映射（单层 `row.<字段>` / `form.<字段>`）/ onSuccess。
- 新增导出：`planActionRequests(config)` → `{ entries, warnings, conventionKeys, customKeys }`、`normalizeActionRequest`、
  类型 `ActionRequestPlan`（生成器与 IR 写请求面共用同一份解析）。

## 解析语义（`planActionRequests`）

- **显式优先**：`actionsDetail[key].request` 覆盖约定；自定义动作（`approve` 等）进 `entries`/`customKeys`。
- **旧约定保留**：未声明 `actionsDetail` → 静默沿用（add → POST apiUrl body form；其它弹窗 → PUT apiUrl/:rowkey
  body form；delete → DELETE apiUrl/:rowkey）；**已声明 `actionsDetail` 但缺 key** → 回退 + `deprecated` 告警。
- `actionsDetail.approve` 等显式请求进入 IR `data.write`（`crudIrFromConfig` / `generateFromConfig(mode:'schema').ir`）；
  `i18n` 开/关不影响 method/url。
- **预留字段**：`confirm` / `visibleWhen` / `permissionValue` 已进契约但尚未接线 → 逐条告警（不静默）；
  `view`/`export`/`import` 的 `request` 不生成写请求（告警）；`onSuccess:'patch-row'` 在生成物暂按 `refresh`
  （`:ir` 支持就地合并，告警提示）。
- **当前生效面（P1-2b）**：IR 写请求面已按 `actionsDetail` 生效；生成 wrapper / SFC 的显式请求表接线在 P1-2c
  （`generateFromConfig` 对 `actionsDetail` 给出显式告警，当前生成物仍沿用旧约定）。

## 对账与工具面

- `RENDER_PLAN_CONTRACT` 登记 `actionsDetail`（meta：生成期选项，不落 pageSchema/SFC 模板）；`IR_ROUTES` 登记
  `actionsDetail` → IR `data.write.approve` 证据；`render-plan.baseline.json` 以 `--bless --reason=…` 更新。
- 守卫修复：`check:render-plan` 比对前剔除 `blessedReason`/`blessedAt`/`blessedBy`（此前 `--bless` 后第一次 `check`
  会把审计元数据当「已删除的键」误红）。
- MCP `generate_crud_from_config` 的 inputSchema 随 `configShape` 自动暴露 `actionsDetail`；`tools-list.snapshot.json`
  刷新；`check:surface-budget` full 348 → 349 KB（实测 348.1 KB；理由入预算注释，棘轮仍只许降）。
- 前门边界：`actionsDetail` 是顶层生成期键，前门 `generate_scene` 的 surfaces 意图表刻意不暴露 → 登记进
  `FRONT_DOOR_UNREACHABLE`（写明原因；该表是「缺口清单」应只减不增，前端要收时再改前门）；`ai-capability-matrix`
  重新生成（41 令牌）；README（中/英）的 full `tools/list` 数字 344.7 → 348.1 KB（与实测同源，`check:doc-numbers` 绿）。

## 验证

- shared：`action-requests.spec.ts` **10/10**（契约校验/非法映射/显式优先与弃用回退/预留字段告警/view·export 忽略/
  patch-row/IR 写面/i18n 不变性/host 同源）；`crud-ir-from-config` 更新（旧 `dialogFormItems` 写面为 add/edit/delete
  三项）；`structured-config-schema` 顶层键快照 +1；全量 **1080/1080**（根 cwd）。
- MCP **444/444**；`check:render-plan` / `surface-budget` / `tool-surface` / `schema*` / `contract` / `ai-cases` 绿；
  一致性链 **185/185**。
- 文档：`crud-page.md` 新增「声明式写请求：actionsDetail（P1-2b 契约 + IR 生效）」小节（含与 `defineCrudService.requestSpec`
  同源示例、旧约定回退、预留字段、当前生效面）。

## 未包含（P1-2c，下一批）

生成器接线：schema 新/旧 wrapper 用显式 `ACTION_REQUESTS` 表 + 通用 `runAction` 取代 `key==='add'?POST:PUT`；
SFC 去掉 `title==='新增'?POST:PUT`（显式表 + 暴露 `handleAction`）；`approve` 在 schema/sfc/IR 三处一致生成；
i18n 不变性测试；`onSuccess` refresh/reload/none 接线；生成物文档与浏览器验证。
