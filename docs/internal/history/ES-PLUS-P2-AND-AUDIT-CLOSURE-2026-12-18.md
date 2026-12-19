# ES-Plus P2 + 浏览器审查 + Vue2 评审 收口总结（2026-12-18）

> 基线：`8446b745`（P1 预览 v2 获用户「全部通过」）。本批完成：剩余 P2（文档/英文/迁移/benchmark/AI 组合案例/a11y）、三站点自动化浏览器审查与修复、Vue2 组合兼容与 2.6 支持独立评审。
> 配套报告：[ES-PLUS-BROWSER-AUDIT-REPORT.md](./ES-PLUS-BROWSER-AUDIT-REPORT.md)、[ES-PLUS-VUE2-COMPOSITION-REVIEW.md](./ES-PLUS-VUE2-COMPOSITION-REVIEW.md)。证据/脚本在本地 `.tmp-eval/`（被 `.gitignore` 忽略）。

## 1. P2 交付

| 项 | 结果 | 关键文件/证据 |
| --- | --- | --- |
| why 精修（中/英） | 中文重写为「两条主线 / 共享底座 / 可验证交付」结构；修复 formtype render、CLI `--mode sfc`/`patch --ops`、`httpRequest` 分页、4 数据源等事实错误；工具面 23/10/3、published 19/15、eval 四口径带 corpusHash/commit、发布态、Vue2 边界；20 锚点/45 链接可落点 | `docs/why-es-plus.md`、`docs/why-es-plus.en.md`、site 镜像、`report-docs-cn/en.md` |
| comparison / roadmap | 状态 25/4/1/7、护城河与边界、P0/P1 已完成、P2 进行中/外部项、Vue2 组合边界、benchmark 引用；英文新增 | `es-plus-docs/src/docs/{comparison,roadmap}{,.en}.md`、`doc-meta.ts`、`doc-registry.ts` |
| 英文核心页 | `why.en` 同步 + `comparison.en` / `roadmap.en` 注册；英文语言切换/路由/搜索/llms（62 条/37 镜像）通过 | `es-plus-docs/public/md/guide/*.en.md`、`llms.txt` |
| AI 组合案例 | 新增 AI 画廊第 11 例 `order-ops-composition`（composition@4 真实运行）：**origin=config**（手写冻结 intent，0 次 LLM 调用；**不冒充 AI**）；`composition-plan` 可重放（逐字节 == 工作台运行文件）；claim 主站 execute / es-pc compile / es-eui compile；verify 7 项、read_page 重放、handoff 如实 `no-handoff-meta`；画廊新增搜索/出处/能力簇筛选、custom 宿主详情 h1/空态修复、三站同步 | `docs/cases/ai-cases.json`（11 例=2 ai/7 config/2 handcrafted）、`docs/cases/ai-generated/order-ops-composition/`、`scripts/gen-ai-composition-case.mjs`、三站 AiGallery 与 AiCompositionCase、`check:ai-cases`/`check:ai-evidence`（187 项） |
| 迁移案例 | 在 `/guide/migration` 增真实案例：`legacy-erp-api`（config）——旧 ERP 契约 `{list,totalCount}` + 独立 `/api/suppliers` 四副本；Before 引真实源码/行号（不编旧代码）；After 配置→artifact→`/ai-gallery/legacy-erp-api`；关键差异/步骤/回退/不覆盖项；es-eui 复用产物 claim=compile；e2e 1 passed | `es-plus-docs/src/docs/migration.md`（+142）、`check:doc-numbers` 新断言、`report-migration-bench.md` |
| benchmark 刷新 | fresh HEAD 首屏 493.2/638.2/297.2 KB gz（旧 dist 475.2 是陈旧构建）；回归线 480→**500**、630→**650**、288→**305**（脚本写 2026-12-18 P1 增量理由）；eval 沿用 2026-12-16 产物并注明未复跑；修正 `core en` 混口径（zh 47.44% / en 52.11%）、`en` 腿 75.79% 单列、死链「实时准确率」→ `/guide/ai-delivery#ad-eval` | `benchmark.md`、`scripts/check-bundle-budget.mjs`、`check:doc-numbers` 断言 5/6 |
| a11y 深查 | 自建规则 172 页（axe 未装/无外网）；修链接对比度（`brand-primary`→`brand-strong`，55 文件）、GitHub aria-label+32px、横幅关闭 ≥24px、AI 实演/头像、标题层级、CodePlayground 重复 id；主站对比度命中 115→62 页、accessible-name 116→1、heading-order 11→0 | `ES-PLUS-BROWSER-AUDIT-REPORT.md` §3、`.tmp-eval/a11y/` |
| 文档口径与 Vue2 评审对齐 | why/comparison/migration/README/es-eui 首页/组合页/指南统一为「2.6=运行时+手写；生成产物（CRUD/片段/组合）=2.7 形状+TS，2.6 需映射或升级；@4 Page 缺 components」 | `ES-PLUS-VUE2-COMPOSITION-REVIEW.md` |

## 2. 浏览器审查（详见独立报告）

