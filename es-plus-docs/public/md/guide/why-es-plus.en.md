---
title: 'Why ES-Plus'
route: '/guide/why-es-plus'
canonical: 'https://main.esplus-ai.com/guide/why-es-plus/'
source: 'es-plus-docs/src/docs/why-es-plus.en.md'
type: 'guide'
---
# Why ES-Plus — A Config Layer for Admin CRUD, Free Composition, and Verifiable AI Delivery

> The short version: **ES-Plus turns the most repetitive admin-panel chain — query, table, dialog, actions — into one JSON Schema. 115 lines of markup and event glue collapse to 27 lines of config (−76.5%). Free composition (`composition@4` + `useComposition`) covers multi-block pages that a fixed CRUD schema cannot express. AI writes config/intent only; a deterministic generator produces pages that can be reviewed, patched, and verified. The same config / same `pageSchema` runs on Vue 3 + Element Plus, Vue 3 + Ant Design Vue, and Vue 2 + Element UI — wrappers, events, and capabilities adapt per renderer, while visuals stay with the UI library.**
>
> **Release state (2026-12-28)**: **master unpublished**. This document tracks `master`; 2.2.0 is being prepared (`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` 2.2.0, `@es-plus/core` 1.7.0, `@es-plus/vue3` 1.11.0, `@es-plus/vue2` 1.8.0, `@es-plus/adapter-antdv` 1.8.0; `create-es-plus` stays 0.2.0) and is not yet published to npm. npm latest is still the 2.1.1 batch (`@es-plus/adapter-antdv` 1.7.0 / `@es-plus/vue2` 1.7.1 / `@es-plus/vue3` 1.10.1, with the other packages on the 2.1.0 series). This preparation adds the CLI `es-plus verify` compile-evidence chain (`es-plus.evidence@1`), `es-plus.spec@1` / `es-plus.design@1` first-mile contracts, the capability ledger on the site, public type hardening, and three-end SSR/loading parity; the tool surface stays at 23 tools / 17 front-door. See [§7.7 Release State](#7-7-release-state-released-on-2026-12-21) (still the 2.1.1 published record) and [Installation](/guide/installation).

---

## Contents

1. [The Real Cost of Admin Development](#1-the-real-cost-of-admin-development)
2. [The Hidden Tax of Complex Interactions](#2-the-hidden-tax-of-complex-interactions)
3. [New Pain in the AI Coding Era](#3-new-pain-in-the-ai-coding-era)
4. [How ES-Plus Solves It: Two Tracks, One Foundation, Verifiable Delivery](#4-how-es-plus-solves-it-two-tracks-one-foundation-verifiable-delivery)
5. [Core Capabilities: Full-Page CRUD and Free Composition](#5-core-capabilities-full-page-crud-and-free-composition)
6. [Compared to Other Tools](#6-compared-to-other-tools)
7. [Verifiable AI Delivery: Tool Surface, Contracts, Eval, Release State](#7-verifiable-ai-delivery-tool-surface-contracts-eval-release-state)
8. [ROI: A Hypothesis, Not a Measurement](#8-roi-a-hypothesis-not-a-measurement)
9. [When to Pick ES-Plus, When to Skip It](#9-when-to-pick-es-plus-when-to-skip-it)
10. [Get Started in 3 Steps](#10-get-started-in-3-steps)

---

## 1. The Real Cost of Admin Development

Ask any frontend engineer at a SaaS company, internal-tools team, or data platform what they shipped last week, and most will describe the same page:

- **Top-left**: a row of query fields — name, status, date range, department, and so on.
- **Center**: a paginated table with a fixed actions column (edit, delete, details).
- **Bottom-right / modal**: an edit dialog containing another form plus cancel/confirm.
- **Top-right**: export / bulk actions / create.

That is the **admin CRUD loop**: query → list → dialog → submit. Most admin pages look exactly like this. The pain is that it is **repetitive but not mechanical** — every page has different fields, APIs, state machines, validation, and button permissions. **Copy-paste means changing dozens of places every time.**

### 1.1 How One Real Page Bloats

Take a "User Management" page — **4 query fields + a 4-column table with an actions column + pagination** — the kind nearly every admin app has:

| Module | Vanilla Element Plus | Measured |
|------|----------------------|------|
| Template | `<el-form>` + 4 × `<el-form-item>` + controls + query/reset buttons; `<el-table>` + 4 × `<el-table-column>` (incl. a status-tag scope slot) + an actions column + `<el-pagination>` | **61 lines** |
| Event handlers & fetching | `fetchDeptOptions` / `fetchData` / `handleQuery` / `handleReset` / `handlePageChange` / `handleSizeChange` / `handleEdit` / `handleDelete` | **54 lines** |
| Everything else (imports / state / constants) | — | **36 lines** |
| **Total** | | **151 lines** |

**The ES-Plus version of the same page is 90 lines** (template 18 + events 9 + other 63): query / reset / pagination / fetching need **zero event handlers** — `triggerEvent: true` wires the whole loop.

The bigger point: those **115 lines of markup and event glue** (61 + 54) are exactly what looks identical on every CRUD page, with only the field names changed — as config they shrink to **27 lines** (−76.5%). On a project with 20 CRUD pages, that is **1760 lines that could disappear**.

> Every figure above is measured by `npm run one-config:gen` from `docs/brand/one-config/{native,esplus}.vue`, and locked by `npm run check:site-claims`. Both samples implement the same page with the same scope — no ellipses, no stubs. Metric: template lines + `handle*`/`fetch*` event & fetch functions. Whole file incl. blank lines: 151 → 90 (−40.4%). Report both metrics; quoting −76.5% alone would be misleading.

### 1.2 The Hidden Cost of That Dead Code

The following is a **rough estimate (assumptions, not measured hours)**: 1 minute per changed line, 0.5 minute per reviewed line, 30 minutes of testing per page.

- **Write**: 1760 lines × 1 min/line ≈ 29 hours
- **Review**: 1760 lines × 0.5 min/line ≈ 15 hours
- **Test**: 20 pages × 30 min ≈ 10 hours

The uncountable part — **what actually hurts** — is cross-cutting change:

- Product wants 50/100 added to the page-size selector → 20 pages.
- Backend renames `data` to `records` → 20 pages.
- UX wants loading state on every query button → 20 pages.
- Compliance requires a confirm dialog on every delete → 20 pages.
- i18n phase 1 ships → 20 pages.
- Permissions tighten from page-level to button-level → **you rewrite everything**.

Every such "horizontal" requirement costs overtime. **That is the real cost of admin work** — not writing new code slowly, but changing old code.

### 1.3 Template Code vs. Config: From "Writing Code" to "Writing Rules"

```vue
<!-- Traditional: 5–8 lines of template per field -->
<el-form-item label="Name" prop="name">
  <el-input v-model="form.name" placeholder="Enter name" clearable />
</el-form-item>
<el-form-item label="Status" prop="status">
  <el-select v-model="form.status" placeholder="Select" clearable>
    <el-option label="Enabled" :value="1" />
    <el-option label="Disabled" :value="0" />
  </el-select>
</el-form-item>
```

```typescript
// ES-Plus: one line per field, fully typed
const formItems = [
  { prop: 'name', label: 'Name', formtype: 'Input', span: 6, attrs: { clearable: true } },
  { prop: 'status', label: 'Status', formtype: 'Select', span: 6,
    dataOptions: [{ label: 'Enabled', value: 1 }, { label: 'Disabled', value: 0 }] },
]
```

The win isn't "fewer lines." The win is that **this config is data**: serializable, versionable, servable from a backend, generatable by AI, validatable in CI. A template is a structured string; config is a structured object. **Structured objects can be processed by tools; strings can only be processed by humans.** Everything else is built on that.

---

## 2. The Hidden Tax of Complex Interactions

The real complexity of a CRUD page is never "render a form and a table." It is the **linkage between them** and the **cross-cutting concerns** most component libraries ignore.

### 2.1 Form–Table Linkage: Hand-Wired vs. Automatic

| Behavior | Traditional | ES-Plus |
|------|---------|---------|
| Click Query | Write `handleQuery` → read form → build params → call API → setLoading → setData → setTotal | `triggerEvent: true` |
| Click Reset | Write `handleReset` → `formRef.resetFields()` → call query again | `triggerEvent: true` + `key: 'rest'` |
| Change page / pageSize | Write `handleCurrentChange` / `handleSizeChange` → grab current form values (**gotcha: you need the latest values**) → call API | **Zero code** — pagination automatically requests with current form values |
| Keep selection across pages | Maintain a `selectedMap`, diff/merge on every page change, write back to the table selection | `cachePageSelection: true` |

ES-Plus uses `provide / inject`: **dropping an EsForm into the default slot of an EsTable automatically wires them together** (see `TABLE_CONTEXT_INJECT_KEY` in [es-form.vue](https://github.com/liujiaao/es-plus/blob/master/packages/vue3/src/components/es-form/src/es-form.vue)). `triggerEvent: true` calls the table's `httpRequest` directly. **In this sample, the data loop needs zero glue code.**

### 2.2 Cross-Page Selection: Wildly Underrated

"Bulk-approve 50 tickets spread across 3 pages" shows up in approval, ticketing, and reconciliation apps. Vanilla `<el-table>` loses selection on page change; the common workaround is hand-rolling a `Map<rowKey, row>`.

ES-Plus turns this into one line of config:

```typescript
options: {
  rowkey: 'id',
  cachePageSelection: true,  // keep selection across pages; footer toolbar shows count
}
```

The implementation lives in [table-selection.ts](https://github.com/liujiaao/es-plus/blob/master/packages/core/src/table-selection.ts): the same selection-state algorithm (`applySelectionChange` / `restoreSelectionForPage`) is shared by the Vue 3, Vue 2, and Ant Design Vue tables. **One implementation and one behavior contract, not three re-implementations.**

### 2.3 Auto-Sizing Table Height: `100vh - 360px` Is Technical Debt

| Approach | Problem |
|------|------|
| `height: calc(100vh - 360px)` | Breaks when header/toolbar height changes; misses breakpoints |
| Compute `offsetHeight` in `mounted` | Stops working on route change or parent resize |
| `<el-table :max-height>` | That's a cap, not a fill; overflow looks broken with lots of data |

ES-Plus ships a `ResizeObserver` (`useTableResize`) that watches the parent and recomputes automatically (see [es-table/component.vue](https://github.com/liujiaao/es-plus/blob/master/packages/vue3/src/components/es-table/src/component.vue)). **Drag the browser, collapse the sidebar, switch routes — the table follows.**

### 2.4 Any Backend: `configTableOut` as an Adapter Layer

- Backend A: `{ code: 0, data: { list: [...], total: 100 } }`
- Backend B: `{ result: { items: [...], count: 100, pageNum: 1, pageSize: 10 } }`
- Backend C: `{ records: [...], pagingInfo: { totalCount: 100 } }`

**ES-Plus makes field mapping a first-class part of table config**:

```typescript
options: {
  configTableOut: {
    total: 'count',           // use backend's `count` as total
    tableData: 'items',       // use backend's `items` as the row data
    pageSize: 'pageSize',
    current: 'pageIndex',
  }
}
```

At runtime the table reads the top-level key first and falls back to a key-name deep lookup (`mapConfigTableOut`). The generator's schema description is deliberately conservative and promises flat keys only — **prefer flat keys**; don't rely on the implicit fallback as a contract. In practice, **no adapter layer is needed to integrate with legacy systems**: four lines of mapping per table.

### 2.5 Permissions: Declarative vs. Imperative

Most admin apps scatter `v-if="hasPermission('user:delete')"` across templates. Renaming a permission key becomes a project-wide search-and-replace, and one miss is an incident.

ES-Plus funnels permissions through a global config plus a button attribute:

```typescript
// main.ts — register once
app.use(ESPlus, { permission: (v) => userPermissions.includes(v) })

// any button — declare the permission, the component handles the check
{ name: 'Delete', type: 'danger', permissionValue: 'user:delete', click: del }
```

Because config is data, you can batch-rename keys, validate them in CI, or let the backend serve permission data.

> **Boundary**: permissions here are UI fail-closed (without a `permission` function, buttons/rows/columns are hidden). It is a UI constraint, **not a backend security boundary**; auth, data-level permissions, and cross-request transactions remain the host's responsibility.

### 2.6 i18n: `labelKey` + Injected Function

ES-Plus does not bind to any i18n library. Pass a `t` function at install time and add `labelKey` in config:

```typescript
app.use(ESPlus, { t: (key) => i18n.global.t(key) })

const formItems = [
  { prop: 'name', label: 'Name', labelKey: 'form.user.name', formtype: 'Input' }
]
// labelKey + t → use translation; otherwise fall back to label
```

Works with `vue-i18n`, `@intlify/core`, or an in-house solution. **Shipping i18n phase 1 doesn't require rewriting every `label` as `$t(...)`** — add `labelKey` and keep moving.

---

## 3. New Pain in the AI Coding Era

Since 2024, tools like Claude Code, Cursor, Continue, and Cline have changed how teams write code. Anyone who has used them knows: **getting an AI to write a CRUD page** is much harder than getting it to write an algorithm.

Algorithms are closed and verifiable — write it, run tests, know whether it works. Component libraries are open and full of implicit conventions — code that **looks** right can be full of landmines.

### 3.1 Four Classic Failure Modes

#### 1. API version soup

```vue
<!-- AI has seen Element 1.x, 2.x, 3.x, early Plus, current Plus, Element UI (Vue 2), all mixed together -->
<el-table :data="data" border>
  <el-table-column type="selection" :selectable="row => row.status === 1" />  <!-- v3 API -->
  <el-table-column prop="name" label="Name" align="center" />
  <el-table-column slot-scope="scope">  <!-- Vue 2 syntax -->
    <el-button @click="$emit('on-click', scope.row)" />  <!-- Element 1.x style -->
  </el-table-column>
</el-table>
```

It looks serious. **It won't run.**

#### 2. Response-shape assumptions

```typescript
const tableData = ref([])
const total = ref(0)

async function loadData() {
  const res = await fetch('/api/users')
  tableData.value = res.data  // ❌ not an array; actual shape is { code: 0, data: { list, total } }
}
```

The AI doesn't know your backend's envelope, so it guesses the most common one — and guesses wrong often enough to matter.

#### 3. Hard-coded linkage patterns

```typescript
// AI doesn't know about provide/inject, so it reaches for an event bus
function handleQuery() {
  emitter.emit('user-list:query', form.value)
}
// then emitter.on(...) in EsTable's mounted
// → double handlers on hot reload, leaks, no clear unsubscribe point
```

AI defaults to the patterns it has seen most (event buses, stores, prop drilling), **not the pattern the component library was designed around**.

#### 4. Looks right, fails to compile

```vue
<script setup>
import { useDialog } from '@es-plus/vue3'
// ...
dialog({ render: (h) => <EsForm .../> })  // ❌ JSX support not enabled
</script>
```

Logic is fine; the SFC is missing `lang="jsx"` and Vite fails. The model has no runtime feedback, so it can't see this class of error.

### 3.2 Root Cause: AI Doesn't Know Your Component Library

The model usually sees only the existing project code, package names, and your prompt. **It doesn't see the schema, which props are legal, which combinations fail to compile, your backend envelope, or which Vue version you're on.**

Three common workarounds, none sufficient:

1. **Paste API docs into a huge prompt** — expensive and context-hungry.
2. **Hand-maintain `.cursorrules` / `CLAUDE.md`** — drifts from the code.
3. **Let the model guess** — failure rate is unpredictable.

### 3.3 The Answer: Give AI the Schema Over a Protocol, Then Put the Output in a Deterministic Loop

MCP solves the "AI can see the schema" half: **the library tells the model what it has** instead of the model memorizing it.

But having MCP only solves discoverability. The hard half is: **is the output reviewable, patchable, verifiable, and reproducible?** ES-Plus treats both halves as engineering contracts (see [§4.4](#4-4-ai-native-protocol-level-standardization) and [§7](#7-verifiable-ai-delivery-tool-surface-contracts-eval-release-state)).

---

## 4. How ES-Plus Solves It: Two Tracks, One Foundation, Verifiable Delivery

### 4.1 Two Tracks

```
                 ┌─ Track A: Full-Page CRUD ────────────────────────────────────┐
Intent / NL ────►│ StructuredCrudConfig / surfaces intent                       │
                 │   ─► generate_scene({ scene: 'crud', intent }) /             │
                 │      generate_crud_from_config                              │
                 │   ─► Page.vue + CrudPageSchema + CrudPageIR + artifact@3     │
                 │ or hand-write EsCrudPage / use the Playground                │
                 └──────────────────────────────────────────────────────────────┘
                 ┌─ Track B: Free Composition ──────────────────────────────────┐
                 │ fragments (form / table / dialog) + component / slot         │
                 │   + layout (stack / grid / tabs) + wires / guard             │
                 │   ─► generate_composition (composition@4) → Page.vue         │
                 │ or hand-written template + useComposition runtime            │
                 └──────────────────────────────────────────────────────────────┘
Shared foundation: fragments / components / three renderers · artifact@3 · patch@1 ·
                   host-protocol@1 · verify_artifact · handoff@1 (CRUD only) ·
                   23 MCP tools · eval / guards / single-source docs
```

**The tracks share a foundation but do not impersonate each other**: full-page CRUD is built on `CrudPageSchema` / `CrudPageIR`; free composition is built on `compositionPlan` / `useComposition`. They share renderers, components, artifact envelopes, verification tools, eval, and docs. The site's `/two-routes` page has the decision table.

### 4.2 Config-Driven Means Turning Pages into Data

ES-Plus is not "another component library"; it is a **declarative layer**. Its outputs are plain data: `FormItemOption[]`, `TableColumn[]`, `DialogOptions`.

| Because a page is data | You can |
|---------------------|---------|
| Version it | `git diff users.config.ts` shows field changes |
| Serve it from a backend | Change fields without a frontend deploy |
| Generate it with AI | MCP tools emit valid config ([§7](#7-verifiable-ai-delivery-tool-surface-contracts-eval-release-state)) |
| Validate it in CI | `validate_config` catches mistakes before merge |
| Reuse it across reactors | The same `columns` / `formItemList` map to all three renderers; **the UI stack itself still adapts per renderer** |

### 4.3 Three Renderers: Same Config Runs, Adapters Differ, Visuals Follow the UI Library

What is **not** true: "the three ends differ by one import," "all three render identical UI," or "the generated code is byte-identical across ends."

What **is** true:

- **Same config / same `pageSchema`** runs on Vue 3 + Element Plus, Vue 3 + Ant Design Vue, and Vue 2 + Element UI.
- **Behavior and structural contracts match**: schema, component APIs, validation, linkage, permissions/i18n semantics, guarded by shared contract types and tests.
- **Wrappers, events, and components adapt per renderer**, and the emitted code differs in practice (tri-render medians: AntDV ~17 lines, Vue2 ~78 lines).
- **Capabilities have hard differences**: `virtual` is Vue 3 only; `editConfig` (inline editing) is vxe only; AntDV and Vue2 have no virtual scrolling; rich table features (tree, expand, merge, export) mostly go through `engine: 'vxe'`.
- **Visuals follow the component library**: Element Plus, Ant Design Vue, and Element UI have different design languages; no pixel-level alignment is promised.

Vue 2 has a specific boundary (see [§5.5](#5-5-free-composition-composition-4-usecomposition) and the [Vue 2 guide](/guide/vue2)): **`@es-plus/vue2` runtime and hand-written Options API work on Vue 2.6/2.7**; **generator output (full-page CRUD / fragments / composition) is Vue 2.7-shaped** (`defineComponent`/`ref` from `'vue'`; fragments default to `<script lang="ts">`): native on Vue 2.7 (set `typescript:false` or a TS loader); on Vue 2.6 map `vue$` → `@es-plus/vue2/vue26` plus `typescript:false` (option C, verified at es-eui `/demos/composition`); as-is it does not run without the mapping. The @4 `Page.vue` missing `components` is fixed (P0); hand-written `useComposition` on 2.6 needs `isRef` or a plain handle. See `ES-PLUS-VUE2-COMPOSITION-REVIEW.md`.

### 4.4 AI-Native: Protocol-Level Standardization

> **Architecture clarification (important)**: the ES-Plus MCP Server **does not call an LLM**. It is a *tool and contract provider*: it exposes schemas, conventions, and few-shot examples to a **host LLM (Claude Code, Cursor, etc.)**, which does the semantic reasoning (natural language → structured config/intent). ES-Plus then **deterministically compiles** that result into runnable code and provides validation, patching, fingerprints, and verification. "AI-native" here means **AI reasoning + protocol constraints + deterministic compilation + verifiable delivery**, not "the library writes code by itself."

Four layers are in place:

1. **MCP surface**: 23 tools, 10 resource families, 3 prompts; with `ESPLUS_MCP_PROFILE=front-door`, 17 tools (6 compat/fragment/legacy entries hidden). The published `@es-plus/mcp-server` 2.1.0 also has 23 tools / 17 front-door — see [§7.7](#7-7-release-state-released-on-2026-12-21).
2. **Deterministic compilation**: configs are constrained by zod and generators; AI output is validated before codegen; artifacts carry `artifact@3` fingerprints (SHA-256, `regionHashes`, generator contracts).
3. **Review, patch, verify**: `read_page` recovers provenance; `patch@1` (`$id`, `stale-base`, `fieldDiff`) returns reviewable diffs; `host-protocol@1` and judge-only `verify_artifact`; full-page CRUD supports handoff@1 / claim / eject (**composition pages have no handoff base** — see [§5.6](#5-6-contracts-artifact-3-patch-1-host-protocol-1-verify-and-handoff-1)).
4. **Reproducible eval and CI**: four eval metrics on a fixed corpus with a baseline; a 6-combination e2e matrix proves generated code compiles; browser e2e exercises both tracks. **These prove coverage-bound compile/behavior, not "any natural language works" or "business correctness."**

---

## 5. Core Capabilities: Full-Page CRUD and Free Composition

### 5.1 EsForm — 16 formtypes × static/remote options × conditional visibility

```typescript
const formItems = [
  { prop: 'name', label: 'Name', formtype: 'Input', span: 6 },
  { prop: 'status', label: 'Status', formtype: 'Select', span: 6,
    dataOptions: [{ label: 'Enabled', value: 1 }, { label: 'Disabled', value: 0 }] },
  { prop: 'date', label: 'Date', formtype: 'DatePicker', span: 8,
    attrs: { type: 'daterange', valueFormat: 'YYYY-MM-DD' } },
  { prop: 'category', label: 'Category', formtype: 'Select', span: 6,
    apiParams: { url: '/api/categories' },
    callOptionListFormat: (data) => data.map(i => ({ label: i.name, value: i.id })) },
  { prop: 'remark', label: 'Note', formtype: 'Input', span: 12,
    attrs: { type: 'textarea' },
    isHidden: (model) => model.status !== 1 },
  { prop: 'custom', label: 'Custom', span: 12,
    render: (h, model) => h(MyComponent, { value: model.custom }) },
]
```

The **16 formtypes** are `Input`, `InputNumber`, `Select`, `DatePicker`, `TimePicker`, `Slider`, `ColorPicker`, `Transfer`, `Cascader`, `TreeSelect`, `Autocomplete`, `Radio`, `Checkbox`, `Switch`, `Rate`, and `Upload` (`formtype` accepts only these 16; custom controls omit `formtype` and use the `render` escape hatch).

`render` is the key pressure valve: both form items and table columns accept `render`. **Form items** use `render: (h, model, { row, index }) => VNode` (`model` is the current form model); **table columns** use `render: (h, { row }) => VNode`. **`render` is not a formtype** — omit `formtype` and supply `render`; putting `formtype: 'render'` is not a valid type. Config handles the common case; the escape hatch avoids forks. Note: `render` is code, so it is not JSON-serializable and is dropped or needs SFC/host handling in schema mode.

### 5.2 EsTable — Multi-Engine, Grouped Headers, Actions, Cross-Page Selection

| Path | When | Notes |
|------|------|------|
| Standard | default | `el-table` / `a-table` / Element UI table; fine for dozens to a few thousand rows |
| Virtual | `options.virtual: true` | **Vue 3 only** (`el-table-v2`); **AntDV / Vue2 have no virtual scrolling** |
| Declarative tree / expand / merge | `treeConfig` / `expandConfig` / `mergeConfig` | Cross-renderer narrow subset; **rich vxe tree, inline editing, toolbar, export** go through `engine: 'vxe'` |
| vxe | `options.engine: 'vxe'` | Available on all three targets (Vue3 / AntDV via adapters, Vue2 built-in); an optional engine since 2026-07 |

For large data: use `virtual` on Vue 3, `engine: 'vxe'` on AntDV / Vue2. Capability differences are listed in the capability map and `/advanced/vxe-table`; **do not assume "all table features work identically on all three ends."**

### 5.3 useDialog — Imperative, Validation-Aware, Nestable

`useDialog` turns "declare in template, then decide in setup whether to open it" into an imperative call. `registerRef` / `getRefs` keep form refs reachable inside the dialog; `configBtn` configures buttons (loading / confirm / permission); nested dialogs stack z-index; JSX gives type inference.

```typescript
const dialog = useDialog()

function openEdit(row) {
  const formData = reactive({ ...row })
  dialog({
    title: 'Edit user',
    width: '500px',
    render: (h, { registerRef }) => (
      <EsForm ref={el => el && registerRef('form', el)} model={formData} formItemList={[...]} />
    ),
    configBtn: [
      { name: 'Cancel', click: (_, { close }) => close() },
      { name: 'Save', type: 'primary', click: async (_, { close, getRefs }) => {
        await getRefs('form').validate()
        await api.update(formData)
        close()
      }},
    ],
  })
}
```

**Boundary**: `useDialog` and other imperative APIs are client-only; SSR covers declarative components only (see the README's SSR scope).

### 5.4 EsCrudPage — One Schema, One Full Page

A standard query + table + dialog page can take a `CrudPageSchema` (compiled from `generateFromConfig` / `generate_scene`, or hand-written) or a `CrudPageIR`:

```typescript
const schema: CrudPageSchema = {
  formItems: [
    { prop: 'name', label: 'Name', formtype: 'Input' },
    { prop: 'status', label: 'Status', formtype: 'Select',
      dataOptions: [{ label: 'Enabled', value: 1 }, { label: 'Disabled', value: 0 }] },
  ],
  columns: [
    { prop: 'name', label: 'Name' },
    { prop: 'status', label: 'Status' },
    { prop: 'createTime', label: 'Created at' },
  ],
  tableOptions: {
    border: true,
    httpRequest: async (params) => request('/api/users', params),
    configTableOut: { tableData: 'data', total: 'total', current: 'pageIndex', pageSize: 'pageSize' },
  },
  toolbarBtns: [{ name: 'Create', type: 'primary', dialogKey: 'add' }],
  operationColumn: {
    label: 'Actions',
    btns: [
      { name: 'Edit', type: 'primary', dialogKey: 'edit' },
      { name: 'Delete', type: 'danger', key: 'delete', confirm: 'Delete this user?' },
    ],
  },
  dialogs: {
    add: { title: 'Create user', formItems: [{ prop: 'name', label: 'Name', formtype: 'Input' }] },
    edit: { title: 'Edit user', formItems: [{ prop: 'name', label: 'Name', formtype: 'Input' }] },
  },
}
```

```vue
<es-crud-page :schema="schema" />
```

**Boundaries and flow**:

- `StructuredCrudConfig` is not passed directly to `EsCrudPage`; it is compiled to `CrudPageSchema` / `CrudPageIR` by `generateFromConfig` or `generate_scene({ scene: 'crud' })`.
- The current contract declares button surfaces (`toolbarBtns` / `operationColumn`) and dialogs (`dialogs`) explicitly; the old `actions` + `dialogFormItems` shape still works but is deprecated.
- Best when you want a page out quickly; for finer control, drop to EsForm + EsTable + useDialog or free composition.

### 5.5 Free Composition: `composition@4` + `useComposition`

Free composition covers non-standard, multi-block pages: form + table + dialog + charts/custom components. Pure CRUD cannot express them; low-code platforms lock you in.

**Generated track**: `generate_composition` consumes a composition intent:

```jsonc
{
  "nodes": {
    "filters": { "kind": "fragment", "artifact": "form", "file": "filters.vue" },
    "orders":  { "kind": "fragment", "artifact": "table", "role": "master", "rowActions": ["edit"] },
    "edit":    { "kind": "fragment", "artifact": "dialog-component" },
    "chart":   { "kind": "component", "component": "InsightChart", "importFrom": "./InsightChart.vue" },
    "header":  { "kind": "slot", "name": "header" }
  },
  "layout": { "type": "tabs", "regions": [
    { "id": "ops", "children": ["filters", "orders", "edit"] },
    { "id": "insight", "children": ["chart", "header"] }
  ]},
  "wires": [],
  "guard": []
}
```

(Shape illustration; the full runnable intent is in `/demos/composition` and the [composition guide](/guide/composition).)

- `layout` supports `stack` / `grid` / `tabs` + `regions[{ id, children }]` only; `@slot` at most once per page; every node placed exactly once; omitting `layout` yields a default stack.
- `component` nodes are **opaque**: they declare `component` / `importFrom` / `manifest{ exposes, emits }`; ES-Plus does not introspect or generate their logic; `importFrom` accepts project-internal paths only.
- `slot` nodes have no channels and cannot be a wire `from` / `to`.
- Fragment files are **byte-identical** to standalone `generate_form` / `generate_table` / `generate_dialog` output; `crud` nodes cannot participate in composition; at most one form per page.
- Wiring is derived from the runtime contract: `query` / `reset` → default table reload; `submit` → page event `save`; dialog `onSuccess` → refresh; row-action key matching a dialog id → `open`; unwired component emits → page event `<node>:<emit>`; explicit `wires` support `when.rowAction`, `to.model`, and JSONLogic `guard`.

**Hand-written track**: `useComposition` lets layout stay yours while the runtime derives wiring:

```typescript
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'

const filterRef = ref(null)
const ordersRef = ref(null)
const editRef = ref(null)
const emit = defineEmits(['row-action', 'save'])

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit'] },
    edit: { artifact: 'dialog-component', ref: editRef, title: 'Edit order' },
  },
  emit,
  debug: true,
})
// template: <FilterForm ref="filterRef" @query="page.onQuery" @reset="page.onReset" />
//           <OrdersTable ref="ordersRef" @row-action="page.rowActionHandlers.orders" />
//           <EditDialog ref="editRef" />
```

- The runtime only wires and dispatches; **it does not own layout or data fetching**. Missing ref/open/emit, unknown channels, or non-callable targets throw at setup; calls before a template ref mounts are no-ops.
- `useComposition({ debug: true })` exposes `resolution` (behavior / nodes / defaultTableId / faces), `wiring` (final wires + grouped routes + pageEvents), `dispatches` (from → to; guard blocks record `blocked: 'guard'`; last 200 kept), and `clear()`. Generated `Page.vue` does not pass `debug` by default.
- Taking over: change the intent and regenerate, or maintain the generated `Page.vue`. `read_page` on a composition page returns `kind: 'composition'` + `compositionPlan` (**no surfaces projection, no single-page CRUD IR**).

**Three-end status (measured 2026-12-17, see `docs/demos/composition/compat.json`)**:

| End | Status | Notes |
|---|---|---|
| Main site (Vue 3 + Element Plus) | Running | Generated composition + hand-written `useComposition` equivalent both have e2e |
| es-pc (Vue 3 + Ant Design Vue) | Running | The same OrderOps generated page runs; `pc-composition.spec.ts` has e2e |
| Vue 2 output | Runs (2.7 native / 2.6 mapped) | Vue 2 generated page is a **Vue 2.7-shaped Options API page + composition-api fragments** (no `useComposition` / debug); after P0 `components`: native on Vue 2.7 (`typescript:false` or TS loader); Vue 2.6 via `vue$`→`@es-plus/vue2/vue26` + `typescript:false` runs at es-eui `/demos/composition` (option C) |
| es-eui (Vue 2.6.14 + `@vue/composition-api` 1.7.2) | **as-is not-runnable; C mapping runs** | Measured: ① fragments default to `<script lang="ts">` (no TS pipeline in es-eui); ② fragments import `defineComponent`/`ref` from `'vue'`, absent in 2.6; ③ composition-api refs are sealed and lack `__v_isRef` (`isRef()=true`), so hand-written `useComposition` does not unwrap by default (pass `isRef` / plain handle → `refreshCalls=1`); ④ @4 `Page.vue` missing `components` is **fixed (P0)**. Generated-page as-is blockers: `typescript-default` / `vue-imports`; C maps `vue$`→`@es-plus/vue2/vue26` + `typescript:false` and runs at `/demos/composition` (withMapping verified, `subsites.spec.ts`); 2.7 native still needs TS handling. See `ES-PLUS-VUE2-COMPOSITION-REVIEW.md` |

**Boundaries**: not a free canvas / BI dashboard / drag-and-drop builder; no multi-page shell, router, or login; multi-table master-detail has contract tests and recipe 5, while the workbench demo uses one table + component + slot; `composition-ai` is still partial (no frozen `origin=ai` composition case in the gallery yet).

### 5.6 Contracts: `artifact@3`, `patch@1`, `host-protocol@1`, verify, and `handoff@1`

This layer is where ES-Plus differs from "AI writes code." The full loop and live example are on the [AI delivery page](/guide/ai-delivery); here are the semantics and boundaries:

| Contract | What it does | What it does not do / boundary |
|---|---|---|
| `artifact@3` | Envelope for full-page / fragment artifacts: SHA-256 fingerprint (64 hex) including `regionHashes`; `generator` records version + 7 contracts | Fingerprint is **content identity**, not a tamper-proof signature; `host` / `capability` / `generator` do not participate; it does not prove compile or runtime correctness. **The composition `@4` envelope uses a 16-char FNV fingerprint** (its node envelopes are artifact@3) — don't claim "all artifacts are SHA-256" |
| `patch@1` | Applies a JSON-Patch subset (`add` / `remove` / `replace` / `test`, paths under `/config/...`) to `StructuredCrudConfig`; returns `status` (`applied` / `no-change` / `rejected`), `baseHash` / `nextHash`, `regionHashes`, `changedRegions`, and `fieldDiff` (incl. `renamed`) | Config-only; returns a new config and diff, **never writes to disk**; `stale-base` means baseHash mismatch; rename relies on a unique `$id`, otherwise it is remove + add; **not for composition pages or source code**. Same engine backs MCP `patch_config` and CLI `es-plus patch` |
| `host-protocol@1` | Successful envelopes carry a `host` block: `state` / `states` / `ownership` / `preflight` / `runtime` / `preview` / `verify` / `next` / `budget`; state machine `draft → validated → generated → read / patched → verified` | Protocol and pure functions, not server enforcement; `next[]` is advisory |
| `verify_artifact` | Deterministic, judge-only checks: file shape, unique safe relative paths, `target` / `mode`, `.vue` `<template>`/`<script>` structure, `compileLog` error signatures; returns `esplus.verify@1` with `summary.compile` = skipped/clean/error | **Does not compile, execute, read disk, or call a model**; `compileLog` is host-supplied; does not prove runtime behavior or business correctness. **Real build evidence comes from CLI `es-plus verify` (`es-plus.evidence@1`)** with explicit build/typecheck commands, log hashes, and exit codes |
| `handoff@1` | Splits a **full-page CRUD** file into managed and host regions; host edits survive regeneration byte-for-byte; `esplus_claim` claims regions, `esplus_eject` takes over the page; regeneration refuses to overwrite on `region-modified` / `ejected` / `region-claimed` | **Only `scene: 'crud'` pages (SFC / schema)**; composition pages have no handoff base — `esplus_claim` / `esplus_eject` return `[no-handoff-meta]`; legacy or hand-written pages without metadata behave the same; composition takeover means `read_page` → edit plan → regenerate, or maintaining source directly |
| debug views | `useComposition({ debug: true })` gives `resolution` / `wiring` / `dispatches` | Only with `debug: true`; generated `Page.vue` omits `debug`; Vue 2 generated pages have no debug snapshot |

> In short: **`verify_artifact` checks whether an artifact looks structurally mergeable; it does not check whether the page is right for your business.** It complements e2e and eval; none replaces another.

### 5.7 Types: 46 Cross-Renderer Contract Types

`@es-plus/core` exports 46 cross-renderer contract types (`PUBLIC_CONTRACT_TYPES`, reconciled by `check:doc-numbers`), covering forms, tables, dialogs, requests, vxe config, and runtime instances. Common core types include `FormItemOption`, `TableColumn`, `TableOptions`, `DialogOptions`, `BtnConfig`, `EsFormInstance`, `EsTableInstance`, and `EsPlusOptions`. The same `columns` array types consistently across Vue 3, Vue 2, and AntDV projects.

---

## 6. Compared to Other Tools

> Stance: we are not here to declare a winner. We compare structures, verifiable numbers, and boundaries; **each category states where it is stronger, where we differ, and when to choose it**. The full comparison (with external links and verification dates) is on [Compare & Moat](/guide/comparison). External positioning was checked 2026-12-18 (not re-checked online for this revision; re-verify before release). We do not cite competitor versions, performance numbers, or stars.

| Category | Examples | Where it is stronger | How ES-Plus differs / when to choose it |
|---|---|---|---|
| Hand-written | Your templates + handlers | Zero abstraction, full freedom; fastest for tiny pages | 115 → 27 lines of glue (−76.5%), but a small code-value column case is 19.4% longer with config; with one or two forms, skip the config layer |
| Admin templates / scaffolds | vue-element-admin, vue-pure-admin, vben, soybean, Ant Design Pro-class | Complete shell out of the box: login, router, permissions, layout, theme; up and running in a week | ES-Plus is a **library**, not a shell; complementary. For a new project needing a full skeleton, templates are faster; use ES-Plus for business CRUD inside an existing app |
| Config-driven CRUD / form engines | fast-crud, Avue, form-create, Formily | Mature single-stack CRUD/table ecosystems; Formily goes deep on forms and designers | The combination of full-page CRUD + free composition + three-end same config + verifiable AI delivery. **fast-crud and others also support multiple UIs; multi-UI alone is not a moat.** Form-heavy products → Formily-class; single-UI without three-end/verification needs → fast-crud/Avue are more mature |
| Low-code / whole-page DSL / internal tool platforms | amis, Appsmith, ToolJet-class | Whole-page/arbitrary page orchestration, visual builders, platform delivery | Not a platform, doesn't ship its own components; renders on Element Plus / Element UI / Ant Design Vue; covers bounded CRUD + composition (stack/grid/tabs + component/slot), **not free canvas / BI dashboards / drag-and-drop** |
| AI page / frontend generators | OpenUI, bolt.diy, onlook, screenshot-to-code, v0/Lovable-class | NL/screenshot → arbitrary UI or full-stack code; fast starts, design exploration | ES-Plus constrains NL to **config/intent** and compiles deterministically; strength is reviewability, patching, rollback, verification, three-end embedding into an existing Vue admin app; for marketing pages / design exploration / React, use a generator |
| General coding agents + existing UI libraries | Claude Code / Cursor / Codex + Element Plus / AntDV | Zero new framework, direct code, any page; fastest ecosystem | Complementary: the host LLM does semantics; ES-Plus supplies schema / contracts / three-end rendering / artifact / patch / verify / eval. ES-Plus itself does not call an LLM |
| General UI libraries / table engines | Element Plus, Ant Design Vue, Element UI, vxe-table | Base components, design systems, high-performance tables | Not competitors — foundations / optional engine. ES-Plus answers "how do I build the CRUD page"; visuals stay with the UI library |
| In-house platforms | Your own form/table/generator platform | 100% custom; extreme domains (risk-control tables, DICOM) may require it | In-house means maintaining 1–2 engineers and carries bus-factor risk; ES-Plus covers common CRUD and composition, while `render` / source takeover remain for the last 5% |

ES-Plus aims to be **the config layer inside an existing Vue admin app that covers both full-page CRUD and non-standard composition, and puts AI output into a verifiable loop** — not "the strongest forms," "the most components," "the biggest ecosystem," or a replacement for admin templates, low-code platforms, or coding agents.

---

## 7. Verifiable AI Delivery: Tool Surface, Contracts, Eval, Release State

This is where ES-Plus differs from "just let AI write code." The point isn't the tool count; it's the loop: **model writes config/intent only → deterministic compile → fingerprint → reviewable patch → host verification → reproducible eval**, plus the boundaries of each step.

### 7.1 The 23 MCP Server Tools

The MCP Server exposes 23 tools, 10 resource families and 3 prompts; `ESPLUS_MCP_PROFILE=front-door` trims to 17 (hiding 6 compat/fragment/legacy entries: `generate_crud`, `generate_form`, `generate_table`, `generate_dialog`, `generate_crud_from_config`, `generate_crud_schema`). The measured `tools/list` payload drops from **~354.7 KB to ~29.3 KB** (UTF-8 bytes, `packages/mcp-server/tools-list.snapshot.json`). Resource examples: `esplus://host-protocol`, `esplus://conventions`, `esplus://types`, `esplus://capabilities`.

See [packages/mcp-server/src/tools/index.ts](https://github.com/liujiaao/es-plus/blob/master/packages/mcp-server/src/tools/index.ts):

| Tool | What it does | Pain it solves |
|------|------|----------|
| `detect_project_target` | Reads package.json, infers vue2/vue3/antdv | AI no longer guesses Vue version / renderer |
| `generate_scene` | **Front door / scene router**: `scene` + that scene's intent table → byte-identical output to legacy tools | Pick by *what is being built*; routing stays deterministic |
| `generate_composition` | **Composition page (`composition@4`)**: fragments + opaque `component` + `slot` + `layout` (stack/grid/tabs) + `wires`/`guard` → one `Page.vue`; legacy shapes still accepted | Hosts no longer hand-write glue; wiring derives from the runtime contract and fails loudly when missing |
| `generate_crud` | **Compat entry**: fill `surfaces` intent (any subset of query / table / form / dialog) → composed and compiled; byte-identical to `scene: 'crud'` | Stable alias for the main path; semantic mapping is the **host LLM's** job, routing/compile are deterministic |
| `generate_form` / `generate_table` / `generate_dialog` | Single fragments: standalone es-form / es-table / useDialog | When you want one component or a fragment beside non-es-plus components |
| `generate_crud_from_config` | **ADVANCED**: full `StructuredCrudConfig` → runnable code | The codegen step for a Schema-first flow; NL requests go through the front door |
| `generate_crud_schema` | **LEGACY FALLBACK**: NL → CrudPageSchema | ⚠️ **No-LLM fallback**: local regex/keyword parser (`schema-generator.ts`), limited coverage; only for hosts that cannot reason |
| `validate_config` | zod validates config | Bad AI output is caught and retried |
| `refine_config` | One corrective round on a pinned config, echoing a diff | Convergence loop: deterministic validate + diff, no model round-trip |
| `read_page` | **Read-back**: losslessly recovers generator input (`__esPlusSource`) and projects `surfaces` for the front door; composition pages return `kind: 'composition'` + `compositionPlan` (no surfaces, no single-page IR) | Adding a column/dialog no longer requires re-inferring config from source; `lossy[]` names every difference |
| `esplus_claim` | **Claim a handoff region**: host regions record `claimed` (preserved on regeneration); managed regions record takeover (`region-claimed`); **only for full-page CRUD pages with handoff@1** | Declare "this part is mine" without ejecting the whole page; composition pages return `[no-handoff-meta]` |
| `esplus_eject` | **Eject the page**: records `ejected`; later regeneration returns an `ejected` conflict; **only for full-page CRUD pages** | A clear "stop overwriting" signal when you take over maintenance |
| `list_form_types` | Lists the 16 shared formtypes + descriptions | AI no longer guesses valid control names |
| `get_component_api` | Returns component props / events / slots | Protocol-level API docs for the model |
| `scaffold_page` | Minimal page scaffold + the same preflight checklist generated pages emit | When you need a blank starting point |
| `ingest_schema` | Existing schema → drafted config (human review required); supports OpenAPI JSON, JSON Schema, sample JSON, TypeScript interface, SQL DDL | Starting point for legacy projects; **does not auto-migrate other CRUD frameworks or existing SFCs** |
| `doctor_page` | Static preflight check of the host entry (UI library / plugin registration / `httpRequest` / `permission` / `t` / JSX) | The last mile of "generated code is right but the app won't run" |
| `validate_intent` | Validates a `surfaces` intent table; optional spec text checks labels appear verbatim | Catches incomplete/conflicting intent before generation |
| `coverage_report` | Reports coverage/gaps between intent and generated artifacts | Makes "what isn't covered" legible instead of silent |
| `patch_config` | **patch@1**: JSON-Patch subset on `StructuredCrudConfig` (`stale-base` / `no-change` / `$id` rename); returns new config/diff, **no disk write** | Reviewable, reversible config edits after generation |
| `verify_artifact` | **Deterministic, judge-only**: file shape / paths / target·mode / `.vue` structure / `compileLog` signatures | Independent check of "can this be merged?" |

**Where it lives**: generation/validation/patch/composition cores are in `@es-plus/shared` and `@es-plus/core`; MCP registration, `host-protocol`, and `verify_artifact` live in `@es-plus/mcp-server`. The CLI, tests, and the in-site AI workshop reuse the same generation/validation functions (**not via MCP transport**), reducing drift between "MCP, CLI, and page."

### 7.2 Wire It into Claude Code

```bash
claude mcp add es-plus -- npx -y @es-plus/mcp-server
```

> Note: `npx @es-plus/mcp-server` now installs 2.1.0 (**23 tools / 17 front-door**), including `generate_composition`, `patch_config`, and `verify_artifact`; see [§7.7](#7-7-release-state-released-on-2026-12-21).

Then, in any project, ask Claude:

> "Add a user management page. Query by name, phone, and status. Columns: name, phone, email, status, created-at. Support create, edit, and delete."

Claude's workflow (with the `2.1.0` tool surface):

1. Call `detect_project_target` → read package.json → discovers Vue 3 + Element Plus (or Vue 2 / AntDV).
2. Read `esplus://conventions` / `esplus://types` → authoritative conventions and component types for that target.
3. Call `generate_scene({ scene: 'crud', intent })` (or `generate_composition`) → **fill the intent table**: map each field to query / table / form / dialog **by meaning** (or nodes/layout/wires for composition).
4. Read returned `warnings` / `host` → each warning points at a likely mapping mistake; `next[]` points to `read_page` / `verify_artifact` / `patch_config`.
5. Write into your project and register the route; to change it, use `read_page` → `patch_config` → `verify_artifact` (full-page CRUD may use `esplus_claim` / `esplus_eject`; composition uses `read_page(plan)` + regenerate / manual takeover).
6. Run `verify_artifact`, `validate_config`, your own build / e2e / review — **merging AI output remains a human and host-project responsibility**; MCP does not run business acceptance for you.

**The AI doesn't guess component APIs because MCP hands it the authoritative schema**; whether the semantic mapping is right is still on the host LLM and your review.

### 7.3 CLI: CI-Friendly, Script-Friendly, Offline-Friendly

```bash
# Interactive (default schema mode; local rules, offline)
npx @es-plus/cli create user-management

# Non-interactive (CI / scripts; default schema mode, no LLM required)
npx @es-plus/cli create user-management \
  --target vue3 \
  -d "User management. Query by name, phone, and status. Table shows name, phone, email, status, and created-at. Supports create/edit/delete."

# SFC page output requires --ai (LLM reasoning) or --from-config (an existing structured config)
npx @es-plus/cli create user-management --target vue3 --mode sfc --ai \
  -d "User management. Query by name, phone, and status. Table shows name, phone, email, status, and created-at. Supports create/edit/delete."

# Validate a config (CI step)
npx @es-plus/cli validate ./config.json --schema form-item

# Apply a patch@1 patch to an existing StructuredCrudConfig (--ops points to ConfigPatchOperation[])
npx @es-plus/cli patch ./config.json --ops ./ops.json
```

The CLI's default `schema` mode does not depend on any AI service — it parses the description with local regex/keyword rules to produce a schema and **works fully offline**, suitable for intranet or confidential deployments. Note: `--mode sfc` no longer supports offline natural-language generation (the legacy regex full-page engine is retired); it requires `--ai` (LLM path) or `--from-config` (an existing structured config). Local-rule accuracy is limited by vocabulary coverage (field-name mapping, type inference); `--ai` switches to an LLM path for stronger semantics.

### 7.4 E2E Matrix and Browser Evidence

**Compile matrix (does generated code compile?)**: CI runs a 6-combination matrix ([`.github/workflows/e2e.yml`](https://github.com/liujiaao/es-plus/blob/master/.github/workflows/e2e.yml)):

```
matrix:
  target: [vue3, vue2, antdv]      ← three renderers
  mode:   [schema, sfc]            ← two generation modes
```

Every push and PR runs **6 combinations** (3 renderers × 2 modes): `npm pack` the current build → install into a fresh fixture → `npx @es-plus/cli create App --target X --mode Y` → `vite build`. Any compile error fails CI.

What it proves: **for these 6 combinations, generator output passes `vite build`**. It does **not** prove runtime behavior, backend integration, or business correctness — those are covered separately by browser e2e, unit tests, eval, and human review. The first run did fail on vue2 sfc mode (exposing an import-extraction bug); it has been green since the fix.

**Browser e2e (demos actually run)**: the main site has `crud-demo.spec.ts` (full-page CRUD story), `composition-demo.spec.ts` (composition workbench + hand-written equivalent + debug + mock-leak regression), `guide-pages.spec.ts` (`/two-routes`, `/capabilities`, composition guide, AI delivery page), `ai-gallery.spec.ts` (per-case claim execution), `subsites.spec.ts`, etc.; es-pc has `pc-composition.spec.ts` (AntDV composition page actually runs); es-eui has real interaction e2e for the mapped composition page (`subsites.spec.ts`, Vue 2.6 + `@es-plus/vue2/vue26` + `typescript:false`); Vue 2.7 generated pages have a real-mount e2e (`vue2-order-ops.spec.ts`, 6 passed; vue2 project 46 passed). The capability map keeps `composition-three-end` as `partial` (both 2.6 and 2.7 need TS handling; 2.6 also needs mapping; not out-of-the-box), and we do not claim "all three run without configuration."

### 7.5 Eval: Four Metrics, Date, and Corpus Identity

Current measurement (**2026-12-16**, model `deepseek-flash`, baseline **v9**, `corpusHash 98ead2e9d6c56485`, artifact commit `6bf0912a`; 239 cases / 215 heldout): the gate metric definition95 is **95.35%** (205/215), target **≥95%**; the live reading is the README badge and `__tests__/golden/last-accuracy.json`. It is not a "usable-rate guarantee."

| Metric | Current value | Notes |
|---|---|---|
| Gate metric (definition95) | **95.35%** (205/215) | 182 zero-edit + 23 converged within 3 turns; `meanTurns 0.98`; target ≥95%; live reading on the README badge |
| First-turn scoped zero-edit | **84.65%** (corpusHash `98ead2e9d6c56485`) | First turn only, locked dimensions only (scoped) |
| Core (all four dimensions equal; zh / en) | **47.44%** / **52.11%** (corpusHash `98ead2e9d6c56485`) | zh on 215 heldout; en on the 190-row observed leg; no dimension trimming. `exactIntentFull` is stricter: 32.56% (corpusHash `98ead2e9d6c56485`) |
| Compile (compileRate) | **100%** (453/453) (corpusHash `98ead2e9d6c56485`) | Real compilation; `typecheck` 99.58% (238/239, one TS2304) (corpusHash `98ead2e9d6c56485`) |
| EN leg gate metric (observed) | **75.79%** (144/190) (corpusHash `98ead2e9d6c56485`) | Reported separately from the zh gate leg; en `propSet` 91.1% (173/190) |

All readings above come from the 2026-12-16 full run (`deepseek-flash`, baseline v9, corpusHash `98ead2e9d6c56485`, artifact commit `6bf0912a`) and are not long-term promises.

- Fragment leg `scoped` **95.65%** (69 cases; corpusHash `98ead2e9d6c56485`) — a different denominator from the CRUD gate metric; don't blend them. `vxeConfig` is 3/3 (n=3; don't over-read it).
- Weak dimensions (completeness; denominator = all heldout rows): `permissions 40%`, `tableBtns 48%`, `operationColumn 60%` (corpusHash `98ead2e9d6c56485`), `membership 64.65%`, `dataOptions 52.94%` (corpusHash `98ead2e9d6c56485`) — these still need model / prompt / corpus work.
- Re-run: `npm run eval:llm` (needs an LLM key/relay; ~1 hour for a full run); per-case misses in `__tests__/golden/last-accuracy-misses.json`; metric details on [Benchmark](/guide/benchmark).

**Limits that must be stated alongside the numbers**: single model (`deepseek-flash`), fixed golden corpus, gold written by humans; `definition95` (target **≥95%**, live reading on the README badge) mixes first-turn zero-edit with ≤3-turn scripted convergence (fixes authored by the corpus owner against gold, not real user feedback); weak dimensions, the en leg (gate `75.79%`, corpusHash `98ead2e9d6c56485`), and en core (`52.11%`) show coverage is uneven; **these do not transfer to other models or arbitrary natural language, are not business correctness, and are not merge-readiness**. `check:eval-freshness` will note that the artifact commit lags HEAD (expected: it is a snapshot, not a per-commit rerun).

### 7.6 From Generation to Merge: A Minimal Reproducible Loop

Using the live artifacts on `/demos/crud`:

1. **Generate**: `generate_scene({ scene: 'crud', intent })` or `generate_crud_from_config` → `Page.vue` + `CrudPageSchema` + `CrudPageIR` + `artifact@3` envelope (with `host` block, `next[]`, `warnings`).
2. **Read back**: `read_page` recovers config and `lossy[]` from `__esPlusSource`.
3. **Patch**: `patch_config` / `applyConfigPatch` edits fields by `$id` or path; returns `fieldDiff`, `baseHash` / `nextHash`, `changedRegions`; refuses on `stale-base`.
4. **Verify**: `verify_artifact` checks artifact shape; `validate_config` checks config; the host runs its build and tests.
5. **Take over (optional)**: with handoff enabled, `esplus_claim` / `esplus_eject` protect host edits; **composition pages have no handoff base**.
6. **Regress**: `eval:llm`, `check:*`, e2e, and human review.

The guarantees / non-guarantees / re-run commands for each step are listed in the contract table on [AI Delivery](/guide/ai-delivery). Bottom line: **the deterministic layer guarantees structure, fingerprints, patches, and reproducible metrics; it does not replace business acceptance.**

### 7.7 Release State: Released on 2026-12-21

> Note (2026-12-28): the figures below are the latest npm release (2.1.1). `master` is currently preparing 2.2.0, not yet published to npm; this section will be updated to 2.2.0 after release.

**Released on 2026-12-21 (2.1.1 package batch)**: the 2.1.0-series capabilities (free composition / `patch@1` / `artifact@3` / `host-protocol@1` / `verify_artifact` / 23 tools) shipped in 2.1.0; this batch updates `@es-plus/adapter-antdv` 1.7.0 / `@es-plus/vue2` 1.7.1 / `@es-plus/vue3` 1.10.1 with P1-7 icon on-demand registration, P1-5 English coverage 21/21, strict typing and the single-source `FormItemOption` (single source: `docs/product/release-state.json`, `checkedAt: 2026-12-21`, `status: released`):

| Item | Current fact |
|---|---|
| Channel | `master`; npm latest is aligned with this release |
| Published versions | `@es-plus/shared` 2.1.0, `@es-plus/mcp-server` 2.1.0, `@es-plus/cli` 2.1.0, `@es-plus/vue3` 1.10.1, `@es-plus/vue2` 1.7.1, `@es-plus/adapter-antdv` 1.7.0, `@es-plus/core` 1.6.0, `create-es-plus` 0.2.0 |
| Published tool surface | **23 tools / 17 front-door** (`npx @es-plus/mcp-server` installs this) |
| Pending changesets | **0** (after the 2026-12-21 release) |
| Shipped in this release (2.1.1 batch / same build across three sites) | P1-7 icon on-demand registration (`registerAntdIcons`; es-pc first screen 638.5→479.5 KB gz), `@es-plus/vue2` / `@es-plus/vue3` strict typing and the single-source `FormItemOption`, P1-5 English coverage 21/21; the 2.1.0 series (free composition / `patch@1` / `artifact@3` / `host-protocol@1` / `verify_artifact` and the 23-tool / 17 front-door surface) is unchanged; E2E/Deploy/Live Gate and the release record are in `RELEASE.md` §10 |

**What this means**:

- Code written against §5.5–§7.6 works with the 2.1.1 batch (`@es-plus/adapter-antdv` 1.7.0 / `@es-plus/vue2` 1.7.1 / `@es-plus/vue3` 1.10.1) plus the 2.1.0 series (`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` 2.1.0, `@es-plus/core` 1.6.0); if a cache or mirror lags, check `npm view @es-plus/mcp-server version` (expected 2.1.0).
- `npx @es-plus/mcp-server` now provides `generate_composition`, `patch_config`, `verify_artifact`, etc.; the tool surface is 23 / 17.
- Release state is still driven by the single source `docs/product/release-state.json`; all three sites' banners switch to "released" with the three-site deployment; post-release checks and follow-ups are in [Roadmap & Versioning](/guide/roadmap).
- Release does not change what is unfinished: the capability map keeps `composition-three-end` = `partial` (Vue 2.6 needs mapping) and `composition-ai` = `partial` (no `origin=ai` frozen case); Vue2 composition option A (upgrade to 2.7) was not done; render performance still has no harness.
- The footer versions correspond to repository `packages/*/package.json` (checked 2026-12) and match the published versions.

---

## 8. ROI: A Hypothesis, Not a Measurement

> The following is a **hypothesis, not a measurement or promise**. It will change with team, page count, and backend shape. What can be checked directly: the 76.5% / 40.4% line counts in §1.1 and the four eval metrics in §7.5. Assume a **30-page CRUD admin project** with a 3-person frontend team and a 6-month timeline.

### 8.1 Direct Code Savings

| Item | Vanilla Element | ES-Plus | Savings |
|---|------------|---------|-----|
| 30-page total lines | 30 × 151 = 4,530 | 30 × 90 = 2,700 | **1,830 lines** |
| Hours to write (assume 30 lines/hr) | 4,530 ÷ 30 = 151 hr | 2,700 ÷ 30 = 90 hr | **61 hr** |
| Code-review hours (assume 100 lines/hr) | 4,530 ÷ 100 = 45 hr | 2,700 ÷ 100 = 27 hr | **18 hr** |

**Direct savings: ~79 hours ≈ 2 working weeks** (extrapolated from whole-file lines; the markup-plus-glue metric would show a larger ratio).

### 8.2 Cross-Cutting Requirement Savings (Assumption)

Assume 5 horizontal requirements in the project (page-size options, global loading, delete confirmation, permission granularity, i18n launch):

| Item | Vanilla Element | ES-Plus |
|---|------------|---------|
| One cross-cutting change | 30 pages × 0.5 hr = 15 hr | 1–2 config/global edits = 0.5 hr |
| 5 changes total | 75 hr | 2.5 hr |

**Cross-cutting savings: ~72 hours ≈ 1.8 working weeks** (assumption; depends on how well the config boundary matches the change).

### 8.3 AI Collaboration: Report Reproducible Metrics, Not Invented Baselines

We have not run a controlled experiment comparing "AI writing pages with vs. without MCP" on usable rate or hours, so we **do not cite** unsourced figures such as "~40% usable" or "30 minutes → 8 minutes." What can be reproduced is the four metrics in §7.5:

| Dimension | Checkable fact |
|---|---|
| Gate target | ≥95%; current reading is the README badge and `__tests__/golden/last-accuracy.json` (2026-12-16 · deepseek-flash · baseline v9 · corpusHash 98ead2e9d6c56485 · commit 6bf0912a) |
| Gate definition | First-turn zero-edit (182/215) + scripted convergence within 3 turns (23/215); **not a business usable rate** |
| What does not follow | 95.35% (corpusHash `98ead2e9d6c56485`; commit `6bf0912a`) does not mean "AI-generated pages can ship without review," nor does it convert directly into hours saved; review, compile, e2e, and business acceptance are still required |

> A pragmatic framing: the value of AI here is not "replacing review," but **making generated output reviewable, diffable, and reversible**, so reviewers spend less time reading templates from scratch. The benefit is real, but this repository has not quantified it as a percentage or a number of minutes with a controlled experiment.

### 8.4 Maintenance-Phase Gains (After Launch)

Post-launch is the real cost center. For an admin app with a **5-year lifespan**:

| Item | Vanilla Element | ES-Plus |
|---|------------|---------|
| Adapt to a new backend field shape | Edit axios interceptors + affected pages | Edit `configTableOut` in one place (or centralize in a host service) |
| Add a field to 30 pages | Edit 30 templates | Edit 30 configs (an order of magnitude fewer lines) |
| Migrate Vue 2 → Vue 3 (if needed) | Rewrite the project | **Business config (schema / fields / rules) is reusable; shell, router, UI library, and component differences still need migration** — incremental, not "change one import for zero cost" |

**That last item can be a project-saver**: after Vue 2 EOL, whether you can migrate in stages decides whether the project survives. Three renderers let **business config** be reused and avoid a one-shot rewrite; they do not eliminate shell / router / UI-library / build-chain migration (see [Migration Guide](/guide/migration) and [Vue 2 Support Window](/guide/vue2-eol)).

---

## 9. When to Pick ES-Plus, When to Skip It

### 9.1 Strong Fits

- ✅ **Admin panels / management systems / data platforms / internal tools** — home turf.
- ✅ **Many CRUD pages (rule of thumb: 10+)** — amortization becomes visible (a heuristic, not a measured inflection point).
- ✅ **Standard CRUD pages + a few non-standard multi-block pages** — CRUD for standard pages, free composition (stack/grid/tabs + component/slot + useComposition) for the rest; no need to choose between low-code and hand-writing.
- ✅ **Maintaining Vue 2 / Vue 3 or multiple UI stacks** — reuse the same config / pageSchema with per-end adapters; mind **`@es-plus/vue2` runtime and hand-written Options API work on Vue 2.6/2.7**; **generator output (full-page CRUD / fragments / composition) is Vue 2.7-shaped** (`defineComponent`/`ref` from `'vue'`; fragments default to `<script lang="ts">`): native on Vue 2.7 (set `typescript:false` or a TS loader); on Vue 2.6 map `vue$` → `@es-plus/vue2/vue26` plus `typescript:false` (option C, verified at es-eui `/demos/composition`); as-is it does not run without the mapping. The @4 `Page.vue` missing `components` is fixed (P0); hand-written `useComposition` on 2.6 needs `isRef` or a plain handle. See `ES-PLUS-VUE2-COMPOSITION-REVIEW.md`.
- ✅ **Teams of 3+ that need one CRUD convention** — config naturally converges style.
- ✅ **Using Claude Code / Cursor / Cline and needing reviewable output** — MCP + contracts + verify + eval; the 23 / 17 tool surface shipped in 2.1.0.
- ✅ **Diverse backend envelopes** — `configTableOut` + `defineCrudService`.
- ✅ **Complex table interactions** (cross-page selection, vxe inline editing / tree / export, auto-height, fixed columns) — mind `virtual` and `editConfig` differences across ends.
- ✅ **Intranet / offline / compliance** — local rules + local MCP / CLI (default schema mode) work offline; host LLM optional; `--mode sfc` is not offline (needs `--ai` or `--from-config`).

### 9.2 Skip ES-Plus For Now

- ❌ **Marketing sites / landing pages** — use a general UI library.
- ❌ **Arbitrary BI dashboards / free canvas / drag-and-drop / low-code platform** — composition stops at stack/grid/tabs + component/slot; page CRUD has no arbitrary layout.
- ❌ **Form-heavy products** (form arrays, sub-forms, deep nesting) — Formily-class tools go deeper; ES-Plus supports only one level of `children`.
- ❌ **Very few CRUD pages (one or two forms / < 5 pages)** — the config overhead outweighs the savings.
- ❌ **Not using Element Plus / Element UI / Ant Design Vue** — renderer binding is deliberate; outside those three there is no "same config."
- ❌ **Mobile-first card layout / strict keyboard grid / pixel-identical three-end visuals** — not in current scope.
- ❌ **AI free-form generation of arbitrary UI / full-stack apps / marketing pages** — use an AI page generator or coding agent.
- ❌ **A complete admin shell** (login / menu / route guards / multi-page shell) — ES-Plus is a library; use an admin template for the shell.
- ❌ **A Vue 2.6 project that will neither upgrade to 2.7 nor map `vue$` → `@es-plus/vue2/vue26` at build time** — generated pages do not run as-is; with the mapping + `typescript:false` use option C (verified at es-eui `/demos/composition`); runtime/hand-written Options API is unaffected.
- ❌ **Teams unwilling to adopt config-driven code or review/verification** — config files become review objects; either build that habit or skip it.

### 9.3 Mixed Cases

- ⚠️ **Interaction-heavy specialty pages** (approval-flow editors, kanban designers, dashboards) — ES-Plus is not built for these, but your CRUD pages can still use it.
- ⚠️ **Existing in-house Element utilities** — evaluate migration cost; adopt **incrementally, only in new pages**.
- ⚠️ **Migrating from another CRUD framework / existing SFCs** — `ingest_schema` only accepts OpenAPI JSON / JSON Schema / TypeScript interface / SQL DDL / sample JSON; **it does not auto-migrate shells, routers, or existing components**. Config can be reused, but migration effort must be assessed case by case (see [Migration Guide](/guide/migration)).

---

## 10. Get Started in 3 Steps

### Step 1: Install

**Vue 3**:

```bash
npm install @es-plus/vue3 element-plus @element-plus/icons-vue
```

**Vue 2.7**:

```bash
npm install @es-plus/vue2 element-ui
```

> These install the published npm versions (`@es-plus/vue3` 1.10.1 / `@es-plus/vue2` 1.7.1 / `@es-plus/adapter-antdv` 1.7.0 / `@es-plus/core` 1.6.0 / `@es-plus/shared` 2.1.0, etc.); composition, `patch@1`, `artifact@3`, … shipped in the 2.1.0 series — see [§7.7](#7-7-release-state-released-on-2026-12-21). Vue 2.6 + `@vue/composition-api` is outside the composition-page support scope.

### Step 2: Register the Plugin

```typescript
// main.ts (Vue 3)
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import ESPlus from '@es-plus/vue3'
import '@es-plus/vue3/dist/style.css'

createApp(App)
  .use(ElementPlus)
  .use(ESPlus, {
    permission: (v) => userPermissions.includes(v),  // optional; UI permissions are fail-closed without it
    t: (key) => i18n.global.t(key),                  // optional
  })
  .mount('#app')
```

### Step 3: Write Your First CRUD Page

```vue
<template>
  <es-table v-model:data-source="data" v-model:pagination="pagination"
            :columns="columns" :options="options">
    <es-form :model="form" :form-item-list="formItems" :config-btn="btns" />
  </es-table>
</template>

<script setup>
import { reactive, ref } from 'vue'

const form = reactive({ name: '', status: '' })
const data = ref([])
const pagination = ref({ current: 1, pageSize: 10, total: 0 })

const formItems = [
  { prop: 'name', label: 'Name', formtype: 'Input', span: 6 },
  { prop: 'status', label: 'Status', formtype: 'Select', span: 6,
    dataOptions: [{ label: 'Enabled', value: 1 }, { label: 'Disabled', value: 0 }] },
]

const btns = [
  { name: 'Query', type: 'primary', key: 'query', triggerEvent: true },
  { name: 'Reset', key: 'rest', triggerEvent: true },
]

const columns = [
  { prop: 'name', label: 'Name' },
  { prop: 'status', label: 'Status' },
  { prop: 'operate', label: 'Actions', btns: [
    { name: 'Edit', type: 'primary', clickEvent: (row) => edit(row) },
    { name: 'Delete', type: 'danger', clickEvent: (row) => del(row) },
  ]},
]

const options = {
  border: true,
  // httpRequest receives { formParams, pageIndex, pageSize, ... }; send query values and pagination together
  httpRequest: ({ formParams, pageIndex, pageSize }) => fetch('/api/users', {
    method: 'POST',
    body: JSON.stringify({ ...formParams, pageIndex, pageSize }),
  }).then(r => r.json()),
  configTableOut: { total: 'total', tableData: 'data', pageSize: 'pageSize', current: 'pageIndex' },
}
</script>
```

**That config is a complete admin page with query, list, pagination, and actions.**

### Want It Faster? Let AI Write It

```bash
claude mcp add es-plus -- npx -y @es-plus/mcp-server
```

```
> Add a user management page. Query by name and status. Show name, email, status, and created-at in the table. Support create, edit, and delete.
```

AI pulls the ES-Plus schema through MCP, generates config and code, writes files, and registers the route. **You still review, compile, and run tests**; for incremental edits use `read_page` → `patch_config` → `verify_artifact` (`2.1.0` tool surface; release state in [§7.7](#7-7-release-state-released-on-2026-12-21)).

### Two Tracks and Live Examples (in-site)

- `/two-routes`: decision table, minimal code comparison, full example comparison, boundaries
- `/demos/crud`: full-page CRUD story (config → Page.vue → IR → artifact → patch → verify)
- `/demos/composition`: composition workbench (generated composition@4 + hand-written `useComposition` + debug + verify)
- `/capabilities`: 37-item capability map (verified / partial / roadmap / not-supported)
- `/guide/ai-delivery`: verifiable AI delivery loop, contract table, four eval metrics, release state
- `/guide/composition`: composition guide; `/advanced/use-composition`: hand-written runtime

---

## Resources

- **Docs**: <https://main.esplus-ai.com/>
- **Playground (live config sandbox)**: [in-site /playground](/playground)
- **AI workshop (local rules / host-connectable AI CRUD demo)**: [in-site /ai-crud](/ai-crud)
- **Two tracks**: in-site `/two-routes`, `/demos/crud`, `/demos/composition`
- **npm packages**:
  - [@es-plus/vue3](https://www.npmjs.com/package/@es-plus/vue3)
  - [@es-plus/vue2](https://www.npmjs.com/package/@es-plus/vue2)
  - [@es-plus/core](https://www.npmjs.com/package/@es-plus/core)
  - [@es-plus/mcp-server](https://www.npmjs.com/package/@es-plus/mcp-server)
  - [@es-plus/cli](https://www.npmjs.com/package/@es-plus/cli)
- **GitHub**: <https://github.com/liujiaao/es-plus>
- **Releases**: <https://github.com/liujiaao/es-plus/releases>
- **Migration guide**: [in-site /guide/migration](/guide/migration); [v1.4 migration source](https://github.com/liujiaao/es-plus/blob/master/docs/migrate-v1.4.md)

---

## The Next Stop for Component Libraries

In 2014, Element 1.x gave the Vue ecosystem its first industrial-grade UI library.
In 2020, Element Plus gave Vue 3 admin development a standard answer.
In 2024, MCP gave AI a way to actually "read" a codebase.

The next round of competition **won't be about how many props you have or how pretty your styles look** — it will be about:

- whether AI can produce **reviewable, patchable, verifiable** pages instead of code that merely looks right;
- whether one config holds across **multiple Vue / UI stacks**, with the differences stated honestly;
- whether a team's cross-cutting requirements can be funneled into a config layer, and whether **generate → modify → verify → regress** actually runs.

ES-Plus makes these three things reproducible engineering constraints — and states its boundaries just as clearly: **no admin shell, no free canvas, no form arrays, no business-correctness guarantee.** Knowing what it does not do matters as much as knowing what it does.

**Star, Try, Feedback**: <https://github.com/liujiaao/es-plus>

---

<small>This document corresponds to (2026-12): Vue3 1.11.0 / Vue2 1.8.0 / AntDV 1.8.0 / Core 1.7.0 / Shared 2.2.0 / CLI 2.2.0 / MCP-Server 2.2.0. master is unpublished (2.2.0 preparation); npm latest is still the 2.1.1 batch, and the published version and tool surface are in §7.7. All linked source files point to the current master branch of the repository.</small>
