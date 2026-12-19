---
title: 'Roadmap & Versioning'
route: '/guide/roadmap'
canonical: 'https://main.esplus-ai.com/guide/roadmap/'
source: 'es-plus-docs/src/docs/roadmap.en.md'
type: 'guide'
---
# Roadmap & Versioning

This page answers three questions: "what has shipped," "what comes next," and "how versions move." One rule: **anything listed here must have a guard script or an explicit acceptance criterion**; ideas without acceptance criteria don't enter the roadmap, because they cannot be finished — only forgotten.

## Three Working Principles

1. **Verifiability first.** If no script can tell when a feature is "broken," nobody will know the next time it breaks. The guard list is longer than the feature list on purpose.
2. **Numbers carry their method.** Every public figure needs a source file, a measurement method, and a date. Site numbers are reconciled against source by `npm run check:site-claims`; divergence fails. Current first-screen sizes follow the dated re-measurement in [Benchmark](/guide/benchmark) (2026-12-18 fresh-HEAD rebuild: main 493.4 / es-pc 638.2 / es-eui 298.2 KB; targets 300 / 400 / 400; regression lines raised to 500 / 650 / 305 after review).
3. **Write down what is unfinished.** "Main first screen is 493.4 KB against a 300 KB target, and the largest block is still the renderer; es-pc's 638.2 KB floor is mostly library-side icons and antd" is more useful than "performance is excellent."

## What Has Shipped (individually verifiable)

### This round: P0 / P1 (2026-12-17)

| Batch | Result | Evidence |
|---|---|---|
| P0 evidence truthfulness | quickstart "two tracks × four cases"; AI gallery shows `origin`, per-end `claim`, and `replay` — replays no longer present frozen config as model output; `check:ai-evidence` reconciles | `d7588022`; `quickstart-cases.json`, `docs/cases/ai-cases.json`, `check:quickstart-routes`, `check:ai-evidence` |
| P0 claims / release state / subsite facts | comparison rewritten to current capabilities and boundaries; all three sites show a release-state banner backed by `release-state.json` (switched to "released" after 2.1.0 on 2026-12-18); es-eui install no longer teaches non-existent `lib` / `theme-chalk` on-demand imports, intro figures/versions corrected; READMEs and site claims carry release state | `3e32f2a8`; `check:release-state`, `check:subsite-facts`, `check:site-claims` |
| P1 two-track preview | 7 navigation groups; dual-track home hero; new `/two-routes`, `/capabilities` (37-item capability map), `/demos/crud`, `/demos/composition`, `/guide/composition`, `/guide/ai-delivery`, `/advanced/use-composition`; e2e for CRUD story and composition workbench; es-pc composition page runs for real | `4ae9f6f7`; `check-guide-pages`, `check:composition-*`, `crud-demo.spec.ts`, `composition-demo.spec.ts`, `pc-composition.spec.ts` |
| P1 review batch | dual-track first-screen photos; navigation group rename; capability-map domain pagination; code folding; subsite two-track and release-banner placement fixes | `8446b745`; `docs/product/navigation.json`, `docs/product/shots.json` |

### Earlier foundations still guarded and evaluated

