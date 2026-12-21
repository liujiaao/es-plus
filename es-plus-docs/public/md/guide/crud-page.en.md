---
title: 'Full-page CRUD Guide'
route: '/guide/crud-page'
canonical: 'https://main.esplus-ai.com/guide/crud-page/'
source: 'es-plus-docs/src/docs/crud-page.en.md'
type: 'guide'
---
# Full-page CRUD Guide (EsCrudPage)

`EsCrudPage` is an advanced component built on EsTable + EsForm + useDialog. One JSON Schema is enough to generate a complete page with a query form, a data table, and multi-dialog interactions.

> **Note on Chinese strings**: the code samples below keep their Chinese demo UI labels, built-in button names, and demo messages verbatim (for example the default action labels and the in-memory demo's success toasts), so the snippets match what the component actually renders and can be copied as-is. All prose and code comments are in English; every non-comment line inside a code block is identical to the Chinese source, and inline code that quotes a built-in runtime label is described rather than transcribed.

## Core features

- **Schema-driven** — one JSON definition covers the whole page (query, table, dialogs)
- **Multi-dialog architecture** — multiple independent dialogs are supported; buttons bind to them declaratively through `dialogKey`
- **Flexible button configuration** — toolbar and operation-column buttons are fully customizable
- **Custom dialog content** — both form mode and custom render mode are supported
- **Backward compatible** — the legacy `actions` + `dialogFormItems` configuration still works

---

## `:ir` mode: one `CrudPageIR` expresses both rendering and requests (P1-1)

`:schema` only describes **how to render**; which requests add/edit/delete send is handled by the host wrapper's `@btn-click` / `@delete`.
`:ir` pulls requests into the same JSON (`data: { list, write }`), and the runtime executes them automatically — sharing **the same render path** with a hand-written schema, not a second template:

```vue
<template>
  <es-crud-page :ir="ir" :http-request="httpRequest" />
</template>

<script setup lang="ts">
import { httpRequest } from '@es-plus/vue3'
import type { CrudPageIR } from '@es-plus/core'

const ir: CrudPageIR = {
  contract: 'es-plus.crud@4',
  data: {
    list: { method: 'GET', url: '/api/users' },
    write: {
      add: { method: 'POST', url: '/api/users', body: 'form', onSuccess: 'refresh' },
      edit: { method: 'PUT', url: '/api/users/:id', body: 'form', onSuccess: 'refresh' },
      delete: { method: 'DELETE', url: '/api/users/:id', body: 'row', onSuccess: 'reload' },
    },
  },
  fields: [
    { prop: 'keyword', label: '关键词', inQuery: true, inTable: false, inForm: false },
    { prop: 'name', label: '姓名', inQuery: true, inTable: true, inForm: true, required: true },
    { prop: 'status', label: '状态', formtype: 'Select', inQuery: true, inTable: true, inForm: true,
      dataOptions: [{ label: '启用', value: 'active' }, { label: '停用', value: 'disabled' }] },
    { prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false, width: 60 },
  ],
  buttons: {
    toolbar: [{ key: 'add', name: '新增', type: 'primary', dialogKey: 'add' }],
    row: [{ key: 'edit', name: '编辑', dialogKey: 'edit' }, { key: 'delete', name: '删除', confirm: '确认删除？' }],
    operationColumn: { label: '操作', width: 160 },
  },
  dialogs: {
    add: { title: '新增用户', width: 520, buttons: [{ name: '取消', action: 'cancel' }, { name: '保存', type: 'primary', action: 'confirm' }] },
    edit: { title: '编辑用户', width: 520, buttons: [{ name: '取消', action: 'cancel' }, { name: '保存', type: 'primary', action: 'confirm' }] },
  },
}
</script>
```

<demo name="crud-ir-mode" />

- **Three-surface field projection**: `inQuery` (query form) / `inTable` (table column) / `inForm` (dialog form, inherited by every dialog; dialogs can also declare their own `dialogs[k].fields` — pick one of the two).
- **Write requests run automatically**: dialog confirm → `data.write[dialog key]` (`body:'form'`); row/toolbar buttons without a `dialogKey` →
  `data.write[button key]` (row buttons use `body:'row'`; toolbar buttons use `body:'form'`, which is the query model). A `:id` in `:url`
  takes its value from the row/form (if no value is found it errors directly instead of sending a request with a literal `:id`).
- **`onSuccess`**: `refresh` (default: re-fetch the current page keeping the filters) / `reload` (back to page 1) / `patch-row` (no re-fetch;
  merge the form or the returned object into the current row) / `none`.
- **Failures are not silent**: when a request fails the dialog stays open and shows the error; failed row/toolbar buttons go through an error toast and produce no unhandled rejection.
- **Wiring shares its source with `:schema`**: IR first projects through `toCrudPageSchema` into `CrudPageSchema` (the same default grid /
  `attrs.clearable` / `required` rules / `dataOptions` column projection / `tableOptions` defaults as the generator), then takes the same render path;
  projection losses (escape hatches such as `render` / `formatter` / custom button click) are recorded one by one in `losses` by `fromCrudPageSchema`.
- **Either `:schema` or `:ir`**: passing both or neither throws at render time (it does not silently pick one).
- Import `CrudPageIR` from `@es-plus/core` (renderer packages do not re-export the type); the types of `schema` and `ir` are in
  `CrudPageProps`. `bindCrudIrSchema` / `runCrudIrWrite` / `toCrudPageSchema` / `fromCrudPageSchema` /
  `resolveCrudRequest` are all exported from `@es-plus/core`, so hosts can reuse the same assembly.
- **Getting IR from the previous round's artifact (P1-1d)**: `read_page({ code, ir: true })` returns
  `CrudPageIR` (`es-plus.crud@4`) while reading back provenance — the same object as `crudIrFromConfig(config).ir` / `generateFromConfig(config,{mode:'schema'}).ir`,
  including `data.list`/`data.write`/`fields`/`buttons`/`dialogs` and `losses`. By default (without `ir`) the output is unchanged;
  composition pages have no single-page CRUD IR (this is stated explicitly; replay with `compositionPlan`).

### Generator emits IR directly (P1-1c)

- In schema mode, the return value of `generateFromConfig({ ...config, mode: 'schema' })` carries `ir` and `irLosses`: IR is read back from the **same**
  generated `pageSchema`, and write requests are built per the wrapper convention; `mode:'sfc'` does not carry them (an SFC's template is not data).
- IR only: `import { crudIrFromConfig } from '@es-plus/shared'` → `{ ir, host, losses, warnings }`
  (the same `ir` as `generateFromConfig`; `host` is the list/write request spec).
- **Write-request conventions align with the generated wrapper**: `add` → `POST apiUrl` (`body:'form'`); other non-`view` dialogs →
  `PUT apiUrl/:rowkey` (`body:'form'`); `delete` → `DELETE apiUrl/:rowkey` (no body); `view` and
  `hasCustomRender` dialogs send no write request; other row/toolbar buttons produce no request (the wrapper's `handleBtnClick` only handles
  export/import).
- **Coverage**: multi-dialog mode and default CRUD. The legacy `dialogFormItems` mode is not guaranteed to be `:ir`-equivalent — `irLosses` names
  `dialogFormItems` (IR does not carry legacy dialog fields); migrate to `dialogs` when you need `:ir` equivalence.
- **Two fixes in the generated wrapper (P1-1c)**:
  - `@dialog-open` captures the row at the time the dialog opens; when the `edit` dialog form does not contain the rowkey field, the PUT URL's rowkey falls back to that row
    (previously the generated output would `PUT /api/users/undefined`);
  - when the host listens to `btn-click` / `dialog-confirm`, the component no longer calls `refresh()` itself (previously the wrapper refreshed the list twice after a write;
    the generated output and `:ir` now match item by item in list request count).
- **e2e parity**: `packages/vue3/__tests__/actions-detail-parity.spec.ts` — the same in-memory backend runs approve (custom `approve`,
  body mapping) → edit (`:id` falls back from the opened row) → add → delete (`onSuccess:'none'`); wrapper and `:ir` match item by item on write requests,
  the list-count trace `[1,2,3,4,4]`, final data, and page text.
- **Reconciliation**: `check:render-plan` adds an **IR route table** (`IR_ROUTES`; its key set must match the top-level config keys, and a missing registration fails);
  every non-meta key must have a registered evidence token in `ir` / `loss` / `warning`, and the `ir` route's token must also appear in the
  `pageSchema` generated in the same run (IR × schema share one source). For e2e parity see
  `packages/vue3/__tests__/ir-vs-schema-parity.spec.ts`: on the same in-memory backend, run query → add → edit → delete;
  columns/buttons/dialog titles, write requests item by item (method/url/data), the list-count trace, and final data all match.

---

### Declarative write requests: `actionsDetail` (P1-2b contract + P1-2c generator wiring)

Turn "write" from a key/title convention into data: `actionsDetail` declares a `RequestSpec` per action key (`add` / `edit` / `delete` / a custom `approve`…);
the same request goes into `CrudPageIR.data.write` and is also used for the generator's explicit request table.

```ts
const config = {
  // ...
  actionsDetail: {
    add: { request: { method: 'POST', url: '/api/orders' } },
    edit: { request: { method: 'PUT', url: '/api/orders/:id', body: 'form', onSuccess: 'reload' } },
    approve: {
      request: { method: 'POST', url: '/api/orders/:id/approve', body: { id: 'row.id', note: 'form.note' } },
    },
    delete: { request: { method: 'DELETE', url: '/api/orders/:id' } },
  },
}
// Or share the source with defineCrudService: actionsDetail: { approve: { request: service.requestSpec('approve', { onSuccess: 'reload' }) } }
```

- **RequestSpec** (same shape as `CrudPageIR` / `defineCrudService.requestSpec`): `method` (GET/POST/PUT/PATCH/DELETE),
  `url` (may carry `:param`, resolved from a row or form field), `body` (`'form'` / `'row'` / `{ field: 'row.x' | 'form.x' }`; omitted = no request body),
  `onSuccess` (`'refresh'` default / `'reload'` / `'patch-row'` / `'none'`).
- **Coverage (P1-2b contract + P1-2c generator)**: the same request drives three places — ① the **IR write-request surface**
  (`crudIrFromConfig` / `generateFromConfig(mode:'schema').ir.data.write`, including custom `approve`);
  ② the **schema wrapper**'s explicit `ACTION_REQUESTS` table + generic `runAction` (`@dialog-confirm` / `@delete` /
  custom `btn-click`); ③ the **SFC**'s explicit `ACTION_REQUESTS` table + `runAction` (`DIALOG_ACTION_KEYS` maps dialog titles
  to action keys; custom actions expose `handleAction`). Generated output **no longer contains** the `key === 'add' ? 'POST' : 'PUT'` and
  `title === '…' ? 'POST' : 'PUT'` convention branches (the old title check matched the built-in Chinese add label); turning `i18n` on/off does not change method/url (the request table is byte-identical).
