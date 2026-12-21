---
title: '全局配置'
route: '/guide/usage'
canonical: 'https://main.esplus-ai.com/guide/usage/'
source: 'es-plus-docs/src/docs/usage.md'
type: 'guide'
---
# 全局配置

## 全局配置（Options）

ES-Plus 提供两种写法，**它们写的是同一份配置**：

| 写法 | 适用场景 | 原理 |
|------|----------|------|
| `app.use(ESPlus, options)` | 传统 Vue 插件模式 | `install()` 内部调用 `configureEsPlus(options)` |
| `configureEsPlus(options)` | 自动导入 / 无 `app` 实例场景 | 直接写模块级单例 |

:::tip 两种写法等价，且没有顺序要求
组件读取的是**模块级单例的读时视图**，不是某个时刻的快照。因此
`app.use(ESPlus, {...})` 之后再 `configureEsPlus({ EsTable: {...} })` 同样生效（反之亦然）。
:::

---

## 接后端：`defineCrudService`（三件套 + 错误三通道，P1-2）

`httpRequest` / `apiParams` / `configTableOut` 三件套与三类失败（transport 抛错 / HTTP 非 2xx / 业务码非 0）
收敛成**一份声明**。业务代码只写 transport，不再手拼 `formParams` / `pageIndex` / `pageSize`：

```ts
import { defineCrudService } from '@es-plus/vue3'

const service = defineCrudService({
  baseUrl: import.meta.env.VITE_API ?? '/api',
  resource: '/users',                 // list=/users；create=/users；update/remove=/users/:rowkey
  rowkey: 'id',
  response: { total: 'total', tableData: 'list', pageSize: 'pageSize', current: 'pageIndex' },
  // transport 只收规范化请求：列表的查询模型/分页/排序已归并进 query
  transport: async ({ url, method, query, data }) => {
    const qs = query && Object.keys(query).length ? `?${new URLSearchParams(query as any)}` : ''
    const res = await fetch(`${url}${qs}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data),
    })
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status })
    return res.json()
  },
  // 三类失败统一归一为 CrudServiceError（kind: transport | http | business）；提示/上报只写这一处
  onError: (err) => ElMessage.error(err.message),
})

// 全局：app.use(ESPlus, { httpRequest: service.httpRequest })
// 页面 schema：tableOptions: { ...service.tableOptions }（= apiParams + configTableOut）
// 或 <es-crud-page :http-request="service.httpRequest" :schema="schema" />
// :ir 的 data：list: service.requestSpec('list')；write: { add/edit/delete: service.requestSpec(...) }
```

- **transport 契约**：`({ url, method, query?, data?, headers? }) => Promise<data>` —— 与 axios/fetch 一一对应；
  列表的 `{ formParams, pageIndex, pageSize }` 与 wrapper 的 `{ params: {...} }` 两种形状都会被归并成
  `query`（不会把 `formParams` 原样丢给后端）。
- **错误三通道收敛**：transport 抛错（无 status）→ `kind:'transport'`；带 `status` / `response.status` /
  fetch 的 `{ ok:false, status }` → `kind:'http'` + `status`；业务信封 `{ code: 非0 }` 或
  `{ success:false }` → `kind:'business'` + `code`。三者都：调一次 `onError(CrudServiceError)` → 仍 reject，
  继续交给表格既有的 `requestError` + `request-error` + Promise 拒绝展示链（不另造通道）。
- **同源产物**：`apiParams`、`configTableOut`、`tableOptions`、`httpRequest`、`urlOf(action,row)`、
  `requestSpec(action, opts?)`（add/edit/delete/list/自定义端点的 `RequestSpec`，可直接作
  `CrudPageIR.data.list/write`）。`:ir` 示例见 `packages/vue3/__tests__/define-crud-service.spec.ts`。

## 三种使用模式

### 模式一：全量引入 + 全局配置（最简单）

适合不在意包体积的项目，或后台管理系统：

```typescript
// main.ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import ESPlus from '@es-plus/vue3'
import '@es-plus/vue3/dist/style.css'
import axios from 'axios'
import App from './App.vue'

