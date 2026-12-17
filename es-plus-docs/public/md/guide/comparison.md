---
title: '与其它方案对比'
route: '/guide/comparison'
canonical: 'https://main.esplus-ai.com/guide/comparison/'
source: 'es-plus-docs/src/docs/comparison.md'
type: 'guide'
---
# 与其它方案对比

选型问题从来不是「谁更强」，而是「谁的边界落在你的工程里」。这一页只对比结构差异与可验证的数字，不裁断谁更好；每个对比对象都写清「它在哪比我们强」，因为不写那一段的对比文章不值得读。

> 口径说明：本页关于本项目的数字来自仓库内实测产物（`docs/brand/one-config-diff.json`、`docs/cases/cases-metrics.json`、`docs/tri-render/pairs.json`）与守卫/评测；外部项目只写公开定位与交付形态，不引用它们的版本号、性能数字或融资/星数（会过期，读者应以其官方文档为准）。外部定位的核对日期：2026-12-17（发布前请复核；fast-crud 的多 UI 适配、Avue 的 AI 开发能力已在子审计中提示需复核）。

## 一张表看定位差异

| 方案 | 交付形态 | 与你的工程的耦合 | 覆盖范围 | 三端同一份配置 |
| --- | --- | --- | --- | --- |
| **ES-Plus** | 组件库 + 配置 schema（JSON）+ 生成/验证工具链 | 装进现有 Vue 工程，按需局部使用；也可由 AI 生成配置 | 整页 CRUD + 自由组合（多区块 / 自定义布局：stack/grid/tabs + component/slot + `useComposition`） | 是（Element Plus / Element UI / Ant Design Vue；同配置/同 pageSchema、按端适配） |
| 原生手写 | 你自己的模板与事件处理 | 无 | 你写多少有多少 | 否 |
| Admin 模板 / 脚手架（vue-element-admin、vue-pure-admin、vben、soybean、Ant Design Pro 类） | 可克隆的后台工程模板 | 复制整个工程再改 | 后台外壳 + 路由/权限/布局 + 若干页示例 | 否 |
| 配置化 CRUD / 表格引擎（fast-crud、Avue、vxe-table 类） | 配置化 CRUD/表格框架（部分带多 UI 适配） | 装进工程，框架耦合更深 | CRUD / 表格 / 表单（以单栈或适配器为主） | 不是同一份契约（以官方为准；不与本仓的 Vue2/Vue3/AntDV 同 schema + AI 验证闭环等同） |
| 表单引擎（Formily、form-create 类） | 表单 schema / 低代码表单 | 装进工程，专注表单 | 表单与字段联动（深）；form-create 另带表单设计器 | 否（表单层，不产整页 CRUD 链） |
| 低代码 / 整页 DSL / 内部工具平台（amis、Appsmith、ToolJet 类） | 整页 JSON DSL / 可视化搭建平台 | 渲染器或平台自成体系 | 整页低代码、任意页面/内部工具 | 否（自带组件/平台体系） |
| **AI 页面 / 前端生成器**（OpenUI、bolt.diy、onlook、screenshot-to-code、v0/Lovable 类） | 自然语言/截图 → UI 或全栈代码 | 新工程/独立生成，或人工搬进现有工程 | 任意 UI / 全栈原型 / 设计探索 | 否（输出自由代码，不是同一配置三端） |
| 通用 coding agent + 既有组件库（Claude Code / Cursor / Codex + Element Plus / AntDV） | 直接在现有工程写模板/组件代码 | 嵌入现有工程 | 任意页面 | 否（无本仓契约/三端/验证闭环；与 es-plus 互补） |
| 自研基建 | 自家表单/表格/生成平台 | 100% 自有 | 取决于投入 | 取决于投入 |

## vs 原生手写

原生写法的成本不在难，在**重复但不机械**：每个页面的字段、接口、状态机、校验、按钮权限都不同，复制粘贴每次要改几十处。

仓库里对同一功能的两种实现做了逐行实测（同一功能范围、无省略号、无 stub；`lines` 是整文件非空行，配置成本不藏）：

| 场景 | 原生 | ES-Plus | 行数变化 | 事件绑定 | 自写函数 | `v-if` 分支 |
| --- | --- | --- | --- | --- | --- | --- |
| 查询 + 表格 + 分页 + 行内查看 | 123 行 | 77 行 | −37.4% | 7 → 1 | 6 → 2 | 2 → 0 |
| 码值列：中文标签 + 空值占位 | 36 行 | 43 行 | **+19.4%** | 0 → 0 | 1 → 0 | 3 → 0 |