- **Custom actions (`approve`)**: in schema mode declare `key: 'approve'` in `toolbarBtns` / `operationColumn.btns`
  (row button payload = row; toolbar payload = query model; `:param` resolves from the row first, falling back to the form); SFC mode does not create buttons automatically,
  so call `handleAction(key, row?, form?)` exposed via `defineExpose` / the `setup` return value (generation warns explicitly);
  IR mode goes button click → `data.write`. Custom actions that do not appear on any button surface get a warning that they "will not trigger automatically".
- **`onSuccess` (same semantics in generated output and IR)**: `refresh` (default, keeps the page number) / `reload` (back to page 1) /
  `patch-row` (merge in place, no re-fetch) / `none` (leave the table alone). The generated `runAction` aligns with `:ir`'s `runCrudIrWrite`:
  URL `:param` resolves from the row first, falling back to the form; `body` supports `'form'` / `'row'` / field mappings (a missing value errors); on failure it shows the error and keeps the dialog open.
- **Legacy convention kept (deprecated fallback)**: configs without `actionsDetail` silently keep the old convention (add → POST apiUrl; other dialogs →
  PUT apiUrl/:rowkey; delete → DELETE apiUrl/:rowkey); **once `actionsDetail` is declared**, missing keys fall back to the old convention with a
  `deprecated` warning recommending an explicit `request`.
