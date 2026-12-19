---
title: 'Recipes'
route: '/guide/recipes'
canonical: 'https://main.esplus-ai.com/guide/recipes/'
source: 'es-plus-docs/src/docs/recipes.en.md'
type: 'guide'
---
# Recipes

Ten recipes you can copy directly: each gives **when to use it**, **the minimal working config**, **common mistakes**, and **what to change before going live**.
The configs in the recipes are the real shape of `StructuredCrudConfig` (or the composition / patch APIs) — you can feed them straight to `generateFromConfig` / `generate_scene`, or use them as the base for `es-plus patch`.

> Concept layers: `Essential` = you will use it on day one; `Advanced` = for permissions / approvals / multiple dialogs; `Escape hatch` = parts the generator does not cover, explicitly handed back to the host to write by hand (component nodes, `render` / `formatter` source strings).

---

## 1. Standard CRUD (list + query + add/edit/delete) [Essential]

**When to use**: 90% of admin list pages — query form, table, add/edit dialog, delete confirmation.

```json
{
  "name": "OrderManage",
  "apiUrl": "/api/orders",
  "fields": [
    { "prop": "no", "label": "订单号", "formtype": "Input", "inQuery": true, "inTable": true, "inForm": true },
    { "prop": "amount", "label": "金额", "formtype": "InputNumber", "inQuery": false, "inTable": true, "inForm": true },
    { "prop": "status", "label": "状态", "formtype": "Select", "inQuery": true, "inTable": true, "inForm": true }
  ],
  "actions": ["add", "edit", "delete"],
  "toolbarBtns": [{ "name": "新增", "key": "add", "type": "primary", "dialogKey": "add" }],
  "operationColumn": { "label": "操作", "btns": [{ "name": "编辑", "key": "edit", "dialogKey": "edit" }, { "name": "删除", "key": "delete" }] },
  "dialogs": {
    "add": { "title": "新增订单", "formItems": [{ "prop": "no", "label": "订单号", "formtype": "Input" }] },
    "edit": { "title": "编辑订单", "formItems": [{ "prop": "no", "label": "订单号", "formtype": "Input" }] }
  },
  "actionsDetail": {
    "add": { "request": { "method": "POST", "url": "/api/orders", "body": "form", "onSuccess": "refresh" } },
    "edit": { "request": { "method": "PUT", "url": "/api/orders/:id", "body": "form", "onSuccess": "refresh" } },
    "delete": { "request": { "method": "DELETE", "url": "/api/orders/:id", "onSuccess": "refresh" } }
  }
}
```

**Common mistakes**
- Writing only `fields` without `dialogs` / `operationColumn`: buttons have no dialog to open, and clicking "Edit" on the page does nothing.
- Using old `actions` conventions such as `type: "add"`; the new contract uses `toolbarBtns` / `operationColumn` + `dialogs`.
- Writing `apiUrl` as a full domain or omitting the `/api` prefix — the generated output concatenates URLs directly, and the convention is a path relative to the base address.

**What to change before going live**
- Replace `apiUrl` and `actionsDetail[*].request.url` with real endpoints; `:id` is filled from `rowkey` (default `id`).
- Add `permissions` or button-level `permissionValue` to write requests; add `confirm` to the delete button.
- Use `defineCrudService` to connect a real `httpRequest` (see recipe 10).

---

## 2. Read-only report (no writes) [Essential]

**When to use**: Pure query / analytics pages — read-only, with no add/edit/delete.

```json
{
  "name": "SalesReport",
  "apiUrl": "/api/reports/sales",
  "fields": [
    { "prop": "region", "label": "大区", "formtype": "Select", "inQuery": true, "inTable": true, "inForm": false },
    { "prop": "amount", "label": "销售额", "formtype": "InputNumber", "inQuery": false, "inTable": true, "inForm": false }
  ],
  "actions": ["export"],
  "toolbarBtns": [{ "name": "导出", "key": "export", "actionType": "export" }]
}
```

