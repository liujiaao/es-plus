# ES-Plus 组合能力设计审计与最佳落地方案

> 审计日期：2026-12-14 · 审计方式：四组只读深度审计（单组件面 / CRUD 一体化与组合契约 / AI 原生链路 / 三站示例与上手）＋ 源码实跑（`generateFromConfig`、`emitComposition` 纯函数实测）
> 基线：一致性链 183/183、definition95 95.81%（206/215）、71 changesets
> 结论一句话：**es-plus 的「组合能力」不缺，缺的是「面向人的组合层」——生成器/AI 侧已有一套确定性富契约（composition@3、ARTIFACT_RUNTIME、wires），手写侧却只有"穷组件"（无类型句柄、未声明事件、VNode 嗅探、50–125 行胶水）。用户面对的是"选边"，不是同一模型的两个视图。**

---

## 一、审计方法与证据

| 审计组 | 覆盖范围 | 关键产出 |
| --- | --- | --- |
| A 单组件面 | 三端 6 组件 + core（props/emits/slots/expose/context） | S-01…S-12、5 个组合 SDK 提案 |
| B CRUD 一体化 | EsCrudPage 装配 + scene/composition 契约 + 过渡成本 | C-01…C-13、P-01…P-05，含**实跑行数对比** |
| C AI 原生 | MCP 19 工具、发射器、信封、出处、评测腿 | A-01…A-14、5 个协议提案 |
| D 文档示例 | 三站 324 个示例 SFC + 文档 + e2e | D-01…D-16、量化分布与配方提案 |

**实跑证据**：同一份 3 字段 CRUD 配置——`mode:'schema'` 产出 2 文件（228+65 行）；`mode:'sfc'` 1 文件 179 行；`emitComposition`（table+form+dialog）4 文件 248 行且**不生成任何 HTTP**。三端组件体量：vue3 734 / vue2 805 / antdv 736 行，派生逻辑逐行复制。

---

## 二、能力全景：三层组合模型（现状）

```
┌─────────────────────────────────────────────────────────────────────┐
│ L3  AI 组合（MCP generate_composition, composition@3）              │
│     nodes: table|form|dialog  · wires（静态） · behavior 两档       │
│     产物：每个节点 SFC + 一个 Page.vue（仅代码生成，无运行时组件）   │
├─────────────────────────────────────────────────────────────────────┤
│ L2  整页配置（EsCrudPage + CrudPageSchema）                          │
│     9 个现行键 + 4 个 deprecated 键；16 条隐式派生魔法；无页面级插槽 │
│     能力上限 = EsTable 能力上限；无 tabs/页面壳/批量条/受控模式      │
├─────────────────────────────────────────────────────────────────────┤
│ L1  单组件自由组合（EsTable / EsForm / EsDialog / useDialog）        │
│     手写 50–125 行胶水；跨组件靠 VNode 嗅探 + 隐式 inject；三端漂移  │
└─────────────────────────────────────────────────────────────────────┘
            三层之间：单向、无共享 IR、无 handoff、无反向通道
```

**关键事实（源码级）**：

| 事实 | 证据 |
| --- | --- |
| 组合契约只服务生成域 | `packages/shared/src/scene/composition.ts:296`/`:1213` 是纯函数 codegen；无运行时组合组件（全仓无 `ComposedPage` 运行时实现） |
| 组件的富契约只给生成器用 | form 片段会发 `query/submit/reset`、table 暴露 `refresh/reload`、dialog `open(title,row,onSuccess)`（`packages/shared/src/fragment-generator.ts:237-265,732,938-984`）；手写组件侧无对应事件/句柄 |
| 手写组合靠插槽 VNode 嗅探 | table 在 computed 内扫默认插槽、按 `type.name==='EsForm'` 匹配、读 `vnode.ctx.refs` 并在 computed 里做副作用（`packages/vue3/src/components/es-table/src/component.vue:423-435`） |
| 独立 EsForm 的查询/重置按钮是死按钮 | 校验被注释掉（`es-form.vue:599`）；`triggerEvent` 只有嵌在 es-table 里才有消费者（`fragment-generator.ts:231-233` 自述） |
| 表格选择事件未声明 | vue3 `es-table` emits 无 `selection-change`（`:225-240`），靠 `$attrs` 兜底；文档却承诺它（`es-plus-docs/dist/md/components/es-table.md:161`） |
| 组合契约边界（v3） | `crud` 不可组合（`composition.ts:339-343`）、form ≤1（`:396-400`）、节点仅 table/form/dialog、wires 静态且 `when` 只认 `rowAction`、`$row.x` 单层映射 |
| 三站示例分布 | 324 个示例：**81 个真组合**（25%）、30 个整页 CRUD、213 个单组件；树表参与组合 = **0** |
| 文档里最核心的示例不可执行 | `why-es-plus.md:485-500` 的 `CrudPageSchema` **没有任何一个键真实存在**（无 `api/fields/queryField/tableColumn/dialog`，`actions:'create'` 枚举非法），且 4 处同步扩散、无守卫 |

---

## 三、量化基线

| 指标 | 数值 | 出处 |
| --- | --- | --- |
| 真组合示例 / 全部示例 | 81 / 324（25%） | D 组脚本统计 |
| 典型组合页手写胶水 | **50–125 行/页**（查询+表格+弹窗 ≈123 行） | `advanced/FormTableDialog.vue` 等 7 例实测 |
| 组合相关 API 表规模 | 394 行；EsCrudPage 9+4 键；derived 魔法 16 条 | component-doc / advanced-doc |
| 三端可观测漂移点 | ≥8 类（selection-change、v-model、empty/expand/title 槽、dialog expose/默认值、appendToBody…） | S-01/02/06/07/12 |
| 三套 IR 无双向映射 | 3 套（StructuredCrudConfig / CrudPageSchema / CompositionPlan）+ 0 条反向通道 | C-01/§3.3 |
| 主站↔es-pc 示例近重复 | 103 同名对，79 对相似度 ≥0.90 | D-07 |
| 树表↔表单/弹窗组合 | 0 例 | D-05 |
| 组合页 AI 评测覆盖 | **0**（`generate_composition` 在 eval 语料中零出现） | A-08 |

---

## 四、根因：六个结构性缺陷（而非零散 bug）

| # | 根因 | 表现 | 严重度 |
| --- | --- | --- | --- |
| R1 | **三套 IR，无双向映射**：`StructuredCrudConfig`（生成器输入）↔ `CrudPageSchema`（运行时）↔ `CompositionPlan`（组合层），`mode` 只是投影开关 | 改一个需求要换一种 IR；新键要落 4 处；用户无法回答"我的配置运行时变成什么" | 高 |
| R2 | **组合契约只存在于生成域**：composition@3 是 codegen 契约，手写页无对应运行时契约 | 手写组合 = 重写生成器（50–125 行胶水）；漏 `onSuccess`/漏 validate/刷新回第 1 页 | 高 |
| R3 | **生成物无所有权与增量**：无区域标记、无 eject、无 patch、无生成器版本；重生成 = 整体覆盖 | "AI 改一列"必须整页重放；人改的代码被静默覆盖；长期项目二选一 | 高 |
| R4 | **组件公开面不齐**：事件未声明/无类型、`v-model` 语义不一、slot 缺失、dialog expose 无类型、三端行为可观测不一致 | 手写组合的每个动作都要"猜 + 试"；TS 用户拿不到类型保护 | 高 |
| R5 | **文档没有面向人的组合层**：无 recipes、首跑路径不含 one-stop、示例与站点 mock 耦合、三站近重复、核心示例代码是假的 | 上手难、复制不可运行、维护 ×2、信任受损 | P0（最致命一条） |
| R6 | **AI 生成面停在"单页/片段"**：自由组合页、自定义业务逻辑不可表达；无增量、无成本预算、无组合 eval 腿 | 复杂业务 = "AI 生成一次、人手接管一生"；配置化与手写组合互斥 | 高 |

---

## 五、缺陷总表（按主题合并四组编号，保留可追溯编号）

### 5.1 组合机制（手写侧）

| 编号 | 缺陷 | 证据 | 影响 |
| --- | --- | --- | --- |
| X-01 | 跨组件协作没有公开 SDK：插槽 VNode 嗅探 + `provide` 摊开 setupState；包一层 div 即静默失效 | `es-table/src/component.vue:423-435,1263-1283`；`es-form.vue:304-315` | 组合正确性依赖模板位置与写法；不可测试/不可静态检查（S-03） |
| X-02 | 表单无提交语义/零事件；`validate` 在按钮回调里被注释 | `es-form.vue:599`；`component-doc.data.ts:221` | 最容易漏的校验没有默认保障；每个页面重写（S-05） |
| X-03 | 表格选择不成契约：事件未声明、载荷仅当前页、时序靠 tick、清空不派发 | `es-table/src/component.vue:225-240,749-755`；示例双 `nextTick` | 跨页选择退化为"拿 ref 读 + 等 tick"（S-01） |
| X-04 | `v-model` 三端不一致；表单"v-model"名不副实 | vue3 `:226` vs vue2 无（`:382-392`）；EsForm 无 `update:model` | 三端通用代码行为不同；`v-model` 静默空表单（S-02） |
| X-05 | expose/类型不齐（dialog 无类型、EsTableInstance 缺 5+ 方法） | `es-dialog` d.ts `{}`；`types/index.d.ts:563-590` | TS 无保护，重构无网（S-06） |
| X-06 | slot 覆盖不全且三端不一致（empty/expand/title/表单 0 槽） | S-07 证据表 | 想覆盖 UI 只能 fork 或 render 函数（S-07） |
| X-07 | 受控/非受控混用：表格数据源 5 种互斥模式、分页 prop 既读又改 | `es-table:302-305,485-508,861-869` | "谁是数据真相"不确定（S-08） |
| X-08 | 异步数据源无统一抽象：请求参数三处叠拼、错误三通道、示例三件套重复 | `core/src/request.ts:392-412`；7 个示例 | 接后端必写适配；换接口容易漏改（S-09） |
| X-09 | 多实例/单例冲突：`useDialog` 默认单例、z-index 与全局配置进程级单例、locale 传快照 | `use-dialog.ts:342-408`；`z-index.ts:37-56`；`component.vue:301` | 并发弹窗互相顶掉；微前端串台（S-10） |
| X-10 | 事件命名/载荷不统一（`change-table-sort`、`closed(false)`、`open` 无载荷） | S-11 证据 | 组合代码要背两套命名（S-11） |

