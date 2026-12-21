# ES-Plus 2.1.1 批次发布说明（2026-12-21）

> **2.1.1 是包级批次发布**：只包含 `@es-plus/adapter-antdv`、`@es-plus/vue2`、`@es-plus/vue3` 三个包的变化；`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` 仍为 2.1.0，`@es-plus/core` 1.6.0、`create-es-plus` 0.2.0 不变。工具面仍 **23 tools / 17 front-door**，MCP 工具与 `@es-plus/mcp-server` 2.1.0 不变，**无需更新 MCP Registry**。详见 [RELEASE.md](./RELEASE.md) §10 与 [发布记录](./RELEASE.md#10-发布记录2026-12-21)。

## 版本表（2026-12-21）

| 包 | 2.1.0 系列 | 2.1.1 批次 | 级别 | 说明 |
|---|---:|---:|---|---|
| `@es-plus/adapter-antdv` | 1.6.0 | **1.7.0** | minor | P1-7 图标按需注册 + `registerAntdIcons` |
| `@es-plus/vue2` | 1.7.0 | **1.7.1** | patch | `strict: true` 类型收口（纯类型） |
| `@es-plus/vue3` | 1.10.0 | **1.10.1** | patch | `strict: true`；`FormItemOption` 统一为 core 单源 |
| `@es-plus/shared` | 2.1.0 | 2.1.0 | 不变 | — |
| `@es-plus/mcp-server` | 2.1.0 | 2.1.0 | 不变 | 工具面仍 23 / 17；MCP Registry 保持 2.1.0 |
| `@es-plus/cli` | 2.1.0 | 2.1.0 | 不变 | — |
| `@es-plus/core` | 1.6.0 | 1.6.0 | 不变 | — |
| `create-es-plus` | 0.2.0 | 0.2.0 | 不变 | — |

## 升级

```bash
npm install @es-plus/adapter-antdv@1.7.0 @es-plus/vue3@1.10.1 @es-plus/vue2@1.7.1
```

其余包无需升级（保持 2.1.0 系列）；`npx @es-plus/mcp-server` 仍安装 2.1.0。

## 亮点

### 1. P1-7：Ant Design Vue 图标按需注册（`@es-plus/adapter-antdv` 1.7.0）
- `icon` 字符串解析不再强制打包全部 Ant Design Vue 图标：默认注册仓内常用图标（73 个），新增导出 **`registerAntdIcons(names?)`** 供宿主预注册业务图标；
- 合法但未注册的图标首次渲染时**异步加载完整图标包**并注册；未知图标名仍渲染为空（不报错、不阻塞页面）；
- 本站 es-pc 首屏 **638.5 → 479.5 KB gz**（P1-7 收益，回归线 650 KB 内）；
- 迁移/注意：
  ```ts
  import { registerAntdIcons } from '@es-plus/adapter-antdv'
  // 可选：在应用启动时预注册业务图标，避免首次渲染的异步加载
  registerAntdIcons(['CustomIcon', 'AnotherIcon'])
  ```
  - 若宿主依赖「任意合法图标名同步可用」，请显式 `registerAntdIcons` 预注册；未预注册的图标首次为异步（多一次请求）。
  - 无 `antd-icons` 配置的旧应用行为保持：默认图标同步可用，其余合法图标异步兜底。

### 2. `strict` 类型收口 + `FormItemOption` 单一真源（`@es-plus/vue2` 1.7.1 / `@es-plus/vue3` 1.10.1）
- `@es-plus/vue2` 与 `@es-plus/vue3` 均启用 TypeScript `strict: true`：修复 render prop、对话框返回类型、checkbox handler、`#file` 插槽等类型问题；**运行时行为不变**。
- **`@es-plus/vue3` 的 `FormItemOption` 现已统一为 `@es-plus/core` 的单源类型**（删除 vue3 的 30 字段副本，改用 core 导入别名）：
  - `isHidden` 函数形态第三参为 `formProps: unknown`（与 core/vue2 一致；此前 vue3 为 Element Plus `FormProps`）；
  - `render`、`dataOptions` 等字段类型随 core；`check-type-exports` / `check-option-shape` / `check-site-api-drift` 已支持 core 别名并核对成员集。
  - **注意**：这是公开类型变化（同一字段现在与 core 完全同型）；若下游对 `FormItemOption` 做了基于旧 vue3 专属类型细节的扩展/重载，请按 core 类型调整。

### 3. 文档与站点（随站点部署，非 npm 包内容）
- **P1-5 英文覆盖 21/21 篇指南**：新增 `installation` / `faq` / `vue2-eol` / `go-live-checklist` / `adapter-antdv` / `schema-setup` / `permission-i18n` / `recipes` / `benchmark` / `cli` / `usage` / `contributing` / `crud-page` / `changelog`（摘要）英文页；`llms.txt` 76 条 / 51 镜像；FAQ 同步 21。
- P0/P1/P2 修复：统一构建/部署与规范域+Pages 契约（文章路径预渲染、hash 壳、llms/sitemap/canonical/404/base）；`<demo>` 富属性挂载修复；live-gate 增加规范域↔Pages `llms.txt` 对账；English 路由与文档平台决策（不迁 SSG/不切 history，`/en/` 留 spike）；P2 清理（root 历史归档、锁文件/`test-project` 清理、`engines`/`packageManager`）。

## 破坏性 / 注意事项

- **无 major 破坏**。`@es-plus/adapter-antdv` 为 minor（新 API + 图标行为增强）；`vue2`/`vue3` 为 patch（类型收口/公开类型统一）。
- 图标行为：合法未注册图标首次为异步；如需同步请 `registerAntdIcons` 预注册。
- `FormItemOption` 类型统一（见上）；strict 类型可能暴露下游自有的隐式 `any`。
- **`@es-plus/mcp-server` 保持 2.1.0**：MCP 工具面、`server.json`、MCP Registry 条目均不变；仓库内 `bundled/*.d.ts` 已随 `FormItemOption` 单源刷新，将随下一次 mcp-server 发布进入 npm tarball（本批次 npm 的 mcp-server 2.1.0 tarball 不变）。
- **eval 读数未刷新**：`last-accuracy.json` 仍为 2026-12-16 本地完整测量（`artifactSource=local`、`runId=null`）；2026-12-20 夜间 `50606724195` 失败为 `401 failed to authenticate API key`（issue #9），**读数 12-23T14:46Z 到期**。本次发布前 `release:preflight --release` 通过（当时 age < 7 天）；发布后需尽快恢复 key/中继刷新，否则下一次发版会被硬拦。发布说明不把旧读数表述为「当前实测」。
- **规范域 EdgeOne 停更（外部）**：2026-12-19 17:15 UTC 后规范域未再重建；`main.esplus-ai.com` 的 `llms.txt` 仍 74 条、`crud-page.en`/`changelog.en` 缺失、FAQ 为旧版；Pages 已 76 条。本批次 release commit 会再次触发部署；若规范域仍不更新，需在 EdgeOne 控制台检查构建/配额/连接并手动重建（live gate `paths.llms` 已记 warning）。
- 发布标签：本批次不发布 `v2.2.0` 伞版本；per-package tag 为 `@es-plus/adapter-antdv@1.7.0`、`@es-plus/vue2@1.7.1`、`@es-plus/vue3@1.10.1`。

## 已知限制

- 组件 6 篇 / 高级 3 篇英文未译；`changelog.en` 为摘要且需随生成页人工同步；`cli` 运行时中文、SSR 运行时消息中文、`usage`/`crud-page` H1 与侧栏命名差异。
- `noUncheckedIndexedAccess` 未启用（core 156 / shared 150 错）；`actions-detail-parity` 并发稳定性待隔离。
- EdgeOne 软 404 未配置（`paths.soft404` 警告）；真实 `origin=ai` 组合、组合信封 SHA-256、Social preview 仍为外部/后续项。
- **规范域 EdgeOne 停更导致 Live Gate 未通过**（63/66，issue #10）；Pages / npm 正常；这是发布时唯一未绿环节，需控制台重建后重跑 gate。
- 无 `v2.2.0` 伞 tag/版本；`2.1.1` 为包级批次标签。

## 验证摘要

- **Publish**：run **`50740254913`** success（`workflow_dispatch`，OIDC；本地 version commit `d98aa080`，`[skip ci]` 以避免发布前部署中间态）。发布包：`@es-plus/adapter-antdv@1.7.0`、`@es-plus/vue2@1.7.1`、`@es-plus/vue3@1.10.1`；`shared/mcp/cli` 未重发（已是最新）；`core`/`create-es-plus` 未变。
- **npm 核对**（registry.npmjs.org）：`adapter-antdv` 1.7.0 / `vue2` 1.7.1 / `vue3` 1.10.1；`core` 1.6.0 / `shared` 2.1.0 / `cli` 2.1.0 / `mcp-server` 2.1.0 / `create-es-plus` 0.2.0。provenance 存在（`@es-plus/adapter-antdv@1.7.0` 抽查）；tarball 可访问。
- **tags**：`@es-plus/adapter-antdv@1.7.0`、`@es-plus/vue2@1.7.1`、`@es-plus/vue3@1.10.1` 已由 Publish 推送（指向 version commit `d98aa080`）。
- **CI / Deploy**：E2E **`50744151734`**（8m19s）、Typecheck **`50744151781`**（13m30s）、Deploy Docs **`50745278861`**（9m4s）均 success。
- **Live Gate**：`50746526188` **失败 63/66、6 警告** → issue **#10**。3 项失败均为**规范域**首页横幅仍显示旧版本（缺 vue3 1.10.1 / vue2 1.7.1；EdgeOne 仍停更在 2026-12-19 17:15 UTC 构建）；**Pages 已是 2.1.1 新构建**（`llms.txt` 76 条含 `changelog.en.md`、横幅新版本、changelog.en 可访问）。npm 3 包与 3 个 per-package tag 正常；待 EdgeOne 重建并重跑 Live Gate 后关闭 #10。
- 发布记录（含 Publish / tags / npm / 部署 / gate / 遗留）：[RELEASE.md](./RELEASE.md) §11。
- **后续 gate 复跑**：`50749931745`（记录提交 `2d6dcde1`）失败 5 项：规范域横幅/why 旧版本 + `changelog` 检查的 `evaluate` 引用 Node 常量（live-gate 自身 bug，已修）；最终批次 `a160473b` 的 Live Gate `50754482753` 仍失败 5 项，**全部为规范域旧构建**（main/pc/eui 横幅、changelog、why 缺 1.10.1/1.7.1），期望值已全部从 facts 派生；Pages 仍为新构建。

## 入口

- 站点：<https://main.esplus-ai.com/>（规范域，当前 EdgeOne 构建滞后）/ <https://liujiaao.github.io/es-plus/>（Pages 镜像）
- 子站：<https://antdv.esplus-ai.com/> · <https://esui.esplus-ai.com/>
- 发布说明：本文件；历史：[RELEASE-NOTES-2.1.0.md](./RELEASE-NOTES-2.1.0.md)；运行手册：[RELEASE.md](./RELEASE.md)
