---
title: '与其它方案对比'
route: '/guide/comparison'
canonical: 'https://main.esplus-ai.com/guide/comparison/'
source: 'es-plus-docs/src/docs/comparison.md'
type: 'guide'
---
# 与其它方案对比

选型问题从来不是「谁更强」，而是「谁的边界落在你的工程里」。这一页只对比结构差异、可验证的数字与诚实边界，不裁断谁更好；每个对比对象都写清「它在哪比我们强」，因为不写那一段的对比文章不值得读。

> **口径说明**：本页关于本项目的数字来自仓库内实测产物（`docs/brand/one-config-diff.json`、`docs/cases/cases-metrics.json`、`docs/tri-render/pairs.json`）、`__tests__/golden/last-accuracy.json` 与守卫/评测；外部项目只写公开定位与交付形态，不引用它们的版本号、性能数字或融资/星数（会过期，读者应以其官方文档为准）。外部定位核对日期：**2026-12-18**（本轮未重新联网复核；发布前请按官方文档复核 fast-crud 的多 UI 适配与 Avue 的 AI 开发能力等细节）。
>
> **状态口径**（单源：`docs/product/capability-map.json`，2026-12-21 更新）：37 项能力 = **verified 25 / partial 4 / roadmap 1 / not-supported 7**。partial / roadmap 的 5 项是：`crud-backend`（无真实后端联调 demo）、`composition-three-end`（Vue 2 / es-eui 不能直接运行）、`composition-ai`（已登记 `origin=config` 的组合案例，仍缺 `origin=ai` 冻结案例）、`migration-vue2`（迁移范围有限）、`perf-benchmark`（尚无渲染性能测量装置）。完整逐项边界见站内 `/capabilities`。

## 一张表看定位差异

| 方案 | 交付形态 | 与你的工程的耦合 | 覆盖范围 | 三端同一份配置 |
| --- | --- | --- | --- | --- |
| **ES-Plus** | 组件库 + 配置 schema（JSON）+ 生成/验证工具链 | 装进现有 Vue 工程，按需局部使用；也可由 AI 生成配置 | 整页 CRUD + 自由组合（多区块 / 受限布局：stack/grid/tabs + component/slot + `useComposition`） | 是（Element Plus / Element UI / Ant Design Vue；同配置/同 pageSchema 可运行、按端适配、视觉随组件库） |
| 原生手写 | 你自己的模板与事件处理 | 无 | 你写多少有多少 | 否 |
| Admin 模板 / 脚手架（vue-element-admin、vue-pure-admin、vben、soybean、Ant Design Pro 类） | 可克隆的后台工程模板 | 复制整个工程再改 | 后台外壳 + 路由/权限/布局 + 若干页示例 | 否 |
| 配置化 CRUD / 表单引擎（fast-crud、Avue、form-create、Formily 类） | 配置化 CRUD/表格/表单框架（fast-crud 等支持多 UI 适配） | 装进工程，框架耦合更深 | CRUD / 表格 / 表单（以单栈或适配器为主；Formily 表单更深） | 不是同一份契约（以官方为准；不与本仓的 Vue2/Vue3/AntDV 同 schema + 组合 + AI 验证闭环等同） |
| 低代码 / 整页 DSL / 内部工具平台（amis、Appsmith、ToolJet 类） | 整页 JSON DSL / 可视化搭建平台 | 渲染器或平台自成体系 | 整页低代码、任意页面/内部工具 | 否（自带组件/平台体系） |
| **AI 页面 / 前端生成器**（OpenUI、bolt.diy、onlook、screenshot-to-code、v0/Lovable 类） | 自然语言/截图 → UI 或全栈代码 | 新工程/独立生成，或人工搬进现有工程 | 任意 UI / 全栈原型 / 设计探索 | 否（输出自由代码，不是同一配置三端） |
| 通用 coding agent + 既有组件库（Claude Code / Cursor / Codex + Element Plus / AntDV） | 直接在现有工程写模板/组件代码 | 嵌入现有工程 | 任意页面 | 否（无本仓契约/三端/验证闭环；与 es-plus 互补） |
| 自研基建 | 自家表单/表格/生成平台 | 100% 自有 | 取决于投入 | 取决于投入 |

## 当前能力与诚实边界（先看这段，再看对比）

