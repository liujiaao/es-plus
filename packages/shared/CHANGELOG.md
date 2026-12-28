# @es-plus/shared

## 2.2.1

### Patch Changes

- fd17f9e: Add the package `README.md` to the npm publication (and include it explicitly in `files`). Documentation-only payload change; no runtime or API behavior changes.

## 2.2.0

### Minor Changes

- ee2dc2e: AI-native closed-loop W1–W3: shared `verifyArtifact`/`es-plus.evidence@1`, CLI `verify` and `intake`, `es-plus.spec@1` / `es-plus.design@1` intake contracts, optional `coverage_report` spec/evidence validation, and `spec-to-surfaces` inventory scope. No new MCP tools; tool surface stays 23/17.

### Patch Changes

- Updated dependencies [ee2dc2e]
  - @es-plus/core@1.7.0

## 2.1.0

### Minor Changes

- 58c639d: P1-2d-1：`actionsDetail.confirm / permissionValue` 接线到按钮面（`visibleWhen` 与 fragment 对话框显式请求仍待后续）。

  ## 接线范围

  - **显式按钮面**（`toolbarBtns` / `tableBtns` / `operationColumn.btns`）：按动作 key（`key` / `dialogKey` /
    `actionType` / `name`）匹配的按钮自动合并 `confirm` / `permissionValue`；进入 schema 产物、wrapper、SFC（显式面）与
    `:ir`（`crudIrFromConfig` / `generateFromConfig().ir`）。
    - **按钮自带值优先**：显式按钮已有不同值时不被覆盖，生成冲突告警（`按钮值优先，未覆盖`）；
    - `applyActionsDetailToButtons(config)`（`@es-plus/shared` 内部导出）在 `generateFromConfig` 的入口归一步骤中执行，
      `pageSource` 记录的是**生效配置**（回读再生成幂等）。
  - **SFC 派生按钮**：`add` / `export` / `import`（`queryBtns`）与 `view` / `edit` / `delete`（`buildActionBtns`）
    直接消费 `actionsDetail`；`permissionValue` 优先于旧的 `config.permissions`；`confirm` 作为按钮字段发射；
    `delete.confirm` 为字符串时进入确认块文案、为 `false` 时跳过确认（`async handleDelete` 直接 `runAction`）；
    schema wrapper 的 `handleDelete` 同样响应 `delete.confirm` 字符串 / `false`。
  - **schema/IR 派生按钮**（没有显式按钮）：不静默 —— 告警明确要求「在 `toolbarBtns` / `tableBtns` /
    `operationColumn.btns` 显式声明 key」；SFC 模式下标准动作（add/view/edit/delete/export/import）已被派生按钮消费，
    不再误报。
  - `visibleWhen` 仍显式告警（行按钮条件显隐需运行支持，当前不生效）。
  - `ActionDetailSchema` 的 `confirm` / `permissionValue` 描述更新为「已接线 + 按钮值优先」；`tools-list.snapshot.json` 刷新
    （实测仍在前门 30 / full 355 预算内）。

  ## 验证

  - 新增 `packages/shared/__tests__/actions-detail-wiring.spec.ts` **7/7**：显式按钮面（schema + IR，含 dialogKey/table/row 匹配）；
    按钮自带值优先 + 冲突告警；schema/IR 派生按钮告警 + `visibleWhen` 仍告警；SFC queryBtns 与行按钮消费 actionsDetail
    （confirm / permissionValue / delete 文案）；`delete.confirm=false` 跳过确认（SFC + schema wrapper）。
  - `action-requests.spec.ts` 更新为 P1-2d 语义（10/10）；shared 全量 **1140/1140**；MCP 全量 **456/456**；
    `check:eval-freshness` / `check:prd` / `check:eval-prompt` 绿（未改已测量 prompt 指纹）；`check:surface-budget` /
    `check:tool-surface` / `check:doc-drift` / `check:doc-numbers` / `check:llms` 绿；一致性链 **186/186**。
  - 文档：`crud-page.md` actionsDetail 小节更新为「按钮级字段（P1-2d）」接线说明。

  ## 未包含（P1-2d-2）

  `actionsDetail.visibleWhen`（行按钮 JSONLogic 条件显隐的运行支持）；fragment 对话框 `open(title,row)` 的「`'新增'` → POST」
  标题约定兼容路径（需在不改已测量 fragment prompt 输入的前提下提供显式请求覆盖）。

- e5c1475: P1-2c（声明式请求第三批）：生成物显式请求表 —— 写请求从 key/title 约定变为数据，`approve` 在 schema / SFC / IR 三处一致。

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

- ee85124: P1-2b（声明式请求第二批，契约 + IR 写请求面）：`actionsDetail` 进 `StructuredCrudConfig`，写请求从 key/title 约定变为数据。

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

- e97ec18: P2-1b —— 产物信封 `es-plus.artifact@3`：SHA-256 内容寻址 + `regionHashes` + `generator`（版本 / 契约集合）。

  ## 变更

  - **`contract`**：`es-plus.artifact@2` → **`es-plus.artifact@3`**（组合信封仍为 `composition@3` / `@4`，未升版）。
  - **`fingerprint`**：16 位 FNV 双种子 → **SHA-256**（64 位十六进制；纯 JS、浏览器安全，复用 P2-1a 的
    `sha256Hex`/`canonical`）。配方：规范化 JSON（键序无关）覆盖 `contract`/`scene`/`artifact`/`target`/`mode`/
    `files(path,code,language)`/`config`/`warnings` + **`regionHashes`**。
  - **`regionHashes`**：`{ [regionId]: contentHash }`，由 `files[].regions`（handoff@1）派生；无区域时 `{}`；
    **纳入指纹**（改一个 host 区内容只变对应 region hash，也变信封指纹）。
  - **`generator`**：`{ version, contracts }` —— `GENERATOR_VERSION = '2.0.0'`（与 shared 包版本同步）；
    `GENERATOR_CONTRACTS` 覆盖 artifact / composition / compositionLegacy / handoff / capability / crudIr / patch。
    **不参与指纹**（出处 ≠ 产物字节；升级后可判断产物出自哪版生成器/契约）。
  - 组合节点信封的 `fingerprint` 随 artifact@3 变为 SHA-256；组合自身 `fingerprint` 仍为 FNV（@3/@4 契约未变，
    文档已注明，避免语义变更不升版）。

  ## 守卫 / 测试

  - `check:artifact-envelope`：308/308 条 golden 信封通过 —— 契约 @3、64 位 SHA-256 指纹、`regionHashes` 与
    `files[].regions` 对账、`generator.version` 与 shared `package.json` 对账、7 项 contract 与各真源对账、
    region hash 变则指纹变、无 regions 时 `{}`、`generator` 不进指纹。
  - 测试：`scene-artifact`、`artifact-content`（composition 断言保留 16 位）、`handoff`（regions 进指纹的新语义）、
    `host-protocol`（契约正则 @3）更新；shared+mcp 1608 项通过（`a19` 为既有的 cwd 相关收集问题，不计入本次）。
  - 文档：`AI-NATIVE-ARCHITECTURE.md` 信封说明补 artifact@3；`config-patch.ts` 注释更新（剩余 `fields[].$id`、
    `check:artifact-ref`、MCP/CLI patch 入口）。

- f1c5582: P1-4b-2b：组合 `@4` 发射器 `emitCompositionV4(plan)`（`es-plus.composition@4`，vue3 / antdv）—— component 节点、slot 节点、`@slot`、`layout`（stack / grid / tabs）与 wire `guard` 进入生成页。

  ## 新 API

  - `emitCompositionV4(plan)`（`@es-plus/shared` 导出）：先走 `normalizeCompositionPlanV4`（P1-4a 同一套校验），再产出：
    - **片段节点**：仍由 `emitSceneArtifact` 单独发射（重命名 `<id>.<ext>`，字节与单独发射一致）；
    - **component 节点**：`import <Component> from '<importFrom>'` + `const <id>Ref = ref(null)`；模板
      `@<emit>="page.componentHandlers['<id>']['<emit>']"`；`useComposition` 节点表写入
      `{ artifact:'component', ref, manifest }`；
    - **slot 节点 / `@slot`**：`<slot name="…" />` / `<slot />`；
    - **layout**：`stack`（默认）/ `grid` / `tabs`（首 region 为默认 `activeTab`，`v-show` 切换）→
      `<div class="es-composed-page" data-layout="…">` + `data-region` 分区；
    - **wiring**：照旧由 `deriveCompositionWiring` 计算（片段派生 + component 显式接线 + 未接线 emit 自动升级为
      `<node>:<emit>` 页面事件），页面 `useComposition` 内嵌同一份 wires（含 guard）；faces / defineEmits / defineExpose 同步。
  - 结果 `CompositionV4Envelope`：`contract:'es-plus.composition@4'`、`nodes`（片段信封）、`components`、`slots`、`layout`、
    `roles`、`wires`、`faces`、`page`、`warnings`、`fingerprint`（含 layout/components/slots/guard 变化）。
  - 来源注释 `// __esPlusCompositionSource:` 写回完整 v4 plan（`readCompositionSource` 可回读）。
  - 边界：**vue2 + @4 显式拒绝**（`isError`，不产半份页面；vue2 内联页面在 P1-4b-2c）；旧 `emitComposition` 仍输出
    `es-plus.composition@3`（逐字节不变，不切换版本）。

  ## 验证

  - 新增 `packages/shared/__tests__/composition-v4-emit.spec.ts` **4/4**：
    1. vue3 页面过 `@vue/compiler-sfc`（parse + compileScript + compileTemplate）；component import/ref/`componentHandlers`
       绑定、slot、`@slot`、grid 分区、guard、片段字节与单独发射一致、信封/faces、来源回读、文本摘要；
    2. tabs 布局（`activeTab` 切换）+ antdv（`@es-plus/adapter-antdv`）+ 默认 stack warning + 无 component；
    3. vue2 + @4 显式拒绝；旧 @3 `emitComposition` 仍为 `@3`；
    4. 声明的 wires 喂 `useComposition`：component emit → 片段 reload（guard 门控）、component → page emit `{id,data}`、
       row-action → component expose。
  - shared 全量 **1133/1133**；shared 构建；一致性链 **185/185**。

  ## 未包含（P1-4b-2c）

  `generate_composition` MCP 工具形状（`kind`/component/slot/layout/guard 参数 + 路由 v4）、`read_page` 组合 plan 回放路由、
  vue2 @4 内联页面（layout/slot/component + inline guard）、工具面快照/预算与文档更新、`check-composition-contract` 的 @4 扩展、
  P1-4c 组合 eval 腿（≥20 条）。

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

- ec8f3ec: P1-4a（`composition@4` 第一批）：组合 v4 计划层 —— 节点种类（fragment / component / slot）+ `layout` + wire `guard` 的归一与校验。

  ## `@es-plus/core`

  - `expr.ts` 新增导出 `validateExpr(node, path?)`：不依赖 model 的 JSONLogic 子集结构校验（与 `evalExpr` 同一套
    `EXPR_OPS` / arity 判据；拒绝未知算子、错 arity、空 `var`、函数/symbol 等非 JSON 值；带路径抛 `ExprEvalError`）。
    生成期即可拒绝非法守卫表达式，不必等运行时；`ExprEvalError` 一并从 core 导出。

  ## `@es-plus/shared`（`scene/composition-v4.ts`）

  - 新增 `normalizeCompositionPlanV4(plan)`（纯函数；发射器/运行时/eval 接线在 P1-4b/c）：
    - **节点**：`kind:'fragment'`（`scene` + `intent`；旧 `{ id, plan }` 形状继续接受并归一 + warning）、
      `kind:'component'`（`component` 归一 `<HostChart>`→`HostChart`；`importFrom` 拒绝 URL/盘符/`..`；
      `manifest{exposes,emits}` 缺省空数组；无意图/无内省/不生成逻辑）、`kind:'slot'`（`slot` 名；`default` 表示默认插槽）；
      节点 id 仍为 kebab-case 且唯一、组件名唯一、role 同作用域唯一、crud 节点拒绝、target 一致性 / vue2+composable 检查沿用 @3 判据。
    - **`layout`**：`stack | grid | tabs` + `regions[{ id, children }]`；`children` 为节点 id 或 `@slot`（默认插槽占位，全页
      至多一次）；每个节点必须**恰好放置一次**（漏放/重复/未知节点/重复 region/非法 region id 均带路径报错）；
      省略 layout 时按声明顺序生成默认 stack（并 warning）。`layoutExplicit` 标记来源。
    - **wire `guard`**：可选 JSONLogic 子集（`validateExpr` 校验 + 可 JSON 序列化），原样保留在归一结果；不满足时该条
      接线不执行（运行时求值在 P1-4b）。`when.rowAction` 必须是源表 `rowButtons` 已声明 key（死分支校验）。
    - **通道校验**：component 的 `from` 通道必须 ∈ `manifest.emits`、`to` 通道必须 ∈ `manifest.exposes`；slot 无通道
      （作为端点直接报错）；fragment 的通道按 `ARTIFACT_RUNTIME`（`from` ∈ emits ∪ success.name；`to` ∈ invokable）；
      `to.model` 仍要求 `$row.<字段>` 路径；未知键不静默忽略。
  - 导出 `COMPOSITION_V4_CONTRACT = 'es-plus.composition@4'`、`COMPOSITION_LAYOUT_TYPES`、`COMPOSITION_DEFAULT_SLOT` 与全部
    v4 类型（`CompositionPlanV4` / `CompositionNodeV4` / `CompositionLayoutV4` / `CompositionWireV4` / `NormalizedCompositionV4` 等）。

  ## 未包含（P1-4b / P1-4c）

  - **P1-4b**：`emitComposition` 切换到 `es-plus.composition@4`：component/slot 节点页面生成（三端）、`layout` 渲染、
    wire `guard` 在生成页与 `useComposition` 运行时求值（复用 `validateExpr` / `evalExpr`）；`generate_composition` 工具
    形状、`composition-source` 回读、provenance 重建与三端编译守卫。
  - **P1-4c**：组合页 AI eval 腿（≥20 条：master-detail / 多弹窗 / slot / 不透明组件）+ 逐通道「接上或升级为页面事件」
    守卫扩展 + 组合 eval 进一致性链。

  ## 验证

  - 新增 `packages/shared/__tests__/composition-v4.spec.ts` **10/10**：旧 @3 节点归一与 warning / 三节点与 manifest 缺省 /
    layout 合法与非法（类型/空/重复/漏放/多放/@slot 两次）/ 节点非法（crud、kind、component、importFrom、重复名、slot、未知键）/
    target 与 vue2 弹窗、role 唯一 / 通道校验（component emit·expose、slot 端点、死分支 rowAction、未知节点、未知键）/
    guard 合法·非法（未知算子、arity、空 var、函数）/ `to.model` 与旧 wire。
  - shared 全量 **1119/1119**（根 cwd）；core 新增 `validateExpr` + `ExprEvalError` 导出；`check:exports` / `check:api` /
    `check:readme` / `check:contract` / `check:doc-drift` / `check:render-plan` 绿；一致性链 **185/185**。
  - 本批不改变任何既有生成物 / 工具面 / prompt（contract 常量仍为 `es-plus.composition@3`，发射器在 P1-4b 切换）。