- **Button-level fields (P1-2d)**: `confirm` / `permissionValue` are wired —
  - **Explicit button surfaces** (`toolbarBtns` / `tableBtns` / `operationColumn.btns`): buttons matched by action key (`key`/`dialogKey`/`actionType`/`name`)
    are merged automatically; **values on the button itself win** (a mismatch warns, it does not overwrite);
  - **SFC-derived buttons**: `add`/`export`/`import` (queryBtns) and `view`/`edit`/`delete` (row buttons) consume them directly; `delete.confirm`
    as a string overrides the confirm text, and `false` skips confirmation;
  - **schema/IR-derived buttons** (no explicit buttons) are not wired yet: generation explicitly warns "declare the key in toolbarBtns / tableBtns / operationColumn.btns",
    never silently;
  - **`visibleWhen` (P1-2d-2b)**: JSONLogic conditional show/hide for row buttons (truthy = visible; model `{ ...row, row }`, the same operator set as `isHidden`);
    only a **single** JSONLogic expression object is accepted (arrays / the old `{field,op,value}` are not wired and produce a warning); explicit `operationColumn.btns` row buttons merge directly
    (values on the button win), and SFC mode's `view`/`edit`/`delete` derived row buttons consume them directly; schema/IR-derived row buttons and toolbar actions (`add`/`export`/`import`)
    need an explicit row button or another button-layer capability (warnings, not silence).
- `request` entries for `view` / `export` / `import` generate no write request (warning); `onSuccess:'patch-row'` merges in place both in the generated
  `runAction` and in `:ir` (no re-fetch).
- Entry validation: invalid `method` / `body` mapping (it must be a single level `row.<field>` / `form.<field>`) / `onSuccess` are rejected by Zod;
  `planActionRequests(config)` (exported from `@es-plus/shared`) returns the normalized `entries` / `warnings` / `customKeys`;
  the generator and the IR write-request surface share this one parser (`@es-plus/shared`).

---

### Host regions: `handoff@1` (P1-3a contract + P1-3b MCP wiring)

Once a generated page is written to disk, the host will certainly edit it by hand. `handoff@1` splits the page into **managed regions** (owned by the generator; regeneration rewrites them wholesale) and
**host regions** (owned by the host; regeneration preserves them byte-for-byte); both are recorded on the page itself, with no separate files:

- **Host region markers** (a pair of HTML comments; one `toolbar` region by default):
  `<!-- <es-plus:region id="toolbar" kind="host" generator="preserve"> -->` … `<!-- </es-plus:region id="toolbar"> -->`;
  the generator inserts it right after the schema wrapper's `<es-crud-page …>` opening tag / after the SFC page's `<template>`. All other code is a managed region.
- **Metadata**: one line `// __esPlusHandoff: {…}` (`es-plus.handoff@1`) inside the page's `<script>`, recording per-file regions
  (`{id, kind, contentHash}`), `claimed`, and `ejected`; the managed hash = the hash of the code with the metadata and region blocks removed.

```ts
import { generateFromConfig } from '@es-plus/shared'

const first = generateFromConfig(config, { handoff: true }) // inject host regions + metadata; omit = byte-identical to before
const next = generateFromConfig(newConfig, {
  handoff: {
    base: [
      { path: 'schema.ts', code: first.code },
      { path: 'Page.vue', code: first.wrapperCode! },
    ],
  },
})
// SFC mode: pass the page string directly as base: generateFromConfig(sfcConfig, { handoff: { base: first.code } })
```

- **Regeneration semantics**: managed regions are rewritten wholesale; the body of a base host region is preserved **byte-for-byte**; with no host edits and an unchanged config, the output is
  **byte-identical** to the current artifact; when the config changes, regeneration still works and carries the host region along.
- **Conflicts/errors** (`HandoffError`; `code` is machine-readable and `message` starts with `[code]`):
  - `region-modified`: a managed region in base was edited by hand (the page or `schema.ts`) → the generator refuses to overwrite;
  - `ejected`: the page has been taken over by `ejectPage` → refuses to overwrite;
  - `region-claimed`: `claimRegion` declared a managed region → refuses to overwrite;
  - `no-handoff-meta` / `invalid-base` / `region-not-found`.
- **`claimRegion(code, regionId)`**: claim a host region (recorded in `claimed`, preserved on regeneration); declaring a managed region → later regenerations get
  `region-claimed`; an unknown region → `region-not-found`.
- **`ejectPage(code, files?)`**: the host takes over the whole page (`ejected: true`, optional `ejectedFiles`) → later regenerations get `ejected`.
- **Pure-function exports**: `inspectHandoff` / `extractHostRegions` / `regionFreeCode` / `insertHostRegion` /
  `readHandoffMeta` / `writeHandoffMeta` / `handoffHash` / `HANDOFF_CONTRACT` etc. (`@es-plus/shared`);
  `ArtifactFile.regions` is reserved (it does not take part in the old artifact fingerprint).
- **MCP wiring (P1-3b)**: `generate_scene({ scene:'crud', handoff:true })` produces a page with host regions/metadata, and the envelope's
  `files[].regions` gives per-file regions and hashes; `generate_scene({ scene:'crud', base })` regenerates (`base` is an SFC page string,
  or `[{path,code}]` in schema mode) — host regions are preserved byte-for-byte and managed regions are rewritten; `region-modified` / `ejected` /
  `region-claimed` etc. return as `isError` (the text contains the error code) and **produce no envelope**; passing handoff for a non-`crud` scene also errors explicitly.
  Companion tools `esplus_claim({ pageRef, regionId })` (claim a host region / declare a managed-region takeover) and
  `esplus_eject({ pageRef, files? })` (take over the whole page) both accept `handoff@1` full-page source and return the updated full-page source;
  a page without handoff metadata → `no-handoff-meta` (no guessing).

---

## Incremental changes: `patch@1` (config-level JSON-Patch, starting with P2-1)

