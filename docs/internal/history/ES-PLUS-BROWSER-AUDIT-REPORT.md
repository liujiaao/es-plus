# ES-Plus 三站点自动化浏览器审查报告（2026-12-18）

- 审查基线：`HEAD 8446b745`（P1 预览 v2 已获用户审批）；审查期间并行改动（P2 文档/AI 案例/迁移/benchmark/本报告修复）已记录在各子报告与 §5。
- 工具：Playwright（Chromium）自动化脚本；`axe-core` 未安装且本环境无外网（CDN 下载失败），a11y 使用自建 DOM/对比度/目标尺寸规则 + 人工 triage，**不是 axe 全量结论**。
- 证据与完整子报告（本地、`.gitignore`）：
  - 主站：`.tmp-eval/browser-audit/main/REPORT.md`（31KB；283 张截图、data/、scripts/）；覆盖 **117 个 URL**（21 静态 + 指南/组件/高级/案例/画廊/组合等动态页）。
  - 子站：`.tmp-eval/browser-audit/sub/REPORT.md`（52KB；50 张截图、41 个可重跑脚本、49 份 JSON）；覆盖 es-pc 34 次路由加载、es-eui 42 次（含重定向与 404），逐项点击导航 29/29、38/38。
  - a11y：`.tmp-eval/a11y/a11y-report.md` + `results.json`（自建规则，172 页：主站 117 / es-pc 23 / es-eui 32）。
  - 修复验证：`.tmp-eval/verify-audit-fixes*.mjs`、e2e 见 §4。

## 1. 结论摘要

- **P0（1 项，已修并验证）**：es-eui 390px 移动端不可用 —— 布局视口被内容 min-content 撑到 **1120px**（首页）/2044px（`/guide/recipes`），28/41 路由横向溢出，`.nav-toggle` 在 x=1064 点不到。根因是 es-eui 首页/文档中存在不可收缩的网格与 `white-space:pre` 代码块；`@media` 已按设备宽生效但布局视口被撑开。修复后 **390 下全部路由 `innerWidth=390 / scrollWidth=390`**，菜单可点开（390 宽面板），已加 e2e。
- **主站 P1（4 项：3 修 1 外部）**：
  1. **M-01 mock httpRequest 泄漏（已修 + e2e）**：`/demos/composition` → `/advanced/use-composition` → `/fragment-dashboard` 会拿到已卸载的 OrderOps mock → 看板 0 行 + pageerror。根因：生成页/手写页在 setup 捕获 `prevRequest`，卸载顺序使后者恢复成已卸载 mock。改用 `mock-ops` 的**请求栈** `installMockRequest`（出栈按栈顶恢复）；复现路径现为 37 条命中/8 行、无 pageerror；`composition-demo.spec.ts` 新增回归。
  2. **M-02 `/guide/migration` 无 h1（已修）**：`migration.md` 带 UTF-8 BOM，`# 迁移指南` 未识别为标题。已去 BOM，`doc-content.ts` 加载时统一 strip BOM，`check-eol-hygiene` 新增 BOM 门禁。
  3. **M-03 go-live-checklist 相对链接 `comparison.md`（已修）**：直连 404/退出 SPA → 改 `/guide/comparison`。
  4. **M-04 3 个 GitHub blob 外链 404（外部，待 push）**：`GUARDS-INDEX.md`、`recipes.md`、`go-live-checklist.md` 指向本地 HEAD 有、`origin/master` 还没有的文件；本轮提交并 push 后自然消失。当前未 push。
- **子站 P1（已修 5 项，2 项外部/待决策）**：
  - es-pc 弹窗内 AntDV 下拉被盖（z 1050 vs es-dialog 2001，三页实锤）→ `global.css` 把 `.ant-select-dropdown/.ant-dropdown/...` 抬到 2100；`elementFromPoint` 命中下拉项，鼠标可选（键盘原本可选）。
  - es-pc 横幅「安装说明」全站 404（`/guide/installation` 在本站不存在）→ `/guide`（e2e）。
  - es-pc `/fragment-dashboard` 行「查看」按钮无效 → ResultTable 发 `row-action`，宿主补 `@row-action` 打开同一弹窗（e2e）；主站同文件同修。
  - es-eui 左栏 16 处双高亮 → `/guide`（介绍）与 `/ai-gallery` 加 `exact`；`/guide/*` 与画廊子路径只高亮当前项（验证 + e2e）。
  - es-eui `/quickstart` 不诚实 + CTA 错 → 加 Vue 2.6 边界说明（运行时/手写可用；生成产物 2.7 形状 + TS；案例 ③④ target=vue3）；组合 CTA 改指主站 `/demos/composition`（不再落「高级联动组合」）。
  - es-eui 13 个 `/guide/*` canonical 落到首页 → 仅主站有文章预渲染；`site-seo.js` 的 `selfUrl` 对子站文章页改用 hash 地址（验证 `https://esui.esplus-ai.com/#/guide/installation`）。
  - **生产主站仍是旧版（外部/发布阻塞）**：子站 50 个主站外链在 v2 router 全部有效，但线上主站 52 个实测 URL 中 8 个 404（`/demos/composition`、`/two-routes`、`/capabilities`、`/demos/crud`、`/guide/composition`、`/advanced/use-composition`、`/guide/ai-delivery`、`/demos/composition#intent`）。**需先发布主站 v2**；不在本轮权限/范围（未部署）。
  - es-eui `/components` 无面包屑/TOC/上下篇（在 DOC_NAV 却走顶层路由，不经 DocShell）→ 未修，列 P2 后续。
