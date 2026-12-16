---
"@es-plus/shared": minor
---

P1-4b-2b：组合 `@4` 发射器 `emitCompositionV4(plan)`（`es-plus.composition@4`，vue3 / antdv）—— component 节点、slot 节点、`@slot`、`layout`（stack / grid / tabs）与 wire `guard` 进入生成页。

## 新 API

- `emitCompositionV4(plan)`（`@es-plus/shared` 导出）：先走 `normalizeCompositionPlanV4`（P1-4a 同一套校验），再产出：
  - **片段节点**：仍由 `emitSceneArtifact` 单独发射（重命名 `<id>.<ext>`，字节与单独发射一致）；
  - **component 节点**：`import <Component> from '<importFrom>'` + `const <id>Ref = ref(null)`；模板
    `@<emit>="page.componentHandlers['<id>']['<emit>']"`；`useComposition` 节点表写入
    `{ artifact:'component', ref, manifest }`；
  - **slot 节点 / `@slot`**：`<slot name="…" />` / `<slot />`；
  - **layout**：`stack`（默认）/ `grid` / `tabs`（首 region 为默认 `activeTab`，`v-show` 切换）→
    `<div class="es-composed-page" data-layout="…">` + `data-region` 分区；
  - **wiring**：照旧由 `deriveCompositionWiring` 计算（片段派生 + component 显式接线 + 未接线 emit 自动升级为
    `<node>:<emit>` 页面事件），页面 `useComposition` 内嵌同一份 wires（含 guard）；faces / defineEmits / defineExpose 同步。
- 结果 `CompositionV4Envelope`：`contract:'es-plus.composition@4'`、`nodes`（片段信封）、`components`、`slots`、`layout`、
  `roles`、`wires`、`faces`、`page`、`warnings`、`fingerprint`（含 layout/components/slots/guard 变化）。
- 来源注释 `// __esPlusCompositionSource:` 写回完整 v4 plan（`readCompositionSource` 可回读）。
- 边界：**vue2 + @4 显式拒绝**（`isError`，不产半份页面；vue2 内联页面在 P1-4b-2c）；旧 `emitComposition` 仍输出
  `es-plus.composition@3`（逐字节不变，不切换版本）。

## 验证

- 新增 `packages/shared/__tests__/composition-v4-emit.spec.ts` **4/4**：
  1) vue3 页面过 `@vue/compiler-sfc`（parse + compileScript + compileTemplate）；component import/ref/`componentHandlers`
  绑定、slot、`@slot`、grid 分区、guard、片段字节与单独发射一致、信封/faces、来源回读、文本摘要；
  2) tabs 布局（`activeTab` 切换）+ antdv（`@es-plus/adapter-antdv`）+ 默认 stack warning + 无 component；
  3) vue2 + @4 显式拒绝；旧 @3 `emitComposition` 仍为 `@3`；
  4) 声明的 wires 喂 `useComposition`：component emit → 片段 reload（guard 门控）、component → page emit `{id,data}`、
      row-action → component expose。
- shared 全量 **1133/1133**；shared 构建；一致性链 **185/185**。

## 未包含（P1-4b-2c）

`generate_composition` MCP 工具形状（`kind`/component/slot/layout/guard 参数 + 路由 v4）、`read_page` 组合 plan 回放路由、
vue2 @4 内联页面（layout/slot/component + inline guard）、工具面快照/预算与文档更新、`check-composition-contract` 的 @4 扩展、
P1-4c 组合 eval 腿（≥20 条）。
