# 守卫索引（自动生成）

> 本文件由 `scripts/gen-guards-index.mjs` 生成，**请勿手改**；
> 改守卫的头部注释后运行 `npm run guards:index`。

仓库现有 **191** 个守卫脚本，按 `check:consistency` 的 14 个组归类。其中 110 个的头部注释里没有出现「为什么/背景/缺陷」这类字样（信息性统计，不做门禁 —— 关键词启发式不等于真的没写理由）。

## 怎么用这份索引

| 你想做的事 | 建议命令 |
| --- | --- |
| 改完代码，跑与改动相关的一组 | `node scripts/check-consistency.mjs --group=<id>` |
| 提交前跑全部（约 2 分钟） | `npm run check:consistency` |
| 只想确认产物没过期 | `npm run check:prerender && npm run check:site-shells` |

## 导出 / Schema / 片段 / 入口契约

组 id：`contract-foundation`

- `check:exports`（`scripts/check-type-exports.mjs`）：**CI 断言：三个渲染器（vue3 / vue2 / adapter-antdv）必须导出完全一致的** — 登记进 SHARED_AUGMENT_MEMBERS（见该表注释：为什么它既不是缺项也不是端特化）。 为什么第 2 条是「三端两两一致」而不是「⊆ 契约清单」：index.ts 本来就会导出契约
- `check:public-type-any`（`scripts/check-public-type-any.mjs`）：**公共类型契约的 zero-any 门禁（W4）。**
- `check:schema`（`scripts/check-schema-contract.mjs`）：**schema ↔ 类型 同步校验**
- `contract:check`（`scripts/gen-contract.mjs`）：**契约数据常量的生成器（Wave 3·C1）。** — 为什么用运行时值而不是解析源码：值可能由表达式拼出（`as const` 数组、嵌套对象）， 文本解析会漏。esbuild 打包后用 data: URL 求值，与 `check-schema-contract` 同一判据来源。
- `check:fragment`（`scripts/check-fragment-contract.mjs`）：**fragment 词汇 ↔ mcp 工具镜像 同步校验** — 背景:片段工具(generate_form/table/dialog)与前门(generate_crud)的字段词汇/容器选项， 2026-11 W2 起**不再由 mcp 手写镜像**：`_fragment-shapes.ts` 从 shared 的权威 Zod
- `check:artifact-runtime`（`scripts/check-artifact-runtime.mjs`）：**产物运行时契约门禁（P4）。** — 同一类缺陷，只是这次发生在**片段包装层**。
- `check:entry`（`scripts/check-entry-contract.mjs`）：**「入口 vs schema」可达性守卫（AI-24）** — 背景：es-plus 的 AI 生成有三个入口，**表达力不等** ——

## 特征覆盖与 eval 评分链

组 id：`scoring-eval`

- `check:feature-coverage`（`scripts/check-feature-coverage.mjs`）：**AI 可达性台账守卫（AI-25）** — 背景：用户问「支持功能案例达到了多少程度？全场景适配？」——此前只能人工盘点。 本守卫把「**新特性落文档 → 它是否 AI 可达、属哪一档**」变成**可自动咬住**的轴。
- `check:scorers`（`scripts/eval/scorers.test.mjs`）：**记分卡自测（meta-eval，无需 API key，进 CI 的 check:consistency）。**
- `check:gold-self`（`scripts/check-gold-self-score.mjs`）：**P12 —— gold 自评分（尺子的自证）。** — 语料是尺子的地标：一条用例的 **gold 自己跑不过尺子**，只可能是尺子的建模有缺陷 （或语料自相矛盾），此时任何模型分数都不可比 —— 分母里混着「本来就判不对」的行。
- `check:align`（`scripts/eval/align.test.mjs`）：**字段对齐（Ruler v3 / R2）自测 —— 无需 API key，进 CI 的 check:consistency。**
- `check:run-metrics`（`scripts/eval/run-metrics.test.mjs`）：**跑批指标聚合自测（meta-eval，无需 API key，进 CI 的 check:consistency）。**
- `check:dump`（`scripts/eval/dump.test.mjs`）：**预测落盘原语自测（meta-eval，无需 API key，进 CI 的 check:consistency）。**
- `check:replay`（`scripts/eval/replay.test.mjs`）：**行级重放策略的自测（meta-eval，无需 API key）。** — 为什么值得单独守：重放是**唯一一处**会让「同一条语料被模型答两次」的逻辑。 它一旦放宽（把 `model-failure` 也重放，或重放多遍），分数就会在**没人改语料、没人改尺子**的
- `check:ai-case-drift`（`scripts/eval/ai-case-drift.test.mjs`）：**漂移观测的**口径自测**（无需 API key，进 `check:consistency`）。**
- `check:rescore`（`scripts/eval/rescore.test.mjs`）：**离线复算端到端自测（meta-eval，无需 API key；需先 `npm run build:libs`——**
- `check:ratchet`（`scripts/eval/ratchet.test.mjs`）：**回归防线自测（meta-eval，无需 API key，进 CI 的 check:consistency）。**
- `check:artifact-self`（`scripts/eval/artifact.test.mjs`）：**产物自证（`verifyArtifact`）的 meta-eval —— 无需 API key，进 CI 的 check:consistency。** — 为什么需要它：`check:artifact-freshness` 只拿**仓库里当前那一份**产物跑一遍。若判据本身 被悄悄放宽（例如 `definition95` 缺失时直接跳过、徽章 message 解析失败就 `continue`），
- `check:provenance-metrics`（`scripts/eval/provenance.test.mjs`）：**R5 / R6 指标的 meta-eval —— 无模型、无 API key，进 `check:consistency`。** — 为什么需要它：`check:provenance` 只对着**仓库里当前那份语料**跑。若判据被悄悄放宽 （例如回读失败时 `continue`、幂等比较只比值类型、`lossy` 一律当「不可比」），
- `check:eval-freshness-leg`（`scripts/eval/freshness.test.mjs`）：**P12 — offline guards for branch-aware freshness (`scripts/eval/freshness.mjs`).**
- `check:eval-prompt`（`scripts/eval/prompt.test.mjs`）：**prompt 组装自测（meta-eval，无需 API key，进 CI 的 check:consistency）。** — 为什么要有这个文件：F9 修法的核心断言是「给定时明示、未给定时**逐字节不变**」。 前者决定 target/mode 的 33.9% 结构性不可命中是否被消除；后者决定这不算一次
- `check:conv-corpus`（`scripts/eval/convergence-corpus.test.mjs`）：**(无头部注释)**
- `check:prompt-teaching`（`scripts/eval/prompt-teaching.test.mjs`）：**(无头部注释)**

## 片段评分 / 证据 / 修复回路

组 id：`fragment-evidence`