const app = createApp(App)
app.use(ElementPlus)
app.use(ESPlus, {
  // 权限控制
  permission: (value) => userStore.permissions.includes(value),
  // 国际化
  t: (key) => i18n.global.t(key),
  // EsTable 全局配置
  EsTable: {
    httpRequest: async ({ url, formParams, pageIndex, pageSize }) => {
      const { data } = await axios.post(url, { ...formParams, pageIndex, pageSize })
      return data
    },
    paginationLayout: {
      layout: 'total, sizes, prev, pager, next, jumper',
      pageSizes: [10, 20, 50, 100],
      background: true
    },
    configQueryFieldOutput: {
      total: 'total',
      tableData: 'data',
      pageSize: 'pageSize',
      current: 'pageIndex'
    }
  },
  // EsForm 全局配置
  EsForm: {
    httpRequest: async ({ url, formParams }) => {
      const { data } = await axios.post(url, { ...formParams })
      return data
    },
    fieldFieldOutput: {
      total: 'total',
      pageSize: 'pageSize',
      current: 'pageIndex',
      listData: 'data'
    }
  }
})
app.mount('#app')
```

> 接真实后端推荐用下节的 `defineCrudService`：它把这里的 `httpRequest` / `configQueryFieldOutput` 与每页的
> `apiParams` / `configTableOut` 收敛成一份声明（业务代码零 `formParams` 手工拼装）；上面这份是可直接沿用的
> 全局配置写法。

### 在线试一下

下面是一个实际加载远端数据的查询表格 —— `httpRequest` 拦截器自动接管分页与请求，`EsForm` 嵌套在 `EsTable` 内时查询/重置自动触发翻页：

<demo name="table-remote-data" />

### 模式二：自动按需导入 + configureEsPlus（推荐）

适合对包体积有要求的项目。**`EsPlusResolver` 负责组件注册和样式注入，`configureEsPlus()` 负责全局配置**：

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { EsPlusResolver } from '@es-plus/vue3/resolver'

export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      resolvers: [ElementPlusResolver()]
    }),
    Components({
      resolvers: [ElementPlusResolver(), EsPlusResolver()]
    })
  ]
})
```

```typescript
// main.ts — 自动导入模式（推荐使用 configureEsPlus）
import { createApp } from 'vue'
import { configureEsPlus } from '@es-plus/vue3'
import axios from 'axios'
import App from './App.vue'

// 模块级配置 — 无需 app.use，也无需 skipComponentRegistration
configureEsPlus({
  permission: (value) => userStore.permissions.includes(value),
  t: (key) => i18n.global.t(key),
  EsTable: {
    httpRequest: async ({ url, formParams, pageIndex, pageSize }) => {
      const { data } = await axios.post(url, { ...formParams, pageIndex, pageSize })
      return data
    },
    configQueryFieldOutput: {
      total: 'total',
      tableData: 'records',
      pageSize: 'size',
      current: 'current'
    },
    paginationLayout: {
      layout: 'total, sizes, prev, pager, next, jumper',
      pageSizes: [10, 20, 50, 100],
      background: true
    }
  },
  EsForm: {
    httpRequest: async ({ url, formParams }) => {
      const { data } = await axios.post(url, { ...formParams })
      return data
    }
  }
})

const app = createApp(App)
app.mount('#app')
```

:::tip 为什么推荐 configureEsPlus？
在自动导入模式下，`unplugin-vue-components` 按需引入组件时，组件可能在 `app.use()` 之前被解析（特别是在 SSR 或微前端环境中）。`configureEsPlus()` 写入模块级单例，确保配置在任何时机都可用，且无需关心 `skipComponentRegistration` 等选项。
:::

**兼容写法**：如果你已有 `app.use(ESPlus, options)` 的代码，无需修改——`install()` 内部会自动调用 `configureEsPlus(options)`，两种方式等价。

### 模式三：按需手动导入 + 全局配置（精确控制）

只注册需要的组件，手动管理样式：

```typescript
// main.ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import { EsForm, EsTable, useDialog } from '@es-plus/vue3'
import '@es-plus/vue3/dist/style.css'
import ESPlus from '@es-plus/vue3'
import axios from 'axios'
import App from './App.vue'

const app = createApp(App)
app.use(ElementPlus)

// 手动注册需要的组件
app.component('EsForm', EsForm)
app.component('EsTable', EsTable)

// 全局配置仍通过 app.use 注入（跳过组件注册，因为已经手动注册了）
app.use(ESPlus, {
  skipComponentRegistration: true,
  EsTable: {
    httpRequest: async (params) => {
      const { data } = await axios(params)
      return data
    },
    configQueryFieldOutput: {
      total: 'total',
      tableData: 'list',
      pageSize: 'pageSize',
      current: 'page'
    }
  }
})

app.mount('#app')
```

---

## Options 配置项参考