- 6acd4ef: P2-1 第一批：`patch@1`（配置级 JSON-Patch 子集）+ SHA-256 内容哈希（`@es-plus/shared` 新导出）。

  ## 新增 API

  - `applyConfigPatch(baseConfig, operations, { baseHash? })`（`es-plus.patch@1`）：
    - 操作 **`add` / `remove` / `replace` / `test`**，`path` 限定 `/config/...`（不允许替换整个 config；
      `__proto__` / `constructor` / `prototype` 段拒绝）；`value` 只收纯 JSON 值；
    - **原子性**：克隆后顺序应用，任一步失败 → `rejected` 且不返回 config；
    - **乐观并发 `stale-base`**：`baseHash`（上次结果 `nextHash`）不匹配 → 拒绝，不返回 config；
    - **幂等 `no-change`**：结果与 base 规范形相同 → `no-change`（`nextHash === baseHash`）；同补丁在已应用 config 上再来一次 → `no-change`；
    - **区域哈希**：`regionHashes` / `changedRegions` 按 config 顶层键（改一列只变 `fields`，改 `apiUrl` 只变 `apiUrl`）；
    - **字段差异**：`fieldDiff { added, removed, changed }`（按 `prop`；不做 rename 推断 —— rename 表现为 remove + add，`fields[].$id` 出处留 P2-1 后续）；
    - 返回 `{ contract, status, config?, baseHash, nextHash?, regionHashes?, changedRegions?, fieldDiff?, appliedOps? }`；
      错误码：`invalid-patch` / `invalid-path` / `invalid-value` / `prototype-key` / `missing-target` / `test-failed` / `stale-base`。
  - `configHash(config)`：SHA-256(canonical JSON)（键序无关），`nextHash` 直接作为下一次 `baseHash`；
    `configRegionHashes(config)`；`CONFIG_PATCH_CONTRACT = 'es-plus.patch@1'`。
  - `sha256Hex(text)` / `stableStringify(value)`：纯 JS、浏览器安全、零依赖（P2-1 `artifact@3` 将复用它替换 FNV）。
  - **golden 往返**：patched config 与手写期望 config 的 `generateFromConfig`（schema + SFC）逐字节相同（code / wrapperCode / schema / IR）。

  ## 门禁

  - 新守卫 `scripts/check-patch-roundtrip.mjs`（`npm run check:patch-roundtrip`，**27 项**）：从源码 esbuild 打包（命中
    `shared/build` 即红）；真实 golden 语料 `01-user-manage` 上验证 golden 往返逐字节 / 幂等 no-change / stale-base /
    区域最小性 / 原子拒绝（test-failed、越界、缺目标、`/config` 之外、原型污染、非法值、未知 op/键）/ SHA-256 与键序无关性。
  - 接入：`package.json` script + `check:consistency:legacy` + `scripts/lib/guard-groups.mjs`（`check:provenance` 之后）；
    `npm run guards:index` 重新生成（168 脚本）；`check:guard-wiring` 绿；一致性链 **186 → 187 步**。
  - 文档：`crud-page.md` 新增「增量修改：`patch@1`（配置级 JSON-Patch）」小节（API / 语义 / 边界 / 尚未包含）。

  ## 未包含（P2-1 后续 / P2-2）

  `artifact@3`（SHA-256 进产物信封、`generator.version` 与 contract 集合、`regionHashes` 进信封）、`fields[].$id` 出处、
  MCP/CLI 的 patch 入口、`check:artifact-ref`、`host-protocol@1` + `verify_artifact`。

  ## 验证

  - 新增 `packages/shared/__tests__/config-patch.spec.ts` **9/9**；shared 全量 **1156/1156**；
    一致性链 **187/187**；`check:guards-index` / `check:guard-wiring` / `check:doc-drift` / `check:llms` / `check:doc-numbers` 绿。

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

- e9172a3: P1-2d-2a：fragment 对话框 `generate_dialog` 支持**显式请求覆盖**（不再只能依赖「`新增`→POST」标题启发式）。

  ## 生成契约

  - `mode:'composable'`（默认 `useXxxDialog()`）与 `mode:'component'`（`<es-dialog>` SFC）的 `open` 签名扩展为
    `open(title, row?, onSuccess?, request?)`：
    - `request?: { method?: 'POST' | 'PUT'; url?: string }`；
    - 提交时 `method = request?.method ?? (标题 === '新增' ? 'POST' : 'PUT')`、`url = request?.url ?? (标题 === '新增' ? apiUrl : `${apiUrl}/${formData[rowkey]}`)`；
    - **缺省不传 request 时行为逐字节保持旧约定**（`'新增'`→POST、其余 PUT；`'查看'` 仍只出「关闭」按钮），既有调用方零回归；
    - 生成物新增 `requestOverride`（component SFC）/ 闭包参数（composable）承接显式请求；TS 签名带类型、JS 形态同步。
  - `surfaces.dialog` 标题启发式告警补充可操作修法：`open(..., { method:'POST', url })` 可覆盖（保留原文案 `该弹窗将以 PUT 提交`）。
  - 说明：`generate_dialog` 的工具描述/入参**未改**（fragment prompt 指纹不变，`check:eval-freshness` 绿）；显式覆盖写入
    `AI-NATIVE-ARCHITECTURE.md` 的 `generate_dialog` 章节与 `mcp-server.md` 片段小节。

  ## 生成物同步

  - `generate_dialog` 产物变化触发单源/站点副本重生成：`composition:gallery`（+ `sync-cases`）、`ai:workflows`、
    `fragment:dashboard`，随后 `cases:sync` 分发 40 份案例（120 个站点副本）；`docs/cases/generated/ai-workflows.js`、
    `fragment-dashboard.json` 与站点副本全部随生成器更新。

  ## 验证

  - `packages/shared/__tests__/fragment-generator.spec.ts`：签名/默认标题/JS 形态断言更新 + 新增 **P1-2d 显式 request 覆盖**
    用例（composable 的 `request?.method` / `request?.url` / 第 4 参、component 的 `requestOverride` 同形）→ **66/66**。
  - shared 全量 **1141/1141**；MCP **456/456**；vue3 fragment/crud runtime 子集 27/27；antdv fragment runtime 15/15；
    vue2 全量 470/470；生成物 `check:composition-gallery` / `check:ai-workflows` / `check:fragment-dashboard` / `cases:check` /
    `check:ai-cases --strict-coverage` 绿；一致性链 **186/186**。

  ## 未包含（P1-2d-2b）

  `actionsDetail.visibleWhen`（行按钮 JSONLogic 条件显隐的运行支持：IR 行按钮 `visibleWhen` + 三端 operate 列求值 +
  显式行按钮/SFC 派生按钮消费；schema/IR 派生按钮仍需显式声明）。

- 4886cf3: P2-1b —— `fields[].$id` 出处（IR / fieldDiff rename）与 `check:artifact-ref`。

  ## 变更

  - **`fields[].$id`（只进出处）**：`StructuredCrudConfig.fields[]` 与 `dialogs[*].formItems[]` 接受可选稳定字段 id
    `$id`（`SurfaceFieldSchema` 排除它，前门 `surfaces` / prompt 形状不变）；`crudIrFromSchema` 按 prop 把 `$id`
    附加到 `CrudPageIR.fields[].$id`（`read_page({ir:true})` / `generateFromConfig().ir` 可见）。
    同一 `$id` 同 prop 跨 fields/弹窗复用合法；同 `$id` 不同 prop 视为歧义、不附加；无 `$id` 不伪造。
  - **不渲染**：`$id` 不进 `pageSchema` / `toCrudPageSchema` / 生成代码（只允许出现在 `__esPlusSource` 出处里）；
    `fromCrudPageSchema`（无 config）读回的 IR 没有 `$id`。
  - **`fieldDiff` rename（P2-1b）**：`applyConfigPatch().fieldDiff` 新增 `renamed: [{ $id, from, to }]`；两侧字段同 `$id`
    时按 `$id` 匹配（prop 变 → renamed，不误报 remove+add；`added/removed/changed` 不重复报）；没有 `$id` 时仍按
    `prop` 匹配 → remove+add（不猜）。`no-change` 分支同样带 `renamed: []`。
  - **新守卫 `check:artifact-ref`（21 项）**：$id 出处 / 渲染隔离 / rename·add·remove / 歧义与回退 / 补丁不触 fields 时
    $id 保留；接链 **190 步**（`189→190`）；`guards:index` **171**；`guards:index` / `guard-wiring` 绿。
  - **测试**：`config-patch.spec`（+rename/add/remove/no-id 用例）、`crud-ir-from-config.spec`（+2 例）、
    `read-page-tool.spec`（+1 例）；`check:eval-freshness` 绿（`$id` 不进 prompt）。
  - **文档**：`crud-page.md` patch@1 小节补 `$id` 与 rename 语义、已包含/尚未包含清单；`AI-NATIVE-ARCHITECTURE.md` 注释。

