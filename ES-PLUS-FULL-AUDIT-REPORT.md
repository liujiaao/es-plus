# ES-Plus 全量剖析报告：组件能力 · AI 原生能力 · 三站点 · 综合评估与改进方案

> 审计基线：仓库 `es-plus`（9 个 npm workspace 包），890 commits（2026-05-15 → 2026-12-11），8 个发布包，3 个文档站点，229 个 check 脚本，3,716 条单测，84 条 Playwright 用例，MCP 工具面 19/13 档。最近一次 LLM eval（2026-12-08，deepseek-flash 中继）：227 CRUD / 203 heldout，definition95 = 95.6%。
> 所有结论按证据强度标注：【源码】=读源码确认；【实跑】=本地实跑脚本/脚手架验证；【产物】=从 CI 落盘产物核对；【推断】=无法离线复现的判断。

---

## 总评（一句话）

ES-Plus 是一个**工程治理水平远超其用户规模**的中后台 CRUD 基础设施：它的守卫链、评估方法论、代码转义层、未知键治理都达到了少见的水准；但它的**对外承诺（README 徽章、站点话术、架构文档）与内部真值之间存在系统性漂移**，且**三份渲染器实现 50–87% 镜像重复**这一结构问题，把组件层缺陷变成了"同一 bug 要修三遍"的放大器。当前最大的风险不是能力不够，而是**开发者第一次接触时拿到的是过期入口（P1 级 onboarding 断链）**，以及**AI 准确率徽章与内部 passed:false 相反**这一可信度空洞。

---

## 一、组件能力：设计与缺陷

### 1.1 设计理念（做得对的部分）

组件层的核心抽象是**"配置即契约"**：

- `FormItemOption / TableColumn / TableOptions / BtnConfig / DialogOptions / ApiParams` 六张配置卡，跨 vue3 / vue2 / antdv 三端同名同义（【源码】`packages/core`、`packages/shared/src/types`）。
- 16 种 formtype 全量实现（Input/InputNumber/Select/Checkbox/Radio/DatePicker/TimePicker/Switch/Slider/Rate/Cascader/TreeSelect/Autocomplete/ColorPicker/Upload/InputTag），且 formtype 契约有专门守卫（`check-formtype-contract`）【实跑绿】。
- 表格引擎可切换（element-plus / element-ui / ant-design-vue），高度三分语义（pageHeight − header − footer/pagination）由共享层统一计算，三端一致【源码】。
- 弹窗四向同步（visible / title / loading / form items）在共享层单源实现，并有专门 parity 测试【源码】。

### 1.2 缺陷清单（按级别）

阻断级：

- **D1**：AI 契约用 `'action'` 作为操作列 prop，而三端渲染器字面量读 `'operate'` → **AI 生成的 CRUD 行按钮不渲染**。这是"AI 契约 ↔ 渲染器"唯一直接断链，属于全链路最高优先级【源码】。

严重级：

- **D2**：Upload formtype 在 vue3/antdv 没有默认触发按钮（vue2 有）→ 配置合法、控件不可见、零告警【源码】。
- **D3**：默认引擎多级表头限 2 级，README 的 3 级示例静默失效【源码】。
- **D4**：antdv 端 `spanMethod` 被静默忽略，无警告【源码】。
- **D5**：Table `provide()` 把整个 `setupState` 暴露给后代，EsForm 子组件可覆写表格内部状态【源码】。
- **D6**：表格自动发现子 EsForm 用 `vnode.ctx.refs[props.ref]`，script-setup ref 场景静默失败【源码】。
- **D7**：`selectionsByPage` 永不回收；rowkey / cachePageSelection 等 options 在 setup 时快照（vue3/vue2 有 bug，antdv 已修）→ 分页缓存策略三端不一致【源码】。
- **D8**：请求管线在 3 个渲染器里各有一份拷贝，且 core 那份因 `listData` vs `tableData` 键名不匹配**不可用**【源码】。
- **D9**：i18n 缺口：`reactions.ts` 在 core 里硬编码中文校验消息；分页/表格 locale 硬编码 `zhCn`/`zhCN` 且不可覆盖【源码】。
- **D10**：`<es-dialog>` 渲染期直接读 `window.innerHeight` → SSR 必抛【源码】。
- **D11**：数组路径字段（`a[0].b`）校验在 vue3/vue2 静默失效（antdv 用 namePath 转换修复）【源码】。
- **D12**：formtype 无 discriminated union、行类型无泛型 → `attrs` 类型零收窄，TS 用户等于没有类型保障【源码】。
- **D13**：三渲染器 50–87% 镜像代码；antdv（8,654 行）是**第二个完整实现**而不是适配器 → 任何组件层 bug 的修复成本 ×3，且已经出现 D7/D11 这种"两端修了、一端没修"的真实漂移【源码】。
- **D15**：README 声称 EsForm 有 `confirm`/`reset` 事件，源码零 `defineEmits` 声明【源码】。

