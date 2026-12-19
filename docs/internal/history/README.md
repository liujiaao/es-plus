# 历史审计 / 执行文档（归档）

这些是 2026-10~12 期间的项目执行、审计与收尾记录，原先散落在仓库根目录。2026-12-19 的 P2 清理把它们归档到这里，根目录只保留当前有效的入口文档（`README*` / `RELEASE*` / `CONTRIBUTING` / `SECURITY` / `CODE_OF_CONDUCT`）。

归档不等于失效：它们记录了当时的证据、决策与未完成项；引用时请以日期与当前事实为准。当前决策与边界见同级的 `docs/internal/*-2026-12-19.md`（Vue2 策略 / AI 主张边界 / AntDV 体积 / 安全与供应链）与 `docs/internal/structural-debt-decisions-2026-11-05.md`。

| 文件 | 内容 |
| --- | --- |
| `ES-PLUS-BROWSER-AUDIT-REPORT.md` | 三站浏览器审计报告 |
| `ES-PLUS-CLOSURE-STATUS.md` | 阶段收尾状态 |
| `ES-PLUS-COMMIT-CHECKLIST.md` | 提交前核对清单（历史） |
| `ES-PLUS-COMPOSITION-AUDIT-REPORT.md` | 组合能力审计 |
| `ES-PLUS-DEFECT-STATUS.md` | 缺陷台账 |
| `ES-PLUS-EXECUTION-LOG.md` | 执行日志 |
| `ES-PLUS-EXECUTION-PLAN.md` | 执行计划 |
| `ES-PLUS-FINAL-VERIFICATION.md` | 最终验证记录 |
| `ES-PLUS-FULL-AUDIT-REPORT.md` | 全量审计报告 |
| `ES-PLUS-P2-AND-AUDIT-CLOSURE-2026-12-18.md` | 2026-12-18 P2 与审计收尾 |
| `ES-PLUS-P2-CLOSURE-SUMMARY.md` | P2 收尾摘要 |
| `ES-PLUS-REMAINING-DECISIONS.md` | 待决策清单（历史） |
| `ES-PLUS-THREE-SITES-AUDIT-AND-REDESIGN.md` | 三站审计与重设计 |
| `ES-PLUS-VUE2-COMPOSITION-REVIEW.md` | Vue2 组合评审 |
| `ES-PLUS-VUE2-P0C-CLOSURE-2026-12-18.md` | Vue2 P0/C 收尾 |

## 其他清理（2026-12-19 P2）
- 删除 5 份**陈旧的 workspace 包级 lock**（`packages/{cli,mcp-server,shared,vue2,vue3}/package-lock.json`，版本停在 1.x）；依赖真相以根 `package-lock.json` 为准，三站各自保留 lock（根 + 3 站共 4 份）。
- 删除旧手工验证夹具 `test-project/`（依赖 `@es-plus/vue3 ^1.9.0`，无引用；e2e 走 `__tests__/e2e-runtime` 与真实模板包）。
- 根 `package.json` 增补 `engines`（node ≥20 / npm ≥10）与 `packageManager: npm@10.9.8`。
- `create-es-plus` 保持**非 scoped** 包名（`npm create es-plus` 的解析约定；不能改成 `@es-plus/create-es-plus`）；仅作为 workspace 成员参与根依赖树。
