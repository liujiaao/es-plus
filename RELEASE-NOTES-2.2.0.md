# ES-Plus 2.2.0 发布说明（2026-12-28）

> **状态：已发布（2026-12-28）**。npm 已于 2026-12-28 发布 2.2.0；Publish run **52238429636** success（7 包 + 7 个 per-package tag）。E2E/Typecheck/Deploy Docs 均 success，Pages 已是 2.2.0 新构建；Live Gate 60/66 因规范域 EdgeOne 旧构建（issue #10）未过。版本与发布态的唯一真源是 [`docs/product/release-state.json`](./docs/product/release-state.json)，流程见 [`RELEASE.md`](./RELEASE.md)。

## 版本表（2026-12-28）

| 包 | 2.1.1 批次 | 2.2.0 | 级别 | 说明 |
|---|---:|---:|---|---|
| `@es-plus/shared` | 2.1.0 | **2.2.0** | minor | shared verify/evidence、spec/design 契约、capability ledger 数据源 |
| `@es-plus/mcp-server` | 2.1.0 | **2.2.0** | minor | `coverage_report` 可选 spec/evidence、`verify_artifact.summary.compile`、prompt inventory scope；工具面仍 23 / 17 |
| `@es-plus/cli` | 2.1.0 | **2.2.0** | minor | 新增 `es-plus verify`（显式构建证据包）与 `es-plus intake` |
| `@es-plus/core` | 1.6.0 | **1.7.0** | minor | `FormItemOptionOf`、`EsFormModel`、公共契约类型 46 |
| `@es-plus/vue3` | 1.10.1 | **1.11.0** | minor | 导出新公共类型；loading parity |
| `@es-plus/vue2` | 1.7.1 | **1.8.0** | minor | 导出新公共类型；vxe parent slot 兼容修复；SSR/loading parity |
| `@es-plus/adapter-antdv` | 1.7.0 | **1.8.0** | minor | 导出新公共类型；SSR（隔离）/loading parity |
| `create-es-plus` | 0.2.0 | 0.2.0 | 不变 | — |

发布标签为 **2.2.0**（完整 minor 批次）；工具面仍 **23 tools / 17 front-door**，**没有新增 MCP 工具**。`es-plus-ui` 继续冻结，不参与发布。

## 升级

```bash
npm install @es-plus/shared@2.2.0 @es-plus/mcp-server@2.2.0 @es-plus/cli@2.2.0 \
  @es-plus/core@1.7.0 @es-plus/vue3@1.11.0 @es-plus/vue2@1.8.0 @es-plus/adapter-antdv@1.8.0
```

`create-es-plus@0.2.0` 不变；`npx @es-plus/mcp-server` 发布后安装到 2.2.0。

## 亮点

### 1. 可验证交付：真实编译证据（`@es-plus/shared` / `@es-plus/cli` / `@es-plus/mcp-server`）

- 新增 **`esplus.evidence@1`** 与共享的 `verifyArtifact` 实现；MCP 与 CLI 不再各写一份校验器。
- 新增 **`es-plus verify <envelope>`**：支持显式 `--build-command` / `--typecheck-command`（也会读取 envelope 中的显式命令），落盘日志、日志哈希、退出码和最终 `esplus.verify@1`；
  - 不自动安装依赖，不执行 envelope 里未显式提供的命令；
  - 构建/类型检查失败时不会把证据包标成通过；
  - `--materialize` 可在构建前落盘产物，`--compile-log` 仍可复用宿主日志。
- `verify_artifact.summary.compile` 明确报告 `skipped` / `clean` / `error`，但保持 **只判不改**；服务端仍不编译、不调模型。
- 新增仓库复合 Action `.github/actions/verify`，在 CI 中封装同一 CLI。
- 新增 `npm run release:verify-published` 发布后核对脚本（npm latest / versions、per-package tag、unpkg 新能力文件、mcp-server `mcpName`）。

### 2. 第一公里：结构化规格与设计转写（`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli`）