### 5.2 整页一体化

| 编号 | 缺陷 | 影响 |
| --- | --- | --- |
| X-11 | 写请求语义由 key/标题**约定**推导，不可声明（`add`→POST 其余→PUT；sfc 按标题） | 自定义动作静默 PUT 到错接口；改 i18n 标题可翻转 HTTP 方法（C-02） |
| X-12 | 三条重叠、开关不对称的隐式派生链（工具栏/操作列/queryBtns/actions） | 无法静态看出最终按钮集合；改一处连带改三处（C-03） |
| X-13 | dialog 与表单状态强耦合：`onOpen` 拿不到 formData、无 initialValues、失败被空 catch 吞、无 submitting | 详情/异步回填只能 render 逃逸；连点/无反馈是现成 bug 面（C-04） |
| X-14 | 无页面级插槽/受控模式/布局层；文档说"无插槽"但代码把 `$slots` 全部下沉给表格 | 批量条/统计卡/页头/嵌套子页只能 fork（C-05） |
| X-15 | 能力天花板（12 类业务不可表达）：主从、提交前后置、局部刷新、批量事务、行内编辑+外部同步、复杂查询面板、页面壳… | 复杂业务只能放弃 config（§2 表） |
| X-16 | `crud` 在组合模型里是死胡同；`ARTIFACT_RUNTIME['crud-page']` 为空契约 vs 实际 expose 7/emit 13 | "CRUD 页旁边加一个明细表"最自然增量路径被堵死（C-06） |
| X-17 | 无 eject/预演/保留区；`mode:'sfc'` 只是更弱的发射器 | 逃逸即脱离生成闭环；下一轮覆盖手改（C-07） |
| X-18 | 错误/空/加载态无统一组合；命令式弹窗在错误边界之外 | 业务代码抛错崩整页；列表失败在页面级不可见（C-09） |
| X-19 | `dialogs:{}` 三处语义不一致（文档/生成器/运行时） | 手写 schema 静默变只读/死按钮（C-10） |
| X-20 | 三端复制 + 生成器第四份镜像，仅文本级正则守卫 | 新增派生面改 4 处 + 1 正则（C-11） |

### 5.3 AI / 确定性产物

| 编号 | 缺陷 | 影响 |
| --- | --- | --- |
| X-21 | 无法生成自由组合页（无 custom/slot/component 节点、无 layout） | 复杂页面外壳必须手写，手写后派生接线全失效（A-01） |
| X-22 | 无法表达自定义业务逻辑/任意跨组件联动（封闭通道、`when` 只认 rowAction） | 审批流/条件刷新/跨页联动只能 TODO 注释（A-02） |
| X-23 | 无增量编辑/局部重生成（只有整页重放；diff 只读） | 改一列 = 重生成整页；多人协作不可能共存（A-03） |
| X-24 | 无 handoff/eject 状态机；生成物无 managed/host 分区标记 | 人工接管无边界；重生成静默覆盖（A-04/A-05） |
| X-25 | 指纹非内容寻址、无生成器版本、无逐文件/区域 hash；高级入口无信封 | 无法判断"是不是当前生成器产出"；patch/缓存无载体（A-07/A-12） |
| X-26 | 组合页与复杂场景**零评测覆盖** | 最需要模型判断的入口没有准确率口径（A-08） |
| X-27 | prompt 无预算（30 条 few-shot 每轮全量）、无成本/延迟观测 | 复杂需求上下文/成本不可控；95% 门槛只看质量不看代价（A-09/A-10） |
| X-28 | 失败全有或全无；身份只靠 prop/id（rename 不可区分） | 无断点续跑；diff 无法表达"改名"（A-13/A-14） |
| X-29 | 文档/资源/运行时契约残余漂移（组合页路径、`formLayout.layout` 嵌套键、AI-only 键） | 宿主 LLM 被教了不存在的路径/键（A-11） |

### 5.4 文档与上手

| 编号 | 缺陷 | 影响 |
| --- | --- | --- |
| X-30 | **核心示例代码不可用**：`why-es-plus` 假 schema（4 处扩散）；首个 CRUD 示例用 deprecated 契约 | 头号卖点示例复制即错；新用户被带进 deprecated 路径（D-01/D-02） |
| X-31 | 主站 `<EsDialog>` 无组件页，组件总览卡片点进去是空壳 | 6 个组件 1 个打不开（D-03） |
| X-32 | 无 recipes 页、组合内容碎片化、三站命名/位置不一致 | 发现"组合怎么写"要跳 5+ 页（D-04） |
| X-33 | 组合示例偏两两拼接；树表组合 0 例；链式传导与高横切叠加稀缺 | 真实复杂度无参考（D-05） |
| X-34 | 组合示例与站点 mock 耦合（11/25 主站），复制不可运行 | 用户复制第一行就断（D-06） |
| X-35 | 主站↔pc 103 同名对/79 对 ≥0.90，组合示例维护 ×2 | 修一端漏一端（D-07） |
| X-36 | 无 DevTools/debug 开关/错误码；324 示例仅 ~5 页 e2e 触达 | 组合页排障靠试错；示例坏了 CI 仍绿（D-11/D-16） |
| X-37 | 概念面大无分层（394 行 API 表、9+4 键、8+ 文档页），无"最小可用子集" | 心智负担高（D-12） |
| X-38 | 同一能力多写法无对照（多步骤表单/行内编辑 3–4 种）；无失败模式/反例 | 选择过载；坑只能 FAQ 里捞（D-13/D-14） |
| X-39 | 文档数字漂移（MCP 工具数 19/18/12 不一致）、英文 25% 且章节漂移、es-pc 指南层最薄 | 升级不可信；跨站体验到顶（D-08/D-09/D-10） |

---

## 六、最佳落地方案：三层推进（先止血 → 统一模型 → 长期资产）

> 原则：**不推翻现有确定性内核**（发射器、校验、降级、守卫都是资产）；所有改动是**协议层加法**，每一项都能独立验收、独立回滚。

### 6.1 阶段 P0：止血与地基（2 周，不引入新架构）

