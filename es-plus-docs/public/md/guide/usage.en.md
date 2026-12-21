---
title: 'Global Config'
route: '/guide/usage'
canonical: 'https://main.esplus-ai.com/guide/usage/'
source: 'es-plus-docs/src/docs/usage.en.md'
type: 'guide'
---
# Global Config

## Global configuration (Options)

ES-Plus offers two ways to write it; **they write the same configuration**:

| Form | When to use | How it works |
|------|----------|------|
| `app.use(ESPlus, options)` | Traditional Vue plugin mode | `install()` internally calls `configureEsPlus(options)` |
| `configureEsPlus(options)` | Auto-import / no `app` instance scenarios | Writes the module-level singleton directly |

:::tip The two forms are equivalent, with no ordering requirement
Components read a **read-time view of the module-level singleton**, not a snapshot taken at some moment. So calling `configureEsPlus({ EsTable: {...} })` after `app.use(ESPlus, {...})` takes effect the same way (and vice versa).
:::

---

## Connecting a backend: `defineCrudService` (the trio + three error channels, P1-2)

The `httpRequest` / `apiParams` / `configTableOut` trio and three kinds of failure (transport throws / non-2xx HTTP / non-zero business code) collapse into **one declaration**. Business code only writes the transport and no longer hand-assembles `formParams` / `pageIndex` / `pageSize`:

```ts
import { defineCrudService } from '@es-plus/vue3'

const service = defineCrudService({
  baseUrl: import.meta.env.VITE_API ?? '/api',
  resource: '/users',                 // list=/users; create=/users; update/remove=/users/:rowkey
  rowkey: 'id',
  response: { total: 'total', tableData: 'list', pageSize: 'pageSize', current: 'pageIndex' },
  // transport receives only normalized requests: the list query model, pagination, and sorting are already merged into query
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
  // all three failure kinds normalize to CrudServiceError (kind: transport | http | business); put toasts/reporting in this one place
  onError: (err) => ElMessage.error(err.message),
})

// Globally: app.use(ESPlus, { httpRequest: service.httpRequest })
// Page schema: tableOptions: { ...service.tableOptions } (= apiParams + configTableOut)
// Or <es-crud-page :http-request="service.httpRequest" :schema="schema" />
// :ir data: list: service.requestSpec('list'); write: { add/edit/delete: service.requestSpec(...) }
```

- **transport contract**: `({ url, method, query?, data?, headers? }) => Promise<data>` — maps one-to-one to axios/fetch; both the list shape `{ formParams, pageIndex, pageSize }` and the wrapper shape `{ params: {...} }` are merged into `query` (it never forwards `formParams` unchanged to the backend).
- **Three error channels collapsed**: transport throws (no status) → `kind:'transport'`; carries `status` / `response.status` / fetch's `{ ok:false, status }` → `kind:'http'` + `status`; business envelope `{ code: non-zero }` or `{ success:false }` → `kind:'business'` + `code`. In all three cases: call `onError(CrudServiceError)` once → still reject, and hand off to the table's existing `requestError` + `request-error` + Promise-rejection display chain (no separate channel).
- **Same-source artifacts**: `apiParams`, `configTableOut`, `tableOptions`, `httpRequest`, `urlOf(action,row)`, `requestSpec(action, opts?)` (a `RequestSpec` for add/edit/delete/list/custom endpoints, usable directly as `CrudPageIR.data.list/write`). For an `:ir` example, see `packages/vue3/__tests__/define-crud-service.spec.ts`.

## Three usage modes

### Mode 1: full import + global configuration (simplest)

Suitable for projects that do not care about bundle size, or for admin back-office systems:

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
  // Permission control
  permission: (value) => userStore.permissions.includes(value),
  // i18n
  t: (key) => i18n.global.t(key),
  // EsTable global config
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
  // EsForm global config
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

> For a real backend, we recommend the `defineCrudService` in the next section: it collapses the `httpRequest` / `configQueryFieldOutput` here and the per-page `apiParams` / `configTableOut` into one declaration (zero manual `formParams` assembly in business code); the block above is a directly usable global-configuration form.