### 顶层配置

| 配置 | 类型 | 说明 |
|------|------|------|
| `skipComponentRegistration` | `boolean` | 跳过全局组件注册（自动导入时使用） |
| `globalProperties` | `boolean` | `false` 时不注入 `$useDialog` 等全局属性 |
| `permission` | `(value: string) => boolean` | 权限校验函数，控制按钮显隐 |
| `t` | `(key: string) => string` | 翻译函数，配合 labelKey 使用 |
| `httpRequest` | `(params) => Promise<any>` | 全局请求函数（组件档未配置时使用） |
| `EsTable` | `EsTableGlobalConfig` | 表格组件档，见下 |
| `EsForm` | `EsFormGlobalConfig` | 表单组件档，见下 |

### EsTable 组件档

| 键 | 类型 | 说明 |
|----|------|------|
| `httpRequest` | `(params) => Promise<any>` | 表格请求函数，未传 `options.httpRequest` 时使用 |
| `paginationLayout` | `PaginationConfig \| () => PaginationConfig` | 分页器外观（layout / pageSizes / isSmall / background） |
| `configQueryFieldOutput` | `FieldMap \| (defaults) => FieldMap` | API 响应字段映射 |
| `defaults` | `TableOptions` | 每张表的 `options` 默认值（实例 `:options` 优先） |

### EsForm 组件档

| 键 | 类型 | 说明 |
|----|------|------|
| `httpRequest` | `(params) => Promise<any>` | 请求函数，用于远程加载选项数据 |
| `fieldFieldOutput` | `FieldMap \| (defaults) => FieldMap` | API 响应字段映射 |
| `rules` | `Record<string, unknown>` | form 级校验规则兜底（组件 `:rules` 按字段名优先） |
| `defaults` | `LayoutFormProps` | 每个表单的 `layoutFormProps` 默认值（实例 prop 优先） |

:::tip 字面量或函数，两种写法等价
`paginationLayout` / `configQueryFieldOutput` / `fieldFieldOutput` 都接受**字面量**或**工厂函数**：

```typescript
EsTable: {
  paginationLayout: { layout: 'total, prev, pager, next' },        // 字面量
  configQueryFieldOutput: { tableData: 'rows' },                   // 字面量：只换这一个键
}
// 等价于
EsTable: {
  paginationLayout: () => ({ layout: 'total, prev, pager, next' }),
  configQueryFieldOutput: () => ({ ...DEFAULT_CONFIG_TABLE_OUT, tableData: 'rows' }),
}
```

字面量形态的字段映射会**叠加在内置默认映射之上**（写到的键覆盖，没写到的沿用默认）。
:::

:::tip 旧写法仍然有效
早期文档里的 `EsTable: { methods: { $httpRequest, configQueryfieldOutput } }` 嵌套写法、
带 `$` 前缀的键名、以及 `configQueryfieldOutput`（小写 f）都会被自动归一，无需改代码。
新代码建议直接写扁平的规范键名。
:::

### 全局默认值（`defaults`）

`EsTable.defaults` 与 `EsForm.defaults` 是「全局默认 props」：省去每处重复写相同的 `options`。

```typescript
configureEsPlus({
  EsTable: {
    defaults: { size: 'small', border: true, showHeader: true }
  },
  EsForm: {
    defaults: { formLayProps: { labelWidth: '96px', minFoldRows: 2 } }
  }
})
```

合并优先级：**组件实例显式传的键 > 全局 `defaults` > 组件内置默认值**。

:::warning 分页布局是这条规则的反例
`paginationLayout` 与 `:pagination` 的优先级是**全局配置在前**，不是 props 在前：

- `layout` / `pageSizes` / `isSmall`：先读全局 `paginationLayout` 的返回值，没有再回落到 `:pagination`；
- `background`：只认全局 `paginationLayout`（`PaginationConfig` 里没有这个键），未配置时默认 `true`。

也就是说，一旦配了全局 `paginationLayout`，页面上的 `:pagination="{ layout }"` 不会生效。
:::

### 优先级规则

```
组件 props/options > 全局配置（defaults / 组件档） > 组件默认值
```

例如：`options.configTableOut` > `configQueryFieldOutput` > 内置默认 `{ total: 'records', tableData: 'rows' }`

---

## 实际项目示例（MyBatis-Plus 后端）