- `check:fragment-scorers`（`scripts/eval/fragment-scorers.test.mjs`）：**片段记分卡自测（meta-eval，无需 API key，进 CI 的 `check:fragment-scorers`）。**
- `check:dialog-scorers`（`scripts/eval/dialog-scorers.test.mjs`）：**弹窗记分卡定义级自测（AN-16，无需 API key，进 CI 的 `check:dialog-scorers`）。**
- `check:composition`（`scripts/eval/composition-scorers.test.mjs`）：**三组件组合定义级自测（AN-17，无需 API key，进 CI 的 `check:composition`）。**
- `check:composition-gallery`（`scripts/gen-composition-gallery.mjs`）：**站点「组合画廊」（S2）的单一真源生成器 + 守卫。**
- `check:ai-workflows`（`scripts/gen-ai-workflows.mjs`）：**S3 工作流页（`/ai-gallery/workflows`）的单一真源生成器 + 守卫。**
- `check:fragment-dashboard`（`scripts/gen-fragment-dashboard.mjs`）：**A8「片段拼装仪表盘」的单一真源生成器 + 守卫（`/fragment-dashboard`）。**
- `check:compile-leg`（`scripts/eval/compile-leg.test.mjs`）：**Tier A 编译腿自测（meta-eval，无需 API key，进 CI 的 check:consistency）。** — 为什么值得单测：这条腿是 `compiles` 的**唯一**语义来源。它若对某类坏产物失明， 「compileRate 100%」就只是「全部产物都是字符串」。故这里用最小的好坏样本把
- `check:fragment-leg`（`scripts/eval/fragment-leg.test.mjs`）：**片段腿门禁自测（AN-18，meta-eval，无需 API key，进 CI 的 check:consistency）。** — 为什么值得单测：这条腿决定了**夜间是否红**。它有两种相反方向的骗人方式—— · 把「模型答错（没有产物）」算成编译失败 ⟹ 准确率目标下门禁恒红（红盲）；
- `check:typecheck-leg`（`scripts/eval/typecheck-leg.test.mjs`）：**Tier B 类型腿自测（AN-14，meta-eval，无需 API key，进 CI 的 check:consistency）。**
- `check:fragment-prompts`（`scripts/eval/fragment-prompt.test.mjs`）：**片段 prompt 守卫（`check:fragment-prompts`，无需 API key）。**
- `check:repair-loop`（`scripts/eval/repair-loop.test.mjs`）：**自修复环自测（meta-eval，无需 API key，进 CI 的 check:consistency）。** — 为什么值得单测：这条环的失败**形状**比失败本身更容易骗人（见 ./repair-loop.mjs 头注）。 这里用**脚本化的 `call`**（预置每轮返回什么）把语义钉死 —— 这不能用跑真钱跑批来验，
- `check:fewshot-registration`（`scripts/check-fewshot-registration.mjs`）：**few-shot 登记守卫（F8）。进 CI 的 check:consistency。**
- `check:membership-trap`（`scripts/check-membership-trap.mjs`）：**inQuery/inTable/inForm「默认 true」陷阱守卫（AI-33 · 上闸前必修③）。进 CI 的 check:consistency。**
- `check:crud-fairness`（`scripts/eval/crud-fairness.test.mjs`）：**CRUD 语料的公平性守卫（`nlStatedDims`）：进 CI 的 check:consistency。** — 单例审计必须抓得住四类缺陷（漏标、钉了没说过、说了但 gold 用不到、非法 token）。

## 场景注册表 / 路由器 / 前门

组 id：`scene-front-door`

- `check:scene-registry`（`scripts/check-scene-registry.mjs`）：**场景注册表门禁（P1）。**
- `check:capability-ledger`（`scripts/check-capability-ledger.mjs`）：**P9 —— 能力台账守卫（`es-plus.capabilities@1` vs 源码事实）。**
- `check:ai-ledger`（`scripts/gen-ai-capability-ledger.mjs`）：**能力台账站点化（W2）：把 shared 的 `capabilityLedger()` 投影到**
- `check:vocabulary-parity`（`scripts/check-vocabulary-parity.mjs`）：**P10 —— 片段表格词汇 ↔ CRUD 页 vocabulary parity。**
- `check:scene-parity`（`scripts/check-scene-parity.mjs`）：**场景路由器字节等价门禁（P2）。**
- `check:artifact-envelope`（`scripts/check-artifact-envelope.mjs`）：**产物信封门禁（P5c / P2-1b）—— `es-plus.artifact@3`。**
- `check:provenance`（`scripts/check-provenance.mjs`）：**出处两条指标的守卫（R5 / R6）—— 纯确定性、无模型、无付费。**
- `check:patch-roundtrip`（`scripts/check-patch-roundtrip.mjs`）：**`patch@1` 门禁（P2-1 第一批）—— 配置级 JSON-Patch 子集 + SHA-256 内容哈希。**
- `check:artifact-ref`（`scripts/check-artifact-ref.mjs`）：**P2-1b `fields[].$id` 出处守卫（`check:artifact-ref`，源码打包执行）。**
- `check:composition-contract`（`scripts/check-composition-contract.mjs`）：**组合契约门禁 —— `es-plus.composition@3`（P6b 落地，P7 @2，P11 @3）+ P1-4 `es-plus.composition@4`**
- `check:composition-eval`（`scripts/eval/composition-page-eval.mjs`）：**组合页 AI eval 腿（P1-4c，无需 API key，进 CI 的 `check:composition-eval`）。** — 为什么是「冻结语料」而不是再调 LLM：`generate_scene` 的 PRD prompt 指纹 / 已发布 CRUD 评测受
- `check:debug-catalog`（`scripts/check-debug-catalog.mjs`）：**P2-3 开发体验门禁：`useComposition({ debug: true })` 三视图 + 错误码目录。**
- `check:host-protocol`（`scripts/check-host-protocol.mjs`）：**P2-2 `host-protocol@1` 守卫（源码打包执行，不是扫字符串）。**
- `check:scene-coverage`（`scripts/check-scene-coverage.mjs`）：**场景覆盖门禁（Wave 1.2）。**
- `check:front-door`（`scripts/check-front-door.mjs`）：**前门（`generate_crud`）确定性冒烟 —— 被测路径终于等于宣称主路径。**
- `check:front-door-leg`（`scripts/eval/front-door-leg.test.mjs`）：**场景腿自测（meta-eval，无需 API key，进 CI 的 check:consistency）。** — 为什么值得单测：这条腿的**分类**决定了门禁读什么。分类错了会以两种相反的方式骗人—— · 把「模型侧拒绝」算成门禁失败 ⟹ 每次模型答错都伪装成路由器回归（红盲）；
- `check:scene-eval`（`scripts/check-scene-eval.mjs`）：**场景腿接线门禁（P3）。**
- `check:prd`（`scripts/check-prd.mjs`）：**AN-19 — PRD extraction corpus guard (offline, no API key).**
- `check:prd-leg`（`scripts/eval/prd-leg.test.mjs`）：**AN-19 — offline guards for the PRD extraction leg.**
- `check:requirement-coverage`（`scripts/check-requirement-coverage.mjs`）：**需求覆盖对账的常驻守卫（Wave 3·B1）。**
- `fragment:smoke`（`scripts/compile-smoke.mjs`）：**片段发射器编译冒烟（确定性、零 LLM、无需 vite）。**

