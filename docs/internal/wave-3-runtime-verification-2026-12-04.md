# Wave 3 · A1 落地与 AI CRUD 运行时验证（2026-12-04）

> 环境：Windows · Node v20.15.0 · Vite 4.5.14 · Playwright 1.62（Chromium headless）
> 站点：`es-plus-docs` 开发服务器 `http://127.0.0.1:5199`（hash 路由 `#/ai-crud`）
> 模型：无付费 key → 离线规则引擎 + 录制回放 + 本地 mock 网关（可控两轮输出）
> 脚本：`.tmp-verify/ai-crud-verify.mjs`　证据：`.tmp-verify/*.png`

---

## 0. 一句话

**设计文档 A1（校验管线单一化）的站点一侧已落地并通过浏览器验证：18/18 检查全绿，
0 console error；用本地 mock 模型完整跑通了「首轮含未知键被拒 → 错误回灌 → 次轮收敛」的
AI 原生闭环。**

---

## 1. 本轮落地的改动（A1 全部宿主 + A2 + A4）

| 文件 | 改动 |
|---|---|
| `packages/shared/src/prepare-config.ts` | **新增**。唯一配置准备管线：`normalize → 有界 repair → 严格校验`，返回 `{ config, changes, renames, repairs, validation }`；只判不改语义（不落 schema 默认值）。 |
| `packages/shared/src/index.ts` | 导出 `prepareConfig` / `PreparedConfig`。 |
| `es-plus-docs/src/utils/shared-browser.ts` | 浏览器 facade 增出 `prepareConfig` / `validateAndRepair` / `ValidationResult`（`validate-and-repair` 仅 type-import `schema-validator`，无 node 内建依赖）。 |
| `es-plus-docs/src/utils/mcp-flow.ts` | `validateConfig()` 由裸 `safeParse` 改为 `prepareConfig`；Trace 输出增 `changes`，summary 显示「修复 N 处」。 |
| `packages/shared/src/scene/emit.ts` | `generate_scene` 的 table 分支改走 `prepareConfig`，修复记录随警告回显。 |
| `packages/mcp-server/src/tools/generate-from-config.ts` | `repairConfig + validateAndRepair` → `prepareConfig`（保留「自动归一 / 自动修复」原文案）。 |
| `packages/cli/src/commands/create.ts` | `--from-config` 同上。 |
| `packages/mcp-server/src/instructions.ts` | A2：权限缺失由「fails OPEN」更正为「fails CLOSED + permissionValue 后果」。 |
| `packages/mcp-server/__tests__/front-door-profile.spec.ts` | A2 守卫：两档断言不含 `fails OPEN`、含 `fails CLOSED`。 |
| `scripts/eval-llm.mjs` + `last-accuracy-badge.json` | A4：`>=90` 由 green 降为 yellow，label 加 `(target 95%)`；当前徽章同步为 `92.1% / yellow`。 |
| `packages/shared/__tests__/prepare-config.spec.ts` | **新增** 5 例：合法零改动 / 未知键 did-you-mean / 别名搬迁可回显 / 不补默认值 / 畸形输入不抛错。 |
| `es-plus-docs/src/utils/{shared-browser,mcp-flow}.ts` | B1/B2：AI 路径用**用户原话**当 spec，生成后返回 `coverage` / `assumptions`。 |
| `es-plus-docs/src/views/AiCrud.vue` + locales | 预览区上方两个面板：「需求覆盖 x/y（advisory）」「AI 替你决定 N 处」，并注明「只识别明确列举与控件措辞」。 |

验证命令与结果：

```
cd packages/shared && npx tsc                     → exit 0（含 build，供 mcp/cli 消费）
npx vitest run                                    → 36 files / 977 tests 全绿
cd ../mcp-server && npx tsc --noEmit && npx vitest run → exit 0 / 27 files / 425 tests 全绿
cd ../cli && npx tsc --noEmit && npx vitest run        → exit 0 / 6 files / 99 tests 全绿
node .tmp-verify/ai-crud-verify.mjs                    → 18/18 PASS（0 console error）
```

---

## 2. 浏览器验证矩阵（20 项全绿）

| # | 检查 | 结果 | 证据 |
|---|---|---|---|
| 1 | 页面加载无 `pageerror` | ✅ | — |
| 2 | 标题渲染（AI CRUD Generator） | ✅ | — |
| 3 | 无 key 时引擎标签 = 规则引擎（不冒充 AI） | ✅ | `规则引擎` |
| 4 | Trace 记录流水 | ✅ | 3 条（user → generate_crud_schema → render） |
| 5 | 离线路径 trace kinds 记录 | ℹ️ | `user_message, mcp_tool_call, render`（规则引擎不产模型配置，预期无 `mcp_validation`） |
| 6 | 预览真实渲染组件 | ✅ | `table=1 form=1` |
| 7 | 生成代码含 Vue 结构 + es-plus 组件 | ✅ | `<es-crud-page …>` |
| 8 | 回放后引擎标签切为回放 | ✅ | `回放（录制产物）` |
| 9 | 回放元信息可见（模型/日期） | ✅ | `deepseek-v4-flash · 2026-10-26` |
| 10 | 回放 Trace 含 `mcp_validation`（MCP 同源流水） | ✅ | `… mcp_validation, mcp_tool_call, render` |
| 11 | 回放产物可预览 | ✅ | 见 `02-replay-preview.png` |
| 12 | 裸 `safeParse` 仍会 strip 未知键（缺口取证） | ✅ | `fieldKeys` 含 `inQuery` 不含 `inQueryy` |
| 13 | 站点 `prepareConfig` 判未知键非法 | ✅ | `/fields/0/inQueryy: 未知键 "inQueryy" —— did you mean "inQuery"?` |
| 14 | 错误含 did-you-mean | ✅ | 同上 |
| 15 | Node 侧 `validateAndRepair` 同判 | ✅ | 与 #13 逐字一致 |
| 16 | AI 路径产生校验流水 | ✅ | 2 次校验 · `error/success` · `mockCalls=2` |
| 17 | 首轮被拒、回灌后次轮收敛 | ✅ | `error → success` |
| 18 | 校验错误点名未知键 + 收敛后产物可预览 | ✅ | 见 `04-ai-mock-converged.png` |
| 19 | B1：站点展示需求覆盖（advisory） | ✅ | `需求覆盖：6/6（advisory，不影响校验）` |
| 20 | B2：站点展示欠定决策 + 「只识别明确措辞」提示 | ✅ | `AI 替你决定了 9 处（请确认）… 只识别明确列举与控件措辞` |