一般级：D16 `initTabHeight` 死 prop（三端都声明不读取）；D24 useDialog 无 z-index 管理，嵌套弹窗层级失控；D25 `registerRef` 依赖 Vue 内部 `vnode.ref.r`，版本敏感。

降级实现（4/16 formtype）：Autocomplete（三端实际是 `ElSelect` + filterable）、TreeSelect vue2（实为 cascader）、ColorPicker antdv（原生 `<input type=color>`）、Upload vue3/antdv（无默认触发）。

### 1.3 根因归纳

组件层缺陷几乎全部同源于一件事：**"配置契约是三份实现之间的君子协定"，没有机器可执行的等价性守卫**。守卫体系对文档/站点/AI 契约极其严密（157 步一致性链），但对三端运行时行为只有 84 条 Playwright 用例，且 vue3/antdv 的 EsCrudPage **零端到端 DOM 测试**。D1 能存活至今，正是因为没有任何一条守卫把"AI 生成的行按钮"渲染出来断言。

---

## 二、AI 原生能力：设计与缺陷

### 2.1 设计理念（真做到的部分）

- **唯一前门**：`generate_scene` 是被治理的单一入口（crud/table/form/dialog 四场景），19/13 双档收敛；四个旧工具（`generate_crud/table/form/dialog`）与场景路由器做 **296/296 字节等价**守卫【实跑绿】。"单发射器"不是营销词，是可执行断言。
- **权威 Zod 单源**：`StructuredCrudConfig`（1,078 行 schema）承载字段/规则/联动/RBAC/表格能力，`.describe()` 文本质量极高（500 字级的语义解释、非法组合枚举、READ-ONLY 标注）。
- **未知键治理**：跨 zod3/4 的 `_def` 遍历 + 嵌套层收集 + Levenshtein did-you-mean + field-path 错误（实测 `/fields/0/formtype` 拼错能给出 "did you mean formtype" 与合法枚举列表）。这是 LLM 配置生成最容易翻车的点，本项目正面解决了。
- **代码转义层单源**：`codegen-escape.ts` 处理 `</script>`、裸 CR、无引号表达式注入、`formatter`/`render` 的 esbuild 语法闸。同尺寸代码生成器里最完整的一份。
- **确定性生成**：全仓 `packages/**` 零 `Date.now/Math.random`；同输入两次编译字节相同【实跑】；产物是带 TS 类型的多行 SFC 而非 `h()` 拼装，可手改。
- **评估方法论**：few-shot 泄漏登记 + 机检下界、gold 自评（gold-vs-gold 全绿并抓出过真尺子缺陷）、dump→rescore 逐字段复算、ratchet 合成变异自测、notMeasured 与 model-failure 严格分离。显著高于行业均值。

### 2.2 缺陷清单（按级别）

阻断级：