## 生成器与 schema 校验

组 id：`generator`

- `check:generator`（`scripts/check-generator-contract.mjs`）：**CI 断言：AI/CLI 代码生成器（@es-plus/shared）产出的「运行时契约标识符」必须在** — 背景： 结构化生成器（structured-generator.ts）为 <es-crud-page> 包装代码发出固定的
- `check:generator-targets`（`scripts/check-generator-targets.mjs`）：**「同一份配置 → 三端」生成能力校验** — 背景：这是 es-plus 的头号卖点，而站点的 AI CRUD 演示此前**完全没体现它** —— 离线路径用的是旧生成器 generateCrudConfig + generateCode（写死 Vue 3 + Element Plus），
- `check:generator-escaping`（`scripts/check-generator-escaping.mjs`）：**生成器转义守卫（反向探针）** — 背景：`generateFromConfig` 把用户/LLM 给的配置**拼进源码字符串**（`mode=schema` 产出一个 内联 JSON 的对象字面量 + 包装 SFC；`mode=sfc` 直接产出整份 SFC）。任何一个插值点漏了
- `check:generator-fuzz`（`scripts/check-generator-fuzz.mjs`）：**生成器**属性式**守卫（fuzz 语料）：任何通过 schema 校验的配置，都必须产出**能编译**的产物。** — 每一类都对应一个**具体的历史或可推演缺陷**，不是随机串： · 孤立 `\r`（老 Mac 换行）—— `q()` 的换行归一化写的是 `/\r?\n/`，抓不到一个单独的 `\r`，
- `check:schema-validator`（`scripts/check-schema-validator-contract.mjs`）：**schema 校验器的**文件集契约**守卫** — 背景：`packages/shared/src/schema-validator.ts` 的 `listAvailableSchemas()` 曾经是一张
- `check:validation-boundary`（`scripts/check-validation-boundary.mjs`）：**守卫：两份校验器的**边界**（A11）。**
- `check:option-shape`（`scripts/check-option-shape.mjs`）：**`dataOptions` 形状对账守卫（选项契约只允许一个形状）** — 同一个「静态选项」形状此前被手写了五份，且已经漂移出**真实缺陷**：
- `check:unknown-keys`（`scripts/check-unknown-keys.mjs`）：**AN-08 —— **未知键判定**守卫** — 背景：Zod 的 `z.object()` 默认**静默剥掉**未知键，`safeParse` 照样回 `success: true`。 修前的结果是：宿主 LLM 把 `rowkey` 写成 `rowKey`、把 `width` 写成 `widht`、把
- `check:teaching-keys`（`scripts/check-teaching-keys.mjs`）：**B12 —— **教学面不得把运行时键当成配置键**守卫（静态，无需 API key、无需构建）。**

## 三端能力 / 契约 / 工具面

组 id：`cross-target`

