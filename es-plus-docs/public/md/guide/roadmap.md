---
title: '路线图与版本策略'
route: '/guide/roadmap'
canonical: 'https://main.esplus-ai.com/guide/roadmap/'
source: 'es-plus-docs/src/docs/roadmap.md'
type: 'guide'
---
# 路线图与版本策略

这一页回答三个问题：「已经落地了什么」「接下来做什么」「版本号怎么走」。原则只有一条 —— **写在这里的事要么有守卫脚本，要么有明确的验收口径**；没有验收口径的想法不进路线图，因为它无法被完成，只能被遗忘。

## 三条工作原则

1. **可验证优先。** 一个功能合入时如果没有任何脚本能判它「坏了」，那它下一次坏掉时也没人知道。仓库现在的守卫清单比功能清单长，这是刻意的。
2. **数字必须带口径。** 对外说的每个数字都要有来源文件、测量方法与日期。站点数字由 `npm run check:site-claims` 与源码对账，不一致就红。当前首屏实测以 [性能基准页](/guide/benchmark) 的带日期复测为准（2026-12-18 对 fresh HEAD `8446b745` 重建；三站读数、目标线与回归线以该页为准）。
3. **没做完的部分要写出来。** 「主站首屏高于 300 KB 目标线，最大的一块是渲染端组件本身；es-pc 的底在库侧的图标与 antd；es-eui 已进目标线」比「性能优异」有用。

## 已经落地的事（可逐项验证）

### 本轮 P0 / P1（2026-12-17）

| 批次 | 结果 | 证据 |
|---|---|---|
| P0 口径与证据真实化 | quickstart「两条主路 × 4 案例」；AI 画廊显示 `origin` / 本端 `claim` / `replay`，回放不再把冻结配置说成模型生成；`check:ai-evidence` 对账 | `d7588022`；`quickstart-cases.json`、`docs/cases/ai-cases.json`、`check:quickstart-routes`、`check:ai-evidence` |
| P0 口径 / 发布态 / 子站事实 | 对比页按当前能力与边界重写；三站加发布态横幅与 `release-state.json` 单源（2026-12-18 发布 2.1.0 后切到「已发布」）；es-eui 安装页去掉不存在的 `lib` / `theme-chalk` 按需方案，介绍页数字与版本改正；README 与站点声明带发布态 | `3e32f2a8`；`check:release-state`、`check:subsite-facts`、`check:site-claims` |
| P1 两条主线预览 | 7 组导航；首页双主线实拍；新增 `/two-routes`、`/capabilities`（37 项能力地图）、`/demos/crud`、`/demos/composition`、`/guide/composition`、`/guide/ai-delivery`、`/advanced/use-composition`；整页 CRUD 与组合工作台 e2e；es-pc 组合页真实运行 | `4ae9f6f7`；`check-guide-pages`、`check:composition-*`、`crud-demo.spec.ts`、`composition-demo.spec.ts`、`pc-composition.spec.ts` |
| P1 复审批次 | 首屏双主线实拍；导航组改名；能力地图按域分页；代码折叠；子站两主线与发布态横幅位置修正 | `8446b745`；`docs/product/navigation.json`、`docs/product/shots.json` |

### 更早落地、仍由守卫/评测守着的底座