> **进度（2026-12-14）**：**P0-1 已完成** —— `why-es-plus` 假 schema 修正、入门 CRUD 示例迁新契约、
> 主站补 `<EsDialog>` 组件页 + 新增声明式示例 `dialog/14-declarative`、新增
> `check:prose-schema` / `check:crud-demo-contract`（链 183 → **185 步**）、强化 component-catalog
> 的 docsData slug 校验。验证：一致性链 **185/185**、Playwright **21/21**、es-pc 构建通过。
>
> **P0-2a 已完成（同日）** —— 实例类型对齐真实 expose（`EsTableInstance` 22 项 / `EsFormInstance` 8 项，
> core + vue3 + antdv 一致）、`EsDialog` 改 `defineExpose`（d.ts 有 `close/closed/toggleFullscreen/doClose`）、
> vue3 `selection-change` 由 forwarded 改为**显式 emit**（先更新内部选区再派发；`onSelectionChange` 从
> el-table/vxe 透传管道剔除防双触发；契约 `renderer-contract` 与 `check-site-api-drift` 同步）。
> 验证：vue3 单测 **755/755**、真实浏览器 e2e **7/7**、`check:exports`/`check:parity`/`check:api` 全绿、
> 一致性链 **185/185**。
>
> **P0-2b-1 已完成（同日）** —— `EsTable` 新增 `update:selection`（归一化选中行键数组）：三端显式 emit，
> 与 `selection-change` 同源同时序（先更新内部选区再 emit）；`rowkey` 归一化、未配则回落行对象；
> 契约 `expected`、三站 Events 表、llms 生成物同步。**未做受控回填**（`selection` prop）——当前是
> `@update:selection` 单向同步通道，避免半受控假象。
> 验证：vue3 单测 67/67（es-table spec）、antdv 81/81、vue2 40/40、e2e **7/7**、一致性链 **185/185**。
>
> **P0-2b-2 已完成（同日）** —— `EsForm` 提交管道：`configBtn key='submit'` 启用内建校验 →
> 通过发 `submit({model})`、失败只发 `invalid({errors})`；进行中防重入 + 按钮自动 loading/disabled；
> 普通按钮与 query/rest 行为不变。三站 API 表补齐、`EMIT_CONTRACT['es-form']` 更新、新示例
> `form/24-submit`（docsData + feature-coverage + llms）。
> 验证：vue3 33/33、antdv 25/25、vue2 30/30；**真实浏览器 e2e 12/12**（三端 form-behavior 含 submit 用例）；
> 文档站浏览器验收 **9/9**（新示例空必填→invalid + 错误文案，填好→submit 含 model）；一致性链 **185/185**。
>
> **P0-2b-3 已完成（2026-12-15）** —— slot 矩阵补齐：`EsTable` `empty` 槽（vlue3/vue2 的 el-table、antdv 的 a-table
> 默认分支原先硬编码空态；vxe / 虚拟引擎本就经 parent-slots 消费 → 现三引擎语义一致）、`EsDialog` `title` 槽
> （antdv 已有，vue3/vue2 补齐；`renderHeader` 仍优先）；docsData Slots 表、声明式弹窗示例（标题随表单联动）、
> llms 生成物同步。
> 验证：vue3 **94/94**、antdv **20/20**、vue2 **57/57**（含既有 dialog/table 回归）；**真实浏览器 e2e 29/29**
> （vue3 8 + antdv 13 + vue2 8；含 empty/title 槽用例）；文档站浏览器 **5/5**；一致性链 **185/185**。
>
> **P0-3a 已完成（2026-12-15）** —— `useComposition` 运行时组合 SDK 底座：把 `ARTIFACT_RUNTIME` 与
> 组合接线校验/派生下移到 `@es-plus/core`（`artifact-runtime.ts` / `composition-wiring.ts`），
> `planComposition` 与运行时共用 `deriveCompositionWiring`（错误文案逐字一致）；`composition-runtime.ts`
> 实现纯函数 `useComposition`（显式/派生 wires、字符串简写、`when.key`、to.model、多表 expose、ui-only、
> composable 弹窗、setup 期拒绝分支），三端再导出；shared 改用 core 单源（公开 import 路径不变）。
> 验证：core 单测 **15/15**、shared parity **17/17**（6 组组合 wires/faces 逐字相同 + 11 组错误文案各字相同）、
> 既有 shared 53/53 与 `check:composition-contract`（44 组/18 拒绝）全绿；一致性链 **185/185**。
>
> **P0-3b 已完成（2026-12-15）** —— `emitComposition` 的 **vue3 / antdv `Page.vue` 改由 `useComposition` 驱动**：
> 页面只 import 组件/声明 refs/`defineEmits`/`defineExpose`，并把节点描述符（artifact/ref/open/role/
> rowActions/title）与**分析后的完整 wires（JSON）**内嵌交给运行时；`@row-action`/`@query`/`@submit`/
> `@reset` 绑到 `page.*`。vue2 保留 Options API 内联页。`check-composition-contract` 改为解析内嵌 wires
> 并断言与结果逐字相等 + 运行时页形态（导入/节点表/emit/expose/标题/ref）；`scene-composition.spec` 14 处旧
> 内联断言、MCP to.model 断言、vue3 vitest `@es-plus/vue3 → src` 别名同步。
> 验证：**vue3 组合页运行时 spec 6/6**（新运行时页上重跑全部接线行为）；shared **53/53**、parity **17/17**、
> MCP 4 spec **39/39**；`check:composition-contract` **44 组/18 拒绝**全绿；一致性链 **185/185**。
>
> **P0-3c 已完成（2026-12-15）** —— `useComposition` 功能示例与文档。**先核对源码后调整了验收口径**：
> 原验收点名 `FormTableDialog.vue` / `RowApproval.vue` 示例替换，但这两个（docs、es-pc、es-eui）是
> **原生组件示例**（直接 `<es-form>/<es-table>/<useDialog>`）：`EsForm` 不派发 `query/reset`、`EsTable`
> 不派发 `row-action`、弹窗成功是 `open(title,row,onSuccess)` 回调 —— 不是 `ARTIFACT_RUNTIME` 的片段节点，
> 无法直接用 `useComposition` 接线；改成片段会丢掉它们「原生组件怎么用」的教学目的。故改为：
> 新增**手写片段 + `useComposition`** 专属示例 `advanced/26-use-composition`（`UseComposition.vue` +
> `composition-demo/` 下三个手写片段：FilterForm / UsersTable / EditDialog），演示零 wires 派生
> （query/reset→reload、row-action#edit→open、submit→save、onSuccess→refresh）；`usage.md` 新增
> 「组合页：useComposition」章节；**验收口径**：组合页（生成页与手写示例）跨组件 `ref.value?.` = 0
> （片段内部对自身表单实例的 `formRef.value?.validate()` 属于片段内聚，保留）。
> 验证：文档站浏览器 **9/9**（查询过滤 4→2 行、重置回 4 行、行编辑开窗带出当前行、保存后自动 refresh 显示
> 新姓名、页面事件 save 到达宿主；无本站失败/JS 错；截图 `.tmp-p03c/shots/use-composition.png`）；
> `check:feature-coverage` / `demo-residue` / `example-inline-style` / `token-references` /
> `component-catalog` / `cases-links` / `code-block` / `code-fence` / `raw-sources` / `doc-numbers` /
> `site-claims` / `reader-api` / `doc-drift` / `llms` / `sitemap` 全绿；一致性链 **185/185**。
>
> **P0（P0-1 / P0-2a / P0-2b-1/2/3 / P0-3a/b/c）全部完成。** 下一阶段：**P1**（单一 `CrudPageIR` + 双向投影、
> 声明式 `RequestSpec` + `defineCrudService`、`handoff@1`、`composition@4`）→ **P2**（patch@1、artifact@3、
> host-protocol@1、recipes/双路线/三站单源/DevTools）。
>
> **P1-1a 已完成（2026-12-15）** —— 单一 `CrudPageIR`（合同 `es-plus.crud@4`）+ 与 `CrudPageSchema` 双向投影落在
> `@es-plus/core`（`crud-ir.ts`）：`validateCrudIR`（未知键 / 非 JSON 值 / 非法 HTTP 方法 / 悬空 `dialogKey` /
> 弹窗按钮 `action` 非 confirm/cancel / 全局 `inForm` 与弹窗自有 `fields` 混用等**入口即抛错**）、
> `toCrudPageSchema(ir)`（与生成器 `buildFormItem`/`buildTableColumn`/schema 弹窗装配同一套规则：默认栅格 6/8/24、
> `attrs.clearable:true`、`required` 自动规则、`dataOptions` 列投影、`tableOptions`/`pagination` 默认值；返回
> `{ schema, host, losses }`，写请求放 `host` 不塞进渲染 schema）、`fromCrudPageSchema(schema, { host? })`
> （规范形 JSON 子集无损往返；`render`/`formatter`/`click`/`onConfirm`/旧版键/`__esPlusSource`/无 host 的
> `data.write` 逐条记 loss；缺 `apiParams.url` 返回 `ir:null`）、`resolveCrudRequest`（`:param` 从 row→form 解析、
> `body:'form'|'row'|映射`、取不到直接抛错）。
> 规范形：默认值省略；字段顺序 = 查询面 → 仅表格 → 仅弹窗；弹窗字段一致且与查询面兼容则提升为全局 `inForm`。
> 验证：core 新增 **48/48**（校验 18 例、to 映射、规范形往返/二次往返/显式默认规范化/per-dialog/仅弹窗/表格-only/
> 隐藏操作列/最小页、损失账本、请求解析）；core 全量 **744/744**；`check:exports`/`check:api`/`check:typecheck-leg`/
> `check:contract`/`contract:check`/`check:readme` 绿；一致性链 **185/185**。
> **P1-1b（待执行）**：`<es-crud-page :ir>` 运行时（三端与 `:schema` 共用渲染路径 + host 写请求执行 + `onSuccess`）、
> **P1-1b 已完成（2026-12-15）** —— `<es-crud-page :ir>` 运行时（vue3/antdv/vue2）：`schema` 与 `ir` 二选一；
> IR 经 `bindCrudIrSchema`（core）投影成与 `:schema` **同一份** `CrudPageSchema` 走同一渲染路径，并把
> `data.write` 挂回既有扩展点（弹窗 `onConfirm` / 按钮 `click`）。写请求自动执行：弹窗确认 → `data.write[弹窗 key]`
> （`body:'form'`，成功后 close、失败保持打开并提示）；无 `dialogKey` 的行/工具栏/表格按钮 → `data.write[key]`
> （`body:'row'|'form'`）；`onSuccess` 缺省 `refresh`、`reload` 回第 1 页、`patch-row` 就地合并、`none` 不动表。
> 新增 core：`runCrudIrWrite` / `bindCrudIrSchema`；既有扩展点：工具栏/表格按钮复用 `BtnConfig.click`
> （es-crud-page 首启，第二参传 CRUD 上下文）、`RowBtnContext.reload`、`DialogActionContext.reload`（三端 types 与实现同步）；`CrudRowButtonSpec.hidden` 收紧为布尔（operate 列只认
> boolean/function）；`to` 新增「弹窗有确认按钮但无 `data.write[key]`」loss；`CrudPageProps`/文档/`crud-page.md`/
> component-doc/es-eui/es-pc/MCP `get-component-api` 同步 `:ir`；`check:threeway` 轴⑤ 静态锁适配 `activeSchema`
> 统一入口。
> 验证：core `crud-ir.spec` **66/66**（+`runCrudIrWrite` 9 / `bindCrudIrSchema` 7）；**三端 IR 运行时真实挂载**：
> vue3 **6/6**（列表/新增 POST/编辑 PUT/删除 DELETE+confirm/工具栏写按钮/写失败保持弹窗，真实 EsCrudPage+EsTable+
> EsForm+useDialog + 内存后端）、antdv **2/2**、vue2 **3/3**；既有 CRUD 测试无回归（vue3 82/82、antdv 51/51、vue2 9/9）；
> 三端构建通过；`check:threeway`/`site-api-drift`/`component-api`/`doc-drift`/`reader-api`/`exports`/`api`/`parity`/
> `option-shape`/`surface-budget`/`tool-surface`/`llms`/`sitemap` 全绿；一致性链 **185/185**。
> **P1-1c 已完成（2026-12-15）** —— IR × 两个投影对账 + `:ir` 与生成物 e2e 等价 + 生成器 IR 出口：
> `generateFromConfig(mode:'schema')` 附带 `ir`/`irLosses`（IR 由同一次生成的 `pageSchema` 读回，写请求按 wrapper
> 约定构造）；新增 `crudIrFromConfig`/`buildCrudHostFromConfig`/`crudIrFromSchema`；`fromCrudPageSchema` 对派生
> `labelKey` 记 normalized loss（i18n 不静默丢）。**e2e 暴露并修复的两个生成物缺陷**：① wrapper 的 edit 写请求
> 用 `data[rowkey]`，弹窗表单不含 rowkey 时会 `PUT /api/x/undefined` → 监听 `@dialog-open` 捕获行做回落；
> ② 组件 legacy 确认分支在宿主监听 `btn-click`/`dialog-confirm` 时仍自行 refresh → wrapper 写后刷两次列表
> （请求次数与 `:ir` 不一致）→ 有宿主监听时不再自动 refresh。`check:render-plan` 新增 `IR_ROUTES` 路由表
> （键集与顶层配置键一致、漏登记即红；非 meta 键在 ir/loss/warning 有证据、ir 路由 token 同时在生成 schema 里；
> 反向验证：移除 `mergeConfig` 路由 → 红 → 还原 → 绿）。新增 `ir-vs-schema-parity.spec.ts`：同一后端跑
> 查询→新增→编辑→删除，列/按钮/弹窗标题、写请求逐条、列表次数轨迹 `[1,2,3,4,5]`、最终数据逐项一致。 另：`check:generated-typecheck` 抓到 vue2 wrapper
> 模板取不到 `handleDialogOpen` 与 TS `dialogRows` 索引问题，已补暴露与 `Record<string, any>`（12 份产物类型探针全绿）。
> 验证：core **66/66**、shared 新增 **9/9** 且全量 **1070/1070**（根 cwd）、vue3 **767/767**、antdv **802/802**、
> vue2 **470/470**、MCP **444/444**（`page-actions` rowkey 断言随兜底形态更新）；三端构建；一致性链 **185/185**。
> **P1-2a 已完成（2026-12-15）** —— `defineCrudService`（接后端三件套 + 错误三通道收敛）：`transport`
> 只收规范化请求 `{url, method, query?, data?}`（core 表的 `{formParams,pageIndex,pageSize}` 与 wrapper 的
> `{params:{...}}` 两种形状都归并进 query → 业务零 `formParams` 手工拼装）；同源返回 `httpRequest` /
> `apiParams` / `configTableOut` / `tableOptions` / `endpoints` / `urlOf` / `requestSpec`（可直接作
> `CrudPageIR.data`）；三类失败（transport 抛错 / HTTP status / 业务码非 0）归一为 `CrudServiceError` →
> `onError` 一次 → 仍 reject（继续走表格既有 `requestError` + `request-error` + Promise 拒绝链，不另造通道）。
> 验证：core 新增 **16/16**；vue3 真实页面集成 **2/2**（三件套路径：transport 请求只含四键、无 formParams 透传；
> `:ir` + `service.requestSpec` 新增/编辑/删除全走 transport 并自动 refresh）；`usage.md`/`crud-page.md` 新增
> 「接后端：defineCrudService」章节（零 formParams 示例）。
> **P1-2b 已完成（2026-12-15）** —— `actionsDetail` 进 `StructuredCrudConfig`（`request: RequestSpec` +
> 预留 `visibleWhen/confirm/permissionValue`，Zod 校验 method/body 映射/onSuccess）；新增 `planActionRequests`
> 解析器（显式 request 优先；无 actionsDetail 旧约定静默保留；已声明缺 key 回退 + deprecated 告警；自定义 approve
> 进 entries/customKeys；预留字段逐条告警）；`buildCrudHostFromConfig` 改用该解析器 → **IR `data.write` 同源**
> （含 approve 与显式覆盖；旧 `dialogFormItems` 的 add/edit/delete 也进写面）；render-plan/IR_ROUTES 登记
> `actionsDetail` + `--bless`（顺带修复 `check:render-plan` 不剔除 bless 元数据导致 bless 后误红的守卫缺陷）；
> MCP tools-list 快照刷新（`actionsDetail` 随 configShape 暴露）、surface budget 348→349（实测 348.1，理由入注释）；`actionsDetail`
> 登记 `FRONT_DOOR_UNREACHABLE`（前门 surfaces 不暴露的生成期键，缺口清单写明原因）、ai-capability-matrix 重生成、
> README 中/英 full tools/list 344.7→348.1 KB；
> `crud-page.md` 新增 actionsDetail 小节。验证：shared **1080/1080**（含 action-requests 10 例）、MCP 444/444、
> 一致性链 **185/185**。**生成 wrapper / SFC 显式请求表接线 = P1-2c（下一批）**：替换 `key==='add'?POST:PUT` 与
> `title==='新增'?POST:PUT`、approve 三处一致生成、i18n 不变性测试、onSuccess 接线。
> **P1-2c 已完成（2026-12-15）** —— 生成物显式请求表：schema 新/旧 wrapper 与 SFC 统一生成 `ACTION_REQUESTS` +
> 通用 `runAction`，**删除** `key === 'add' ? 'POST' : 'PUT'` 与 SFC `title === '新增' ? 'POST' : 'PUT'` 约定
> （SFC 以 `DIALOG_ACTION_KEYS` 把标题映射到 key）；`approve` 自定义动作在 wrapper（`btn-click`）/ SFC
> （暴露 `handleAction`）/ IR（`data.write` + 按钮 click）三处一致；`onSuccess` refresh/reload/patch-row/none
> 与 `:ir` 同语义；i18n 开/关请求表逐字节相同。e2e：`actions-detail-parity.spec.ts`（审批→编辑→新增→删除 none，
> wrapper vs `:ir` 写请求逐条、列表轨迹 `[1,2,3,4,4]`、最终数据/页面文本相等）。验证：shared **1089/1089**；
> vue3 全量；antdv/vue2/MCP 全量；generated-typecheck 12 产物；一致性链 **185/185**。
> **P1-3a 已完成（2026-12-15）** —— `handoff@1` 核心：新增 `packages/shared/src/handoff.ts`（`HANDOFF_CONTRACT='es-plus.handoff@1'`、
> `HandoffError` + `code`、`applyHandoff`、`claimRegion`、`ejectPage`、`inspectHandoff`、`extractHostRegions`、
> `regionFreeCode`、`insertHostRegion`、`read/writeHandoffMeta`、`handoffHash`）；`generateFromConfig(config, { handoff })`
> 可选第二参：`true` 注入 `toolbar` host 区（HTML 注释对，插在 `<es-crud-page>` 开标签后 / SFC `<template>` 后）+
> 页面内 `// __esPlusHandoff: {…}` 元数据；`{ base }` 重生成：校验 base 各文件 managed 区（手改 → `region-modified`；
> eject → `ejected`；claim 的 managed 区 → `region-claimed`）、**逐字节保留** base 的 host 区正文、无编辑且配置未变 →
> 与当前产物**逐字节相同**、配置变更也能带宿主区重生成。不传 handoff 时产物与历史逐字节相同；`ArtifactFile.regions`
> 预留（不参与旧 fingerprint）。验证：`handoff.spec.ts` **13/13**（注入/无编辑等价/host 编辑保留/schema 与页面
> managed 手改拒绝/eject/claim host·managed/缺元数据·缺文件/无 handoff 零变化/regions 不扰动指纹）；shared 全量见下；
> `crud-page.md` 新增「托管分区：handoff@1」小节。
> **P1-3b 已完成（2026-12-15）** —— MCP 接线：`emitCrudScene`/`emitSceneArtifact` 接 `handoff` 选项
> （`handoff:true` 注入 host 区与元数据；`{ base }` 重生成保留宿主区；`HandoffError` → `isError` 文本含错误码，
> 不产出信封）；信封 `files[].regions` 填充逐文件分区（非 handoff 产物不带该键）；`generate_scene` 新增
> `handoff`/`base` 入参（工具描述不变以免 PRD prompt 指纹失效——说明放字段 describe/文档）；新增
> `esplus_claim` / `esplus_eject` 工具（两个 profile 都注册）；工具面 full 19→**21**、front-door 13→**15**；
> `tools-list.snapshot` 刷新；`check:surface-budget` 按实测重定线（front-door 26→27 / 实测 26.2；full 349→352 /
> 实测 350.8，理由入注释）；`check:tool-surface` FULL_TOOLS 登记；文档（why-es-plus 中/英、mcp-server 中/英、
> mcp-server README、AI-NATIVE 工具手册 full 21/front-door 15 + 矩阵 #20/#21 + §4.2 handoff 条目、crud-page、
> server.json/cli-flags 工具数、README 数字）同步。验证：shared `handoff-scene.spec` **7/7**；MCP
> `handoff-tools.spec` **5/5**（MCP 全量 **449/449**）；`check:scene-parity`/`check:artifact-envelope`/
> `check:eval-freshness`/`check:tool-surface`/`check:surface-budget`/`check:doc-drift`/`check:doc-numbers` 绿；
> 一致性链 **185/185**。
> **P1-3c 已完成（2026-12-15）** —— AI 工作流页纳入 handoff 链：`WORKFLOW_TOOLS` 12 → **15**
> （`generate_scene` + `esplus_claim` + `esplus_eject`），新增 **W5** 工作流（`generate_scene(handoff:true)` →
> `esplus_claim(toolbar)` → `esplus_eject`；claim/eject 的 `pageRef` 是生成器预调用真实产出的 `Page.vue`
> 源码，确定性冻结）；`ai-workflows` 页与三站副本重生成（**5 条工作流 / 15 次调用 / 零页面演示工具 14/14 覆盖**，
> 单源 + 三站逐字节一致）；站点工作流/画廊页文案（12→15 次、11→14 工具）与 `docs/ai/ai-showcase.md` 同步；
> 工作流生成器注释/读数更新。验证：`check:ai-workflows` 绿；`ai:check`/`llms`/`doc-*`/`feature-coverage` 绿；
> 一致性链 **185/185**。
> **P1-4a 已完成（2026-12-15）** —— `composition@4` 计划层：core 新增 `validateExpr`（与 `evalExpr` 同一套
> JSONLogic 子集结构校验，生成期拒绝未知算子/错 arity/非 JSON 值）并导出 `ExprEvalError`；shared 新增
> `scene/composition-v4.ts`（`COMPOSITION_V4_CONTRACT='es-plus.composition@4'`、`normalizeCompositionPlanV4`）：
> 节点 `kind:'fragment'|'component'|'slot'`（旧 `{id,plan}` 形状继续接受并归一 + warning；component 归一
> `<HostChart>`→`HostChart`、`manifest{exposes,emits}`、importFrom 拒绝 URL/盘符/`..`；slot 名 `default` 表示默认插槽）、
> `layout`（stack/grid/tabs + regions；children 为节点 id 或 `@slot`；每个节点恰好放置一次；缺省自动 stack）、
> wire `guard`（JSONLogic 子集，校验后保留；不满足不执行——运行时求值在 P1-4b）、component/slot/fragment 通道校验
> 与 `when.rowAction` 死分支校验。验证：shared `composition-v4.spec` **10/10**（全量 **1119/1119**）；
> `check:exports`/`check:api`/`check:readme`/`check:contract`/`check:doc-drift`/`check:render-plan` 绿；一致性链 **185/185**。
> 本批**不改变既有生成物/工具面/prompt**（contract 仍 @3，发射器在 P1-4b 切换）。
> **P1-1d-1 已完成（2026-12-15）** —— MCP `read_page` 暴露 IR：新增可选参数 `ir: true`（默认输出不变）→
> 在回读结果后追加 `CrudPageIR`（`es-plus.crud@4`，与 `crudIrFromConfig(config).ir` / `generateFromConfig(...).ir`
> 同一份；含 `data.list`/`data.write`/`fields`/`buttons`/`dialogs` 与 `losses[]`）；`buildReadPageResult` 对
> schema/sfc 页面顺带投影 `ir`/`irLosses`/`irHost`（失败记 `irError`，不拖垮读回）；组合页无单页 IR（`ir:true`
> 时明确说明）。工具面快照/预算与文档（crud-page、mcp-server、AI-NATIVE）同步。
> 验证：`read-page-tool.spec` 新增 2 例（**8/8**）；`check:tool-surface`/`check:surface-budget`/`check:doc-drift` 绿；
> **P1-1d-2 已完成（2026-12-16）** —— CLI 暴露 IR：新增 `es-plus ir <file>`（`resolveIrFromText` +
> `irCommand`）：从生成页（`__esPlusSource`）或 `StructuredCrudConfig` JSON 输出 `CrudPageIR`（`es-plus.crud@4`；
> 与 MCP `read_page({ir:true})` / `crudIrFromConfig` 同一份）；`--full` 带 losses/warnings、`-o` 写文件、组合页与非法
> 输入明确报错；`cli.md` 命令表与「ir」小节。验证：`ir.spec` **4/4**；CLI 全量；一致性链 **185/185**。
> **P1-1d 状态**：MCP + CLI 暴露 IR + 站点 `:ir` 可运行示例/截图（P1-1d-3）全部完成。
> **当前状态（2026-12-16）**：P1-1d（MCP/CLI 暴露 IR + 站点 `:ir` 示例/截图）完成；P1-3 handoff 三批完成；
> P1-4：P1-4a 计划层（@4 类型/归一/校验）、P1-4b-1 wire guard、P1-4b-2a 运行时 component、P1-4b-2b @4 发射器
> （vue3/antdv）、P1-4b-2c-1 MCP 工具 @4 + 回放、P1-4b-2c-2a @4 契约守卫、**P1-4b-2c-2b vue2 @4 内联页面**均已完成；
> @4 三端齐备（vue3/antdv 运行时页 + vue2 Options API 内联页；guard 用 core 同源 evalExpr；@4 守卫 4 组用例）。
> **P1-4c 已完成（2026-12-16）** —— 组合页 AI eval 腿：`scripts/eval/composition-page-cases.mjs` **24 条**冻结计划（8 逻辑 ×
> vue3/vue2/antdv：master-detail / 多弹窗 / slot+grid / 不透明组件+guard / tabs+多表 / 双组件互连 / 默认 stack /
> ui-only）；`scripts/eval/composition-page-eval.mjs` 按 **结构合法 / 接线零死分支 / 全部 .vue 三端编译 / 运行时可达
> （`useComposition` 逐源派发 + guard 坏输入无效果）/ 来源·指纹** 五口径计分，并做 4 处外科扰动咬合自检。结果：
> **24/24 × 5 口径全绿**，咬合 4/4；接入 `check:composition-eval`（链 185 → **186 步**，一致性链 **186/186**）。
> **P1-4 全部完成**（a 计划层 / b-1 guard / b-2a component 运行时 / b-2b 发射器 / b-2c-1 MCP / b-2c-2a 守卫 /
> b-2c-2b vue2 / c eval 腿）。
> **P1-1d-3 已完成（2026-12-16）** —— 站点 `:ir` 可运行示例：`crud-page/IrMode.vue`（`:ir` + `:http-request`，内存后端
> 真实执行新增 POST / 编辑 PUT / 批准 POST + `patch-row` / 删除 DELETE + `reload`，页脚显示最近写请求与条数）；
> `crud-page.md` 挂 `<demo name="crud-ir-mode" />`，component-doc 登记 + feature-coverage 台账 + 截图
> `docs/internal/assets/ir-mode-demo.png` / `ir-mode-guide.png`；Playwright 真实浏览器 **7/7**（无 console/page error、
> 无 4xx/5xx）；一致性链 **186/186**。
> **P1-2d-1 已完成（2026-12-16）** —— `actionsDetail.confirm / permissionValue` 接线：显式按钮面（toolbarBtns / tableBtns /
> operationColumn.btns）按动作 key 合并（按钮自带值优先 + 冲突告警）；SFC 派生按钮（add/export/import、view/edit/delete）
> 直接消费，`delete.confirm` 字符串改文案 / `false` 跳过确认（SFC + schema wrapper）；schema/IR 派生按钮无显式按钮时明确告警；
> `visibleWhen` 仍告警。验证：`actions-detail-wiring.spec` **7/7**；shared **1140/1140**；MCP **456/456**；eval-freshness/prd 绿；
> 一致性链 **186/186**。
> **P1-2d-2a 已完成（2026-12-16）** —— fragment 对话框显式请求覆盖：`open(title, row?, onSuccess?, request?)` 第 4 参
> `{ method?: 'POST'|'PUT'; url?: string }` 覆盖「`新增`→POST、其余 PUT」标题启发式；缺省不传保持旧行为（`查看` 仍只读）；
> `emit` 告警补修法；工具描述/入参未改（fragment prompt 指纹不变）；`composition-gallery` / `ai-workflows` /
> `fragment-dashboard` 与三站副本重生成。验证：`fragment-generator.spec` **66/66**；shared 1141、MCP 456、vue2 470；
> 生成物守卫 + `cases:check` / `ai-cases` 绿；一致性链 **186/186**。
> **P1-2d-2b 已完成（2026-12-16）** —— `actionsDetail.visibleWhen` 行按钮 JSONLogic 条件显隐全链路：
> core `CrudRowButtonSpec.visibleWhen` + `validateCrudIR` 单表达式校验；`isRowButtonVisible`（hidden 布尔/函数 + visibleWhen 真值可见、`{...row,row}`、坏表达式 fail-closed、hidden 优先）；
> 三端 `es-table` operate 列统一消费；显式 `operationColumn.btns` 合并（按钮值优先）、SFC `view/edit/delete` 派生行按钮发射；
> schema/IR 派生行按钮与工具栏动作显式告警；`RowBtnSchema` 用宽松 record + superRefine 守住预算（full **354.6/355 KB**）。
> 验证：shared **1146/1146**（新增 5 用例）；core 778；MCP 456；vue3 770；antdv 802；vue2 470；eval-freshness/doc 守卫绿；一致性链 **186/186**。
> **P1-2d 验证补强（2026-12-16）** —— `visibleWhen` / `hidden` 三端真实浏览器 e2e（vue2 / vue3-table / antdv-table **3/3**，
> 新 `tests/visible-when.spec.ts` + fixture `#case-visible-when`）；`crud-page.md` patch-row 过期口径修正；
> `RowBtnSchema.hidden` 纳入配置契约（不再误报未知键）；status 尾部历史段落加「历史记录」标注。
> 验证：shared **1147/1147**；surface/doc 守卫绿；一致性链 **186/186**。
> **审阅修复（2026-12-17 · 第 125 轮）** —— 审阅收尾汇总与最近提交时发现：10 个 recipes 中 **4 个 JSON 配方不能过 schema**
> （缺 `actions` / `actions: []`）、**3 个 TS 配方用了不存在的 API**（`useComposition` 的 `scene/intent` 节点、`defineCrudService` 的旧三件套、
> `generate_scene` 伪 JS 调用）；已全部修正并把 `check:recipe-catalog` 从 82 项补强到 **110 项**（JSON 过真 schema/生成器零告警 + TS API 断言）。
> 同时修正 status 章节标题重复后缀 / 旧「P2-3 未完成」结论 / P2-2 历史注；记录 `GENERATOR_VERSION` 升版同步风险。
> 结论：收尾汇总的提交、计数、eval 数值、e2e 与门禁证据均属实；recipe 文档已从「结构齐全」提升到「可直接抄」。
> **P2 收尾汇总（2026-12-17）** —— 已完成项 / 证据 / 未完成项（外部项 + 可选残留）统一见
> [ES-PLUS-P2-CLOSURE-SUMMARY.md](./ES-PLUS-P2-CLOSURE-SUMMARY.md)。最终门禁：一致性链 **194/194**、
> shared+mcp+cli **1725**、组合 e2e **11 passed**、visibleWhen e2e **2 passed**、eval **PASS 95.35%**、
> 交付自检 **112 changesets / 209 bumps**。**未做**：changeset version/publish、CI 远端、ai-relay 部署、发布三站、
> vue2 host locale；**可选残留**：4 条新路由截图、P2-2 成本预算 eval 观测、a19 测试 cwd 收集问题。
> **P2-3b 组合 e2e 已完成（2026-12-17 · 第 124 轮）** —— 新增 `composition.spec.ts` **11 条 / 48 断言**（组合画廊 `/ai-gallery/composition`：
> 默认项、形状/案例/渲染端切换、checks+verdict、成员关系矩阵、pageSchema 与模型相等、展开/收起源码、两种产物下载、全量 18 例）；
> 期望值读单源 `composition-gallery.js`；实跑 **11 passed (20.1s)**；`check:consistency` **194/194**。
> **P2-3b 验收**：`check:recipe-catalog` ✅ / `check:example-self-contained` ✅ / `check:example-mirror-rate` ✅ / e2e ≥10 ✅（11 条）；
> 余：4 条新路由截图（如需）与最终汇总；**外部项**：publish/CI/ai-relay/发布三站/vue2 host locale。
> **P2-3b 组合示例共享单源已完成（2026-12-17 · 第 123 轮）** —— 组合画廊视图抽 `docs/product/composition-example/AiComposition.src.vue` 单源，
> 生成主站/es-pc（`example:view:gen`）；手写重复行 **487 → 0（-100%）**；`check:example-mirror-rate`（13 项）+ `check:example-self-contained`（50 项）
> 接链 **192→194**，`guards:index` 176；`check:composition-gallery` / `check:page-meta` 绿；一致性链 **194/194**。
> **P2-3b 剩余**：页面壳/路由、组合 e2e ≥10（与 4 条新路由截图）。
> **P2-3b quickstart 双路线已完成（2026-12-17 · 第 122 轮）** —— 单源 `quickstart-cases.json` hero 改「两条主路、四个案例」，
> 新增「④ 自由组合（useComposition）」案例（三站路由 `/ai-gallery/composition`）；三站首跑页统一消费单源 hero/cases；
> `getting-started.md` 增「两条主路」小节；`check:quickstart-routes` **70 项**接链 **192 步**；`guards:index` 173；
> 一致性链 **192/192**。**P2-3b 剩余**：示例去 mock/单源（`check:example-mirror-rate` / `check:example-self-contained`）、页面壳/路由、组合 e2e ≥10。
> **P2-3b recipes 已完成（2026-12-16 · 第 121 轮）** —— 主站 `/guide/recipes` 10 个实战配方（每个含「什么时候用 + 最小配置 +
> 常见错误 + 上线前要改什么」+ 内联数据）；三站同源（主站 markdown 单源 → es-pc `/recipes` / es-eui `/guide/recipes` 薄模板；
> 路由/导航/locales/doc-meta/llms 全接线，子站不得有第二份 md）；新守卫 `check:recipe-catalog` **82 项**接链 **191 步**；
> 同步 site-structure 计数 / feature-coverage / sites 台账 / 子站 sitemap / llms；一致性链 **191/191**。
> **P2-3b 剩余**：quickstart 双路线、示例去 mock + 主站↔pc 单源（`check:example-mirror-rate`）、`check:example-self-contained`、
> 页面壳/路由、组合 e2e ≥10。
> **P2-1e 已完成（2026-12-16 · 第 120 轮）** —— MCP `patch_config({ config, ops, baseHash? })`（full+front-door；与 CLI/shared 同源；
> 返回完整 patch@1 结果、不写盘；rejected→isError；no-change→base config）；`host.ownership.patch = { via: "mcp-tool", tool: "patch_config" }`；
> 工具面 **23 / 17**；守卫 `check:host-protocol` **117 项**；预算内瘦身（front **29.3** / full **354.7 KB**）；文档/快照/`server.json`/`cli-flags`/`llms` 同步；
> shared+mcp+cli **1725** 项通过；一致性链 **190/190**；changeset **107/209**。**P2-1 全部完成**。
> **P2-1d 已完成（2026-12-16 · 第 119 轮）** —— CLI `es-plus patch <config> --ops <ops.json>`：`--base`（stale-base）、
> `--out`（**只 applied 写**）、`--json`（完整结果）；复用 shared `applyConfigPatch`；`$id` rename → `fieldDiff.renamed`；
> CLI 测试 **113** 通过（新增 6 例）；`cli.md` 命令总览+patch 小节；changeset **106/208**。**P2-1 剩余**：MCP patch 工具入口。
> **P2-1c 已完成（2026-12-16 · 第 118 轮）** —— `fields[].$id` 出处：config 字段可选稳定 id（`fields` / `dialogs[].formItems`；
> 前门 surfaces 排除，prompt 不变）→ `CrudPageIR.fields[].$id`（`read_page({ir:true})`）；**不渲染**（仅 `__esPlusSource` 出处）；
> `fieldDiff` 新增 `renamed`（同 `$id` 的 prop 变化；无 `$id` 仍 remove+add）；`check:artifact-ref` **21 项**接链 **190 步**；
> 登记 threeway `fields.$id` / entry `$id`（`$id` 只进出处不发射）并重生成 `ai:matrix`；shared+mcp **1612** 项通过；
> 一致性链 **190/190**；`crud-page.md` patch@1 小节补 `$id`/rename；changeset **105 / 207**。
> **P2-1b 已完成（2026-12-16 · 第 117 轮）** —— `artifact@3`：契约 @2→**@3**，信封指纹 16 位 FNV→**SHA-256**（64 hex）；
> 新增 `regionHashes`（handoff 区域哈希，进指纹）与 `generator: { version, contracts }`（7 项契约；出处不进指纹）；
> 组合 @3/@4 契约不升版、自身指纹仍 FNV（节点指纹随 artifact@3 变 SHA-256，已注明）。`check:artifact-envelope` 升级为
> 308/308 golden 信封、308 唯一指纹、regionHashes↔regions、generator↔package/契约真源、region 变则指纹变；shared+mcp 测试
> **1608** 项通过（`a19` 为既有 cwd 收集问题）；一致性链 **189/189**；快照 front **28.9** / full **354.3 KB**；changeset **104/204**。
> **P2-1 全部完成**（`patch@1` / `artifact@3` / `fields[].$id` / `check:artifact-ref` / CLI `es-plus patch` / MCP `patch_config` ✅ 见下条）。
> **P2-2 已完成（2026-12-16 · 第 116 轮）** —— `host-protocol@1` 宿主闭环：三个生成工具成功信封在 `structuredContent.host`
> 带 `esplus.host@1`（state/ownership/preflight/runtime/preview/verify/next[]/budget；next 工具两档均已注册；不参与 fingerprint）；
> 新工具 `verify_artifact`（只判不改，两档注册）；状态机 `draft→validated→generated→read→patched→verified`；资源
> `esplus://host-protocol` 与 host 块/verify 同模块；`host-protocol.spec` **6 例**无模型闭环（含 `applyConfigPatch`）。
> 守卫 `check:host-protocol` **107 项**接链 188→**189**；MCP **462/462**；工具面 22/16、资源族 10；预算瘦身后
> front **28.8 KB** / full **354.3 KB**；文档/快照/`server.json`/`cli-flags`/`llms` 同步；changeset 103/202；一致性链 **189/189**。
> **P2-3a 已完成（2026-12-16）** —— 开发体验第一批：`useComposition({ debug: true })` 调试三视图
> （`resolution` 解析结果 / `wiring` 接线路由表 / `dispatches` 请求派发；guard 拦截记 `blocked` 且不调用目标；关闭零开销）；
> `usage.md` 错误码速查（配置 / `CrudPageIR:` / handoff 6 / patch 7 / 组合 / MCP）；`check:debug-catalog` **19 项**接链
> **188 步**。验证：core **780/780**；guard/doc 守卫绿。
> **eval 处理**：194（zh/en）漏 `columnConfig{resizable:true}` → 新增 `VXE_COLUMN_CONFIG_TEACHING`（工具栏请求不蕴含
> columnConfig；列宽拖拽必须发）；baseline `promptFingerprint.crud` → `48093b34…`；全量重跑**通过**（见下条）。
> **eval 重跑通过（2026-12-16 · 第 115 轮）** —— vxe 教学 + en 噪声容差（A25 补全：eval-llm 传 enN，ratchet 对 en 用
> quantize+二项容差）后，在 clean HEAD `6bf0912a` 上全量重跑（deepseek-flash）：**PASS exit 0**，definition95 **95.35%**
> （205/215；zeroEdit 182 + convergence 23）、coreRate 0.4744、fragments scoped **95.65%**、PRD gate PASS、en 75.8%/91.1%、
> **vxeConfig 100%（3/3）**；rescore parity 147 字段一致。重基线 **v9**（definition95 95.81→95.35、coreRate 46.05→47.44、
> columns 88.24→82.35、isHidden 88.89→85.19、en 75.3→75.8，均记录在 source/_comment）。验证：一致性链 **188/188**，badge 主绿（95.3%）/ scoped 橙（84.7%）。
> **本地 deepseek-flash 全量 `eval:llm`（2026-12-16 · 第 113 轮）**：准确率门 PASS（definition95 **96.28%**，207/215，基线 95.81%；
> en 76.8%；fragments scoped 94.2%；PRD gate PASS）／**回归门红 1 条：vxeConfig 66.67%（2/3）< 基线 100%（n=3）**。
> 根因：194-user-toolbar-vue3 的「列宽可拖拽」→ `columnConfig{resizable:true}` 在 zh/en 均被漏；prompt/corpus/ruler 指纹与基线
> 相同（非代码回归），定向探针 3 次 zh 2 次仍缺、1 次带上 → 采样波动 + prompt 缺 `columnConfig` 教学。产物按夜间流程提交
> （badge 红 96.3% / 85.6%，passed:false）。**待决策**：补 `columnConfig` 教学后全量重跑并重设基线（推荐）或接受 n=3 波动；
> 重测前不发布。
> **P2-1a 已完成（2026-12-16）** —— `patch@1` 配置级 JSON-Patch 子集 + SHA-256 内容哈希：`applyConfigPatch`（add/remove/replace/test、
> path 限 `/config/...`、原子、`stale-base`、`no-change`、`regionHashes`/`changedRegions`、`fieldDiff`）+ `configHash` /
> `sha256Hex` / `stableStringify`；新守卫 `check:patch-roundtrip` **27 项**（golden 往返逐字节 / 幂等 / stale-base / 区域最小性 /
> 原子拒绝 / SHA-256），接链 **187 步**。验证：shared **1156/1156**；一致性链 **187/187**。
> **P2-1 后续**：`artifact@3`（SHA-256 进信封 / generator.version / contract 集合 / regionHashes 进信封）、`fields[].$id`、
> `check:artifact-ref`、MCP/CLI patch 入口；**P2-2**：`host-protocol@1` + `verify_artifact`；**P2-3**：recipes / 示例单源 /
> 页面壳 / 调试视图（尚未开始）。
> **P1-2d 全部完成**；**P1-2 仅剩外部项**（report/publish/CI/ai-relay 等）。
> **P1-2b**：`actionsDetail` 进 `StructuredCrudConfig`（`request/visibleWhen/confirm/permissionValue`）、
> 删掉 schema/sfc 的 `key==='add'?POST:PUT` 与 `title==='新增'?POST:PUT` 约定分支（旧约定保留 deprecated 回退）、
> `approve` 自定义请求在 schema/sfc/IR 一致生成、i18n 切换不影响 method、`requestSpec` 与 `actionsDetail` 同源。

