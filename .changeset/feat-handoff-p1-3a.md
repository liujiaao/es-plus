---
"@es-plus/shared": minor
---

P1-3a（handoff 第一批）：`handoff@1` 托管分区（managed / host）+ 重生成保留宿主区 + claim/eject 语义。

## 新协议与纯函数（`@es-plus/shared`）

- `HANDOFF_CONTRACT = 'es-plus.handoff@1'`；`HandoffError`（`code` 机器可读，message 以 `[code]` 开头）：
  `region-modified` / `ejected` / `region-claimed` / `no-handoff-meta` / `invalid-base` / `region-not-found`。
- 页面自描述：
  - host 区用 HTML 注释对标记：`<!-- <es-plus:region id="toolbar" kind="host" generator="preserve"> -->` …
    `<!-- </es-plus:region id="toolbar"> -->`（默认一块 `toolbar`：schema wrapper 插在 `<es-crud-page …>` 开标签后，
    SFC 插在 `<template>` 后）；其余为 managed 区；
  - `<script>` 内一行 `// __esPlusHandoff: {…}` 记录逐文件分区 `{id, kind, contentHash}`、`claimed`、`ejected`；
  - managed 哈希 = 去掉元数据行与所有 region 块后的代码哈希（FNV-1a 双种子 16 位十六进制，非安全哈希）。
- 导出：`applyHandoff`、`claimRegion`、`ejectPage`、`inspectHandoff`、`extractHostRegions`、`regionFreeCode`、
  `insertHostRegion`、`readHandoffMeta`、`writeHandoffMeta`、`handoffHash` 及类型 `HandoffMeta` / `HandoffFile` /
  `HandoffRegion` / `HandoffHostRegion` 等；`ArtifactFile.regions?: readonly HandoffRegion[]` 预留（不参与旧 fingerprint）。

## 生成器接线

`generateFromConfig(config, options?)` 新增可选第二参 `options.handoff`（不传 = 与历史输出逐字节相同）：

- `true`：生成后注入 host 区占位与 handoff 元数据（schema 模式只改 `Page.vue`，`schema.ts` 保持原样）；
- `{ base }`：以宿主手里的上一版重生成（base 为 SFC 页面字符串，或 schema 模式文件数组）：
  - 校验 base 各文件 managed 区：手改 → `region-modified`；`ejected` → `ejected`；claim 的 managed 区 →
    `region-claimed`；缺元数据 → `no-handoff-meta`；缺文件 → `invalid-base`；
  - base 的 host 区正文**逐字节保留**；managed 区按新配置重写；重新计算分区与元数据；
  - 无宿主编辑且配置未变 → 与当前产物**逐字节相同**；配置变更时也能带着宿主区重生成。
- `claimRegion(code, regionId)`：认领 host 区（写入 `claimed`，重生成保留）；声明 managed 区 → 后续重生成
  `region-claimed`；未知区 `region-not-found`；幂等。
- `ejectPage(code, files?)`：接管整页（`ejected: true`，可选 `ejectedFiles`）→ 后续重生成 `ejected` 冲突，不覆盖。
- 结果新增 `handoff?: { contract, files, preserved, claimed }`（仅 handoff 模式）。

## 验证

- 新增 `packages/shared/__tests__/handoff.spec.ts` **13/13**：默认零变化；schema/SFC 注入；无编辑逐字节相同；
  host 编辑逐字节保留（含新配置生效、SFC 字符串 base）；页面/schema.ts managed 手改 → `region-modified`；
  eject → `ejected`；claim host/managed；缺元数据/缺文件/未知区；`ArtifactFile.regions` 不扰动旧 fingerprint。
- shared 全量（根 cwd）；三端 / MCP 默认路径零变化；`check:scene-parity` / `check:artifact-envelope` /
  `check:render-plan` 绿；一致性链 **185/185**。
- 文档：`crud-page.md` 新增「托管分区：handoff@1（P1-3a）」小节。

## 未包含（P1-3b，下一批）

`emitCrudScene` 的 handoff 模式把分区填入 `ArtifactFile.regions`；MCP `generate_scene` 接 `base`/`handoff` 入参
（`HandoffError` → `isError` 文本）；新增 `esplus_claim` / `esplus_eject` 工具（profiles / 工具快照 / surface budget /
feature-coverage / 文档）。
