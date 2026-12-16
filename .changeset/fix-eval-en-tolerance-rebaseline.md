---
"@es-plus/mcp-server": patch
---

A25 补全 + eval 重跑通过：en 腿棘轮按二项噪声容差；vxe `columnConfig` 教学后全量重测（95.35%）并重基线 v9。

## en 腿噪声容差（A25 补全）

- 第 113 轮（旧基线 + 旧 prompt）全量暴露 vxe 回归；第 114 轮补 `VXE_COLUMN_CONFIG_TEACHING` 后，vxeConfig 100%（3/3），
  definition95 95.35% 过线；但 en definition95 73.2% vs 旧基线 75.3% 被 **0 容差**判红 —— n=190 时 2.1pp 属抽样噪声
  （A25 的 `noiseTolerance` 此前只作用于 definition95/coreRate/byDimension，en 腿漏了）。
- `scripts/eval-llm.mjs` 传入 `enN`（`definition95.total` / `propSet.applicable`）；`scripts/eval/ratchet.mjs` 的 en 棘轮改用
  `quantizeRate` + `noiseTolerance`（分母缺省退回固定 tol，兼容旧调用/单测）。
- `scripts/eval/ratchet.test.mjs`：n=190 时 2.1pp 波动判过；-10pp 仍红；`check:ratchet` 绿。

## 全量重跑（第 115 轮，clean HEAD `6bf0912a`，deepseek-flash）

- **PASS**（exit 0 / `gate.passed=true`）：definition95 **95.35%**（205/215 = zeroEdit 182 + convergence 23，meanTurns 0.98）；
  coreRate 0.4744；fragments scoped **95.65%**；PRD gate PASS；en definition95 75.8%（144/190）/ propSet 91.1%；
  **vxeConfig 100%（3/3）**；outage 0 / transportRetries 1；rescore parity **147 字段一致**。
- 重基线 `accuracy-baseline.json` v9（按本次完整测量，prompt 48093b34）：definition95 95.81%→95.35%、coreRate 46.05%→47.44%、
  actions 98.14%→98.60%、columns 88.24%→82.35%、isHidden 88.89%→85.19%、en 75.3%→75.8% / propSet 90.5%→91.1%；
  上述波动均在各自 n 的噪声带内并已记录；`source` 注明 prompt 教学 + en 容差。
- 验证：一致性链 **188/188**；`check:rescore-parity` / `check:eval-freshness` / `check:artifact-freshness` 等全绿。
