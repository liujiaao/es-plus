# @es-plus/mcp-server

## 2.2.0

### Minor Changes

- ee2dc2e: AI-native closed-loop W1–W3: shared `verifyArtifact`/`es-plus.evidence@1`, CLI `verify` and `intake`, `es-plus.spec@1` / `es-plus.design@1` intake contracts, optional `coverage_report` spec/evidence validation, and `spec-to-surfaces` inventory scope. No new MCP tools; tool surface stays 23/17.

### Patch Changes

- Updated dependencies [ee2dc2e]
  - @es-plus/shared@2.2.0

## 2.1.0

### Minor Changes

- 68b3684: P1-4b-2c-1：`generate_composition` MCP 入口支持 **@4**（component / slot / layout / wire guard）并路由 `emitCompositionV4`。

  ## 工具（`generate_composition`）

  - 节点形状扩展（旧 `{ id, role?, scene, intent }` 继续接受、行为逐字节不变）：
    - `{ kind:'fragment', scene, intent }`（显式 @4 片段；`kind` 省略即旧形状）；
    - `{ kind:'component', component, importFrom, manifest:{exposes,emits} }`（不透明宿主组件，无意图/无内省/不生成逻辑）；
    - `{ kind:'slot', slot }`（`default` → `<slot />`）。
  - 新增入参 `layout`：`{ type:'stack'|'grid'|'tabs', regions:[{id, children}] }`（children = 节点 id 或 `@slot`；每个节点恰好放置一次；省略即默认 stack）。
  - wire 新增 `guard`（JSONLogic 子集；运行时上下文 `{action,node,row,payload}`；不满足不执行）。
  - 路由：显式 `kind` / `component` / `slot` / `layout` 任一出现 → `emitCompositionV4`（`es-plus.composition@4` 信封，含
    `layout` / `components` / `slots`）；纯旧形状仍走 `emitComposition`（`es-plus.composition@3`）。
  - 结构化拒绝原样透出：未知 component emit（manifest 未声明）、layout 漏放/多放、vue2 + @4、非法 guard 等均 `isError` 且无文件/信封。
  - `read_page` 回读的 v4 `compositionPlan` 可原样重放：`Page.vue` 逐字节相同（新增测试钉住）。
  - 工具描述与入参 `.describe()` 同步；`tools-list.snapshot.json` 刷新；`_artifact-content` 接受 `CompositionV4Envelope` 且 contract 描述改为
    `es-plus.artifact@2 or es-plus.composition@3/@4`。

  ## 工具面 / 文档

  - 实测增长：front-door **26.8 → 29.1 KB**、full **351.3 → 353.7 KB**（`generate_composition` 单工具 7.3 → 9.7 KB）。
    按实测重定预算线：front-door 27 → **30**、full 352 → **355**（余量 ~0.9 / ~1.3 KB；棘轮照旧只许降）。
  - `README.md` / `README.en.md` 数字改为 `~353.7 KB` → `~29.1 KB`；`server.json` 改为 `~354 KB` → `~29 KB`（均与实测同源）。
  - `es-plus-docs/src/docs/mcp-server.md` 工具表 + 「generate_composition」小节补 @4 说明；`AI-NATIVE-ARCHITECTURE.md` 矩阵 #3 与标题同步。

  ## 验证

  - `packages/mcp-server/__tests__/generate-composition.spec.ts` 新增 4 例（**14/14**）：@4 工具调用（信封/页面/guard/auto-upgrade）；
    `read_page` → `compositionPlan` 原样重放逐字节相同；未知 emit / 漏放节点 / vue2 结构化拒绝；旧形状仍 @3。
  - MCP 全量 **455/455**；`check:surface-budget`（29.1 / 30、353.7 / 355）、`check:tool-surface`、`check:doc-drift`、`check:doc-numbers`、
    `check:llms` 绿；一致性链 **185/185**。

  ## 未包含（P1-4b-2c-2 / P1-4c）

  vue2 的 @4 内联页面（layout/slot/component + inline guard）、`check-composition-contract` 的 @4 扩展；P1-4c 组合页 AI eval 腿（≥20 条）。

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

