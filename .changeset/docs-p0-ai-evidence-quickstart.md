---

---
docs(site): P0 证据真实化 — quickstart 两条主路 + AI 案例 origin/claim/回放

- quickstart 重写为「两条主路 × 四案例」：整页 CRUD（手写配置 / AI 一句话成页）+ 自由组合
  （useComposition 运行时 / 片段拼装宿主页）；手写配置过 `generateFromConfig` 零告警；表格 `btns`
  与 `useComposition` 代码改为真实 API；组合案例不再链到不运行的 `/ai-gallery/composition`，改为
  运行示例/相关页；`linkText` 三站消费；`check:quickstart-routes` 70 → 153 项（真生成器 + API 断言 + 路由存在）。
- AI 案例画廊：显示 `origin`（AI 生成 / 冻结配置 / 手写页）、本端 claim（不再用三站最大值）、三站主张、
  全部能力簇；3 个 custom 的「下载 schema」可下载；`purchase-approval` / `flagship-approval` 因无浏览器
  e2e 降为 `compile`；子站 claim 封顶 `compile`；`check:ai-cases` 收紧 execute 规则并校验 registry 带
  origin/sites/e2e/schema。
- AI 工坊回放只筛 `origin=ai` 的冻结配置（当前为 employee-roster）；标题/标签/提示改为「AI 冻结配置」，
  不再把 config-origin 说成模型输出；AiCaseHost 显示本端 claim/origin 与 promptTrials（含失败）。
- `docs/ai/ai-showcase.md` 同步（origin/claim 规则、子站 e2e 现状、组合画廊非 v4、片段编排契约已存在）。
- 组合画廊共享源去掉「三端可交互由 S1 承担」的失实说明；新守卫 `check:ai-evidence` 132 项入
  matrix-cases 组 + legacy 链；`check:ai-cases` 8b 断言；e2e ai-gallery 18 passed、ai-crud 回放同步。
- docs/site/guard 变更，空 changeset（不虚增包版本）。
