# ES-Plus P2 收尾汇总（2026-12-17）

本文件汇总本轮 goal 的**已完成项 + 证据 + 未完成项**。按用户约定：外部发布类事项（publish / CI 远端 /
ai-relay 部署 / 发布三站 / vue2 host locale）**不执行**，集中列在 §3 供人工接手。

## 1. 已完成（按验收口径）

| 项 | 结果 | 关键提交 / 证据 |
| --- | --- | --- |
| 4 项小清理 | patch-row 文档口径、status 尾部历史段落、`RowBtnSchema.hidden`、`visibleWhen` 浏览器 e2e（vue3 + antdv 各 1 条，2 passed / 19.8s） | `9863a623`；e2e 复跑 2 passed |
| eval:llm（deepseek-flash 本地） | 三轮定位：vxe `columnConfig` 缺教学 → 补教学（`VXE_COLUMN_CONFIG_TEACHING`）；en 腿 0 容差误红 → A25 噪声容差；**最终 PASS**：definition95 **95.35%**（205/215；zeroEdit 182 + convergence 23）、coreRate 0.4744、fragments scoped **95.65%**、PRD gate PASS、en 75.8%/91.1%、**vxeConfig 100%（3/3）**；rescore parity 147 字段；基线 **v9** | `e085d12f`、`6bf0912a`、`b15574d4`；`__tests__/golden/last-accuracy.json` / `accuracy-baseline.json` |
| P2-1 `patch@1` + `artifact@3` + `fields[].$id` + patch 入口 | `es-plus.patch@1`（add/remove/replace/test、stale-base、no-change、regionHashes、fieldDiff.renamed）；`artifact@3`（SHA-256、regionHashes 进指纹、generator.version + 7 契约）；`fields[].$id` 只进出处（IR/fieldDiff rename）；CLI `es-plus patch`；MCP `patch_config`（`host.ownership.patch` 指向它） | `6acd4efe`、`e97ec181`、`4886cf3e`、`53f2c08a`、`ea330125` |
| P2-2 `host-protocol@1` | 三个生成工具成功信封带 `host` 块（状态机 / ownership / preflight / runtime / preview / verify / next[] / budget；不参与 fingerprint）；`verify_artifact`（只判不改）；`esplus://host-protocol` 资源；参考闭环（无模型无网络）；`patch_config` 接入 | `3a042e4a`、`ea330125`；`check:host-protocol` **117 项** |
| P2-3a 调试三视图 + 错误码目录 | `useComposition({ debug: true })` → `resolution` / `wiring` / `dispatches`（guard 拦截记 blocked）；`usage.md` 错误码速查；`check:debug-catalog` **19 项** | `073d208e` |
| P2-3b recipes | 主站 `/guide/recipes` **10 个实战配方**（每个含「什么时候用 + 最小配置 + 常见错误 + 上线前要改什么」+ 内联数据）；三站同源（es-pc `/recipes`、es-eui `/guide/recipes` 薄模板 + 生成物）；`check:recipe-catalog` **82 项** | `36253cb6` |
| P2-3b quickstart 双路线 | 单源 `quickstart-cases.json` hero「两条主路、四个案例」+ 第 4 案例「自由组合（useComposition）」；三站首跑页消费同一份 hero/cases；`getting-started.md` 增「两条主路」；`check:quickstart-routes` **70 项** | `a0b571dc` |
| P2-3b 示例单源 / 镜像率 / 自包含 | 组合画廊视图抽共享单源（`docs/product/composition-example/AiComposition.src.vue` + `example:view:gen`）；主站↔es-pc 手写重复行 **487 → 0（-100%）**；`check:example-mirror-rate` **13 项**、`check:example-self-contained` **50 项** | `2c629954` |
| P2-3b 组合 e2e | `composition.spec.ts` **11 条 / 48 断言**（组合画廊全量 18 例、控件联动、checks/verdict、成员矩阵、pageSchema、展开源码、两种下载）；实跑 **11 passed (20.1s)** | `9d156800` |

**最终门禁证据（最新 HEAD 干净工作区）**

- `node scripts/check-consistency.mjs`：**194/194**（耗时 ~142s；含 site / docs / matrix-cases / page-quality 等 14 组）
- `check:guard-wiring`：180 个 check:*（链内 172 / workflow 5 / 登记例外 3）；`docs/internal/GUARDS-INDEX.md` 176 脚本
- 单测：shared + mcp + cli **1725**（`a19` 见 §3）；e2e：composition **11 passed**、visibleWhen **2 passed**
- eval：definition95 **95.35%** / `check:eval-freshness` / `check:artifact-freshness` / `check:ratchet` / `check:rescore-parity`（147 字段）绿
- 交付自检：**111 份 changeset / 209 个 bump**；10 份交付文档；11 个关键生成物

