---
title: 'Vue 2 指南'
route: '/guide/vue2'
canonical: 'https://main.esplus-ai.com/guide/vue2/'
source: 'es-plus-docs/src/docs/vue2.md'
type: 'guide'
---
# Vue 2 指南

`@es-plus/vue2` 是 ES-Plus 的 Vue 2 + Element UI 渲染层，与 Vue 3 版（`@es-plus/vue3`）共用同一份 JSON 配置 schema。本文聚焦 Vue 2 特有的安装、用法、差异与限制。

> **同 schema、双渲染。** 同一份 `columns` / `formItemList` / `options` 配置在 Vue 2 与 Vue 3 项目中渲染结果一致。

---

## 安装

| 依赖 | 版本 |
|---|---|
| Vue | `^2.6.14 \|\| ^2.7.0`（自 1.1.0 起原生兼容两条线） |
| Element UI | `^2.15.0` |
| `@vue/composition-api` | `^1.7.0`（peer dependency，必须安装；**不要**在 `main.js` 里手动 `Vue.use`） |

::: tip 1.1.x 后的兼容设计
**自 `@es-plus/vue2@1.1.0` 起**，包内 `vue-compat` 在模块加载时读取 `Vue.version` 并自动选择 Composition API 来源：Vue 2.7+ 走原生，Vue 2.6 走 `@vue/composition-api`。

`@vue/composition-api` 是 **peer dependency**，没有被内联进 dist。内联会在产物里再造一份独立的 polyfill 实例，与消费者 `node_modules` 里的那份注册表不共享；Vue 2.6 下 `Vue.use` 只能注册其中一份，另一份在 `setup()` 里会抛 `No vue dependency found`。npm 7+ / pnpm / yarn 会自动安装 peer；旧版 npm 需显式安装：

```bash
npm install @vue/composition-api@^1.7.0
```

**用户 `main.js` 不需要写 `Vue.use(VueCompositionAPI)`**：Vue 2.6 下 polyfill 在 `@es-plus/vue2` 的**模块求值阶段**就已安装（早于包内任何顶层 `ref()`，也早于你的 `Vue.use(EsPlus)`）；Vue 2.7+ 不会用到它。
:::

### Vue 2.7+（推荐）

```bash
npm install @es-plus/vue2 element-ui
```

```javascript
// main.js
import Vue from 'vue'
import ElementUI from 'element-ui'
import 'element-ui/lib/theme-chalk/index.css'
import EsPlus from '@es-plus/vue2'
import '@es-plus/vue2/dist/style.css'

Vue.use(ElementUI)
Vue.use(EsPlus)
```

### Vue 2.6

```bash
npm install @es-plus/vue2 element-ui
```

```javascript
// main.js — 与 Vue 2.7 完全相同
import Vue from 'vue'
import ElementUI from 'element-ui'
import 'element-ui/lib/theme-chalk/index.css'
import EsPlus from '@es-plus/vue2'
import '@es-plus/vue2/dist/style.css'

Vue.use(ElementUI)
Vue.use(EsPlus)  // ← 无需手动 Vue.use(VueCompositionAPI)：polyfill 在 import 时已自动安装
```

::: warning 从 1.1.0 之前升级
如果你之前的 `main.js` 写过：

```javascript
import VueCompositionAPI from '@vue/composition-api'
Vue.use(VueCompositionAPI)
```

**升级到 1.1.0+ 后请删除这两行**。如果保留，在 Vue 2.7 上会触发 `setup()` 双跑警告（原生 setup 与 polyfill 的 `data()` wrapper 同时执行），`install()` 内部会打 `console.warn` 提示你删除。
:::

---

## 全局配置

`Vue.use(EsPlus, options)` 接受与 Vue 3 版本完全一致的 options 形状：