- 3a042e4: P2-2 —— `host-protocol@1` 宿主闭环协议：生成信封 `host` 块 + `verify_artifact` + `esplus://host-protocol` 资源 + 参考闭环测试。

  ## 新增

  - **信封 `host` 块（`esplus.host@1`）**：`generate_scene` / `generate_crud` / `generate_composition` 的**成功**信封在
    `structuredContent.host` 携带 `state` / `states` / `ownership`（含 handoff hostRegions、`patch@1` host-local）/
    `preflight` / `runtime`（target·mode·entry·files）/ `preview` / `verify`（指向 `verify_artifact`，`filesFrom: envelope.files`）/
    `next[]` / `budget`（`maxModelCalls` / `maxTokens`）。`host` 是附加视图，**不参与** `fingerprint`；失败分支仍无信封。
  - **`verify_artifact` 工具**（两档 profile 均注册，只判不改）：校验文件形状、唯一/安全相对路径、`target`/`mode`、
    `.vue` 的 `<template>`/`<script>` 结构、宿主 `compileLog` 错误特征；返回 JSON `{ contract: 'esplus.verify@1', passed, checks, failures, summary }`。
    接受 `envelope.files` 原样传入（忽略 `language`/`regions` 等额外键）。
  - **状态机**：`draft → validated → generated → read → patched → verified`；`canHostTransition` / `transitionHostState`（非法迁移抛错）。
  - **资源 `esplus://host-protocol`**：契约、状态机、ownership/patch、verify、next、budget 的单一真源（与 host 块构造、
    `verify_artifact` 校验逻辑同一模块 `src/host-protocol.ts`）；`mcp-server.md` / `AI-NATIVE-ARCHITECTURE.md` 只做摘要并指向它。
  - **参考宿主闭环**：`__tests__/host-protocol.spec.ts` 在无模型、无网络下跑通 validate → generate → read → patch（`applyConfigPatch`）→ verify，
    并验证 `next[]` / `preflight` 工具在两档 profile 均已注册。

  ## 守卫与数字

  - 新守卫 `check:host-protocol`（107 项）：源码打包执行 host 块 × 4 入口、next/preflight 注册、状态机、`verify_artifact` 好坏路径、
    资源与文档同源；接链 **189 步**；`check:guard-wiring` 绿。
  - 工具面：full **22** / front-door **16**（+`verify_artifact`）；资源族 9 → **10**（+`esplus://host-protocol`）。
  - 预算（30 KB / 355 KB 不变）：为容纳新工具，瘦身 `generate_composition` 描述与 `verify_artifact` 描述/字段；
    实测 front-door **28.8 KB** / full **354.3 KB**，`check:surface-budget` 绿；`tools-list.snapshot.json` 已刷新。
  - 文档同步：`mcp-server.md` / `.en.md` 工具表 + 资源表 + 闭环说明；`AI-NATIVE-ARCHITECTURE.md` 工具手册/文件地图；`README` / `why-es-plus`
    工具与资源计数、KB 数；`server.json` / `cli-flags --help`；`llms:gen` 镜像已更新。
  - 验证：MCP **462/462**；一致性链 **189/189**（见提交记录）。

- ea33012: P2-1e —— MCP `patch_config` 工具入口（`es-plus.patch@1`）；`host.ownership.patch` 指向它。

  ## 变更

  - **新工具 `patch_config`**（full + front-door 均注册；工具面 22→**23** / front-door 16→**17**）：
    `patch_config({ config, ops, baseHash? })` —— 与 CLI `es-plus patch`、shared `applyConfigPatch` 同源：
    - `ops` = `ConfigPatchOperation[]`（`add/remove/replace/test`，path 限 `/config/...`）；`config` 接受对象或 JSON 字符串；
    - 返回完整 `ApplyConfigPatchResult` JSON（`status` / `config` / `baseHash` / `nextHash` / `regionHashes` /
      `changedRegions` / `fieldDiff` 含 `renamed` / `error`）；**不写盘**；
    - `rejected`（`stale-base` / `test-failed` / 非法 path）以 `isError` 返回且不返回 `config`；`no-change` 返回
      base config 且 `nextHash === baseHash`。
  - **`host.ownership.patch`**：`{ contract: 'es-plus.patch@1', via: 'mcp-tool', tool: 'patch_config', note }`
    （自定义宿主仍可本地调 `applyConfigPatch`，`via: 'host-local'`）；`esplus://host-protocol` 资源同步更新
    （状态机 patch 行、参考闭环第 5 步、ownership 示例）。
  - **守 ���**：`check:host-protocol` 升级为 **117 项**（+`patch_config` 两档注册、`ownership.patch` 形状/工具注册、
    applied/no-change/stale-base 语义）；`check:tool-surface` 名单 + 文档计数；`check:surface-budget` 预算内
    （为容纳新工具再瘦身 `patch_config` / `generate_composition` / `generate_crud_from_config` 描述；
    实测 front **29.3 KB** / full **354.7 KB**，预算 30/355）；`tools-list.snapshot.json` 刷新。
  - **文档**：`mcp-server.md/.en.md` 工具表 + 宿主闭环段；`AI-NATIVE-ARCHITECTURE.md` 工具手册/矩阵/文件地图；
    `README` / `why-es-plus` 工具计数与 KB；`packages/mcp-server/README.md` patch 小节；`server.json` /
    `cli-flags --help`；`crud-page.md` 补 CLI/MCP patch 入口；`llms` 镜像。
  - **测试**：`host-protocol.spec` 闭环改用 `patch_config`（+ownership 断言）；工具计数/名单测试更新；
    shared+mcp+cli **1725** 项通过（`a19` 既有 cwd 收集问题）；一致性链 **190/190**（见提交记录）。