- `check:capability-parity`（`scripts/check-capability-parity.mjs`）：**AN-09 —— **能力矩阵三方对账**守卫（matrix ↔ schema ↔ 运行时消费点）** — P3 为什么不是「把 vue2 的 virtual 格子改成 full」：那是**改数据**——矩阵说 full， B 就没有格子可查，判据是「不触发」而不是「变红」，证明不了 B 有效。要证明 B 有效，
- `check:capability-witnesses`（`scripts/check-capability-witnesses.mjs`）：**能力矩阵「人证」守卫：`CAPABILITIES` 的每一格都必须指向一段可失效的证据。**
- `check:legacy-stub`（`scripts/check-legacy-stub.mjs`）：**`es-plus-ui` 遗留桩包（packages/es-plus-legacy）的**转发契约**守卫** — 背景（E4）：这是全仓唯一一个**不出现在任何 workflow 里**的包 —— 5 个 workflow 通篇 没有它的名字，`.changeset/config.json` 的 `ignore: ["es-plus-ui"]` 是唯一引用。
- `check:parity`（`scripts/check-renderer-parity.mjs`）：**三端 formtype 渲染键集一致性校验** — 背景：vue3 / vue2 / adapter-antdv 三个渲染器各自维护一份 `formPutList` Map， 历史上曾出现「vue2 独有 InputNumber」「vue3/antdv 存在 datePicker/timePicker 死键」等分叉。
- `check:api`（`scripts/check-exposed-api.mjs`）：**三端组件「暴露 API（expose）」一致性锁** — 背景：EsTable / EsForm / EsDialog 在 vue3 / vue2 / adapter-antdv 三端各自维护一份 对外暴露方法集（`$refs.<comp>.xxx()` 的可用面）。历史上出现过「vue2 缺 8 个 vxe
- `check:contract`（`scripts/check-contract-consumption.mjs`）：**「契约字段必须被消费」静态检查** — 背景：本库多次出现「契约类型声明了某字段、文档承诺可用，但三端渲染器从未读取」 的静默失效（`props`/`on`、`placeholder`/`clearable`/`disabled`、全局 `EsForm.rules` …）。
- `check:tool-shapes`（`scripts/check-tool-shapes.mjs`）：**AN-21：前门旋钮形状 ↔ shared 权威 Zod **逐键对账**。**
- `check:tool-surface`（`scripts/check-tool-surface.mjs`）：**AN-26 —— 工具面收敛守卫。**
- `tools:list:check`（`scripts/tools-list-snapshot.mjs`）：**`tools/list` 快照 —— 宿主实际收到的工具面（W2 的前置测量）。**
- `check:surface-budget`（`scripts/check-surface-budget.mjs`）：**W3 —— `tools/list` 预算守卫（宿主每轮要读多少字节）。**
- `check:schema-duplication`（`scripts/check-schema-duplication.mjs`）：**守卫：tools/list 里的**重复内联**体积（A6 的债务可视化 + 棘轮）。**
- `check:request-single-source`（`scripts/check-request-single-source.mjs`）：**守卫：请求漏斗的函数不得在渲染器里**再写一份**（D8）。**
- `check:mirror-rate`（`scripts/check-mirror-rate.mjs`）：**守卫：三端（vue3 / vue2 / antdv）同名文件的**共享代码行数**（WP-C5）。**
- `check:source-text`（`scripts/check-source-text.mjs`）：**守卫：`scripts/lib/source-text.mjs` 的**剥注释**工具自证（G4）。**
- `check:subsite-docs`（`scripts/check-subsite-docs.mjs`）：**守卫：子站文档片段是否与主站 markdown 一致（阶段 4 / WP-S3 数据单源）。**
- `check:site-data`（`scripts/check-site-data.mjs`）：**守卫：三站页面数据是否与单源 JSON 一致（阶段 4 / WP-S3 / S21）。**
- `check:sync-consumption`（`scripts/check-sync-consumption.mjs`）：**守卫：`sync-*` 产物的**被消费断言**（G6 / WP-G1）。** — 3. **被消费**：该站 `src/` 里必须有 import/引用它（`build-only` 项豁免，但必须登记 `why`）； 4. **无豁免漂移**：`NOT_CONSUMED` 里的键必须仍真实存在（页面加了回来就该删豁免）；
- `check:component-catalog`（`scripts/check-component-catalog.mjs`）：**守卫：组件总览目录的一致性（阶段 4 / WP-S1 · S9）。**
- `check:token-references`（`scripts/check-token-references.mjs`）：**守卫：CSS 变量**引用必须已定义**（G8 的补充判据，2026-12 实证缺口）。** — 「库负责」与「我们漏了」，否则守卫要么全是假阳性、要么放过真缺陷。
- `check:component-boundaries`（`scripts/check-component-boundaries.mjs`）：**守卫：组件「能力边界」数据与三端契约一致（WP-S5 · S27）。**
- `check:version-matrix`（`scripts/check-version-matrix.mjs`）：**守卫：版本支持矩阵与 `package.json` 一致（WP-S5 · S29）。**
- `check:home-identity`（`scripts/check-home-identity.mjs`）：**守卫：三站首页的「首屏身份」与「适用 / 不适用」卡片（WP-S4 · S23/S24）。**
- `check:code-highlight`（`scripts/check-code-highlight.mjs`）：**守卫：子站代码高亮真的接上了（WP-S2 · S14）。**
- `check:highlight-sync`（`scripts/sync-highlight.mjs`）：**同步代码高亮配置到两子站（WP-S2 · S14）。**
- `check:theme-support`（`scripts/check-theme-support.mjs`）：**守卫：深色模式「有就说有，没有就说没有」（WP-S2 · S19）。**
- `check:subsites-llms`（`scripts/check-subsites-llms.mjs`）：**守卫：两个子站的 `llms.txt`（阶段 4 / WP-S2 · S17）。**
- `check:site-pages`（`scripts/check-site-pages.mjs`）：**8 个「站点页面族」的三站结构守卫（WP-S3 · S21）。**
- `check:delivery`（`scripts/check-delivery-complete.mjs`）：**提交前自检（不依赖 git 状态，只查「交付物是否齐全、是否自洽」）。** — 为什么要有这个脚本：本批改动横跨 9 个包 + 3 个站点 + 44 份 changeset， 「该提交的都在这」这件事不能靠人记。它检查三件容易漏的：
- `check:fail-duplication`（`scripts/check-fail-duplication.mjs`）：**守卫：`fail` 重复定义的棘轮（WP-G1 · G3）。**
- `check:guards-index`（`scripts/gen-guards-index.mjs`）：**守卫索引生成器（WP-G2 · G15 / G13）。** — · 每个守卫的**头部注释第一段**就是它的说明（本仓已要求守卫写「为什么」）； · 本脚本扫描 `scripts/check-*.mjs` + `scripts/gen-*.mjs`（后者带 `--check` 的也算守卫），
- `check:guard-wiring`（`scripts/check-guard-wiring.mjs`）：**守卫接线检查（WP-G1 · 承接 G 系列）。**
- `check:doc-drift`（`scripts/check-doc-drift.mjs`）：**P8 —— 文档漂移守卫（内部架构手册 vs 源码事实）。**
- `check:render-plan`（`scripts/check-render-plan.mjs`）：**RenderPlan 对账（AN-22）** — 另加一条 AN-06 类缺陷探针：`operationColumn:false` 在 sfc 模式必须真的抑制操作列。
- `check:threeway`（`scripts/check-threeway-consistency.mjs`）：**三向一致性扫描（AI-34）** — 为什么不用正则扫 `structured-generator.ts`：发射是命令式 + 条件式的 ——
- `check:generated-typecheck`（`scripts/check-generated-typecheck.mjs`）：**零模型确定性探针：**生成器产出的代码能不能过 `vue-tsc`**。**
- `check:table-internal-keys`（`scripts/check-table-internal-keys.mjs`）：**守卫：三端 es-table 的「内部键」必须与 core 单源对齐（P2-1）。**
- `check:antd-table-frame`（`scripts/check-antd-table-frame.mjs`）：**(缺头部注释)**
- `check:antd-dialog-fullscreen`（`scripts/check-antd-dialog-fullscreen.mjs`）：**antdv 全屏弹窗定位守卫（静态，无需浏览器）。**
- `check:crud-actions`（`scripts/check-crud-actions.mjs`）：**AN-06 —— `EsCrudPage` 的 action 面**三端同源**守卫（静态，无需 API key、无需构建）。**
- `check:button-surface`（`scripts/check-button-surface.mjs`）：**两个按钮面的**分工**守卫（静态，无需 API key、无需构建）。**
- `check:i18n-literals`（`scripts/check-i18n-literals.mjs`）：**内置文案单源守卫（W3-1）。** — 为什么需要它：W3-1 之前，「新增 / 暂无数据 / 操作 / 确定删除该条数据吗？」这类 框架自有文案在三个渲染器里各写一份（约 60 处、15 个文件）。改一句措辞要改 3 个包、

## 站点结构 / 文档声明 / 分发

组 id：`site-docs`

