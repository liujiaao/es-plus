# @es-plus/shared

> Shared toolchain for **es-plus**: structured CRUD config schemas, deterministic generators, composition/artifact contracts, verification and evidence, handoff, and the AI first-mile intake contracts used by `@es-plus/cli` and `@es-plus/mcp-server`.

[![npm version](https://img.shields.io/npm/v/@es-plus/shared.svg)](https://www.npmjs.com/package/@es-plus/shared)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://github.com/liujiaao/es-plus/blob/master/LICENSE)

**[在线文档](https://main.esplus-ai.com/)** · **[GitHub](https://github.com/liujiaao/es-plus)** · **[Vue 3 渲染端](https://www.npmjs.com/package/@es-plus/vue3)** · **[Vue 2 渲染端](https://www.npmjs.com/package/@es-plus/vue2)** · **[MCP Server](https://www.npmjs.com/package/@es-plus/mcp-server)** · **[CLI](https://www.npmjs.com/package/@es-plus/cli)**

**三端线上演示**（同一份配置，换的只有渲染器）：[Vue 3 + Element Plus](https://main.esplus-ai.com/) · [Vue 3 + Ant Design Vue](https://antdv.esplus-ai.com/) · [Vue 2 + Element UI](https://esui.esplus-ai.com/)

## 它是什么

`@es-plus/shared` 是 **配置层与确定性编译/验证链的服务端与构建期公共实现**。它不渲染 UI，也不启动 MCP 服务；它提供三端渲染器、CLI 和 MCP Server 共用的数据模型、生成器与契约。

同一份配置在这里被校验、生成、补丁、验证和回读；三端渲染器只负责把产物渲染成 Vue 3 / Vue 2 / Ant Design Vue 页面。

## 安装

```bash
npm install @es-plus/shared
# 或
pnpm add @es-plus/shared
```

通常不需要单独安装：它由 `@es-plus/vue3` / `@es-plus/vue2` / `@es-plus/adapter-antdv` 及 CLI/MCP 工具链间接引入。

## 主要能力

- **配置 schema 与校验**：`validateConfig`、`createSchemaValidator`、`listAvailableSchemas`；覆盖 `form-item` / `table-column` / `table-options` / `dialog-options` / `btn-config` / `api-params`。
- **确定性生成**：`generateCrudConfig`、`generateFromConfig`、`generateCrudSchema`、`generateScaffold`、`generateAppEntry`；不调用模型。
- **组合与产物**：`es-plus.composition@4`、`es-plus.artifact@3`、`patch@1`、`handoff@1` 的生成、校验、回读与宿主区处理。
- **可验证交付**：`verifyArtifact`（`esplus.verify@1`，只判不改）、`es-plus.evidence@1` 证据包校验、`summary.compile` 状态。
- **第一公里契约**：`es-plus.spec@1` 与 `es-plus.design@1` 的结构/证据校验和确定性投影。
- **能力台账**：`capabilityLedger()` 是 AI 意图键与三端能力的单一真源；同时投影为 MCP 资源与文档站点台账。
- **AI 宿主协议**：`host-protocol@1`、`artifact@3`、`composition@4`、`handoff@1` 等契约及类型。

## 快速示例

```ts
import { validateConfig } from '@es-plus/shared'

const result = validateConfig(
  { formItemList: [{ prop: 'name', label: '姓名', formtype: 'Input' }] },
  'form-item',
)
if (!result.valid) {
  console.error(result.errors)
}
```

AI 可验证交付链：

```ts
import { EVIDENCE_CONTRACT, verifyArtifact } from '@es-plus/shared'

// 结构裁判：不编译、不执行、不读盘、不调模型。
const verdict = verifyArtifact({ files, target: 'vue3', mode: 'schema' })
console.log(verdict.passed, verdict.summary.compile, EVIDENCE_CONTRACT)
```

CLI 可用 `es-plus verify` 生成 `es-plus.evidence@1` 编译证据包；MCP 侧对应 `verify_artifact`。两者共用本包内的 `verifyArtifact` 实现，避免服务端与 CLI 出现两套判据。

## 边界

- 这是**共享库**，不是 UI 组件库，也不是独立 MCP Server。
- 生成器是确定性的；模型调用、需求提取和页面接线由宿主 / MCP / CLI 负责。
- `verify_artifact` / `verifyArtifact` 只检查产物形状与结构，不证明业务正确或运行时行为。
- 真实编译证据由宿主显式提供 build/typecheck 命令后产生；`@es-plus/cli` 的 `verify` 不自动安装依赖。
- `spec@1` / `design@1` 不接收图片、不做 OCR、不做视觉推理；宿主负责把需求转成结构化契约。

## 相关包

| 包 | 用途 |
| --- | --- |
| [`@es-plus/core`](https://www.npmjs.com/package/@es-plus/core) | 框架无关的公共类型、布局与运行时辅助 |
| [`@es-plus/cli`](https://www.npmjs.com/package/@es-plus/cli) | 命令行生成、校验、patch、verify、intake |
| [`@es-plus/mcp-server`](https://www.npmjs.com/package/@es-plus/mcp-server) | 面向 AI 编码工具的 MCP 工具面（23 / 17） |
| [`@es-plus/vue3`](https://www.npmjs.com/package/@es-plus/vue3) | Vue 3 + Element Plus 渲染端 |
| [`@es-plus/vue2`](https://www.npmjs.com/package/@es-plus/vue2) | Vue 2 + Element UI 渲染端 |
| [`@es-plus/adapter-antdv`](https://www.npmjs.com/package/@es-plus/adapter-antdv) | Vue 3 + Ant Design Vue 渲染端 |

## License

MIT
