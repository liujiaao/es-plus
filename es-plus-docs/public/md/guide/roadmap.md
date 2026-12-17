---
title: '路线图与版本策略'
route: '/guide/roadmap'
canonical: 'https://main.esplus-ai.com/guide/roadmap/'
source: 'es-plus-docs/src/docs/roadmap.md'
type: 'guide'
---
# 路线图与版本策略

这一页回答两个问题：「接下来做什么」和「版本号怎么走」。原则只有一条 —— **写在这里的事要么有守卫脚本，要么有明确的验收口径**；没有验收口径的想法不进路线图，因为它无法被完成，只能被遗忘。

## 三条工作原则

1. **可验证优先。** 一个功能合入时如果没有任何脚本能判它「坏了」，那它下一次坏掉时也没人知道。仓库现在的守卫清单比功能清单长，这是刻意的。
2. **数字必须带口径。** 对外说的每个数字都要有来源文件、测量方法与日期。站点的数字由 `npm run check:site-claims` 与源码对账，不一致就红。
3. **没做完的部分要写出来。** 「主站首屏 449 KB，目标 300 KB，最大的一块是渲染端组件本身；es-pc 604.9 的底在库侧的图标与 antd」比「性能优异」有用。

## 已经落地的事（可逐项验证）

| 能力 | 验收它的是 | 说明 |
|---|---|---|
| 每个内容页一份静态 HTML | `npm run check:prerender` | 构建期生成 `/guide/x/`、`/components/x/`、`/advanced/x/`，深链 200，正文来自站点同一渲染器 |
| 每页 canonical + 结构化数据 | `npm run check:site-seo`、`npm run check:page-meta` | 文章类路径式地址与 sitemap / llms / JSON-LD 四处同口径 |
| AI 可读的文档 | `npm run check:llms` | 根目录 `llms.txt` 索引 + 每页 markdown 镜像，取自同一份源 |
| 首屏预算 | `npm run check:bundle-budget`、`npm run check:bundle-sources` | 前者对三站构建产物称重（含「首屏闭包里不许出现 vxe 的块」），后者在源码层挡「换一行 import 就多 300 KB」、vxe 被引回入口、「模板用了某个 Element Plus / Element UI / Ant Design Vue 标签却没在清单里注册」、以及「指南正文/搜索索引被静态 import 回入口」 |
| 指南正文与搜索索引按需 | `npm run check:bundle-sources` | 正文按 slug 惰性取（`docs/doc-content.ts`），搜索索引（fuse + 全部正文）第一次打开搜索才下载；三处 slug 清单必须一致 |
| vxe 三站按需 | `npm run check:bundle-sources`、`npm run check:bundle-budget` | 主站与两个子站各有 `utils/vxe-loader`；清单从「哪些示例/案例写了 `engine: 'vxe'`」反查，少一条就红；产物层再挡住「样式表把它拽回首屏」 |
| 三站一致的动效语言 | `npm run check:motion` | 120 / 180 / 240ms 三个 token，禁 `transition: all`、禁对布局属性做过渡 |
| 三站一致的页脚与导航 | `npm run check:site-nav`、`npm run check:nav-coverage` | 导航里的每一条都得落到真实路由，每个路由都得有入口 |
| 全站搜索覆盖 | `npm run check:search-index` | 路由 ↔ 索引**双向**闭包：每个内容页都要可搜，每条搜索结果都要是真页面；组件/高级/案例/AI 案例逐条可搜，标题锚点算法与正文渲染器逐字一致 |
| 可访问性基线 | `npm run check:a11y` | skip link、焦点环、减少动效、25 组配色的 WCAG 对比度、`<html lang>` 跟随语言（英文站不再声明 zh-CN） |
| 生态内容（本页所在的一组） | `npm run check:nav-coverage`、`npm run check:sitemap` | FAQ、对比、基准、路线图、Vue 2 周期、贡献指南 |
| 自由组合（多区块/自定义布局） | `check:composition-contract`、`check:composition-gallery`、`check:composition-eval` | `composition@4`：layout stack/grid/tabs + component/slot + wires/guard + `Page.vue`；`useComposition` 运行时 + debug 三视图；运行中的组合工作台演示列入下一步 |
| AI 可验证交付契约 | `check:artifact-envelope`、`check:patch-roundtrip`、`check:host-protocol`、`check:debug-catalog` | `artifact@3`（SHA-256/regionHashes/generator）、`patch@1`（`$id`/diff/nextHash）、`host-protocol@1`、`verify_artifact`、handoff/eject、错误码目录；站点集中展示页列入下一步 |
| 两条主线的可运行示例 | `check:quickstart-routes`、`check:ai-cases`、`check:ai-evidence`、e2e | 整页 CRUD（旗舰/AI 生成/AI 画廊/AI 工坊/12 个 EsCrudPage 示例）与自由组合（useComposition/片段拼装）；完整故事页与运行中的组合工作台列入下一步 |