```javascript
Vue.use(EsPlus, {
  // 权限控制 — 按钮通过 permissionValue 声明权限码
  permission: (value) => userStore.permissions.includes(value),

  // 国际化 — 表单 label / 按钮 name 通过 labelKey 翻译
  t: (key) => i18n.t(key),

  // 全局组件尺寸（透传给 Element UI）
  componentSize: 'small',

  // EsTable 全局配置
  EsTable: {
    // 全局 HTTP 请求函数
    httpRequest: async ({ url, formParams, pageIndex, pageSize }) => {
      const { data } = await axios.post(url, { ...formParams, pageIndex, pageSize })
      return data
    },
    // 分页配置（自 1.1.0 起新增 prevText / nextText 透传）
    paginationLayout: {
      layout: 'prev, pager, next, jumper, sizes, total',
      pageSizes: [10, 20, 50, 100],
      pageSize: 20,
      background: true,
      prevText: '上一页',  // 1.1.0+ 透传给 <el-pagination> 的 prev-text；省略则显示默认箭头
      nextText: '下一页',
    },
    // 响应字段映射（字面量或函数均可）
    configQueryFieldOutput: {
      total: 'total',
      tableData: 'data',
      pageSize: 'pageSize',
      current: 'pageIndex',
    },
    // 每张表 options 的默认值（实例 :options 优先）
    defaults: { size: 'small', border: true },
  },

  // EsForm 全局配置
  EsForm: {
    httpRequest: async ({ url, formParams }) => {
      const { data } = await axios.post(url, formParams)
      return data
    },
    fieldFieldOutput: {
      total: 'total',
      pageSize: 'pageSize',
      current: 'pageIndex',
      listData: 'data',
    },
    // 每个表单 layoutFormProps 的默认值（实例 prop 优先）
    defaults: { formLayProps: { labelWidth: '96px' } },
  },

  // 是否跳过组件全局注册（按需导入场景置 true）
  skipComponentRegistration: false,

  // 是否注入 Vue.prototype.$useDialog（默认 true）
  globalProperties: true,
})
```

也可以通过 `configureEsPlus()`（模块级单例，无需 `Vue.use()` 即可生效）：

```javascript
import { configureEsPlus } from '@es-plus/vue2'

configureEsPlus({
  permission: (v) => true,
  EsTable: { /* ... */ },
})
```

---

## 表单示例

```vue
<template>
  <es-form
    :model="form"
    :form-item-list="formItems"
    :config-btn="btns"
  />
</template>

<script>
export default {
  data: () => ({
    form: { name: '', status: '' },
    formItems: [
      { prop: 'name', label: '姓名', formtype: 'Input', span: 12 },
      { prop: 'status', label: '状态', formtype: 'Select', span: 12,
        dataOptions: [
          { label: '启用', value: 1 },
          { label: '禁用', value: 0 },
        ] },
    ],
    btns: [
      { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
      { name: '重置', key: 'rest', triggerEvent: true },
    ],
  }),
}
</script>
```

也支持 `<script setup>` + Composition API（Vue 2.7+）：

```vue
<script setup>
import { reactive } from 'vue'

const form = reactive({ name: '', status: '' })
const formItems = [/* ... */]
const btns = [/* ... */]
</script>
```

---

## 表格示例

```vue
<template>
  <es-table
    :columns="columns"
    :options="options"
    :data-source="tableData"
    :pagination.sync="pagination"
  >
    <es-form :model="form" :form-item-list="formItems" :config-btn="btns" />
  </es-table>
</template>

<script>
export default {
  data: () => ({
    form: { name: '' },
    tableData: [],
    pagination: { current: 1, pageSize: 10, total: 0 },
    formItems: [
      { prop: 'name', label: '姓名', formtype: 'Input', span: 6 },
    ],
    btns: [
      { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
      { name: '重置', key: 'rest', triggerEvent: true },
    ],
    columns: [
      { prop: 'name', label: '姓名' },
      { prop: 'status', label: '状态' },
    ],
    options: {
      border: true,
      stripe: true,
      httpRequest: async ({ formParams, pageIndex, pageSize }) => {
        const res = await axios.post('/api/list', { ...formParams, pageIndex, pageSize })
        return res.data
      },
      configTableOut: { total: 'total', tableData: 'data', pageSize: 'pageSize', current: 'pageIndex' },
    },
  }),
}
</script>
```

:::tip Vue 2 v-model 语法
Vue 2 使用 `:prop.sync` 替代 Vue 3 的 `v-model:prop`（例如 `:pagination.sync` 等价于 `v-model:pagination`）。

**例外：`data-source` 只能单向。** Vue 2 版 `EsTable` 从不 emit `update:dataSource`（Vue 2.6 下的响应式回环防护），所以 `:data-source.sync` 是一个**永远不会触发的方向** —— 请写 `:data-source="tableData"`。数据更新通过组件的请求/分页逻辑落到内部 `tableData`，或由你调用组件方法后自行维护。
:::

---

## 编程式弹窗 — `useDialog`

API 与 Vue 3 版完全一致：