- 新增 **`es-plus.spec@1`**：页面清单带 `source.text` / 是否 `verbatim` / page `evidence[].quote`；`validateSpecInventory` 校验证据引用。
- 新增 **`es-plus.design@1`**：宿主转写的 screens → regions → controls/slots；CLI `es-plus intake` 只做确定性投影（候选字段/插槽），**不生成代码、不接收图片、不做 OCR**。
- `coverage_report` 支持可选的 `spec` 与 page `evidence`；提供 `spec` 时对 `evidence[].quote` 做逐字校验，并将错误并入 `inventoryErrors`。
- `spec-to-surfaces` 增加 `scope: 'inventory'`，可产出 `es-plus.spec@1` 清单；默认仍是一页 surfaces 意图。
- 没有新增 MCP 工具，没有把 PDF/Word/视觉解析器放进服务端；第一公里仍由宿主把原文转成结构化契约。

### 3. 能力台账站点化（`@es-plus/shared` / 站点）

- `capabilityLedger()` 继续是 AI 意图键能力的单一真源；新增生成器把台账投影为：
  - `docs/ai/capability-ledger.json`
  - `es-plus-docs/src/data/generated/capability-ledger.js`
- `/capabilities` 页面新增「AI 意图键台账」区块：场景、CRUD 键处置、无表分支、三端矩阵。
- 新增 `check:ai-ledger`（生成物同源守卫），避免文档/站点与源码漂移。

### 4. 公共类型与三端 parity（`@es-plus/core` / 三端）

- 公共契约类型从 45 增至 **46**：新增 `FormItemOptionOf<T, Attrs>` 与 `EsFormModel<T>`；三端公共入口零 `any`（`check:public-type-any`）。
- 新增 `check:public-type-any`：TS AST 扫描 5 个公共类型文件，作为公共 API 的 zero-any 门禁。
- 新增三端 loading 竞态 parity 测试；vue2/antdv 新增 SSR 测试（antdv 受上游 CSS-in-JS 限制，测试使用组件隔离边界）。
- 修复 vue2 vxe-engine 的 `parentSlots` 类型与 `undefined` slot 处理。
- 没有新增 `rawCode`；生成仍保持「配置层 → 确定性编译 → 三端运行 → 可验证交付」主线。

## 破坏性 / 注意事项

- **无 major 破坏**；7 个包为 minor，`create-es-plus` 不变。
- MCP 工具面不变（**23 / 17**）；`coverage_report` 的 `spec`/页面 `evidence` 是可选扩展，旧调用保持兼容。`verify_artifact.summary.compile` 是新增字段；旧调用忽略即可。
- CLI 新增命令，不改变既有 `create` / `validate` / `patch` 行为。
- 公共类型新增是加法；`FormItemOptionOf` / `EsFormModel` 不替代既有 `FormItemOption` / 表单模型类型。
- **antdv 完整 SSR 仍受 Ant Design Vue 4 CSS-in-JS 上游限制**：无 `window`/`document` 的 Node SSR 可能在上游库内抛错；仓库测试隔离验证了 `@es-plus/adapter-antdv` 自身，不宣称 antdv 全量 SSR 通过。
- `es-plus.evidence@1` 的结果取决于宿主显式提供的 build/typecheck 命令与真实退出码；它不是“自动安装依赖”或“自动修复”工具。
- **eval 读数未刷新**：`last-accuracy.json` 仍是 2026-12-16 的本地完整测量（`artifactSource=local` / `runId=null`）；发布前 `release:preflight --release` 要求新鲜 eval，发布时该强校验未通过，**按负责人明确指示先执行 npm 发布**（与 2.1.1 批次处理一致）。需恢复 `ANTHROPIC_API_KEY` / 中继并重跑 `npm run eval:llm`；不得手改测量产物，也不得把旧读数表述为当前实测。
- **EdgeOne 规范域停更（外部）**：2.1.1 批次发布的 Live Gate 已有 issue #10；2.2.0 发布后需重建 EdgeOne 并重跑 Live Gate。Pages 与 npm 是两个独立核对面。
- **MCP 官方 Registry 已更新**：`io.github.liujiaao/es-plus@2.2.0` 于 2026-12-30 发布（`mcp-publisher validate` / `publish` 成功；Registry 现存 1.5.0 / 2.0.0 / 2.1.0 / 2.2.0；`server.json` 与 `@es-plus/mcp-server@2.2.0` 一致）。

## 发布后验证

发布完成后按顺序执行并留证据：

```bash
# 1) npm / tags / 新能力文件（本脚本只读实网）
npm run release:verify-published

# 2) 站点 + npm + tarball + MCP 工具面（如 EdgeOne 尚未恢复，会明确失败）
npm run release:live-gate

# 3) release-state 切 released 后
npm run check:release-state
npm run check:consistency
```