| 能力 | 验收它的是 | 说明 |
|---|---|---|
| 两条主线完整示例 | `check:guide-pages`、`check:site-data`、e2e | `/two-routes`（决策表/最小代码/完整示例对照/边界）、`/demos/crud`（配置 → Page.vue → IR → artifact → patch → verify）、`/demos/composition`（生成式 composition@4 + 手写 `useComposition` + debug + verify）、`/advanced/use-composition` |
| 自由组合（生成式 + 运行时） | `check:composition-contract`、`check:composition-gallery`、`check:composition-eval`、`check:debug-catalog` | `composition@4`：layout stack/grid/tabs + component/slot + wires/guard + `Page.vue`；`useComposition` 运行时 + debug 三视图；**es-eui Vue 2.6 组合 `not-runnable-as-is`**（能力地图 `composition-three-end` = partial） |
| AI 可验证交付契约 | `check:artifact-envelope`、`check:patch-roundtrip`、`check:host-protocol`、`check:artifact-ref` | `artifact@3`（SHA-256 / regionHashes / generator 契约）、`patch@1`（`$id` / diff / nextHash / stale-base）、`host-protocol@1`、`verify_artifact`、`handoff@1`、`esplus_claim` / `esplus_eject`；**handoff 仅整页 CRUD** |
| 能力地图与状态口径 | `check:guide-pages`、`check:site-data` | 37 项能力 = verified 25 / partial 4 / roadmap 1 / not-supported 7；单源 `docs/product/capability-map.json` |
| AI 案例与证据 | `check:ai-cases`、`check:ai-evidence`、`check:ai-workflows`、`check:composition` | AI 画廊 11 例（origin=ai 2 / config 7 / handcrafted 2；含 `order-ops-composition` 这条 `origin=config` 的 composition@4 冻结案例）；per-site claim 与 replay；工作流覆盖 15 个工具的真实调用记录；`ai-gallery.spec.ts` 按 claim 执行 |
| 评测四口径与基线 | `check:ratchet`、`check:eval-freshness`、`check:rescore-parity`、`check:eval-freshness-leg` | 2026-12-16 全量（deepseek-flash，baseline v9，corpusHash `98ead2e9d6c56485`，artifact commit `6bf0912a`）：语料 239 / 留出 215；四口径与当前读数见 [benchmark](/guide/benchmark) 与 `__tests__/golden/last-accuracy.json`；**不是业务可用率** |
| 首屏预算与按需加载 | `check:bundle-budget`、`check:bundle-sources` | 2026-12-18 对 fresh HEAD `8446b745` 复测（读数、目标与回归线见 [基准页](/guide/benchmark)）：es-eui 已进目标线，主站与 es-pc 未进；vxe / Element Plus / AntDV / Element UI 按需、指南正文与搜索按需；剩余主要是库侧底 |
| 指南与搜索按需 | `check:bundle-sources`、`check:search-index` | 正文按 slug 惰性取（`docs/doc-content.ts`）；搜索索引首次打开搜索才下载；doc-meta / doc-registry / 磁盘三处 slug 一致；组件/高级/案例/AI 案例逐条可搜 |
| 三站同源与 SEO/AI 可读 | `check:site-seo`、`check:page-meta`、`check:llms`、`check:subsite-docs`、`check:subsite-facts` | 每页静态 HTML 外壳与 canonical、sitemap、JSON-LD、`llms.txt` + `.md` 镜像；对比/基准/路线图/Vue2 周期/FAQ/配方/上线清单由主站 markdown 生成到两个子站 |
| 三站一致的基础体验 | `check:site-nav`、`check:nav-coverage`、`check:a11y`、`check:motion`、`check:dark-mode` | 导航每项落到真实路由、每个路由有入口；skip link / 焦点环 / 对比度 / 减少动效；120 / 180 / 240ms 动效 token；搜索覆盖双向闭包 |
| AI 工具面与场景 | `check:tool-surface`、`check:host-protocol`、`check:scene-parity`、`check:artifact-runtime` | `main`：23 工具 / 17 前门 / 10 类 resources / 3 prompts；`front-door` 档 `tools/list` 从 ~354.7 KB 降到 ~29.3 KB；唯一 FRONT DOOR 为 `generate_scene` |