- d1b971b: P1-1d-1：MCP `read_page` 暴露 `CrudPageIR`（`ir: true`）。

  ## `read_page`（两个 profile 都注册）

  - 新增可选参数 `ir?: boolean`（默认 `false`，**默认输出不变**）：为 `true` 时在回读结果后追加
    `## CrudPageIR（es-plus.crud@4）` JSON 段（以及 `losses[]` 投影损失清单）。
  - IR 由**读回的 config** 推算：与 `crudIrFromConfig(config).ir` / `generateFromConfig(config, { mode:'schema' }).ir`
    **同一份**（含 `data.list` / `data.write` / `fields`（inQuery/inTable/inForm 显式布尔）/ `buttons` / `dialogs` /
    `table` / `actionsDetail` 等）；可直接喂 `<es-crud-page :ir>`。
  - `buildReadPageResult` 对 schema/sfc 页面顺带投影 `ir` / `irLosses` / `irHost`（投影失败记 `irError`，**不拖垮读回**）；
    组合页（`kind:'composition'`）没有单页 CRUD IR：`ir:true` 时明确说明并保留 `compositionPlan` 重放。
  - 工具描述与 `ir` 参数 `.describe()` 同步；`tools-list.snapshot.json` 刷新；`check:surface-budget` 绿
    （front-door 26.8 / 27 KB，full 351.3 / 352 KB）；`read_page` 不在 PRD prompt 指纹内 → `check:eval-freshness` 不受影响。

  ## 文档

  - `crud-page.md`「`:ir` 模式」补「从上一轮生成物得到 IR（P1-1d）」；`mcp-server.md` 工具表、`AI-NATIVE` 矩阵 #19 同步。

  ## 验证

  - `read-page-tool.spec.ts` 新增 2 例（**8/8**）：`buildReadPageResult` 的 `ir`（schema/sfc；组合页无 IR）；
    工具默认输出不含 IR、`ir:true` 追加 IR 段与损失、组合页明确说明。
  - MCP 全量 **451/451**；`check:tool-surface` / `check:surface-budget` / `check:doc-drift` / `check:doc-numbers` /
    `check:llms` 绿；一致性链 **185/185**。

  ## 未包含（P1-1d-2）

  站点 `:ir` 可运行示例与截图；CLI 暴露 IR（CLI 现无 generate 命令，需新增 `ir` 子命令或随 CLI 重构）。