A generated page is a deterministic `config → code`: to change a column or add a button you **do not need a source patch** — apply a JSON-Patch
subset to `StructuredCrudConfig` and run it through the same generator; the output is byte-identical to hand-writing the new config (`check:patch-roundtrip`'s golden round-trip guards this).

```ts
import { applyConfigPatch, configHash } from '@es-plus/shared'

const res = applyConfigPatch(currentConfig, [
  { op: 'replace', path: '/config/fields/0/label', value: '订单号' },
  { op: 'add', path: '/config/fields/-', value: { prop: 'remark', label: '备注', formtype: 'Input' } },
], { baseHash: lastHash }) // lastHash = nextHash from the previous result

if (res.status === 'applied') {
  save(res.config)          // the new config
  lastHash = res.nextHash   // pass to the next baseHash
}
```

- **Operations**: JSON-Patch subset `add` / `remove` / `replace` / `test`; `path` must be `/config/...`
  (replacing the whole config is not allowed; `__proto__` / `constructor` / `prototype` segments are rejected); `value` accepts plain JSON values only.
- **Optimistic concurrency**: when `baseHash` does not match the current config's `configHash` → `rejected / stale-base`, and no config is returned;
  pass the `nextHash` from the previous result.
- **Atomicity**: applied in order to a clone; if any step fails → `rejected`, and no half-applied changes are returned.
- **Idempotence**: when the result is canonically identical to base → `no-change` (`nextHash === baseHash`); applying the same patch again to a config that already has it
  is also `no-change` (when the patch uses replace / same-value add).
- **Region hashes**: `regionHashes` / `changedRegions` are computed by config **top-level key** — changing a column only changes `fields`, changing
  `apiUrl` only changes `apiUrl`; `fieldDiff` reports `added / removed / changed / renamed`. When a field carries the **same `$id`**,
  matching is by `$id`: a changed prop → `renamed` (no false remove+add); without `$id`, matching is still by `prop`, and a rename can only appear
  as remove + add (no guessing).
- **`fields[].$id` provenance (P2-1b)**: `config.fields[].$id` / `dialogs[*].formItems[].$id` are stable field ids
  (**provenance only**): they enter `CrudPageIR.fields[].$id` for `read_page({ir:true})` to consume, and let `fieldDiff` distinguish
  rename vs add/remove; they are **not rendered** into `pageSchema` / generated code (the front-door `surfaces` shape does not expose it either, and prompts are unchanged).
  Using the same `$id` for **different props** is treated as ambiguous and not attached; reusing the same
  `$id` (same prop) for the same field in `fields` and a dialog's `formItems` is normal — on rename, both places must change together. The guard `check:artifact-ref` (21 items) pins provenance /
  render isolation / rename·add·remove / ambiguity fallback.
- **Content hash**: `configHash` = SHA-256(canonical JSON) (pure JS; same result in browser and Node); `sha256Hex` /
  `stableStringify` are also exported from `@es-plus/shared`.
- **Already included**: `applyConfigPatch` / `configHash` / `configRegionHashes` / `CONFIG_PATCH_CONTRACT` (`es-plus.patch@1`);
  `artifact@3` (SHA-256 fingerprint / `regionHashes` / `generator.version` + contract set, P2-1b);
  `fields[].$id` provenance + `check:artifact-ref` (P2-1b); `host-protocol@1` + `verify_artifact` (P2-2).
- **Entry points**: CLI `es-plus patch <config> --ops <ops.json>` (`--base` / `--out` writes only on applied / `--json`); MCP `patch_config({ config, ops, baseHash? })` (returns the new config only, writes nothing; `host.ownership.patch` points to it). Both share their source with `applyConfigPatch`.

---

## Connecting a backend: `defineCrudService` (the three-piece set + three error channels, P1-2)

The `httpRequest` / `apiParams` / `configTableOut` three-piece set and the three failure kinds (transport throws / non-2xx HTTP / non-zero business code)
collapse into **one declaration**. Business code writes only the transport, and no longer hand-assembles `formParams` / `pageIndex` / `pageSize`:

```ts
import { defineCrudService } from '@es-plus/vue3'

const service = defineCrudService({
  baseUrl: import.meta.env.VITE_API ?? '/api',
  resource: '/users',                 // list=/users; create=/users; update/remove=/users/:rowkey
  rowkey: 'id',
  response: { total: 'total', tableData: 'list', pageSize: 'pageSize', current: 'pageIndex' },
  // transport receives only normalized requests: the list query model / pagination / sorting are already merged into query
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

- **transport contract**: `({ url, method, query?, data?, headers? }) => Promise<data>` — maps one-to-one to axios/fetch;
  both the list shape `{ formParams, pageIndex, pageSize }` and the wrapper shape `{ params: {...} }` are normalized into
  `query` (so `formParams` is never handed raw to the backend).
- **Three error channels converge**: transport throws (no status) → `kind:'transport'`; carries `status` / `response.status` /
  fetch's `{ ok:false, status }` → `kind:'http'` + `status`; business envelope `{ code: non-zero }` or
  `{ success:false }` → `kind:'business'` + `code`. For all three: call `onError(CrudServiceError)` once → still reject,
  leaving display to the table's existing `requestError` + `request-error` + Promise rejection chain (no separate channel).
- **Same-source outputs**: `apiParams`, `configTableOut`, `tableOptions`, `httpRequest`, `urlOf(action,row)`,
  `requestSpec(action, opts?)` (a `RequestSpec` for add/edit/delete/list/custom endpoints, usable directly as
  `CrudPageIR.data.list/write`). For a `:ir` example see `packages/vue3/__tests__/define-crud-service.spec.ts`.

---

## Basic usage

### Minimal config

```vue
<template>
  <es-crud-page ref="crudRef" :schema="schema" @dialog-confirm="handleConfirm" />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import type { CrudPageSchema } from '@es-plus/vue3'

const crudRef = ref()

const schema: CrudPageSchema = {
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select',
      dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
  ],
  columns: [
    { prop: 'name', label: '姓名', width: 120 },
    { prop: 'status', label: '状态' },
    { prop: 'createTime', label: '创建时间' }
  ],
  tableOptions: {
    border: true,
    apiParams: { url: '/api/users' }
  },
  // Declare the button surfaces and dialog table explicitly: buttons point at keys in dialogs via dialogKey
  toolbarBtns: [
    { name: '新增', type: 'primary', dialogKey: 'add' }
  ],
  operationColumn: {
    label: '操作',
    btns: [
      { name: '编辑', type: 'primary', dialogKey: 'edit' },
      { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除该用户吗？' }
    ]
  },
  dialogs: {
    add: {
      title: '新增用户',
      width: '480px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input',
          formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] } },
        { prop: 'status', label: '状态', formtype: 'Select',
          dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
      ]
    },
    edit: {
      title: '编辑用户',
      width: '480px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input',
          formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] } },
        { prop: 'status', label: '状态', formtype: 'Select',
          dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
      ]
    }
  }
}