**P0-1 文档可执行性（1–2 天，信任修复）**
- 修 `why-es-plus` 假 schema（4 处）→ 真实 `CrudPageSchema`；
- `crud-page.md` 首个示例迁到新契约（`toolbarBtns/operationColumn/dialogs`），旧模式移附录标 deprecated；
- 主站补 `es-dialog` 组件页（或 docsPath 指向 use-dialog 并显式说明）；
- 新增 `check:prose-schema`（扫面向读者 markdown 代码块，白名单 = 真实 schema 键/枚举/已注册组件标签）+ `check:crud-demo-contract`（示例不得含 deprecated 键）。
- **验收**：两个新守卫进一致性链；`why-es-plus` 4 处修复后绿；把 es-dialog 从 docsData 删掉时 `check-component-catalog` 精确红。

**P0-2 组件契约补齐（3–5 天，手写组合的地基）**
- 类型化句柄：`EsTableHandle / EsFormHandle / EsDialogHandle`（统一放 `@es-plus/core`，三端 re-export）；
- `EsTable` 补 `defineEmits(['selection-change'])` + 归一化载荷 `{ keys, rows, pageRows, source }` + `v-model:selection`；
- `EsForm` 补 `update:model` / `submit`（校验通过才发）/ `invalid` / `reset` + `submitting`；
- dialog 改 `defineExpose` 并补 d.ts；三端 slot 矩阵补齐（table `empty/append`、dialog `title`、form 至少 `empty`）；
- 新增/扩展守卫：`check:renderer-contract` 强一致（emits/props/slots/expose 名集合三端相等）、d.ts 快照断言。
- **验收**：`vue-tsc` 下 `ref<EsTableHandle>()` 直接可用；三端 parity 用例；示例去掉 `nextTick` 胶水后行为不变。

