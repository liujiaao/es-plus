---
"@es-plus/shared": minor
---

P1-2d-2a：fragment 对话框 `generate_dialog` 支持**显式请求覆盖**（不再只能依赖「`新增`→POST」标题启发式）。

## 生成契约

- `mode:'composable'`（默认 `useXxxDialog()`）与 `mode:'component'`（`<es-dialog>` SFC）的 `open` 签名扩展为
  `open(title, row?, onSuccess?, request?)`：
  - `request?: { method?: 'POST' | 'PUT'; url?: string }`；
  - 提交时 `method = request?.method ?? (标题 === '新增' ? 'POST' : 'PUT')`、`url = request?.url ?? (标题 === '新增' ? apiUrl : `${apiUrl}/${formData[rowkey]}`)`；
  - **缺省不传 request 时行为逐字节保持旧约定**（`'新增'`→POST、其余 PUT；`'查看'` 仍只出「关闭」按钮），既有调用方零回归；
  - 生成物新增 `requestOverride`（component SFC）/ 闭包参数（composable）承接显式请求；TS 签名带类型、JS 形态同步。
- `surfaces.dialog` 标题启发式告警补充可操作修法：`open(..., { method:'POST', url })` 可覆盖（保留原文案 `该弹窗将以 PUT 提交`）。
- 说明：`generate_dialog` 的工具描述/入参**未改**（fragment prompt 指纹不变，`check:eval-freshness` 绿）；显式覆盖写入
  `AI-NATIVE-ARCHITECTURE.md` 的 `generate_dialog` 章节与 `mcp-server.md` 片段小节。

## 生成物同步

- `generate_dialog` 产物变化触发单源/站点副本重生成：`composition:gallery`（+ `sync-cases`）、`ai:workflows`、
  `fragment:dashboard`，随后 `cases:sync` 分发 40 份案例（120 个站点副本）；`docs/cases/generated/ai-workflows.js`、
  `fragment-dashboard.json` 与站点副本全部随生成器更新。

## 验证

- `packages/shared/__tests__/fragment-generator.spec.ts`：签名/默认标题/JS 形态断言更新 + 新增 **P1-2d 显式 request 覆盖**
  用例（composable 的 `request?.method` / `request?.url` / 第 4 参、component 的 `requestOverride` 同形）→ **66/66**。
- shared 全量 **1141/1141**；MCP **456/456**；vue3 fragment/crud runtime 子集 27/27；antdv fragment runtime 15/15；
  vue2 全量 470/470；生成物 `check:composition-gallery` / `check:ai-workflows` / `check:fragment-dashboard` / `cases:check` /
  `check:ai-cases --strict-coverage` 绿；一致性链 **186/186**。

## 未包含（P1-2d-2b）

`actionsDetail.visibleWhen`（行按钮 JSONLogic 条件显隐的运行支持：IR 行按钮 `visibleWhen` + 三端 operate 列求值 +
显式行按钮/SFC 派生按钮消费；schema/IR 派生按钮仍需显式声明）。