```typescript
app.use(ESPlus, {
  EsTable: {
    httpRequest: async ({ url, formParams, pageIndex, pageSize }) => {
      const { data } = await axios.post(url, { ...formParams, pageNo: pageIndex, pageSize })
      return data
    },
    configQueryFieldOutput: {
      total: 'total',
      tableData: 'records',  // MyBatis-Plus IPage.records
      pageSize: 'size',
      current: 'current'
    },
    paginationLayout: {
      layout: 'total, sizes, prev, pager, next, jumper',
      pageSizes: [10, 20, 50, 100],
      background: true
    }
  }
})
```

配置一次后，所有 `EsTable` 无需再传 `httpRequest` 和 `configTableOut`，只需在 `options` 中声明 `apiParams.url` 即可发起请求。

## EsForm 用法

### 基础表单

通过 `formItemList` 配置生成表单，无需手写 `<el-form-item>`：

```vue
<template>
  <es-form
    :model="form"
    :form-item-list="formItems"
  />
</template>

<script setup>
import { reactive } from 'vue'

const form = reactive({
  name: '',
  status: '',
  date: []
})

const formItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 8 },
  { prop: 'status', label: '状态', formtype: 'Select', span: 8,
    dataOptions: [
      { label: '启用', value: 1 },
      { label: '禁用', value: 0 }
    ] },
  { prop: 'date', label: '日期范围', formtype: 'DatePicker', span: 8,
    attrs: { type: 'daterange', valueFormat: 'YYYY-MM-DD' } }
]
</script>
```

### 带查询/重置按钮

```vue
<template>
  <es-form
    :model="form"
    :form-item-list="formItems"
    :config-btn="btns"
  />
</template>

<script setup>
import { reactive } from 'vue'

const form = reactive({ name: '' })
const formItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 6 }
]

// key 为 'query' / 'rest' 且 triggerEvent: true 时，点击由 EsForm 自己接管，
// 联动外层 <es-table>：query 用当前 model 回第 1 页请求，rest 先 resetFields() 再回第 1 页请求。
const btns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true }
]
</script>
```

:::tip 没有外层表格时怎么接管点击
`<es-form>` **不向外派发 `confirm` / `reset` 事件**，`@confirm` 这类监听永远不会触发。
自己处理点击有两条路：

- 普通按钮：写 `click(model, formRef, httpRequestInstance)`，由按钮自己回调；
- 需要联动表格：`key: 'query' | 'rest'` + `triggerEvent: true`（此时 `click` 不再执行）。

```js
const btns = [
  {
    name: '查询',
    type: 'primary',
    click: (model, formRef) => {
      // 没有外层表格：自己发请求；要校验就先 await formRef.validate()（不通过时 reject）
      loadList(model)
    }
  }
]
```
:::

### 字段联动 / 计算（`reactions`）

字段间联动用**声明式** `reactions`：一个纯 JSON 规则数组，**不用回调**。每条规则形如
`{ dependencies?, when?, fulfill }`：

- `dependencies`：触发重算的 model 路径数组。**含 `fulfill.value` 时必填**（否则任何 model
  变更都会重算并覆盖用户手改）。
- `when`：可选门控表达式，仅当其为真时该规则生效。
- `fulfill`：`{ dataOptions?, required?, disabled?, value? }`——`required` / `disabled` /
  `value` 是表达式节点（与 `isHidden` 同一套 DSL），`dataOptions` 是**字面量选项数组**。

表达式的算子白名单：`var == != > >= < <= in nin empty notEmpty truthy falsy and or not if`。

```javascript
const formItems = [
  { prop: 'province', label: '省份', formtype: 'Select', span: 8,
    dataOptions: [{ label: '浙江', value: 'zj' }, { label: '江苏', value: 'js' }] },
  {
    prop: 'city', label: '城市', formtype: 'Select', span: 8, inQuery: false,
    // 选项随省份变化：DSL 禁对象字面量，故按省份分支写成多条规则，各带自己的 when
    reactions: [
      { dependencies: ['province'], when: { '==': [{ var: 'province' }, 'zj'] },
        fulfill: { dataOptions: [{ label: '杭州', value: 'hz' }, { label: '宁波', value: 'nb' }] } },
      { dependencies: ['province'], when: { '==': [{ var: 'province' }, 'js'] },
        fulfill: { dataOptions: [{ label: '南京', value: 'nj' }] } },
    ],
  },
  {
    prop: 'invoiceNo', label: '发票号', formtype: 'Input', span: 8, inQuery: false,
    // 只有填了城市，发票号才必填
    reactions: [{ dependencies: ['city'],
      fulfill: { required: { notEmpty: [{ var: 'city' }] } } }],
  },
  {
    prop: 'region', label: '所属大区', formtype: 'Input', span: 8, inQuery: false,
    // 大区自动等于所选省份（值回写），且不可手改
    reactions: [{ dependencies: ['province'],
      fulfill: { value: { var: 'province' }, disabled: { truthy: [{ var: 'province' }] } } }],
  },
]
```

