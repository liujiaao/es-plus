---
title: 'Vue 2 Guide'
route: '/guide/vue2'
canonical: 'https://main.esplus-ai.com/guide/vue2/'
source: 'es-plus-docs/src/docs/vue2.en.md'
type: 'guide'
---
# Vue 2 Guide

ES-Plus ships a Vue 2 + Element UI render target that consumes the **same JSON config** as the Vue 3 build. Migrate your stack at your own pace — your `columns`, `formItemList`, and `options` are portable.

## When to Pick `@es-plus/vue2`

- Existing Vue 2 codebase with no near-term Vue 3 migration plan
- Mixed monorepo where some apps are still Vue 2
- You want to author CRUD pages once and run them on either renderer

If you're starting fresh, use [`@es-plus/vue3`](/guide/getting-started) — it gets new features first.

## Install

| Dep | Version |
|---|---|
| Vue | `^2.6.14 \|\| ^2.7.0` (1.1.0+ supports both) |
| Element UI | `^2.15.0` |
| `@vue/composition-api` | `^1.7.0` (peer dependency — required in the dependency tree, but do **not** call `Vue.use` yourself) |

```bash
# Vue 2.7+ (recommended)
npm install @es-plus/vue2 element-ui vue@^2.7 @vue/composition-api@^1.7.0

# Vue 2.6 — same peer is required (npm 7+ installs peers automatically)
npm install @es-plus/vue2 element-ui vue@^2.6 @vue/composition-api@^1.7.0
```

::: tip Auto-compat since 1.1.x
- **1.1.0**: at module load `vue-compat` reads `Vue.version` and routes Composition API calls to either Vue 2.7's native exports or the `@vue/composition-api` polyfill. On Vue 2.6 the polyfill is installed during module evaluation — before any top-level `ref()` in the package and before your `Vue.use(EsPlus)`.
- `@vue/composition-api` is **not inlined into the dist**: inlining would create a second module instance with its own registry, so on Vue 2.6 one copy would never be registered and `setup()` would throw `No vue dependency found`. It must be present as a peer, but you never call `Vue.use` on it.
:::

## Register

```javascript
import Vue from 'vue'
import ElementUI from 'element-ui'
import ESPlus from '@es-plus/vue2'
import 'element-ui/lib/theme-chalk/index.css'
import '@es-plus/vue2/dist/style.css'

Vue.use(ElementUI)
Vue.use(ESPlus)
// No Vue.use(VueCompositionAPI) needed — the polyfill is installed when this module is imported
```

::: warning Upgrading from before 1.1.0
If your old `main.js` had:

```javascript
import VueCompositionAPI from '@vue/composition-api'
Vue.use(VueCompositionAPI)
```

**Remove both lines when upgrading to 1.1.0+.** Keeping them on Vue 2.7 will trigger `setup()` to run twice.
:::

## Same Schema, Different Renderer

A page that worked in Vue 3:

```javascript
const formItems = [
  { prop: 'name', label: 'Name', formtype: 'Input', span: 12 },
  { prop: 'status', label: 'Status', formtype: 'Select', span: 12,
    dataOptions: [
      { label: 'Enabled', value: 1 },
      { label: 'Disabled', value: 0 }
    ] }
]

const columns = [
  { prop: 'name', label: 'Name' },
  { prop: 'age', label: 'Age' }
]
```

…runs unchanged on Vue 2. Same prop names, same option semantics, same `httpRequest` callback signature.

## What's Different

| Aspect | Vue 3 | Vue 2 |
|--------|-------|-------|
| Render target | Element Plus | Element UI |
| Component import | `import { EsForm } from '@es-plus/vue3'` | `import { EsForm } from '@es-plus/vue2'` |
| Style | `@es-plus/vue3/dist/style.css` | `@es-plus/vue2/dist/style.css` |
| Vue version | `vue@^3.2` | `vue@^2.7` |
| Slots | `<template #header>` | `<template slot="header">` |
| `v-model` on data-source | `v-model:data-source` | `:data-source` (one-way — the component never emits `update:dataSource`) |
| `useDialog` | Composition API | Available via `Vue.use(ESPlus)` injection |

The render target — Element Plus vs Element UI — is the only thing that changes inside the components. All ES-Plus configuration fields are identical.

## Caveats

- **Element UI prop differences**: a small number of native Element UI props differ from Element Plus (e.g. `el-table-column type="selection"` is the same, but `el-pagination` layout strings differ). ES-Plus normalizes the most common cases; for edge cases, pass through via `attrs`.
- **No Teleport in Vue 2.7**: `useDialog` falls back to `body` mounting via Vue 2 `$mount` instead of Vue 3 Teleport.
- **TypeScript**: types ship for both packages but Vue 2 templates aren't fully type-checked even with vue-tsc 2.x. Prefer `<script lang="ts" setup>` (supported in Vue 2.7) for type safety.

