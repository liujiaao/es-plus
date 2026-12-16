/**
 * A33 单源块 B10b：vxe 行内编辑 + render 契约（剩余高置信重复）。
 *
 * 10 块迁移后重测：重复事实 54 → 21 条，prompt 侧 10,780 → ≈4,779 字符；
 * 高置信（包含度 ≥0.85）只剩 3 条，全部落在本块：
 *   · 行内编辑三件套里 `keepSource` 的语义（prompt 规则 ↔ tableOptions.editConfig describe）；
 *   · 「表单行为优先声明式键」/「required hint 只能放 placeholder」/「digits 仅 float 分支」
 *     （prompt 行内编辑与 render 规则 ↔ Field render / editRender.props describe）。
 * 其余 0.6–0.75 的 17 条是**互补内容**（prompt 讲语义、describe 讲 API），不属于原文搬运，
 * 留给 Track 2（事实模型 + 双投影渲染，需配对评测）。
 *
 * 原文搬运，值一字不改 ⟹ 指纹与快照不变 ⟹ 零评测成本。
 */

/** prompt 规则原文 */
export const INLINE_EDITING_TEACHING = 'Inline row editing ("表格行内编辑", "双击单元格改数量", "点单元格直接改") → THREE parts MUST be given together, all under the vxe engine: (1) `tableOptions.engine: "vxe"`; (2) the table-level switch `tableOptions.editConfig` — `{ trigger?: "click" | "dblclick" | "manual", mode?: "cell" | "row", showStatus?, showUpdateStatus?, showInsertStatus?, autoClear?, enabled? }` (defaults are trigger:"click", mode:"cell"); (3) a per-column `columns[].editRender` on EVERY column the description makes editable — `{ name: "$input" | "$select" | "$textarea" | "$date", type? : "default" | "visible", options?: [{label,value}], props?, autofocus?, defaultValue? }` ("$select" wants `options`). NUMERIC editors are chosen by the precision wording: "a number/amount" → `props.type: "number"`; "two decimal places" → `props.type: "float"` + `props.digits: 2` (only the float branch reads `digits`; `precision` is NOT a `$input` prop and is silently inert); "integer" → `props.type: "integer"`. `props` also takes `min`/`max`; a "required hint" can only live in `placeholder` — `$input` has NO `required` validation (the attribute is forwarded but does nothing at runtime). Mark ONLY the columns the description names as editable ("单击单元格修改价格" → just that column): a column carrying `editRender` IS editable, so over-marking an identifier/display column silently lets users rewrite it. Which columns to mark is decided by the wording — three cases: (a) a NAMED column ("修改价格") → only that column, keep `mode: "cell"`; (b) "整行编辑 / whole-row editing" → mark EVERY data column and set `mode: "row"` (in row mode a cell without `editRender` is still read-only, so a partial set silently gives a half-editable row); (c) "表格支持行内编辑" with no column named → mark EVERY data column, keep `mode: "cell"` (edit one cell at a time). A column WITHOUT `editRender` is NOT editable, so `editConfig` alone is a no-op; and BOTH are silently ignored at runtime unless the engine is vxe (the generator warns otherwise). Use the top-level `columns` array to declare those editable columns (it REPLACES the derived table columns, so every table-visible field must appear inside it; the operation column is still auto-appended from `actions`). Editing writes straight into the row objects of `:data-source` at runtime (the table holds the same row references, so the host also gets `update:dataSource`; `keepSource` is auto-enabled only to keep a snapshot for `revertData()` — it is NOT a private copy). The host learns WHICH cell changed, and its previous value, from the `cell-edit` event: `{ row, prop, value, oldValue }` (emitted on blur / row switch; one event per changed cell in row mode; never for an unchanged cell). Function-valued `editRender.events` and custom-registered renderers are OUT OF SCOPE.'

/** prompt 规则原文 */
export const RENDER_CONTRACT_TEACHING = '- fully custom TABLE CELL → `render` (a function source string; honored as a scoped slot). A form-control render is NOT deliverable — form items are JSON data — so it is kept as a marked TODO(es-plus) marker and the field falls back to its declared control; for custom FORM behaviour prefer the declarative keys (rules/attrs/dataOptions/reactions)'

/** prompt 规则原文（P2-1 后补：prompt 缺 columnConfig 教学 → 194 的「列宽可拖拽」多次漏 columnConfig） */
export const VXE_COLUMN_CONFIG_TEACHING = 'vxe table options beyond inline editing are pure JSON under `tableOptions` and only take effect with `engine: "vxe"` (the generator warns otherwise): toolbar buttons ("vxe 工具栏", "导出/刷新/自定义列按钮") → `toolbarConfig: { export?: true, refresh?: true, custom?: true }` ("自定义列" → `custom: true`); column width / resizing ("列宽可以拖拽调整", "列宽可调", "列可拖拽") → `columnConfig: { resizable: true }` (other keys: `drag`, `showOverflow`); keyboard / mouse / validation / print / export / sequence → `keyboardConfig` / `mouseConfig` / `validConfig` / `printConfig` / `exportConfig` / `seqConfig`. Emit EVERY option the description asks for in addition to `engine: "vxe"` — a toolbar request does NOT imply `columnConfig`, and a column-drag request MUST emit `columnConfig: { resizable: true }` even when `toolbarConfig` is also emitted; omitting it silently drops the feature.'

/** schema describe 原文 */
export const TABLE_EDIT_CONFIG_DESCRIBE = "How editing is entered (default 'click')."

/** schema describe 原文 */
export const FIELD_RENDER_DESCRIBE = "Extension point: a render-function source string for a custom TABLE CELL, e.g. \"(_, { row }) => h(ElTag, { type: row.status === 1 ? 'success' : 'danger' }, () => row.statusLabel)\" (wired to a scoped slot). A FORM-control render cannot be inlined (form items are serialized as JSON data), so it is preserved as a marked TODO(es-plus) marker in the SFC — NOT silently delivered; prefer the declarative rules/attrs/dataOptions/reactions for FORM behaviour."
  

/** schema describe 原文 */
export const EDIT_RENDER_PROPS_DESCRIBE = "Props forwarded to the editor. `$input` vocabulary: `type` = text|number|integer|float|date|week|month|year; `digits` = decimals (only the 'float' branch reads it); `min`/`max`; `placeholder`. '保留两位小数' ⟹ `{type:'float',digits:2}`; `precision` is NOT a prop and is inert; there is NO `required` validation (a hint can live in `placeholder`)."
          

/** 跨投影锚点：同一事实的两个投影里都必须出现这些片段。 */
export const TABLE_VXE_SHARED_ANCHORS = ['keepSource', 'revertData', 'placeholder', 'digits'] as const