// After validation passes the component emits dialog-confirm(key, data): persist, then refresh the current page (keeping the page number)
function handleConfirm(dialogKey: string, data: Record<string, unknown>) {
  console.log(`弹窗 ${dialogKey} 确认:`, data)
  crudRef.value?.refresh?.()
}
</script>
```

> The legacy minimal form with `actions` + `dialogFormItems` is still supported (see "Backward compatibility" at the end), but **new code should use the explicit
> `toolbarBtns` / `operationColumn` / `dialogs` contract above**: the button-to-dialog binding, the division of button surfaces, and the dialog table are all under your control.

### Runs with zero backend (copy and go)

The `apiParams` above points at a real endpoint, so **without a backend the table is empty** — that is where new users get stuck most often.
Below is the **self-contained version** of the same page: an in-memory array serves as the data source; copy it into any Vue 3 + Element Plus project and you get
the full query / pagination / add / edit / delete flow.

```vue
<template>
  <es-crud-page
    ref="crudRef"
    :schema="schema"
    @dialog-open="handleDialogOpen"
    @dialog-confirm="handleConfirm"
    @delete="handleDelete"
  />
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import type { CrudPageSchema } from '@es-plus/vue3'
import { ElMessage } from 'element-plus'

// In-memory data source: in a real project, swap httpRequest for your API
type Row = { id: number; name: string; status: number; createTime: string }
const db = reactive<Row[]>([
  { id: 1, name: '张三', status: 1, createTime: '2024-01-01' },
  { id: 2, name: '李四', status: 0, createTime: '2024-02-01' }
])
const crudRef = ref()

// Form shared by the add/edit dialogs (with required validation)
const dialogFormItems = [
  { prop: 'name', label: '姓名', formtype: 'Input',
    formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] } },
  { prop: 'status', label: '状态', formtype: 'Select',
    dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
]

const schema: CrudPageSchema = {
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select',
      dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
  ],
  columns: [
    { prop: 'name', label: '姓名' },
    { prop: 'status', label: '状态' },
    { prop: 'createTime', label: '创建时间' }
  ],
  tableOptions: {
    border: true,
    rowkey: 'id',
    // Query filters live in formParams; return { data, total } and let configTableOut do the field mapping
    httpRequest: async ({ pageIndex, pageSize, formParams }: any) => {
      const kw = String(formParams?.name ?? '')
      const status = formParams?.status
      const list = db.filter((r) =>
        (!kw || r.name.includes(kw)) && (status === undefined || status === '' || r.status === status)
      )
      const start = (pageIndex - 1) * pageSize
      return { data: list.slice(start, start + pageSize), total: list.length, pageIndex, pageSize }
    },
    configTableOut: { tableData: 'data', total: 'total', current: 'pageIndex', pageSize: 'pageSize' }
  },
  toolbarBtns: [
    { name: '新增', type: 'primary', dialogKey: 'add' }
  ],
  operationColumn: {
    label: '操作',
    btns: [
      { name: '编辑', type: 'primary', dialogKey: 'edit' },
      { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除该员工吗？' }
    ]
  },
  dialogs: {
    add: { title: '新增员工', width: '460px', formItems: dialogFormItems },
    edit: { title: '编辑员工', width: '460px', formItems: dialogFormItems }
  }
}

// On edit, locate the row by "the row that opened the dialog" (the dialog form has no id)
let editingRow: Row | null = null
const handleDialogOpen = (key: string, row?: Row) => {
  if (key === 'edit') editingRow = row || null
}

const handleConfirm = (dialogKey: string, data: Record<string, unknown>) => {
  if (dialogKey === 'add') {
    db.push({
      ...(data as Row),
      id: Math.max(0, ...db.map((r) => r.id)) + 1,
      createTime: new Date().toISOString().slice(0, 10)
    })
    ElMessage.success('已新增（内存数据源，刷新即还原）')
  }
  if (dialogKey === 'edit' && editingRow) {
    Object.assign(editingRow, data)
    ElMessage.success('已保存（内存数据源，刷新即还原）')
  }
  crudRef.value?.refresh?.()
}

const handleDelete = (row: Row) => {
  const index = db.findIndex((r) => r.id === row.id)
  if (index > -1) db.splice(index, 1)
  crudRef.value?.refresh?.()
  ElMessage.warning('已删除（内存数据源，刷新即还原）')
}
</script>
```

:::tip Want to see it run
The [EsCrudPage example](/components/es-crud-page) on this site's component page is written in this self-contained style (46 lines of in-memory data),
so you can edit the config and watch the result; in the [Playground](/playground) you can also edit `formItems` / `columns` directly.
:::

---

## Multi-dialog mode (recommended)

v1.4+ recommends the explicit-declaration mode, which gives you full control over the mapping between buttons and dialogs:

### Full example

```vue
<template>
  <es-crud-page
    ref="crudRef"
    :schema="schema"
    @dialog-confirm="handleDialogConfirm"
    @dialog-cancel="handleDialogCancel"
    @btn-click="handleBtnClick"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { CrudPageSchema } from '@es-plus/vue3'
import ImportUploader from './ImportUploader.vue'

const crudRef = ref()

