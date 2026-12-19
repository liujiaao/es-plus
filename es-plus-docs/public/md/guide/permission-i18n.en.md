---
title: 'Permissions & i18n'
route: '/guide/permission-i18n'
canonical: 'https://main.esplus-ai.com/guide/permission-i18n/'
source: 'es-plus-docs/src/docs/permission-i18n.en.md'
type: 'guide'
---
# Permissions & i18n

`@es-plus/vue3` ships with button-level permission control and i18n support. Both take effect globally once the configuration is injected at plugin install time.

## Permission control

### Configuration

Pass a `permission` function to `app.use()`. It receives a permission code string and returns a `boolean`:

```typescript
import ESPlus from '@es-plus/vue3'

const userPermissions = ['user:add', 'user:edit', 'user:view']

app.use(ESPlus, {
  permission: (value: string) => userPermissions.includes(value)
})
```

### Button configuration

In `BtnConfig` (EsForm `configBtn`, EsTable `configBtn`, useDialog `configBtn`) or in the `btns` of a table's action column, declare the permission a button requires via `permissionValue`:

```typescript
const queryBtns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true },
  { name: '新增', type: 'primary', key: 'add', permissionValue: 'user:add', click: handleAdd },
  { name: '删除', type: 'danger', key: 'delete', permissionValue: 'user:delete', click: handleBatchDelete },
  { name: '导出', key: 'export', permissionValue: 'user:export', click: handleExport },
]
```

When `permission('user:delete')` returns `false`, the delete button is hidden automatically — no hand-written `v-if` needed.

### Table action column

```typescript
const columns = [
  { prop: 'name', label: '姓名' },
  {
    prop: 'operate', label: '操作',
    btns: [
      { name: '编辑', type: 'primary', permissionValue: 'user:edit', clickEvent: handleEdit },
      { name: '删除', type: 'danger', permissionValue: 'user:delete', clickEvent: handleDelete },
    ]
  }
]
```

### Dialog buttons

```typescript
dialog({
  title: '编辑用户',
  configBtn: [
    { name: '取消', click: (_, { close }) => close() },
    {
      name: '保存',
      type: 'primary',
      permissionValue: 'user:edit',
      click: async (_, { close }) => { /* ... */ }
    }
  ]
})
```

### Permission coverage

| Component | Where to configure | Notes |
|------|----------|------|
| EsForm | `configBtn` | Query-area toolbar buttons |
| EsTable | `options.configBtn` | Toolbar buttons above the table |
| EsTable | `columns[].btns` | Inline row buttons in the action column (prop="operate") |
| useDialog | `configBtn` | Dialog footer buttons |

### Dynamic permissions

The `permission` function is called on every render, so permission changes take effect in real time:

```typescript
const permissions = reactive(new Set(['user:view']))

app.use(ESPlus, {
  permission: (value) => permissions.has(value)
})

// Add a permission dynamically later
permissions.add('user:edit')
// → the edit button appears automatically
```

### Behavior when not configured

If no `permission` function is passed at install time, **elements that declare `permissionValue` are denied** (buttons hidden; fields/columns not rendered), and a development-time warning is printed once per permission code. This is a deliberate fail-closed semantic: when a gate is declared but there is no decision function, "configured a gate" must not become "anyone can see it".

Elements without `permissionValue` are unaffected. If you really want to allow everything, pass `permission: () => true` explicitly.

---

## Internationalization (i18n)

### Configuration

Pass a `t` translation function to `app.use()`:

```typescript
import ESPlus from '@es-plus/vue3'
import { createI18n } from 'vue-i18n'

const i18n = createI18n({
  locale: 'en',
  messages: {
    en: {
      form: { name: 'Name', phone: 'Phone', status: 'Status' },
      table: { name: 'Name', phone: 'Phone', email: 'Email' }
    },
    zh: {
      form: { name: '姓名', phone: '手机号', status: '状态' },
      table: { name: '姓名', phone: '手机号', email: '邮箱' }
    }
  }
})

app.use(i18n)
app.use(ESPlus, {
  t: (key: string) => i18n.global.t(key)
})
```

### Using it in form items

Add a `labelKey` field to `FormItemOption`. The component prefers the result of `t(labelKey)`; if no `t` function is configured it falls back to `label`:

```typescript
const formItems = [
  { prop: 'name', label: '姓名', labelKey: 'form.name', formtype: 'Input', span: 6 },
  { prop: 'phone', label: '手机号', labelKey: 'form.phone', formtype: 'Input', span: 6 },
  { prop: 'status', label: '状态', labelKey: 'form.status', formtype: 'Select', span: 6 }
]
```

When `locale` switches to `'en'`, form labels automatically show as `Name`, `Phone`, `Status`.

### Using it in table columns

`TableColumn` also supports `labelKey`:

```typescript
const columns = [
  { prop: 'name', label: '姓名', labelKey: 'table.name' },
  { prop: 'phone', label: '手机号', labelKey: 'table.phone' },
  { prop: 'email', label: '邮箱', labelKey: 'table.email' }
]
```

### Fallback rules

