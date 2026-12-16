---
"@es-plus/shared": minor
"@es-plus/mcp-server": patch
---

P2-1b —— 产物信封 `es-plus.artifact@3`：SHA-256 内容寻址 + `regionHashes` + `generator`（版本 / 契约集合）。

## 变更

- **`contract`**：`es-plus.artifact@2` → **`es-plus.artifact@3`**（组合信封仍为 `composition@3` / `@4`，未升版）。
- **`fingerprint`**：16 位 FNV 双种子 → **SHA-256**（64 位十六进制；纯 JS、浏览器安全，复用 P2-1a 的
  `sha256Hex`/`canonical`）。配方：规范化 JSON（键序无关）覆盖 `contract`/`scene`/`artifact`/`target`/`mode`/
  `files(path,code,language)`/`config`/`warnings` + **`regionHashes`**。
- **`regionHashes`**：`{ [regionId]: contentHash }`，由 `files[].regions`（handoff@1）派生；无区域时 `{}`；
  **纳入指纹**（改一个 host 区内容只变对应 region hash，也变信封指纹）。
- **`generator`**：`{ version, contracts }` —— `GENERATOR_VERSION = '2.0.0'`（与 shared 包版本同步）；
  `GENERATOR_CONTRACTS` 覆盖 artifact / composition / compositionLegacy / handoff / capability / crudIr / patch。
  **不参与指纹**（出处 ≠ 产物字节；升级后可判断产物出自哪版生成器/契约）。
- 组合节点信封的 `fingerprint` 随 artifact@3 变为 SHA-256；组合自身 `fingerprint` 仍为 FNV（@3/@4 契约未变，
  文档已注明，避免语义变更不升版）。

## 守卫 / 测试

- `check:artifact-envelope`：308/308 条 golden 信封通过 —— 契约 @3、64 位 SHA-256 指纹、`regionHashes` 与
  `files[].regions` 对账、`generator.version` 与 shared `package.json` 对账、7 项 contract 与各真源对账、
  region hash 变则指纹变、无 regions 时 `{}`、`generator` 不进指纹。
- 测试：`scene-artifact`、`artifact-content`（composition 断言保留 16 位）、`handoff`（regions 进指纹的新语义）、
  `host-protocol`（契约正则 @3）更新；shared+mcp 1608 项通过（`a19` 为既有的 cwd 相关收集问题，不计入本次）。
- 文档：`AI-NATIVE-ARCHITECTURE.md` 信封说明补 artifact@3；`config-patch.ts` 注释更新（剩余 `fields[].$id`、
  `check:artifact-ref`、MCP/CLI patch 入口）。