- 0a06bb3: P1-3a（handoff 第一批）：`handoff@1` 托管分区（managed / host）+ 重生成保留宿主区 + claim/eject 语义。

  ## 新协议与纯函数（`@es-plus/shared`）

  - `HANDOFF_CONTRACT = 'es-plus.handoff@1'`；`HandoffError`（`code` 机器可读，message 以 `[code]` 开头）：
    `region-modified` / `ejected` / `region-claimed` / `no-handoff-meta` / `invalid-base` / `region-not-found`。
  - 页面自描述：
    - host 区用 HTML 注释对标记：`<!-- <es-plus:region id="toolbar" kind="host" generator="preserve"> -->` …
      `<!-- </es-plus:region id="toolbar"> -->`（默认一块 `toolbar`：schema wrapper 插在 `<es-crud-page …>` 开标签后，
      SFC 插在 `<template>` 后）；其余为 managed 区；
    - `<script>` 内一行 `// __esPlusHandoff: {…}` 记录逐文件分区 `{id, kind, contentHash}`、`claimed`、`ejected`；
    - managed 哈希 = 去掉元数据行与所有 region 块后的代码哈希（FNV-1a 双种子 16 位十六进制，非安全哈希）。
  - 导出：`applyHandoff`、`claimRegion`、`ejectPage`、`inspectHandoff`、`extractHostRegions`、`regionFreeCode`、
    `insertHostRegion`、`readHandoffMeta`、`writeHandoffMeta`、`handoffHash` 及类型 `HandoffMeta` / `HandoffFile` /
    `HandoffRegion` / `HandoffHostRegion` 等；`ArtifactFile.regions?: readonly HandoffRegion[]` 预留（不参与旧 fingerprint）。

  ## 生成器接线

  `generateFromConfig(config, options?)` 新增可选第二参 `options.handoff`（不传 = 与历史输出逐字节相同）：

  - `true`：生成后注入 host 区占位与 handoff 元数据（schema 模式只改 `Page.vue`，`schema.ts` 保持原样）；
  - `{ base }`：以宿主手里的上一版重生成（base 为 SFC 页面字符串，或 schema 模式文件数组）：
    - 校验 base 各文件 managed 区：手改 → `region-modified`；`ejected` → `ejected`；claim 的 managed 区 →
      `region-claimed`；缺元数据 → `no-handoff-meta`；缺文件 → `invalid-base`；
    - base 的 host 区正文**逐字节保留**；managed 区按新配置重写；重新计算分区与元数据；
    - 无宿主编辑且配置未变 → 与当前产物**逐字节相同**；配置变更时也能带着宿主区重生成。
  - `claimRegion(code, regionId)`：认领 host 区（写入 `claimed`，重生成保留）；声明 managed 区 → 后续重生成
    `region-claimed`；未知区 `region-not-found`；幂等。
  - `ejectPage(code, files?)`：接管整页（`ejected: true`，可选 `ejectedFiles`）→ 后续重生成 `ejected` 冲突，不覆盖。
  - 结果新增 `handoff?: { contract, files, preserved, claimed }`（仅 handoff 模式）。

  ## 验证

  - 新增 `packages/shared/__tests__/handoff.spec.ts` **13/13**：默认零变化；schema/SFC 注入；无编辑逐字节相同；
    host 编辑逐字节保留（含新配置生效、SFC 字符串 base）；页面/schema.ts managed 手改 → `region-modified`；
    eject → `ejected`；claim host/managed；缺元数据/缺文件/未知区；`ArtifactFile.regions` 不扰动旧 fingerprint。
  - shared 全量（根 cwd）；三端 / MCP 默认路径零变化；`check:scene-parity` / `check:artifact-envelope` /
    `check:render-plan` 绿；一致性链 **185/185**。
  - 文档：`crud-page.md` 新增「托管分区：handoff@1（P1-3a）」小节。

  ## 未包含（P1-3b，下一批）

  `emitCrudScene` 的 handoff 模式把分区填入 `ArtifactFile.regions`；MCP `generate_scene` 接 `base`/`handoff` 入参
  （`HandoffError` → `isError` 文本）；新增 `esplus_claim` / `esplus_eject` 工具（profiles / 工具快照 / surface budget /
  feature-coverage / 文档）。

- ce8ddb4: P1-3b（handoff 第二批）：`generate_scene` 接 `handoff`/`base`，新增 `esplus_claim` / `esplus_eject`，信封填充 `ArtifactFile.regions`。

  ## 场景发射层（`@es-plus/shared`）

  - `ScenePlan` 新增 `handoff?: { enabled?: boolean; base?: string | readonly HandoffFile[] }`（仅 `scene:'crud'`；
    其他场景传 handoff → `isError`，不静默忽略）。
  - `emitCrudScene` / `emitSceneArtifact`：
    - `handoff: true`：生成后按 `handoff@1` 注入 `toolbar` host 区与 `// __esPlusHandoff` 元数据；文本随之更新
      （`emitScene` 与 `emitSceneArtifact` 文本仍逐字节相同）；
    - `handoff: { base }`：重生成时校验 base 的 managed 区并逐字节保留 host 区；`HandoffError`（`region-modified` /
      `ejected` / `region-claimed` / `no-handoff-meta` / `invalid-base`）→ `isError` 文本（含错误码与处理建议），
      **不产出信封**；
    - 信封 `files[].regions` 从 handoff 元数据填充（schema 模式 `schema.ts` + `Page.vue`；SFC 单文件）；
      非 handoff 产物不带 `regions` 键 → 历史文本/信封逐字节不变。
  - 默认路径（不传 handoff）与 `check:scene-parity` 语料逐字节相同。

  ## MCP（`@es-plus/mcp-server`）

  - `generate_scene` 新增入参：
    - `handoff?: boolean`（scene='crud'）：注入 host 区 + 元数据；
    - `base?: string | { path, code }[]`：以宿主上一版重生成（SFC 页面字符串 / schema 模式文件数组）。
      工具描述保持**不加不改**（`check:eval-freshness`：PRD prompt 取自 `generate_scene` 描述与 `generate_crud` 形状，
      为不使已发布测量基线失效，handoff 说明放在字段 `.describe()`、文档与账本中；后续重新测量时再补描述）。
  - 新工具（两个 profile 都注册）：
    - `esplus_claim({ pageRef, regionId })`：认领 host 区（写 `claimed`，重生成保留）或声明 managed 区接管
      （后续 base 重生成 `region-claimed`）；幂等；未知区 `region-not-found`、无元数据 `no-handoff-meta`；
    - `esplus_eject({ pageRef, files? })`：接管整页（`ejected` / `ejectedFiles`）→ 后续 base 重生成 `ejected`；
    - 两者都只改页面里的 handoff 元数据并返回更新后的整页源码，不生成代码。
  - 工具面：full 19 → **21**、front-door 13 → **15**；`tools-list.snapshot.json` 刷新；
    `check:surface-budget` 按实测重定线（front-door 26 → 27 KB，实测 26.2；full 349 → 352 KB，实测 350.8；
    理由入预算注释，棘轮仍只许降）；`check:tool-surface` FULL_TOOLS 登记两工具。
  - 文档：`why-es-plus`（中/英）工具表 + 计数、`mcp-server.md`（中/英）工具表 + handoff 小节、`packages/mcp-server/README.md`、
    `AI-NATIVE-ARCHITECTURE.md`（工具手册 full 21 / front-door 15、矩阵 #20/#21、§4.2 新增 handoff 条目、文件地图）、
    `crud-page.md` handoff 小节、`server.json` / `cli-flags --help` 工具数；README 工具面数字与实测同步。

  ## 验证

  - shared 新增 `handoff-scene.spec.ts` **7/7**（默认无变化 / handoff 注入与 regions / base 保留与无编辑等价 /
    SFC 字符串 base / region-modified / ejected / 非 crud 拒绝）；全量见下。
  - MCP 新增 `handoff-tools.spec.ts` **5/5**（handoff 注入与信封 regions、base 保留与冲突、eject 后 base 冲突、
    claim/eject 工具与错误码）；MCP 全量 **449/449**。
  - `check:generated-typecheck` / `check:scene-parity` / `check:artifact-envelope` / `check:render-plan` /
    `check:tool-surface` / `check:surface-budget` / `check:doc-drift` / `check:doc-numbers` / `check:ai-workflows` /
    `check:feature-coverage` / `check:eval-freshness` 绿；一致性链 **185/185**。
  - 注：`docs:sync` 同步根 `docs/why-es-plus(.en).md` 到文档站；`llms:gen` 刷新镜像；`tools:list:snapshot` 已重生成。

  ## 未包含（P1-3c 待办）

  `ai-workflows` 页尚未把 `esplus_claim` / `esplus_eject` 纳入演示工作流（`WORKFLOW_TOOLS` 仍为 12 项；覆盖断言未失效，
  但页面未展示 handoff 链）；如需演示需新增工作流并重新生成 `docs/cases/generated/ai-workflows.js` 与三站副本。

- 073d208: P2-3a（开发体验第一批）：`useComposition` **调试三视图**、**错误码速查目录**、vxe `columnConfig` 教学（eval 回归处理）。

  ## `useComposition({ debug: true })` 三视图（`@es-plus/core`）

  - 新增 **`debug?: boolean`** 选项（默认 `false`）：关闭时返回形状与行为**完全不变**（无 `debug` 键、零开销）。
  - 开启后返回值多一个 `CompositionDebugSnapshot`：
    - **`resolution`**（组合解析结果）：`behavior` / `nodes` / `defaultTableId?` / `faces`；
    - **`wiring`**（接线）：最终 `wires` + `rowRoutes` / `componentRoutes` / `formRoutes` / `dialogSuccessRoutes` / `pageEvents`
      （行按钮 `when` 与每条接线的 `guard` 原样保留）；
    - **`dispatches`**（请求/派发）：运行时每次行按钮 / 组件 emit / 表单通道 / 弹窗成功 / 页面事件 / `open()` / `expose`
      的 `from → to`；**guard 求值为假**记 `blocked: 'guard'`（目标不被调用、事件不派发）；只保留最近 200 条；
      `debug.clear()` 只清派发记录。
  - 导出类型：`CompositionDebugDispatch` / `CompositionDebugRoute` / `CompositionDebugSnapshot`（`@es-plus/core`）。
  - 测试：`packages/core/__tests__/composition-runtime.spec.ts` 新增 2 例（debug 关闭无 `debug` 键；三视图 + guard 拦截 +
    clear）；core 全量 **780/780**。

  ## 错误码速查 + 调试文档（`es-plus-docs`）

  - `usage.md` 新增「调试三视图（`debug: true`）」与「错误码速查（P2-3）」：按层列出配置/生成、CRUD IR（`CrudPageIR:` 前缀 +
    `losses[]`）、handoff@1（6 codes）、patch@1（7 codes）、组合接线/运行时（setup 抛错 + guard fail-closed + `visibleWhen`
    fail-closed）、MCP 工具（`isError` / profile），并标注各层文案真源文件。
  - 门禁 `scripts/check-debug-catalog.mjs`（`npm run check:debug-catalog`，**19 项**）：从源码 esbuild 打包 `useComposition`
    （命中 `core/build` 即红），验证 debug 关闭/开启、三视图、行按钮/表单/弹窗成功/页面事件/expose/open 派发、guard 拦截
    不调用目标、`clear`；并校验错误码目录覆盖 handoff 6 + patch 7 + `CrudPageIR:` 且这些 code 存在于对应源码。
  - 接链：`package.json` script + `check:consistency:legacy`（`check:composition-eval` 之后）+ `guard-groups.mjs`；
    `guards:index` 重生成（169 脚本）；一致性链 **187 → 188 步**；`check:guard-wiring` / `check:api` / `check:exports` /
    `check:composition-contract` / `check:composition-eval` / `check:doc-drift` / `check:llms` 绿。

  ## eval 回归处理：vxe `columnConfig` 教学（`@es-plus/shared`）

  - 根因（第 113 轮全量）：`194-user-toolbar-vue3`（zh/en）要求「vxe 工具栏 + 列宽可拖拽」，gold 为
    `toolbarConfig{export,refresh,custom}` + `columnConfig{resizable:true}`；本次输出漏 `columnConfig`，导致
    `vxeConfig` 66.67%（2/3）< 基线 100% → 回归门红（准确率门 96.28% 已过）；prompt/corpus/ruler 指纹与基线一致，非代码回归。
  - 修法：`teaching/table-vxe.ts` 新增 **`VXE_COLUMN_CONFIG_TEACHING`**（vxe 工具栏/列宽拖拽/键盘鼠标校验打印导出等纯 JSON
    options 建模；明确「toolbar 请求不蕴含 columnConfig、列宽拖拽必须发 `columnConfig:{resizable:true}`」），接入 CRUD prompt
    规则（`INLINE_EDITING_TEACHING` 之后）；`@es-plus/shared` 导出；B10b 教学单源块登记。
  - `accuracy-baseline.json` 的 `promptFingerprint.crud` 更新为 `48093b349bbc2df3`（`updatedAt 2026-12-16`），使重跑按新
    prompt 与旧 rates 比较；`check:prompt-teaching` / `check:eval-prompt` 绿；`check:eval-freshness` 在重跑完成前为红（预期）。
  - **全量重跑 `eval:llm` 进行中**：完成后写回 `last-accuracy.json`/badge、更新基线 rates/source，并跑全量一致性。

