---
"@es-plus/mcp-server": patch
---

P1-3c（handoff 第三批）：AI 工作流页纳入 handoff@1 链，工作流覆盖工具集 12 → 15。

- `scripts/lib/mcp-tools.mjs`：`TOOL_MODULES` / `WORKFLOW_TOOLS` 增补 `generate_scene`、`esplus_claim`、`esplus_eject`
  （12 → 15；`ZERO_CASE_TOOLS` 11 → 14）；注释明确「工作流覆盖工具集 15 个」≠ front-door 公开面 15 个。
- `scripts/gen-ai-workflows.mjs`：新增 **W5** 工作流 —— `generate_scene({ scene:'crud', handoff:true })` →
  `esplus_claim({ pageRef, regionId:'toolbar' })` → `esplus_eject({ pageRef, files:['Page.vue','schema.ts'] })`。
  生成器先真跑一次 handoff 生成并解析 `Page.vue` 源码作为 `pageRef` 冻结进计划（确定性；不写入用户可见 steps）。
- 生成物：`docs/cases/generated/ai-workflows.js` + 三站副本重生成（**5 条工作流 / 15 次真 handler 调用 /
  零页面演示工具 14/14 覆盖**；单源与三站逐字节一致；文件 52.9 → 74.7 KB）。
- 文案：站点工作流/画廊页（docs / pc / eui）「12 次真调用」→「15 次…与 handoff」、「11 个此前只有文档的工具」→
  「14 个」；`docs/ai/ai-showcase.md` 工作流行改为 15 个工具（含 handoff 链）。
- 未新增「故意出错」步骤：`assertRecord` 要求整份记录恰好 1 个预期失败步骤，保留 w1 的 `validate_config`。
- 工作流工具集与 front-door 公开面刻意分开：前门含 `generate_composition` / `validate_intent` /
  `coverage_report` / `read_page`，由各自页面/守卫覆盖，工作流页不逐一演示。

## 验证

- `check:ai-workflows`：5 条工作流 / 15 次工具调用 / 零页面演示工具 14/14 / 三站副本逐字节一致 / 接线完整；
- `ai:check`、`check:llms`、`check:doc-drift`、`check:doc-numbers`、`check:feature-coverage`、`check:prd` 绿；
- 一致性链 **185/185**。