### Try it online

Below is a query table that actually loads remote data — the `httpRequest` interceptor automatically handles pagination and requests, and when `EsForm` is nested inside `EsTable`, query/reset automatically trigger paging:

<demo name="table-remote-data" />

### Mode 2: automatic on-demand import + configureEsPlus (recommended)

Suitable for projects with bundle-size requirements. **`EsPlusResolver` handles component registration and style injection, while `configureEsPlus()` handles global configuration**:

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
// main.ts — auto-import mode (configureEsPlus recommended)
import { createApp } from 'vue'
import { configureEsPlus } from '@es-plus/vue3'
import axios from 'axios'
import App from './App.vue'

// Module-level config — no app.use and no skipComponentRegistration needed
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

:::tip Why is configureEsPlus recommended?
In auto-import mode, when `unplugin-vue-components` pulls components in on demand, components may be resolved before `app.use()` (especially in SSR or micro-frontend environments). `configureEsPlus()` writes to the module-level singleton, ensuring the config is available at any time without worrying about options such as `skipComponentRegistration`.
:::

**Compatible form**: if you already have `app.use(ESPlus, options)` code, no change is needed — `install()` internally calls `configureEsPlus(options)`; the two forms are equivalent.

### Mode 3: manual on-demand import + global configuration (precise control)

Register only the components you need and manage styles manually:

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

// Manually register the needed components
app.component('EsForm', EsForm)
app.component('EsTable', EsTable)

// Global config is still injected via app.use (skip component registration because they are already registered manually)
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

## Options reference

### Top-level options

| Option | Type | Description |
|------|------|------|
| `skipComponentRegistration` | `boolean` | Skip global component registration (used with auto-import) |
| `globalProperties` | `boolean` | When `false`, do not inject global properties such as `$useDialog` |
| `permission` | `(value: string) => boolean` | Permission check function; controls button visibility |
| `t` | `(key: string) => string` | Translation function, used with `labelKey` |
| `httpRequest` | `(params) => Promise<any>` | Global request function (used when the component-level option is not configured) |
| `EsTable` | `EsTableGlobalConfig` | Table component section, see below |
| `EsForm` | `EsFormGlobalConfig` | Form component section, see below |

### EsTable component section

| Key | Type | Description |
|----|------|------|
| `httpRequest` | `(params) => Promise<any>` | Table request function; used when `options.httpRequest` is not passed |
| `paginationLayout` | `PaginationConfig \| () => PaginationConfig` | Pagination appearance (layout / pageSizes / isSmall / background) |
| `configQueryFieldOutput` | `FieldMap \| (defaults) => FieldMap` | API response field mapping |
| `defaults` | `TableOptions` | Defaults for each table's `options` (instance `:options` wins) |

### EsForm component section

| Key | Type | Description |
|----|------|------|
| `httpRequest` | `(params) => Promise<any>` | Request function, used for loading option data remotely |
| `fieldFieldOutput` | `FieldMap \| (defaults) => FieldMap` | API response field mapping |
| `rules` | `Record<string, unknown>` | Form-level validation rule fallback (component `:rules` wins per field name) |
| `defaults` | `LayoutFormProps` | Defaults for each form's `layoutFormProps` (instance prop wins) |

:::tip Literal or function — the two forms are equivalent
`paginationLayout` / `configQueryFieldOutput` / `fieldFieldOutput` all accept **literals** or **factory functions**:

```typescript
EsTable: {
  paginationLayout: { layout: 'total, prev, pager, next' },        // literal
  configQueryFieldOutput: { tableData: 'rows' },                   // literal: change only this one key
}
// equivalent to
EsTable: {
  paginationLayout: () => ({ layout: 'total, prev, pager, next' }),
  configQueryFieldOutput: () => ({ ...DEFAULT_CONFIG_TABLE_OUT, tableData: 'rows' }),
}
```