- 1df605f: A33 / A34 / A37：formtype 教学单源化、few-shot 指纹写进 prompt、补反例。

  ## A33：`formtype` 的教学与 schema `.describe()` 现在来自**同一份单源**

  - 新增 `packages/shared/src/teaching/form-controls.ts`：
    - `FORM_CONTROL_RULES`（16 条决策规则，含 Radio / Checkbox，比原来两边各自的清单更全）；
    - `formControlTeachingLines()` —— prompt 逐条渲染（长文教学）；
    - `FORM_TYPE_DESCRIBE` —— 同一组规则的**短标签投影**，给 schema `formtype.describe()`。
  - prompt 的 11 条手写清单换成 `...formControlTeachingLines()`；
  - `structured-config.schema.ts` 的 `formtype.describe()` 改为引用 `FORM_TYPE_DESCRIBE`
    （删掉 638 字符的手写第二份清单）。

  **为什么 schema 侧是投影而不是全文**：`formtype.describe()` 会进 19 个工具的 inputSchema，
  全文搬过去实测让 `tools/list` total 涨 5.3 KB（generate_crud 一项就 +5.3 KB）、直接超预算。
  短标签投影 414 字符，单源不变、体积回落：full 档 **344.7 KB / 348 KB 预算**（front-door 23.5/26）。

  ## A34：三类**真实 miss 形态**的反例

  prompt 新增 `Anti-patterns` 段（每条都给「为什么错 + ✅ 正确做法」），取自本次跑批的 misses：

  1. 把 `tableOptions.*` 写到顶层（`configTableOut` / `engine` / `editConfig`）→ 被 unknown-keys 拒绝；
  2. `isHidden` / `reactions` 拿下拉 **label** 当分支依据（真实后端存的是 value，条件永不成立）；
  3. 把 `position` 写到 `toolbarBtns`（只有 `tableBtns` 认 left/right）。

  ## A37：few-shot 版本 + 条数 + 指纹写进 prompt 头部

  - 新增 `packages/shared/src/teaching/few-shot-meta.ts`：`FEW_SHOT_VERSION`、
    `fnv1aHex8`（纯 JS FNV-1a —— 不能用 `node:crypto`，`@es-plus/shared` 会被浏览器打包）、
    `fewShotFingerprint(entries)`、`fewShotMetaLine(meta)`。
  - `buildNlToConfigSystemPrompt()` 第一行即：
    `Few-shot set: version=v1, examples=29, fingerprint=1c181335 (metadata for hosts and the accuracy eval — do not paraphrase this line into the output).`
  - 与 artifact 的 `promptFingerprint` 互为印证：内容变 → 版本/指纹一起变，宿主日志里直接可见。

  ## 验证（新增 `check:prompt-teaching`，进一致性链）

  `scripts/eval/prompt-teaching.test.mjs`（离线，无需 key）：

  - A37：头部元信息存在、条数与 `NL_TO_CONFIG_FEWSHOT` 一致、指纹等于重算值；
    同输入稳定、改一个字符即变；元信息行不得混进 few-shot 内容（防指纹自引用）；
  - A34：`Anti-patterns` 段存在、≥3 条、每条都带 ✅ 正确做法；
  - A33：prompt 含全部教学行；`FORM_TYPE_DESCRIBE` 覆盖所有可投影规则；schema 与 prompt
    都从 `teaching/form-controls` 取（静态断言，防止又长出第二份手写清单）。

  ## 连带修正（守卫逼出来的，都是真问题）

  - `check:crud-fairness` 的证据表：多轮语料的更正文案要落在守卫的保守措辞表内
    （「表格上方右侧」「每行的操作列」）——**补措辞而不是放宽正则**；
  - `check:doc-numbers`：允许小数体积（`344.7 KB` 是实测值，旧正则只认整数会误判「文案被改写」）；
  - README / README.en 的语料计数（227→239、heldout 203→215）与 tools/list 体积（347→344.7 KB）；
  - `tools/list` 快照与 `formatDescribe` 预算重生成。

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

- d3d34f4: P0-3b（组合审计落地第七批）：`emitComposition` 的 vue3 / antdv `Page.vue` 改由 `useComposition` 运行时驱动。

  ## 为什么（审计 P0-3：「生成页与手写页共用一条实现」）

  P0-3a 落了运行时 `useComposition`（与 `planComposition` 共用 `ARTIFACT_RUNTIME` 词表与校验），
  但生成器仍输出旧的内联胶水页（`ref.value?.reload` / 行按钮分派 / `onSuccess` 闭包 / `to.model` 映射）。
  于是手写页走运行时、生成页走另一条代码路径 —— 两条实现会各自漂移。本批把生成页切到同一运行时：

  - **vue3 / antdv 页面**：`Page.vue` 只做四件事 —— import 节点组件、声明模板 refs、
    `defineEmits` / `defineExpose`、把 `@row-action` / `@query` / `@submit` / `@reset` 绑到
    `page.*`；接线（节点描述符 + **分析后的完整 wires**）以 JSON 原样内嵌，由 `useComposition`
    在页面 setup 期按同一份 `ARTIFACT_RUNTIME` 再校验一遍（非法通道在页面 setup 就炸，不再静默）。
  - **vue2 页面保留旧 Options API 内联页**（`$refs`，无 composable；Vue 2.7 `setup()` 仍可手写用
    `useComposition`）。契约守卫据此分流：vue2 走原「内联调用」断言；vue3/antdv 走「内嵌 wires === 结果」
    - 运行时节点表/导入/emit/expose 断言。

  ## 生成页形态（vue3 例）

  ```vue
  <script setup lang="ts">
  // __esPlusCompositionSource: {...}
  import { ref } from 'vue'
  import { useComposition } from '@es-plus/vue3'
  import Filter from './filter.vue'
  import Users from './users.vue'
  import Edit from './edit.vue'

  const emit = defineEmits(['row-action', 'save'])
  const filterRef = ref(null)
  const usersRef = ref(null)
  const editRef = ref(null)

  const page = useComposition({
    behavior: 'data-wiring',
    nodes: {
      'filter': { artifact: 'form', ref: filterRef },
      'users': { artifact: 'table', ref: usersRef, role: 'master', rowActions: ["edit","remove"] },
      'edit': { artifact: 'dialog-component', ref: editRef, title: '编辑' },
    },
    wires: [
      { "from": { "node": "users", "channel": "row-action" }, "to": { "node": "edit", "channel": "open" }, "when": { "rowAction": "edit" } },
      ...
    ],
    emit,
  })
  defineExpose({ refresh: page.expose.refresh, reload: page.expose.reload, open: page.expose.open })
  </script>
  <template>
    <div class="es-composed-page">
      <Filter
        ref="filterRef"
        @query="page.onQuery"
        @submit="page.onSubmit"
        @reset="page.onReset"
      />
      <Users ref="usersRef" @row-action="page.rowActionHandlers['users']" />
      <Edit ref="editRef" />
    </div>
  </template>
  ```

  - 节点描述符仍带 `title`（`intent.defaultTitle ?? dialogTitleFor(id)`）、`role`、`rowActions`
    （来自节点 `intent.rowButtons` 的 `key ?? name`）—— 运行时据此做与 `planComposition` 相同的
    行按钮 key 校验与默认表判定；
  - 有页面事件时 `emit` 传进运行时（`useComposition` 缺 emit 会在 setup 期报错）；
  - `es-plus.composition-source@1` 出处注释、信封、指纹、文本、`read-page` 回放全部保持（指纹随页面
    字节变化，但确定性与重放逐字节相同）。

  ## 守卫与测试适配

  - `scripts/check-composition-contract.mjs`：
    - 新增 `extractEmbeddedWires`（括号配对 + 跳字符串）解析页面内嵌 `wires`，断言与结果 `wires`
      **逐字相等**（覆盖 to.model 映射与成功接线，替代旧的内联代码子串断言）；
    - 新增运行时页断言：`import { useComposition } from '@es-plus/vue3' | '@es-plus/adapter-antdv'`、
      `const page = useComposition(`、每个节点 `'id': { artifact: '…'`、有页面事件时传 `emit`、
      `defineExpose` 的每个键绑定 `page.expose.<name>`；
    - vue2 分支保留旧断言；`defineExpose` 解析兼容 `name: page.expose.name`。
  - `packages/shared/__tests__/scene-composition.spec.ts`：14 处旧内联页断言改为运行时页断言
    （节点描述符 + 内嵌 wires + 模板绑定 + defineExpose），新增本地 `pageWires` 解析助手。
  - `packages/mcp-server/__tests__/generate-composition.spec.ts`：to.model 断言改为检查正文里的
    内嵌 wires（`"userId": "$row.id"`）与运行时页形状。
  - `packages/vue3/vitest.config.ts`：`@es-plus/vue3 → src/index.ts` 别名 —— 生成的 Page.vue 现在
    `import { useComposition } from '@es-plus/vue3'`，单测无需先构建 vue3 自己的 dist（CI unit job 只
    预构建 core + shared；此前片段都是自包含 SFC，不依赖渲染器包）。

  ## 验证

  - `check:composition-contract`：**44 组组合 / 18 例结构化拒绝**全绿（含 vue3/antdv/vue2 三种 target 的
    SFC 编译见证）；`check:composition` / `check:composition-gallery` / `check:artifact-envelope` /
    `check:artifact-runtime` / `check:doc-drift` / `check:parity` 全绿。
  - **vue3 组合页运行时 spec 6/6**：查询 model → 表格请求、行按钮 edit 开窗带该行、`onSuccess` 刷表、
    未接线行动作升级 `row-action`、提交发 `save`、to.model 主从映射、多表暴露面 —— 全部在**新运行时页**上通过。
  - shared：`scene-composition.spec` **53/53**、`composition-runtime-parity` **17/17**、`page-source` 全绿；
    MCP 组合/产物/读页/页面动作 4 个 spec **39/39**。
  - 一致性链 **185/185**；core/shared/vue3/antdv 构建通过。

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

- 9863a62: P1-2d 遗留小清理：文档口径 / 历史段落 / `RowBtnSchema.hidden` / `visibleWhen` 三端真实浏览器 e2e。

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

- 7036446: P1-4b-1：组合 wire `guard`（JSONLogic 子集）—— 计划校验、生成物与 `useComposition` 运行时门控（vue3 / antdv；vue2 显式拒绝）。

  ## `@es-plus/core`

  - `CompositionWire` 新增 `guard?: unknown`（JSONLogic 子集，与 `isHidden` 同一套 `EXPR_OPS`）。
  - `deriveCompositionWiring`：显式 wire 允许 `guard` 键，用 `validateExpr` 校验（未知算子 / 错 arity / 函数等非 JSON 值
    带路径报错）+ 可 JSON 序列化校验；显式 wires 原样保留 guard（派生 wires 仍无 guard）。
  - `useComposition` 运行时：`normalizeWire` 接受 `guard` 并在执行前求值（缺省通过、求值异常按不通过）；
    门控点覆盖 **row-action**（上下文 `{ action:'row-action', node, row: payload.row, payload }`）、**dialog onSuccess**
    （`{ action:'onSuccess', node, row: data, payload: data }`）、**form query/submit**（`{ action: channel, node, row: undefined, payload: model }`）；
    guard 不满足时该条接线不执行（dialog 的 hostCallback 仍由宿主回调照常触发）。

  ## `@es-plus/shared`

  - `planComposition` 保留合法 guard 到 `analysis.wires`（生成页 wires JSON、组合信封 `wires[]`、fingerprint 一并纳入）。
  - **vue2 + guard 显式报错**（`emitComposition` → `isError`；`planComposition` 抛错）：vue2 是内联页面，guard 接线在
    P1-4b-2，先拒绝而不是静默忽略；vue3 / antdv 运行时页已由 `useComposition` 门控。

  ## 验证

  - 新增 `packages/shared/__tests__/composition-guard.spec.ts` **6/6**：合法 guard 保留 / 非法 guard 拒绝；emit(vue3) 页面与
    信封带 guard 且指纹随 guard 变化；vue2 显式拒绝；运行时 row-action / form / dialog 三处门控（不满足不执行、满足才执行）。
  - shared 全量 **1125/1125**；core / shared 构建通过；一致性链 **185/185**。

  ## 未包含（P1-4b-2）

  component / slot 节点与 `layout` 的页面生成（三端）、`es-plus.composition@4` 版本切换与 `generate_composition` 工具形状；
  vue2 内联页面的 guard 接线；`composition-source` 回读/provenance 对 v4 的适配；P1-4c 组合 eval 腿与逐通道守卫。

