---
"@es-plus/cli": minor
---

P1-1d-2（CLI 暴露 IR）：新增 `es-plus ir <file>` 命令 —— 从生成页（带 `__esPlusSource` 出处）或 `StructuredCrudConfig` JSON 输出 `CrudPageIR`（`es-plus.crud@4`）。

- `resolveIrFromText(code, label)` 纯函数（导出便于单测）：组合出处 → 明确报错（组合页无单页 IR）；生成页出处 →
  用读回的 config；否则尝试配置 JSON；再经 `crudIrFromConfig` 投影（与 `read_page({ ir: true })` / `generateFromConfig(...).ir`
  同一份；不从源码反推渲染结果）。
- 命令选项：默认打印 IR JSON；`--full` 输出 `{ ir, losses, warnings }`；`-o/--out <file>` 写文件；非法输入报错退出。
- 文档：`cli.md` 命令总览 + 「ir — 输出 CrudPageIR（P1-1d）」小节。
- 测试：新增 `packages/cli/__tests__/ir.spec.ts` **4/4**（配置 JSON / 生成页 schema·sfc 与配置同源 IR / 组合页与非法输入报错 /
  命令注册与选项）；CLI 全量；一致性链 **185/185**。

至此 P1-1d 的 **MCP + CLI 暴露 IR** 完成；剩余 **P1-1d-3**：站点 `:ir` 可运行示例与截图。