`reactions` 是**表单作用域**（查询表单 + 新增/编辑弹窗），**不作用于表格列**。字段只是
「出现/消失」用 `isHidden`；「选项 / 必填态 / 禁用态 / 值」需要变化才用 `reactions`。

## EsTable 用法

### 基础表格

```vue
<template>
  <es-table
    :columns="columns"
    :options="options"
    v-model:data-source="tableData"
  />
</template>

<script setup>
import { ref } from 'vue'

const tableData = ref([])

const columns = [
  { prop: 'name', label: '姓名', width: 120 },
  { prop: 'status', label: '状态', width: 100 },
  { prop: 'operate', label: '操作', width: 160,
    btns: [
      { name: '编辑', type: 'primary', clickEvent: (row) => handleEdit(row) },
      { name: '删除', type: 'danger', clickEvent: (row) => handleDelete(row) }
    ] }
]

const options = {
  border: true,
  httpRequest: async () => {
    const res = await fetch('/api/list')
    return res.json()
  }
}
</script>
```

### 表单 + 表格联动

将 `EsForm` 嵌套在 `EsTable` 内，查询/重置/分页自动联动：

```vue
<template>
  <es-table
    :columns="columns"
    :options="options"
    v-model:data-source="tableData"
    v-model:pagination="pagination"
  >
    <es-form
      :model="form"
      :form-item-list="formItems"
      :config-btn="btns"
    />
  </es-table>
</template>

<script setup>
import { reactive, ref } from 'vue'

const form = reactive({ name: '' })
const tableData = ref([])
const pagination = ref({ current: 1, pageSize: 10, total: 0 })

const formItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 6 }
]
const btns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true }
]

const columns = [
  { prop: 'name', label: '姓名' },
  { prop: 'status', label: '状态' }
]

const options = {
  border: true,
  httpRequest: async (params) => {
    // 载荷 = { ...apiParams.model, pageIndex, pageSize }
    const res = await fetch(`/api/list?page=${params.pageIndex}&size=${params.pageSize}`)
    return res.json()
  }
}
</script>
```

## useDialog 用法

### 编程式弹窗

无需在模板中声明 `<el-dialog>`，直接函数调用：

```typescript
import { useDialog } from '@es-plus/vue3'
import { h } from 'vue'

const dialog = useDialog()

// 简单提示
dialog({
  title: '提示',
  render: () => h('p', '确定要删除吗？')
})
```

### 带表单的弹窗

```typescript
import { reactive } from 'vue'
import { EsForm, useDialog } from '@es-plus/vue3'

const dialog = useDialog()

function openEditDialog(row) {
  const formData = reactive({ ...row })

  dialog({
    title: '编辑',
    width: '600px',
    // render 的第二个参数是实例上下文：registerRef 注册的引用可在 footer 按钮里经 getRefs 取回
    render: (h, { registerRef }) => h(EsForm, {
      ref: (el) => { if (el) registerRef('formRef', el) },
      model: formData,
      formItemList: [
        { prop: 'name', label: '名称', formtype: 'Input', span: 24 }
      ]
    }),
    configBtn: [
      // 按钮 click 签名：(当前实例, { close, getRefs, dialogInstance })，横线位不传 model
      { name: '取消', click: (_, { close }) => close() },
      { name: '确定', type: 'primary', click: (_, { close, getRefs }) => {
        // EsForm.validate() 是 Promise：通过 resolve、不通过 reject（没有回调参数）
        getRefs('formRef')?.validate().then(() => {
          // 提交逻辑
          close()
        })
      } }
    ]
  })
}
```

### 确认弹窗

```typescript
dialog({
  title: '确认删除',
  render: (h) => h('p', '此操作不可撤销，是否继续？'),
  configBtn: [
    { name: '取消', click: (_, { close }) => close() },
    { name: '确定', type: 'danger', click: (_, { close }) => {
      // 执行删除
      close()
    } }
  ]
})
```

## 组合页：useComposition（手写页与生成页共用一条运行时）