```javascript
import { useDialog } from '@es-plus/vue2'

const dialog = useDialog()

function openEditDialog(row) {
  dialog({
    title: '编辑',
    width: '500px',
    render: (h, { registerRef }) => h('div', [
      h('p', `编辑用户：${row.name}`),
    ]),
    configBtn: [
      { name: '取消', click: (_, { close }) => close() },
      { name: '确定', type: 'primary', click: (_, { close }) => {
        // 处理提交
        close()
      } },
    ],
  })
}
```

也可通过 `Vue.prototype.$useDialog` 在 Options API 中调用：

```javascript
export default {
  methods: {
    openDialog() {
      const dialog = this.$useDialog()
      dialog({ title: '提示', render: (h) => h('p', '内容') })
    },
  },
}
```

> **JSX 用法。** Vue 2 的 `render(h, ctx)` 中的 `h` 是 `createElement`（Vue 2 风格），与 Vue 3 中的 `h()` 调用方式接近，但 props 传递语法略有差异。如需 JSX，安装 `@vue/babel-preset-jsx` 与 `@vue/babel-helper-vue-jsx-merge-props`。

---

## 与 Vue 3 版的差异

### 完全兼容（无需感知差异）

| 能力 | 说明 |
|---|---|
| `columns` 配置 | 字段、render、btns、ellipsis、formatter 完全一致 |
| `formItemList` 配置 | 16 种 formtype、dataOptions、attrs 透传完全一致 |
| `options` 配置 | httpRequest、configTableOut、apiParams、border、stripe 等完全一致 |
| `useDialog` API | `dialog()` 调用签名、configBtn、registerRef、getRefs 完全一致 |
| 跨页选择 | `getSelectionRows()` 行为一致 |
| 工具栏按钮 | `tableBtns` 分区、权限过滤、code 分组完全一致 |
| 表单折叠 | `formLayout.minFoldRows` 算法一致 |
| 全局配置 | `permission` / `t` / `componentSize` / 组件档配置（`httpRequest` 等）写法与优先级一致 |

### 不支持（Element UI 没有对应能力）

| Vue 3 能力 | Vue 2 替代方案 |
|---|---|
| 虚拟滚动 (`virtual: true` / `el-table-v2`) | **不支持** — Element UI 无对应组件，配置中 `virtual` 字段被忽略 |
| `ElConfigProvider` 国际化 | 使用 Element UI 的 `Vue.use(ElementUI, { locale })` 全局配置。**本库无法代劳**：Element UI 2.x 的 locale 是全局单例（没有 `ConfigProvider`、也没有可注入的 key），vue3 / antdv 那种按子树注入在这里做不到。<br>若你给 ESPlus 传了 `locale`（`Vue.use(EsPlus, { locale: 'en-US' })`），本库会把解析出的 locale 名交给可选的 `elementLocaleApply` 钩子，由你完成对齐；**没提供钩子时会打印一条含修法的告警**（而不是静默让分页器停在另一种语言）。详见下方「国际化（i18n）」。 |
| `@element-plus/icons-vue`（组件式图标） | Element UI 使用 class 字符串：`<i class="el-icon-edit" />` |
| `ElAutoResizer` | EsTable 内部已通过 `ResizeObserver` 自实现宽度监听 |
| 深色模式（主题切换） | **不支持** — Element UI 2.x 无官方深色主题，且 Vue 2 已 EOL。es-eui 站因此是 **light-only**（页脚已写明）；需要深色模式请用 Vue 3 或 Ant Design Vue 站。 |
| 按需导入 `unplugin-vue-components` resolver | Vue 2 项目通常使用全量 `Vue.use(ElementUI)`，或手动 import 单组件 |
| Vue 3.3+ `defineSlots` 类型推导 | 无（Vue 2 无此特性） |

### 行为有差异

| 维度 | Vue 3 | Vue 2 |
|---|---|---|
| Dialog 双向绑定 | `v-model:visible` | `:visible.sync` |
| Pagination 双向绑定 | `v-model:current-page` | `:current-page.sync` |
| 渲染函数 `h` | 全局 `import { h } from 'vue'` | `render: (h, ctx) => ...` 中传入的 `createElement` |
| Provide / Inject | `app.provide()` | `Vue.mixin({ provide: { ... } })`（内部已处理） |
| 插件安装 | `app.use(EsPlus)` | `Vue.use(EsPlus)` |
| `httpRequest` 数据渲染 | **受控**：需绑定 `v-model:data-source` 才渲染请求结果 | **非受控兜底**：内部 `tableData` 直接渲染，未绑定 `:data-source` 也能显示 |