**Common mistakes**
- Writing `actions: []` or omitting `actions` on a read-only page → the schema does not pass (`actions` must be a non-empty array); for pure read-only use `["export"]` (or `["view"]` + a view dialog), and do not keep add/edit/delete.
- Keeping `actions: ["add","edit","delete"]` while deleting `dialogs` → the toolbar shows buttons but there is no dialog.
- Setting `inQuery: false` yet relying on the field in the query form for filtering — the query area only renders fields with `inQuery: true`.
- Displaying amounts/dates with `Input`, losing numeric/date formatting and range filtering.

**What to change before going live**
- Add `width`/`align`/`formatter` to `amount` as needed (`formatter` is an escape hatch, inlined only in SFC mode; schema mode degrades and warns).
- Add pagination to large lists: `pagination: { pageSize: 20, pageSizes: [10,20,50,100] }`.
- If the report endpoint is slow, check `tableOptions` loading/skeleton configuration and the host's loading copy.

---

## 3. Custom actions (approve / close / export) [Advanced]

**When to use**: Non-CRUD write actions, such as "Approve", "Close ticket", "Export".

```json
{
  "name": "TicketManage",
  "apiUrl": "/api/tickets",
  "fields": [{ "prop": "title", "label": "标题", "formtype": "Input" }],
  "actions": ["edit"],
  "operationColumn": {
    "label": "操作",
    "btns": [
      { "name": "编辑", "key": "edit", "dialogKey": "edit" },
      { "name": "关闭", "key": "close", "confirm": "确认关闭该工单？" }
    ]
  },
  "dialogs": { "edit": { "title": "编辑工单", "formItems": [{ "prop": "title", "label": "标题", "formtype": "Input" }] } },
  "actionsDetail": {
    "edit": { "request": { "method": "PUT", "url": "/api/tickets/:id", "body": "form", "onSuccess": "refresh" } },
    "close": { "request": { "method": "POST", "url": "/api/tickets/:id/close", "body": "row", "onSuccess": "refresh" } }
  }
}
```

**Common mistakes**
- Adding a button without `actionsDetail` → clicking only emits an event / sends no request; custom actions must declare a `request`.
- Picking the wrong `body: "row"` vs `body: "form"`: inline actions pass the current row with `"row"`; dialog submissions use `"form"`.
- Leaving `onSuccess` empty and expecting a default refresh: for write requests explicitly write `refresh` / `reload` / `patch-row` / `none`.

**What to change before going live**
- Action permissions: button `permissionValue` or a `permissions` mapping; the backend must also authorize — do not rely on front-end hiding.
- Failure messages and retries: `defineCrudService`'s `onError` three channels (transport / non-2xx / business code).
- Confirmation copy and danger styling for destructive actions (`type: "danger"`).

---

## 4. Multiple dialogs (independent fields / title / width per dialog) [Advanced]

**When to use**: Add, edit, view and approve each need different fields, or the dialog title/width needs separate control.

```json
{
  "name": "ContractManage",
  "apiUrl": "/api/contracts",
  "fields": [
    { "prop": "title", "label": "合同名", "formtype": "Input" },
    { "prop": "amount", "label": "金额", "formtype": "InputNumber" },
    { "prop": "remark", "label": "备注", "formtype": "Input" }
  ],
  "actions": ["add", "edit", "view"],
  "toolbarBtns": [{ "name": "新增", "key": "add", "dialogKey": "add", "type": "primary" }],
  "operationColumn": {
    "label": "操作",
    "btns": [
      { "name": "查看", "key": "view", "dialogKey": "view" },
      { "name": "编辑", "key": "edit", "dialogKey": "edit" }
    ]
  },
  "dialogs": {
    "add": { "title": "新增合同", "width": "640px", "formItems": [{ "prop": "title", "label": "合同名", "formtype": "Input" }] },
    "edit": { "title": "编辑合同", "width": "640px", "formItems": [{ "prop": "title", "label": "合同名", "formtype": "Input" }, { "prop": "amount", "label": "金额", "formtype": "InputNumber" }] },
    "view": { "title": "合同详情", "width": "520px", "formItems": [{ "prop": "title", "label": "合同名", "formtype": "Input" }, { "prop": "amount", "label": "金额", "formtype": "InputNumber" }, { "prop": "remark", "label": "备注", "formtype": "Input" }] }
  }
}
```