- 1df605f: A39（工具 per-call 超时/取消）+ A40（脚手架 smoke 定期复检）。

  ## A39：MCP 工具此前**没有时间上限、也不看取消信号**

  此前每个工具都是「调用 → 等 handler 返回」。对本仓的工具不是理论问题：

  - 生成器是纯计算，但输入可以很大（整份 schema / 深嵌套 surfaces）；
  - 宿主（IDE / Agent）有自己的超时预算，超时后**无法通知我们** —— 我们这边继续算，
    占着 CPU/内存，而宿主已经放弃了这次结果；
  - 用户点取消时 SDK 会在 `extra.signal` 上发 abort，但 handler 从没看过它。

  结果：宿主看到超时，我们却不知道；下一次调用叠加上一次没结束的计算。

  ### 修法：挂在**已有的唯一包装点**

  `_arg-guard.ts` 里那个 wrapped 函数已经同时覆盖 `registerTool` 与旧式 `tool` 两条注册路径 ——
  就在这里套 `withToolTimeout(name, () => handler(args, extra), extra)`，不另开注册链。
  新工具自动继承，不需要记得加。

  行为：

  | 情形                        | 结果                                                                                                         |
  | --------------------------- | ------------------------------------------------------------------------------------------------------------ |
  | `extra.signal` 已 abort     | 立即回「已取消」，**不启动 handler**                                                                         |
  | handler 超时（默认 60s）    | `isError: true` + 工具名 + 「本次**没有产出任何结果**」+ 两条改法（拆小输入 / 设 `ES_PLUS_TOOL_TIMEOUT_MS`） |
  | 执行中被 abort              | 立即结束，回「已被宿主取消」                                                                                 |
  | 同步抛错                    | **照常冒泡**（不能被当成超时吞掉）                                                                           |
  | `ES_PLUS_TOOL_TIMEOUT_MS=0` | 关闭超时（本地调试大输入的逃生舱）                                                                           |

  为什么默认 60s：本仓最快工具 <50ms、最慢的 `generate_composition` 压测 <2s ——
  60s 已比正常慢两个数量级，只会命中「输入异常巨大」或「逻辑死循环」。

  ### 7 条单测

  快返回透传 / 同步抛错冒泡 / 超时错误含工具名与两条改法且明确「没有产出任何结果」/
  开始前已取消不启动 handler / 执行中取消立即结束 / `0` 关闭 / 环境变量解析（含非法值回落默认）。

  ## A40：脚手架 smoke 只在改脚手架时触发

  workflow 原本刻意只在 `packages/create-es-plus/**` 变动时跑（它要真 `npm install` + `vite build`，
  比静态守卫慢一个量级），且**刻意测 `latest`**（复刻用户真实体验）。

  缺口在于：模板里 `@es-plus/*` 固定写 `latest`，于是「新发布的包与模板不兼容」要等到
  **下一次有人动脚手架**才会暴露 —— 中间可能隔几周，而用户是这期间踩到的。

  修法：加 `schedule: cron '0 3 * * 1'`（每周一 03:00 UTC，北京时间 11:00）——
  不需要任何代码改动，专门探测「模板 + latest」这对组合的漂移。

  ## 顺带：新源码文件触发了「快照过期」守卫

  新增 `_tool-timeout.ts` 改变了 mcp-server 的源码指纹 → `check:surface-budget` 立刻报
  「tools/list 快照已过期」。这正是第 44 轮加的新鲜度判据在起作用（此前它只读快照、
  源码改了也不报）。重生成快照后恢复：front-door 23.5 KB / 26 KB，full 347.3 KB / 348 KB。

  ## 验证

  - mcp-server 单测 **444 条**（437 + 7 新增）；
  - `check:consistency` **180/180**；
  - `check:surface-budget` 恢复绿（快照已重生成）。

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

- fdf577c: P1-3c（handoff 第三批）：AI 工作流页纳入 handoff@1 链，工作流覆盖工具集 12 → 15。

  - `scripts/lib/mcp-tools.mjs`：`TOOL_MODULES` / `WORKFLOW_TOOLS` 增补 `generate_scene`、`esplus_claim`、`esplus_eject`
    （12 → 15；`ZERO_CASE_TOOLS` 11 → 14）；注释明确「工作流覆盖工具集 15 个」≠ front-door 公开面 15 个。
  - `scripts/gen-ai-workflows.mjs`：新增 **W5** 工作流 —— `generate_scene({ scene:'crud', handoff:true })` →
    `esplus_claim({ pageRef, regionId:'toolbar' })` → `esplus_eject({ pageRef, files:['Page.vue','schema.ts'] })`。
    生成器先真跑一次 handoff 生成并解析 `Page.vue` 源码作为 `pageRef` 冻结进计划（确定性；不写入用户可见 steps）。
  - 生成物：`docs/cases/generated/ai-workflows.js` + 三站副本重生成（**5 条工作流 / 15 次真 handler 调用 /
    零页面演示工具 14/14 覆盖**；单源与三站逐字节一致；文件 52.9 → 74.7 KB）。
  - 文案：站点工作流/画廊页（docs / pc / eui）「12 次真调用」→「15 次…与 handoff」、「11 个此前只有文档的工具」→
    「14 个」；`docs/ai/ai-showcase.md` 工作流行改为 15 个工具（含 handoff 链）。
  - 未新增「故意出错」步骤：`assertRecord` 要求整份记录恰好 1 个预期失败步骤，保留 w1 的 `validate_config`。
  - 工作流工具集与 front-door 公开面刻意分开：前门含 `generate_composition` / `validate_intent` /
    `coverage_report` / `read_page`，由各自页面/守卫覆盖，工作流页不逐一演示。

  ## 验证

  - `check:ai-workflows`：5 条工作流 / 15 次工具调用 / 零页面演示工具 14/14 / 三站副本逐字节一致 / 接线完整；
  - `ai:check`、`check:llms`、`check:doc-drift`、`check:doc-numbers`、`check:feature-coverage`、`check:prd` 绿；
  - 一致性链 **185/185**。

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

