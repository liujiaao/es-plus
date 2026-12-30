# ES-Plus 发布与部署 Runbook（维护者）

> 面向维护者。中文为主，保留 npm / GitHub Actions / changesets 的英文术语。
> 适用仓库：`liujiaao/es-plus`（Windows 工作区，分支 `release-live` → 远端 `master`）。
> 本版按 **2.1.0（2026-12-18）** 发布实况重写；2.2.0（2026-12-28）已发布，2.2.1（shared README patch）正在准备，下一次发布沿用流程、替换版本与记录即可。
> 相关文档：[RELEASE-NOTES-2.2.1.md](./RELEASE-NOTES-2.2.1.md) · [RELEASE-NOTES-2.2.0.md](./RELEASE-NOTES-2.2.0.md) · [RELEASE-NOTES-2.1.1.md](./RELEASE-NOTES-2.1.1.md) · [`docs/product/release-state.json`](./docs/product/release-state.json) · [`.github/workflows/publish.yml`](./.github/workflows/publish.yml) · [`.github/workflows/deploy-docs.yml`](./.github/workflows/deploy-docs.yml) · [`docs/internal/deep-analysis-report.md`](./docs/internal/deep-analysis-report.md)（§五 发布链路历史与踩坑）· 本地证据 `.tmp-eval/release/`（gitignored）。

**三条硬约束（先记住）**

1. **发布只走 GitHub Actions 的 OIDC Trusted Publishing**，不在本地 `npm publish` / `changeset publish` —— 本机 npm token 的写操作被 registry 限制，必然 403。
2. **npm 已发布的版本号不能覆盖**。出问题只能 `npm deprecate` + 发 patch，或 72 小时内 `npm unpublish`（有依赖时不可用、能不用就不用）。回滚见 §8。
3. **不得把临时代理、凭据、token、.npmrc 写入仓库**（含 `.tmp-eval/` 之外的任何跟踪文件）。本机代理脚本只允许放在被 gitignore 的 `.tmp-eval/` 下，用完即停；见 §9.1。

发布态的**唯一真源**是 `docs/product/release-state.json`；`check:release-state` 校验它与 README / 入门页 / `GENERATOR_VERSION` / `server.json` 是否一致。注意：**`status: released` 只表示 npm 已发布并核对**，不代表三站已部署或实网 gate 已通过 —— 后两者分别以 Deploy Docs run 与 `.tmp-eval/release/live-gate.json` 为证。

---

## 0.3 2.2.1 批次（2026-12-28，准备中）

| 包 | 2.2.0 | 2.2.1 | 级别 | 说明 |
|---|---:|---:|---|---|
| `@es-plus/shared` | 2.2.0 | **2.2.1** | patch | 补 npm `README.md`（并显式列入 `files`）；`GENERATOR_VERSION` 2.2.1 |
| `@es-plus/mcp-server` / `@es-plus/cli` | 2.2.0 | 2.2.0 | 不变 | linked 组中未变更；不发布 |
| `@es-plus/core` / `@es-plus/vue3` / `@es-plus/vue2` / `@es-plus/adapter-antdv` | 1.7.0 / 1.11.0 / 1.8.0 / 1.8.0 | 不变 | — | 不发布 |
| `create-es-plus` | 0.2.0 | 0.2.0 | 不变 | — |

