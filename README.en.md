# ES-Plus

The configuration layer for admin CRUD: **full-page CRUD** (one JSON config → query/table/dialog/actions/permissions/i18n) and **free composition** (multi-block / custom layouts: fragments + components + stack/grid/tabs), runnable on **Vue 3 + Element Plus / Vue 2 + Element UI / Vue 3 + Ant Design Vue** from the same config / same `pageSchema` (wrappers and available capabilities adapt per renderer; visuals follow the UI library). One goal is to make AI-generated pages **safe to merge**: the LLM only writes config/intent; ES-Plus handles validation, deterministic compilation, and a verifiable delivery loop (artifact/patch/verify/eval).

[中文](./README.md) | English

> **Release state (2026-12-28)**: **master unpublished**. This README tracks `master`; the 2.2.0 release is being prepared (`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` 2.2.0, `@es-plus/core` 1.7.0, `@es-plus/vue3` 1.11.0, `@es-plus/vue2` 1.8.0, `@es-plus/adapter-antdv` 1.8.0; `create-es-plus` stays 0.2.0) and is **not yet published to npm**. npm latest is still the 2.1.1 batch: `@es-plus/adapter-antdv` 1.7.0 / `@es-plus/vue2` 1.7.1 / `@es-plus/vue3` 1.10.1, with `shared` / `mcp-server` / `cli` 2.1.0, `core` 1.6.0 and `create-es-plus` 0.2.0. This preparation delivers the CLI `es-plus verify` compile-evidence chain (`es-plus.evidence@1`), `es-plus.spec@1` / `es-plus.design@1` first-mile contracts, the capability ledger on the site, public type hardening, and three-end SSR/loading parity; the tool surface stays at 23 tools / 17 front-door. See [RELEASE-NOTES-2.2.0.md](./RELEASE-NOTES-2.2.0.md), [RELEASE-NOTES-2.1.1.md](./RELEASE-NOTES-2.1.1.md) and [RELEASE.md](./RELEASE.md) for release notes.