## Migrating Vue 2 → Vue 3

Because the schema is portable, the migration boils down to:

1. Swap `@es-plus/vue2` for `@es-plus/vue3`
2. Swap `element-ui` for `element-plus` + `@element-plus/icons-vue`
3. Update Vue itself
4. Adjust `.sync` modifiers to `v-model:` and slot syntax to `#name`

Your `columns`, `formItemList`, and `options` definitions transfer 1:1.

## Next Steps

- [Getting Started](/guide/getting-started) — same flow, Vue 3 examples
- [Migration](/guide/migration) — full migration from `es-plus-ui`
- [EsForm Docs](/components/es-form) — schema reference (renderer-agnostic)
- [EsTable Docs](/components/es-table) — schema reference (renderer-agnostic)

## Running generated output on Vue 2.6 (C mapping)

The `@es-plus/vue2` **runtime + hand-written Options API** work directly on Vue 2.6/2.7; **generator output** (full-page CRUD / fragments / composition pages) is Vue 2.7-shaped (fragments use `import { defineComponent, ref } from 'vue'` and default to `<script lang="ts">`), so on Vue 2.6 it needs a build-time mapping:

1. **Map `vue$` to `@es-plus/vue2/vue26` at build time** (the default export is the real Vue runtime; named exports `defineComponent/ref/reactive/computed/...` come from `@vue/composition-api`, and the polyfill is installed automatically on 2.6). The working configuration in es-eui (webpack 5 / vue-cli 5, `symlinks:false`):

   ```js
   // vue.config.js → configureWebpack.resolve.alias
   alias: {
     vue$: path.resolve(__dirname, '../packages/vue2/dist/vue26.js'), // published package can use '@es-plus/vue2/vue26'
     // Must pin: the shim internally imports 'vue/dist/vue.runtime.esm.js'; in the monorepo it would otherwise resolve to packages/vue2's vue@2.7 devDependency
     'vue/dist/vue.runtime.esm.js$': path.resolve(__dirname, 'node_modules/vue/dist/vue.runtime.esm.js'),
   }
   ```

   - Published installations can use `vue$: '@es-plus/vue2/vue26'`; in CJS do not call `require.resolve('@es-plus/vue2/vue26')` (it returns the `.cjs` file).
   - You do not need to call `Vue.use(VueCompositionAPI)` manually.
2. **Set `typescript:false` when generating** (the fragment `intent` field; or give the host a TS loader). On 2.6 without a TS pipeline, the default TS output fails first at build time; when converting to JS, do not simply strip `lang="ts"` — `ref<any>` turns into a comparison expression.
3. **Hand-written `useComposition`**: pass `isRef` (`import { isRef } from '@vue/composition-api'`) or pass a plain handle directly (`{ refresh() {} }`). composition-api refs are `Object.seal`ed RefImpls with no `__v_isRef` (`isRef()` is true), so the marker cannot be added.
4. **Vue 2.7**: no shim needed (native Composition API); TS still needs handling (`typescript:false` or a TS loader); generated pages still rely on the `components` registration fixed by P0.
5. **Restart the dev server after changing the `vue.config.js` alias**: `resolve.alias` is webpack startup configuration and HMR does not hot-update it. If the dev server started before the C mapping was wired in (or `packages/vue2/dist` was just rebuilt), HMR loads the new pages/navigation, but generated fragments still resolve `vue$` against the real Vue 2.6 → the route reports `defineComponent is not a function` and the page is blank (production builds are unaffected). Restart `npm run serve` (clear `node_modules/.cache` if needed), then reopen the page.

Live running examples: **es-eui `/demos/composition`** (stays on Vue 2.6.14 + Element UI 2.15.14 + `@vue/composition-api` 1.7.2; `withMapping` evidence in `docs/demos/composition/es-eui-with-mapping.json`, e2e `__tests__/e2e-runtime/tests/subsites.spec.ts` 5 passed); the Vue 2.7 real-mount e2e is `__tests__/e2e-runtime/tests/vue2-order-ops.spec.ts` (6 passed). Without the mapping, es-eui as-is is still `not-runnable-as-is`; P0 fixed the missing `components` on the @4 Page, `generate_composition` target inheritance, and `useComposition.isRef`. For the full review, see `ES-PLUS-VUE2-COMPOSITION-REVIEW.md` at the repository root.