**P0-3 `useComposition` 运行时组合 SDK（3–5 天，消灭 50–125 行胶水）**
```ts
const page = useComposition({
  nodes: { filter: formRef, users: tableRef, edit: dialogHandle },
  wires: [
    { from: 'filter:query',  to: 'users:reload' },                    // 搜索回第 1 页
    { from: 'filter:reset',  to: 'users:reload' },
    { from: 'users:row-action', when: { key: 'edit' }, to: 'edit:open' },
    { from: 'edit:success',  to: 'users:refresh' },                   // 保留页码
    { from: 'users:row-action', when: { key: 'remove' }, to: 'page:emit:remove' },
  ],
})
// channel 词汇直接复用 shared/src/scene/runtime.ts 的 ARTIFACT_RUNTIME；未知通道 setup 期抛错
```
- 让 `emitComposition` 生成的 `Page.vue` **也改为调用 `useComposition`**，生成页与手写页共用一条实现；
- **验收**：三个节点复现生成器 4 类派生接线；非法通道错误文案与 `planComposition` 一致；`FormTableDialog.vue`/`RowApproval.vue` 接线区替换后示例里跨组件 `ref.value?.` 读取 grep = 0。

### 6.2 阶段 P1：统一模型与 AI 接管（4–6 周）

**P1-1 单一 `CrudPageIR` + 双向投影（替换三套 IR）**
```ts
export interface CrudPageIR {
  contract: 'es-plus.crud@4'
  data: { list: RequestSpec; write: Record<string, RequestSpec> }
  fields: FieldConfig[]                       // 三面投影仍是 inQuery/inTable/inForm
  buttons: { toolbar: ButtonSpec[]; row: RowButtonSpec[] }
  dialogs: Record<string, DialogSpec>
  layout?: { blocks?: PageBlock[] }
}
export function toCrudPageSchema(ir, opts): { schema; host; losses }
export function fromCrudPageSchema(schema): { ir | null; losses }
// <es-crud-page :ir="ir"> 与 :schema 共用同一渲染路径
```
- **验收**：`ir → schema` 与 `mode:'schema'` 生成物在 e2e 下按钮/列/弹窗/请求次数逐项一致；`from(to(ir))` 对 JSON 子集 lossless 100%；`render-plan` 升级为对账 `IR × 两个投影`，漏登记即红。