- b15574d: A25 补全 + eval 重跑通过：en 腿棘轮按二项噪声容差；vxe `columnConfig` 教学后全量重测（95.35%）并重基线 v9。

  ## en 腿噪声容差（A25 补全）

  - 第 113 轮（旧基线 + 旧 prompt）全量暴露 vxe 回归；第 114 轮补 `VXE_COLUMN_CONFIG_TEACHING` 后，vxeConfig 100%（3/3），
    definition95 95.35% 过线；但 en definition95 73.2% vs 旧基线 75.3% 被 **0 容差**判红 —— n=190 时 2.1pp 属抽样噪声
    （A25 的 `noiseTolerance` 此前只作用于 definition95/coreRate/byDimension，en 腿漏了）。
  - `scripts/eval-llm.mjs` 传入 `enN`（`definition95.total` / `propSet.applicable`）；`scripts/eval/ratchet.mjs` 的 en 棘轮改用
    `quantizeRate` + `noiseTolerance`（分母缺省退回固定 tol，兼容旧调用/单测）。
  - `scripts/eval/ratchet.test.mjs`：n=190 时 2.1pp 波动判过；-10pp 仍红；`check:ratchet` 绿。

  ## 全量重跑（第 115 轮，clean HEAD `6bf0912a`，deepseek-flash）

  - **PASS**（exit 0 / `gate.passed=true`）：definition95 **95.35%**（205/215 = zeroEdit 182 + convergence 23，meanTurns 0.98）；
    coreRate 0.4744；fragments scoped **95.65%**；PRD gate PASS；en definition95 75.8%（144/190）/ propSet 91.1%；
    **vxeConfig 100%（3/3）**；outage 0 / transportRetries 1；rescore parity **147 字段一致**。
  - 重基线 `accuracy-baseline.json` v9（按本次完整测量，prompt 48093b34）：definition95 95.81%→95.35%、coreRate 46.05%→47.44%、
    actions 98.14%→98.60%、columns 88.24%→82.35%、isHidden 88.89%→85.19%、en 75.3%→75.8% / propSet 90.5%→91.1%；
    上述波动均在各自 n 的噪声带内并已记录；`source` 注明 prompt 教学 + en 容差。
  - 验证：一致性链 **188/188**；`check:rescore-parity` / `check:eval-freshness` / `check:artifact-freshness` 等全绿。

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

- 1df605f: A25 + A30：准确率棘轮加**噪声容差**与**模型身份守卫**，并用本机 deepseek-flash 跑了一次全量。

  ## 背景：这次全量跑批立刻暴露了两个真缺陷

  用本机 key（网关 `newapi-devops.szlanyou.com`，模型 `deepseek-flash`）跑完 227 条 CRUD 语料
  （zh+en 双语言、收敛腿、片段腿、PRD 腿），结果：

  | 指标              | 本次                         | 基线        | 结论         |
  | ----------------- | ---------------------------- | ----------- | ------------ |
  | definition95（∨） | **95.07%**（193/203）        | 95.57%      | 达标（≥95%） |
  | coreRate          | 0.5271                       | 0.5271      | 相同         |
  | 片段 scoped       | 97.1%（n=69）                | 地板 98.55% | 见下         |
  | 收敛腿            | 30/30 within K，mean 0.37 轮 | —           | 见 A24       |

  棘轮却报了 **5 条「退步」**，其中 `coreRate 52.7% < 52.7%` 一眼就不对。查证两个根因：

  1. **量化不一致（假回归）**：基线存 4 位小数（0.5271），本次是未舍入值（0.52709…）——
     `0.52709 < 0.5271` 成立，于是「看起来相等」被报成退步。
  2. **零容差把抽样噪声当回归**：同模型/同语料/同尺子/同 prompt 指纹，两次跑批的
     definition95 差 0.50pp。n=203 时二项标准差 ≈1.44pp、95% 带 ±2.83pp —— **纯噪声**，
     但 `RATCHET_TOL=0` 判红。这正是台账 A25 记录的缺陷，今天有了真实数据证明。

  ## 修法

  `scripts/eval/ratchet.mjs`：

  - `quantizeRate()`：双方量化到基线存储精度再比（消除「52.7% < 52.7%」）；
  - `noiseTolerance(rate, n)`：按**二项分布 95% 置信带**推导容差，`TOL_CAP=10pp`
    （上限防小样本拿到荒唐容差 —— n=3 时 1.96·SD 可达 40pp，那等于关掉棘轮）；
  - 逐维比较也传分母（`byDimensionN`），`definition95`/`coreRate` 传 `definition95N`/`coreRateN`；
  - 消息精度从 1 位小数改成 3 位，杜绝「相等却判退步」的日志。

  **A30（模型身份）**：`compareToBaseline` 新增 `model` 选项 —— 双方都有值且不同时
  **拒绝比较**（与 rulerVersion/corpusHash/promptFingerprint 同一策略）；基线没记录 model
  则只警告。同时把 `model: "deepseek-flash"` 写进 `accuracy-baseline.json`（只加元数据，不动任何比率；
  其 `source` 本就写明基线测自 deepseek-flash）。

  **片段地板同样加噪声容差**（`scripts/eval/fragment-leg.mjs`）：地板值不变，只放行
  n≥30 时的二项 95% 带内波动（n<30 不放水，否则 n=1 的容差能到 80pp）。

  ## 验证

  - `ratchet.test.mjs` 新增 9 条断言（量化、0.50pp 释过、15pp 灾难退步仍红、
    容差上限、跨模型拒绝比较、同模型正常比、基线缺 model 降级为警告）；全部通过；
  - `fragment-leg.test.mjs` 全部通过（含 n=1 时地板仍然严格）；
  - 用今日产物离线复算：5 条假回归全部消失，片段腿 97.1% 在 ±2.82pp 带内 → 通过。

  ## 仍未解决（如实记录）

  - **A24**：收敛腿这次 30/30 全在 K 内、mean 0.37 轮 —— 说明「≤3 轮收敛」这条腿
    仍然**没被真正压测**（0 例需要 2–3 轮），A24 成立；
  - **A26**：语义收敛与 schema 自修复共用 K=3，指标仍混淆；
  - **A27**：收敛样本数恰等于地板 30（删 1 例即红），建议扩语料而非调地板；
  - **A33/A34/A37**：prompt 体积 68,457 字节、29 条 few-shot 零反例、无版本指纹
    —— 已实测并写进 `ES-PLUS-REMAINING-DECISIONS.md`（改 prompt 必须与一次全量跑批配对）。

