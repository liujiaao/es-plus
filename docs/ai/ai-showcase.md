# ES-Plus AI 案例导览（面向用户）

> 这份导览回答一个问题：**站点上那些「AI 原生」页面，各自证明了什么、证据在哪、边界在哪。**
> 它不重复营销文案 —— 每个页面下方都写着它的 `claim`，这里只是把那一套词汇和证据链讲清楚。
>
> 维护者视角的落地记录在 [`docs/internal/ai-showcase-matrix-plan.md`](../internal/ai-showcase-matrix-plan.md)；
> 清单单一真源是 [`docs/cases/ai-cases.json`](../cases/ai-cases.json)。
>
> **发布态（2026-12-28）**：**master 未发布**。2.2.1 准备中：`@es-plus/shared` 2.2.1（补齐 npm README.md），`@es-plus/mcp-server` / `@es-plus/cli` 2.2.0、`@es-plus/core` 1.7.0、`@es-plus/vue3` 1.11.0、`@es-plus/vue2` 1.8.0、`@es-plus/adapter-antdv` 1.8.0、`create-es-plus` 0.2.0 不变；本次尚未随 npm 发布。最新 npm latest 仍为 2.2.0 批次（CLI `es-plus verify` 编译证据包、`es-plus.spec@1` / `es-plus.design@1`、capability ledger 站点化、公共类型与三端 SSR/loading parity 随 2.2.0 发布）；文中的 origin / per-site claim / replay 口径保持现状。es-eui 的 `/demos/composition` 是 Vue 2.6 C 映射版，能力地图 `composition-three-end` = partial；本文关于 AI 组合的边界（`origin=config`，非 `origin=ai`）保持不变。

## 一分钟版

ES-Plus 的 AI 原生能力可以压缩成一句话：**模型只写一份配置/意图（仅 origin=ai 的案例），确定性生成器把配置变成可运行页面；三端（Vue 3 + Element Plus / Vue 3 + Ant Design Vue / Vue 2 + Element UI）共用同一份配置与产物。**
案例页同时收录 AI 生成、冻结配置（手写配置/手写 intent，0 次模型调用）与手写页三类对照，并在每张卡片上标明 origin、三站各自 claim 与 replay —— 不会把「手写冻结配置」说成「模型写的」。
当前 11 条里 **2 条 origin=ai**（`purchase-approval`、`employee-roster`，均为 CRUD）、**7 条 origin=config**（6 条 CRUD 冻结配置 + 1 条 composition@4 冻结 intent）、**2 条 origin=handcrafted**；**AI 组合（模型写 composition intent）尚无真实冻结记录**（见下「composition@4 案例」）。

## 页面地图

| 页面 | 它证明什么 | 证据（可机械复查） |
| --- | --- | --- |
| `/#/ai-gallery`（AI 与配置案例画廊） | 全部案例（AI 生成 / 冻结配置 / 手写）按能力簇列出；显示 origin、本端 claim、replay 与产物，可下载；支持搜索 / 出处 / 能力簇筛选 | 清单来自 `docs/cases/ai-cases.json`；新增案例不必改页面；origin/sites/e2e 进 registry；`check:ai-cases` 守接线与可重放 |
| `/#/ai-gallery/:id` | 通用宿主案例的产物**真的能跑**（查询、分页、弹窗、批量、树表、行内编辑；按案例）；composition 案例展示来源/取证/产物并指向运行页 | Playwright e2e（`__tests__/e2e-runtime/tests/ai-gallery.spec.ts`）；只有挂了 e2e 的端才标 execute |
| `/#/ai-gallery/order-ops-composition` | composition@4 案例（**origin=config，非模型**）：手写 intent → 真 `generate_composition` → 与 `/demos/composition` 正在运行的生成页逐字节相同；展示取证、组成、产物与下载 | `check:ai-cases`（composition-plan 重放：产物包 == 真 handler(冻结 intent) == 工作台运行文件 + `read_page` 回读重放）；e2e `ai-gallery.spec.ts` + `composition-demo.spec.ts` |
| `/#/ai-generated` | 一句话 → 采购申请审批页，产物未手改 | `check:generated-case` 逐条断言（reactions / permissionValue / 操作列 / dataOptions） |
| `/#/ai-gallery/workflows` | 工作流覆盖的 15 个工具各被**真调用**一次（含 `generate_scene(handoff:true)` / `esplus_claim` / `esplus_eject` 的 handoff 链），出参即页面证据 | `check:ai-workflows`（调用记录与页面逐项对账） |
| `/#/ai-gallery/composition` | 18 例 CRUD 多面归并的**组合事实与三端产物检视**（数据页，不运行生成页；不是 composition@4 布局组合） | `check:composition` + `check:composition-gallery`；运行中的自由组合见 `/demos/composition` 与 `/advanced/use-composition` |
| `/#/fragment-dashboard` | 片段工具（表单 / 表格 / 弹窗）拼进**非 CRUD** 页面，宿主自己搭布局 | `check:fragment-dashboard`（9 份产物重算逐字节 + 语法解析） |
| `/#/native-vs-ai` | 同一场景三种写法的**实测**成本：原生 / 手写 es-plus / AI 产物 | `cases:metrics:check`（数字与源码同源，改示例即改数字） |
| `/#/flagship-approval` | 手写 JSON 也能三端跑（对照组：证明能力不依赖模型）；当前 claim=compile（无浏览器 e2e；专属静态守卫不计 execute） | `check:flagship-case` 的 13 条断言 |