另需核对：Publish run success；8 个包的 registry latest 与 tarball；per-package tags；Deploy Docs（E2E + Typecheck 双绿）；MCP Registry（已于 2026-12-30 更新到 2.2.0）；并回填本说明的 Publish run / npm / tags / Deploy / Live Gate 记录。

发布后已核对（2026-12-28）：

- **Publish**：run **`52238429636`** success（5m35s；OIDC）；发布 7 包：`@es-plus/shared` 2.2.0 / `@es-plus/mcp-server` 2.2.0 / `@es-plus/cli` 2.2.0 / `@es-plus/core` 1.7.0 / `@es-plus/vue3` 1.11.0 / `@es-plus/vue2` 1.8.0 / `@es-plus/adapter-antdv` 1.8.0；`create-es-plus` 0.2.0 未变；7 个 per-package tag 已推送。
- **npm / tags**：`npm run release:verify-published` **27/27 passed**（8 包 latest 与目标版本、8 个 tag、unpkg 新能力文件、mcp-server `mcpName`）；npm tarball 已下载核对，shared/mcp/core tarball 含对应新文件与 `FormItemOptionOf`。
- **证据**：`.tmp-eval/release/post-publish-verify.json`（gitignored）。
- **规范域 / Pages / Live Gate（2026-12-28）**：E2E `52247892476`、Typecheck `52247892464`、Deploy Docs `52249228033` 均 success；Pages 主站横幅与 changelog 已到 2.2.0，llms 76 条。Live Gate `52250059599` **60/66 通过、6 失败、5 警告**：6 项失败全部为规范域 EdgeOne 旧构建（横幅 / changelog / ai-delivery / why），issue #10 已更新；npm 8 包 / tarball / 23·17 / Pages 均正常。EdgeOne 重建后需重跑 Live Gate。

## 发布准备验证（2026-12-28，本地）

- `npm run check:consistency`：**203/203** 全绿。
- `npm test`：8 个 workspace **4655** 测试通过（adapter-antdv 807 / cli 115 / core 828 / create-es-plus 8 / mcp-server 469 / shared 1174 / vue2 483 / vue3 771）。
- `npm run typecheck`、`npm run build:packages`、`npm run build:sites`：通过。
- `npm run test:e2e`：6/6 组合通过。
- `npm run test:e2e:runtime`：**200 passed / 7 skipped**。
- 首屏：**495.5 / 479.5 / 297.8 KB gz**（主站 / es-pc / es-eui，本地最终构建；Linux CI 对 es-eui 实测约 299.1，跨平台 gzip 容差 2 KB）；`check:prerender`：30 页一致。
- `npm run release:preflight`：发布态 1/3 通过、changeset 3/3 通过；**2/3 eval 强校验失败**（`last-accuracy.json` 已过期，`artifactSource=local` / `runId=null`，不是 prompt 指纹问题）。发布时按负责人明确指示先执行 npm 发布；后续必须恢复 `ANTHROPIC_API_KEY` / 中继并重跑 `npm run eval:llm`，不得手改测量产物。

## 已知限制

- 组件 6 篇 / 高级 3 篇英文未译；`changelog.en` 仍为摘要；`/en/` 生产化与 hreflang 仍为后续项。
- `noUncheckedIndexedAccess` 未启用（core / shared / vue2 仍有存量）。
- 真实 `origin=ai` 组合、组合信封 SHA-256、Social preview 仍为后续项。
- 本次未做 major；没有 `v2.2.0` 伞 tag，只有 changesets per-package tag。

## 发布记录

- **Publish**：run **`52238429636`** success（2026-12-28；`release-live` → `master`，version commit `15ae86a6`）。
- **npm 核对**：`npm run release:verify-published` **27/27**；8 包 latest 与目标版本一致；tarball / unpkg 新能力文件可访问；provenance 由 OIDC 发布链生成。
- **tags**：7 个 per-package tag 已由 Publish workflow 推送（shared/mcp/cli 2.2.0、core 1.7.0、vue3 1.11.0、vue2 1.8.0、adapter-antdv 1.8.0）。
- **Deploy Docs / Live Gate**：Deploy Docs `52249228033` success（5m52s）；Live Gate `52250059599` failure（60/66 通过、6 失败、5 警告），失败全部为规范域 EdgeOne 旧构建（issue #10）；Pages 已新构建，npm/Pages 正常。
- 发布流程：[`RELEASE.md`](./RELEASE.md)。