第二行是刻意留着的反例：**小场景下配置比手写长**。用 `dataOptions` 写三个码值与空值占位，比在模板里写三条 `v-if` 多出几行 JSON；换来的是分支归零、码值集中。如果你的页面只有一列状态，原生写更快 —— 这不是营销话术能盖掉的事实。

另一组口径不同（模板 + 事件胶水代码，不含 script 里的数据结构）：

| 口径 | 原生 | ES-Plus | 降幅 |
| --- | --- | --- | --- |
| 模板 + 事件胶水代码 | 115 行 | 27 行 | −76.5% |
| 整页行数（含空行与数据） | 151 行 | 90 行 | −40.4% |

两个降幅差别这么大，是因为整页分母里还有 schema 本身。**只报 −76.5% 是不诚实的**，首页那个数字下面写着它的口径。实测脚本：`npm run one-config:gen`；对照页：[/native-vs-ai](/native-vs-ai)。

## vs Admin 模板 / 脚手架

差在**交付形态**，不在功能。那类项目给你一整个可运行的后台（登录、布局、权限路由、若干示例页），你 clone 下来改成自己的；它的价值是「一周内跑起来」。要付出的是：后续每个业务页仍然手写，且模板与官方组件库的升级节奏不同步。

**它在哪比我们强**：初建项目要后台壳、登录、菜单、权限路由、主题与布局时，模板/脚手架更快、更完整；es-plus 明确不提供这些。

ES-Plus 是一个库，不提供后台外壳。已有工程里局部换掉「表单 + 表格 + 弹窗」这条链，其余照旧；用模板做壳、用 es-plus 写业务 CRUD 是常见组合。如果你连登录页、路由守卫、布局都要从头搭，模板类项目仍然是更快的起点。

## vs 配置化 CRUD / 表单引擎（fast-crud、Avue、Formily、form-create 类）

**它们强在哪**：fast-crud / Avue 在配置化 CRUD/表格上有成熟生态与案例；Avue 在 Vue 2/3 后台场景积累深（其 AI 开发能力以官方为准）；Formily / form-create 在**表单**这一层更深：字段协议、布局体系、自定义组件接入、设计器。

**我们不同在哪**：
- ES-Plus 是「整页 CRUD 链 + 自由组合 + 三端同配置 + AI 可验证交付」的组合：字段配置同时决定查询/表格/弹窗三处呈现，权限/i18n/动作/请求沿同一条链；`reaction`/`wires` 用 JSON 表达而非回调。
- 三端不是「多 UI 适配」一个词能概括：同一份配置/同一 `pageSchema` 在 Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI 上可运行；wrapper/事件/组件按端适配，能力差异见三端矩阵。**fast-crud 等也已支持多 UI**，所以「多 UI」本身不是护城河。
- AI 部分不止「让 AI 写配置」：MCP 工具 + 确定性编译 + `artifact@3` 指纹 + `patch@1`/`$id` 可审 diff + `host-protocol@1`/`verify_artifact` + eval/claim 阶梯，目标是「生成结果可审、可改、可验证」；这是与单纯 CRUD 框架最大的不同。

**什么时候选它们**：页面表单占九成、表格只是附属 → Formily 类；只需要单 UI 栈的配置化 CRUD、且不关心跨 Vue2/Vue3/AntDV 与 AI 验证闭环 → fast-crud/Avue 更成熟；需要低代码平台/可视化搭建 → amis/平台类。

## vs 低代码 / 整页 DSL / 内部工具平台

amis 用 JSON 描述**整页**，带一整套自研组件与可视化搭建平台，适合「给不懂前端的人配页面」；Appsmith/ToolJet 类是内部工具平台。**它们强在哪**：整页/任意页面编排、可视化搭建、平台化交付、与后端/数据源集成。

ES-Plus 不做平台，也不自带组件：它渲染在 Element Plus / Element UI / Ant Design Vue 上，这是三端同 schema 成立的前提，也意味着你的设计规范、主题、国际化都是组件库那一套，不需要第二套。代价是覆盖面窄：整页 CRUD + 受限组合（stack/grid/tabs + component/slot），**不做自由画布/BI 大屏/拖拽搭建/平台**。

## vs AI 页面 / 前端生成器（OpenUI、bolt.diy、onlook、screenshot-to-code、v0/Lovable 类）

**它们强在哪**：自然语言/截图直接生成任意 UI 或全栈代码，起步快、创意探索强、视觉迭代顺；不局限后台 CRUD，也不要求你接受某个配置体系。对营销页、原型、非 Vue/非 Admin 工程，它们往往更合适。

**ES-Plus 的不同**：不生成自由代码，而是把自然语言约束为**配置/意图**，再由确定性编译器产出可运行、可 diff、可验证、可三端渲染的页面；强调「可审、可改、可回滚、进 CI、接现有 Vue 中后台」。**它不是「任意 UI 生成」的替代品**；如果你要的是设计探索/自由界面/React 工程，选 AI 生成器或 coding agent。