- 1df605f: A24 / A27：给「≤K 轮收敛」这条腿补上真正的多轮语料，并让它在**离线**可证。

  ## 缺陷（实测确认，不是推测）

  收敛腿的语料是 30 条 `conv-*`，但**每一条只有 1 个 refinement**：

  ```
  refinement-length distribution: {"1":30}
  convergesBy distribution:      {"1":30}
  ```

  而 eval 的收敛循环是「初稿 → 依次喂纠正 → 第一条命中即停」。每条最多 1 轮纠正 ⟹
  **2–3 轮收敛在结构上不可能出现**。最近一次跑批的读数也印证：`turn0=19, scripted=11,
meanTurnsToConverge=0.37` —— 全部落在 0 或 1 轮。A24「K=3 收敛腿未被压测」成立。

  ## 修法：让后续每一轮携带**不可猜**的信息

  新增 12 条语料（`conv-31..42`），6 条两轮 + 6 条三轮：

  | 轮次   | 更正携带的信息                                               | 为什么模型 turn-0 必然 miss                     |
  | ------ | ------------------------------------------------------------ | ----------------------------------------------- |
  | turn 1 | 具体权限码（`settle:create` / `settle:update`）              | 权限码是任意命名，不可能猜中                    |
  | turn 2 | 导出按钮的**精确文案**（如「导出对账单」）+ 放在表格上方右侧 | 文案逐字比较 + `position` 只对 tableBtns 生效   |
  | turn 3 | 自定义行按钮名（作废/退回/终止…）+ 确认文案                  | 行按钮按 name 集合比较，不在 actions 派生范围内 |

  因此即使用户在初版 NL 里把常规部分写对，也必然在 pinned 维度上 miss，必须靠第 2/3 轮收敛。

  ## 离线压测（新增 `check:conv-corpus`，进一致性链）

  `scripts/eval/convergence-corpus.test.mjs` 用 gold **反推**结构化的 turn-0（去掉所有目标维度），
  逐轮补回，断言 `exactIntentScoped` **恰好在最后一轮**才为真：

  ```
  [conv-corpus] conv-31-settle-multi-turn-2.json: 2 轮，模拟 last-turn-only 收敛 ✓
  ...
  [conv-corpus] conv-42-dorm-multi-turn-3.json: 3 轮，模拟 last-turn-only 收敛 ✓
  [conv-corpus] OK — 2/3 轮收敛语料具备结构性压测能力（离线可验证）
  ```

  它同时守住三条**设计事实**（改坏语料会红）：

  - 收敛语料 ≥40 条、2 轮 ≥6 条、3 轮 ≥4 条（同时解决 A27：样本不再恰等于地板 30）；
  - 每条多轮用例的 `refinements.length === targets.length`（更正与目标维度一一对应）；
  - 初版 NL 不得透露目标维度（权限码 / code / 导出），否则多轮设计会退化。

  ## 公平性（check:crud-fairness 逼出来的修正）

  公平性不变量是 `pinnedDims ⊆ nlStatedDims`。多轮语料的目标维度**只在纠正轮**给出，
  所以按守卫自己的口径（「整个交互里说过」）把它们登记进 `nlStatedDims`，并新增
  `refinementStatedDims` 显式标明「由纠正轮给出」——供审计与零编辑腿的严格口径区分。

  ## 验证

  - `check:conv-corpus` 全绿（12 条多轮用例逐条 last-turn-only 断言）；
  - `check:crud-fairness` / `check:scorers` / `check:gold-self` / `check:align` 全绿；
  - 基线里的**语料规模**部分已按文件头注约定同步（heldoutCases 203→215、
    applicableCounts/minApplicable 随语料更新）；比率与指纹等**随模型/教法变化**的量
    留给一次全量跑批后写回（`check:eval-freshness` 正因此保持红，直到跑批完成）。

  ## 跑批后修正（2026-12-12 · 两次真实测量逼出来的语料缺陷）

  第一版 12 条多轮语料上线后，全量跑批给出 definition95 **91.2%**（< 95%）。归因发现**不是
  prompt/模型的问题**，而是**语料自身不公**（我写 gold 时踩了 schema 默认值）：

  1. **`inQuery` 的 schema 默认值是 `true`** —— 我原以为「不写 = 不放查询区」，
     实际「不写 = 放进查询区」。于是 gold 声称了 NL 没说的查询字段，模型按 NL 答反被算 miss
     （典型：`cycle.inQuery want false, got true`）。修正：只有 NL 明说查询的第一个字段
     `inQuery:true`，其余**显式 `false`**。
  2. **无依据的控件钉**：把 NL 没说是下拉的字段写成 `Select`。修正：只保留有依据的推断
     （枚举字段 / DatePicker / InputNumber），其余回落到 `Input`。
  3. **派生按钮污染**：turn-2 更正后模型正确地加了导出按钮，但把**由 actions 派生的「新增」
     按钮也写进了 tableBtns** → 多重集不匹配。修正：更正文案补一句「tableBtns 里只加这一个
     导出按钮；新增/编辑由 actions 自动派生，不要复制」。

  修正后**定向探针 12/12 全部收敛**（6 条恰在第 2 轮、6 条恰在第 3 轮）—— 收敛腿第一次
  真正被 2–3 轮压测到。

  ## 片段地板重定（与 A25 同类的「单次观测地板」缺陷）

  跑批同时暴露：片段 scoped 94.2% < 旧地板 98.55%。收集 4 次观测后确认：

  | 观测                         | scoped                                          |
  | ---------------------------- | ----------------------------------------------- |
  | 旧 prompt（长 describe）复测 | 97.1%（原基线 98.55% 是**单次观测**，从未复现） |
  | 新 prompt 全量跑批           | 94.2%                                           |
  | 探针 ×3                      | 95.7% / 95.7% / 95.7%                           |

  → 98.55% 从来不可复现（A25 同病：把一次抽样当地板）。同时发现上一轮给地板套的
  **二项容差与地板下调叠加会把有效阈值变成 floor−6pp（90% 也能过，等于关掉门禁）**。
  修正：地板重定为 **0.93**（4 次观测最小值再留 ~1pp），容差改为**绝对线 + 0.5pp epsilon**
  （波动由「地板只取可复现最小值」吸收，不再每次判红时让 6pp）。证据写进基线的
  `fragmentScopedSource`。

  4. **按 NL 字面判定 `inQuery`**（`check:requirement-coverage` 抓到的过度修正）：
     上一版为了修默认值问题把「只有第一个字段进查询区」一刀切，但 conv-31 的 NL 明写
     「查询条件有供应商、结算周期」——**两个**字段都该进查询区。现改为从 NL 的
     「查询条件有 …」子句抽出字段标签、逐一匹配 `label` 决定 `inQuery`，
     其余显式 `false`。

  ## 最终全量（第三次测量，2026-12-12）

  语料修正后重跑全量（deepseek-flash，239 例 / heldout 215，corpusHash 98ead2e9）：

  | 指标                  | 结果                                                                           |
  | --------------------- | ------------------------------------------------------------------------------ |
  | **definition95（∨）** | **95.81%**（206/215）= zeroEdit 183 + convergenceOnly 23 ✅ ≥95%               |
  | **收敛腿**            | **42/42 within K=3**（turn0 19，纠正后 23，mean 0.98 轮）—— 2–3 轮样本真实出现 |
  | 片段 scoped           | 97.1%（floor 0.93）✅                                                          |
  | 类型腿 / core         | typecheck 100% · coreRate 0.4605                                               |
  | en 腿（只观测）       | definition95 75.3%（143/190）· propSet 90.5%（172/190）                        |
  | 未测到行              | 0；schemaRepair first-try 448/453                                              |

  **coreRate 0.5271 → 0.4605 的解释（不是退步）**：分母从 227 提到 239，12 条多轮用例的
  turn-0 结构性 miss 如实计入 core；老语料子集反而从 95.07% 升到约 96%。基线已随本次测量写回，
  并在 `source` 字段记录口径变化。

  **en 腿下降的解释**：definition95 78.65% → 75.3%（n=190，二项 95% 带约 ±5.9pp，仍在噪声带内）；
  propSet 91.0% → 90.5%（噪声）。en 只做「不下降」棘轮、不设绝对值线，本次按新读数写回基线。

  写回后：`check:eval-freshness` ✅、`check:ratchet` ✅、一致性链 **183/183**。

- 1df605f: A26：把「schema 自修复轮次」与「语义收敛轮次」拆成两个指标。

  ## 缺陷

  `convergence@3` 这一行同时承载了两种完全不同的故障：

  - **schema 自修复** = 模型输出格式/结构不合法 → 我们的 `driveToValidConfig` 自动重试
    （机器与机器的对话，最多 `MAX_REPAIR_ATTEMPTS` 次），
  - **语义收敛** = 配置合法但**需求理解**不对 → 用户追加一句更正（人在纠正机器），K=3 说的是这个。

  两者此前共用一个「≤K 轮」的叙述，读报告的人无法回答「这条 miss 是模型不会写 JSON，
  还是没听懂需求」——归因不同，处置也完全不同（改 prompt 格式 vs 改教学语义）。

  ## 修法

  1. `repair-loop.mjs` 新增 `onAttempts` 回调，成功/失败路径都汇报：
     `{ calls, realCalls, emptyCalls, truncatedCalls, repairs, ok }`，
     其中 `repairs = max(0, realCalls - 1)`（首轮即合法 = 0）。
  2. `eval-llm.mjs` 为每行建一个收集器，turn-0 与每个精修轮**累加**（不是覆盖），
     行产物与 dump 都带 `schemaRepairs` / `schemaRepairCalls`（离线复算同样可得）。
  3. `scorers.mjs` 新增纯函数 `summarizeSchemaRepair(rows)`：
     `{ total, firstTry, repaired, meanRepairs, extraCalls, rateFirstTry }`；
     未测量的行（旧 dump 无该字段）不计入分母，零样本时 `meanRepairs` 为 `null` 而不是 0。
  4. `run-metrics.mjs` 的 `computeCrudMetrics` 统一聚合（`rescore` 复用同一实现），
     artifact 的 `convergence` 块新增两个子块：

  ```json
  "semanticTurns": { "k": 3, "mean": 0.37, "turn0": 19, "corrected": 11, "withinK": 30, "total": 30 },
  "schemaRepair":  { "total": 203, "firstTry": …, "repaired": …, "meanRepairs": …, "extraCalls": … }
  ```

  控制台也分两行打印，并明写「K 只约束语义轮次」。

  ## 验证

  - `repair-loop.test.mjs` 新增 3 组用例：首轮合法 repairs=0；一次修复后 repairs=1 且
    calls=2；**失败路径也回调**（否则失败行没有自修复读数）。
  - `run-metrics.test.mjs` 新增聚合用例：分母、首轮合法数、平均轮次、额外调用数，
    以及「未测量行不计入分母」「零样本 meanRepairs=null」。
  - 两个自测全绿；`check:run-metrics` 与新链步骤 `check:conv-corpus` 全绿。

  ## 说明

  本次只做**指标拆分**，不改变任何门禁阈值：K=3 仍只约束语义收敛；schema 自修复不设比率门禁
  （它是测量质量指标，混进门禁会重演「永久红 = 红盲」的旧问题）。

- 1df605f: 修复：错误信息「说了等于没说」（A13）。

  两类真实症状，共同点是**读者拿不到可操作的信息**：

  ## 1. `emitScene` 缺必填键时只剩 JS 内部细节

  ```js
  emitScene({ scene: 'table', intent: { columns: [...] } })
  // → Error generating table: Cannot read properties of undefined (reading 'length')
  ```

  既没有字段路径，也没说该补什么 —— 读者只会以为库坏了。现在发射抛错时用 P13 的
  `validateIntentPlan` 把错误**富化**（纯增量：只有异常时才跑，不影响正常路径）：

  ```
  Error generating table: 输入不合场景契约（1 处）
    - /fields: required key "fields" is missing for scene 'table'.
  该场景接受的键：fields, apiUrl, target, typescript, i18n, tableOptions, pagination,
    rowButtons, columns, treeConfig, expandConfig, mergeConfig, rowkey
  补齐上面这些键后重试即可。原始异常：Cannot read properties of undefined (reading 'length')
  ```

  判据是「能不能定位」：校验报出 issue = 输入不合契约（列路径 + 改法）；一条 issue 都没有
  = 发射器自身的问题（真 bug），此时**保留原始 message**，不把 bug 伪装成「你的配置写错了」。

  ## 2. `generateFromConfig` 的错误缺 did-you-mean 与改法

  此前只有 `path: message`。现在：

  - **按 Zod issue code 给「改法」**（`invalid_type` / `invalid_value` / `invalid_union` /
    `too_small` / `invalid_format` …）。注意 Zod 4 把枚举与字面量合并成了 `invalid_value`，
    Zod 3 的 `invalid_enum_value` / `invalid_literal` 不再出现 —— 只写旧码的话，最常见的
    「formtype 填错」恰恰没有提示（实测发现）。
  - **未知键单独成块 + did-you-mean**，并点明后果「不会被读取，产物里也不会出现」。
    这正是「配置看着对、产物里那个键没有」的根源。
  - 头部带「共几处」，便于判断是否值得一次修完。

  示例（真实输出）：

  ```
  generateFromConfig: 配置未通过 StructuredCrudConfigSchema 校验（2 处）
    - fields: Invalid input: expected array, received undefined
        改法：类型不符 —— 对照该键在 schema 里的声明类型填值…
    - fields.0.formtype: Invalid option: expected one of "Input"|…
        改法：取值不在允许集合内 —— 用错误里列出的允许值之一（注意大小写：`Input` ≠ `input`）

  未知键（这些键不会被读取，产物里也不会出现）：
    - /action: 未知键 "action" —— did you mean "actions"?
    - /fidels: 未知键 "fidels" —— did you mean "fields"?
  ```

  ## 刻意没做的一件事

  `generateFromConfig` 对**嵌套层未声明的键**仍然不抛错（`attrs.cleareble` 被 zod 静默 strip）。
  把这条也变成硬失败属于**收紧契约**（A2 的范畴，`validate_config` 已经这么做），
  不在「错误信息质量」这次改动里夹带 —— 否则会顺带改变既有调用方的通过/失败边界。

  ## 测试

  `packages/shared/__tests__/a13-actionable-errors.spec.ts` 8 条：did-you-mean、改法、
  枚举大小写提示、总数、合法配置回归；emitScene 的契约问题 + 接受键 + 原始异常保留 +
  不把 TypeError 当唯一信息 + 合法意图照常发射。

  反向验证：撤掉两处富化 → 5 条红。

