---
title: 'Installation'
route: '/guide/installation'
canonical: 'https://main.esplus-ai.com/guide/installation/'
source: 'es-plus-docs/src/docs/installation.en.md'
type: 'guide'
---
# Installation

:::warning Release state (2026-12-28)
Master is unpublished. This document tracks the `master` branch; the 2.2.0 release is being prepared (`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` 2.2.0, `@es-plus/core` 1.7.0, `@es-plus/vue3` 1.11.0, `@es-plus/vue2` 1.8.0, `@es-plus/adapter-antdv` 1.8.0; `create-es-plus` stays 0.2.0) and is not yet published to npm. npm latest is still the 2.1.1 batch (`@es-plus/adapter-antdv` 1.7.0 / `@es-plus/vue2` 1.7.1 / `@es-plus/vue3` 1.10.1, with the other packages on the 2.1.0 series). The 2.2.0 preparation adds the CLI `es-plus verify` compile-evidence chain, the `es-plus.spec@1` / `es-plus.design@1` contracts, capability-ledger docs, and public type/SSR parity; the MCP tool surface stays 23 tools / 17 front-door. For release notes see `RELEASE-NOTES-2.2.0.md` and `RELEASE.md`.
:::

ES-Plus is published on npm as multiple packages. Pick the render target that matches your Vue version:

| Package | Use | Install command |
|---|---|---|
| **`@es-plus/vue3`** | Vue 3 + Element Plus | `npm install @es-plus/vue3 element-plus` |
| **`@es-plus/vue2`** | Vue 2 + Element UI | `npm install @es-plus/vue2 element-ui` |
| `@es-plus/core` | Framework-agnostic core (installed automatically) | — |
| `@es-plus/cli` | CLI tool (optional) | `npm install -D @es-plus/cli` |
| `@es-plus/mcp-server` | AI MCP integration (optional) | See [MCP Server](/guide/mcp-server) |

:::tip v1.4.0 package rename
The old package `es-plus-ui` has been renamed **`@es-plus/vue3`**. `es-plus-ui@1.4.0` still works as a stub (re-exporting `@es-plus/vue3`) but is `npm deprecate`-flagged. New projects should install `@es-plus/vue3` directly; existing projects should follow the [Migration Guide](/guide/migration).
:::

## Vue 3 — `@es-plus/vue3`

### Requirements

| Dependency | Version |
|---|---|
| Vue | ^3.2.0 |
| Element Plus | ^2.2.0 |

ES-Plus is built on Element Plus, so **Element Plus must be installed first**.

### Package manager install

**npm**

```bash
npm install @es-plus/vue3 element-plus @element-plus/icons-vue
```

**yarn**

```bash
yarn add @es-plus/vue3 element-plus @element-plus/icons-vue
```

**pnpm**

```bash
pnpm add @es-plus/vue3 element-plus @element-plus/icons-vue
```

### Full import

Register all components at once in your entry file (recommended):

```typescript
// main.ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import ESPlus from '@es-plus/vue3'
import '@es-plus/vue3/dist/style.css'
import 'element-plus/dist/index.css'
import App from './App.vue'

const app = createApp(App)
app.use(ElementPlus)
app.use(ESPlus)
app.mount('#app')
```

After registration you can use `<es-form>`, `<es-table>`, and other components directly in templates, along with the `useDialog` hook.

### On-demand import

If you only need some components, import them individually:

```typescript
import { EsForm, EsTable } from '@es-plus/vue3'
import { useDialog } from '@es-plus/vue3'

app.component('EsForm', EsForm)
app.component('EsTable', EsTable)
```

Or import them directly inside a component:

```vue
<script setup>
import { EsForm } from '@es-plus/vue3'
</script>
```

:::warning Element Plus base components are still required
With on-demand import you must still ensure Element Plus is registered globally or that its base components (such as ElInput and ElSelect) are imported on demand — ES-Plus depends on them internally.
:::

### Vite configuration

If you use subpath imports (e.g. `import EsForm from '@es-plus/vue3/components/es-form'`), you need to configure an alias in `vite.config.ts`:

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { EsPlusResolver } from '@es-plus/vue3/resolver'

export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      resolvers: [ElementPlusResolver()]
    }),
    Components({
      resolvers: [
        ElementPlusResolver(),
        EsPlusResolver()  // auto-injects styles for the EP components es-plus depends on
      ]
    })
  ]
})
```

Once configured, when `<es-table>` or `<es-form>` is used in a template, the build tool injects:
- `@es-plus/vue3/dist/style.css` (ES-Plus's own styles)
- on-demand styles for every Element Plus component that es-plus depends on internally

:::tip No duplicate imports
If you also configure `ElementPlusResolver()`, the build tool deduplicates styles for the same components automatically, so they are not bundled twice.
:::

### EsPlusResolver options

```typescript
EsPlusResolver({
  // If you already import Element Plus styles in full, you can turn off EP style injection
  importElementStyles: false,

  // Use SASS source files (for custom Element Plus themes)
  importStyle: 'sass'  // default: 'css'
})
```

| Option | Type | Default | Description |
|------|------|--------|------|
| `importElementStyles` | `boolean` | `true` | Whether to inject styles for the EP components es-plus depends on |
| `importStyle` | `'css' \| 'sass'` | `'css'` | Compiled CSS files / SASS source files |

### Common setups

| Your project setup | What you need to do |
|---|---|
| Full import: `import 'element-plus/dist/index.css'` | Only `import '@es-plus/vue3/dist/style.css'`; no resolver needed |
| `ElementPlusResolver()` on-demand import | You must add `EsPlusResolver()` |
| `ElementPlusResolver()` + custom theme | Add `EsPlusResolver({ importStyle: 'sass' })` |

:::warning What happens without EsPlusResolver
If you only configure `ElementPlusResolver()` and not `EsPlusResolver()`:
- es-plus components still work (JS logic is unaffected)
- but internal Element Plus components have **no styles** (tables lose borders, forms lose layout, dialogs lose their overlay, etc.)
:::

## Vite base configuration

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@es-plus/vue3/components': '@es-plus/vue3/es/components'
    }
  }
})
```