> **P2 之前已收尾的项**（2026-12-17 汇总）：`patch@1` + `artifact@3` + `fields[].$id` + CLI `es-plus patch`、`host-protocol@1` + `verify_artifact`、debug 三视图 + 错误码目录、10 个实战配方（三站同源）、quickstart 双路线、组合示例单源与镜像率归零、组合画廊 e2e 11 条 / 48 断言。更早的交付记录见 `ES-PLUS-P2-CLOSURE-SUMMARY.md`。
>
> 当前守卫面：**187 个 `check:*`**（`check:guard-wiring` 实查：一致性链 179 / workflow 5 / 登记例外 3）；`docs/internal/GUARDS-INDEX.md` 收录全部守卫脚本（`npm run check:guards-index` 守）。完整清单见 `package.json` 与 [GUARDS-INDEX](https://github.com/liujiaao/es-plus/blob/master/docs/internal/GUARDS-INDEX.md)。

## P2 收尾进展（2026-12-17 起；发布后的剩余项见下）

1. **文档线（why / comparison / roadmap + 英文核心页）**：中文 `why-es-plus` 按当前事实重写（两条主线、composition@4 / useComposition、artifact@3 / patch@1 / host-protocol@1 / verify、handoff 仅整页 CRUD、eval 四口径、发布态（2026-12-18 已发布 2.1.0）、工具面 23/17、Vue2 组合边界、迁移边界）；`comparison`、`roadmap` 精修；英文侧新增 `comparison.en.md`、`roadmap.en.md` 并同步 `why-es-plus.en.md`（语言切换、搜索、llms 镜像）。**本批已完成（2026-12-18）**；外部竞品定位的核对日期仍为 2026-12-17，本次发布未再复核，后续更新以官方文档为准。
2. **迁移案例 + benchmark 刷新**：已补可复核的真实迁移案例 —— 「Vue 2 + Element UI 老 ERP 商品页 → es-plus 配置」（[迁移指南](/guide/migration)），基于真实资产 `legacy-erp-api`（`origin=config`，非 AI），含旧契约 / 旧写法、Before/After、证据边界（旧页原始源码不在仓库）、可运行 e2e 与回退步骤；benchmark 已按 2026-12-18 fresh HEAD `8446b745` 复测刷新首屏口径（eval 仍沿用 2026-12-16 产物、未复跑，已如实标注），并修掉「实时准确率看片段看板」类错指。
3. **AI 组合案例**：已补 `order-ops-composition`（composition@4，`origin=config`：手写 intent → 真实 `generate_composition` → 与工作台运行页逐字节一致的产物，可机械重放），AI 画廊现有 11 例（ai 2 / config 7 / handcrafted 2）；没有取得真实模型意图，故**不冒充 `origin=ai`**，`composition-ai` 保持 partial。
4. **Vue2 组合：P0+C 已落地（2026-12-18）**：P0 修 @4 Vue2 Page 缺 `components`、`generate_composition` target 继承、`useComposition.isRef`/plain handle、Vue2 warning；C 方案提供 `@es-plus/vue2/vue26`（host 映射）并在 es-eui 保持 Vue 2.6 真实运行 `/demos/composition`（`typescript:false` + `vue$`→shim，e2e `subsites.spec.ts`）；Vue 2.7 生成页真挂载 e2e `vue2-order-ops.spec.ts` 6 passed。能力地图 `composition-three-end` 仍为 `partial`（2.6/2.7 均需 TS 设置、2.6 还需映射；不是 as-is 开箱即用）；升级 2.7（A）未做。
5. **首屏预算（剩余部分在库侧）**：站点侧已把 vxe、全量 Element Plus / AntDV / Element UI、指南正文与搜索索引移出首屏；2026-12-18 对 fresh HEAD `8446b745` 复测（读数、目标与回归线见 [基准页](/guide/benchmark)）。剩余大头是库侧底（主站 element-plus、es-pc 的 antd 与 icons、es-eui 的 Element UI 按需部分与库本体），站点侧再挤空间有限；es-eui 已进目标线，主站与 es-pc 未进线。
6. **渲染性能测量装置**：目前没有。要落到「基准」两个字上，先要有固定设备、固定浏览器、固定数据规模的装置（首帧耗时、千行表格滚动帧率）。在装置存在之前，这一项不会有数字；能力地图 `perf-benchmark` 标为 roadmap。

## 未完成项与外部项

### 需要人工 / 账号 / 环境（不在本仓库当前环境执行）

1. **消费 changesets 并发版（已完成 2026-12-18）**：`main` 已发布 2.1.0（单源 `docs/product/release-state.json`，`checkedAt: 2026-12-18`，`status: released`）：`@es-plus/shared` 2.1.0、`@es-plus/mcp-server` 2.1.0、`@es-plus/cli` 2.1.0（linked）、`@es-plus/core` 1.6.0、`@es-plus/vue3` 1.10.0、`@es-plus/vue2` 1.7.0、`@es-plus/adapter-antdv` 1.6.0、`create-es-plus` 0.2.0；pending changesets 0；published mcp 为 **23 工具 / 17 前门**，`useComposition` / `patch@1` / `artifact@3` / `composition@4` 等已随包发布。**发布后核对已完成**：npm 8 包 / unpkg / tarball / 23·17 / 8 个 per-package tag、三站部署与实网 gate（61/61）均已核对，证据见 [RELEASE.md](https://github.com/liujiaao/es-plus/blob/master/RELEASE.md) §10 与 `.tmp-eval/release/`。
2. **CI 远端（已核对）**：workflow 文件已就绪并已实际运行 —— Typecheck `50274992006` success、E2E `50274991849` success；Typecheck 绿后自动 Deploy Docs `50276347883` success。此前首跑暴露的 5 项（core typecheck import、`tools/list` CRLF 哈希、docs-build 预算、site-artifacts 顺序、create-es-plus workspace 名）已在 `14fedf93` 修复；详见 RELEASE.md §10。
3. **ai-relay 部署**：`infra/ai-relay` 尚未部署（需要目标环境与密钥）。
4. **三站部署与线上核对（已完成 2026-12-18）**：自定义域（EdgeOne Pages）随 master 推送自动重建并切到 2.1.0；GitHub Pages 由 Deploy Docs run `50254848117` 与自动 Deploy `50276347883` 更新；`node scripts/release-live-gate.mjs --retries=3 --wait=20000` → **61/61 通过**（4–7 条非硬警告：Pages 子路径根绝对资源 404/preload、Pages 与自定义域 base 不同的资源指纹差异、GitHub 直连回退）。剩余非硬项：GitHub Settings → Social preview 需人工上传 `docs/brand/social-preview.png`；Pages 子路径根绝对资源路径可继续收敛（不影响自定义域）。
5. **vue2 host locale**：属外部宿主 / 下游事项，本仓未改。

### 尚未完成的产品 / 工程项

- **AI 组合 origin 案例**：已有 `origin=config` 的 `order-ops-composition`；仍缺 `origin=ai` 的冻结组合案例，`composition-ai` = partial。
- **Vue2 组合（P0+C 已落地）**：`composition-three-end` = partial（2.6 需映射 + `typescript:false`，2.7 原生也需 TS 设置）；es-eui as-is `not-runnable-as-is`，C 映射版 `/demos/composition` 真实运行；生成页无 `useComposition` / debug；升级 2.7（A）未做。
- **真实后端联调 demo**：`crud-backend` = partial；站点示例全部使用本地 mock；`defineCrudService` + 配方 10 给了接法，但没有可运行的真实后端演示。
- **迁移案例与更广的迁移**：P2 已补一个可复核案例（`legacy-erp-api`，见 [迁移指南](/guide/migration)）；`migration-vue2` 仍为 partial —— 只覆盖包重命名、原生 Element → es-plus、Vue2 EOL；无其它 CRUD 框架 / 存量 SFC 自动迁移。
- **渲染性能基准**：`perf-benchmark` = roadmap，没有装置与数字。
- **评测的边界**：单模型（deepseek-flash）、固定 golden 语料（239 / 留出 215）、gold 由人撰写；弱维（permissions 40%、tableBtns 48%、operationColumn 60%、membership 64.65%、dataOptions 52.94%，分母为全部 heldout 行；corpusHash `98ead2e9d6c56485`）与 en 腿仍需补强；`host.budget` 的实测成本尚未记录进 eval 产物。
- **英文覆盖**：核心决策页（why / getting-started / mcp-server / vue2 / migration + 本批 comparison / roadmap）有英文正文；其余指南在英文站显示「本文暂无译文」并回退中文——不是全量翻译。
- **页面壳 / 多页路由生成**：明确不做；`create-es-plus` 是示例脚手架。
- **工程尾巴**：`a19-a20-capability-ledger.spec.ts` cwd 敏感（单测口径排除该文件）；`check:prerender` 不在一致性链（发布前先构建再跑）；`docs/ai/feature-coverage.json` 随新视图维护；`check:eval-freshness` 默认对「产物过期 / commit 落后 HEAD」只警告（master 上也不阻断文档部署），发版前由 `npm run release:preflight` 以 `--release` 强校验（过期 / 不完整 / 指纹不符会硬失败）；当前读数仍为 2026-12-16 本地跑批（`artifactSource=local` / `runId=null`），待夜间 eval 恢复或手动刷新。

## 明确不做的事

- **不做低代码平台**：没有可视化搭建器，没有服务端渲染引擎。JSON 描述 CRUD / 组合页面，渲染在你自己的 Vue 工程里。
- **不引入第二套组件体系**：渲染端就是 Element Plus / Element UI / Ant Design Vue —— 这是「同一份配置三端可用」成立的前提，换掉它等于换掉产品；vxe-table 是可选表格引擎，不是第四套渲染端。
- **不承诺未实测的性能数字**：文档里的每个性能说法都要能指向一条命令；渲染性能在没有装置前保持「没测」。
- **整页 CRUD schema 不做任意布局编排**：多区块 / 受限自定义布局走组合（`composition@4` 的 stack/grid/tabs + component/slot + `useComposition`）；仪表盘、大屏、自由画布、拖拽编排仍不在表达范围里，也不打算扩进去。
- **不做后台外壳 / 多页路由 / 登录 / 菜单 / 路由守卫**：需要完整骨架时用 Admin 模板；ES-Plus 只生成可挂载的 `Page.vue`、片段与组件。
- **不做表单数组 / 子表单**（嵌套仅一层 `children`）、移动端卡片模式、严格键盘网格、像素级三端一致、三套 UI 之外的渲染端、跨请求事务 / 后端鉴权。
- **不做任意自然语言 → 任意 UI / 自由代码 / 业务正确率保证**：AI 只写受约束的配置 / 意图；输出须经 `validate` / `read_page` / `patch` / `verify` 与人工审查。
- **不自动迁移其它 CRUD 框架或存量 SFC 的壳 / 路由 / 组件库**：`ingest_schema` 只吃 OpenAPI JSON、JSON Schema、TypeScript interface、SQL DDL、样例 JSON；迁移范围以 [迁移指南](/guide/migration) 为准。

## 版本策略

版本与发布由 [changesets](https://github.com/changesets/changesets) 管理，规则写在 `RELEASE.md`。

### 当前发布态（单源：`docs/product/release-state.json`，2026-12-18 已发布）

| 项 | 事实 |
|---|---|
| 通道 | `main`；2026-12-18 已发布（released） |
| published 版本 | `@es-plus/shared` 2.1.0、`@es-plus/mcp-server` 2.1.0、`@es-plus/cli` 2.1.0、`@es-plus/vue3` 1.10.0、`@es-plus/vue2` 1.7.0、`@es-plus/adapter-antdv` 1.6.0、`@es-plus/core` 1.6.0、`create-es-plus` 0.2.0 |
| 工具面 | **23 / 17**（full / front-door；main 与 published 一致） |
| pending changesets | **0** |
| 本次发布（2.1.0 + 三站同构建） | 自由组合（`useComposition` / `composition@4`）、`patch@1` / `$id`、`artifact@3`、`host-protocol@1` / `verify_artifact` / `handoff@1` 等已随 npm 发布；两条主线演示、AI 案例 origin / per-site claim / 回放真实化、7 组导航与发布态横幅随三站部署上线 |
| 后续（未完成） | 发布后核对（npm 8 包 / unpkg / tarball / 23·17 / tags、三站部署、实网 gate 61/61）**已完成**（RELEASE.md §10）；仍未完成：Vue2 组合 A（升级 2.7）未做、`origin=ai` 组合案例仍缺、`composition-three-end` 仍为 partial；英文 54 页未译、a11y 残余、主站与 es-pc 首屏未达目标线、渲染性能测量装置未做；eval 读数沿用 2026-12-16 本地跑批（`artifactSource=local` / `runId=null`），待恢复夜间 eval 或手动刷新（发版前 `release:preflight` 会强校验） |

**发布收尾（已完成 / 后续）**：消费 changesets 并升版（已完成 2026-12-18）→ 同步 `GENERATOR_VERSION`、版本脚注、`server.json`、README / 安装页 / 本页（已完成）→ 在 npm / unpkg 核对新能力与 23 工具（已完成）→ 撤下发布前提示并更新线上站点版本（三站部署已完成）→ 三站部署 + 实网 gate（已完成，见 RELEASE.md §10）。发版前先跑 `npm run release:preflight`（发布态 + facts + eval 强校验 + changeset 清零）；未完成项（A、`origin=ai`、渲染性能等）仍以能力地图与上表为准。

### 谁和谁一起走

| 组 | 包 | 规则 |
|---|---|---|
| 联动（`linked`） | `@es-plus/shared`、`@es-plus/mcp-server`、`@es-plus/cli` | 任一包发版，三者自动同步到相同版本号；只有实际变更的包会被发布 |
| 独立版本 | `@es-plus/vue3`、`@es-plus/vue2`、`@es-plus/core`、`@es-plus/adapter-antdv` | 互不影响，各自演进 |
| 冻结 | `es-plus-ui`（`packages/es-plus-legacy`） | 已被 changesets 的 `ignore` 冻结：不再升版、不再发布 |

**三端渲染器的版本号不同不是 bug**：`@es-plus/vue3` 与 `@es-plus/vue2` 的活跃度本就不同，强行同步版本号只会让「这个版本号意味着什么」变得不可读。跨端契约的兼容性由 `packages/shared/src/contract.ts` 与 `npm run check:schema` 守，不由版本号暗示。

Vue 2 端的支持期限、代价与迁移时机单独成页：[Vue 2 支持周期](/guide/vue2-eol)。

### 版本号怎么定

| 变更 | 级别 | 示例 |
|---|---|---|
| 修 bug、文档更新 | `patch` | 1.0.0 → 1.0.1 |
| 新功能、新工具 | `minor` | 1.0.0 → 1.1.0 |
| 破坏性 API 变更 | `major` | 1.0.0 → 2.0.0 |

破坏性 **schema** 变更时，`@es-plus/vue3` 与 `@es-plus/adapter-antdv` 应同步升 major —— 两者共享同一份配置 schema。

### 发布流程

发布由 GitHub Actions 走 npm Trusted Publishing（OIDC）完成，**不在本地 `changeset publish`**（本地 token 的写操作被 registry 限制，必然 403）。流程是：`npx changeset` 记录变更 → `npx changeset version` 升版本并提交 → 在 Actions 里手动触发 Publish。工作流会拒绝「有未消费 changeset」的状态，避免 `changeset publish` 以「无可发布包」退出码 0 造成的假绿灯。细节见 `RELEASE.md`。

### 预发布

`npx changeset pre enter beta` 进入预发布模式，版本形如 `1.1.0-beta.0`；`npx changeset pre exit` 退出。适合需要真实项目先试一轮的改动。

## 怎么影响这份路线图

- 用 bug 报告推开队列前头：能复现的 issue 优先于任何新特性。入口见 [常见问题](/guide/faq) 里的链接。
- 想加一项：先在 issue 里写清**验收口径**（哪条命令、哪个断言、什么数字）。没有验收口径的条目会被挂起，这不是流程官僚 —— 它决定这件事会不会被真的做完。
- 想动手：先读 [贡献指南](/guide/contributing)，尤其是「提交前必须跑什么」那一节。