完整的守卫清单在仓库 `package.json` 的 `check:*` 脚本与 [GUARDS-INDEX](https://github.com/liujiaao/es-plus/blob/master/docs/internal/GUARDS-INDEX.md) 里 —— 180 余条，每一条的文件头都写了它守的是哪个已发生的缺陷。

## 正在做的事

### 1. 首屏按需引入（vxe 三站、Element Plus、指南正文都已落地）

现状：以 [性能与准确率基准](/guide/benchmark) 的带日期实测为准（2026-12-17 复测：主站 475.2 KB、es-pc 627.8 KB、es-eui 286.1 KB；目标 300 / 400 / 400，均未破回归线；es-eui 已达标）。已经拿走的几笔：

- **vxe-table 344.2 KB（主站）**：只有在 `/advanced/vxe-table` 与 `/ai-gallery/<id>` 才会注册，改的是「路由门前动态 import + 一份要和数据对得上的路由清单」。
- **vxe（两个子站）**：同一笔，es-pc 1027.9 → 683.9、es-eui 667.6 → 325.4。Vue 2 那边是 `Vue.use` 而不是 `app.use`，注册顺序（先 `vxe-pc-ui` 再 `vxe-table`）写进了 `vxe-install.js`。
- **Element Plus 80.8 KB**：`app.use(ElementPlus)` 换成显式的三十来个标签清单（`utils/install-app-plugins.ts`），它的失败模式是**页面看起来正常、某个组件突然不渲染**，所以落地时逐页在浏览器里核对过，并且由守卫扫模板标签对账。
- **Ant Design Vue 71 KB（es-pc）**：`app.use(Antd)` 换成 26 组显式清单（`utils/install-antd.js`）。ADV 的组件带 `install()`，会连子组件一起注册，所以清单与守卫都按**组名**对账。
- **Element UI 51.6 KB（es-eui）**：`Vue.use(ElementUI)` 换成 44 个组件 + 四个服务的显式清单（`utils/install-element.js`），325.4 → 273.8。这一笔与 ADV 那笔**不同构**：Element UI 的主入口是 CommonJS 全量包（216 KB gz，tree-shake 不掉），站点 24 个文件与 `@es-plus/vue2` 自己的 `import { Message } from 'element-ui'` 就算不注册也会被整个装进包 —— 两半（注册方式与 import 方式）一起改走 `element-ui/lib/*` 子路径才生效。
- **指南正文与搜索索引 125.9 KB（主站）**：正文按 slug 惰性取（一次一篇），fuse + 全部正文收进「第一次打开搜索才下载」的 chunk。副作用是本页写多长都不再影响首屏 —— 数字从「约」变回一个数。

全部由 `npm run check:bundle-sources`（源码层）与 `npm run check:bundle-budget`（产物层）守着。口径见 [性能与准确率基准](/guide/benchmark)。剩下的都是**库侧**的底：主站的 element-plus 275.4（`@es-plus/*` 内部直接 import）、es-pc 的 antd 310（adapter-antdv 直接 import）与图标 181.4（`import * as Icons`）—— 站点侧已经改不动，只能靠库改。es-eui 剩下的 273.8 是 Vue 2 + Element UI 的按需部分 + `@es-plus/vue2` 本体（vxe 跟着路由懒加载，不在首屏）。

### 2. 渲染性能的测量装置

现在没有。要落到「基准」两个字上，先要有固定设备、固定浏览器、固定数据规模的装置（首帧耗时、千行表格滚动帧率）。在装置存在之前，这一项不会有数字。

### 3. 生成准确率的语料与尺子

准确率不是模型单方面的成绩，语料与判定口径决定一半。正在做的是让每条判据都能被复读：golden 的每个「没写」与「写了 false」都要有依据，尺子本身的缺陷要有回归测试。当前读数与口径见 [性能与准确率基准](/guide/benchmark)、README 徽章与 `__tests__/golden/last-accuracy.json`；片段拼装看板不含准确率数字。

### 4. 两条主线与 AI 可验证交付的站点展示

正在做：新增「两条主线」总览、整页 CRUD 完整故事页、运行中的自由组合工作台（composition@4 + useComposition + debug + verify；handoff 仅整页 CRUD）、AI 可验证交付页与能力地图；并把首页/导航重排为两条主线优先。已先完成 quickstart 语义修正、AI 案例 origin/per-site claim/replay 纠错与 `check:ai-evidence`；其余随站点下一批变更落地。

## 明确不做的事

- **不做低代码平台**。没有可视化搭建器，没有服务端渲染引擎。JSON 描述 CRUD 页面，渲染在你自己的 Vue 工程里。与 amis 这类「整页 DSL + 平台」的边界见 [与其它方案对比](/guide/comparison)。
- **不引入第二套组件体系**。渲染端就是 Element Plus / Element UI / Ant Design Vue —— 这是「同一份配置三端可用」成立的前提，换掉它等于换掉产品。
- **不承诺未实测的性能数字**。文档里的每个性能说法都要能指向一条命令。
- **整页 CRUD schema 不做任意布局编排**。多区块/自定义布局走组合（`composition@4` 的 stack/grid/tabs + component/slot + `useComposition`）；仪表盘、大屏、自由画布仍不在表达范围里，也不打算扩进去。

## 版本策略

版本与发布由 [changesets](https://github.com/changesets/changesets) 管理，规则写在 `RELEASE.md`。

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
