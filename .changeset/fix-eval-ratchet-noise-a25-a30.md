---
"@es-plus/mcp-server": patch
---

A25 + A30：准确率棘轮加**噪声容差**与**模型身份守卫**，并用本机 deepseek-flash 跑了一次全量。

## 背景：这次全量跑批立刻暴露了两个真缺陷

用本机 key（网关 `newapi-devops.szlanyou.com`，模型 `deepseek-flash`）跑完 227 条 CRUD 语料
（zh+en 双语言、收敛腿、片段腿、PRD 腿），结果：

| 指标 | 本次 | 基线 | 结论 |
| --- | --- | --- | --- |
| definition95（∨） | **95.07%**（193/203） | 95.57% | 达标（≥95%） |
| coreRate | 0.5271 | 0.5271 | 相同 |
| 片段 scoped | 97.1%（n=69） | 地板 98.55% | 见下 |
| 收敛腿 | 30/30 within K，mean 0.37 轮 | — | 见 A24 |

棘轮却报了 **5 条「退步」**，其中 `coreRate 52.7% < 52.7%` 一眼就不对。查证两个根因：

1. **量化不一致（假回归）**：基线存 4 位小数（0.5271），本次是未舍入值（0.52709…）——
   `0.52709 < 0.5271` 成立，于是「看起来相等」被报成退步。
2. **零容差把抽样噪声当回归**：同模型/同语料/同尺子/同 prompt 指纹，两次跑批的
   definition95 差 0.50pp。n=203 时二项标准差 ≈1.44pp、95% 带 ±2.83pp —— **纯噪声**，
   但 `RATCHET_TOL=0` 判红。这正是台账 A25 记录的缺陷，今天有了真实数据证明。

## 修法

`scripts/eval/ratchet.mjs`：

- `quantizeRate()`：双方量化到基线存储精度再比（消除「52.7% < 52.7%」）；
- `noiseTolerance(rate, n)`：按**二项分布 95% 置信带**推导容差，`TOL_CAP=10pp`
  （上限防小样本拿到荒唐容差 —— n=3 时 1.96·SD 可达 40pp，那等于关掉棘轮）；
- 逐维比较也传分母（`byDimensionN`），`definition95`/`coreRate` 传 `definition95N`/`coreRateN`；
- 消息精度从 1 位小数改成 3 位，杜绝「相等却判退步」的日志。

**A30（模型身份）**：`compareToBaseline` 新增 `model` 选项 —— 双方都有值且不同时
**拒绝比较**（与 rulerVersion/corpusHash/promptFingerprint 同一策略）；基线没记录 model
则只警告。同时把 `model: "deepseek-flash"` 写进 `accuracy-baseline.json`（只加元数据，不动任何比率；
其 `source` 本就写明基线测自 deepseek-flash）。

**片段地板同样加噪声容差**（`scripts/eval/fragment-leg.mjs`）：地板值不变，只放行
n≥30 时的二项 95% 带内波动（n<30 不放水，否则 n=1 的容差能到 80pp）。

## 验证

- `ratchet.test.mjs` 新增 9 条断言（量化、0.50pp 释过、15pp 灾难退步仍红、
  容差上限、跨模型拒绝比较、同模型正常比、基线缺 model 降级为警告）；全部通过；
- `fragment-leg.test.mjs` 全部通过（含 n=1 时地板仍然严格）；
- 用今日产物离线复算：5 条假回归全部消失，片段腿 97.1% 在 ±2.82pp 带内 → 通过。

## 仍未解决（如实记录）

- **A24**：收敛腿这次 30/30 全在 K 内、mean 0.37 轮 —— 说明「≤3 轮收敛」这条腿
  仍然**没被真正压测**（0 例需要 2–3 轮），A24 成立；
- **A26**：语义收敛与 schema 自修复共用 K=3，指标仍混淆；
- **A27**：收敛样本数恰等于地板 30（删 1 例即红），建议扩语料而非调地板；
- **A33/A34/A37**：prompt 体积 68,457 字节、29 条 few-shot 零反例、无版本指纹
  —— 已实测并写进 `ES-PLUS-REMAINING-DECISIONS.md`（改 prompt 必须与一次全量跑批配对）。