**已经成立的能力**：

- **两条主线**：整页 CRUD（`StructuredCrudConfig` / `surfaces` 意图 → `generate_scene({ scene: 'crud' })` / `generate_crud_from_config` → `Page.vue` + `CrudPageSchema` + `CrudPageIR` + `artifact@3`）与自由组合（`composition@4` + `useComposition`，`layout` = stack/grid/tabs，支持 component/slot/wires/guard）。站内 `/two-routes`、`/demos/crud`、`/demos/composition` 有真实运行示例与 e2e。
- **可验证交付契约**：`artifact@3`（SHA-256 / regionHashes / generator 契约）、`patch@1`（`$id` / `stale-base` / `fieldDiff`）、`host-protocol@1`、`verify_artifact`、`handoff@1`（**仅整页 CRUD**）、debug 三视图；`read_page` 回读出处；MCP 工具面 23 / 17 前门（已随 2.1.0 发布）。
- **三端（整页 CRUD）**：同一份配置 / 同一 `pageSchema` 在 Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI 可运行；行为/结构契约一致，wrapper/事件/组件按端适配，**视觉随组件库**。**组合页的三端边界见下**（es-eui 2.6 不能直接运行）。
- **工程证据**：187 个 `check:*`（`check:guard-wiring` 实查：一致性链 179 / workflow 5 / 登记例外 3；由 `check:guard-wiring` 与 `docs/internal/GUARDS-INDEX.md` 维护）、浏览器 e2e（两条主线、AI 画廊、子站）、eval 四口径与固定基线、三站同源文档。

**必须说清的边界**：

- **不是「三端只差一行 import / 界面一致 / 字节级相同」**：tri-render 实测中位差 AntDV 17 行 / Vue2 78 行；能力有硬差异（`virtual` 仅 Vue 3、`editConfig` 仅 vxe；AntDV / Vue2 无虚拟滚动）；Vue 2.6 组合走 C 映射已实测（见下条），P0 已修 @4 Page `components` 与 target 继承。
- **es-eui（Vue 2.6.14 + `@vue/composition-api` 1.7.2）as-is 不能原样运行组合页**：`compat.json` 实测 `not-runnable-as-is`；Vue 2 生成页是 Vue 2.7 形状的 Options API 页 + composition-api 片段（默认 TS）。**C 方案已落地并实测**：es-eui 保持 2.6，构建期 `vue$`→`@es-plus/vue2/vue26` + 生成时 `typescript:false`，`/demos/composition` 真实运行（withMapping verified，`subsites.spec.ts`）；2.7 原生同样需处理 TS。P0 已修 @4 Page 缺 `components`、target 继承、`useComposition.isRef`。能力地图 `composition-three-end` 保持 `partial`（2.6 需映射，不是 as-is 开箱即用）。
- **handoff 仅整页 CRUD**：`esplus_claim` / `esplus_eject` 对组合页返回 `[no-handoff-meta]`；组合页接管是 `read_page`（返回 `kind: 'composition'` + `compositionPlan`，不投影 surfaces、无单页 IR）→ 改 plan 重生成，或直接维护源码。`patch@1` / `$id` 不适用于组合页 / 源码。
- **组合不是任意画布**：只到 stack/grid/tabs + component/slot；`component` 不透明、不内省；`@slot` 全页至多一次；一个页面至多一个 form、`crud` 节点不能参与组合；不做自由画布 / BI 大屏 / 拖拽编排 / 多页壳。
- **不做后台外壳**：没有登录、菜单、布局、路由守卫或多页路由生成；`create-es-plus` 是示例脚手架，不是后台壳生成器。需要完整骨架时用 Admin 模板做壳。
- **不做表单数组 / 子表单**（嵌套仅一层 `children`）、移动端卡片模式、严格键盘网格、像素级三端一致、非三套 UI 栈、任意自然语言 → 任意 UI、业务正确率保证、跨请求事务 / 后端鉴权。
- **迁移边界**：只覆盖包重命名、原生 Element → es-plus 配置化、Vue 2 EOL；`ingest_schema` 只吃 OpenAPI JSON / JSON Schema / TypeScript interface / SQL DDL / 样例 JSON；**不自动迁移其它 CRUD 框架、存量 SFC 的壳 / 路由 / 组件库**。「业务配置可复用」不等于「换一行 import 零成本」。
- **发布态**：`master` 正在准备 2.2.1（仅 `@es-plus/shared` 2.2.1 补 npm README，尚未随 npm 发布）；最新已发布为 **2026-12-28 2.2.0 批次**（`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` 2.2.0、`@es-plus/core` 1.7.0、`@es-plus/vue3` 1.11.0、`@es-plus/vue2` 1.8.0、`@es-plus/adapter-antdv` 1.8.0；`create-es-plus` 0.2.0 不变）。npm latest 的 `@es-plus/mcp-server` 2.2.0 为 **23 工具 / 17 前门**；`@es-plus/shared` 2.2.0 含 `verifyArtifact` / `es-plus.evidence@1`、`es-plus.spec@1` / `es-plus.design@1`，CLI 新增 `es-plus verify` / `es-plus intake`；capability ledger 已站点化；公共类型 46 个，三端 SSR/loading parity 随 2.2.0 发布；pending changesets 0。Vue2 组合仍以能力地图 `composition-three-end` = partial 为准（2.6 需映射，不是 as-is 开箱即用）；两条主线演示与 AI 案例随三站同构建部署。见 [安装页](/guide/installation) 与 [路线图](/guide/roadmap)。

