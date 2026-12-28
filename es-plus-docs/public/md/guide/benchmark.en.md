---
title: 'Benchmark'
route: '/guide/benchmark'
canonical: 'https://main.esplus-ai.com/guide/benchmark/'
source: 'es-plus-docs/src/docs/benchmark.en.md'
type: 'guide'
---
# Benchmark

This page contains only **reproducible numbers**: every number comes with its methodology, command, and date. Anything we have not measured is listed separately as "not measured" — passing off "not measured" as "fast" is the most common lie in this industry.

> Every number on this page carries a date, a methodology, and a reproduction command. **First-screen size** is a **2026-12-28** measurement against a fresh build (including the 2.2.0 release preparation; the 2026-12-19 values were 494.8 / 479.5 / 298.8 and the 2026-12-18 baseline was 493.3 / 638.4 / 298.1; all three sites were rebuilt; the 2026-10-28 first measurement and the weight-reduction process are preserved in "How these numbers came down"); **generation accuracy** reuses the full-batch artifact from **2026-12-16** (**not re-run** this time; re-running needs an LLM key / relay — see "Generation accuracy"); **line-count comparisons** come from `docs/cases/cases-metrics.json` (verifiable with `npm run cases:metrics:check`). The measurement environment is this repository's workspace and local Node; on another machine the absolute numbers will change, but **the methodology and relative relationships will not**.

## Bundle size (first-screen JS)

### Methodology

"First screen" = the JS pointed to by `<script type="module">` and all `<link rel="modulepreload">` in `index.html`, plus the route chunk's **static import closure**. Dynamic `import()` is not counted — that is the whole point of lazy loading; counting it would make "switch to lazy loading" never show a difference.

- Unit: gzip (level 9); JS only, CSS not counted. CSS has its own size problems; mixing it into the JS budget just makes the numbers meaningless.
- The docs site is measured per route (`/guide/getting-started`); es-pc / es-eui do not split routes, so they are measured by entry.
- The target line comes from the design audit; the **regression line** is a human decision about "how heavy this version may be", written in the script — exceeding it fails.

### Measurements

| Site | First-screen JS (gzip) | Target | Regression line |
|---|---|---|---|
| es-plus-docs (route `/guide/getting-started`) | **495.6 KB** | ≤ 300 KB | 500 KB |
| es-pc (entry) | **479.5 KB** | ≤ 400 KB | 650 KB |
| es-eui (entry) | **297.6 KB** | ≤ 400 KB | 305 KB |

