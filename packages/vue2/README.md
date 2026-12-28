# @es-plus/vue2

> Vue 2 + Element UI renderer for the **es-plus** ecosystem — sharing the same JSON-schema CRUD configuration as the Vue 3 renderer ([`@es-plus/vue3`](https://www.npmjs.com/package/@es-plus/vue3)).

[![npm version](https://img.shields.io/npm/v/@es-plus/vue2.svg)](https://www.npmjs.com/package/@es-plus/vue2)
[![Vue 2](https://img.shields.io/badge/Vue-2.6%20%7C%202.7-42b883)](https://v2.vuejs.org/)
[![Element UI](https://img.shields.io/badge/Element%20UI-2.15-409EFF)](https://element.eleme.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

**Live demos, one config, three renderers**: [Vue 3 + Element Plus](https://main.esplus-ai.com/) · [Vue 3 + Ant Design Vue](https://antdv.esplus-ai.com/) · [Vue 2 + Element UI](https://esui.esplus-ai.com/) — this package is the last one. [Docs](https://main.esplus-ai.com/) · [GitHub](https://github.com/liujiaao/es-plus)

## SSR（服务端渲染）支持范围

| 能力 | SSR 可用 | 说明 |
| --- | --- | --- |
| `EsForm` / `EsTable` 等**声明式**组件 | ✅ | 纯渲染，不依赖 `window`/`document`；水合后交互正常 |
| `useDialog()` / `useMessage()` 等**命令式** API | ❌ | 需要 `document` 创建容器并挂到 `body`，只能在客户端调用 |

命令式 API 若在 SSR 期被调用，会抛出**可操作的错误**（而不是裸 `ReferenceError`）：

```
[@es-plus] `useDialog()` 只能在浏览器端调用：服务端渲染（SSR）时没有 document。
  · 把它放进 `onMounted()`、生命周期钩子之外的用户事件（click 等），或者只在客户端组件里调用；
  · 声明式 EsForm / EsTable 通常可在 SSR 渲染（取决于 UI 库自身 SSR 支持），但**弹窗是客户端能力**；
```

正确写法：

```ts
import { onMounted } from 'vue'
import { useDialog } from '@es-plus/vue2'

onMounted(() => {
  // 只在客户端执行 —— SSR 渲染阶段不会跑
  dialog.open({/* ... */})
})
```

> 这条边界是**刻意的**：SSR 的价值是首屏 HTML 与 SEO，弹窗本就不可见；
> 与其在服务端硬造一个假容器，不如把限制说清楚、把错误写明白。

## Why @es-plus/vue2

- **Same config, two frameworks** — a single `columns` / `formItemList` definition powers both Vue 2 and Vue 3 deployments. No rewrites when migrating, no divergence between teams on different stacks.
- **AI-friendly schema-driven CRUD** — built around a stable JSON Schema, ideal for code-gen, MCP tools, and LLM workflows.
- **Element UI parity** — bundles `EsForm`, `EsTable`, `EsDialog`, `EsCrudPage`, `useDialog`, plus the same `httpRequest` / permission / global-config plumbing.

## Compatibility

| Dependency | Supported |
| --- | --- |
| Vue | `^2.6.14` (Vue 2.7's native Composition API is preferred) |
| `@vue/composition-api` | `^1.7.0` (peer dependency — always required in the dependency tree) |
| Element UI | `^2.15.0` |
| `@es-plus/core` | `^1.0.0` |

> **Runtime vs generated artifacts**: `@es-plus/vue2` itself runs on Vue 2.6 and 2.7. Generated Vue 2 artifacts (fragments / whole-page CRUD / composition pages) are emitted in **Vue 2.7 shape** (`import { defineComponent, ref } from 'vue'`) and default to `<script lang="ts">`; running them on Vue 2.6 needs the host mapping in [Vue 2.6 宿主映射（C）](#vue-26-宿主映射c) plus `typescript:false`. See that section for the supported 2.6 path and its boundaries.

## Install

```bash
# @vue/composition-api is a peer dependency and is NOT inlined into the dist
# (two copies would mean two registries; on Vue 2.6 the unregistered copy
# throws "No vue dependency found" inside setup()). npm 7+ / pnpm / yarn
# install peers automatically; older npm needs it listed explicitly.
npm install @es-plus/vue2 element-ui vue@^2.7 @vue/composition-api@^1.7.0

# Vue 2.6.x — same peer, and you never call Vue.use on it yourself.
npm install @es-plus/vue2 element-ui @vue/composition-api vue@^2.6
```

## Setup

```js
// Since 1.1.0, @es-plus/vue2 auto-detects the host Vue version at runtime
// and wires the Composition API source for you — do NOT add
// `Vue.use(VueCompositionAPI)` in main.js:
//   - Vue 2.7+: uses Vue's native Composition API; @vue/composition-api stays
//               a peer dependency but is never called.
//   - Vue 2.6 : the polyfill is installed during module evaluation of
//               @es-plus/vue2 (before any top-level ref() in the package and
//               before your Vue.use(EsPlus) runs).
// (On Vue 2.7, if both native setup and the polyfill plugin are active,
//  setup() runs twice — install() logs a warning; remove your manual
//  Vue.use(VueCompositionAPI).)

import Vue from 'vue'
import ElementUI from 'element-ui'
import 'element-ui/lib/theme-chalk/index.css'

import EsPlus from '@es-plus/vue2'
import '@es-plus/vue2/dist/style.css'

import { configureEsPlus } from '@es-plus/core/config'

Vue.use(ElementUI)
Vue.use(EsPlus)

configureEsPlus({
  httpRequest: async ({ url, method, data }) => {
    return fetch(url, { method, body: JSON.stringify(data) }).then(r => r.json())
  },
  configTableOut: (res) => ({ list: res.data.records, total: res.data.total }),
  permission: (code) => store.state.permissions.includes(code),
})
```

## Vue 2.6 宿主映射（C）

> 一句话：`@es-plus/vue2/vue26` 是 **Vue 2.6 的构建期宿主映射（host shim）**，不是新的渲染层。生成器产物/组合页按 **Vue 2.7 形状**发出（`import { defineComponent, ref } from 'vue'`）；在 Vue 2.6 宿主把 `vue$` 映射到本子路径即可运行。**Vue 2.7 宿主不要配这个 shim**（原生 `vue` 已有命名导出；误配也安全，shim 会按 `Vue.version` 走原生分支、不安装 polyfill）。

### 何时需要

| 场景 | 需要 shim？ | 说明 |
| --- | --- | --- |
| 只用 `@es-plus/vue2` 运行时 + 手写 Options API/配置 | ❌ | 2.6/2.7 都直接可用（这是 `@es-plus/vue2` 的既有能力，不依赖本 shim） |
| 生成器产物（整页 CRUD / 片段）或组合页在 **Vue 2.6** 宿主运行 | ✅ | `vue$` 映射 + `typescript:false`（或宿主自带 TS 管线）；生成页须注册 `components` |
| 生成器产物/组合页在 **Vue 2.7** 宿主运行 | ❌ | 生成物就是 2.7 形状；直接用 `vue` |
| es-eui（本仓 Vue 2.6.14 文档站）或其它 2.6 宿主 | ✅ | 见下方 alias；本仓集成示例会切到本子路径 |

### shim 提供什么

- **default**：真实 Vue 运行时构造器（`vue/dist/vue.runtime.esm.js`，runtime-only，**不含模板编译器**；保持宿主现有 `vue$` 行为），可用于 `Vue.use(...)` / `new Vue(...)`。不是 `@vue/composition-api` 的 `{ install }` 插件。
- **命名导出**（跨版本兼容面）：
  `defineComponent, ref, shallowRef, reactive, shallowReactive, shallowReadonly, readonly, computed, customRef, triggerRef, watch, watchEffect, watchPostEffect, watchSyncEffect, onMounted, onUnmounted, onBeforeUnmount, onBeforeMount, onUpdated, onBeforeUpdate, onActivated, onDeactivated, onErrorCaptured, onServerPrefetch, provide, inject, h, getCurrentInstance, nextTick, toRefs, toRef, unref, isRef, isReactive, isReadonly, toRaw, markRaw, set, del, effectScope, getCurrentScope, onScopeDispose, defineAsyncComponent`。
  - **Vue 2.6**：取自 `@vue/composition-api`（peer；不内联，与 `@es-plus/vue2` 根入口共用宿主的那一份实例）；shim 在模块求值阶段**幂等**安装 polyfill（检查 `__composition_api_installed__`），**不需要**再手动 `Vue.use(VueCompositionAPI)`。
  - **Vue 2.7+**：取自 Vue 运行时原生导出；不安装 polyfill。
  - 不包含 Vue 2.7 独有导出（`isProxy`、`mergeDefaults` 等）——2.7 直接用 `vue` 即可。
  - 另有排障/测试用导出 `isVue27Plus: boolean`（当前运行时是否走原生分支）。

### webpack 5 / vue-cli 5 配置

```js
// vue.config.js
const path = require('path')

module.exports = {
  configureWebpack: {
    resolve: {
      // 软链 / workspace 场景：避免把 @es-plus/vue2 的真实路径当作解析基准
      symlinks: false,
      alias: {
        // 生成片段/页面里的 `import { ... } from 'vue'` → shim
        vue$: '@es-plus/vue2/vue26',

        // 仅 monorepo / 软链 / @es-plus/vue2 自带另一份 vue 时需要（普通安装通常可不写）：
        // 把 shim 内部对真实 Vue 运行时的导入 pin 到宿主自己的 vue。
        'vue/dist/vue.runtime.esm.js$': require.resolve('vue/dist/vue.runtime.esm.js'),
      },
    },
  },
}
```

- **`symlinks: false`**：monorepo / npm workspace 里 `@es-plus/vue2` 常是软链，且 `packages/vue2/node_modules` 可能带着构建用的另一份 Vue；关闭 symlinks（并把 `vue`/运行时显式 pin 到宿主，如本仓 es-eui 的 `vue$` 原先那样）可避免 `setup()`/`inject()` 跑在两个 Vue 实例上。
- **为什么要 pin `vue/dist/vue.runtime.esm.js$`**：shim 内部从 `vue/dist/vue.runtime.esm.js` 导入真实 Vue（用子路径绕过 `vue$` 精确别名，否则会自引用）。在 monorepo 中，从 `@es-plus/vue2` 的解析基准出发可能命中它自己的 devDependency（本仓是 `vue@2.7.16`）；**实测**只写 `vue$` 时整个应用会解析成 Vue 2.7.16，加上 pin 后才是宿主的 2.6.14。正常 npm/pnpm 安装（`vue` 被 hoist 到应用 `node_modules`）通常不需要这一行。
- **es-eui 等本仓集成推荐写法**：`vue$` 直接指到 ESM 产物 `path.resolve(__dirname, '../packages/vue2/dist/vue26.js')`（与现有 `@es-plus/vue2$` 别名风格一致；ESM import 与 Element UI 的 CJS `require('vue')` 共用同一 shim 实例）。`vue$: '@es-plus/vue2/vue26'` 也实测可用：走 package `exports`，ESM→`dist/vue26.js`、CJS `require`→`dist/vue26.cjs`。
- **改完 alias 必须重启 dev server**：`resolve.alias` 是 webpack 启动期配置，HMR 不会热更。若 dev server 在接入 C 映射**之前**启动（或刚重建过 `packages/vue2/dist`），HMR 会加载新页面/新导航，但生成片段仍按旧 `vue$` 解析到真实 Vue 2.6 → 路由报 `defineComponent is not a function`、页面空白（生产构建不受影响）。重启 `npm run serve`（必要时清 `node_modules/.cache`）后再打开页面；es-eui 的 dev 地址是 `http://localhost:8080/#/demos/composition`。
- **裸 webpack 5（非 vue-cli）**：若同时使用 `@es-plus/vue2` 主入口，`dist` 里有 `element-ui/lib/message-box` 无扩展名导入，需要 `module.rules` 对 `.m?jsx?$` 设 `resolve: { fullySpecified: false }`（vue-cli 5 已内置）；shim 自身的导入都带扩展名/包名，不依赖该项。
- **Vite + Vue 2.6：未验证，不在本次支持范围**。`@vitejs/plugin-vue2@2.3` 需要 Vue 2.7 的 `vue/compiler-sfc`；2.6 用户请走 webpack / vue-cli（或旧 `vite-plugin-vue2` 自行验证）。
- `@vue/composition-api` 仍是 peer，需在依赖树中可解析（shim 静态 import 它；2.6 使用、2.7 不调用）。

### 生成器 / 运行时约定

- **`typescript:false`**：Vue 2.6 宿主（如 es-eui，没有 TS loader）生成片段/页时必须设 `typescript:false`，否则 `<script lang="ts">` 在构建期直接失败（2.6/2.7 都一样）。有 TS 管线的宿主可保持默认 TS。
- **`components` 注册**：生成页必须注册其 import 的片段/组件（P0 修复）；shim 不改变生成物形状，也不会自动注册组件。
- **`useComposition` 与 ref 解包**：Vue 2.6 的 composition-api ref 是 `Object.seal` 的 `RefImpl`（没有 `__v_isRef`，也补不上，`isRef` 靠 `instanceof`），传给 `useComposition` 的 handles 不会被自动解包。请传 `isRef` 选项（`useComposition({ nodes, isRef: (v) => ... })`）或 plain handle（`{ refresh() {} }` / 组件实例）；生成页不走 `useComposition`（Options API 内联接线）。Vue 2.7 原生 ref 可直接用，默认行为不变。
- **2.7 不需要 shim**：2.7 宿主直接用 `vue`；`useComposition` 默认行为不变（生成页/手写页按 2.7 形状使用 `.value`）。

### 诚实边界

- shim 是**兼容路径（host mapping）**，不是生成物原生 2.6 形状：生成器仍按 Vue 2.7 形状 + 默认 TS 发出，2.6 可运行依赖「宿主 `vue$` 映射 + `typescript:false` + 生成页 `components` 注册」。**不推荐**做生成器双形状（B 方案：长期双份维护）。
- 只承诺上列跨版本 Composition API 兼容面；不改变 `vue$` 的 runtime-only 行为；不内联 Vue / `@vue/composition-api`。
- 实测覆盖：真实 Vue 2.6.14 + `@vue/composition-api` 1.7.2 + Element UI 2.15.14 + 真实 `@es-plus/vue2` dist，webpack 5 构建 + 挂载/交互（本仓本地验证记录见 `.tmp-eval/vue2-p0/report-shim.md`，不随包发布）；单元测试见 `__tests__/vue26-shim.spec.ts`（Vue 2.7 真实上下文）与 `__tests__/vue26-shim-26-branch.spec.ts`（2.6 分支）。**未验证**：es-eui 全站、Vite 2.6、Vue 2.6 + TS loader、2.6.14 之外的其他 2.6.x 补丁版本。

## Quick example

```vue
<template>
  <es-table
    :columns="columns"
    :api-params="apiParams"
    :btn-config="btnConfig"
    :form-item-list="searchForm"
  />
</template>

<script>
export default {
  data: () => ({
    apiParams: { url: '/api/users', method: 'GET' },
    columns: [
      { prop: 'name', label: '姓名', width: 120 },
      { prop: 'status', label: '状态', formatter: row => row.status === 1 ? '启用' : '禁用' },
      { label: '操作', btnList: [
        { name: '编辑', click: (row) => this.edit(row) },
        { name: '删除', type: 'danger', click: (row) => this.remove(row) },
      ] },
    ],
    searchForm: [
      { prop: 'keyword', label: '关键词', formtype: 'Input' },
      { prop: 'status', label: '状态', formtype: 'Select', options: [
        { label: '启用', value: 1 }, { label: '禁用', value: 0 },
      ] },
    ],
    btnConfig: [
      { name: '新增', type: 'primary', code: 1, click: () => this.create() },
    ],
  }),
}
</script>
```

The same `columns` / `searchForm` / `btnConfig` arrays work unchanged in `@es-plus/vue3` — only `Vue.use()` and the import path differ.

## Components

| Component | Purpose |
| --- | --- |
| `EsForm` | Configuration-driven form with row/col layout, fold/unfold, validation |
| `EsTable` | Configuration-driven table with toolbar, pagination, search form, cross-page selection |
| `EsDialog` | Programmable dialog used by `useDialog` |
| `EsCrudPage` | Schema-driven CRUD page assembling `EsTable` + `EsForm` + `useDialog` |
| `useDialog` | Imperative dialog API (`open`, `close`, `confirm`) |

## Sharing the same config across Vue 2 and Vue 3

The `columns` / `formItemList` / `btnConfig` / `apiParams` shapes live in [`@es-plus/core`](https://www.npmjs.com/package/@es-plus/core). Use them as the single source of truth for configs that ship to both renderers:

```ts
// shared/employee.config.ts
import type { ColumnConfig, FormItemConfig } from '@es-plus/core/types'

export const employeeColumns: ColumnConfig[] = [/* ... */]
export const employeeForm: FormItemConfig[] = [/* ... */]
```

```ts
// vue3/EmployeePage.vue   AND   vue2/EmployeePage.vue
import { employeeColumns, employeeForm } from '@/shared/employee.config'
```

## Differences vs @es-plus/vue3

| Feature | Vue 3 (`@es-plus/vue3`) | Vue 2 (`@es-plus/vue2`) |
| --- | --- | --- |
| Virtual scrolling (`virtual: true`) | Yes (`el-table-v2`) | **Not supported** — Element UI has no `el-table-v2` (warns and degrades) |
| `update:dataSource` (two-way sync) | Emitted | **Not emitted** — table data stays internal in `httpRequest` mode; read it via the table instance instead |
| EsForm toolbar dropdown (custom query / custom table / refresh) | Yes | **Not implemented** |
| `ElConfigProvider` locale/size injection | Yes | Use Element UI's global `Vue.use(ElementUI, { locale, size })` |
| Icons | Element Plus icon components | Element UI class strings (`el-icon-edit`) — converted automatically when needed |
| Default size | `default` (Element Plus) | `mini` — matches Element UI v2 visual density |

`validateField` / `useDialog` return the same Promise / `{ instance, close, destroy }` shapes as Vue 3,
so `await form.validateField('name')` and `const { close } = dialog({...})` are portable across ends.

`update:dataSource` is intentionally absent: emitting it re-created a `.sync` reactivity feedback
loop under Vue 2.6 + `@vue/composition-api`. The same class of loop was solved for `update:pagination`
with a value-snapshot guard, but the equivalent guard has not been built for table data.

`size` values written for Vue 3 (`large` / `default` / `small`) are auto-mapped into Element UI's (`medium` / `small` / `mini`) so configs remain portable.

## Migration from Vue 3

You generally don't migrate — you target both. If you do:

1. Replace `import EsPlus from '@es-plus/vue3'` with `import EsPlus from '@es-plus/vue2'`.
2. Swap `vue@3 + element-plus` for `vue@2 + element-ui` (and `@vue/composition-api` if on 2.6).
3. Drop `virtual: true` on tables (or keep it — it's silently ignored).
4. `<script setup>` and `<el-icon><Delete/></el-icon>` aren't Vue 2 syntax — convert to Options API / template strings as appropriate.

## Repository

Monorepo: [github.com/liujiaao/es-plus](https://github.com/liujiaao/es-plus)

## License

[MIT](./LICENSE) © liujiaao