- 1df605f: 修复：能力台账的对外口径错误（A19 / A20）。

  ## A19：`useDialogApi` 被记成 D 档（「非 AI 生成目标」）

  它自己的 `reason` 就写着「独立弹窗场景的产物正是 useDialog 形态」—— 既然产物就是它，
  那它就是可达的，与 D 档定义直接矛盾。实测：

  ```
  generate_scene({ scene: 'dialog', intent: { fields: [...] } })
    → import { useDialog } from '@es-plus/vue3'
    → const dialog = useDialog()
  ```

  AI 不需要自己写这个 API，声明 `fields` 就能拿到成品。改为 A 档
  （`scenes: ['crud','dialog']`，`keys: ['fields']`），并把矩阵里的 `reach` 标成
  `front-door:scene(dialog)`（新增 `reachOverride`）。

  ## A20：`columnGroups` 的「档位 vs note」看起来自相矛盾

  note 写着「片段 generate_table 自 P10 起直收」，而档位是 B（= 前门不收）。
  排查发现是**两条轴被混进了一句话**：

  - **档位轴是 CRUD 页**：A/B 的定义本来就写着 `generate_crud` / `generate_crud_from_config`。
    crud 前门确实不收 `columns` → 保持 B 是正确的。
  - **场景片段轴**：`generate_scene({scene:'table'})` 直收 `columns`（实测传
    `fields + columns[].groups` 能产出三层表头）。这条由令牌的 `scenes` 与矩阵的
    `sceneCapability` 表达。

  所以修的是**表述**，不是档位：note 统一改成「CRUD 需 from_config；table 场景片段直收」，
  并在 `feature-coverage.data.mjs` 与生成器里写清为何两条轴必须分开判。

  ### 排查中被否掉的两个诱人改法（记录以免重犯）

  1. **把 columns 类令牌升为 A 档**：这样矩阵「前门可达」会从 22 涨到 24，看起来更漂亮；
     但 `check-ai-cases --strict-coverage` 立刻红 —— 覆盖门要求每个「前门可达」令牌至少被
     一个 AI 案例引用，而 `columnGroups` / `columnSortable` 没有案例。为了凑数字去造案例，
     是把分类问题变成债。
  2. **让 B 档判据也算上场景意图键**：这会让 `columns` 变成「前门够得到」，于是三个 B 档
     令牌的 `via` 集体陈旧。根因是把场景片段轴混进了 CRUD 轴。

  `readReachability()` 现在额外返回 `sceneKeys`（四场景意图键之并），A 档的 keys ⊆ 可达集
  校验因此能承认场景面；但 **B 档判据保持只看 `crudShape` 顶层键**，两条轴互不污染。

  ## 测试

  `packages/shared/__tests__/a19-a20-capability-ledger.spec.ts` 10 条：
  A19（档位不再是 D / scenes 含 dialog / reason 不再自相矛盾）、
  A20（三个 columns 令牌档位轴仍 B + via 正确 / note 不混轴 / 矩阵 reach 分别为
  `config-only` 与 `front-door:scene(dialog)`）。

  反向验证：把 `useDialogApi` 改回 D 档 →
  `expected 'D' not to be 'D'`（用例自带「又被记回 D 档了？」的说明）。

  ## 连带的重生成

  档位变更会传播到站点案例台账：`npm run sites:coverage:gen` 与 `npm run ai:matrix`
  已重跑（映射 145 例不变，`check-ai-cases --strict-coverage` 通过）。

- 1df605f: 评测产物落盘门禁归因；徽章颜色服从 `passed`（不再出现「产物说没过、README 是绿」）。

  `last-accuracy.json` 只写了一个 `passed: false`，而决定它的 `guards.failures` 仅 print 到
  stderr —— 任何人（包括三个月后的维护者）都无法从已发布的读数复现「是哪几条门禁红了」。
  同时徽章颜色只按 `gateRate` 上色：分数达标但守卫红时照样写 brightgreen，README 显示
  「已达标」，与产物相反，且没有任何守卫能发现（两处都「与 artifact 一致」）。

  - 门禁归因单源：`gateReasons` 一次算清六条腿（准确率 / 回归防线 / 前门腿 / 编译门 /
    片段腿 / PRD 门禁），`passed`、`gate.reasons`、退出码都由它派生；
  - 产物新增 `gate.{schemaVersion,metric,target,rate,passed,reasons}`；
  - 徽章：`passed === false` 时一律 red，并在 label 里点名红了哪几条（截断）；
  - `check:site-claims` 新增双向断言：`passed:false` 不得配 brightgreen，`passed:true`
    不得配 red/空色，且 `passed:false` 必须带 `gate.reasons`。改造前的历史产物（无
    `gate.schemaVersion`）只发警告并提示重跑，避免不可能本地复算的陈旧产物把 CI 变恒红。

  另：`eval-llm.mjs` 不再内置默认模型 id（旧的 `'claude-opus-5'` 并不存在，缺仓库变量时
  夜间任务会对着一个不存在的模型发请求，产物却只记成「模型故障」）。现在缺 `ESPLUS_EVAL_MODEL`
  直接报「该配哪个变量」。

- 1df605f: 修复：`schemas/` 目录定位在打包后**静默失效**（A7），并新增重复内联守卫（A6 债务可视化）。

  ## A7：`listAvailableSchemas()` 曾静默返回空

  `DEFAULT_SCHEMAS_DIR = join(__dirname, '../schemas')` 在**源码/常规安装**下是对的，
  但本包会被打包器重新落位：`scripts/tools-list-snapshot.mjs` 用 esbuild 把 shared 从
  源码打进入 `node_modules/es-tools-list-XXXX/tools-list.mjs`，那个模块的 `__dirname`
  是临时目录，`../schemas` 不存在。宿主用自己的打包器（vite / webpack / esbuild
  single-file）时同理。

  而 `ensureSchemasLoaded()` 的旧写法是：

  ```js
  if (!existsSync(dir)) return; // ← 静默
  ```

  于是两件事同时发生，且都很难归因：

  - `validateConfig` 对**任何** schema 名都回 `Schema not found. Available: `（末尾空白，
    看起来像「本来就没有可用 schema」）；
  - MCP `tools/list` 里 `validate_config.type` 的描述渲染成 `Available: , ...`（空枚举）。

  这正是审计里那条「快照里写着 `Available: ,`」的真身。

  修复两处：

  1. **按候选链定位**：`../schemas` → `../../schemas` → `../../../schemas`，并支持
     `ESPLUS_SCHEMAS_DIR` 显式指定（打包场景的逃生舱）；
  2. **不再静默**：目录缺失时记下诊断，`getSchemasLoadFailure()` 可读，非生产环境打一次告警。

  快照生成器现在显式把 `ESPLUS_SCHEMAS_DIR` 指到仓库里的真实目录 —— 快照因此量的是
  **宿主会拿到的那一份**（A7 原话：「快照改在真实构建产物上测量」）。

  ### 顺带救回的一个自伤

  上一批把 `validate_config.type` 收紧成枚举时，枚举值取自 `listAvailableSchemas()`。
  在空列表的语境下枚举只有 4 个值，**`form-item` 缺席** —— 而它是 `type` 的默认值。
  也就是说宿主不传 `type`（或按文档传 `form-item`）会被协议层直接拒掉。
  A7 修好之后枚举补齐为 10 个值（6 个 JSON schema + 4 个 Zod 类型），
  这条才真正安全。**顺序上 A7 是 A10 的前提**，当时的执行顺序是反的。

  ## A6：去重被上游 SDK 封死 —— 改为把债务变成守卫

  审计建议用 `$ref`/`$defs` 消除 `generate_crud` 里 `surfaces.query/table/form` 的三倍
  内联。实测该路径**被上游封死**：

  ```
  // node_modules/@modelcontextprotocol/sdk/dist/cjs/server/zod-json-schema-compat.js
  z4mini.toJSONSchema(schema, { target, io })     // 没有 reused 通道
  ```

  Zod 4 只有传 `reused: 'ref'` 才会产出 `$defs`/`$ref`；而 SDK 不传、也不可配置。
  非 Zod 的 `inputSchema` 更会被 `normalizeObjectSchema` 判成无效、退回空 schema。
  所以去重要么改上游、要么绕开 `McpServer` 自己实现 `tools/list`。

  实测重复量：**161.7 KB / 347.3 KB = 47%**（`generate_crud` 121.0 KB，其中同一份
  27.0 KB 的字段形状出现 4 次；`generate_crud_from_config` 40.7 KB）。

  新增 `scripts/check-schema-duplication.mjs`：把每个工具的重复内联量**登记**在
  `ALLOWED` 里（含上述原因），超过就红、新出现未登记的重复也红、明显降了会提醒收紧。
  已在 `check:consistency` 链中（160 步）。这样债务可见、且不许继续长胖；
  将来上游支持或绕开 SDK 时，把数字降到 0 即可。

  **A3（intent 字段级 schema）仍未做**：它依赖去重先落地（内联需 +229 KB，
  front-door 会到 251.8 KB / 预算 40 KB），已在执行方案里标注依赖关系。

  ## 测试

  - `packages/shared/__tests__/a7-schemas-dir.spec.ts` 5 条（清单非空、含 `form-item`、
    无失败诊断、目录缺失有诊断、目录存在但为空不误报、校验路径可用）；
  - 反向验证：退回单一路径 + 静默 → `expected null to be truthy`（诊断丢失）。

- 1df605f: A11：把「两份校验器」的边界变成可执行的不变量。

  ## 缺陷（已确认存在）

  仓库里同时有 **Zod**（`StructuredCrudConfigSchema`，主产物权威）与 **Ajv**
  （`shared/src/schema-validator.ts`，按 `schemas/*.schema.json` 校验裸 JSON）两套校验器，
  覆盖面不重合，但**没有任何文档说明谁是权威**。后果是经典的困惑：
  「AI 说配置合法，我按 `schemas/*.schema.json` 校验却失败——到底信哪个？」

  ## 修法

  1. **公开文档**（`mcp-server.md` 新增「两份校验器：谁是权威」）：
     - 表格写清各自管什么、结论的效力；
     - **冲突时以 Zod 为准**，并说明为什么不能让两套都当权威（定义必然漂移，
       表现是「同一份配置在不同入口得到相反结论」）。
  2. **新守卫 `check:validation-boundary`**（进一致性链，第 181 步）：
     - 运行时代码里 Ajv **只允许**出现在 `schema-validator.ts` 一个文件（守卫脚本用 Ajv
       校验数据文件属开发期行为，不在范围内）；
     - 主产物三个入口（`validate-and-repair` / `structured-generator` / `repair-config`）
       **逐个**必须走 `StructuredCrudConfigSchema.safeParse`（第一版写「至少一个文件有」，
       反向验证时把某个入口绕开仍绿 → 已收紧为逐文件）；
     - 文档必须含精确措辞「冲突时以谁为准」+「以 Zod 为准」（宽匹配挡不住反转措辞）。

  ## 反向验证（三方向，全部咬住）

  | 注入                                               | 结果   |
  | -------------------------------------------------- | ------ |
  | 把 `validate-and-repair` 的 safeParse 换成别的函数 | exit 1 |
  | 在 `prepare-config.ts` 引入 Ajv                    | exit 1 |
  | 文档把「以 Zod 为准」改成「以 Ajv 为准」           | exit 1 |
  | 还原                                               | exit 0 |

  ## 顺带修正的两个自身问题

  - 第一版守卫自建 `fail`，被 `check:fail-duplication` 棘轮拦下（只许收缩）→ 改用
    `createReporter`，直接调 `report.fail`；
  - 第一版判据「至少一个入口是 Zod」在 R1 注入下仍绿 —— **注入实验不成立就是假绿**，
    收紧为逐文件后 R1 才咬住。

