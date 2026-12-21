---
title: 'FAQ'
route: '/guide/faq'
canonical: 'https://main.esplus-ai.com/guide/faq/'
source: 'es-plus-docs/src/docs/faq.en.md'
type: 'guide'
---
# FAQ

Real questions grouped by topic. Every answer points to something verifiable in the repository: the source where the problem lives, a command that actually runs, or a boundary hard-coded in the implementation. Each entry explains why things behave this way, rather than offering a workaround that papers over it.

## Installation and dependencies

### Why does installation need `--legacy-peer-deps`?

This repository is itself a monorepo: the root `package.json` carries both the `element-ui` (Vue 2) and `element-plus` (Vue 3) peer chains at once, and npm 7+ strict peer resolution rejects that outright, so the repository's install command is `npm install --legacy-peer-deps` (see `CONTRIBUTING.md`). As a consumer, a frontend project installs only one render target — `@es-plus/vue3` with `element-plus`, or `@es-plus/vue2` with `element-ui` — so you won't hit the same conflict.

### What is the relationship between `es-plus-ui` and `@es-plus/vue3`?

`es-plus-ui` was the package name before 1.4.0. Starting with 1.4.0 it was renamed `@es-plus/vue3`; `es-plus-ui@1.4.0` is kept only as a stub (re-exporting `@es-plus/vue3`) and is `npm deprecate`-flagged. New projects should install `@es-plus/vue3` directly; existing projects should update their imports according to the [Migration Guide](/guide/migration).

### Is vxe-table required?

No. `vxe-table` is an optional peer dependency: the Vue 3 side requires `>=4.5.0 <5.0.0`, the Vue 2 side requires `>=3.5.0 <4.0.0`, and both mark `vxe-table` as `optional` in `peerDependenciesMeta`. It is used only when an EsTable is configured with `engine: 'vxe'`; when it is not registered, the table renders an explicit notice instead of a blank screen or an error. See [High-performance vxe-table](/advanced/vxe-table).

### Which versions of Element Plus / Element UI are required?

`@es-plus/vue3` declares peers `vue ^3.2.0` and `element-plus ^2.2.0`; `@es-plus/vue2` declares `vue ^2.6.14 || ^2.7.0`, `element-ui ^2.15.0`, and `@vue/composition-api ^1.7.0`. The ranges live in each `packages/*/package.json`; the docs do not keep a second copy.

## Usage and configuration

### Can I avoid templates entirely and just provide JSON?

Yes — that is the whole point of the library. `EsCrudPage` takes one config (query fields, table columns, dialog fields, action buttons) and produces a complete page; `EsForm` / `EsTable` can be used on their own with the same field and column syntax. For the three integration modes (full registration, automatic on-demand import, manual on-demand import), see [Usage](/guide/usage).

### Why isn't field linkage working?

Linkage is the job of `reactions`, a **plain JSON rule array**, not callbacks: `dependencies` declares the model paths that trigger recomputation, `when` gates it, and `fulfill` writes `dataOptions` / `required` / `disabled` / `value`. Two common causes: first, whenever `fulfill.value` is present, `dependencies` is required — omitting it makes every model change recompute and overwrite manual user edits; second, `reactions` are **form-scoped** (the query form and the add/edit dialog), not table columns — to change values in a column, go through the dialog form. See [Advanced linkage composition](/advanced/linkage).

### How do I open a dialog? Do I have to write `el-dialog`?

No. `useDialog` is programmatic: pass `title`, `formItems`, and `configBtn` and you get a dialog with a form; `click` callbacks receive `close` and the other helpers. The hand-written `visible` state, `@close` reset, and button loading are all handled for you. See [useDialog dialogs](/advanced/use-dialog).

### How do I map code values to labels in table columns?

Use the column's `dataOptions` mapping instead of a chain of `v-if` in the template: `{ prop: 'status', label: 'Status', dataOptions: [{ label: 'Enabled', value: 1 }] }`. Empty values have their own placeholder handling, so you don't need a per-cell fallback.

## Permissions and i18n

### How do I configure button permissions?

Pass a `permission` function at install time (it receives a permission code and returns a boolean), then set `permissionValue` on the button: `{ name: 'Delete', permissionValue: 'user:delete', click: handleDelete }`. When `permission` returns false the button is hidden automatically — no manual `v-if`. It is honored in four places: EsForm's `configBtn`, EsTable's `options.configBtn`, table `columns[].btns`, and useDialog's `configBtn`. See [Permissions and i18n](/guide/permission-i18n).

### What happens if `permission` is not passed?

