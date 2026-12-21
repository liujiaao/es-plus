# ES-Plus 2.1.0 发布说明

> 发布日期：**2026-12-18** · 发布渠道：`main` → npm（Trusted Publishing / OIDC）· 消费 **117 份 changesets** · 无 major。
> 配套维护者文档：[RELEASE.md](./RELEASE.md)（发布/部署/回滚/实网 gate 与本次发布记录）。

## 发布状态（先读这一段）

- **npm 已发布**：8 个包于 2026-12-18 发布，已用 `npm view … --registry=https://registry.npmjs.org` 核对；8 个 per-package tag 已推送。
- **MCP 官方 Registry 已发布**：`io.github.liujiaao/es-plus@2.1.0`（`mcp-publisher publish` 成功；2026-12-18 核对 Registry 为 1.5.0 / 2.0.0 / 2.1.0；npm 包 `@es-plus/mcp-server@2.1.0`、website、schema 一致）。
- **GitHub Release 已建**：[`v2.1.0`](https://github.com/liujiaao/es-plus/releases/tag/v2.1.0)（latest；tag target `6a709f25`；发布说明正文为本文件的公开摘要版）。
- **三站已部署并完成实网核对（2026-12-18）**：自定义域（EdgeOne Pages）随 master 推送自动重建并切到 2.1.0；GitHub Pages 由手动 Deploy Docs（run `50254848117`，success，4m6s）更新；**自动 Deploy 已恢复**：C5 Typecheck 绿后 run `50276347883` 自动部署成功。`node scripts/release-live-gate.mjs --retries=3 --wait=20000` → **61/61 通过**（4–7 条非硬警告，最终复跑 7 条：Pages 子路径根绝对资源 404/preload、Pages/自定义域因 base 不同的资源指纹差异、GitHub 直连回退）。证据：`.tmp-eval/release/live-gate.json`、`report-live-gate.md`、[RELEASE.md §10 发布记录](./RELEASE.md#10-发布记录2026-12-18)。
- **CI 状态（维护者）**：**已转绿**。取得 `workflow` scope 后补推 4 个 workflow 改进（remote `6a709f25`）；新 workflow 首跑（`50269669700` / `50269669578`）暴露 5 项并已在 C5（`14fedf93`）修复：core typecheck 相对导入、`tools/list` sourceHash CRLF→LF、docs-build 去掉全站 budget、site-artifacts 先 budget/prerender 后 shells、`create-es-plus` workspace 名；复跑 **Typecheck `50274992006` / E2E `50274991849` 全绿**，自动 Deploy Docs `50276347883` success。详见 [RELEASE.md §10](./RELEASE.md#10-发布记录2026-12-18)。
- **2026-12-19 发布后热修（站点/CI/测试；npm 包仍 2.1.0）**：修复规范域内容层（EdgeOne 只装站点依赖时预渲染器解析 esbuild 失败 → 改为站点解析；构建钩子自动生成 30 篇预渲染 + 91 个 noindex 跳转壳）、路由契约单源（`route-contract`；只有 30 篇预渲染文章是路径 canonical，`/guide/composition` 等静态 Vue 页回 hash）、llms 站点链接回 hash、`/product` 资源 base 感知、2 页 meta description 修污染、`paths` 实网 gate 5 项、eval 新鲜度分层 + `release:preflight`、发布事实单源 `facts.json`、发布残留清理；live gate **66/66**（4 警告：3 个 base 指纹差异 + EdgeOne 软 404 待控制台配置）；CI `50463318333`/`50463318350` 绿、自动 Deploy 成功。
- **2026-12-19 P1 首批（P1-1 / P1-6；未发版）**：部署改为 **E2E + Typecheck 双绿**（Deploy 由 E2E 触发、等待同 SHA Typecheck；手动 dispatch 可应急）；新增 `live-gate.yml`（Deploy 后自动 + 每日定时 + 手动，失败开 issue，自动 gate 实测 **66/66 / 4 警告**）；`ai-relay` 26 测试进 E2E；站点 UX/a11y：能力地图默认全部、`/ai-crud` 自动预览+复制下载、画廊回放入口、Doc/搜索失败态与重试、搜索 ARIA/键盘、导航对比度与 `aria-current`、横幅关闭 24px。**验证**：E2E `50475512769` → Typecheck `50475512790` → Deploy `50476392869` → Live Gate `50477043642`；P1 决策/边界提交 `0453e06b`：E2E `50478511699` → Typecheck `50478511663` → Deploy `50479385950` → Live Gate `50479728032`（66/66，4 警告）；基准刷新 494.9/638.5/298.8 KB；详见 `RELEASE.md` §10.2。
- **2026-12-19 P1-7 落地（AntDV 图标按需注册；npm 2.1.0 未含）**：es-pc 首屏 **638.5 → 479.5 KB gz**（−159.0）；`adapter-antdv` 默认注册 73 个仓库在用图标 + 合法未注册名字惰性加载，新增 `registerAntdIcons`；去掉 antd/icons manualChunks barrel；benchmark 更新为 494.8 / 479.5 / 298.8。**验证**：E2E `50484195487` → Typecheck `50484195474` → Deploy `50484961122` → 自动 Live Gate `50485602089`（66/66，4 警告）；adapter 49 文件/802 测试。**注意**：源码与本站（source adapter）已生效，npm 2.1.0 仍是旧行为，下一版本发布后可用；API 文档已标注。
- **2026-12-19 P2 清理**：根目录历史审计/执行文档归档到 `docs/internal/history/`（15 份 md + 缺陷 xlsx + 索引）；删除 5 份陈旧包级 lock 与 `test-project/`（保留根 + 3 站共 4 份 lock）；根 `engines`/`packageManager`；`check-delivery` 路径同步。**自动 gate 自愈**：首次自动 Live Gate 65/66 失败（es-eui 仍链归档前旧文档，GitHub 404），自动创建 issue #8；修复 `es-eui` 首页与 `migration.md` 链接后复跑。
- **2026-12-19/20 质量收口**：`@es-plus/vue2` 与 `@es-plus/vue3` 均启用 `strict: true`（共修 8 处类型问题）；**`FormItemOption` 统一为 core 单源**（vue3 去掉 30 字段副本与 3 处边界 cast，`check-type-exports`/`check-option-shape`/`check-site-api-drift` 支持 core 别名，mcp-server bundled types 重生成）；vue2 480、vue3 770 tests 通过；删除 `.changeset` 遗留 `es-plus-ui` ignore；`noUncheckedIndexedAccess` 暂不启用（测量见 ADR）。
- **2026-12-19 `<demo>` 富属性修复 / eval 状态**：`<demo name title description />` 现可正确挂载并显示标题/说明（含 `check-code-fence` fixture + layout e2e 23 passed）；`eval-llm.yml` 发现被手动禁用（`disabled_manually`），已重新启用，仍需恢复 401 的模型密钥才能刷新 12-16 的 eval 读数（12-23 到期，`release:preflight` 强校验）。
- **2026-12-20/21 eval 夜间失败（issue #9）**：`401 failed to authenticate API key`（key present，非缺 key）；失败只写 `last-accuracy.failed.json`，徽章/主产物保留 12-16 完整测量；issue #9 已开并附诊断；workflow 修正失败夜提交信息、补 401 HINT，并新增成功自动关闭 issue 步骤。**12-23T14:46Z 到期**，需轮换 key/恢复中继后刷新。
- **2026-12-21 规范域 EdgeOne 重建停更（外部）**：规范域停在 12-19 17:15 UTC 构建（llms 74 条 / `crud-page.en` 缺失 / FAQ 旧），Pages 已 75 条；live gate 新增规范域↔Pages `llms.txt` 条目对账（落后记 warning）以暴露此类停更；需检查 EdgeOne 构建/配额/连接并手动重建。
- **2026-12-19 文档平台决策**：不迁 SSG/框架、不切 history；保持文章路径预渲染 + 非文章 hash 壳；`/en/`+hreflang 留待 SSG spike（验收与条件见 `docs/internal/docs-platform-ssg-decision-2026-12-19.md`）；history 仅显式别名，不提供任意路径回退。
- **2026-12-19/21 P1-5 英文文档（未发版）**：六批共 14 篇（installation / faq / vue2-eol / go-live-checklist / adapter-antdv / schema-setup / permission-i18n / recipes / benchmark / cli / usage / contributing / crud-page / changelog 摘要）+ vue2 C mapping 小节 + getting-started 第三端；**指南英文覆盖 7→21 / 21**（`changelog` 为英文摘要，完整条目仍中文；组件 6 + 高级 3 仍中文）；llms 62→76 条 / 37→51 镜像；FAQ 覆盖清单同步 21。**决策**：不做 `/en/` 路径与 hreflang、不迁 SSG/框架、不切 history（见 `docs/internal/english-routing-decision-2026-12-19.md`、`docs-platform-ssg-decision-2026-12-19.md`）。遗留：`changelog.en` 需随生成页人工同步、组件/高级页、`cli` 运行时中文、SSR 运行时消息中文、`usage`/`crud-page` 的 H1 与侧栏命名差异。

---

## 版本表

| 包 | 旧版本 | **新版本** | 级别 | 本次内容概要 |
|---|---|---|---|---|
| `@es-plus/shared` | 2.0.0 | **2.1.0** | minor | `composition@4`、`patch@1`、`artifact@3`、`host-protocol@1`、`handoff@1`、Vue2 组合 P0+C 等 |
| `@es-plus/mcp-server` | 2.0.0 | **2.1.0** | minor | 工具面 19→**23**（前门 13→**17**）；@4 / patch_config / verify_artifact / claim / eject 等 |
| `@es-plus/cli` | 2.0.0 | **2.1.0** | minor | `es-plus ir`（输出 `CrudPageIR`）、`es-plus patch`（`patch@1` 配置补丁）等 |
| `@es-plus/core` | 1.5.1 | **1.6.0** | minor | 运行时组合支持不透明 `component` 节点；`useComposition.isRef`；组合运行时/派发增强 |
| `@es-plus/vue3` | 1.9.0 | **1.10.0** | minor | 组合契约与类型化句柄、组件契约补齐、整页 CRUD / 组合运行与演示支持 |
| `@es-plus/vue2` | 1.6.1 | **1.7.0** | minor | 新增 `@es-plus/vue2/vue26` 宿主映射；@4 Vue2 Page / target 继承 / `useComposition.isRef`；Vue 2.6 真实运行支持（C 方案） |
| `@es-plus/adapter-antdv` | 1.5.0 | **1.6.0** | minor | 组合 `@4` 三端对齐、Vue2 组合产物相关契约、组件/类型同步 |
| `create-es-plus` | 0.1.2 | **0.2.0** | minor | 脚手架补齐单测与 CLI 边界、修复循环边界文档 |

- `es-plus-ui`（`packages/es-plus-legacy`）仍冻结在 **1.4.0**（stub，已 `npm deprecate`），不随本次发布。
- **勘误（2026-12-19）**：2.0.0 已发布工具面为 full **19** / front-door **13**（`@es-plus/mcp-server@2.0.0` tag 的 `tools-list.snapshot.json` 实测；`migration.md` 同口径）；旧稿写的「19/15」是笔误，已改正。
- 本次**没有 major**；已有 v1.4+ 迁移路径不变（见 [迁移指南](https://main.esplus-ai.com/guide/migration/)）。

## 升级命令

```bash
# 按你的渲染端选一个（@es-plus/core 会作为依赖自动安装；需要直接用 core 时再显式装）
npm install @es-plus/vue3@1.10.0 element-plus @element-plus/icons-vue     # Vue 3 + Element Plus
npm install @es-plus/vue2@1.7.0 element-ui                                # Vue 2 + Element UI
npm install @es-plus/adapter-antdv@1.6.0 ant-design-vue @ant-design/icons-vue dayjs   # Vue 3 + Ant Design Vue

# 可选：CLI / 脚手架 / MCP
npm install -D @es-plus/cli@2.1.0
npx create-es-plus@0.2.0
npx @es-plus/mcp-server@2.1.0        # 现已安装到 2.1.0（23 工具 / 17 前门）

# 直接用 core / shared（通常无需手动装）
npm install @es-plus/core@1.6.0 @es-plus/shared@2.1.0
```

- Vue 2.6 项目还需要 `@vue/composition-api@^1.7.0`（Vue 2.7 不需要）。
- 升级后建议先跑 `npx @es-plus/cli@2.1.0 validate` 与项目自己的类型检查/构建；Vue2 生成产物口径见下方「破坏性变更与注意事项」。

---

## 亮点

### 1. Vue 2 组合支持落地：P0 修复 + C 方案（2.6 映射 / 2.7 原生）

- **新增 `@es-plus/vue2/vue26` 子路径**：default 导出真实 Vue 运行时；43 个命名导出在 Vue 2.6 取自 `@vue/composition-api`、在 2.7 取自 Vue 原生；2.6 在模块求值期幂等安装 polyfill。**主入口不变**，新子路径是纯增量。
- **Vue 2.6 真实运行（C 方案）**：`es-eui` 保持 Vue **2.6.14** + Element UI 2.15.14 + composition-api 1.7.2，通过 `vue$` → `@es-plus/vue2/vue26` 的构建期映射 + `typescript:false`，在 `es-eui /demos/composition` 真实运行组合工作台（6 行数据、查询/重置、编辑 guard、PUT+刷新、图表 refresh、emit、代码 tabs、verify、映射证据、离开恢复 httpRequest）；e2e 覆盖 5 个映射工作台用例。
- **Vue 2.7 原生**：同一生成器产物在 2.7 下用 `typescript:false` 或 TS loader 运行；`vue2-order-ops.spec.ts` 真挂载 e2e（6 passed）。
- **P0 修复**：
  - `@4` Vue2 `Page.vue` 缺 `components` 注册（2.7 也坏的 bug）已修；重名/冲突在 `planV4` 结构化拒绝；
  - `generate_composition` **target 继承**：页面 `target` 注入未显式声明的 fragment intent；显式不同仍报原错误；
  - `useComposition.isRef` + plain handle：Vue 2.6 的 sealed ref 可正确解包（手写组合页在 2.6 可用）；
  - Vue2 target 的 @4 产物带 `VUE2_TARGET_WARNING`（说明 2.6 映射 / 2.7 TS 设置）。
- **能力口径仍诚实**：`composition-three-end` 保持 **partial**；生成组合页在 Vue2 是 Options API 内联派发（不走 `useComposition`，无 debug 快照）；as-is 仍为 `not-runnable-as-is`；2.6 不是开箱即用，需要构建期映射 + `typescript:false`。

### 2. 整页 CRUD / 自由组合两条主线，三站与文档一起落地

- **整页 CRUD**：`/demos/crud`、`/guide/crud-page`；同一份配置/意图 → `Page.vue` + `CrudPageSchema` + `CrudPageIR` + `artifact@3`；`patch@1`（`$id`、`fields[].$id`、`baseHash`/`nextHash`、`stale-base`、rename 判定）。
- **自由组合**：`composition@4`（`Page.vue`：layout `stack/grid/tabs` + `component`/`slot` + `wires`/`guard`）；`useComposition` 运行时与 `debug` 三视图（resolution / wiring / dispatches）；`/demos/composition`、`/guide/composition`、`/advanced/use-composition`。
- **三站**：主站（Vue 3 + Element Plus）与 es-pc（Vue 3 + Ant Design Vue）真实运行生成式组合页；es-eui（Vue 2.6）提供映射组合工作台；三站均有「两条主线」入口、7 组导航与发布态横幅。
- **文档**：`/two-routes`、能力地图 `/capabilities`、`/guide/ai-delivery`、迁移案例 `legacy-erp-api`（config；旧 ERP 契约 `{list,totalCount}` + 独立 `/api/suppliers` 的真实迁移示范）、`/guide/composition`、AI 画廊第 11 例；why / comparison / roadmap 重写（含边界与诚实口径），英文核心 3 篇（why / comparison / roadmap）同步。
- **工具与 CLI**：`@es-plus/mcp-server` 23 工具 / 17 前门（旧 19/13）；`@es-plus/cli` 新增 `es-plus ir`（`es-plus.crud@4` IR 输出）与 `es-plus patch`；`es-plus validate` 等既有命令保持。

### 3. AI 可验证交付闭环随 2.1.0 发布

- **`artifact@3`**：内容 SHA-256、`regionHashes`、`generator` 契约（7 项契约）、host 块不参与指纹。
- **`patch@1`**：`applyConfigPatch` 支持 add/remove/replace/test 子集，返回 `applied/no-change/rejected`、`baseHash`/`nextHash`、`regionHashes`/`changedRegions`/`fieldDiff`（含 renamed）；同一引擎用于 MCP `patch_config` 与 CLI `es-plus patch`。
- **`host-protocol@1`**：`draft → validated → generated → read/patched → verified` 状态机；`verify_artifact` 只判不改（文件形状、唯一且安全的相对路径、target/mode、`<template>`/`<script>`、compileLog 特征）；`handoff@1` 把文件拆成 managed / host 区，宿主改 host 区在重生成时逐字节保留；`esplus_claim` 认领、`esplus_eject` 接管；`region-modified` / `ejected` / `region-claimed` 等冲突拒绝覆盖。
- **`order-ops-composition`（AI 画廊第 11 例）**：`composition@4` 真实运行；`composition-plan` 可重放（产物包 == 重放 == 工作台运行文件，逐字节）；claim 主站 `execute` / es-pc `compile` / es-eui `compile`；verify 7 项；`read_page` 重放；handoff 如实 `no-handoff-meta`。
  - **诚实边界**：该案例 **`origin=config`** —— intent 是手写冻结输入，生成过程 **0 次 LLM 调用**，不冒充 `origin=ai`；真实 `origin=ai` 的冻结组合案例仍缺（需凭据/中继修复，当前 `origin_not_allowed`）。
- **23 tools / 17 front-door**：`verify_artifact`、`patch_config`、`generate_composition`（@4）、`esplus_claim`、`esplus_eject`、`generate_scene`（handoff/base）等随 2.1.0 一起发布；旧发布 2.0.0 只有 19 工具 / 13 前门（2.0.0 tag 的 `tools-list.snapshot.json` 实测）。

### 4. 三站、文档、可访问性与审计修复

- **浏览器审查**：主站 117 URL、es-pc 34 次路由加载、es-eui 42 次（含重定向/404）；修复 es-eui 移动端（390 宽溢出 28/41 → 0、菜单可点）、主站 mock 泄漏、migration BOM/h1、go-live 相对链接、es-pc 弹窗下拉 z-index、横幅 404、片段「查看」、es-eui 双高亮、quickstart 诚实性/CTA、`/guide/*` canonical 等；新增 3 条 e2e 回归。
- **可访问性（自建规则，172 页；未跑 axe/键盘全量）**：主站对比度命中 115 → 62 页、accessible-name 116 → 1、heading-order 11 → 0；es-eui 新映射页定向检查 `h1=1`、heading 无跳级、重复 id 0、`main` landmark、0 pageerror / 0 console.error（Element UI 内部小按钮/输入无 accessible name 为库内既有残余）。
- **文档口径**：why / comparison / roadmap / README / 安装页统一到「Vue2 运行时 + 手写 Options API 支持 2.6/2.7；生成产物是 2.7 形状 + 默认 TS；2.6 需映射 + `typescript:false`」；发布态单源 `docs/product/release-state.json`、三站横幅、能力地图（37 项：verified 25 / partial 4 / roadmap 1 / not-supported 7；`composition-three-end`、`composition-ai`、`crud-backend`、`migration-vue2` 为 partial，`perf-benchmark` 为 roadmap）。
- **benchmark 刷新**：首屏体积按 2026-12-18 发布构建实测；生成准确率沿用 2026-12-16 全量跑批（**本次未复跑**，见下）。

---

## 破坏性变更与注意事项

**没有 major（全部 minor）**。但以下口径会直接影响升级后的行为/预期，请逐条确认：

1. **Vue2 生成产物仍是 Vue 2.7 形状 + 默认 TypeScript**：整页 CRUD、片段、组合页都一样。
   - Vue 2.7 原生：设 `typescript:false` 或提供 TS loader；
   - Vue 2.6：需构建期 `vue$` → `@es-plus/vue2/vue26` 映射 **且** `typescript:false`（C 方案；es-eui `/demos/composition` 已实测）；
   - **as-is（不映射、默认 TS）在 2.6 仍不可运行**（`not-runnable-as-is`：`typescript-default`、`vue-imports`）；2.7 也仍需 TS 设置。
2. **手写 `useComposition` 在 Vue 2.6**：composition-api 的 ref 被 `Object.seal`、补不了 `__v_isRef`，需传 `isRef` 或使用 plain handle；Vue 2.7 原生 ref 不受影响。生成组合页在 Vue2 不走 `useComposition`（Options API 内联派发），没有 debug 快照。
3. **`@es-plus/vue2` 新增子路径 `./vue26` 不破坏现有入口**：主入口字节不变；已有 import、`vxe-types-augment` 等入口不变；`@vue/composition-api` 仍是 peer（2.6 需要；2.7 不需要）。
4. **Vue 2 已 EOL（2023-12-31）**：2.6/2.7 支持面向存量项目；新项目请用 Vue 3。仓库仍保持 Vue 2.6 兼容（C 方案），但这是「映射后支持」，不是「复制即跑」；Vue 2 的方案 A（es-eui 升级到 2.7）本次未做。
5. **`composition-three-end` 仍为 `partial`**：三端是同一契约可编译/运行 + 行为结构契约一致，不是视觉一致、不是字节级相同、不是「只差一行 import」；Vue2 弹窗只支持 `mode:'component'`；@3 legacy Vue2 暂无 warning。
6. **工具面从 19/13 扩到 23/17**：旧工具名与旧形状（如 `generate_composition` 的 `{id, role?, scene, intent}`）继续接受；新能力/新工具见 `/guide/mcp-server` 与 `packages/mcp-server/tools-list.snapshot.json`；`@es-plus/mcp-server` 2.1.0 起 `npx @es-plus/mcp-server` 才拿得到组合/patch/verify/handoff 等能力。
7. **`GENERATOR_VERSION` 升到 2.1.0**：新生成产物的 `generator` 与指纹随版本变化；旧产物不会自动迁移（重新生成即可）；`artifact@3` 的指纹是内容身份，不是防篡改签名。
8. **`es-plus-ui` 不随本次发布**：仍为 1.4.0 stub（已 deprecate）；继续使用旧包名的项目请按迁移指南改到 `@es-plus/vue3` 或 `@es-plus/vue2`。
9. **AI 评测读数未重跑**：`definition95` 等读数仍是 2026-12-16 的 `deepseek-flash` 产物（`artifactSource=local` / `runId=null` 的本地跑批，非 nightly 产出）；不要把 2.1.0 的文档口径当成「重新测过」；复跑需 LLM key / 中继与费用。夜间 `eval-llm.yml` 最近运行失败，待恢复或手动 `npm run eval:llm` 刷新；发版前 `npm run release:preflight` 会以 `--release` 强校验新鲜度（过期 / 不完整 / 指纹不符会硬失败）。

---

## 已知限制与未完成（请与能力地图一起读）

- **Vue2 方案 A（es-eui 升 2.7）未做**；B（生成器双形状）不做。当前 2.6 组合支持 = C 映射路径；2.6 + TS loader 未实测；Vite + 2.6 未实测；仅验证 2.6.14（其它补丁版本未验证）；`component` 路径未单独在 2.6 构建验证。
- **`origin=ai` 的冻结组合案例仍缺**：`order-ops-composition` 是 `origin=config`（手写 intent，0 次 LLM 调用）；真实模型写 composition intent 需要先修复中继/凭据（`origin_not_allowed` 403）。
- **英文覆盖不全**：核心 3 篇（why / comparison / roadmap）已有英文；其余 **54 页**未译（英文站/搜索/llms 仍有缺口）。
- **a11y 残余**：未跑 axe、键盘专项与全量 a11y；Firefox / Safari 未跑；CLS 未测；Element UI / AntDV / Element Plus 内部小目标、标签对比度、重复 id、`aria-current` 等库内残余仍在；es-eui `/components` chrome、es-pc markdown 复制、AI 画廊回放入口等 P2 余项未清。
- **主站与 AntDV 站首屏未达目标线**：2026-12-18 发布构建 **493.3 / 638.4 / 298.1 KB gz**（回归线 500/650/305 已过；目标线 300/400/400，es-eui 已达标）。底在库侧：Element Plus 288.8、AntDV 331.5 + icons 181.4、Element UI 按需 + `@es-plus/vue2` 本体。后续：`adapter-antdv` 图标按需化（预计回收 100 KB+，会改变「任意图标名」契约，需单独评估）、docs 路由元数据/入口拆块、es-eui 首页/导航拆块。
- **性能基准**：渲染性能（首屏耗时 / 滚动帧率 / 大数据量）**未建立测量装置**，`perf-benchmark` 仍为 roadmap；benchmark 页只报可复现的构建体积/准确率/行数，不承诺渲染性能。
- **发布后部署 / 实网 gate**：2026-12-18 已完成（自定义域 + Pages；原 gate 61/61）；**2026-12-19 热修后 66/66 通过**（新增路径层：规范域/Pages 内容页 30 篇、壳页 8×2、llms 42 条链接、软 404；4 警告：3 个 Pages/自定义域 base 指纹差异 + EdgeOne 软 404 待控制台配置）。证据 `.tmp-eval/release/live-gate.json`、`live-gate-2.1.1.log`、`RELEASE.md` §10。
- **外部登记**：MCP 官方 Registry 已发布 `2.1.0`；GitHub Release 已建 [`v2.1.0`](https://github.com/liujiaao/es-plus/releases/tag/v2.1.0)（另保留 8 个 per-package tag）；仓库 homepage 已切 `main.esplus-ai.com`、Discussions 已开启、GoatCounter `es-plus.goatcounter.com` 已可访问；仅 **Social preview** 仍为人工项（GitHub 无公开 API；Settings → Social preview 上传 `docs/brand/social-preview.png`）。以上不影响 npm 与站点。
- **CI 已知项（维护者）**：CI 已转绿（workflow scope 已取得；4 个 workflow 改进 + 首跑修复已推；Typecheck `50274992006` / E2E `50274991849` success；自动 Deploy `50276347883` success）。首跑失败 5 项（core typecheck 相对导入、`tools/list` CRLF 哈希、docs-build 全站 budget、site-artifacts prerender 顺序、`create-es-plus` workspace 名）已修复；详见 [RELEASE.md §9.9 / §10](./RELEASE.md#10-发布记录2026-12-18)。

---

## 验证摘要（2026-12-18）

### 一致性、构建与预算

| 项 | 结果 | 口径/证据 |
|---|---|---|
| `check:consistency` | **201/201** | 本地 15:27 实跑，153.6s；`.tmp-eval/release/consistency-A2.log` |
| 单元/生成器/守卫 | shared 6/6、core 21/21（全量 784）、mcp 468、vue2 480；`check:composition-contract` 48 组、`check:composition-demo` 31 份、`check:ai-cases` 11 例、`check:ai-evidence` 190、`check:delivery` 117 changesets/213 bumps 等 | `ES-PLUS-VUE2-P0C-CLOSURE-2026-12-18.md`；以发布提交重跑为准 |
| 三站首屏 JS（gzip level 9） | **es-plus-docs 493.3 / es-pc 638.4 / es-eui 298.1 KB** | 2026-12-18 发布构建；回归线 500 / 650 / 305；目标线 300 / 400 / 400（前两站未达，es-eui 达标）；`.tmp-eval/release/budget-A.log` |
| 三站构建 | 三站 build 通过；`check:bundle-budget` 过 | `budget-A.log`；`prerender --check` 在 Deploy Docs 中执行 |

> benchmark 页已同步为本次发布构建读数（493.3 / 638.4 / 298.1 KB；不同内容/构建有 ±0.2 KB 波动）。**以发布提交中的 benchmark 页与实际构建日志为准**；三站均未破回归线。

### 浏览器 e2e（本次发布验证范围）

| 范围 | 命令（`__tests__/e2e-runtime/playwright.config.ts`） | 结果 |
|---|---|---|
| 主站 | `--project=ai-gallery-docs` | **68 passed** |
| es-pc | `--project=subsite-pc subsites.spec.ts pc-composition.spec.ts` | **6 passed / 6 skipped** |
| es-eui | `--project=subsite-eui subsites.spec.ts` | **10 passed / 1 skipped**（含 5 个映射工作台用例） |
| Vue2 | `--project=vue2` | **46 passed**（含 `vue2-order-ops.spec.ts` 6 passed） |

- 计数取自 2026-12-18 收口记录 `ES-PLUS-VUE2-P0C-CLOSURE-2026-12-18.md`；**以实跑日志为准**。`skipped` 为按项目/环境跳过，不是失败。
- CI 的 E2E 矩阵（6 组合真实 `vite build`、全量单测、`golden:e2e`）与本地范围不同；本次 CI 状态见 RELEASE.md §9.9。

### 生成准确率（沿用 2026-12-16，未复跑）

- 数据源：`__tests__/golden/last-accuracy.json`；`measuredAt 2026-12-16T14:46:37.615Z`；`deepseek-flash`；baseline v9；`corpusHash 98ead2e9d6c56485`；commit `6bf0912a`；`artifactSource=local` / `runId=null`（本地跑批，非 nightly）；239 例（留出 215）；scoredRows 453；erroredRows 0。
- 主要读数：`definition95` **95.35%**（205/215；含 3 轮内脚本化收敛 23）；首轮零编辑 **84.65%**；`compile` **100%**（453/453）；`typecheck` **99.58%**（238/239）；`vxe` 3/3。四口径（definition95 / scoped zero-edit / core zh·en / en 腿）与弱项见 `/guide/benchmark` 与 `/guide/ai-delivery`。
- **本次未复跑 `eval:llm`**（需 LLM key/中继与费用）；该读数不是业务正确率/可用率保证，也不能换算成工时节省。

### npm 核对命令（请自行复现）

```bash
# 1) 8 包 latest —— 必须显式官方源（本机默认可能是 npmmirror）
for p in @es-plus/shared @es-plus/mcp-server @es-plus/cli @es-plus/core @es-plus/vue3 @es-plus/vue2 @es-plus/adapter-antdv create-es-plus; do
  printf '%-28s %s\n' "$p" "$(npm view "$p" version --registry=https://registry.npmjs.org)"
done
# 预期：2.1.0 / 2.1.0 / 2.1.0 / 1.6.0 / 1.10.0 / 1.7.0 / 1.6.0 / 0.2.0

# 2) 新能力文件在 tarball 内（示例）
npm pack @es-plus/mcp-server@2.1.0 --registry=https://registry.npmjs.org
tar -tf es-plus-mcp-server-2.1.0.tgz | Select-String 'build/tools/(generate-composition|patch-config|verify-artifact|esplus-handoff)|build/host-protocol'
npm pack @es-plus/shared@2.1.0 --registry=https://registry.npmjs.org
tar -tf es-plus-shared-2.1.0.tgz | Select-String 'build/scene/composition-v4|build/scene/artifact|build/config-patch|build/handoff'
npm pack @es-plus/vue2@1.7.0 --registry=https://registry.npmjs.org
tar -tf es-plus-vue2-1.7.0.tgz | Select-String 'dist/vue26'
# 完成后删除生成的 .tgz，勿提交

# 3) 工具面（数据源 + 实网 gate 核对）
#    packages/mcp-server/tools-list.snapshot.json：profiles.front-door 17 / profiles.full 23
#    npm run release:live-gate 会尽量从已发布 tarball 离线起 MCP 实测 tools/list

# 4) tag（8 个 per-package tag）
git ls-remote --tags origin | Select-String '2.1.0|1.6.0|1.10.0|1.7.0|0.2.0'
```

- 本次实测：`@es-plus/core` / `@es-plus/vue3` 的 `latest` dist-tag 曾滞后约 5 分钟（`versions` 与 unpkg 已先可用）；15:44 复核 8 包全部到位。若你验证时仍见旧值，先等 1–5 分钟或检查是否用了镜像源。
- 实网核对（三站页面/横幅/映射页/外链/npm/tarball）由 `npm run release:live-gate` 完成，证据 `.tmp-eval/release/live-gate.json`；本次结果见 [RELEASE.md §10](./RELEASE.md#10-发布记录2026-12-18)。

### 三站 URL

| 站点 | 自定义域 | GitHub Pages 直连 |
|---|---|---|
| 主站（Vue 3 + Element Plus） | https://main.esplus-ai.com/ | https://liujiaao.github.io/es-plus/ |
| es-pc（Vue 3 + Ant Design Vue） | https://antdv.esplus-ai.com/ | https://liujiaao.github.io/es-plus/es-pc/ |
| es-eui（Vue 2 + Element UI） | https://esui.esplus-ai.com/ | https://liujiaao.github.io/es-plus/es-eui/ |

> 三站已于 2026-12-18 切到 2.1.0（自定义域 + GitHub Pages，Deploy Docs `50254848117`）；主站 Pages 直连路径是 `/es-plus/`，仍有根绝对路径资源 404 与 base 导致的指纹差异警告（自定义域不受影响）；以 live gate 证据与发布记录为准。

---

## 致谢与反馈

- 问题/缺陷：<https://github.com/liujiaao/es-plus/issues>；安全披露见 [SECURITY.md](./SECURITY.md)。
- 变更日志：<https://github.com/liujiaao/es-plus/releases>（完整历史）与站内 `/guide/changelog`（由各包 CHANGELOG 生成）。
- 发布/部署过程与回滚：见 [RELEASE.md](./RELEASE.md)。