- 1df605f: A33 内容工作（Track 1）：把「列宽/布局」「表格结构」两块教学文本单源化，**输出字节不变**（零评测成本）。

  ## 背景

  A33 剩余的是「prompt 教学散文与 schema `.describe()` 各写一份」的**内容工作**。
  本轮先做了定量剖析（脚本实测）：54 条「同一事实写两遍」、prompt 侧 10,780 字符（≈15.6%）、
  describe 侧 8,199 字符（≈30.4%），集中在 `children` / `tableOptions` / `reactions` / `dialogs`。

  据此把工作拆成两条路线，并只执行**零风险的那条**：

  - **Track 1（本轮）**：原文搬运 + 同一模块持有 + 块守卫 + 跨投影锚点。字符串值一字不改 ⟹
    `promptFingerprint` 与 `tools/list` 快照都不变 ⟹ **不需要 3.5h 评测、不需要写回基线**；
  - **Track 2（未做，需评审决定）**：改文字瘦身，必须定向探针 → 全量跑批 → 写回基线。
    当前 definition95 余量只有 1 例（206/215，95% 需 ≥205），不适合批量改文案。

  ## 本轮落地

  ### B8 列宽 / formLayout（`teaching/span.ts`）

  - prompt 的「列宽由字段决定、formLayout 没有 span 键」规则 + `querySpan`/`formSpan`/`formLayout`
    三条 describe → 同一模块常量；
  - 跨投影锚点：`formLayout` / `span` / `12`。

  ### B5 表格结构（`teaching/table-structures.ts`）

  - merge / tree / expand 三条 prompt 规则 + `rowsBy`/`mergeConfig`/`childrenField`/展开行 `title`
    四条 describe；
  - 跨投影锚点：`rowsBy` / `childrenField` / `expandConfig` / `rowspan`。

  ### 守卫（`check:prompt-teaching` 扩展）

  每块断言：①prompt 含教学原文；②schema 引用常量；③**schema 无原文残留**（防「改引用又贴回一份」）；
  ④ 跨投影锚点两边都在（防语义漂移）；⑤ 模块不依赖 zod/prompt（浏览器可打包）。
  两块都做了**反向验证**：把 schema 改回内联原文 → 守卫红；还原 → 绿。

  ## 字节不变性证明（这是「零评测成本」的依据）

  - `check:eval-freshness` ✅（crud/prd/fragments 三个 prompt 指纹均未变）
  - `tools:list:check` ✅（tool schema 与快照逐字节一致）
  - `check:consistency` **183/183** ✅

  ## 两起事故与修正（已写入方案文档，防后人重踩）

  1. **锚点不唯一**：`mergeConfig: z` 之后的第一个 `.describe(` 其实是内部 `rowsBy` 的 ——
     两个锚点解析到同一字面量，按索引替换叠加把顶层 describe 劈开；
  2. **拼接字面量**：describe 可能是 `"…" + "…"` 多段拼接，只搬第一段会留下 `+ "…"` 残片。

  修正规则已固化：抽取时断言「锚点 start 互不相同」与「字面量后不出现 `+`」；出现即报错，
  改长锚点或整条搬运。

  ## 方案文档

  `docs/internal/A33-PROSE-SINGLE-SOURCE-PLAN.md`：剩余 8 块的清单、顺序、块级模板、
  验收矩阵、Track 2 的执行协议与风险（含「单块可回滚」要求）。Track 1 全部 10 块估 1–2 个工作日。

  ## 追加落地（同日第 2 批：B2 / B3 / B4）

  ### B2 弹窗底座（`teaching/dialog.ts`）

  - prompt「Dialog appearance and close behaviour」规则 + 12 个数据键 describe（showClose /
    destroyOnClose / modal / closeOnClickModal / closeOnPressEscape / hiddenFullBtn / appendTo /
    cacheKey / isDraggable / maxHeight / fullscreen / isHiddenFooter）→ 同一模块；
  - 跨投影锚点：showClose / closeOnClickModal / closeOnPressEscape / appendTo / destroyOnClose / modal。

  ### B3 按钮面（`teaching/buttons.ts`）

  - 4 条 prompt 规则（工具栏定位、两个按钮面、只列命名按钮、按语义绑定）+ tableBtns / toolbarBtns /
    operationColumn describe + position/code（两个按钮 schema 里文本相同 → 收敛成一个常量）；
  - 跨投影锚点：tableBtns / toolbarBtns / position / dialogKey / actionType。

  ### B4 列与筛选（`teaching/columns.ts`）

  - 2 条 prompt 规则（多级表头与非字段列、列筛选）+ columns / prop / type / groups 四条 describe；
  - 跨投影锚点：columns / groups / type / index。

  ### 守卫加固（本轮发现的两处守卫缺陷）

  1. **import ≠ 调用点**：`schemaSrc.includes(CONST)` 会被 import 行满足 → 反向验证假绿。
     已加通用断言：每个 teaching 常量在 schema 出现 **≥2 次**（import + 调用点），覆盖 29 个常量；
  2. **源码文本级守卫要跟着搬家**：`check:button-surface` 原先直接扫 prompt/schema 源码，
     B3 搬家后变假红 → 升级为「prompt + teaching 全部渲染源」，断言数量不变。

  ### 验证

  - 每块：`check:eval-freshness` ✅ + `tools:list:check` ✅（重建 shared 后）→ 字节不变、零评测成本；
  - 每块：块守卫 + **精确原文注入**的反向验证（改回内联 → 红，还原 → 绿）；
  - 全量：`check:consistency` **183/183** ✅。

  ## 追加落地（同日第 3 批：B9 / B6 / B1 / B10a）

  | 块                | 内容                                                                                                                           | 模块                      |
  | ----------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
  | **B9 权限门控**   | per-field permission gate 规则 + 字段/列 permissionValue describe                                                              | `teaching/permission.ts`  |
  | **B6 字段联动**   | 3 条 prompt 规则（选项随字段变化 / 选值必填 / 条件显隐）+ reactions、isHidden、required、disabled、value、reaction dataOptions | `teaching/reactions.ts`   |
  | **B1 三区归属**   | 排除规则 + inQuery / inTable / inForm                                                                                          | `teaching/three-areas.ts` |
  | **B10a 嵌套对象** | Nested-object form sections 规则 + `children` describe（最大单项）                                                             | `teaching/children.ts`    |

  ### 验证

  - 每块：重建 shared 后 `check:eval-freshness` ✅ + `tools:list:check` ✅ → **字节不变、零评测成本**；
  - 每块：**精确原文注入**的反向验证（B9/B6/B1/B10a 全部「红 → 还原绿」）；
  - 通用断言扩展到 **41 个** `*_DESCRIBE` 常量（import + 调用点 ≥2 次）；
  - 全量：`check:consistency` **183/183**。

  ### 第五条教训：锚点对

  B1 两侧措辞不同（prompt 用键名/中文、describe 用英文语义），改用**锚点对**断言
  （`[查询条件, query/filter field]` 等），比字符串包含更准确地表达「两个投影在讲同一件事」。

  ### 剩余

  **B10b `tableOptions`（23 个字段）**：按高度/密度、虚拟滚动与引擎、vxe 配置族拆三个子块执行，
  方案已写入 `docs/internal/A33-PROSE-SINGLE-SOURCE-PLAN.md` §4.7。

  ## 追加落地（同日第 4 批：B10b，Track 1 收口）

  B10b 只搬**剩余高置信重复**（迁移后重测的结论驱动，不做无意义搬运）：

  - prompt 两条规则（行内编辑三件套、render 契约）→ `teaching/table-vxe.ts`；
  - schema 三处 describe（`tableOptions.editConfig` 的 keepSource 语义、Field `render`、`editRender.props` 的 required hint / digits）。

  ### 迁移前后同口径测量（脚本可复算）

  | 指标                      | 迁移前         | 迁移后     |
  | ------------------------- | -------------- | ---------- |
  | 「同一事实写两遍」        | 54             | **13**     |
  | prompt 侧重复字符         | 10,780         | **≈3,450** |
  | 包含度 ≥0.85 的高置信重复 | 有（Top 1.00） | **0**      |
  | 包含度 ≥0.75 的配对       | 有             | **0**      |

  剩余 13 条全部是 0.6–0.75 的**互补内容**（prompt 语义 vs describe API 契约），
  原文搬运已无可搬之物；进一步收敛需 Track 2（改字节 → 配对全量评测）。

  ### 验证

  - B10b：重建 shared 后 `check:eval-freshness` ✅ + `tools:list:check` ✅ → 字节不变；
  - B10b 反向验证：精确原文注入 → 红、还原 → 绿；
  - 块守卫：11 块全绿，通用断言覆盖 **44 个** describe 常量；
  - 全量：`check:consistency` **183/183**。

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

## 2.0.0

### Major Changes

- a31af78: **BREAKING**：退役 legacy 自然语言整页引擎（`generateCrudPage`），三个包同步升 major

  `generateCrudPage` 把自然语言经本地正则/关键词表解析成整页 SFC。它的产物与
  `generate_scene`（`scene='crud'`）**逐字节相同**，但准确率受关键词覆盖度支配、
  无法随宿主推理一起进步；保留它等于给同一件事维护两条真相。本次删除引擎本体，
  并把所有消费方改指前门。

  **删除的公开 API（`@es-plus/shared`）**

  - `generateCrudPage()`、`GenerateResult`：legacy 正则引擎的入口与返回类型。
  - `PRESET_EXAMPLES`：不再作为共享数据导出（CLI 与站点各自保留本地副本）。

  `generateScaffold()` / `generateAppEntry()` 仍然导出，实现移到
  `scaffold-generator.ts`（它们不是 crud-engine 的依赖）。

  **MCP 工具面（`@es-plus/mcp-server`）**

  - 删除 `generate_crud_page`：full 19 → **18**、front-door 13 → **12**（隐藏 6 个）。
    迁移：改用 `generate_scene`（`scene: 'crud'`）或兼容入口 `generate_crud`；
    需要 `CrudPageSchema` 形态时用 `generate_crud_schema`。
  - `esplus://examples` 改走前门同一条 `composeCrudConfig → generateFromConfig`
    链（此前展示的是另一个引擎的产物，这正是「资源文案失实」的根因）。

  **CLI（`@es-plus/cli`）**

  - `create` 的 **sfc 模式离线自然语言生成**不再可用（`--mode sfc` 仍可与
    `--ai` / `--from-config` 一起用，只是不再有本地正则兜底）。请改用
    `--ai`、`--from-config <file>` 或 `--mode schema`。

### Minor Changes

- ae61615: AI 契约补齐：嵌套对象、表单分组、列筛选、vxe 配置型键与 surfaces→config 逆函数

  - **嵌套对象字段**：字段新增 `children`（一层嵌套），四份契约（shared 权威 schema、前门旋钮、
    `configShape`、片段形状）与生成器发射、评测面同步。
  - **表单分组容器**：查询表单与弹窗表单的 `formLayout.layout`（`type: 'tabs' | 'steps' |
'collapse'` + `groups`），字段用 `group` 引用。
  - **列筛选**：列级 `filters` / `autoFilters` 进入 AI 契约与生成器。
  - **`tableOptions` 补 11 个 vxe 一等公民 JSON 键**，并接入编译与评测面（新增 `vxeConfig` 维度诊断）。
  - **新增 `surfacesToConfig()`**：`intent.surfaces` → 完整配置的逆函数，`read_page` 的投影与
    「回读 → 改 → 再生成」闭环据此不再静默丢字段（丢失项写入 `surfacesLossy[]`）。
  - `TreeSelect` / `Autocomplete` 两种 formtype 进入教学面与 schema 枚举。
  - 教学面与配置判据同源：`.describe()` 文案由权威 Zod 派生；新增 `check:teaching-keys` 守卫，
    禁止把运行时键（`formItemOptions`）教成配置键。

- c9a258f: feat(read-back)：生成物携带出处 `__esPlusSource` + `read_page` 回读闭环

  生成一张页面之后，宿主手里只剩产物。下一轮「再加一列」时从源码反推配置必然有损
  （`formItems` 已按 formtype 展开、可见性被压成「在不在数组里」、schema 模式根本没有
  `permissions`），反推出来的「配置」看起来像真的，却会把猜测固化成再生成的输入。
  本次让生成器把**自己的输入原样带进产物**，回读就是解压，不是推理。

  **`@es-plus/shared`**

  - 新增 `es-plus.page-source@1` 契约：`buildPageSource()` / `readPageSource()` /
    `configToSurfaces()`，以及 `PAGE_SOURCE_CONTRACT` / `PAGE_SOURCE_KEY` /
    `PAGE_SOURCE_MARK` 常量与 `EsPlusPageSource` / `EsPlusLossyEntry` 类型。
  - `generateFromConfig` 的产物自带出处：schema 模式的 pageSchema 内嵌
    `__esPlusSource`；sfc 模式写成 `<script>` 内单行注释 `// __esPlusSource: {…}`
    （`</script>` 与 U+2028/U+2029 均已转义）。运行时渲染器忽略该键。
  - `lossy[]` 逐条记录输入与产物的差异：`dropped`（未知键 / 非 JSON 值）、
    `ignored-in-mode`（该模式不执行，如 schema 模式的 `permissions`）、
    `not-expressible`（行内函数）、`normalized`（确定性修复改写过的键）。

  **`@es-plus/mcp-server`**

  - 新增 `read_page`：传入 `schema.ts` / `Page.vue` / 裸 pageSchema JSON，返回
    生成器当时的 `config`、`lossy[]`，以及机械投影的 `surfaces` 意图表（可直接喂
    `generate_scene`）；投影丢掉的键（显式 `columns`）写进 `surfacesLossy[]`。
    两种 profile 都注册 —— front-door 没有 `generate_crud_from_config`，
    「回读 → 改 → 再生成」正是那一档需要的闭环。工具面 full 18 → **19**、
    front-door 12 → **13**（隐藏集不变）。
  - 无出处的页面（本版本之前生成 / 手写）明确报错并给提示，不做有损反推。

  **`@es-plus/cli`**

  - 消费同一份 `@es-plus/shared` 导出；CLI 行为不变（linked 版本同步升 minor）。