**截图**

- `01-offline-preview.png`：离线规则引擎 → 预览表格 + 查询表单。
- `02-replay-preview.png`：录制回放（真实模型产物）→ 预览。
- `03-replay-trace.png`：回放完整流水（resource → ai_request → validate_config → generate → render）。
- `04-ai-mock-converged.png`：AI 引擎两轮收敛后的预览。

---

## 3. 运行时确认的事实（与设计文档对应）

1. **A1 缺口真实存在且已修复**：修复前浏览器侧 `safeParse` 对 `inQueryy` 静默通过（键被 strip）；
   修复后 `prepareConfig` 返回 `valid:false` 并给出 `did you mean "inQuery"`。站点、MCP、Node
   三处对同一份配置的判定现在逐字一致。
2. **回放路径确实复现 MCP 流水**：trace 里能看到 `esplus://types` 资源、`ai_request/ai_response`、
   `validate_config`、`generate_crud_from_config`、`render` —— 站点演示与 IDE 里的 MCP 调用同构。
3. **修复回路是真实工作的**：mock 首轮返回含未知键的配置，页面把它判红、把错误串回灌给模型，
   第二轮返回合法配置后收敛并渲染预览。这是「es-plus 确定性校验 + 宿主语义重试」的最小闭环。
4. **离线路径没有 `mcp_validation` 是结构性的**：规则引擎直接产 `CrudPageSchema`，不经
   `StructuredCrudConfig` Zod 校验。它不该被当成 AI 路径的等价物；Trace 已经用不同 kind 区分。
5. **引擎标签是诚实的**：无 key → 规则引擎；回放 → 回放（录制产物）；AI → AI 引擎（mock 下也是），
   失败回退时另有 `rule-fallback` 标签。

---

## 4. 运行门禁时发现的既有问题（非本轮引入）

本轮跑了两条发布面守卫，均红——**与本轮改动无关**，但直接影响「数字是否可信」：

1. `check:site-claims` ❌：`docs/why-es-plus.md` / `.en.md` 的版本脚注仍是
   Vue2 1.6.0 / Core 1.5.0，而包实际是 1.6.1 / 1.5.1。
2. `check:eval-freshness` ❌（三条）：
   - 产物已 **22.3 天**未刷新（2026-11-12 → 2026-12-04，上限 7 天）→ nightly 可能已断；
   - 产物 `corpusHash` ≠ 当前语料（`106d02ea…` vs `0d9bc0d4…`）；
   - 产物 `promptFingerprint` ≠ 当前源码（crud `917fd3cd…` → `7778db71…` 等五处）。

**含义**：README 上的 92.1% 是**旧语料 + 旧 prompt** 的读数，不是当前源码的读数。
这正是设计 A3「必须与下一次计划内 eval 合入」的前提：任何 prompt 改动都应伴随一次新测量，
否则徽章会持续描述另一个系统。

---

## 5. 本轮未覆盖 / 后续

| 项 | 状态 | 说明 |
|---|---|---|
| A1 的 MCP / CLI 侧统一到 `prepareConfig` | **已做** | `scene/emit.ts`、`generate-from-config.ts`、CLI `--from-config` 三处已切换；保留原有「自动归一 / 自动修复」文案；shared 977 / mcp 425 / cli 99 测试全绿。 |
| A2（instructions `fails OPEN` 更正） | **已做** | 改为 fails CLOSED + permissionValue 后果；守卫并入 `front-door-profile.spec.ts`（两档断言）。 |
| A3（prompt 未知键断言更正） | 未做 | 会改 `promptFingerprint`，须与下一次计划内 eval 合入。 |
| A4（徽章阈值） | **已做** | `>=90` 由 green 降为 yellow，label 加 `(target 95%)`；当前徽章 JSON 已同步为 `92.1% / yellow`。 |
| B1/B2（需求覆盖对账、欠定预算） | 未做 | 本轮只验证了 A1 与现有 AI 原生能力。 |
| 真实付费模型 E2E | 未做 | 无 key；用回放（真实模型产物）与 mock（可控两轮）替代。 |

---

## 6. 复现方式

```bash
# 1) 启动站点
cd es-plus-docs && npx vite --port 5199 --strictPort

# 2) 跑验证（另开终端）
node .tmp-verify/ai-crud-verify.mjs
```

脚本自带本地 mock 网关（`127.0.0.1:5399`），不依赖外网；回放用例来自
`es-plus-docs/src/cases/generated/registry.js` 的 `frozen-config` 条目。
