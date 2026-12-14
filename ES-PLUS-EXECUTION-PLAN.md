# ES-Plus 落地执行方案（全量缺陷覆盖版）

> 依据：本仓库四路源码审计（组件 / AI 原生 / 三站点 / 守卫与 CI）+ 本地实跑（脚手架 install+build、5 个守卫、npm 发布与下载量核对）。
> 范围：本方案覆盖审计发现的 **全部 127 项缺陷**（组件 D1–D38、AI 原生 A1–A43、站点 S1–S29、守卫 G1–G17），每项都在 §8–§10 追溯矩阵里对应到一个工作包，工作包内写明验收口径。
> 时间单位：按 1 名核心维护者 + 1 名协作者估算；W = 周。

---

## 0. 执行原则

1. **先止血，后收敛，再重构。** 先修"用户第一次就撞上"和"对外读数不可信"的问题，再修三端结构。重构必须在测试网建好之后做。
2. **先建测试网，再动实现。** 每个组件缺陷先写一条会红的三端行为用例，再修代码。D13（三端镜像）这类结构问题必须等 WP-C1 的 parity 矩阵落地后才能开始。
3. **数字只能生成，不能手写。** 所有对外数字（README、站点、架构文档、徽章）一律从产物生成，并由守卫比对。手写数字一律视为缺陷。
4. **守卫只许变严。** 任何 `--update` 改基线必须走人工确认；"空集即绿"一律改成"扫描数低于下限即红"。
5. **每个 PR 带三样东西**：会红的用例（反向验证截图或日志）、changeset、文档同步。沿用 `CONTRIBUTING.md` 已有的变异验证纪律。
6. **破坏性变更走 minor + 迁移说明。** D1（操作列 prop）、D12（类型收窄）、A1（intent 收窄）、D13（antdv 重构）会改变公共契约，必须保留兼容别名至少一个 minor 周期。

## 1. 阶段总览

| 阶段 | 时间 | 目标 | 退出条件 |
|---|---|---|---|
| **阶段 0：止血** | W1–W2 | 修阻断级缺陷；新开发者第一次复制粘贴能跑通；对外读数与内部判定一致 | 6 个阻断项关闭；三站"首个 CRUD"路径实测 ≤3 次点击可跑通 |
| **阶段 1：测试网与守卫加固** | W3–W5 | 建三端行为 parity 矩阵；守卫去空转、去洗白、前移到 PR | parity 用例 ≥40 条进 PR；5 个空转守卫加下限；部署类检查前移 |
| **阶段 2：契约与 AI 协议收敛** | W5–W8 | 协议层字段级约束；单前门；文档数字全部生成；eval 口径修正 | tools/list 带字段级 schema；文档漂移守卫绿；徽章由 passed 驱动 |
| **阶段 3：组件结构重构** | W9–W16 | 请求管线/i18n 单源；antdv 适配器化；类型深化 | 三端镜像率 <20%；类型判别联合发布 |
| **阶段 4：站点与生态** | W6–W16 并行 | 三站信息架构统一、子站工具补齐、页面去重、学习路径成体系 | 三站功能对齐表全绿；docs 组件包上线 |
| **持续** | 每次发版 | 漂移巡检、兼容矩阵、指标看板 | 每版产出一份机器可读巡检报告 |

关键依赖：WP-C1（parity 矩阵）→ 阶段 3 全部；WP-G1（守卫加固）→ WP-A3（文档数字生成）；WP-S1（上手路径）不依赖任何结构重构，可第一天开工。

## 2. 阶段 0：止血（W1–W2）

### WP-0.1 修复 AI 契约与渲染器的操作列断链（D1，阻断）

- 动作（已定：渲染器同时接受 `operate` 与 `action`）：
  - core 新增 `OPERATION_COLUMN_PROPS = ['operate', 'action']` 与 `isOperationColumn(col)`，三端渲染器所有字面量 `prop === 'operate'` 判断（vue3 `component.vue:584,599,632`；antdv `:1068,1172-1178,1227,1554,1583`；vue2 对应位置）改为调用它；
  - `EsCrudPage` 的 `hasActionCol` 判据与派生列共用同一函数，派生列 prop 保持 `'operate'`，避免两种写法同时出现时生成两列；
  - AI 契约、MCP conventions、生成器保持不变，已生成代码无需修改；
  - 文档写明两种写法等价，推荐手写代码用 `operate`；
  - 单测覆盖：只有 `operate`、只有 `action`、两者都有（只渲染一列并给 DEV 告警）三种情况。
- 新增守卫 `check:operation-column`：`generate_scene` 产出 CRUD 页 → vite 构建 → Playwright 断言行按钮数量 > 0，三端各一条。
- 验收：守卫进 PR 必跑；故意把常量改回字面量时守卫变红。

### WP-0.2 让公开准确率读数与内部判定一致（A1/A2，阻断）

- 动作：徽章颜色改为由 `passed` 决定（`passed:false` 时最多黄色，并在 label 写明 failed guard 名称）；`guards.failures` / `guards.warnings` 写入 `last-accuracy.json`；en 腿 `definition95` / `propSet` 落盘。
- 动作：README 徽章下方加一行"当前 passed 状态"，由 `check:site-claims` 绑定。
- 验收：从产物文件就能读出"为什么没通过"；`check-site-claims` 新增断言：`passed:false` 时徽章不得为绿。

### WP-0.3 中继安全止血（A3，阻断）

- 动作：`infra/ai-relay` 增加短期签名 token（站点页面加载时从 `/token` 取，5 分钟有效，HMAC 签 Origin+时间戳）；缺 IP 头时返回 429，不再进共享桶；每 IP 每日 token 上限。
- 动作：新增测试"伪造 Origin 的直连请求 → 403"和"缺 IP 头 → 429"。
- 验收：`npm run test:ai-relay` 新增用例全绿；线上 curl 伪造 Origin 返回 403。

### WP-0.4 新开发者首次路径修通（S1–S6，阻断/P1）

