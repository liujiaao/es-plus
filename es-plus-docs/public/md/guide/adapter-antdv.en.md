---
title: 'Ant Design Vue Adapter'
route: '/guide/adapter-antdv'
canonical: 'https://main.esplus-ai.com/guide/adapter-antdv/'
source: 'es-plus-docs/src/docs/adapter-antdv.en.md'
type: 'guide'
---
# Ant Design Vue Adapter

`@es-plus/adapter-antdv` is the **Ant Design Vue 4.x** render adapter for ES-Plus. It shares **exactly the same JSON config Schema** with `@es-plus/vue3` (the Element Plus build) and maps that same config to Ant Design Vue components.

```
Same JSON config
    ├── @es-plus/vue3          → Element Plus components (Vue 3)
    ├── @es-plus/vue2          → Element UI components (Vue 2)
    └── @es-plus/adapter-antdv → Ant Design Vue components (Vue 3)  ← this page
```

:::tip 100% config-layer compatibility
All types — `FormItemOption`, `TableColumn`, `TableOptions`, `DialogOptions`, `CrudPageSchema`, and so on — are defined once in `@es-plus/core` and shared by the three renderers. You can migrate seamlessly between the three renderers **without changing any JSON config**.
:::

## Requirements

| Dependency | Version | Notes |
|------|------|------|
| Vue | `^3.2.0` | Rendering framework |
| ant-design-vue | `^4.0.0` | UI component library |
| @ant-design/icons-vue | `^7.0.0` | Icons |
| dayjs | `^1.10.5` | Must share the same instance with ant-design-vue; must be provided by the host |

## Install

```bash
# npm
npm install @es-plus/adapter-antdv ant-design-vue @ant-design/icons-vue dayjs

# pnpm
pnpm add @es-plus/adapter-antdv ant-design-vue @ant-design/icons-vue dayjs

# yarn
yarn add @es-plus/adapter-antdv ant-design-vue @ant-design/icons-vue dayjs
```

## Register the plugin

### Full import

```ts
// main.ts
import { createApp } from 'vue'
import Antd from 'ant-design-vue'
import ESPlus from '@es-plus/adapter-antdv'
import 'ant-design-vue/dist/reset.css'
import '@es-plus/adapter-antdv/dist/style.css'
import axios from 'axios'

const app = createApp(App)
app.use(Antd)
app.use(ESPlus, {
  // Global permission check (button permissionValue → boolean)
  permission: (value) => userStore.permissions.includes(value),
  // Global i18n translation (labelKey / nameKey → text)
  t: (key) => i18n.global.t(key),
  // EsTable global config
  EsTable: {
    // Global request method (used when options.httpRequest is not passed)
    httpRequest: async ({ url, formParams, pageIndex, pageSize }) => {
      const { data } = await axios.post(url, { ...formParams, pageIndex, pageSize })
      return data
    },
    // API response field mapping (literals or functions)
    configQueryFieldOutput: {
      total: 'total',
      tableData: 'data',
      pageSize: 'pageSize',
      current: 'pageIndex',
    },
    // Defaults for each table's options (instance :options wins)
    defaults: { size: 'small', border: true },
  },
  // EsForm global config
  EsForm: {
    httpRequest: async ({ url, formParams }) => {
      const { data } = await axios.post(url, { ...formParams })
      return data
    },
  },
})
app.mount('#app')
```

### On-demand import

Use the named exports directly, together with your bundler's tree shaking:

```ts
import { EsForm, EsTable, EsCrudPage, useDialog } from '@es-plus/adapter-antdv'
import '@es-plus/adapter-antdv/dist/style.css'
```

### Auto import (unplugin-vue-components)

```ts
// vite.config.ts
import Components from 'unplugin-vue-components/vite'
import { EsPlusResolver } from '@es-plus/adapter-antdv/resolver'

export default {
  plugins: [
    Components({
      resolvers: [
        EsPlusResolver(),
        // To also auto-inject ant-design-vue base styles:
        // EsPlusResolver({ importAntdStyles: true }),
      ],
    }),
  ],
}
```