### Patch Changes

- 66ac97d: 统一到单份 zod 4，并修好随之暴露的「passthrough 形状闸门全空转」

  `mcp-server` 声明 `zod: ^3.22.0`、`shared` 声明 `^4.4.3` → npm 在
  `packages/shared/node_modules/zod` 又装了一份 4.x，同一个进程里两个 zod 实现：
  体积翻倍只是表象，真正的代价是两边建出的 schema 对象**不能跨副本混用**，而
  `mcp-server` 因此一直维护着一份 shared `StructuredCrudConfigSchema` 的手写副本。

  改动：

  - `mcp-server` 的 `zod` 升到 `^4.4.3`（官方 MCP SDK 1.29 的 peer 本来就是
    `^3.25 || ^4.0`，`zod-to-json-schema` 的 peer 也是 `^3.25.28 || ^4`）→
    `package-lock.json` 里只剩一份 zod。手写副本暂时保留（工具文案独立维护、且有
    守卫逐键对账），升级它不必在同一次改动里做。
  - **`collectUnknownKeys` 在 zod 4 下曾把 `.passthrough()` 当成「所有键都已知」**：
    zod 4 把 `.passthrough()` / `.loose()` 编译成 `catchall: z.unknown()`，与显式
    `.catchall(z.any())` 在 `_def` 上同形，而收集器原来据此放行整层未知键。本仓每一处
    `.passthrough()` 的用途恰恰相反 —— 让未知键活过 `safeParse`，再由这里点名。去掉该
    放行后，`_arg-guard` / `generate_scene` / 覆盖报告 / `validate_config` 的未知键判据
    全部恢复生效（`check:unknown-keys` 新增 A13 直接钉住这一条）。
  - `scripts/eval/fragment-prompt.mjs` 的形状自省改为 zod 3 / 4 双词汇（`typeName` ↔
    `type`、`_def.description` ↔ 公开 `description` getter）。此前在 zod 4 下它读不到
    任何 `.describe()`，片段 prompt 会**静默退化成只有键名、没有教学文案**。
  - 新增 `check:deps`：断言每个成员包解析到同一份 zod，且声明范围的下界主版本与
    实际安装一致（两条判据分别证「没有第二份」与「不会因为下次 install 长出第二份」）。

  发版后 `@es-plus/mcp-server` 的依赖树少一份 zod；三端渲染包不依赖 zod，行为不变。

## 1.5.0

### Minor Changes

- 3b30d00: AI 原生化收尾（AN-01…AN-29）：生成器发射正确性、确定性修复环、工具面前门与宣称绑定

  **生成器与共享层（`@es-plus/shared`）**

  - `schema.actions` 恒发射；模型省略时由三端按语义推导兜底。
  - `tableBtns` 契约统一为 `name | code | actionType` 单源判据；`label` / `action` 作为别名
    自动归一（规范键胜、别名删除并记录）。
  - **未知键严格判定**：`validate_config` / CLI 前门把未知键判为 error，并给出
    `did you mean` 建议（`x-*` 放行）；`generateFromConfig` 过渡为 warning，存量配置不会被
    一夜拒绝。补齐 `tableOptions.treeConfig`、`tableOptions.expandConfig` 等此前缺失的 schema 键。
  - **确定性修复环**：新增 `normalizeConfig()` 与 `repairConfig()`，把常见格式错误
    （`null`、`"true"` / `1` 布尔、按钮别名、`dialogs` 罐头键、`formItems` 简写）在生成前
    修掉。修复由 schema issue 驱动，**只有 issue 总数严格下降才接受**，不猜用户意图；
    `validate_config` 仍只判不改。
  - `pagination.pageSizes` 在 schema 模式也发射（此前只有 SFC 发射，同一配置两种产物不同）。
  - **运行时前置清单**：新增 `preflight.ts` / `doctor.ts`。生成物带 `preflight` 块
    （`httpRequest` / `permission` / `i18n` / JSX 插件 / UI 库，并写明「不需要」的依据）；
    `doctor_page` 对宿主入口做静态体检，结果三态 `ok / missing / unverified`。
    `generateAppEntry('vue3')` 补装 UI 库，三端入口补 `dist/style.css` 导入。
  - **`ingest_schema` 支持 `ts-interface` 与 `sql-ddl`**（类型 → formtype，含 `COMMENT` /
    JSDoc label、`ENUM` / 字面量联合 → `dataOptions`）；解析失败只告警，不抛异常。
  - 片段与三组件组合的生成、评分配置收口；`useDialog` 场景有运行时见证。

  **MCP 工具面（`@es-plus/mcp-server`）**

  - `generate_crud` 是唯一 **FRONT DOOR**；`generate_crud_from_config` 标 **ADVANCED**；
    `generate_crud_page` / `generate_crud_schema` 标 **LEGACY FALLBACK**。
  - 新增 `ESPLUS_MCP_PROFILE=front-door|full`：`front-door` 隐藏 advanced 与 legacy 工具
    （15 → 12），server instructions 同步说明。**默认 `full`**，现有宿主与文档不受影响。
  - 新增 `check:tool-surface` 守卫：断言只有一个工具含 FRONT DOOR、profile 解析与隐藏集合
    精确匹配。

  **CLI（`@es-plus/cli`）**

  - `nl-to-config` 先用 `repairConfig` 再校验：无歧义的格式错误不再消耗一次模型重试。

  **文档与宣称（不改变运行时）**

  - README / 站点文档中的 AI 准确率改为「目标 ≥95% + 当前值见徽章」，语料规模与
    `last-accuracy.json` 同源；`check:site-claims` 读取 artifact 校验，宣称 95% 而实测不足
    即红，且 artifact 存在未测到的行时拒绝发布声明。
  - 三站案例以确定性方式登记进 `feature-coverage.json`（`sites`）：映射到单源演示的案例
    继承能力令牌，未匹配的显式登记为 D 级并附原因，不猜能力。

- 4bf670d: 新增 `es-plus ingest`：从既有 schema 确定性草拟 StructuredCrudConfig

  - **新命令**：`es-plus ingest <file>` 支持 OpenAPI JSON / JSON Schema / 样例 JSON /
    `.ts` 接口 / `.sql` DDL。`--kind` 缺省时按扩展名（`.sql` / `.ts` / `.yaml`）与 JSON 顶层
    特征（`openapi`、`swagger`、`$schema`、`type:"object"` + `properties`）推断，`-k` 可覆盖；
    拼错的 `--kind` 直接报错，不静默回落。
  - **stdout 只有草稿 JSON**，推断说明、告警、下一步提示一律走 stderr ——
    `es-plus ingest x.json > config.json` 与 `-o` 产出完全相同字节，管道里不会混进装饰行。
  - **失败即非零**：文件不存在 / `--kind` 非法 / 抽取不到字段 三种情况均 `exitCode=1`。
  - **与 MCP 同源**：`buildIngestDraft` 与 `INGEST_KINDS` 下沉到 `@es-plus/shared`
    （`src/ingest-draft.ts`），`@es-plus/mcp-server` 的 `ingest_schema` 改为转出同一实现，
    两处占位符与告警文案不再可能分叉（对外行为不变）。
  - 本版**不解析 YAML**：`.yaml/.yml` 按 OpenAPI 识别并给出「请先转成 JSON」的告警，
    这比静默当成 sample-json 更接近用户意图。

- b71d8c5: 场景前门、能力台账与产物信封（P2 / P5c / P8 / P9 / P10 / P11 / P13）

  这一批在 `ai-native-remediation` 之后落地，此前没有任何 changeset 覆盖 —— 本轮补记。

  **场景路由器（`@es-plus/shared` / `@es-plus/mcp-server`）**

  - `shared/scene/emit.ts` 新增 `ScenePlan` + `emitScene`：CRUD 分支整体搬迁自
    `generate_crud`，四个场景（crud / table / form / dialog）共用同一发射器；
    `config-feedback.ts` 承接语义告警与校验错误格式化，旧导出路径保持兼容。
  - `mcp-server` 新增 `generate_scene`：`{ scene, intent }`，`scene` 枚举来自场景注册表、
    缺省 `crud`；未知键与非法意图在生成前结构化拒绝。**这是唯一 FRONT DOOR** ——
    `generate_crud` 降为 COMPAT adapter，产物与旧入口逐字节相同。
  - 新增 `generate_composition`：把 1–3 个片段装配成可运行的 `Page.vue`，接线由
    `ARTIFACT_RUNTIME` 派生（行按钮 key 命中弹窗节点 id 就开窗，否则升级为页面事件
    `row-action`）；`wires` 可显式声明接线，覆盖派生结果。组合契约同步升到
    `es-plus.composition@3`（多表 / 多弹窗 / 显式接线 / `behavior`）。
  - 工具面重新计数：full **19** 个、`ESPLUS_MCP_PROFILE=front-door` **16** 个。

  **能力台账（`es-plus.capabilities@1`）**

  - 四场景意图词汇（crud 19 / table 8 / form 7 / dialog 10）用 `satisfies` 抓多余键、
    用 `AssertNever<Exclude<keyof Input, listed>>` 抓接口新增键漏登记（tsc 即红）。
  - `assessIntent({ scene, intent })` 逐键判 `accepted` / `degraded` / `unsupported` 并给出
    可验证的替代路径；产物信封透出逐键判定，宿主在生成前后都能回答「我给的键会不会落地」。
  - 新增工具 `validate_intent`（生成前只判不改）与 `coverage_report`（多页清单分级
    L1 直出 / L2 直出+扩展点 / L3 需宿主代码）。

  **产物信封**

  - `ARTIFACT_CONTRACT_VERSION` 升 `es-plus.artifact@2`：`capability` 刻意为不参与身份，
    @1 的「指纹覆盖全部字段」承诺已不成立，宿主按版本即可判断「能力判定必在」。
  - `generate_scene` / `generate_crud` / `generate_composition` 三个入口把信封挂到
    `structuredContent`；`content.text` 逐字节不变。

  **生成器与适配器**

  - 生成器与约定文案改用扁平配置键；嵌套形状一律 `passthrough`，未知键活到前门闸门
    再被判 —— 不再在转发层被静默吞掉。
  - 片段表格与 CRUD 页共用同一套表格词汇（P10）。
  - 导出/导入按钮不再「能点、零反馈」：两条 legacy 路径补齐可见处理。
  - `usage` 诊断订正：`duplicate-prop` 不再声称「后者被静默丢弃」（实际是前者）。
  - `ingest_schema` 修复单行逗号分隔的 TS 成员丢字段；`INGEST_KINDS` 加反向穷尽断言。
  - `coverage_report` 复用未知键扫描；`generate_table` 不再伪造 `rowkey` 默认值。

## 1.4.1

### Patch Changes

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

## 1.4.0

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

### Patch Changes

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

## 1.3.0

### Minor Changes

- 9869180: 新增 NL→Config AI 层、SFC 模式回归防护、InputNumber 支持；修复 codegen 增删改查失败提示。

## 1.1.0 — Codegen lang="jsx" + Vue 2 import extraction

This release fixes two long-standing code-generator bugs that produced
syntactically incorrect output. Both surfaced when the new e2e harness
attempted to run `vite build` on generator output for the first time.

### Fixed

- **`crud-engine.ts` now emits `<script setup lang="jsx">`** instead of
  `<script setup>` for SFCs that include JSX inside dialog `render`
  functions. Previously the JSX would be routed through esbuild's plain-JS
  loader and reject syntax like `<EsForm>` at build time. Affects every
  prompt producing a CRUD page with add/edit actions in vue3 sfc mode.
- **`transformScriptSetupBlock` in `code-generator.ts` now extracts
  top-level `import` statements** from the setup body and emits them at the
  top of the rewritten `<script>` block, where they belong. The previous
  behavior moved imports inside the `setup()` function body, producing JS
  that throws `Unexpected "{"` at parse time. Affects every prompt in
  vue2 sfc mode.
- The regex matching `<script setup>` blocks now accepts `lang="jsx"` and
  `lang="tsx"` in addition to `lang="ts"`, so the Vue 2 rewrite path
  preserves the lang attribute correctly.

### Tests

- New `__tests__/code-generator-vue2.spec.ts` (48 cases): snapshot every
  PRESET_EXAMPLE for vue2 target + contract assertions that Vue 2 output
  uses `defineComponent` not `<script setup>`, `@es-plus/vue2` not vue3,
  and never emits `v-model:*`.
- New `__tests__/structured-config-schema.spec.ts` (9 cases): snapshot the
  zod schema shape so accidental field renames or required-ness changes
  break tests before they hit production consumers.
- Refreshed existing snapshots that drifted during the
  `es-plus-ui` → `@es-plus/vue3` rename and the JSX lang attribute addition.

### Notes

The exported function signatures are unchanged. Consumers (`@es-plus/cli`,
`@es-plus/mcp-server`, the docs site AiCrud page) get the bug fixes
automatically by upgrading.

## 1.0.x

(See git history for earlier releases.)