- 动作 1：`getting-started.md` 与 `installation.md` 的 `es-plus-ui/resolver` 全部改为 `@es-plus/vue3/resolver`；新增守卫：面向读者的文件里禁止出现已弃用包名的 import（扩展 `check-site-claims` 现有包名检查到 import 语句）。
- 动作 2：新增"零后端可运行 CRUD"标准示例：直接复用 `create-es-plus` 模板的 `demo.config.json` + 内存 `fetchList`（已实跑 install+build 通过），三站快速开始的第一个完整示例统一用它，`crud-page.md` 最小配置旁边放 mock 版本。
- 动作 3：快速开始页加一段固定结构："你在哪个渲染端（本站包名）→ 安装 → 注册 → 第一个可运行 CRUD → 接入真实接口 → 下一步"；主站首屏补"本站渲染端：Vue 3 + Element Plus"。
- 动作 4：es-pc `Guide` 的"下一步"加 EsCrudPage；es-pc `/quickstart` 加入侧栏；es-eui 顶栏"开始使用"直达 `/guide/quickstart`。
- 动作 5：子站 `/ai-tools` 代码块改用共享 `code-block.js`（加复制按钮）。
- 验收：三站各自从首页点击 ≤3 次到达一个可复制即运行的 CRUD 示例；脚手架 `npm create es-plus@latest` 三端 install+build 绿（vue3 已实测通过）。

### WP-0.5 文档承诺与实现不符的立即更正（D2 文档部分、D3 文档部分、D15、D16、S7）

- 动作（已定：从文档删除）：从三端 README、站点组件 API 表、`component-doc.data.ts`、MCP `get-component-api` 资源中删除 EsForm `confirm`/`reset` 事件；在文档里写明替代写法：查询/重置用 `configBtn` 的 `triggerEvent`，自定义动作用按钮 `click(model, formRef)`；`check:readme` 增加断言：文档列出的 EsForm 事件必须与源码 `defineEmits` 一致（当前应为空）；新增守卫：面向读者的文件里 `<es-form` 标签上不得出现 `@confirm`/`@reset`。按 2026-12-11 grep 结果，需清理的位置：
  - `packages/vue3/README.md:368-369`（Events 表两行）；
  - `es-plus-docs/src/docs/getting-started.md:74`、`getting-started.en.md:49`、`vue2.md:165`，以及 `public/md/guide/` 下对应镜像（由 `gen-llms` 重新生成，不手改）；
  - `es-plus-docs/src/views/Playground.vue:53-54`（改为读表单 model 或用按钮 `click`）；
  - `test-project/src/App.vue:16`；
  - `es-plus-docs/src/views/AiCrud.vue:71` 需先确认绑定对象是否为 EsForm，是则一并修改；
  - 不需要改：`usage.md:382` 已写明“不派发 confirm/reset”，保留；`shared/src/scene/composition.ts` 与 `e2e-runtime/vue2/FragmentsApp.vue` 中的 `@reset` 是生成片段组件自己的事件；`es-crud-page.md` 的 `confirm` 是按钮确认文案属性；`es-error-boundary.md` 的 `reset` 是另一个组件的方法。删除 `initTabHeight` 文档并标 deprecated；formtype 数量统一为 16 并补全表格；多级表头示例改为 2 层或标注"3 层需 vxe 引擎"；README 的"200+ 行 → 30 行""136 → 81 行"改为生成值（151→90 / 115→27）。
- 验收：`check:readme` 扩展后覆盖这些项（见 WP-G1）。

### WP-0.6 eval 流水线可运行性（A4 部分）

- 动作：`eval-llm.mjs` 默认模型改为必须显式传入（未设 `ESPLUS_EVAL_MODEL` 时报错并说明）；修正 workflow 与脚本头注中"无 key 退出 0"的过期描述。
- 验收：无变量时夜间任务给出明确错误信息而不是请求不存在的模型。

**阶段 0 退出评审**：6 个阻断项（D1、A1、A2、A3、S1、S2）全部关闭，并更新 changelog 与 README。

## 3. 阶段 1：测试网与守卫加固（W3–W5）

### WP-C1 三端行为 parity 矩阵（D2、D3、D4、D6、D7、D11、D14、D21、D23、D27 的防回归基础）

- 动作：新建 `__tests__/e2e-runtime/parity/`，一份配置矩阵、三端各渲染一次，Playwright 断言 DOM 与交互结果一致。矩阵至少包括：
  - 16 种 formtype 各一条（含 Upload 可点击、ColorPicker、TreeSelect、Autocomplete 的模型值类型）；
  - 操作列按钮（`operate` / `action` 两种写法）；
  - 跨页选择：翻页回显、删除行后选择集、rowkey 运行期变更；
  - 数组路径 `a[0].b` 的校验报错；
  - 多级表头 3 层（默认引擎与 vxe 引擎）；
  - `spanMethod` 与 `mergeConfig`；
  - 表格内两个 EsForm、`<script setup>` ref 下的表单自动接线；
  - steps 分组下未渲染组的校验；
  - expose 方法签名（`validateField` 返回 Promise、`getFormRef` 存在）。
- 动作：补 vue3 / antdv `EsCrudPage` 的真浏览器整页用例（当前为零），以及 es-pc、es-eui 两站的冒烟用例（首页、快速开始、一个 CRUD 示例无白屏）。
- 动作：允许"已知差异"登记表（`parity-known-gaps.json`），每条带原因与关闭期限；矩阵对登记项输出 warning，其余差异一律红。
- 验收：≥40 条用例进 PR 必跑；初始登记表中的每条差异都在阶段 3 有对应工作项。

### WP-G1 守卫加固（G1–G12）

| 动作 | 覆盖缺陷 |
|---|---|
| 5 个"空集即绿"脚本（`check-pc-large-data-guard`、`check-demo-validate-promise`、`check-code-block`、`check-design-tokens`、`check-render-plan`）加扫描数下限，`catch { continue }` 改为计数并在超过阈值时红 | G1 |
| `--update` 改为 `--bless`：必须同时传入理由文本并写入基线文件的 `blessedBy/reason`，CI 中禁止 bless | G2 |
| 抽出 `scripts/lib/guard-kit.mjs`（`fail`/`walk`/`rel`/`stripComments`/扫描下限），新守卫必须使用；存量脚本分批迁移；删除零引用的 `nl-evidence.mjs` | G3 |
| 字符串存在性守卫统一先剥注释；`check-ai-gallery-host-guard`、`check-header-parity`、`check-analytics`、`check-page-meta`、`check-motion`、`check-llms`、`check-eui-column-prop` 改为解析结构或断言值 | G4 |
| `check-type-exports` 增加成员**类型**比对与字面量联合值比对（消除 27/132 跳过格） | G5 |
| `sync-*` 家族增加"被 import 消费"断言（防止副本存在但页面不用） | G6 |
| `check-surface-budget` 自己现场测量，不读快照；口径改为 UTF-8 字节；预算只许降 | G7 |
| `check-artifact-freshness` 对绑定站点声明的产物设置新鲜度上限（如 14 天），超期则站点声明自动降级为"历史读数"而非报绿 | G8 |
| `check-nav-coverage` 扩展到三站；新增"每个路由至少有一个导航入口或显式标注 unlisted" | G9 |
| 新增 `check-doc-numbers`：README、架构文档、站点里出现的数字必须登记来源产物（见 WP-A3） | G10 |
| `check:bundle-budget`、`check:prerender` 前移到 PR；`check:rescore-parity` 在有产物时进 PR；`check:site` 接入或删除 | G11 |
| husky pre-commit 增加 `lint-staged`（eslint + 变更包的 typecheck），不跑全量守卫 | G12 |

