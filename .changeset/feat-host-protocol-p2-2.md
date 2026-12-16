---
"@es-plus/mcp-server": minor
---

P2-2 —— `host-protocol@1` 宿主闭环协议：生成信封 `host` 块 + `verify_artifact` + `esplus://host-protocol` 资源 + 参考闭环测试。

## 新增

- **信封 `host` 块（`esplus.host@1`）**：`generate_scene` / `generate_crud` / `generate_composition` 的**成功**信封在
  `structuredContent.host` 携带 `state` / `states` / `ownership`（含 handoff hostRegions、`patch@1` host-local）/
  `preflight` / `runtime`（target·mode·entry·files）/ `preview` / `verify`（指向 `verify_artifact`，`filesFrom: envelope.files`）/
  `next[]` / `budget`（`maxModelCalls` / `maxTokens`）。`host` 是附加视图，**不参与** `fingerprint`；失败分支仍无信封。
- **`verify_artifact` 工具**（两档 profile 均注册，只判不改）：校验文件形状、唯一/安全相对路径、`target`/`mode`、
  `.vue` 的 `<template>`/`<script>` 结构、宿主 `compileLog` 错误特征；返回 JSON `{ contract: 'esplus.verify@1', passed, checks, failures, summary }`。
  接受 `envelope.files` 原样传入（忽略 `language`/`regions` 等额外键）。
- **状态机**：`draft → validated → generated → read → patched → verified`；`canHostTransition` / `transitionHostState`（非法迁移抛错）。
- **资源 `esplus://host-protocol`**：契约、状态机、ownership/patch、verify、next、budget 的单一真源（与 host 块构造、
  `verify_artifact` 校验逻辑同一模块 `src/host-protocol.ts`）；`mcp-server.md` / `AI-NATIVE-ARCHITECTURE.md` 只做摘要并指向它。
- **参考宿主闭环**：`__tests__/host-protocol.spec.ts` 在无模型、无网络下跑通 validate → generate → read → patch（`applyConfigPatch`）→ verify，
  并验证 `next[]` / `preflight` 工具在两档 profile 均已注册。

## 守卫与数字

- 新守卫 `check:host-protocol`（107 项）：源码打包执行 host 块 × 4 入口、next/preflight 注册、状态机、`verify_artifact` 好坏路径、
  资源与文档同源；接链 **189 步**；`check:guard-wiring` 绿。
- 工具面：full **22** / front-door **16**（+`verify_artifact`）；资源族 9 → **10**（+`esplus://host-protocol`）。
- 预算（30 KB / 355 KB 不变）：为容纳新工具，瘦身 `generate_composition` 描述与 `verify_artifact` 描述/字段；
  实测 front-door **28.8 KB** / full **354.3 KB**，`check:surface-budget` 绿；`tools-list.snapshot.json` 已刷新。
- 文档同步：`mcp-server.md` / `.en.md` 工具表 + 资源表 + 闭环说明；`AI-NATIVE-ARCHITECTURE.md` 工具手册/文件地图；`README` / `why-es-plus`
  工具与资源计数、KB 数；`server.json` / `cli-flags --help`；`llms:gen` 镜像已更新。
- 验证：MCP **462/462**；一致性链 **189/189**（见提交记录）。
