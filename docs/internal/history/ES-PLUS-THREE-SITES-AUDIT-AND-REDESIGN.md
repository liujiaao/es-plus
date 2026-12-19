# ES-Plus 三站点与源码全面审查报告 + 详细设计方案

> 审查日期：2026-12-17 · 基线：`HEAD 0f8eb6f6`（工作区干净）  
> 范围：`es-plus-docs`（主站，Vue 3 + Element Plus）、`es-pc`（Vue 3 + Ant Design Vue）、`es-eui`（Vue 2 + Element UI），以及 `packages/*` 源码、文档、守卫、评测产物。  
> 性质：**只读审查 + 设计方案**；本报告不修改站点源码（审查中发现的缺陷见 §4，修复排期见 §5.8）。

---

## 0. 执行摘要（结论先行）

**一句话结论：三站点把「整页 CRUD + 三端同源 + AI 生成 CRUD」讲得相当扎实，但还没有把「自由组合（多区块 / 自定义布局）」和「AI 可验证交付」讲成主线；导航仍按文档类型而不是能力/旅程组织；对比、护城河与部分宣传口径停留在 P2 之前，甚至与当前源码能力相矛盾。因此：目前的三站点不能「完整代表当前 es-plus 的全部能力与护城河」，需要一次叙事重构 + 两条主线补齐 + 导航重组 + 口径治理。**

### 0.1 分项评分（评审判断，1–10，不是自动化指标）

| 维度 | 分数 | 判断依据 |
| --- | --- | --- |
| 整页 CRUD 展示 | **8.0** | 旗舰案例、AI 生成页、AI 画廊 10 例、AI 工坊、Playground、10 个配方、`/components/es-crud-page` 12 个完整 SFC+实时预览示例、L1–L5 链接都很强；缺「单页完整源码 + 改一次 + 验一次」的端到端示范，且案例 mock/手写/生成三条线互不衔接 |
| 自由组合展示 | **2.5** | 源码有 `composition@4`（stack/grid/tabs、component/slot、wires/guard）与 `useComposition`；但站点**没有任何运行中的 `composition@4` 页面**：18 例组合画廊是「CRUD 多面归并」的数据检视（不是 v4 layout 组合），不运行；`useComposition` 只有一个藏在高级联动里的三片段示例（无独立页、无 e2e、`/advanced/use-composition` 404）；quickstart 组合代码还是过期 API |
| AI 生成器展示 | **6.5** | `/ai-crud`、AI 画廊、工作流 15 次调用、原生对照、评测强；但 AI 画廊把 10 例整体说成「模型写出的配置」（实际 AI 仅 2 例、config 6 例、handcrafted 2 例），AI CRUD 回放把 6 条冻结配置叫「录制下来的模型输出」，per-site claim 徽章用三站最大值（6 例在子站只是 compile），「三端可交互」存在越界——能力展示强、主张可信度需修 |
| AI 可验证交付 / 护城河表达 | **4.0** | `patch@1`、`$id`、`artifact@3`、`host-protocol@1`、`verify_artifact`、handoff/eject、debug 三视图、评测基线都在源码/文档/配方/测试里，但**没有成为首页、why、对比或导航的主叙事**；工作流 15 次调用缺 `generate_composition`/`read_page`/`patch_config`/`verify_artifact` 等 8 个工具；无「生成→改→验」活例；评测「实时数字」链接指向没有准确率的片段看板 |
| 竞品 / 护城河 / 痛点表达 | **4.0** | `why-es-plus` 有痛点与 ROI，现有对比覆盖原生/模板/Formily/amis/TypeChat/form-create/Avue/vxe（比「只有 4 类」好）；但缺 fast-crud、vben/soybean/Ant Design Pro、AI 页面生成器整类、通用 coding agent + 既有组件库这个最现实竞品；存在无依据数字与绝对化措辞（维护成本 0 / 95% / 换一行 import 成本接近 0 / 所有竞品没有 AI 等）；`comparison.md`/`roadmap.md` 与组合能力自相矛盾；无「护城河」专页 |
| 导航 / 菜单 / 信息架构 | **4.5** | 内容很丰富，但 8 组 42 项按「文档类型」分（核心案例 / AI 证据 / AI 工具链 / 生态 / 关于），两条主线被拆散在 4 个组；「为什么是 es-plus」在快速开始末尾，「对比/基准/路线图」在「关于」；无「两条主线」「能力地图」一级入口；子站导航命名/顺序漂移，es-pc 首页桌面端无主导航、导航激活态多处回落，es-eui 导航模型与 site-structure.md 不一致 |
| 三站定位与分工 | **5.0** | 三站确有合理差异（顶栏+侧栏 / 纯侧栏 / 顶栏+全站左栏+右栏 TOC），渲染端身份行做得好；但三站 hero 与品牌定位仍是旧的「中后台 CRUD 的配置层」；es-pc / es-eui 对自由组合、AI 可验证交付覆盖更弱；es-eui 安装页「按需引入」不可执行、入门数字过期；分组名/页面名跨站漂移 |
| 内容准确 / 一致 / 时效 | **4.0** | benchmark 的诚实口径、claim 阶梯、边界说明是亮点；但 why / comparison / roadmap / README / fit-guide / 品牌口号口径旧且互相矛盾；三端「只差一行 import / 一致界面 / 字节级相同」与 tri-render 实测（antdv 中位差 17 行、Vue2 中位差 78 行、Vue2 0 对 ≤10）冲突；AI 画廊 origin、回放、per-site claim 失实；多处数字/日期/守卫数漂移；文档能力领先于 npm 已发布版本（published shared 2.0.0 仍是 composition@3/artifact@2） |
| 信任与诚实度 | **6.5** | 评测不写死百分比、claim measure/compile/execute、handoff 与「不可重放」案例如实标注、性能「没测」直接说没测 —— 这个文化应保留；但 AI 画廊/回放/execute 徽章、三端口径、ROI/竞品段落存在与证据相反的表述 |

**总体：约 5.2 / 10** —— 偏科明显：**整页 CRUD 与 AI 生成（作为能力）强；自由组合几乎没上线；AI 证据的「说法」比「证据」走得更远；护城河表达与导航弱；发布态与文档态错位**。

### 0.2 十二条关键结论（含证据锚点）

1. **「两条主路、四个案例」名不副实**：`docs/product/quickstart-cases.json` 的四个案例是 form / table / dialog / **composition**，前三个是片段而非整页 CRUD，**没有整页 CRUD 案例**；hero 却写「两条主路：整页 CRUD 与自由组合」；`getting-started.md` 的「下一步」也不链整页 CRUD 案例与组合 demo。
2. **quickstart 的两个代码块对不上真实 API**：组合块仍写 `const { resolution } = useComposition({ name, nodes: [{ scene, intent }] })`（真实 API 是 `{ id: { artifact, ref } }` + `emit`，`resolution` 只在 `debug:true` 的 `debug` 上）；表格块写 `btns: [{ label, type:'edit' }]`（真实形状是 `{ name, type, clickEvent, hidden }`，`type` 是按钮视觉类型）。`check:quickstart-routes` 只查 token 存在，抓不到语义错误；而评审轮刚修好的 `recipes.md:224-230` 还专门警告「不要把生成器节点形状传给 useComposition」，两页正面冲突。
3. **AI 案例画廊把「10 个案例」整体说成「模型写出的配置」**：`docs/cases/ai-cases.json` 的 `origin` 实际是 **ai 2 / config 6 / handcrafted 2**（只有 `purchase-approval`、`employee-roster` 由模型生成）；`AiGallery.vue:36-41` 的 H1「一句话 → 页面」与「模型写出的配置」、`page-meta.ts:66-68`、`Cases.vue` 的 AI 文案却按全量 AI 叙事；`origin` 未进 registry、页面不显示；3 个 custom 案例的「下载 schema」是静默空操作（主站未像子站那样禁用/隐藏）；12 个能力簇只显示 `clusters[0]`，6 个簇永不出现。
4. **AI CRUD 回放与 per-site claim 也越界**：回放筛 `replay==='frozen-config' && config` 共 7 条，只有 `employee-roster` 有 `model`；其余 6 条是 config-origin 冻结配置，界面却写「回放：录制下来的模型输出 / 重放录下来的模型回答」。AI 画廊页用三站最大值 `claim=execute` 显示「三端可交互」，但 6 例（order-batch、org-tree-table、expand-row、grouped-report、legacy-erp-api、fragment-dashboard）在 es-pc/es-eui 只是 `compile`；es-pc/es-eui 无 AI 画廊/旗舰/AI 生成 e2e，`purchase-approval` 连主站浏览器 e2e 也没有；`ai-showcase.md` 的「两子站无 e2e project」「片段无编排契约」已过时。
5. **自由组合在站点上实际是「零运行、零 v4 展示」**：18 例组合画廊是 CRUD 多面归并（`composeCrudConfig→generateFromConfig`；page 形状只导出 `pageSchema`，没有 `Page.vue`；form+dialog 走旧无表分支），**不是 `composition@4` 的 layout/component/slot**；layout/component/slot/wires/guard 只存在于测试、24 条离线 eval 与文档，生成数据里 0 命中。运行中的自由组合只有 `/advanced/linkage#demo-use-composition` 的三片段 `useComposition`（27 个示例中的第 25 个、无独立页、无 e2e、全仓无该示例 e2e），`/advanced/use-composition` 访问落入「未找到」；`fragment-dashboard` 与 `advanced/linkage` 的手写多区块是真的，但不是 composition@4、也不生成页面壳/路由；全仓无多页路由壳生成器。**现有 11 条组合 e2e 只验检视页**。
6. **AI 可验证交付「做得多、讲得少」，且现有 AI 证据链有断点**：`patch@1`/`$id`/`artifact@3`/`host-protocol@1`/`verify_artifact`/handoff/eject/debug 只在文档、配方 7/8、单测、守卫、工作流 handoff 链里；工作流 5 链 15 调缺 `generate_composition`/`generate_crud_from_config`/`generate_crud_schema`/`validate_intent`/`coverage_report`/`read_page`/`patch_config`/`verify_artifact` 共 8 个工具；`/ai-crud` 的连续改写只有 `config_diff`，无 patch/$id/verify/host；`benchmark.md`/`roadmap.md` 说「实时准确率看片段拼装看板」，但该页数据没有 eval/accuracy；`why-es-plus` 说「见徽章」而主站无徽章；eval 弱维（permissions 40%、tableBtns 48%、operationColumn 60%、membership 64.65%、dataOptions 52.94%）与 `exactIntentFull 32.56%`、`en 75.79%` 未在站点诚实呈现。
7. **三端口径与自家证据打架**：首页 promise「三端渲染出一致界面/换一行 import 零成本切换」、`TriRenderTabs`「换一行 import…零成本切换」、`AdvancedDoc`「所有案例 JSON 三端通用」；但 `docs/tri-render/pairs.json` 实测 antdv 中位差 **17 行**（21 对 ≤10）、Vue2 中位差 **78 行**（**0 对 ≤10**），`TriRenderTabs.vue:33` 自承「Vue2 端示例仍是并入前的手写版本，尚未与同一份配置对齐」；同一 Hero 默认配置生成 SFC 的 onlyHere 行数为 7/14/10（总 179/185/181），差异含 ElMessage/Message/Modal.confirm、Vue2 defineComponent/.sync、`__esPlusSource`；schema 模式只有 `pageSchema` 逐字节相同；FAQ 也自认外观不可能一致。三端能力矩阵还存在 virtual（仅 vue3）、editConfig（仅 vxe）等硬差异。**正确说法是「同一份配置/同一 pageSchema，wrapper 与可用能力按端适配；视觉随组件库，Vue2 存量示例仍在补齐」**。
8. **对比/路线图与当前能力直接冲突**：`comparison.md:58,69` 写「只到 CRUD，不做任意布局编排」「需要任意布局编排……不在这份 schema 的表达范围里」；`roadmap.md:57` 写「**不接任意布局编排**……也不打算扩进去」。这与 `composition@4`/`useComposition`/自由组合主线、`getting-started.md` 的多区块说明相矛盾。应改为：「整页 CRUD schema 不做任意布局；多区块/自定义布局走组合（stack/grid/tabs + component/slot + useComposition）；仍不做自由画布/BI 大屏」。
9. **竞品与护城河表达偏旧、缺类、且有无依据承诺**：现有 `comparison`/`why` 其实覆盖了原生、vue-element-admin/pure-admin/plus-admin 类、Formily、amis、TypeChat、form-create、Avue/vxe（比「只有 4 类」好）；但缺 **fast-crud**、**vben/soybean/Ant Design Pro 类当代模板**、**AI 页面生成器整类**（OpenUI/bolt.diy/onlook/screenshot-to-code 类）与**通用 coding agent + 既有组件库**这个最现实竞品；且 `fast-crud` 已支持多 UI，Avue 官网已有 AI 开发能力，不能把「多 UI / AI」当独有；`why` 7.1 标题 23 tools 但表里只 19 个（漏 `validate_intent`/`coverage_report`/`patch_config`/`verify_artifact`；en 同）、7.5 说 6 个 preset 实际 9 个、架构图缺 `@es-plus/core` 与 `adapter-antdv`、`migration.md:33` 仍写 19/13；并有「维护成本 0」「启动成本 0」「95% 自定义灵活度」「Vue2→Vue3 换一行 import 成本接近 0」「AI 代码可用率 ~40%」「StackBlitz Playground」「区别于其他**所有**中后台组件库」等无证据/过期表述。
10. **发布态与文档态错位（P0）**：仓库有 **112 份未消费 changeset**（209 bumps；`.changeset` 目录 113 个 md 含 README）；npm latest 实查为 `@es-plus/shared 2.0.0`、`@es-plus/mcp-server 2.0.0`、`@es-plus/vue3 1.9.0`、`@es-plus/core 1.5.1`；据 source-audit 对 unpkg 的实查，已发布 `shared@2.0.0` 仍是 composition@3/artifact@2、无 `useComposition`/`patch@1`/`handoff@1`/`@4`，已发布 `mcp-server@2.0.0` 只有 19 个工具；README/site 的 `npx @es-plus/mcp-server` 拿不到文档里的新能力。**发版前，站点/README 的所有「已上线/已支持」必须注明「main 未发布」或先消费 changesets 发版**；需要 release-state 守卫。
11. **导航/菜单把「文档类型」当分组，两条主线不成一级公民；子站还有独立缺陷**：主站 8 组 42 项；整页 CRUD 散在快速开始/核心案例/组件 API/AI 工具链/AI 证据；自由组合散在 AI 证据/核心案例/快速开始；「为什么是 es-plus」在快速开始最后；对比/基准/路线图在「关于」；`/components/es-dialog` 有页面但不在侧栏；「组件总览」称六类侧栏只列 5 个；`NAV_ORDER` 漏 `go-live-checklist`；页脚「AI 工具链」指向画廊；英文仅 4 篇正文，18 个视图里 11 个不用 i18n。es-pc 首页桌面端无主导航（侧栏被 `is-landing` 隐藏、顶栏无主导航），路由名→菜单 key 映射缺 10 个，active 态回落首页；es-eui 实际是**顶栏 5 项 + 全站左栏 7 组/39 项 + 右栏 TOC**（`site-structure.md` 仍写顶栏 7 + 页内目录，已过期），且安装页教的 `babel-plugin-component` + `@es-plus/vue2/lib`/`theme-chalk` 不存在（照抄失败），介绍页「14 控件类型」（实际 16）、「0 依赖负担」（实际有 peer）、版本时间线停在 1.4；子站全仓无 `useComposition` 教程/运行示例；共享 recipes 的 TS 代码写死 `@es-plus/vue3`+`element-plus`，子站却标「可直接抄」；es-eui 缺整页 CRUD 入门路径（`EsCrudPage` 仅 2 例，es-pc 11 例）。
12. **应保留并放大的资产**：`benchmark.md` 的「口径 / 日期 / 没测 / 没证明什么」、AI 案例 claim/replay 阶梯、真实产品实拍、单源文档/配方/llms、`/components/es-crud-page` 的 12 个完整 SFC+实时预览示例、AI 工坊 trace 与 15 次真调用工作流、10 个配方、180 条守卫、`fast-crud` 等竞品的诚实反例（+19.4%）—— 这些是「可验证」文化的证据，应成为新叙事的主干，而不是被旧营销页盖住。

### 0.3 必须立刻修的 P0（详见 §4）

| # | P0 | 位置 | 修法 |
| --- | --- | --- | --- |
| 1 | quickstart 组合/表格代码语义错误、整页 CRUD 缺案例、组合链接到静态页 | `docs/product/quickstart-cases.json`、`QuickStart.vue`三站、`check:quickstart-routes` | 按真实 API 重写；补整页 CRUD 案例（或改为「两条主路 × 2 案例」）；组合案例链接到可运行组合 demo；守卫加语义断言与链接可达性 |
| 2 | AI 证据失实：AI 画廊把 10 例整体说成「模型写出的配置」（实际 AI 2 / config 6 / handcrafted 2）；AI CRUD「回放录制模型输出」对 6/7 是 config；per-site claim 用三站最大值，6 例子站仅 compile；9 例 `execute` 中 `purchase-approval` 无浏览器 e2e；3 个 custom「下载 schema」空操作；`ai-showcase` 旧说法 | `AiGallery.vue`、`AiCrud.vue`、`Cases.vue`、`page-meta.ts`、`docs/cases/ai-cases.json`、`registry.js`、`AiCaseHost.vue`、`ai-showcase.md`、`scripts/check-ai-cases.mjs` | 页面显示 `origin`、per-site claim；按 origin 重写文案与回放筛选（或改称「回放冻结配置」）；execute 只标有 e2e 的端；修复下载；补守卫（origin 文案/回放集合/per-site claim） |
| 3 | 自由组合主线没有运行示例与 e2e；`composition@4` 在站点零展示（18 例画廊是 CRUD 多面归并，不是 v4 组合） | 新 `/demos/composition` + `/guide/composition` + `/advanced/use-composition`、`AiComposition`、e2e | 构建期真实生成 `Page.vue`（grid/tabs + component + slot + 双表 + guard）并**挂载运行**；`useComposition` 手写等价；debug 三视图；e2e 真渲染/交互；主站 + es-pc（+ es-eui 视 Vue2 兼容）；画廊保留为「事实/一致性检视」并改名 |
| 4 | 宣传口径自相矛盾与三端过度承诺：只到 CRUD/不做任意布局；三端「只差一行 import/零成本/一致界面/字节级相同」；维护成本 0/95%/换一行 import 成本接近 0/StackBlitz/所有竞品没有 AI 等；why 工具/预设/迁移数字旧 | `comparison.md`、`roadmap.md`、`why-es-plus.md`、`README`、`fit-guide`、`brand/slogan.json`、`TriRenderTabs.vue`、`AdvancedDoc`、FAQ | 统一到「两条主线 + 可验证交付 + 三端可运行/同 pageSchema、wrapper 与能力按端适配」；删除/限定无证据数字；补「不做什么」边界；三端差异矩阵与 FAQ 直链 |
| 5 | AI 可验证交付不可见 + 证据链断点：无 `/guide/ai-delivery`/artifact/verify/patch 活例；工作流缺 8 个工具；`benchmark`/`roadmap` 的「实时准确率看片段看板」是死链（该页无 eval）；主站无徽章；eval 弱维/口径未展示 | 首页、why、导航、`benchmark.md`、`roadmap.md`、`why-es-plus.md`、`ai-workflows`、新 `/guide/ai-delivery` | 新增 AI 交付页（闭环、契约、claim 阶梯、eval 当前值/弱维/命令/边界、patch/verify 快照）；工作流补 `generate_composition`/`read_page`/`patch_config`/`verify_artifact` 等；修死链与徽章口径；首页/why 放入口 |
| 6 | 发布态与文档态错位 | `.changeset`（112 份未消费）、npm published（shared 2.0.0 / mcp 2.0.0 / vue3 1.9.0 / core 1.5.1）、README/site 的 `npx` 与能力宣称 | 发版前在首页/README/安装页标「main 未发布」或先消费 changesets 发版（注意同步 `GENERATOR_VERSION`/版本脚注/server.json）；加 release-state 守卫；发版后复核 unpkg 是否含 `useComposition`/`patch@1`/`artifact@3`/`@4` |
| 7 | 导航/IA 无「两条主线 / 能力地图 / 对比护城河」主入口；分组错位、命名漂移；es-pc 首页桌面无主导航、激活态回落；es-eui 导航模型与 site-structure 不一致 | `AppSidebar.vue`、`AppHeader.vue`、`DocLayout.vue`、`nav-groups.js`、`doc-nav.js`、`site-structure.md`、导航守卫 | 按 §5.2 重组为 7 组；新增 `/two-routes`、`/capabilities`；统一三站组名/页名；修激活态/首页导航；生成导航单源 + 守卫；旧链接 redirect |
| 8 | es-eui 安装页不可执行（教不存在的 `lib`/`theme-chalk` + `@es-plus/vue2`）；共享 recipes 代码与子站渲染端不符；es-eui 入门缺整页 CRUD；介绍数字/版本旧 | `es-eui/src/views/guide/installation.vue`、`es-eui/src/views/guide/introduction.vue`、`GuideRecipes.vue`、`recipes.md`、`es-pc`/`es-eui` quickstart | 按真实打包形态重写安装（`dist/style.css`、`@vue/composition-api` peer、按需方案真源）；recipes 代码按站点替换包名/注明 Vue2 适配或仅主站可抄；es-eui 补整页 CRUD 入门 & EsCrudPage 示例；数字/版本由包真相生成 |

---

## 1. 审查范围、方法与证据基线

### 1.1 看了什么

| 类别 | 覆盖 |
| --- | --- |
| 主站 `es-plus-docs` | 18 个视图、26 篇 docs、`AppHeader/AppSidebar/AppFooter/Doc`、路由表、`doc-meta`/`doc-registry`/`doc-content`、i18n（zh/en）、`cases/` 数据与生成物、`components/examples/*`、AI 画廊/组合/工作流/片段看板/原生对照、`AiCrud`、`Playground`、`Home`、`QuickStart`、`recipes`、`comparison`/`benchmark`/`roadmap`/`why-es-plus`/`fit-guide`/`slogan` |
| 子站 `es-pc` | 31 条路由、`DocLayout` 侧栏、`Home`、`Guide`、`AiTools`、`Cases`、组合/画廊/recipes/quickstart、组件与高级页 |
| 子站 `es-eui` | 42 条路由、`App.vue` 顶栏、`utils/doc-nav.js`、`utils/nav-groups.js`、`DocShell`、Home/Guide/AI/组合/组件/recipes/quickstart |
| 源码 | `packages/{shared,core,vue3,vue2,adapter-antdv,mcp-server,cli,create-es-plus}` 的能力、生成器、组合、契约、测试；`scripts/*` 守卫与生成器；`docs/ai/*`、`docs/brand/*`、`docs/product/*`、`docs/tri-render/*`；`__tests__/golden/*`、`__tests__/e2e-runtime/*` |
| 既有证据 | 一致性链 **194/194**（最新实跑）、180 个 `check:*`、`GUARDS-INDEX` 176 脚本、shared+mcp+cli 单测 1725（排除 a19）、组合 e2e 11 条 / 48 断言、visibleWhen e2e 2 passed、eval 基线 v9 95.35% / vxeConfig 100%、AI 画廊 10 例 / 组合 18 例 / L1–L5 15 例 / recipes 10 个；`es-crud-page` 12 个完整示例 |
| 子审计笔记 | 4 份只读审计：`.tmp-audit/main-site.md`（主站）、`.tmp-audit/subsites.md`（子站）、`.tmp-audit/source-capabilities.md`（源码/护城河/竞品）、`.tmp-audit/two-lines.md`（两条主线）；本报告吸收其关键证据，数字均按当前 HEAD 复核 |

### 1.2 方法

- **以源码/路由/页面/生成物为准**，不把旧审计叙述当事实；每个结论尽量给文件与行号/路由。
- **能力 → 演示 → 证据** 三段核对：源码实现了什么（测试/守卫/生成器）→ 站点展示了什么（页面/案例/代码）→ 证据是否可复跑（claim/e2e/评测/守卫）。
- **宣传口径审计**：把站点/README 的关键句与源码、产物、评测、守卫逐条比对，标记「有据 / 需限定 / 过时 / 矛盾 / 无据」。
- **竞品按类别**，只按公开定位比较，**不引用版本号/性能数字/融资/星数**；外部项目细节以官方文档为准。
- **局限声明**：本报告为源码与产物级审查 + 既有自动化证据；**未重新逐页做浏览器实走**（除既有 e2e 结果），**未做外网竞品逐项核实**（本轮 `web_search` 端点鉴权失败，GitHub 页面仅取到公开定位）；**未验证公网三站部署版本是否与 HEAD 一致**。这些在发布前需补人工/CI 复核。

---

## 2. es-plus 当前真实能力与边界（审查基线）

### 2.1 能力全景（源码为准）

