---
"@es-plus/shared": minor
---

P2-1 第一批：`patch@1`（配置级 JSON-Patch 子集）+ SHA-256 内容哈希（`@es-plus/shared` 新导出）。

## 新增 API

- `applyConfigPatch(baseConfig, operations, { baseHash? })`（`es-plus.patch@1`）：
  - 操作 **`add` / `remove` / `replace` / `test`**，`path` 限定 `/config/...`（不允许替换整个 config；
    `__proto__` / `constructor` / `prototype` 段拒绝）；`value` 只收纯 JSON 值；
  - **原子性**：克隆后顺序应用，任一步失败 → `rejected` 且不返回 config；
  - **乐观并发 `stale-base`**：`baseHash`（上次结果 `nextHash`）不匹配 → 拒绝，不返回 config；
  - **幂等 `no-change`**：结果与 base 规范形相同 → `no-change`（`nextHash === baseHash`）；同补丁在已应用 config 上再来一次 → `no-change`；
  - **区域哈希**：`regionHashes` / `changedRegions` 按 config 顶层键（改一列只变 `fields`，改 `apiUrl` 只变 `apiUrl`）；
  - **字段差异**：`fieldDiff { added, removed, changed }`（按 `prop`；不做 rename 推断 —— rename 表现为 remove + add，`fields[].$id` 出处留 P2-1 后续）；
  - 返回 `{ contract, status, config?, baseHash, nextHash?, regionHashes?, changedRegions?, fieldDiff?, appliedOps? }`；
    错误码：`invalid-patch` / `invalid-path` / `invalid-value` / `prototype-key` / `missing-target` / `test-failed` / `stale-base`。
- `configHash(config)`：SHA-256(canonical JSON)（键序无关），`nextHash` 直接作为下一次 `baseHash`；
  `configRegionHashes(config)`；`CONFIG_PATCH_CONTRACT = 'es-plus.patch@1'`。
- `sha256Hex(text)` / `stableStringify(value)`：纯 JS、浏览器安全、零依赖（P2-1 `artifact@3` 将复用它替换 FNV）。
- **golden 往返**：patched config 与手写期望 config 的 `generateFromConfig`（schema + SFC）逐字节相同（code / wrapperCode / schema / IR）。

## 门禁

- 新守卫 `scripts/check-patch-roundtrip.mjs`（`npm run check:patch-roundtrip`，**27 项**）：从源码 esbuild 打包（命中
  `shared/build` 即红）；真实 golden 语料 `01-user-manage` 上验证 golden 往返逐字节 / 幂等 no-change / stale-base /
  区域最小性 / 原子拒绝（test-failed、越界、缺目标、`/config` 之外、原型污染、非法值、未知 op/键）/ SHA-256 与键序无关性。
- 接入：`package.json` script + `check:consistency:legacy` + `scripts/lib/guard-groups.mjs`（`check:provenance` 之后）；
  `npm run guards:index` 重新生成（168 脚本）；`check:guard-wiring` 绿；一致性链 **186 → 187 步**。
- 文档：`crud-page.md` 新增「增量修改：`patch@1`（配置级 JSON-Patch）」小节（API / 语义 / 边界 / 尚未包含）。

## 未包含（P2-1 后续 / P2-2）

`artifact@3`（SHA-256 进产物信封、`generator.version` 与 contract 集合、`regionHashes` 进信封）、`fields[].$id` 出处、
MCP/CLI 的 patch 入口、`check:artifact-ref`、`host-protocol@1` + `verify_artifact`。

## 验证

- 新增 `packages/shared/__tests__/config-patch.spec.ts` **9/9**；shared 全量 **1156/1156**；
  一致性链 **187/187**；`check:guards-index` / `check:guard-wiring` / `check:doc-drift` / `check:llms` / `check:doc-numbers` 绿。