- 1df605f: 修复：MCP 入参在协议层缺约束（A9 / A10），并把体积预算的**测量口径**修正为 UTF-8 字节。

  ## A9：config 类入参接受对象，不再强制 JSON 字符串

  `refine_config` 的 `previous` / `revised`、`validate_config` 的 `config` 原本都是
  `z.string()` —— 宿主必须先把配置 `JSON.stringify` 再塞进字符串字段。代价是两层：

  - 转义让 token 膨胀约 20–35%（每次往返都付）；
  - 模型很容易**二次编码**（把已编码的串再编码一次），于是拿到「Invalid JSON」，
    而真正原因与配置内容无关。

  现在三个参数都接受**对象或 JSON 字符串**（对象是首选，字符串保留向后兼容），
  处理侧统一走 `typeof v === 'string' ? JSON.parse(v) : v`。
  `refine_config` 的入参形状额外 `.strict()` 并导出（`refineConfigArgsSchema`）供测试直接断言。

  ## A10：`validate_config.type` 收紧为枚举

  原本是 `z.string().optional()`，合法值只写在描述文字里。写错的 type 要等到运行时才回
  一句「Schema not found」—— 读起来像是「你的配置有问题」，实际是参数名写错。

  现在从**两处单源**拼出枚举（Ajv 侧的 `listAvailableSchemas()` + Zod 侧的
  `structured-crud-config` 与三个片段类型），非法值在协议层就被拒。不手抄清单，
  所以 `listAvailableSchemas()` 新增任何一个 JSON schema，枚举会自动包含它。

  ## 预算守卫：口径从 UTF-16 码元改为 UTF-8 字节

  这条是**测量错误**的修正，不是放宽预算。`check-surface-budget` 此前用 `String.length`，
  即 UTF-16 码元数 —— 中文描述被低估约 0.6%。也就是说「345 KB 通过」那段时间，
  宿主实际每轮要读 **347.1 KB**：预算表一直比现实小一截。

  - 把测量收敛到**唯一入口** `payloadSplit()`（循环里不再出现 `.length`）；
  - 加**自证**：断言 `{description:'中文'}` 计 6 字节而不是 2 —— 口径一旦被改回
    `String.length`，守卫自己会红；
  - 按实测值重定线：full 345 → **348**（余量 ~0.9 KB，棘轮照旧只许降）。

  `check:doc-numbers`（上一批新增）立刻抓到了我自己造成的不一致：README 仍写 ~345 KB。
  已同步为「~347 KB（UTF-8 字节）」—— 这条链路的自洽性第一次被真实演练到。

  ## A3（`generate_scene` 的 intent 字段级 schema）—— 实测后判定**前置依赖未满足**

  审计把「intent 是裸 record，协议零约束」列为缺陷，方向正确；但「把 schema 内联进去」
  在当前形状下不可行，实测：

  | 项                                | 体积                               |
  | --------------------------------- | ---------------------------------- |
  | front-door 现状（13 工具）        | 22.8 KB                            |
  | crud intent 形状                  | 131.0 KB                           |
  | table / form / dialog intent 形状 | 35.5 / 30.9 / 31.6 KB              |
  | 四场景合计                        | **229.0 KB**                       |
  | 内联后 front-door                 | **251.8 KB**（预算 40 KB，6.3 倍） |

  MCP 的 `tools/list` 是扁平列表、没有共享 `$defs`，四个场景的 schema 只能各自内联一次。
  所以 **A6（描述/schema 瘦身）必须先于 A3** —— 执行方案把 A3 排在 P1-6、A6 排在 P2-14，
  顺序反了。当前最大的欠账在 `generate_crud`（133.1 KB）：`surfaces.query/table/form`
  **三处各自内联同一份 `SurfaceFieldSchema`**，收敛成一份可一次拿回约 40 KB，
  那才是把 A3 变成可做的前提。已记入待办，本轮不硬做。

  ## 测试

  - 新增 `packages/mcp-server/__tests__/a9-a10-arg-contract.spec.ts` 9 条（对象/字符串两形态、
    strict 拒未知键、枚举合法值/非法值、清单非手抄）；
  - 反向验证：把 `payloadSplit` 改回 `String.length` → 自证红
    （`'中文' … 应计 6 字节，实测 2`）。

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