- 验收：每个改动的守卫附一次变异验证记录；`check:consistency` 总时长不增加超过 20%。

### WP-G2 贡献者门槛降低（G13–G15）

- 动作：`check:consistency --changed`：按改动路径只跑相关组；提供 `npm run setup:sites` 一键安装三站依赖；给 13 个分组写一页"组 → 守护什么 → 常见红的原因"说明，从 CONTRIBUTING 链接。
- 动作：组内顺序依赖（如 `tools:list:check` 必须先于 `check:surface-budget`）改为在 `guard-groups.mjs` 里声明 `after:` 并由 runner 校验。
- 验收：只改文档错字的 PR 本地验证时间 < 2 分钟。

## 4. 阶段 2：契约与 AI 协议收敛（W5–W8）

### WP-A1 协议层字段级约束（A5、A6、A7、A8、A9、A10）

- `generate_scene` 的 `intent` 改为按 `scene` 判别的联合（复用已有 `SCENE_INTENT_SCHEMAS`），让 `tools/list` 带出字段级 JSON Schema。若 MCP 客户端对 `oneOf` 支持差，退路是拆成 4 个薄工具 `generate_scene_crud/table/form/dialog`，共用同一发射器。
  - ⚠ **实测前置依赖（2026-12 修正）**：MCP 的 `tools/list` 是扁平列表、**没有共享 `$defs`**，四个场景的 schema 只能各自内联。实测 intent 内联需 +229 KB（crud 131.0 / table 35.5 / form 30.9 / dialog 31.6），front-door 会从 22.8 → **251.8 KB**（预算 40 KB，6.3 倍）。所以**本项必须排在下一项（`$ref` 共享 + 瘦身）之后**，顺序不能反过来 —— 否则要么突破预算，要么只能假装做了。
- `surfaces.query/table/form` 的 `SurfaceFieldSchema` 用 `$ref`/`$defs` 共享，消除三倍内联；目标 full 档 `tools/list` < 150 KB、front-door < 20 KB，预算留 ≥15% 余量。
  - 这是上一条的**前置条件**。当前 `generate_crud` 单工具 133.1 KB，收敛三倍内联可一次拿回约 40 KB。
  - ⛔ **实测该路径被上游 SDK 封死（2026-12）**：SDK 在 `tools/list` 时硬编码调用
    `z4mini.toJSONSchema(schema, { target, io })`（见 `@modelcontextprotocol/sdk/dist/cjs/server/zod-json-schema-compat.js`），
    而 Zod 4 只有传 `reused: 'ref'` 才产出 `$defs`/`$ref`；非 Zod 的 `inputSchema` 更会被
    `normalizeObjectSchema` 判为无效并退回空 schema。所以在**不改上游、不绕开 `McpServer`** 的前提下，
    去重做不到。已改为**登记制守卫** `check-schema-duplication`（债务可见 + 只许降）：
    实测重复内联 161.7 KB / 347.3 KB = **47%**。
    解锁路径二选一：① 等上游暴露 `reused`；② 自己实现 `tools/list`（不复用 `McpServer` 的转换）。
    在那之前 A3 保持**阻塞**。
- `generate_composition` 并入 scene registry（`scene:'composition'`），共用信封版本与错误格式。
- `generate_crud` 等兼容工具在 handler 内复用 `generate_scene` 的校验与可读错误。
- `validate_config` 的 `type` 改 `z.enum`；修复快照里 `Available: ,` 空枚举（快照改在真实构建产物上测量）。
  - ✅ 已完成（2026-12）。根因不是快照脚本，而是 **shared 的 schemas 目录定位在打包后失效 + `ensureSchemasLoaded()` 静默**：esbuild 把 shared 打进临时目录，`__dirname` 变了，`../schemas` 不存在就 `return`。已改为候选链 + `ESPLUS_SCHEMAS_DIR` 覆盖 + 目录缺失留诊断。**注意顺序：A7 是 A10（`type` 枚举）的前提** —— 空清单下枚举会漏掉默认值 `form-item`，宿主不传 `type` 会被协议层拒。
- `refine_config` 同时接受对象与 JSON 字符串。
- 验收：`check-scene-parity` 296/296 保持；新增"非法 intent 在协议层被拒并带字段路径"用例；预算守卫按新上限通过。

### WP-A2 校验与错误体验统一（A11、A12、A13、A14）

- Ajv 分支与 Zod 分支合并：JSON Schema 一律从 Zod 生成（`z.toJSONSchema`），`schemas/*.json` 变为产物；`validate_config` 只有一条判据。
- `StructuredCrudConfigSchema` 改为 strict（在 `collectUnknownKeys` 之外再加一层），所有调用点经一个 `parseConfig()` 入口。
- `generateFromConfig` 失败时返回与前门相同的结构化错误（路径、期望值、did-you-mean、修复建议）。
- 错误信息为高频错误追加"正确写法"最小 JSON 片段（按 issue code 维护一个小模板表）。
- 验收：同一份坏配置经 MCP、CLI、`generateFromConfig` 三条路径得到相同错误文本。

### WP-A3 生成产物质量与确定性（A15、A16、A17、A18）

- 出处块 `__esPlusSource.config` 用 `canonical()` 排序序列化；指纹只基于规范化内容；新增键序 fuzz 守卫。
- 生成代码中的 `row: any` / `params: any` 改为生成的行类型 `Row`（由字段列表派生 interface）。
- dialog 前门增加 `mode:'component'` 选项，产出不依赖 JSX 的 SFC；文档明确"哪种产物需要 `@vitejs/plugin-vue-jsx`"。
- 修正 `artifact.ts` 中"键序不影响结果"的描述范围。
- 验收：键序反转后 `fingerprint` 相等；生成产物 `vue-tsc --strict` 无 `any`。

### WP-A4 能力台账与对外口径校准（A19、A20、A21、A22、A23）