- **AI-1**：发布状态自相矛盾 —— 产物 `last-accuracy.json` 写 `passed:false`，公开徽章却是 `brightgreen 95.6%`；徽章颜色只看 `gateRate` 不看 `guards.ok`，而决定 `passed:false` 的守卫明细**只打印到 stderr、不落盘** → 无法复现"为什么没通过"【产物+源码】。
- **AI-2**：公开 AI 中继（`infra/ai-relay`）唯一准入门是**可伪造的 Origin 头**；非浏览器客户端可任意伪造 → 对知道白名单域名者是免鉴权代理；限流在拿不到 IP 头时退化为全局共享桶 `'unknown'`，可被单人打满【源码，可利用性推断】。

严重级：

- **AI-3**：`generate_scene` 的 `intent` 是 `z.record(z.any())` → 协议层零表达力，字段级错误只能靠一次失败往返学习；full 档 `tools/list` 344.5 KB 贴着 345 KB 预算（余量 0.5 KB），任何 `.describe()` 加字即红 CI。
- **AI-4**：`generate_composition` 是第二个独立入口（独立发射器 1,261 行 + 独立契约 `composition@3`），不受"唯一前门"约束。
- **AI-5**：双校验器覆盖面不重合 —— Ajv 分支校验不了 AI 主产物 `StructuredCrudConfig`，schema 名拼错只得到 "Schema not found"。
- **AI-6**：「确定性」口径窄于宣传：出处块 `__esPlusSource.config` 原样保留输入键序 → 同语义配置换键序即换指纹，缓存/去重失效【实跑】。
- **AI-7**：K=3 收敛腿基本没被压测：30 例中 19 例零轮、11 例一轮、0 例两三轮；纠正文本是作者预知答案后手写的"脚本化纠正"。
- **AI-8**：重基线把棘轮地板设为**同一次观测值**（0.9557 / 0.9855）且 `RATCHET_TOL=0` → 零余量，任何噪声打红。
- **AI-9**：生产 system prompt 72.9 KB（≈18k token），48% 是与 schema `.describe()` 逐字重复的散文（两处真源）；29 条 few-shot **零反例**；MCP 侧 `crud-page` prompt 把 system 文本塞进 `role:"user"`。
- **AI-10**：可达性台账自相矛盾：`useDialogApi` 记 D 档"非 AI 生成目标"，但 `scene:'dialog'` 产物正是 `useDialog` composable → 21 个 demo 被误降档，A 档比例被低估约 19pp（真实 A 档应接近 47% 而非 28%）。
- **AI-11**：无通用 raw-code 注入槽：schema 表达不了且不属于 formatter/render/hasCustomRender 的需求只能整页手写；图表类场景完全不在 AI 目标面内。
- **AI-12**：16 处文档/注释与源码不一致（few-shot "22 条"实为 29、语料 188 实为 227、`generate_crud` 80.9 KB 实为 132.3 KB、CI 注释承诺无 key 退出 0 实际 `--require-key` 会红、默认 eval 模型 id `claude-opus-5` 不存在等）——集中在"数字与门禁"这一最不该漂移的类别。
- **AI-13**：展示案例真实构成：10 条案例里 origin=ai 只有 2 条，其中 1 条不可重放 → "AI 案例矩阵"若如此叙述则严重高估；好在 JSON 台账如实标注，可被独立核对。

### 2.3 根因归纳

AI 层的两个结构性取舍值得点名：

1. **intent 裸 record 是有意为之**（四场景键语义冲突），但代价是把全部约束退化为 handler 内文本错误 —— 正确解法是 per-scene discriminated schema（见 §5），项目已有 `SCENE_INTENT_SCHEMAS`，只差把它提到协议层。
2. **server 无修复环是架构红线**（"服务器内不得出现 LLM SDK"），它换来了无状态与可审计，代价是"生成→校验失败→反馈→重生成"完全依赖宿主编排。这是一个应显式写进 README 的边界，而不是缺陷本身。

---

## 三、三站点：设计理念、品牌宣传与真实能力

### 3.1 设计理念