| Capability | Guarded / verified by | Notes |
|---|---|---|
| Complete two-track examples | `check:guide-pages`, `check:site-data`, e2e | `/two-routes` (decision table / minimal code / full example comparison / boundaries), `/demos/crud` (config → Page.vue → IR → artifact → patch → verify), `/demos/composition` (generated composition@4 + hand-written `useComposition` + debug + verify), `/advanced/use-composition` |
| Free composition (generated + runtime) | `check:composition-contract`, `check:composition-gallery`, `check:composition-eval`, `check:debug-catalog` | `composition@4`: layout stack/grid/tabs + component/slot + wires/guard + `Page.vue`; `useComposition` runtime + debug views; **es-eui (Vue 2.6) composition is `not-runnable-as-is`** (`composition-three-end` = partial) |
| Verifiable-delivery contracts | `check:artifact-envelope`, `check:patch-roundtrip`, `check:host-protocol`, `check:artifact-ref` | `artifact@3` (SHA-256 / regionHashes / generator contracts), `patch@1` (`$id` / diff / nextHash / stale-base), `host-protocol@1`, `verify_artifact`, `handoff@1`, `esplus_claim` / `esplus_eject`; **handoff is full-page CRUD only** |
| Capability map and status | `check:guide-pages`, `check:site-data` | 37 capabilities = verified 25 / partial 4 / roadmap 1 / not-supported 7; single source `docs/product/capability-map.json` |
| AI cases and evidence | `check:ai-cases`, `check:ai-evidence`, `check:ai-workflows`, `check:composition` | AI gallery 11 cases (origin=ai 2 / config 7 / handcrafted 2); per-site claim and replay; workflow records 15 real tool calls; `ai-gallery.spec.ts` executes per claim |
| Eval metrics and baseline | `check:ratchet`, `check:eval-freshness`, `check:rescore-parity`, `check:eval-freshness-leg` | 2026-12-16 full run (deepseek-flash, baseline v9, corpusHash `98ead2e9d6c56485`, artifact commit `6bf0912a`): 239 cases / 215 heldout; four metrics and current readings are in [Benchmark](/guide/benchmark) and `__tests__/golden/last-accuracy.json`; **not a business usable rate** |
| First-screen budget and on-demand loading | `check:bundle-budget`, `check:bundle-sources` | 2026-12-18 fresh-HEAD rebuild: main 493.4 (target 300), es-pc 638.2 (target 400), es-eui 298.2 (target 400, within target); regression lines raised to 500 / 650 / 305 after review; vxe / Element Plus / AntDV / Element UI on demand, docs body and search on demand; what remains is mostly library-side floor |
| On-demand guides and search | `check:bundle-sources`, `check:search-index` | Body loaded lazily by slug (`docs/doc-content.ts`); search index loads on first search; doc-meta / doc-registry / disk slug lists agree; components, advanced pages, cases, and AI cases are individually searchable |
| Three-site single source, SEO, AI-readable | `check:site-seo`, `check:page-meta`, `check:llms`, `check:subsite-docs`, `check:subsite-facts` | Per-page static shells and canonical, sitemap, JSON-LD, `llms.txt` + `.md` mirrors; comparison / benchmark / roadmap / Vue2 EOL / FAQ / recipes / go-live checklist are generated from main markdown into both subsites |
| Consistent baseline UX | `check:site-nav`, `check:nav-coverage`, `check:a11y`, `check:motion`, `check:dark-mode` | Every nav item resolves to a real route and every route has an entry; skip link / focus rings / contrast / reduced motion; 120 / 180 / 240 ms motion tokens; two-way search closure |
| AI tool surface and scenes | `check:tool-surface`, `check:host-protocol`, `check:scene-parity`, `check:artifact-runtime` | `main`: 23 tools / 17 front-door / 10 resource families / 3 prompts; front-door `tools/list` drops from ~354.7 KB to ~29.3 KB; the only FRONT DOOR is `generate_scene` |