**P1-2 声明式 `RequestSpec` + `defineCrudService`（把"写"从约定变数据）**
```ts
export interface RequestSpec {
  method: 'GET'|'POST'|'PUT'|'PATCH'|'DELETE'
  url: string                                  // '/api/orders/:id'
  body?: 'form' | 'row' | Record<string,string>
  onSuccess?: 'refresh' | 'reload' | 'patch-row' | 'none'
}
// actionsDetail: Record<string, { request?: RequestSpec; visibleWhen?: HiddenExprNode; confirm?: {...}; permissionValue?: string }>
```
- 删掉 `key==='add'?POST:PUT` 与 `title==='新增'?POST:PUT` 约定分支；`defineCrudService` 收敛 `httpRequest/apiParams/configTableOut` 三件套与错误三通道。
- **验收**：`approve: { request:{method:'POST', url:'/api/orders/:id/approve'} }` 在 schema/sfc 两模式都生成该 URL/method；i18n 切换不影响方法；三件套示例替换后业务代码零 `formParams` 手工拼装。

**P1-3 `handoff@1`：托管分区 + eject + 重生成保留宿主区**
```
ArtifactFile.regions = [{ id, kind: 'managed'|'host', contentHash }]
// Page.vue: // <es-plus:region id="toolbar" kind="host" generator="preserve">
esplus_claim({ pageRef, regionId }) / esplus_eject({ pageRef, files })
generate_scene(..., { base: pageRef })  → 只重写 managed 区；host 区逐字节保留；被改动 → error 'region-modified'
```
- **验收**：手改 host 区后重生成逐字节保留；eject 后生成器返回冲突而非覆盖；无 host 编辑时产物与当前逐字节相同（`check:scene-parity`/`check:artifact-envelope` 保持）。