- `useDialogApi` 改为 A 档（dialog 场景产物即 useDialog）；`columnGroups` 的档位与 note 统一；`feature-coverage` 的 `note` 数量改为生成。
- 重算 A/B/C/D 分布，站点和 README 用同一组生成数字；AI 案例页按 `origin` 分组展示（AI 生成 / 配置生成 / 手写），并显示是否可重放。
- 把 `purchase-approval` 案例补存模型输出 config，使 AI 生成案例全部可重放。
- 在站点"AI 能做什么 / 不能做什么"页明确列出：图表、真实上传逻辑、权限判定、任意回调属于宿主代码；给出逃生舱（formatter / render / hasCustomRender）的使用示例。
- 评估新增通用逃生舱方案：`slots: { [name]: { component: 'MyComp', props } }` 声明式引用宿主组件（只引用，不内联代码），作为 C 档的结构化出口。
- 验收：A 档数字三站与 README 一致；案例页 100% 标明来源。

### WP-A5 评估口径修正（A24–A32）

- 收敛腿扩到 ≥60 例，其中 ≥15 例的首轮必然错、需要 2–3 轮；纠正文本改由第二位作者按用户口吻撰写且不看 gold；`turn0` 不计入收敛率，单独报告。
- 语义收敛与 schema 自修复分开命名（`semanticConvergeK`、`schemaRepairAttempts`）。
- 基线棘轮：`RATCHET_TOL` 设为每维样本数对应的 1 个样本宽度（或 1.5pp 取大者）；重基线只能由人工评审、且不得等于同一次观测值。
- `guards` 明细、en 腿关键率落盘（与 WP-0.2 合并实现）。
- `fewshot-derived.mjs`、架构文档中的条数、编号引用改为生成。
- 夜间 eval 报告中注明中继模型身份与是否与上次可比。
- 验收：`last-accuracy.json` 能完整重现 `passed`；收敛分桶中 2–3 轮样本 ≥15。

### WP-A6 提示词工程（A33–A37）

- system prompt 中与 schema `.describe()` 重复的段落改为从 schema 生成（一个真源），目标 ≤45 KB；保留每条规则对应的失败模式说明。
- 增加 5–8 条反例 few-shot（错误输出 → 错在哪 → 正确输出），优先覆盖 eval misses 里排名前列的错误类型（`last-accuracy-misses.json` 已有 50 条失败归因）。
- MCP `crud-page` prompt 改为 system 角色语义（MCP prompts 规范允许时），三端差异说明从 `shared/src/target.ts` 生成。
- prompt 指纹与体积进守卫。
- 验收：prompt 体积 ≤45 KB 且 definition95 不下降（同模型对比）。

### WP-A7 文档漂移清零（A38，16 处）

- 用 `check-doc-numbers`（WP-G1）把 AI 审计列出的 16 处不一致（few-shot 条数、语料规模、工具体积、front-door 工具数、门禁条件、`ai-tools.json` 前门名称、tier A 释义等）全部改为生成或删除。
- `docs/ai/ai-tools.json` 的推荐流程改为 `detect_project_target → generate_scene → validate_config → refine_config`。
- `AI-NATIVE-ARCHITECTURE.md` 中所有带日期的基线数字移到"历史"附录。
- 验收：`check-doc-numbers` 绿，且对 16 处逐一做反向验证。

### WP-A8 MCP / CLI / 脚手架工程项（A39–A43）

- 工具 handler 支持 `AbortSignal`（为未来可能的 I/O 工具预留）。
- 脚手架 smoke 改为：任一 `@es-plus/*` 发版后触发，并每周定时跑；模板依赖改为固定到当前发布版本范围而非 `latest`。
- `create-es-plus` 增加单测（参数解析、`.mcp.json` 写入、非空目录保护）。
- 清理 `packages/mcp-server/coverage/` 陈旧产物；mcp-server、shared、cli 设覆盖率阈值。
- 验收：脚手架矩阵每周绿；覆盖率门禁生效。

## 5. 阶段 3：组件结构重构（W9–W16，依赖 WP-C1）

### WP-C2 组件缺陷逐项修复（先于大重构，W9–W11）

| 缺陷 | 修复动作 |
|---|---|
| D2 Upload 无默认触发器 | vue3/antdv 补默认"选择文件"按钮，与 vue2 一致 |
| D3 多级表头只有 2 层 | `column-item.vue` 改为递归组件 |
| D4 antdv 忽略 `spanMethod` | antdv 实现 `spanMethod` → `customCell` 的 rowSpan/colSpan 映射；做不到的参数给 DEV 告警 |
| D5 provide 摊出整份 setupState | 改为只读的窄接口 `{ refresh, query, getSelection, ... }` |
| D6 自动发现子 EsForm | 改为 EsForm 通过 inject 主动向表格注册（`registerForm`），多表单时显式 `formKey`；删除 `vnode.ctx.refs` 访问 |
| D7 跨页选择 | rowkey/cachePageSelection 改 getter；增加 `removeSelection(keys)`；数据刷新后剔除不存在的行；仅存 key + 精简行 |
| D11 数组路径校验 | vue3/vue2 用 `parsePathSegments` 转换 prop，与 antdv 一致 |
| D15 EsForm 事件 | 已定：不实现，文档删除（WP-0.5 完成）；此处只确认三端均无残留文档与示例里的 `@confirm`/`@reset` |
| D16 `initTabHeight` | 标 deprecated，下一个 major 删除 |
| D17 `findValueByKey` | 改为浅层优先、支持数组；README 写明匹配规则；提供 `configTableOut` 路径写法 `'data.page.total'` |
| D18 `watch deep` | 改为浅 watch + 版本号；vxe 编辑走事件 |
| D19 layout 键泄漏 | 增加 `FORM_INTERNAL_KEYS` 过滤 |
| D20 每次渲染重建闭包与 Map | `normalizeFormItem` 结果按 item 引用缓存；`formInputComponents` Map 提到模块级 |
| D21 steps 未渲染组不校验 | 未激活组用 `v-show` 保留字段，或提交前逐组校验 |
| D22 远端选项固定 1000 条 | `apiParams` 增加 `remote: { searchKey, debounce, pageSize }` |
| D23 vue2 缺 `getFormRef` | 补齐，并用 WP-C1 断言 expose 签名 |
| D24 z-index | `useDialog` 维护层级栈，支持 `zIndex` 选项 |
| D25 `vnode.ref.r` 内部结构 | 改用函数 ref 注册 |
| D26 `v-model:data-source` 遮蔽 | 增加 `dataSourceMode: 'remote' \| 'controlled'`，受控模式下以 prop 为准 |
| D27 antdv `dataIndex` | 改用 `parsePathSegments` |
| D28 `@ts-nocheck` | 拆分 vue3 表格组件并移除 |
| D30 `refsObject` 不注销 | 组件卸载时移除 |
| D31 全屏 `setTimeout` | 卸载时清理 |
| D32 `loadedApiProps` 只增不减 | 字段移除时同步删除 |
| D33 SvgIcon 三端不对称 | 统一 props，antdv 的图标模式作为可选扩展登记 |
| D34 降级 formtype | Autocomplete 改用真联想组件或在文档标注"选择型联想"；vue2 TreeSelect 用 el-tree + popover；antdv ColorPicker 引入 vue3-colorpicker 类组件或明确降级说明 |
| D35 默认列对齐/按钮色差异 | 三端默认值统一由 core 常量提供 |