**Common mistakes**
- Using the old `dialogFormItems` to share fields across all dialogs — the legacy mode lands in `irLosses`, and per-dialog fields cannot diverge.
- Dialog key and `operationColumn.btns[].dialogKey` spelled inconsistently → clicking the button opens no dialog.
- Forgetting that a `view` dialog is read-only by default: provide read-only fields/disabled state per the generator convention, or customize in the host.

**What to change before going live**
- Check each dialog's `formItems` against the API fields (especially whether `edit` needs an `id`).
- Read-only view dialog field widths/disabled state and copy (`title`, `width`, `fullscreen`).
- Do not hard-code pixel `width` in a way that hurts mobile: small screens still follow the dialog component's responsive handling.

---

## 5. Master-detail / composed page (table + form + dialog) [Advanced]

**When to use**: One page needs multiple independent pieces (query form + list + edit dialog), or custom layout/wiring is needed.

```ts
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'

// Fragment components are handed to the runtime via template refs: useComposition takes artifact + ref (scene/intent are generator inputs)
const filterRef = ref(null)
const ordersRef = ref(null)
const editRef = ref(null)

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit'] },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑订单' },
  },
  // Page events (submit → save, etc.) must be received by the host; a missing emit throws during setup
  emit: (event, payload) => console.log(event, payload),
})
// Template: <EsForm ref="filterRef" /> <EsTable ref="ordersRef" @row-action="page.rowActionHandlers.orders" /> <EsDialog ref="editRef" />
// Row button key=edit → opens the edit dialog automatically; query/reset/dialog success wire to the table per the runtime contract
```

**Common mistakes**
- Forcing full-page CRUD apart into manual `generate_table` + `generate_form` + hand-written `useComposition` — for standard CRUD use `generate_scene(scene:'crud')` directly; use composition only for multi-block / custom layouts.
- Node `id` does not match the row button `key` → default wiring will not connect the button to a dialog; only explicit `wires` overrides it.
- Multiple tables without `role: 'master'` → the data channel escalates to page events (the master table is not guessed); declare master when derived wiring is needed.

**What to change before going live**
- Check that `debug.resolution.defaultTableId` / `debug.wiring` match expectations (`useComposition({ debug: true })` is what returns the three `debug` views).
- Adjust which table refreshes after dialog success and the row-action arguments (`to.model`) to match the real API.
- With `behavior: 'ui-only'` the host sends requests itself: confirm the query/submit/reset event handlers are all wired.

---

## 6. Hand-written component embedded in a composed page (component; slot/layout are generator-side) [Escape hatch]

**When to use**: Blocks the generator does not cover — charts, rich text, custom toolbars — composed on the same page as fragments.

```ts
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'

const filterRef = ref(null)
const chartRef = ref(null)

const page = useComposition({
  nodes: {
    filters: { artifact: 'form', ref: filterRef },
    // Hand-written component: artifact:'component' + ref + manifest (bind page.componentHandlers.chart in the template)
    chart: {
      artifact: 'component',
      ref: chartRef,
      manifest: { exposes: ['refresh'], emits: ['point-click'] },
    },
  },
  emit: (event, payload) => console.log(event, payload),
})
// Template: <HostChart ref="chartRef" @point-click="page.componentHandlers.chart['point-click']" />
// Generator side (generate_composition / composition@4) uses kind:'component'|'slot' + importFrom + layout;
// do not pass generator node shapes straight to useComposition.
```

**Common mistakes**
- Passing generator-side `kind:'component'|'slot'` / `importFrom` / `layout` straight to `useComposition` → the runtime only accepts `{ artifact:'component', ref, manifest }` (hand-written page); hand generator-side nodes to `generate_composition`.
- `manifest.exposes` / `emits` do not match the actual component → wiring cannot call methods and events are not emitted upward.
- On the generator side, `importFrom` written as a URL / drive letter / `..` is rejected (only `@/...` or `./...` are accepted); `slot` nodes generate no logic, so the generated page/host must provide slot content.