const schema: CrudPageSchema = {
  // ─── Query area ───
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'phone', label: '手机号', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select',
      dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] },
    { prop: 'createTime', label: '创建时间', formtype: 'DatePicker',
      attrs: { type: 'daterange', valueFormat: 'YYYY-MM-DD' } }
  ],
  formLayout: { labelWidth: '80px' },

  // ─── Table columns ───
  columns: [
    { prop: 'name', label: '姓名', width: 120 },
    { prop: 'phone', label: '手机号', width: 140 },
    { prop: 'status', label: '状态', width: 100 },
    { prop: 'createTime', label: '创建时间' }
  ],
  tableOptions: {
    border: true,
    stripe: true,
    apiParams: { url: '/api/users' }
  },

  // ─── Toolbar buttons ───
  toolbarBtns: [
    { name: '新增', type: 'primary', icon: 'Plus', dialogKey: 'add' },
    { name: '批量导入', icon: 'Upload', dialogKey: 'import' },
    { name: '导出', icon: 'Download', actionType: 'export' },
  ],

  // ─── Operation column ───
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

  // ─── Multi-dialog config ───
  dialogs: {
    add: {
      title: '新增用户',
      width: '600px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input',
          formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] } },
        { prop: 'phone', label: '手机号', formtype: 'Input',
          formItemOptions: { rules: [{ required: true, message: '请输入手机号' }] } },
        { prop: 'status', label: '状态', formtype: 'Select',
          dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
      ]
    },
    edit: {
      title: '编辑用户',
      width: '600px',
      formItems: [
        { prop: 'name', label: '姓名', formtype: 'Input' },
        { prop: 'phone', label: '手机号', formtype: 'Input' },
        { prop: 'status', label: '状态', formtype: 'Select',
          dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
      ]
    },
    approve: {
      title: '审批',
      width: '500px',
      formItems: [
        { prop: 'result', label: '审批结果', formtype: 'Radio',
          dataOptions: [{ label: '通过', value: 1 }, { label: '拒绝', value: 0 }] },
        { prop: 'remark', label: '备注', formtype: 'Input', attrs: { type: 'textarea', rows: 4 } }
      ]
    },
    import: {
      title: '批量导入',
      width: '500px',
      render: (h, { close, refresh }) => h(ImportUploader, {
        onSuccess: () => { close(); refresh(); ElMessage.success('导入成功') }
      })
    }
  }
}

// Dialog confirm handler
async function handleDialogConfirm(dialogKey: string, data: Record<string, unknown>) {
  switch (dialogKey) {
    case 'add':
      await fetch('/api/users', { method: 'POST', body: JSON.stringify(data) })
      ElMessage.success('新增成功')
      crudRef.value.refresh()
      break
    case 'edit':
      await fetch(`/api/users/${data.id}`, { method: 'PUT', body: JSON.stringify(data) })
      ElMessage.success('编辑成功')
      crudRef.value.refresh()
      break
    case 'approve':
      await fetch(`/api/users/${data.id}/approve`, { method: 'POST', body: JSON.stringify(data) })
      ElMessage.success('审批完成')
      crudRef.value.refresh()
      break
  }
}

function handleDialogCancel(dialogKey: string) {
  console.log(`弹窗 ${dialogKey} 取消`)
}