> Methodology: `check-bundle-budget.mjs` measures **first-screen / entry JS gzip (level 9)**, not total JS — dynamically `import()`ed chunks do not count, CSS does not count; es-pc / es-eui have no route splitting, so their number is the entry closure. As an order-of-magnitude reference, **all JS** in `dist` at gzip (level 9) is about **5.2 MB / 1.4 MB / 1.1 MB** (the main site's bulk is monaco and four workers, lazily loaded and not in the first screen; total numbers grow with content and are not a budget methodology). The regression lines were raised after review on 2026-12-18 (480 → 500 / 630 → 650 / 288 → 305); the rationale and next optimization step are in the `BUDGETS` comment of `scripts/check-bundle-budget.mjs`; **the target lines are unchanged**.
>
> The "fresh build" in the methodology is critical: after editing docs or adding pages, `dist` does not update itself. `es-plus-docs/dist` once sat at the old 12-14 build (first screen 475.2 KB, missing the P0/P1 new routes/navigation), and weighing that gives an **understated** number; this table is the value after rebuilding. When reproducing, build first, or point `BUDGET_DIST=<outDir>` at an independent build output.

The main-site cell used to say "approximately", because **this page's own body was in the first screen**: every doc edit moved it by a fraction of a KB. After guide bodies became lazily loaded by slug, that dependency disappeared — no matter how long the benchmark page gets, it no longer affects the first screen, so this is a single number.

es-eui is the **only one of the three sites inside the target line** (297.6 ≤ 400, rechecked 2026-12-28). It was originally 667.6 — almost all of the missing half was vxe: `Vue.use` was written at the top of the entry, webpack's splitChunks swept them into `chunk-vendors`, and every page downloaded them. Moving it behind a route gate (see the "Subsites" section) dropped it to 325.4; switching Element UI from full registration to on-demand brought it to 273.8; then home/navigation content grew, and the C mapping host shim added about 1.0–1.3 KB (the real cost of `vue$`→`@es-plus/vue2/vue26` for Vue 2.6 running generated composition pages), and the 2026-12-18 recheck was **298.1**, with **297.6** on 2026-12-28. The main site and the AntDV site are not yet inside the target line; the floor for both is on the library side.

Composition of the three sites (the major chunks in the same build):

Main site:

| Chunk | gzip | What it is |
|---|---|---|
| `element-plus-*.js` | 288.8 KB | Element Plus's on-demand 30 components + those imported directly by `@es-plus/*` internally |
| `index-*.js` | 125.7 KB | `@es-plus/*` library core, vue-i18n / router, plus route metadata / navigation / i18n copy in the entry |
| `Doc-*.js` | 53.8 KB | Guide route chunk (includes the markdown renderer and code-block behavior) |
| `DocMeta-*.js` | 24.3 KB | Right-hand TOC / prev-next / "last updated" |
| rest (json-ld, doc-meta, preload helper) | 2.2 KB | trimmed per language |

vxe-table (344.2 KB), the full Element Plus registration (80.8 KB), and the guide bodies + search index (125.9 KB) have all been removed from the first screen — see the sections below for when each loads (the numbers in parentheses are their weight at the first measurement on 2026-10-28).

es-pc: `index` 438.4 (antd components the adapter imports directly + icon registry + site entry) + `vendor-vue` 41.1 = **479.5** (2026-12-19 P1-7: the 181.4 full package of 789 icons has been moved out of the first screen, replaced by runtime registration + lazy fallback; vxe is on-demand, and antd has been changed to an explicit 26-group list). es-eui is webpack's single vendor + app: `chunk-vendors` 229.2 (Element UI's on-demand part + `@es-plus/vue2` core) + `app` 68.4 (site shell and pages; includes the C mapping host shim at about +1.0–1.3) = **297.6** (vxe is on-demand, and Element UI has been changed to an explicit list of 44 components). The remaining bulk — es-pc's antd components, and es-eui's on-demand Element UI part plus library core — is nothing a one-line import change on the site side can fix; see "What is not done yet".

### Why the guide bodies used to be in the first screen

The chain was: `AppHeader` (entry) → `DocSearch.vue` → `utils/search-index.ts` → `docs/doc-registry.ts` → all guide bodies (then 18 Chinese + 5 English; the current list is whatever `doc-meta.ts` holds). **No line of code said "import the guide bodies"**, but the search box in the header is always there, so every page first read the whole site's bodies. When six ecosystem pages were added, this block grew from 198.2 KB to 216.0 KB (+17.8) — and that was when we noticed: write one more doc, and every `/guide/*` first screen grows a little.

It is now split into two on-demand paths:

- **Bodies**: `docs/doc-meta.ts` keeps only titles (a few hundred bytes, always loaded); bodies are fetched one at a time by `docs/doc-content.ts` via a lazy glob — opening the benchmark page downloads only that page's chunk, one for Chinese and one for English, picked by the current language.
- **Search**: `utils/search-engine.ts` holds fuse and all bodies and is loaded with `await import()` only on the first search (Ctrl K). Search can still hit any section of any guide; the cost is moving 120 KB gz from "every page" to "the first search".

The criteria are written in item 5 of `check:bundle-sources`: `doc-registry` / `search-index` / `fuse.js` may only be statically imported by `search-engine.ts`; `DocSearch.vue` must import it dynamically; `Doc.vue` must no longer touch the registry. In addition, the slug lists in `doc-meta.ts`, `doc-registry.ts`, and the `.md` files on disk **must be identical** — if any one is missing, the page becomes "present in the sidebar, empty body" instead of an error. Installing this guard immediately caught one: `crud-page.md`, 626 lines, had never been wired into any registry — an orphan body nobody had noticed.

