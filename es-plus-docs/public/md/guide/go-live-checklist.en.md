---
title: 'Go-Live Checklist'
route: '/guide/go-live-checklist'
canonical: 'https://main.esplus-ai.com/guide/go-live-checklist/'
source: 'es-plus-docs/src/docs/go-live-checklist.en.md'
type: 'guide'
---
# Go-Live Checklist

> This checklist answers one question: **we've finished building our project with ES-Plus and are about to go live — did we miss any configuration?**
> Every item states what happens if you skip it, and how to check it yourself. Configure everything first, then go live.

The checklist has four parts: **must configure** (omitting it fails silently), **configure per scenario**, **deployment**, and **run once before go-live**.

---

## 1. Must configure (omitting these fails silently)

### 1. Global request instance `httpRequest`

ES-Plus forms, tables, and CRUD pages all issue requests (dropdown options, lists, details, submits). Without configuration, ES-Plus takes its built-in "no request" path — the page renders, but **data is always empty and submits are never actually sent**, and the console does not necessarily report an error.

```ts
import { configureEsPlus } from '@es-plus/core'

configureEsPlus({
  httpRequest: async ({ url, method, params, data }) => {
    const res = await myAxios({ url, method, params, data })
    return res.data // What to return and how it is unwrapped: see "Return value contract" below
  },
})
```

**Self-check**: open any page with a remote dropdown and confirm a request is actually sent (Network panel).

### 2. Return value contract and `configTableOut`

After the table receives the API response, it needs to know **where the list data is and where the total is**. By default it reads `listData` / `total`; if your backend uses different fields, map them explicitly with `configTableOut`:

```ts
const tableOptions = {
  configTableOut: {
    tableData: 'records', // **field name** of the list array (not a dot path)
    total: 'totalCount', // field name of the total count
  },
}
```

The lookup rule is "read the **flat field name** first; if that fails, **search recursively by field name**", so nested responses (`{ data: { records, totalCount } }`) still match — but **do not write a dot path** like `'data.records'`; it is treated as one complete field name.

`configTableOut` is **partially usable**: mapping only `tableData` works, and `total` still falls back to its default field. But **passing an empty object `{}` raises an error** (it is equivalent to "I mapped nothing", which is easy to mistake for "use defaults").

**Self-check**: is the total count on the pagination correct? (This directly reflects whether `total` was read correctly.)

### 3. Permission function

If you don't wire up permission checking for buttons/columns, `v-permission`-style checks degrade to "everything visible" — **no error is raised, but unauthorized entry points are exposed in the UI**.

```ts
configureEsPlus({
  checkPermission: (code) => userStore.permissions.includes(code),
})
```

**Self-check**: log in with a test account that lacks permission and confirm the buttons that should be hidden are really gone.

### 4. Language and locale

- Built-in copy (such as "No data" and "Please enter") follows `configureEsPlus({ locale })`;
- **Copy owned by the UI library** (pagination, date pickers) is controlled by that library and must be configured separately:
  - Vue 3 + Element Plus: ES-Plus's `EsForm` automatically `provide`s the language context; no extra configuration is usually needed;
  - Ant Design Vue: same as above; `EsForm` provides it;
  - **Vue 2 + Element UI: this library cannot inject it for you** (that library's locale is a global singleton).
    Configure `Vue.use(ElementUI, { locale: en })` yourself in your entry file, or align it through this library's
    `elementLocaleApply` hook.

**Self-check**: switch to English, page through a table, and confirm the pagination and empty-state copy are both English.

---

## 2. Configure per scenario

### 5. Large datasets: pagination strategy

Once data runs into the thousands of rows, the default "fetch everything and paginate on the client" becomes noticeably janky. Pick one of three approaches as needed:

| Scenario | Approach |
| --- | --- |
| Backend already paginates | Request the current page directly through `httpRequest` (default behavior) |
| Data arrives at once but is large | Turn on `localPagination` so the table slices it itself, avoiding rendering thousands of rows at once |
| 100,000+ rows and virtual scrolling is needed | Switch engines: `tableOptions.engine: 'vxe'` (supported on antdv / vue3); Vue 3 also has `engine: 'virtual'` |

**Self-check**: set `pageSize` to 100 and confirm scrolling is still smooth.

### 6. Dialog height and content

The dialog body height is computed from the viewport; if the body is very long, confirm `maxHeight` is what you expect, so you don't end up with a dialog taller than the screen and buttons you cannot click. The host's own `appendTo` target element must actually exist.

### 7. Cross-page selection

To accumulate selections across pages, you must configure `rowkey` (the row's unique key). Without it, selection degrades to a single page, **with no notice at all**. After deleting data, prefer calling `removeSelection(keys)` to remove exactly those rows, rather than `clearAllSelection()`, which clears the user's other selections too.

**Self-check**: select two rows on page 1 → go to page 2 and select one more row → `getSelectionRows()` should return 3 rows.

---

## 3. Deployment

### 8. SSR (server-side rendering)

| Capability | Available in SSR |
| --- | --- |
| **Declarative** components such as `EsForm` / `EsTable` / `EsCrudPage` | ✅ Renders; interaction works after hydration (still subject to the UI library's own SSR support) |
| **Imperative** APIs such as `useDialog()` | ❌ Client-only (needs `document`) |

> **antdv note**: Ant Design Vue 4's CSS-in-JS components can throw inside the upstream library in a Node environment without window/document. `@es-plus/adapter-antdv` guards its own window reads and has isolated tests, but verify full antdv SSR against the upstream version or keep those blocks client-side.

If an imperative API is called during SSR, it throws an error with a fix hint instead of a bare `ReferenceError`:

```
[@es-plus] `useDialog()` 只能在浏览器端调用：服务端渲染（SSR）时没有 document。
```

> The runtime message is currently emitted in Chinese; it says `useDialog()` can only be called in the browser because server-side rendering (SSR) has no `document`.

**Fix**: put `useDialog()` calls inside `onMounted()` or a user event.

### 9. Base path for static assets

If the site is deployed under a subpath (e.g. `https://example.com/admin/`), confirm the build tool's `base` setting is correct; otherwise dynamically imported on-demand chunks will 404.

---

## 4. Run once before go-live

Add a script in your repository that includes at least:

```bash
# 1. Config passes validation (it points out which key is missing and how to fix it)
npx -y @es-plus/cli validate ./src/crud-config.json   # the argument is a JSON config file

# 2. Type checking passes
npm run typecheck

# 3. Click through the key pages in a real browser (sort / selection / pagination / submit)
npm run test:e2e
```

Item 1 is especially worth putting in CI: ES-Plus config errors only surface at **runtime**, and `validate` turns them into readable error messages (including how-to-fix hints) before you commit.

---

## Still having problems?

- **The three renderers behave differently** → check [Compare & Moat](/guide/comparison) (the three-renderer discrepancy register), or tag your issue "three-renderer mismatch";
- **An AI-generated config won't run** → attach the generated JSON and reproduce with `validate`;
- **The docs don't match the implementation** → open an issue tagged "docs error" with a minimal reproduction.

When reporting, include: **package and version, render target (vue3/vue2/antdv), a minimal config JSON, and expected vs actual**. With those four, most issues can be pinpointed in one pass.
