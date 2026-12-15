---
"@es-plus/shared": minor
---

P0-3b（组合审计落地第七批）：`emitComposition` 的 vue3 / antdv `Page.vue` 改由 `useComposition` 运行时驱动。

## 为什么（审计 P0-3：「生成页与手写页共用一条实现」）

P0-3a 落了运行时 `useComposition`（与 `planComposition` 共用 `ARTIFACT_RUNTIME` 词表与校验），
但生成器仍输出旧的内联胶水页（`ref.value?.reload` / 行按钮分派 / `onSuccess` 闭包 / `to.model` 映射）。
于是手写页走运行时、生成页走另一条代码路径 —— 两条实现会各自漂移。本批把生成页切到同一运行时：

- **vue3 / antdv 页面**：`Page.vue` 只做四件事 —— import 节点组件、声明模板 refs、
  `defineEmits` / `defineExpose`、把 `@row-action` / `@query` / `@submit` / `@reset` 绑到
  `page.*`；接线（节点描述符 + **分析后的完整 wires**）以 JSON 原样内嵌，由 `useComposition`
  在页面 setup 期按同一份 `ARTIFACT_RUNTIME` 再校验一遍（非法通道在页面 setup 就炸，不再静默）。
- **vue2 页面保留旧 Options API 内联页**（`$refs`，无 composable；Vue 2.7 `setup()` 仍可手写用
  `useComposition`）。契约守卫据此分流：vue2 走原「内联调用」断言；vue3/antdv 走「内嵌 wires === 结果」
  + 运行时节点表/导入/emit/expose 断言。

## 生成页形态（vue3 例）

```vue
<script setup lang="ts">
// __esPlusCompositionSource: {...}
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'
import Filter from './filter.vue'
import Users from './users.vue'
import Edit from './edit.vue'

const emit = defineEmits(['row-action', 'save'])
const filterRef = ref(null)
const usersRef = ref(null)
const editRef = ref(null)

const page = useComposition({
  behavior: 'data-wiring',
  nodes: {
    'filter': { artifact: 'form', ref: filterRef },
    'users': { artifact: 'table', ref: usersRef, role: 'master', rowActions: ["edit","remove"] },
    'edit': { artifact: 'dialog-component', ref: editRef, title: '编辑' },
  },
  wires: [
    { "from": { "node": "users", "channel": "row-action" }, "to": { "node": "edit", "channel": "open" }, "when": { "rowAction": "edit" } },
    ...
  ],
  emit,
})
defineExpose({ refresh: page.expose.refresh, reload: page.expose.reload, open: page.expose.open })
</script>
<template>
  <div class="es-composed-page">
    <Filter ref="filterRef" @query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset" />
    <Users ref="usersRef" @row-action="page.rowActionHandlers['users']" />
    <Edit ref="editRef" />
  </div>
</template>
```

- 节点描述符仍带 `title`（`intent.defaultTitle ?? dialogTitleFor(id)`）、`role`、`rowActions`
  （来自节点 `intent.rowButtons` 的 `key ?? name`）—— 运行时据此做与 `planComposition` 相同的
  行按钮 key 校验与默认表判定；
- 有页面事件时 `emit` 传进运行时（`useComposition` 缺 emit 会在 setup 期报错）；
- `es-plus.composition-source@1` 出处注释、信封、指纹、文本、`read-page` 回放全部保持（指纹随页面
  字节变化，但确定性与重放逐字节相同）。

## 守卫与测试适配

- `scripts/check-composition-contract.mjs`：
  - 新增 `extractEmbeddedWires`（括号配对 + 跳字符串）解析页面内嵌 `wires`，断言与结果 `wires`
    **逐字相等**（覆盖 to.model 映射与成功接线，替代旧的内联代码子串断言）；
  - 新增运行时页断言：`import { useComposition } from '@es-plus/vue3' | '@es-plus/adapter-antdv'`、
    `const page = useComposition(`、每个节点 `'id': { artifact: '…'`、有页面事件时传 `emit`、
    `defineExpose` 的每个键绑定 `page.expose.<name>`；
  - vue2 分支保留旧断言；`defineExpose` 解析兼容 `name: page.expose.name`。
- `packages/shared/__tests__/scene-composition.spec.ts`：14 处旧内联页断言改为运行时页断言
  （节点描述符 + 内嵌 wires + 模板绑定 + defineExpose），新增本地 `pageWires` 解析助手。
- `packages/mcp-server/__tests__/generate-composition.spec.ts`：to.model 断言改为检查正文里的
  内嵌 wires（`"userId": "$row.id"`）与运行时页形状。
- `packages/vue3/vitest.config.ts`：`@es-plus/vue3 → src/index.ts` 别名 —— 生成的 Page.vue 现在
  `import { useComposition } from '@es-plus/vue3'`，单测无需先构建 vue3 自己的 dist（CI unit job 只
  预构建 core + shared；此前片段都是自包含 SFC，不依赖渲染器包）。

## 验证

- `check:composition-contract`：**44 组组合 / 18 例结构化拒绝**全绿（含 vue3/antdv/vue2 三种 target 的
  SFC 编译见证）；`check:composition` / `check:composition-gallery` / `check:artifact-envelope` /
  `check:artifact-runtime` / `check:doc-drift` / `check:parity` 全绿。
- **vue3 组合页运行时 spec 6/6**：查询 model → 表格请求、行按钮 edit 开窗带该行、`onSuccess` 刷表、
  未接线行动作升级 `row-action`、提交发 `save`、to.model 主从映射、多表暴露面 —— 全部在**新运行时页**上通过。
- shared：`scene-composition.spec` **53/53**、`composition-runtime-parity` **17/17**、`page-source` 全绿；
  MCP 组合/产物/读页/页面动作 4 个 spec **39/39**。
- 一致性链 **185/185**；core/shared/vue3/antdv 构建通过。
