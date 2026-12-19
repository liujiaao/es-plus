---
title: 'Vue 2 Support Window'
route: '/guide/vue2-eol'
canonical: 'https://main.esplus-ai.com/guide/vue2-eol/'
source: 'es-plus-docs/src/docs/vue2-eol.en.md'
type: 'guide'
---
# Vue 2 Support Window

Vue 2 reached the end of official maintenance on 2023-12-31. That is a settled fact. It determines whether new projects should start on Vue 2 — not whether existing projects can keep using ES-Plus's Vue 2 render target. This page separates two things: what the repository **actually** supports today (verifiable), and why we still do it (with the costs written down).

## Official timeline

| Event | Date | What it means |
|---|---|---|
| Vue 2's last minor (2.7) released | 2022-07 | The Composition API entered Vue 2 itself; the `@vue/composition-api` plugin is no longer needed |
| Vue 2 enters maintenance mode | from 2023-01 | Security and critical-defect fixes only; no new features |
| Vue 2 **end of life** (EOL) | **2023-12-31** | No more official patches, including security fixes |

Vue 3 is the only version line that keeps evolving. This does not mean systems running on Vue 2 break the next day; it means any framework-level issue discovered from then on will have no one to fix it.

## What the repository actually supports today

These are facts you can read directly from `packages/vue2/package.json`:

| Item | Value |
|---|---|
| Package name | `@es-plus/vue2` |
| Vue peer range | `^2.6.14 \|\| ^2.7.0` |
| Element UI peer | `^2.15.0` |
| Composition API | `@vue/composition-api ^1.7.0` (required on Vue 2.6; not needed on Vue 2.7) |
| vxe-table | `>=3.5.0 <4.0.0` (optional peer, used only with `engine: 'vxe'`) |
| Relationship to Vue 3 | The same config schema; the cross-renderer contract is guarded by `packages/shared/src/contract.ts` and `npm run check:schema` |
| Test coverage | The three-renderer matrix in `npm run test:e2e` includes vue2 (both schema and sfc modes) |

The third renderer's docs site, Ant Design Vue, does not depend on Vue 2, but the main project's Vue 2 docs site (`es-eui`, Vue 2.6 + Element UI) itself runs on Vue 2 — if the Vue 2 render target broke to the point of being unusable, that site would be the first to show it.

## Generated output and composition pages (Vue 2.6)

Generator output (full-page CRUD / fragments / composition pages) is Vue 2.7-shaped, with fragments defaulting to TS: native on Vue 2.7 (set `typescript:false` or a TS loader); on Vue 2.6 it needs a build-time `vue$`→`@es-plus/vue2/vue26` mapping + `typescript:false` (option C, measured at es-eui `/demos/composition`); without the mapping it is as-is `not-runnable-as-is`. Hand-written `useComposition` on 2.6 needs `isRef` or a plain handle. See the [Vue 2 Guide](/guide/vue2) section "Running generated output on Vue 2.6 (C mapping)". P0 fixed @4 Page `components`, target inheritance, and `useComposition.isRef`.

## Vue 2.7 vs 2.6: the easiest pitfall

- **Vue 2.7**: the Composition API is built in. After upgrading to `@es-plus/vue2` 1.1.0+, **remove** `Vue.use(VueCompositionAPI)` from `main.js` — keeping it triggers a `setup()` double-run warning on Vue 2.7.
- **Vue 2.6**: `@vue/composition-api` must be installed (it is a peer dependency; without it the components' composition logic cannot run).

Both are covered in the Vue 2 section of [Installation](/guide/installation), in the same place as the peer version ranges.

## Why we still support Vue 2 — and the cost

**The reason**: a large body of existing systems is still on Vue 2 + Element UI (government/enterprise intranets, approval workflows, operations back offices). For those projects, "upgrading the framework" is not a technical choice; it is a rewrite nobody will approve. Letting them get the benefits of config-driven development **without changing frameworks** is the entire reason `@es-plus/vue2` exists.

**The cost, written down here**:

- Fixes can only land at this library's layer. For problems in Vue 2 or Element UI themselves, there is no upstream to rely on.
- The same bug has to be fixed twice (Vue 3 side and Vue 2 side). The cross-renderer contract can guarantee "consistent config semantics"; it cannot guarantee "one implementation".
- The ecosystem is shrinking: new tools will support Vue 2 less and less, and it is inevitable that some dependency will drop out first.

## When to migrate to Vue 3

Not "now", but when any one of the following becomes true:

1. A library you depend on stops supporting Vue 2 and has no replacement;
2. You need to fix an upstream defect in Vue 2 and upstream no longer accepts patches;
3. Your team is starting a new project in the same codebase, and the new project has no reason to start on Vue 2.

The migration path is **swap the render target, not rewrite the pages**: `@es-plus/vue3` and `@es-plus/vue2` consume the same config, so fields, columns, dialogs, and permissions are written the same way; what changes is the component library (Element UI → Element Plus) and the surrounding stack (routing, state, build). For package-name and API migration, see the [Migration Guide](/guide/migration); for Vue 2 usage and limits, see the [Vue 2 Guide](/guide/vue2).

## The boundaries of our commitment

- We do not promise a specific date for retiring `@es-plus/vue2` alongside Vue 2 — nobody can decide that day on behalf of users.
- We do not promise that the Vue 2 side will receive new capabilities that **only Vue 3 has**. New features land on the Vue 3 side and in the shared contract layer first; the Vue 2 side follows on the "config semantics" part.
- What we do promise: for as long as the Vue 2 render target exists, `npm test` and the three-renderer e2e matrix include it — it will not silently break without tests. For version cadence, see [Roadmap & Versioning](/guide/roadmap).

## Continue reading

- [Vue 2 Guide](/guide/vue2) — render-target differences and full examples
- [Migration Guide](/guide/migration) — package names, APIs, and Element UI → Element Plus
- [FAQ](/guide/faq) — the short answer to "Can I still use Vue 2?"