## 2. 最近提交

```
9d156800 test(e2e): P2-3b 组合画廊 e2e 11 条 / 48 断言
2c629954 docs(site): P2-3b 组合示例抽共享单源 + 镜像率/自包含守卫
a0b571dc docs(site): P2-3b quickstart 双路线 + 案例 3→4
36253cb6 docs(site): P2-3b recipes 文档族 — 10 个实战配方，三站同源
ea330125 feat(mcp): P2-1e patch_config 工具 — P2-1 收尾
53f2c08a feat(cli): P2-1d es-plus patch — patch@1 配置补丁入口
4886cf3e feat(shared,core): P2-1c fields[].$id 出处 + fieldDiff.renamed + check:artifact-ref
e97ec181 feat(shared): P2-1b artifact@3 — SHA-256 内容寻址 + regionHashes + generator
3a042e4a feat(mcp): P2-2 host-protocol@1 宿主闭环 + verify_artifact
b15574d4 chore(eval): rerun PASS 95.35% (vxeConfig 100%) + en noise tolerance + re-baseline v9
```

## 3. 未完成项（按约定不做 / 留待人工或后续）

### 3.1 外部项（本轮明确不执行，需人工/账号/环境）

1. **changeset version / publish**：`npm run version` 会消费 111 份 changeset 并把包升版/写 CHANGELOG；发布到 npm 需 registry 权限。
2. **CI 远端**：workflow 文件已就绪（`eval-llm.yml` 等），但未触发远端流水线 / 未验证 GitHub Actions 运行。
3. **ai-relay 部署**：`infra/ai-relay` 未部署（需要目标环境与密钥）。
4. **发布三站**（es-plus-docs / es-pc / es-eui）：未发布到公网域名；`dist` 构建物仅本地生成。三站 `sitemap/robots/llms` 已同步。
5. **vue2 host locale**：属外部宿主/下游事项，本仓未改。

### 3.2 可选 / 非阻塞残留

1. **4 条新路由截图**：P2-3 计划里的配图项未产出（验收未要求）。路由页面已在 e2e/守卫覆盖：`/guide/recipes`、`/ai-gallery/composition`、es-pc `/recipes`、es-eui `/guide/recipes`。若要补截图，需先重新构建 es-pc / es-eui 的 `dist`（当前 dist 早于 recipes 页面）。
2. **「页面壳 / 路由」**：组合页壳由 `composition@4` 的 `Page.vue`（含 layout/tabs/component/slot）承担；三站已有 `/ai-gallery/composition` 路由，主站另有 `/advanced/use-composition` 手写组合页示例，recipes/quickstart 路由已接线。**未新增独立的多页壳/前端路由生成器** —— 若产品需要「生成多页面路由壳」，需单独立项（超出 P2-3b 验收）。
3. **P2-2 成本预算观测**：`host.budget.{maxModelCalls,maxTokens}` 字段已在信封中并有守卫；**eval 产物尚未记录实测成本**（按「先观测后门禁」留待后续一次全量跑批时加入）。
4. **`a19-a20-capability-ledger.spec.ts` 收集问题**：从仓库根跑 `vitest` 时 `../../scripts/feature-coverage.data.mjs` 解析失败，从包目录跑时 `docs/ai/...` 读不到（测试对 cwd 敏感）。与本次改动无关；当前单测口径为 **排除该文件** 的 1725 项，建议后续把该测试的路径改为 `import.meta.url` 解析。
5. **`check:prerender` 不在一致性链**：本地曾因 `es-plus-docs/dist/components/index.html` 陈旧文件失败（已删该构建产物；`dist` 为 gitignore 构建物）。CI/发布前应 `vite build` 后再跑 `prerender:gen`/`check:prerender`。
6. **`docs/ai/feature-coverage.json` 随新视图更新**：新增 `GuideRecipes` 记 D 级（站点骨架/未收录视图）；如后续给 recipes 增同名单源演示可再降级。

## 4. 复跑命令（交接用）

```bash
node scripts/check-consistency.mjs                       # 194/194（需先 build:libs；链内含 build 步骤的地方按现流程）
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=ai-gallery-docs composition.spec.ts
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=vue3-table --project=antdv-table visible-when.spec.ts
node scripts/eval-llm.mjs --require-key --dump-pred .tmp-eval/pred.jsonl   # 本地全量（~1h；需 key + relay + ESPLUS_EVAL_MODEL）
node scripts/check-delivery-complete.mjs
```
