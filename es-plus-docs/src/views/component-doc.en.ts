/**
 * English overlay for component docs (Tier 1 pilot: page title + description).
 *
 * Strategy: docs/internal/components-advanced-english-strategy-2026-12-21.md
 * - Tier 1 (this file): page title + description, shown when locale === 'en-US'.
 * - Tier 2 (next batch): feature cards + example-group labels.
 * - Tier 3: demo titles/descriptions + API tables (API tables are source-derived;
 *   they follow the Chinese source until a typed English reference is worth
 *   maintaining).
 * Demo UI/code stay Chinese in this phase; the page shows an explicit notice.
 */
export const docsDataEn: Record<string, { title: string; description: string }> = {
  'es-form': {
    title: 'EsForm — Advanced Form',
    description:
      'Enhanced form component built on Element Plus: configuration-driven fields, declarative linkage, async options and layout modes.',
  },
  'es-table': {
    title: 'EsTable — Advanced Table',
    description:
      'Enhanced table component built on Element Plus: configuration-driven columns, automatic pagination, remote data and row actions.',
  },
  'es-crud-page': {
    title: 'EsCrudPage — Schema-driven Full-page CRUD',
    description:
      'Schema-driven full-page CRUD component: multiple dialogs, declarative button–dialog bindings, custom rendering and permission control.',
  },
  'es-dialog': {
    title: 'EsDialog — Declarative Dialog',
    description:
      'Declarative dialog component: `v-model:visible` controls visibility, the default slot holds content and `configBtn` / `footer` slots hold actions; it shares the same base as `useDialog()` (dialog / drawer, beforeClose gate, fullscreen, drag and cache).',
    moreExamples: { path: '/advanced/use-dialog', label: 'useDialog imperative dialogs · 13 examples →' },
  },
  'es-error-boundary': {
    title: 'EsErrorBoundary — Error Boundary',
    description:
      'Component-level error fence: a subtree failing in render / lifecycle / watchers degrades only that block, reports through the error event and recovers in place with `reset()` — one broken component does not take down the page.',
  },
  'svg-icon': {
    title: 'SvgIcon — Icon',
    description:
      'Unified icon outlet: sprite symbols coloured by `currentColor` and sized by font size, plus external http(s) images — no need to hand-write `<svg><use>` in every feature.',
  },
}
