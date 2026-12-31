# ES-Plus 2.2.1 发布说明（shared README patch）

> **状态：准备中（尚未发布）**。本说明对应 `master` 分支的 2.2.1 准备提交；`@es-plus/shared` 已升到 **2.2.1**，等待审批后通过 GitHub Actions OIDC 发布。发布态唯一真源是 [`docs/product/release-state.json`](./docs/product/release-state.json)，流程见 [`RELEASE.md`](./RELEASE.md)。上一版说明见 [`RELEASE-NOTES-2.2.0.md`](./RELEASE-NOTES-2.2.0.md)。

## 这次改了什么

只改一个包：

| 包 | 2.2.0 | 2.2.1 | 级别 |
|---|---:|---:|---|
| `@es-plus/shared` | 2.2.0 | **2.2.1** | patch |

- 新增 [`packages/shared/README.md`](./packages/shared/README.md)，并在 `package.json` 的 `files` 中显式包含 `README.md`。
- README 说明 shared 的职责：配置 schema / 校验、确定性生成器、artifact / patch / verify / evidence / handoff 契约、spec/design intake 与能力台账。
- `GENERATOR_VERSION` 随 shared 版本升到 **2.2.1**（生成物版本号变化；无运行时/API 变更）。
- `@es-plus/mcp-server` / `@es-plus/cli` 保持 **2.2.0**，`@es-plus/core` 1.7.0、`@es-plus/vue3` 1.11.0、`@es-plus/vue2` 1.8.0、`@es-plus/adapter-antdv` 1.8.0、`create-es-plus` 0.2.0 均不变；本批不发布这些包。
- 工具面仍 **23 tools / 17 front-door**；无新增工具、无破坏性变更。

## 为什么发这个 patch

`@es-plus/shared` 之前没有 `README.md`，npm 包页与 tarball 中都没有；其他已发布包已有 README。补充 README 并随 2.2.1 发布，使 shared 的 npm 包也携带完整文档。

> npmjs.com 当前存在 README 展示索引故障（[npm/cli#10570](https://github.com/npm/cli/issues/10570)）；README 会进入 2.2.1 tarball 和 registry 顶层元数据，但 npm 页面是否展示取决于 npm 重新索引。这个 patch 不会重发 `@es-plus/vue3` 等已有 README 的包。

## 发布前验证（本地，2026-12-28）

- `npx changeset status`：仅 `@es-plus/shared` 2.2.1。
- `npm run check:release-state`：**160 项通过**（publishing 态；`GENERATOR_VERSION 2.2.1`、`server.json 2.2.0`、facts 新鲜）。
- `npm run check:consistency`：**203/203** 通过。
- `npm test`：全 workspace 通过；`build:sites` / `check:bundle-budget` / `check:prerender` 通过。
- `npm pack --workspace @es-plus/shared`：tarball 根目录含 `package/README.md`（含三站演示入口），版本 2.2.1。
- `npm run release:preflight`：1/3、3/3 通过，**2/3 eval 强校验失败**（旧读数，见已知限制）。
- 测试 / typecheck / build：按发布前命令执行（见 `RELEASE.md`）。

等待审批后执行：

1. 提交并推送版本提交；GitHub Actions Publish（OIDC）只发布 `@es-plus/shared@2.2.1`。
2. `npm run release:verify-published` 核对 npm latest / tarball / tag。
3. 切 `release-state=released`、补 `release-history` 2.2.1、刷新 facts / 站点 / 发布记录。
4. 重新生成三站并跑 live gate（规范域 EdgeOne 仍受 issue #10 影响）。

## 已知限制

- eval 仍为 2026-12-16 的本地读数（`artifactSource=local` / `runId=null`）；`release:preflight --release` 的 eval 强校验仍会失败。按负责人指示执行发布时需如实记录这个偏差。
- 本批只补 shared README；npm 页面 README 展示故障需要 npm 侧修复/重新索引，不由本批次代码修复。
