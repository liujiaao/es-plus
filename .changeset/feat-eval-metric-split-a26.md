---
"@es-plus/shared": patch
---

A26：把「schema 自修复轮次」与「语义收敛轮次」拆成两个指标。

## 缺陷

`convergence@3` 这一行同时承载了两种完全不同的故障：

- **schema 自修复** = 模型输出格式/结构不合法 → 我们的 `driveToValidConfig` 自动重试
  （机器与机器的对话，最多 `MAX_REPAIR_ATTEMPTS` 次），
- **语义收敛** = 配置合法但**需求理解**不对 → 用户追加一句更正（人在纠正机器），K=3 说的是这个。

两者此前共用一个「≤K 轮」的叙述，读报告的人无法回答「这条 miss 是模型不会写 JSON，
还是没听懂需求」——归因不同，处置也完全不同（改 prompt 格式 vs 改教学语义）。

## 修法

1. `repair-loop.mjs` 新增 `onAttempts` 回调，成功/失败路径都汇报：
   `{ calls, realCalls, emptyCalls, truncatedCalls, repairs, ok }`，
   其中 `repairs = max(0, realCalls - 1)`（首轮即合法 = 0）。
2. `eval-llm.mjs` 为每行建一个收集器，turn-0 与每个精修轮**累加**（不是覆盖），
   行产物与 dump 都带 `schemaRepairs` / `schemaRepairCalls`（离线复算同样可得）。
3. `scorers.mjs` 新增纯函数 `summarizeSchemaRepair(rows)`：
   `{ total, firstTry, repaired, meanRepairs, extraCalls, rateFirstTry }`；
   未测量的行（旧 dump 无该字段）不计入分母，零样本时 `meanRepairs` 为 `null` 而不是 0。
4. `run-metrics.mjs` 的 `computeCrudMetrics` 统一聚合（`rescore` 复用同一实现），
   artifact 的 `convergence` 块新增两个子块：

```json
"semanticTurns": { "k": 3, "mean": 0.37, "turn0": 19, "corrected": 11, "withinK": 30, "total": 30 },
"schemaRepair":  { "total": 203, "firstTry": …, "repaired": …, "meanRepairs": …, "extraCalls": … }
```

控制台也分两行打印，并明写「K 只约束语义轮次」。

## 验证

- `repair-loop.test.mjs` 新增 3 组用例：首轮合法 repairs=0；一次修复后 repairs=1 且
  calls=2；**失败路径也回调**（否则失败行没有自修复读数）。
- `run-metrics.test.mjs` 新增聚合用例：分母、首轮合法数、平均轮次、额外调用数，
  以及「未测量行不计入分母」「零样本 meanRepairs=null」。
- 两个自测全绿；`check:run-metrics` 与新链步骤 `check:conv-corpus` 全绿。

## 说明

本次只做**指标拆分**，不改变任何门禁阈值：K=3 仍只约束语义收敛；schema 自修复不设比率门禁
（它是测量质量指标，混进门禁会重演「永久红 = 红盲」的旧问题）。
