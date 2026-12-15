---
"@es-plus/core": minor
"@es-plus/shared": minor
"@es-plus/vue3": minor
"@es-plus/vue2": minor
"@es-plus/adapter-antdv": minor
---

P0-3a（组合审计落地第六批）：`useComposition` 运行时组合 SDK —— 契约/校验/派生单源到 `@es-plus/core`。

## 为什么（S-09 / 审计 P0-3）

组合页此前只有**生成器**会接线：手写一张「查询表单 + 表格 + 弹窗」页面仍要自己写 50–125 行胶水
（`ref.value?.reload(...)`、按 `payload.key` 分派、弹窗 `onSuccess` 刷表……），写错一处仍能编译、页面仍能打开。
审计要求把「宿主」从人变成 **`useComposition`**：channel 词表复用 `ARTIFACT_RUNTIME`、非法通道在 setup 期抛错、
且 `emitComposition` 的生成页与手写页共用一条运行时实现。本批先落运行时底座（生成页切换与示例替换见紧随的
P0-3b / P0-3c）。

## 架构：为什么把运行时契约下移到 core

- `@es-plus/vue3` 只依赖零依赖的 `@es-plus/core`；`@es-plus/shared` 带生成器重依赖（ajv / esbuild / zod）。
  要让渲染器与生成器读**同一张** `ARTIFACT_RUNTIME` 并用**同一份**校验，契约只能住在 core。
- 于是把 `ARTIFACT_RUNTIME` / `composition` 的**纯函数**部分下移：
  - `packages/core/src/artifact-runtime.ts`：`ARTIFACT_RUNTIME`、`runtimeOf`、类型（原 shared `scene/runtime.ts`）；
  - `packages/core/src/composition-wiring.ts`：`CompositionWire` / `CompositionFaces` / `CompositionBehavior`、
    `validateCompositionDescriptors`、`deriveCompositionWiring`（逐字保留原校验错误文案）；
  - `packages/shared/src/scene/runtime.ts` 改为再导出；`composition.ts` 的 `planComposition` 改为调用
    `deriveCompositionWiring`（公开类型/常量再导出，调用方 import 路径不变）；shared 新增 `@es-plus/core` 依赖。
- 派生/校验只有一份实现：**手写页 setup 期抛出的错误与 `planComposition` 逐字相同**（由 parity 测试锁定）。

## `useComposition`（新 API，三端再导出）

```ts
const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    users:  { artifact: 'table', ref: usersRef, role: 'master', rowActions: ['edit', 'remove'] },
    edit:   { artifact: 'dialog-component', ref: editRef, title: '编辑' },
  },
  wires: [
    { from: 'filter:query', to: 'users:reload' },
    { from: 'users:row-action', when: { key: 'edit' }, to: 'edit:open' },
    { from: 'users:row-action', when: { key: 'remove' }, to: 'page:emit:remove' },
  ],
  emit, // defineEmits 返回的 emit；有 page emit 接线时必须提供
})
```

- `nodes` 支持显式 `{ artifact, ref | open, role?, rowActions?, title? }`；也支持 `nodes: { users: usersRef }`
  + `artifacts: { users: 'table' }` 的简写（composable 弹窗传 `open` 函数）。
- `wires` 支持完整 `CompositionWire` 对象与字符串简写（`'filter:query'` / `'users:reload'` / `'page:emit:event'`，
  `when` 接受 `{ key }` 或 `{ rowAction }`）；**省略 `wires` 时按生成器规则派生**（master/唯一表、data-wiring/ui-only、
  行按钮 key 命中弹窗 id → `open` 否则页面事件 `row-action`、表单 query/reset → reload、submit → save、onSuccess → refresh）。
- 返回：`rowActionHandlers`（按表 id）、`onRowAction`（单表别名）、`onQuery/onSubmit/onReset`、`open(id, options)`、
  `refresh/reload`（默认表）、`expose`（与生成器 `faces.expose` 同名同序：refresh/reload/open/多表 `<camel>Refresh|Reload`）、
  `faces`、`wires`、`defaultTableId`。
- setup 期错误：未知节点 / 非法或不可调用通道 / `to.model` 规则 / 未声明行按钮 key / 未声明 `when` / 缺少 `ref`/`open` /
  多表单 / 会产生页面事件却未传 `emit` 一律抛错；模板 ref 未挂载时保持与生成页一致的静默可选调用。
- 三端 `@es-plus/vue3`、`@es-plus/adapter-antdv`、`@es-plus/vue2` 均再导出 `useComposition`（Vue 2.7 可在 `setup()` 中使用；
  生成的 vue2 组合页仍为 Options API 内联接线，切换见 P0-3b）。

## 验证

- **core 单测 15/15**（新增 `composition-runtime.spec.ts`）：三节点不写 wires 复现生成器 7 条派生接线；
  query/submit/reset、行按钮 open/页面事件、open 的宿主回调顺序、`to.model` 映射、多表 expose 命名、
  ui-only、composable 弹窗、字符串简写、`when.key`、纯句柄+artifacts 简写；全部 setup 期拒绝分支。
- **shared parity 17/17**（新增 `composition-runtime-parity.spec.ts`）：6 组组合（三节点 / ui-only / 多表+master+to.model /
  显式覆盖 / composable 弹窗 / 无表格）的 wires 与 faces 与 `planComposition` 逐字相同；11 组非法接线两边错误文案**逐字相同**。
- 既有回归：shared `scene-composition.spec.ts` 53/53；`check:composition-contract`（44 组组合/18 例结构化拒绝）绿；
  `check:composition` / `check:composition-gallery` / `check:artifact-envelope` / `check:artifact-runtime` /
  `check:parity` / `check:deps` / `check:exports` 全绿；core/shared/vue3/vue2/antdv 构建通过；**一致性链 185/185**。
- `packages/shared/vitest.config.ts` 增加 `@es-plus/core → core/src` 别名（单测直接吃 core 源码，不依赖构建产物）；
  `package-lock.json` 已随 shared 新依赖更新。