三站对应三条技术栈主线：`es-plus-docs`（Vue3 + Element Plus，main.esplus-ai.com）、`es-pc`（Vue3 + AntDV，antdv.esplus-ai.com）、`es-eui`（Vue2 + EUI，esui.esplus-ai.com）。单源策略执行得很严格：`docs/theme/`（11 文件）、`docs/brand/slogan.json`、`docs/ai/ai-tools.json`、案例清单全部单源，`--check` 守卫保证三站一致【实跑绿】。品牌叙事主打"声明式 CRUD 配置 + AI 前门 + 跨端一致"。

### 3.2 品牌宣传与真实能力的对账

- README 数字未经守卫：**"200+ 行 → 30 行"**（实测 115→27 / 151→90）、**"136→81 行"**（产物是 151→90）——宣传口径比真实最好情形夸大约 3–7 倍【产物】。
- 徽章 `95.6% brightgreen` 与 `passed:false` 相反（见 AI-1）。
- 能力台账（feature-coverage.json）本身**诚实且被守卫约束**（声明了却不发射的能力会被降档，`vxeFirstClass` 被主动 B→C 认错），但由于 AI-10 的分档错误，A 档占比被系统性低估。
- 真实 A 档（前门一步可达）特性演示为 31/110（28%），修正误档后约 52/110（47%）——仍意味着一半以上特性演示不是 AI 一步可达，站点若统一用"AI 生成"口径叙述会造成预期落差。

### 3.3 开发者上手路径的断点（P1 级）

- `getting-started.md` 仍在教**已废弃**的 `es-plus-ui/resolver`（线上 main.esplus-ai.com 可复现）→ 新用户第一份复制粘贴代码即失败。
- **没有一个自包含可运行的 CRUD 示例**：所有整页示例依赖后端；mock 版本被埋在组件 demo 源码里。
- es-pc 的 `/quickstart` 路由是孤儿路由（导航无入口）；EsCrudPage 的引导在 es-pc/es-eui 快速开始流程中缺失。
- AI CRUD 演示页需要 API key（中继模式依赖未披露的部署变量）→ 无法开箱体验核心卖点。
- es-pc/es-eui 站内搜索只索引页面标题，不索引全文。
- 5 个 AI 证据页（gallery/composition/workflows/fragment-dashboard/native-vs-ai）在两个子站无导航入口；nav 覆盖守卫只跑主站 → 孤儿路由无守卫兜底。
- Playground 只在主站存在且不含 EsCrudPage。
- 约 9,700 行页面实现跨三站重复（无组件级抽取）。

### 3.4 根因归纳

站点层的单源纪律是好的，但**守卫覆盖不对齐**：theme/brand/ai-tools 有三站 parity 守卫，而 nav 覆盖、路由可达性、quickstart 内容新鲜度没有跨站守卫。于是出现了"品牌物料三站逐字一致、上手入口三站各自烂"的错配。

---

## 四、守卫与 CI 可信度（横切面）

- 111 个 `check-*.mjs`：33 个做真静态分析/执行，59 个是字符串存在性检查，18 个自引用（生成器同时是校验器），5 个"空集=通过"。
- 关键盲区：`check-nav-coverage` 仅主站；`check-bundle-budget`、`check-prerender` 只在合并后跑（PR 上不拦）；`check-rescore-parity` 仅夜间。
- 合规洗白通道：`check-design-tokens` / `check-render-plan` 的 `--update` 可直接覆写基线。
- Husky pre-commit 只检查 lockfile 暂存，无本地类型/lint/守卫。
- `check:consistency:legacy`（157 步链）从未作为命令执行；CI 跑的是 13 组 runner。
- 综合可信度评分 **7/10**：核心守卫（scene parity、unknown keys、escaping、rescore）是真的；字符串存在性守卫与"合并后才拦"的部署类检查是主要折扣项。

---

## 五、综合能力不足与缺陷（跨层结论）

