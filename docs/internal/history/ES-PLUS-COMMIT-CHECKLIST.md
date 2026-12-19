# 提交与发布操作清单

> 生成时间：2026-12-12（第 40 轮）
> 状态：**本批改动尚未提交**（342 项：185 修改 / 153 新增 / 4 删除）。下面是可直接照做的清单。

---

## 0. 提交前必须知道的 4 个删除（已核实是清理，不是误删）

| 删除的文件 | 为什么可以删 | 核实方式 |
| --- | --- | --- |
| `es-pc/src/product/shots.json` | 与 `docs/product/shots.json` 重复；该站页面**不展示**产品截图（Home 里的 "shots" 仅是注释） | 全文件搜 `shots`，两站仅命中注释；无 import |
| `es-eui/src/product/shots.json` | 同上 | 同上 |
| `es-plus-docs/src/ai/ai-tools.json` | 单源已移到 `docs/ai/ai-tools.json`；主站无任何 `@/ai/` import | 搜 `@/ai/`、`src/ai/` → 0 命中 |
| `test-project/.vite/deps_temp_8db2bfd7/package.json` | Vite 依赖预打包的**构建残留**，`.gitignore` 已有 `test-project/.vite/`；此文件是规则加入前误入库的 | `.gitignore` 有对应规则 |

---

## 1. 提交前自检（一条命令）

```bash
npm run check:delivery            # 交付完整性：changeset / 文档 / 关键产物
npm run check:consistency          # 175 步门禁（约 2 分钟）
npm test                           # 七包 4272 条
cd __tests__/e2e-runtime && npx playwright test   # 136 条（需先构建三站）
```

预期：全绿。若 `check:site-shells` 报缺外壳页，说明刚重建过 dist → 跑 `npm run shells:gen`。

---

## 2. 建议的提交拆分（5 个提交，按阶段）

改动跨 9 个包 + 3 个站点，一次性提交会让 `git log`/`git bisect` 都难用。建议：

```bash
# ① 守卫与测试网（阶段 1 + G 系列）
git add scripts/ .changeset/chore-guard-hardening-batch-2.md \
        .changeset/chore-gitignore-temp-artifacts.md \
        .changeset/feat-mirror-rate-guard-c5.md \
        .changeset/feat-sync-consumption-g6.md \
        .changeset/feat-token-reference-guard.md \
        .changeset/feat-golden-shard-g17.md \
        .changeset/feat-unified-lint-drift.md
git commit -m "chore(guards): 守卫加固与缺口补齐（自证/棘轮/分片/令牌引用）"

# ② 契约与 AI（阶段 2 + A 系列）
git add packages/core packages/shared packages/mcp-server docs/ai docs/schemas \
        .changeset/fix-actionable-errors-a13.md
git commit -m "feat(ai): 契约与可操作报错（前门收敛、Zod issue code、能力台账）"

# ③ 组件重构（阶段 3 + D 系列）
git add packages/vue3 packages/vue2 packages/adapter-antdv __tests__ \
        .changeset/fix-*.md .changeset/feat-*.md
git commit -m "fix(components): 三端请求管线/a11y/SSR/镜像率收敛"

# ④ 三站站点（阶段 4 + S 系列）
git add es-plus-docs es-pc es-eui docs/product docs/brand docs/theme \
        .github/ISSUE_TEMPLATE
git commit -m "feat(sites): 三站价值表达、能力边界、机器可读入口与外壳页"

# ⑤ 交付文档
git add ES-PLUS-*.md ES-PLUS-DEFECTS.xlsx
git commit -m "docs: 审计报告、缺陷清单、执行方案、执行记录与最终验收"
```

> 说明：③ 里的 `git add .changeset/feat-*.md` 会捞到站点相关的 changeset，
> 想更干净就按文件名逐个 add。changeset 本身**不需要**按阶段拆。

---

## 3. 发布（需用户执行）

```bash
npm run changeset version      # 44 份 changeset → 各包版本号 + CHANGELOG
git add -A && git commit -m "chore(release): version packages"
npm run changeset publish      # 或交给 CI 的 publish.yml
```

---

## 4. 发布后必须执行的外部项（代码已就绪，只差环境）

| 项 | 动作 |
| --- | --- |
| AI 评测门 | 配 `LLM_API_KEY` → `npm run eval:llm`（产出 `gate.reasons`；夜间已有 workflow） |
| AI 中继 | 部署 `infra/ai-relay`，配 `REQUIRE_CLIENT_IP` / `DAILY_PER_IP` / `REQUIRE_TOKEN` / `RELAY_TOKEN_SECRET` |
| 三站上线 | 发布三站 dist（含 `shells:gen` 生成的 69 个静态外壳页与三份 `llms.txt`） |
| vue2 宿主 locale | Element UI 2.x 的 locale 是全局单例，本库无法注入 → 宿主自行配置或用 `elementLocaleApply` 钩子 |

---

## 5. 仍被阻塞的一项（不要当成漏做）

**A3 schema 去重**：MCP SDK 的 `tools/list` 输出是扁平 JSON、**没有 `$defs` 复用通道**；
把复用内联会把前门 payload 从 40 KB 推到 251.8 KB（×6.3）。已留测量证据，
需要 SDK 侧支持或改变前门结构才能做 —— 记录在 `ES-PLUS-EXECUTION-PLAN.md`。
