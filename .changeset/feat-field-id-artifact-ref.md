---
"@es-plus/shared": minor
"@es-plus/core": minor
"@es-plus/mcp-server": patch
---

P2-1b —— `fields[].$id` 出处（IR / fieldDiff rename）与 `check:artifact-ref`。

## 变更

- **`fields[].$id`（只进出处）**：`StructuredCrudConfig.fields[]` 与 `dialogs[*].formItems[]` 接受可选稳定字段 id
  `$id`（`SurfaceFieldSchema` 排除它，前门 `surfaces` / prompt 形状不变）；`crudIrFromSchema` 按 prop 把 `$id`
  附加到 `CrudPageIR.fields[].$id`（`read_page({ir:true})` / `generateFromConfig().ir` 可见）。
  同一 `$id` 同 prop 跨 fields/弹窗复用合法；同 `$id` 不同 prop 视为歧义、不附加；无 `$id` 不伪造。
- **不渲染**：`$id` 不进 `pageSchema` / `toCrudPageSchema` / 生成代码（只允许出现在 `__esPlusSource` 出处里）；
  `fromCrudPageSchema`（无 config）读回的 IR 没有 `$id`。
- **`fieldDiff` rename（P2-1b）**：`applyConfigPatch().fieldDiff` 新增 `renamed: [{ $id, from, to }]`；两侧字段同 `$id`
  时按 `$id` 匹配（prop 变 → renamed，不误报 remove+add；`added/removed/changed` 不重复报）；没有 `$id` 时仍按
  `prop` 匹配 → remove+add（不猜）。`no-change` 分支同样带 `renamed: []`。
- **新守卫 `check:artifact-ref`（21 项）**：$id 出处 / 渲染隔离 / rename·add·remove / 歧义与回退 / 补丁不触 fields 时
  $id 保留；接链 **190 步**（`189→190`）；`guards:index` **171**；`guards:index` / `guard-wiring` 绿。
- **测试**：`config-patch.spec`（+rename/add/remove/no-id 用例）、`crud-ir-from-config.spec`（+2 例）、
  `read-page-tool.spec`（+1 例）；`check:eval-freshness` 绿（`$id` 不进 prompt）。
- **文档**：`crud-page.md` patch@1 小节补 `$id` 与 rename 语义、已包含/尚未包含清单；`AI-NATIVE-ARCHITECTURE.md` 注释。