| 域 | 能力 | 状态 | 证据/说明 |
| --- | --- | --- | --- |
| 整页 CRUD | `StructuredCrudConfig` / `surfaces` 意图 → `generate_scene({scene:'crud'})` / `generate_crud_from_config` / `EsCrudPage`；查询/表格/弹窗/动作/分页/导出/权限/i18n/联动/多弹窗/自定义动作/行按钮显隐/跨页选择/嵌套字段/reactions/remote options | ✅ 已实现 | `packages/shared` schema/生成器、`packages/vue3/vue2/adapter-antdv`、`docs/cases`、`check:crud-*`、e2e；成熟 |
| 组件 | `EsForm` / `EsTable` / `EsDialog` / `EsCrudPage` / `EsErrorBoundary` / `SvgIcon` / `useDialog`；16 种 formtype；render 逃生舱；跨页选择；自适应高度 | ✅ 已实现 | 组件文档与示例；vxe 可选引擎；L1–L5 示例 |
| 引擎 | `options.engine: 'vxe'`（虚拟滚动/行内编辑/树/多级表头/合并/导出/工具栏）；`virtual` 约定 | ✅ 已实现（有边界） | `advanced/vxe-table`、AI 画廊 `engine-lab`/`org-tree-table`/`expand-row`/`grouped-report`；渲染性能未测 |
| 自由组合 | 片段（form/table/dialog）+ `useComposition` 运行时（refs/artifact、自动接线、页面事件、debug 三视图）；`generate_composition` / `composition@4`（`layout: stack|grid|tabs`、`component`、`slot`、`wires`、`guard`、`Page.vue`、host region、`claim`/`eject`） | ✅ 已实现（**有边界**） | `packages/core/composition-runtime.ts`、`packages/shared/scene/composition-v4*.ts`、单测/运行时一致性、`generate-composition.spec`；**不是任意画布/BI 大屏**；页面壳/多页路由生成不完整 |
| 片段拼装 | `generate_form` / `generate_table` / `generate_dialog` 片段产物 + 原生宿主页；片段不自取数 | ✅ 已实现 | `/fragment-dashboard`（三站同源产物、三端 9 片段）；`check:fragment-dashboard` |
| AI 工具链 | MCP **23 tools / 17 front-door**（`generate_scene` 前门、`generate_composition`、`read_page`、`validate_config`、`refine_config`、`esplus_claim`/`eject`、`doctor_page`、`generate_crud_from_config`、`patch_config`、`verify_artifact` 等）、10 个资源族（含 `esplus://host-protocol`、`esplus://conventions`/`types`）；CLI（create/validate/generate/patch/--ai）；`create-es-plus` 脚手架；本地规则引擎 / 宿主 LLM 路径 | ✅ 已实现 | `packages/mcp-server`、`packages/cli`、`check:host-protocol` 117、`AI-NATIVE-ARCHITECTURE.md`、MCP README；工具列表/文档需同步 |
| 契约与可验证性 | `artifact@3`（SHA-256 指纹、`regionHashes`、`generator.version` + 7 契约）；`patch@1`（add/remove/replace/test、stale-base/no-change、`$id`/renamed、区域最小）；`host-protocol@1`（状态机/ownership/preflight/runtime/preview/verify/next/budget）；`verify_artifact`；handoff/eject；debug 三视图；错误码目录 | ✅ 已实现 | `check:artifact-envelope` 308/308、`check:patch-roundtrip` 27、`check:artifact-ref` 21、`check:host-protocol` 117、`check:debug-catalog` 19；`useComposition({debug:true})` |
| 评测与质量 | eval 语料 239（留出 215）；definition95 **95.35%**（205/215；zeroEdit 182 + convergence 23）；coreRate 0.4744；fragments scoped 95.65%；vxeConfig 100%（3/3）；en 75.8%/91.1%；基线 **v9**；prompt `48093b349bbc2df3`；rescore parity 147；180 个 check:*；e2e 组合 11 条 / visibleWhen 2 条；单测 1725（排除 a19） | ✅ 已建立 | `__tests__/golden/last-accuracy.json` / `accuracy-baseline.json`、`check:eval-freshness`、`check:ratchet`；限制：**单模型（deepseek-flash）、固定语料、非业务正确率** |
| 三端与迁移 | Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI；同 schema；44 个跨渲染器契约类型；Vue2 EOL/迁移文档；三站真实渲染端 | ✅ 已实现 | 三站产品实拍、e2e 三端矩阵、`docs/guide/{vue2,migration,vue2-eol}`；**行为/结构一致，非像素一致**；Vue2 已 EOL |
| 工程/文档 | 单源 docs/recipes/quickstart/AI cases/composition/llms/sitemap/prerender/SEO/搜索/a11y；180 守卫；changesets；版本策略 | ✅ 大部分已实现 | 一致性 194/194；`check:site-claims` 等；**缺口**：a19 cwd 敏感、英文仅 4 篇、为什么/对比/路线图未更新、`check:prerender` 不在链、发布/CI 远端未在本环境验证 |
| 明确不做/边界 | 不做后台外壳/登录/路由守卫/布局（用模板/自有工程）；不做低代码平台/可视化拖拽/SaaS；不做任意 BI/大屏/画布；不绑定除 Element Plus / Element UI / Ant Design Vue 之外的 UI；SSR 仅声明式组件（命令式仅客户端） | ✅ 边界清晰 | `comparison.md`、`roadmap.md`、`fit-guide.json`、README「SSR 支持范围」；**需把「任意布局」边界改写为与组合一致** |

### 2.2 两条主线与共享契约（正确的产品心智模型）

```
                   ┌─ 整页 CRUD 主线 ─────────────────────────────────────────────┐
意图/自然语言 ──►  │ StructuredCrudConfig / surfaces ─► generate_scene('crud') /      │
                   │ generate_crud_from_config ─► Page.vue + CrudPageSchema + IR      │
                   │ （也可手写 EsCrudPage / Playground 调）                          │
                   └───────────────────────────────────────────────────────────────┘
                   ┌─ 自由组合主线 ───────────────────────────────────────────────┐
                   │ 片段 generate_form/table/dialog + component/slot + layout        │
                   │ （stack/grid/tabs）+ wires/guard ─► generate_composition@4       │
                   │ ─► Page.vue（useComposition 运行时）；或手写模板 + useComposition │
                   └───────────────────────────────────────────────────────────────┘
共同底座：同一套片段/运行时契约 · 同一套 artifact@3（SHA-256/regionHashes/generator/host）·
          host-protocol@1（state/ownership/preflight/verify/next/budget）·
          三渲染端（Vue3 EP / Vue3 AntDV / Vue2 Element UI）· 同一套 eval/守卫/文档单源

修改/验证闭环：
  · 整页 CRUD：read_page(IR/surfaces) → patch_config / patch@1（$id rename、diff、nextHash）
               → artifact@3 重新指纹 → verify_artifact → host 状态推进
  · 自由组合：read_page(compositionPlan) → 改意图/重生成（handoff base、claim/eject 保留宿主区）
               → verify_artifact；运行期用 useComposition({debug:true}) 看 resolution/wiring/dispatches
  · 共同：verify_artifact 只判不改；artifact 指纹不包含 host（host 是运行期协议，不是产物内容）
```

> 站点当前的「两条主路」只落在 `getting-started.md` 的一小节和 quickstart 的 hero 文案里；上图的修改/验证闭环在站点没有可视化/可运行示范，是 0.3 中 P0-4 的核心。

### 2.3 真正的护城河（以及它现在的短板）

| # | 护城河假设 | 证据（仓库内） | 短板 / 风险 |
| --- | --- | --- | --- |
| 1 | **一份配置跨三个渲染端**（Vue3+EP / Vue3+AntDV / Vue2+Element UI）且行为/契约有守卫与 e2e | 三站真实渲染端与产品实拍；e2e 矩阵；44 个跨端契约类型；`check:renderer-parity` 等；同一 schema 多端 | **多 UI 不是独有**：fast-crud 等已支持多 UI（antdv/EP/naive 等）；且三端不是「界面一致/只差一行 import」：tri-render 实测 antdv 中位差 17 行、Vue2 中位差 78 行；Vue2 示例仍未对齐；能力矩阵有 virtual（仅 vue3）/editConfig（仅 vxe）等硬差异。正确卖点是「同配置/同 pageSchema + 行为契约 + 按端适配」，不是像素/字节一致 |
| 2 | **AI 可验证交付闭环**：LLM 只写配置/意图；确定性编译；artifact 指纹；patch 可审 diff；`$id` 出处；host/verify；eval 可复跑 | 23 MCP tools（但 published 2.0.0 仅 19）、prompt/steering、eval 基线 v9、artifact@3、patch@1、host-protocol@1、verify_artifact、handoff/eject、debug、AI 画廊 claim/replay、180 守卫 | 站点几乎不可见、无活例；工作流缺 8 个工具；AI 画廊 origin/回放/per-site claim 失实；单模型/固定语料/非业务正确率（exactIntentFull 32.56%、zeroEdit 84.65%、core 47.44%）；无第三方审计；**且多数能力未发布**（published shared 2.0.0 仍 composition@3/artifact@2）——护城河目前只在 main 成立 |
| 3 | **两条主线 + 逃生舱**：整页 CRUD 不锁死，非标页可自由组合/嵌组件/slot/render，可 handoff/eject 接管 | `composition@4`、`useComposition`、render 逃生舱、handoff、`claim`/`eject`、fragment dashboard、AI 画廊多形态 | 站点自由组合展示几乎为零（composition@4 无运行页、无 e2e）；「不是任意布局」边界需讲清；多页壳/路由未实现且明确不做；不应把组合说成「任意布局」 |
| 4 | **工程可信度文化**：单源文档、180 守卫、e2e、eval、claim 阶梯、benchmark 诚实口径 | `check:consistency` 194/194、`GUARDS-INDEX`、`benchmark.md`「没测/没证明什么」、`last-accuracy` 徽章 | 守卫不保证叙事正确（why/comparison/roadmap、AI origin、三端口径、死链都是反例）；a19/英文/发布等工程尾巴需补；守卫多也可能拖慢迭代；不能把「守卫多」直接当用户价值 |
| 5 | **迁移与授权**：Vue2 EOL 路径、同 schema 平滑迁移、开源/本地/离线 MCP/无 LLM 依赖 | Vue2 指南/迁移/EOL、三站、CLI 离线规则、MCP stdio、本地 eval | Vue2 EOL 趋势使窗口变窄；**迁移只覆盖包重命名/原生 Element→es-plus/Vue2 EOL**，没有从其它 CRUD 框架或存量 SFC 的自动迁移（`ingest` 只吃 OpenAPI/JSON Schema/TS/SQL/sample JSON）；「换一行 import 成本接近 0」过度承诺；壳/路由/组件库仍需迁移 |

**一句话护城河（建议对外口径）**：  
> **不是「AI 会画页面」，也不是「多 UI 适配」，而是「中后台页面可以像配置一样被生成、像代码一样被审查、像契约一样被验证」，并且同一份配置在 Vue 2 + Element UI / Vue 3 + Element Plus / Vue 3 + Ant Design Vue 三端成立——把 AI 的不确定性关进确定性编译 + 指纹/补丁/验证/评测的笼子里。**

> 说明：护城河要成立，必须满足两个前提：① 相关能力**真的发布到 npm**（否则用户 `npx` 装到的是旧版）；② 站点/文档把「同一配置/同 pageSchema、行为契约、按端适配、能力差异、Vue2 示例状态」讲准，而不是宣称「三端只差一行 import / 界面一致」。这两点目前都未达成。

### 2.4 同类开源产品对比（按类别，只谈定位；不引用版本/性能数字）

> 说明：本轮外网搜索端点不可用；以下按公开定位与常见分类整理，代表项目链接供核对，细节以官方文档为准。发布前建议由市场/研发逐项复核并标注「截至日期」。