## vs 原生手写

原生写法的成本不在难，在**重复但不机械**：每个页面的字段、接口、状态机、校验、按钮权限都不同，复制粘贴每次要改几十处。

仓库里对同一功能的两种实现做了逐行实测（同一功能范围、无省略号、无 stub；`lines` 是整文件非空行，配置成本不藏）：

| 场景 | 原生 | ES-Plus | 行数变化 | 事件绑定 | 自写函数 | `v-if` 分支 |
| --- | --- | --- | --- | --- | --- | --- |
| 查询 + 表格 + 分页 + 行内查看 | 123 行 | 77 行 | −37.4% | 7 → 1 | 6 → 2 | 2 → 0 |
| 码值列：中文标签 + 空值占位 | 36 行 | 43 行 | **+19.4%** | 0 → 0 | 1 → 0 | 3 → 0 |

第二行是刻意留着的反例：**小场景下配置比手写长**。用 `dataOptions` 写三个码值与空值占位，比在模板里写三条 `v-if` 多出几行 JSON；换来的是分支归零、码值集中。如果你的页面只有一列状态，原生写更快——这不是营销话术能盖掉的事实。

另一组口径不同（模板 + 事件胶水代码，不含 script 里的数据结构）：

| 口径 | 原生 | ES-Plus | 降幅 |
| --- | --- | --- | --- |
| 模板 + 事件胶水代码 | 115 行 | 27 行 | −76.5% |
| 整页行数（含空行与数据） | 151 行 | 90 行 | −40.4% |

两个降幅差别这么大，是因为整页分母里还有 schema 本身。**只报 −76.5% 是不诚实的**，首页那个数字下面写着它的口径。实测脚本：`npm run one-config:gen`；三栏对照（原生 / 手写 es-plus / AI 产物）在站内 `/native-vs-ai`，数字来自 `npm run cases:metrics`。

**它强在哪 / 何时选它**：只有一两张表单、或页面只有一列状态时，原生更快；不需要引入配置层的团队直接用 Element 即可。

## vs Admin 模板 / 脚手架（含 vben、soybean、Ant Design Pro 类）

差在**交付形态**，不在功能。那类项目给你一整个可运行的后台（登录、布局、权限路由、若干示例页），你 clone 下来改成自己的；它的价值是「一周内跑起来」。要付出的是：后续每个业务页仍然手写，且模板与官方组件库的升级节奏不同步。

**它在哪比我们强**：初建项目要后台壳、登录、菜单、权限路由、主题与布局时，模板/脚手架更快、更完整；es-plus 明确不提供这些。

ES-Plus 是一个库，不提供后台外壳。已有工程里局部换掉「表单 + 表格 + 弹窗」这条链，其余照旧；用模板做壳、用 es-plus 写业务 CRUD 是常见组合。如果你连登录页、路由守卫、布局都要从头搭，模板类项目仍然是更快的起点。

## vs 配置化 CRUD / 表单引擎（fast-crud、Avue、form-create、Formily 类）