The failure mode of the change itself is "the async arrives at the wrong time": a late body leaves the TOC, demo mounting, and scroll highlighting landing on empty containers. So when shipping it we walked through each item in the browser — cold-starting a page (downloading only that page's chunk, one Chinese and one English picked by language), navigating in-site to another page (title/TOC/prev-next/scroll reset), clicking a TOC anchor, opening search (the index downloads only then; component entries fill in the background and the current query automatically re-runs), and switching to the English site (only translated pages fetch the English chunk; pages without a translation show a notice banner).

### How these numbers came down (all five were source-level mistakes, not tuning)

On the same day, 2026-10-28: **1535.6 → 975.0 → 992.9 → 650.1 → 571.9 → 448.6 KB**.

1. **The highlighter imported the full highlight.js build** (190 languages, including mathematica / isf / sqf), while all docs together use 11. After switching to `highlight.js/lib/core` + one `registerLanguage` per language, the shared chunk dropped from 311.4 KB to 24.2 KB.
2. **Both globs in the guide example registry were `eager: true`**, so every guide — even one with no `<demo>` in its body — downloaded 103 example components (~145 KB) and all their source text (115 KB). Switching to a lazy `import.meta.glob` removed that cost. The first two steps together gave 975.0.
3. **vxe-table and vxe-pc-ui were fully registered at the top of `main.ts`** (344.2 KB), while only `/advanced/vxe-table` and `/ai-gallery/<id>` actually render `engine: 'vxe'`. Moving to "dynamic registration behind a route gate" (`utils/vxe-loader.ts`) gave 650.1.
4. **`app.use(ElementPlus)` was a full registration** (356.2 KB), while the site's own templates use only about thirty tags. Switching to an explicit list (`ELEMENT_PLUS_COMPONENTS` in `utils/install-app-plugins.ts`) gave 571.9. Note that only 80.8 KB was saved, not three hundred-odd: `@es-plus/*` components internally do `import { ElTable } from 'element-plus'` directly, so the part they use is naturally in the first screen and the site's registration method cannot change that.
5. **All guide bodies entered through the entry with the search index** (343 KB raw / 120 KB gz). Lazy by slug + on-demand search gave 448.6 — this change also stopped "writing docs" from raising the first screen, closing the structural to-do in the [Roadmap](/guide/roadmap).

The six guides added afterwards brought the total back to 992.9 KB (after step 2, before step 3). **The same build had two numbers on the same day, 975.0 and 992.9** — the difference is the content itself. That is also why every number on this page carries a date and a methodology: a size number without a date misleads people the next day.

All five changes above are for the main site. The analogous three changes on the two subsites (two vxe fixes and one Ant Design Vue fix) are in the same day's 1027.9 → 604.9 (es-pc) and 667.6 → 325.4 (es-eui), see the "Subsites" section.

### The pitfall hit by on-demand loading: CSS drags it back into the first screen

After the first "vxe on-demand" change, weighing the build gave **994.6 KB — only 0.4 KB less**, almost no change. The reason: `main.ts` still had two lines of `import 'vxe-table/dist/style.css'`, and `manualChunks` in `vite.config.ts` matched `vxe` in the id and **put the stylesheet into the vxe chunk too**. Whichever chunk holds the CSS, the browser has to download that chunk's JS before it can apply it — so `import "./vxe-*.js"` appeared in the entry, and 344 KB returned to the first screen as-is.

The fix was to keep the CSS in the entry chunk (let vxe's `.css` through separately in `manualChunks`), so the JS really became on-demand. This pitfall **is completely invisible at the source level**: no line in the source says "import vxe's JS", yet the browser downloads it anyway.

So the criteria are two layers, and missing either one lets it through:

- **Source layer** (`npm run check:bundle-sources`): `main.ts` must not value-import vxe; no file other than `utils/vxe-install.ts` may value-import it; the route list in `vxe-loader.ts` must match the data (whichever example directory declares `engine: 'vxe'` and whichever case JSON uses the vxe engine must each have an entry).
- **Artifact layer** (`npm run check:bundle-budget`): the first-screen closure of `/guide/*` **must not contain `vxe-*.js`**. This is the rule that caught the pitfall above — I once disabled it and re-ran to confirm it goes red.

### On-demand Element Plus registration: the failure mode is "the page looks normal"

Replacing `app.use(ElementPlus)` with an explicit list is unremarkable code: a component table of about thirty lines, one `app.component` each. The danger is **missing one**: that component does not render, everything else on the page is fine, and you only notice on the route that happens to use it — and a difference like "the divider is missing" or "the dropdown arrow is missing" is hard to attribute to the registry by eye.

Two specific things are worth writing down:

- **The default size used to be a side effect.** `size: 'small'` was previously provided incidentally by `app.use(ElementPlus, { size })`; when the full registration was removed it disappeared too, and every button silently went back to 32px. It is now provided by the root component's `<ElConfigProvider size="small">` — it is a provide, not a DOM wrapper, so the shell structure is unchanged. The demo sub-app embedded in docs is **another app**, not on the main app's provide chain, so `Doc.vue` wraps one more layer when mounting.
- **The full icon registration comes for free and cannot be removed.** We once tried removing all 293 icons and not a single byte changed (886.24 kB / 282.55 kB gz, the two builds were byte-identical) — because `@es-plus/vue3` itself does `import * as` on the whole icon package, so it is just as heavy whether the site registers them or not. Removing it would only blank out places that specify icons as **strings** (the theme switch in the header, `feature.icon` in advanced-usage data), so we keep it.

Here too the criteria cannot rely on a human: `check:bundle-sources` scans `<el-xxx>` tags in every `.vue` template, maps each to PascalCase, and reconciles it against the list — **one missing entry fails**; it also blocks the way back — anyone writing `app.use(ElementPlus)` back fails. Verification was a page-by-page walk in the browser: the render fingerprints (component class-name sets) of 23 routes were identical before and after; dialogs / date pickers / dropdowns / switches / empty states / progress bars were each opened for real; dark mode was inspected separately; the console had zero warnings.

### Subsites: the same vxe change, two plugin APIs

The first-screen bulk on both subsites is the same thing — the full vxe registration sitting in the entry: 344.2 KB on es-pc, and on es-eui webpack pulled it into `chunk-vendors` (667.6 → 325.4). The approach is identical to the main site: `utils/vxe-install.js` is the only file that value-imports vxe, `utils/vxe-loader.js` checks the route (es-pc: `/es-vxe-table` and `/ai-gallery/<id>`; es-eui: `/component/vxetable` and `/ai-gallery/<id>`), and in `beforeEach` it waits for registration to finish before entering the page.

The only difference is the plugin API: Vue 3 uses `app.use`, Vue 2 uses `Vue.use(VueConstructor)`, so `ensureVxe` takes the Vue constructor. **The registration order must not be reversed** (`vxe-pc-ui` before `vxe-table`), otherwise the grid's internal `VxeUI.getComponent('VxePager')` cannot find the component and the pager / edit box / export button silently fail to render.

While installing the guard we hit a false positive that only appeared on this site: the tutorial body of `views/EsVxeTable.vue` contains a `<pre v-pre>` code sample whose first line is `import VxeUIAll from 'vxe-pc-ui'`. The first version of the guard scanned the whole file line by line, so "the docs teaching you how to install it" was judged as "you are installing it". Now `.vue` files are scanned only in their `<script>` blocks — the criterion has to watch **the line that actually executes**.

es-pc has one more change: `app.use(Antd)` was replaced with an explicit list of 26 groups (`utils/install-antd.js`), 397.2 → 326.1. There is one substantive difference from the Element Plus change: every ADV component has an `install()` that registers its sub-components together (`Menu` covers `a-menu-item` / `a-sub-menu`, `Select` covers `a-select-option`), so the list holds **group names**, and the guard reconciles the chain "tag → group name → list".

Only 71 KB was saved, and the **upper limit of what could be saved was measured on the spot**: delete `app.use(Antd)` entirely and rebuild, and `vendor-antd` still weighs 310.1 KB — that is the floor from components `@es-plus/adapter-antdv` imports directly (Table / Pagination / Spin / ConfigProvider / Button / Tooltip / Tag / Modal / Space), which the site's registration cannot change. The same goes for the 181.4 KB of icons: `adapter-antdv/src/utils/icon.ts` does `import * as Icons` because it must resolve icons by **arbitrary name** (schema writes `icon: 'XxxOutlined'`); deleting it would turn them into a row of blank icons.

### On-demand Element UI registration: both halves must change together

The Element UI change on es-eui (325.4 → 273.8) looks isomorphic to the Ant Design Vue one, but it is **not** — the difference is the library's shape:

- **The main entry is a CommonJS full bundle.** `element-ui`'s `main` is `lib/element-ui.common.js` (216 KB gz, about 80 components), with no `module` field, so tree-shaking cannot touch it. That means `import { Message } from 'element-ui'` **by itself** pulls the whole package in — even if the site has already switched to explicit-list registration. 24 files in the site are written that way, and so is `@es-plus/vue2` itself (the confirm box in `es-crud-page`).
- So this change has two halves, and doing only one is as good as none: registration switches to 44 components + 4 services in `utils/install-element.js` (each the default export of `element-ui/lib/<kebab>`, with `install(Vue)` built in), and every import goes through the same kind of subpath (`element-ui/lib/message`, etc.). The library half changed too — it is published behavior, and `packages/vue2`'s UMD global map therefore gains one `ELEMENT.MessageBox`.
- **Three things in the full registration are not components**, and missing them is a runtime error rather than "one less control": `$ELEMENT.size` (without it the whole site's controls fall back to medium), the `v-loading` directive and `$loading` (two exports of the same module; `Vue.use(Loading)` provides both at once), and `$message`/`$notify`/`$msgbox`/`$alert`/`$confirm`/`$prompt` on the prototype.
- **Verification**: production-build Vue degrades **silently** on unknown components (renders a DOM tag with the same name, zero console warnings), so "it looks normal" page by page is not evidence. The criterion is to scan the DOM of 28 routes in the browser for leftover `el-*` element names, then call each of the four services once. The guard reconciles three tag sources: site templates and JSX, `@es-plus/vue2` templates (which rely on global registration), and controls fetched by name via `h('el-xxx')`.

### Reproduce

```bash
npm run build:libs
cd es-plus-docs && npm run build && cd ..
cd es-pc && npm run build && cd ..
cd es-eui && npm run build && cd ..   # when dist is held by a dev server: npx vue-cli-service build --dest dist-verify, then weigh with BUDGET_DIST=dist-verify
node scripts/check-bundle-budget.mjs --verbose
# weigh an independent outDir (without overwriting dist): BUDGET_DIST=../.tmp-eval/p2/dist-main node scripts/check-bundle-budget.mjs --site=es-plus-docs --verbose
# verify the exported artifacts: npm run cases:metrics:check / npm run check:eval-freshness
```

`--verbose` prints the largest chunks in the first screen. Without it you only get the total — and "how much in total" is almost never what you want to know. **Build before weighing**: `dist` is a build artifact; editing docs or adding routes does not update it automatically; weighing an old `dist` gives an understated first screen (see the methodology note at the top).

### What is not done yet

The largest block on the main site is now `element-plus` at 288.8 KB, and **the site side can no longer change it**: `@es-plus/*` components themselves do `import { ElTable } from 'element-plus'`, so that weight is determined by how the library uses it, not by how the site registers it. To go further there are only two paths — change the renderer (unrealistic), or make the library's internal component dependencies optional (that is a library architecture change, not a site performance batch). Next is the entry `index` at 124.3 KB (93.9 on 2026-10-28) — it includes growth from new route metadata, navigation, and i18n copy, which is **site-side** room that can still be made on-demand (next step: split route metadata / language copy out of the entry into on-demand chunks).

es-pc's biggest single drop from 638.5 to **479.5** is **P1-7 (landed 2026-12-19)**: `import * as Icons` in `adapter-antdv/src/utils/icon.ts` (789 icons / 181.4 KB gz) changed to "register the 73 icons the repository actually uses by default + valid unregistered names fall back lazily via dynamic `import()`"; at the same time the antd/icons barrel entry was removed from es-pc's `manualChunks` (otherwise the whole package would still be pulled statically into the first screen). The remaining 479.5 is mainly the antd components imported directly by the adapter (about 331.5 library-side floor) and entry code; it is still about **79.5 KB** short of 400, and the next step can only be changing the adapter's antd dependency granularity (library-side architecture change) or splitting the entry further. **Release stance**: P1-7 is live in source and on this site (source adapter build) and has shipped in the **2.1.1 batch (2026-12-21)**; 2.2.0 is now released (2026-12-28); a valid but unregistered ADV icon loads the full icon package asynchronously on first render (icons are never dropped, but it costs one extra request) — use `registerAntdIcons` to pre-register and avoid it.

es-eui's 297.6 KB = `chunk-vendors` 229.2 (Vue 2 + Element UI's on-demand parts + `@es-plus/vue2` core; vxe is lazily loaded with the route and not in the first screen) + `app` 68.4 (site shell and pages; includes the C mapping host shim at about +1.0–1.3; grown with home/navigation content after P1). There is no next whole block to take on the library side; there is still room on the `app` side (next step: split home / navigation into chunks).

The cost of on-demand loading is that "which route / which step needs what" becomes a list to maintain. There are now seven: the main site's `vxe-loader.ts` route list, the `ELEMENT_PLUS_COMPONENTS` component list, the example glob's eager strategy, the `doc-meta.ts` slug list, plus each subsite's `vxe-loader.js` route list, es-pc's `ANT_DESIGN_VUE_COMPONENTS`, and es-eui's `ELEMENT_UI_COMPONENTS`. All are nailed down by front-door guards — adding an example without updating the list fails immediately; this is the only way to keep "on-demand" from degrading back to "full".

## Generation accuracy

### Methodology

`npm run eval:llm` is this repository's Layer-2 LLM accuracy scorer. For each golden case it drives the **real** NL → config path (the same steering prompt and few-shot as the MCP host and CLI `--ai`), then compares against the hand-written golden config:

- Field set (prop-set F1) — "did it find the right fields";
- Attribute accuracy on matched fields (`formtype` / `inQuery` / `inTable` / `inForm`);
- Action set (actions F1), the multiset of toolbar button codes;
- `exactIntent`: 1 only when the field set + all attributes + actions + button codes are all correct;
- `compiles`: whether the generator `generateFromConfig` can produce a page without throwing.

**Measurement integrity**: rows that were not measured (connection failure, truncated) are not "wrong answers", but they do not count as results either — the scorer counts them as 0 in the denominator, and `MAX_ERRORED_ROWS = 0` makes "any unmeasured row" mean **this run is not a measurement**. Partial failure is more insidious than total failure: one run once came out at 47.0% arithmetically, and what gave it away was `compileRate` at only 71.5% — the denominator had a pile of rows that never ran at all.

### Why this page does not treat readings as a long-term promise

Because readings expire, and they are **determined by the corpus**, not by the model: swap the corpus or change one scoring criterion and the same model can differ by dozens of percentage points. Carve one night's number into a marketing page and readers will treat it as a promise the next day — so the "current measurement" here is a **snapshot with date, corpus hash, model, and methodology**, not a citable long-term metric; the only long-term commitment is the gate target ≥95%.

The current reading is taken from the [README's heldout badge](https://github.com/liujiaao/es-plus/blob/master/README.md) and the repository's `__tests__/golden/last-accuracy.json` (each line carries the model, date, and corpus methodology; produced by the nightly eval). This site's [AI Verifiable Delivery · Evaluation](/guide/ai-delivery#ad-eval) shows the same set of readings and weak dimensions. The fragment assembly dashboard only shows "fragment = tool (frozen args)" artifacts and the three renderers — **no accuracy numbers**. Reproducing needs an LLM key and budget:

```bash
npm run eval:llm -- --limit 5     # run 5 probe cases first to confirm the key / relay works
npm run eval:llm                  # full run (not re-run in this P2 docs refresh; reuses the 2026-12-16 artifact)
```

### What this does not prove

- **Covers only the heldout corpus**, not arbitrary natural language. How well descriptions outside the corpus generate is not measured.
- **Measured on one model + one prompt set only.** Change the model or the steering and the numbers do not transfer.
- **Accuracy means "agrees with golden", not "business-correct".** The golden itself is human-written, and its bias enters the score as-is (this repository has fixed two such yardstick defects).

### Current measurement (2026-12-16 · deepseek-flash · baseline v9 · not re-run this time)

> Readings vary with model / corpus / date and are not written as a long-term promise; methodology and definitions are in the README and `docs/internal/wave-2-production-trust-design.md`.
>
> Data source: `__tests__/golden/last-accuracy.json` with `measuredAt 2026-12-16T14:46:37.615Z`, `corpusHash 98ead2e9d6c56485`, `measurement: complete`, `cases 239` (215 heldout), `scoredRows 453`, `erroredRows 0`, `notMeasuredRows 0`; baseline `accuracy-baseline.json` `version: 9`. **This P2 docs refresh did not re-run `eval:llm`** (needs an LLM key / relay and budget) — the table below is a snapshot of that artifact; after re-running, update this table, `check:site-claims`, and `/guide/ai-delivery` together.

| Metric | Current value | Notes |
| --- | --- | --- |
| `definition95` (gate) | **95.35%** (205/215) (corpusHash 98ead2e9d6c56485) | 182 zero-edit + 23 scripted convergence within 3 turns; target ≥95% |
| `scoped zero-edit` | **84.65%** (182/215) (corpusHash 98ead2e9d6c56485) | First turn only, scoring only dimensions the request explicitly pinned (no convergence opportunity) |
| `core` (zh / en, `byLanguage`) | **47.44%** (zh, 215 heldout) / **52.11%** (en, 190 heldout) (corpusHash 98ead2e9d6c56485) | Full config equality on all four dimensions (no dimension clipping); en's core is not the same number as the en `definition95` on the next row |
| `en` leg `definition95` (observed) | **75.79%** (144/190) (corpusHash 98ead2e9d6c56485) | Ratchet only ("must not drop"), no absolute line; `en propSet` 91.1% (173/190) |
| `exactIntentFull` | **32.56%** (corpusHash 98ead2e9d6c56485) | Stricter full-config equality (field + attribute + action + button code all correct) |
| `compileRate` | **100%** (453/453) (corpusHash 98ead2e9d6c56485) | Artifacts pass real compilation (Tier A); zh 239 + en 214 |
| `typecheck` | **99.58%** (238/239) (corpusHash 98ead2e9d6c56485) | 1 case TS2304 (`ACTION_REQUESTS` undefined name) |

Weak dimensions (`completeness`, denominator = all 215 heldout cases; the separate `gated` denominator = rows the NL explicitly pinned, and the two cannot be subtracted; corpusHash 98ead2e9d6c56485): `permissions` 40% (8/20) · `tableBtns` 48% (12/25) · `operationColumn` 60% (9/15) (corpusHash 98ead2e9d6c56485) · `membership` 64.65% (139/215) · `dataOptions` 52.94% (63/119) (corpusHash 98ead2e9d6c56485); `formtype` 86.98% (187/215), `columns` 82.35% (28/34), and `isHidden` 85.19% (23/27) are also low; `defaultSort` 0/1 (n=1, a hint only, not a conclusion). These dimensions still need more work on the model / prompts / corpus.

- Corpus: 239 cases (215 heldout; plus 24 few-shot-derived); `vxeConfig` 3/3 (100%; corpusHash 98ead2e9d6c56485); eval command `npm run eval:llm` (needs a key / relay; not re-run this time). Per-item integrity: `scoredRows 453`, `erroredRows 0`, `notMeasuredRows 0`, `measurement: complete`.
- Failure samples / per-case details: `__tests__/golden/last-accuracy-misses.json` (same measurement as the main artifact).
- **Do not call these numbers an "AI usable rate / accuracy guarantee"**: they measure "first-turn hits or scripted convergence within ≤3 turns on explicitly pinned dimensions" and "agreement with golden", not business correctness.

## Line count and event-binding reduction

This is the only **bidirectionally trustworthy** methodology in the audit: write the same feature scope twice and count line by line. Measurements are in [Compare & Moat](/guide/comparison): query + table + pagination 123 → 77 lines, event bindings 7 → 1, `v-if` 2 → 0; but the small code-value column case is 36 → 43 lines (config is longer than hand-written). Numbers come from `docs/cases/cases-metrics.json` (measured from example source).

Reproduce:

```bash
npm run cases:metrics:check    # verify cases-metrics.json matches the example source
npm run cases:metrics          # recompute from docs/examples/{native,es}/*.vue
npm run one-config:gen         # template + glue / whole-page, two methodologies
```

## Render performance: not measured

This page has **no render-time or scroll-FPS numbers**, because this repository currently has no harness to measure them. To measure meaningfully you need fixed hardware, a fixed browser version, and fixed data sizes (for example first-frame and scroll FPS for 100 / 1000 / 10000-row tables); otherwise the numbers only reflect the machine that ran them.

Not measured does not mean not slow: vxe-table's virtual scrolling is a real advantage, but this repository has not verified it frame by frame. To earn the word "benchmark" we first need a harness; until then, this section stays empty.

## Continue reading

- [AI Verifiable Delivery](/guide/ai-delivery) — the page version of the eval methodology, current readings, weak dimensions, and "can / cannot"
- [Compare & Moat](/guide/comparison) — full methodology for line count and event bindings
- [Roadmap & Versioning](/guide/roadmap) — where the "not done yet" items above sit in the queue
- [Why ES-Plus](/guide/why-es-plus) — design tradeoffs and verifiable AI delivery
- Current accuracy reading: [README badge](https://github.com/liujiaao/es-plus/blob/master/README.md) · `__tests__/golden/last-accuracy.json`
- [Contributing Guide](/guide/contributing) — what you need to know before changing these guards and yardsticks