// Non-dialog button handler
function handleBtnClick(key: string, payload?: Record<string, unknown>) {
  if (key === 'export') {
    window.open('/api/users/export?' + new URLSearchParams(payload as any))
  }
  if (key === 'delete') {
    fetch(`/api/users/${payload?.id}`, { method: 'DELETE' })
      .then(() => { ElMessage.success('删除成功'); crudRef.value.refresh() })
  }
}
</script>
```

---

## Button-to-dialog binding mechanism

The core design idea: **a button declares which dialog it opens via `dialogKey`, and a dialog is referenced by buttons through its key.**

```
toolbarBtns[0].dialogKey = 'add'  ──→  dialogs.add
operationColumn.btns[0].dialogKey = 'edit'  ──→  dialogs.edit
operationColumn.btns[1].dialogKey = 'approve'  ──→  dialogs.approve
```

### Toolbar buttons (toolbarBtns)

```typescript
toolbarBtns: [
  // Click opens a dialog (dialogKey names the dialog key)
  { name: '新增', type: 'primary', icon: 'Plus', dialogKey: 'add' },
  
  // Click emits an event (actionType names the event key)
  { name: '导出', icon: 'Download', actionType: 'export' },
  
  // Confirm before clicking
  { name: '批量删除', type: 'danger', confirm: '确定批量删除选中项？', actionType: 'batchDelete' },
]
```

### Operation-column buttons (operationColumn)

```typescript
operationColumn: {
  label: '操作',
  width: 200,
  fixed: 'right',
  btns: [
    // Click opens a dialog and automatically passes the current row into it
    { name: '编辑', type: 'primary', dialogKey: 'edit' },
    
    // Confirm before clicking + emit the btn-click event
    { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除吗？' },
    
    // Dynamic hide (hidden: boolean / per-row function; the function returning true = hidden)
    { name: '审批', type: 'warning', dialogKey: 'approve',
      hidden: (row) => row.status !== 'pending' },

    // Conditional show/hide (P1-2d-2b: visibleWhen is JSONLogic, truthy = visible; model { ...row, row }, the same operator set as isHidden)
    { name: '通过', type: 'success', key: 'approve',
      visibleWhen: { '==': [{ var: 'row.status' }, 'pending'] } },
    
    // Custom click
    { name: '下载', click: (row, { refresh }) => downloadFile(row.fileUrl) },
  ]
}
```

To hide the operation column: set `operationColumn: false`.

---

## Dialog configuration (dialogs)

Each dialog is identified by a unique key and supports two content modes:

### Mode 1: form dialog (formItems)

Suitable for standard form scenarios such as add, edit, and approve:

```typescript
dialogs: {
  add: {
    title: '新增用户',
    width: '600px',
    formItems: [
      { prop: 'name', label: '姓名', formtype: 'Input',
        formItemOptions: { rules: [{ required: true, message: '请输入' }] } },
      { prop: 'email', label: '邮箱', formtype: 'Input',
        formItemOptions: { rules: [{ type: 'email', message: '格式错误' }] } }
    ],
    formLayout: { labelWidth: '80px' }
  }
}
```

### Mode 2: custom render (render)

Suitable for non-standard scenarios such as import/upload, detail preview, and complex interactions:

```typescript
dialogs: {
  import: {
    title: '批量导入',
    width: '500px',
    isHiddenFooter: true,  // hide the default footer buttons
    render: (h, context) => {
      // context: { row, model, registerRef, close, refresh }
      return h(ImportUploader, {
        onSuccess: () => {
          context.close()
          context.refresh()
        }
      })
    }
  },
  detail: {
    title: (row) => `${row?.name} 的详情`,  // dynamic title
    width: '800px',
    isHiddenFooter: true,
    render: (h, { row }) => h(UserDetail, { userId: row.id })
  }
}
```

### Dialog lifecycle

```typescript
dialogs: {
  edit: {
    title: '编辑',
    formItems: [...],
    onOpen: (row) => {
      console.log('弹窗打开，当前行:', row)
    },
    onConfirm: async (data, { close, refresh, row }) => {
      await api.updateUser(row.id, data)
      close()
      refresh()
    },
    onClose: () => {
      console.log('弹窗关闭')
    }
  }
}
```

### Custom dialog footer buttons

```typescript
dialogs: {
  review: {
    title: '审核',
    formItems: [...],
    configBtn: [
      { name: '取消', action: 'cancel' },
      { name: '拒绝', type: 'danger', action: 'custom',
        click: (_, { close }) => { rejectAction(); close() } },
      { name: '通过', type: 'primary', action: 'confirm' }
    ]
  }
}
```

---

## Events

| Event | Parameters | Description |
|-------|------------|-------------|
| `dialog-confirm` | `(dialogKey: string, data: Record<string, unknown>)` | Dialog confirm button clicked (after form validation passes) |
| `dialog-cancel` | `(dialogKey: string)` | Dialog cancel button clicked |
| `dialog-open` | `(dialogKey: string, row?: Record<string, unknown>)` | When a dialog opens |
| `btn-click` | `(key: string, payload?: Record<string, unknown>)` | Non-dialog button clicked |
| `query` | `(model: Record<string, unknown>)` | Query button clicked (carries the current query form model) |
| `row-click` | `(row: Record<string, unknown>)` | Table row clicked (consistent across all three renderers; vue3/vue2 pass through the native event, ADV translates it via a-table's `customRow`) |
| `add` | `()` | Add button clicked (backward compatible) |
| `edit` | `(row: Record<string, unknown>)` | Edit button clicked (backward compatible) |
| `delete` | `(row: Record<string, unknown>)` | Delete button clicked (backward compatible) |
| `view` | `(row: Record<string, unknown>)` | View button clicked (backward compatible) |
| `export` | `(model: Record<string, unknown>)` | Export button clicked (backward compatible) |
| `cell-edit` | `({ row, prop, value, oldValue })` | vxe inline-edit commit (on blur / row change): one event per changed cell, none when the value is unchanged |

---

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `schema` | `CrudPageSchema` | — | Complete CRUD page configuration (required) |
| `httpRequest` | `(params) => Promise<any>` | — | Custom HTTP request method |
| `autoLoad` | `boolean` | `true` | Whether to request data automatically on mount |

---

## Expose (component instance methods)

After obtaining the component instance through a `ref`, you can call:

| Method/Property | Type | Description |
|-----------------|------|-------------|
| `refresh()` | `() => void` | Refresh the table data |
| `getSelectedRows()` | `() => Record<string, unknown>[]` | Get the selected table rows |
| `openDialog(key, row?)` | `(key: string, row?: Record<string, unknown>) => void` | Open a dialog programmatically |
| `closeDialog(key)` | `(key: string) => void` | Close a dialog programmatically |
| `tableRef` | `Ref` | Internal EsTable instance |
| `formRef` | `Ref` | Internal EsForm instance |
| `queryModel` | `Record<string, unknown>` | Current query form model (reactive) |

```typescript
// Usage example
const crudRef = ref()

// Refresh data
crudRef.value.refresh()

// Open dialogs programmatically
crudRef.value.openDialog('add')
crudRef.value.openDialog('edit', { id: 1, name: '张三' })

// Get selected rows
const rows = crudRef.value.getSelectedRows()
```

---

## CrudPageSchema full type

```typescript
interface CrudPageSchema {
  // Query area
  formItems?: FormItemOption[]
  formLayout?: { labelWidth?: string | number; minFoldRows?: number }
  
  // Toolbar buttons
  toolbarBtns?: CrudBtnConfig[]
  
  // Table
  columns: TableColumn[]
  tableOptions?: Partial<TableOptions>
  pagination?: PaginationConfig
  
  // Operation column
  operationColumn?: OperationColumnConfig | false
  
  // Multi-dialog
  dialogs?: Record<string, CrudDialogConfig>
  
  // Backward compatibility (deprecated)
  actions?: CrudAction[]
  dialogFormItems?: FormItemOption[]
  dialogOptions?: Partial<DialogOptions>
  queryBtns?: BtnConfig[]
}
```

### CrudBtnConfig (toolbar buttons)

Inherits `BtnConfig` and extends it with:

| Property | Type | Description |
|----------|------|-------------|
| `dialogKey` | `string` | Dialog key to open on click |
| `actionType` | `string` | Semantic action type (the key of the `btn-click` event) |
| `confirm` | `string \| boolean` | Confirm prompt before clicking |

### OperationColumnConfig (operation column)

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `label` | `string` | built-in operation label | Column title (built-in `operation` label: Chinese by default, `Actions` under `en-US`) |
| `width` | `number \| string` | auto-calculated | Column width |
| `fixed` | `boolean \| 'left' \| 'right'` | `'right'` | Fixed direction |
| `btns` | `RowBtnConfig[]` | — | Row button list (required) |

### RowBtnConfig (row buttons)

| Property | Type | Description |
|----------|------|-------------|
| `name` | `string` | Button text |
| `key` | `string` | Button identifier (the key of the `btn-click` event) |
| `type` | `string` | Button type (primary/danger/warning etc.) |
| `icon` | `string` | Icon name |
| `permissionValue` | `string` | Permission code |
| `dialogKey` | `string` | Dialog key to open on click; automatically passes the current row data |
| `confirm` | `string \| boolean` | Confirm prompt before clicking |
| `hidden` | `boolean \| (row) => boolean` | Whether to hide (a function returning true = hidden; the config JSON supports booleans only, and per-row functions are for hand-written `CrudPageSchema` / SFC) |
| `visibleWhen` | JSONLogic expression object | P1-2d: conditional show/hide (truthy = visible; model `{ ...row, row }`; same operator set as `isHidden`; a malformed expression fails closed to hidden) |
| `click` | `(row, context) => void` | Custom click handler |

### CrudDialogConfig (dialog config)

| Property | Type | Description |
|----------|------|-------------|
| `title` | `string \| (row?) => string` | Dialog title (supports dynamic titles) |
| `width` | `string \| number` | Dialog width |
| `formItems` | `FormItemOption[]` | Form fields (simple mode) |
| `formLayout` | `{ labelWidth?, minFoldRows? }` | Form layout (column widths are decided by **field-level** `querySpan`/`formSpan`, not here) |
| `render` | `(h, context) => VNode` | Custom render (complex mode) |
| `configBtn` | `DialogBtnConfig[]` | Custom footer buttons |
| `isDraggable` | `boolean` | Draggable |
| `maxHeight` | `string \| number` | Maximum height |
| `fullscreen` | `boolean` | Fullscreen |
| `isHiddenFooter` | `boolean` | Hide the footer button area |
| `onOpen` | `(row?) => void` | Open callback |
| `onConfirm` | `(data, context) => void \| Promise` | Confirm callback |
| `onClose` | `() => void` | Close callback |

### DialogRenderContext (render function arguments)

| Property | Type | Description |
|----------|------|-------------|
| `row` | `Record<string, unknown>` | Row data passed when the dialog opens |
| `model` | `Record<string, unknown>` | Reactive form model |
| `registerRef` | `(name, el) => void` | Register a component ref |
| `close` | `() => void` | Close the dialog |
| `refresh` | `() => void` | Refresh the table |

### DialogActionContext (onConfirm arguments)

| Property | Type | Description |
|----------|------|-------------|
| `close` | `() => void` | Close the dialog |
| `refresh` | `() => void` | Refresh the table |
| `getRefs` | `(name?) => any` | Get component refs inside the dialog |
| `row` | `Record<string, unknown>` | Current row data |

---

## Backward compatibility

The legacy configuration (`actions` + `dialogFormItems`) is still available; the component converts it to the new format automatically:

| Legacy config | Auto-converted to |
|---------------|-------------------|
| `actions: ['add']` | `toolbarBtns: [{ name: 'Add', dialogKey: 'add' }]` |
| `actions: ['edit', 'delete']` | `operationColumn.btns: [{ name: 'Edit', dialogKey: 'edit' }, { name: 'Delete', confirm: '...' }]` |
| `actions: ['export']` | `toolbarBtns: [{ name: 'Export', actionType: 'export' }]` |
| `dialogFormItems: [...]` | `dialogs: { add: { formItems: [...] }, edit: { formItems: [...] } }` |

> The right column shows the built-in `en-US` button labels; under the default `zh-CN` locale the auto-generated names are the corresponding Chinese labels (the component's built-in locale table). The `delete` confirm prompt likewise comes from the built-in `deleteConfirm` text.

Legacy events remain compatible as well:

```typescript
// Legacy events still fire normally
@add → 点击新增按钮时
@edit → 点击编辑按钮时
@delete → 点击删除按钮时
@btn-click="(key, data)" → key='add-confirm' / 'edit-confirm'
```

---

## AI tool integration

### Generate with MCP Server

AI coding tools generate a complete EsCrudPage configuration through `generate_crud` (front door) — you only describe which fields each surface needs; routing and three-renderer compilation are handled by deterministic code. If you already hold a typed config, `generate_crud_from_config` (ADVANCED) passes it straight through and produces the same output.

```json
{
  "name": "UserManage",
  "apiUrl": "/api/users",
  "fields": [...],
  "toolbarBtns": [
    { "name": "新增", "type": "primary", "icon": "Plus", "dialogKey": "add" }
  ],
  "operationColumn": {
    "btns": [
      { "name": "编辑", "type": "primary", "dialogKey": "edit" },
      { "name": "删除", "type": "danger", "confirm": true }
    ]
  },
  "dialogs": {
    "add": { "title": "新增用户", "formItems": [...] },
    "edit": { "title": "编辑用户", "formItems": [...] }
  }
}
```

See the [MCP Server docs](/guide/mcp-server) and the [CLI docs](/guide/cli).

---

## FAQ

### Q: How do I get the row data after a dialog opens?

Operation-column buttons (`operationColumn.btns`) automatically pass the current row into the dialog when clicked. In `formItems` mode, the form is filled with the row data automatically. In `render` mode, access it via `context.row`.

### Q: How do I do async validation in a dialog?

Use the `onConfirm` callback; it fires only after form validation passes:

```typescript
onConfirm: async (data, { close, refresh, getRefs }) => {
  const form = getRefs('dialogForm')
  // The form has passed validate; submit directly
  await submitData(data)
  close()
  refresh()
}
```

### Q: How do I hide the operation column?

Set `operationColumn: false`:

```typescript
const schema = {
  columns: [...],
  operationColumn: false,  // do not show the operation column
  toolbarBtns: [...]
}
```

### Q: How do I mix old and new modes?

Mixing is not recommended. If any of `toolbarBtns`, `operationColumn`, or `dialogs` is provided, the component uses the new mode. Otherwise it derives from `actions` + `dialogFormItems`.

> **An empty `dialogs: {}` is the same as not writing it**: it does not mean "zero dialogs", and it does not switch the page into the new dialog mode — otherwise, after you fix `dialogs.add: null`, an empty record would be left behind, the page would enter multi-dialog mode without an `add` dialog, and the toolbar's Add button would become a dead button that cannot be opened. Declaring dialogs requires at least one key.

### Q: How do I control dialogs programmatically?

Call `openDialog` / `closeDialog` through the component ref:

```typescript
const crudRef = ref()

// Open the add dialog
crudRef.value.openDialog('add')

// Open the edit dialog and pass data
crudRef.value.openDialog('edit', { id: 1, name: '张三' })

// Close the dialog
crudRef.value.closeDialog('edit')
```

## Security boundary: function strings are code

- **Function source** in fields such as `formatter` / `render` / button `click` / `onConfirm` is spliced into the output verbatim by the generator (syntax-checked only) and ultimately executes in the host application; it is not JSON data, and there is no AST allowlist or runtime sandbox.
- Hand only **trusted config** to these fields: do not write strings from untrusted third parties, multi-tenant input, or public forms directly into `formatter` / `render` / `click`. AI-generated config should also be treated as "code pending review", not plain data.
- Declarative fields (`prop`, `label`, column/query/form configuration, `hidden` booleans, validation rules, etc.) are data; the JSON expression DSL is evaluated only through allowlisted operators and does not use `eval` / `new Function`.
- `verify_artifact` (an MCP tool) only checks file structure, safe relative paths, `target`/`mode`, SFC structure, and the host `compileLog` error signature; it is **not** a security audit and does not prove that config semantics or runtime results are correct.
- For the full facts and decisions see `docs/internal/security-boundaries-2026-12-19.md` in the repository (a maintainer document, not published with the site).