- **P2/P3（余项见各子报告 §2；未修的列 §6）**：包括 `/capabilities` 默认按域（用户已审批的设计，保留）、`/ai-crud` 预设不自动切预览、画廊「可机械重放」无回放入口、面包屑中间层不可点、英文 54 页未译（其中 38 页无提示）、es-pc markdown 页缺复制、重复 DOM id、导航无 `aria-current`/侧栏 aria-label、Element UI 分页无可访问名等。

## 2. 已核对正常（抽样/全量）

- 主站 63/63（审查脚本口径）与 117/117 URL 可打开；直接加载 0 console/pageerror/4xx/5xx/破图/横向溢出（外部统计与外部数据源除外）；顶栏 7、侧栏 45、页脚 18 项逐项点击/激活/落点正确；搜索（Ctrl+K/Enter/空态/7 查询 0 死路）、TOC/上下篇/面包屑/回顶、主题/语言/切站/404/移动抽屉正常；11 个交互场景 0 失败（CRUD 11 步、组合 13 步、AI 工坊回放、画廊筛选/新案例、QuickStart 展开、能力筛选/空态、旗舰弹窗、Playground Monaco、cases、two-routes）；390+暗色 63 页 0 溢出 0 运行错。
- 子站：es-pc 30 / es-eui 38 静态页 + 画廊详请 + 404 可达；7 组同名同序；逐项点击 29/29、38/38；重定向 4/4；搜索/切站/页脚/主题/语言/Playground；es-pc 组合工作台 31/33 项（6 行/查询/编辑/guard/图表/refresh/debug 三视图/verify:true/生成物 tabs/复制下载/边界）；es-eui 首页与 fragment-dashboard 如实「不可运行/compile」；es-eui 弹窗内 Element UI 下拉鼠标可用；es-pc 移动 33 路由 0 溢出、抽屉正常。
- 子站第三方数据（fakestoreapi/jsonplaceholder/dummyjson）、GoatCounter 超时、外链 404 不计为站点缺陷（GitHub 404 单列 M-04）。

## 3. a11y 深查（自建规则；非 axe）

- 方法：遍历可见文本节点按最近不透明背景算 WCAG 对比度（4.5/3.0）；heading 跳级；h1 数；landmark；img alt；可访问名；表单标签；重复 id；非 inline 目标 <24px。**axe 未安装、无外网，未跑 axe 专有规则；键盘全链路/读屏/暗色对比度未覆盖**。
- 结果（修复后）：主站 117 页 → 对比度命中 **62 页**（修复前 115）、accessible-name 1 页（修复前 116）、heading-order 0（前 11）、img-alt 0（前 1）、重复 id 0（前 9）；es-pc 23 页 → 对比度 23、target 23、表单/可访问名/重复 id 若干；es-eui 32 页 → 对比度 25（前 32）、heading-order 9、target 32。
- 本轮已做的 a11y 修复：
  - 文本链接/导航/激活/悬停等 `color: var(--es-brand-primary)`（#3b82f6，白底 3.68:1）→ `--es-brand-strong`（#2563eb，5.17:1），涉及 `docs/theme` 与三站 55 个文件（含 composition/示例/首页）；token 与 theme 校验绿；主站对比度命中 115→62 页。
  - 主站 GitHub 图标链接补 `aria-label` + 32px 点击区；三站发布态关闭按钮 ≥24px 点击区（`--es-space-4`）；AI 实演输入/预览控件补可访问名；组件示例头像补 `alt`；Playground/组件/高级标题层级与 `CodePlayground` 重复 tab id 修复。
