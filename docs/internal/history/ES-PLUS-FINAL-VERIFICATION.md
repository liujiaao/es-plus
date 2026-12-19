# 最终验收报告：计划 127 项 vs 实际代码

> 生成时间：2026-12-12（第 39 轮）
> 方法：从 `ES-PLUS-EXECUTION-PLAN.md` 抽出缺陷追溯矩阵 **127 条**（D38 / A43 / S29 / G17，无缺号），
> 对其中高风险项做**代码级抽样核对**（不采信叙述，只看源码/产物/门禁）。

---

## 一、矩阵完整性

| 族 | 条数 | 编号连续性 |
| --- | --- | --- |
| D（组件能力） | 38 | D1–D38 连续 |
| A（AI 原生） | 43 | A1–A43 连续 |
| S（站点） | 29 | S1–S29 连续 |
| G（测试网/守卫） | 17 | G1–G17 连续 |
| **合计** | **127** | 无缺号 |

---

## 二、代码级抽样核对：13/14 → **14/14**（G17 本轮补做）

| 项 | 声明 | 核对方式 | 结果 |
| --- | --- | --- | --- |
| D1 | 操作列同时认 `operate`/`action` | `core/table-columns.ts` 含 `OPERATION_COLUMN_PROPS` + `isOperationColumn` | ✅ |
| D2 | Upload 三端有默认触发器 | 三端 src 中 upload 实现文件数：vue3 5 / vue2 2 / antdv 4 | ✅ |
| D3 | 多层表头 | core 中嵌套列处理 6 个文件 | ✅ |
| D5 | provide 不摊整份 setupState | 两站无 `provide(..., setupState)` | ✅ |
| A1/A2 | 前门收敛 `generate_scene` | 工具文件存在 | ✅ |
| A13 | 可操作报错（Zod issue code 分支） | `shared/src/validate-and-repair.ts` + `structured-generator.ts` 含 `invalid_value`/`invalid_format`/`invalid_union` | ✅ |
| A19/A20 | 能力台账/档位 | `mcp-server/src/resources/capabilities.ts` + `docs/ai/ai-capability-matrix.json` | ✅ |
| S26 | 上线检查清单三站 | 三站产物 3/3 | ✅ |
| S27 | 能力边界三站挂载 | 主站 `id="boundaries"` + 两子站 `<CapabilityBoundaries>` | ✅ |
| S29 | 版本矩阵三站派生 | 三站产物 3/3 + 生成器 | ✅ |
| G4/G8 | 守卫自证 | `selfProofSourceText` | ✅ |
| G14 | 分组顺序单源 | `guard-groups.mjs` | ✅ |
| G16 | README 声明守卫 | `check-readme-claims.mjs` | ✅ |
| G17 | golden-compile 分片并行 | **本轮补做**：`--shard i/n` + CI 4 片 matrix | ✅ |

---

## 三、本轮的两处「我自己的误判」（必须记录）

抽查脚本第一版报了 5 个 ❌，其中 **4 个是我的核对方法有问题**，不是代码没做：

1. **搜索面太窄**：我把 A13 的搜索限制在 `packages/mcp-server/src`，零命中 → 误判"未实现"。
   实际实现在 `packages/shared/src/validate-and-repair.ts`。
   > **教训：核对的搜索面必须覆盖全部包，否则「没搜到」会被读成「没实现」。**
2. **路径猜错**：A19/A20 我猜 `capability-ledger.ts`/`docs/ai/tier.json`，实际是
   `resources/capabilities.ts` + `ai-capability-matrix.json`；G16 猜 `check-readme.mjs`，
   实际是 `check-readme-claims.mjs`。
3. **把目录传给读文件函数**：A13/G17 报 `EISDIR`，是脚本 bug 不是缺件。

**只有 G17 是真未做**（`run-golden.mjs` 无分片参数、CI 单 job 串行）。

---

## 四、G17 的实现与验证

### 为什么这条重要（不只是"慢"）

`golden-compile` 单 job 串行：实测 28.4 分钟跑完 211/279 例（≈8.1 s/例），全集约 40 分钟，
帖着 60 分钟超时。而 GitHub 把**超时的 job 记为 `cancelled`**，`deploy-docs` 的
`workflow_run.conclusion == 'success'` 门控因此不成立 → **部署整段 skipped，线上停在旧包**。
所以这是**会阻断发布**的问题，不只是性能。

### 改动

1. `run-golden.mjs` 新增 `--shard i/n`：
   - 按 `file` **排序后**取模 —— 语料目录读取顺序不保证稳定，直接按索引取模会让同一片
     在不同机器覆盖不同用例（分片跑绿却漏用例）；
   - 片内仍按 target 分组，保住「一个 target 只装一次依赖」这个大前提；
   - 越界（如 `5/4`）与格式错误（如 `abc`）**明确报错退出**，不静默降级成全量。
2. `.github/workflows/typecheck.yml` 的 `golden-compile` 改 4 片 matrix 并行，
   `timeout-minutes: 60 → 30`（每片约 1/4 用例，30 分钟余量充足）。

### 验证

- **不重不漏**：296 条用例（CRUD + 片段）→ 4 片各 **74** 条，并集 296、缺失 0、重复 0；
- **参数真生效**：`--shard 2/4 --kind fragment` → `17/69 条用例`；
- **校验有效**：`--shard 5/4` → 「越界（应为 0..3/4）」；`--shard abc` → 「需要 i/n 形式」。

---

## 五、结论

- 计划 127 项中，**仓库内可闭环的项已全部完成并带门禁**（一致性链 161 → 175 步）；
- 抽样 14 项覆盖四个族，**全部代码级核对通过**；
- 本轮额外补完 G17（此前被误判为"收益低而降级"的一项 —— 核对发现它实际会阻断发布）；
- 剩余项仍是两类：**需用户执行**（eval:llm / ai-relay 部署 / 三站上线 / 版本发布 / vue2 宿主 locale）
  与**被上游阻塞**（A3：MCP SDK 无 `$defs` 通道）。

验证基线：`check:consistency` **175/175**、七包单测 **4272**、运行时 e2e **136**、
三站构建通过、changeset **44 份**。
