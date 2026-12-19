---
title: 'Contributing'
route: '/guide/contributing'
canonical: 'https://main.esplus-ai.com/guide/contributing/'
source: 'es-plus-docs/src/docs/contributing.en.md'
type: 'guide'
---
# Contributing

This page is the site edition of `CONTRIBUTING.md`: local development, what must run before you submit, and which places to touch when adding a doc. The copy in the repository root is authoritative; if the two conflict, it wins.

## Environment and first install

```bash
git clone https://github.com/liujiaao/es-plus.git
cd es-plus
npm install --legacy-peer-deps
npm run build:packages
npm test
```

`--legacy-peer-deps` is not optional: the monorepo root carries both the element-ui (Vue 2) and element-plus (Vue 3) peer chains at once, and npm 7+ strict resolution rejects that outright.

`npm run build:packages` builds every publishable package in dependency-topology order: `schemas:sync → core → shared → vue3 → vue2 → adapter-antdv → cli → mcp-server`.

> Consumer packages (vue2 / vue3 / adapter-antdv / cli / mcp-server) build `@es-plus/core` and `@es-plus/shared` automatically through the `pretest` / `pretypecheck` / `prebuild` hooks. But some scripts read the **build output** under `packages/*/build/` directly (for example `npm run eval:llm` and the three-renderer e2e), so after changing core / shared source, run `npm run build:libs` first. When adding a consumer package, wire up all three `pre*` hooks — missing `prebuild` once broke every e2e run in CI.

## Running tests and guards

| Command | What it runs | When to run it |
|---|---|---|
| `npm test` | unit tests for all packages | any change |
| `npm run test:e2e` | e2e matrix of vue2 / vue3 / antdv × schema / sfc | touching the rendering layer, schema, or generators |
| `npm run check:consistency` | ~90 guards chained together (contracts, generators, site claims, SEO, navigation…) | before submitting; a full run takes about ten minutes |
| `npm run check:prerender` | whether static HTML for content pages matches the data source | **after building**, after changing any doc or registry |
| `npm run check:bundle-budget` | the actual first-screen JS weight of the three sites | **after building**, after changing dependencies or entry points |

The last two need build output and are deliberately not part of the `check:consistency` chain — consistency has to be able to run on a clean checkout with no `dist`.

When a guard fails, read its file header first: the first block of every `scripts/check-*.mjs` states which **defect that already happened** it guards against. The fix is to fix that defect, not to loosen the assertion; if you really must loosen it, write the reason in the same file (most guard thresholds already have precedent next to them).

## The three documentation sites

None of the three sites sits inside the root `workspaces`; each has its own `node_modules` and lockfile, and reaches local packages through `file:` dependencies plus bundler aliases:

| Site | Stack | Build |
|---|---|---|
| `es-plus-docs` | Vue 3 + Vite + Element Plus | `cd es-plus-docs && npm run build` (includes prerender) |
| `es-pc` | Vue 3 + Vite + Ant Design Vue | `cd es-pc && npm run build` |
| `es-eui` | Vue 2.6 + vue-cli / webpack + Element UI | `cd es-eui && npm run build` |

Site builds must `cd` into the directory first — running them from the repo root does not build the site. `es-eui`'s `dist` is sometimes held open by a local dev server; in that case use `npx vue-cli-service build --dest dist-verify`, add `BUDGET_DIST=dist-verify` when weighing, and delete it afterwards.

## Adding a guide: what to touch

A guide's body and its entry points live in five places; missing any one of them shows up as a "silent error" (the page opens, but search cannot find it, or the sidebar has no entry, or previous/next jumps to the wrong page):

1. **Body**: `es-plus-docs/src/docs/<slug>.md`. The H1 is the title, and the first paragraph becomes the description (used by `llms.txt`, the prerendered page's `description`, and search snippets).
2. **Registry**: `es-plus-docs/src/docs/doc-registry.ts` — add the raw `import` plus an entry in `docsData`. This is the only source of truth for what is reachable at `/guide/:slug`.
3. **Sidebar**: add `{ path, labelKey, icon }` to a group in `es-plus-docs/src/components/layout/AppSidebar.vue`.
4. **Two locale entries**: `sidebar.*` in `src/locales/zh-CN.json` and `en-US.json`. Add only one and the other language shows a raw key; `npm run check:nav-coverage` turns red.
5. **Previous/next order**: `NAV_ORDER` in `es-plus-docs/src/views/Doc.vue`, consistent with the sidebar reading order.

Then regenerate the site artifacts and verify:

```bash
npm run sitemap:gen && npm run site-seo:gen && npm run llms:gen
cd es-plus-docs && npm run build && cd ..
npm run check:nav-coverage && npm run check:sitemap && npm run check:llms
npm run check:site-seo && npm run check:prerender
```

Numbers in the docs are reconciled against source by `npm run check:site-claims` and the source itself (for example, "N control types" must equal the actual length of `VALID_FORM_TYPES`). Before writing a nice-looking number, confirm that it was counted from code.

## Commit conventions

Use [Conventional Commits](https://www.conventionalcommits.org/), with Chinese descriptions as the default. Use `feat` / `fix` / `docs` / `style` / `refactor` / `test` / `chore` / `release` for the type; scope is limited to package names (`core` / `shared` / `vue2` / `vue3` / `antdv` / `legacy` / `cli` / `mcp-server` / `docs` / `e2e` / `ci` / `deps`).

```text
fix(vue2): inline @vue/composition-api into dist to fix UNRESOLVED_IMPORT
feat(mcp-server): add --diagnose subcommand for self-check
docs(vue2): clarify auto polyfill management since 1.1.0
```

**Commit in topic-sized batches**: one commit does one thing. If a guard fix also changes three pieces of copy, reviewers cannot revert just one of them.

## PR admission

The following are required:

- CI is fully green (typecheck, e2e, consistency checks).
- Changes come with matching tests: bug fixes get a regression test, new features get a behavior test.
- Breaking changes are explicitly marked `BREAKING CHANGE:` in the PR description, with a migration path.
- Changes that affect release sync a changeset (`npx changeset`).
- Public API changes sync the `es-plus-docs` documentation.

Review focuses on: type contracts (`@es-plus/core/types` affects the three rendering layers), bundle size (dist growth over 10% on vue2 / vue3 / adapter-antdv needs an explanation; over 30% is treated as `minor`), and the consistency of cross-package peer dependency ranges.

## Four conventions for new code

1. New features go into `core` first, so all three rendering layers get them automatically.
2. Renderer differences go through the adapter pattern, with each side implementing the same interface.
3. Do not put fields in the config schema that only a single renderer has — unless there is a clear fallback.
4. Breaking changes go through at least one minor version of deprecation.

## Release and versioning

Changesets manages versions; GitHub Actions publishes through OIDC (a local `changeset publish` always gets a 403). For the split between linked and independent versioning, the prerelease flow, and version-number rules, see [Roadmap & Versioning](/guide/roadmap) and the repo's `RELEASE.md`.

## Reporting bugs and requesting features

GitHub Issues: <https://github.com/liujiaao/es-plus/issues>. Bug reports should include: version, render target, and a minimal config snippet. First response is within 72 hours (business days); security vulnerabilities go through `SECURITY.md`, with a 24-hour first response.

Submitting a PR means you agree to publish your contribution under the MIT license.

## Continue reading

- [Roadmap & Versioning](/guide/roadmap) — what is in the queue, and why that order
- [Performance & Accuracy Benchmark](/guide/benchmark) — before touching size or accuracy, know where the numbers come from
- [FAQ](/guide/faq) — usage-side questions, not development-side