- 范围：主站 117 URL；es-pc 34 次路由加载、es-eui 42 次（含重定向/404）；逐项导航点击 29/29、38/38；交互 163+147 项；390 移动 74 路由；a11y 172 页。
- **修复**：P0 es-eui 移动端（布局视口 1120→390、28/41 溢出→0、菜单可点）；主站 mock 泄漏、migration BOM/h1、go-live 相对链接；es-pc 弹窗下拉 z-index、横幅 404、片段「查看」；es-eui 双高亮、quickstart 诚实性/CTA、`/guide/*` canonical；新增 3 条 e2e 回归（mock、es-eui 移动/左栏/canonical/quickstart、es-pc 横幅/片段/菜单）。
- **未修/外部**：GitHub blob 404（待 push）；生产主站仍是旧构建 → 8 个子站外链实网 404（**需先发布主站 v2**，本轮未部署）；es-eui `/components` chrome；AI 中继 `origin_not_allowed`（p2-ai-case 探测）另查；P2 列表见审查报告 §6。

## 3. Vue2 组合兼容评审（详见独立报告）

- **结论**：`not-runnable-as-is` 成立但原因不完整。实际阻塞：① 片段默认 `<script lang="ts">`（es-eui 无 TS 管线，2.6/2.7 都先挂）；② 片段从 `'vue'` 导入 `defineComponent/ref`（2.6 无）；③ **@4 `Page.vue` 缺 `components` 注册（2.7 也坏）**；④ composition-api ref sealed、补不了 `__v_isRef`（只影响手写 `useComposition`）。
- **实测可行**：Vue 2.6.14 + composition-api 1.7.2 + Element UI + 真实 `@es-plus/vue2`，在 (a) `typescript:false`、(b) `vue$`→shim、(c) 修 `components` 三条件下，OrderOps 生成页全交互通过；2.7.16 在 (a)+(c) 下同样通过。
- **口径**：`@es-plus/vue2` 运行时+手写 Options API = 2.6；**所有 Vue2 生成产物（整页 CRUD/片段/组合）是 2.7 形状 + 默认 TS**；仓库 Vue2 e2e 全跑 2.7，唯一 2.6 测试是 mock。
- **推荐**：现在做 P0（~2–3 人日）：修 `components`、TS 契约（JS 宿主 `typescript:false`/TS loader + warning）、`generate_composition` target 继承、compat/文档/能力地图口径、2.7 生成页真挂载 e2e + 守卫；下一步（P1，推荐 C，~3–5 人日，需用户确认是否承诺 2.6 跑生成物）：host shim（`@es-plus/vue2/vue26` 或文档化 alias）+ `typescript:false` + `useComposition.isRef`/plain handle + es-eui 映射版组合演示；备选 A（es-eui 升 2.7，4.5–9 人日，不解决 2.6）；不做 B（生成器双形状）。
- **需用户决策**：① 是否承诺 2.6 跑生成产物（C 或 D）；② es-eui 是否升 2.7（A）；③ TS 契约；④ `@es-plus/vue2` 与 composition-api 依赖策略；⑤ 批准 `components` 修复导致的重生成/指纹变化。
- 本轮**未改源码**（仅评审、文档口径对齐与 spike 证据）。

## 4. 验证

| 项 | 结果 |
| --- | --- |
| `check:consistency` | **201/201** |
| 主站 e2e | **56 passed**（ai-gallery 20、ai-crud、composition-demo 6、crud-demo 6、guide-pages 7、layout 10） |
| es-pc e2e | **6 passed / 1 skipped**（subsites + pc-composition） |
| es-eui e2e | **5 passed / 1 skipped**（subsites，含新增移动端回归） |
| 守卫/生成物 | `check:ai-cases`（11 例）、`check:ai-evidence` 187、`check:bundle-budget`（fresh 493.3/638.2/297.3 vs 500/650/305）、`check:crud-demo`（重生成后 31 文件）、`check:composition-demo` 31 份、`check:site-claims`、`check:doc-numbers`、`check:llms`、`check:guide-pages` 470、`check:subsite-facts` 48、`guards:index` 185、`check:guard-wiring` 187 等 |
| 包体积 | 493.3 / 638.2 / 297.3 KB gz；回归线 500/650/305；目标 300/400/400 未达成（已知库侧：Element Plus 288.8、AntDV 331.5+icons 181.4、Element UI 按需） |

## 5. 未完成 / 外部 / 下一步

1. **Vue2 改造**：等待 §3 决策；P0 修复（`components`/TS/target 继承）可立即排期；A/C 需拍板。
2. **发布/部署**：主站 v2 未上线（子站 8 个外链实网 404）；三站线上仍旧构建；GitHub blob 404 待 push；`audit-external-live.mjs` 可作发布 gate。changesets 116 → 117（本批新增 Vue2 组合 P0+C changeset）；未发布；**未发布**。
3. **AI 组合真实 origin=ai**：仍缺；需凭据/修复中继（`origin_not_allowed` 403）后真实模型写 composition intent → 冻结 → 登记；当前 `order-ops-composition` 诚实标 `origin=config`。
4. **P2 余项**：英文 54 页未译（核心 3 篇已完成）、es-eui `/components` chrome、es-pc markdown 复制、画廊回放入口、`/ai-crud` 预设切预览、a11y 残余（库内小目标/标签对比度/重复 id/aria-current 等）、CLS、Firefox/Safari。
5. **benchmark**：eval 未复跑（需 LLM key/中继）；快照已与 `last-accuracy.json` 对账；下次评测换读数时 `check:doc-numbers` 会要求同步更新 benchmark。
6. **性能优化（后续）**：`adapter-antdv` 的 `icon.ts` 按需化（预计回收 100KB+，需保任意图标名/生成/守卫/e2e）；docs 路由元数据/i18n 入口拆 chunk；es-eui 首页/导航拆块；之后可收紧回归线。