- 验收：每项对应的 parity 用例由红转绿，并从 `parity-known-gaps.json` 删除。

### WP-C3 请求管线与 i18n 单源（D8、D9，W10–W12）

- core 请求漏斗统一键名（`tableData`），三端表格改为调用 core 的 `checkQueryFields/formatConfigOut/queryTableListMethod`，渲染器只保留响应式外壳。
- i18n：`reactions` 必填消息改用 locale 键；表格/分页/弹窗的 UI 库 locale 由 `app.use(ESPlus, { locale })` 注入 `ElConfigProvider` / `a-config-provider`，宿主已配置时尊重宿主；硬编码中文（自定义查询、重置刷新、选择文件等）全部入字典。
- 增加 `check-i18n-literals` 对三端运行时代码的中文字面量扫描（允许名单显式登记）。
- 验收：`locale:'en-US'` 下三端分页、空态、校验消息全部为英文（parity 用例断言）。

### WP-C4 SSR、a11y、性能（D10、D29，W12–W13）

- SSR：dialog 高度计算移到 `onMounted`；`useDialog` 在服务端调用时报明确错误；README 写明"支持 SSR 渲染 EsForm/EsTable，弹窗仅客户端"，加一条 Nuxt 冒烟测试。
- a11y：表头 `aria-sort`、表单错误 `aria-describedby`、弹窗焦点陷阱；接入 axe-core 到 Playwright。
- 性能：把 `scripts/bench-table.mjs` 接入断言（5K 行渲染、翻页、勾选的耗时上限），夜间跑。
- 验收：axe 无 serious 级问题；性能基线入库并有回归阈值。

### WP-C5 三端结构收敛（D13、D36，W12–W16）

- 第一步：把三端重复度最高的部分（`es-crud-page` 70–87%、`use-dialog` 85%、`use-table-resize` 85%、请求漏斗）下沉到 core 的"无渲染逻辑层"（headless composable，参数化 UI 组件映射）。
- 第二步：antdv 改为"映射层 + headless 层"：保留组件名/属性/事件映射（`EP_ATTR_MAP`、`column-adapter`），删除自研表格测量的重复部分，只保留 a-table 必需的滚动处理。
- 第三步：增加镜像率守卫（三端同名文件行重合率上限，逐步收紧）。
- 前置条件：WP-C1 ≥40 条用例全绿、WP-C3 完成。
- 验收：三端镜像率 <20%；parity 矩阵全绿；bundle 体积不增加。

### WP-C6 类型系统深化（D12、D37、D38，W13–W16）

- `FormItemOption` 改为按 `formtype` 判别的联合，`attrs` 按控件收窄（Element Plus / Element UI / AntDV 三套 attrs 类型映射）。
- `EsTable<Row>`、`TableColumn<Row>`、`FormItemOption<Model>` 泛型，`formatter`/`render` 的 `row` 推断为 `Row`。
- 核心接口只在 core 声明一次，渲染器用 `extends` 做端特化；mcp-server 的类型资源从 core 生成。
- 验收：`check-type-exports` 成员类型比对全绿；示例项目开启 `strict` 后零错误；旧写法有类型兼容层一个 minor。

## 6. 阶段 4：三站点与开发者学习路径（W6–W16 并行）

### WP-S1 三站统一的信息架构（S8–S12）

三站统一为同一棵导航树，只有"本站专属"节点不同：

1. **起步**：为什么用 ES-Plus（解决什么问题、什么时候不该用）→ 5 分钟上手（零后端 CRUD）→ 安装与渲染端选择 → 接入真实接口。
2. **核心概念**：一份配置的四张卡（表单项 / 列 / 表格选项 / 按钮）→ 查询-表格联动 → 弹窗 → 整页 CRUD。
3. **组件 API**：组件总览页（新增 `/components`）→ 各组件。
4. **场景配方**：远程下拉、跨页选择、权限、i18n、大数据、行内编辑、字段联动。
5. **AI 生成**：能做什么/不能做什么 → MCP 接入 → CLI → 在线生成器 → AI 证据页（5 个）。
6. **参考**：FAQ、对比、基准、迁移、更新日志、路线图。

- 动作：合并主站 `/quickstart` 与 `/guide/getting-started` 为一个入口；es-eui 的三个快速开始入口合并为一个，其余重定向。
- 动作：子站补齐 FAQ、对比、Vue 2 EOL、更新日志页（内容从主站 markdown 单源同步，渲染端相关段落用占位替换）。
- 动作：更新 `docs/internal/site-structure.md` 为与当前一致，并由 `check-nav-coverage` 断言。
- 验收：三站导航树结构 diff 仅限"本站专属"节点。

### WP-S2 子站工具能力补齐（S13–S20）

| 能力 | 动作 |
|---|---|
| 全文搜索（S13） | 抽出主站 `search-engine` 为共享模块，子站构建时生成索引（文档页 + 示例源码） |
| 代码高亮（S14） | 子站接入 highlight.js 的按需语言包 |
| Playground（S15） | Playground 增加 EsCrudPage 选项卡；子站嵌入主站 Playground 的 iframe 版本并传 `renderer` 参数，或接 StackBlitz 模板（脚手架模板已可用） |
| AI 生成器（S16） | 子站保留外链，但在页面内说明"生成的配置三端通用"，并把 `target` 预设为本站渲染端 |
| 预渲染 / llms.txt / md 镜像（S17、S18） | `gen-prerender`、`gen-llms` 参数化为三站；llms.txt 的站点页链接改为预渲染路径而非 `#/` |
| 深色模式（S19） | es-eui 维持 light-only 时，在页脚写明；否则接入 `docs-chrome.css` 深色变量 |
| i18n（S20） | 子站至少英文化快速开始与安装页 |

### WP-S3 站点页面去重（S21）