- 仍存（列 P2）：Element UI/AntDV 库内小目标与分页按钮无 accessible name（上游）；部分表单控件只有 placeholder（AI 实演/库内输入）；`/components` 等模板层级 heading 跳级；重复 DOM id（es-pc/es-eui 组件示例多实例）；少量对比度（Element 标签绿/红、muted 次要文字等；需按组件库/设计决策逐项处理）。完整清单见 a11y results 与子报告。

## 4. 修复验证

| 项 | 结果 |
| --- | --- |
| `check:consistency` | **201/201**（2026-12-18 修复后） |
| 主站 e2e（ai-gallery 20 + ai-crud + composition-demo 6 + crud-demo 6 + guide-pages 7 + layout 10） | **56 passed** |
| es-pc e2e（subsites 5 相关 + pc-composition 1） | **6 passed（1 skipped）** |
| es-eui e2e（subsites 含新增移动端回归 5） | **5 passed（1 skipped）** |
| 移动端 es-eui 27 条 sitemap 路由 | `inner/scrollWidth=390`（修复前 28/41 溢出；`/guide/i18n` 也修） |
| 手写→片段看板路径（M-01） | 37 条命中/8 行、无 pageerror（修复前 0 行） |
| es-pc 弹窗下拉命中 | `elementFromPoint` 命中 `.ant-select-item-option`，z=2100（修复前被 modal 盖住） |
| 首页高度 | 4,979px（≤5,000 门禁） |
| 包体积（fresh 构建） | docs 493.3 / es-pc 638.2 / es-eui 297.3 KB gz；回归线 500/650/305；`check:bundle-budget` 绿（目标 300/400/400 仍未达成，已知库侧债务） |
| e2e 新增 | `composition-demo.spec.ts` mock 泄漏回归；`subsites.spec.ts` es-eui 移动端/左栏/canonical/quickstart、es-pc 横幅/片段/菜单高亮回归 |

复跑命令：`node scripts/check-consistency.mjs`；`npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=ai-gallery-docs ...`；`--project=subsite-pc|subsite-eui`；脚本见 evidence 目录。

## 5. 本轮审查期间并行 P2 改动（已并入）

`docs/why-es-plus.md`（中/英）重写、`comparison(.en)`/`roadmap(.en)` 精修与英文注册；AI 画廊第 11 例 `order-ops-composition`（**origin=config**，非 AI；composition-plan 可重放）；`migration.md` 真实迁移案例（`legacy-erp-api`，e2e 1 passed）；`benchmark.md` 2026-12-18 重建口径与 eval 对账；Vue2 评审报告与文档口径对齐；详见 `ES-PLUS-P2-AND-AUDIT-CLOSURE-2026-12-18.md`。

## 6. 未修 / 延后 / 外部事项

- **未修 P1**：es-eui `/components` 无文档 chrome；生产主站 v2 未发布导致 8 个子站外链实网 404（发布动作，需用户/部署流程；`audit-external-live.mjs` 可作发布 gate）；GitHub blob 404 待 push（M-04）。
- **P2 未修**：`/ai-crud` 预设不自动切预览/无下载；画廊卡片「可机械重放」无回放入口；`/capabilities` 默认域（已审批设计，保留）；面包屑中间层不可点；es-pc 8 个 markdown 页/es-eui markdown 缺复制与统一 chrome；`/svg-icon` 图片 alt；es-pc 首 Tab 被横幅抢占（skip link 非第一站）；es-eui 元素分页/步进无 accessible name（上游）；重复 DOM id（多实例示例）；导航 `aria-current`/侧栏 aria-label；英文 54 页未译（P2 英文核心页只完成 why/comparison/roadmap；guide/component 页未译，38 页无提示）；CLS（dev 量测 63 页 >0.1，未当缺陷）；外网数据源；Firefox/Safari、录屏播放未测。
- **Vue2 组合**：见 `ES-PLUS-VUE2-COMPOSITION-REVIEW.md`；本轮只评审与文档口径对齐，**未改源码**；P0（@4 `components` 缺失、TS 契约、target 继承）与 A/C/D 选择待用户决定。
- **外部/发布**：三站线上仍是旧构建（roadmap 已如实写）；不发布、不部署；AI 中继 403 `origin_not_allowed`（p2-ai-case 探测：健康检查 200，`/v1/chat/completions` 对同源/各 Origin 均 403）需另查 EdgeOne/`ALLOWED_ORIGINS`；真实 AI 组合 origin 取证仍需凭据/中继修复。