`generate_composition` 生成的 `Page.vue` 已经由 `useComposition` 驱动；手写组合页用同一个 API。
三个片段（查询表单 / 表格 / 编辑弹窗）各自只按 `ARTIFACT_RUNTIME` 暴露通道，**接线由运行时派生** ——
页面里不需要读 `ref.value?.`，也不需要写行按钮 `if (payload.key === ...)` 分支：

```ts
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'
import FilterFormFragment from './FilterFormFragment.vue'
import UsersTableFragment from './UsersTableFragment.vue'
import EditDialogFragment from './EditDialogFragment.vue'

const filterRef = ref(null)
const usersRef = ref(null)
const editRef = ref(null)

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    users: { artifact: 'table', ref: usersRef, role: 'master', rowActions: ['edit'] },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑用户' },
  },
  emit: (event, payload) => console.log('page event', event, payload),
})
```

模板只做绑定：`<filter-form-fragment ref="filterRef" @query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset" />`、
`<users-table-fragment ref="usersRef" @row-action="page.rowActionHandlers['users']" />`、`<edit-dialog-fragment ref="editRef" />`。

- **省略 `wires` 时按生成器同一规则派生**：query/reset → 默认表格 `reload`；行按钮 key 命中弹窗 id → `open`，否则升级为页面事件 `row-action`；
  submit → 页面事件 `save`；弹窗 `onSuccess` → 默认表格 `refresh`。默认表格 = `role: 'master'` 或唯一表。
- **显式接线**同时支持字符串简写与完整对象：
  `wires: [{ from: 'filter:query', to: 'users:reload' }, { from: 'users:row-action', when: { key: 'remove' }, to: 'page:emit:remove' }]`。
  同一 `from` 上显式接线覆盖派生（不重复、不静默）。
- **通道词表单源**：就是 `ARTIFACT_RUNTIME`。未知通道、不可调用目标（如 `form.model`）、缺 `ref` / `open` / `emit` 都在 setup 期抛错，
  且文案与 `planComposition` 逐字一致（不会出现「生成时报错、手写时不报」）。
- **返回值**：`onQuery / onSubmit / onReset`、`rowActionHandlers`、`open(id, options)`、`refresh / reload`、
  `expose`（与生成页 `defineExpose` 同名同序）、`faces` / `wires` / `defaultTableId`。
- 完整可运行示例见 **高级联动组合** 的「手写组合页：useComposition 运行时」（`/advanced/linkage#demo-use-composition`）。

### 调试三视图（`debug: true`，P2-3）

手写组合页 / 生成页排查接线时，给 `useComposition` 传 `debug: true`，返回值会多一个 `debug` 快照
（**关闭时返回形状与行为完全不变、零开销**）：

```ts
const page = useComposition({ nodes, wires, emit, debug: true })

// ① 组合解析结果
page.debug?.resolution   // { behavior, nodes, defaultTableId?, faces }
// ② 接线（最终 wires + 按来源分组的路由表）
page.debug?.wiring       // { wires, rowRoutes, componentRoutes, formRoutes, dialogSuccessRoutes, pageEvents }
// ③ 请求 / 派发（运行时日志）
page.debug?.dispatches   // [{ kind, from, to, blocked? }]
page.debug?.clear()      // 只清派发记录，不动解析 / 接线
```

- `resolution`：解析后的 behavior / 节点 / 默认表 / faces（与 `planComposition` 同形）；
- `wiring`：最终接线 + 路由表 —— 行按钮的 `when`、每条接线的 `guard` 原样保留，`pageEvents` 与 `faces.emit` 同源；
- `dispatches`：每次行按钮 / 组件 emit / 表单通道 / 弹窗成功 / 页面事件 / `open()` / `expose` 的 `from → to`；
  **guard 求值为假**时记 `blocked: 'guard'`（目标不会被调用、事件不会派发）；只保留最近一段记录，不会无限增长。

### 错误码速查（P2-3）

排查时先定位「错误在哪一层」：配置入参 → IR → handoff → patch → 组合接线/运行时 → MCP 返回。