- 把三站重复的 8 个页面族（约 9,700 行：Home、Cases、FlagshipApproval、AiGenerated、NativeVsAi、AiGallery、QuickStart、NotFound）抽成框架无关的数据 + 每站一个薄模板；数据单源由 `sync-*` 分发。
- es-eui 由于 Vue 2 无法直接复用 Vue 3 组件，采用"数据单源 + 模板手写 + 结构守卫"。
- 验收：三站页面实现行数下降 ≥50%；结构守卫覆盖这 8 个页面。

### WP-S4 核心价值表达（S22–S26）

- 首页结构固定为四段：① 一句话解决什么问题（中后台 CRUD 的查询/表格/弹窗胶水代码）② 原生写法 vs ES-Plus 对照（现有 CodeDiff，口径脚注保留）③ 三端一致证据（主站可交互，子站静态）④ 两条路径：手写配置 / AI 生成。
- 每站首屏写明"本站渲染端 + 本站包名 + 一行安装命令"，并给出另外两端的切换链接，减少误装。
- 新增"适用 / 不适用"决策卡片到三站首页底部（从 `comparison.md` 单源同步）。
- 宣传数字全部绑定生成产物：76.5%、16 种控件、3 渲染器、准确率（含 passed 状态与测量模型）、A 档占比。
- 增加"上线检查清单"页：生产使用前要确认的事项（全局 `httpRequest`、`configTableOut`、权限函数、locale、SSR 限制、大数据开 `localPagination` 或 vxe/virtual）。这部分直接回应"无后顾之忧"。
- 验收：三站首屏文案与数字一致性由 `check-site-claims` 断言。

### WP-S5 开发者信任材料（S27–S29）

- 每个组件页增加"能力边界"小节：三端差异（来自 `parity-known-gaps.json` 自动生成）、降级实现、已知限制。
- 版本支持策略页：各包支持的 Vue / UI 库版本矩阵、弃用周期、兼容别名期限。
- 问题反馈路径：Issue 模板区分"三端不一致""文档错误""AI 生成错误"，并要求附配置 JSON。
- 验收：三端差异页与 parity 登记表一致。

## 7. 持续机制

| 机制 | 频率 | 内容 |
|---|---|---|
| 漂移巡检 | 每次发版 | 文档数字、tier 档位、徽章 passed 状态、孤儿路由、parity 已知差异数量，输出机器可读报告并附到 release |
| 兼容矩阵 | 每周 + 每次发版 | 脚手架三端 install+build；Vue / Element Plus / Element UI / AntDV 最低与最新版本组合 |
| 指标看板 | 每月 | npm 月下载（当前 305–573/包）、Issue 首响时间、首个 CRUD 跑通率（站点埋点：快速开始页 → 复制 → 示例页停留） |
| 守卫审计 | 每季度 | 统计每个守卫近期是否红过、是否仍有意义，合并或删除冗余守卫 |
| eval 复核 | 每季度 | 人工抽查 20 条 heldout 与 gold 的合理性，防止标尺与语料一起漂移 |

## 8. 缺陷追溯矩阵（组件 D1–D38）

| ID | 缺陷 | 级别 | 工作包 |
|---|---|---|---|
| D1 | AI 契约 `action` 与渲染器 `operate` 不匹配，行按钮不渲染 | 阻断 | WP-0.1 |
| D2 | Upload 在 vue3/antdv 无默认触发器 | 严重 | WP-0.5 / WP-C2 |
| D3 | 默认引擎多级表头只有 2 层 | 严重 | WP-0.5 / WP-C2 |
| D4 | antdv 静默忽略 `spanMethod` | 严重 | WP-C2 |
| D5 | 表格 provide 摊出整份 setupState | 严重 | WP-C2 |
| D6 | 表格靠 `vnode.ctx.refs` 发现子 EsForm | 严重 | WP-C2 |
| D7 | 跨页选择不回收、rowkey 快照 | 严重 | WP-C2 |
| D8 | 请求漏斗三份副本，core 版不可复用 | 严重 | WP-C3 |
| D9 | i18n：reactions 中文、UI 库 locale 硬编码 | 严重 | WP-C3 |
| D10 | EsDialog 渲染期读 `window`，SSR 报错 | 严重 | WP-C4 |
| D11 | 数组路径字段校验在 EP 两端失效 | 严重 | WP-C2 |
| D12 | 无 formtype 判别联合、无行类型泛型 | 严重 | WP-C6 |
| D13 | 三端 50–87% 镜像，antdv 是第二实现 | 严重 | WP-C5 |
| D14 | 表格-表单接线与操作列无集成测试 | 严重 | WP-C1 |
| D15 | README 写了不存在的 EsForm `confirm`/`reset` | 严重 | WP-0.5 / WP-C2 |
| D16 | `initTabHeight` 死 prop | 一般 | WP-0.5 / WP-C2 |
| D17 | `findValueByKey` 深层优先、限 3 层、不进数组 | 一般 | WP-C2 |
| D18 | `watch(tableData,{deep:true})` 全量深比较 | 一般 | WP-C2 |
| D19 | layout 编排键泄漏到 DOM | 一般 | WP-C2 |
| D20 | `isHidden` 新闭包、`formInputComponents` 每次重建 | 一般 | WP-C2 |
| D21 | steps 分组未渲染组不参与校验 | 一般 | WP-C1 / WP-C2 |
| D22 | 远端选项固定 1000 条、无远程搜索 | 一般 | WP-C2 |
| D23 | vue2 缺 `getFormRef`，`validateField` 签名不同 | 一般 | WP-C1 / WP-C2 |
| D24 | useDialog 无 z-index 管理 | 一般 | WP-C2 |
| D25 | `registerRef` 依赖 `vnode.ref.r` | 一般 | WP-C2 |
| D26 | `v-model:data-source` 被内部数据遮蔽 | 一般 | WP-C2 |
| D27 | antdv `dataIndex` 只按 `.` 切分 | 一般 | WP-C1 / WP-C2 |
| D28 | vue3 表格整文件 `@ts-nocheck` | 一般 | WP-C2 |
| D29 | a11y 只有基础层；无 SSR 声明 | 一般 | WP-C4 |
| D30 | `refsObject` 不注销 | 一般 | WP-C2 |
| D31 | 全屏 `setTimeout` 未清理 | 建议 | WP-C2 |
| D32 | `loadedApiProps` 只增不减 | 建议 | WP-C2 |
| D33 | SvgIcon 三端 props 不对称 | 建议 | WP-C2 |
| D34 | 4 种降级 formtype（Autocomplete/TreeSelect vue2/ColorPicker antdv/Upload） | 一般 | WP-C2 / WP-S5 |
| D35 | 默认列对齐、按钮色三端不一致 | 一般 | WP-C2 |
| D36 | 三端四套高度/滚动实现 | 一般 | WP-C5 |
| D37 | 5 个核心接口 3–5 份声明且已漂移 | 一般 | WP-C6 |
| D38 | `[key: string]: unknown` 让拼错键不报错 | 一般 | WP-C6 |