## vs 通用 coding agent + 既有组件库（最现实的替代方案）

**它强在哪**：零新框架、直接写现有模板代码、任意页面；Claude Code / Cursor 等已经能写出可运行的 CRUD 页面，且生态与迭代速度最快。

**ES-Plus 的不同**：把「模型只写配置/意图 → 确定性编译 → artifact/patch/verify/host → eval/claim」做成可审计的管线；在三端一致性、字段/权限/i18n 契约、可回归、可 handoff/接管上提供约束。**两者互补**：宿主 LLM 负责语义，es-plus 是工具提供者与落地层；es-plus 自身不调用 LLM。

## 我们的护城河（截至 2026-12-17；也是风险清单）

1. **可验证的 AI 交付闭环**（最强）：受限配置/意图 → 确定性编译 → `artifact@3`（SHA-256/regionHashes/generator）→ `read_page` → `patch@1`（`$id`/diff/nextHash）→ `host-protocol@1`/`verify_artifact` → handoff/eject（整页 CRUD）→ eval/claim。**风险**：多数能力尚未发布（published `shared@2.0.0` 仍是 composition@3/artifact@2）；评测为单模型、固定语料、非业务正确率（`exactIntentFull 32.56%`）；通用模型/竞品会追赶。
2. **同一份配置跨 Vue2 / Vue3 / AntDV**：不是「只差一行 import/一致界面」——schema/行为契约一致，wrapper/组件/能力按端适配（tri-render 中位差 antdv 17 行、Vue2 78 行；能力矩阵有 virtual/editConfig 差异）；**风险**：fast-crud 等也支持多 UI；Vue2 EOL 窗口期变窄。
3. **两条主线 + 逃生舱**：整页 CRUD 不锁死；多区块/自定义布局走组合（stack/grid/tabs、component/slot、wires/guard）；整页 CRUD 支持 handoff/eject 接管，组合页以 `read_page(compositionPlan)` + 重生成/人工接管；render 逃生舱。**风险**：组合页在 es-eui（Vue 2.6）不可直接运行（需 Vue 2.7 或构建期映射）；页面壳/多页路由/登录明确不做。
4. **迁移与离线**：Vue2 EOL 路径、离线 CLI/本地 MCP、开源可自部署；**风险**：迁移只覆盖包重命名/原生 Element→es-plus/Vue2 EOL，无其它 CRUD 框架/存量 SFC 自动迁移；不能写「换一行 import 成本接近 0」。
5. **工程可信度**：180 余条 `check:*`、e2e、eval、单源文档、claim/replay 阶梯、benchmark 的诚实口径；**风险**：守卫不保证叙事正确（本仓库自己曾出现三端口径、AI origin、死链与旧文档）；「守卫多」不等于用户价值。

## 什么场景不要选 ES-Plus

- **需要任意布局编排 / 仪表盘 / 可视化大屏 / 拖拽搭建**：整页 CRUD schema 不做任意布局；组合只到 stack/grid/tabs + component/slot，不是自由画布；平台类（amis/Appsmith）更合适。
- **表单是绝对主体**（尤其表单数组/子表单/复杂布局）：Formily/form-create 更深；es-plus 表单只到一层嵌套字段。
- **页面只有一两张表单**、或 CRUD 页面 < 5 个：配置层的间接性大于收益。
- **不用 Element Plus / Element UI / Ant Design Vue**：渲染端绑定是刻意的，脱离这三者就没有「同一份配置」这回事。
- **需要移动端卡片模式/严格键盘网格/像素级三端一致**：不在当前能力内。
- **想要 AI 自由生成任意界面/全栈应用**：AI 页面生成器/coding agent 更合适。
- **团队不接受配置驱动**：配置文件成为代码评审的对象，这个习惯要么建立，要么别引入。

## 如何核验

- 本项目数字：`npm run one-config:gen`、`npm run cases:metrics`、`npm run tri-render:pairs:check`、`npm run check:bundle-budget`、`npm run eval:llm`；评测当前读数见 README 徽章与 `__tests__/golden/last-accuracy.json`（带模型/日期/语料）。
- 外部项目：以官方文档为准；本页只写公开定位，不引用其版本/性能/星数；发布前由产品/研发复核并更新核对日期。
- 相关页面：[为什么是 ES-Plus](/guide/why-es-plus)（设计取舍与代价）、[性能与准确率基准](/guide/benchmark)（口径与复现）、[路线图与版本策略](/guide/roadmap)、[常见问题](/guide/faq)。
