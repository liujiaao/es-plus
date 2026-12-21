/**
 * English overlay for advanced docs (Tier 1 pilot: page title + description).
 * See docs/internal/components-advanced-english-strategy-2026-12-21.md.
 */
export const docsDataEn: Record<string, { title: string; description: string }> = {
  'use-dialog': {
    title: 'useDialog — Programmatic Dialogs',
    description:
      'Vue 3 programmatic dialog hook with JSX rendering, form integration, nested dialogs and other advanced features.',
  },
  linkage: {
    title: 'Advanced Linkage Composition',
    description: 'EsForm, EsTable and useDialog composed together for complex business scenarios.',
  },
  'vxe-table': {
    title: 'High-performance vxe-table',
    description:
      'Switch to the high-performance vxe-table engine with one line (`options.engine: "vxe"`) to gain virtual scrolling, inline editing, tree data, export, toolbar and server-side paging while keeping the es-plus configuration and linkage model. The engine can switch at runtime: the same columns / data migrate between renderers, preserving selection, sorting and column widths.',
  },
}