| 层 | 怎么读 | 常见错误码 / 形态 |
| --- | --- | --- |
| 配置 / 生成入参 | `validate_config` 的结构化 issues；`generate_*` 的 `isError` 文本；未知键告警（`collectUnknownKeys`） | Zod 校验失败、未知键（含「该层没有相近的已知键」）、字段枚举非法、`actions` 非法、`dialogs` 缺字段等；**告警不等于错误**（deprecated 回退、SFC 忽略显式按钮面等会明确告警） |
| CRUD IR | `validateCrudIR` / `:ir` / `es-plus ir` 抛错统一前缀 **`CrudPageIR:`**；`fromCrudPageSchema` 的 `losses[]` | contract 非 `es-plus.crud@4`、未知键、`hidden` 非布尔、`visibleWhen` 不是单个 JSONLogic 表达式、`operationColumn=false` 却声明 `buttons.row`、非 JSON 值（函数 / Date）等；`:ir` 里函数式 formatter / request 等以 `losses` 标注（不静默） |
| handoff@1（MCP `isError` 文本含 code；`HandoffError` 以 `[code]` 开头） | `region-modified`（managed 区被手改，拒绝覆盖）、`ejected`（已接管）、`region-claimed`（managed 被认领）、`no-handoff-meta`、`invalid-base`、`region-not-found` |
| patch@1（`applyConfigPatch` 的 `error.code`） | `invalid-patch`、`invalid-path`（不在 `/config/...` 或越界）、`invalid-value`（非纯 JSON）、`prototype-key`、`missing-target`、`test-failed`、`stale-base`（`baseHash` 不匹配 → 基于最新配置重打补丁） |
| 组合接线 / 运行时 | setup 期抛错（未知通道 / 不可调用目标 / 缺 ref / 缺 open / 缺 emit / 非法 when / 非法 guard）；运行期 guard 求值为假 → 不派发；**求值异常 fail-closed**（拦截并隐藏，不抛给宿主）；行按钮 `visibleWhen` 坏表达式 → 隐藏 | 先用 `useComposition({ debug: true })` 看 `resolution / wiring / dispatches`；生成侧同一判据由 `check:composition-contract` / `check:composition-eval` 守 |
| MCP 工具 | 工具返回 `isError: true` 的文本；未知参数键被闸门拒绝；front-door profile 下不可见的工具不要按名字硬调 | handoff / claim / eject 的 code 原样在文本里；profile 隐藏的工具见 mcp-server 文档（full 档 / 前门工具清单） |

> 错误文案的**唯一真源**在各层源码/守卫：IR 在 `packages/core/src/crud-ir.ts`，handoff 在 `packages/shared/src/handoff.ts`，
> patch 在 `packages/shared/src/config-patch.ts`，组合在 `packages/core/src/composition-runtime.ts` / `composition-wiring.ts`。

## TypeScript 支持

ES-Plus 使用 TypeScript 编写，提供完整的类型定义，无需额外安装 `@types` 包：

```typescript
import type { FormItemOption, TableColumn, TableOptions, BtnConfig } from '@es-plus/vue3'

const formItems: FormItemOption[] = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 12 },
  { prop: 'status', label: '状态', formtype: 'Select', span: 6,
    dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
]

const columns: TableColumn[] = [
  { prop: 'name', label: '姓名', width: 120 },
  { prop: 'status', label: '状态' },
  { prop: 'operate', label: '操作', btns: [
    { name: '编辑', type: 'primary', clickEvent: (row) => edit(row) }
  ] }
]

const btns: BtnConfig[] = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true }
]

const options: TableOptions = {
  border: true,
  httpRequest: async (params) => fetchList(params),
  configTableOut: { total: 'total', tableData: 'data', pageSize: 'pageSize', current: 'pageIndex' }
}
```

### JSON Schema（IDE 智能提示）

ES-Plus 还提供 JSON Schema 文件，在 VS Code 中编辑配置时可获得自动补全：

```jsonc
// .vscode/settings.json
{
  "json.schemas": [
    {
      "fileMatch": ["**/form-config.json"],
      "url": "./node_modules/@es-plus/vue3/schemas/form-item.schema.json"
    }
  ]
}
```

配合 AI IDE（Cursor、Copilot）时，Schema 可作为上下文让 AI 精确生成配置。

## EsCrudPage 用法

`EsCrudPage` 是 Schema 驱动的一站式 CRUD 页面组件，一份 JSON 配置即可生成完整的查询表单 + 数据表格 + 多弹窗交互：

### 基础用法（旧模式）

```vue
<template>
  <es-crud-page
    :schema="schema"
    @btn-click="handleBtnClick"
    @delete="handleDelete"
  />
</template>

<script setup>
const schema = {
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select',
      dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
  ],
  columns: [
    { prop: 'name', label: '姓名' },
    { prop: 'status', label: '状态' }
  ],
  tableOptions: { border: true, apiParams: { url: '/api/users' } },
  dialogFormItems: [
    { prop: 'name', label: '姓名', formtype: 'Input', formItemOptions: { rules: [{ required: true, message: '请输入' }] } }
  ],
  actions: ['add', 'edit', 'delete']
}
</script>
```

