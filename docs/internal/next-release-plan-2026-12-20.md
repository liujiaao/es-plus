# 下一版本发布计划（2026-12-20 草案，**未执行**）

> 当前 npm 已发布：2.1.0（2026-12-18）。本轮 P1/P2 之后，**adapter-antdv / vue2 / vue3 有未发布的源码变化**；本文是发版前的清单与版本建议，**尚未创建 changeset、未改 release-state、未发布**。

## 1. 未发布的包级变化（相对 npm 2.1.0）

| 包 | 变化 | 是否有运行时变化 | 建议 bump | 备注 |
|---|---|---|---|---|
| `@es-plus/adapter-antdv` | P1-7 图标按需注册：`icon.ts` 注册表 + 惰性回退；新增导出 `registerAntdIcons`；es-pc 首屏 638.5→479.5 KB gz | **是**（默认 73 图标同步；合法未注册图标首次异步加载；未知仍为空；`registerAntdIcons` 新 API） | **minor**（1.6.0 → **1.7.0**） | 新 API + 行为增强；旧配置/任意合法图标名仍可用（首次多一次异步请求） |
| `@es-plus/vue2` | strict: true；`render-dom-tb` 的 `render` prop 类型签名对齐真实列配置；`FormItemOption` 沿用 core | 否（纯类型） | **patch**（1.7.0 → **1.7.1**） | 480 测试 |
| `@es-plus/vue3` | strict: true；`use-dialog` 显式返回 `DialogCallable`、checkbox handler、`#file` 槽、`es-form` 3 处类型收口；`FormItemOption` 暂未与 core 统一 | 基本否（`Boolean(val)` 对布尔 checkbox 等价；其余为类型/返回类型） | **patch**（1.10.0 → **1.10.1**） | 770 测试；建议 release notes 注明 strict 类型收口 |
| `@es-plus/core` / `shared` / `mcp-server` / `cli` / `create-es-plus` | 无源码变化（P0/P1 只改站点/脚本/文档/测试） | 否 | 不 bump | 保持 2.1.0 / 0.2.0 |
| 站点 / docs / scripts / workflows | P0-1/2/3/4、P1-1/5/6/7/8、P2 清理 | 上线即生效 | 非 npm | 随 Publish 后 Deploy Docs 或单独部署 |

> 因为 shared/mcp/cli 不 bump，本次**不建议打 `v2.2.0` 伞 tag**（会误导为 2.x 全套新版本）；建议按包发布（`@es-plus/adapter-antdv@1.7.0` 等）+ 一个非 npm 的 GitHub Release 标题（如 `P1/P2 batch — adapter-antdv 1.7.0 · vue2 1.7.1 · vue3 1.10.1`），或等下一批 shared/mcp 变化时再打 2.2。

## 2. 需要新增的 changeset（草案；**未写入**）

`.changeset/adapter-icon-registry.md`：

```md
---
"@es-plus/adapter-antdv": minor
---

图标解析改为按需注册 + 惰性兜底：`icon` 字符串不再强制打包全部 Ant Design Vue 图标；默认注册仓库常用图标，新增 `registerAntdIcons()` 供宿主预注册，合法未注册图标首次渲染时异步加载完整图标包（未知名字仍渲染为空）。本站 es-pc 首屏 638.5 → 479.5 KB gz。
```

`.changeset/strict-types-vue2-vue3.md`：

```md
---
"@es-plus/vue2": patch
"@es-plus/vue3": patch
---

启用 TypeScript `strict`：修复 render prop / 对话框重载 / checkbox 参数 / #file 插槽 / FormItemOption 边界等类型问题；运行时行为不变。
```

（如决定把 `FormItemOption` 统一进本次，则需另开 minor/说明；当前未做，保持 `isHidden` 第三参差异与边界 cast，见 `ts-strictness-2026-12-19.md`。）

## 3. 发版前置（按 `RELEASE.md` §7 流程）

1. **eval 新鲜度（硬闸）**：当前 `last-accuracy.json` 为 2026-12-16 本地跑批，**12-23T14:46Z 到期**；`release:preflight` 的 `--release` 会硬失败。
   - 优先：恢复 `ANTHROPIC_API_KEY` / 中继 → 触发 `eval-llm.yml`（已重新启用）→ 复核完整测量与徽章；
   - 若到期前无法恢复：**不要发版**（或由负责人书面接受 preflight 失败并说明——不建议）。
2. **changeset**：写入上述两份 → `npx changeset version`（adapter 1.7.0 / vue2 1.7.1 / vue3 1.10.1；若 changesets 自动 bump 依赖再看 lock/版本矩阵）。
3. **版本/事实**：`docs/product/release-state.json`（unreleased → released 流程）、`release-history.json`、`facts.json`、发布态正文/版本矩阵、benchmark 文案、README/发布说明；`release-state` 在发版前切 `unreleased` 会让部分站点守卫红——按 `RELEASE.md` §7.2 顺序改。
4. **验证**：`npm run release:preflight`（发布态 + history + facts 新鲜 + eval 强校验 + changeset 清零）→ `check:consistency` → E2E → `Publish`（workflow_dispatch，OIDC，按包 tag）→ 核对 npm 8 包/tarball → Deploy Docs → 自动 Live Gate 66/66 → 更新 GitHub Release/tag；MCP Registry **无需**（mcp-server 未 bump）。
5. **发布说明**：建议新增 `RELEASE-NOTES-1.7.0.md` 或在 `RELEASE-NOTES-2.1.0.md` 之外单独记录；包含 P1-7 行为变化/迁移（任意图标名首次异步；`registerAntdIcons`）、vue2/vue3 strict 类型、以及 P1-5 英文/文档更新（站点）。

## 4. 风险与待决

- **eval 密钥**：12-23 前不恢复就无法用 `release:preflight` 正常发版；这是当前最大发版阻塞。
- **adapter 图标行为**：合法未注册图标从「同步」变「首次异步」；发布说明需写清；若要求完全同步，宿主可 `registerAntdIcons({...)` 预注册。
- **changeset 类型**：adapter minor vs patch 取决于是否把 `registerAntdIcons` 视为新增公开 API（建议 minor）；vue2/vue3 纯类型修复建议 patch。
- **版本矩阵/站点声明**：adapter 若到 1.7.0，站点「当前版本」/横幅/README 需与 `release-state` 同步；这是发布日的主要机械工作。
- **已补（2026-12-20）**：`FormItemOption` 统一为 core 单源（vue3 别名）；vue3 的 changeset 说明应包含「公开类型 FormItemOption 现与 core 同一类型」；`bundled/*.d.ts` 已重生成。
- **未做但可随下次**：`noUncheckedIndexedAccess`（core 156 / shared 150 / vue3 vue-tsc 6+ 错误，暂不启用）、`crud-page`/`changelog` 英文、`/en/`+hreflang SSG spike、真实 `origin=ai` 组合、组合信封 SHA-256、EdgeOne 软 404、Social preview。

## 5. 立即下一步（建议）
- 先解决 eval 密钥/刷新（或确认可接受窗口）；在此之前不动 release-state、不加 changeset（避免 CI 因 `pendingChangesets`/状态不一致变红）。
- 等 eval 就绪后按 §3 执行；预计 1.5–2.5 小时（含 CI/部署/live gate/发布记录）。
