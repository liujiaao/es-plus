---
"@es-plus/mcp-server": minor
---

P2-1e —— MCP `patch_config` 工具入口（`es-plus.patch@1`）；`host.ownership.patch` 指向它。

## 变更

- **新工具 `patch_config`**（full + front-door 均注册；工具面 22→**23** / front-door 16→**17**）：
  `patch_config({ config, ops, baseHash? })` —— 与 CLI `es-plus patch`、shared `applyConfigPatch` 同源：
  - `ops` = `ConfigPatchOperation[]`（`add/remove/replace/test`，path 限 `/config/...`）；`config` 接受对象或 JSON 字符串；
  - 返回完整 `ApplyConfigPatchResult` JSON（`status` / `config` / `baseHash` / `nextHash` / `regionHashes` /
    `changedRegions` / `fieldDiff` 含 `renamed` / `error`）；**不写盘**；
  - `rejected`（`stale-base` / `test-failed` / 非法 path）以 `isError` 返回且不返回 `config`；`no-change` 返回
    base config 且 `nextHash === baseHash`。
- **`host.ownership.patch`**：`{ contract: 'es-plus.patch@1', via: 'mcp-tool', tool: 'patch_config', note }`
  （自定义宿主仍可本地调 `applyConfigPatch`，`via: 'host-local'`）；`esplus://host-protocol` 资源同步更新
  （状态机 patch 行、参考闭环第 5 步、ownership 示例）。
- **守���**：`check:host-protocol` 升级为 **117 项**（+`patch_config` 两档注册、`ownership.patch` 形状/工具注册、
  applied/no-change/stale-base 语义）；`check:tool-surface` 名单 + 文档计数；`check:surface-budget` 预算内
  （为容纳新工具再瘦身 `patch_config` / `generate_composition` / `generate_crud_from_config` 描述；
  实测 front **29.3 KB** / full **354.7 KB**，预算 30/355）；`tools-list.snapshot.json` 刷新。
- **文档**：`mcp-server.md/.en.md` 工具表 + 宿主闭环段；`AI-NATIVE-ARCHITECTURE.md` 工具手册/矩阵/文件地图；
  `README` / `why-es-plus` 工具计数与 KB；`packages/mcp-server/README.md` patch 小节；`server.json` /
  `cli-flags --help`；`crud-page.md` 补 CLI/MCP patch 入口；`llms` 镜像。
- **测试**：`host-protocol.spec` 闭环改用 `patch_config`（+ownership 断言）；工具计数/名单测试更新；
  shared+mcp+cli **1725** 项通过（`a19` 既有 cwd 收集问题）；一致性链 **190/190**（见提交记录）。