**它们强在哪**：fast-crud / Avue 在配置化 CRUD/表格上有成熟生态与案例；fast-crud 等已支持多 UI 适配，所以**「多 UI」本身不是护城河**；Avue 在 Vue 2/3 后台场景积累深（其 AI 开发能力以官方为准，截至 2026-12 需复核）；Formily / form-create 在**表单**这一层更深：字段协议、布局体系、自定义组件接入、设计器。

**我们不同在哪**：

- ES-Plus 是「整页 CRUD 链 + 自由组合 + 三端同配置 + AI 可验证交付」的组合：字段配置同时决定查询/表格/弹窗三处呈现，权限/i18n/动作/请求沿同一条链；`reactions`/`wires` 用 JSON 表达而非回调。
- 三端不是「多 UI 适配」一个词能概括：同一份配置/同一 `pageSchema` 在 Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI 上可运行；wrapper/事件/组件按端适配，能力差异见三端矩阵。**注意 es-eui 是 Vue 2.6 + composition-api**：运行时/手写 Options API 与 C 映射版生成组合页可运行；生成产物 as-is 不可运行（2.7 形状 + TS）；这不影响运行时/映射路径，但意味着生成器产物不是「复制即跑」。
- AI 部分不止「让 AI 写配置」：已发布的 23 个工具（17 前门）+ 确定性编译 + `artifact@3` 指纹 + `patch@1`/`$id` 可审 diff + `host-protocol@1`/`verify_artifact` + handoff/eject（仅整页 CRUD）+ eval/claim 阶梯，目标是「生成结果可审、可改、可验证」。上述工具面与契约已随 2.1.0 发布。

**什么时候选它们**：页面表单占九成、表格只是附属 → Formily 类；只需要单 UI 栈的配置化 CRUD、且不关心跨 Vue2/Vue3/AntDV 与 AI 验证闭环 → fast-crud/Avue 更成熟；需要低代码平台/可视化搭建 → amis/平台类。

## vs 低代码 / 整页 DSL / 内部工具平台（amis、Appsmith、ToolJet 类）

amis 用 JSON 描述**整页**，带一整套自研组件与可视化搭建平台，适合「给不懂前端的人配页面」；Appsmith/ToolJet 类是内部工具平台。**它们强在哪**：整页/任意页面编排、可视化搭建、平台化交付、与后端/数据源集成。

ES-Plus 不做平台，也不自带组件：它渲染在 Element Plus / Element UI / Ant Design Vue 上，这是三端同 schema 成立的前提，也意味着你的设计规范、主题、国际化都是组件库那一套，不需要第二套。代价是覆盖面窄：整页 CRUD + 受限组合（stack/grid/tabs + component/slot），**不做自由画布/BI 大屏/拖拽搭建/平台**。

**它强在哪 / 何时选它**：需要非 CRUD 的任意布局、大屏、可视化搭建或非前端人员自助配页 → 平台类更合适。

## vs AI 页面 / 前端生成器（OpenUI、bolt.diy、onlook、screenshot-to-code、v0/Lovable 类）

**它们强在哪**：自然语言/截图直接生成任意 UI 或全栈代码，起步快、创意探索强、视觉迭代顺；不局限后台 CRUD，也不要求你接受某个配置体系。对营销页、原型、非 Vue/非 Admin 工程，它们往往更合适。

**ES-Plus 的不同**：不生成自由代码，而是把自然语言约束为**配置/意图**，再由确定性编译器产出可运行、可 diff、可验证、可三端渲染的页面；强调「可审、可改、可回滚、进 CI、接现有 Vue 中后台」。**它不是「任意 UI 生成」的替代品**；如果你要的是设计探索/自由界面/React 工程，选 AI 生成器或 coding agent。

## vs 通用 coding agent + 既有组件库（最现实的替代方案）

**它强在哪**：零新框架、直接写现有模板代码、任意页面；Claude Code / Cursor 等已经能写出可运行的 CRUD 页面，且生态与迭代速度最快。

**ES-Plus 的不同**：把「模型只写配置/意图 → 确定性编译 → artifact/patch/verify/host → eval/claim」做成可审计的管线；在三端一致性、字段/权限/i18n 契约、可回归、可 handoff/接管上提供约束。**两者互补**：宿主 LLM 负责语义，es-plus 是工具提供者与落地层；es-plus 自身不调用 LLM。AI 产出的合入责任仍在人和宿主工程。

