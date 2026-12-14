---
"@es-plus/core": patch
---

G17：`golden-compile` 按语料分片并行（此前会因超时阻断部署）。

## 缺陷（不只是慢，是会阻断发布）

`golden-compile` 是单 job 串行跑全语料的 `vite build`。实测 **28.4 分钟跑完 211/279 例**
（≈8.1 s/例），全集约 40 分钟，贴着 `timeout-minutes: 60`。

关键在于超时的**后果**：GitHub 把超时 job 记为 `cancelled`，`deploy-docs` 的
`workflow_run.conclusion == 'success'` 门控因此不成立 → **部署整段 skipped，线上停在旧包**。
所以这条不是性能优化，是**发布可靠性**问题。

## 改动

### `__tests__/e2e/scripts/run-golden.mjs`
新增 `--shard i/n`（0 基）：

- **按 `file` 排序后取模**。语料目录的读取顺序不保证稳定，直接按索引取模会让同一片
  在不同机器上覆盖不同用例 —— 分片跑绿了却漏了别的用例，这是最坏的假绿。
- 片内仍按 target 分组，保住「一个 target 只装一次依赖」这个最贵的前提。
- **越界/格式错误明确报错**（`--shard 5/4`、`--shard abc`），不静默降级成全量跑。

### `.github/workflows/typecheck.yml`
`golden-compile` 改为 `matrix.shard: [0,1,2,3]` 四片并行，`timeout-minutes: 60 → 30`。

## 验证

- **不重不漏**：296 条用例（CRUD 216 + 片段）→ 4 片各 **74** 条；并集 296、缺失 0、重复 0；
- **参数生效**：`--shard 2/4 --kind fragment` → `17/69 条用例`；
- **校验有效**：`5/4` → 「越界（应为 0..3/4）」；`abc` → 「需要 i/n 形式」。
