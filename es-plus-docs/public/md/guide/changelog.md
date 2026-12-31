---
title: '更新日志'
route: '/guide/changelog'
canonical: 'https://main.esplus-ai.com/guide/changelog/'
source: 'es-plus-docs/src/docs/changelog.md'
type: 'guide'
---
# 更新日志

> 本页由 `npm run changelog:gen` 从各包的 `CHANGELOG.md` 生成，**请勿手改**；完整历史见 [GitHub Releases](https://github.com/liujiaao/es-plus/releases)。

## 当前版本

| 包 | 版本 | 说明 |
|---|---:|---|
| `@es-plus/core` | 1.7.0 | 框架无关核心（类型 / 布局 / 校验） |
| `@es-plus/vue3` | 1.11.0 | Vue 3 + Element Plus 渲染端 |
| `@es-plus/vue2` | 1.8.0 | Vue 2 + Element UI 渲染端 |
| `@es-plus/adapter-antdv` | 1.8.0 | Vue 3 + Ant Design Vue 适配器 |
| `@es-plus/shared` | 2.2.1 | 配置 schema / 生成器 / 修复环 |
| `@es-plus/cli` | 2.2.0 | 命令行工具 |
| `@es-plus/mcp-server` | 2.2.0 | MCP Server（AI 工具面） |

## 最近一次发布

> 每个包只取 CHANGELOG 的最新一段；同一个 changeset 打在多个包上时合并为一条。

### Minor Changes

- Public type hardening (`FormItemOptionOf<T, Attrs>`, `EsFormModel<T>`, 46 contract types) plus vue2/antdv SSR and three-end loading parity tests; vue2 vxe parent-slot handling now filters undefined entries.

  <sub>影响：@es-plus/core / @es-plus/vue3 / @es-plus/vue2 / @es-plus/adapter-antdv</sub>

- AI-native closed-loop W1–W3: shared `verifyArtifact`/`es-plus.evidence@1`, CLI `verify` and `intake`, `es-plus.spec@1` / `es-plus.design@1` intake contracts, optional `coverage_report` spec/evidence validation, and `spec-to-surfaces` inventory scope. No new MCP tools; tool surface stays 23/17.

  <sub>影响：@es-plus/cli / @es-plus/mcp-server</sub>

### Patch Changes

- Add the package `README.md` to the npm publication (and include it explicitly in `files`). Documentation-only payload change; no runtime or API behavior changes.

  <sub>影响：@es-plus/shared</sub>

## 更早的版本

按包查看完整历史：

- `@es-plus/core`：[CHANGELOG](https://github.com/liujiaao/es-plus/blob/master/packages/core/CHANGELOG.md)
- `@es-plus/vue3`：[CHANGELOG](https://github.com/liujiaao/es-plus/blob/master/packages/vue3/CHANGELOG.md)
- `@es-plus/vue2`：[CHANGELOG](https://github.com/liujiaao/es-plus/blob/master/packages/vue2/CHANGELOG.md)
- `@es-plus/adapter-antdv`：[CHANGELOG](https://github.com/liujiaao/es-plus/blob/master/packages/adapter-antdv/CHANGELOG.md)
- `@es-plus/shared`：[CHANGELOG](https://github.com/liujiaao/es-plus/blob/master/packages/shared/CHANGELOG.md)
- `@es-plus/cli`：[CHANGELOG](https://github.com/liujiaao/es-plus/blob/master/packages/cli/CHANGELOG.md)
- `@es-plus/mcp-server`：[CHANGELOG](https://github.com/liujiaao/es-plus/blob/master/packages/mcp-server/CHANGELOG.md)
