---
title: 'Compare & Moat'
route: '/guide/comparison'
canonical: 'https://main.esplus-ai.com/guide/comparison/'
source: 'es-plus-docs/src/docs/comparison.en.md'
type: 'guide'
---
# Compare & Moat

Choosing a tool is never "which one is better" — it is "whose boundaries fit your project." This page compares structures, verifiable numbers, and honest boundaries; it does not declare a winner. Every category states where it is stronger, because a comparison that skips that part is not worth reading.

> **Method**: numbers about ES-Plus come from in-repo measurements (`docs/brand/one-config-diff.json`, `docs/cases/cases-metrics.json`, `docs/tri-render/pairs.json`), `__tests__/golden/last-accuracy.json`, and guards/eval. External projects are described by public positioning and delivery shape only — no versions, performance numbers, or star counts (they go stale; read the vendor's docs). External positioning was checked **2026-12-18** (not re-checked online for this revision; re-verify fast-crud's multi-UI support and Avue's AI development capability against official docs before release).
>
> **Status key** (single source: `docs/product/capability-map.json`, updated 2026-12-21): 37 capabilities = **verified 25 / partial 4 / roadmap 1 / not-supported 7**. The five partial/roadmap items are `crud-backend` (no real-backend integration demo), `composition-three-end` (Vue 2 / es-eui cannot run composition pages as-is), `composition-ai` (no frozen `origin=ai` composition case), `migration-vue2` (limited migration scope), and `perf-benchmark` (no render-performance harness yet). Full per-item boundaries: in-site `/capabilities`.

## Positioning at a Glance

| Option | Delivery shape | Coupling to your app | Scope | Same config across three renderers? |
| --- | --- | --- | --- | --- |
| **ES-Plus** | Component library + config schema (JSON) + generation/verification toolchain | Installed into an existing Vue app, adopted incrementally; config can also be AI-generated | Full-page CRUD + free composition (multi-block / bounded layouts: stack/grid/tabs + component/slot + `useComposition`) | Yes (Element Plus / Element UI / Ant Design Vue; same config / same pageSchema runs, adapters differ, visuals follow the UI library) |
| Hand-written | Your own templates and handlers | None | Whatever you write | No |
| Admin templates / scaffolds (vue-element-admin, vue-pure-admin, vben, soybean, Ant Design Pro-class) | Cloneable admin project | Fork the whole project | Admin shell + router / permissions / layout + sample pages | No |
| Config-driven CRUD / form engines (fast-crud, Avue, form-create, Formily-class) | Config-driven CRUD/table/form frameworks (fast-crud et al. support multiple UIs) | Installed, deeper framework coupling | CRUD / tables / forms (usually one stack or an adapter; Formily goes deeper on forms) | Not the same contract (check vendor docs; not equivalent to this repo's same-schema Vue2/Vue3/AntDV + composition + AI verification loop) |
| Low-code / whole-page DSL / internal tool platforms (amis, Appsmith, ToolJet-class) | Whole-page JSON DSL / visual builder platform | Renderer or platform is its own ecosystem | Whole-page low-code, arbitrary pages / internal tools | No (own component/platform system) |
| **AI page / frontend generators** (OpenUI, bolt.diy, onlook, screenshot-to-code, v0/Lovable-class) | NL/screenshot → UI or full-stack code | New project / standalone generation, or manual copy into an existing app | Arbitrary UI / full-stack prototypes / design exploration | No (free code, not one config across three ends) |
| General coding agent + existing UI libraries (Claude Code / Cursor / Codex + Element Plus / AntDV) | Writes templates/components directly in your app | Embedded in your app | Any page | No (no ES-Plus contracts/three-end/verification loop; complementary to ES-Plus) |
| In-house platform | Your own form/table/generation platform | 100% yours | Depends on investment | Depends |

## Current Capabilities and Honest Boundaries (read this first)

**What holds today**:

- **Two tracks**: full-page CRUD (`StructuredCrudConfig` / `surfaces` intent → `generate_scene({ scene: 'crud' })` / `generate_crud_from_config` → `Page.vue` + `CrudPageSchema` + `CrudPageIR` + `artifact@3`) and free composition (`composition@4` + `useComposition`; `layout` = stack/grid/tabs; component/slot/wires/guard). In-site `/two-routes`, `/demos/crud`, `/demos/composition` have live examples and e2e.
- **Verifiable-delivery contracts**: `artifact@3` (SHA-256 / regionHashes / generator contracts), `patch@1` (`$id` / `stale-base` / `fieldDiff`), `host-protocol@1`, `verify_artifact`, `handoff@1` (**full-page CRUD only**), debug views; `read_page`; MCP tool surface 23 tools / 17 front-door (shipped in 2.1.0).
- **Three renderers**: same config / same `pageSchema` runs on Vue 3 + Element Plus, Vue 3 + Ant Design Vue, and Vue 2 + Element UI; behavior/structural contracts match; wrappers/events/components adapt; **visuals follow the component library**.
- **Engineering evidence**: 187 `check:*` scripts (`check:guard-wiring`: 179 in the consistency chain / 5 workflow / 3 registered exceptions; the guard index under `docs/internal/GUARDS-INDEX.md` is kept current by `npm run check:guards-index`), browser e2e (tracks, AI gallery, subsites), four eval metrics with a fixed baseline, single-source docs across three sites.

**Boundaries you must know**:

- **Not "one import apart," not "identical UI," not "byte-identical code"**: tri-render medians are AntDV ~17 lines / Vue2 ~78 lines; capabilities differ (`virtual` is Vue 3 only, `editConfig` is vxe only; AntDV / Vue2 have no virtual scrolling); Vue 2.6 composition runs through the verified C mapping (next bullet); P0 fixed @4 `Page` `components` and target inheritance.
- **es-eui (Vue 2.6.14 + `@vue/composition-api` 1.7.2) cannot run composition pages as-is**: `compat.json` measures `not-runnable-as-is`; Vue 2 generated pages are Vue 2.7-shaped Options API pages + composition-api fragments (TS by default). **Option C is implemented and measured**: es-eui stays on 2.6, maps `vue$` → `@es-plus/vue2/vue26` at build time and sets `typescript:false`; `/demos/composition` runs for real (withMapping verified, `subsites.spec.ts`). Vue 2.7 is native and likewise needs TS handling. P0 fixed the missing @4 `Page` `components`, target inheritance and `useComposition.isRef`. The capability map keeps `composition-three-end` as `partial` (2.6 needs mapping; not out-of-the-box).
- **Handoff is full-page CRUD only**: `esplus_claim` / `esplus_eject` return `[no-handoff-meta]` on composition pages; composition takeover is `read_page` (returns `kind: 'composition'` + `compositionPlan`; no surfaces projection, no single-page IR) → edit plan → regenerate, or maintain source. `patch@1` / `$id` do not apply to composition pages or source.
- **Composition is not a canvas**: only stack/grid/tabs + component/slot; `component` is opaque and not introspected; at most one `@slot` per page; at most one form per page; `crud` nodes cannot participate. No free canvas / BI dashboard / drag-and-drop builder / multi-page shell.
- **No admin shell**: no login, menu, layout, route guards, or multi-page router generation; `create-es-plus` is a sample scaffold, not an admin-shell generator. Use an admin template for the shell.
- **Not supported**: form arrays / sub-forms (one level of `children` only), mobile card mode, strict keyboard grids, pixel-identical three-end visuals, UI stacks other than the three, arbitrary NL → arbitrary UI, business-correctness guarantees, cross-request transactions / backend auth.
- **Migration boundary**: package rename, vanilla Element → ES-Plus config, and Vue 2 EOL guidance only; `ingest_schema` accepts OpenAPI JSON / JSON Schema / TypeScript interfaces / SQL DDL / sample JSON; **no auto-migration of other CRUD frameworks or existing SFC shells/routers/UI libraries**. "Reusable business config" is not "zero-cost migration."
- **Release state**: `master` is preparing 2.2.1 (only `@es-plus/shared` 2.2.1 adds the npm README; not yet published to npm). The latest published release is still the **2026-12-28 2.2.0 batch** (`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` 2.2.0, `@es-plus/core` 1.7.0, `@es-plus/vue3` 1.11.0, `@es-plus/vue2` 1.8.0, `@es-plus/adapter-antdv` 1.8.0; `create-es-plus` stays 0.2.0). npm latest `@es-plus/mcp-server` 2.2.0 ships **23 tools / 17 front-door**; `@es-plus/shared` 2.2.0 includes `verifyArtifact` / `es-plus.evidence@1`, `es-plus.spec@1` / `es-plus.design@1`, and the CLI adds `es-plus verify` / `es-plus intake`; the capability ledger is on the site; 46 public contract types and three-end SSR/loading parity shipped in 2.2.0; 0 pending changesets. Vue2 composition still follows the capability map's `composition-three-end` = partial (2.6 needs mapping; not out-of-the-box); two-track demos and AI cases ship with the same three-site build. See [Installation](/guide/installation) and [Roadmap](/guide/roadmap).

## vs. Hand-Written Code

The cost of hand-written code isn't difficulty; it's that it is **repetitive but not mechanical**. Two implementations of the same feature were measured line by line (same scope, no ellipses, no stubs; `lines` = non-empty lines, config cost not hidden):

| Scenario | Vanilla | ES-Plus | Change | Event bindings | Custom functions | `v-if` branches |
| --- | --- | --- | --- | --- | --- | --- |
| Query + table + pagination + inline view | 123 lines | 77 lines | −37.4% | 7 → 1 | 6 → 2 | 2 → 0 |
| Code-value column: labels + empty placeholder | 36 lines | 43 lines | **+19.4%** | 0 → 0 | 1 → 0 | 3 → 0 |

The second row is a deliberate counterexample: **config can be longer than hand-written code for small cases**. Three code values and an empty placeholder via `dataOptions` add a few lines of JSON compared with three `v-if`s; in exchange, branches go to zero and codes are centralized. If your page has one status column, hand-writing is faster — no marketing can cover that up.

A different metric (template + event glue, excluding data structures in `<script>`):

| Metric | Vanilla | ES-Plus | Change |
| --- | --- | --- | --- |
| Template + event glue | 115 lines | 27 lines | −76.5% |
| Whole file (incl. blank lines and data) | 151 lines | 90 lines | −40.4% |

The gaps differ because the whole-file denominator includes the schema itself. **Quoting −76.5% alone would be dishonest**; the home-page stat carries its metric. Re-run with `npm run one-config:gen`; the three-column comparison (vanilla / hand-written es-plus / AI output) is in-site at `/native-vs-ai`, sourced from `npm run cases:metrics`.

**Where it is stronger / when to choose it**: with one or two forms, or a single status column, hand-writing is faster; teams that won't adopt a config layer can just use Element.

## vs. Admin Templates / Scaffolds (incl. vben, soybean, Ant Design Pro-class)

The difference is **delivery shape**, not features. Those projects give you a running admin (login, layout, permission routes, sample pages) to clone and modify; their value is "up and running in a week." The cost: every business page is still hand-written, and template upgrades drift from the UI library's release cadence.

**Where they are stronger**: new projects that need an admin shell, login, menu, permission routes, theming, and layout — templates/scaffolds are faster and more complete; ES-Plus deliberately does not provide these.

ES-Plus is a library, not a shell. Inside an existing app it replaces the form + table + dialog chain while everything else stays; using an admin template for the shell and ES-Plus for business CRUD is a common combination. If you need the login page, route guards, and layout from scratch, templates remain the faster start.

## vs. Config-Driven CRUD / Form Engines (fast-crud, Avue, form-create, Formily-class)

**Where they are stronger**: fast-crud / Avue have mature config-driven CRUD/table ecosystems and examples; fast-crud et al. already support multiple UIs, so **"multi-UI" alone is not a moat**; Avue has deep Vue 2/3 admin experience (its AI development capability is per official docs; re-check as of 2026-12); Formily / form-create go deeper on **forms** — field protocols, layout systems, custom widget integration, designers.

**How ES-Plus differs**:

- ES-Plus combines "full-page CRUD chain + free composition + three-end same config + verifiable AI delivery": one field config drives query, table, and dialog; permissions/i18n/actions/requests follow the same chain; `reactions` / `wires` are JSON, not callbacks.
- "Three-end" is more than "multi-UI adapter": the same config / `pageSchema` runs on Vue 3 + Element Plus, Vue 3 + Ant Design Vue, and Vue 2 + Element UI; wrappers/events/components adapt, and capability differences are listed in the matrix. **Note: es-eui is Vue 2.6 + composition-api**: runtime / hand-written Options API and the C-mapped generated composition page run; generated output is not "copy and run" as-is (2.7 shape + TS); the composition track's three-end claim is bounded accordingly.
- AI is not just "let AI write config": the published 23 tools (17 front-door) + deterministic compile + `artifact@3` fingerprints + `patch@1`/`$id` reviewable diffs + `host-protocol@1`/`verify_artifact` + handoff/eject (full-page CRUD only) + eval/claim ladder, aiming at "generated output can be reviewed, patched, verified." That tool surface and those contracts shipped in 2.1.0.

**When to choose them**: forms are 90% of the work and tables are secondary → Formily-class; you only need single-stack config CRUD and don't care about Vue2/Vue3/AntDV or AI verification → fast-crud/Avue are more mature; you need a low-code platform / visual builder → amis/platform-class.

## vs. Low-Code / Whole-Page DSL / Internal Tool Platforms (amis, Appsmith, ToolJet-class)

amis describes a **whole page** in JSON with its own component suite and visual builder, suited to "let non-frontend people configure pages"; Appsmith/ToolJet are internal-tool platforms. **Where they are stronger**: whole-page/arbitrary orchestration, visual building, platform delivery, backend/data-source integrations.

ES-Plus is not a platform and does not ship its own components: it renders on Element Plus / Element UI / Ant Design Vue, which is the precondition for the same schema across three ends, and means your design system, theme, and i18n stay with the UI library — no second system. The cost is narrower coverage: full-page CRUD + bounded composition (stack/grid/tabs + component/slot), **no free canvas / BI dashboards / drag-and-drop builder / platform**.

**Where it is stronger / when to choose it**: arbitrary non-CRUD layouts, dashboards, visual builders, or self-service page building by non-frontend users → platform-class.

## vs. AI Page / Frontend Generators (OpenUI, bolt.diy, onlook, screenshot-to-code, v0/Lovable-class)

**Where they are stronger**: NL/screenshot → arbitrary UI or full-stack code; fast starts, strong design exploration, smooth visual iteration; not limited to admin CRUD and not requiring a specific config system. For marketing pages, prototypes, and non-Vue/non-admin projects they are often the better fit.

**How ES-Plus differs**: it does not generate free code; it constrains natural language to **config/intent** and compiles deterministically into pages that are runnable, diffable, verifiable, and renderable on three ends. The emphasis is "reviewable, patchable, reversible, CI-friendly, fits an existing Vue admin app." **It is not a replacement for arbitrary UI generation**; for design exploration, free-form UI, or React projects, use an AI generator or coding agent.

## vs. General Coding Agent + Existing UI Library (the most realistic alternative)

**Where it is stronger**: no new framework, direct template code, any page; Claude Code / Cursor can already write runnable CRUD pages, and their ecosystem moves fastest.

**How ES-Plus differs**: it turns "model writes config/intent only → deterministic compile → artifact/patch/verify/host → eval/claim" into an auditable pipeline, adding constraints for three-end consistency, field/permission/i18n contracts, reproducibility, and handoff/takeover. **They are complementary**: the host LLM handles semantics; ES-Plus is the tool provider and landing layer. ES-Plus itself does not call an LLM. Merging AI output remains a human and host-project responsibility.

**Boundaries**: there is no frozen `origin=ai` composition case yet (`composition-ai` = partial; being added in this batch); `handoff` / `patch@1` cover full-page CRUD only; `verify_artifact` checks shape, not business logic.

## vs. In-House Platforms / General UI Libraries

**In-house**: the classic arc — hand-write first, then staff a team to build a generic form/table engine. **Where it is stronger**: 100% custom, no external dependency; extreme domains (risk-control tables, DICOM, etc.) may require it. ES-Plus does not claim to cover that last 5%, but it covers common CRUD and composition; in-house means long-term staffing and bus-factor risk. **When to choose it**: unusually specific requirements that general solutions cannot meet, and willingness to invest long-term.

**General UI libraries / table engines**: Element Plus, Ant Design Vue, Element UI, and vxe-table are foundations/partners (vxe is an optional table engine), not competitors. ES-Plus answers "how do I build the CRUD page"; visuals and interactions stay with the UI library, and we don't compete on component count or design capability.

## Our Moat (as of 2026-12-21 — also a risk list)

1. **Verifiable AI delivery loop** (strongest): constrained config/intent → deterministic compile → `artifact@3` (SHA-256/regionHashes/generator) → `read_page` → `patch@1` (`$id`/diff/nextHash) → `host-protocol@1`/`verify_artifact` → handoff/eject (**full-page CRUD only**) → eval/claim. **Risks**: eval is single-model, fixed-corpus, and not business correctness (`exactIntentFull 32.56%`, en gate `75.79%`, corpusHash `98ead2e9d6c56485`); general models and competitors will catch up; the AI composition case still lacks `origin=ai`; Vue2 composition still needs the C mapping on 2.6 (`composition-three-end` = partial).
2. **One config across Vue2 / Vue3 / AntDV**: not "one import apart" and not "identical UI" — schema/behavior contracts match, wrappers/components/capabilities adapt (tri-render medians: AntDV 17 lines, Vue2 78 lines; capability matrix has virtual/editConfig differences). **Risks**: fast-crud et al. also support multiple UIs; the Vue 2 EOL window narrows; **es-eui Vue 2.6 composition is `not-runnable-as-is` as-is; the C mapping (`@es-plus/vue2/vue26` + `typescript:false`) is measured and running** (both 2.6 and 2.7 need TS handling; 2.7 is native).
3. **Two tracks + escape hatches**: full-page CRUD is not a trap; multi-block / bounded custom layouts go through composition (stack/grid/tabs, component/slot, wires/guard); CRUD supports handoff/eject, composition takeover is `read_page(compositionPlan)` + regenerate/manual source; `render` escape hatch. **Risks**: composition doesn't run on es-eui as-is; admin shell / multi-page router / login are out of scope; `crud` nodes can't join composition; at most one form per page.
4. **Migration and offline**: Vue2 EOL path, offline CLI (default schema mode; SFC requires `--ai` / `--from-config`) / local MCP, open source and self-hostable. **Risks**: migration covers package rename / vanilla Element → ES-Plus / Vue2 EOL only; no auto-migration from other CRUD frameworks or existing SFCs; we cannot say "one-line import, near-zero cost"; `ingest` accepts a limited set of inputs.
5. **Engineering credibility**: 187 `check:*` (179 in chain / 5 workflow / 3 exceptions), the guard index, e2e, eval, single-source docs, claim/replay ladder, honest benchmark wording. **Risks**: guards don't guarantee narrative correctness (this repo itself had three-end wording, AI origin, dead links, and stale docs — fixed in this P0/P1 round); guard count is not user value; `a19` is cwd-sensitive, `check:prerender` is not in the consistency chain, and `check:eval-freshness` artifact-commit lag is known.

## Eval and Benchmark Metrics

**Do not read these numbers as "AI usable rate" or an "accuracy guarantee"**:

- Current measurement (2026-12-16, `deepseek-flash`, baseline v9, `corpusHash 98ead2e9d6c56485`, artifact commit `6bf0912a`; 239 cases / 215 heldout): gate metric `definition95` **95.35%** (205/215; 182 zero-edit + 23 converged within 3 turns), target **≥95%**, live reading on the README badge; first-turn scoped zero-edit 84.65%; core (zh / en) 47.44% / 52.11%; `exactIntentFull` 32.56%; `compileRate` 100% (453/453); `typecheck` 99.58% (238/239); en gate 75.79% (144/190).
- Weak dimensions (completeness; denominator = all heldout rows): `permissions 40%`, `tableBtns 48%`, `operationColumn 60%` (corpusHash `98ead2e9d6c56485`), `membership 64.65%`, `dataOptions 52.94%` (corpusHash `98ead2e9d6c56485`). The fragment leg scoped 95.65% (69 cases) uses a different denominator from the CRUD gate; don't blend them.
- Limits: single model, fixed golden corpus, human-written gold, scripted-convergence corrections included; not arbitrary natural language, not business correctness, not merge-readiness. Failure samples live in the repository's golden misses file under `__tests__/golden/`.
- Size and performance: first-screen bundle sizes follow the dated re-measurement in [Benchmark](/guide/benchmark) (2026-12-18 fresh-HEAD rebuild: main 493.4 / es-pc 638.2 / es-eui 298.2 KB; targets 300 / 400 / 400; regression lines were raised to 500 / 650 / 305 after review). **Render performance (first frame, scroll FPS, large data) has no harness and no numbers**; we cite no timing or FPS figures. Line-count metrics: −76.5% / −40.4% / the +19.4% counterexample.

## When Not to Choose ES-Plus

- **Arbitrary layout orchestration / dashboards / BI canvases / drag-and-drop building**: the CRUD schema has no arbitrary layout; composition stops at stack/grid/tabs + component/slot and is not a free canvas; platform-class tools (amis/Appsmith) fit better.
- **Forms are the core product** (especially form arrays, sub-forms, complex layouts): Formily/form-create are deeper; ES-Plus supports one level of nested fields.
- **One or two forms, or very few CRUD pages**: config overhead outweighs the benefit.
- **Not using Element Plus / Element UI / Ant Design Vue**: renderer binding is deliberate; outside those three there is no "same config."
- **Mobile card mode / strict keyboard grid / pixel-identical three-end visuals**: out of current scope.
- **A Vue 2.6 project that will neither upgrade to 2.7 nor map `vue$` → `@es-plus/vue2/vue26` at build time**: generated pages do not run as-is; with the mapping + `typescript:false` use option C (verified at es-eui `/demos/composition`); hand-written/runtime is unaffected.
- **AI free-form generation of arbitrary UI / full-stack apps**: AI page generators or coding agents fit better.
- **A complete admin shell (login/menu/route guards/multi-page shell)**: use an admin template for the shell; ES-Plus does not generate an admin.
- **A team unwilling to adopt config-driven code**: config files become review objects; build that habit or skip it.

## How to Verify

- Project numbers: `npm run one-config:gen`, `npm run cases:metrics`, `npm run tri-render:pairs:check`, `npm run check:bundle-budget`, `npm run eval:llm`; the live eval reading is the README badge and `__tests__/golden/last-accuracy.json` (with model/date/corpus).
- Capability status: `docs/product/capability-map.json` and in-site `/capabilities`; two tracks and live examples: `/two-routes`, `/demos/crud`, `/demos/composition`; contracts and loop: `/guide/ai-delivery`.
- External projects: official docs; this page only states public positioning and cites no versions/performance/stars; product/engineering should re-verify before release and update the checked date.
- Related pages: [Why ES-Plus](/guide/why-es-plus) (design tradeoffs and costs), [Benchmark](/guide/benchmark) (metrics and reproduction), [Roadmap & Versioning](/guide/roadmap) (done / pending / release), [AI Delivery](/guide/ai-delivery), [FAQ](/guide/faq).
