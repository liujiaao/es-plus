---
"@es-plus/core": patch
---

G3：守卫脚本的 `fail` 重复定义收敛（共享 reporter + 棘轮守卫）。

## 缺陷

`scripts/` 下 265 个脚本里 **99 个各自写了一份 `fail`**，其中 67 个是同一形态：

```js
const fail = (msg) => { failed = true; console.error(`❌ ${msg}`) }
```

代价不是行数，是**约定会漂**：错误前缀有 `❌` 也有 `✗`、退出码有 `process.exit(1)`
也有 `process.exitCode = 1`、空扫描有的报绿有的报红。更麻烦的是**迁移成本** ——
想统一「空扫描即失败」这类判据，得在 99 个文件里各改一遍，于是没人改。
（计划原文还提到 `nl-evidence.mjs` 死代码 —— 核实为**已删除**，此项无遗留。）

## 交付

### `scripts/lib/report.mjs`
`createReporter({ label })` → `{ fail, ok, warn, finish, failures, failed, passCount }`。
统一：失败前缀 `✗`、成功前缀 `✅`、`finish()` 汇总并 `exit(1)`。
明确**不做**「扫到 0 项自动绿」的隐式假设 —— 那需要各脚本显式判 `requireFloor`。

### 迁移 10 个脚本（每个都验证行为等价）
`check-dark-mode` / `check-doc-nav` / `check-generator-contract` / `check-llms` /
`check-option-shape` / `check-page-meta` / `check-readme-claims` / `check-site-api-drift` /
`check-subpage-title` / `check-theme-bridge`。

迁移方法刻意保守：**逐个跑迁移前后的脚本，比对退出码与输出（忽略 `❌`→`✗` 前缀与新增的
finish 摘要行），不一致就自动 `git checkout` 回滚**。

结果如实记录：20 个「同形态」脚本中 **10 个行为等价、8 个行为改变被回滚、1 个有标识符冲突跳过**。
被回滚的那 8 个（a11y / analytics / brand-assets / code-block / code-fence / distribution /
site-claims / sitemap）形态看似相同，实际还在别处引用 `failed` 变量 ——
**正则批量改异构代码会改坏语义**，所以没有硬迁。

### `check:fail-duplication`（一致性链第 **177** 步，棘轮）
- 自建 `fail` 的脚本数**不许增长**（现在 89）；
- 数量下降时**报红并提示收紧基线** —— 否则棘轮会悄悄松掉余量。

## 反向验证

- 给 `check-deps.mjs` 加回一个自建 `fail` → 「增加到 90 个（上限 89），新守卫请用 lib/report.mjs」；
- 从 `check-a11y.mjs` 移除自建 `fail`（数量 89→88）→ 「⚠ 已降到 88（基线 89）—— 请把 BASELINE 改成 88，
  否则棘轮会松掉 1 个位置」。

（第二次反向验证第一次没红：我的破坏脚本用 `\n` 匹配 CRLF 文件，替换没生效却没断言 ——
补上「替换必须真的改变文件」的断言后才成立。这条也说明了为什么守卫的注入实验本身必须先被验证有效。）