- `check:site-nav`（`scripts/check-site-nav.mjs`）：**三站「站点切换器」一致性 + 正确性检查。** — 背景：三站顶栏的跨站切换器各有一份手写的 `const SITES = [...]`，内容必须一致。 最初的检查只做了「三处数组字面量逐字符相同」—— 这是个**不够**的门禁：三处一起写错
- `check:doc-nav`（`scripts/check-doc-nav.mjs`）：**文档页清单（DOC_NAV）与路由 / 日期表的一致性检查。** — 背景：es-pc 与 es-eui 的文档 chrome（面包屑 / 上下篇 / 编辑此页 / 最后更新） 都由同一张表派生 —— `src/utils/doc-nav.js` 的 DOC_NAV。表里一行同时说四件事：
- `check:dark-mode`（`scripts/check-dark-mode.mjs`）：**深色模式口径检查（路线图 1.5：补全或**明确关闭**）。**
- `sites:check`（`scripts/gen-site-modules.mjs`）：**三站 `utils/sites` 模块生成：以文档站的 `sites.ts` 为单源，生成另两站的 `.js`。** — 为什么要有生成器： 这份「三站清单」需要在三个独立的应用里各存一份（三站是三个 Vite/webpack 工程，
- `check:readme`（`scripts/check-readme-claims.mjs`）：**README 数字声明 ↔ 源码事实 校验** — 背景：README 里的「N 个跨渲染器契约类型」长期写作 38，而 `PUBLIC_CONTRACT_TYPES` 实际只有 35 项 —— 没有任何检查覆盖这层，数字一旦写错就永久漂移。
- `check:reader-api`（`scripts/check-reader-api.mjs`）：**读者面 API 漂移守卫（D15 / S1）。**
- `check:doc-numbers`（`scripts/check-doc-numbers.mjs`）：**文档数字 ↔ 可计算事实守卫（WP-G10）。** — —— 下一个维护者不需要猜：数字变了要么改文案，要么说明产物为什么变了。
- `check:site-claims`（`scripts/check-site-claims.mjs`）：**站点数字声明 ↔ 实测事实 校验** — 背景：README 的数字早就有 check-readme-claims.mjs 守着（「35 个跨渲染器契约类型」 就是这个守卫修掉的），但**站点文案的数字一个门禁都没有**。实测到的漂移：
- `check:changelog`（`scripts/gen-site-changelog.mjs`）：**站点更新日志生成 —— 从各包的 CHANGELOG.md（changesets 产出）合成，不手写第二份真相。** — 背景：站点 changelog.md 长期停在 `@es-plus/vue2 v1.1.1`（2026-06-05），而实际版本已是 vue3 1.7.0 / vue2 1.4.0 / adapter 1.3.0 / core 1.3.0 / mcp 1.4.1 / cli 1.4.0。
- `check:page-meta`（`scripts/check-page-meta.mjs`）：**逐页 title / description 覆盖检查。** — 背景：17 条路由里只有 Home / Doc / ComponentDoc 调了 useHead，其余 13 个视图 （营销页、AI 证据页、工具页、404）共用 index.html 那一份 title。表现是：
- `check:subpage-title`（`scripts/check-subpage-title.mjs`）：**子站（es-pc / es-eui）逐页 title 接线检查。** — 背景：es-pc 的 22 条路由**早就写着** `meta: { title: ... }`，es-eui 的 30 条一条 也没有 —— 但两者的表现一样：整站共用 index.html 的那一句 title。因为没有任何地方
- `check:nav-coverage`（`scripts/check-nav-coverage.mjs`）：**主站「页面 ↔ 导航」双向覆盖检查。** — 背景：这不是理论问题，而是已经发生过的两件事 —— 1. `/ai-gallery`、`/ai-gallery/composition`、`/ai-gallery/workflows`、
- `check:search-index`（`scripts/check-search-index.mjs`）：**全站搜索索引 ↔ 路由 / 注册表的双向覆盖检查（审计 0.9 的验收口径）。** — 背景：搜索是最容易「看起来做好了」的一块 —— 输入框一直在，输什么都有反应， 所以没人会发现**某些页面根本不在索引里**。实际发生过两次：
- `check:sitemap`（`scripts/check-sitemap.mjs`）：**sitemap + 404 兜底的一致性检查。**
- `check:llms`（`scripts/check-llms.mjs`）：**`llms.txt` 与 `.md` 镜像的完整性检查（路线图 Wave 3 · 3.4 的门禁）。**
- `check:recipe-catalog`（`scripts/check-recipe-catalog.mjs`）：**P2-3b 守卫：`recipes` 文档族（10 个配方，三站同源，内联数据，含「常见错误 + 上线前要改什么」）。**
- `check:quickstart-routes`（`scripts/check-quickstart-routes.mjs`）：**P1 守卫：quickstart 的「两条主路 × 四个案例」必须真实、可运行、代码对得上 API。**
- `check:release-state`（`scripts/check-release-state.mjs`）：**P0 守卫：发布态与文档态一致（发布前 / 发版中 / 已发布 三态）+ 发布事实单源（P0-4）。** — 背景（审计报告 §4.3 / §0.2-10）：仓库曾有 112+ 未消费 changeset；npm latest 仍是 shared/mcp 2.0.0、vue3 1.9.0、core 1.5.1；published shared 2.0.0 仍是 composition@3 /
- `check:subsite-facts`（`scripts/check-subsite-facts.mjs`）：**P0 守卫：子站事实与选中态。**
- `check:navigation`（`scripts/check-navigation.mjs`）：**P1 守卫：三站导航同名同序的 7 组骨架 + 主站单源新鲜度。**
- `check:crud-demo`（`scripts/gen-crud-demo.mjs`）：**`/demos/crud` 的构建期生成器 —— 把「一份配置 → 能跑、能审、能改、能验、三端可运行」的**
- `check:composition-demo`（`scripts/gen-composition-demo.mjs`）：**自由组合工作台（composition@4）的**构建期生成器 + 新鲜度守卫**。**
- `check:guide-pages`（`scripts/check-guide-pages.mjs`）：**P1 守卫：/two-routes、/capabilities、/guide/composition、/guide/ai-delivery 的单源与可点性。**
- `check:example-mirror-rate`（`scripts/check-example-mirror-rate.mjs`）：**P2-3b 守卫：组合示例**镜像率**（主站↔es-pc 组合画廊视图抽共享单源）。** — 背景：`AiComposition.vue` 原先是主站 / es-pc 两份逐行相同的 487 行手写副本。现在抽成
- `check:example-self-contained`（`scripts/check-example-self-contained.mjs`）：**P2-3b 守卫：组合示例**自包含**（去 mock / 不依赖后端起页）。**
- `check:playground-table`（`scripts/check-playground-table-validate.mjs`）：**(缺头部注释)**
- `check:ai-endpoint`（`scripts/check-ai-endpoint.mjs`）：**(缺头部注释)**
- `check:mcp-flow-shape`（`scripts/check-mcp-flow-shape.mjs`）：**(缺头部注释)**
- `check:demo-validate-promise`（`scripts/check-demo-validate-promise.mjs`）：**站内 demo 的 `EsForm.validate()` 必须是 Promise 语义守卫（静态，无需浏览器）。** — 为什么需要它：`EsForm.validate()` 在三端都按 Promise 语义实现 —— 通过 resolve、 不通过 **reject**，**没有回调参数**（Element UI 的 `el-form.validate(cb)` 回调风格
- `check:ai-gallery-host-guard`（`scripts/check-ai-gallery-host-guard.mjs`）：**AI 画廊详情页「宿主分流」守卫（静态，三站同源）。**
- `check:pc-large-data-guard`（`scripts/check-pc-large-data-guard.mjs`）：**es-pc 大数据 demo 守卫（静态，无需浏览器）。**
- `check:site-seo`（`scripts/gen-site-seo.mjs`）：**三站 SEO 产物的生成与接线核对（路线图 Wave 3 · 3.2 / 3.3）。**
- `check:bundle-sources`（`scripts/check-bundle-sources.mjs`）：**首屏预算的**源码层前门**（路线图 3.6）。**
- `check:distribution`（`scripts/check-distribution.mjs`）：**外部分发入口（审计 P2-6 的「增长基础设施为零」）—— 守卫两件会悄悄漂移的事。**
- `check:deps`（`scripts/check-deps.mjs`）：**依赖树不变量：同一个库在 workspace 里只允许存在**一个实现**。** — 这类缺陷**没有任何现有守卫看得见**，只有把两台对象交给同一个 API 时才会炸：
- `check:analytics`（`scripts/check-analytics.mjs`）：**分析统计一致性（审计 3.5）—— GoatCounter，无 Cookie、无需同意横幅。**
- `check:data-schemas`（`scripts/check-data-schemas.mjs`）：**数据文件的 `$schema` 声明 ↔ 真实可用性 校验** — 背景：`docs/brand/slogan.json`、`docs/cases/cases.json`、`docs/ai/ai-tools.json` 都在头部 声明了 `$schema`，指向 `https://liujiaao.github.io/es-plus/<dir>/<name>.schema.json`。
- `check:doc-schemas`（`es-plus-docs/scripts/gen-doc-schemas.mjs`）：**从单源生成文档站 JSON Schema 副本。** — 背景：文档站 Playground 把 src/schemas 喂给 monaco 做 JSON 校验， 手写副本长期缺字段（props/required/rules/render/httpRequest/width/isInitRun…），
- `check:brand-assets`（`scripts/check-brand-assets.mjs`）：**品牌资产与站点 meta 校验** — 背景（三处都实测过）： 1. 三站的图标各是一套、且都不是品牌色 —— es-plus-docs / es-eui 是 #409EFF
- `check:theme-bridge`（`scripts/check-theme-bridge.mjs`）：**主题桥接校验：单源 token 是否**真的被消费**（而不是只被拷贝过）。** — 背景：`tokens:check` 只逐字节比对三站副本是否等于 docs/tokens/design-tokens.css， 它证明的是"文件被同步了"。而当时三站的真实状况是：文件都在、门禁全绿，但
- `check:scaffold`（`scripts/check-scaffold.mjs`）：**create-es-plus 脚手架模板 ↔ 契约 一致性校验** — 背景：`packages/create-es-plus/templates/{vue3,vue2,antdv}` 是三份会被原样拷进用户项目的 starter。它们不在任何 workspace 的构建/lint 图里（引用的依赖要 scaffold 之后才装），所以