### JSX support (advanced)

If you need the JSX `render` capability of `useDialog` (e.g. multi-step dialogs or dynamic form dialogs), your project needs a JSX plugin:

```bash
npm install -D @vitejs/plugin-vue-jsx
```

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'

export default defineConfig({
  plugins: [vue(), vueJsx()]
})
```

:::tip Only needed for JSX rendering
If you only use template syntax (`<es-form>`, `<es-table>`, etc.), you do not need this plugin. JSX is required only for functional rendering scenarios such as `useDialog`'s `render` / `renderFooter`.
:::

## Vue 2 — `@es-plus/vue2`

If your project is still on Vue 2 + Element UI, use `@es-plus/vue2`. For full usage, see the [Vue 2 Guide](/guide/vue2).

### Requirements

| Dependency | Version |
|---|---|
| Vue | `^2.6.14 \|\| ^2.7.0` |
| Element UI | `^2.15.0` |
| `@vue/composition-api` | `^1.7.0` (peer dependency, required; do **not** manually `Vue.use` it in `main.js`) |

### Package manager install

```bash
# Vue 2.7+ (recommended)
npm install @es-plus/vue2 element-ui vue@^2.7 @vue/composition-api@^1.7.0

# Vue 2.6 — the same peer is required (npm 7+ installs peers automatically)
npm install @es-plus/vue2 element-ui vue@^2.6 @vue/composition-api@^1.7.0
```

::: tip Auto-compat since 1.1.x
- **1.1.0+**: at module load, `vue-compat` reads `Vue.version` and automatically selects the Composition API source (native on Vue 2.7, the polyfill on Vue 2.6)
- `@vue/composition-api` is a **peer dependency and is not inlined into the dist**: inlining would create two module instances, so the registry would not be shared on Vue 2.6 and `setup()` would throw `No vue dependency found`. It must be present in the dependency tree, but you do **not** need to call `Vue.use` manually

**Your `main.js` does not need `Vue.use(VueCompositionAPI)`** — on Vue 2.6 the polyfill is already installed during module evaluation of `import '@es-plus/vue2'`, before any component is created.
:::

> **Vue 2.6 generated output**: the generator emits Vue 2 code that is Vue 2.7-shaped, with TS by default for fragments; to run full-page CRUD / fragments / composition pages on a Vue 2.6 project, map `vue$` to `@es-plus/vue2/vue26` at build time and set `typescript:false` (option C). See the [Vue 2 Guide](/guide/vue2) section "Running generated output on Vue 2.6 (C mapping)" and the es-eui `/demos/composition` verification; Vue 2.7 is native (TS still needs handling).

### Register the plugin

```javascript
// main.js — works on both Vue 2.6 and 2.7
import Vue from 'vue'
import ElementUI from 'element-ui'
import 'element-ui/lib/theme-chalk/index.css'
import EsPlus from '@es-plus/vue2'
import '@es-plus/vue2/dist/style.css'

Vue.use(ElementUI)
Vue.use(EsPlus)
// No Vue.use(VueCompositionAPI) needed — the polyfill is installed automatically on import (Vue 2.6)
```

::: warning Upgrading from before 1.1.0
If your old `main.js` had `Vue.use(VueCompositionAPI)`, **remove it after upgrading to 1.1.0+**. Keeping it triggers the double-run `setup()` warning on Vue 2.7. See the [Vue 2 Guide](/guide/vue2#install).
:::

:::tip Identical configuration
Vue 2 and Vue 3 share the same `columns` / `formItemList` / `options` JSON configuration. The same business configuration renders identically in both projects, and type definitions can be shared through `@es-plus/core/types`.
:::

## Browser compatibility

| Browser | Minimum version |
|---|---|
| Chrome | >= 80 |
| Firefox | >= 78 |
| Safari | >= 13 |
| Edge | >= 80 |

## Next steps

- [Usage](/guide/usage) — global configuration and component usage
- [Vue 2 Guide](/guide/vue2) — Vue 2 render target differences, limits, and examples
- [Migration Guide](/guide/migration) — migrate from `es-plus-ui` to `@es-plus/vue3`
- [Getting Started](/guide/getting-started) — try ES-Plus quickly