:::warning httpRequest 模式请始终绑定 `:data-source`（单向）
三端渲染契约有一处刻意保留的差异：`@es-plus/vue3` 采用**受控**数据流，`httpRequest`/`actionUrl` 拉取的数据必须绑定 `v-model:data-source` 才会渲染；`@es-plus/vue2` 与 `@es-plus/adapter-antdv` 则额外提供**内部 `tableData` 兜底**，未绑定 `:data-source` 也能显示请求结果。

为使配置在三端无缝迁移，**请始终为 `httpRequest`/`actionUrl` 模式的 `EsTable` 绑定 `:data-source`**（本文所有远程数据示例均已如此），这样切换到任一渲染器行为都一致。

注意 Vue 2 这条绑定是**单向**的：组件从不 emit `update:dataSource`，写 `.sync` 不会报错，但那个回写方向永远不会发生。
:::

---

## 从 `es-eui` 迁移

如果你的旧项目使用过我们早期的 `es-eui`（Vue 2 + Element UI 独立实现），切换到 `@es-plus/vue2` 几乎零改动：

```diff
- import esEui from 'es-eui'
- import 'es-eui/dist/style.css'
+ import EsPlus from '@es-plus/vue2'
+ import '@es-plus/vue2/dist/style.css'

- Vue.use(esEui, {
+ Vue.use(EsPlus, {
    EsTable: {
      methods: {
        $httpRequest: ...,
        configQueryfieldOutput: ...,   // 旧字段名（小写 f）仍可用，自动归一化
      },
    },
  })
```

旧的嵌套写法**无需修改**即可运行。若想顺手现代化，可以展平成下面这样（与 Vue 3 / antdv 文档写法一致）：

```javascript
Vue.use(EsPlus, {
  EsTable: {
    httpRequest: ...,
    configQueryFieldOutput: ...,   // 小写 f 的旧拼写也接受，写入时自动改名
  },
})
```

归一化发生在**写入时**，且实现只有一份：`@es-plus/core` 的 `configureEsPlus()` 会调用 `normalizeSectionConfig()`，展平 `EsTable/EsForm/EsDialog` 下的 `methods` 嵌套（同名键以 `methods` 内为准）、剥掉 `$httpRequest` 的 `$` 前缀但保留原名、并把 `configQueryfieldOutput` 改名为 `configQueryFieldOutput`。`@es-plus/vue2` 不再保有自己的兼容垫片 —— 三端（vue3 / vue2 / antdv）共用同一段归一逻辑，避免「一端改了、另一端忘」的静默失效。

---

## 跨项目共享配置类型

Monorepo 中，把列定义 / 表单定义提到独立 `shared/` 包，使用 `@es-plus/core/types` 的框架无关类型：

```ts
// shared/types/user.ts
import type { TableColumn, FormItemOption } from '@es-plus/core/types'

export const userColumns: TableColumn[] = [
  { prop: 'name', label: '姓名', width: 120 },
  { prop: 'email', label: '邮箱' },
]

export const userFormItems: FormItemOption[] = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 12 },
]
```

```vue
<!-- vue3-app/src/UserList.vue -->
<script setup>
import { userColumns, userFormItems } from '@my/shared/types/user'
</script>

<template>
  <es-table :columns="userColumns" :options="options">
    <es-form :form-item-list="userFormItems" :model="form" />
  </es-table>
</template>
```

```vue
<!-- vue2-app/src/UserList.vue -->
<script>
import { userColumns, userFormItems } from '@my/shared/types/user'
export default {
  data: () => ({ userColumns, userFormItems, form: {} }),
}
</script>

<template>
  <es-table :columns="userColumns" :options="options">
    <es-form :form-item-list="userFormItems" :model="form" />
  </es-table>
</template>
```

同一份配置，两套渲染。

---

## 已知限制

- **不支持虚拟滚动** — Element UI 无 `el-table-v2` 等价组件，配置中的 `virtual: true` 在 Vue 2 版被忽略
- **不支持 `ElConfigProvider`** — 国际化通过 Element UI 的 `Vue.use(ElementUI, { locale })` 配置
- **图标使用 class 字符串** — `el-icon-edit` 之类，而非 Vue 3 的组件式图标
- **TypeScript 类型推导精度略低** — Vue 2 `<script setup>` 类型推导能力不如 Vue 3.3+
- **打包产物略大** — Vue 2 + Element UI 整体生态体积大于 Vue 3 + Element Plus