1. **可信度赤字是第一缺陷**：徽章与产物相反（AI-1）、16 处文档漂移（AI-12）、README 行数夸大、P1 过期 resolver 入口。对一个下载量 300–570/月、尚处获客早期的项目，"第一次复制粘贴失败"的杀伤力远大于任何一个组件 bug。
2. **三端镜像结构放大一切组件缺陷**：D7/D11 已实证"修两端漏一端"；antdv 是第二实现而非适配器，导致组件层永远存在三条 truth。i18n（D9）与请求管线（D8）是同一病灶的两个溃疡。
3. **AI 能力面窄于叙事面**：非 CRUD 场景（图表、上传真实逻辑、权限判定）明确不在目标面；A 档真实占比修正后约 47%，而站点叙事倾向于全量"AI 生成"。
4. **协议表达力与体积的矛盾未解**：intent 裸 record + full 档 344.5 KB 贴预算 + composition 第二入口，三者共同构成"前门收敛"叙事的三处漏水。
5. **确定性/收敛等关键指标的定义强于实现**：键序敏感指纹（AI-6）、K=3 未压测（AI-7）、棘轮零余量（AI-8）。
6. **安全与合规短板**：中继 Origin 可伪造（AI-2）、z-index 失控（D24）、`setupState` 全暴露（D5）。
7. **测试金字塔倒置**：3,716 条单测（happy-dom）+ 84 条 Playwright，但最高价值的用户路径（vue3/antdv EsCrudPage、AI 生成→渲染闭环）零端到端覆盖；无覆盖率门禁，mcp-server 的陈旧 lcov 还引用已删除文件。

---

## 六、系统改进方案（按优先级，含验收口径）

### P0（本周内，可信度止血）

1. **修 D1**：统一操作列 prop 为单一常量（建议 `operate`，改 AI 契约侧），并新增守卫：从 `generate_scene` 产物渲染出 DOM 断言行按钮存在（最小 Playwright 用例即可）。验收：守卫进 CI，README 示例回归绿。
2. **修徽章矛盾（AI-1）**：badge 颜色计算改为 `passed ? green : orange`；`guards` 明细（含 fail 列表）写入 `last-accuracy.json`。验收：产物可独立复现 passed/false 的原因。
3. **修 P1 上手断链**：getting-started 换新 resolver 写法；补一个零依赖、内置 mock adapter 的自包含 CRUD 示例并作为 quickstart 的第一屏；es-pc 补 `/quickstart` 导航入口与 EsCrudPage 引导。验收：三站 nav 覆盖守卫扩展到全部站点（把 `check-nav-coverage` 从主站 only 改为全站）。
4. **中继止血（AI-2）**：CORS 判定之外加服务端签发的短期 token（demo 页加载时下发），限流桶缺 IP 头时直接 429 而非共享桶。验收：新增"伪造 Origin 直连"测试用例并断言 403。

### P1（1–2 个迭代，结构收敛）

5. **三端行为 parity 测试**：用同一份配置矩阵（含 16 formtype × 行按钮 × 分页选择缓存 × 数组路径校验）在 vue3/vue2/antdv 三端各跑一遍 Playwright 断言。这直接覆盖 D2/D4/D7/D11/D16 的复发面。验收：矩阵用例数 ≥ 40，进 PR 必跑。
6. **协议层收紧（AI-3/AI-4）**：`generate_scene` 的 intent 按 scene 收窄为 discriminated union（复用 `SCENE_INTENT_SCHEMAS`），`validate_config` 的 type 改 `z.enum`；`generate_composition` 并入 scene registry（`scene:'composition'`），消掉第二契约。验收：tools/list 里 intent 出现字段级 JSON Schema；composition 走同一 emit 入口。
7. **文档-源码漂移清零（AI-12）**：把 16 处数字全部改为从产物/快照**生成**（few-shot 条数、语料规模、工具体积、tier A 释义），新增 `check-doc-numbers` 守卫断言 README/架构文档里的数字与产物一致。验收：守卫绿且禁止 `--update` 洗白（`--update` 仅允许显式 `--bless` 交互确认）。
8. **指纹规范化（AI-6）**：生成器落盘前对 `__esPlusSource.config` 做键排序序列化。验收：键序反转 fuzz 用例断言指纹相等。
9. **eval 口径修正（AI-7/AI-8）**：收敛腿样本扩到 ≥ 60 且至少 15 例设计为"需要 ≥2 轮"的难例；棘轮地板改为观测值 −1.5pp 余量（或 `RATCHET_TOL=0.015`）；修正 `useDialogApi` 档位并重算 A 档占比（同时更新站点叙事）。验收：`last-accuracy.json` 的 convergence 分桶含 ≥2 轮样本；A 档数字在三站口径一致。

