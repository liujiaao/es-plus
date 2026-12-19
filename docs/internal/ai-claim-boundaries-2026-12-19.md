# AI 能力主张与验证边界 ADR（2026-12-19，P1-4）

## 状态
已接受；本轮**不新增真实模型取证**（无可用模型凭据/中继），只收窄并固定公开主张与边界。

## 事实基线（2026-12-19）
- 案例总数 **11**：`origin=ai` **2**（`purchase-approval`、`employee-roster`，均 CRUD，`purchase-approval` replay=unavailable）、`origin=config` **7**（含 `order-ops-composition` 一条 composition@4 冻结 intent）、`origin=handcrafted` **2**。
- **AI 组合（模型写 composition intent）没有真实取证**：画廊的 composition@4 案例是 `origin=config`；组合 eval 24 条计划是手写冻结语料，不调模型。
- `verify_artifact`（`esplus.verify@1`）**只判不改**：检查文件形状、唯一/安全相对路径、`target`/`mode`、`.vue` 的 `<template>/<script>` 结构、宿主提供的 `compileLog` 错误签名；不证明配置语义正确、不渲染、不调用模型、不写盘。
- 指纹口径：`artifact@3` 的信封 `fingerprint` 为 **SHA-256（64 hex）**；节点信封随 artifact@3 用 SHA-256；**组合自身 @3/@4 的 fingerprint 仍为 16 位 FNV**（契约未升版），只作去重/变化检测，不是内容寻址哈希。
- `patch@1` 只作用于 `StructuredCrudConfig`；`esplus-handoff@1` 只面向 CRUD 场景；不宣称覆盖任意 composition/任意配置。
- 可机械重放的只有「**产物 → 渲染**」；模型生成那一步不可重放（replay 注明 unavailable 的案例不提供回放入口）。
- 子站（es-pc/es-eui）AI 画廊/案例 e2e 不在 subsite project 内，主张封顶 `compile`。

## 决策
1. **主张由数据派生、不手写**：`origin` / `replay` / `claim` 一律来自 `docs/cases/ai-cases.json` 与各站 claim；画廊/详情/回放按钮按 `replay.kind` 派生，`unavailable`/`handcrafted` 不显示回放。
2. **没有真实模型会话就不写 `origin=ai`**：要补「AI 组合」真实案例，需在具备模型凭据的环境真实调用 `generate_composition`，冻结 prompt/模型/会话/产物与 provenance，再登记进 `ai-cases.json`；在此之前公开页明确写「仍无真实取证」。
3. **`verify_artifact` 边界写进公开页与工具描述**：结构/编译签名通过 ≠ 语义正确/运行通过；运行验证由宿主 e2e 负责（`compile` → `execute` 抬级需要登记 e2e）。
4. **指纹不作为内容寻址对外承诺**：组合信封 FNV 只在契约内做变化检测；升 SHA-256 需要 composition 契约升版 + golden/测试更新，列入后续版本，不在 2.1.x 热修里静默改。
5. **弱评测维度不靠改文档掩盖**：eval 读数仍是 2026-12-16 本地跑批（`artifactSource=local` / `runId=null`）；`release:preflight` 会在发版前强校验新鲜度；模型/中继恢复后重跑再更新。

## 本轮改动
- 在 `docs/ai/ai-showcase.md` 的「已知边界」补充：`verify_artifact` 只判结构、组合信封 FNV、`patch/handoff` 的 CRUD 限定；保留「AI 组合仍无真实取证」条目。
- 不改 `verify_artifact` 语义、不改组合指纹算法、不伪造 origin=ai。

## 验证
- `npm run check:ai-cases -- --strict-coverage`、`check:ai-evidence`、`check:ai-gallery-host-guard`、`check:provenance`、`check:artifact-envelope`、`check:host-protocol`、`check:agent` 相关守卫。
- 画廊回放入口已在 P1-6 e2e 中按 `replay` 数据断言（frozen-config 有链接、unavailable 无链接）。

## 后续（需要外部条件）
- 真实 `origin=ai` 组合案例（需模型凭据）；组合 eval 真实跑批与弱维修复；`verify_artifact` 可选语义检查（需新契约）；组合信封 SHA-256（需契约升版）。