| Condition | What is displayed |
|------|----------|
| `labelKey` + a `t` function | Return value of `t(labelKey)` |
| `labelKey` + no `t` function | Raw `label` value |
| No `labelKey` | Raw `label` value |

### Without vue-i18n

The `t` function does not depend on any specific i18n library; any `(key: string) => string` function works:

```typescript
// Simple key-value translation
const messages = {
  'form.name': 'Name',
  'form.status': 'Status'
}

app.use(ESPlus, {
  t: (key) => messages[key] || key
})
```

### Built-in library copy (`locale` / `messages`)

`t` only serves `labelKey` (copy for business fields). The library also has a set of user-visible strings **produced by the framework itself** — empty state, loading, the button names CRUD derives automatically (Add / Edit / View / Delete / Export / Import), the action-column title, delete and confirm prompts, dialog Cancel / OK, and the dialog header icon buttons' `aria-label` (Fullscreen / Exit fullscreen / Close). They use a separate dictionary; **do not** put library copy into `t`:

```typescript
app.use(ESPlus, {
  // ① Switch the language as a whole: built-in dictionaries zh-CN / en-US
  locale: 'en-US',
  // ② Or override key by key (takes priority over the dictionary), e.g. reword a single string
  messages: { operation: 'Actions', close: 'Dismiss' }
})
```

The three forms amount to "global dictionary + per-key override":

| Form | Result |
|------|--------|
| Not passed | Simplified Chinese (character-for-character identical to the literals before v1.5) |
| `locale: 'en-US'` | The whole English dictionary |
| `locale: { name: 'en-GB', messages: { add: 'New' } }` | When `name` starts with `en`, English is the base and `messages` overrides individual keys; a non-`en` name falls back to Chinese |

Dictionary keys: `emptyText` / `loading` / `add` / `edit` / `view` / `delete` / `export` / `import` /
`query` / `reset` / `operation` / `cancel` / `ok` / `confirm` / `tip` / `deleteConfirm` /
`confirmAction` / `fullscreen` / `exitFullscreen` / `close` / `fold` / `unfold` /
`other` / `prev` / `next`.

### Runtime hot switching

`configureEsPlus` and `app.use()` write to the same global configuration, so **already mounted components** can switch language at any time without reloading the page:

```typescript
import { configureEsPlus } from '@es-plus/vue3'

// Switch at any later point (components read copy from the in-package locale bridge and recompute immediately)
configureEsPlus({ locale: 'en-US' })
configureEsPlus({ locale: 'zh-CN' })
```

Components are only notified to recompute when `locale` / `messages` **actually change**; other configuration passed to `app.use()` (`httpRequest` / `permission` / component-level defaults) does not trigger this re-render.

<demo name="table-locale-hot-switch" title="Switch built-in copy at runtime" description="After switching language, the empty-state copy of already mounted tables changes directly (it comes from the library's built-in dictionary, not the emptyText option)." />

> Component-side implementation: the core layer keeps a locale version number + subscribers (zero dependencies); the three renderer packages bridge the version number with their own `ref`s, and `resolveBuiltinText` reads the version number once when called in a computed / template to establish the dependency. This is also why "takes effect immediately after switching" needs no extra wiring from the host.

---

## Using them together

Permissions and i18n can be configured at the same time:

```typescript
app.use(ESPlus, {
  permission: (value) => userPermissions.includes(value),
  t: (key) => i18n.global.t(key)
})
```

### TypeScript types

```typescript
import type { EsPlusOptions } from '@es-plus/vue3'

const options: EsPlusOptions = {
  permission: (value) => checkPermission(value),
  t: (key) => translate(key)
}

app.use(ESPlus, options)
```

### Complete example

```vue
<template>
  <es-table ref="tableRef" :columns="columns" :options="options"
    v-model:data-source="tableData" v-model:pagination="pagination">
    <es-form :model="queryForm" :form-item-list="formItems" :config-btn="queryBtns" />
  </es-table>
</template>

<script setup>
import { reactive, ref } from 'vue'

const queryForm = reactive({ name: '', status: '' })

const formItems = [
  { prop: 'name', label: '姓名', labelKey: 'form.name', formtype: 'Input', span: 6 },
  { prop: 'status', label: '状态', labelKey: 'form.status', formtype: 'Select', span: 6,
    dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
]

const queryBtns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true },
  { name: '新增', type: 'primary', permissionValue: 'user:add', click: () => {} },
  { name: '删除', type: 'danger', permissionValue: 'user:delete', click: () => {} },
]

const columns = [
  { prop: 'name', label: '姓名', labelKey: 'table.name' },
  { prop: 'status', label: '状态', labelKey: 'table.status' },
  { prop: 'operate', label: '操作', btns: [
    { name: '编辑', type: 'primary', permissionValue: 'user:edit', clickEvent: () => {} },
    { name: '删除', type: 'danger', permissionValue: 'user:delete', clickEvent: () => {} },
  ]}
]

const tableData = ref([])
const pagination = ref({ current: 1, pageSize: 10, total: 0 })
const options = { border: true }
</script>
```