**P1-4 `composition@4`：不透明组件 + 插槽节点 + 布局 + guard（不做低代码画布）**
```ts
nodes: [ { kind:'fragment', scene:'table'|'form'|'dialog', intent },
         { kind:'component', component:'<HostChart>', importFrom:'@/components/chart',
           manifest:{ exposes:['refresh'], emits:['point-click'] } },
         { kind:'slot', slot:'toolbar' } ]
layout?: { type:'stack'|'grid'|'tabs', regions:[{ id, children:(nodeId|'@slot')[] }] }
wires: [{ from, to, when?:{rowAction}, guard?:JsonLogic }]
```
- 刻意保留边界：component/slot 节点**无意图、无内省、不生成逻辑**（不违反"不生成 rawCode"）；guard 复用 `isHidden` 同一套 JSONLogic 子集；
- 补 **组合页 AI eval 腿**（≥20 条：master-detail/多弹窗/slot/不透明组件；口径 = 接线零死分支 ∧ 结构合法 ∧ 编译 100%）。
- **验收**：含 component/slot 的页面三端编译；逐通道"接上或升级为页面事件"守卫（扩 `check-composition-contract`）；组合 eval 进一致性链。

### 6.3 阶段 P2：长期资产（季度级）

**P2-1 `patch@1` + `artifact@3`（增量与内容寻址）**
- JSON-Patch 子集（`add/remove/replace/test`，path 限 `config`）+ `stale-base` 乐观并发 + 幂等 `no-change`；
- 区域级 `regionHashes`；SHA-256（纯 JS，浏览器安全）替代 16 位 FNV，信封带 `generator.version` 与 contract 集合；
- `fields[].$id` 只进出处（区分 rename vs 增删）。
- **验收**：同一 patch 连做两次 → `no-change`；并发 → `stale-base` 不写文件；改一列只变一个 region hash；golden 往返逐字节。

