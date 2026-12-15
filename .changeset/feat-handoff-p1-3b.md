---
"@es-plus/shared": minor
"@es-plus/mcp-server": minor
---

P1-3b（handoff 第二批）：`generate_scene` 接 `handoff`/`base`，新增 `esplus_claim` / `esplus_eject`，信封填充 `ArtifactFile.regions`。

## 场景发射层（`@es-plus/shared`）

- `ScenePlan` 新增 `handoff?: { enabled?: boolean; base?: string | readonly HandoffFile[] }`（仅 `scene:'crud'`；
  其他场景传 handoff → `isError`，不静默忽略）。
- `emitCrudScene` / `emitSceneArtifact`：
  - `handoff: true`：生成后按 `handoff@1` 注入 `toolbar` host 区与 `// __esPlusHandoff` 元数据；文本随之更新
    （`emitScene` 与 `emitSceneArtifact` 文本仍逐字节相同）；
  - `handoff: { base }`：重生成时校验 base 的 managed 区并逐字节保留 host 区；`HandoffError`（`region-modified` /
    `ejected` / `region-claimed` / `no-handoff-meta` / `invalid-base`）→ `isError` 文本（含错误码与处理建议），
    **不产出信封**；
  - 信封 `files[].regions` 从 handoff 元数据填充（schema 模式 `schema.ts` + `Page.vue`；SFC 单文件）；
    非 handoff 产物不带 `regions` 键 → 历史文本/信封逐字节不变。
- 默认路径（不传 handoff）与 `check:scene-parity` 语料逐字节相同。

## MCP（`@es-plus/mcp-server`）

- `generate_scene` 新增入参：
  - `handoff?: boolean`（scene='crud'）：注入 host 区 + 元数据；
  - `base?: string | { path, code }[]`：以宿主上一版重生成（SFC 页面字符串 / schema 模式文件数组）。
  工具描述保持**不加不改**（`check:eval-freshness`：PRD prompt 取自 `generate_scene` 描述与 `generate_crud` 形状，
  为不使已发布测量基线失效，handoff 说明放在字段 `.describe()`、文档与账本中；后续重新测量时再补描述）。
- 新工具（两个 profile 都注册）：
  - `esplus_claim({ pageRef, regionId })`：认领 host 区（写 `claimed`，重生成保留）或声明 managed 区接管
    （后续 base 重生成 `region-claimed`）；幂等；未知区 `region-not-found`、无元数据 `no-handoff-meta`；
  - `esplus_eject({ pageRef, files? })`：接管整页（`ejected` / `ejectedFiles`）→ 后续 base 重生成 `ejected`；
  - 两者都只改页面里的 handoff 元数据并返回更新后的整页源码，不生成代码。
- 工具面：full 19 → **21**、front-door 13 → **15**；`tools-list.snapshot.json` 刷新；
  `check:surface-budget` 按实测重定线（front-door 26 → 27 KB，实测 26.2；full 349 → 352 KB，实测 350.8；
  理由入预算注释，棘轮仍只许降）；`check:tool-surface` FULL_TOOLS 登记两工具。
- 文档：`why-es-plus`（中/英）工具表 + 计数、`mcp-server.md`（中/英）工具表 + handoff 小节、`packages/mcp-server/README.md`、
  `AI-NATIVE-ARCHITECTURE.md`（工具手册 full 21 / front-door 15、矩阵 #20/#21、§4.2 新增 handoff 条目、文件地图）、
  `crud-page.md` handoff 小节、`server.json` / `cli-flags --help` 工具数；README 工具面数字与实测同步。

## 验证

- shared 新增 `handoff-scene.spec.ts` **7/7**（默认无变化 / handoff 注入与 regions / base 保留与无编辑等价 /
  SFC 字符串 base / region-modified / ejected / 非 crud 拒绝）；全量见下。
- MCP 新增 `handoff-tools.spec.ts` **5/5**（handoff 注入与信封 regions、base 保留与冲突、eject 后 base 冲突、
  claim/eject 工具与错误码）；MCP 全量 **449/449**。
- `check:generated-typecheck` / `check:scene-parity` / `check:artifact-envelope` / `check:render-plan` /
  `check:tool-surface` / `check:surface-budget` / `check:doc-drift` / `check:doc-numbers` / `check:ai-workflows` /
  `check:feature-coverage` / `check:eval-freshness` 绿；一致性链 **185/185**。
- 注：`docs:sync` 同步根 `docs/why-es-plus(.en).md` 到文档站；`llms:gen` 刷新镜像；`tools:list:snapshot` 已重生成。

## 未包含（P1-3c 待办）

`ai-workflows` 页尚未把 `esplus_claim` / `esplus_eject` 纳入演示工作流（`WORKFLOW_TOOLS` 仍为 12 项；覆盖断言未失效，
但页面未展示 handoff 链）；如需演示需新增工作流并重新生成 `docs/cases/generated/ai-workflows.js` 与三站副本。