- **性质**：shared-only 包级 patch；`@es-plus/shared` 2.2.1；工具面仍 23 / 17。
- **changeset**：1 份（`@es-plus/shared` patch）已消费；`release-state= publishing`、`pendingChangesets=0`；`GENERATOR_VERSION` 2.2.1；`server.json` 保持 2.2.0（mcp-server 未升版）。
- **状态**：**尚未发布**。README / 入门页为「master 未发布」；版本已 bump 到 2.2.1；等待审批后执行 Publish，随后再切 released、补 release-history / facts / RELEASE-NOTES-2.2.1 结果。
- **根因背景**：npmjs.com 对部分新发布包不渲染 README（[npm/cli#10570](https://github.com/npm/cli/issues/10570)）；本批只补 shared 的 README，其他包已有 README，不重复发版。npm 页面是否恢复仍取决于 npm 重新索引。
- **本地验证**：`check:release-state` 160 项、`check:consistency` 203/203、`npm test` 全 workspace、三站 build/budget/prerender 通过；tarball 含 `package/README.md`；`release:preflight` 仅 eval 强校验失败。
- **eval**：仍为 2026-12-16 本地跑批；发布前 `release:preflight --release` 仍会硬拦，需负责人明确指示或恢复 key/中继后刷新。

## 0.2 2.2.0 批次（2026-12-28，已发布）

| 包 | 2.1.1 批次 | 2.2.0 | 级别 | 说明 |
|---|---:|---:|---|---|
| `@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` | 2.1.0 | **2.2.0** | minor | verify/evidence、spec/design intake、capability ledger；CLI verify/intake；工具面仍 23 / 17 |
| `@es-plus/core` | 1.6.0 | **1.7.0** | minor | `FormItemOptionOf` / `EsFormModel`，契约类型 46 |
| `@es-plus/vue3` | 1.10.1 | **1.11.0** | minor | 新公共类型导出；loading parity |
| `@es-plus/vue2` | 1.7.1 | **1.8.0** | minor | 新公共类型、SSR/loading parity、vxe parent slot 修复 |
| `@es-plus/adapter-antdv` | 1.7.0 | **1.8.0** | minor | 新公共类型、隔离 SSR/loading parity |
| `create-es-plus` | 0.2.0 | 0.2.0 | 不变 | — |

- **changeset**：2 份（shared/mcp/cli minor；core/vue3/vue2/adapter-antdv minor）已消费；`changeset version` 后版本如上。
- **发布**：Publish run **`52238429636`** success（2026-12-28，5m35s；OIDC）；7 包发布、7 个 per-package tag 推送；version commit `15ae86a6`（`[skip ci]`）。
- **状态**：`docs/product/release-state.json` 已切 `released`；`GENERATOR_VERSION` / `server.json` 2.2.0；npm 已核对。
- **eval 偏差**：eval 读数仍为 2026-12-16 本地跑批；`release:preflight` 的 `--release` 强校验未通过，发布按负责人明确指示先执行（与 2.1.1 批次处理一致）。需恢复 key 后刷新 `npm run eval:llm`，不得手改 `last-accuracy.json`。
- **本地验证（2026-12-28）**：`check:consistency` 203/203、`npm test` 8 workspace 4655、`test:e2e` 6/6、`test:e2e:runtime` 200 passed / 7 skipped、三站 build + budget + prerender 通过；`release:preflight` 仅 eval 强校验失败。
- **发布后验证**：`release:verify-published` 27/27；Deploy Docs success，Pages 已 2.2.0；Live Gate `52250059599` 60/66，6 项失败全部为规范域 EdgeOne 旧构建（issue #10）。详见 [RELEASE-NOTES-2.2.0.md](./RELEASE-NOTES-2.2.0.md) 与 §12。

## 0.1 2.1.1 批次速查（2026-12-21）

| 包 | 2.1.0 系列 | 2.1.1 批次 | 级别 | 说明 |
|---|---:|---:|---|---|
| `@es-plus/adapter-antdv` | 1.6.0 | **1.7.0** | minor | P1-7 图标按需注册 + `registerAntdIcons` |
| `@es-plus/vue2` | 1.7.0 | **1.7.1** | patch | strict 类型收口（纯类型） |
| `@es-plus/vue3` | 1.10.0 | **1.10.1** | patch | strict 类型；`FormItemOption` core 单源 |
| `@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` | 2.1.0 | 2.1.0 | 不变 | linked 组无变更；工具面仍 23 / 17 |
| `@es-plus/core` / `create-es-plus` | 1.6.0 / 0.2.0 | 1.6.0 / 0.2.0 | 不变 | — |

- **性质**：包级批次（不是 2.2.0）；仅 3 个包发布；不发布 `v2.2.0` 伞 tag；无需更新 MCP Registry（mcp-server 仍 2.1.0）。
- **changeset**：2 份（adapter minor；vue2 + vue3 patch）→ `changeset version` → Publish run **50740254913**（success）→ npm 3 包已核对、3 个 per-package tag 已推送。
- **version commit**：`d98aa080`（`[skip ci]`）；**release commit** 见下（本文件 §11 回填）。
- **release-state**：`released @ 2026-12-21`；`release-history` 新增 `2.1.1`（previous `2.1.0`）；`facts.release.version = 2.1.1`；发布说明 `RELEASE-NOTES-2.1.1.md`；发布记录 §11。
- **流程偏差（如实记录）**：version commit 未切 `publishing` / README 未暂回「master 未发布」，而是以 `[skip ci]` 推送版本提交（不触发 CI/Deploy），npm 核对后由 release commit 一次性切 `released` 并更新全部读者面与生成物；release-state 在 npm 核对前保持 2.1.0，没有提前宣称已发布；代价是 version commit 上 release-state 与 package.json 短暂不一致（未部署、未过 CI；Publish 自身 build + typecheck 通过）。`release-history` 与 `check-release-state` 的「版本标签 ≠ mcp-server 版本」已按包级批次语义调整（`2.1.1` 为发布标签；`shared/mcp/cli` 仍 2.1.0）。

## 0. 2.1.0 速查（2026-12-18）

| 包 | 旧版本 | 新版本 | 联动 |
|---|---|---|---|
| `@es-plus/shared` | 2.0.0 | **2.1.0** | linked（shared / mcp-server / cli） |
| `@es-plus/mcp-server` | 2.0.0 | **2.1.0** | linked |
| `@es-plus/cli` | 2.0.0 | **2.1.0** | linked |
| `@es-plus/core` | 1.5.1 | **1.6.0** | 独立 |
| `@es-plus/vue3` | 1.9.0 | **1.10.0** | 独立 |
| `@es-plus/vue2` | 1.6.1 | **1.7.0** | 独立 |
| `@es-plus/adapter-antdv` | 1.5.0 | **1.6.0** | 独立、不在 linked |
| `create-es-plus` | 0.1.2 | **0.2.0** | 独立 |

- 消费 changeset：**117 份**；无 major，全部 minor。
- 工具面：**23 tools / 17 front-door**（旧发布 **19 / 13**；`@es-plus/mcp-server@2.0.0` tag 的 `tools-list.snapshot.json` 实测 full 19 / front-door 13，`migration.md` 同口径；旧稿写的 19/15 是笔误，已勘误，见 §10.2）。
- `GENERATOR_VERSION`：2.0.0 → **2.1.0**；`packages/mcp-server/server.json` 同步 2.1.0。
- 发布日：**2026-12-18**；Publish run：**50249062022**（success）。
- `es-plus-ui`（`packages/es-plus-legacy`）被 changesets `ignore` 冻结在 1.4.0，**不参与发布**，已 `npm deprecate`。
- 本次实际执行与占位见 [§10 发布记录](#10-发布记录2026-12-18)。

**标准顺序（一次发布的主线）**

```
preflight（§2）
  → npx changeset version → 同步版本号 / 生成物 / release-state=publishing（§3）
  → check:consistency + e2e + 三站 build/budget/prerender（§2）
  → version commit → push 到 master
  → Actions → Publish（workflow_dispatch，OIDC）→ 核对 npm 8 包 / tarball / 23·17 / tags（§4）
  → release-state=released + 撤「master 未发布」+ 文档 / 横幅 / 生成物 / 守卫（§7）
  → 收尾 commit → push 到 master
  → Deploy Docs（E2E + Typecheck 双绿后自动，或 workflow_dispatch）→ 三站上线（§5）→ Live Gate 自动复核（§10.2）
  → npm run release:live-gate → 证据落盘（§6）
  → 发布记录补全（§10）
```

---

## 1. 发布机制总览

### 1.1 包与版本联动

- 版本与发布由 [changesets](https://github.com/changesets/changesets) 管理，配置在 `.changeset/config.json`：
  - `linked`: `["@es-plus/shared", "@es-plus/mcp-server", "@es-plus/cli"]` —— 三者版本号保持相同，但只有实际变更的包会被发布。
  - `ignore`: `["es-plus-ui"]` —— 旧包 `es-plus-ui` 冻结在 1.4.0，不再 version / publish。
  - `baseBranch: "master"`、`access: "public"`、`commit: false`。
- `@es-plus/core` / `@es-plus/vue3` / `@es-plus/vue2` / `@es-plus/adapter-antdv` / `create-es-plus` 独立演进。
- 版本号规则：修复 / 文档 = patch；新功能、新工具 = minor；破坏性变更 = major。
- `changesets` 生成的是 **per-package tag**（如 `@es-plus/shared@2.1.0`、`create-es-plus@0.2.0`），**不是 `v2.1.0`**。`changeset publish` 只在本地 `git tag`、**从不 push**，由 Publish workflow 的 `git push origin --tags` 补推。

### 1.2 Publish workflow（`.github/workflows/publish.yml`）

- 唯一触发器：`workflow_dispatch`（不监听 tag push，避免「推 tag → 再发布」回环；旧 `tags: ['v*']` 永远不命中）。
- 权限：`contents: write`（推 tag）+ `id-token: write`（OIDC）。
- 运行环境：`ubuntu-latest`、Node 20、Node 自带 npm 10.8 会被升级为 **`npm@^11.5.0`**（Trusted Publishing 需要 npm ≥ 11.5；**不要改成 `npm@latest`**：npm 12 的 engines 要求 Node ≥ 22，会 EBADENGINE）。
- 步骤与守卫（按序）：
  1. `Assert no npm auth token is configured (OIDC only)`：userconfig / globalconfig / 仓库 `.npmrc` 任一出现 `_authToken` / `_auth` 即失败（OIDC 模式下不得有 token；`setup-node` 也故意不设 `registry-url`）。
  2. `Verify versioning has been done`：`.changeset/*.md`（排除常驻 `README.md`）必须为空，否则失败，避免「没 version 却绿灯没发布」。
  3. `Install`：`npm ci --legacy-peer-deps`。
  4. `Build packages`：`npm run build:packages`（schemas → core → shared → vue3 → vue2 → adapter-antdv → cli → mcp-server → create-es-plus）。
  5. `Typecheck all workspaces`：`npm run typecheck --workspaces --if-present`（把类型错误挡在任何包发布之前）。
  6. `Publish changed packages`：`npx changeset publish`，`NPM_CONFIG_PROVENANCE=true`。
  7. `Push release tags`：`git push origin --tags`。
- **不要**给 workflow 加回 `registry-url` 或任何 token；**不要**本地执行 `npx changeset publish` / `npm publish`。

### 1.3 Deploy Docs workflow（GitHub Pages 镜像；规范域见 §1.4 / §5）

> 先分清两条上线路径：**规范域（`main.esplus-ai.com` 等）由腾讯云 EdgeOne Makers 托管**，不在本 workflow 内；`deploy-docs.yml` 部署的是 **GitHub Pages 镜像**（`liujiaao.github.io/es-plus/`）。两者都要各自部署、各自核对；本次实网基线就出现过「自定义域已是新构建、GitHub Pages 仍是旧构建」的并存状态。

- 触发（2026-12-19 起）：
  - `workflow_run`：`E2E (generated code compiles)` 在 `master` 上 `completed` 且 **conclusion = success** 时触发；作业第一步用 `gh api` 等待同一 `head_sha` 的 `Typecheck` 成功（最多 28 分钟），**两者都绿才构建部署**；任一红 → 不部署；
  - `workflow_dispatch`：手动部署（**跳过等待**，仅用于应急；上线内容仍应是已验证的 commit）。
- **部署前置 = E2E + Typecheck 双绿**：E2E 含 unit tests、生成物编译、runtime e2e、`ai-relay` 26 测试；Typecheck 含 `consistency` / `golden` / `golden-compile` / `docs-build`（三站构建）/ `site-artifacts`（shells / budget / prerender）。旧版只依赖 Typecheck，E2E 红也能部署，已修。
- 上线后复核：`live-gate.yml` 在 `Deploy Docs` 成功后自动运行；另每日 `05:23 UTC` 定时 + `workflow_dispatch`；失败自动开/更新 `[live-gate] 实网发布 gate 失败` issue、成功自动关闭仍 open 的该 issue，证据上传 artifact（2026-12-19 issue #8 首次实战后补齐自动关闭）。
- 权限：`contents: read`、`actions: read`（等待 Typecheck 需要）、`pages: write`、`id-token: write`；`environment: github-pages`；`concurrency: group: pages, cancel-in-progress: true`（同一时间只保留一个 Pages 部署，新部署会取消进行中的旧部署）。
- 构建步骤：安装根依赖 + 三站依赖 → 分别构建三站（构建钩子产出 30 篇预渲染 + 91 个壳）→ `check-bundle-budget` → `gen-prerender.mjs --check` → `shells:gen` + `check:site-shells` → 合并到 `_site` → `configure-pages` / `upload-pages-artifact` / `deploy-pages`。
- 站点 AI 中继：GitHub Pages 构建的 AI 配置来自仓库 Variables（`VITE_AI_BASE_URL` / `VITE_AI_RELAY` / `VITE_AI_MODEL`）；不配也能构建（页面回退到「访客自备网关 + key」）。**规范域（EdgeOne）** 的 AI 中继是 EdgeOne 项目环境变量 + `cloud-functions/`，改完必须重新部署（见 §5.3 / `infra/ai-relay/README.md`）。

### 1.4 三站、两条上线路径与 base

| 站点 | 目录 | 规范域（腾讯云 EdgeOne Makers） | EdgeOne 项目 | GitHub Pages 镜像（Deploy Docs） | Pages 构建 base |
|---|---|---|---|---|---|
| 主站（Vue 3 + Element Plus） | `es-plus-docs` | https://main.esplus-ai.com/ | `es-plus-vue3` | https://liujiaao.github.io/es-plus/ | `VITE_BASE_URL=/es-plus/` |
| es-pc（Vue 3 + Ant Design Vue） | `es-pc` | https://antdv.esplus-ai.com/ | `es-plus-antdv` | https://liujiaao.github.io/es-plus/es-pc/ | `VITE_BASE_URL=/es-plus/es-pc/` |
| es-eui（Vue 2 + Element UI） | `es-eui` | https://esui.esplus-ai.com/ | `es-plus-vue2` | https://liujiaao.github.io/es-plus/es-eui/ | `PUBLIC_PATH=/es-plus/es-eui/` |

- **两条上线路径，互不替代**：
  1. **规范域 = EdgeOne Makers**：项目根分别指向 `es-plus-docs` / `es-pc` / `es-eui`；站点在域名根（base `/`，不设 `VITE_BASE_URL` / `PUBLIC_PATH`），构建/输出 `dist`。项目名与中继同源信息见 `infra/ai-relay/README.md`；es-pc / es-eui 的安装/构建矩阵见各自 `DEPLOY.md`；主站含 `edgeone.json`（云函数 `maxDuration`）与 `cloud-functions/`（AI 中继）。
  2. **GitHub Pages = 镜像**（旧链接仍可用，不再是 canonical 公布的地址）：由 `deploy-docs.yml` 构建/部署，base 带 `/es-plus/` 前缀；三站合并在同一个 Pages 站点（`_site/` 临时拼装、不入库）。
- 两套构建的 **base 不同 → 资源指纹/hash 不同**；实网 gate 对「Pages 资源指纹与自定义域不一致」只记 warning（见 §6）。
- 自定义域由 EdgeOne + DNS 管理；**仓库内没有 `CNAME` 文件**（2026-12-18 核对）；不要用提交 CNAME 的方式「修复」域名。改域名/入口时同步 `canonical` / `sitemap` / `og:url` 与 `docs/theme/site-footer.js`、`src/utils/sites.js`、`404.html` 等单源。
- 三站对外入口（canonical）：`main.esplus-ai.com` / `antdv.esplus-ai.com` / `esui.esplus-ai.com`；Pages 直连仅作镜像/回退核对。**排查 404 / 资源 404 时先确认访问的是哪个入口**（规范域根 `/` vs Pages 下 `/es-plus/`）。

### 1.5 发布态三态（`docs/product/release-state.json`）

由 `scripts/check-release-state.mjs`（`npm run check:release-state`，也在 `check:consistency` 内）守护：

| 状态 | 何时 | 关键约束（守卫会查） |
|---|---|---|
| `unreleased` | 还有未消费 changeset | `pendingChangesets` = 实际 changeset 数（> 0）；`published` 为旧读数；`publishedTools` 为上一版已发布读数（旧发布为 19/13，按 `release-history` 最新条目的 `tools` 派生）；README / 入门页写「master 未发布 / 尚未随 npm 发布」；`unreleased` 非空 |
| `publishing` | `changeset version` 已消费、版本已 bump、尚未发到 npm | `.changeset/*.md` 为 0；`pendingChangesets: 0`；`published` 仍是旧读数 + 旧工具面；`releaseVersions` 必须与 8 个 `package.json` 一致；README / 横幅仍可写「未发布」 |
| `released` | npm 已发布并核对 | `published` = 8 个 `package.json` 当前版本；`publishedTools` = 23/17；`notice` 含 `master`、`已发布`、新 mcp-server 版本，且不含「尚未随 npm 发布」；`unreleased: []`；`releaseVersions` 与包一致；README / 入门页切到已发布 |

- `GENERATOR_VERSION`（`packages/shared/src/scene/artifact.ts`）必须等于 `@es-plus/shared` 版本；`packages/mcp-server/server.json` 的 `version` 与 `packages[].version` 必须等于 `@es-plus/mcp-server` 版本。这两条在三态都校验。
- `check:release-state` **不联网**；`published` 读数由发布后人工 `npm view` 核对。不要把「文件之间不打架」当成「npm 已发布」。

---

## 2. 发布前检查（Preflight）

在 `release-live`（或 `master`）干净工作区执行；**先备份，再动版本**。

### 2.1 工作区与备份

```bash
git status --porcelain                 # 必须为空（或只含你明确要提交的文件）
git branch --show-current              # release-live / master
git log --oneline -5
git fetch origin master && git log --oneline -1 origin/master

# 备份：发布前 commit + 一个只在本地的备份分支/tag（不污染发布 tag 命名空间）
git branch backup/pre-release-$(date +%Y%m%d-%H%M) HEAD
git tag pre-release-2.1.0-$(date +%Y%m%d) HEAD   # 或直接记录 SHA；不要推成正式发布 tag
```

- 本次已有 workflow 备份分支 **`backup/pre-release-workflows`**（保存 4 个 workflow 的改进版，见 §9.2）。发布前确认它在本地存在；**不要**把它推到远端当正式分支，除非你明确要补推 CI。
- 记录旧发布读数（`npm view` 8 包）与旧 `release-state.json`，用于回滚。

### 2.2 检查清单

| # | 检查 | 命令 | 期望 / 说明 |
|---|---|---|---|
| 1 | 工作区干净 | `git status --porcelain` | 空（或仅本次发布相关文件） |
| 2 | 分支 / 远端对齐 | `git log --oneline -1 origin/master` | 发布 commit 将落在 `master`；`Deploy Docs` 的 `workflow_run` 只监听 `master` |
| 3 | changeset 计数 | `Get-ChildItem .changeset -Filter *.md`（排除 `README.md`） | 发布前 > 0；`npx changeset version` 后 = 0 |
| 4 | 发布态 | `npm run check:release-state` | 发布前 `unreleased`（或 `publishing`）；发布后 `released` |
| 5 | 一致性 | `npm run check:consistency` | **201/201**（约 2.5–3 分钟；发布前/收尾后各跑一次） |
| 6 | 工具面快照 | `npm run tools:list:check` | 与源码一致；23 / 17；不一致先 `npm run tools:list:snapshot`（见 §9.9） |
| 7 | 构建包 | `npm run build:packages` | 8 包全绿（含 `schemas:sync`） |
| 8 | 类型检查 | `npm run typecheck` | 全 workspace 0 error |
| 9 | 单元 / 生成器矩阵 | `npm test`；`npm run test:e2e` | 可选但推荐；`test:e2e` 是 6 组合（vue3/vue2/antdv × schema/sfc）真实 `vite build` |
| 10 | 三站 build + budget + prerender | 见 §2.3 | 首屏预算回归线 **500 / 650 / 305 KB gz**；主站 prerender 一致 |
| 11 | 浏览器 e2e | 见 §2.4 | 本次读数：main 68 / pc 6 / eui 10 / vue2 46（passed；skipped 以实跑为准） |
| 12 | npm 权限 / Trusted Publisher | 见 §2.5 | 8 包均已配置；`npm whoami` 与 `npm owner ls` 仅作只读核对 |
| 13 | workflow 触发权限 | 见 §2.6 | `gh workflow run` 或 GitHub UI 可触发；推 workflow 文件需 `workflow` scope |
| 14 | 生成物新鲜度 | `npm run check:composition-demo`、`npm run check:crud-demo`、`node scripts/gen-eui-composition-demo.mjs --check`、`node scripts/gen-ai-composition-case.mjs --check` | 全绿；不绿先重生成（§3.4） |
| 15 | 文档 / 站点声明 | `npm run check:site-claims`、`npm run check:doc-numbers`、`npm run check:guide-pages`、`npm run check:llms` | 发布前按「未发布」口径通过；收尾时改完再跑 |
| 16 | 发布前强预检 | `npm run release:preflight` | 发布态 + `release-history` + `facts.json` 新鲜度 + eval 强校验（`--release`：过期 / 不完整 / 指纹不符全红）+ changeset 清零；三项全过才发版 |

### 2.3 三站构建、预算、prerender

```bash
# 规范域（EdgeOne）构建：站点在域名根，base 用默认 `/`（不设 VITE_BASE_URL / PUBLIC_PATH）
cd es-plus-docs && npm run build && cd ..
cd es-pc && npm run build && cd ..
cd es-eui && npm run build && cd ..

# GitHub Pages 镜像构建（Deploy Docs 会自动按此构建；本地要模拟镜像时显式设 env）
# bash: VITE_BASE_URL=/es-plus/ npm run build
cd es-plus-docs && npm run build && cd ..
# bash: VITE_BASE_URL=/es-plus/es-pc/ npm run build
cd es-pc && npm run build && cd ..
# es-eui 用 PUBLIC_PATH；bash: PUBLIC_PATH=/es-plus/es-eui/ npm run build
cd es-eui && npm run build && cd ..

node scripts/check-bundle-budget.mjs
node scripts/gen-prerender.mjs --check
```

> Windows PowerShell 设环境变量：`$env:VITE_BASE_URL='/es-plus/es-pc/'; npm run build`；es-eui 用 `$env:PUBLIC_PATH='/es-plus/es-eui/'`。构建完可 `Remove-Item Env:VITE_BASE_URL`。
> `es-eui` 的 `prebuild` 会重建本地 `@es-plus/core` / `@es-plus/vue2`，要求根依赖已装。
> **两套构建独立**：规范域（EdgeOne）用默认 base；Pages 镜像用 `/es-plus/...` 前缀。发布前至少验证规范域构建；`budget` 在两种 base 下都应过回归线（本次读数取自发布构建）。
> 2026-12-18 发布构建读数：**es-plus-docs 493.3 / es-pc 638.4 / es-eui 298.1 KB gz**（回归线 500/650/305；目标线 300/400/400 **未达成**，已知卡在库侧：Element Plus 288.8、AntDV 331.5 + icons 181.4、Element UI 按需 + `@es-plus/vue2` 本体）。`budget` 脚本对**回归**判红、目标线只打印。证据 `.tmp-eval/release/budget-final.log`（同日多次构建 493.3–493.5 / 638.2–638.4 / 298.1–298.4，±0.2 KB）；benchmark 页已同步为 493.3 / 638.4 / 298.1。
> `prerender --check` 也在 Deploy Docs 里跑；本地发布前应跑一次并留日志。

### 2.4 浏览器 e2e（本次发布范围）

```bash
# 主站（本次 68 passed）
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=ai-gallery-docs
# Vue2（本次 46 passed；含 vue2-order-ops.spec.ts 6 passed）
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=vue2
# es-pc（本次 6 passed / 6 skipped）
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=subsite-pc subsites.spec.ts pc-composition.spec.ts
# es-eui（本次 10 passed / 1 skipped；含 5 个映射工作台用例）
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=subsite-eui subsites.spec.ts
# 全量（所有 project；子站 webServer 打 dist，需先构建 es-pc / es-eui，见 §9.6）
npm run test:e2e:runtime
```

- 端口：vue2 `51730`、docs `51731`、table `51740`、es-pc `51750`、es-eui `51751`（`--strictPort`）。被占用会直接失败，见 §9.6。
- 本次计数取自 `ES-PLUS-VUE2-P0C-CLOSURE-2026-12-18.md`；**以实跑日志为准**。CI 的 E2E run 与本地范围不同（含 unit tests、`golden:e2e`、子站 runtime e2e）。

### 2.5 npm 权限与 Trusted Publisher（每个包都要配）

```bash
# 只读核对（不要用本机发布）
npm whoami --registry=https://registry.npmjs.org
npm owner ls @es-plus/mcp-server --registry=https://registry.npmjs.org
```

在 npmjs.com 为**每个要发布的包**配置一次：`包页 → Settings → Trusted Publisher → GitHub Actions`：

- Organization or user：`liujiaao`
- Repository：`es-plus`
- Workflow filename：`publish.yml`
- Environment：**留空**

本次要覆盖的 8 个包：`@es-plus/shared`、`@es-plus/mcp-server`、`@es-plus/cli`、`@es-plus/core`、`@es-plus/vue3`、`@es-plus/vue2`、`@es-plus/adapter-antdv`、`create-es-plus`。
新包首次发布前需先创建/用有权限的 token 首发（trusted publishing 的配置对象是已存在的包名）；本仓库 8 包均已存在。`es-plus-ui` 不发布、不需要配置。

### 2.6 workflow 触发权限与凭据

- 推荐在 GitHub UI 操作：`Actions → Publish → Run workflow`（分支选 `master`）；或：
  ```bash
  gh workflow run publish.yml --ref master
  gh run list --workflow publish.yml --limit 3
  gh run watch <run-id> --exit-status
  ```
- 推 **workflow 文件**（`.github/workflows/*.yml`）需要 OAuth token 带 `workflow` scope。当前 `gh` OAuth token 只有 `gist, read:org, repo`，**推 workflow 改动会被拒绝**（见 §9.2）。发布 commit 尽量不包含 workflow 改动；必须改时用带 `workflow` scope 的凭据（`gh auth refresh -s workflow` 或 GitHub 网页端 / PAT），不要在发布分支里临时降级 workflow。
- 备份 commit / tag 与 `backup/pre-release-workflows` 应在动手前就位。

---

## 3. 版本与 changeset 流程

### 3.1 记录变更（日常）

```bash
npx changeset
# 选择受影响包 + 级别（patch/minor/major）+ 一行描述 → 生成 .changeset/<name>.md
git add .changeset && git commit -m "chore(changeset): ..."
```

- 只选**实际改动**的包；`linked` 会自动处理 shared/mcp-server/cli 的版本对齐，但只有实际变更的包会发布。
- 一次 PR 可有多个 changeset；本次发布共消费 **117 份**。

### 3.2 升版本（`npx changeset version`）

```bash
git status --porcelain          # 先确保干净
npx changeset version
```

它会：消费 `.changeset/*.md`（`README.md` 保留）→ 改各包 `package.json` 版本 → 更新内部依赖范围（如 vue3/vue2/antdv 对 `@es-plus/core` 的 `^1.6.0`）→ 追加各包 `CHANGELOG.md`。

**必须随后检查/同步**（漏一处守卫就红，或更糟——发布不一致）：

| 项 | 位置 | 要求 / 守卫 |
|---|---|---|
| `GENERATOR_VERSION` | `packages/shared/src/scene/artifact.ts` | 等于 `@es-plus/shared` 版本（本次 2.1.0）；`check:release-state`、artifact 守卫 |
| MCP registry 版本 | `packages/mcp-server/server.json` | `version` 与 `packages[].version` = `@es-plus/mcp-server` 版本；`check:release-state`、`check:distribution` |
| lockfile | `package-lock.json`（+ 根/站点 lock 若受影响） | 与 package.json 一致；`npm install --package-lock-only --legacy-peer-deps` 后确认 diff 合理 |
| 版本脚注 | `docs/why-es-plus(.en).md`、README、站点脚注等 | 与 8 包版本一致；`check:doc-numbers` / `check:site-claims` |
| 生成物 | demo、order-ops、es-eui 映射、site data、llms 镜像、changelog | 见 §3.4；全部 `--check` 绿 |
| 发布态 | `docs/product/release-state.json` | 切 `publishing`：`releaseVersions` = 8 包新版本、`pendingChangesets: 0`、`published` 仍为旧值、`checkedAt` 更新；`npm run check:release-state` 应通过 |
| 发布说明 | `RELEASE-NOTES-<version>.md`（本次 2.1.0） | 版本表、亮点、破坏性/注意、已知限制、验证摘要；见 §3.5 |

### 3.3 本次 2.1.0 的版本联动（实际执行）

- `GENERATOR_VERSION` 2.0.0 → 2.1.0；`packages/mcp-server/server.json` 2.1.0；`package-lock.json` 同步（含 `@es-plus/*` 内部依赖更新）。
- `docs/why-es-plus(.en).md` 脚注与 `es-eui` 版本时间线（v1.7.0）同步；changelog 由 `npm run changelog:gen` 从各包 `CHANGELOG.md` 生成（站点 changelog 单页 + `public/md` 镜像）。
- `docs/product/release-state.json` 切 `publishing`（随后在 npm 核对后切 `released`，见 §7）。

### 3.4 重生成产物

```bash
# 演示与案例（生成物入库；--check 只校验）
npm run composition:demo:gen          # scripts/gen-composition-demo.mjs
npm run crud-demo:gen                 # scripts/gen-crud-demo.mjs
node scripts/gen-eui-composition-demo.mjs       # es-eui Vue 2.6 映射工作台产物
node scripts/gen-ai-composition-case.mjs        # order-ops-composition（AI 画廊第 11 例，origin=config）
node scripts/gen-ai-composition-case.mjs --check
# 对应校验
npm run check:composition-demo && npm run check:crud-demo
node scripts/gen-eui-composition-demo.mjs --check

# 站点数据 / 文档镜像 / changelog / llms（单源 → 生成物）
npm run docs:sync             # 根 docs/ → 站点镜像（why 等）
npm run site-data:gen         # release-state / capability-map / quickstart 等 → 三站
npm run llms:gen              # llms.txt + 每页 .md 镜像（含 public/md）
npm run subsite-docs:gen      # 主站 md → 子站生成片段
npm run changelog:gen         # 各包 CHANGELOG → 站点 changelog 页 + 镜像
```

- 发布前/发布后都只改**单源**（`docs/product/release-state.json`、`docs/product/capability-map.json`、根 `docs/`、各包 `CHANGELOG.md`），再跑生成器；不要手改 `generated/`、`public/md/` 里的镜像（`--check` 会逐字节比对）。
- 本次发布提交中可见的生成物变化：`docs/demos/composition/envelope.json`、`docs/demos/crud/*`（版本/指纹随 `GENERATOR_VERSION` 更新）、`es-eui` 映射产物 `generated-vue2/*`（指纹 `13497b511fa8439d`，`--check` 重放）；order-ops 案例产物随 `gen-ai-composition-case.mjs --check` 校验。
- 生成物/指纹变化会连带影响 e2e、budget、`check:site-claims`、`check:ai-evidence` 等；**重生成后必须重跑相关守卫与 e2e**，不要只跑生成器。

### 3.5 CHANGELOG 与发布说明

- 各包 `CHANGELOG.md` 由 `changeset version` 追加；**不要手改历史段**（历史上出现过包 README / CHANGELOG 因旧包名触发 `check:reader-api`，已在守卫里给 CHANGELOG 历史记录开白名单）。
- 站点 changelog 是生成物：`npm run changelog:gen` → `es-plus-docs/src/docs/changelog.md` 与 `public/md/guide/changelog.md`；`check:changelog` 校验。
- 面向用户的发布说明放根目录 **`RELEASE-NOTES-<version>.md`**（本次 [RELEASE-NOTES-2.1.0.md](./RELEASE-NOTES-2.1.0.md)）：版本表（旧→新）、升级命令、亮点、破坏性/注意事项、已知限制、验证摘要、三站 URL。README / 安装页 / 站点发布态块应链接它。
- `.github` 的 Publish workflow **不会自动创建 GitHub Release**；它只推 per-package tag。GitHub Releases 当前只有历史 `v1.0.1` / `v1.0.2`。如需发布页，用 `gh release create` 手工建（tag 只能用**已推的** per-package tag，或另建说明性 tag；不要为了 Release 重打/移动已发布的包 tag）。
- 历史教训：`npm warn publish "repository.url" was normalized` 不是小警告 —— 缺 `repository` 会触发 provenance E422；provenance 相关警告必须当硬问题处理。

### 3.6 release-state 三态切换（发布前）

```jsonc
// docs/product/release-state.json —— publishing（版本已 bump、尚未发 npm）
{
  "status": "publishing",
  "checkedAt": "YYYY-MM-DD",
  "published": { /* 旧版本 */ },
  "publishedTools": { "full": 19, "frontDoor": 15 },
  "pendingChangesets": 0,
  "releaseVersions": { /* 8 包新版本；必须等于 package.json */ },
  "unreleased": [ /* 本次尚未发布的能力，可保留 */ ],
  "notice": "... main ... 尚未随 npm 发布 ..."
}
```

```bash
npm run check:release-state   # publishing 态须通过
```

- 顺序：`unreleased`（有 changeset）→ `publishing`（`changeset version` 后、Publish 前）→ `released`（npm 核对后，见 §7）。
- 发布前不要提前写 `released`：`check:release-state` 会要求 `published` = 新版本；在 npm 真正发布前这是假话。

### 3.7 版本提交（version commit）

- 提交内容：`package.json` × 8、`CHANGELOG.md` × 8、`package-lock.json`、`GENERATOR_VERSION`、`server.json`、生成物、`release-state.json`（publishing）、版本脚注、`RELEASE-NOTES-*.md`（如随发布一起）。
- 建议 message：`chore(release): 消费 N changesets 并发版准备 — ...`（本次 `ebe5f4db`：`chore(release): 消费 117 changesets 并发版准备 — shared/mcp/cli 2.1.0 · core 1.6.0 · vue3 1.10.0 · vue2 1.7.0 · antdv 1.6.0 · create-es-plus 0.2.0`）。
- 提交后跑一次 `npm run check:release-state` 与 `npm run check:consistency`；再 push 到 `master`。**push 前确认没有把 workflow 改动带进去**（否则会被远端拒绝，见 §9.2）。
- `changesets` 的 tag 指向该 version commit；后续文档收尾 commit 不移动 tag（见 §7.6）。

### 3.8 预发布（Prerelease，可选）

```bash
npx changeset pre enter beta     # 进入预发布模式（生成 2.2.0-beta.0 之类）
npx changeset                     # 记录变更
npx changeset version             # 生成 prerelease 版本号
# commit → push → Publish（同上；npm 会带 prerelease dist-tag）
npx changeset pre exit            # 退出预发布模式
```

- 预发布同样走 Publish workflow（OIDC），不要本地发；`release-state` 与文档按实际 npm dist-tag 写，不要提前宣称稳定版发布。
- 本次 2.1.0 为稳定发布，未使用 prerelease。

---

## 4. 发布（Publish）

### 4.1 前置与触发

- 前置：`master` 上已有 version commit；`.changeset/` 无待消费 changeset；`npm run build:packages` / `typecheck` 可过（workflow 内也会跑）；8 包 Trusted Publisher 已配。
- 触发方式（二选一）：
  1. GitHub UI：`Actions → Publish → Run workflow → Branch: master`。
  2. CLI：`gh workflow run publish.yml --ref master`。
- 记录 run id：`gh run list --workflow publish.yml --limit 3`。
- **不监听 tag push**；不要用「推 tag」来触发。不要本地 `changeset publish` / `npm publish`。

### 4.2 等待与查看

```bash
gh run list --workflow publish.yml --limit 3
gh run view <run-id>                  # 步骤级结果
gh run watch <run-id> --exit-status   # 跟到结束；失败退出非 0
gh run view <run-id> --log | Select-String 'Publishing|success|New tag|error'
```

- 正常耗时约 5–7 分钟（本次 5m47s）；顺序大致为 `shared` → 其余包；最后 `git push origin --tags`。
- 通过标准：`Publish changed packages` 与 `Push release tags` 都 success；日志出现 8 个包的 `New tag` 与 `git push` 的 `* [new tag]`。
- **失败时不要把 workflow 结论当成发布事实**：`changeset publish` 会先逐个尝试全部包、最后才抛错；「整包失败」可能是部分已发布。以 registry / `npm view` 为准（见 §4.4）。

### 4.3 发布后核对（必须逐项做）

```bash
# 1) 8 包 latest（显式官方源；本机默认 registry 可能是 npmmirror）
for p in @es-plus/shared @es-plus/mcp-server @es-plus/cli @es-plus/core @es-plus/vue3 @es-plus/vue2 @es-plus/adapter-antdv create-es-plus; do
  printf '%-28s %s\n' "$p" "$(npm view "$p" version --registry=https://registry.npmjs.org)"
done
```

预期（2026-12-18）：shared 2.1.0 / mcp-server 2.1.0 / cli 2.1.0 / core 1.6.0 / vue3 1.10.0 / vue2 1.7.0 / adapter-antdv 1.6.0 / create-es-plus 0.2.0。
> 快速自动化：`npm run release:verify-published` 会按当前 `package.json` 版本核对 **8 包 latest / 目标版本、per-package tag、unpkg 新能力文件、mcp-server mcpName**，证据写 `.tmp-eval/release/post-publish-verify.json`；发布前可用 `--skip-files` 只做 registry/tags 冒烟。站点与 MCP 工具面仍由 `npm run release:live-gate` 负责。
> 本次实测：`core` / `vue3` 的 `latest` dist-tag 比其它包晚约 5 分钟才更新（`versions` 与 unpkg 已先可用）；「`npm view core version` 仍是旧值」先等 1–5 分钟重查，不要立刻回滚。可用 `npm view <pkg> versions --json` / `dist-tags` 区分「没发布」与「dist-tag 未更新」。

```bash
# 2) 具体版本与 tarball 可访问
npm view @es-plus/mcp-server@2.1.0 version --registry=https://registry.npmjs.org
npm view @es-plus/mcp-server@2.1.0 dist.tarball --registry=https://registry.npmjs.org
npm pack @es-plus/mcp-server@2.1.0 --registry=https://registry.npmjs.org
tar -tf es-plus-mcp-server-2.1.0.tgz | Select-String 'build/tools|host-protocol|handoff'
# 期望能看到（路径以实际 tarball 为准）：
#   package/build/tools/generate-composition.js
#   package/build/tools/patch-config.js
#   package/build/tools/verify-artifact.js
#   package/build/tools/esplus-handoff.js
#   package/build/host-protocol.js
npm pack @es-plus/shared@2.1.0 --registry=https://registry.npmjs.org
tar -tf es-plus-shared-2.1.0.tgz | Select-String 'build/scene/composition-v4|build/scene/artifact|build/config-patch|build/handoff'
npm pack @es-plus/vue2@1.7.0 --registry=https://registry.npmjs.org
tar -tf es-plus-vue2-1.7.0.tgz | Select-String 'dist/vue26'
# 清理本次 npm pack 生成的 tgz（勿提交）
```

```bash
# 3) unpkg / registry 侧（绕过本地 npm 缓存/镜像）
curl -sI https://unpkg.com/@es-plus/core@1.6.0/package.json
curl -sI https://unpkg.com/@es-plus/vue3@1.10.0/package.json
curl -sI https://unpkg.com/@es-plus/shared@2.1.0/build/scene/composition-v4.js
curl -sI https://unpkg.com/@es-plus/mcp-server@2.1.0/build/tools/verify-artifact.js
```

- **23 tools / 17 front-door**：
  - 数据源 `packages/mcp-server/tools-list.snapshot.json`：`profiles.front-door` 17 个、`profiles.full` 23 个；`tools:list:check` 与 `check:surface-budget` 核对。
  - 已发布 tarball 的核对由实网 gate 尽量离线起 MCP 实测（`client.listTools()`）并在做不到时降级 warning；也可本地装 tarball 后调 `tools/list`。**不要仅凭源码 / 本地 build 声称已发布工具面**。
- **provenance**（可选抽查）：`npm view @es-plus/mcp-server@2.1.0 dist.attestations --json --registry=https://registry.npmjs.org`，应存在 `provenance`（发布者 `npm-oidc-no-reply@github.com`）。
- **tag**：
  ```bash
  git ls-remote --tags origin | Select-String '2.1.0|1.6.0|1.10.0|1.7.0|1.6.0|0.2.0'
  # 或 GitHub API
  gh api 'repos/liujiaao/es-plus/git/matching-refs/tags/@es-plus' --jq '.[].ref'
  ```
  期望 8 个 per-package tag 均存在，且指向 version commit（本次 `ebe5f4db`）：`@es-plus/shared@2.1.0`、`@es-plus/mcp-server@2.1.0`、`@es-plus/cli@2.1.0`、`@es-plus/core@1.6.0`、`@es-plus/vue3@1.10.0`、`@es-plus/vue2@1.7.0`、`@es-plus/adapter-antdv@1.6.0`、`create-es-plus@0.2.0`。
  - 若包已发但 tag 缺失（`Push release tags` 失败/被跳过；历史上 2026-09 发生过 6 个 tag 丢失）：在 **version commit** 上补 annotated tag 再推。格式参考 changesets：annotated tag、message = tag 名、tagger `github-actions[bot] <github-actions[bot]@users.noreply.github.com>`；补建后 `git push origin <tag>`（只推需要的 tag，不要 `--tags` 误推本地备份 tag）。
  - 若 tag 存在但指向错误 commit：**不要**在已发布后随意移动；先评估（npm 版本不可覆盖，tag 只是溯源）；确需修正用 `git tag -f` + `git push --force origin refs/tags/<tag>`，并在发布记录说明。
- 核对完成后再切 `release-state` → `released`（§7）。

### 4.4 部分发布、重跑与回滚入口

- **重跑 Publish 是安全的**：`changeset publish` 只发布「版本号尚未在 registry 上」的包；已发布的会跳过。若 8 包都已发布，重跑会以「No unpublished projects to publish」**退出码 0** 结束 —— 绿灯但不代表刚发布，仍以 `npm view` 为准。
- 部分发布时：先 `npm view` 逐包确认哪些已上；只对未上的包补跑（或修复后重跑 Publish）。**不要**为了让重跑生效而手动改版本号/删 tag。
- 已发布版本有问题：走 §8（`npm deprecate` + patch；不覆盖）；不要本地 `npm publish`。
- 历史教训：曾因 shared 缺 `repository` 触发 provenance E422，导致「1 包失败、6 包已发」；workflow 结论为 failure，但 registry 已有 6 包。**判断发布状态只信 registry。**

### 4.5 外部登记（人工，非自动流程）

以下不在 Publish / Deploy Docs 内，需要人做；本次是否完成以发布记录为准：

- **MCP 官方 Registry**：`packages/mcp-server/server.json` 已随版本同步（`version` / `packages[].version` = 2.1.0；`server.json` 的 `name` 必须与 `package.json` 的 `mcpName` 逐字相同，`check:distribution` 会咬；registry 读已发布 tarball 做归属校验）。更新条目：
  ```bash
  mcp-publisher login github                 # 一次性 OAuth；namespace io.github.liujiaao 必须本人登录
  mcp-publisher validate packages/mcp-server/server.json
  mcp-publisher publish  packages/mcp-server/server.json
  ```
  两个坑：`login` 后立刻 `publish`（Registry JWT 很短，插几分钟就 `401 token is expired`）；`$schema` 用 registry 当前 schema 版本（旧版会 `Deprecated schema detected`）。`mcp-publisher` 不是 npm 包：装 GitHub releases 二进制或 `brew install mcp-publisher`。
  **本次（2026-12-18）已执行**：`mcp-publisher login github`（本机 `github.com` 直连受限，经临时本地 CONNECT 代理；device flow 授权）→ `validate` → `publish`；结果 `io.github.liujiaao/es-plus@2.1.0` 已发布并核对（Registry 现存 1.5.0 / 2.0.0 / 2.1.0；2.1.0 的 npm 包、website、schema、server.json 均正确）。本机 `gh` 的 `gho_` OAuth token **不能**用于 `/v0/auth/github-at`（仅接受 `ghp_`/`github_pat_`）；无浏览器/设备页异常时可用 classic PAT（`read:user read:org`）走 `mcp-publisher login github --token <PAT>` 或 `MCP_GITHUB_TOKEN`。证据：`mcp-publisher publish` 输出（`✓ Successfully published` / `Server io.github.liujiaao/es-plus version 2.1.0`）、Registry `/v0/servers?search=io.github.liujiaao%2Fes-plus`。
- **GitHub Social preview**：仓库 Settings → Social preview 上传 `docs/brand/social-preview.png`（`npm run og:gen` 生成，1280×640）。
- **GitHub Discussions**：仓库设置里开启；页脚/README 入口已就位。
- **分析统计（GoatCounter）**：端点在 `docs/analytics/analytics.json`（默认 `es-plus.goatcounter.com`）；到 goatcounter.com 注册 code 后数据才进后台；换 code 只改该 JSON 的 `endpoint`，`npm run check:analytics` 拉齐三站。未注册时站点照常运行（`count.js` 拉不到只是不计数）。
- **GitHub Releases**：Publish 只推 per-package tag，不建 Release；需要发布页时用 `gh release create` 手工建（见 §3.5 / §9.8），不要与 per-package tag 冲突。

---

## 5. 部署（Deploy Docs）

### 5.1 触发与前置

- 自动：`E2E` 在 `master` 上成功 → `Deploy Docs` 自动运行（`workflow_run`），作业先等待同一 `head_sha` 的 `Typecheck` 成功；**E2E + Typecheck 双绿才部署**（2026-12-19 起）。
- 手动（Typecheck 红 / 需要立即上线时）：
  ```bash
  gh workflow run deploy-docs.yml --ref master
  gh run list --workflow deploy-docs.yml --limit 3
  gh run watch <run-id> --exit-status
  ```
  手动触发绕过 `Typecheck` 门控，但上线的是 `master` 当前 commit；**先确认该 commit 的站点构建在本地/CI 已验证**。
- 前置：`master` 上是「发布 + 文档收尾」后的 commit；`release-state` 与三站文案一致；本地三站 build 与 budget 通过（`Deploy Docs` 会重跑）。
- 部署源：GitHub Pages 必须设为 **Source = GitHub Actions**（`actions/configure-pages` + `deploy-pages`）；`environment: github-pages` 的 URL 即 `steps.deployment.outputs.page_url`。

### 5.2 部署内容

- 构建三站（base 见 §1.4）→ `node scripts/check-bundle-budget.mjs`（回归线 500/650/305）→ `node scripts/gen-prerender.mjs --check`（主站内容页静态 HTML 与数据源一致）→ 合并 `_site/` → 上传 Pages artifact → `deploy-pages`。
- `workflow_run` 自动部署的 checkout 是**默认分支当前 commit**；因此「回退部署」不能靠重跑旧 run，要靠 revert（§8.5）。
- `concurrency: pages` 且 `cancel-in-progress: true`：连续 push 时旧部署可能被取消，最终以最后一次成功 deploy 为准；不要并发手动触发多次。
- AI 中继 Variables 未配置时构建仍成功（页面回退到自带网关/key 形态）；不影响发布 gate。

### 5.3 Pages、域名、缓存 / CDN

- 访问入口：自定义域（`main.esplus-ai.com` / `antdv.esplus-ai.com` / `esui.esplus-ai.com`）与 Pages 直连（`https://liujiaao.github.io/es-plus/`、`/es-plus/es-pc/`、`/es-plus/es-eui/`）。**两个入口都要抽查**；主站在 Pages 下的路径是 `/es-plus/`。
- GitHub Pages 走 CDN；`index.html` 可能短时缓存，带 hash 的 JS/CSS 会随构建换名。验证时用无痕窗口 / 强刷 / 加 `?v=<timestamp>`；`curl -sI` 看 `cache-control` / `age` / `etag`。
- 自定义域 HTTPS 证书由 Pages 自动签发/续期；DNS 改动生效有延迟。若自定义域异常而 Pages 直连正常，先查 Pages 自定义域状态与 DNS，再考虑回退。
- 部署完成时间：Actions deploy 步骤 success 后通常 1–3 分钟全球生效；`live gate` 默认 retries=0，**刚部署完先等 1–2 分钟或加 `--retries=3 --wait=20000`**。
- 仓库内没有 `CNAME`；不要通过提交 `CNAME` 来「修复」域名（会与 Pages 设置冲突/被覆盖；改域名走 Pages 设置 + DNS + 文案单源）。

### 5.4 部署后检查

- 用实网 gate（§6）做主检查；人工再抽查：
  - 三站首页 HTTP 200、标题正确、发布态横幅显示「已发布」+ 新版本、无「master 未发布 / 尚未随 npm 发布」；横幅可关闭；390 宽无横向溢出。
  - 主站关键路由：`/#/two-routes`、`/#/demos/crud`、`/#/demos/composition`、`/#/guide/composition`、`/#/advanced/use-composition`、`/#/capabilities`、`/#/guide/ai-delivery`、`/#/ai-gallery`（含 `order-ops-composition`）；`/guide/why-es-plus/` 版本脚注。
  - es-pc：首页、`/#/demos/composition`、`/#/fragment-dashboard`；es-eui：`/#/demos/composition`（Vue 2.6 映射工作台，6 行数据、verify/映射证据）、`/#/guide/vue2`、`/#/quickstart`。
  - 外链：三站互链、GitHub blob/仓库链接、`/llms.txt`、sitemap、robots、RSS 无 404；旧 404 路由回归。
  - 旧构建下 8 个 404 外链应恢复（发布前子站外链实网 404）。
- SEO 不在实网 gate 内：由本地 `check:site-seo`、`check:sitemap`、`check:llms`、`check:site-claims` 等守卫覆盖；部署后抽查 `sitemap.xml` / `robots.txt` / `llms.txt` 的域名与 `<loc>` 是否为新构建。

---

## 6. 实网 gate（Release Live Gate）

### 6.1 命令与参数

```bash
# 发布/部署后跑；需要能访问三站、registry.npmjs.org、github.com；默认无需代理
npm run release:live-gate
# 传播/缓存等待（部署刚完成时推荐）
npm run release:live-gate -- --retries=3 --wait=20000
# 只查站点（调试用；正式 gate 禁止跳过 npm）
npm run release:live-gate -- --skip-npm
# 只要 JSON（仍写结果文件）；或自定义输出
npm run release:live-gate -- --json --out=.tmp-eval/release/live-gate-prod.json
```

- 脚本：`scripts/release-live-gate.mjs`；npm script：`release:live-gate`。
- 参数：`--base-main=<url>`、`--base-pc=<url>`、`--base-eui=<url>`、`--pages=<url>`（默认三站自定义域 + `https://liujiaao.github.io/es-plus/`）、`--skip-npm`、`--json`、`--retries=<n>`、`--wait=<ms>`、`--out=<path>`。**无 `--strict`；默认即硬判据**。
- 证据文件：`.tmp-eval/release/live-gate.json`（默认每次覆写）；发布前旧线上基线另存 `.tmp-eval/release/live-gate-baseline.json`；人类可读报告 `.tmp-eval/release/report-live-gate.md`。
- 退出码：`0` = 全通过；`1` = 存在硬失败（`failures[]` 非空）。warning 不判红，但必须在报告里说明。
- 依赖：Node 20 内置 fetch + 根 `node_modules/playwright`（Chromium）；npm 走公开 `https://registry.npmjs.org/`（不调用需认证接口、不改 `.npmrc`）；不依赖本地 `release-state.json`（期望版本为脚本内常量）；**不 build、不部署**，测的是已上线站点 + 公开 registry + 已发布 tarball。
- 安全：`--skip-npm` / 局部 base 只用于诊断；**正式通过结论必须来自默认全量跑**，且保留 JSON 证据。
- **自动门禁（2026-12-19 起）**：`live-gate.yml` 在 `Deploy Docs` 成功后自动运行（另有每日 `05:23 UTC` 定时 + `workflow_dispatch`）；失败自动开/评论 `[live-gate] 实网发布 gate 失败` issue，通过自动关闭仍 open 的该 issue；证据上传 `live-gate-evidence` artifact。**首次实战**：P2 清理后自动 gate `50488786131` 65/66 抓到 es-eui 旧归档链接（`external.github.05`）→ 自动开 issue #8 → 修复链接重建 → gate `50491589666` 66/66 → #8 关闭。手动复跑仍用 `npm run release:live-gate`（CI 里先 build `@es-plus/shared` 以免 `npm.mcp.tools` 降级）。

### 6.2 检查项（按脚本实际实现）

| 组 | 检查 |
|---|---|
| npm | 8 包 `latest` = 期望版本（显式 `registry.npmjs.org`）；`@es-plus/mcp-server@2.1.0` tarball 200 + 新能力文件（`generate-composition` / `generate-scene` / `verify-artifact` / `patch-config` / `host-protocol` 等）；`@es-plus/shared` tarball 含 `build/scene/composition-v4*` 等 |
| 工具面 | 23 / 17：尽量从已发布 tarball 离线起 MCP 实测 `tools/list`；做不到则降级 warning 并注明「由 publish workflow / 工具列表核对」 |
| 三站首页 | 标题、发布态横幅（`已发布` + 新版本；无 `master 未发布` / `尚未随 npm 发布`）、0 pageerror / console error（过滤 GoatCounter / 外部分析 / relay） |
| 主站路由 | 6 个关键路由 + why 版本脚注 |
| 子站 | es-pc 首页 / 组合页 / fragment-dashboard；es-eui 首页 / 组合页（h1 精确、6 行、映射证据、0 error）/ guide/vue2 / quickstart ③ 本地链接；8 个旧 404 路由回归 |
| 可达性 | GitHub Pages 直连、三站自定义域 |
| 外链 | esplus 站内、GitHub blob 404 为**硬失败**；网络错误 / 5xx / 限流可降级 warning 并在报告标明 |
| 不包含 | SEO 不做独立检查（由本地 `check:site-seo` / `check:sitemap` / `check:llms` 等覆盖） |

### 6.3 证据与判定

- JSON 顶层：`generatedAt`、`ok`、`targets`、`versions`、`checks[]`（`id` / `group` / `ok` / `expected` / `actual` / `detail`）、`failures[]`、`warnings[]`。
- 判定：`ok: true` 且 `failures: []` 才算通过；**不要用「页面能打开」替代 gate**，也不要把本地 `check:consistency` 通过当成实网通过。
- 发布记录里写：gate 命令、时间、`ok`、failures/warnings 数、证据路径；旧线上基线保留，便于对比「发布前失败 → 发布后通过」。

### 6.4 失败处理

| 失败现象 | 处理 |
|---|---|
| npm 读数是旧版本 / 某包缺失 | 先等 1–5 分钟（dist-tag 传播）；`npm view <pkg> versions` 确认是否已发布；未发布 → 看 Publish run 日志，按 §4.4 补跑/修复；已发布但 dist-tag 错 → `npm dist-tag` 修正（需权限），不要回滚版本 |
| tarball / 新能力文件 404 | 包未发全或发错版本；核对 `npm view dist.tarball` 与 `npm pack`；必要时重跑 Publish（未发布包才会发） |
| 横幅仍是「master 未发布」/旧版本 | `release-state` 未切 released、或 `site-data:gen` 未跑、或 Deploy Docs 未部署新 commit；按 §7 重生成 → 重新部署 → 重跑 gate；注意 CDN 缓存，加 `--retries` |
| 三站仍是旧构建 / 关键路由 404 | Deploy Docs 没跑或被取消/失败；看 `gh run list --workflow deploy-docs.yml`；确认 `master` 上是收尾 commit；必要时 `--workflow_dispatch` 重部署 |
| 主站 Pages 直连 404、自定义域正常（或反之） | 检查 base 与入口：Pages 下主站是 `/es-plus/`；确认构建 env `VITE_BASE_URL`；`--pages` 默认包含 Pages 入口 |
| es-eui 组合页数据/交互失败 | 核对 `generated-vue2` 映射产物、`vue$` alias、`typescript:false`；对照 `ES-PLUS-VUE2-P0C-CLOSURE-2026-12-18.md` 复跑 e2e |
| 外链/GitHub blob 404 | 硬失败必须修（发布 commit 已推、文件存在、链接正确）；网络类 5xx 可重试，报告里保留 warning |
| 工具面无法离线实测（降级 warning） | 保留 warning 并在报告注明已由 `tools:list:check` / tarball 核对；如能联网起 MCP，补一次离线实测 |

- 修复后重跑 `npm run release:live-gate -- --retries=3 --wait=20000`；**不要**改脚本期望值来「通过」。
- gate 不通过时：不要写「实网已通过」；在发布记录记 `failures` 与处理；涉及线上缺陷按 §8 评估回滚。

### 6.5 人工抽查（gate 之外，5–10 分钟）

1. 无痕窗口打开三站自定义域与 Pages 直连；检查标题、横幅（已发布 + 版本 + 23/17 + 关闭）、无 console error。
2. 主站 `/two-routes`、`/demos/crud`、`/demos/composition` 真交互（查询/编辑/弹窗/图表）；es-pc 组合页；es-eui `/demos/composition`（Vue 2.6 映射，6 行、编辑、PUT/刷新、verify）。
3. AI 画廊第 11 例 `order-ops-composition`：origin 标 `config`、claim 标注、`composition-plan` 可重放；不冒充 `origin=ai`。
4. `/guide/ai-delivery`、`/capabilities`、`/guide/why-es-plus/` §7.7 与版本脚注；README / 安装页文案与 npm 一致。
5. 外链（GitHub blob/仓库、三站互链）、`llms.txt`、`sitemap.xml`、`robots.txt`；390 宽移动视口与深色模式。
6. npm 包页（README 展示、版本、provenance）；`npx @es-plus/mcp-server@2.1.0` 工具面（23/17）。
7. 记录抽查人/时间/异常到发布记录或报告。

---

## 7. 发布后收尾

### 7.1 顺序

1. npm 8 包 + tarball + 23/17 + tags 核对通过（§4.3）。
2. `release-state` → `released`；改 README / 文档 / 横幅 / 能力地图 / 脚注；重生成站点数据 / llms / changelog / subsite docs。
3. 修守卫与 e2e 里的旧口径硬编码（§7.5）；跑守卫与 `check:release-state`、`check:consistency`。
4. 收尾 commit → push `master`。
5. Deploy Docs（E2E + Typecheck 双绿后自动；否则手动）+ 实网 gate（Deploy 成功后自动 Live Gate / 手动）+ 发布记录（§10）。

> 本次实际：npm 核对后先把 `release-state` 切了 `released` 并改文档，Deploy Docs 因 Typecheck 红被 skipped（§9.9），随后走手动部署；以最终记录为准。

### 7.2 `release-state` → `released`

```jsonc
{
  "channel": "master",
  "checkedAt": "2026-12-18",
  "published": {
    "@es-plus/shared": "2.1.0", "@es-plus/mcp-server": "2.1.0", "@es-plus/cli": "2.1.0",
    "@es-plus/core": "1.6.0", "@es-plus/vue3": "1.10.0", "@es-plus/vue2": "1.7.0",
    "@es-plus/adapter-antdv": "1.6.0", "create-es-plus": "0.2.0"
  },
  "publishedTools": { "full": 23, "frontDoor": 17 },
  "pendingChangesets": 0,
  "unreleased": [],
  "notice": "本文档对应 master 分支；2026-12-18 已发布 2.1.0 系列：…。自由组合（composition@4 / useComposition）、patch@1、artifact@3、host-protocol@1、verify_artifact 与 23 工具（17 front-door）已随 npm 发布；npx @es-plus/mcp-server 安装到 2.1.0。",
  "next": [ /* 发布后待办；可为空或写后续计划 */ ],
  "status": "released",
  "releaseVersions": { /* 同上 8 包 */ },
  "releasedAt": "2026-12-18"
}
```

- 不要写「已发布」直到 npm 核对完成；不要删除 `releaseVersions`（`publishing` / `released` 都校验）。
- 切完立即 `npm run check:release-state`；若失败按报错逐项修（`published` 与 package.json、23/17、notice 关键字、README/入门页/横幅文案）。

### 7.3 文档、站点、横幅、脚注、能力地图

**必须同步的读者面文件**（本次实际范围）：

| 类别 | 文件 | 要点 |
|---|---|---|
| README | `README.md` / `README.en.md` | 顶部发布态块（已发布 + 8 包 + 23/17 + 发布说明链接）；功能 bullet 去掉「尚未发布」；`npx` 说明；发布说明链接 `RELEASE-NOTES-2.1.0.md` |
| Why | `docs/why-es-plus.md` / `.en.md`（→ `es-plus-docs/src/docs/` 镜像、`public/md` 镜像） | 顶部发布态、§7.7「发布态：master 已发布」、工具面/`npx` 说明、§8 边界（去掉「当前 master 未发布」）、版本脚注（Vue3 1.10.0 / Vue2 1.7.0 / AntDV 1.6.0 / Core 1.6.0 / Shared 2.1.0 / CLI 2.1.0 / MCP-Server 2.1.0） |
| 入门 / 安装 | `es-plus-docs/src/docs/getting-started.md`、`installation.md`（+ `public/md` 镜像） | 顶部/底部提示切「已发布」；安装命令 = 2.1.0；去掉「尚未随 npm 发布」 |
| 对比 / 路线图 | `comparison(.en).md`、`roadmap(.en).md` | 发布态段落；P0/P1 已完成与 P2 待办；不再写「master 未发布 / 117 changesets 未消费」 |
| AI 交付 / 案例 | `docs/ai/ai-showcase.md`、`es-plus-docs/src/views/GuideAiDelivery.vue` | 发布态提示切已发布；`order-ops-composition` 的 `origin=config` 边界保持诚实；eval 读数日期 2026-12-16 不复跑 |
| 演示页 | `es-plus-docs/src/views/DemosCrud.vue`、`DemosComposition.vue`、`docs/demos/crud/README.md` | 去掉「master 分支的新能力尚未随 npm 发布」；改为已随 2.1.0 发布 |
| 能力地图 | `docs/product/capability-map.json` | `meta.releaseNote`、`release-state` 行（标题/摘要/边界改「已发布」）、`ai-mcp-tools` 边界（旧写 19 工具/master 未发布 → 23/17；2.0.0 tag 实测旧发布为 19/13，旧稿 19/15 为笔误）、`ai-crud` 案例数（10→11、config 6→7、2 ai/7 config/2 handcrafted）、`composition-three-end` 保持 **partial**、`updatedAt` |
| 发布态呈现 | `es-plus-docs/src/views/GuideAiDelivery.vue`、`docs/product/capability-map.json`、README | 2026-12-29 起三站顶部 `ReleaseBanner` 已移除；发布态继续由 `/guide/ai-delivery`、能力地图正文与 README 承载，数据仍来自 `release-state.json` |
| 版本脚注 | `docs/why-es-plus*.md`、README、`es-eui/src/views/guide/introduction.vue` 等 | 与 8 包一致；本次 es-eui 时间线加 v1.7.0；`check:doc-numbers` / `check:site-claims` 校验 |
| 变更日志 | `es-plus-docs/src/docs/changelog.md`、`public/md/guide/changelog.md` | 只由 `changelog:gen` 生成，勿手改 |
| 历史文档 | 根 `ES-PLUS-*.md`、`ES-PLUS-VUE2-*`、`ES-PLUS-P2-*` 等 | 历史收口记录不是读者面；**不要**为发布回改历史记录（真要改，另写新记录） |

- 顶部横幅已于 2026-12-29 移除：`check:release-state` 不再检查 `ReleaseBanner`；发布态仍由 README / 入门页、`/guide/ai-delivery` 与能力地图正文承载，`release-state` 数据继续由 `site-data:gen` 更新。
- README / 安装页 / 站点提示中的 `发布态（2026-12-18）` 日期来自 `release-state.checkedAt`；released 校验要求 README 含 `发布态（<checkedAt>）`、`已发布`、新 mcp-server 版本。
- 历史提示：`docs/demos/crud/README.md`、`DemosCrud.vue` 也曾带「master 未发布」，本次一并清掉（收尾时用 `grep`/`git grep` 全文搜「master 未发布 / 尚未随 npm 发布 / not yet published」确认清零——历史报告/变更日志中的旧记录除外，读者面为 0）。

### 7.4 生成命令（收尾）

```bash
npm run docs:sync            # 根 docs/ → 站点镜像（why 等）
npm run site-data:gen        # release-state / capability-map 等 → 三站 generated/
npm run llms:gen             # llms.txt + 每页 .md 镜像（含 public/md）
npm run subsite-docs:gen     # 主站 md → 子站生成片段
npm run changelog:gen        # 各包 CHANGELOG → 站点 changelog + 镜像
# generated/release-state.js 由 site-data:gen 更新
```

- 生成后再跑：`npm run check:release-state`、`npm run check:site-claims`、`npm run check:doc-numbers`、`npm run check:guide-pages`、`npm run check:llms`、`npm run check:changelog`、`npm run check:subsite-docs`、`npm run check:site-data`、`npm run check:ai-cases`、`npm run check:ai-evidence`、`npm run tools:list:check`。
- 最后 `npm run check:consistency`（201/201）与三站 build/budget；跑了生成器就重跑 e2e（至少主站 + es-eui 映射 + vue2）。

### 7.5 守卫与 e2e 的旧口径硬编码（必须一起改）

| 位置 | 旧口径 | 改为 |
|---|---|---|
| `scripts/check-guide-pages.mjs:75` | 要求 `GuideAiDelivery.vue` 含「master 未发布」或「尚未随 npm 发布」 | released 后断言已发布 / 不再要求未发布；否则 `check:consistency` 必红 |
| `__tests__/e2e-runtime/tests/guide-pages.spec.ts:538` | 断言 release state 含 `"version": "2.0.0"` | 新版本（2.1.0） |
| 同文件 `:614` / `:617` | 断言 `2.0.0`、`full 19 个 / front-door 15 个`（旧测试数字；`@es-plus/mcp-server@2.0.0` tag snapshot 实测 full 19 / front-door 13，旧稿的 15 为笔误） | 改为从 `docs/product/facts.json` 读取（`release.versions` / `tools`）与 2.1.0 / 23 / 17（P0-4） |
| `scripts/check-release-state.mjs` | 已支持三态；released 分支要求 23/17、8 包、notice | 一般无需改；若改发布口径同步这里 |
| `docs/product/capability-map.json` | release-state 行、ai-mcp-tools 边界、ai-crud 案例数、meta.releaseNote | 见 §7.3；`check:ai-cases --strict-coverage` / `check:capability-ledger` 会咬 |
| benchmark 页 | `493.3 / 638.4 / 298.1`（与发布构建一致；±0.2 KB 构建波动） | 发布构建同组读数；`check:bundle-budget` 容差 1 KB |
| `scripts/check-site-claims.mjs` / `check-doc-numbers.mjs` | 可能含版本 / 工具数 / 案例数断言 | 以 `check:consistency` 报错为准逐个同步 |
| `scripts/check-guard-wiring.mjs` | 若 workflow 未接线 `check:site-shells` 会红 | 见 §9.2 / §9.9；不要用 EXCLUDED 掩盖真实接线缺失 |

### 7.6 提交与 tag 对齐

- 发布后收尾**单独 commit**（如 `docs(release): 2.1.0 发布后收尾 — release-state released / 撤 master 未发布 / 三站文案与数据`），push 到 `master`。
- **tag 不移动**：per-package tag 指向 version commit（本次 `ebe5f4db`）；收尾 commit 在其后属于正常历史。`git describe` / tag 溯源仍指向含版本号与 CHANGELOG 的提交。
- 若要打「发布总 tag」：用 `v2.1.0` 另打在收尾 commit 或 version commit 均可（**不要**用它替代 per-package tag）；不要移动已推的 per-package tag。
- 收尾 commit 后确认：`git log --oneline -3`、`git status` 干净、`npm run check:release-state`、`check:consistency`；再触发/等待 Deploy Docs 与 live gate。
- 发布记录（§10）补齐：Deploy Docs run id、live gate 结论、收尾 commit SHA、tag 清单、遗留项。

### 7.7 收尾验收

- [ ] `npm view` 8 包 = 目标版本；tarball / unpkg 可访问；23/17 有证据。
- [ ] 8 个 per-package tag 存在且指向 version commit。
- [ ] `release-state`: `released`、8 包、23/17、`unreleased: []`、notice 含已发布/2.1.0；`npm run check:release-state` 通过。
- [ ] 读者面全文搜索：无「master 未发布」「尚未随 npm 发布」「not yet published」（历史报告/CHANGELOG 除外）。
- [ ] 发布态在指南 / 能力地图正文与 README 正常展示；三站 build + budget 通过；`check:prerender` 通过。
- [ ] `check:consistency` 201/201；`check:guide-pages` / `check:site-claims` / `check:doc-numbers` / `check:llms` / `check:changelog` / `tools:list:check` 通过。
- [ ] Deploy Docs 成功（记录 run id）；三站自定义域 + Pages 直连可访问。
- [ ] `npm run release:live-gate` 通过；`.tmp-eval/release/live-gate.json` `ok: true`；报告与 baseline 留存；人工抽查完成。
- [ ] 发布记录（§10）无未填占位；遗留项（Vue2 A、origin=ai、英文 54 页、a11y 残余、主站性能、CI 修复/补推 workflow）已登记。

---

## 8. 回滚

先分清阶段：**未发布**（npm 未动）→ **部分发布** → **已发布**。npm 版本不能覆盖；回滚通常是「弃用 + 发 patch」或「代码/站点回退」，不是删版本。

### 8.1 未发布（Publish 前 / Publish 失败且未发任何包）

- 未 push：直接 `git reset --hard <pre-release-sha>`（或 `git revert` version commit），恢复 `.changeset/*.md`，`release-state` 回 `unreleased`；重跑 `check:release-state`。
- 已 push 到 master 但未发布：`git revert <version-commit>`（保留历史，避免强推 master）→ push；恢复 changeset 文件与 `unreleased` 状态；若已触发 Publish 失败，确认 registry 无新版本与残留 tag 后清理。
- 残留 tag（runner 上的 tag 随失败消失一般无残留；如有）：`git push origin :refs/tags/<tag>` 删除远端，再删本地。

### 8.2 部分发布（部分包已上 npm）

- 先 `npm view` 逐包确认；**不要把部分发布时间线当成失败回滚**：
  - 发布内容正确、只是缺包：补跑 Publish（未发包会发；已发包跳过）；补推缺失 tag（§4.3）。
  - 某包内容有缺陷：对该包 `npm deprecate <pkg>@<ver> "原因 + 修复版本"`，随后按正常 changeset 流程发 patch（§8.3）；其余正常包保持。
  - 版本号/依赖关系错了（如内链范围不对）：弃用相关版本 + 发 patch 修正；不要尝试复用版本号。
- 未发的包可取消（回退 version commit 中对应包版本与 changeset；但 shared/mcp/cli 是 linked，改动要一致评估）。

### 8.3 已发布（ npm 版本不可覆盖）

**首选：deprecate + patch。**

```bash
# 1) 标记问题版本（不会删除包；安装者会看到警告）
npm deprecate @es-plus/vue3@1.10.0 "已知问题：…；请升级到 1.10.1" --registry=https://registry.npmjs.org

# 2) 正常发 patch：记录 changeset（patch）→ npx changeset version → commit & push → Publish
#    patch 版本通过 OIDC 发布；不要本地 npm publish
```

- 如需把 `latest` 临时指回旧版本（仅在确认新版本不可用时）：
  ```bash
  npm dist-tag add @es-plus/vue3@1.9.0 latest --registry=https://registry.npmjs.org
  npm dist-tag ls @es-plus/vue3 --registry=https://registry.npmjs.org
  ```
  注意这会让文档/发布态与 npm 再次错位；应同步 `release-state` 与文档，或尽快发修复版把 latest 指回。推荐优先发 patch。
- `npm unpublish` 只在极端情况（发布错版本/泄露敏感信息）且**发布 72 小时内、无其他包依赖**时考虑；可能被 registry 拒绝、且会破坏已装用户；使用前先确认 `npm view` 依赖与团队决策，并记录。
- 已发布包的内容/元数据不可原地修改；纠正只能发新版本。
- provenance / tarball 问题：弃用问题版本 + 发 patch；检查 `repository.url` 等元信息，避免 E422 复发。

### 8.4 tag 回滚 / 修正

```bash
# 删除错误 tag（本地 + 远端）
git tag -d '@es-plus/vue3@1.10.0'
git push origin :refs/tags/@es-plus/vue3@1.10.0

# 在正确 commit 上补建（annotated；格式参考 changesets / deep-analysis-report §五）
git tag -a '@es-plus/vue3@1.10.0' <commit> -m '@es-plus/vue3@1.10.0'
git push origin '@es-plus/vue3@1.10.0'
```

- 只删/改**错误**的 tag；正常已发布 tag 不移动。重推时只推具体 tag，**不要 `git push --tags`**（可能把本地备份 tag 一起推上去）。
- `git push origin --tags` 被拒（非 fast-forward/已存在）时先 `git ls-remote --tags origin` 对齐，再决定补建或删除；不要 `--force` 覆盖面广的历史。

### 8.5 Pages 回退

- 推荐：`git revert <问题 commit>` → push `master` → E2E + Typecheck 双绿后自动 Deploy Docs（或 `gh workflow run deploy-docs.yml --ref master` 手动）。
- **不要依赖重跑旧 Deploy Docs run**：`workflow_run` 的 checkout 取默认分支当前 commit，旧 run 重跑不一定回到旧产物。
- Pages 环境部署记录可查看当前/历史 deployment，但回滚以「revert 后重新部署」为准；自定义域与 DNS 不受影响。
- 回退后重跑 `live-gate`，确认三站页面与横幅恢复；记录在发布记录。
- 若只是 CDN 缓存：先 `--retries`/无痕/加 `?v=` 复核，别把缓存问题当代码回退。

### 8.6 文档 / release-state 回滚

- 文档误改：`git revert` 对应收尾 commit，或按发布前文本恢复；重跑生成器（`docs:sync` / `site-data:gen` / `llms:gen` / `changelog:gen`）；再跑 `check:release-state`、`check:consistency`。
- `release-state` 回滚原则：**必须反映 npm 真实状态**。
  - npm 已发布但文档出错：保持 `released`，回滚文案/生成物后重新部署；不要退回 `unreleased`（会与 npm 矛盾）。
  - npm 未发布/发布失败：回 `publishing` 或 `unreleased`，`published` 用旧读数；恢复「master 未发布」提示与横幅；重生成三站数据；`check:release-state`。
  - 部分发布：不要写 `released`（要求 8 包全到位）；按实际情况保持 `publishing` + 旧 `published`，或单独评估；文档不得宣称 8 包全部已发布。
- 回滚后复跑 live gate / 发布记录；若需重新发布，回到 §3–§6。

### 8.7 回滚后核对

- `npm view` 8 包 + dist-tags；tarball/unpkg；tag 列表；`release-state` 与 `check:release-state`；`check:consistency`；三站 + `live-gate`；发布记录写清回滚原因、影响版本、修复/下次发布计划。

---

## 9. 故障排查

### 9.1 GitHub 直连受限与本地 CONNECT 代理（本机环境）

- 现象：`github.com:443` 直连受限（本次 `20.205.243.166` 不通；部分 GitHub 边缘 IP 可用）；`git push` / `git fetch` 超时或 reset。GitHub API/`gh` 与三站/registry 可直连的情况不一定相同（本次 `gh run` 可用）。
- 本次临时方案（仅本地）：`.tmp-eval/release/gh-proxy.mjs` 起一个本地 CONNECT 代理（`127.0.0.1:8899`），把 `github.com:443` 隧道到可用边缘 IP；TLS 仍由客户端端到端校验证书。用法：
  ```powershell
  node .tmp-eval/release/gh-proxy.mjs      # 另开一个终端；或后台 job
  # 推送时让 git 走代理（不改全局配置）
  git -c http.proxy=http://127.0.0.1:8899 -c http.postBuffer=524288000 push origin release-live:master
  ```
  - 该脚本/端口/IP 是**环境临时措施**，属于被 gitignore 的 `.tmp-eval/`；**不得提交、不得写进 README/CI、不得把凭据/代理地址写入仓库**。用完停掉进程；发布后清理。
  - 不要关闭 TLS 校验（`http.sslVerify=false`）来绕过；不要把代理写进 `git config --global` / `.npmrc`；不要用不可信镜像。
  - 若走系统代理：`HTTPS_PROXY` / `HTTP_PROXY` 只对当前 shell 生效；npm/gh 行为不同，逐工具验证。
- 排查：`git ls-remote origin`、`gh auth status`、`curl -sI https://github.com`（可用时）；确认远端仍是 `https://github.com/liujiaao/es-plus.git`。

### 9.2 OAuth token 缺 `workflow` scope（本次实际踩坑）

- 现象：push 含 `.github/workflows/*.yml` 的 commit 被拒：
  `! [remote rejected] master -> master (refusing to allow an OAuth App to create or update workflow ... without workflow scope)`。
- 本次处理（**临时**）：在推送前用一个 commit（`b144f1b3`）把 4 个 workflow 文件恢复为远端版本，使发版 commit 可推；改进版保存在本地分支 **`backup/pre-release-workflows`**（未推送），发版后需用带 `workflow` scope 的凭据补推：
  - 涉及 4 个文件：`.github/workflows/{e2e,eval-llm,scaffold-smoke,typecheck}.yml`；
  - 改进内容：E2E 补 `create-es-plus` 单测、子站依赖与 `es-pc`/`es-eui` dist 构建、runtime e2e 覆盖子站；typecheck 增加 `site-artifacts` job（`check:site-shells` / 三站 budget / prerender 接线）、docs-build 内预算与 prerender、golden 分片并行（原单 job 60 分钟超时风险）；
  - 修复方式：`gh auth refresh -s workflow`（浏览器授权）或换带 `workflow` scope 的 PAT/网页端编辑，然后从 `backup/pre-release-workflows` 取这 4 个文件提交并 push；**不要**用 `--force` 覆盖远端新提交。
- 后果（本次实测）：因这 4 个 workflow 被回退，CI 的 `check:guard-wiring` 报 `check:site-shells` 未接线、`runtime e2e` 因未构建子站 dist 超时；发布后需补推修复（见 §9.9 与发布记录）。
- 以后：发布 commit 尽量不夹带 workflow 改动；必须改时提前确认 token scope。`gh auth status` 可直接看 scopes（本次：`gist, read:org, repo`）。

### 9.3 OIDC / Trusted Publisher（`ENEEDAUTH` / `E401` / `E422`）

| 现象 | 原因 | 处理 |
|---|---|---|
| `ENEEDAUTH This command requires you to be logged in to https://registry.npmjs.org`（Publish 步骤） | 该包未配 Trusted Publisher（npm 没有可交换 OIDC 的对象，回退匿名/token 失败） | 在 npmjs.com 为该包配 Trusted Publisher（liujiaao / es-plus / `publish.yml` / Environment 留空）；逐包确认 8 个 |
| `E401 Unauthorized` / 带凭据请求失败 | runner/仓库 `.npmrc` 有 `_authToken`（如重新加了 `registry-url`）或本地 token 干扰 | workflow 的 `Assert no npm auth token` 守卫会先失败；移除 `registry-url`、不要注入 token；OIDC 不需 token |
| `E422` / `Error verifying sigstore provenance bundle` / `"repository.url" is ""` | 包 `package.json` 缺/错 `repository`（provenance 校验要求与 GitHub 仓库一致） | 补齐 `repository`（`https://github.com/liujiaao/es-plus`）与 license/description 等元信息；所有要发布的包逐一对齐；provenance 警告不可忽略 |
| `EBADENGINE`（Upgrade npm 步骤） | 用了 `npm@latest`（npm 12 需要 Node ≥22） | 保持 `npm@^11.5.0`（Node 20 兼容且满足 Trusted Publishing ≥11.5） |
| 部分包成功、部分失败 | changesets 逐个尝试后统一抛错；或某个包元信息/权限问题 | 以 `npm view` 为准；修对应包后重跑 Publish；已发布包会跳过；补 tag |
| `npm publish`（本地）403 / 401 | 本地 token 写权限被 registry 限制/失效 | **不要本地发布**；只走 Actions OIDC |

- workflow 权限必须同时有 `contents: write`（推 tag）与 `id-token: write`（OIDC）；`workflow_dispatch` 是唯一触发器；不要监听 tag push。
- npm 账号/包权限：`npm owner ls <pkg>`、npmjs.com 包 Settings；新增维护者/转移包会影响 Trusted Publisher 配置（需重新核对）。
- 首次发布新包：先创建包/首发（token 或既有流程），再配 Trusted Publisher；本仓库 8 包均已存在。

### 9.4 npm 401 / 403 / OTP / 本地 token

- 本机 npm token 已无效/受限：**本地不要 `npm publish` / `changeset publish`**；也不要为了「试试」去 `npm login` 把凭据写进仓库/脚本。
- `EOTP`（需要 2FA OTP）：本地交互式发布才会遇到；OIDC 发布不需要。不要在 CI 里加 OTP/token。
- `403 You cannot publish over the previously published versions`：版本已存在（重跑/版本冲突）；不能覆盖 → 走 patch 或 deprecate；先 `npm view <pkg> versions` 确认。
- `403` 但版本不存在：检查包权限 / Trusted Publisher / provenance 元信息；看 Publish 日志具体报错，不要盲目重试。
- 只读核对用 `npm whoami` / `npm view` / `npm owner ls`（`--registry=https://registry.npmjs.org`）；写操作只走 Actions。

### 9.5 npm registry 镜像（npmmirror）

- 本机默认 registry 可能是 `npmmirror`，读数会滞后/缺新版本。**所有核对显式加 `--registry=https://registry.npmjs.org`**：
  ```bash
  npm view @es-plus/mcp-server version --registry=https://registry.npmjs.org
  npm view @es-plus/core dist-tags --registry=https://registry.npmjs.org
  ```
- `npm pack` 同样加 `--registry=https://registry.npmjs.org`；`npx` 验证已发布内容时可临时 `npm_config_registry=https://registry.npmjs.org`（只影响该命令，不要全局改配置）。
- 不要为「让读数变新」去清镜像缓存/改全局 npmrc；以官方源 + unpkg 为准。实网 gate 脚本内部直接 fetch 官方 registry，不读 `.npmrc`。
- 现象：`core`/`vue3` 的 `latest` 比其它包晚约 5 分钟；`versions` / unpkg 先可用。先重查，不要立刻判定发布失败。

### 9.6 E2E 端口占用与子站 dist 缺失

- 端口：`51730`（vue2）、`51731`（docs）、`51740`（table）、`51750`（es-pc）、`51751`（es-eui）；配置 `--strictPort`，被占用即失败（常见于上次 e2e/dev 进程未退）。
  ```powershell
  Get-NetTCPConnection -LocalPort 51730,51731,51740,51750,51751 -ErrorAction SilentlyContinue | Select-Object LocalPort,OwningProcess
  Get-Process -Id <pid> | Select-Object Id,ProcessName,Path
  Stop-Process -Id <pid>        # 确认是该仓库的残留进程再杀
  ```
  ```bash
  # bash
  netstat -ano | grep -E '51730|51731|51740|51750|51751'
  ```
- `Timed out waiting 120000ms from config.webServer`：先看 webServer 命令是否报错；**子站 e2e（`subsite-pc` / `subsite-eui`）打的是构建产物**，必须先构建 `es-pc` / `es-eui` 的 dist（CI 旧 `e2e.yml` 就因缺这一步超时，见 §9.9）；也检查依赖是否安装（`es-pc` / `es-eui` 各自 `npm ci --legacy-peer-deps`）。
- 不要同时跑多份 `test:e2e:runtime`；先 `Ctrl+C`/kill 上一个 Playwright/webServer 进程，再重跑。

### 9.7 dev server 配置不热更（es-eui 8080 空白）

- 现象：`localhost:8080/#/demos/composition` 左栏/顶栏正常、正文空白；控制台 `defineComponent is not a function` + `App` 的 `isComponent` 未定义 warning。
- 根因：8080 dev server 进程启动早于 `es-eui/vue.config.js` 的 C 映射改动（`vue$` → `@es-plus/vue2/vue26`）。`resolve.alias` 是 webpack **启动期配置，HMR 不热更**；HMR 加载了新页面/生成物，但 `vue$` 仍解析到真实 Vue 2.6 → 生成片段的 `defineComponent` 为 undefined。**不是代码/shim 缺陷**；生产构建/Playwright（dist）已用新 alias。
- 处理：重启 es-eui dev server（结束旧进程 → `npm run serve`）；必要时清 `node_modules/.cache`。文档已写入 `packages/vue2/README.md` 与 `docs/vue2.md`；`es-eui/src/App.vue` 的 `is-component` 误用也已修（`isComponents`）。
- 凡改 `vue.config.js` / `vite.config.*` 的 alias / base / define，一律**重启 dev server**，别指望 HMR。

### 9.8 版本 / Release 冲突（`releases` 相关）

| 现象 | 原因 | 处理 |
|---|---|---|
| `No unpublished projects to publish` 且 exit 0 | `.changeset/version` 没做，或 8 包已全发布 | 发布前确认 changeset 已消费；已发布则核对 `npm view` / tag；不要当作「刚发布成功」 |
| `EPUBLISHCONFLICT` / `403 cannot publish over previously published versions` | 同版本已存在（重跑/手工改版本/部分发布后再发） | 不覆盖；确认 registry；弃用 + patch；或只补发未发布包 |
| Publish 绿灯但某包/某 tag 缺 | 部分发布 / `Push release tags` 被跳过 / runner tag 丢失 | 以 `npm view` + `git ls-remote --tags` 为准；补发/补 tag（§4.3） |
| 本地 / 远端 tag 同名但指向不同 commit | 手工补 tag / 重打 tag / 历史回滚 | 先确认 npm 版本内容；正确 commit 上补建（`git tag -f` 仅用于未消费/错误 tag）；不移动已发布正常 tag；delete + re-push 只针对错误 tag |
| `gh release create` 报 `release already exists` / tag 已被占用 | GitHub Releases 与 tag 冲突；仓库历史只有 `v1.0.1`/`v1.0.2` | 发布流程不自动建 Release；要建时先 `gh release view <tag>`；已存在则编辑/删除 Release（不删包 tag），或换用未被占用的说明性 tag；**不要**为建 Release 重打 npm 包 tag |
| 版本号 / CHANGELOG / release-state 不一致 | 只改了部分文件；手工改了 package.json 没跑 changeset；release-state 未同步 | 回 §3 用 `changeset version` 重算；`check:release-state` / `check:doc-numbers` / `check:distribution` 逐项修；不要手改 CHANGELOG 历史 |
| tag 格式冲突：`v2.1.0` vs `@es-plus/*@2.1.0` | changesets 用 per-package tag；旧 workflow 曾监听 `v*` | 以 per-package tag 为准；`v*` 可作为发布说明 tag，但不要依赖它触发发布 |

### 9.9 CI / Typecheck 红导致 Deploy Docs 被跳过（本次实测）

本次（`b144f1b3`）Publish 成功但自动 Deploy Docs **skipped**，因为 `Typecheck` run `50249049398` 失败。根因与处理：

1. **fresh CI 上 shared 构建早于 core**：`Build @es-plus/shared` 报 `Cannot find module '@es-plus/core'`（golden / golden-compile / e2e 6 组合 / 部分单测）；`Typecheck(core)` 报 `__tests__/request-d8b-map.spec.ts` 自引用 `@es-plus/core` 找不到（core 未先 build）。本地因 `build/` 已存在看不到。
   - 修：在 `e2e.yml` / `typecheck.yml` 的 shared、golden、golden-compile 之前先构建 core；`typecheck(core)` 先构建 core（或把自引用测试改为相对导入 / tsconfig paths）；`shared` 也可加 `prebuild` 构建 core（非 workflow 兜底）。这些改动触及 workflow 时需 `workflow` scope。
2. **`tools/list` 快照过期**：CI 报 `源码指纹 0efc14a1 ≠ 快照 a4b96da`；本地 `tools-list-snapshot --check` 通过（29.4/352.8），而 15:27 本地 consistency 为 29.5/354.9 → 本地 `node_modules` 与新的 `package-lock` 不同步。
   - 修：`npm ci --legacy-peer-deps` → `npm run build:packages` → `npm run tools:list:snapshot` → 确认 `tools:list:check`、`check:surface-budget`、`check:doc-numbers`（29.4/352.8 与文档数字）→ 提交。
3. **`check:guard-wiring` 失败**：`check:site-shells` 未接线 —— 因为改进版 `typecheck.yml`（`site-artifacts` job）未推，4 个 workflow 是远端旧版。
   - 修：补推 `backup/pre-release-workflows` 的 workflow 改进（§9.2）；短期可在 `check-guard-wiring` 的 EXCLUDED 登记，但那是掩盖，应尽快接线。
4. **E2E run 失败**（`50249049535`）：unit tests (core/shared)、6 组合（同 1 的 shared→core 构建）、runtime e2e 超时（旧 `e2e.yml` 未构建 es-pc/es-eui dist，见 §9.6/§9.2）。
   - 修：同 1 + 推送 backup 的 e2e 改进（子站构建、`create-es-plus` 单测、runtime e2e 子站覆盖）。
5. **临时部署**：`gh workflow run deploy-docs.yml --ref master`（手动触发绕过 Typecheck 门控；前提是 `master` 上站点 commit 已验证，且三站 docs-build 在 Typecheck 中已 success）。之后尽快修 CI 并重跑，别长期依赖手动部署。
- 另注：`check:release-state` 在 `consistency` 内；改 `release-state` / 横幅 / README 时若不同步，CI 会红 —— 本地 `check:consistency` 要先过再 push（但本地依赖/构建状态必须与 CI 一致，否则会出现「本地绿、CI 红」）。

### 9.10 生成物陈旧 / 守卫失败

- 症状：`check:composition-demo` / `check:crud-demo` / `check:ai-cases` / `check:artifact-freshness` / `check:changelog` / `check:llms` 红；或站点展示旧版本/旧指纹。
- 处理：按 §3.4 / §7.4 重跑对应生成器；**只改单源**；重生成后跑守卫与 e2e；`--check` 是逐字节比对，不要手改生成物「对齐」。
- 版本升级后 `GENERATOR_VERSION` 变化会改变 artifact 指纹与 `envelope.json` / `provenance.json`，这是预期的；不要为保持旧指纹而跳过同步。

### 9.11 其他

- **npm dist-tag 传播延迟**：`core`/`vue3` 此次晚约 5 分钟；等 1–5 分钟重查；用 `versions` / unpkg 区分。
- **`gh run` / API 与 git 网络差异**：本次 `gh` 可直连而 `github.com:443` 推送需代理；分别验证。
- **PowerShell / UTF-8**：Windows PowerShell 里 `Get-Content` 读中文可能乱码（历史输出），核对文件用编辑器/`read` 工具或 Node；命令里包名/版本用 ASCII。
- **`node_modules` 与 lock 不同步**：本地绿、CI 红时优先怀疑；`npm ci --legacy-peer-deps` 重建后重跑关键守卫。
- **Actions 超时/取消**：golden 全量编译旧版单 job 约 40 分钟、60 分钟超时被记 `cancelled`（会阻断 Deploy）；backup 版已分片（4 shard × 30 分钟）。若再次遇超时，先看 workflow 是否为旧版。

---

## 10. 发布记录（2026-12-18）

> 本节记录本次 2.1.0 的实际执行（2026-12-18：npm 发布、三站部署、实网 gate 均已完成；由 root 执行并回填）。

### 10.1 已核实事实

| 项 | 结果 | 证据 |
|---|---|---|
| 版本提交 | `ebe5f4db`：消费 117 changesets；shared/mcp/cli 2.1.0、core 1.6.0、vue3 1.10.0、vue2 1.7.0、antdv 1.6.0、create-es-plus 0.2.0 | `git show --stat ebe5f4db` |
| 版本联动 | `GENERATOR_VERSION` 2.0.0→2.1.0；`server.json` 2.1.0；`package-lock.json` 同步；why 脚注 / es-eui 时间线 / changelog / release-state（publishing→released） | 版本提交 + `check:release-state` |
| 重生成/核对 | composition/crud demo、order-ops 案例、es-eui 映射产物；`envelope.json` / `docs/demos/crud/*` 指纹随版本更新；`--check` 通过 | 版本提交、`ES-PLUS-VUE2-P0C-CLOSURE-2026-12-18.md` |
| 一致性 | `check:consistency` **201/201**（153.6s，15:27） | `.tmp-eval/release/consistency-A2.log` |
| 构建/预算 | docs 493.3 / es-pc 638.4 / es-eui 298.1 KB gz；回归线 500/650/305；目标线未达（已知库侧） | `.tmp-eval/release/budget-A.log` |
| e2e | main 68 / es-pc 6（6 skipped）/ es-eui 10（1 skipped）/ vue2 46（passed）；以实跑为准 | `ES-PLUS-VUE2-P0C-CLOSURE-2026-12-18.md`、`.tmp-eval/vue2-p0/` |
| Publish | run **50249062022** success（5m47s）；8 包已发布；8 个 per-package tag 已推 | `gh run view 50249062022`、`.tmp-eval/release/ci-publish.log`、`git ls-remote --tags` |
| npm 核对（15:44） | shared 2.1.0 / mcp 2.1.0 / cli 2.1.0 / core 1.6.0 / vue3 1.10.0 / vue2 1.7.0 / antdv 1.6.0 / create-es-plus 0.2.0；`latest` 全部到位（core/vue3 曾延迟约 5 分钟）；unpkg 200 | `npm view … --registry=https://registry.npmjs.org` |
| release-state | `released`；published 8 包；23/17；`unreleased: []`；`releasedAt: 2026-12-18` | `docs/product/release-state.json` |
| 推送 | A：`b144f1b3`（版本准备）；B：`3ce8999a`（发布收尾）；C1：`0022e4cf`（CI 测试修复；GitHub Git Data API 推送，tree 与本地 `8687cc08` 相同；当日 `github.com:443` 不稳）。OAuth token 无 `workflow` scope，4 个 workflow 保留为远端版本；改好版在本地 `backup/pre-release-workflows` | `push-A2.log` / `push-B.log`、`api-push-result.json`、`git diff HEAD backup/pre-release-workflows` |
| 自动 Deploy | 旧 workflow 时 **skipped**（`50249554958`、`50271847434` 等）：Typecheck 失败；新 workflow 生效后 **自动成功**：run **`50276347883` success**（workflow_run，C5 Typecheck `50274992006` 成功后自动触发；无需再手动 dispatch） | `gh run view 50276347883`、`deploy-auto.json` |
| 2026-12-19 热修自动部署 | 热修提交 `e95ee0e5`→remote `65e5953a`；loader 修复→remote `d565504f`。Typecheck/E2E：`50462846378`/`50462846429`、`50463318333`/`50463318350` 全绿；自动 Deploy Docs `50464168970`（4m9s）、`50464591103` 均 success；规范域与 Pages 均出现 30 篇预渲染内容页 + 91 个 noindex 壳 | `deploy-hot1.json`、`deploy-hot2.json`、`tc-hot*.json`、`e2e-hot1.json` |
| 2026-12-19 P1 首批验证（P1-1/P1-6） | 失败路径：E2E `50472383571` 绿但 Typecheck `50472383492` 红 → Deploy `50473232474` 在等待步失败、Live Gate skipped；修正 benchmark 后 E2E `50473952476` 绿、Typecheck `50473952556` 因 subsite benchmark 片段红 → Deploy `50474724765` 再次正确阻断。成功路径：E2E **`50475512769`**（9m42s）→ Deploy `50476392869` 等到 Typecheck **`50475512790`**（12m17s）→ 部署 success（6m57s）→ 自动 Live Gate **`50477043642`**（3m46s，**66/66**，5 警告）| `e2e-p1*.json`、`deploy-p1*.json`、`live-gate-ci.log`、`live-gate-ci.json` |
| 2026-12-19 P1 决策/边界 + live-gate 修复验证 | 提交 `0453e06b`（ADR + AI 边界 + live-gate `build @es-plus/shared`）：E2E **`50478511699`**（9m36s）→ Typecheck **`50478511663`**（9m41s）→ Deploy **`50479385950`**（3m35s）→ 自动 Live Gate **`50479728032`**（66/66，**4 警告**：3 个 base 指纹 + 软 404；`npm.mcp.tools` 环境警告已消除）。随后 P1-8 公开安全边界（`/guide/crud-page`）。 | `e2e-r2.json`、`tc-r2.json`、`deploy-r2.json`、`live-gate-r2.log` |
| 2026-12-19 P1-7 落地验证 | 提交 `88e23021`（remote `140e51be`）：E2E **`50484195487`**（8m10s）→ Typecheck **`50484195474`**（11m24s）→ Deploy **`50484961122`**（6m50s）→ 自动 Live Gate **`50485602089`**（**66/66**，4 警告）；规范域/Pages benchmark 均为 479.5 / 494.8 / 298.8；es-pc 首屏 −159.0KB。 | `e2e-r3.json`、`tc-r3.json`、`deploy-r3.json`、`live-gate-r3.log` |
| 2026-12-19 P2 清理验证（含自动 gate 自愈） | 提交 `e134f8d5`（remote `d3aaebeb`）：E2E **`50487092906`**（6m53s）→ Typecheck **`50487092752`**（13m38s）→ Deploy **`50487763040`**（10m47s）→ 自动 Live Gate **`50488786131`**：**65/66，失败 external.github.05** —— es-eui 首页仍链 `ES-PLUS-VUE2-COMPOSITION-REVIEW.md`（归档后旧路径 404）。**自动 issue 已创建 #8**（P1-1 issue 自动化首次实战）；修复 es-eui 链接 + migration.md 文档路径后复跑（见下条）。 | `live-gate-r4-failed.log`、`live-gate-r4.log`、[issue #8](https://github.com/liujiaao/es-plus/issues/8) |
| 2026-12-19 归档链接修复 | 修复 `es-eui/src/views/home/index.vue` 评审链接 → `docs/internal/history/ES-PLUS-VUE2-COMPOSITION-REVIEW.md`；`migration.md` 同路径；重生成 llms/子站片段、重建 main+es-eui；提交后由新 CI/Deploy/自动 Live Gate 复跑，通过后关闭 issue #8。 | 见下一轮记录 / issue #8 |
| 2026-12-19 归档链接修复验证 | 修复提交（remote `69aef310`）：E2E **`50490118339`**（8m26s）→ Typecheck **`50490118363`**（11m12s）→ Deploy **`50490937723`**（6m33s）→ 自动 Live Gate **`50491589666`**（**66/66**，4 警告）→ **issue #8 已评论并关闭**。自动 gate → issue → 修复 → 复跑关闭闭环首次完整跑通。 | `tc-r4fix.json`、`deploy-r4fix.json`、`live-gate-r4fix.log`、issue #8 |
| 2026-12-19 P1-5 首批英文验证 | 提交 `42b99463`：E2E **`50493835834`**（9m7s）→ Typecheck **`50493835824`**（14m13s）→ Deploy **`50494684430`**（9m26s）→ 自动 Live Gate **`50495583302`**（**66/66**，4 警告）；auto-close 步骤已执行（当时无 open issue，安全 no-op）。 | `e2e-r5.json`、`tc-r5.json`、`deploy-r5.json`、`live-gate-r5.log` |
| 2026-12-19 P1-5 第二批 / vue2 strict | 第二批：`adapter-antdv.en` + `schema-setup.en` + `vue2.en` C mapping 小节 + FAQ 清单 11→13 + `getting-started.en` 补第三端；facts `articles.en` 11→13；llms 66→68 条 / 41→43 镜像。同批：`@es-plus/vue2` 启用 `strict: true`（修 `render-dom-tb` render prop 1 处 strictFunctionTypes；typecheck/build/480 测试通过）；删除 `.changeset/config.json` 里不存在的 `es-plus-ui` ignore；新增 [ts-strictness ADR](docs/internal/ts-strictness-2026-12-19.md)。提交后由新 CI/Deploy/Live Gate 验证。 | 见下轮记录 / 本地 `.tmp-eval/release/` |
| 2026-12-19 P1-5 第三批 / vue3 strict 验证（含 8 轮） | 提交 `1f91355b`（remote `e5204822`）：E2E **`50502014140`**（7m33s）→ Typecheck **`50502014179`**（13m49s）→ Deploy **`50502808446`**（10m48s）→ 自动 Live Gate **`50503924938`**（**66/66**，4 警告）；英文 16/21、llms 71/46、vue2 480 + vue3 770 tests。 | `e2e-r7.log`、`tc-r7.json`、`deploy-r7.json`、`live-gate-r7.log` |
| 2026-12-19 <demo> 富属性修复 / eval workflow 重新启用 | `<demo name title description />` 在 `doc-markdown` 中曾被旧正则漏掉（渲染成裸标签、示例不挂载）；修复为支持可选 title/description（引号内 `>` 安全、属性转义），`Doc.vue` 透传 DemoBlock；`check-code-fence` 新增 fixture（13 断言）+ layout e2e 新增 permission-i18n 挂载断言（23 passed）；**eval-llm 工作流从 `disabled_manually` 重新启用**（`gh workflow enable`），密钥仍为 401 待恢复，12-23 到期预警不变。提交后由新 CI/Deploy/Live Gate 验证。 | 见下轮记录 / 本地 `.tmp-eval/release/` |
| 2026-12-19 <demo> 修复验证 | 提交 `2463532d`：E2E **`50505169754`**（9m43s）→ Typecheck **`50505169723`**（13m40s）→ Deploy **`50506165010`**（7m8s）→ 自动 Live Gate **`50506896806`**（**66/66**，4 警告）；`check-code-fence` 13 组断言、main e2e 23 passed、consistency 201/201。`eval-llm.yml` 已 active；无 open issue。 | `e2e-r8.json`、`tc-r8.json`、`deploy-r8.json`、`live-gate-r8.log` |
| 2026-12-19 P1-5 第四批 / SSG 决策验证 | 提交 `1eb8095e`：E2E **`50509269698`**（7m22s）→ Typecheck **`50509269668`**（12m10s）→ Deploy **`50510046402`**（8m0s）→ 自动 Live Gate **`50510887326`**（**66/66**，4 警告）；线上 llms 含 cli.en/usage.en。 | `e2e-r9.log`、`tc-r9.json`、`deploy-r9.json`、`live-gate-r9.log` |
| 2026-12-19 下一版本计划（docs-only）验证 | E2E **`50512087953`**（6m25s）→ Typecheck **`50512088034`**（13m33s）→ Deploy **`50512738277`**（10m8s）→ 自动 Live Gate **`50513773691`**（66/66，4 警告）。 | `tc-r10.json`、`deploy-r10.json`、`live-gate-r10.log` |
| 2026-12-20 FormItemOption 统一验证 | 提交 `f7c422bd`（remote `03f54418`，后接 eval 失败产物 `e1afd03f`）：E2E **`50515538901`**（9m38s）→ Typecheck **`50515538956`**（11m14s）→ Deploy **`50516555574`**（5m6s）→ 自动 Live Gate **`50517093784`**（66/66，4 警告）；vue3 typecheck/build/770 tests、consistency 201/201；`check-type-exports`/`option-shape`/`site-api-drift` 更新。 | `tc-r11.json`、`e2e-r11.json`、`live-gate-r11`（同轮日志） |
| 2026-12-20 eval 夜间失败 / issue #9 | 夜间 `50606724195`（42m48s）失败：**401 failed to authenticate API key**（key 已 present，不是缺 key）；失败产物 `last-accuracy.failed.json` 自动提交 `e1afd03f`（[skip ci]）；自动 issue **#9** 创建（已评论诊断：轮换/恢复 key 或检查中继）；主产物仍为 12-16 完整测量，**12-23T14:46Z 到期**。workflow 已修正失败夜提交信息（不再写成 refresh badge）。另：定时 Live Gate `50615872335` **66/66 / 5 警告**（2026-12-20 10:53 UTC）。 | `eval-fail-1220.log`、issue #9、`last-accuracy.failed.json` |
| 2026-12-21 P1-5 第五批 / eval 修正验证 | 提交 `05b40a08`（本地 `da59ff45`）：E2E **`50709604443`**（9m36s）→ Typecheck **`50709604378`**（10m29s）→ Deploy **`50710655016`**（4m25s）→ 自动 Live Gate **`50711118622`**（**66/66**，4 警告）；Pages `llms.txt` 已 75 条含 crud-page.en。**规范域 EdgeOne** 在本轮检查时仍为旧 `llms.txt`（74 条，Last-Modified 12-19 17:15 UTC）—— 已过 ~1h 未追上，疑似构建延迟/失败，待复查。 | `e2e-r12.json`、`tc-r12.json`、`live-gate-r12.log` |
| 2026-12-21 eval 闭环补强 / 规范域观察 | 提交 `42d76fbd`：E2E **`50715919193`**（7m53s）→ Typecheck **`50715919195`**（10m36s）→ Deploy **`50716807003`**（7m6s）→ 自动 Live Gate **`50717594457`**（**66/66**，4 警告）。规范域 EdgeOne 仍停在 12-19 17:15 UTC 构建（`/md/guide/crud-page.en.md` 回退 4245B、FAQ 旧、llms 74 条）而 Pages 已 75；live gate 新增 `paths.llms` 两套对账警告（落后记 warning）；待控制台检查。 | `e2e-r13`/`tc-r13`/`deploy-r13`/`live-gate-r13`、本地探测 |
| 2026-12-21 P1-5 第六批（changelog 英文摘要） | 英文覆盖 **21/21 篇指南**（changelog 为摘要，完整条目仍为中文生成页）；FAQ 21；facts 21；llms 75→**76 条 / 50→51 镜像**；`changelog.en` 含当前版本表 / 升级前要点 / 最新发布索引 / 各包 CHANGELOG 链接；规范域 EdgeOne 仍停更待控制台处理；提交后由新 CI/Deploy/Live Gate 验证。 | 见下轮记录 / `.tmp-eval/` |
| 2026-12-21 发布后改进批次（命名/changelog 自动块/组件英文 Tier 1/noUnchecked(vue3)/spike） | 本地：consistency 201/201（待本批提交后最终跑）；main build/budget 预期 495.x/479.5/298.9；e2e overlay 2 passed；vue3 770 tests；actions parity 3×；spike 105/105；提交后由新 CI/Deploy/Live Gate 验证（Live Gate 仍受规范域停更影响）。 | 见下轮记录 / `.tmp-eval/release/` |
| 手动 Deploy Docs | run **`50254848117` success**（4m6s，2026-12-18 16:13–16:17 CST）：三站构建 + budget + prerender + 合并 + 部署 GitHub Pages 成功 | `gh run view 50254848117`、`deploy-run.json` |
| 自定义域（EdgeOne Pages） | 随 master 推送自动重建：B 推送后三站切到 2.1.0（2026-12-18 16:23）；**2026-12-19 热修后** `main.esplus-ai.com/guide/.../` 返回真实预渲染内容、`/quickstart/` 等返回 noindex 跳转壳（`es-plus-shell`），`antdv`/`esui` 壳页同步；旧 `master 未发布` 横幅与 `blob/main` 链接已消失 | live gate `paths.*` + `live-gate-2.1.1.log` |
| 实网 gate | **2026-12-19 热修后 66/66 通过**（16:24；4 警告：3 个 Pages/base 指纹 + 规范域软 404）；**P1 首批后 CI 自动 gate `50477043642` 66/66**（5 警告：多出 `npm.mcp.tools` 环境警告）；**加 `build @es-plus/shared` 后 CI 自动 gate `50479728032` 66/66 / 4 警告**（仅剩 base 指纹 ×3 + EdgeOne 软 404）。2026-12-18 原 gate 61/61 保留为历史 | `.tmp-eval/release/live-gate-2.1.1*.log`、`live-gate-ci.log`、`live-gate-r2.log`、`live-gate.json` |
| 收尾 commit | 2026-12-18：`3ce8999a`→…→`6a709f25`（`v2.1.0` tag）→`14fedf93`；2026-12-19 热修：`e95ee0e5`（本地，remote `65e5953a`）、`d565504f`（esbuild site 解析修复）、本文件所在收尾提交；`v2.1.0-hotfix.1` tag 指向热修收尾提交 | `git log` / GitHub API / Releases |
| 发布说明 | `RELEASE-NOTES-2.1.0.md`（根目录，已记录发布/部署/live gate 状态） | — |
| 外部登记 | MCP 官方 Registry：**已发布 2.1.0**（2026-12-18；Registry 现存 1.5.0 / 2.0.0 / 2.1.0）；GitHub Release：**已建 `v2.1.0`**（latest；target `6a709f25`；https://github.com/liujiaao/es-plus/releases/tag/v2.1.0）；仓库 homepage 已切 `https://main.esplus-ai.com/`、description 已更新；GitHub Discussions **已开启**；GoatCounter `es-plus.goatcounter.com` **已可访问（HTTP 200）**；Social preview 仍为**人工项**（GitHub 无公开设置 API，Settings → Social preview 上传 `docs/brand/social-preview.png`） | `server.json`、Registry、Releases 页、`gh api repos/liujiaao/es-plus` |
| CI 现状 | **全绿**：2026-12-18 C5/C6；2026-12-19 热修 `50462846378`/`50462846429`/`50463318333`/`50463318350`；P1 首批 `50475512769`/`50475512790`/`50476392869`/`50477043642`；P1 决策/边界 `50478511699`/`50478511663`/`50479385950`/`50479728032`；P1-8 `50480740146`/`50480740262`/`50481455207`/`50482083508`；P1-7 `50484195487`/`50484195474`/`50484961122`/`50485602089`；两次红（benchmark/subsite 片段）均被部署门禁正确拦截 | `tc-*.json`、`e2e-*.json`、`deploy-*.json`、`live-gate-*.log` |
| 三站 URL | main https://main.esplus-ai.com/ · es-pc https://antdv.esplus-ai.com/ · es-eui https://esui.esplus-ai.com/ · Pages https://liujiaao.github.io/es-plus/ | — |

### 10.2 本次已知问题 / 后续

1. **CI 收尾（已完成）**：workflow scope 已取得（`gh auth refresh -h github.com -s workflow`），4 个 workflow 改进已推（remote `6a709f25`）；新 workflow 首跑（`50269669700` / `50269669578`）暴露 5 项并已在 C5 修复（core typecheck 改相对导入；`tools/list` sourceHash CRLF→LF；docs-build 去掉全站 budget；site-artifacts 先 budget/prerender 后 shells；`create-es-plus` workspace 名无 `@es-plus/` 前缀）。复跑 **Typecheck `50274992006` / E2E `50274991849` 全绿**，Typecheck 成功后 **自动 Deploy Docs `50276347883` success**。后续仅改 RELEASE 文档会再触发一轮 CI/Deploy（预期绿）；不再需要 workflow scope。
2. **已清零**：`capability-map.json`（releaseNote / release-state / ai-mcp-tools / ai-crud / ai-origin-claim / ai-artifact）、`guide-pages.spec.ts`（2.1.0/1.10.0/1.6.0/23-17）、`check-guide-pages.mjs:75`（按 released 分支）、benchmark（493.3/638.4/298.1）、`installation.md` 重复/截断与 `vue2-eol.md` 重复章节（按 `d285f6db` 干净基线重建）、`es-eui` 首页 `blob/main`→`blob/master`、`site-structure` 发布态。
3. **实网 gate / 部署**：2026-12-18 已完成；2026-12-19 热修后 **66/66**（新增路径层硬判据）。Pages 根绝对 `/product` 资源已改 base 感知（`assetUrl`），实测不再报资源 404；剩余 4 条非硬警告：① 三站 Pages 与自定义域 base 不同导致入口指纹差异（设计如此）；② 规范域未知路径仍 200（EdgeOne SPA 软 404，需控制台配置 404 响应/重写规则，`paths.soft404` 已记为警告并纳入 `release-state.next`）。GitHub 直连时通时断，gate 用 `api.github.com` 回退。
4. **未随本次发布完成的能力/边界**：Vue2 方案 A（es-eui 升 2.7）未做；AI 组合 `origin=ai` 仍缺（`order-ops-composition` 是 `origin=config`，不冒充 AI）；英文 54 页未译；a11y 残余（库内小目标/对比度/重复 id 等）；主站性能优化（Element Plus 288.8 KB、AntDV 图标等）；`composition-three-end` 保持 **partial**（2.6 需映射、2.7 需 TS 设置；as-is 仍 `not-runnable-as-is`）；Vue2 已 EOL；eval 读数沿用 2026-12-16（未复跑；`last-accuracy.json` 仍为 `artifactSource=local` / `runId=null`，夜间 `eval-llm.yml` 最近运行失败，待恢复/手动刷新）；core composition-wiring branches 覆盖 68.75%（阈值已校准，待补测试回 86）。
5. **外部登记（基本完成）**：MCP 官方 Registry ✅（2.1.0）；GitHub Release ✅（`v2.1.0`，target `6a709f25`，latest，npm 2.1.0 发布物）；2026-12-19 热修另打 **`v2.1.0-hotfix.1`**（target=热修收尾提交；GitHub Release 非 latest，注明 npm 包仍 2.1.0）；仓库 homepage/description ✅；Discussions ✅；GoatCounter ✅；**仅 Social preview 仍待人工**（Settings → Social preview 上传 `docs/brand/social-preview.png`，GitHub 无公开 API）。
6. **环境清理**：临时 CONNECT 代理已停止；`npm pack` tgz 仅在 `.tmp-eval/`（未跟踪）；工作区干净；本地 `release-live` 为热修分支（含全部提交），远端 `master` 见 §10.1；`v2.1.0` tag 保持 2026-12-18 发布提交不变，热修以 `v2.1.0-hotfix.1` 标记；`workflow-fixes` 为历史备份分支；**待人工项**：Social preview 上传、EdgeOne 控制台配置未知路径 404。
7. **勘误（2026-12-19）：2.0.0 工具面为 19/13，不是 19/15**。`@es-plus/mcp-server@2.0.0` tag 的 `packages/mcp-server/tools-list.snapshot.json` 实测 `profiles.full=19` / `profiles.front-door=13`，`es-plus-docs/src/docs/migration.md` 同口径；旧稿 / 旧 release-state 写的 19/15 是笔误。`docs/product/release-history.json` 与 `docs/product/facts.json` 的 `previousTools` 采用 **19/13**；`RELEASE.md`（§0 / §1.5 / §7.3 / §7.5）与 `RELEASE-NOTES-2.1.0.md` 已同步改正。
8. **审计 P0-3 / P0-4 收尾（2026-12-19，未发版、未触发 eval）**：① eval 新鲜度语义：默认一致性链对 `measuredAt > 7 天` 只警告（master 上也不阻断文档部署），`measurement` 不完整 / `corpusHash` / `promptFingerprint` 不符仍按原规则；`--release` / `ESPLUS_EVAL_RELEASE=1`（`npm run release:preflight` 调用）对过期 / 不完整 / 指纹缺失或不符全部硬失败；② `eval-llm.yml` 失败 / 缺 key 时自动创建或更新 issue（`issues: write`；不动 badge/commit 逻辑）；③ 发布事实单源：`docs/product/release-history.json` → `scripts/gen-release-facts.mjs` → `docs/product/facts.json`（可重现；`check:release-state` 逐字节校验）；④ `release:preflight` = release-state（含 facts）+ strict eval freshness + changeset 清零；⑤ README / 发布说明的 eval 徽章来源改为实话：当前读数仍为 2026-12-16 本地跑批（`artifactSource=local` / `runId=null`），夜间 `eval-llm.yml` 最近运行失败（如手动 dispatch `42239673277` 的 `401 failed to authenticate API key`），未伪造 nightly；⑥ 公开残留清理：release-state `next`、roadmap（中 / 英）、能力地图 `release-state` 行、Cases「10 例→11 例」。
9. **2026-12-19 发布后热修（P0-1 / P0-2；站点/CI/测试，npm 包仍 2.1.0）**：① **规范域内容层根因**：主站 EdgeOne 项目只装站点依赖，旧 `site-module-loader` 静态 `import esbuild` 从根 node_modules 解析失败 → `gen-prerender`/壳未产出；改为 `createRequire(站点 package.json)` + 站点缓存后，规范域与 Pages 均返回 30 篇预渲染内容；② **构建即生成**：`siteStaticPlugin` 进主站/es-pc Vite `closeBundle`、es-eui `npm run build` 末尾生成壳；`deploy-docs` 生成+校验 shells；③ **route-contract 单源**：只有 30 篇预渲染文章路径 canonical，`/guide/composition` 等静态 Vue 页改回 hash；壳改 `noindex,follow` 跳转（hash canonical、子站 duplicate 指主站、route 级 description）；llms/子站 llms 改回 hash；`docSummary` 跳过 `:::`；`/product` 资源 base 感知；④ **验证**：三站壳 20/29/42=91、内容 30、llms 62 条、检查 `check:site-shells`/`check:llms`/`check:prerender`/`check:product-assets`/`check:landing`/`check:crud-demo` 全绿；新增 core 44 + shared 5 测试，core branches 87.6% 阈值回 86；`deploy-docs`/`typecheck`/`eval-llm` workflow 变更已推。
10. **2026-12-19 P1 首批（P1-1 部署门禁 / P1-6 站点 UX·a11y；未发版）**：① **部署前置**改为 E2E + Typecheck 双绿（Deploy 由 E2E 触发并等待同 SHA 的 Typecheck；`workflow_dispatch` 仍可应急跳过）；② 新增 [live-gate.yml](.github/workflows/live-gate.yml)：Deploy 成功后自动 + 每日 05:23 UTC 定时 + 手动，失败自动开/更新 issue、证据上传 artifact；③ `ai-relay` 26 测试进 E2E CI；④ **P1-6**：能力地图默认全部 37 行、`/ai-crud` 生成/预设/回放自动到预览 + 代码/JSON 复制下载、AI 画廊按 replay 数据给回放入口（冻结配置不冒充模型产物）、组件文档面包屑可点（AdvancedDoc 无 `/advanced` 索引路由，暂不硬接）、Doc chunk 失败可见错误+刷新重试、搜索索引失败提示+重试、搜索 dialog/listbox/option ARIA + 快捷入口改 button + 键盘/Esc、主站激活/悬停对比度 `--es-brand-strong`/`--es-brand-tint` + `aria-current`、三站横幅关闭按钮 ≥24px；⑤ 验证：eslint 0、三站构建通过、consistency 201/201、main 定向 e2e 55 passed、subsite 15 passed；**CI 实跑**：E2E `50475512769` → Typecheck `50475512790` → Deploy `50476392869` → 自动 Live Gate `50477043642`（66/66）全绿；两次红（benchmark 漂移、subsite benchmark 片段）被部署门禁正确拦截；⑥ **基准刷新**：P1-6 后 494.9/638.5/298.8 KB gz（主站 +1.6KB，未破回归线），benchmark / llms / 子站片段同步。
11. **2026-12-19 P1 决策与边界（P1-3 / P1-4 / P1-7 / P1-8；未发版）**：① [Vue2 策略 ADR](docs/internal/vue2-support-policy-2026-12-19.md)：冻结 A（不升 2.7）、C 为 2.6 生成物唯一契约、测试/守卫证据与未验证项（Vite 5+2.6、UMD、SSR）；② [AI 主张与验证边界 ADR](docs/internal/ai-claim-boundaries-2026-12-19.md)：`origin=ai` 仅 2 个 CRUD 案例、组合仍无真实模型取证、`verify_artifact` 只判结构、组合信封仍 FNV、`patch/handoff` 仅 CRUD；公开 `docs/ai/ai-showcase.md` 补 4 条边界；③ [AntDV 首屏体积 ADR](docs/internal/antdv-bundle-decision-2026-12-19.md)：决策与落地记录（P1-7 见下条）；④ [安全与供应链边界 ADR](docs/internal/security-boundaries-2026-12-19.md)：`formatter/render/click` 是宿主执行的源码、无沙箱；`verify_artifact` 非安全审计；AI 中继 Origin 可伪造；GoatCounter 无 SRI/CSP；CSP/SRI/SBOM 留待部署侧/后续；公开 `/guide/crud-page` 新增「安全边界」章节；⑤ live-gate 自动跑出的 `npm.mcp.tools` 环境警告已由 `build @es-plus/shared` 修复，CI `50479728032` 为 **66/66 / 4 警告**；⑥ 仍待外部条件：真实 `origin=ai` 组合（模型凭据）、组合信封升 SHA-256（契约升版）、eval 刷新（12-23 前）、EdgeOne 404 控制台配置。
12. **2026-12-19 P1-7 落地（AntDV 图标按需注册；源码态，npm 2.1.0 未含）**：新增 `scripts/gen-antdv-icon-registry.mjs` → `antdv-icons.generated.ts`（默认注册 **73** 个仓库真实用到的 ADV 图标 + 合法未注册名字走惰性 `import()` 兜底，未知名字仍为空）；`icon.ts` 去掉 `import * as Icons`；`registerAntdIcons` 从 `@es-plus/adapter-antdv` 导出（在 `check-type-exports` 登记为 antdv 专属运行时 API）；es-pc 去掉 antd/icons 两个 manualChunks barrel 入口。**es-pc 首屏 638.5 → 479.5 KB gz（−159.0；回归线 650）**；benchmark 更新为 494.8 / 479.5 / 298.8；`/guide/adapter-antdv` 新增「图标解析与按需注册（下一版本）」并标注 npm 2.1.0 尚未包含。验证：icon 单测 14、adapter 全量 49 文件/802、es-pc e2e 6、consistency 201/201。余量：es-pc 距 400 目标还差 79.5（antd 组件库侧底）；ESLint 0。
13. **2026-12-19 P2 清理（低风险卫生；未发版）**：① 根目录 15 份历史 `ES-PLUS-*.md` + `ES-PLUS-DEFECTS.xlsx` 归档到 `docs/internal/history/`（新增索引 README；根只留 README*/RELEASE*/CONTRIBUTING/SECURITY/CODE_OF_CONDUCT）；② 删除 5 份陈旧 workspace 包级 lock（cli/mcp-server/shared/vue2/vue3，版本停在 1.x）与旧手工夹具 `test-project/`；依赖真相=根 lock，三站各自保留 → **4 份 lock**；③ 根 `package.json` 增补 `engines`（node ≥20 / npm ≥10）与 `packageManager: npm@10.9.8`；④ `create-es-plus` 保持非 scoped 名（`npm create es-plus` 解析约定）；⑤ `check-delivery-complete.mjs` 路径同步到 `docs/internal/history/`；`check:docs-layout`/`check:delivery`/`check:release-state`/`check:readme` 通过；consistency 待复跑。
14. **2026-12-19 P1-5 首批英文文档（未发版）**：新增 `installation` / `faq` / `vue2-eol` / `go-live-checklist` 四篇英文全文（约 1,342 / 1,463 / 964 / 1,160 words；保留版本/命令/边界与全部代码块，仅注释与正文英译）；`doc-meta` 补 `titleEn`+`enFile`、`doc-registry` 补 `CONTENT_EN` imports、FAQ 英文覆盖清单同步（旧 5 篇→实际 11 篇；zh 源 + es-pc/es-eui faq 片段 + llms 镜像同步）；**facts `articles.en` 7→11 / `enGuides` 7→11；llms 62→66 条 / 37→41 镜像**。新增 [英文路由与文档平台决策 ADR](docs/internal/english-routing-decision-2026-12-19.md)：**不做 `/en/` 路径与 `hreflang`**（hash 路由 + 部分路径化会让 hreflang 自相矛盾；绑定 SSG/3.0，满足核心英文覆盖 ≥80% 或英文 SEO 需求再开）；语言仍走 locale 切换，canonical 仍以中文路径页为准。验证：`check:bundle-sources` 21 中 + 11 英、`check-llms` 66/41、`check-guide-pages` 474、`check:site-claims`/`doc-numbers`/`release-state`/`subsite-docs`、`consistency` **201/201**；main e2e `guide-pages+layout` **22 passed**；构建/budget（495.0/479.5/298.8）通过。遗留：`vue2.en.md` 缺 C mapping 小节（新英文页引用了该标题）、`go-live` 保留 SSR 运行时中文消息原文、`/en/`+hreflang 待 SSG。
15. **2026-12-19 P1-5 第二批 + vue2 strict（未发版）**：① `adapter-antdv.en.md`（1,474 词，含「图标解析与按需注册（下一版本）」及 npm 2.1.0 未含口径）、`schema-setup.en.md`（556 词，标题 `IDE Schema Setup` 对齐 en-US 侧栏）；② `vue2.en.md` 补「Running generated output on Vue 2.6 (C mapping)」23 行，与 installation/vue2-eol 引用一致；③ `getting-started.en.md` 修正「Three render targets」只列两端 → 补 `@es-plus/adapter-antdv` 与链接；④ FAQ 英文覆盖清单 11→13（zh + en + 子站 faq 片段 + llms）；**facts `articles.en` / `enGuides` 11→13；llms 66→68 条 / 41→43 镜像**；⑤ `@es-plus/vue2` 启用 `strict: true`：修 `render-dom-tb.ts` 的 `render` prop 签名（strictFunctionTypes 与列配置 `(h, ctx)` 不兼容），typecheck/build/480 测试通过；vue3 的 strict 收口在同一轮完成（见下条）；⑥ 删除 `.changeset/config.json` 中不存在的 `es-plus-ui` ignore。遗留：`vue2.en` 除 C 映射外仍有旧译文；组件/高级英文页未译；`/en/`+hreflang 待 SSG。
16. **2026-12-19 P1-5 第三批 + vue3 strict（未发版）**：① `permission-i18n.en.md`（650 词，14 代码块）、`recipes.en.md`（1,650 词，10 个配方）、`benchmark.en.md`（4,428 词，数字/日期/哈希逐项同源，含 2026-12-19 口径与 P1-7 图标说明）；② `vue2.en` C mapping 之外，`getting-started.en` 补第三端；FAQ 清单 13→16；**facts `articles.en` 13→16；llms 68→71 条 / 43→46 镜像**；③ **`@es-plus/vue3` 启用 `strict: true`**：修复 5 个 strict 错误（use-dialog 显式 `DialogCallable` 返回 + destroyCurrent 类型挂载；checkbox handler `unknown`+`Boolean`；#file 插槽参数收窄；use-form-request 跨边界 cast）与 tsconfig.build 额外 3 个（es-form 的 `FormItemOption` 漂移 ×2、ElCollapse `onUpdate:modelValue` 宽入参）；`typecheck`/build/**770 tests** 通过；完整记录与剩余 `noUncheckedIndexedAccess`/类型统一见 [ts-strictness ADR](docs/internal/ts-strictness-2026-12-19.md)；④ 说明：`actions-detail-parity` 全量首跑 1 次失败、单独与复跑均通过（并发时序抖动，记录为待查）；⑤ 遗留：`permission-i18n` 的 `<demo name title description>` 在 markdown 渲染器里不被识别（zh 源既有问题，建议扩正则）；benchmark 主站当前实测 495.2 vs 文档 494.8（±0.4 KB 构建波动，容差内）；组件/高级英文页未译；`/en/`+hreflang 待 SSG。
17. **2026-12-19 `<demo>` 富属性修复 + eval 工作流状态修正**：① `permission-i18n` 的 `<demo name title description />` 曾被 `doc-markdown` 旧正则漏匹配，页面输出原始 `<demo>` 标签、示例不挂载；解析器改为支持可选 `title`/`description`（引号内含 `>` 安全、属性 HTML 转义、无名标签原样保留），`Doc.vue` 把 `data-demo-title`/`data-demo-desc` 透传 `DemoBlock`；② `check-code-fence` 新增 fixture（title 转义 / description / 成对写法 / 无裸标签）→ 13 组断言；`layout.spec.ts` 新增 `permission-i18n` 挂载断言（标题/说明可见、无裸 `<demo>`）→ main e2e **23 passed**；③ 复查发现 **`eval-llm.yml` 处于 `disabled_manually`**（所以 11-06 后无夜间跑批）；已 `gh workflow enable` 恢复 active；根因仍是 `ANTHROPIC_API_KEY` 401（历史 run `42239673277`），恢复密钥后 nightly 才会刷新；eval 仍为 12-16 本地跑批（`artifactSource=local`），**12-23T14:46Z 到期**，`release:preflight` 会硬拦过期；④ 构建/budget（495.4/479.5/298.8）、prerender、consistency 201/201 通过。
18. **2026-12-19 文档平台 / SSG / history 决策（P2/3.0 前置）**：新增 [docs-platform-ssg-decision-2026-12-19.md](docs/internal/docs-platform-ssg-decision-2026-12-19.md)：**不迁 VitePress/Docusaurus/Astro、不切 history、不做 SSG**；继续「Vite 构建 + route-contract 预渲染 30 篇 + 非文章 hash 壳」；history 不提供任意路径客户端回退，只允许显式别名表（当前 3 个旧静态页壳）；`/en/`+hreflang 仅在 SSG/路径化 spike 中实现（验收含两套 base、canonical/hreflang、sitemap/llms/404、旧链接、首屏预算与构建时间）；EdgeOne 软 404 留作外部控制台项，不靠把未知路径重写首页掩盖。
19. **2026-12-19 P1-5 第四批英文（未发版）**：`contributing.en.md`（113 行/1,085 词）、`cli.en.md`（685 行/1,974 词，25 代码块）、`usage.en.md`（943 行/2,135 词，24 代码块；`usage` 的 `titleEn` 取侧栏名 `Global Config`，H1 仍 `Usage`）；FAQ 清单 16→19；**facts `articles.en`/`enGuides` 16→19；llms 71→74 条 / 46→49 镜像**；英文覆盖 **19/21 篇指南**（仅 `crud-page`、`changelog` 未译；组件/高级页未译）。验证：bundle-sources 21 中+19 英、llms 74/49、guide-pages 474、consistency 201/201（代理轮次末态）；build/prerender 由本批提交后的 CI 验证。遗留：`cli` 13 行运行时中文（预设名/关键词/`✔ 已生成`）按示例保留并加注；`usage` H1 `Usage` vs 侧栏 `Global Config` vs zh `使用` 三处命名不统一（待产品选定后一并改）；`/en/`+hreflang 仍待 SSG。

20. **2026-12-20 下一版本发布计划（未执行）+ 类型收口**：① 新增 [next-release-plan-2026-12-20.md](docs/internal/next-release-plan-2026-12-20.md)：相对 npm 2.1.0，仅 `@es-plus/adapter-antdv`（minor 1.7.0）、`@es-plus/vue2`（patch 1.7.1）、`@es-plus/vue3`（patch 1.10.1）需 bump；shared/mcp/cli/core 无源码变化，不建议 v2.2 伞 tag；changeset 草案未落盘；eval 12-23 到期是发版硬闸；② **`FormItemOption` 统一（已落地）**：vue3 改为 core 单源别名（去掉 30 字段副本与 3 处跨边界 cast）；`check-type-exports`/`check-option-shape`/`check-site-api-drift` 支持 core 别名；重新生成 mcp-server `bundled/*.d.ts`；vue3 typecheck/build/770 tests、consistency 201/201 通过；③ `noUncheckedIndexedAccess` 测量：core 156 / shared 150 / vue3 vue-tsc 6+ 错，暂不启用；④ `actions-detail-parity` 本轮未再复现。
21. **2026-12-20/21 eval 夜间失败排查与跟进（外部阻塞）**：① 12-20 夜间 `50606724195` 失败 42m48s，日志为 `401 failed to authenticate API key`（issue #9 中 key/model 均 present → 非缺 key；需轮换/恢复 secret 对应 key 或检查 ANTHROPIC_BASE_URL/中继鉴权）；② 失败仅写旁路 `last-accuracy.failed.json`（已随 `e1afd03f` 入库），不覆盖徽章/主产物；自动 issue **#9** 已创建并评论诊断；③ 已修正 `eval-llm.yml` 失败夜提交信息：staged 不含 `last-accuracy.json` 时提交 `record failed nightly eval artifact [skip ci]`，不再误导为 refresh badge；④ `check:eval-freshness` 默认模式对失败旁路/commit 漂移只警告、exit 0；`release:preflight` 仍会在 **12-23T14:46Z** 后硬拦；⑤ 其余：定时 Live Gate `50615872335` 66/66（5 警告，含 GitHub 直连回退/指纹/软 404 类）。
22. **2026-12-21 P1-5 第五批 `crud-page` 英文（未发版）**：`crud-page.en.md`（1,086 行 / 4,052 正文词 / 22 代码块 / 41 标题 / 10 表；非注释代码逐行一致，仅 52 行注释英译；`## Security boundary: function strings are code` 与 P1-6 边界完整保留）；`titleEn: Full-page CRUD Guide`（对齐 en-US 侧栏）；FAQ 19→20；**facts `articles.en` 19→20；llms 74→75 条 / 49→50 镜像**；英文覆盖 **20/21 篇指南**（仅 `changelog` 2,483 行未译；组件 6 + 高级 3 仍中文）；验证：bundle-sources 21 中 + 20 英、llms 75/50、guide-pages 474、check-code-fence 41 篇/444 块、consistency 201/201；遗留：页内代码示例保留中文 UI 文案（125 行，页首加注）、3 处运行时/默认标签按英文说明、H1 与 titleEn 不同（沿用 usage 先例）、`changelog` 建议英文摘要而非全文。
23. **2026-12-21 eval 失败 issue 闭环补强 + 规范域重建停更排查**：① `eval-llm.yml` 新增「成功自动关闭仍 open 的 eval-failure issue」步骤（只在整体 success 时关）；失败 HINT 补充 `401 failed to authenticate API key` 判定；② issue #9 仍 open（12-20 夜间 401；已评论诊断；等待密钥/中继恢复 + 下一次夜间）；③ **规范域 EdgeOne 停更（截至 2026-12-21 13:20 CST 仍停更）**：Round 12/13 推送后规范域仍停在 **2026-12-19 17:15 UTC** 的构建（Last-Modified 未变）；证据：`/md/guide/crud-page.en.md` 在规范域回退 4245B 默认壳、`/guide/faq/` 为旧清单、`llms.txt` 74 条（Pages 75 条、含 crud-page.en）；Pages 正常且 live gate 66/66（旧构建仍满足 30 文章/壳/llms 旧链接的硬判据）—— **这是 live gate 的盲区**；④ 已在 `paths.llms` 增加「规范域 vs Pages 条目对账」：Pages 有而规范域缺 → **warning**（部署传播窗口可暂时落后；持续落后=EdgeOne 构建失败/停更，需控制台检查）；下轮 CI gate 应显示该警告；⑤ 处理建议（外部）：检查 EdgeOne 构建日志/配额/连接，必要时手动重建；重建后 `llms.txt` 应回到 75 条且 `/md/guide/crud-page.en.md` 返回真实 md。
24. **2026-12-21 P1-5 第六批 `changelog` 英文摘要（未发版）**：`changelog.en.md` 为**英文摘要**（明确标注：完整生成记录仍为中文 `更新日志` / 各包 CHANGELOG / GitHub Releases）：当前版本表（core 1.6.0 / vue3 1.10.0 / vue2 1.7.0 / antdv 1.6.0 / shared·cli·mcp 2.1.0）、升级前要点 5 条（D12 / P2-2 host-protocol@1 / G3 / S23 / A33）、2.1.0 发布索引与各包 CHANGELOG 链接、更早版本链接；`titleEn: Changelog`；FAQ 20→21（中英文均注「英文页为摘要」）；facts 20→21；llms 75→76 条 / 50→51 镜像；英文覆盖 **21/21 篇指南**（其中 changelog 为摘要；组件 6 + 高级 3 仍中文）；遗留：生成页仍是中文全文、`changelog.en` 不随 `changelog:gen` 自动更新（需人工同步）。
25. **2026-12-21 命名统一（usage / crud-page）**：`usage` H1 使用→全局配置、en H1 Usage→Global Config、`doc-meta.title` 使用→全局配置（与 zh 侧栏/FAQ 一致）；`crud-page` H1 →「整页 CRUD 指南（EsCrudPage）」/ en「Full-page CRUD Guide (EsCrudPage)」、`doc-meta.title` →「整页 CRUD 指南」（与 en-US/zh 侧栏、FAQ 一致）；`titleEn` 保持 Global Config / Full-page CRUD Guide；e2e/overlay/guide-pages 通过。
26. **2026-12-21 `changelog.en` 摘要自动同步**：`gen-site-changelog.mjs` 扩展——`changelog.en` 的「Current versions」表与「Latest release」索引改为 `<!-- AUTO:current-versions -->` / `<!-- AUTO:latest-release -->` 自动块，数据来自 package.json + release-history/release-state（含 changed/unchanged、tools、发布说明链接）；`changelog:gen` 同时写源与 `public/md` 镜像；`--check` 校验自动块（过期为红）；英文叙述性「Read before upgrading」仍人工维护（不伪造英文全文）。
27. **2026-12-21 组件 6 篇 / 高级 3 篇英文策略 + Tier 1 pilot**：新增 [components-advanced-english-strategy-2026-12-21.md](docs/internal/components-advanced-english-strategy-2026-12-21.md)（Tier 1 标题/导语；Tier 2 特性卡+示例分组；Tier 3 示例/API 表保持中文源；不计入指南 21/21）；落地 `component-doc.en.ts`（6）/`advanced-doc.en.ts`（3）overlay + 两视图 `locale==='en-US'` 合并 + 顶部「English overview (pilot)」显式提示；`check:guide-pages` 增加 overlay 覆盖守卫（480 项）；`layout.spec.ts` 增加英文 overlay e2e（标题/导语/提示；中文标题不变）。
28. **2026-12-21 noUncheckedIndexedAccess（vue3 启用）+ actions-detail-parity 隔离**：vue3 修 7 处（es-form 分组/索引、column-item、vxe-engine、#file 槽）后 `tsconfig.noUncheckedIndexedAccess=true`，typecheck/build/770 tests；vue2 `vue-tsc` 暴露 18 错（暂不启用）；core `tsc` 156 / shared 150 仍待清（见 ts-strictness ADR）；`actions-detail-parity` 临时目录改为 `.tmp-actions-detail-<pid>` + 动态 import 按 basename，单测连跑 3 次通过（770 全量通过）。
29. **2026-12-21 `/en/` + hreflang spike**：`scripts/spike-en-paths.mjs` 把 21 篇英文指南渲染到 `.tmp-eval/spike-en/en/guide/<slug>/`（不接生产）；结果 **21/21、63 hreflang、21 sitemap URL、105 断言全过**；发现生产化前置 6 项（119 处 hash 链接需 locale-aware、changelog 摘要语义、sitemap/llms 双向 alternates、两套宿主+404、语言切换/canonical/JSON-LD、仅 21 指南）；结论/计划见 [ssg-en-hreflang-spike-2026-12-21.md](docs/internal/ssg-en-hreflang-spike-2026-12-21.md)；**不合并 `/en/` 生产路由**（EdgeOne 停更未恢复是硬前置）。
---

## 附：命令速查

```bash
# 发布前
npm run check:consistency            # 201/201
npm run tools:list:check
npm run check:composition-demo && npm run check:crud-demo
node scripts/gen-eui-composition-demo.mjs --check
node scripts/gen-ai-composition-case.mjs --check
npm run check:release-state
npm run build:packages && npm run typecheck
# 三站 build 后：
node scripts/check-bundle-budget.mjs && node scripts/gen-prerender.mjs --check
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=ai-gallery-docs
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=vue2

# 发版
npx changeset version
git add -A && git commit -m "chore(release): ..."
git push origin release-live:master
gh workflow run publish.yml --ref master
gh run list --workflow publish.yml --limit 3

# 核对（显式官方源）
for p in @es-plus/shared @es-plus/mcp-server @es-plus/cli @es-plus/core @es-plus/vue3 @es-plus/vue2 @es-plus/adapter-antdv create-es-plus; do
  printf '%-28s %s\n' "$p" "$(npm view "$p" version --registry=https://registry.npmjs.org)"
done
git ls-remote --tags origin | Select-String '2.1.0|1.6.0|1.10.0|1.7.0|0.2.0'

# 收尾
npm run docs:sync && npm run site-data:gen && npm run llms:gen && npm run subsite-docs:gen && npm run changelog:gen
npm run check:release-state && npm run check:site-claims && npm run check:doc-numbers && npm run check:guide-pages
npm run check:consistency

# 部署与实网
gh workflow run deploy-docs.yml --ref master      # Typecheck 红时手动；绿时自动
npm run release:live-gate -- --retries=3 --wait=20000
```

**发布负责人签字 / 日期**：root（自动发布执行） / 2026-12-18 · 证据目录：`.tmp-eval/release/`（gitignored，不随仓库发布）。

---

## 11. 2.1.1 批次发布记录（2026-12-21）

### 11.1 已核实事实

- **发布范围**：包级批次；`@es-plus/adapter-antdv` 1.6.0→**1.7.0**（P1-7 图标按需注册 + `registerAntdIcons`）、`@es-plus/vue2` 1.7.0→**1.7.1**（strict 类型）、`@es-plus/vue3` 1.10.0→**1.10.1**（strict 类型 + `FormItemOption` core 单源）；`@es-plus/shared`/`mcp-server`/`cli` 保持 **2.1.0**（linked 组无变更）、`core` 1.6.0、`create-es-plus` 0.2.0 不变；工具面仍 23/17。
- **Publish**：run **`50740254913`**（`workflow_dispatch`，OIDC）success；日志：发布 3 包（adapter 1.7.0 / vue2 1.7.1 / vue3 1.10.1），跳过 shared/mcp/cli（2.1.0 已发布）；新 tag `@es-plus/adapter-antdv@1.7.0`、`@es-plus/vue2@1.7.1`、`@es-plus/vue3@1.10.1` 已由 workflow 推送。
- **npm 核对**（registry.npmjs.org）：adapter-antdv **1.7.0** / vue2 **1.7.1** / vue3 **1.10.1**；core 1.6.0 / shared 2.1.0 / cli 2.1.0 / mcp-server 2.1.0 / create-es-plus 0.2.0；`@es-plus/adapter-antdv@1.7.0` provenance 存在（SLSA provenance v1）；tarball 可访问。
- **version commit**：`d98aa080`（`chore(release): 2.1.1 版本准备 ... [skip ci]`；含 package.json × 3 / CHANGELOG × 3 / package-lock）。
- **release commit**：`91254004`（remote；本记录更新提交在其后，`[skip ci]`）；含 release-state released、release-history 2.1.1、facts、README/README.en、why(.en)、getting-started/installation(.en)、comparison(.en)、roadmap(.en)、ai-showcase、GuideAiDelivery、capability-map、two-routes、changelog.en、release notes、changelog 生成物、version-matrix、es-eui v1.7.1 时间线、e2e 修正。
- **发布态**：`status=released`、`checkedAt/releasedAt=2026-12-21`、`published=releaseVersions`（8 包）、`pendingChangesets=0`、`unreleased=[]`；`release-history` 2.1.1（previous 2.1.0，tools 23/17）；facts 重新生成。
- **eval 与 preflight**：升版前 `npm run release:preflight` 通过（eval 为 2026-12-16 本地完整测量，age < 7 天）；读数 **12-23T14:46Z 到期**；夜间 2026-12-20 run `50606724195` 因 401 失败（issue #9，key 无效/中继鉴权，非缺 key）；本次发布按负责人明确指示执行，未刷新 eval，发布说明已声明沿用旧读数。
- **CI / Deploy / Live Gate**：E2E **`50744151734`**（8m19s）→ Typecheck **`50744151781`**（13m30s）→ Deploy Docs **`50745278861`**（9m4s）均 success；自动 Live Gate **`50746526188`** **失败 63/66、6 警告** → 自动开 issue **#10**。失败 3 项：`main.home.banner` / `pc.home.banner` / `eui.home.banner` 在**规范域**仍显示旧版本（缺 vue3 1.10.1 / vue2 1.7.1），因 EdgeOne 仍停更在 2026-12-19 17:15 UTC 构建；Pages 已是新构建（`llms.txt` 76 条含 `changelog.en.md`、2.1.1 横幅）；`paths.llms` 警告（规范域 74 / Pages 76）；另有 3 个 Pages↔规范域指纹差异警告（旧构建所致）与软 404 警告。**这是规范域部署阻塞，不是 npm/Pages 发布失败**；EdgeOne 重建后需重跑 Live Gate（见 §11.2 / §11.3）。
- **规范域 EdgeOne**：发布时仍停更（最后成功构建 2026-12-19 17:15 UTC；llms 74 vs Pages 76；`crud-page.en`/`changelog.en` 缺失；FAQ 旧）；导致本次 Live Gate 3 项横幅失败 + issue #10；需控制台检查构建/配额/连接并手动重建；Pages 侧已更新到 2.1.1（llms 76、changelog.en 可访问、banner 新版本），npm 3 包与 tags 正常。
- **未做/不变**：MCP Registry 保持 2.1.0（mcp-server 未 bump）；`GENERATOR_VERSION` 保持 2.1.0（shared 未 bump）；无 `v2.2.0` 伞 tag；GitHub Release 发布页可选未建。

### 11.2 已知问题 / 后续

- eval 401 / issue #9 未恢复；12-23T14:46Z 后 `release:preflight` 会硬拦下一次发布；需轮换 `ANTHROPIC_API_KEY` 或修复 `ANTHROPIC_BASE_URL` 中继。
- 规范域 EdgeOne 停更未解决；本次 Live Gate 因此失败（3 项横幅 + issue #10）；控制台重建后应回到 76 条 llms、新 md 可访问、banner 1.10.1/1.7.1，并重跑 Live Gate 关闭 issue #10。
- 组件 6 篇 / 高级 3 篇英文、SSG/`/en/`+hreflang spike、`changelog.en` 摘要自动同步、`noUncheckedIndexedAccess`（core 156/shared 150）、`actions-detail-parity` 并发隔离、`usage`/`crud-page` 命名统一仍待做。
- `@es-plus/mcp-server` 的 `bundled/*.d.ts` 已随 FormItemOption 单源在仓库刷新，但 npm 2.1.0 tarball 未变；下一次 mcp-server 发布会带入（届时需更新 MCP Registry 与工具面核对）。
- 包级发布语义：`release-history.version` 现在是发布标签（2.1.1），不再强制等于 mcp-server 版本（2.1.0）；守卫已相应调整；下次完整发布仍建议按 mcp-server 版本对齐并更新 MCP Registry。

### 11.3 运行记录（回填）

- Publish：**`50740254913`** success（4m58s；OIDC）；npm 3 包 + 8 包 latest 核对通过；3 个 per-package tag 指向 d98aa080；provenance 抽查通过；unpkg 200；tarball 可访问（adapter tarball 含 icon 产物；vue3 含 types）。
- E2E：**`50744151734`** success（8m19s，full suite）。
- Typecheck：**`50744151781`** success（13m30s）。
- Deploy Docs：**`50745278861`** success（9m4s）。
- Live Gate：**`50746526188`** **failure**（63/66 通过、3 失败、6 警告；4m22s）；失败项均为规范域旧构建横幅（main/pc/eui home.banner 缺 1.10.1/1.7.1）；Pages 新构建（llms 76/含 changelog.en；Pages 指纹与规范域不同）；issue **#10** 自动创建。待 EdgeOne 重建后重跑。
- 本地验证：consistency 201/201；build/budget 495.6 / 479.5 / 298.9；prerender；main e2e 23 passed；check:release-state 141；site-claims/doc-numbers/capability-ledger/version-matrix 通过。
- 备注：在 EdgeOne 恢复前，Live Gate 会持续红（issue #10）——这是当前唯一未绿的发布环节。
- **最终验证批次（`a160473b`，2026-12-21）**：E2E **`50752606077`**（8m49s）、Typecheck **`50752606094`**（9m47s）、Deploy Docs **`50753841259`**（4m27s）均 success；自动 Live Gate **`50754482753`** **失败 5/66**（全部为规范域旧构建：`main/pc/eui.home.banner` 缺 1.10.1/1.7.1、`main.guide-changelog` 缺 1.10.1、`main.guide-why` 脚注缺 1.10.1/1.7.1；`changelog` 的 evaluate ReferenceError 已修复，期望值全部从 facts 派生）；Pages 为新构建（llms 76 含 changelog.en、指纹与规范域不同）；issue **#10** 更新。确认失败与代码/发布无关，仅 EdgeOne 停更。
- **后续 gate 复跑（2026-12-21）**：记录提交 `2d6dcde1` 触发的自动 Live Gate **`50749931745`** 仍失败（5 项、6 警告，issue #10 更新）：规范域 `main/pc/eui.home.banner` 旧版本（缺 1.10.1/1.7.1）、`main.guide-why` 旧脚注、`main.guide-changelog`；其中 changelog 项是 **live-gate 自身 bug**（在浏览器 `evaluate` 里引用 Node 常量 `MCP_VERSION/EXPECTED_VERSIONS` → ReferenceError），已改为返回 body 后由 Node 侧 `validate` 比对（并补入本提交）；其余 4 项均为 EdgeOne 停更所致。Pages 侧仍是新构建（llms 76）；Web 内容检查不变。`live-gate` 的期望值/版本串在本提交后均从 `FACTS`/`EXPECTED_VERSIONS` 派生，后续完整发布不再写死旧版本号。

## 12. 2.2.0 发布记录（2026-12-28）

### 12.1 已核实事实

- **发布范围**：完整 2.2.0 批次；`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` 2.1.0→**2.2.0**，`@es-plus/core` 1.6.0→**1.7.0**，`@es-plus/vue3` 1.10.1→**1.11.0**，`@es-plus/vue2` 1.7.1→**1.8.0**，`@es-plus/adapter-antdv` 1.7.0→**1.8.0**；`create-es-plus` 0.2.0 不变；工具面仍 **23 / 17**。
- **changeset**：2 份（shared/mcp/cli minor；core/vue3/vue2/adapter-antdv minor）已消费；`release-state` 切 `released`；`GENERATOR_VERSION` / `server.json` 2.2.0。
- **Publish**：run **`52238429636`** success（2026-12-28，5m35s；`workflow_dispatch`，OIDC）；发布 7 包：shared 2.2.0 / mcp-server 2.2.0 / cli 2.2.0 / core 1.7.0 / vue3 1.11.0 / vue2 1.8.0 / adapter-antdv 1.8.0；7 个 per-package tag 已由 workflow 推送；`create-es-plus` 0.2.0 未重发。
- **npm 核对**：`npm run release:verify-published` **27/27**（8 包 latest 与目标版本、8 个 tag、unpkg 新能力文件、mcp-server `mcpName`）；tarball 已下载核对（shared 新模块、mcp-server 新工具文件、core `FormItemOptionOf`）；provenance 由 OIDC 发布链生成。
- **version commit**：`15ae86a6`（`chore(release): 2.2.0 版本提交 ... [skip ci]`）；基于 `origin/master` `67e7be10`，快进 2 个提交（feature `9219e401` + version `15ae86a6`）。
- **release commit**：`9834cb41`（release-state released / release-history 2.2.0 / facts / README/why/installation / banners / GuideAiDelivery / capability-map / release notes / changelog 生成物）；CI 修复提交 `b738ad22`（vue2 SSR hoist、CLI coverage、site budget doc 容差）。
- **发布态**：`status=released`、`checkedAt/releasedAt=2026-12-28`、`published=releaseVersions`（8 包）、`pendingChangesets=0`、`unreleased=[]`；`release-history` 2.2.0（previous 2.1.1，tools 23/17）；facts 重新生成。
- **eval 与 preflight**：`release:preflight` 1/3、3/3 通过，2/3 eval 强校验失败（`last-accuracy.json` 仍为 2026-12-16 本地完整测量，`artifactSource=local` / `runId=null`；11.6 天未刷新，超过 7 天上限；不是 prompt 指纹问题）。发布按负责人明确指示先执行，发布说明已声明沿用旧读数；后续需恢复 `ANTHROPIC_API_KEY` / 中继并刷新 `npm run eval:llm`。与 2.1.1 批次的处理一致。
- **CI / Deploy / Live Gate**：E2E **`52247892476`** success（9m9s）、Typecheck **`52247892464`** success（11m54s）、Deploy Docs **`52249228033`** success（5m52s）；自动 Live Gate **`52250059599`** **失败 60/66、6 失败、5 警告**。6 项失败全部是**规范域（EdgeOne）仍是旧构建**（main/pc/eui 横幅缺 2.2.0/1.11.0/1.8.0、main.guide-changelog 缺新版本、main.guide-ai-delivery 缺 2.2.0、main.guide-why 旧脚注）；Pages 已是 2.2.0 新构建，npm 8 包 / tarball / 23·17 均通过。这是规范域停更（issue #10），不是 npm/Pages 发布失败。
- **首轮 CI 失败与修复**：`9834cb41` 的首轮 E2E/Typecheck 因 `vue2` SSR（workspace hoist 的 `vue-server-renderer` 解析到根 Vue 3）、CLI coverage（新增 intake 未测）和 es-eui 文档体积跨平台差异（本地 297.8 / CI 299.1，超出 1 KB 容差）失败；已在 `b738ad22` 修复并通过。
- **MCP 官方 Registry**：2026-12-30 已更新 `io.github.liujiaao/es-plus@2.2.0`（`mcp-publisher 1.8.7` 经 GitHub device flow 授权，`validate` / `publish` 成功；Registry 现存 1.5.0 / 2.0.0 / 2.1.0 / 2.2.0；`server.json` 的 version / packages[].version 与 `@es-plus/mcp-server@2.2.0` 一致）。

### 12.2 已知问题 / 后续

- eval 仍为 2026-12-16 本地读数（issue #9 key/中继）；下一次发版前必须刷新，否则 `release:preflight --release` 会硬拦。
- 规范域 EdgeOne 停更未解决（issue #10）；Pages 与规范域两套线上产物均需核对，Live Gate 可能因规范域旧构建失败。
- 组件 6 篇 / 高级 3 篇英文、`/en/` + hreflang 生产化、`noUncheckedIndexedAccess` 存量、真实 `origin=ai` 组合、组合信封 SHA-256、Social preview 仍为后续项。
- 本次发布为完整 minor 批次；无 `v2.2.0` 伞 tag，只有 changesets per-package tag。

### 12.3 运行记录（回填）

- Publish：**`52238429636`** success（5m35s；7 包 / 7 tag）。
- npm：`release:verify-published` **27/27**；8 包 latest + tarball + unpkg 新能力文件核对通过。
- E2E：**`52247892476`** success（9m9s，full suite）；Typecheck：**`52247892464`** success（11m54s）。
- Deploy Docs：**`52249228033`** success（5m52s）；Pages 已是 2.2.0 新构建。
- Live Gate：**`52250059599`** failure（60/66 通过、6 失败、5 警告）；失败项全部为规范域 EdgeOne 旧构建（issue #10），Pages / npm 正常；EdgeOne 重建后重跑。
- 首轮失败修复：`9834cb41` 的 vue2 SSR hoist、CLI coverage、es-eui 体积文档容差问题已在 `b738ad22` 修复。
