---
"@es-plus/core": minor
---

P1-4b-2a：运行时组合底座支持 **不透明 component 节点**（接线/派生/`useComposition`；页面发射器与 `@4` 切换在 P1-4b-2b）。

## 接线与派生（`composition-wiring`）

- `CompositionNodeDescriptor.artifact` 扩为 `RuntimeArtifactKind | 'component'`（新导出 `CompositionNodeArtifact`）；
  新增 `CompositionComponentManifest { exposes?, emits? }` 与描述符 `manifest?`。
- component 的通道词表来自 manifest：`from`（可触发）= `emits`；`to`（可调用）/暴露面 = `exposes`。片段仍读 `ARTIFACT_RUNTIME`。
- `validateCompositionDescriptors`：component 的 manifest 形状校验（只接受 exposes/emits、字符串数组、合法通道名、去重）；
  role 作用域按 `component` 唯一；component 不计入 table/form/dialog。
- **逐通道「接上或升级为页面事件」**：component 每个 `emits` 通道若没有显式接线，自动派生
  `from: node.emit → page emit "<node>:<emit>"`（`faces.emit` 随最终 wires 投影；显式接线覆盖同 from，不重复派生）。
- 显式接线：component emit → 片段通道 / 页面事件、片段（如 row-action）→ component expose 均按同一套校验；
  弹窗 open 的 row-action 限制只对弹窗目标生效，component 目标的 `open` 视为普通 expose 方法。

## 运行时（`useComposition`）

- 新节点类型 `CompositionComponentNode`（`{ artifact:'component', ref, manifest?, role? }`），接受 `artifacts: { id: 'component' }` 简写。
- 结果新增 `componentHandlers: { [nodeId]: { [emit]: (payload?) => void } }`：模板可绑
  `@point-click="page.componentHandlers['chart']['point-click']"`；payload 透传给目标通道；
  component → page emit 的参数统一为 `{ id, data }`；未接线 emit 走自动升级的 `<node>:<emit>` 页面事件。
- 所有 component 接线同样受 wire `guard` 门控（上下文 `{ action: emit, node, row: undefined, payload }`）。
- `CompositionWireInput` 简写补 `guard?`；`nodeById` 目标可以是 component（`callNode` 调其 expose 方法）。

## 验证

- 新增 `packages/shared/__tests__/composition-component.spec.ts` **4/4**：manifest 通道校验 / 未知 emit·expose 拒绝 / manifest 形状拒绝；
  显式接线保留 + 未接线 emit 自动升级 `bare:ready` + faces.emit 投影；component emit → 片段方法（payload 透传 + guard 门控）；
  row-action → component expose；component → page emit `{id,data}`；未接线 emit 自动事件。
- shared 全量 **1129/1129**；core 全量 **778/778**；core/shared 构建通过；一致性链 **185/185**。

## 未包含（P1-4b-2b）

`emitComposition` 页面发射（component 标签/ref/事件绑定、`layout` stack·grid·tabs、`slot` 节点、`@slot`）、
`es-plus.composition@4` 版本切换与工具形状、vue2 内联页面 component 支持、`composition-source`/provenance 适配。