A literal field mapping is **layered on top of the built-in default mapping** (keys you write override; keys you omit keep the default).
:::

:::tip Legacy forms still work
The nested form from early docs, `EsTable: { methods: { $httpRequest, configQueryfieldOutput } }`, `$`-prefixed key names, and `configQueryfieldOutput` (lowercase f) are all normalized automatically — no code change needed. New code should use the flat canonical key names.
:::

### Global defaults (`defaults`)

`EsTable.defaults` and `EsForm.defaults` are "global default props": they save you from repeating the same `options` everywhere.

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

Merge priority: **keys explicitly passed by the component instance > global `defaults` > component built-in defaults**.

:::warning Pagination layout is the exception to this rule
For `paginationLayout` and `:pagination`, **global config comes first**, not props:

- `layout` / `pageSizes` / `isSmall`: read the return value of global `paginationLayout` first; fall back to `:pagination` only if absent;
- `background`: only the global `paginationLayout` is consulted (`PaginationConfig` has no such key); defaults to `true` when not configured.

In other words, once global `paginationLayout` is configured, `:pagination="{ layout }"` on a page does not take effect.
:::

### Priority rules

```
Component props/options > global config (defaults / component section) > component defaults
```

For example: `options.configTableOut` > `configQueryFieldOutput` > built-in default `{ total: 'records', tableData: 'rows' }`

---

## Real-project example (MyBatis-Plus backend)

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

After configuring once, no `EsTable` needs `httpRequest` or `configTableOut` again; just declare `apiParams.url` in `options` to send requests.

## EsForm usage

### Basic form

Generate the form from `formItemList` config; no hand-written `<el-form-item>` needed:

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

### With query/reset buttons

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

// When key is 'query' / 'rest' and triggerEvent: true, EsForm handles the click itself,
// wiring it to the outer <es-table>: query requests page 1 with the current model; rest calls resetFields() then requests page 1.
const btns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true }
]
</script>
```

:::tip How to handle clicks without an outer table
`<es-form>` **does not emit `confirm` / `reset` events**, so listeners such as `@confirm` never fire. There are two ways to handle clicks yourself:

- Plain buttons: write `click(model, formRef, httpRequestInstance)` and the button calls back itself;
- Wiring to a table: `key: 'query' | 'rest'` + `triggerEvent: true` (in this case `click` is no longer executed).

```js
const btns = [
  {
    name: '查询',
    type: 'primary',
    click: (model, formRef) => {
      // No outer table: send the request yourself; validate first with await formRef.validate() (rejects when invalid)
      loadList(model)
    }
  }
]
```
:::

### Field linkage / computation (`reactions`)

Field-to-field linkage uses declarative `reactions`: a plain JSON rule array with **no callbacks**. Each rule has the shape `{ dependencies?, when?, fulfill }`:

- `dependencies`: array of model paths that trigger recomputation. **Required when `fulfill.value` is present** (otherwise any model change recomputes and overwrites manual user edits).
- `when`: optional gate expression; the rule applies only when it is truthy.
- `fulfill`: `{ dataOptions?, required?, disabled?, value? }` — `required` / `disabled` / `value` are expression nodes (the same DSL as `isHidden`), while `dataOptions` is a **literal option array**.

Expression operator whitelist: `var == != > >= < <= in nin empty notEmpty truthy falsy and or not if`.

```javascript
const formItems = [
  { prop: 'province', label: '省份', formtype: 'Select', span: 8,
    dataOptions: [{ label: '浙江', value: 'zj' }, { label: '江苏', value: 'js' }] },
  {
    prop: 'city', label: '城市', formtype: 'Select', span: 8, inQuery: false,
    // Options vary by province: the DSL forbids object literals, so write separate rules per province, each with its own when
    reactions: [
      { dependencies: ['province'], when: { '==': [{ var: 'province' }, 'zj'] },
        fulfill: { dataOptions: [{ label: '杭州', value: 'hz' }, { label: '宁波', value: 'nb' }] } },
      { dependencies: ['province'], when: { '==': [{ var: 'province' }, 'js'] },
        fulfill: { dataOptions: [{ label: '南京', value: 'nj' }] } },
    ],
  },
  {
    prop: 'invoiceNo', label: '发票号', formtype: 'Input', span: 8, inQuery: false,
    // The invoice number is required only after a city is filled in
    reactions: [{ dependencies: ['city'],
      fulfill: { required: { notEmpty: [{ var: 'city' }] } } }],
  },
  {
    prop: 'region', label: '所属大区', formtype: 'Input', span: 8, inQuery: false,
    // The region automatically equals the selected province (value write-back) and cannot be edited manually
    reactions: [{ dependencies: ['province'],
      fulfill: { value: { var: 'province' }, disabled: { truthy: [{ var: 'province' }] } } }],
  },
]
```

`reactions` are **form-scoped** (the query form + add/edit dialog) and **do not apply to table columns**. When a field merely appears/disappears, use `isHidden`; use `reactions` only when options / required state / disabled state / value need to change.

## EsTable usage

### Basic table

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

### Form + table linkage

Nest `EsForm` inside `EsTable` and query/reset/pagination wire up automatically:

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
    // payload = { ...apiParams.model, pageIndex, pageSize }
    const res = await fetch(`/api/list?page=${params.pageIndex}&size=${params.pageSize}`)
    return res.json()
  }
}
</script>
```