## composition@4 案例：origin=config，不是 AI 生成

`/#/ai-gallery/order-ops-composition` 是画廊里第一个 composition@4 案例，但**它不是 origin=ai**：

- **来路**：intent 是仓库手写的 `docs/demos/composition/intent.json`（与 `/demos/composition` 工作台同一份），生成过程 **0 次 LLM 调用**；
- **生成**：冻结 intent 经真 `generate_composition` handler（`es-plus.composition@4`，指纹 `e64b821cbf52c9c0`）确定性产出 `Page.vue` + 3 个片段；产物与工作台正在运行的文件**逐字节相同**；
- **重放**：`replay.kind = composition-plan` —— 守卫用同一真 handler 重放冻结 intent，逐文件比对产物包（`order-ops-composition.generated.json`）；同时重放 `read_page` 回读的 plan，断言逐字节相同；
- **claim**：主站 `execute`（工作台真实运行 + `composition-demo.spec.ts`，画廊卡片/详情 + `ai-gallery.spec.ts`）；es-pc `compile`（子站封顶，antdv 生成页实际在 es-pc `/demos/composition` 运行）；es-eui `compile`（子站封顶；as-is `not-runnable-as-is`，C 映射版 `/demos/composition` 已真实运行，见 `withMapping` / `subsites.spec.ts`）；
- **与另外两页的区别**：`/#/ai-gallery/composition` 是 18 例 CRUD 多面归并的组合事实检视（`composeCrudConfig`，不是 composition@4）；`/#/demos/composition` 是运行中的工作台（生成页 + 手写 `useComposition` + debug + 改一次/回放/verify）；画廊详情只展示来源/取证/产物并指向运行页，不另跑一份宿主。

**AI 组合 origin 仍缺真实取证**：仓库里没有可回放的 origin=ai 组合产物（组合 eval 的 24 条计划是手写冻结语料，明确不调 LLM）。因此本画廊**不把非 AI 来路标成 origin=ai**；要补「AI 组合」真实案例，需在具备模型凭据的环境真实调用模型写 composition intent → 冻结 → 按同一重放判据登记 `origin:"ai"` 并保留模型名/日期/调用记录。在此之前，能力地图的 `composition-ai` 行保持 `partial`。

## 三个 claim 词，别混用

站点每个 AI 页都标着一个 `claim`，含义是**证据等级**，不是宣传强度：

- **`measure`** — 数字是从真实文件里量出来的，可复算（`scripts/gen-cases-metrics.mjs`）。
- **`compile`** — 产物能被解析 / 编译通过，并且已接线；但**没有**自动化证据证明它在浏览器里跑过。
- **`execute`** — 真的跑过，且有 e2e 断言背书。

规则只有一条：**「跑过的才叫 execute」**。所以：

- **子站一律封顶 `compile`**：S28 起 es-pc / es-eui 有 subsite e2e project（只跑 `subsites.spec.ts` 的通用断言），但 AI 画廊/案例 e2e 只在主站 `ai-gallery-docs` project 跑，所以子站 AI 页不认领 execute；
- **`flagship-approval` / `purchase-approval` 当前 `compile`**：无浏览器 e2e，只有静态守卫；补 e2e 后再抬 execute（守卫 `check-ai-cases` 会校验）；
- `/#/native-vs-ai` 连 `compile` 都只算「源码可解析」：它是一页**数字与源码**，没有可执行的产物，
  所以它标 `measure + compile`，并在页面里明写「本页不认领 execute」。

## 数字从哪来

`/#/native-vs-ai` 与 `/#/cases` 的成本对照表都**不手写百分比**：

- 场景实现：`docs/examples/native/<场景>.vue` 与 `docs/examples/es/<场景>.vue`，两侧同一功能范围、无省略号；
- 度量：`scripts/gen-cases-metrics.mjs` 用同一套计数器量四个口径 —— 非空行 / 模板事件绑定 / 自写函数 / `v-if` 分支；
- 产物：`docs/cases/cases-metrics.json`（页面读它）+ `docs/cases/generated/native-vs-ai-sources.js`（三栏原文）；
- 守卫：`npm run cases:metrics:check` 重算比对，示例改了而产物没更新就红。