### 多弹窗模式（推荐）

v1.4+ 支持显式声明按钮和多个独立弹窗，每个按钮通过 `dialogKey` 绑定对应弹窗：

```vue
<template>
  <es-crud-page
    ref="crudRef"
    :schema="schema"
    @dialog-confirm="handleDialogConfirm"
    @btn-click="handleBtnClick"
  />
</template>

<script setup>
import { ref } from 'vue'

const crudRef = ref(null)

const schema = {
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select',
      dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
  ],
  columns: [
    { prop: 'name', label: '姓名', width: 120 },
    { prop: 'phone', label: '手机号' },
    { prop: 'status', label: '状态' }
  ],
  tableOptions: { border: true, apiParams: { url: '/api/users' } },

  // 工具栏按钮 — 明确声明每个按钮
  toolbarBtns: [
    { name: '新增', type: 'primary', icon: 'Plus', dialogKey: 'add' },
    { name: '导入', icon: 'Upload', dialogKey: 'import' },
    { name: '导出', icon: 'Download', actionType: 'export' },
  ],

  // 操作列 — 明确声明行级按钮
  operationColumn: {
    label: '操作',
    width: 240,
    fixed: 'right',
    btns: [
      { name: '编辑', type: 'primary', dialogKey: 'edit' },
      { name: '审批', type: 'warning', dialogKey: 'approve' },
      { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除该条数据吗？' },
    ]
  },

  // 多弹窗配置 — 通过 key 与按钮的 dialogKey 一一对应
  dialogs: {
    add: {
      title: '新增用户',
      width: '600px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input',
          formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] } },
        { prop: 'phone', label: '手机号', formtype: 'Input' },
      ]
    },
    edit: {
      title: '编辑用户',
      width: '600px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input' },
        { prop: 'phone', label: '手机号', formtype: 'Input' },
      ]
    },
    approve: {
      title: '审批',
      width: '500px',
      formItems: [
        { prop: 'result', label: '审批结果', formtype: 'Radio',
          dataOptions: [{ label: '通过', value: 1 }, { label: '拒绝', value: 0 }] },
        { prop: 'remark', label: '备注', formtype: 'Input', attrs: { type: 'textarea' } },
      ]
    },
    import: {
      title: '批量导入',
      width: '500px',
      render: (h, { close, refresh }) => h(ImportUploader, {
        onSuccess: () => { close(); refresh() }
      })
    }
  }
}

function handleDialogConfirm(dialogKey, data) {
  if (dialogKey === 'add') { /* POST /api/users */ }
  if (dialogKey === 'edit') { /* PUT /api/users/:id */ }
  if (dialogKey === 'approve') { /* POST /api/users/:id/approve */ }
}

function handleBtnClick(key, payload) {
  if (key === 'export') { /* 导出逻辑 */ }
  if (key === 'delete') { /* DELETE /api/users/:id */ }
}
</script>
```

:::tip 向后兼容
旧配置（`actions` + `dialogFormItems`）仍然可用。组件内部自动将旧配置转换为新格式：
- `actions: ['add', 'edit', 'delete']` → 自动生成 `toolbarBtns` 和 `operationColumn`
- `dialogFormItems` → 自动生成 `dialogs: { add: {...}, edit: {...} }`
:::

更多 EsCrudPage 详细 API 请参阅 [EsCrudPage 完整文档](/components/es-crud-page)；
想看「按什么顺序把整页配出来」（按钮-弹窗绑定、动态标题、程序化控制、权限、完整 schema 类型），
见 [整页 CRUD 指南](/guide/crud-page)。

---

## 更多资源

- [EsForm 完整 API](/components/es-form) — 所有属性、事件、方法
- [EsTable 完整 API](/components/es-table) — 所有属性、事件、方法
- [EsCrudPage 完整 API](/components/es-crud-page) — Schema 驱动 CRUD 页面
- [整页 CRUD 指南](/guide/crud-page) — 一份 schema 拼出整页：按钮-弹窗绑定、动态标题、程序化控制
- [useDialog 高级用法](/advanced/use-dialog) — 嵌套弹窗、JSX 渲染
- [迁移指南](/guide/migration) — 从 Element Plus 迁移到 ES-Plus