## useDialog usage

### Programmatic dialogs

No `<el-dialog>` in the template; call the function directly:

```typescript
import { useDialog } from '@es-plus/vue3'
import { h } from 'vue'

const dialog = useDialog()

// Simple notice
dialog({
  title: '提示',
  render: () => h('p', '确定要删除吗？')
})
```

### Dialog with a form

```typescript
import { reactive } from 'vue'
import { EsForm, useDialog } from '@es-plus/vue3'

const dialog = useDialog()

function openEditDialog(row) {
  const formData = reactive({ ...row })

  dialog({
    title: '编辑',
    width: '600px',
    // The second argument to render is the instance context: refs registered via registerRef can be retrieved in footer buttons through getRefs
    render: (h, { registerRef }) => h(EsForm, {
      ref: (el) => { if (el) registerRef('formRef', el) },
      model: formData,
      formItemList: [
        { prop: 'name', label: '名称', formtype: 'Input', span: 24 }
      ]
    }),
    configBtn: [
      // Button click signature: (current instance, { close, getRefs, dialogInstance }); the placeholder position does not pass a model
      { name: '取消', click: (_, { close }) => close() },
      { name: '确定', type: 'primary', click: (_, { close, getRefs }) => {
        // EsForm.validate() is a Promise: resolves on success, rejects on failure (no callback argument)
        getRefs('formRef')?.validate().then(() => {
          // Submit logic
          close()
        })
      } }
    ]
  })
}
```

### Confirmation dialog

```typescript
dialog({
  title: '确认删除',
  render: (h) => h('p', '此操作不可撤销，是否继续？'),
  configBtn: [
    { name: '取消', click: (_, { close }) => close() },
    { name: '确定', type: 'danger', click: (_, { close }) => {
      // Perform the delete
      close()
    } }
  ]
})
```

## Composition pages: useComposition (hand-written and generated pages share one runtime)

The `Page.vue` generated by `generate_composition` is already driven by `useComposition`; hand-written composition pages use the same API. The three fragments (query form / table / edit dialog) expose channels only according to `ARTIFACT_RUNTIME`, and **wiring is derived by the runtime** — the page does not need to read `ref.value?.`, nor write row-button `if (payload.key === ...)` branches:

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

The template only binds: `<filter-form-fragment ref="filterRef" @query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset" />`, `<users-table-fragment ref="usersRef" @row-action="page.rowActionHandlers['users']" />`, `<edit-dialog-fragment ref="editRef" />`.