**P2-2 `host-protocol@1`（宿主闭环）**
- 生成信封新增 `host: { state 状态机, ownership, preflight, runtime, preview, verify, next[] }`；`next[].tool` 必须在当前 profile 注册（避免指向被隐藏工具）；
- 新工具 `verify_artifact({files,target,mode,compileLog})` 只判不改；`esplus://host-protocol` 资源为文档单一真源；
- 成本预算字段（`budget.maxModelCalls/maxTokens`）+ eval 记录实测（先观测后门禁）。
- **验收**：三个生成工具成功信封必带 host 块；参考宿主闭环测试（无模型无网络）draft→validate→generate→read→patch→verify 状态迁移合法；文档与资源同源守卫。

**P2-3 文档体系与示例长期维护**
- `recipes` 文档族（10 个配方，三站同源、内联数据、含"常见错误 + 上线前要改什么"）；
- 首跑路径双路线（整页 CRUD / 自由组合），quickstart 案例 3→4；
- 组合示例去 mock + 渲染回归（≥14 条组合断言）+ 4 条新路由截图；主站↔pc 组合示例抽共享单源（目标重复下降 ≥50%）；
- 概念分层：每页标 `必需/进阶/逃生舱`；DevTools 面板或 `debug` 开关 + 错误码目录（先做"组合解析结果/请求/接线"三视图）。
- **验收**：`check:recipe-catalog`、`check:example-self-contained`、`check:example-mirror-rate`（棘轮只降）、e2e 组合用例 ≥10 条。

---

## 七、与七项诉求的映射

| 诉求 | 现状判断 | 对应方案 | 预期效果 |
| --- | --- | --- | --- |
| 覆盖所有中后台开发能力 | 整页 CRUD 覆盖标准场景；组合页缺 tabs/树表/批量事务/页面壳/路由 | P1-4 composition@4 + P0-3 useComposition + P2-3 页面壳集成 | 从"标准列表页"到"复杂多区块页面"连续覆盖 |
| AI 确定性产物生成 | 单页/片段已是工程范本；组合页/自定义逻辑不可表达、无增量、无 handoff | P1-3 handoff + P1-4 组合 v4 + P2-1 patch + P2-2 protocol | "生成→接管→增量→验证"闭环，确定性边界不变 |
| 提高开发效率 | 组合页 50–125 行胶水；接后端三件套重复 | P0-3 useComposition + P1-2 RequestSpec/defineCrudService | 单页胶水预计降 60–80% |
| 降低心智负担 | 三套 IR、16 条隐式魔法、394 行 API、无分层 | P1-1 单一 IR + P2-3 recipes/分层 + P0-2 类型化句柄 | "同一模型两个视图"；TS 兜住跨端差异 |
| 新老项目长期维护 | 无 eject/无保留区/无生成器版本/示例 ×2 | P1-3 handoff + P2-1 artifact@3 + P2-3 示例单源 | 手写与生成共存；升级可判断产物出处 |
| 灵活适配个性化扩展 | 无 custom 节点、slot 不全、无 hooks | P1-4 component/slot 节点 + P0-2 slot 补齐 + P1-2 hooks | 扩展点从"fork"变"声明" |
| 解决上手困难 | 首跑路径不含 one-stop、核心示例是假的、无 recipes | P0-1 文档止血 + P2-3 recipes/双路线 | 第一天就能跑通两条主路 |

---

## 八、优先级、工作量与风险

| 阶段 | 项 | 估时 | 风险 | 回滚 |
| --- | --- | --- | --- | --- |
| P0-1 | 文档可执行性 + 2 守卫 | 1–2 天 | 低（纯文档+脚本） | 移除守卫 |
| P0-2 | 组件契约补齐 + parity 守卫 | 3–5 天 | 中（三端事件/类型增量） | 保留旧事件别名 |
| P0-3 | `useComposition` | 3–5 天 | 中（新 API，不改旧路径） | 独立导出，可不用 |
| P1-1 | 单一 IR | 1.5–2 周 | **高**（触碰生成器/运行时边界） | 新旧 schema 并存开关，按页迁移 |
| P1-2 | RequestSpec + service | 1–1.5 周 | 中 | 旧约定分支保留（deprecated 告警） |
| P1-3 | handoff | 1–1.5 周 | 中高（重生成语义变更） | 默认整页覆盖，opt-in 分区 |
| P1-4 | composition@4 + eval 腿 | 1.5–2 周 | 中（契约升版） | v3 保持兼容 |
| P2 | patch/artifact@3/host-protocol/文档体系 | 季度 | 中 | 逐项独立 |

**必须守住的取舍（不做清单）**：
1. **不做低代码画布/任意页面搭建**（既定非目标）；只做"声明式组合 + 受控扩展点"。
2. **不让 AI 生成业务逻辑源码**：逻辑只能通过 hooks/slot/handoff 由宿主承接，保持"确定性产物"边界。
3. **不把 rawCode 变成生成目标**；component/slot 节点不内省。
4. **不为了"灵活"牺牲降级纪律**：每新增通道/字段必须同步能力台账与守卫，否则复制出第二套真相。

---

## 九、验收门禁清单（新增/扩展守卫）

| 守卫 | 守什么 | 阶段 |
| --- | --- | --- |
| `check:prose-schema` | 文档代码块的 schema 键/枚举/组件标签真实存在 | P0-1 |
| `check:crud-demo-contract` | 示例不出现 deprecated 键 | P0-1 |
| `check:renderer-contract`（扩） | 三端 emits/props/slots/expose 名集合强一致 | P0-2 |
| d.ts 快照断言 | dialog/table/form 暴露面与类型一致 | P0-2 |
| `check:composition-contract`（扩） | 逐通道"接上或升级"；crud 节点、slot/component 节点 | P1-4 |
| `check:composition-eval` | 组合页 LLM 腿 ≥20 用例、门禁口径 | P1-4 |
| `check:handoff-contract` | 每个 managed 区有 marker；host 区重生成 hash 不变 | P1-3 |
| `check:patch-roundtrip` | patch 幂等/stale-base/区域最小性/golden 往返 | P2-1 |
| `check:artifact-ref` | 跨平台一致、单字节改动必变 | P2-1 |
| `check:host-protocol` | 信封 host 块必填、next 工具已注册 | P2-2 |
| `check:recipe-catalog` / `check:example-self-contained` | 配方三站齐、示例零 mock | P2-3 |
| `check:example-mirror-rate`（棘轮只降） | 主站↔pc 重复对数不回升 | P2-3 |

---

## 十、附录：四组审计的独立结论

- **A 单组件**：组件质量不低，但"自由组合"只是生成器的内部契约；手写组合页必须重复生成器已实现的 50–125 行胶水，并在 selection-change / v-model / slots / dialog expose 四处出现可观测三端漂移。
- **B CRUD**：今天是"一套 JSON → 单向带降级的代码漏斗"；config-only 被 key/标题约定与函数不可序列化卡住写接口、钩子与局部刷新；手写组合被 composition 契约挡在外面；两者之间无 eject、无保留区、无反向通道。最小收敛点 = P-01 单一 IR + P-02 声明式 RequestSpec。
- **C AI**：单页 CRUD + 三类片段是确定性工程范本，但能力边界停在"产物"而非"页面/应用"；自由组合页、自定义逻辑、人工接管、增量 patch 四件事没有协议 → "AI 生成一次、人手接管一生"。
- **D 文档**：组合能力不缺（324 示例/81 组合/旗舰 JSON 同源），缺面向人的组合层；最致命的是**文档里最核心的示例代码不可用**（why-es-plus 假 schema、首个 CRUD 示例教 deprecated 契约）。

---

## 十一、结论

**es-plus 今天最强的能力（确定性生成、降级纪律、契约守卫）恰恰最强地暴露了它最弱的一环：组合能力被锁在两个互不相通的域里——生成域有富契约但只产代码，手写域有组件但无契约。** 只要按 P0（文档止血→组件契约→`useComposition`）→ P1（单一 IR→声明式请求→handoff→composition@4）→ P2（patch/artifact@3/host-protocol/文档体系）推进，"整页配置、单组件、自由组合、AI 生成"就会收敛成**同一个模型的四个视图**，七项诉求随之逐项闭环；全程不推翻现有确定性内核，每步可独立验收与回滚。