**边界**：组合页已有 `origin=config` 的冻结案例（`order-ops-composition`：手写 intent → 确定性生成，可机械重放），但仍无 `origin=ai` 的冻结案例（`composition-ai` = partial）；`handoff` / `patch@1` 只覆盖整页 CRUD；`verify_artifact` 只判形状不判业务。

## vs 自研基建 / 通用 UI 库

**自研**：大公司常见路径：早期手写，后期组团队做通用表单/表格引擎。**它强在哪**：100% 定制、无外部依赖；极端领域（金融风控表、医疗 DICOM 等）可能必须自研。ES-Plus 不声称覆盖这类最后 5%，但覆盖通用 CRUD 与组合；自研则要长期养人、承担离职风险。**何时选自研**：你有极强的特异性需求，通用方案无法满足，且愿意长期投入。

**通用 UI 库 / 表格引擎**：Element Plus、Ant Design Vue、Element UI、vxe-table 是底座/合作方（vxe 是可选表格引擎），不是竞品；ES-Plus 解决「CRUD 页面怎么搭」，视觉与交互受底座约束，不与组件库比组件数量/设计能力。

## 我们的护城河（截至 2026-12-21；也是风险清单）

1. **可验证的 AI 交付闭环**（最强）：受限配置/意图 → 确定性编译 → `artifact@3`（SHA-256/regionHashes/generator）→ `read_page` → `patch@1`（`$id`/diff/nextHash）→ `host-protocol@1`/`verify_artifact` → handoff/eject（**仅整页 CRUD**）→ eval/claim。**风险**：评测为单模型、固定语料、非业务正确率（`exactIntentFull 32.56%`、`en` 门禁口径 `75.79%`）；通用模型与竞品会追赶；AI 组合案例还缺 `origin=ai`；Vue2 组合 2.6 仍需 C 映射（`composition-three-end` = partial）。
2. **同一份配置跨 Vue2 / Vue3 / AntDV**：不是「只差一行 import/一致界面」——schema/行为契约一致，wrapper/组件/能力按端适配（tri-render 中位差 antdv 17 行、Vue2 78 行；能力矩阵有 virtual/editConfig 差异）；**风险**：fast-crud 等也支持多 UI；Vue2 EOL 窗口期变窄；**es-eui Vue 2.6 组合页 as-is `not-runnable-as-is`；C 映射（`@es-plus/vue2/vue26` + `typescript:false`）已实测运行**（生成产物均为 2.7 形状 + TS；2.7 原生也需处理 TS；见 Vue2 评审）。
3. **两条主线 + 逃生舱**：整页 CRUD 不锁死；多区块/受限自定义布局走组合（stack/grid/tabs、component/slot、wires/guard）；整页 CRUD 支持 handoff/eject 接管，组合页以 `read_page(compositionPlan)` + 重生成/人工接管；render 逃生舱。**风险**：组合页在 es-eui 不可直接运行；页面壳/多页路由/登录明确不做；`crud` 节点不能参与组合、一页至多一个 form。
4. **迁移与离线**：Vue2 EOL 路径、离线 CLI/本地 MCP、开源可自部署；**风险**：迁移只覆盖包重命名/原生 Element→es-plus/Vue2 EOL，无其它 CRUD 框架/存量 SFC 自动迁移；不能写「换一行 import 成本接近 0」；`ingest` 输入形态有限。
5. **工程可信度**：187 个 `check:*`（链内 179 / workflow 5 / 例外 3，`check:guard-wiring` 实查）、e2e、eval、单源文档、claim/replay 阶梯、benchmark 的诚实口径；**风险**：守卫不保证叙事正确（本仓库自己曾出现三端口径、AI origin、死链与旧文档，本轮 P0/P1 才修正）；「守卫多」不等于用户价值；`a19` cwd 敏感、`check:prerender` 不在一致性链、`check:eval-freshness` 的 artifact commit 滞后属已知尾巴。

## 评测与基准口径

**不要把这些数字说成「AI 可用率 / 准确率保证」**：