- **When `wires` is omitted, the generator's rules derive them**: query/reset → default table `reload`; a row-button key matching a dialog id → `open`, otherwise it is promoted to the page event `row-action`; submit → page event `save`; dialog `onSuccess` → default table `refresh`. The default table is `role: 'master'` or the only table.
- **Explicit wiring** supports both the string shorthand and full objects: `wires: [{ from: 'filter:query', to: 'users:reload' }, { from: 'users:row-action', when: { key: 'remove' }, to: 'page:emit:remove' }]`. Explicit wiring on the same `from` overrides derived wiring (no duplication, no silence).
- **Channel vocabulary single source**: it is `ARTIFACT_RUNTIME`. Unknown channels, non-invokable targets (such as `form.model`), and missing `ref` / `open` / `emit` all throw during setup, with messages byte-identical to `planComposition` (so there is no "errors when generating but not when hand-writing").
- **Return value**: `onQuery / onSubmit / onReset`, `rowActionHandlers`, `open(id, options)`, `refresh / reload`, `expose` (same names and order as the generated page's `defineExpose`), `faces` / `wires` / `defaultTableId`.
- For a complete runnable example, see "Hand-written composition pages: the useComposition runtime" in **Advanced linkage composition** (`/advanced/linkage#demo-use-composition`).

### Debug three-view (`debug: true`, P2-3)

When troubleshooting wiring in a hand-written or generated composition page, pass `debug: true` to `useComposition` and the return value gains a `debug` snapshot (**with it off, the return shape and behavior are completely unchanged, at zero cost**):

```ts
const page = useComposition({ nodes, wires, emit, debug: true })

// ① Composition resolution
page.debug?.resolution   // { behavior, nodes, defaultTableId?, faces }
// ② Wiring (final wires + route tables grouped by source)
page.debug?.wiring       // { wires, rowRoutes, componentRoutes, formRoutes, dialogSuccessRoutes, pageEvents }
// ③ Requests / dispatches (runtime log)
page.debug?.dispatches   // [{ kind, from, to, blocked? }]
page.debug?.clear()      // clears only dispatch records; resolution / wiring are untouched
```

- `resolution`: parsed behavior / nodes / default table / faces (same shape as `planComposition`);
- `wiring`: final wiring + route tables — row-button `when` and each wire's `guard` are preserved verbatim; `pageEvents` and `faces.emit` share one source;
- `dispatches`: the `from → to` of every row button / component emit / form channel / dialog success / page event / `open()` / `expose`; when **a guard evaluates falsy**, it records `blocked: 'guard'` (the target is not called and the event is not dispatched); only the most recent stretch is kept, so it does not grow without bound.

### Error code quick reference (P2-3)

When troubleshooting, first locate which layer the error is in: config input → IR → handoff → patch → composition wiring/runtime → MCP response.

| Layer | How to read it | Common error codes / shapes |
| --- | --- | --- |
| Config / generation input | Structured issues from `validate_config`; the `isError` text from `generate_*`; unknown-key warnings (`collectUnknownKeys`) | Zod validation failures, unknown keys (including "this layer has no close known key"), invalid field enums, invalid `actions`, missing fields in `dialogs`, etc.; **a warning is not an error** (deprecated fallbacks, SFC ignoring explicit button surfaces, etc. are warned about explicitly) |
| CRUD IR | `validateCrudIR` / `:ir` / `es-plus ir` errors share the prefix **`CrudPageIR:`**; `losses[]` from `fromCrudPageSchema` | contract other than `es-plus.crud@4`, unknown keys, non-boolean `hidden`, `visibleWhen` not a single JSONLogic expression, `operationColumn=false` while declaring `buttons.row`, non-JSON values (functions / Date), etc.; in `:ir`, functional formatters / requests are annotated in `losses` (not silently dropped) |
| handoff@1 (the MCP `isError` text contains the code; `HandoffError` starts with `[code]`) | `region-modified` (managed region edited by hand, overwrite refused), `ejected` (already taken over), `region-claimed` (managed region claimed), `no-handoff-meta`, `invalid-base`, `region-not-found` |
| patch@1 (`error.code` from `applyConfigPatch`) | `invalid-patch`, `invalid-path` (not under `/config/...` or out of bounds), `invalid-value` (not plain JSON), `prototype-key`, `missing-target`, `test-failed`, `stale-base` (`baseHash` mismatch → replay the patch on the latest config) |
| Composition wiring / runtime | Setup-time throws (unknown channel / non-invokable target / missing ref / missing open / missing emit / invalid when / invalid guard); at runtime a falsy guard → no dispatch; **evaluation errors fail closed** (blocked and hidden, not thrown to the host); bad row-button `visibleWhen` expression → hidden | Start with `useComposition({ debug: true })` to inspect `resolution / wiring / dispatches`; the generation side is guarded by `check:composition-contract` / `check:composition-eval` |
| MCP tools | The text returned by tools with `isError: true`; unknown argument keys are rejected by the gate; in the front-door profile, do not call tools that are not visible by name | handoff / claim / eject codes appear verbatim in the text; for tools hidden by the profile, see the mcp-server docs (full profile / front-door tool list) |

> The **single source of truth** for error messages is the source/guards of each layer: IR in `packages/core/src/crud-ir.ts`, handoff in `packages/shared/src/handoff.ts`, patch in `packages/shared/src/config-patch.ts`, and composition in `packages/core/src/composition-runtime.ts` / `composition-wiring.ts`.

## TypeScript support

ES-Plus is written in TypeScript and ships complete type definitions; no extra `@types` package is needed:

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

### JSON Schema (IDE IntelliSense)

ES-Plus also provides JSON Schema files so editing configs in VS Code gets autocomplete:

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

With AI IDEs (Cursor, Copilot), the schema can serve as context so the AI generates configs accurately.

## EsCrudPage usage

`EsCrudPage` is a schema-driven, one-stop CRUD page component: a single JSON config generates a complete query form + data table + multi-dialog interactions:

### Basic usage (legacy mode)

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

### Multi-dialog mode (recommended)

v1.4+ supports explicitly declared buttons and multiple independent dialogs, with each button bound to its dialog through `dialogKey`:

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

  // Toolbar buttons — explicitly declare each button
  toolbarBtns: [
    { name: '新增', type: 'primary', icon: 'Plus', dialogKey: 'add' },
    { name: '导入', icon: 'Upload', dialogKey: 'import' },
    { name: '导出', icon: 'Download', actionType: 'export' },
  ],

  // Action column — explicitly declare row-level buttons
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

  // Multi-dialog config — keys map one-to-one to button dialogKey values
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
  if (key === 'export') { /* export logic */ }
  if (key === 'delete') { /* DELETE /api/users/:id */ }
}
</script>
```

:::tip Backward compatibility
Legacy configs (`actions` + `dialogFormItems`) still work. The component internally converts the old config to the new format:
- `actions: ['add', 'edit', 'delete']` → automatically generates `toolbarBtns` and `operationColumn`
- `dialogFormItems` → automatically generates `dialogs: { add: {...}, edit: {...} }`
:::

For the detailed EsCrudPage API, see [EsCrudPage full documentation](/components/es-crud-page); for "in what order to assemble a whole page" (button-dialog binding, dynamic titles, programmatic control, permissions, full schema types), see the [Full-page CRUD Guide](/guide/crud-page).

---

## More resources

- [EsForm full API](/components/es-form) — all props, events, methods
- [EsTable full API](/components/es-table) — all props, events, methods
- [EsCrudPage full API](/components/es-crud-page) — schema-driven CRUD page
- [Full-page CRUD Guide](/guide/crud-page) — one schema assembles a whole page: button-dialog binding, dynamic titles, programmatic control
- [useDialog advanced usage](/advanced/use-dialog) — nested dialogs, JSX rendering
- [Migration Guide](/guide/migration) — migrating from Element Plus to ES-Plus