## 文档镜像 / 品牌 token

组 id：`docs-tokens`

- `schemas:check`（`scripts/sync-schemas.mjs`）：**schemas 单一源同步 / 漂移校验**
- `docs:check`（`scripts/sync-docs.mjs`）：**文档单源同步：根 docs/ 与 es-plus-docs/src/docs/ 的重叠文档（当前 why-es-plus.md / .en）** — 文档单源同步：根 docs/ 与 es-plus-docs/src/docs/ 的重叠文档（当前 why-es-plus.md / .en） 以根 docs/ 为权威源，复制到文档站，避免同一份文档双份维护产生漂移。
- `check:docs-layout`（`scripts/check-docs-layout.mjs`）：**docs/ 目录约定 + 文档内链接校验** — 背景：根 docs/ 此前是混放状态 —— 对外文档、内部审计报告、设计方案、投稿稿、 以及被站点消费的单源数据目录平铺在一起，只靠文件名区分。既没有「产品文档的
- `tokens:check`（`scripts/sync-tokens.mjs`）：**设计 token 单源同步：docs/tokens/design-tokens.css 为权威源，分发到三个文档站点。**
- `brand:check`（`scripts/sync-brand.mjs`）：**品牌文案单源同步：docs/brand/ 下的品牌资产为权威源，分发到三个文档站点。**

## 能力矩阵 / AI 用例

组 id：`matrix-cases`

- `tri-render:check`（`scripts/sync-tri-render.mjs`）：**三端「同一份 Schema / 同一份配对实测」单源同步：docs/tri-render/ 为权威源，**
- `tri-render:pairs:check`（`scripts/gen-tri-render-pairs.mjs`）：**三端示例配对实测 —— 为「同一份配置，换一行 import」提供**可核对的证据**。** — 背景：三站首页的 TriRenderTabs 此前只展示 schema 源码 + 一句 「实际渲染效果见本站示例页」。但每个站点只承载自己那一个渲染器，访客在
- `cases:check`（`scripts/sync-cases.mjs`）：**案例目录单源同步：`docs/cases/` 为权威源，分发到三个文档站点。**
- `ai:matrix -- --check`（`scripts/gen-ai-capability-matrix.mjs`）：**能力级矩阵生成器 —— `token → 配置路径 → 前门可达性 → 三端支持级别`。**
- `check:ai-cases -- --strict-coverage`（`scripts/check-ai-cases.mjs`）：**AI 展示案例矩阵守卫（`docs/internal/ai-showcase-matrix-plan.md` §4.7）。**
- `check:ai-evidence`（`scripts/check-ai-evidence.mjs`）：**P0 守卫：AI 证据必须「说真话」—— 画廊/工坊/案例宿主按 origin、per-site claim、** — 背景（审查报告 §4.1.4 / §4.2 / §4.3）： · 10 例里只有 2 例 origin=ai；画廊 H1/文案却整体按「模型写出的配置」叙事；
- `cases:metrics:check`（`scripts/gen-cases-metrics.mjs`）：**F6「原生 vs es-plus」成本对照的**实测**数字生成。** — 背景：`cases.json` 里每条案例的 `pain` / `win` 是手写文案，「少写 70% 代码」这类说法 无法复查。本脚本把口径落成可复算的东西：
- `check:cases-metrics`（`scripts/gen-cases-metrics.test.mjs`）：**AI 栏度量口径的单测（无需模型，进 `check:consistency`）。**
- `check:cases-links`（`scripts/check-cases-links.mjs`）：**案例目录的站内链接 ↔ 各站真实路由 校验** — 背景：docs/cases/cases.json 是三站「核心案例」页的单一真源，每条案例都带三端链接 （vue3 / antdv / vue2）。但此前**没有任何门禁校验这些链接能否解析** ——

## 站点 API 漂移 / 仓库卫生

组 id：`repo-hygiene`

- `check:site-api-drift`（`scripts/check-site-api-drift.mjs`）：**文档站 API 表 ↔ 组件源码 漂移守卫** — 背景：三端站点反复出现「文档教了一个源码里不存在的 API」——`height` /
- `check:first-class-vxe-keys`（`scripts/check-first-class-vxe-keys.mjs`）：**守卫：ES-Plus 一等公民字段必须真的是 vxe 的配置项（名字对得上，才算直传）。** — 背景（真实事故）：`TableOptions.clipboardConfig` 曾经是三端都导出的「一等公民」字段， 文档还写着「Ctrl+C 复制 / Ctrl+V 粘贴，需先开启 mouseConfig.selected」。实际上：
- `check:eol-hygiene`（`scripts/check-eol-hygiene.mjs`）：**守卫：全仓行尾不做「二次转换」。** — 背景：这个仓里 Windows（CRLF）+ Linux/CI（LF）+ 若干生成器（自己拼 \n）长期混跑，
- `check:case-titles`（`scripts/check-case-titles.mjs`）：**守卫：案例标题「说清了什么」里**可判定**的那一半。**
- `ai:check`（`scripts/sync-ai.mjs`）：**AI 工具链文案单源同步：docs/ai/ai-tools.json 为权威源，分发到三个文档站点。**
- `check:artifact-freshness`（`scripts/check-artifact-freshness.mjs`）：**评测产物自证与新鲜度（AN-03）**
- `check:eval-freshness`（`scripts/check-eval-freshness.mjs`）：**已发布评测产物的**分支语义与新鲜度**（P12 / P0-3）。**

## 主题 / 配置 / 数据 / SEO

组 id：`theme-config-seo`