[![npm version](https://img.shields.io/npm/v/%40es-plus%2Fvue3.svg?label=%40es-plus%2Fvue3)](https://www.npmjs.com/package/@es-plus/vue3)
[![npm version](https://img.shields.io/npm/v/%40es-plus%2Fvue2.svg?label=%40es-plus%2Fvue2)](https://www.npmjs.com/package/@es-plus/vue2)
[![npm version](https://img.shields.io/npm/v/%40es-plus%2Fadapter-antdv.svg?label=%40es-plus%2Fadapter-antdv)](https://www.npmjs.com/package/@es-plus/adapter-antdv)
[![license](https://img.shields.io/npm/l/%40es-plus%2Fvue3.svg)](https://www.npmjs.com/package/@es-plus/vue3)
[![GitHub stars](https://img.shields.io/github/stars/liujiaao/es-plus?style=social)](https://github.com/liujiaao/es-plus)
[![heldout accuracy](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fliujiaao%2Fes-plus%2Fmaster%2F__tests__%2Fgolden%2Flast-accuracy-badge.json)](./docs/internal/wave-2-production-trust-design.md)
[![heldout zero-edit](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fliujiaao%2Fes-plus%2Fmaster%2F__tests__%2Fgolden%2Flast-accuracy-badge-scoped.json)](./docs/internal/wave-2-production-trust-design.md)

<sub>Both badges come from the Layer-2 eval's (`npm run eval:llm`) measurement on the **heldout** slice of the golden corpus (fresh domains the few-shots never saw, near-variants excluded) — **not marketing figures**. The reading is produced from `__tests__/golden/last-accuracy.json` and published as shields endpoint badges; **the current reading is a local full run on 2026-12-16 (`artifactSource=local`, `runId=null`), not a nightly-produced artifact**. The nightly `eval-llm.yml` is the refresh path; its recent runs have been failing (relay credential authentication, e.g. `401 failed to authenticate API key`), so badges update only after it recovers or someone refreshes manually (see `RELEASE-NOTES-2.1.0.md` and the repository issue). The badge label names the model that produced the reading: the number is model-dependent, so **readings from different models are not comparable**, and must not be chained into a single trend line.<br>
The first is the **gate definition**: the in-schema-intent hit rate is "zero-edit **OR** converged within 3 turns" — a config that can be merged as-is on turn 0, **or** that reaches the same config within at most 3 natural-language corrections, both count ([definition](./docs/internal/wave-2-production-trust-design.md)).<br>
The second is the stricter half: **zero-edit on turn 0 only**, with no correction budget, so you can tell "right first time" apart from "right after a few rounds".<br>
The corpus is 239 cases today (215 heldout): a regression sentinel, not a statistically significant benchmark; it improves by adding cases, not by moving goalposts. The gate target is ≥95%; the current measured value is the badge above (produced by eval from `__tests__/golden/last-accuracy.json`; currently a local run — see the refresh path above).</sub>

**[Documentation](https://main.esplus-ai.com/)** · **[Playground](https://main.esplus-ai.com/#/playground)** · **[AI CRUD Generator](https://main.esplus-ai.com/#/ai-crud)** · **[Changelog](https://github.com/liujiaao/es-plus/releases)**

**One config, three renderers — each with its own live site**: [Vue 3 + Element Plus](https://main.esplus-ai.com/) · [Vue 3 + Ant Design Vue](https://antdv.esplus-ai.com/) · [Vue 2 + Element UI](https://esui.esplus-ai.com/) — all three deploy the same build this round (main site v2 live; es-pc / es-eui updated; es-eui adds the Vue 2.6 mapped `/demos/composition`); online versions follow deployment records. Each site's examples are covered by its own build and guards.

---

## Why ES-Plus

Generating frontend code with AI isn't rare anymore in 2026 — what's rare is daring to **merge the output as-is**. Most AI codegen runs on vibes: every run differs, nothing matches your design system, no one validates it — so you still review line by line, fix, and review again.

ES-Plus flips this around: **let the LLM do what it's good at (turn requirements into a config), and hand the must-be-deterministic part — emitting correct code — to a compiler.**

- **The LLM emits config, not code** — via MCP, the host LLM (Claude Code / Cursor) receives the schema & conventions and outputs a single JSON
- **The library validates** — zod + JSON Schema reject invalid config before compilation; bad config never reaches the output
- **Deterministic compilation** — the same config always compiles to deterministic output; in schema mode `pageSchema` is byte-identical, while wrappers/events/components adapt per renderer (not "byte-identical wrappers"); guarded in CI by a golden corpus × determinism invariants + real esbuild parsing
- **Three renderers, one config** — the same config / same `pageSchema` runs on Vue 3 + Element Plus, Vue 2 + Element UI, and Vue 3 + Ant Design Vue; capability differences are listed in the matrix, visuals follow the UI library (Vue2 examples are still being aligned). **Vue 2 generated-output contract**: runtime + hand-written Options API work on 2.6/2.7; generator output is Vue 2.7-shaped with TS fragments — native on 2.7 (set `typescript:false` or a TS loader), on 2.6 map `vue$` → `@es-plus/vue2/vue26` + `typescript:false` (option C; verified at es-eui `/demos/composition`; P0 fixed @4 Page `components`, target inheritance and `useComposition.isRef`)
- **Free composition** — `useComposition` runtime + `composition@4` (`Page.vue`: stack/grid/tabs + component/slot + wires/guard); non-standard multi-block pages are not locked into a rigid CRUD schema
- **Verifiable delivery** — `artifact@3`, `patch@1` (`$id`/diff/nextHash), `host-protocol@1`, `verify_artifact`, handoff/eject, eval + claim ladder (shipped in the 2.1.0 release; see the release notice above)

And it's a solid CRUD library first: enterprise back-office apps are 80% CRUD — form query → table → dialog edit. For one user-management page (query + list + pagination + row actions), raw Element Plus takes **151 lines** — **115** of them markup and event glue; with ES-Plus the same page is **90 lines** with just **27** lines of glue.

| Traditional Element Plus | ES-Plus |
|--------------------------|---------|
| 5-8 lines per field: `<el-form-item>` + `<el-input>` | One config: `{ prop, label, formtype }` |
| Manual `v-model` for every field | Auto-bound to `model` |
| Manual `@click` query + `resetFields()` | `triggerEvent: true` — fully automatic |
| Template `<el-dialog v-model="visible">` | Function call `dialog({ title, render })` |
| Manual pagination event handlers | Pagination auto-triggers request |

**Same page, same scope: 76.5% less markup and event glue code (115 → 27 lines), 40.4% fewer whole-file lines (151 → 90, blanks included); zero event handlers for query / reset / pagination / fetching.**

> Figures are measured by `npm run one-config:gen` from `docs/brand/one-config/{native,esplus}.vue`
> and locked by `npm run check:site-claims`. Metric: template lines + `handle*`/`fetch*` event & fetch functions.

---

## Features

- **Config-driven** — JSON config generates forms, tables, and dialogs
- **Auto linkage** — EsForm inside EsTable: query, reset, pagination work automatically
- **Programmatic dialogs** — `useDialog()` with JSX render, form validation, nested dialogs
- **16 input types** — Input, InputNumber, Select, DatePicker, TimePicker, Cascader, TreeSelect, Autocomplete, Radio, Checkbox, Switch, Slider, Rate, ColorPicker, Transfer, Upload
- **Adaptive height** — ResizeObserver auto-recalculates table height
- **Cross-page selection** — `cachePageSelection` preserves checkbox state across pages
- **Backend-agnostic** — `configTableOut` maps any API response structure
- **Permission control** — `permissionValue` on buttons, no `v-if` needed
- **i18n** — `labelKey` + custom translate function, works with any i18n library
- **TypeScript** — Full type definitions + 46 cross-renderer contract types (CI-enforced parity across all three renderers, count verified by `check:readme`)
- **Free composition** — `useComposition` / `composition@4`: multi-block/custom-layout pages (stack/grid/tabs + component/slot + wires/guard); generated or hand-written; full-page CRUD supports handoff/eject, composition pages use read_page(plan) + regeneration
- **Verifiable delivery** — `artifact@3` / `patch@1` / `host-protocol@1` / `verify_artifact` / eval & claim ladder (shipped in 2.1.0; see the release notice above)
- **AI-native** — MCP Server (23 tools / 17 front-door) and CLI: the LLM writes config/intent; ES-Plus validates, compiles deterministically and supports a verifiable delivery loop; the AI gallery labels origin (AI-generated / frozen config / hand-written)

---

## Quick Start

### One command (recommended)

```bash
npm create es-plus@latest
```

Interactively pick a renderer (Vue 3 + Element Plus / Vue 2 + Element UI / Vue 3 + Ant Design Vue), optionally wire up the MCP (AI generation) config, and get a **ready-to-run** CRUD demo (query form + table, no backend). CI keeps all three renderers' `scaffold → install → build` green via a scaffold smoke workflow. See [`create-es-plus`](./packages/create-es-plus/README.md).

To integrate into an existing project manually, read on.

### Install

```bash
npm install @es-plus/vue3 element-plus @element-plus/icons-vue
```

Peer dependencies: `vue ^3.2.0`, `element-plus ^2.2.0`, `@element-plus/icons-vue ^2.1.0`

### Vue 2 project?

```bash
npm install @es-plus/vue2 element-ui @vue/composition-api
# Vue 2.6 requires @vue/composition-api; Vue 2.7 needs no Vue.use, but the current dist still statically imports it
# Generated composition on Vue 2.6: build-time vue$ → @es-plus/vue2/vue26 + typescript:false (see packages/vue2/README.md)
```

### Ant Design Vue project?

```bash
npm install @es-plus/adapter-antdv ant-design-vue @ant-design/icons-vue dayjs
```

All three renderers share the same JSON config schema — the config API is identical, only the underlying UI components differ.

### Register (Full Import)

```typescript
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import EsPlus from '@es-plus/vue3'
import '@es-plus/vue3/dist/style.css'
import App from './App.vue'

const app = createApp(App)
app.use(ElementPlus)
app.use(EsPlus)
app.mount('#app')
```

### Auto-Import (Recommended)

When using `unplugin-vue-components`, add `EsPlusResolver` to ensure Element Plus styles used internally by es-plus are injected:

```typescript
// vite.config.ts
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { EsPlusResolver } from '@es-plus/vue3/resolver'

export default defineConfig({
  plugins: [
    Components({
      resolvers: [ElementPlusResolver(), EsPlusResolver()]
    })
  ]
})
```

### First CRUD Page

```vue
<template>
  <es-table
    ref="tableRef"
    :columns="columns"
    :options="options"
    v-model:data-source="tableData"
    v-model:pagination="pagination"
  >
    <es-form :model="form" :form-item-list="formItems" :config-btn="btns" />
  </es-table>
</template>

<script setup>
import { reactive, ref } from 'vue'

const form = reactive({ name: '', status: '' })
const tableData = ref([])
const pagination = ref({ current: 1, pageSize: 10, total: 0 })

const formItems = [
  { prop: 'name', label: 'Name', formtype: 'Input', span: 6, attrs: { clearable: true } },
  { prop: 'status', label: 'Status', formtype: 'Select', span: 6,
    dataOptions: [{ label: 'Active', value: 1 }, { label: 'Disabled', value: 0 }] }
]

const btns = [
  { name: 'Search', type: 'primary', key: 'query', triggerEvent: true },
  { name: 'Reset', key: 'rest', triggerEvent: true }
]

const columns = [
  { prop: 'name', label: 'Name' },
  { prop: 'status', label: 'Status' },
  { prop: 'operate', label: 'Actions',
    btns: [
      { name: 'Edit', type: 'primary', clickEvent: (row) => edit(row) },
      { name: 'Delete', type: 'danger', clickEvent: (row) => del(row) }
    ] }
]

const options = {
  border: true,
  stripe: true,
  httpRequest: async (params) => {
    const res = await fetch('/api/list', { method: 'POST', body: JSON.stringify(params.formParams) })
    return res.json()
  },
  configTableOut: { total: 'total', tableData: 'data', pageSize: 'pageSize', current: 'pageIndex' }
}
</script>
```

> EsForm nested inside EsTable — query, reset, and pagination are fully automatic. **Zero event handlers.**

---

## How It Works

```
┌─────────────────────────────────────────────────┐
│  EsTable (provides table instance via inject)   │
│  ┌───────────────────────────────────────────┐  │
│  │  EsForm (auto-discovers parent EsTable)   │  │
│  │  [Search] → triggers table.httpRequest()  │  │
│  │  [Reset]  → resets form + re-queries      │  │
│  └───────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────┐  │
│  │  Table rows (auto-paginated)              │  │
│  └───────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────┐  │
│  │  Pagination (auto-triggers httpRequest)   │  │
│  └───────────────────────────────────────────┘  │
└─────────────────────────────────────────────────┘
```

EsForm in EsTable's default slot auto-discovers the table via Vue's provide/inject. Buttons with `triggerEvent: true` auto-call the table's data fetch method. No manual wiring.

---

## Components

| Component | Description | Use Case |
|-----------|-------------|----------|
| **EsForm** | Config-driven form | Query forms, edit dialogs, filters |
| **EsTable** | Config-driven table | Data lists, cross-page selection, grouped headers |
| **useDialog** | Programmatic dialog | Add/edit dialogs, detail views, nested dialogs |
| **EsDialog** | Enhanced dialog component | Draggable, fullscreen toggle, custom header/footer |
| **EsCrudPage** | CRUD page component | Pass a schema, get a complete CRUD page |
| **SvgIcon** | SVG icon component | Icon display |

---

## EsForm Config

```typescript
const formItems = [
  // Text input
  { prop: 'name', label: 'Name', formtype: 'Input', span: 6 },
  // Select with static options
  { prop: 'status', label: 'Status', formtype: 'Select', span: 6,
    dataOptions: [{ label: 'Active', value: 1 }, { label: 'Disabled', value: 0 }] },
  // Date range
  { prop: 'date', label: 'Date', formtype: 'datePicker', span: 8,
    attrs: { type: 'daterange', valueFormat: 'YYYY-MM-DD' } },
  // Remote data loading
  { prop: 'category', label: 'Category', formtype: 'Select', span: 6,
    apiParams: { url: '/api/categories' },
    callOptionListFormat: (data) => data.map(i => ({ label: i.name, value: i.id })) },
  // Conditional visibility
  { prop: 'remark', label: 'Remark', formtype: 'Input', span: 12,
    attrs: { type: 'textarea' },
    isHidden: (model) => model.status !== 1 }
]
```

### Key Config Fields

| Field | Type | Description |
|-------|------|-------------|
| `prop` | `string` | Field name (required) |
| `label` | `string` | Label text (required) |
| `formtype` | `string` | Input component type (14 types) |
| `span` | `number` | Grid column span (1-24) |
| `attrs` | `object` | Pass-through to Element Plus component |
| `dataOptions` | `array` | Options for Select/Radio/Checkbox |
| `isHidden` | `(model) => boolean` | Conditional visibility |
| `render` | `(h, model) => VNode` | Custom render function |
| `apiParams` | `object` | Remote data loading |
| `labelKey` | `string` | i18n translation key |

---

## EsTable Config

```typescript
const columns = [
  { prop: 'name', label: 'Name' },
  { prop: 'amount', label: 'Amount', formatter: (row) => `$${row.amount.toFixed(2)}` },
  // Custom render
  { prop: 'status', label: 'Status',
    render: (_, { row }) => h(ElTag,
      { type: row.status === 1 ? 'success' : 'danger' },
      () => row.status === 1 ? 'Active' : 'Disabled') },
  // Action buttons (prop MUST be 'operate')
  { prop: 'operate', label: 'Actions',
    btns: [
      { name: 'Edit', type: 'primary', clickEvent: (row) => openForm('Edit', row) },
      { name: 'Delete', type: 'danger', clickEvent: (row) => handleDelete(row) }
    ] }
]

const options = {
  border: true,
  stripe: true,
  highlightCurrentRow: true,
  httpRequest: fetchList,
  configTableOut: { total: 'total', tableData: 'records', pageSize: 'size', current: 'page' },
  rowkey: 'id',
  cachePageSelection: true
}
```

### Backend Response Mapping

Your backend returns `{ result: { items: [...], count: 50 } }`? Just configure:

```typescript
configTableOut: { total: 'count', tableData: 'items', pageSize: 'pageSize', current: 'pageIndex' }
```

The library uses recursive key lookup — no dot-path notation needed. It finds `count` anywhere in the nested response.

### Request/Response Pipeline

```typescript
options: {
  listenToCallBack: {
    brcb: (params) => ({ ...params, token: getToken() }),  // Before Request Callback
    qrcb: (response) => transformResponse(response)         // Query Result Callback
  }
}
```

---

## useDialog

```tsx
import { useDialog } from '@es-plus/vue3'

const dialog = useDialog()

function openEditForm(row) {
  const formData = reactive({ ...row })
  dialog({
    title: 'Edit User',
    width: '500px',
    render: (h, { registerRef }) => (
      <EsForm
        ref={el => el && registerRef('form', el)}
        model={formData}
        formItemList={[
          { prop: 'name', label: 'Name', formtype: 'Input', span: 24 },
          { prop: 'email', label: 'Email', formtype: 'Input', span: 24 }
        ]}
      />
    ),
    configBtn: [
      { name: 'Cancel', click: (_, { close }) => close() },
      { name: 'Save', type: 'primary', click: async (_, { close, getRefs }) => {
        try {
          await getRefs('form')?.validate()
          await api.updateUser(formData)
          close()
        } catch { /* validation failed */ }
      }}
    ]
  })
}
```

---

## Permission Control

Configure a permission function at install time — buttons auto-hide based on permissions:

```typescript
app.use(EsPlus, {
  permission: (value) => userPermissions.includes(value)
})
```

```typescript
const btns = [
  { name: 'Add', type: 'primary', permissionValue: 'user:add', click: () => add() },
  { name: 'Delete', type: 'danger', permissionValue: 'user:delete', click: (row) => del(row) }
]
// Without 'user:delete' permission, the Delete button is auto-hidden — no v-if needed
```

---

## i18n

Configure a translate function at install time — works with any i18n library:

```typescript
app.use(EsPlus, {
  t: (key) => i18n.global.t(key)
})
```

```typescript
const formItems = [
  { prop: 'name', label: 'Name', labelKey: 'form.name', formtype: 'Input' }
]
// When labelKey + t function exist, uses t(labelKey); otherwise falls back to label
```

---

## TypeScript

```typescript
import type {
  FormItemOption,    // Form item config
  BtnConfig,         // Button config
  LayoutFormProps,   // Form layout config
  TableColumn,       // Table column config
  TableOptions,      // Table options
  PaginationConfig,  // Pagination config
  DialogOptions,     // Dialog options
  ApiParams,         // API parameters
  EsFormInstance,    // Form instance methods
  EsTableInstance,   // Table instance methods
  EsPlusOptions      // Global config
} from '@es-plus/vue3'
```

---

## AI Toolchain

ES-Plus is designed for AI-assisted development. Two official tools:

### @es-plus/mcp-server — AI Coding Tool Integration

Let Claude Code, Cursor, and other AI tools generate CRUD pages directly:

```bash
# Claude Code — one-line setup
claude mcp add es-plus -- npx -y @es-plus/mcp-server
```

Then just say in your AI chat:

> "Generate a user management page with search fields: name, phone, status. Table columns: name, email, status, created time. Support add, edit, delete."

The AI auto-calls the MCP Server and generates a complete, runnable `.vue` file.

The tool surface follows one front door plus deterministic support: **`generate_scene` is the only FRONT DOOR** (declare what you're building — crud / table / form / dialog — then fill that scene's intent table; routing and compilation are deterministic code). `generate_composition` assembles several standalone fragments into one working page. `generate_crud` is the `scene='crud'` **compat entry** (byte-identical output), `generate_crud_from_config` is labelled **ADVANCED** (use it when you already hold a typed config), and `generate_crud_schema` is **LEGACY FALLBACK** (no-LLM regex parsing). `ESPLUS_MCP_PROFILE=front-door` contracts 23 tools to 17 — the hiding rule isn't "old vs new" but whether `generate_scene` reproduces the output **byte-for-byte** (all four scenes share one set of emitters), which takes the host's per-turn `tools/list` from ~354.7 KB to ~29.3 KB (UTF-8 bytes). See [`packages/mcp-server/AI-NATIVE-ARCHITECTURE.md`](./packages/mcp-server/AI-NATIVE-ARCHITECTURE.md) for the full tool list, selection tree, and tiering rationale.

### @es-plus/cli — Command Line Tool

Generate CRUD pages from the terminal:

```bash
# Interactive
npx @es-plus/cli create user-management

# Non-interactive
npx @es-plus/cli create user-management \
  -d "User management with name, phone, status query, table shows name, email, status, created time, supports add edit delete"

# Validate JSON config
npx @es-plus/cli validate ./config.json --schema form-item

# Generate page scaffold
npx @es-plus/cli scaffold dashboard --features query,table,dialog
```

---

## Global Configuration

```typescript
app.use(EsPlus, {
  // Permission control
  permission: (value) => userPermissions.includes(value),
  // i18n
  t: (key) => i18n.global.t(key),
  // Table global defaults
  EsTable: {
    httpRequest: async (params) => axios(params).then(r => r.data),
    configQueryFieldOutput: {
      total: 'total', tableData: 'data', pageSize: 'pageSize', current: 'pageIndex'
    },
    paginationLayout: {
      layout: 'total, sizes, prev, pager, next, jumper',
      pageSizes: [10, 20, 50, 100]
    },
    // Defaults for every table's `options` (instance :options wins)
    defaults: { size: 'small', border: true }
  }
})
```

---

## Project Structure

```
es-plus/
├── packages/
│   ├── vue3/             # Vue 3 + Element Plus renderer (npm: @es-plus/vue3)
│   ├── vue2/             # Vue 2 + Element UI renderer (npm: @es-plus/vue2)
│   ├── adapter-antdv/    # Vue 3 + Ant Design Vue renderer (npm: @es-plus/adapter-antdv)
│   ├── core/             # Framework-agnostic core (npm: @es-plus/core)
│   ├── es-plus-legacy/   # Compatibility stub (npm: es-plus-ui, deprecated)
│   ├── shared/           # MCP/CLI shared logic (npm: @es-plus/shared)
│   ├── mcp-server/       # MCP Server (npm: @es-plus/mcp-server)
│   └── cli/              # CLI tool (npm: @es-plus/cli)
├── es-plus-docs/         # Main docs site (Vite + Vue 3 + Element Plus)
├── es-eui/               # Vue 2 + Element UI docs site
├── es-pc/                # Ant Design Vue docs site
├── scripts/              # Consistency / contract check scripts
├── __tests__/            # e2e matrix + Playwright runtime tests
└── docs/                 # Design docs & migration guides
```

## Development

```bash
# Install once at the root (workspaces monorepo)
npm install --legacy-peer-deps

# Build all publishable packages (dependency-ordered: shared → vue3 → vue2 → adapter-antdv → cli → mcp-server)
npm run build:packages

# Run docs site
cd es-plus-docs && npm run dev

# Run all package unit tests
npm test

# Cross-package e2e matrix (vue2/vue3/antdv × schema/sfc)
npm run test:e2e

# Typecheck (per package)
npm run typecheck --workspaces --if-present

# Cross-renderer consistency checks (type exports / schema single source)
npm run check:consistency
```

## Ecosystem

| Package | Description | Link |
|---------|-------------|------|
| @es-plus/vue3 | Vue 3 + Element Plus renderer | [npm](https://www.npmjs.com/package/@es-plus/vue3) |
| @es-plus/vue2 | Vue 2 + Element UI renderer | [npm](https://www.npmjs.com/package/@es-plus/vue2) |
| @es-plus/adapter-antdv | Vue 3 + Ant Design Vue renderer | [npm](https://www.npmjs.com/package/@es-plus/adapter-antdv) |
| @es-plus/core | Framework-agnostic core | [npm](https://www.npmjs.com/package/@es-plus/core) |
| @es-plus/mcp-server | AI coding tool integration | [npm](https://www.npmjs.com/package/@es-plus/mcp-server) |
| @es-plus/cli | Command line tool | [npm](https://www.npmjs.com/package/@es-plus/cli) |
| Documentation | Full API & examples | [Docs](https://main.esplus-ai.com/) |

## Contributing

Contributions welcome! For usage questions, integration discussion and feature ideas, use [GitHub Discussions](https://github.com/liujiaao/es-plus/discussions); for reproducible bugs and concrete feature requests, open an [issue](https://github.com/liujiaao/es-plus/issues/new).

1. Fork the repository
2. Create your branch: `git checkout -b feature/your-feature`
3. Commit changes: `git commit -m 'feat: add your feature'`
4. Push: `git push origin feature/your-feature`
5. Open a Pull Request

## License

[MIT](LICENSE)