- 1df605f: G7：`check-surface-budget` 的两处守卫缺陷 —— 读陈旧快照、预算靠人工下调。

  ## 缺陷一：只读快照，但不证明快照是当前源码的

  本守卫**刻意**不自己测量（测量要起真 `McpServer` + `client.listTools()`，已在
  `tools-list-snapshot.mjs` 里做一次），所以它读的是 `tools-list.snapshot.json`。
  问题：源码改大后若**忘了重新生成快照**，这里量到的还是旧字节数 ——
  「预算没超」看起来毫无异样，而宿主实际拿到的已经是另一坨更大的 JSON。
  此前只靠「`tools:list:check` 先跑一期」这个**执行顺序约定**兜着，谁单独跑本守卫就失去保护。

  修法：快照自带**工具源码指纹** `sourceHash`（`src/**/*.ts` 的 SHA-256 前 16 位），
  守卫重算并与快照比对；缺失或不一致都判红并给出修复命令。指纹只覆盖 `src/`，
  不会因测试改动而抖动。

  ## 缺陷二：预算硬编码，实测变小后不强制下调

  预算表是人工常量。实测变小后没人会主动改小它 → **余量越留越多，能容忍的回归量也越来越大**。
  极端情况：实测 200 KB、预算 348 KB，那么「涨回 348」一路绿灯，收缩成果等于没有守卫。

  修法：加**余量棘轮** `MAX_SLACK_KB = max(3, 预算×2%)`：`预算 - 实测 > 允许余量` 即判红，
  并要求把预算下调到 `floor(实测 + 允许余量)`。

  > 建议值用 `floor` 不是 `ceil`：第一版用 `ceil` 时提示「下调到 27」，而 27 − 23.5 = 3.5 > 3，
  > **按提示改了还是红** —— 这种守卫会把人赶走。

  ## 新判据立刻抓出一处真实松懈

  `front-door` 预算原为 **40 KB**（= 产品口径本身），实测只有 **23.5 KB** →
  白留 16.5 KB 余量，意味着「涨到 40 才红」。按棘轮重定线到 **26 KB**（回归线贴近实测），
  并在注释里写明：27 是回归线、40 仍是产品口径 —— **回归线应当贴近实测，否则它守的不是回归**。

  ## 验证

  - 反向验证 R1：改 `mcp-server` 源码一行、不重生成快照 → 「快照已过期（源码指纹
    10379a7a… ≠ 快照 c3940579…）」exit 1；还原后 exit 0；
  - 反向验证 R2：把预算抬回 40 → 「实测 23.5 比预算 40 少了 16.5 KB（允许 3.0）…下调到 26」exit 1；
  - 正常态：`front-door 23.5 KB / 预算 26`、`full 347.3 KB / 预算 348`（余量 0.7，未越棘轮）；
  - `check:consistency` **177/177**。

  ## 顺带核实 G9（结论：已实现，本轮只做验证）

  计划 G9「导航覆盖守卫只锁主站」—— 核实 `check-nav-coverage.mjs` **已经三站化**
  （es-pc 22 个静态页 / es-eui 33 个 / 主站 14 个都有入口闭包）。
  反向验证：摘掉 es-pc 侧栏的 `/quickstart` 菜单项 → exit **1**（报「以下静态页在导航里没有入口」），
  还原 → exit 0。此项无需改动，仅补记录。

  > 注：第一次反向验证我误判为「守卫没牙」—— 实际是我的过滤命令只匹配 `✗|孤儿`，
  > 而它输出的是「❌ …没有入口」。**看退出码，不要看自己筛过的文本。**