**Buttons/fields/columns that declare `permissionValue` are denied** (fail-closed), and a development-time warning is printed once per permission code. Elements without `permissionValue` are unaffected. So if you configured permissions and still cannot see a button, the first thing to check is whether `app.use(ESPlus, { permission })` was actually passed; if you really want to temporarily allow everything, pass `permission: () => true` explicitly.

### Do I need to refresh the page after permissions change?

No. The `permission` function is called on every render; once the permission set is made reactive (`reactive(new Set(...))`), additions and removals take effect automatically.

### How do I internationalize copy?

It is also configuration-driven: a field's `label` can be an i18n key, and so can a column header; at render time your app's own `$t` resolves it. Without vue-i18n, the literal text is output as-is. See [Permissions and i18n](/guide/permission-i18n) for the fallback rules and how to use it without vue-i18n.

## AI generation

### What if an AI-generated config fails to compile?

The three generation paths differ in reliability, so first confirm which one you used: `--from-config` (structured config → deterministic generator; compilability is guaranteed by construction) > `--ai` (LLM inference + Zod validation + up to 2 self-repairs) > the built-in keyword generator (fallback, good enough for prototypes only). On the `--ai` path, a missing SDK, missing key, or failed call **automatically degrades** to the built-in generator and prints which path actually ran; it never aborts. See [CLI Tool](/guide/cli).

### The AI output doesn't match what I asked — is the model just not smart enough?

First rule out the yardstick before blaming the model: saying "only query these fields" in natural language while the model assumes the remaining fields still appear in the table/form is the most common source of mismatch; spelling out the scope completely (which fields are in the query, which in the table, which in the dialog) helps far more than asking for it to "look nicer". The deterministic validation layer blocks invalid configs at the generation front door and gives a reason for each one; see [AI workshop](/ai-crud) and [Benchmark](/guide/benchmark).

### Can generation run in CI?

Yes. The generator emits compilable Vue files or JSON, and `es-plus create --from-config ./page.config.json -o ./src/views/x` is deterministic — the same config produces the same output every time, which makes it suitable for a pipeline. The natural-language leg needs an LLM; its cost and latency are on the caller, so it is not recommended for every build.

## Vue 2 and three renderers

### Can I still use ES-Plus in a Vue 2 project?

Yes. `@es-plus/vue2` is a second render target for the same schema, with peer support for `vue ^2.6.14 || ^2.7.0`. Official Vue 2 maintenance ended on 2023-12-31; that determines whether new projects should start on Vue 2, not whether existing projects can keep using it. See [Vue 2 Support Window](/guide/vue2-eol) for the support policy and risk boundaries, and the [Vue 2 Guide](/guide/vue2) for usage and differences.

### Does the same schema behave identically across all three renderers?

The **semantics** of fields, columns, dialogs, permissions, and i18n are consistent — that is what the repository guards with its cross-renderer contract (`packages/shared/src/contract.ts`). **Visuals** cannot be identical, because they render according to each side's component library (Element Plus / Element UI / Ant Design Vue) and its own design language. For Ant Design Vue differences and limits, see the [Ant Design Vue Adapter](/guide/adapter-antdv).

## Docs and site

### Why does one page have two URLs?

`/guide/x/` is a statically generated reading page built at build time (no scripts; the body is produced by the same renderer as the site, and it is the canonical URL); `/#/guide/x` is the interactive version (examples, search, table-of-contents highlighting). The site uses hash routing, so the latter is the app URL, while the former guarantees crawlers and AI tools can get the body. See [Getting Started](/guide/getting-started).

### Is there an English version of the docs?

Some pages are available in English: Getting Started, Installation, Global Config, Full-page CRUD Guide, Recipes, Why ES-Plus, MCP Server, CLI, Vue 2 Guide, Ant Design Vue Adapter, Migration Guide, Permissions & i18n, IDE Schema Setup, Go-Live Checklist, Changelog (English summary; the full generated entries remain in Chinese), FAQ, Compare & Moat, Benchmark, Roadmap & Versioning, Vue 2 Support Window, and Contributing. The remaining pages show an "untranslated" notice in the English UI and keep the Chinese body — an explicit notice is more honest than a silent fallback.

### Where do I report bugs or request features?

GitHub Issues: <https://github.com/liujiaao/es-plus/issues>. Include the version, the render target (`@es-plus/vue3` / `@es-plus/vue2` / `@es-plus/adapter-antdv`), and a minimal config snippet; an issue that reproduces directly is usually pinpointed in one round. For release cadence and versioning policy, see [Roadmap & Versioning](/guide/roadmap).

### How do I start contributing?

For the commands to clone, install, build, and run tests, plus each site's own build, see the [Contributing Guide](/guide/contributing). Run `npm test` and `npm run test:e2e` before submitting; the numbers we publish are guarded by scripts, so check the methodology in [Benchmark](/guide/benchmark) before editing copy.