### P2（一个季度，结构性）

10. **antdv 适配器化（D13）**：以 vue3 包为基准实现，antdv 只保留映射层（组件名/事件名/locale 映射表），目标镜像代码从 50–87% 压到 <20%。验收：跨端 diff 守卫（类似 scene parity 的思路）断言共享层行占比。
11. **i18n 与请求管线单源（D8/D9）**：locale 全量走注入（默认 zh-CN，可覆盖），请求管线收敛到 shared 一份（修掉 `listData/tableData` 键名分裂），渲染器只做差异适配。验收：新增 `check-renderer-parity` 对关键运行时函数做三端符号级比对。
12. **TS 类型深化（D12）**：formtype 建 discriminated union + 行类型泛型（`EsTable<Row>`），`attrs` 按 formtype 收窄。验收：dts 体积与 vue-tsc 通过率不回退。
13. **站点去重（9,700 行 → 组件包）**：把三站重复页面实现抽成共享 docs 组件包，配合已有的 theme/brand 单源。验收：三站构建产物 diff 只剩路由与栈差异。
14. **prompt 瘦身与反例（AI-9）**：system prompt 里与 `.describe()` 重复的散文改为引用 schema 文本生成（单一真源），体积目标 ≤ 45 KB；补 3–5 条"错误输出→错误原因→正确输出"的反例 few-shot。验收：prompt 指纹守卫新增体积上限。

### 持续机制

- pre-commit 挂最小 lint+typecheck（当前只查 lockfile）；`check-bundle-budget` / `check-prerender` 移到 PR 阶段；`--update` 类守卫统一改 `--bless` 需人工确认。
- 脚手架 smoke 触发条件从"改 create-es-plus"扩展为"任一 @es-plus/* 发版即触发 latest 兼容矩阵"。
- 每次发版跑一次"漂移巡检"：文档数字、tier 档位、徽章 passed、孤儿路由四项各出一份机器可读 diff。

---

## 七、结论

按四个维度给出最终判据：

- **组件能力：7/10** —— 契约抽象与 formtype 覆盖完整，降级实现与三端漂移（D2/D7/D11/D13）是主要扣分项。
- **AI 原生：8/10（工程）/ 5/10（发布可信度）** —— 单发射器、转义层、未知键治理、评估方法论是同类项目中的上乘之作；徽章矛盾、意图 schema 零约束、收敛腿未压测、16 处文档漂移把"可信发布"拉到不及格线。
- **站点与叙事：6/10** —— 单源纪律好，但 P1 上手断链（过期 resolver、无自包含示例、孤儿路由、AI 页要 key）直接抵消品牌投入。
- **守卫体系：7/10** —— 核心守卫真，字符串存在性守卫与合并后检查是主要折扣。

核心判断：**这个项目的问题不是"能力不足"，而是"真值传递链断裂"**。它拥有一套能自证能力的机器（parity、parity、parity），却把最面向人的三个出口（README 徽章、上手文档、案例叙事）留在了守卫覆盖之外。按 P0→P2 执行，两周内可信度赤字可清零；一个季度内三端结构与协议层可收敛到"单一真源 + 全站守卫"的理想形态。