## 9. 缺陷追溯矩阵（AI 原生 A1–A43）

| ID | 缺陷 | 级别 | 工作包 |
|---|---|---|---|
| A1 | 徽章 95.6% 绿 vs 产物 `passed:false` | 阻断 | WP-0.2 |
| A2 | `guards.ok` 明细不落盘，无法复现失败原因 | 阻断 | WP-0.2 / WP-A5 |
| A3 | 中继 Origin 可伪造、限流共享桶 | 阻断 | WP-0.3 |
| A4 | 默认 eval 模型 id `claude-opus-5` 不存在；CI 注释与实际 `--require-key` 冲突 | 一般 | WP-0.6 |
| A5 | `generate_scene` intent 是裸 record，协议零约束 | 严重 | WP-A1 |
| A6 | full 档 344.5 KB 贴 345 KB 预算（余量 0.5 KB） | 严重 | WP-A1 |
| A7 | `generate_composition` 是第二独立入口 | 严重 | WP-A1 |
| A8 | 兼容工具 handler 无第二道校验，错误体验不一致 | 一般 | WP-A1 |
| A9 | 体积口径用 UTF-16 字符而非 UTF-8 字节 | 一般 | WP-G1 / WP-A1 |
| A10 | 快照在 esbuild 临时目录测量，导致空枚举 | 一般 | WP-A1 |
| A11 | 双校验器覆盖面不重合（Ajv 校验不了主产物） | 严重 | WP-A2 |
| A12 | 权威 schema 是 strip，安全性依赖单一层 | 一般 | WP-A2 |
| A13 | `generateFromConfig` 抛裸 Error，无 suggestions | 一般 | WP-A2 |
| A14 | 枚举错误只给值列表，无最小示例 | 建议 | WP-A2 |
| A15 | 键序变则指纹变（确定性口径过窄） | 严重 | WP-A3 |
| A16 | 文档称"键序不影响结果"，实现只对 config 成立 | 一般 | WP-A3 |
| A17 | 产物含 `row: any` / `params: any` | 一般 | WP-A3 |
| A18 | dialog 前门恒发需要 JSX 的 composable | 建议 | WP-A3 |
| A19 | `useDialogApi` 误记 D 档，A 档低估约 19pp | 严重 | WP-A4 |
| A20 | `columnGroups` 档位与 note 自相矛盾 | 一般 | WP-A4 |
| A21 | "AI 生成"展示案例仅 2/10，1 条不可重放 | 一般 | WP-A4 |
| A22 | `feature-coverage` 写 103 例，实际 110 | 建议 | WP-A4 |
| A23 | 无通用 raw-code 注入槽；图表/上传/权限不在 AI 面 | 严重 | WP-A4 |
| A24 | K=3 收敛腿未被压测（0 例 2–3 轮） | 严重 | WP-A5 |
| A25 | 重基线 = 同次观测值，`RATCHET_TOL=0` 零余量 | 严重 | WP-A5 |
| A26 | 语义收敛与 schema 自修复共用 K=3，指标混淆 | 一般 | WP-A5 |
| A27 | 收敛样本数恰等于地板 30，删 1 例即红（3.3pp/例） | 一般 | WP-A5 |
| A28 | few-shot 实际 29 条而文档写 22，编号引用错位 | 一般 | WP-A5 / WP-A7 |
| A29 | `accuracy-baseline.json` 的 `_comment` 含已作废读数 | 建议 | WP-A5 |
| A30 | 夜间 eval 模型身份与可比性未在报告中标明 | 一般 | WP-A5 |
| A31 | gold 循环性：最终裁决仍是同一人手写的 gold | 一般 | WP-A5 |
| A32 | 基线 `target` 维度 185 vs 90，>10% 漂移 | 一般 | WP-A5 |
| A33 | system prompt 72.9 KB，48% 与 describe 重复 | 严重 | WP-A6 |
| A34 | 29 条 few-shot 零反例 | 严重 | WP-A6 |
| A35 | MCP `crud-page` prompt 把 system 文本放 user 角色 | 严重 | WP-A6 |
| A36 | MCP 侧无 repair loop（架构红线，需写明边界） | 一般 | WP-A6 / WP-S4 |
| A37 | few-shot 无版本/指纹标注在 prompt 内 | 建议 | WP-A6 |
| A38 | 16 处文档/注释与源码数字不一致 | 严重 | WP-A7 |
| A39 | 工具无 per-call timeout / 取消 | 建议 | WP-A8 |
| A40 | 脚手架 smoke 仅在改脚手架时触发；模板指向 `latest` | 一般 | WP-A8 |
| A41 | `create-es-plus` 无单测 | 一般 | WP-A8 |
| A42 | 无覆盖率门禁，mcp-server 陈旧 lcov 引用已删文件 | 一般 | WP-A8 |
| A43 | `refine_config` 用 JSON 字符串收配置，token 膨胀 | 一般 | WP-A1 |

## 10. 缺陷追溯矩阵（站点 S1–S29、守卫 G1–G17）

