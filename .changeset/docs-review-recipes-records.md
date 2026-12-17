---

---
docs(review): 审阅修复 — recipes 语义校正（JSON 过生成器 + TS 对真实 API）+ 记录整理

- 评审 `ES-PLUS-P2-CLOSURE-SUMMARY.md` 与 390815a3 / cd778337 起的最近提交：提交、计数、eval、e2e、门禁证据均核对属实；
  发现并修复 10 个 recipes 的语义问题：4 个 JSON 配方不能过 `StructuredCrudConfigSchema`（缺 `actions` / `actions: []`，
  schema 要求非空），3 个 TS 配方用了不存在的 API（`useComposition` 的 `scene/intent` 节点数组、`defineCrudService`
  旧三件套 options、未定义的 `generate_scene` JS 调用），`applyConfigPatch` 配方补 import。
- `check:recipe-catalog` 82 → **110 项**：新增 5 个 JSON 配方过真 `generateFromConfig`（零告警）+ TS 对真实 API 形状断言
  （useComposition artifact+ref、defineCrudService transport、emitSceneArtifact handoff、applyConfigPatch baseHash）。
- 重生成子站 recipes 生成物与 `llms` 镜像；修正 `ES-PLUS-DEFECT-STATUS.md` 9 处标题重复后缀、旧「P2-3 未完成」结论、
  P2-2 历史注；记录发布前 `GENERATOR_VERSION` 升版同步风险。
- docs-only，空 changeset（不虚增包版本）。