Once configured, you can use `<EsForm>`, `<EsTable>`, `<EsCrudPage>`, `<EsDialog>`, and `<SvgIcon>` directly in templates; they are imported automatically, and `@es-plus/adapter-antdv/dist/style.css` is injected automatically.

## Component API

| Component | Description | Compatibility with vue3 |
|------|------|------------------|
| `EsForm` | Dynamic forms, 16 controls | ✅ 100% |
| `EsTable` | Dynamic tables (no virtual scrolling; use vxe for large datasets) | ✅ Compatible |
| `EsDialog` | Dynamic dialogs | ✅ Compatible |
| `EsCrudPage` | CRUD orchestration component | ✅ Compatible |
| `useDialog` | Imperative dialogs | ✅ 100% |

:::tip Configuration API is identical to vue3
Configuration fields such as EsForm's `formItemList`, EsTable's `columns` / `options`, and EsCrudPage's `schema` are exactly the same as in `@es-plus/vue3`. See [EsForm](/components/es-form), [EsTable](/components/es-table), and [EsCrudPage](/components/es-crud-page) under "Components" in the left navigation.
:::

## Differences from `@es-plus/vue3`

The config Schema is 100% compatible; only the underlying UI components and a few interaction details differ:

| Feature | vue3 (Element Plus) | adapter-antdv (Ant Design Vue) |
|------|--------------------|------------------------|
| Table component | `<el-table>` | `<a-table>` |
| Dialog component | `<el-dialog>` | `<a-modal>` |
| Virtual scrolling | `engine: 'virtual'` → `<el-table-v2>` | **Not supported**: a-table has no virtual scrolling; `virtual` / `engine:'virtual'` warn and fall back; use `engine: 'vxe'` for large datasets |
| Loading state | `v-loading` directive | `<a-spin>` wrapper |
| Confirm dialog | `ElMessageBox.confirm()` | `Modal.confirm()` |
| ColorPicker | `<ElColorPicker>` | `input[type=color]` (fallback; AntDV 4.x has no built-in ColorPicker) |
| Button semantic colors | `type: 'success' / 'warning' / 'info'` have built-in palettes | AntDV has no built-in palette → **degrades to `default`** and logs a one-time development warning; use `primary` / `danger` or a custom class instead |
| Form v-model | `modelValue` / `onUpdate:modelValue` | `value` / `onUpdate:value`, etc. (mapped internally) |
| `httpRequest` data rendering | **Controlled**: the table renders `props.dataSource`; request results are sent back via `update:dataSource`, and **you must bind `v-model:data-source`** for them to appear | **Uncontrolled fallback**: internal `tableData` renders the request result directly, so it appears even without `v-model:data-source` |

v-model field-name differences are mapped automatically by the adapter's internal composables — **the config layer does not need to care**; only when passing attrs through a custom `Slot` do you need to be aware of the difference.

:::warning Always bind `v-model:data-source` in `httpRequest` mode
The three-renderer contract deliberately keeps one difference: `@es-plus/vue3` uses a **controlled** data flow — `EsTable` renders only the `dataSource` passed from outside, and data fetched by `httpRequest`/`actionUrl` is sent back through the `update:dataSource` event, so it appears in the table **only if you bind `v-model:data-source` (or listen to `@update:data-source`)**; `@es-plus/adapter-antdv` and `@es-plus/vue2` additionally provide an **internal `tableData` fallback**, so they render the request result even without `v-model:data-source`.

To keep configs portable across all three renderers, **always bind `v-model:data-source` on an `EsTable` in `httpRequest`/`actionUrl` mode** (all remote-data examples in the docs do this). That way behavior is the same whichever renderer you switch to.
:::