- 当前实测（2026-12-16，`deepseek-flash`，baseline v9，`corpusHash 98ead2e9d6c56485`，artifact commit `6bf0912a`；语料 239 / 留出 215）：门禁口径 `definition95` **95.35%**（205/215；零编辑 182 + 3 轮内脚本化收敛 23），目标 **≥95%**，当前读数见 README 徽章；首轮 scoped 零编辑 84.65%；core（zh / en）47.44% / 52.11%；`exactIntentFull` 32.56%；`compileRate` 100%（453/453）；`typecheck` 99.58%（238/239）；en 门禁口径 75.79%（144/190）。失败样例与逐条明细见 `__tests__/golden/last-accuracy-misses.json`（与主产物同一次测量）。
- 弱维（completeness；分母为全部 heldout 行）：`permissions 40%`、`tableBtns 48%`、`operationColumn 60%`（corpusHash `98ead2e9d6c56485`）、`membership 64.65%`、`dataOptions 52.94%`（corpusHash `98ead2e9d6c56485`）。片段腿 scoped 95.65%（69 例）与 CRUD 门禁是两个分母，别混用。
- 局限：单模型、固定 golden 语料、gold 由人撰写、含脚本化收敛修正；不是任意自然语言、不是业务正确率、也不是可合并率。
- 体积与性能：首屏体积以 [性能基准页](/guide/benchmark) 的带日期复测为准（2026-12-18 对 fresh HEAD `8446b745` 重建；三站读数、目标线与回归线以该页为准——es-eui 已进目标线，主站与 es-pc 仍未进线）；**渲染性能（首帧、滚动帧率、大数据量）没有测量装置与数字**，不引用任何耗时/帧率。行数口径见上（−76.5% / −40.4% / +19.4% 反例）。

## 什么场景不要选 ES-Plus

- **需要任意布局编排 / 仪表盘 / 可视化大屏 / 拖拽搭建**：整页 CRUD schema 不做任意布局；组合只到 stack/grid/tabs + component/slot，不是自由画布；平台类（amis/Appsmith）更合适。
- **表单是绝对主体**（尤其表单数组/子表单/复杂布局）：Formily/form-create 更深；es-plus 表单只到一层嵌套字段。
- **页面只有一两张表单**、或 CRUD 页面很少：配置层的间接性大于收益。
- **不用 Element Plus / Element UI / Ant Design Vue**：渲染端绑定是刻意的，脱离这三者就没有「同一份配置」这回事。
- **需要移动端卡片模式/严格键盘网格/像素级三端一致**：不在当前能力内。
- **Vue 2.6 项目且既不愿升级 2.7、也不愿构建期映射 `vue$`→`@es-plus/vue2/vue26`**：生成产物 as-is 不可运行；愿意映射 + `typescript:false` 则走 C（es-eui `/demos/composition` 已实测）；纯手写/运行时不受影响。
- **想要 AI 自由生成任意界面/全栈应用**：AI 页面生成器/coding agent 更合适。
- **需要完整后台外壳（登录/菜单/路由守卫/多页壳）**：用 Admin 模板做壳；es-plus 不生成后台。
- **团队不接受配置驱动**：配置文件成为代码评审的对象，这个习惯要么建立，要么别引入。

## 如何核验

- 本项目数字：`npm run one-config:gen`、`npm run cases:metrics`、`npm run tri-render:pairs:check`、`npm run check:bundle-budget`、`npm run eval:llm`；评测当前读数见 README 徽章与 `__tests__/golden/last-accuracy.json`（带模型/日期/语料）。
- 能力状态：`docs/product/capability-map.json` 与站内 `/capabilities`；两条主线与完整示例：`/two-routes`、`/demos/crud`、`/demos/composition`；契约与闭环：`/guide/ai-delivery`。
- 外部项目：以官方文档为准；本页只写公开定位，不引用其版本/性能/星数；发布前由产品/研发复核并更新核对日期。
- 相关页面：[为什么是 ES-Plus](/guide/why-es-plus)（设计取舍与代价）、[性能与准确率基准](/guide/benchmark)（口径与复现）、[路线图与版本策略](/guide/roadmap)（已完成 / 未完成 / 发布）、[AI 可验证交付](/guide/ai-delivery)、[常见问题](/guide/faq)。