| ID | 缺陷 | 级别 | 工作包 |
|---|---|---|---|
| S1 | 快速开始教已弃用的 `es-plus-ui/resolver`（线上可复现） | 阻断 | WP-0.4 |
| S2 | 无"复制即跑"的零后端 CRUD 示例 | 阻断 | WP-0.4 |
| S3 | "快速开始"只到单组件，整页 CRUD 在另一篇 | 严重 | WP-0.4 / WP-S1 |
| S4 | es-pc Guide 无 EsCrudPage 下一步 | 严重 | WP-0.4 |
| S5 | 主站首屏未写明本站渲染端与包名，三包名易误装 | 严重 | WP-0.4 / WP-S4 |
| S6 | 子站 `/ai-tools` 的 MCP 命令不可一键复制 | 一般 | WP-0.4 |
| S7 | README "200+→30 行""136→81 行"未纳管 | 一般 | WP-0.5 |
| S8 | 三站导航层级不一致（顶栏/侧栏模型不同） | 一般 | WP-S1 |
| S9 | 主站 `/quickstart` 与 `/guide/getting-started` 竞争；es-eui 三个快速开始入口 | 一般 | WP-S1 |
| S10 | es-pc `/quickstart` 孤儿路由；es-eui 旗舰案例无导航 | 一般 | WP-0.4 / WP-S1 |
| S11 | 子站 5 个 AI 证据页无导航入口 | 一般 | WP-S1 |
| S12 | `site-structure.md` 过期，会误导判断 | 一般 | WP-S1 |
| S13 | 子站搜索只搜标题 | 严重 | WP-S2 |
| S14 | 子站代码无语法高亮 | 一般 | WP-S2 |
| S15 | Playground 仅主站且无 EsCrudPage | 严重 | WP-S2 |
| S16 | AI 生成器仅主站；线上是否免 key 无法从仓库证明 | 严重 | WP-0.3 / WP-S2 |
| S17 | 子站无预渲染 | 一般 | WP-S2 |
| S18 | 子站无 llms.txt / md 镜像；主站 llms 站点页是 `#/` 链接 | 一般 | WP-S2 |
| S19 | es-eui 无深色模式 | 建议 | WP-S2 |
| S20 | 子站无 i18n | 一般 | WP-S2 |
| S21 | 三站 8 个页面族约 9,700 行重复 | 一般 | WP-S3 |
| S22 | 子站没有"什么时候不该用"的决策材料 | 一般 | WP-S4 |
| S23 | 子站缺 FAQ / 对比 / 基准 / 路线图 / EOL | 一般 | WP-S1 |
| S24 | 主站 H1 与子站 H1 口径不同（有意差异未写入规范） | 建议 | WP-S4 |
| S25 | 站点无版本切换与版本支持矩阵 | 一般 | WP-S5 |
| S26 | 组件 API 表三站手写 | 一般 | WP-S3 / WP-C6 |
| S27 | 移动端行为 e2e 只覆盖主站 | 一般 | WP-C1 |
| S28 | es-pc / es-eui 无 Playwright 覆盖 | 严重 | WP-C1 |
| S29 | 缺"上线检查清单"，用户无法确认生产风险 | 严重 | WP-S4 |
| G1 | 5 个守卫"扫描为空即绿" | 严重 | WP-G1 |
| G2 | `--update` 可把违规洗进基线 | 严重 | WP-G1 |
| G3 | 77 个脚本不用 `lib/`；`fail` 重复定义 67 次；`nl-evidence.mjs` 死代码 | 一般 | WP-G1 |
| G4 | 59 个守卫只做字符串存在性检查，部分不剥注释 | 严重 | WP-G1 |
| G5 | `check-type-exports` 不比成员类型，27/132 格跳过 | 严重 | WP-G1 |
| G6 | `sync-*` 只比字节，不证明被消费 | 一般 | WP-G1 |
| G7 | `check-surface-budget` 读陈旧快照、预算靠人工下调 | 一般 | WP-G1 |
| G8 | 产物新鲜度只警告不判红 | 一般 | WP-G1 |
| G9 | 导航覆盖守卫只锁主站 | 严重 | WP-G1 |
| G10 | 新写的数字声明无守卫 | 严重 | WP-G1 / WP-A7 |
| G11 | `bundle-budget`/`prerender` 只在合并后跑；`rescore-parity` 只在夜间；`check:site` 无人调用 | 严重 | WP-G1 |
| G12 | pre-commit 不跑 lint / typecheck | 一般 | WP-G1 |
| G13 | 贡献者本地验证闭环长，需装三站依赖 | 一般 | WP-G2 |
| G14 | 组内执行顺序是隐式契约 | 一般 | WP-G2 |
| G15 | 守卫术语密度高、说明分散 | 建议 | WP-G2 |
| G16 | `check:readme` 只覆盖 3 项 | 一般 | WP-G1 / WP-0.5 |
| G17 | `golden-compile` 60 分钟超时与部署门控耦合（超时→部署 skipped） | 一般 | WP-G1：按语料分片并行，部署门控只依赖必需 job |

## 11. 排期与人力

| 周 | 核心维护者 | 协作者 |
|---|---|---|
| W1 | WP-0.1、WP-0.2 | WP-0.4（文档与示例） |
| W2 | WP-0.3、WP-0.6 | WP-0.4、WP-0.5 |
| W3–W5 | WP-C1（parity 矩阵） | WP-G1、WP-G2 |
| W5–W8 | WP-A1、WP-A2、WP-A3 | WP-A4、WP-A5、WP-A7、WP-S1 |
| W8–W9 | WP-A6、WP-A8 | WP-S2 |
| W9–W11 | WP-C2 | WP-S2、WP-S4 |
| W10–W13 | WP-C3、WP-C4 | WP-S3、WP-S5 |
| W12–W16 | WP-C5、WP-C6 | WP-S3 收尾、文档迁移说明 |

版本节奏：W2 发 patch（阻断修复）；W8 发 minor（协议收敛、兼容别名）；W16 发 minor（结构重构、类型深化，旧类型兼容层保留到下一个 major）。

## 12. 风险与应对

| 风险 | 应对 |
|---|---|
| intent 判别联合让部分 MCP 客户端解析失败 | 先在 front-door 档灰度；准备"拆成 4 个薄工具"的备选 |
| antdv 重构引入回归 | 必须在 parity 矩阵全绿后开始；按文件逐步替换，每步可回滚 |
| 类型收窄破坏用户现有代码 | 旧宽类型作为 `LegacyFormItemOption` 保留一个 minor，并提供 codemod |
| eval 口径修正后读数下降 | 新旧尺子并行一次，对外同时公布并说明原因；徽章 label 标注尺子版本 |
| 守卫加严导致 PR 大面积变红 | 新断言先以 warning 上线一周，统计命中后再转为 error |
| 单人维护带宽不足 | 阶段 0 与阶段 1 优先；阶段 3 的 WP-C5 可推迟，不影响对外可信度 |

## 13. 成功指标

| 指标 | 当前 | 阶段 0 后 | W16 |
|---|---|---|---|
| 阻断级缺陷 | 6 | 0 | 0 |
| 新开发者首个 CRUD 可运行（点击数） | 3–4 次且需后端 | ≤3 次、零后端 | ≤2 次 |
| 三端行为 parity 用例 | 0（仅表格切片） | — | ≥40，全绿 |
| 三端镜像率 | 50–87% | — | <20% |
| 对外数字有生成来源的比例 | 部分 | README/徽章 100% | 全部文档 100% |
| full 档 tools/list | 344.5 KB | — | <150 KB |
| system prompt | 72.9 KB | — | ≤45 KB |
| 空转守卫 | 5 | — | 0 |
| 子站功能对齐（搜索/高亮/Playground/预渲染/llms） | 0/5 | — | 5/5 |
| npm 月下载 | 305–573 / 包 | 观测 | 观测（不作为工程目标） |