## Icon resolution and on-demand registration (next version)

- The adapter's internal `icon` resolution (strings such as `icon: 'UserOutlined'` on table actions / buttons / column icons) no longer does a full `import * as Icons`: by default it synchronously registers the **73** AntDV icons the repository actually uses (`ICON_NAME_MAP` mapping values + those used by the official site / adapter examples), so the first screen only pays for those.
- **Valid AntDV icon names that are not pre-registered**: on first render, the full icon package is loaded asynchronously via dynamic `import('@ant-design/icons-vue')` (a separate chunk, cached and reused afterwards); **icons are never dropped**, but there is one extra request.
- **Unknown icon names**: still render as empty (`null` / `undefined`), same as the old behavior.
- To avoid the first async load, add custom icons to the synchronous registry (exported by `@es-plus/adapter-antdv`):

```ts
import ESPlus, { registerAntdIcons } from '@es-plus/adapter-antdv'
import { UserOutlined, SmileOutlined } from '@ant-design/icons-vue'

// Call before app.use(ESPlus); can be called multiple times
registerAntdIcons({ UserOutlined, SmileOutlined })
```

- **Release stance**: this optimization is already in the source and in the site build (es-pc first screen 638.5 → 479.5 KB gz, see [Benchmark](/guide/benchmark)); **npm 2.1.0 does not include** `registerAntdIcons` or the on-demand icon behavior yet — they will ship in the next version. Until you upgrade, keep using 2.1.0's existing behavior (no config-layer changes needed).

## FAQ

### DatePicker throws `isDayjs is not a function`, or the locale pack stops working?

`dayjs` is a peerDependency and must be installed by the host project, so that `ant-design-vue` and `@es-plus/adapter-antdv` use the same dayjs instance. This package marks `dayjs` as external when building; never let your bundler duplicate it into the output.

### Why is ColorPicker a native `<input type="color">`?

Early Ant Design Vue 4.x versions have no standalone ColorPicker component, so it falls back to a native color picker to keep the config Schema identical to vue3. If you need an advanced color picker, implement it via `formtype: 'Slot'` + a custom `render`.

### Can it be used together with `@es-plus/vue3`?

Not recommended. The two packages export components with the same names (`EsForm` / `EsTable`, etc.), so registering both globally conflicts. Pick one UI adapter per project; config JSON can be migrated seamlessly between the two.

### How do I migrate from `@es-plus/vue3` to `@es-plus/adapter-antdv`?

1. Swap dependencies: `npm uninstall @es-plus/vue3 element-plus @element-plus/icons-vue` → `npm install @es-plus/adapter-antdv ant-design-vue @ant-design/icons-vue dayjs`
2. Change the imports in `main.ts` (see "Register the plugin" above)
3. **No JSON config changes are needed** — `formItemList` / `columns` / `schema` stay exactly as they are
4. Check whether your custom `render` functions use Element Plus components directly (e.g. `ElTag`) and replace them with the corresponding AntDV components (e.g. `Tag`)

## JSON Schema support

This package ships JSON Schema files (under `node_modules/@es-plus/adapter-antdv/schemas/`) that provide autocomplete and validation for JSON config files in VS Code:

```json
{
  "$schema": "node_modules/@es-plus/adapter-antdv/schemas/form-item.schema.json",
  "prop": "name",
  "label": "姓名",
  "formtype": "Input"
}
```

For detailed IDE setup, see [IDE Schema Setup](/guide/schema-setup) in the left navigation.

## Next steps

- [EsForm advanced forms](/components/es-form) — 16 controls, linkage, async options
- [EsTable advanced tables](/components/es-table) — cross-page selection, remote data (use the vxe engine for large datasets)
- [EsCrudPage advanced CRUD](/components/es-crud-page) — schema-driven, one-stop CRUD
- [Permissions and i18n](/guide/permission-i18n) — `permissionValue` + `labelKey`