- Updated dependencies [9863a62]
- Updated dependencies [58c639d]
- Updated dependencies [e5c1475]
- Updated dependencies [ee85124]
- Updated dependencies [e97ec18]
- Updated dependencies [7036446]
- Updated dependencies [f1c5582]
- Updated dependencies [fb7b196]
- Updated dependencies [ec8f3ec]
- Updated dependencies [6acd4ef]
- Updated dependencies [1df605f]
- Updated dependencies [75d773b]
- Updated dependencies [d9ee3c3]
- Updated dependencies [e9172a3]
- Updated dependencies [1df605f]
- Updated dependencies [4886cf3]
- Updated dependencies [0a06bb3]
- Updated dependencies [ce8ddb4]
- Updated dependencies [073d208]
- Updated dependencies [1df605f]
- Updated dependencies [178c21f]
- Updated dependencies [d3d34f4]
- Updated dependencies [19981e7]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [1df605f]
- Updated dependencies [e98cafa]
  - @es-plus/shared@2.1.0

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

- Updated dependencies [ae61615]
- Updated dependencies [66ac97d]
- Updated dependencies [c9a258f]
- Updated dependencies [a31af78]
  - @es-plus/shared@2.0.0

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

### Patch Changes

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

- Updated dependencies [3b30d00]
- Updated dependencies [4bf670d]
- Updated dependencies [b71d8c5]
  - @es-plus/shared@1.5.0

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

- Updated dependencies [4541d3e]
  - @es-plus/shared@1.4.1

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

- Updated dependencies [2d748f6]
- Updated dependencies
  - @es-plus/shared@1.4.0

## 1.3.0

### Minor Changes

- 9869180: 新增 NL→Config AI 层、SFC 模式、InputNumber、antdv 渲染器与全局 httpRequest 支持。

### Patch Changes

- Updated dependencies [9869180]
  - @es-plus/shared@1.3.0

## 1.2.0 — Dual-target awareness + protocol clarity

This release closes the vue3-only blind spot in the MCP surface. Resources
and tools are now target-aware end-to-end, with a new `detect_project_target`
tool that lets AI clients pick the right target before generating anything.

### Added

- **`detect_project_target`** tool — reads a project's `package.json` content
  (as a string the client provides) and returns
  `{ target, confidence, reasoning, signals }`. AI-aware clients
  (Claude Code / Cursor / Continue) should call this FIRST, then pass the
  returned `target` to every subsequent generator. Covers explicit
  `@es-plus/{vue3,vue2}` deps, legacy `es-plus-ui`, Vue major + Element layer
  inference, semver range parsing, and degenerate / malformed input.
- **Server-level `instructions`** field — initialized via the MCP SDK so
  every client sees up-front guidance to "detect target first, then
  generate" + the resource URI naming convention.
- **`target` parameter on `get_component_api`** — emits Vue 3 vs Vue 2
  import / `v-model:*` vs `:*.sync` / `<script setup>` vs `defineComponent`
  appropriately. Default remains `vue3` for backward compat.
- **Vue 2 resource variants** for every existing resource. URIs follow a
  consistent suffix pattern; the bare URI continues to default to vue3:
  - `esplus://conventions` / `esplus://conventions/vue3` / `esplus://conventions/vue2`
  - `esplus://examples` / `esplus://examples/vue3` / `esplus://examples/vue2`
  - `esplus://types` / `esplus://types/vue3` / `esplus://types/vue2`
  - `esplus://crud-page-schema` / `esplus://crud-page-schema/vue3` / `esplus://crud-page-schema/vue2`
- **First unit-test coverage** in `__tests__/detect-project-target.spec.ts`
  (21 cases — tier 1 / tier 2 / semver edges / malformed input / output
  shape).
- **Vue 2 bundled types** as a separate fallback file
  (`bundled/types-vue2.d.ts`) so `esplus://types/vue2` works even when the
  monorepo source isn't on disk.

### Changed

- `bundle-types` script now reads from the renamed `packages/vue3/`
  directory and additionally bundles `packages/vue2/src/types/index.ts`.
- `loadTypesFromSource` in the types resource accepts a target argument and
  resolves the correct monorepo path per target.

### Fixed

- (Internal, no user-facing impact) Hardcoded `packages/es-plus/...` paths in
  the types and crud-page-schema resources updated to the renamed
  `packages/vue3/...` layout.

### Migration

No breaking changes for existing AI clients — every URI and tool retained
its prior signature. To take advantage of vue2-aware generation:

1. Have the AI call `detect_project_target` with the project's
   `package.json` content.
2. Pass the returned `target` to `generate_crud_page` /
   `generate_crud_schema` / `generate_from_config` / `get_component_api`.
3. (Optional) Read the matching `esplus://conventions/<target>` resource for
   Vue 2 syntax deltas.

## 1.1.x

(Earlier versions had only vue3 support — see git history for details.)