**What to change before going live**
- Confirm `HostChart`'s `ref`-exposed methods and `emits` names (`defineExpose` / `defineEmits`); the template ref is already bound.
- When a component emit has no wire it escalates to a page event `<node>:<emit>` — remember to listen in the host; conditional generator-side wiring uses `wire.guard` (a JSONLogic subset).
- In the generator-side layout, every node must appear exactly once in `regions[].children`; `@slot` at most once.

---

## 7. Host-reserved region + regeneration (handoff@1) [Advanced]

**When to use**: A generated page needs a region the host maintains itself (such as a custom toolbar) that is not overwritten on regeneration.

```ts
import { emitSceneArtifact } from '@es-plus/shared'

// intent: CrudIntent (same intent / surfaces table as generate_scene)
// ① Generate a page with a host region (toolbar): Page.vue in files carries // __esPlusHandoff
const first = emitSceneArtifact({ scene: 'crud', intent, handoff: true })
// ② Regenerate from base: the host region is preserved byte-for-byte and managed regions are regenerated (base = the last accepted full page source)
const pageSource = first.envelope?.files.find((f) => f.path === 'Page.vue')?.code ?? ''
const next = emitSceneArtifact({ scene: 'crud', intent, handoff: { enabled: true, base: pageSource } })
// Equivalent MCP call: generate_scene({ scene: 'crud', intent, handoff: true }) / { ..., base: pageSource }
```

**Common mistakes**
- Hand-editing a **managed** region and then regenerating with the old `base` → `region-modified` (this is overwrite protection, not a bug).
- Editing a **host** region without updating the `base` file → the host region gets overwritten back by the old `base`; save it as the new base after editing.
- Taking over the whole page with `esplus_eject` and still expecting regeneration to overwrite it → returns an `ejected` conflict; release the takeover first.

**What to change before going live**
- Keep the `// __esPlusHandoff` metadata and host-region markers in the file (do not delete them by hand); verify regions claimed by `esplus_claim` before deploying.
- Confirm the host's `base` comes from the "last accepted" page source (including host edits).
- When the regeneration flow integrates `patch@1`, run the `stale-base` check before writing to disk.

---

## 8. Incremental changes (patch@1 + stable field `$id`) [Advanced]

**When to use**: Change a column / add an action on an existing config, and want to distinguish "rename" from "add/remove".

```ts
import { applyConfigPatch } from '@es-plus/shared'

// currentConfig = StructuredCrudConfig from the previous round; lastNextHash = nextHash from the previous result
const res = applyConfigPatch(currentConfig, [
  { op: 'replace', path: '/config/fields/0/prop', value: 'orderNo' },
  { op: 'add', path: '/config/fields/-', value: { $id: 'f-remark', prop: 'remark', label: '备注', formtype: 'Input' } },
], { baseHash: lastNextHash })

if (res.status === 'applied') lastNextHash = res.nextHash
// res.fieldDiff.renamed: prop changes for the same $id; without $id it is still remove + add
```

**Common mistakes**
- Overwriting without `baseHash` → concurrent edits are lost; a mismatched `baseHash` returns `stale-base` and no new config.
- Using the same `$id` on two different `prop`s → ambiguous, not attached; on rename, update both `fields` and dialog `formItems`.
- Writing `$id` into `pageSchema` as a render key — it only enters `CrudPageIR` / `fieldDiff`, never rendering.

**What to change before going live**
- Add `$id` to fields that need stable tracking (especially fields renamed across patch versions).
- Consumers should check `fieldDiff.renamed` rather than `added/removed` to trigger migrations.
- Re-run `check:patch-roundtrip` / `check:artifact-ref` to confirm the golden round-trip and provenance match.

---

## 9. Permissions and i18n [Advanced]

**When to use**: Buttons/fields need to show or hide by permission code or permission set; the UI needs Chinese/English switching.

