---
"@es-plus/cli": minor
---

P2-1 —— CLI `es-plus patch`：`patch@1` 配置补丁入口（no-change / stale-base / rename 判定）。

- 新命令 `es-plus patch <config> --ops <ops.json>`：对 `StructuredCrudConfig` 打 `patch@1` JSON-Patch 子集
  （`add/remove/replace/test`，`path` 限 `/config/...`），输出新 config 或完整结果信封。
- `--base <hash>`：乐观并发（上次 `nextHash`）；不匹配 → `stale-base`，不返回 config、不写盘、exit 1。
- `--out <file>`：**只在 `applied` 时写**；`no-change` / `rejected` 不写盘（退出码：applied/no-change 0，rejected 1）。
- `--json`：打印完整结果（`baseHash/nextHash/regionHashes/changedRegions/fieldDiff`）；默认 `applied` 时把新 config
  JSON 打到 stdout，可重定向后喂 `es-plus create --from-config`。
- 复用 shared `applyConfigPatch`：`no-change` 幂等、`stale-base`、原子拒绝、区域哈希、`fieldDiff.renamed`（带 `$id`
  的 rename 判定）全部与库 API 同源；`packages/cli/__tests__/patch.spec.ts` 6 例覆盖 applied/no-change/stale-base/
  rename/非法输入/命令注册。
- 文档：`cli.md` 命令总览 + `patch — 配置补丁` 小节（选项、退出码、与 `create --from-config` 的衔接）。
- 验证：CLI 构建 + 目标测试绿；`check:llms` / `check:consistency` 绿（见提交记录）。MCP 的 patch 工具入口仍待做。