---

## 下一步

- [安装](/guide/installation) — 完整安装流程
- [使用](/guide/usage) — 全局配置详解（Vue 3 / Vue 2 通用）
- [迁移指南](/guide/migration) — 从 `es-plus-ui` 迁移到 `@es-plus/vue3`
- [EsForm 文档](/components/es-form) — 表单 API
- [EsTable 文档](/components/es-table) — 表格 API
- [useDialog 文档](/advanced/use-dialog) — 弹窗 API

## 生成产物在 Vue 2.6 上运行（C 映射）

`@es-plus/vue2` **运行时 + 手写 Options API** 直接支持 Vue 2.6/2.7；**生成器产物**（整页 CRUD / 片段 / 组合页）是 Vue 2.7 形状（片段 `import { defineComponent, ref } from 'vue'`、默认 `<script lang="ts">`），Vue 2.6 上需要构建期映射：

1. **构建期把 `vue$` 映射到 `@es-plus/vue2/vue26`**（默认导出真实 Vue 运行时；命名导出 `defineComponent/ref/reactive/computed/...` 取自 `@vue/composition-api`，2.6 下自动安装 polyfill）。es-eui 的可用配置（webpack 5 / vue-cli 5，`symlinks:false`）：

   ```js
   // vue.config.js → configureWebpack.resolve.alias
   alias: {
     vue$: path.resolve(__dirname, '../packages/vue2/dist/vue26.js'), // 发布包可写 '@es-plus/vue2/vue26'
     // 必须 pin：shim 内部 import 'vue/dist/vue.runtime.esm.js'，monorepo 下否则会解析到 packages/vue2 的 vue@2.7 devDependency
     'vue/dist/vue.runtime.esm.js$': path.resolve(__dirname, 'node_modules/vue/dist/vue.runtime.esm.js'),
   }
   ```

   - 已发布安装可写 `vue$: '@es-plus/vue2/vue26'`；CJS 里不要 `require.resolve('@es-plus/vue2/vue26')`（会拿到 `.cjs`）。
   - 不需要手动 `Vue.use(VueCompositionAPI)`。
2. **生成时设 `typescript:false`**（片段 intent 字段；或给宿主配 TS loader）。2.6 没有 TS 管线时默认 TS 产物会先在构建期失败；JS 化时不要只粗暴删 `lang="ts"`（`ref<any>` 会变比较表达式）。
3. **手写 `useComposition`**：传 `isRef`（`import { isRef } from '@vue/composition-api'`）或直接传 plain handle（`{ refresh() {} }`）。composition-api 的 ref 是 `Object.seal` 的 RefImpl、没有 `__v_isRef`（`isRef()` 为 true），补不了 marker。
4. **Vue 2.7**：不需要 shim（原生 Composition API）；同样要处理 TS（`typescript:false` 或 TS loader）；生成页仍需 P0 修复后的 `components` 注册。
5. **改完 `vue.config.js` 的 alias 必须重启 dev server**：`resolve.alias` 是 webpack 启动期配置，HMR 不会热更。若 dev server 在接入 C 映射之前启动（或刚重建过 `packages/vue2/dist`），HMR 会加载新页面/新导航，但生成片段仍按旧 `vue$` 解析到真实 Vue 2.6 → 路由报 `defineComponent is not a function`、页面空白（生产构建不受影响）。重启 `npm run serve`（必要时清 `node_modules/.cache`）后再打开页面。

真实运行实例：**es-eui `/demos/composition`**（保持 Vue 2.6.14 + Element UI 2.15.14 + `@vue/composition-api` 1.7.2；`withMapping` 证据见 `docs/demos/composition/es-eui-with-mapping.json`，e2e `__tests__/e2e-runtime/tests/subsites.spec.ts` 5 passed）；Vue 2.7 真挂载 e2e 见 `__tests__/e2e-runtime/tests/vue2-order-ops.spec.ts`（6 passed）。无映射时 es-eui 的 as-is 仍 `not-runnable-as-is`；P0 已修 @4 Page 缺 `components`、`generate_composition` target 继承、`useComposition.isRef`。完整评审见根目录 `ES-PLUS-VUE2-COMPOSITION-REVIEW.md`。