> **Closed before P2** (summary dated 2026-12-17): `patch@1` + `artifact@3` + `fields[].$id` + CLI `es-plus patch`; `host-protocol@1` + `verify_artifact`; debug views + error-code catalog; 10 recipes (single-sourced across sites); quickstart two tracks; composition example single-sourcing and mirror rate to zero; composition gallery e2e (11 tests / 48 assertions). Earlier delivery records are in `ES-PLUS-P2-CLOSURE-SUMMARY.md`.
>
> Current guard surface: **187 `check:*`** (`check:guard-wiring`: 179 in the consistency chain / 5 workflow / 3 registered exceptions); `docs/internal/GUARDS-INDEX.md` lists the guard scripts (`npm run check:guards-index` keeps it current). Full list: `package.json` and [GUARDS-INDEX](https://github.com/liujiaao/es-plus/blob/master/docs/internal/GUARDS-INDEX.md).

## P2 Wrap-up Progress (since 2026-12-17; post-release leftovers below)

1. **Docs (why / comparison / roadmap + English core pages)**: rewrite `why-es-plus` against current facts (two tracks, composition@4 / useComposition, artifact@3 / patch@1 / host-protocol@1 / verify, handoff for full-page CRUD only, four eval metrics, release state (2.1.0 released 2026-12-18), tool surface 23/17, Vue2 composition boundary, migration boundary); refine `comparison` and `roadmap`; add `comparison.en.md` and `roadmap.en.md` and sync `why-es-plus.en.md` (language switch, search, llms mirrors). The external competitor-positioning check date remains 2026-12-17; it was not re-checked for this release — update it against official docs when needed.
2. **Migration case + benchmark refresh**: add a reproducible real migration case (Vue 2 / Element UI page → ES-Plus config / fragment or full-page CRUD, with before/after, evidence, steps, and rollback boundary); reconcile benchmark dates, metrics, figures, and links (eval baseline v9, 2026-12-16, corpusHash `98ead2e9d6c56485`); fix stale pointers such as "live accuracy on the fragment dashboard."
3. **AI composition origin case**: `composition-ai` is currently partial — the AI gallery has no frozen `origin=ai` composition case. The goal is to generate one with the real toolchain and keep the intent / calls / artifacts / runtime evidence, registering it honestly on the origin/claim ladder; if no genuine AI intent can be obtained, mark it config / handcrafted rather than fake AI provenance.
4. **Vue2 composition: P0+C implemented (2026-12-18)**: P0 fixed the missing @4 Vue2 Page `components`, `generate_composition` target inheritance, `useComposition.isRef`/plain handle, and the Vue2 warning; option C provides `@es-plus/vue2/vue26` (host mapping) and runs `/demos/composition` on es-eui with Vue 2.6 (`typescript:false` + `vue$`→shim, e2e `subsites.spec.ts`); Vue 2.7 generated-page mount e2e `vue2-order-ops.spec.ts` 6 passed. The capability map keeps `composition-three-end` as `partial` (both versions need TS handling; 2.6 also needs mapping; not out-of-the-box); the Vue 2.7 upgrade (A) was not done.
5. **First-screen budget (remaining work is library-side)**: the site has moved vxe, full Element Plus / AntDV / Element UI, and guide bodies + search index out of the first screen; 2026-12-18 fresh-HEAD rebuild: 493.4 / 638.2 / 298.2 KB. The remainder is mostly library-side floor (main element-plus; es-pc antd + icons; es-eui's on-demand Element UI + library core); site-side squeezing has little left. Metrics and reproduction: [Benchmark](/guide/benchmark).
6. **Render-performance harness**: does not exist yet. A real benchmark needs fixed hardware, fixed browser, and fixed data sizes (first-frame timing, scroll FPS on a thousand-row table). Until that harness exists, this item has no numbers; the capability map marks `perf-benchmark` as roadmap.

## Pending and External Items

### Requires people / accounts / environments (not executed in this repo environment)

1. **Consume changesets and publish (done 2026-12-18)**: `main` released 2.1.0 (single source `docs/product/release-state.json`, `checkedAt: 2026-12-18`, `status: released`): `@es-plus/shared` 2.1.0, `@es-plus/mcp-server` 2.1.0, `@es-plus/cli` 2.1.0 (linked), `@es-plus/core` 1.6.0, `@es-plus/vue3` 1.10.0, `@es-plus/vue2` 1.7.0, `@es-plus/adapter-antdv` 1.6.0, `create-es-plus` 0.2.0; 0 pending changesets; published mcp ships **23 tools / 17 front-door**, and `useComposition` / `patch@1` / `artifact@3` / `composition@4` shipped with the packages. **Post-release verification is complete**: npm 8 packages / unpkg / tarballs / 23·17 / 8 per-package tags, the three-site deployment and the live gate (61/61) were checked; evidence in [RELEASE.md](https://github.com/liujiaao/es-plus/blob/master/RELEASE.md) §10 and `.tmp-eval/release/`.
2. **Remote CI (verified)**: the workflows are in place and have actually run — Typecheck `50274992006` success, E2E `50274991849` success, and automatic Deploy Docs `50276347883` success after Typecheck turned green. The 5 issues from the first run (core typecheck import, `tools/list` CRLF hash, docs-build budget, site-artifacts order, create-es-plus workspace name) were fixed in `14fedf93`; see RELEASE.md §10.
3. **ai-relay deployment**: `infra/ai-relay` is not deployed (needs target environment and keys).
4. **Three-site deployment and live checks (done 2026-12-18)**: the custom domains (EdgeOne Pages) rebuilt automatically on the master push and switched to 2.1.0; GitHub Pages was updated by manual Deploy Docs run `50254848117` and automatic Deploy `50276347883`; `node scripts/release-live-gate.mjs --retries=3 --wait=20000` → **61/61 passed** (4–7 non-blocking warnings: Pages sub-path root-absolute assets 404/preload, Pages vs custom-domain base fingerprint differences, GitHub direct-connection fallbacks). Non-blocking leftovers: GitHub Settings → Social preview still needs a manual upload of `docs/brand/social-preview.png`; Pages sub-path root-absolute asset paths can be tightened further (does not affect the custom domains).
5. **vue2 host locale**: an external host/downstream concern; untouched here.

### Product / engineering items not yet done

- **AI composition origin case**: `composition-ai` = partial (see "In Progress" #3).
- **Vue2 composition (P0+C implemented)**: `composition-three-end` = partial (2.6 needs mapping + `typescript:false`; 2.7 native also needs TS handling); es-eui as-is `not-runnable-as-is`, C-mapped `/demos/composition` runs for real; generated pages have no `useComposition` / debug; the 2.7 upgrade (A) was not done.
- **Real-backend demo**: `crud-backend` = partial; all site demos use local mocks; `defineCrudService` + recipe 10 show the wiring, but there is no runnable real-backend demo.
- **Migration case and broader migration**: `migration-vue2` = partial; only package rename, vanilla Element → ES-Plus, and Vue2 EOL; no auto-migration of other CRUD frameworks or existing SFCs; P2 adds one reproducible case.
- **Render-performance baseline**: `perf-benchmark` = roadmap; no harness, no numbers.
- **Eval limits**: single model (deepseek-flash), fixed golden corpus (239 / 215 heldout), human-written gold; weak dimensions and the en leg still need work (see [Benchmark](/guide/benchmark); corpusHash `98ead2e9d6c56485`); `host.budget` measured cost is not recorded in eval artifacts yet.
- **English coverage**: core decision pages (why / getting-started / mcp-server / vue2 / migration + this batch's comparison / roadmap) have English bodies; other guides show the "not translated yet" notice and fall back to Chinese — this is not a full translation.
- **Page shell / multi-page router generation**: explicitly out of scope; `create-es-plus` is a sample scaffold.
- **Engineering tails**: `a19-a20-capability-ledger.spec.ts` is cwd-sensitive (excluded from the unit-test count); `check:prerender` is not in the consistency chain (build first before release); `docs/ai/feature-coverage.json` needs maintenance as views change; `check:eval-freshness` only warns by default when the artifact is stale or its commit lags HEAD (even on master, so an external outage does not block docs deployment); before a release `npm run release:preflight` enforces `--release` (stale / incomplete / fingerprint mismatch are hard failures). The current reading is still the 2026-12-16 local run (`artifactSource=local` / `runId=null`); it waits for a recovered nightly eval or a manual refresh.

## Explicit Non-Goals

- **No low-code platform**: no visual builder, no server-side rendering engine. JSON describes CRUD / composition pages; rendering happens in your Vue app.
- **No second component system**: renderers are Element Plus / Element UI / Ant Design Vue — the precondition for "one config, three ends." Replacing them replaces the product; vxe-table is an optional table engine, not a fourth renderer.
- **No unmeasured performance claims**: every performance statement must point to a command; render performance stays "not measured" until a harness exists.
- **No arbitrary layout in the full-page CRUD schema**: multi-block / bounded custom layouts go through composition (`composition@4` stack/grid/tabs + component/slot + `useComposition`); dashboards, BI canvases, free canvas, and drag-and-drop orchestration stay out of scope and are not planned.
- **No admin shell / multi-page router / login / menu / route guards**: use an admin template for the shell; ES-Plus emits mountable `Page.vue`, fragments, and components only.
- **No form arrays / sub-forms** (one level of `children`), mobile card mode, strict keyboard grids, pixel-identical three-end visuals, UI stacks beyond the three, cross-request transactions / backend auth.
- **No arbitrary NL → arbitrary UI / free code / business-correctness guarantee**: AI writes constrained config / intent; output must pass `validate` / `read_page` / `patch` / `verify` and human review.
- **No auto-migration of other CRUD frameworks or existing SFC shells / routers / UI libraries**: `ingest_schema` accepts OpenAPI JSON, JSON Schema, TypeScript interfaces, SQL DDL, and sample JSON only; migration scope follows the [Migration Guide](/guide/migration).

## Versioning

Versions and releases are managed by [changesets](https://github.com/changesets/changesets); rules live in `RELEASE.md`.

### Current release state (single source: `docs/product/release-state.json`, released 2026-12-18)

| Item | Fact |
|---|---|
| Channel | `main`; released on 2026-12-18 (released) |
| Published versions | `@es-plus/shared` 2.1.0, `@es-plus/mcp-server` 2.1.0, `@es-plus/cli` 2.1.0, `@es-plus/vue3` 1.10.0, `@es-plus/vue2` 1.7.0, `@es-plus/adapter-antdv` 1.6.0, `@es-plus/core` 1.6.0, `create-es-plus` 0.2.0 |
| Tool surface | **23 / 17** (full / front-door; `main` and published match) |
| Pending changesets | **0** |
| Shipped in this release (2.1.0 + same build across three sites) | free composition (`useComposition` / `composition@4`), `patch@1` / `$id`, `artifact@3`, `host-protocol@1` / `verify_artifact` / `handoff@1` shipped on npm; two-track demos, AI case origin / per-site claim / replay fixes, 7-group navigation and release banner ship with the three-site deployment |
| Follow-ups (not done) | Post-release verification (npm 8 packages / unpkg / tarballs / 23·17 / tags, three-site deployment, live gate 61/61) is **done** (RELEASE.md §10). Still open: Vue2 composition option A (upgrade to 2.7), the `origin=ai` composition case, `composition-three-end` remains partial; English 54 pages untranslated, a11y leftovers, main site and es-pc above the first-screen target, render-performance harness missing; eval reading is still the 2026-12-16 local run (`artifactSource=local` / `runId=null`) and waits for a recovered nightly eval or manual refresh (release:preflight enforces it before a release) |

**Release wrap-up (done / follow-ups)**: consume changesets and bump (done 2026-12-18) → sync `GENERATOR_VERSION`, version footnotes, `server.json`, READMEs / install pages / this page (done) → verify new capabilities and 23 tools on npm / unpkg (done) → remove the pre-release notice and update the deployed sites (three-site deployment done) → three-site deployment + live gate (done, see RELEASE.md §10). Before a release run `npm run release:preflight` (release state + facts + strict eval + zero changesets); unfinished items (A, `origin=ai`, render performance, etc.) still follow the capability map and the table above.

### What moves together

| Group | Packages | Rule |
|---|---|---|
| Linked | `@es-plus/shared`, `@es-plus/mcp-server`, `@es-plus/cli` | Any release syncs all three to the same version; only packages with real changes are published |
| Independent | `@es-plus/vue3`, `@es-plus/vue2`, `@es-plus/core`, `@es-plus/adapter-antdv` | Evolve independently |
| Frozen | `es-plus-ui` (`packages/es-plus-legacy`) | Ignored by changesets: no more version bumps or releases |

**Different renderer versions are not a bug**: `@es-plus/vue3` and `@es-plus/vue2` have different activity; forcing the same version number would make "what this version means" unreadable. Cross-end contract compatibility is guarded by `packages/shared/src/contract.ts` and `npm run check:schema`, not implied by version numbers.

The Vue 2 support window, costs, and migration timing have their own page: [Vue 2 Support Window](/guide/vue2-eol).

### How version numbers are chosen

| Change | Level | Example |
|---|---|---|
| Bug fix, docs | `patch` | 1.0.0 → 1.0.1 |
| New feature, new tool | `minor` | 1.0.0 → 1.1.0 |
| Breaking API change | `major` | 1.0.0 → 2.0.0 |

For breaking **schema** changes, `@es-plus/vue3` and `@es-plus/adapter-antdv` should bump major together — they share the same config schema.

### Release process

Releases run via GitHub Actions with npm Trusted Publishing (OIDC); **not local `changeset publish`** (local tokens are restricted by the registry and fail with 403). Flow: `npx changeset` → `npx changeset version` (bump + commit) → manually trigger Publish in Actions. The workflow refuses a state with pending changesets, avoiding the false green from `changeset publish` exiting 0 with "no packages to publish." Details in `RELEASE.md`.

### Prereleases

`npx changeset pre enter beta` enters prerelease mode (versions like `1.1.0-beta.0`); `npx changeset pre exit` exits. Useful when a real project should try a round of changes first.

## How to Influence This Roadmap

- Bug reports jump the queue: a reproducible issue beats any new feature. Entry points are in the [FAQ](/guide/faq).
- To add an item, first write its **acceptance criteria** in an issue (which command, which assertion, which number). Items without acceptance criteria are parked — not bureaucracy; it decides whether the work actually gets finished.
- To contribute, read the [Contributing Guide](/guide/contributing), especially "what to run before submitting."