```json
{
  "name": "EmployeeManage",
  "apiUrl": "/api/employees",
  "fields": [
    { "prop": "name", "label": "姓名", "formtype": "Input", "permissionValue": "employee:view" },
    { "prop": "salary", "label": "薪资", "formtype": "InputNumber", "inTable": true, "inForm": false }
  ],
  "actions": ["edit"],
  "operationColumn": {
    "label": "操作",
    "btns": [
      { "name": "编辑", "key": "edit", "permissionValue": "employee:edit", "dialogKey": "edit" }
    ]
  },
  "dialogs": { "edit": { "title": "编辑员工", "formItems": [{ "prop": "name", "label": "姓名", "formtype": "Input", "permissionValue": "employee:edit" }] } }
}
```

**Common mistakes**
- Putting the permission code in `label` or a comment instead of `permissionValue` / `permissions`; nothing is hidden at runtime.
- Only hiding the button on the front end while the backend does not authorize; dangerous actions must be validated server-side.
- `labelKey` does not match the global `t()`: `labelKey` takes precedence over `label`; do not write `labelKey` without i18n.

**What to change before going live**
- Check permission codes match the backend; do not create a conflict between the `permissions` mapping (action → permission code) and button `permissionValue`.
- Match i18n copy against `labelKey`; after switching language, request method/url must not change (the generator guarantees it; spot-check during acceptance).
- Keep field-level visibility (`permissionValue`) and `isHidden` conditional visibility distinct: permissions are RBAC, conditions are business state.

---

## 10. Connect a real backend (`defineCrudService` + three error channels) [Essential]

**When to use**: Take a generated page from "it runs" to the real API — declare one `transport` + response mapping + `onError`, and produce the `httpRequest` / `apiParams` / `configTableOut` trio (and unify the three error channels), instead of hand-assembling `formParams` on every page.

```ts
import { ElMessage } from 'element-plus'
import { defineCrudService } from '@es-plus/vue3'

const service = defineCrudService({
  baseUrl: import.meta.env.VITE_API ?? '/api',
  resource: '/orders', // list/create = /orders; update/remove = /orders/:id
  rowkey: 'id',
  response: { total: 'total', tableData: 'list', pageSize: 'pageSize', current: 'pageIndex' },
  // transport receives normalized requests only: list query/pagination/sort are already merged into query; write request body is in data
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
  // Three failure classes (transport / http / business) are normalized into CrudServiceError; write toasts/reporting here only
  onError: (err) => {
    if (err.kind === 'transport') ElMessage.error('网络异常，请重试')
    else if (err.kind === 'http') ElMessage.error(`请求失败（${err.status}）`)
    else ElMessage.error(err.message || '操作失败')
  },
})
// Global: app.use(ESPlus, { httpRequest: service.httpRequest })
// Table: tableOptions: { ...service.tableOptions } (apiParams + configTableOut); IR: service.requestSpec('list' / 'add' / ...)
```

**Common mistakes**
- Passing the old trio `httpRequest` / `apiParams` / `configTableOut` straight to `defineCrudService` → it errors on the missing `transport`; it **takes** `transport` + a `response` mapping and **produces** that trio (`service.httpRequest` / `tableOptions` / `requestSpec`).
- Hand-assembling `formParams` / `pageIndex` / `pageSize` in business code, bypassing `defineCrudService`'s unified convention.
- Writing the response mapping as a dotted path (it does recursive lookup by field name and does not support `a.b`); confirm the real response structure before filling `response`.
- Treating business failure codes as success: the `CrudServiceError.kind` received by `onError` distinguishes transport / http / business (with `status` / `code`).

**What to change before going live**
- Check `baseUrl` / `resource` / `response` against the real API; add auth headers uniformly in `transport` (e.g. `Authorization`).
- Wire the outputs into the page: `app.use(ESPlus, { httpRequest: service.httpRequest })`, `tableOptions: { ...service.tableOptions }`, and `service.requestSpec(...)` for `:ir`'s `data.write`.
- Carry error copy and traceId (if any); put retries in the `transport` layer, not recursive calls in the button.
- Smoke test: query, add, edit, delete once each, and confirm the table refresh strategy (`refresh` / `reload` / `patch-row`) behaves as expected.
