/**
 * A33 单源块 B4：列与筛选（columns / prop / type / groups）。
 *
 * prompt 有两条规则（多级表头与非字段列、列筛选）与 schema 的 `columns` 顶层 describe、
 * ColumnSchema 的 `prop`/`type`/`groups` describe 讲同一组事实：columns 是覆盖式逃生口、
 * 组表头用 groups 嵌套、非字段列用 type。
 *
 * 原文搬运（值一字不改）⟹ 指纹与 tools/list 快照不变 ⟹ 零评测成本。
 */

/** prompt 规则原文 */
export const COLUMNS_ESCAPE_HATCH_TEACHING = 'Multi-level group headers and non-field columns (row number / checkbox / expander) cannot be expressed by the flat `fields` array — use the top-level `columns` array (an escape hatch aligned with the renderer `TableColumn`). When present it REPLACES the derived table columns (override, not merge), while `fields` still drives the query/add/edit forms. A group header is `{ label, groups: [ …child columns… ] }` — cross-renderer safe to 2 levels (antdv supports more; vue3/vue2 default tables flatten beyond one nesting). A non-field column is `{ type: "index" | "selection" | "expand" }` (no prop/label needed). The operation column is STILL appended from `actions`/`operationColumn`, so do not add it to `columns`. Use `columns` only when the NL asks for grouped headers, index/selection/expander columns, or per-column filters; otherwise keep the plain `fields` array. HARD RULE: when the request states an explicit column ORDER ("四列展示，顺序照此" / "按此顺序" / "依次为"), you MUST emit the top-level `columns` array in exactly that order — the derived columns from `fields` do not preserve a stated order.'

/** prompt 规则原文 */
export const COLUMN_FILTERS_TEACHING = 'Column filters ("某一列可以按…筛选", "登机口列做文本包含筛选", "等级列可以多选筛选") → put `filters` on the FIELD (D2: field-level filters are projected onto its derived table column), so you do NOT need the top-level `columns` array just for filtering. `filters` is PLAIN JSON, never a function: `text` is the dropdown label, `value` is the row value it matches. Three kinds by wording: single-select ("单选" / "按…下拉筛选") → `filterMultiple: false`; multi-select ("多选筛选") → `filterMultiple: true` (the default, so omitting it is fine); text-contains ("关键字 / 文本包含筛选") → `filterMode: "includes"` (default is `"equals"`, an exact match). If the field already has `dataOptions` (a Select) and the NL says to filter by those values, `autoFilters: true` derives the filter options from it instead of duplicating them. Only fall back to the top-level `columns` array when you ALSO need multi-level headers, non-field columns (index/selection/expand) or a column order that differs from `fields` — then copy EVERY table-visible field into it (it REPLACES the derived columns) and put the same four keys on the named column. Filtering is LOCAL (the wrapper filters rows in the browser).'

/** schema describe 原文 */
export const COLUMNS_DESCRIBE = "Explicit table columns (escape hatch over the `fields`-derived columns). When present it REPLACES the derived data columns (override, not merge) — `fields` still drives the query/add/edit forms. Use it for multi-level group headers (`groups`), and non-field columns (`type`: index/selection/expand). The operation column is STILL appended from `actions`/`operationColumn` (set `operationColumn:false` to manage it yourself). Omit to keep the derived one-field-one-column behavior."
  

/** schema describe 原文 */
export const COLUMN_PROP_DESCRIBE = 'Data key for this column, e.g. "userName". Omit for non-field columns (type: index/selection/expand).'

/** schema describe 原文 */
export const COLUMN_TYPE_DESCRIBE = "Non-field column kind: 'index' = row number, 'selection' = checkbox column, 'expand' = row expander (needs a content slot / expandConfig). Omit for a normal data column."
    

/** schema describe 原文 */
export const COLUMN_GROUPS_DESCRIBE = 'Nested child columns for a GROUP HEADER (multi-level). Recursive. Cross-renderer safe up to 2 levels (antdv supports N; vue3/vue2 default tables flatten beyond 1).'
    

/** 跨投影锚点：同一事实的两个投影里都必须出现这些片段。 */
export const COLUMNS_SHARED_ANCHORS = ['columns', 'groups', 'type', 'index'] as const