- `theme:check`（`scripts/sync-theme.mjs`）：**文档主题单源同步：docs/theme/* 为权威源，分发到三个文档站点。**
- `element-theme:check`（`scripts/gen-element-theme.mjs`）：**es-eui（Vue 2 + Element UI）主题桥接单源生成。** — 为什么必须「生成」而不是在 SCSS 里手写一份常量： Element UI 2.x 的主题是**编译期 SCSS 变量** —— $--color-primary 在
- `one-config:check`（`scripts/gen-one-config-diff.mjs`）：**「一份配置」对比样例的**实测**数字生成。** — 背景：首页对比卡长期写「30 行 vs 200/250 行 = 减少 70%」，但卡里展示的两段代码 实测只有 19 行 vs 31 行（−39%），三处数字（slogan 的 250、locales 的 200、卡内注释的
- `data-schemas:check`（`scripts/sync-data-schemas.mjs`）：**数据文件 schema 发布：docs/{brand,cases,ai}/*.schema.json → es-plus-docs/public/ 同名子目录。** — 为什么需要发布而不是只放在 docs/ 里： 这三份数据文件都在头部声明了 `$schema`，指向
- `og:check`（`scripts/gen-og-image.mjs`）：**分享卡片图（og:image）生成：由品牌单源渲染 1200×630 PNG。** — 背景：三站都没有 og:image —— 链接分享到微信/Twitter/Slack/掘金时没有卡片图， 只有一行裸文字。而 og:image 必须是 PNG/JPG（平台不认 SVG），所以没法像 favicon

## 源码与示例卫生

组 id：`source-examples`

- `check:raw-sources`（`es-eui/scripts/generate-raw-sources.js`）：**(无头部注释)**
- `check:demo-residue`（`scripts/check-demo-residue.mjs`）：**示例目录的调试残留守卫：`console.log` 计数必须为 0（白名单除外）。**
- `check:eui-column-prop`（`scripts/check-eui-column-prop.mjs`）：**D11 守卫：es-eui 示例的**列定义**统一写 `prop:`，不要写 `key:`。** — 背景：三端适配层对列做了 `key ↔ prop` 双向映射（`column-item.vue` / `column-adapter.ts`）， 所以 `key:` 能用。但「同一份配置三端跑」是头号卖点，而 docs / pc 的示例一律写 `prop:`、
- `check:vue2-template`（`scripts/check-vue2-template.mjs`）：**Vue 2 站点模板编译守卫（es-eui）。** — 为什么需要它：`vue-cli-service build` **不会**因为模板错误失败。模板里写坏了 （最典型的是在 `<pre>` 代码示例里写未转义的 `<es-table>` —— `v-pre` 只跳过指令
- `check:example-inline-style`（`scripts/check-example-inline-style.mjs`）：**示例内联样式守卫：**只准减，不准增**。** — 背景（docs/internal/example-audit-and-flagship-plan.md §2 D10 / §11.2）： D10 把三处密度最高的内联 style（71 处）抽成了 scoped 样式块，但当时只清那三个文件，
- `check:declarative-demo`（`scripts/check-declarative-demo.mjs`）：**声明式联动示例守卫（F2「零回调联动」）。**
- `check:code-fence`（`scripts/check-code-fence.mjs`）：**代码块渲染守卫 —— 渲染级断言，不是源码文本比对。** — 背景（P0-1）： 主站的 markdown 渲染器让 markdown-it 的 `highlight` 回调返回了**整块**
- `check:code-block`（`scripts/check-code-block.mjs`）：**代码块契约守卫（路线图 1.6「代码块统一」）。**
- `check:prose-schema`（`scripts/check-prose-schema.mjs`）：**文档 CrudPageSchema 示例守卫（P0-1 · 组合审计 D-01/D-02）。** — 2026-12-14 组合能力审计发现：`why-es-plus` 用一份**不存在的** `CrudPageSchema` （`api` / `fields` / `tableColumn` / `queryField` / `dialog` / `actions:['create']`）
- `check:crud-demo-contract`（`scripts/check-crud-demo-contract.mjs`）：**入门 CRUD 示例契约守卫（P0-1 · 组合审计 D-01）。**

## 页面质量 / 可访问性 / 演示

组 id：`page-quality`

- `check:a11y`（`scripts/check-a11y.mjs`）：**可访问性基线守卫（路线图 1.7）。** — 缺陷在截图里都看不出来，评审也看不出来。所以把四件事钉成断言： A. **单源**：docs/theme/docs-a11y.css 与三站副本逐字节一致，且三站都 import 它。
- `check:not-found`（`scripts/check-not-found.mjs`）：**三站统一 404 守卫（路线图 1.8）** — 为什么要单独一个守卫：404 是**最不可能被看到**的页面 —— 出一个 bug，表现是 「404 页自己 404」或者「页脚那条链接又指到不存在的路径」，正常巡检永远发现不了。
- `check:landing`（`scripts/check-landing.mjs`）：**Landing 首屏守卫（路线图 2.1 + 2.3）**
- `check:heading-emoji`（`scripts/check-heading-emoji.mjs`）：**标题里不许有 emoji（路线图 2.7「无 emoji 标题」）** — 为什么值得一个守卫：21 个 emoji（🎯 核心案例 / ⚡ 30 秒上手 / 📋 环境准备 …）散在 三站 14 个文件里，逐页看都觉得「有点可爱」，但它们同时意味着三件事——
- `check:component-api`（`scripts/check-component-api.mjs`）：**组件 API 模板守卫（路线图 2.4 · T3 Reference）** — E. 四张 API 表要么有数据、要么 notes 里写了为什么没有； F. 相关组件指向的页面存在、不指向自己、why 非空；
- `check:motion`（`scripts/check-motion.mjs`）：**动效语言守卫（路线图 2.8）**
- `check:mobile`（`scripts/check-mobile.mjs`）：**三端站点的「窄屏可达性」静态守卫。**
- `check:section-groups`（`scripts/check-section-groups.mjs`）：**分组页守卫：手写 section 的长页把正文切成若干组、同一时刻只挂当前组。** — 为什么需要守卫：两边对不上时**不会报错**，只会静默消失或永远不出现 —— · 新写了一节，漏了 v-if：它不属于任何分组，但因为没有 v-if 会一直显示，
- `check:design-tokens`（`scripts/check-design-tokens.mjs`）：**设计令牌接入守卫（审计 §6.4-1）。** — 为什么需要它：三站共用 docs/tokens/design-tokens.css，但「共用」靠的是一份
- `check:header-parity`（`scripts/check-header-parity.mjs`）：**顶栏搜索入口的三站齐备性（审计 P1-4）。**
- `check:flagship-case`（`scripts/check-flagship-case.mjs`）：**旗舰案例「合同审批工作台」守卫（F1）。** — 为什么值得一条守卫：页面能跑 ≠ 卖点成立。往 schema 里塞一个 `(row) => …`， 浏览器里一切正常 —— 只有「存库 / 下发 / 换端」时才炸；把 permissionValue 拼错、
- `check:generated-case`（`scripts/check-generated-case.mjs`）：**F7「一句话 → 页面」守卫。**

## 产品事实 / 预览 / 中继

组 id：`product-preview`

- `product:check`（`scripts/check-product-assets.mjs`）：**产品实拍守卫（路线图 2.2 / T1 首屏「产品实拍」）。**
- `product:videos:check`（`scripts/check-product-videos.mjs`）：**产品录屏守卫（路线图 2.2：3 段 ≤30s 录屏）。**
- `accent:check`（`scripts/check-accent-color.mjs`）：**强调色守卫（路线图 2.7：一个强调色）。**
- `check:ai-presets`（`scripts/check-ai-presets.mjs`）：**check:ai-presets —— 旗舰站预设的「宣称 = 产物」守卫。** — 背景：站点 `/ai-crud` 的六个预设各自描述一种能力（虚拟滚动、跨页批量、 多 tab 弹窗…）。此前它们**从未被任何守卫覆盖**：
- `check:preview-parity`（`scripts/check-preview-parity.mjs`）：**check:preview-parity —— 「预览展示的必须是生成物本身」的行为守卫。** — 背景：站点预览曾经有两套手写字段白名单（AI 路径一套、离线路径一套），都只挑 prop/label/width/align —— 于是配置里的 dialogs、toolbarBtns、tableOptions.virtual、
- `check:ai-relay`（`scripts/check-ai-relay.mjs`）：**check:ai-relay —— 线上 AI 接入的两条止损线。**

## 生成器与未分组的脚本

- `scripts/check-bundle-budget.mjs`：**首屏 JS 预算（路线图 3.6）—— 对**构建产物**称重，不对源码猜。** — 为什么阈值写在脚本里而不是产物里：上限是人对「这一版可以接受多重」的决定， 不是构建算得出来的东西。改上限必须改这里，并在同一行写清为什么。
- `scripts/check-consistency.mjs`：**分组全量报告 runner（P0）。**
- `scripts/check-e2e-site-dist.mjs`：**子站 e2e 的前置检查：两站 dist 是否就绪（S28）。** — 为什么单独一个脚本：`subsites.spec.ts` 打的是**构建产物**（es-pc 的 vite preview、 es-eui 的静态服务），dist 不存在时 Playwright 只会报「webServer 启动超时」——
- `scripts/check-rescore-parity.mjs`：**复算自洽守卫（`check:rescore-parity`）：**用今晚这批模型产出**证明「离线复算 == 当次产物」。** — 产物里有三种情形不能比对，且都不是缺陷： · `measurement: failed`（中继全灭 / 健康门拒绝发布）—— 产物里**没有分数**，逐字段比对
- `scripts/check-site-shells.mjs`：**守卫：三站静态壳页 + llms 链接契约（2026-12-19 重写；取代 S18 的“路径 canonical”口径）。**
- `scripts/check-site.mjs`：**(缺头部注释)**
- `scripts/gen-ai-case-artifact.mjs`：**由**冻结配置**确定性产出案例的 pageSchema JSON（零模型）。**
- `scripts/gen-ai-composition-case.mjs`：**AI 画廊的 **composition@4 案例**产物生成器 + 新鲜度守卫。**
- `scripts/gen-antdv-icon-registry.mjs`：**生成 @es-plus/adapter-antdv 的图标注册表（P1-7）。** — 为什么需要生成：
- `scripts/gen-component-boundaries.mjs`：**生成三站的「组件能力边界」数据（阶段 4 / WP-S5 · S27）。**
- `scripts/gen-component-catalog.mjs`：**生成三站「组件总览」目录数据（阶段 4 / WP-S1 · S9）。**
- `scripts/gen-composition-view.mjs`：**P2-3b：把组合画廊视图（`AiComposition.vue`）从共享单源生成到主站与 es-pc。**
- `scripts/gen-eui-composition-demo.mjs`：**es-eui（Vue 2.6）「映射版组合工作台」的**构建期生成器 + 新鲜度守卫**。** — 为什么需要映射：生成器的 Vue 2 产物按 **Vue 2.7 形状**发出（片段 `import { defineComponent, ref } from 'vue'`），es-eui 保持 Vue 2.6.14。宿主 `es-eui/vue.config.js` 在构建期把 `vue$` 映射到
- `scripts/gen-llms.mjs`：**`llms.txt` + 每页 `.md` 镜像（路线图 Wave 3 · 3.4）。** — 为什么一个中后台组件库的文档站要做这件事：我们的用户不是「翻文档的人」，而是 「让 AI 读文档再写代码的人」。SPA 文档站对这种用法是**最坏形状** —— HTML 里只有
- `scripts/gen-navigation.mjs`：**主站导航生成器（P1 7 组单源）。**
- `scripts/gen-prerender.mjs`：**内容页静态 HTML（路线图 3.1「每个内容页独立 HTML；深链 200；title 静态可见」）。** — 为什么这一步比「换成 history 路由」更值得先做：站点是 hash 路由，`/guide/x` 这种 路径式地址在 GitHub Pages 上没有文件 —— 抓取器、AI 工具、聊天软件的预览卡片拿到的
- `scripts/gen-product-shots.mjs`：**产品实拍生成器（路线图 2.2）。** — 为什么要有这个脚本，而不是把截图放进仓库就完事： 截图是最容易过期的东西 —— 页面改了文案、改了布局，图还停在上一版，
- `scripts/gen-product-videos.mjs`：**产品录屏生成器（路线图 2.2：3 段 ≤30s 录屏）。** — 为什么录屏也要有生成器：截图会过期，录屏过期得更快 —— 流程里点不动一个按钮， 观众只会觉得「这功能坏了」，而维护者不会因为「视频没重录」去看一眼。把「录」
- `scripts/gen-release-facts.mjs`：**发布事实生成器（P0-4）：`docs/product/facts.json`。**
- `scripts/gen-route-contract.mjs`：**路由契约生成器 CLI（`npm run route-contract:gen` / `--check`）。**
- `scripts/gen-site-coverage.mjs`：**AN-28 —— 生成三站案例台账（`feature-coverage.json` 的 `sites` 段）。**
- `scripts/gen-site-data.mjs`：**生成三站共用的**页面数据模块**（阶段 4 / WP-S3 / S21）。**
- `scripts/gen-site-shells.mjs`：**三站**静态壳页**生成（2026-12-19 修订；原 S18 实现见 git 历史）。**
- `scripts/gen-sitemap.mjs`：**主站 sitemap 生成。** — 背景：此前由 vite-plugin-sitemap 按手写的 19 条路径列表产出，而站点是 **hash 路由** ——
- `scripts/gen-subsite-docs.mjs`：**生成子站可用的文档片段（阶段 4 / WP-S3 数据单源）。**
- `scripts/gen-subsites-llms.mjs`：**两个子站的 `llms.txt`（阶段 4 / WP-S2 · S17）。**
- `scripts/gen-tri-render-snapshots.mjs`：**三端渲染快照生成：对三个文档站点截图，产出一致命名的一组 PNG 到 docs/tri-render/。** — 背景（docs/internal/改造三端站点.md §5.4 / §6.3）： Element UI/Vue2 是 Vue2-only，无法挂进 Vue3 应用，因此「单页三端活体切换」不可行。
- `scripts/gen-version-matrix.mjs`：**生成三站的「版本支持矩阵」数据（阶段 4 / WP-S5 · S29）。**