一处刻意的「不吹」：AI 产物那一栏的行数是**不降反升**的（JSON 逐标量一行）。页面把这一栏明写成
「不当作优点」—— 换个序列化风格数字就会变，物理行数不是复杂度信号。真正可比的是事件 / 函数 /
`v-if` 三项归零，以及「一份产物三端跑」。

## 漂移观测（模型升级后先看这个）

案例页展示的产物是「某次模型写过这版配置」，不是「模型必然写出这版」。所以有一个**非门禁**的夜间作业：

```bash
# 探针：只观测一个案例（约 30 s）
npm run drift:ai-cases -- --limit 1

# 全量
npm run drift:ai-cases
```

它用**当前模型**重跑同一段 NL→config，与冻结配置做结构距离（字段集合 / 动作集合 / 弹窗键集合 /
四项字段旋钮），报告写到 `drift-report/ai-case-drift.json`。

- 报告**不入库、不发布**：`drift-report/` 已 gitignore，CI 只把它上传成 artifact；
- **不做门禁**：模型与中继都会抖，漂移变红只会教会大家忽略红色；
- 用法：换模型 / 换中继之后先读漂移报告，再决定要不要重生成案例（而不是凭「页面还绿着」判断）。

## 新增一个 AI 案例

1. 用工具或模型产出配置，落进 `docs/cases/generated/<id>.json`（纯 JSON，无函数值）；
2. 在 `docs/cases/ai-cases.json` 里登记：`id` / `origin`（ai/config/handcrafted）/ `shape` / `mode` / `targets` / `claim` / `sites`（逐站）/ `e2e[]` / `artifacts` / `replay`（能机械重放的写 `frozen-config`；composition@4 冻结 intent 写 `composition-plan` + `artifacts.files`；不能的写清原因）；
3. `npm run ai:check` 与 `npm run check:ai-cases -- --strict-coverage` 必须绿 —— 画廊与详情页都是
   manifest 驱动的，登记完不用改页面；
4. 想让 claim 抬到 `execute`：给该案例补一条 e2e，并在 manifest 的 `e2e[]` 里登记。

## 已知边界（如实）

- **`es-pc` / `es-eui` 有 subsite e2e project（只测通用可达性）**：AI 画廊/案例 e2e 不在子站 project 里，所以子站 AI 页主张封顶 `compile`；
- **模型那一步不可重放**：可机械重放的只有「产物 → 渲染」这一段；
- **渲染器的成本不在任何一栏里**：声明式的行数优势来自「把复杂度搬进渲染器」，那是 es-plus 自己的
  代码库，按页摊薄但确实存在；
- **`/#/native-vs-ai` 的第三栏不是严格同场景产物**：它是同能力的**超集**（多查询项 / 多列 / 多弹窗），
  偏差方向对 AI 不利，所以保留；
- **片段单独拼装 vs 组合**：`fragment-dashboard` 的片段之间靠既有组件属性接线（宿主自取数/排版）；需要跨片段自动接线时用 `useComposition` / `generate_composition`（composition@4，见组合指南 `/guide/composition`、`/demos/composition` 与 `/advanced/use-composition`）——「没有编排契约」不再是事实。
- **AI 组合（模型写 composition intent）仍无真实取证**：画廊现有 composition@4 案例是 `origin=config`（手写 intent）；组合 eval 24 条计划是手写冻结语料。不要把它当「模型能写组合 intent」的证据；该结论需要真实模型会话 + 冻结记录。
- **es-eui 的 composition 案例**：Vue 2.6.14 + `@vue/composition-api` 下 as-is `not-runnable-as-is`；但 C 映射版（`vue$`→`@es-plus/vue2/vue26` + `typescript:false`）已在 es-eui `/demos/composition` 真实运行（withMapping verified，`subsites.spec.ts`）。画廊 claim 按子站守则仍标 `compile`，不冒充主站 `execute`；详情/边界指向映射页与主站运行页。
- **`verify_artifact` 只判结构、不判语义**：`esplus.verify@1` 校验文件形状、唯一/安全相对路径、`target`/`mode`、`.vue` 的 `<template>/<script>` 结构与宿主提供的 `compileLog` 错误签名；它**不**证明配置语义正确、**不**渲染页面、**不**调用模型，也不写盘。语义/运行正确性由 e2e + 人工/宿主验证负责（`compile` → `execute` 抬级必须在 manifest 登记 e2e）。
- **组合信封指纹仍是 FNV，不是 SHA-256**：`artifact@3` 的节点信封指纹已换 64 位 SHA-256；**组合自身 @3/@4 的 `fingerprint` 仍是 16 位 FNV**（契约未升版），只作「同产物是否变化」的检测，不能当内容寻址/防篡改哈希；要换 SHA-256 需 composition 契约升版。
- **`patch@1` / `esplus-handoff@1` 只覆盖 CRUD**：`patch@1` 作用于 `StructuredCrudConfig`，`handoff` 面向 CRUD 场景；不要据此推断任意 composition / 任意 schema 的 patch 或 handoff 能力。