| 类别 | 代表项目（公开链接） | 它们强在哪 | 与 es-plus 的关键不同 | es-plus 的短板/不该比的地方 |
| --- | --- | --- | --- | --- |
| 后台模板 / 脚手架 | [vue-vben-admin](https://github.com/vbenjs/vue-vben-admin)、[soybean-admin](https://github.com/soybeanjs/soybean-admin)、[vue-pure-admin](https://github.com/pure-admin/vue-pure-admin)、[vue-element-admin](https://github.com/PanJiaChen/vue-element-admin)、Ant Design Pro 类 | 开箱即用的后台外壳：登录/路由/权限/布局/主题/示例页；一周内跑起来；生态与模板经验成熟 | es-plus 是**库**，不是模板/平台：不提供登录、布局、路由守卫；两者互补，不是竞品；es-plus 把「每个业务页」从手写变配置，并在已有工程里按需替换表单/表格/弹窗链 | 初建项目、要完整后台骨架时，模板更快；es-plus 不能声称「替代后台模板」 |
| 配置化 CRUD / 表单引擎 | [fast-crud](https://github.com/fast-crud/fast-crud)、[Avue](https://github.com/nmxiaowei/avue)、[form-create](https://github.com/xaboy/form-create)、[Formily](https://github.com/alibaba/formily) | 深耕配置化 CRUD（fast-crud/Avue）或表单（form-create/Formily）：生态成熟、字段/组件丰富、社区案例多；fast-crud 以配置式 CRUD 与超级表格为卖点 | es-plus 的差异：**同一 schema 跨 Vue2/Vue3/EP/AntDV**；CRUD 链 + 组合 + 运行时/契约 + AI 可验证闭环（patch/artifact/host/verify/eval）；但单个 UI 栈的 CRUD 深度/生态未必超过 Avue/fast-crud，表单深度不如 Formily | 不要比「表单最强/组件最多/生态最大」；不要暗示竞品没有 AI 或 MCP（需核实并写「截至日期/公开定位」）；表单重度场景应推荐 Formily 类 |
| 整页 JSON / 低代码平台 | [amis](https://github.com/baidu/amis)（JSON 整页 DSL + 平台）、Appsmith/ToolJet 类内部工具平台 | 覆盖整页/更大范围页面编排，带可视化搭建、组件体系与平台能力；面向不懂前端的人配页面；平台侧能力完整 | es-plus **不做平台/拖拽/自研组件**；渲染在 Element Plus/AntDV/Element UI 上；强约束 CRUD 链 + 两条主线 + 可验证交付；不是「低代码平台」替代品 | 任意布局/大屏/可视化搭建/非 CRUD 页面、无前端团队的自助搭建：amis/平台更合适；es-plus 的 `layout` 仅 stack/grid/tabs，不是任意画布 |
| AI 页面 / 前端生成器 | [OpenUI](https://github.com/wandb/openui)、[bolt.diy](https://github.com/stackblitz-labs/bolt.diy)、[onlook](https://github.com/onlook-dev/onlook)、[screenshot-to-code](https://github.com/abi/screenshot-to-code) 等；v0/Lovable 等闭源产品 | 自然语言/截图 → 任意 UI/全栈代码；起步快、创意探索强、视觉迭代顺；社区热度高；不局限后台 CRUD | es-plus 不生成自由代码，而是把 NL 约束为**配置/意图**，再用确定性编译器产出可运行、可 diff、可验证、可三端渲染的页面；优势是**可审/可改/可验证/可迁移**，不是「任意 UI 创作」；更适合已有 Vue 中后台、要求工程可控的团队 | 自由设计/营销页/React/非 Vue/非 Admin 工程、需要设计探索：AI 生成器更强；es-plus 的 AI 覆盖面目前以 CRUD/后台片段为主，10 个 AI 案例、215 条留出语料、单模型 |
| 通用 UI 组件库 / 表格引擎 | Element Plus、Ant Design Vue、Element UI、[vxe-table](https://github.com/x-extends/vxe-table) | 基础组件、设计系统、性能表格；覆盖所有 Vue 应用 | 不是竞品，是 es-plus 的底座/合作方（vxe 是可选引擎）；es-plus 解决「CRUD 页面怎么搭」 | 不应与组件库比组件数量/设计能力；es-plus 的组件视觉/交互受底座约束 |
| 自研基建 / AI 宿主工具 | 自研表单/表格引擎；Claude Code/Cursor 等宿主 | 自研可 100% 定制但成本高、留人风险；宿主 LLM 负责语义推理 | es-plus 是宿主 LLM 的「工具提供者 + 确定性落地层」，与 Claude Code/Cursor 互补；不自带 LLM | 不要声称「替代 Cursor/Claude」；自研高特异性场景仍可能更合适 |

**建议在 `comparison` 页新增的对比维度**：交付形态 / UI 栈绑定 / 整页 CRUD / 表单深度 / 自由组合 / 三端同 schema / AI 生成方式（代码 vs 配置）/ AI 可验证闭环 / 修改与 provenance / 后台外壳 / 生态成熟度 / 迁移路径。每个类别必须写「它在哪比我们强」；项目/特性需带「截至日期」与官方链接。

### 2.5 目标用户与痛点场景（JTBD）

| 场景 | 触发/痛点 | 现在怎么做 | es-plus 的解法 | 站点证据现状 |
| --- | --- | --- | --- | --- |
| A. CRUD 密集型后台 | 20+ 个「查询+表格+弹窗」页面，反复复制；分页/权限/i18n/后端映射横切改动要改 N 页 | 模板复制；自研引擎；低代码平台 | 整页 CRUD 配置 + 联动/权限/i18n/自定义动作；横切改一处 | ✅ 强（旗舰/AI 画廊/配方/Playground）；◐ 缺完整源码/改动闭环 |
| B. Vue2 迁移 / 多渲染端并存 | Vue2+Element UI 要迁 Vue3；团队分裂为 Element Plus 与 AntDV；逐页重写成本高 | 重写/双份代码；长期冻结 | 同一 schema 三端；先迁配置再换壳；Vue2 过渡 | ◐ 有文档/三站/es-eui；「成本接近 0」过度承诺；缺迁移案例/步骤演示 |
| C. AI 生成后台页但要求可控 | AI 写出来不敢合：幻觉 API、风格散、改不动、没人验；review 比手写还累 | 手写；AI 生成后大改；只做原型 | LLM 只写配置 → 确定性编译；artifact/patch/$id/verify/host；eval 与 claim 阶梯；可 diff 可审 | ◐ AI 工坊/画廊/workflows 强；patch/verify/host/闭环不露脸 |
| D. 非标多区块页面 | 工作台/看板/详情页：表单+表格+弹窗+图表/自定义组件混排；纯 CRUD 装不下，低代码又锁死 | 手写胶水/拼组件；放弃复用 | 自由组合：layout（tabs/grid/stack）+ component/slot + wires/guard；可生成也可手写 `useComposition`；可 handoff/eject | ❌ 站点几乎不可见；只有静态检视 + 三片段示例 |
| E. 多团队/平台标准化 | 各团队 CRUD 规范不一，权限/i18n/主题/后端协议各写一套；审查难 | 规范文档 + 自研脚手架；代码评审 | 配置成为可评审对象；单源规则/契约/守卫；三端统一 | ◐ why/fit 提及；站点缺能力地图与「团队落地」路径 |
| F. 外包/方案商交付 | 重复造轮子、交付后维护难、客户要求可接管 | 模板/自研；交付后脱管 | 配置驱动 + handoff/eject/claim；宿主可接管；离线/本地 MCP | ◐ handoff/eject 在文档/配方/工作流有；站点无故事 |
| G. 内网/离线/合规 | 不能用外部 AI 服务/数据不能出网 | 不用 AI；纯手写 | 本地规则引擎 + 本地 MCP/CLI；宿主 LLM 可选 | ◐ why 提到离线；站点缺独立「离线/部署形态」说明 |

**不适合的场景（应明确写出）**：营销页/官网；任意 BI 大屏/画布/拖拽编排；重度表单产品（Formily 更合适）；不用 Element Plus/Element UI/AntDV 的团队；一两张表单的小项目；完全不接受配置驱动的团队；要求 AI 自由生成任意界面。

### 2.6 明确边界（不应宣传 / 需要如实标注的能力）

| 领域 | 现状 | 对站点/宣传的含义 |
| --- | --- | --- |
| 后台外壳 / 多页路由 | 不提供登录、菜单、布局、路由守卫；多页路由壳/项目壳生成不是产品能力；`create-es-plus` 是示例脚手架；生成的是可挂载的 `Page.vue`/组件 | 不要写「生成完整后台」「自动路由/壳」；在组合工作台中展示「如何把 Page.vue 挂进你的路由」，并明确壳由宿主负责 |
| 表单能力 | 不做表单数组/子表单；嵌套仅一层 `children`；复杂表单深度不如 Formily | 对比页/边界页应写清；表单为主的产品推荐 Formily 类 |
| 表格能力 | 复杂表格（行内编辑/导出/汇总/键盘/树/合并/虚拟滚动）主要走 vxe；antdv/vue2 无虚拟滚动；多列排序/行拖拽/懒加载树不完整（懒加载树仅 vxe 标志 + 宿主 loader）；静态树/合并/展开/跨页选择已有 | 不要写「全表格能力三端一致」；用三端能力矩阵列出差异（virtual 仅 vue3、editConfig 仅 vxe 等） |
| 批量事务 / 批量栏 | 批量动作/审批由宿主实现；无跨请求事务 | 旗舰案例的批量审批是宿主请求，不要暗示 es-plus 提供事务 |
| 后端鉴权 / 数据权限 | 仅 UI fail-closed（按钮/行/列权限），后端鉴权与数据权限仍是宿主责任；文档未把安全边界写足 | 在权限文档/旗舰案例写「UI 权限不是安全边界」；避免「权限全链路」被读成后端安全 |
| 任意布局 / 大屏 / 移动端 | 组合支持 stack/grid/tabs + component/slot，不是任意画布/BI/拖拽编排；无移动端卡片模式；键盘网格（行不可聚焦）未做 | 明确「多区块/受限布局可以，任意大屏/画布不做」；不要用「任意布局」 |
| 渲染性能 / 三端像素 | 无渲染性能基准（未测）；无三端像素级快照；三端行为/结构契约一致，视觉随组件库且存在差异 | 保留 benchmark「没测」；三端宣传改为「同配置/同 pageSchema + 行为契约 + 按端适配 + 能力矩阵」 |
| SSR | 声明式组件可 SSR；`useDialog` 等命令式仅客户端；dialog/assertClientSide 有测试 | 若有 SSR 宣传，附 README 的精确范围；不要笼统写「支持 SSR」 |
| 迁移 | 仅包重命名、原生 Element→es-plus、Vue2 EOL 指南；无其它 CRUD 框架/存量 SFC 自动迁移；`ingest` 仅 OpenAPI/JSON Schema/TS/SQL/sample JSON | 迁移页写清「能复用什么、仍要改什么」；删除「换一行 import 成本接近 0」 |
| AI 评测 | 单模型（deepseek-flash）、固定 golden 语料（239/留出 215）、非业务正确率；`definition95` 混合 zeroEdit + 脚本化收敛；`exactIntentFull 32.56%`；弱维 permissions 40%、tableBtns 48%、operationColumn 60%、membership 64.65%、dataOptions 52.94%；compile 100%（453/453）、typecheck 99.58%（238/239） | 首页/why 不可把 95.35% 说成「可用率/准确率保证」；用 README/benchmark 的四口径 + 0/1/3 轮定义；展示弱维与失败样例；不得写「CI 保证真的能跑」 |
| 发布态 | 112 份 changeset 未消费；npm latest 旧（shared 2.0.0、mcp 2.0.0、vue3 1.9.0、core 1.5.1）；published shared 2.0.0 仍是 composition@3/artifact@2，published mcp 2.0.0 仅 19 工具 | 发版前：站点/README 必须标「main 未发布，npm 安装的是旧版」或先发版；安装命令/徽章/版本脚注以已发布版本为准 |

> 这些边界不是缺点，而是「选型诚实」的一部分；当前 `fit-guide`/`benchmark`/`comparison` 已经写了一部分（比如 +19.4% 反例、没测项、什么场景不要选），应把它们统一收进 `comparison`/`capabilities` 与新 `ai-delivery` 页，并用守卫防止旧话术回流。

---

## 3. 三站点现状盘点

### 3.1 主站 `es-plus-docs`（Vue 3 + Element Plus）

- 路由：18 个视图（`/`, `/quickstart`, `/cases`, `/flagship-approval`, `/ai-generated`, `/ai-gallery`, `/ai-gallery/composition`, `/ai-gallery/workflows`, `/fragment-dashboard`, `/native-vs-ai`, `/ai-gallery/:id`, `/guide/:name`, `/components`, `/components/:name`, `/advanced/:name`, `/version-matrix`, `/playground`, `/ai-crud`, 404）。
- 导航：顶栏 7 项（首页/指南/组件/高级/案例/AI/Playground）+ 侧栏 **8 组 42 项** + 页脚 + 搜索 + 主题 + 中英切换 + GitHub + 三站切换。
- 侧栏分组现状：
  - **快速开始** 7：30 秒上手、快速开始、安装、使用指南、整页 CRUD 指南、实战配方、为什么是 ES-Plus
  - **核心案例** 5：核心案例总览、旗舰案例、AI 生成、useDialog、高级联动
  - **组件 API** 7：组件总览、EsForm、EsTable、EsCrudPage、EsErrorBoundary、SvgIcon、Playground
  - **引擎** 1：vxe-table
  - **AI 工具链** 3：MCP Server、CLI、AI CRUD
  - **AI 证据** 5：AI 案例画廊、组合画廊（三端）、MCP 工具工作流、片段拼装看板、原生·手写·AI 对照
  - **生态** 6：Vue 2 指南、AntDV 适配器、迁移指南、权限与 i18n、Schema 接入、变更日志
  - **关于** 8：FAQ、与其它方案对比、性能与准确率基准、路线图、版本矩阵、Vue 2 支持周期、贡献指南、上线检查清单
- 内容强项：首页证据/实拍/适配决策卡、旗舰案例（完整 schema + 实跑 + 成本 + 边界）、AI 生成页、AI 画廊（10 例 claim/replay/下载/运行）、AI 工坊（trace/preview/code/replay）、组合画廊（18 例数据+代码）、工具工作流（15 次真调用）、片段拼装看板、原生 vs AI 三栏实测、benchmark 的诚实口径、recipes 10 配方、AI 生成 + MCP + CLI 文档、三端产品实拍。
- 内容弱项：quickstart 语义错误与主线缺失（见 §4.2）；自由组合无运行示例；AI P2 契约/闭环不露脸；why/comparison/roadmap/README/品牌口号旧；导航分组错位；`/components/es-dialog` 不在侧栏；英文仅 4 篇；部分页面（/version-matrix、/native-vs-ai、/ai-gallery/workflows）入口深。

### 3.2 `es-pc`（Vue 3 + Ant Design Vue）

- 31 条路由（含 404）：首页、快速上手、30 秒、核心案例、旗舰、AI 生成、片段看板、原生对照、AI 画廊、组合画廊、工作流、recipes、上线检查、FAQ、对比、基准、路线图、Vue2 EOL、组件总览、EsForm/EsTable/EsDialog/EsCrudPage/EsErrorBoundary/SvgIcon、高级、vxe、AI 工具链、Playground。
- 导航：**纯侧栏**（`DocLayout.vue`），无顶栏主导航；侧栏为「平铺 + 4 个子菜单」：首页、核心案例、案例与证据（5）、旗舰案例、AI 生成、组件总览、快速上手、实战配方、上线检查清单、生态与对比（5）、30 秒上手、组件（6）、高级（2）、AI 工具链、Playground。
- 定位表达：首页 hero 用同一 `brand.positioning/slogan`（「中后台 CRUD 的配置层」），但身份行/产品实拍是 AntDV；无 `why-es-plus`、无「两条主线」、无 AI 工坊；`Guide` 是手写 AntDV 接入页；`AiTools` 是 AI 工具链说明页。
- 强项：渲染端身份、AntDV 组件/高级/组合画廊/recipes/quickstart/三端案例齐；真实构建产物 + e2e 子站项目；与主站共享单源数据；`EsCrudPage` 有 11 个示例、`/guide` 第一张下一步卡片就是「跑通第一个 CRUD 页面」。
- 弱项：侧栏排序/分组混乱（「30 秒上手」在「生态与对比」之后；「快速上手」与「30 秒上手」分离；「组件总览」与「组件」分离；Playground/AI 工具链/用例扁平）；**首页桌面端无主导航**（`is-landing` 隐藏侧栏，顶栏无主导航，只剩 CTA + 页脚）；路由名→菜单 key 映射缺 10 个（recipes/checklist/components/5 个 AI 证据入口+详情/Playground），这些页 active 态回落「首页」；无自由组合运行示例（只有静态画廊）；AI 能力展示弱（无 AI 工坊/可验证交付）；缺 why/两条主线/迁移/版本矩阵/贡献/变更；导航组名与主站不一致；hero 旧叙事；共享 recipes 代码写死 Vue3/EP，与 AntDV 站不符。

### 3.3 `es-eui`（Vue 2 + Element UI）

- 42 条路由：首页、Guide（Introduction/Installation/Quickstart/Recipes/GoLive/Faq/Comparison/Benchmark/Roadmap/Vue2Eol/Configuration/Theme/I18n/DeveloperGuide）、Components（Overview/Installation/Quickstart/Table/TableColumns/TableEditing/TableBusiness/Vxe/Form/Dialog/CrudPage/ErrorBoundary/SvgIcon/Combination）、案例与证据（QuickStart/Cases/Flagship/AiGenerated/FragmentDashboard/NativeVsAi/AiGallery/AiGalleryComposition/AiGalleryWorkflows/AiGalleryCase/AiTools/Playground）。
- 导航（**以源码为准，`site-structure.md` 已过期**）：**顶栏 5 项**（首页/快速开始/组件/AI 工具链/Playground；另 GitHub/搜索/站切换）+ **全站左栏 7 组/39 项**（`App.vue` 渲染 `NAV_GROUPS`，`DocShell` 只负责正文 chrome）+ **右栏 TOC**：
  - 快速上手（5：30 秒上手、快速开始、安装、上线检查、实战配方）
  - 核心案例（4：案例总览、旗舰案例、AI 生成、Playground）
  - 案例与证据（5：AI 案例画廊、组合画廊、工具工作流、片段拼装看板、原生对照）
  - 开发指南（7：指南/FAQ/对比/基准/路线图/Vue2 EOL/配置）
  - 进阶（3：主题/i18n/开发者指南）
  - 组件（DOC_NAV 的起步 + 组件条目）
  - AI 工具链（1：AI 工具链总览）
  - `docs/internal/site-structure.md:49-51` 仍写「顶栏 7 项 + 页内目录 / DOC_NAV 27」，与 HEAD 不符（P1 文档漂移）。
- 定位表达：顶栏下有「Vue 2 + Element UI 渲染器文档；完整文档见主站」提示条；hero 同旧品牌定位；Vue2 相关文档（vue2/eol/migration/configuration/theme/i18n/developer-guide）比 es-pc 更深；Vue2 迁移门户潜力最大，但首页/导航没有以「迁移」为主线；首页全文无 EOL/2023 字样，EOL 只在 `/guide/vue2-eol`。
- 强项：Vue2 组件/指南/主题/i18n/组合/组合导航较完整；三站同源 recipes/quickstart/组合/案例；`DocShell` 左栏+右栏 TOC 适合深层文档；离线/本地站。
- 弱项：**安装页「按需引入（推荐）」不可执行**（`es-eui/src/views/guide/installation.vue:240-292` 教 `babel-plugin-component` + `@es-plus/vue2/lib`/`theme-chalk`，但包只发 `dist/`，无 `lib/`/`theme-chalk`，且缺 `dist/style.css` 与 `@vue/composition-api` peer 说明）；介绍页「14 控件类型」（实际 16）、「0 依赖负担」（实际有 peer）、版本时间线停在 1.4（实际 vue2 1.6.1）；缺整页 CRUD 入门路径（`quickstart` 的下一步只到表格/表单/弹窗/配置；`EsCrudPage` 仅 2 例，es-pc 11 例）；无 AI 工坊/版本矩阵/贡献/变更；无自由组合运行示例（仅静态组合画廊）；顶栏「首页」在所有页常亮（Vue Router 3 前缀匹配）、`/ai-gallery` 在组合/工作流也亮；裸 `/component` 无默认子路由；`/guide/quickstart` 与 `/component/quickstart` 同 SFC 双路由；`/components` 在 DOC_NAV 却未包 `DocShell`；hero/导航未突出 Vue2 迁移；名称与主站漂移。
- 共享内容与介绍页数字未由包真相生成/守卫覆盖（`check:site-claims` 只匹配「N 种控件」，抓不到「14 / 控件类型」拆成两元素）。

### 3.4 三站分工与共享资产（应保留/强化）

| 维度 | 主站 | es-pc | es-eui |
| --- | --- | --- | --- |
| 角色 | 决策入口 + 能力全景 + AI 原生 + 规范文档 | AntDV 渲染端门户 | Vue2 + Element UI 迁移门户 |
| 导航模型 | 顶栏 + 侧栏（8 组/42 项） | 纯侧栏（4 子菜单 + 平铺；首页桌面无主导航） | 顶栏 5 项 + 全站左栏（7 组/39 项）+ 右栏 TOC |
| 品牌/hero | 旧：一份 JSON 生成整页 CRUD | 旧：中后台 CRUD 的配置层（身份行是 AntDV） | 旧：同左（身份行是 Vue2/EUI） |
| 组件 API 深度 | 全量 API + 能力边界 | 渲染端差异 + 边界（EsCrudPage 11 例） | 渲染端差异 + 边界 + 更多指南（EsCrudPage 2 例） |
| 页面/案例 | 最全（18 视图 + 26 docs） | 31 路由（共享生成数据） | 42 路由（共享生成数据 + 更多指南） |
| 共享单源 | doc-meta/registry、recipes、quickstart、AI cases、composition gallery、品牌 slogan、fit-guide、产品实拍、footer | 同左 | 同左 |
| 缺失（相对主站） | — | why、两条主线、组合指南/工作台、AI 工坊、AI 可交付、迁移、版本矩阵、贡献、变更 | AI 工坊、版本矩阵、贡献、变更、为什么（主站有）、自由组合指南/工作台 |

**结论**：共享机制（生成物 + 守卫）做得好，问题主要在**叙事、导航与「已发布/未发布」状态没有跟着能力升级**；三站手写壳层（Home/菜单/hero/Guide/AiTools/安装/介绍）仍是旧故事，且存在与源码不符的安装/数字/渲染端示例。修主站单源文档会同步改善子站，但**导航/首页/安装/介绍/样例包名必须分站处理**。

---

## 4. 关键发现与问题清单

> 严重级别：**P0** = 阻断理解/事实错误/核心主线缺失；**P1** = 明显缺口、错位或误导；**P2** = 优化项。  
> 证据以当前 HEAD 为准；行号可能随修复移动，修复时以文件名为准。

### 4.1 两条主线（用户最关心的问题）

#### 4.1.1 P0：quickstart「两条主路、四个案例」不成立

`docs/product/quickstart-cases.json` 的 4 个案例实际是：

| 案例 | 实际是什么 | 站点路由 | 代码/链接问题 | 级别 |
| --- | --- | --- | --- | --- |
| ① 配置化表单 | 单个 `EsForm` 片段 | `/components/es-form` | 片段配置示例，`statusOptions` 等为示意变量；可接受 | P2 |
| ② 配置化表格 | 单个 `EsTable` 片段 | `/components/es-table` | **`btns: [{ label:'编辑', type:'edit' }]` 不是真实 API**：`EsTable` 的 `btns` 形如 `{ name, type:'primary'|'danger', clickEvent, hidden }`（`components/examples/table/RowActions.vue:126-132`；`component-doc.data.ts:295`「行操作按钮 `[{ name, type?, clickEvent? }]`」）。`type` 是按钮视觉类型，不是动作名；`label` 应为 `name` | P1 |
| ③ 编程式弹窗 | `useDialog` 片段 | `/advanced/use-dialog` | `%PKG%` 由 `gen-site-data` 按站点替换（生成物已确认，不是 404 文案）；`render: () => h('p', ...)` 未 import `h`，属示意 | P2 |
| ④ 自由组合（useComposition） | 声称是「自由组合」主路 | 三站均 → `/ai-gallery/composition` | **代码是过期 API**：`const { resolution } = useComposition({ name:'OrderWorkbench', nodes: [{ id, scene, intent }, ...] })`。真实 `UseCompositionOptions`：`nodes: { [id]: { artifact:'form'|'table'|'dialog-component'|'component'|..., ref|open, role?, rowActions?, manifest? } }` + `emit?`（`packages/core/src/composition-runtime.ts:157-175`；示例 `components/examples/advanced/UseComposition.vue:36-46`）；`resolution` 仅在 `debug:true` 时出现在 `debug.resolution`，返回值本身没有 `resolution`；`name` 也不是选项。`component/slot` 在运行时不长这样（生成侧才是 `kind:'component'|'slot'` + `layout`）。**没有整页 CRUD 案例**：①–③ 是三个片段，不是「整页 CRUD」；hero 却写「两条主路：整页 CRUD 与自由组合」 | **P0** |

- 守卫失职：`scripts/check-quickstart-routes.mjs:49` 只断言 `comp.code` 包含 `useComposition` 和 `nodes`；L46-47 只断言三站路由等于 `/ai-gallery/composition`。它无法发现 API 过时/链接误导。对比：`check:recipe-catalog` 在评审轮已补强为「5 JSON 过生成器零告警 + 5 TS 对真实 API」，110 项；**quickstart 没跟上**（仍是 70 项 token 检查），所以同一类错误在 recipes 修掉、在 quickstart 留着。
- 链接误导：quickstart 写「完整实现见下方链接」，但组合案例落到 `/ai-gallery/composition` —— 该页自己写明「本页不运行生成的页面；『三端可交互』的主张在 S1 案例里由 e2e 承担」（`AiComposition.vue:20-23`），它是 18 例**数据检视页**，不是可运行的组合实现；`useComposition` 的手写示例在 `/advanced/linkage#demo-use-composition`，未从 quickstart 链接。
- 结论：用户按「两条主线」的入口进入，看到的仍是「三个组件片段 + 一个跑不起来的组合数据页」；**整页 CRUD 主线在 quickstart 零案例，自由组合主线的代码和链接都不成立**。这是当前站点对「两条主线」最直接的反例。

**修复方向**（详见 §5.3）：要么改成「两条主路 × 2 个案例」——
- 整页 CRUD：① 配置 → 整页（UserManage/合同审批最小配置 + 链接 `/demos/crud`）；② AI 一句话 → 整页（AI 生成）；
- 自由组合：③ 生成式组合（`generate_composition`：layout + component + slot + 片段 → 链接 `/demos/composition`）；④ 手写组合（`useComposition`：片段 + refs + emit → 链接 `/guide/composition` 或 `/advanced/use-composition`）；
或保留 4 案例但把标题改成「两个片段 + 两条主路」，并**真正放一个整页 CRUD 案例**。同时把 ② 的 `btns` 改成真实 `{ name, type, clickEvent }`，④ 换成真实 `useComposition` API，并给 quickstart 加语义守卫 + e2e 链接检查。

#### 4.1.2 整页 CRUD：展示很强，但缺「单页完整故事链」

已有一手证据很扎实：

| 页面 | 可运行 | 完整配置 | 生成源码/产物 | AI 路径 | 修改闭环 | 验证闭环 | 三端 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/flagship-approval` 合同审批 | ✅ 真跑 | ✅ 完整 schema（1 个 `<pre>`） | ◐ 只有 schema，无生成 `Page.vue`/IR/artifact | ❌ 手写 JSON 案例 | ❌ | ◐ 有边界说明，无 verify/host | ✅ 三站同源 + 实拍 |
| `/ai-generated` 采购申请 | ✅ 真跑 | ✅ schema JSON + 方法/产物 | ◐ 有「产物」段，但未展示完整 SFC/IR/artifact | ✅ 记录模型/尝试/单句需求 | ❌（`purchase-approval` 的冻结配置历史缺失，manifest 标 `unavailable`） | ◐ 实测/边界 | ✅ |
| `/ai-gallery`（10 例） | ✅ 8 个可跑（2 专属页） | ✅ 冻结配置可下载/重放 | ◐ 通用宿主运行，无 SFC/IR/artifact | ✅ claim/replay 清单 | ❌ | ◐ 有 claim 与专属守卫；e2e 覆盖子集 | ✅ |
| `/ai-crud` | ✅ | ✅ 生成/预览/JSON/code | ◐ 有 code/preview，无 IR/envelope | ✅ trace（工具调用/校验/生成） | ❌ 无 patch/verify 步骤 | ◐ validate/refine | ✅（target 切换） |
| `/playground` | ✅ | ✅ 配置编辑实时预览 | ❌ 仅预览，无生成源码/产物 | ❌ | ❌ | ❌ | ❌（主站 EP；子站 iframe） |
| `/guide/recipes`（10） | ❌ 文档 | ✅ 配置/TS 片段（评审轮已校验 JSON 零告警 + TS API） | ❌ | ◐ 配方 7/8 讲 patch/handoff | ◐ 配方 7/8 讲 | ❌ 无 verify | ✅ 三站同源 |
| `/cases` L1–L5（15） | 链接到各组件/高级示例 | —（链接式） | — | — | — | — | 三端链接 |
| `/fragment-dashboard` | ✅ | ❌ 无整页 CRUD schema | ✅ 三个片段产物（非整页） | ◐ 片段工具 | ❌ | ◐ `check:fragment-dashboard` | 三站（es-pc claim 停在 compile） |
| `/native-vs-ai` | ✅ | ❌ 对照源码 | — | ◐ | — | — | ✅ |

**补充强项**：`/components/es-crud-page` 有 **12 个手写示例（Basic→FullBusiness，含 delete、多弹窗、权限、导出、IR）**，每个都有完整 SFC 源码 + 实时预览 + 复制/在线试（`component-doc.data.ts` / `components/examples/crud-page/*`）——这是全站「完整代码展示」最好的部分，但它没有**生成源码 / AI 来路 / 三端对照 / patch/verify**，与旗舰、AI 生成、AI 画廊各自为政。另：`getting-started.md:19` 写「`StructuredCrudConfig` 交给 `es-crud-page`」不准确——实际要先用 `generateFromConfig` 编译成 `CrudPageSchema`/IR（或走 `generate_scene`），页面组件吃的是编译产物；「两条主路共用同一套片段与运行时契约」也说过头了：两条线共享的是基础组件/渲染器/契约底座，但各有自己的生成与运行时契约（整页 CRUD `CrudPageSchema`/IR；组合 `compositionPlan`/`useComposition`）。

**缺口**：全站没有一个页面把「意图/最小配置 → 完整配置 → 生成物（`Page.vue` + `CrudPageIR` + `artifact@3` envelope + `host`）→ 真运行 → 改一次（`patch_config`/`$id` rename）→ 验一次（`verify_artifact`/host 状态）→ 三端」串成**一条可走的链**。目前的强项是「页面能跑、schema 可看、案例可下载、组件示例可复制」，弱项是**生成代码的完整展示、修改/验证闭包、产物契约的可视化**。这正好是「AI 时代敢不敢合并」的关键，也是 `why-es-plus` 口头承诺但站点没演示的部分。`/ai-crud` 的多轮改写只有按 prop 的 `config_diff`，没有 `patch_config`/$id/`verify_artifact`；`/ai-gallery` 只下载配置，不展示产物指纹/IR；`/components/es-crud-page` 只有手写示例。

另外，**整页 CRUD 的进阶能力多数有证据但入口分散**：
- 跨页选择 / 批量审批 / 行级权限 / 列级权限：旗舰案例覆盖（强）；
- 树表 / 展开行 / 分组报表 / 合并单元格 / 引擎切换 / 行内编辑：AI 画廊 `org-tree-table` / `expand-row` / `grouped-report` / `engine-lab` 覆盖（强）；
- 多弹窗 / 条件必填 / 码值标签 / 行权限：`purchase-approval`、`employee-roster`、`order-batch` 等（强）；
- 自定义动作 / 审批：配方 3 + 旗舰；多弹窗：配方 4 + purchase；权限/i18n：配方 9 + 旗舰；后端接管：配方 10 + `legacy-erp-api`；嵌套字段/远程下拉/`visibleWhen` 等：文档/示例/子站/配方，全站无独立「完整示例页」引导，需要靠搜索/交叉链接发现（P1）。
- 数据层：所有线上 demo 都是 mock/本地数据（`flagship-approval.mock.js`、`mockHttp`、`demo-http.ts` 等）；`defineCrudService` 接真实后端只在文档/配方 10；站点的「AI 生成→合并进代码库」应明确标注「站点 demo 使用本地数据；真实接后端看 recipes 10/defineCrudService」，避免读者误以为线上页面在跑真实接口（P1，当前宣称/边界需写清）。

#### 4.1.3 自由组合：源码重磅，站点几乎「没上线」

**源码实际能力**（证据）：
- `composition@4`：`layout: stack | grid | tabs` + `regions[{ id, children }]`（children 可含节点 id / `@slot`）；不透明 `component`（`importFrom`、`manifest.exposes/emits`）、`slot`、`wires`（含 `when.rowAction`/`to.model`/`guard`）、`Page.vue` 生成、host 区/handoff（`packages/shared/src/scene/composition-v4.ts:18-133`、`composition-v4-emit.ts:248-374`、`generate-composition.spec.ts`、`host-protocol.spec.ts`）。
- `useComposition` 运行时：`{ id: { artifact, ref, role, rowActions, manifest } }` + `wires` + `emit` + `behavior` + `debug`；解析 `resolution` / 接线 `wiring` / 派发 `dispatches` 三视图；`rowActionHandlers`、`componentHandlers`、`open`、`refresh/reload`、`expose`（`composition-runtime.ts:157-204`）。
- 单测/一致性：`composition-runtime.spec.ts`、`composition-component.spec.ts`、`composition-guard.spec.ts`、`composition-runtime-parity.spec.ts`、`generate-composition.spec.ts`；18 例组合画廊数据由 `compositionFacts()` 计算，与评测同一函数。

**站点实际展示（比「不足」更严重：`composition@4` 在站点是零展示）**：
- `/ai-gallery/composition`（主站 / es-pc / es-eui）：**18 例是 CRUD 多面归并**（6 逻辑案例 × 3 端，3 种 shape：full / table+form / form+dialog），不是 `composition@4` 的 layout/component/slot。page 形状由 `composeCrudConfig→generateFromConfig` 得到，生成物只有 `export const pageSchema = {...}`（**没有 `Page.vue`**）；form+dialog 走旧 `generate_crud` 无表分支（`scripts/gen-composition-gallery.mjs:255-269,317-337`）；`layout`/`component`/`slot`/`wires`/`guard`/`importFrom`/`regions` 在生成数据里 **0 命中**。页面是数据检视（surfaces / 成员关系 / checks / pageSchema / 可展开部分旧 `product.code`），明确「本页不运行生成的页面」；`AiComposition.vue:21-23` 称「三端可交互由 S1 e2e 承担」不成立（S1 是 CRUD）。**它既不是自由组合主线示例，也不是 v4 组合的演示**。
- `/advanced/linkage#demo-use-composition`：`UseComposition.vue` 3 个片段（FilterFormFragment / UsersTableFragment / EditDialogFragment）+ `useComposition` + 页面事件；真实运行，但只是「三片段」最小示例（form + table + dialog-component；派生 query/reset→reload、row-action#edit→open、submit→save、onSuccess→refresh）；无多表 master-detail、无 layout/tabs、无 component/slot（组件节点只在配方/测试）、无 guard、无显式 wires、无 debug；它是 `/advanced/linkage` **27 个示例中的第 25 个**，没有独立页面（`/advanced/use-composition` 访问落到 AdvancedDoc「未找到」）；**全仓没有该示例的 e2e**（只有 `check-example-self-contained` 静态守卫与单测）；es-pc/es-eui 无常驻示例。
- `/fragment-dashboard`：**宿主手写页面** + 三个生成片段 + 原生 SVG 图表；证明「片段拼装」与「不被 DSL 锁死」，但不是 `useComposition` 多区块，也不是 `generate_composition` 的 `Page.vue`；es-pc 上 claim 停在 compile（无 e2e）。其 `knownGap`「片段之间没有编排契约」已因 useComposition 过时。
- `/ai-gallery/workflows`：handoff/claim/eject 工作流证据（15 次真调用）；不含 layout/component/slot 运行；也不含 `generate_composition`/`patch_config`/`verify_artifact`/`read_page`。
- 配方 5/6/7：运行时片段、组件、handoff 配方（评审轮已修正为真实 API/生成侧边界），仅文档。
- 生成器/测试侧：`composition@4` 有单测、运行时一致性、24 条离线组合页 eval（`composition-page-cases.mjs`）与文档；但**站点没有运行任何 `composition@4` 生成的页面，也没有浏览器 e2e**；`generate_composition` 在站点只在 MCP 文档/配方注释/workflows 的 detect 文案里出现。
- e2e：`__tests__/e2e-runtime/tests/composition.spec.ts` 11 条 / 48 断言**全部针对检视页 DOM**（默认项、形状/案例/目标切换、checks、成员矩阵、pageSchema、展开源码、下载、18 例 verdict）；**没有渲染任何生成的组合页、没有 `useComposition` 运行时交互、没有 layout/component/slot/guard 断言**。
- 真正的多区块/自定义布局在站点并非完全没有，但走的是**另一条路**：`/advanced/linkage` 的 26 个手写示例（MasterDetailFlow / AdminPage / VirtualTableCrud / FormTableDialog 等）与 `/fragment-dashboard`（3 生成片段 + 宿主布局 + e2e）；它们不是 `composition@4`、不是 `useComposition`、也不生成页面壳/路由；`Page.vue` 只是可挂载组件，**全仓无多页路由壳/登录/菜单生成器**（产品也明确不做）。

**结论**：对用户的问题「自由组合（多区块 / 自定义布局）是否有完整详细的示例功能代码展示，通过案例演示及 AI 生成器能力完整体现」——**答案是否定的，且比「缺一个完整示例」更严重：`composition@4` 在站点零运行、零展示；`useComposition` 只有一个无 e2e 的三片段示例；18 例画廊是旧形状的 CRUD 归并数据检视**。同时，主站与子站导航把它塞进「AI 证据 / 案例与证据」，进一步削弱了「第二条主线」的可见性。

这不是小修补能解决的：需要新增「运行中的组合工作台」页面（主站 + es-pc；es-eui 视 Vue2 内联支持）+ 组合指南 + 运行 e2e + 生成物代码展示；并把 18 例检视页降级为「事实/一致性验证」子页（保留价值，但不再充当主线入口）。源码侧需确认/补齐：站点内运行生成 `Page.vue` 的构建接入、数据 mock、e2e；`tabs` 布局在站点外壳里的样式；多页壳/路由只做「挂载说明」，不夸大为自动 scaffold（见 §5.3、§5.10）。

#### 4.1.4 AI 生成器与可验证交付：证据强，但「护城河」没被讲成故事

**做得好的**：
- `/ai-crud`：preset + 自然语言 + 本地规则/LLM 双路径 + trace（工具调用/校验/生成）+ preview + code + JSON + replay + target 切换；是目前最能体现「AI 协作流程」的页面。
- `/ai-gallery`：10 例，claim（measure/compile/execute）+ replay（frozen-config/handcrafted/unavailable）+ 下载 + 通用/专属宿主；`purchase-approval` 明确标「历史产物无法机械重放」——诚实。
- `/ai-gallery/workflows`：5 条链、15 次真 handler 调用、14 个工具覆盖；含 handoff/claim/eject。
- `/fragment-dashboard` + `/native-vs-ai`：实测与对照。
- `benchmark`：口径、日期、命令、「没证明什么」「渲染性能没测」——这种诚实应保留。
- README 徽章：heldout 定义 + 语料量 + 不横向比较模型；`why-es-plus` 7.x 对 MCP/CLI/E2E 有较长说明。

**没讲出来/讲旧的**：
1. **P2 契约几乎不在读者路径上**：`patch@1` / `$id` / `artifact@3` / `host-protocol@1` / `verify_artifact` / `handoff` / `debug` 只出现在 `crud-page.md`（§增量修改）、`usage.md`（错误码/组合页）、`cli.md`（patch）、`mcp-server.md`（工具/资源）、配方 7/8、工作流 handoff；**首页、why、comparison、导航的「AI 工具链 / AI 证据」组均未把它们作为核心卖点**。`AI 工具链` 组只有 MCP/CLI/AI CRUD；`AI 证据` 组是画廊/组合/工作流/片段/对照；**没有「可验证交付」页**，也没有 `patch_config`/`verify_artifact` 的公开工作流或交互示例（`ai-workflows` 只覆盖 claim/eject/handoff，不含 patch/verify）。
2. **artifact@3 的指纹/契约/envelope 不可见**：站点让人看到「模型写配置」，看不到「字节级产物指纹、regionHashes、generator contracts、host 状态机」；「可审/可回滚/可验证」的工程卖点没有物证。
3. **评测被藏起来**：当前 eval 结果（95.35% / vxeConfig 100% / baseline v9）只在 `last-accuracy` 徽章/README 与 `fragment-dashboard` 的实时数字里；`benchmark` 在「关于」组且写「不写百分比」；没有把「语料/口径/当前结果/失败样例/claim 阶梯/边界」集中成一页可验证说明。读者若从首页/why 进入，看不到「AI 到底有多可靠、怎么证明」。
4. **AI 与自由组合的交集空白**：AI 工坊只做整页 CRUD；AI 画廊 10 例也都是 CRUD/片段；**没有 AI 生成组合页**的案例/claim；`generate_composition` 的 AI 路径在站点无演示。
5. **旧 why 的工具/流程**：`why-es-plus.md` 写「MCP Server 暴露 23 个 Tools」但表格只列 16 个，缺 `patch_config`/`verify_artifact` 等；7.2 的 Claude 工作流仍是 `generate_crud(name, apiUrl, surfaces, target)` 旧名；7.1 的 `generate_composition` 描述还是旧三片段（未提 layout/component/slot）；「AI 时代的核杀技：MCP Server + CLI + E2E 矩阵」是 P2 前叙事。
6. **边界**：`purchase-approval` 的「历史产物不可重放」与「生成产物未经手工修改」并列出现，需要更醒目的说明；单一模型/固定语料/非业务正确率/10 个 AI 案例的覆盖有限，应像 `benchmark` 一样写进主页面而非只藏在底部。

**P0 补充：AI 证据的三处失实（子审计实查，需立即修）**

| 问题 | 事实 | 位置 | 级别 |
| --- | --- | --- | --- |
| AI 画廊把 10 例整体说成「模型写出的配置」 | `docs/cases/ai-cases.json`：`origin` = **ai 2**（purchase-approval、employee-roster）/ **config 6**（手写冻结配置→`generateFromConfig`，0 次模型调用）/ **handcrafted 2**；`origin` 未进 `registry.js`、页面不显示；`AiGallery.vue:36-41` H1「一句话 → 页面」+「模型写出的配置」、`page-meta.ts:66-68`、`Cases.vue` AI CTA 全按 AI 叙事；`engine-lab/order-batch.meta.json` 显示非 AI 来源 | `AiGallery.vue`、`Cases.vue`、`page-meta.ts`、`registry.js`、`docs/cases/ai-cases.json` | **P0** |
| AI CRUD 回放 6/7 不是模型输出 | 回放筛 `replay==='frozen-config' && config` 共 7 条，仅 `employee-roster` 有 `model`；其余 6 条为 config-origin；界面却写「回放：录制下来的模型输出 / 重放录下来的模型回答」（`AiCrud.vue:229-247,544-559`；`zh-CN.json` replayOpen/replayTitle） | `AiCrud.vue`、`zh-CN.json`/`en-US.json`、`registry.js` | **P0** |
| per-site claim 徽章失实 + execute 越界 | 页面用三站最大值 `item.claim`；9 例顶层 `execute`，但 order-batch/org-tree-table/expand-row/grouped-report/legacy-erp-api/fragment-dashboard 在 es-pc/es-eui 的 `sites` 只是 `compile`；`purchase-approval` 三站都标 execute 但主站无浏览器 e2e（仅 `check:generated-case` 静态断言）；es-pc/es-eui 没有 ai-gallery/ai-generated/flagship e2e（`ai-gallery.spec.ts` 只在 `ai-gallery-docs` project 跑；`subsites.spec.ts` 只 4 条通用断言）；`ai-showcase.md` 的「两子站无 e2e project」「片段无编排契约」「16 条 e2e」已过时（现 17 条） | `AiGallery.vue`（主/子站）、`registry.js`、`ai-cases.json`、`playwright.config.ts`、`subsites.spec.ts`、`docs/ai/ai-showcase.md` | **P0** |
| 回放/下载/簇展示细节 | 主站「下载 schema」对 3 个 custom 条目静默空操作（es-pc 禁用、es-eui 隐藏）；12 个能力簇只因 `clusters[0]` 分组，6 个簇（C3/C4/C6/C7/C10/C11）永不显示；`employee-roster` 显示「1 次尝试」隐藏 4 次 `promptTrials` | `AiGallery.vue:89-98,140-149`、`AiCaseHost.vue:9-13` | P1/P2 |
| 工作流缺工具/缺结构 | 5 链 15 调覆盖 15/23 工具，缺 `generate_composition`、`generate_crud_from_config`、`generate_crud_schema`、`validate_intent`、`coverage_report`、`read_page`、`patch_config`、`verify_artifact`；只显示文本出参，不显示 `envelope/host` 结构化块；handoff/claim/eject 是唯一 P2 相关链 | `scripts/lib/mcp-tools.mjs:26-58`、`gen-ai-workflows.mjs:230-361`、`ai-workflows.js` | P1 |
| 评测「实时数字」死链与口径 | `benchmark.md:155,189`、`roadmap.md:50` 指向 `/fragment-dashboard` 看实时准确率，该页数据只有 sites/frozenArgs/fragments/targets/host/knownGaps（无 eval/accuracy）；`why-es-plus.md:781` 说「见徽章」但主站无徽章；eval 当前：definition95 95.35%（zeroEdit 84.65% + 脚本化收敛 23 条）、coreRate 47.44%、exactIntentFull 32.56%、en definition95 75.79%、compile 100%（453/453）、typecheck 99.58%（238/239）；弱维 permissions 40%、tableBtns 48%、operationColumn 60%、membership 64.65%、dataOptions 52.94% | `benchmark.md`、`roadmap.md`、`why-es-plus.md`、`fragment-dashboard.json`、`last-accuracy.json` | **P0/P1** |
| AI 覆盖缺口 | AI 案例 0 覆盖 i18n、delete、嵌套字段；权限仅旗舰（手写）/purchase（AI）；C10「布局与 i18n」无 i18n 案例/token；`generate_composition` 无 AI 案例 | `docs/cases/ai-cases.json`、`ai-gallery` | P1 |

**结论**：`/ai-crud` 与 AI 画廊仍是很好的「AI 演示」，但**当前文案把「手工冻结配置/通用宿主」与「模型生成」混为一谈，把「三站编译」说成「三端可交互」，把「回放配置」说成「回放模型输出」**；这会在开发者核对 manifest/e2e 时迅速反噬信任。修法见 §5.3.4：显示 origin、per-site claim、回放按 origin 分流；execute 只给有 e2e 的端；工作流补 8 个工具 + envelope/host；评测集中成页。

#### 4.1.5 能力 → 演示 → 证据矩阵（缺口一览）

图例：✅ 站点有可运行/可验证的完整展示；◐ 有部分展示或仅文档/链接；— 基本没有。  
（「源码」列 = 能力已实现且有测试/守卫/产物；评审轮已确认 recipes 的 5 JSON + 5 TS 修正。）

| # | 能力 | 源码 | 站点演示/证据 | 缺口与建议 |
| --- | --- | --- | --- | --- |
| 1 | 配置化表单 EsForm | ✅ | ✅ 组件页、L1、Playground、AI 案例 | 保持 |
| 2 | 配置化表格 EsTable + 分页/选择/行操作 | ✅ | ✅ 组件页、L1/L3、旗舰、AI 画廊 | quickstart 表格片段 API 修正 |
| 3 | useDialog / EsDialog | ✅ | ✅ `/advanced/use-dialog`、首页卡片、子站 `es-dialog` | 主站 `/components/es-dialog` 不在侧栏；与 advanced 页关系需统一 |
| 4 | 整页 CRUD（EsCrudPage / generate_scene） | ✅ | ✅ 旗舰/AI 生成/AI 画廊/AI 工坊/Playground/配方；`/components/es-crud-page` **12 个完整 SFC+实时预览+复制** | **缺单页完整源码 + 改/验闭环**（P1）；es-eui 仅 2 例、入门缺整页 CRUD |
| 5 | 查询/重置/翻页/取数零事件联动 | ✅ | ✅ 旗舰、L2、Playground、AI 案例 | 保持 |
| 6 | 自定义动作/审批/批量（actionsDetail） | ✅ | ◐ 旗舰（批量审批）、配方 3、L3 | 缺独立演示/配方链接；`approve` 请求形态讲清 |
| 7 | 多弹窗 + 条件必填 + 码值标签 | ✅ | ◐ `purchase-approval`、配方 4、AI 案例 | 配方 4 无 live；可链到 `purchase-approval` |
| 8 | 行按钮 `visibleWhen` / `hidden` / 权限 | ✅ | ◐ 旗舰、L3、组件示例、e2e visibleWhen、配方 9 | 主站无专门 live 行权限示例；可链到旗舰/组件示例 |
| 9 | 权限 + i18n 全链路 | ✅ | ◐ 旗舰、L3、配方 9、组件/配方文档 | 独立 live 示例缺失；i18n 切换 demo 不突出 |
| 10 | reactions / 远程下拉 / 条件显隐 | ✅ | ✅ AI 生成、Playground、AI 案例、L3 | 保持 |
| 11 | 嵌套字段（children） | ✅ | ◐ 组件文档/示例；全站无主推案例 | 补一个字段/案例级示例（P2） |
| 12 | 跨页选择 / 批量审批 | ✅ | ✅ 旗舰 | 保持 |
| 13 | 导出/导入/自定义工具栏 | ✅ | ◐ AI 画廊 `engine-lab`/组件示例；旗舰? | 明确展示入口（P2） |
| 14 | vxe 引擎 / 虚拟滚动 / 行内编辑 / 树表 / 展开行 / 合并 / 多级表头 | ✅ | ✅ `advanced/vxe-table`、AI 画廊 `engine-lab`/`org-tree-table`/`expand-row`/`grouped-report`、L4 | 保持；可做「vxe 能力」聚合入口 |
| 15 | 自定义单元格 / render 逃生舱 / 第三方控件 | ✅ | ✅ L5 链接、组件示例、`fragment-dashboard` 原生图表 | 可做「逃生舱」专题页（P2） |
| 16 | 任意后端适配（configTableOut） | ✅ | ◐ 配方 10、`legacy-erp-api`、docs | 线上全 mock；补「接真实后端」指引与边界 |
| 17 | `defineCrudService` + 错误三通道 | ✅ | ◐ 配方 10（已修）、`crud-page.md` | 无 live/代码对照页（P2） |
| 18 | 自由组合运行时 `useComposition`（三片段 + emit + 自动接线） | ✅ | ◐ `/advanced/linkage#demo-use-composition`（27 例中第 25 个、无独立页、无 e2e）、配方 5/6、usage | `/advanced/use-composition` 404；无多表/component/slot/guard/debug live；无 e2e；P1 |
| 19 | 自由组合生成 `generate_composition` / composition@4（layout stack/grid/tabs、component、slot、wires/guard、Page.vue） | ✅ 源码+单测+24 离线 eval | **— 站点零展示**：18 例画廊是 CRUD 多面归并（旧形状，仅 pageSchema），不含 v4 字段；无运行页/无 e2e | **P0：缺失整个第二条主线**；需新 CompositionLab + e2e + 指南；画廊改名降级为「事实检视」 |
| 20 | 片段拼装（form/table/dialog 在宿主页） | ✅ | ✅ `/fragment-dashboard`；claim compile | 保持；与 composition 概念区分更清楚 |
| 21 | 多表主从 / master-detail / 页面事件 | ✅ | ◐ composition 检视/测试、配方/usage | 纳入组合工作台示例 |
| 22 | handoff / claim / eject / host 区 | ✅ | ◐ 工作流（15 次真调用）、配方 7、docs | 无独立「宿主接管」故事页；配 live/结果快照（P1） |
| 23 | `patch@1` / `patch_config` / `$id` provenance / `fieldDiff.renamed` | ✅ | ◐ 配方 8、`crud-page.md`、`cli.md`、`mcp-server.md`；评审轮修复配方 8 缺 import | **无站点 demo / evidence**；P1 |
| 24 | `artifact@3` 信封（SHA-256/regionHashes/generator/host） | ✅ | ◐ 文档、测试；AI 画廊只下载配置 | **不可见**；加 artifact 检视/说明（P1） |
| 25 | `host-protocol@1` / `verify_artifact` / 状态机 | ✅ | ◐ 文档/工作流/host 资源；无 UI | 无 live/结果快照；P1 |
| 26 | debug 三视图（resolution/wiring/dispatches） | ✅ | ◐ usage/docs；无 live | 组合工作台加 debug 开关（P1） |
| 27 | AI 工坊（NL→page + trace/preview/code/replay） | ✅ | ✅ `/ai-crud` | 保持；加「改一次/验一次」链接 |
| 28 | AI 案例 claim/replay/下载/运行 | ✅ | ◐ `/ai-gallery`（10 例）；origin/回放/per-site claim 失实，3 custom 下载空操作，6 簇不显示 | **P0 修文案与徽章**；补组合/AI 组合案例；`purchase-approval` 无 e2e；把「不可重放」讲清 |
| 29 | MCP 工具面（23/17）与资源 | ✅ | ◐ 文档、`workflows` 15 次调用（缺 8 工具）；why 表 19 个；`migration.md` 19/13；published 仅 19 工具 | 更新 why/迁移/README；补工具目录与 patch/verify/generate_composition/read_page 工作流；P1 |
| 30 | CLI create/validate/generate/patch | ✅ | ◐ cli.md/why 命令；无 live | 保持文档；可加「复制命令」与 CI 示例 |
| 31 | 评测/基线/claim 阶梯/benchmark | ✅ | ◐ `/benchmark`、`/fragment-dashboard`（**无 accuracy，死链**）、README 徽章、AI 画廊 claim；弱维未展示 | **P0/P1 修死链**；集中成 `/guide/ai-delivery` 或评测页，放当前值/口径/弱维/命令/日期；首页/why 用同一口径 |
| 32 | 三渲染端 / 三站 / 跨端一致 | ✅ | ✅ 三站、实拍、e2e 矩阵、产品图；但「只差一行 import/界面一致」与 tri-render 实测矛盾 | 改为「同配置/同 pageSchema + 行为契约 + 按端适配 + 能力矩阵」；Vue2 示例状态如实披露 |
| 33 | Vue2 迁移 / EOL | ✅ 文档/包 | ◐ es-eui、vue2/migration/vue2-eol、why；安装页按需方案不可执行；入门缺整页 CRUD；「换一行 import」过度 | 建迁移专题（步骤、壳/路由/组件库边界）；修安装/介绍/数字；P0/P1 |
| 34 | 页面壳 / 多页路由 / scaffold | ◐ `Page.vue`/create-es-plus；**无路由壳/登录/菜单** | — 无站点示意 | 不夸大；补「把生成页挂进你的路由/壳」指南；P2 |
| 35 | 能力地图 / 选型 / 护城河 / 竞品 | 数据在 | — 无专页；why/comparison 旧 | **新增 `/capabilities`、重写 comparison/why**；P0/P1 |
| 36 | AI 证据真实性（origin / per-site claim / replay / execute） | manifest 有 `origin`/`sites` 数据 | ❌ 页面未用；文案与执行徽章失实 | **P0**：显示 origin/per-site claim；回放按 origin 分流；execute 仅给有 e2e 的端；补守卫 |
| 37 | 发布态（文档 vs npm） | 112 changesets 未消费；published 旧 | ❌ 站点/README 按新能力宣传 | **P0**：发版或明确标「main 未发布」；release-state 守卫；发版后核对 unpkg |

**读法**：站点对「组件 + 整页 CRUD + AI 生成 CRUD + vxe/复杂表格」覆盖较好（✅ 多）；对「自由组合 + 契约/可验证闭环 + 修改闭环 + 竞品护城河 + 页面壳/迁移路径」覆盖明显不足（◐/—）。用户要的「通过案例演示及 AI 生成器能力完整体现验证 es-plus 全部能力优势」目前做不到，必须先补 19/23/24/25/26/31/35 这几块，并把已有 1–17 的入口串起来。

---

### 4.2 导航、菜单与信息架构

#### 4.2.1 主站（`AppSidebar.vue` 8 组 42 项 + 顶栏 7 项）

| 问题 | 证据 | 级别 |
| --- | --- | --- |
| 两条主线没有一级入口，被拆到 4 个组 | 整页 CRUD：`/guide/crud-page`（快速开始）、`/flagship-approval`、`/ai-generated`（核心案例）、`/playground`（组件 API）、`/ai-crud`（AI 工具链）、`/cases`（核心案例）；自由组合：`/ai-gallery/composition`（AI 证据）、`/fragment-dashboard`（AI 证据）、`/advanced/linkage`（核心案例）、`/guide/recipes`（快速开始） | **P0** |
| 决策/对比/护城河入口太深 | `why-es-plus` 在「快速开始」最后一项；`comparison`、`benchmark`、`roadmap`、`version-matrix` 都在「关于」；`comparison` 与 `benchmark` 才是选型决策页，却排在 FAQ 之后 | P1 |
| 分组按文档类型，边界重叠 | 「核心案例」5 项含 useDialog、高级联动、旗舰、AI 生成；「AI 证据」5 项含组合画廊、片段看板、原生对照；「AI 工具链」3 项；「生态」6 项含 migration/permission-i18n/schema-setup/changelog；「关于」8 项含 go-live/version-matrix/vue2-eol/contributing/roadmap/benchmark/faq/comparison | P1 |
| 名称不稳定/易误解 | 「快速开始」组首项是「30 秒上手」；「组件 API」只有 Form/Table/CrudPage/ErrorBoundary/SvgIcon，没有 EsDialog（`component-doc.data.ts` 有 `es-dialog`；首页卡片链 `/advanced/use-dialog`）；「引擎」组仅 vxe 一项；「AI 证据」与「AI 工具链」的读者语义不清 | P1 |
| 顶栏与侧栏是两套分类 | 顶栏：首页/指南/组件/高级/案例/AI/Playground；侧栏没有「高级」组（`/advanced/use-dialog` 在核心案例、`/advanced/vxe-table` 在引擎），顶栏「AI」只链 `/ai-crud`；「指南」链 `/guide/getting-started` | P1 |
| 重复/孤儿入口 | `/components/es-dialog` 有页面但无侧栏；`/advanced/use-composition` 不存在（示例藏在 `/advanced/linkage` 锚点）；`/version-matrix` 在关于而非迁移/兼容；`/guide/go-live-checklist` 在关于；`/native-vs-ai` 在 AI 证据但 `Cases` 页 CTA 也推它；`/fragment-dashboard` 同时像案例与证据 | P2 |
| 无能力地图 / 无「全部能力」入口 | 组件总览只覆盖 6 个组件；核心案例是 L1–L5 链接；没有「能力→示例/配方/证据」的总览 | P1 |
| 英文与中文导航不一致 | 4 篇 en 文档（getting-started/mcp-server/vue2/why-es-plus），其余标题有 `titleEn` 但无正文；导航/内容英文覆盖不全 | P2（若要主打英文则 P1） |

#### 4.2.2 es-pc（纯侧栏）

- 分组顺序（`es-pc/src/layouts/DocLayout.vue:85-237`）：首页 → 核心案例 → 案例与证据(5) → 旗舰案例 → AI 生成 → 组件总览 → 快速上手 → 实战配方 → 上线检查 → 生态与对比(5) → **30 秒上手** → 组件(6) → 高级(2) → AI 工具链 → Playground。
- 问题：
  1. 平铺项与子菜单混排，顺序与阅读旅程相反：**「30 秒上手」在「生态与对比」之后**；「快速上手」「30 秒上手」「核心案例」「案例与证据」四分五裂；
  2. **首页桌面端没有任何主导航**：`is-landing` 隐藏侧栏（`DocLayout.vue:331,455-468`），顶栏只有搜索/主题/站切换/GitHub（`:7-70`），首页只剩两个 CTA + 页脚；`/cases`、`/recipes`、AI 证据、`/advanced`、`/playground` 无直达入口。e2e「导航覆盖」只查 DOM 存在，隐藏侧栏也能过；
  3. **导航激活态缺陷**：路由名→菜单 key 映射缺 10 个（recipes/checklist/components/5 个 AI 证据入口+详情/Playground），这些页高亮回落「首页」（`DocLayout.vue:343-367`）；
  4. 没有「两条主线」「为什么」「能力地图」；`/guide` 是手写 AntDV 接入页，不是用户旅程入口；
  5. 自由组合只有「片段组合画廊」静态页；无 `useComposition`、无组合工作台；无 AI 工坊/可验证交付；
  6. 缺 `why-es-plus`、`migration`、`version-matrix`、`contributing`、`changelog`（部分可链主站），与主站/子站不对称；
  7. 命名漂移：`片段组合画廊`（主站 `组合画廊（三端）`，es-eui `组合画廊 · 三端对照`）、`工具调用工作流`（主站 `MCP 工具工作流`）、`原生 vs AI 三栏对照`（主站 `原生 · 手写 · AI 对照`）、`快速上手` vs 主站 `快速开始`。

#### 4.2.3 es-eui（顶栏 5 项 + 全站左栏 7 组/39 项 + 右栏 TOC）

- **先纠偏**：`docs/internal/site-structure.md` 写「顶栏 7 项 + 页内目录 / DOC_NAV 27」，与 HEAD 不符——实际 `App.vue` 渲染顶栏 5 项 + 全站左栏 `NAV_GROUPS`（`utils/nav-groups.js`，7 组/39 项）+ 右栏 TOC；`DocShell.vue` 明确左栏已上提。
- 顶栏：首页 / 快速开始 / 组件 / AI 工具链 / Playground（另 GitHub / 搜索 / 站切换）。
- 页内左栏（`nav-groups.js`）：快速上手(5) / 核心案例(4) / 案例与证据(5) / 开发指南(7) / 进阶(3) / 组件（DOC_NAV 的起步+组件）/ AI 工具链(1)。
- 问题：
  1. 「核心案例」与「案例与证据」重叠；「开发指南」把 FAQ/对比/基准/路线图/EOL/配置混在一起；「进阶」仅 3 项；「AI 工具链」仅 1 项；
  2. 顶栏没有「案例」「对比」「迁移」；Vue2 迁移门户却把迁移/EOL 放在「开发指南」里；首页/hero 仍是旧品牌定位，首页全文无 EOL/2023 字样；
  3. 激活态缺陷：Vue Router 3 前缀匹配导致顶栏「首页」在所有页常亮、「介绍」在所有 `/guide/*` 常亮、`/component/estable` 在 3 个子页也亮、`/ai-gallery` 在组合/工作流也亮；
  4. 缺 AI 工坊、版本矩阵、贡献、变更（相对主站）；无自由组合运行示例（仅静态组合画廊）；
  5. **安装页「按需引入（推荐）」不可执行**：教 `babel-plugin-component` + `libraryName: "@es-plus/vue2"` + `styleLibraryName: "theme-chalk"`，但包只发 `dist/`，无 `lib/`/`theme-chalk`；同页缺 `dist/style.css` 与 `@vue/composition-api` peer 说明；介绍页「14 控件类型」（实际 16）、「0 依赖负担」（实际有 peer）、版本时间线停在 1.4（实际 vue2 1.6.1）；入门/安装「下一步」只到表格/表单/弹窗/配置，缺整页 CRUD（`EsCrudPage` 仅 2 例，es-pc 11 例）；
  6. 结构缺陷：`/components` 在 DOC_NAV 却未包 `DocShell`（无面包屑/TOC/上下篇）；裸 `/component` 无默认子路由会空页（守卫却称其别名）；`/guide/quickstart` 与 `/component/quickstart` 同 SFC 双路由双标题；
  7. 命名与主站不一致（快速上手/快速开始；案例与证据；组合画廊·三端对照 vs 组合画廊（三端））；`site-structure.md` 的计数/导航模型过期（守卫只钉 5 个计数）。

#### 4.2.4 跨站命名对照（应统一）

| 概念 | 主站 | es-pc | es-eui | 建议 |
| --- | --- | --- | --- | --- |
| 两条主线 | 无 | 无 | 无 | 新增「两条主线」组 + `/two-routes` |
| 组合画廊 `/ai-gallery/composition` | 组合画廊（三端） | 片段组合画廊 | 组合画廊 · 三端对照 | 统一「组合画廊 · 18 例」；作为事实检视子页，不称「自由组合完整示例」 |
| 组合生成/运行时 | 分散（高级联动/配方/usage） | 无 | 无 | 新增「自由组合」组：组合指南 / 组合工作台 / useComposition |
| AI 案例画廊 `/ai-gallery` | AI 案例画廊 | AI 案例画廊 | AI 案例画廊 | 保持 |
| 工具工作流 `/ai-gallery/workflows` | MCP 工具工作流 | 工具调用工作流 | MCP 工具工作流 | 统一「MCP 工具工作流」 |
| 片段拼装 `/fragment-dashboard` | 片段拼装看板 | 片段拼装看板 | 片段拼装看板 | 保持 |
| 原生对照 `/native-vs-ai` | 原生 · 手写 · AI 对照 | 原生 vs AI 三栏对照 | 原生 vs AI 三栏对照 | 统一「原生 · 手写 · AI 对照」 |
| 快速开始 | 快速开始 / 30 秒上手 | 快速上手 / 30 秒上手 | 快速上手 / 快速开始 | 统一「开始」组：5 分钟上手 / 30 秒看懂 |
| AI 证据 vs 案例与证据 vs 核心案例 | AI 证据 / 核心案例 / AI 工具链 | 案例与证据 / 核心案例 | 案例与证据 / 核心案例 | 统一为「AI 原生」+「案例与演示」；不再用「证据」做一级组名（证据是每条主张的属性） |
| 高级 | 无组（顶栏「高级」≠侧栏组） | 高级（2） | 进阶（3） | 统一「组件与引擎 / 高级」 |
| 对比/生态/关于 | 生态 / 关于 | 生态与对比 | 开发指南 + 对比 | 统一「对比与关于」+「迁移与上线」 |

#### 4.2.5 导航机制评价

- 做得好的：三站同源 footer、搜索、三站切换、顶栏身份行、站内标题锚点、`check:nav-coverage` 保证路由可达、sitemap/llms/SEO 覆盖；`site-structure.md` 对三站「同构骨架、允许差异」的原则正确。
- 不足：`check:nav-coverage` 只保证「有入口」，不保证「入口在正确的心智位置」；`check:site-claims`/`check:home-identity`/`check:site-pages`/`check:doc-nav`/`check:subsite-docs`/`check:cases-links`/`check:threeway-consistency`/`check:doc-numbers` 全部实跑为绿，但上述导航错位、隐藏侧栏、激活态、EsDialog 无入口、page-meta 旧叙事、AI origin/per-site claim、es-eui 安装页错误、`site-structure.md` 过期都在盲区——**守卫覆盖的是「存在/计数/部分口径」，不覆盖「语义正确、入口合理、可执行、诚实」**。建议把这些转成可判定守卫（§5.7），并接受「守卫绿 ≠ 体验对」。
- 导航只按「文档/页面类型」组织，没有「用户任务/能力」维度；没有一份跨站统一的导航单源（主站 `AppSidebar.vue` / es-pc `DocLayout.vue` / es-eui `nav-groups.js` 三处手写），因此命名/顺序天然漂移。建议建立 `docs/product/navigation.json` 单源 + 生成/守卫（见 §5.2、§5.7）。

---

### 4.3 宣传口径、竞品与护城河

#### 4.3.1 主张核对表（节选）

| 站点/口径 | 位置 | 核对结论 | 处理建议 |
| --- | --- | --- | --- |
| 「中后台 CRUD 的配置层」（品牌定位 / H1 / meta） | `docs/brand/slogan.json`；三站 hero；`Home.vue` useHead | **欠表达**：只覆盖整页 CRUD，没有自由组合与可验证 AI 交付 | 升级为「整页 CRUD、自由组合、三端同源、可验证交付」；保留「配置层」作为核心名词 |
| 「一份 JSON 配置 · 三个渲染器 · 生成即编译」 | slogan subtitle / footer | 与三端、生成器一致；但缺「两条主路 / 可验证」 | 改为「一份配置 · 两条主路 · 三个渲染器 · 可验证交付」；英文同步 |
| 三条 promises：-76.5% / 三端通用 / AI 原生生成（MCP + 确定性编译 + CI 可编译保证） | `slogan.json`；`Home.vue` | 前两条有据（口径/范围要写）；第三条是 P2 前表述，缺 patch/artifact/host/verify/eval；且「CI 保证真的能跑」「三端一致界面」过度 | 改为 4 条：整页 CRUD / 自由组合 / 三端同源（同配置/同 pageSchema + 按端适配）/ AI 可验证交付；-76.5% 保留并注口径 |
| 「三端渲染出一致界面」「换一行 import，Vue 2 / Vue 3 / AntDV 零成本切换」「字节级相同的三端代码」「所有案例 JSON 三端通用」 | `slogan.json`、`TriRenderTabs.vue:7`、`why-es-plus`/README、`AdvancedDoc` crossNote | **与实测不符**：tri-render 中位差 antdv 17 行 / Vue2 78 行（Vue2 0 对 ≤10）；同 Hero 配置生成 SFC onlyHere 7/14/10 行；schema 模式只有 pageSchema 逐字节相同；FAQ 自认外观不可能一致；能力矩阵 virtual 仅 vue3、editConfig 仅 vxe；Vue2 示例仍未对齐 | 改为「同一份配置 → 同一 pageSchema；wrapper/事件/组件按端适配；可用能力见三端矩阵；视觉随组件库；Vue2 存量示例仍在补齐」；首页/why/对比统一口径 |
| 「覆盖范围只到 CRUD，不做任意布局编排」「需要任意布局编排不在这份 schema 表达范围里」「不接任意布局编排……也不打算扩进去」 | `comparison.md:11,58,69`、`roadmap.md:57` | **与 composition@4/自由组合、getting-started 的多区块说明直接矛盾**（尽管 v4 尚未在站点运行） | 改为：「整页 CRUD schema 不做任意布局；多区块/自定义布局走组合（stack/grid/tabs + component/slot + useComposition）；仍不做自由画布/BI 大屏」；把已落地的组合/patch/artifact/host/verify 加入 roadmap「已经落地」表 |
| AI 案例画廊「一句话 → 页面」「模型写出的配置」 | `AiGallery.vue:36-41`、`page-meta.ts:66-68`、`Cases.vue` | **失实**：origin = ai 2 / config 6 / handcrafted 2；origin 未显示；`purchase-approval` 历史产物不可重放 | 显示 origin 徽章与 per-site claim；标题改为「AI 与配置案例画廊」或拆分「AI 生成 / 冻结配置 / 手写」；3 custom 下载禁用；补 origin 守卫 |
| AI CRUD「回放：录制下来的模型输出 / 重放录下来的模型回答」 | `AiCrud.vue:229-247,544-559`、`zh-CN.json` | **失实**：回放集合 7 条只有 `employee-roster` 有 model，其余 6 条是 config-origin；应显示 origin/model 或只筛 AI origin | 筛选 `origin==='ai'`（或把标题/说明改成「回放冻结配置（含 AI 生成）」并显示真实来源）；加守卫 |
| AI 画廊「三端可交互」徽章 | `AiGallery.vue`（主/子站）、`registry.js` | **越界**：用三站最大值 `item.claim`；6 例在 es-pc/es-eui 只是 compile；`purchase-approval` 无主站浏览器 e2e；es-pc/es-eui 无 AI 画廊 e2e；「两子站无 e2e project」旧说法过时 | 显示 per-site claim；execute 只给有 e2e 的端；补 e2e 或降 claim；更新 `ai-showcase.md` 与旧 e2e 计数 |
| AI 可验证交付（patch/artifact/host/verify/$id/handoff/debug） | `crud-page.md`、`usage.md`、`cli.md`、`mcp-server.md`、配方 7/8、workflows handoff、测试 | **在站点几乎不可见**；工作流 15 调缺 8 个工具；`/ai-crud` 改写只有 `config_diff`；无「生成→改→验」活例/产物指纹视图 | 新增 `/guide/ai-delivery` + 活例；工作流补 `generate_composition`/`read_page`/`patch_config`/`verify_artifact` 等 + envelope/host；首页/why 放入口；P0/P1 |
| 「准确率实时数字看片段拼装看板」「见徽章」 | `benchmark.md:155,189`、`roadmap.md:50`、`why-es-plus.md:781` | **死链/错指**：`/fragment-dashboard` 无 eval/accuracy；主站无徽章；eval 当前弱维（permissions 40%、tableBtns 48%、operationColumn 60%、membership 64.65%、dataOptions 52.94%）与 `exactIntentFull 32.56%`、`en 75.79%` 未展示 | 新增准确率/评测页或把 `fragment-dashboard` 改名+加 eval；修正链接/徽章；展示口径、当前值、弱维、失败样例、日期；首页/why 与 README 四口径一致 |
| ROI 与竞品段：维护成本 0 / 启动成本 0 / 95% 自定义灵活度 / 自研 6-12 人月 / Vue2→Vue3 换一行 import 成本接近 0 / AI 可用率 ~40%→≥95% / 30→8 分钟 | `why-es-plus.md:571,635-642,750-798` | **无证据/过度承诺**；ROI 假设未标假设；迁移只覆盖包/原生 Element 路径，无其它 CRUD 框架或存量 SFC 自动迁移（`ingest` 仅 OpenAPI/JSON Schema/TS/SQL/sample JSON） | 删除或改为「假设推演（含假设）」；「换一行 import」改为「业务配置可复用，壳/路由/组件库仍需迁移」；AI 可用率引用四口径与日期；写清迁移边界 |
| StackBlitz Playground；23 tools 表只列 19；6 个 preset 实际 9；架构图缺 `@es-plus/core`/`adapter-antdv`；`migration.md` 19/13 | `why-es-plus.md:650-695,742`、`:299-323`、`migration.md:33` | **过时**；工具表漏 `validate_intent`/`coverage_report`/`patch_config`/`verify_artifact`；`generate_crud(...)` 旧工作流；`mcp-server` README 仍写「共 15 个」（实际 17） | 重写工具表（23/17）与工作流（前门/生成/读取/补丁/验证/宿主）；修架构图/preset/迁移数字；删除 StackBlitz；文档数由真相生成 |
| 「AI 工具链 ❌」（Form Generator / Avue / vxe）；「区别于其他**所有**中后台组件库」；「同类组件库中较少有人用 e2e 证明」 | `why-es-plus.md:587,617,648,718` | 外部定位无日期/来源；**fast-crud 已支持多 UI**、**Avue 官网已有 AI 开发能力**（source-audit 实查），`AI/MCP ❌` 需复核；绝对化不可核 | 改为「截至日期/公开定位」；取消「所有」；补 fast-crud/当代模板/AI 生成器/通用 coding agent 类别；把护城河改为「可验证交付闭环 + 三端同配置 + 组合/逃生 + 工程密度」 |
| benchmark 日期 2026-10-28 / 体积 474.9/627.7/285.2；roadmap 449/604.9/273.8；「九十余条」；contributing「约十分钟」；mcp README 预算 350.8→26.2；`benchmark.md:47`「18 篇中文」 | `benchmark.md:5,21-23`、`roadmap.md:27,33`、`contributing.md`、`packages/mcp-server/README.md:276`、`benchmark.md:47` | 当前 `check:bundle-budget` 实测 **475.2/627.8/286.1**（1KB 容差内绿，但 docs 数字旧）；实际 **180 check / 176 守卫 / 194 步**；docs 中文 21 篇；预算实测 **354.7→29.3**；`doc-numbers` 只扫根 README 锚点 | 数字统一带日期/口径；守卫数动态引用 `GUARDS-INDEX`；重测或标历史；扩 `check:doc-numbers` 覆盖 why/roadmap/README/包 README |
| 三站「都跑在线上」/ README `npx @es-plus/mcp-server` 新能力 | `README.md:35,33`、安装命令、站点文案 | 本轮未验证公网版本；**npm published 与 main 不同步**：shared 2.0.0、mcp 2.0.0、vue3 1.9.0、core 1.5.1；published shared 2.0.0 仍 composition@3/artifact@2，无 useComposition/patch@1/@4，published mcp 仅 19 工具；112 份 changeset 未消费 | 发布前标「main 未发布」或先发版；核对公网版本/commit；加 release-state 守卫；README 的「线上」带版本/日期 |
| es-eui 安装页、共享 recipes、介绍页 | `es-eui/.../installation.vue:240-292`、`introduction.vue:17-42,499-517`、`recipes.md`、`GuideRecipes.vue` | 安装页教的 `@es-plus/vue2/lib`/`theme-chalk` 不存在（只发 `dist/`）；介绍页 14 控件（实际 16）、0 依赖负担（有 peer）、版本停在 1.4（实际 1.6.1）；recipes TS 写死 `@es-plus/vue3`+`element-plus`，子站却标「可直接抄」 | 安装页按真实产物重写；数字/版本从包/契约生成；recipes 按站点替换包名或分端维护/注明；加守卫 |
| 「两条主路共用同一套片段与运行时契约」「StructuredCrudConfig 交给 es-crud-page」 | `docs/product/quickstart-cases.json`、`getting-started.md:19` | 前半**过度**：两条线共享基础组件/渲染器/契约底座，但整页 CRUD 走 `CrudPageSchema`/IR，组合走 `compositionPlan`/`useComposition`；后半不准确：`StructuredCrudConfig` 需先 `generateFromConfig` 编译为 `CrudPageSchema`/IR | 改为「共享基础组件与三端渲染；整页 CRUD 与组合各自有生成/运行时契约」；getting-started 改为 `generateFromConfig`→`es-crud-page` 或 `generate_scene` |
| 全部能力 / 所有能力暗示 | 站点结构/宣传 | 站点实际未覆盖自由组合运行、patch/verify/artifact、AI 组合、页面壳/路由等；且页面壳/路由等明确不做 | 改为「核心能力 + 边界」；用能力地图列出已验证/部分/规划/不做；不要「全部」 |

#### 4.3.2 竞品内容缺口（对照用户问题「同类开源产品优势与不同点」）

- **现有**（比「只有 4 类」要广，应保留）：`comparison.md` 对比 原生 / vue-element-admin 类 / Formily / amis / TypeChat；`why-es-plus.md` 对比 原生 Element / Form Generator 类 / Admin Template（含 vue-pure-admin、vue-element-plus-admin）/ Avue / vxe / 通用 UI / 自研，并含 form-create 等；诚实度高（+19.4% 反例、没测项、什么场景不要选）。但两页对象不同、结论不一，没有统一「竞品地图」。
- **缺类别**：
  1. 当代 Admin 模板/脚手架：**vben、soybean、Ant Design Pro 类**（现有只提 vue-element-admin/vue-pure-admin/vue-element-plus-admin）；
  2. 配置化 CRUD 引擎：**fast-crud**（完全未提；且它已支持多 UI，不能把「多 UI」当独有）、Avue（why 提、comparison 未提）；
  3. 表单引擎：Formily、form-create（现有 Formily 有、form-create 仅在 why 出现）；
  4. 低代码/内部工具平台：amis、Appsmith/ToolJet 类（现有 only amis）；
  5. AI 页面生成器整类：**OpenUI、bolt.diy、onlook、screenshot-to-code 类**（现有完全未提；这是「AI 原生」叙事最需要的对照；且 v0/Lovable 等闭源产品是用户心智竞品）；
  6. **通用 coding agent + 既有组件库**（Claude Code/Cursor/Codex + Element Plus/AntDV）：这是最现实的替代方案——现有只在 why 把宿主当协作方，没有正面比较「为什么不让 AI 直接写模板/用现成组件库」；
  7. 自研基建（why 有）。
- **缺维度**：交付形态、UI 栈依赖、整页 CRUD、表单深度、自由组合、三端同 schema、修改/provenance、AI 验证闭环、后台壳、生态/社区、迁移、平台/可视化、**能力边界/未实现**。
- **缺「它在哪比我们强」**：comparison 对 admin 模板/Formily/amis 有；why 对部分有；新类别没有。用户要的是「优势与不同点」，不是单方面胜出表；每个类别都要写「它强在哪、什么时候选它」。
- **护城河没有独立页面/章节**：现有 why 第七节「AI 时代的核杀技」是 P2 前叙事；需要「护城河 = 跨三端 + 可验证 AI 交付 + 两条主线逃生舱 + 迁移 + 工程可信度」的专页/专节，并写「护城河的反面/风险」（护城河不是永久：生态、模型进步、竞品补齐；fast-crud 多 UI、Avue 已有 AI 开发能力；通用 coding agent 的冲击）。
- **为什么不能用「所有/唯一」**：很多特性可被复制/竞品也有；「可验证」才是当前最难被快速复制的组合；写法应是「截至日期、可复跑证据、我们的取舍与边界」。

#### 4.3.3 时效与一致性

- 文档/数字：`benchmark` 2026-10-28 / 474.9/627.7/285.2（当前实测 475.2/627.8/286.1，1KB 容差内）；`roadmap` 449/604.9/273.8 与「九十余条」；`contributing`「约十分钟」；`mcp-server` README 预算 350.8→26.2、工具「共 15 个」；`benchmark.md:47`「18 篇中文」；当前 **180 check / 176 守卫 / 194 步 / 21 篇中文**；`why` 23 tools 表 19、6 presets 实际 9、架构图缺 core/adapter、`migration.md` 19/13；`README` 44 类型等需复核。 → **规则：所有数字带「口径 + 日期 + 来源/命令」；旧数字要么更新要么标「历史快照」；文档数/工具数/守卫数由真相生成。**
- 语言：主站 en 仅 4 篇正文（why/getting-started/mcp-server/vue2 + migrate 相关），README.en 有；导航 en 标题全量；**18 个视图中 11 个完全不用 i18n（含 Cases/Flagship/AI 生成/画廊/组合/QuickStart）**，切 English 后整页中文且无未翻译提示；子站无 en。若主打国际开发者，需明确「核心决策页英文」范围，否则英文导航会产出中文内容/空页（P2，若国际化是目标则 P1）。
- 结构：`site-structure.md` 的「三站同构 7 节点」仍成立，但内容计数/导航模型（主站 36→42、es-eui 顶栏+页内目录→顶栏+全站左栏 7 组/39、DOC_NAV 27→28）已过期；新增两条主线/能力地图后需同步更新结构与守卫。
- **死链/错指**：`benchmark.md:155,189`、`roadmap.md:50` → `/fragment-dashboard`（无 eval/accuracy）；`why-es-plus.md:781`「见徽章」主站无徽章；`why`/`README` 的 `npx @es-plus/mcp-server` 与实际 published 版本不一致；移动端/英文/版本脚注等需核对。
- **发布态**：112 份 changeset 未消费、published 版本落后、README 指向公网三站（本轮未验证其构建 commit）；「线上已支持」与「main 已实现」是两回事，必须在发布/上线前核对并把「在线版本」标注 commit/日期。
- 文案风格：现有站点有很强的「诚实/工程」文风（benchmark、边界、claim、fit-guide），应保留；新写的 why/compare 不要变成营销腔，继续用「可验证数字 + 边界 + 它强在哪」。
- `why`/`comparison`/`roadmap`/`README`/`fit-guide`/`slogan` 与当前能力不同步，说明**守卫绿 ≠ 叙事对**：`check:site-claims` 只核对被登记的少数串/数字，`check:doc-numbers` 只扫根 README 锚点；需要新增「叙事/口径」级守卫（§5.7）。

---

### 4.4 三站定位与内容配置

- **合理的差异**（保留）：导航模型（顶栏+侧栏 / 纯侧栏 / 顶栏+页内目录）；组件深度；代码示例语法（Vue3 EP / AntDV / Vue2 Element UI）；主题（es-eui 仅浅色）；页面层级（es-eui 更深的 guide/component 子页）；Vue2 EOL/迁移内容在 es-eui 更重。
- **不合理/待修**：
  1. 三站 hero / 品牌定位仍是同一句旧话（「中后台 CRUD 的配置层」），没有体现「渲染端定位」差异；es-eui 的迁移门户定位只在提示条/文档里，不在首页/导航；
  2. es-pc / es-eui 缺少「两条主线」「AI 可验证交付」「能力地图」「护城河/对比」入口；es-pc 无 `why`/AI 工坊/迁移/版本矩阵；es-eui 无 AI 工坊/版本矩阵/贡献/变更；
  3. 自由组合只有静态检视页，两站都没有运行中的组合示例；es-pc 无 `useComposition` 示例；
  4. 三站导航组名/页名/顺序漂移（见 4.2.4）；"30 秒上手"位置错误；
  5. 同一内容三站重复维护的范围不清：Cases/AI Garden/Composition/Recipes/Quickstart/Fragment/NativeVsAi/Flagship/AiGenerated 为三站复制（生成数据或手写壳）；Why/Comparison/Benchmark/Roadmap/Vue2 EOL 只在主站（或子站生成文档）；需要明确「主站 canonical / 子站 renderer demo / 链接主站」的 ownership 矩阵，减少分叉；
  6. 文案/数字/组件能力在子站与主站不完全同步（例如旧 pricing/claims 同源但首页/Guide/AiTools 手写壳各自表述）；需要单源化（`docs/product/*.json` + 生成）与守卫。
  7. **es-eui 安装/入门不可执行或缺口**：安装页按需方案引用不存在的 `lib`/`theme-chalk`；`quickstart` 的「下一步」缺整页 CRUD；`EsCrudPage` 仅 2 例（es-pc 11 例）；介绍页「14 控件」「0 依赖负担」「版本停在 1.4」过期（`check:site-claims` 盲区）。
  8. **共享内容与子站渲染端不一致**：`recipes.md` 的 TS 块写死 `@es-plus/vue3`+`element-plus`，两站仍标「内容与主站同一来源/可直接抄」；`quickstart` 的 `%PKG%` 替换是对的，但 recipes 没有等价替换；`GuideRecipes` 需要分端代码/明确提示。
  9. **子站 AI 证据/agent 口径高估**：es-pc/es-eui 在 manifest 中给 `employee-roster` 等标 `execute`，但 AI 画廊 e2e 只在主站 project 跑；`subsites.spec.ts` 只测 4 条通用断言；`fragment-dashboard` 页仍写「es-pc 没有 e2e project」（S28 后已过时）；`ai-showcase.md` 旧计数/旧说法。
  10. **es-pc 首页无主导航 + 导航激活态 + 名称漂移**（见 4.2.2）；es-eui 导航模型与 `site-structure.md` 不一致、`/components` 未包 `DocShell`、裸 `/component` 空页、同 SFC 双路由（见 4.2.3）。这些是「三站功能与导航设计是否合理」的直接扣分项，但修起来多为 P1 级小改。

---

### 4.5 审查局限与残余风险

- 本轮未重新跑完整浏览器实走（沿用已有 e2e 结果：组合 11 条、visibleWhen 2 条）；新增 demo 之前需补 e2e/截图/可访问性检查。
- 未验证公网三站与 HEAD 的版本一致性、CI 远端、发布状态；README 指向线上域名，需发布/部署流程核对。**npm latest 与 unpkg 由 source-audit 实查**（shared/mcp 2.0.0、vue3 1.9.0、core 1.5.1；published shared 2.0.0 仍 composition@3/artifact@2）——建议发布前再核对一次。
- 竞品描述：source-audit 直接抓取了 GitHub/官网标题与简介（未引用星数/版本）；`web_search` 401 不可用，未逐项核对所有竞品现状；上线前请按官方文档复核并加日期/链接。特别是「Avue AI 开发能力」「fast-crud 多 UI」已提示原口径需复核。
- 源码能力中与站点宣传相关的边界：`composition@4` 支持 stack/grid/tabs 与 component/slot，但不是任意画布/BI；页面壳/多页路由/登录/菜单**明确不做**；表单数组/子表单、多列排序/行拖拽、懒加载树、移动端卡片、键盘网格等未实现或受限；复杂表格（编辑/导出/汇总/键盘）主要走 vxe，antdv/vue2 无虚拟滚动；后端鉴权/数据权限仅 UI fail-closed；SSR 仅声明式；AI 评测为单模型/固定语料/非业务正确率；Vue2 已 EOL；发布前 `GENERATOR_VERSION` 与版本脚注需同步（见 `ES-PLUS-P2-CLOSURE-SUMMARY.md` §3/§5）。
- 已知工程小尾巴：`a19-a20-capability-ledger.spec.ts` cwd 敏感（单测口径排除后 1725）；`check:prerender` 不在一致性链；`check:eval-freshness` 仍提示产物 commit 落后 HEAD（预期）；`check:site-claims`/`doc-numbers`/`nav-coverage` 等绿但漏检本文多处问题（语义/可执行/诚实）；`site-structure.md` 过期；`docs/ai/ai-showcase.md`、`docs/internal` 部分旧说法；修复本报告 P0/P1 后需重跑 `check:consistency`、e2e、导航/文案/发布态守卫、截图/llms/sitemap（预计 194 步 → 增加新守卫）。
- 子审计笔记（`.tmp-audit/*.md`）包含逐页/逐文件证据与更细的 P2 清单；本报告已吸收关键项，实施时可直接对照，避免遗漏「Playground 缺 `playground.crudConfig` key」「VersionMatrix 残留 `**`」「Home「手动事件 0」与源码不符」「`AiCaseHost` 隐藏 promptTrials」等小缺陷。

---

## 5. 详细设计方案

> 设计目标：让一个第一次访问的 Vue 中后台开发者，在 **10 秒** 内说出「es-plus 是什么、有哪两条主路、和别的方案差在哪」，在 **1 分钟** 内看到两条主路的真实运行与代码、明白 AI 可验证交付，在 **10 分钟** 内能跑起第一条整页 CRUD / 第一个组合页，并知道边界与下一步。三站讲同一个故事，但各自承担渲染端/迁移门户的角色；所有主张可回溯到源码/产物/评测/守卫。

### 5.0 设计原则、术语与不变量

**原则**
1. **两条主线是一级公民**：整页 CRUD 与自由组合在首页、导航、快速开始、能力地图、对比页同等出现；「片段拼装」「逃生舱」是辅助模式，不抢主线。
2. **先证据，后形容词**：每个卖点必须挂「可运行示例 / 可复制代码 / 可复跑命令 / 可核对产物」；没有证据的形容词删除或标「规划」。
3. **说准比说满重要**：三端、AI、迁移都写清「一致的是什么、不一致的是什么、边界在哪」；保留 `benchmark`/`claim`/`+19.4% 反例` 的诚实文化。
4. **单一事实源 + 生成 + 守卫**：导航、能力地图、示例数据、AI claim/origin、品牌文案、数字都单源；守卫从「存在性」升级到「语义/可执行/诚实」。
5. **发布态与文档态一致**：未发布的能力不得以「已支持/已上线」口吻出现；或者先发布再宣传。
6. **渐进迁移**：保留现有 URL 与锚点；新增页面为主；旧链接 redirect；不破坏已收录 SEO/llms/外部链接。
7. **三站同叙事、不同渲染端**：主站 canonical；子站是渲染端门户 + 本端示例 + 迁移入口；不把主站全文复制三份，能用单源生成的就生成。

**术语（三站 + 文档统一）**

| 术语 | 定义 | 不要混用 |
| --- | --- | --- |
| 整页 CRUD | `StructuredCrudConfig`/`surfaces` → 生成器 → 一整个 `EsCrudPage` 页面（查询+表格+弹窗+动作+权限/i18n…） | 不要用「配置化表单/表格」代替整页 |
| 自由组合 | 多区块页面：片段 + 手写组件 + layout（stack/grid/tabs）+ wires/guard；可用 `generate_composition`（composition@4）生成，也可手写模板 + `useComposition` 运行时 | 不要与「片段拼装」「组合画廊」混称 |
| 片段拼装 | 宿主手写页面里嵌 `generate_form`/`generate_table`/`generate_dialog` 的片段（`fragment-dashboard`） | 不是自由组合生成器 |
| 组合画廊 · 18 例 | CRUD 多面归并的组合事实与三端产物检视（数据/一致性证据） | 不是自由组合完整示例；不要叫「片段组合画廊」 |
| 组合工作台（CompositionLab） | 新的运行中的多区块自由组合示例（生成 Page.vue + 手写等价 + 调试/接管） | 不要叫「画廊」 |
| AI 案例画廊 | 10 例 claim/origin/replay/下载/运行的案例集合 | 不是全部 AI 生成；页面必须显示 origin |
| 可验证交付 | 生成 → 审查/修改（patch@1/$id、handoff/claim/eject）→ 校验（artifact@3/verify_artifact/host/守护/eval） | 不要用「AI 生成即编译」概括 |
| 三端同源 | 同一配置/同一 `pageSchema` 在三渲染端可运行；wrapper/事件/组件按端适配；能力有差异矩阵 | 不要说「一致界面/只差一行 import/字节级相同」 |
| AI 工坊 | `/ai-crud`（NL → 配置/页面 + trace/preview/code/replay） | 不要与「AI 案例画廊」混称 |

**不变量（验收级）**
- 首页 10 秒内可见：整页 CRUD、自由组合、三端同源、AI 可验证交付；导航≤2 层，任一主线≤2 次点击可达。
- 任何「可交互/可运行/可验证」主张必须有可点击的 demo 或 e2e/守卫；任何数字带口径+日期+来源。
- 三站组名、页名、概念名一致；子站可少内容，但入口必须指向主站 canonical 或本端示例，不能 404/空页。
- 未发布能力不得出现在「已发布/已上线」语境；文档能力领先 npm 时必须有「main/未发布」提示。

### 5.1 定位、叙事与文案（Copy Deck）

**5.1.1 定位句**

- 品牌定位（保留）：**中后台 CRUD 的配置层**。
- 扩展定位：**整页 CRUD、自由组合、三端同源、可验证交付。**
- 一句话：**一份配置，两条主路，三端同源，可验证交付。**
- 英文：*The configuration layer for admin CRUD — full-page CRUD, free composition, three renderers, and verifiable AI delivery.*
- 10 秒版：**整页 CRUD 与自由组合两条主路；一份配置三端同源；AI 只写配置，产物可审、可改、可验证。**
- 1 分钟版：看两条主线 demo（各 1 个运行示例 + 代码）、三端实拍、1 个可验证交付闭环（artifact/patch/verify/eval）、能力地图与「不适合」边界。
- 10 分钟版：quickstart → 整页 CRUD 完整示例 → 自由组合工作台 → 10 个配方 → AI 交付/工坊 → 迁移/对比。

**5.1.2 首页文案（建议）**

- eyebrow：`ES-Plus · 中后台 CRUD 的配置层`
- H1（推荐 A）：`一份配置，两条主路` / 第二行 `整页 CRUD 与自由组合`
  - 备选 B：`整页 CRUD 用配置，自由组合不被锁死`
- 副题：`一套配置与运行时，既能生成整页 CRUD，也能自由组合多区块页面；同一份配置在 Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI 三端可运行；AI 只写配置，产物可审、可改、可验证。`
- 身份行保留：`本站渲染端 · @es-plus/vue3 · npm i @es-plus/vue3 element-plus`
- CTA：主 `看两条主线`（→ `/two-routes`）；次 `5 分钟上手`；文字链 `AI 工坊` / `Playground` / `GitHub`。
- 首屏图：不是一张旗舰截图，而是「整页 CRUD / 自由组合」**双图并排**（或可切换 tabs），一张旗舰审批、一张组合工作台；下方三端实拍。
- 4 张承诺卡（替换现有 3 张）：
  1. **整页 CRUD，一份配置** —— 查询/表格/弹窗/动作/权限/i18n 一处配置；模板+事件胶水 115→27 行（−76.5%，口径见下）。证据：旗舰、AI 画廊、12 个组件示例、10 个配方。
  2. **自由组合，不被 DSL 锁死** —— 片段 + 手写组件 + layout（stack/grid/tabs）+ wires/guard；标准页面用配置，非标页面可组合，必要时 handoff/eject 接管。证据：组合工作台、useComposition、配方 5–7。
  3. **三端同源，按端适配** —— 同一配置、同一 `pageSchema`，三端可运行；wrapper/事件/组件按端适配，能力差异见「三端差异矩阵」。证据：三站实拍、e2e、tri-render 数据（中位差与能力矩阵一并展示）。
  4. **AI 可验证交付** —— LLM 只写配置/意图 → 确定性编译 → `artifact@3` 指纹 → `patch@1`+`$id` 可审 diff → `verify_artifact`/host 状态 → eval/claim 阶梯。证据：AI 工坊、AI 画廊、工作流、AI 交付页、评测。
- 首页「两条主线」区（新增，位于 proof 之后、AI 之前）：两张卡 + 各 3 条要点 + 截图 + CTA「看完整示例」「读指南」；明确「标准列表页 → 整页 CRUD；多区块/自定义布局 → 自由组合；只嵌片段 → 片段拼装」。
- AI 区：保留 `AiLiveDemo`（本地规则/可接 LLM），旁边放「可验证闭环」四步图 + 当前 eval 口径（带日期/命令/边界）+ CTA「看 AI 可验证交付」。
- 三端区：三张实拍 + 三站链接 + 「一致的是什么/不一致的是什么」链接；不放「只差一行 import」。
- 证据/成本区：保留实测 76.5%/40.4% 与 +19.4% 反例（注明口径）；不放无依据的 0 成本/95%。
- 适配/不适用：`fit-guide` 扩展（见 5.1.4）。
- 上线步骤：`npm create es-plus@latest` / MCP 一行接入（注明版本与是否需要 main）；三步注册。
- 页脚：增加「两条主线」「AI 可验证交付」「对比与护城河」「迁移与上线」入口；去掉「AI 工具链 → 画廊」错链。

**5.1.3 为什么是 es-plus（`why-es-plus` 重写要点）**

保留：一、后台开发的真实代价（含 1.1 行数膨胀）；二、复杂交互的隐性税；三、AI Coding 时代的新痛点（幻觉/不一致/无法审/改不动/无法回归）；四、解题思路；五、核心能力深度解析（补：自由组合、契约/可验证、handoff、debug；整页 CRUD 与组合的双主线图）；八、真实 ROI（改为「假设推演」，标明假设、公式与不可量化项；删除「维护成本 0/启动成本 0/95%/40%→95%/30→8 分钟」无来源数字，AI 部分引用 eval 四口径）；九、什么场景选/别选（补：多区块工作台可以组合、BI 大屏/移动端/表单数组不做；迁移边界）；十、3 步上手（补两条主路入口）。

重写/新增：
- **六、对比竞品**：合并为类别矩阵（见 5.4.2/附录 D），每类写「它强在哪 / 我们不同 / 何时选它」；补 fast-crud、vben/soybean/Ant Design Pro、AI 页面生成器、通用 coding agent + 现有组件库；Avue AI 能力、fast-crud 多 UI 需复核；取消「所有/唯一」。
- **七、AI 可验证交付闭环**（替代「AI 时代核杀技：MCP + CLI + E2E」）：MCP 23/17 工具（完整表，含 patch_config/verify_artifact/generate_composition/read_page）、前置门/资源、生成→artifact→host→read_page→patch→verify→handoff/eject→eval；把「LLM 只写配置、编译/审查/验证由确定性层负责」讲成护城河；诚实写「不证明业务正确、单模型/固定语料、发布态」。
- 架构图：补 `@es-plus/core`、`adapter-antdv`；工具/preset/迁移数字从源码/真相生成或修正（23 tools/17 front-door、9 presets、19/13 → 23/17）。
- 删除 StackBlitz、旧 `generate_crud(name, apiUrl, ...)` 流程、旧预算数字（350.8→26.2）；改 354.7→29.3（或动态引用）。
- 增加「三端一致到底一致什么」小节：同配置/同 pageSchema、行为契约、组件/wrapper 差异、能力矩阵、Vue2 示例状态、tri-render 数据。

**5.1.4 选型与边界（`fit-guide.json` 扩展）**

`fit` 新增：
- 「标准 CRUD 页 + 少量非标多区块页」——标准页走整页 CRUD，非标页走自由组合/组件，不必在低代码平台和手写之间二选一。
- 「想让 AI 生成后台页，但必须能审、能改、能回滚、能进 CI」——LLM 只写配置，artifact/patch/$id/verify/eval 可验证。
`notFit` 新增/明确：
- 「需要任意 BI 大屏/画布/拖拽编排」——组合只到 stack/grid/tabs + 组件/slot，不做自由画布。
- 「想用 AI 自由生成任意界面/营销页/React 应用」——用 AI 页面生成器/自由编码；es-plus 聚焦 Vue 中后台 CRUD。
- 「只想用一行 import 零成本迁移整个 Vue2 应用」——配置可复用，壳/路由/组件库仍需迁移（见迁移页）。
- 「不用 Element Plus / Element UI / Ant Design Vue」「表单数组/子表单为主」「移动端优先/严格键盘网格」等边界。

**5.1.5 品牌文案单源（要改的地方）**

- `docs/brand/slogan.json`：`positioning`、`positioningEn`、`slogan.zh/en`、`subtitle`、`promises[4]`（新增 `free-composition`、`verifiable-ai`；`cross-renderer` 描述改按端适配）。
- 同步：`scripts/sync-brand.mjs` 生成的 `es-plus-docs/src/brand/slogan.json`、各站 `Home`、`AppFooter` note、`useHead`/meta、JSON-LD、`llms`；`docs/product/fit-guide.json` → 三站 data；`README.md`/`README.en.md` 引言与「核心特性」；`page-meta.ts` 的 title/description；英文核心页（见 5.4.4）。
- 标题/描述（示例）：
  - title：`ES-Plus — 中后台 CRUD 的配置层：整页 CRUD、自由组合、三端同源、可验证交付`
  - description：`一份配置生成整页 CRUD，或自由组合多区块页面；同一份配置在 Vue 3 + Element Plus / Ant Design Vue、Vue 2 + Element UI 三端可运行；AI 只写配置，产物可审、可改、可验证。`
- **禁止/必改文案**（见 5.4.1 守卫）：`不做任意布局编排`（作为整体结论）、`只到 CRUD`（作为整体范围）、`换一行 import`+`零成本`、`一致界面`、`字节级相同的三端代码`（作为通用承诺）、`维护成本 0`、`启动成本 0`、`95% 自定义灵活度`、`换一行 import 成本接近 0`、`StackBlitz`、`区别于其他所有`、`AI/MCP ❌`（无日期/无来源）等。

**5.1.6 发布态声明（必须与文案同步）**

- 若在发版前上线新文案：首页/安装页/AI 页/README 顶部必须有统一提示：「当前文档对应 main 分支；npm 最新版为 X（发布日期）；本文提到的 Y 能力尚未发布」；`npx` 命令旁标注版本。
- 建议顺序：**先消费 changesets 发版**（同步 `GENERATOR_VERSION`、版本脚注、`server.json`、徽章/README/包 README），再上线新站点；发版后核对 unpkg 的 `useComposition`/`patch@1`/`artifact@3`/`@4` 与工具数；再撤下「main 未发布」提示。无论哪种，都加 `check:release-state` 守卫（§5.4.1）。

### 5.2 目标信息架构与导航

**5.2.1 主站 7 组（建议 45 项；主导航只留高频/决策/主线/证据/组件/迁移/对比）**

| 组 | 项（中文） | 路径 | 动作 | 说明 |
| --- | --- | --- | --- | --- |
| **开始** | 为什么是 es-plus | `/guide/why-es-plus` | 移到组首 | 先回答「为什么」；改标题可为「为什么是 ES-Plus」 |
| | 两条主线 | `/two-routes` | **新增** | 决策表 + 两个 demo 入口 + 共享契约；取代散落的主线入口 |
| | 能力地图 | `/capabilities` | **新增** | 能力→演示/配方/文档/证据/边界；回答「所有能力」 |
| | 5 分钟上手 | `/guide/getting-started` | 保留/改名 | 安装→注册→第一个整页 CRUD；链两条主线 |
| | 30 秒看懂 | `/quickstart` | 保留/改名 | 改为「两条主路 × 2 案例」（见 5.3.1） |
| | 案例总览（L1–L5） | `/cases` | 从「核心案例」移入 | 作为学习梯度/索引入口；不再当唯一案例组 |
| | 实战配方 | `/guide/recipes` | 保留 | 10 个配方（补渲染端包名/可复制） |
| **整页 CRUD** | 完整指南 | `/guide/crud-page` | 从「快速开始」移入 | 概念→配置→IR→patch/verify |
| | 完整示例 | `/demos/crud` | **新增** | 手写 + AI + 生成源码 + patch/verify + 三端（§5.3.2） |
| | 旗舰案例 · 合同审批 | `/flagship-approval` | 从「核心案例」移入 | 保留；作为完整业务闭环 |
| | AI 一句话成页 | `/ai-generated` | 从「核心案例」移入 | 保留；注明 origin/claim |
| **自由组合** | 组合指南 | `/guide/composition` | **新增** | 概念/两种写法/layout/component/slot/wires/guard/debug/handoff/边界 |
| | 组合工作台 | `/demos/composition` | **新增** | 运行中的多区块/自定义布局完整示例（§5.3.3） |
| | useComposition 手写组合页 | `/advanced/use-composition` | **新增** | 把现有锚点示例提升为独立页；`/advanced/linkage#demo-use-composition` 保留锚点/跳转 |
| | 片段拼装看板 | `/fragment-dashboard` | 从「AI 证据」移入 | 片段拼装模式；保留 claim compile 说明 |
| | 组合画廊 · 18 例 | `/ai-gallery/composition` | 从「AI 证据」移入 | 改名/定位为「组合事实与三端产物检视」；不充当主线 demo |
| **AI 原生** | AI 工坊 | `/ai-crud` | 从「AI 工具链」移入/改名 | 保留；补 origin/replay 说明与「改/验」链接 |
| | 可验证交付 | `/guide/ai-delivery` | **新增** | 闭环/契约/claim/eval/边界/活例（§5.3.4） |
| | MCP Server | `/guide/mcp-server` | 保留 | 工具 23/17 + 资源；与源码同步 |
| | CLI | `/guide/cli` | 保留 | create/validate/patch/--ai |
| | AI 案例画廊 | `/ai-gallery` | 保留 | 显示 origin/per-site claim；修下载/簇 |
| | MCP 工具工作流 | `/ai-gallery/workflows` | 保留/改名 | 补 8 个工具 + envelope/host；统一名称 |
| | 评测与基准 | `/guide/benchmark` | 从「关于」移入 | 性能 + 准确率口径/实时入口；与 `/guide/ai-delivery` 互链 |
| | 原生 · 手写 · AI 对照 | `/native-vs-ai` | 从「AI 证据」移入 | 保留 |
| **组件与引擎** | 组件总览 | `/components` | 保留 | 补全六类（含 EsDialog、ErrorBoundary、SvgIcon）；从总览链接冷门组件 |
| | EsForm | `/components/es-form` | 保留 | |
| | EsTable | `/components/es-table` | 保留 | |
| | EsDialog | `/components/es-dialog` | **加入导航** | 统一 `/advanced/use-dialog`（redirect/别名）；首页卡片同步 |
| | EsCrudPage | `/components/es-crud-page` | 保留 | 12 示例可复制/预览；补生成/AI/IR 链接 |
| | 高级联动 | `/advanced/linkage` | 保留 | useComposition 锚点保留并链新页 |
| | vxe 引擎 | `/advanced/vxe-table` | 从「引擎」移入 | 保留 |
| | Playground | `/playground` | 从「组件 API」移入 | 修 `playground.crudConfig` key；补完整 CRUD 配置示例 |
| **迁移与上线** | Vue2 指南 | `/guide/vue2` | 从「生态」移入 | |
| | AntDV 适配器 | `/guide/adapter-antdv` | 从「生态」移入 | |
| | 迁移指南 | `/guide/migration` | 从「生态」移入 | 写清「复用配置，仍需迁壳/路由/组件库」 |
| | 权限与 i18n | `/guide/permission-i18n` | 从「生态」移入 | 补「UI 权限不是安全边界」 |
| | Schema 接入 | `/guide/schema-setup` | 从「生态」移入 | |
| | Vue2 支持周期 | `/guide/vue2-eol` | 从「关于」移入 | |
| | 上线检查清单 | `/guide/go-live-checklist` | 从「关于」移入 | 补 `NAV_ORDER` |
| | 版本矩阵 | `/version-matrix` | 从「关于」移入 | 修 `**` 残留；统一清单位置 |
| **对比与关于** | 对比与护城河 | `/guide/comparison` | 从「关于」移入；重写 | 5 类竞品 + 「它强在哪」+ 护城河 + 边界 + 日期/来源 |
| | 路线图 | `/guide/roadmap` | 从「关于」移入 | 修「不接任意布局」、数字、守卫数；补已落地 |
| | 常见问题 | `/guide/faq` | 从「关于」移入 | 加三端/AI origin/发布态/迁移边界 FAQ |
| | 变更日志 | `/guide/changelog` | 从「生态」移入 | |
| | 贡献指南 | `/guide/contributing` | 从「关于」移入 | 更新守卫数/文档数/命令 |

**移出主导航（保留路由、搜索、页脚或页内链接）**：`installation`（并入 5 分钟上手安装段，保留深链）、`usage`（被两条主线指南覆盖，保留路由）、`es-error-boundary`、`svg-icon`（从组件总览可达）、`advanced/use-dialog`（统一到 `/components/es-dialog`，旧地址 redirect 或保留兼容）。**说明**：导航项数从 42 → 约 45，但分组从「文档类型」变成「用户旅程 + 主线 + 能力 + 参考」，每组 ≤8，首屏信息密度下降；冷门页靠搜索/页内/页脚可达。

**5.2.2 顶栏与页脚**

- 顶栏 7 项与侧栏一级组同名同序：`首页 / 两条主线 / 整页 CRUD / 自由组合 / AI 原生 / 组件 / 对比`（或 6 项：首页/两条主线/AI 原生/组件/能力地图/对比；不要继续出现「高级」这种侧栏没有的组）。`案例/Playground/AI 工坊` 可由两条主线与 AI 组页内进入，不占顶栏。
- 页脚四列：`产品`（两条主线、整页 CRUD、自由组合、能力地图、对比与护城河）、`AI 原生`（AI 工坊、MCP、CLI、可验证交付、评测）、`开发者`（快速开始、组件、配方、迁移、上线检查）、`关于`（路线图、FAQ、贡献、GitHub、三站切换）。修 `site-footer.js` 的「AI 工具链 → 画廊」错链。
- 搜索：索引覆盖所有新增页；标题与侧栏一致；`llms.txt`/md 镜像同步（`llms:gen`）。
- 面包屑/上下篇：`NAV_ORDER` 与侧栏同源（由 `navigation.json` 生成），修 `go-live-checklist` 漏项；首页/案例/新 demo 不挂文档 chrome（与现规则一致）。

**5.2.3 子站导航（同 7 组骨架，items 按端）**

**es-pc（AntDV 渲染端门户）**
- 开始：两条主线（本端，或复用主站 `/two-routes` 数据渲染） / AntDV 快速上手（`/guide`） / 30 秒看懂 / 实战配方 / 上线检查清单
- 整页 CRUD：完整示例（AntDV） / 旗舰案例 / AI 生成（AntDV） / Playground
- 自由组合：组合工作台（AntDV，新） / 组合指南（主站 canonical 或共享内容） / 组合画廊·18 例 / 片段拼装看板
- AI 原生：AI 工具链 / AI 案例画廊 / MCP 工具工作流 / 原生对照 / 可验证交付（主站 canonical）
- 组件与引擎：组件总览 / EsForm / EsTable / EsDialog / EsCrudPage / 高级联动 / vxe / ErrorBoundary / SvgIcon
- 迁移与上线：上线检查清单 / FAQ / 与其它方案对比 / 性能与准确率基准 / 路线图 / Vue2 支持周期 / 迁移指引（主站）
- 关于：GitHub / 主站完整文档 / 贡献（主站）/ 变更（主站）
- **修**：`is-landing` 隐藏侧栏时，桌面顶栏给主导航（或 landing 不隐藏侧栏）；补全路由名→菜单 key 映射（10 个）；"30 秒" 移到开始组；`组件总览` 归入组件组；`Playground` 归入整页 CRUD；修 `Guide`/`AiTools` 的包名/链接；补 `两条主线`、`useComposition`、组合工作台、AI 工坊入口（或明确链主站）。

**es-eui（Vue2 迁移门户）**
- 顶栏（5–7 项）：首页 / 两条主线 / 组件 / AI 原生 / Playground / 对比 / GitHub（或保持 5 项 + 左栏承载）；修 Vue Router 3 激活态（`exact` 或自定义 active 逻辑）。
- 左栏 7 组：开始（Vue2 指南、迁移指南、两条主线、30 秒、配方、上线检查、Vue2 EOL） / 整页 CRUD（完整示例、旗舰、AI 生成） / 自由组合（组合工作台（Vue2，若支持；否则写明链主站/不支持）、组合画廊、片段拼装、组合指南（主站）） / 组件与引擎（总览、Form/Table/Dialog/CrudPage、组合、引擎、ErrorBoundary、SvgIcon、安装、快速开始） / 指南（配置、主题、i18n、开发者） / AI 原生（AI 工具链、AI 案例画廊、MCP 工作流、可验证交付（主站）） / 对比与关于（FAQ、对比、基准、路线图、版本矩阵、贡献/变更（主站））
- **修**：首页/hero 突出「Vue2 存量 → 保留配置、逐步换壳」；安装页按真实产物重写（`dist/style.css`+`@vue/composition-api` peer，删不存在的 `lib`/`theme-chalk` 或改为真实按需方案）；`introduction` 数字/版本由包真相生成；补整页 CRUD 入门与 `EsCrudPage` 示例；`/components` 包 `DocShell`；裸 `/component` 默认子路由或 redirect；`/component/quickstart` 去重/redirect；`site-structure.md` 更新。
- `useComposition` 在 Vue 2.6 + `@vue/composition-api` 的兼容性需先验证；若未支持，明确「Vue2 以片段/整页 CRUD 为主，组合工作台见主站/es-pc」，不要含糊。

**5.2.4 单源导航与旧→新映射**

- 新建 `docs/product/navigation.json`：`sections[{id, titleZh, titleEn, order, sites}]`、`items[{id, labelZh, labelEn, path, siteVisibility, canonical, source, status}]`；生成主站 `AppSidebar`/`AppHeader`/`Doc.vue NAV_ORDER`、es-pc `DocLayout`、es-eui `nav-groups.js`/`App.vue`（或生成 JSON 供读取）；守卫校验 7 组、名称、顺序、路径存在、无孤儿、无重复、跨站一致、每站点 visible 合法。
- 兼容：旧 URL 全部保留（`/guide/recipes`、`/advanced/linkage#demo-use-composition`、`/components/es-dialog`、`/advanced/use-dialog`、`/ai-gallery/composition` 等）；新页面用新 URL；`/advanced/use-dialog` 重定向到 `/components/es-dialog`（或反向，二选一，旧锚点保留）；`installation`/`usage` 保留；搜索/llms/sitemap 重新生成。
- 命名规范：组名 ≤6 字、页名 ≤10 字（尽量）；一个概念一个名字；英文标题同步；`AI 原生`（不再用「AI 工具链 / AI 证据」做一级组）；`对比与护城河`；`迁移与上线`；`组件与引擎`；子站与主站同名同序。

---

### 5.3 两条主线展示方案（核心）

#### 5.3.1 quickstart：改成真正的「两条主路 × 2 案例」

- 新单源 `quickstart-cases.json` 的 4 个案例：
  1. **整页 CRUD · 最小配置**：`UserManage`/`合同审批` 最小 JSON（schema / fields / actions / dialogs / toolbar）→ 链接 `/demos/crud` 与 `/guide/crud-page`；代码必须通过 `StructuredCrudConfig` schema/生成器校验（复用 recipe 校验器）。
  2. **整页 CRUD · AI 一句话**：链接 `/ai-generated`（或 `/ai-crud`），注明 origin/claim；代码展示真实调用/结果形态（不是伪 JS）。
  3. **自由组合 · 生成式**：`generate_composition`（intent：nodes + layout + wires）→ 链接 `/demos/composition`；不写 `useComposition` 数组伪代码。
  4. **自由组合 · 手写式**：真实 `useComposition({ nodes: { filter: {artifact:'form', ref}, ... }, emit })` + 模板 ref；链接 `/advanced/use-composition`。
- 每个案例：`title / pain / win / code（真实、可校验）/ route（可运行或完整指南）/ live?`；页面卡片可加「运行中/生成中/手写」徽章；`route` 不再指向不运行的数据检视。
- 保留原 form/table/dialog 片段案例：移到 `/components` 或 `/two-routes` 的「组件基础」区；不再占「两条主路」的 4 个位置。
- 守卫（扩展 `check:quickstart-routes`，建议改名 `check:quickstart-semantics`）：
  - 4 个案例覆盖 2 条主路 × 2 形态（或至少整页 CRUD 1 + 自由组合 1，且每条主路有可运行 demo 链接）；
  - JSON 片段走真实 schema/生成器校验（零告警）；TS 片段做 API 形状断言（同 recipe guard 的 validator 复用）；
  - 表格 `btns` 参数、`useComposition` 参数、路由目标必须存在且为「可运行页面/完整指南」，不能是 `AiComposition` 检视页；
  - 与 `recipes` 的冲突检查：禁止 `nodes: [`/`scene:` 出现在 useComposition 片段；quickstart 中的包名由站点替换（`%PKG%`）或三站分别生成；
  - e2e 链接检查：点击/访问每个 route 返回 200 且页面含关键标记（可运行/指南）。

#### 5.3.2 整页 CRUD 完整示例（`/demos/crud`）：把「能跑」升级为「完整故事链」

**目标**：单页回答「一份配置怎么变成能跑、能审、能改、能验、三端可运行的整页 CRUD」。不再新增重复业务页面——复用现有资产：
- 旗舰案例（手写 JSON + 完整业务闭环 + 成本/边界）；
- `/components/es-crud-page` 12 个示例（完整 SFC + 预览 + 复制）作为「组件级代码字典」；
- AI 生成页/AI 画廊/AI 工坊作为「AI 来路」；
- 新增的只是「叙事容器 + 生成物/补丁/验证代码 tab + 单源数据/守卫」。

**页面结构（wireframe）**
```
[Hero] 整页 CRUD 完整示例：从一份配置到可运行、可改、可验的页面
  徽章：手写配置 / AI 生成 / 三端可运行 / 使用本地 mock 数据
  CTA：运行页面（锚点） · 下载配置 · 看 AI 来路 · 看生成源码
[1. 运行]  ⚠ 本地 mock，不连真实后端；接真实后端见 recipes 10
  旗舰案例/合同审批页面（复用真实组件）+ 三端实拍/链接（主站 / es-pc / es-eui）
[2. 配置] tabs：最小配置 / 完整配置 / AI 来路配置
  代码块带行号/复制/下载；标注必填/可选、字段矩阵（query/table/form/dialog）
[3. 生成物] tabs：Page.vue（生成 SFC） / CrudPageSchema / CrudPageIR（read_page） / artifact@3 envelope / host 块
  说明每个产物是什么、被谁消费、如何复跑（generate_scene / read_page）；只读/可复制/下载
[4. 改一次] 真实补丁结果（由脚本用 applyConfigPatch 预计算，带 baseHash/nextHash/fieldDiff）
  例：给字段加 `$id` 后 rename prop；显示 stale-base 样例；CLI/MCP 命令；标注「不写盘」
  → verify_artifact 结果（通过/失败样例）；host 状态 draft→…→verified；可加「在 Playground 试」链接
[5. AI 来路] 手写 vs AI：链接 /ai-generated、/ai-gallery（显示 origin）、/ai-crud；MCP 调用序列
  detect_project_target → generate_scene({scene:'crud', intent}) → read_page → patch_config → verify_artifact
  说明 claim/replay 含义与 purchase-approval「不可重放」；不混淆手写/配置/AI
[6. 三端] 三张实拍 + tri-render 数据链接 + 「一致的是什么/不一致的是什么」；链接 es-pc/es-eui 示例
[7. 成本与边界] 76.5%/40.4%（口径+反例 +19.4%）；不适合场景；mock/真实后端边界；能力矩阵
[8. 延伸] crud-page 指南 / 12 个组件示例 / 10 个配方 / 旗舰 / AI 画廊 / 对比
```
- **数据/单源**：`docs/demos/crud/` 存 `config.json`、生成物（由脚本产出、提交并 guard 新鲜度）、补丁/验证结果 JSON、mock 数据；页面只读这些 + 复用组件；禁止手抄生成物。生成脚本可复用 `generateFromConfig`/`emitSceneArtifact`/`applyConfigPatch`/`verifyArtifact`（若 verify 仍在 mcp-server，先下沉 shared 或构建期经 MCP 生成，见 5.8 依赖）。
- **代码展示**：等宽、带行号/复制/下载、可折叠；「最小→完整」用 tabs 或 diff；每个 tab 标「生成物 / 手写 / 配置」；每段有「为什么重要/边界」一句；不把 800 行全摊开，默认折叠、按需展开。
- **验收**：route 可运行；代码 tabs 完整（config/Page.vue/IR/artifact/host）；patch/verify 结果来自真实函数/产物（守卫重算）；下载/复制；三端链接；e2e：页面加载、tabs、复制/下载、锚点、补丁结果展示；guard 校验数据/链接/章节；`check:two-lines` 要求存在。
- **不做什么**：不把 `es-crud-page` 12 个示例搬进本页；不假装线上接真实接口；不把「AI 采购申请」说成「同一页面的 AI 版本」，除非用同一 intent 重新生成并冻结（若要做，单列「同一 intent 的 AI 版本」，明确生成记录）；不把 `patch` 说成「全自动改写文件」（只返回新配置/diff，不写盘）。

#### 5.3.3 自由组合完整示例（`/demos/composition` + `/guide/composition` + `/advanced/use-composition`）

**目标**：在站点上第一次真正跑起 `composition@4`：layout（tabs/grid/stack）+ 片段 + 手写组件 + slot + wires/guard + Page.vue + `useComposition` 运行时 + debug + handoff/claim/eject + verify；让「自由组合」成为可运行、可抄、可验证的第二条主线。

**场景建议**：「运营工作台 · OrderOps」：
- nodes：
  - `filters`：form 片段（查询/重置按钮）
  - `orders`：table 片段（role: master；rowActions: edit / cancel?；数据 mock）
  - `edit`：dialog-component 片段（编辑订单；onSuccess→刷新）
  - `chart`：**component**（`HostChart`/原生 SVG 图表；`manifest: { exposes:['refresh'], emits:['point-click'] }`）
  - `header`：**slot**（页头/工具栏，由宿主/页面填）
  - 可选 `approvals` 第二张表（master-detail）或第二弹窗；至少让「多区块」成立
- layout：`tabs`（region `orders`：filters+orders+edit；region `insight`：chart+header）；代码 tab 另给 `grid`/`stack` 变体；说明 `stack/grid/tabs` 是全部支持类型，**不是任意画布**。
- wires：filter.query→orders.reload、orders.row-action#edit→edit.open、edit.onSuccess→orders.refresh、chart.point-click→页面事件（或筛选联动）、guard 示例（如某行按钮仅待处理可点，或 component emit 有 guard）；`writes`/`role:'master'` 按真实契约；contract 派生不到的显式 `wires`。
- 两种写法：
  - **生成式**：intent JSON → `generate_composition` → `Page.vue`（真实路由组件运行；构建期生成 + 提交 + 新鲜度守卫）；展示 `Page.vue`/fragments/envelope/host；
  - **手写式**：同场景的模板 + 3–4 个 ref + `useComposition({ nodes, wires?, emit, debug:true })`；`componentHandlers` 绑图表事件；`debug` 面板显示 `resolution/wiring/dispatches`；**不是**把生成器节点形状直接交给运行时。
- 页面结构：
  1. Hero：自由组合完整示例：多区块、自定义布局、片段 + 手写组件；CTA 运行/看代码/看指南；边界说明。
  2. 运行区：tabs 切换（订单/看板）、查询→表格刷新、行编辑→弹窗→保存→刷新、图表点击→页面事件、slot 区、guard 拦截；debug 开关/面板（resolution/wiring/dispatches）。
  3. 意图表：nodes / layout / wires / guard（JSON，带注释/字段说明）；「为什么这样拆」。
  4. 生成物：`Page.vue`（真实生成内容）/ fragments / `compositionPlan` / artifact@3 / host；复制/下载/新鲜度。
  5. 手写等价：`useComposition` 代码（节点 refs、emit、debug）+ 模板关键段；说明「运行时只负责接线，布局归你」。
  6. 改与接管：`read_page`(compositionPlan) → 改 intent/节点 → 重生成（handoff base）/ `esplus_claim` / `esplus_eject` → `verify_artifact`；说明 CRUD 用 patch/$id，组合用 plan/handoff/eject（不要张冠李戴）。
  7. AI 来路：`generate_composition` 调用序列 + 与 AI 工坊/工作流/AI 画廊的链接；如做 AI 组合案例，明确 origin/claim。
  8. 三端：主站（EP）+ es-pc（AntDV）；es-eui（Vue2）先验证（Vue 2.6 + `@vue/composition-api` 是否支持 v4 inline 页），支持则展示，不支持则明确链接/不支持，不夸大。
  9. 边界：layout 只 stack/grid/tabs；无自由画布/BI/大屏；无自动路由/登录/菜单（展示把 Page.vue 挂进路由的片段）；组件/片段能力见矩阵；e2e claim 写明。
  10. 延伸：`guide/composition`、`advanced/use-composition`、`fragment-dashboard`、`composition gallery 18`（事实检视）、recipes 5/6/7。
- **`/guide/composition`**：概念（片段/组件/slot/layout/wires/guard/页面事件/role/master）、两条写法（生成 vs 手写）、`useComposition` API 参考、`generate_composition` 结构、debug、handoff/claim/eject、错误码/常见错误、边界、与整页 CRUD/片段拼装的选择表；把 `usage.md` 组合段与 `advanced` 示例合并/引用，避免多处漂移。
- **`/advanced/use-composition`**：独立页（现有锚点保留）；示例扩为多表/component/slot 的运行时版本（或引用 CompositionLab 的手写 tab），带模板 refs、`emit`、`debug`、`componentHandlers`、`page events`；把它从 27 个示例的第 25 个提升为「自由组合 → 手写组合页」入口。
- **`/ai-gallery/composition` 降级/改名**：保留为「组合画廊 · 事实与三端产物检视（18 例）」；说明它是 CRUD 多面归并（generation facts），不是 composition@4 布局组合；从 `guide/composition` 链入；quickstart/导航主线不再指向它；避免「三端可交互由 S1 e2e 承担」的错误说明——改为「运行证据见 CompositionLab e2e；本页只做 facts/产物对照」。
- **`/fragment-dashboard`**：保留在「自由组合」或「组件」作为「片段拼装」模式；更新 `knownGap`（片段编排契约已有 `useComposition`/`composition@4`，不再是 gap）；说明它证明「片段作为组件」；与 CompositionLab 的「生成式组合」区分。
- **页面壳/路由**：展示「把 `Page.vue` 挂进路由」的 10 行示例（import + route + layout），明确「es-plus 不生成登录/菜单/路由守卫/后台壳；`create-es-plus` 是示例脚手架」；不要宣称自动多页壳。
- **验收/e2e**（新增 `composition-demo.spec.ts`，或扩展现有）：
  - 生成 `Page.vue` 在 main 真实运行；tabs 切换；查询→表格刷新；行编辑→弹窗→保存→刷新；图表 emit→页面事件；guard 拦截（dispatches 中 blocked）；slot 可见；debug 面板三视图；
  - 手写 `useComposition` tab 运行/等价断言（或至少单元/e2e 验证 runtime）；code tabs 可切/可复制/可下载；
  - es-pc 渲染版本（同一 intent）运行 smoke；es-eui 若支持则 smoke，否则明确不支持；
  - `check:two-lines` 校验页面/章节/数据/链接；`verify_artifact`/handoff/eject 结果来自真实函数/产物；
  - 截图入 `product-shots`；导航/llms/sitemap/搜索同步。
- **依赖/风险**：`Page.vue` 挂载与 mock 数据注入；`verify_artifact` 目前可能只在 mcp-server，需下沉 shared 或构建期预计算；es-eui Vue 2.6 兼容性；tabs 样式/可访问性；构建时间/首屏预算；**若源码/环境不支持，先补源码/测试，不要用静态图或假 demo 代替**。

#### 5.3.4 AI 可验证交付（`/guide/ai-delivery`）与 AI 证据修正

**页面结构**
1. 为什么需要「可验证交付」：AI 写后台页的四类失败（幻觉 API、风格漂移、不可审、不可回归）+ es-plus 的约束式做法。
2. 闭环图（与 §2.2 一致）：NL → MCP/conventions/types → LLM 配置/意图 → validate/refine → 确定性编译 → artifact@3 → host@1 → read_page/IR → patch@1/$id → verify_artifact → handoff/eject → eval/claim；标清「谁负责什么」。
3. 契约表：artifact@3（SHA-256、regionHashes、generator/7 contracts；不含 host）、patch@1（add/remove/replace/test、stale-base/no-change、$id/renamed、原子/不写盘）、host-protocol@1（state/states/ownership/preflight/runtime/preview/verify/next/budget；状态机）、verify_artifact（只判不改）、handoff/eject、debug；每项给「保证什么 / 不保证什么 / 复跑命令」。
4. 活例/快照：真实 `applyConfigPatch` 结果（diff、nextHash、fieldDiff.renamed、stale-base）、`verify_artifact` 结果、`host` 块、artifact envelope；用构建期真实输出 + 守卫；「在 AI 工坊试一次」/「CLI 复跑」。
5. AI 评测：四口径（definition95 / scoped zero-edit / core / compileRate）、当前值（2026-12-16，deepseek-flash，baseline v9：95.35% / 84.65% / 47.44% / 100%；exactIntentFull 32.56%；en 75.79%；vxe 3/3）、弱维（permissions 40%、tableBtns 48%、operationColumn 60%、membership 64.65%、dataOptions 52.94%）、语料 239/留出 215、失败样例链接、命令、日期；**不写「可用率/准确率保证」**。
6. AI 能/不能：能（受约束 CRUD/片段/组合意图、生成可编译产物、校验/补丁/验证/回放）；不能（任意 NL、业务正确性、未见布局、无人工 review、脱离 golden/单模型泛化）。
7. 入口：AI 工坊、AI 画廊（显示 origin/per-site claim）、MCP 工作流（补 8 工具 + envelope/host）、benchmark、README 徽章；离线/本地规则/自部署说明。
8. 护城河与边界：与「通用 AI 页面生成器 / coding agent」的差别；不承诺「AI 全自动」；发布态提示。
9. 继续读：mcp-server/cli/recipes/capability map/comparison。

**AI 证据修正（必须与页面同批）**
- AI 画廊：显示 `origin`（AI/配置/手写）与 per-site claim（三站各自）；列表标题/说明按 origin 重述（或拆三个区）；`purchase-approval` 明示不可重放；「下载 schema」对无 schema 条目禁用；12 簇全部展示（按 `clusters` 全量或改分组算法）；`employee-roster` 展示真实 promptTrials/尝试次数（不隐藏）。
- AI 工坊：回放只筛 `origin==='ai'` 且 `frozen-config`（当前只有 employee-roster），或改称「回放冻结配置」并显示 origin/model；保留本地规则/LLM 两条路径说明。
- AI 画廊/工坊/工作流：补 `generate_composition`、`read_page`、`patch_config`、`verify_artifact`、`generate_crud_from_config`、`validate_intent`、`coverage_report` 等；工作流至少覆盖「validate→generate→read→patch→verify→artifact/host」一条完整链，并展示 envelope/host 结构化块（不只文本）。
- `ai-showcase.md` 更新：10 例、origin 分布、17 条 e2e、子站 project 现状、片段编排契约已有；不要旧计数/旧说法。
- `purchase-approval`：补 e2e 或把主站 claim 降为 `compile`（加静态守卫）；`execute` 只在有 e2e 的端显示。
- 新增守卫（§5.4.1）：`check:ai-evidence` 校验 origin/per-site claim/replay/e2e/下载/簇；`check:ai-delivery` 校验页面必需节与链接/数字。
- 评测链接：`benchmark`/`roadmap`/`why` 的「实时准确率」指向新评测页或 `/fragment-dashboard` 增加 eval 区块（推荐独立 `/guide/ai-delivery#eval` 或 `/ai-evaluation`）；主站补徽章或删「见徽章」；弱维/失败样例公开（可折叠）。

#### 5.3.5 能力地图（`/capabilities`）与对比/护城河（重写 `/guide/comparison`）

**能力地图**（单源 `docs/product/capability-map.json`）
- 行：§4.1.5 的 37 行（可合并为 28–32 行），字段：`id/domain/capability/status（verified|partial|roadmap|not-supported）/summary/demo/docs/evidence/boundary`；页面按域分组、可筛选/搜索；每行至少一个「看示例/看代码」链接 + 证据（e2e/guard/eval/命令）；`not-supported` 行明说（页面壳/任意布局/表单数组/移动端等）。
- 用途：首页承诺卡/两条主线/对比页都引用同一份；「所有能力」问题由它回答；新能力上线必须登记；守卫校验链接/证据/无「已支持但无 demo」。
- 将 `ComponentsIndex` 的「六类」与 `component-doc`/侧栏对齐（EsDialog/ErrorBoundary/SvgIcon 全列）；`feature-coverage` 数据保持但不再用 D 级页面掩盖产品能力。

**对比与护城河**（`/guide/comparison` 重写；可拆「对比」+「护城河」两节）
- 开头：立场（不裁断谁更好；只谈边界、结构与可验证数字；外部事实标日期/链接；每个类别写「它强在哪」）。
- 一张定位图/表：交付形态（库/模板/平台/AI 生成器/UI 库）× 自由度（强约束 CRUD ↔ 任意 UI）× 可验证性；es-plus 落在「嵌入现有工程 + 可配置两条主路 + 可验证 AI 交付」。
- 分节（至少 6 类）：① 原生手写（含实测 76.5%/40.4% 与 +19.4% 反例）；② Admin 模板/脚手架（vue-element-admin、pure-admin、plus-admin、vben、soybean、Ant Design Pro 类）：克隆快、壳全；es-plus 是库、互补；初建项目模板更快；③ 配置化 CRUD/表单（fast-crud、Avue、form-create、Formily）：fast-crud 多 UI、Avue 有 AI 开发（需复核）、Formily 表单深；es-plus 差异 = 三端同配置 + 组合/运行时 + 可验证 AI 交付；不声称表单/生态更强；④ 低代码/整页 DSL/内部工具（amis、Appsmith/ToolJet 类）：平台/可视化/任意页面强；es-plus 不做平台/自研组件，只到受限 CRUD+组合；⑤ AI 页面/前端生成器（OpenUI、bolt.diy、onlook、screenshot-to-code、v0/Lovable 类）：自由/设计/全栈强；es-plus 强在约束、可审、可改、可验证、三端、嵌入现有 Vue 中后台；⑥ 通用 coding agent + 现有组件库、自研基建、通用 UI 库/表格引擎：互补/成本/边界。
- 「护城河」节：5 条（三端同配置 + 可验证 AI 闭环 + 双主线/逃生舱 + 迁移/离线 + 工程可信度）；每条给证据与风险；写「什么会削弱护城河」（模型进步、竞品补齐、生态、发布滞后）；明确「不是配置 CRUD/多 UI/AI 生成本身」。
- 「什么场景不要选」：保留并更新（任意布局/大屏、表单数组、移动端、键盘网格、非三套 UI、小项目、不接受配置、要全栈/任意 AI 生成）。
- 「如何核验」：命令/页面/日期；外部项目链接；免责声明；每季度复核。
- 数字：只保留可复跑且有口径的（76.5%/40.4%/+19.4%、eval 四口径、tri-render、守卫/测试数动态）；删除 0 成本/95%/6-12 人月/换一行 import/40%→95%/30→8 分钟（或明确「假设推演」并给公式与假设，不放在标题/卖点里）。
- `why-es-plus` 的竞品段合并到本页或保持精简并链接本页，避免两套；`why` 保留痛点/取舍/AI 闭环/ROI 假设/边界/3 步。

#### 5.3.6 首页与「两条主线」总览页（`/two-routes`）

**`/two-routes`（新增，主线总入口）**
- Hero：`两条主路：整页 CRUD 与自由组合`；lead：`标准页面用配置；多区块/自定义布局用组合；两条路共享三端渲染与可验证交付底座。`
- 决策表：需求 → 推荐 → 入口（标准 CRUD → 整页 CRUD；多区块工作台 → 自由组合生成；已有手写页嵌片段 → 片段拼装；极客/任意 UI → render/原生；大屏/BI/拖拽 → 不适用）。
- 两张主卡：整页 CRUD 卡（截图、3 个要点、CTA 完整示例/指南/配方）；自由组合卡（截图、points、CTA 组合工作台/指南/useComposition）。
- 共享底座图：片段/组件三端渲染 · 同一套契约（artifact/patch/host/verify）· 同一套 AI 工具链与 eval · 同一套守卫/单源文档。
- 各 6 行最小代码对比（整页 CRUD 的 JSON vs 自由组合 intent/useComposition 的 refs），并链真实代码。
- 选择路径：`先跑 5 分钟上手` / `直接看整页 CRUD 示例` / `直接看组合工作台` / `我用 AI 生成`；「读 10 个配方」。
- 边界与不适用（简版）+ 链接 comparison/capabilities。
- 验收：e2e 链接可达；guard 校验两条主路案例/链接/代码；从首页/quickstart/getting-started 均链入。

**首页**：见 5.1.2；同时把 `Cases` 页重排为「案例总览」：顶部「两条主线」卡片（demo/guide），再 L1–L5 梯度，再旗舰/AI 画廊/片段/原生对照；移除「一句话生成的产物页」与 AI 画廊的过度 AI 叙事，按 origin 重述；`Cases` 里链接 `/demos/crud`、`/demos/composition`、`/two-routes`。

**整页 CRUD 与自由组合的「完整示例」对照表**（新增在 `/two-routes` 与 `/capabilities`）

| 维度 | 整页 CRUD | 自由组合 |
| --- | --- | --- |
| 输入 | `StructuredCrudConfig` / `surfaces` intent | composition intent（nodes + layout + wires + guard）或手写模板 + refs |
| 生成器 | `generate_scene({scene:'crud'})` / `generate_crud_from_config` | `generate_composition`（composition@4）；或 `useComposition` 运行时 |
| 产物 | `Page.vue` + `CrudPageSchema` + IR + artifact/host | `Page.vue` + fragments + compositionPlan + artifact/host |
| 修改 | `read_page` → `patch_config`/`patch@1`（`$id`/diff/nextHash） | 改 intent/节点 → 重生成；`esplus_claim`/`eject` 接管；`handoff` base |
| 验证 | `verify_artifact` + host 状态 + eval/守卫 | 同左 + 运行时 `debug`（resolution/wiring/dispatches） |
| 适合 | 标准查询+表格+弹窗+权限/i18n/动作 | 多区块/自定义布局/组件嵌入/非标工作台 |
| 边界 | 不做任意布局；数组/子表单等不做 | stack/grid/tabs + component/slot；不做自由画布/BI/多页壳 |

### 5.4 内容治理、单源与守卫设计

#### 5.4.1 单源与「主张（claim）」治理

**新增/改造的单源文件**

| 文件 | 内容 | 生成/消费 | 守卫 |
| --- | --- | --- | --- |
| `docs/brand/slogan.json`（改造） | 定位/口号/4 promises/英文；三端措辞准确 | `sync-brand.mjs` → 三站 Home/Footer/meta/i18n/llms | 现有 `check:site-claims` 扩展 |
| `docs/product/fit-guide.json`（扩展） | fit/notFit（含组合作业、AI 可验证、迁移边界） | `gen-site-data.mjs` → 三站 | 新 `check:claims` |
| `docs/product/navigation.json`（新） | 7 组/items/三站可见性/顺序/中文名/英文名/旧路径 | 生成或校验 `AppSidebar`/`AppHeader`/`Doc.vue`/`DocLayout`/`nav-groups` | 新 `check:nav-consistency` |
| `docs/product/capability-map.json`（新） | 能力/状态/示例/文档/证据/边界 | `/capabilities` 渲染 | 新 `check:capability-map` |
| `docs/product/two-routes.json`（新） | 决策表/两卡/代码/链接 | `/two-routes` 三站（或主站+子站共享） | 新 `check:two-lines` |
| `docs/product/quickstart-cases.json`（改造） | 2 主路 × 2 案例；真实 API、可运行链接 | `gen-site-data` → 三站 | 新 `check:quickstart-semantics` |
| `docs/brand/claims.json`（新） | 主张 → 范围 → 证据（页面/命令/产物）→ 日期 → 状态（verified/roadmap/external-unverified）→ owner | 被 why/comparison/capabilities 引用/展示 | 新 `check:claims` |
| `docs/cases/ai-cases.json` / `registry.js`（改造） | `origin`、`sites`、`replay`、`e2e` 列表、可下载项、簇全量 | 画廊/工坊/工作流/AI 交付 | 新 `check:ai-evidence` |
| `docs/tri-render/pairs.json` + 能力矩阵（沿用/扩展） | 三端差异实测；能力差异（virtual/editConfig…） | 三端区/FAQ/对比 | 新 `check:claims`（禁止「一致界面/只差一行」） |
| `docs/product/shots.json`（沿用） | 新 demo 实拍（CRUD Story / CompositionLab / AI 交付） | 三站 | `check:product-assets` 扩展 |
| `docs/internal/site-structure.md`（更新/生成） | 导航/计数/模型由真相生成或守卫 | 文档 | `check:nav-coverage`/新守卫 |

**主张分级与写法**

| 级别 | 定义 | 例子 | 展示要求 |
| --- | --- | --- | --- |
| 可验证事实 | 有命令/产物/唯一数据源/日期 | 76.5%/40.4%、eval 四口径、tri-render、180 守卫、e2e | 数字 + 口径 + 日期 + 命令/链接；可复跑 |
| 设计承诺/规划 | 当前 main 未完成或未发布 | patch/verify 在已发布版本、组合工作台、页面壳（不做） | 明确「main / 规划 / 不做」；不放「已支持」位置 |
| 外部定位 | 竞品/生态 | 模板/CRUD 引擎/AI 生成器 | 官方链接 + 截至日期 + 「以官方为准」；不引用版本/性能/星数；每个类别写「它强在哪」 |
| 假设推演 | ROI/工效估算 | 30 页 / 5 个横向需求 | 明示「假设、非实测」，给公式/假设；不放在标题/承诺卡/首屏；AI 可用率使用 eval 口径 |

**禁止项（守卫拦截；允许的历史/引用语境需白名单）**
- 整体范围误述：`只到 CRUD`、`不做任意布局编排`、`不接任意布局编排`（用于整体结论时）；改为「整页 CRUD schema 不做任意布局；组合支持 stack/grid/tabs…；不做自由画布/BI」。
- 三端过度承诺：`一致界面`、`零成本切换`、`换一行 import`（与零成本/一致连用）、`字节级相同的三端代码`、`所有案例 JSON 三端通用`；改为「同一配置/同一 pageSchema；wrapper/事件/组件按端适配；能力见矩阵；视觉随组件库；Vue2 示例状态如实」。
- 无依据数字：`维护成本 0`、`启动成本 0`、`95% 自定义灵活度`、`换一行 import 成本接近 0`、`AI 可用率 ~40%→≥95%`、`30→8 分钟`（未标假设）；`自研 6-12 人月`（未标假设）。
- 绝对化/无来源：`区别于其他所有`、`所有中后台组件库`、`唯一`、`彻底`（除非有明确范围/日期/证据）；`AI/MCP ❌`（竞品，无日期/来源）。
- 过期物：`StackBlitz`、旧 `generate_crud(name, apiUrl, ...)` 流程、旧工具表（19 vs 23）、旧 preset（6 vs 9）、旧计数（90 余条/36 项/18 篇/23 路由等）。
- 失实归因：`模型写出的配置`（非 AI origin）、`录制下来的模型输出`（config origin）、`三端可交互`（无 e2e 的端）。
- 死链/错指：`实时准确率看片段看板`（需页面真有 eval 或改链接）、`见徽章`（主站需有徽章或改链接）。

**必含项（新页面验收）**
- 首页/Why/两条主线：`整页 CRUD`、`自由组合`、`三端`、`可验证交付` 四词；三端准确表述；AI origin/claim 口径。
- Comparison：≥6 类竞品（模板/CRUD+表单/低代码平台/AI 页面生成器/通用 coding agent + 组件库/自研）、每类「它强在哪」、官方链接 + 日期、护城河 5 条 + 风险、不适用清单、证据/命令。
- AI 交付页：闭环、5 契约、claim 阶梯、四口径 + 弱维 + 失败样例 + 日期/命令、能/不能、发布态。
- 能力地图：每行链接 + 证据 + 边界；`not-supported` 行显式。
- Quickstart：2 主路 × 2 案例 + 真实 API + 可运行链接；`check:quickstart-semantics` 绿。
- 组合工作台：`composition@4` 真实运行 + `useComposition` 等价 + debug + handoff/verify + e2e；画廊降级。

**发布态策略**
- 推荐 **先发版再上线**：消费 112 changesets → 同步 `GENERATOR_VERSION`、版本脚注（`check:site-claims`/`version-matrix`）、`server.json`、README/包 README、徽章、线上部署 → 核对 unpkg 新能力与工具数 → 上线新站点。发布/部署属外部项（`ES-PLUS-P2-CLOSURE-SUMMARY.md` §3.1）。
- 若必须先上线：在 `docs/product/release-state.json` 写 `{ channel:'main', published:'2.0.0', unreleased:[...] }`；首页/安装/AI 页/README 展示统一横幅「文档对应 main；npm 最新版 X；下列能力未发布」；`npx` 命令注版本；**不得**把未发布能力放在「立即安装即可用」的步骤里。发版后由 `check:release-state` 要求移除横幅/更新数字。

#### 5.4.2 守卫与 e2e 清单（从「存在性」升级到「语义/诚实/可执行」）

> 现有 180 个 `check:*` 继续保留；下表新增/扩展建议按 P0/P1 排序。原则：能把「说错/说漏/死链/假 claim/不可执行/假 demo」判定为红的，才值得加；不为纯文案风格加守卫。

| 守卫/e2e | 判定 | 优先级 | 关联 |
| --- | --- | --- | --- |
| `check:quickstart-semantics`（扩展 `check:quickstart-routes`） | 2 主路 × 2 案例；代码真实 API（表格 `btns.name`；`useComposition` artifact+ref + emit、禁 `scene:`/`nodes: [`/`resolution` 解构）；链接到可运行 demo/完整指南（非检视页）；`%PKG%` 替换；route 存在且含标记 | P0 | §5.3.1 |
| `check:ai-evidence`（新） | `origin` 进入 registry/页面；per-site claim 与 `sites` 一致；execute 仅给有 e2e 的端（e2e 清单来自配置/spec）；回放集合只含 AI origin 或显式标注「冻结配置」；无 schema 的 custom 禁用下载；全部 clusters 渲染；promptTrials 不隐藏；`ai-showcase.md` 计数与现状一致 | P0 | §5.3.4 |
| `check:release-state`（新） | 有未消费 changesets 时站点/README 必须有「main/未发布」标记与 published 版本；无 changeset 时标记应撤；`npx`/安装/能力宣称与 published 版本一致；`GENERATOR_VERSION` 与 shared 版本一致；发版后 `server.json`/脚注同步 | P0 | §5.1.6/§5.4.1 |
| `check:claims`（扩展 `check:site-claims`） | 禁止词表（§5.4.1）；必含词（两条主线/可验证/同 pageSchema/按端适配）；comparison 类别数/「它强在哪」/链接/日期；why 工具数/preset 数从源码统计；AI 不称「准确率/可用率」；tri-render 表述；ROI 假设标注；死链检查（`fragment-dashboard` 需有 eval 或链接改）；benchmark/roadmap/README/why 数字口径 | P0/P1 | §4.3 |
| `check:examples-semantics`（新/抽取共享 validator） | recipes + quickstart + demo 代码块统一过校验：JSON 过生成器（零告警）、TS API 断言、渲染端包名与站点匹配（es-eui 不得 `@es-plus/vue3`+`element-plus`）、`%PKG%`/变量占位；子站生成物同步 | P1 | §4.1.1/4.4 |
| `check:two-lines`（新） | `/two-routes`、`/demos/crud`、`/demos/composition`、`/guide/composition`、`/advanced/use-composition`、`/guide/ai-delivery`、`/capabilities` 存在；必含章节/代码 tabs/运行组件/链接；quickstart/home/nav 均链接；e2e spec 存在；18 例画廊已改名/降级；`/advanced/use-composition` 不 404 | P1 | §5.3 |
| `check:ai-delivery`（新） | 闭环/5 契约/claim 阶梯/四口径/弱维/失败样例/日期/命令/能-不能/发布态；数字来自 `last-accuracy`/baseline；链接可达 | P1 | §5.3.4 |
| `check:capability-map`（新） | 行字段完整；示例/文档/证据链接有效；`verified` 行必须有 demo/证据；`not-supported` 行存在；每个首页承诺/主线宣称在矩阵中有对应；不允许「已支持但无 demo」 | P1 | §5.3.5 |
| `check:nav-consistency`（新/扩展 nav） | 7 组；名称/顺序/路径三站一致（允许 visibility）；每组≤8；无重复/孤儿；顶栏=一级组；页脚链接有效；旧→新映射/redirect；`NAV_ORDER` 完整；active 映射覆盖全部路由；`site-structure.md` 计数与导航模型一致 | P1 | §5.2 |
| `check:es-eui-install` / 安装片段校验（新） | 安装代码引用的子路径/导出在包产物中存在（`dist/style.css`、`@vue/composition-api` peer）；不引用不存在的 `lib`/`theme-chalk`；`@es-plus/vue2` 版本/控件数/依赖数从 `package.json`/contract 生成 | P0/P1 | §4.4 |
| e2e `two-lines.spec.ts`（新） | `/demos/crud`：加载、tabs、复制/下载、补丁/验证展示、三端链接；`/demos/composition`：生成 Page 运行、tabs/grid、查询→刷新、编辑→弹窗→保存→刷新、component emit、guard 拦截、slot、debug 三视图、手写 tab、代码 tabs、下载；es-pc 版本 smoke；es-eui 若支持则 smoke | P1 | §5.3 |
| e2e 扩展 `ai-gallery.spec.ts`/`ai-crud.spec.ts` | origin/per-site claim 展示；回放仅 AI origin 或标注冻结配置；下载可用性；`purchase-approval` 无 e2e 时 claim 降级；AI 工坊回放/校验 | P0/P1 | §5.3.4 |
| e2e 导航/可访问性 | 首页桌面有主导航（es-pc）；active 高亮正确；所有新页面 a11y/键盘/对比度；移动端侧栏；截图回归 | P1/P2 | §4.2 |
| 现有守卫更新 | `check:site-claims` 覆盖新数字/候选；`check:doc-numbers` 扩到 why/roadmap/README/包 README；`check:ai-cases` 加 origin/sites/e2e；`check:fragment-dashboard` 更新 knownGap；`check:site-structure`/`nav-coverage` 动态计数；`check:threeway-consistency`；`check:prerender` 入链；`a19` cwd 修复；`GUARDS-INDEX`/`guard-wiring` 更新 | P0/P1 | — |

**为什么加这些**：当前 180 个守卫全绿，但本文发现的 quickstart 语义、AI origin/回放/claim、死链、安装页、三端口径、导航错位都在盲区。**守卫应从「存在/计数/部分数字」升级为「语义/可执行/诚实」**；同时保留「守卫绿 ≠ 体验对」的认知，关键页面仍需 e2e/人工评审。

#### 5.4.3 内容生产与评审流程

- **PR 模板增项**：① 改了哪些主张？对应 `claims.json` 证据？② 引用的 demo/代码/数字是否可复跑？③ 是否影响三站命名/导航？④ 是否需重生成（site-data/llms/sitemap/prerender/screenshots/llms）？⑤ 发布态是否需横幅/版本？⑥ 是否新增/更新守卫/e2e？
- **角色**：产品/内容 owner（叙事/竞品/主张）、前端 owner（demo/生成/守卫）、数据/评测 owner（eval/claim 数字）、发布 owner（changesets/版本/CI/部署）、设计师（截图/信息图/对比表）。
- **节奏**：每个 release 前跑 claim 审计（数字/日期/链接/发布态）+ e2e/截图；每季度复核竞品与外部链接；每次能力合并必须登记能力地图与示例（无 demo 不得标 `verified`）；评测更新同步 AI 页/README/徽章。
- **英文政策**：建议核心决策/主线/对比/AI 交付页提供完整英文（Home、Why、Two routes、Quickstart、Comparison、Capabilities、AI delivery、CRUD/Composition demo）；其余页面在英文模式下显示「本页暂未翻译」并保留中文正文（`lang` 正确），不再出现「导航英文、正文中文且无提示」；子站若保持中文优先，需在语言切换/页脚说明。若资源不足，至少先做「未翻译提示 + 核心 8 页」。
- **结构/计数**：`site-structure.md`、`GUARDS-INDEX`、导航计数、文档数、工具数、preset 数、路由数由脚本生成或在守卫里动态读取；不再手写「九十余条」等。
- **发布与部署**：发版/部署后核对公网版本与 README/线上标记；`check:release-state` 必须跨「文档—版本—包」一致；`GENERATOR_VERSION`/脚注/server.json 同步写入 release checklist（已有 P2 记录）。
- **SEO/可访问性/性能**：新增页面挂 page-meta/JSON-LD/sitemap/llms；新截图/对比图做 alt/尺寸；`check:bundle-budget` 关注新增 demo 的首屏（懒加载/路由拆包），不破回归线；a11y 对 tabs/对比表/新 demo 做键盘与对比度检查。

### 5.5 实施路线图与工作量（建议）

> 估算：1 名前端 + 内容/产品/设计评审；不含发版等待、外部竞品核实与翻译外包。工作日为粗估，按实际评审调整。

| 阶段 | 内容 | 主要工作/页面 | 估时 | 依赖 | 验收 |
| --- | --- | --- | --- | --- | --- |
| **P0 止血/纠错** | 修事实错误、失实 claim、死链、不可执行安装、导航硬伤；决定发布态 | quickstart 2×2 + 语义守卫；AI 画廊 origin/per-site claim/replay/下载/簇；AI 工坊回放；why/comparison/roadmap/README/slogan/fit/tri-render 口径；dead links（accuracy/徽章）；es-eui 安装/介绍；es-pc 首页导航/active；es-eui active/site-structure；Playground/VersionMatrix/Home 小 bug；release-state（发版或横幅） | **3–5 d** | 产品确认主张/发布策略；es-eui 安装真源；AI manifest 数据 | 0 禁止词；quickstart/AI evidence/release-state 守卫绿；死链为 0；es-eui 安装可复制执行；导航无 404/明显 active bug；文档与 npm 关系明确 |
| **P1 两条主线 + 能力地图 + AI 交付** | 建 7 组 IA、两条主线运行示例、能力地图、AI 交付页、对比重写 | 新 `/two-routes`、`/capabilities`、`/demos/crud`、`/demos/composition`（构建期生成 Page + 手写等价 + debug + handoff/verify + e2e）、`/guide/composition`、`/advanced/use-composition`、`/guide/ai-delivery` + 评测页；导航单源/redirect；首页/why/Cases/quickstart/首页截图；AI gallery/工坊/工作流补工具与结构；comparison + 护城河重写；es-pc 组合/导航/hero；es-eui Vue2 入口/导航/整页 CRUD 入门；e2e/截图/llms/sitemap；新增守卫 | **8–12 d** | P0；源码支持（verifyArtifact/host 下沉或构建期计算；`Page.vue` 挂载/mock；Vue2 兼容性结论；e2e 环境）；设计图；产品评审 | 两条主线 demo 可运行+e2e 通过；组合生成页真实运行；capability-map 覆盖；AI 交付页/评测页上线；对比页 6 类 + 护城河 + 「它强在哪」；导航 7 组/三站一致；守卫/e2e 绿；一致性链更新 |
| **P2 深化与治理** | 国际化、AI 组合、交互式 patch/verify、迁移案例、基准/性能、治理常态化 | 核心英文页 + 未翻译提示；AI 组合案例进画廊/工坊；交互式「改一次/验一次」；迁移案例/步骤；benchmark 重测/性能装置；a11y；adoption/案例（如有真实证据）；竞品季度复核；发布/CI 核对；a19/prerender 工程尾巴 | **5–10 d + 持续** | P1；翻译/设计/数据；真实用户/案例（不可编造） | 英文核心完整；AI 组合有 origin/claim；patch/verify 可交互；迁移路径可走；基准更新；发布后线上版本与文档一致；周期性审计 |

**建议执行顺序（增量、可回滚）**
1. 先做 P0 中「不依赖新页面」的：quickstart 修复 + AI 证据修正 + claims 口径 + 死链 + es-eui 安装 + 导航小修 + 发布态；这些能立刻降低「说错」风险。
2. 再搭 `/two-routes` 与 `/capabilities`（轻量信息页，先把故事与地图立起来）→ `/demos/crud`（复用现有资产最快）→ `/demos/composition`（最重，先做技术 spike：生成 Page 挂载 + e2e + Vue2 兼容）→ `/guide/ai-delivery` + 评测页 → comparison/why/home 重写。
3. 最后做子站定位/导航/英文/治理；发布前统一做 claim 审计与截图。

**风险与对策**

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| 组合 demo 依赖源码/运行时缺口（Page 挂载、mock、Vue2、verify 下沉） | 拖期/做成假 demo | 先做技术 spike（1–2 d）验证生成 Page 可运行+e2e；若 Vue2 不兼容，明确范围（主站+es-pc），不夸大；不伪造运行 |
| 叙事改动与守卫/单源耦合，PR 变大 | 回归/冲突 | 分 PR：P0 文案/守卫、P1 页面/数据、P2 治理；单源先立；旧 URL 保留 |
| 竞品/外部信息不实或过期 | 信誉/法律风险 | 只写公开定位 + 日期 + 官方链接；每个类别写「它强在哪」；发布前人工复核；不做无来源数字/绝对化 |
| 发布滞后（112 changesets、npm 旧） | 用户按文档安装失败/信任受损 | 先发版或显式「main 未发布」；release-state 守卫；发版清单（GENERATOR_VERSION/脚注/server.json/README/徽章/部署） |
| ROI/宣传被当承诺 | 争议 | 假设推演标注；删无依据数字；保留 benchmark 诚实口径；claim 分级 |
| 首页/demo 首屏预算超标 | 性能回退 | 新 demo 路由懒加载、monaco/大组件按需；`check:bundle-budget`；截图代替重型交互 |
| 三站/英文/截图维护量增加 | 漂移 | 单源导航/数据/claims；生成优先；核心英文/未翻译提示；CI/e2e 覆盖 |
| 守卫继续「绿但不对」 | 假安全感 | 新守卫针对语义/可执行/诚实；e2e + 人工 5s/1m 测试；季度审计 |
| 时间/资源不足 | 只做一半 | 先 P0 + `/two-routes` + CRUD Story；组合工作台按 spike 结果决定投入；能力地图可先手动维护 |

### 5.6 验收标准（Definition of Done）与度量

**内容/IA 验收（可自动 + 人工）**
- [ ] 首页 10 秒可读出「整页 CRUD、自由组合、三端同源、可验证交付」；5 位目标开发者中 ≥4 位能在 5 秒后复述两条主路（人工小样本）。
- [ ] 主站 7 组导航；首页→两条主线→两个 demo 各 ≤2 次点击；所有新增页/旧链接可达（无 404/空页/死链）；三站组名/页名一致。
- [ ] quickstart 2 主路 × 2 案例；代码通过语义校验；链接到可运行 demo；`check:quickstart-semantics` 绿。
- [ ] `/demos/crud` 8 个 section 齐全；配置/Page.vue/IR/artifact/host/patch/verify 展示；真实函数/产物；e2e 通过；三端链接。
- [ ] `/demos/composition` 真实运行生成的 Page.vue：tabs/grid + component + slot + wires/guard；手写 `useComposition` 等价；debug 三视图；handoff/claim/eject/verify；e2e 通过；es-pc 版本；es-eui 如实说明。
- [ ] 组合画廊已改名/降级为「事实与三端产物检视」；不再作为主线/quickstart 的目标；`/advanced/use-composition` 存在。
- [ ] AI 画廊 10 例显示 origin + per-site claim；回放只含 AI origin（或显式标注冻结配置）；execute 只给有 e2e 的端；下载/簇/promptTrials 正确；`ai-showcase.md` 同步。
- [ ] AI 交付页/评测页：闭环、5 契约、claim 阶梯、四口径、弱维、失败样例、日期/命令、能/不能、发布态；`benchmark`/`roadmap`/`why` 的准确率链接不再死。
- [ ] 对比页：≥6 类竞品 + 每类「它强在哪」+ 官方链接/日期 + 护城河 5 条 + 风险 + 不适用；无禁止词；无「所有/唯一」；ROI 若保留需标假设。
- [ ] 能力地图：已宣称能力 100% 有 demo/证据链接；`not-supported` 行显式；首页/主线/对比引用同一数据。
- [ ] es-eui 安装可执行；介绍数字/版本正确；入门含整页 CRUD；es-pc 首页有主导航/active 正确；recipes 按端可抄；`site-structure.md` 更新。
- [ ] 发布态：已发版并与文档/README/线上一致，或明确的「main 未发布」横幅/版本表；`GENERATOR_VERSION`/脚注/server.json 同步。

**工程验收**
- [ ] 新增/扩展守卫入 `SITE_CHECKS`/legacy 链；`check:consistency` 全绿（步数更新）；`check:guard-wiring`/`GUARDS-INDEX` 更新。
- [ ] 新 e2e（CRUD Story / CompositionLab / AI 证据 / 导航）通过；旧 e2e 不回归；a11y/键盘/对比度检查；截图入 `product-shots` 并检查尺寸/alt。
- [ ] `llms`/`sitemap`/`prerender`/`page-meta`/搜索索引/`site-structure`/`feature-coverage` 同步；`check:prerender` 入链；`a19` 修复或明确排除。
- [ ] 旧 URL/锚点保留或 redirect；外链/站内链接爬检 0 404；LLM 镜像/README/包 README 同步。
- [ ] changeset（docs-only 可为空）/提交按批次；发布按 release checklist（含 `GENERATOR_VERSION`、版本脚注、`server.json`、npm/unpkg 核对、线上部署）。

**度量**
- 过程：链接/路由爬检（0 死链）、click-depth 脚本、守卫/e2e 通过、claim 审计清单、人工 5s/1m 测试（5 人小样本）、发布后线上版本核对。
- 结果（可选）：首页→两条主线→demo 的点击/完成率（若有分析）、搜索词命中、AI 工坊/AI 画廊到 AI 交付页的转化、GitHub/安装反馈；不引入无法验证的 KPI。
- 持续：每个 release 前 claim 审计；每季度竞品/外部链接复核；能力地图随功能合并更新。

### 5.7 需要你拍板的问题（建议按此顺序确认）

1. **定位与命名**：是否正式把「整页 CRUD / 自由组合」作为对外两条主线，统一「自由组合」「组合工作台」「组合画廊 · 18 例」「AI 可验证交付」等术语？是否接受新的定位句（§5.1.1）？
2. **发布策略（P0）**：先消费 changesets 发版再上线新叙事（推荐），还是先上线并打「main 未发布」横幅？谁负责 release checklist（`GENERATOR_VERSION`/版本脚注/`server.json`/npm/unpkg/线上）？
3. **组合工作台投入**：是否批准新建运行中的 `composition@4` 示例 + e2e？范围是主站 + es-pc，还是必须覆盖 es-eui（需先验证 Vue2 兼容）？是否允许必要的源码/构建改动（`verify_artifact`/host 下沉 shared、Page.vue 挂载/mock、e2e）？
4. **口径清理**：是否同意删除/限定「维护成本 0 / 启动成本 0 / 95% / 换一行 import 成本接近 0 / AI 可用率 40%→95% / 30→8 分钟 / StackBlitz / 所有竞品没有 AI」等；ROI 是否保留为「假设推演」？竞品类别与「它强在哪」由谁复核（产品/市场/研发）？
5. **竞品范围**：是否接受新增 fast-crud、vben/soybean/Ant Design Pro、AI 页面生成器（OpenUI/bolt.diy/onlook/screenshot-to-code 类）、通用 coding agent + 既有组件库；外部事实是否要求链接+日期+季度复核？
6. **英文与子站**：英文只做核心 8 页 + 未翻译提示，还是全量？子站采用「7 组同名、canonical 链主站、本端 demo 自己维护」的 ownership 方案吗？是否同意清理重复路由（`/component/quickstart`、`/advanced/use-dialog`）与统一 slug？
7. **旧内容处置**：`why-es-plus` 是保留长文重写，还是拆为「为什么/护城河/竞品」三页？`Cases` 是否改为「案例总览」？`ai-gallery/composition` 是否改名降级？`fragment-dashboard` 保留在自由组合还是组件？
8. **证据/案例**：是否有真实用户案例/采用数据/评价可用？没有的话删去「社区/多渠道支持」等暗示；是否接受公开 eval 弱维/失败样例？
9. **资源与时间**：P0/P1/P2 的排期与负责人；设计（首页/对比图/截图）、翻译、竞品核实是否有人支持；是否先做「P0 + `/two-routes` + `/demos/crud`」最小包，再决定组合工作台投入？
10. **工程小尾巴**：是否顺手修 `a19` cwd、把 `check:prerender` 入链、更新 `site-structure.md`/`ai-showcase.md`/`docs/internal` 旧说法？

---

## 6. 附录

### A. 主站现有导航（8 组 / 42 项，HEAD）

| 组 | 项（按侧栏顺序） |
| --- | --- |
| 快速开始（7） | 30 秒上手 `/quickstart`、快速开始 `/guide/getting-started`、安装 `/guide/installation`、使用指南 `/guide/usage`、整页 CRUD 指南 `/guide/crud-page`、实战配方 `/guide/recipes`、为什么是 ES-Plus `/guide/why-es-plus` |
| 核心案例（5） | 核心案例总览 `/cases`、旗舰案例 `/flagship-approval`、AI 生成 · 一句话成页 `/ai-generated`、useDialog `/advanced/use-dialog`、高级联动 `/advanced/linkage` |
| 组件 API（7） | 组件总览 `/components`、EsForm `/components/es-form`、EsTable `/components/es-table`、EsCrudPage `/components/es-crud-page`、EsErrorBoundary `/components/es-error-boundary`、SvgIcon `/components/svg-icon`、Playground `/playground` |
| 引擎（1） | vxe-table `/advanced/vxe-table` |
| AI 工具链（3） | MCP Server `/guide/mcp-server`、CLI `/guide/cli`、AI CRUD `/ai-crud` |
| AI 证据（5） | AI 案例画廊 `/ai-gallery`、组合画廊（三端）`/ai-gallery/composition`、MCP 工具工作流 `/ai-gallery/workflows`、片段拼装看板 `/fragment-dashboard`、原生 · 手写 · AI 对照 `/native-vs-ai` |
| 生态（6） | Vue 2 指南 `/guide/vue2`、AntDV 适配器 `/guide/adapter-antdv`、迁移指南 `/guide/migration`、权限与 i18n `/guide/permission-i18n`、Schema 接入 `/guide/schema-setup`、变更日志 `/guide/changelog` |
| 关于（8） | FAQ `/guide/faq`、与其它方案对比 `/guide/comparison`、性能与准确率基准 `/guide/benchmark`、路线图 `/guide/roadmap`、版本矩阵 `/version-matrix`、Vue 2 支持周期 `/guide/vue2-eol`、贡献指南 `/guide/contributing`、上线检查清单 `/guide/go-live-checklist` |

顶栏 7：首页 `/`、指南 `/guide/getting-started`、组件 `/components/es-form`、高级 `/advanced/use-dialog`、案例 `/cases`、AI `/ai-crud`、Playground `/playground`。

> 说明：`component-doc.data.ts` 还有 `es-dialog` 页（`/components/es-dialog`），不在侧栏；i18n 的 `sidebar.*` 与 `section.*` 含 57 个 key。`/components/es-crud-page` 的 12 个示例是当前最完整的 SFC 代码展示。

### B. 子站导航/路由要点（HEAD 事实，纠正 site-structure.md）

- es-pc（31 路由）：纯侧栏；`DocLayout.vue` 菜单为平铺 + 4 子菜单（案例与证据/生态与对比/组件/高级）；首页 `is-landing` 隐藏侧栏且顶栏无主导航；`routeNameToMenuKey` 缺 10 个 key；`EsCrudPage` 11 个示例；`guide` 为手写 AntDV 接入页；`ai-tools` 为 AI 工具链说明；无 `useComposition`/组合工作台/AI 工坊/迁移/版本矩阵/贡献/变更。
- es-eui（42 路由）：顶栏 5 项 + 全站左栏 7 组/39 项 + 右栏 TOC；`App.vue` 渲染左栏；`nav-groups.js` 组：快速上手(5)/核心案例(4)/案例与证据(5)/开发指南(7)/进阶(3)/组件(DOC_NAV 起步+组件)/AI 工具链(1)；顶栏 active 前缀匹配缺陷；`/components` 未包 `DocShell`；裸 `/component` 空页；`/component/quickstart` 与 `/guide/quickstart` 同 SFC；`EsCrudPage` 仅 2 例；安装页按需方案不可执行；介绍页 14/16、0 依赖、版本 1.4 过期。
- `site-structure.md` 现记：主站 36 项（实际 42）、es-pc 分组清单缺项、es-eui 顶栏+页内目录 27（实际顶栏+全站左栏 39 / DOC_NAV 28）；需更新/动态生成。
- 三站共享生成数据：`recipes`、`quickstart-cases`、`case` 数据、AI 案例、组合画廊、`fit-guide`、`slogan`、产品实拍、footer；共享 markdown 文档（why/comparison/benchmark/roadmap/FAQ 等）经 `gen-subsite-docs` 分发；`recipes` TS 代码仍是 Vue3/EP 版本。

### C. 已核证据与命令（审查基线；非本次全部重跑）

| 项 | 证据/命令 | 观察 |
| --- | --- | --- |
| 一致性链 | `node scripts/check-consistency.mjs` | **194/194**（HEAD `0f8eb6f6` 前；本轮审查未改仓库，仍应绿） |
| 守卫接线 | `check-guard-wiring`；`GUARDS-INDEX` | 180 `check:*`（链内 172/workflow 5/例外 3）；176 守卫脚本；链 194 步 |
| 单测 | vitest shared+mcp+cli（排除 a19） | 1725；a19 cwd 敏感（根/包两种失败）；`a19` 10 tests |
| 组合 e2e | `npx playwright test ... --project=ai-gallery-docs composition.spec.ts` | 11 passed / 48 断言；**只验检视页**，不验生成页/useComposition |
| visibleWhen e2e | `--project=vue3-table --project=antdv-table visible-when.spec.ts` | 2 passed（各 1 条） |
| eval | `last-accuracy.json` / baseline v9 / `check:ratchet` / `check:eval-freshness` | 95.35%（205/215；zero 182 + conv 23）、scoped zero-edit 84.65%、core 47.44%、exactIntentFull 32.56%、en d95 75.79%、compile 100%（453/453）、typecheck 99.58%；弱维见 §4.1.4；产物 commit 6bf0912a 落后 HEAD（预期） |
| 交付/发布 | `check-delivery-complete`；`.changeset/*.md`；`npm view` | 112 changesets/209 bumps（目录 113 md 含 README）；npm latest shared/mcp 2.0.0、vue3 1.9.0、core 1.5.1；published shared 2.0.0 仍 composition@3/artifact@2（source-audit unpkg 实查） |
| 包体积 | `check:bundle-budget`（子审计） | 475.2 / 627.8 / 286.1 KB；目标 300/400/400（仅 es-eui 达标；未破回归线）；docs 写 474.9/627.7/285.2 |
| 三端差异 | `docs/tri-render/pairs.json`；`TriRenderTabs.vue` | antdv 中位差 17、21 对 ≤10；Vue2 中位差 78、0 对 ≤10；Vue2 示例自认未对齐 |
| 关键文件 | `docs/product/quickstart-cases.json`；`docs/cases/ai-cases.json`；`registry.js`；`AiGallery.vue`；`AiCrud.vue`；`AiComposition.vue`；`scripts/gen-composition-gallery.mjs`；`es-eui/.../installation.vue` | 见 §4 各行号；子审计笔记 `.tmp-audit/*.md` 有更细证据 |
| 子审计 | main-site / subsites / source-capabilities / two-lines 四份笔记 | 合计约 350KB 只读审计；未改仓库；本报告为汇总与设计 |

> 审查轮未改仓库源码；`ES-PLUS-THREE-SITES-AUDIT-AND-REDESIGN.md` 为唯一新增文件；`.tmp-audit/` 为审计笔记（ignored）。设计中的代码/页面/守卫均未实施，需按 §5.7 确认后进入实现。

### D. 竞品类别与参考链接（公开定位，发布前需复核）

| 类别 | 参考项目（官方/仓库） | 公开定位（按资料） | 我们应写的「它强在哪」 |
| --- | --- | --- | --- |
| Admin 模板/脚手架 | vue-vben-admin、soybean-admin、vue-pure-admin、vue-element-admin、Ant Design Pro | 完整后台壳 + 路由/权限/布局 + 示例页；clone 即用 | 开箱完整、生态成熟、团队熟悉；初建后台更快；es-plus 与它们互补 |
| 配置化 CRUD/表格 | fast-crud、Avue、vxe-table | 配置化 CRUD/超级表格/引擎；fast-crud 多 UI；Avue AI 开发（需复核） | CRUD/表格生态与深度、社区案例；单 UI 栈的成熟度；vxe 合作方 |
| 表单引擎 | Formily、form-create | 表单 schema/低代码表单/可视化设计 | 表单字段协议/布局/自定义组件接入更深；表单为主项目更合适 |
| 低代码/整页 DSL/内部工具 | amis、Appsmith、ToolJet 类 | 整页 JSON/可视化搭建/内部工具平台 | 平台/任意页面/非前端搭建/后端集成；es-plus 明确不做平台 |
| AI 页面/前端生成器 | OpenUI、bolt.diy、onlook、screenshot-to-code、v0/Lovable 类 | NL/截图 → 任意 UI/全栈代码；设计/迭代快 | 自由/设计/全栈/非 Vue 场景；es-plus 强在约束、可审、可改、可验证、三端、嵌入中后台 |
| 通用 coding agent + 组件库 | Claude Code / Cursor / Codex + Element Plus / AntDV | 直接生成模板代码，最现实替代 | 零新框架、任意代码；但缺领域契约/可审 diff/provenance/三端/评测；es-plus 是其工具提供者/落地层 |
| 通用 UI 库/表格引擎 | Element Plus、Ant Design Vue、Element UI、vxe-table | 基础组件/性能表格 | 组件广度/设计系统/性能；es-plus 是上层配置层 |
| 自研基建 | — | 完全定制、成本高、人员风险 | 100% 定制；es-plus 在通用 CRUD/组合/三端/验证上更省 |

> 外部描述只写公开定位与交付形态，不写版本/性能/星数；链接与日期在发布时补；`fast-crud` 多 UI、`Avue` AI 能力已在 source-audit 中提示需复核，不得沿用旧「AI/MCP ❌」。`web_search` 本轮不可用；source-audit 通过 GitHub/官网标题与简介核对，未逐项深入。

### E. 文档修订清单（落地时按此逐文件改）

**主站 docs/单源**
- `docs/brand/slogan.json`（定位/4 promises/英文）；`docs/product/fit-guide.json`；`docs/product/quickstart-cases.json`；`docs/product/navigation.json`（新）；`docs/product/capability-map.json`（新）；`docs/product/two-routes.json`（新）；`docs/brand/claims.json`（新）；`docs/product/shots.json`；`docs/tri-render/pairs.json`/能力矩阵。
- `es-plus-docs/src/docs/why-es-plus.md`（+en）；`comparison.md`；`roadmap.md`；`benchmark.md`；`getting-started.md`（+en）；`recipes.md`；`crud-page.md`；`usage.md`；`mcp-server.md`（+en）；`migration.md`；`faq.md`；`contributing.md`；`cli.md`；`permission-i18n.md`；`schema-setup.md`；`vue2.md`/`vue2-eol.md`；`go-live-checklist.md`；`changelog.md`（按需）。
- `README.md`/`README.en.md`；`packages/mcp-server/README.md`；`packages/*/README.md`；`docs/ai/ai-showcase.md`；`docs/internal/site-structure.md`；`docs/internal/*` 旧计数。
- `es-plus-docs/src/views/Home.vue`、`AppSidebar.vue`、`AppHeader.vue`、`Doc.vue`（NAV_ORDER）、`QuickStart.vue`、`Cases.vue`、`AiGallery.vue`、`AiCrud.vue`、`AiComposition.vue`、`Playground.vue`（缺 key）、`VersionMatrix.vue`、新页面；`locales/zh-CN.json`/`en-US.json`；`utils/page-meta.ts`；`components/home/AiLiveDemo.vue`/`TriRenderTabs.vue`；数据/用例生成物；截图/llms/sitemap/prerender。
**es-pc**
- `DocLayout.vue`（导航/active/首页主导航）、`Home.vue`、`Guide.vue`、`AiTools.vue`、`Cases.vue`、`AiGallery.vue`、`FragmentDashboard.vue`、`GuideRecipes.vue`、`EsCrudPage.vue`、新组合页/导航；`router/index.js`；`utils/doc-nav.js`；`utils/site-footer.js`；`locales`（无）；`public/llms`/sitemap 生成；e2e `subsites.spec.ts` 扩展。
**es-eui**
- `App.vue`（active/导航）、`nav-groups.js`、`doc-nav.js`、`views/Home*`、`views/guide/installation.vue`、`introduction.vue`、`quickstart.vue`、`recipes.vue`、`GuideRecipes.vue`、`components/*`、`ai-gallery.vue`、`ai-composition.vue`、`ai-tools.vue`、`views/ai-generated*`/`flagship*`、新组合页/导航；`router/index.js`；`utils/site-seo.js`；`public`；e2e。
**脚本/守卫**
- `scripts/check-quickstart-routes.mjs`（→semantics）；`check-recipe-catalog.mjs`（复用 validator/分端）；新 `check-ai-evidence.mjs`、`check-release-state.mjs`、`check-claims.mjs`（或扩 `check-site-claims`）、`check-examples-semantics.mjs`、`check-two-lines.mjs`、`check-ai-delivery.mjs`、`check-capability-map.mjs`、`check-nav-consistency.mjs`、安装片段检查；`check-site-claims`/`doc-numbers`/`ai-cases`/`fragment-dashboard`/`nav-coverage`/`site-structure`/`prerender`/`a19`；`scripts/lib/*`；生成脚本（site-data/llms/sitemap/prerender/screenshots）；`package.json`；`SITE_CHECKS`/legacy/`GUARDS-INDEX`；`changeset`；新 e2e。

---

### F. 本报告的审查局限

- 未启动浏览器/构建/重跑 e2e/eval/一致性（本次审查只读 + 既有证据；子审计也声明未启动 dev server、未重跑 Playwright/守卫/eval）；运行结论来自页面挂载组件、生成数据、源码与既有 e2e。
- npm/unpkg 版本为 source-audit 于 2026-12-17 实查；GitHub/官网定位未全量核对；`web_search` 401。
- 未验证公网三站/CI 远端/发布部署；未验证移动端/a11y/性能现状（除已有守卫）；截图/llms/sitemap 现状依据源码/生成物。
- 行号以 HEAD `0f8eb6f6` 为准，修复后可能漂移；实施时用文件名+内容检索。
- P2 小缺陷（Playground key、VersionMatrix `**`、Home 硬编码、AiCaseHost promptTrials、clusters 分组、下载按钮等）来自子审计静态判定，实施前建议浏览器复核。

---

**报告完** · 2026-12-17 · 基线 HEAD `0f8eb6f6` · 审计笔记：`.tmp-audit/{main-site,subsites,source-capabilities,two-lines}.md`（本地工作笔记，未入库；如需长期保留可移入 `docs/internal/`）· 本报告未修改站点/源码
