/**
 * A33 单源块 B8：列宽 / formLayout 的教学与 schema describe。
 *
 * ## 为什么这块要单源
 *
 * 「列数由**字段**决定、formLayout 没有 span 键」是一条**容易写错且必须两处一致**的事实：
 * 模型看 prompt、宿主/编辑器看 schema describe。此前两处各写一份（prompt 一句话 + 三个
 * describe），改一处忘另一处就会让「列宽怎么配」在两个入口给出不同答案。
 *
 * ## 为什么是「原文搬运」而不是重新措辞
 *
 * 本块的输出会进 `promptFingerprint`（crud/prd/fragments）与 `tools/list` 快照。
 * 只要**字符串值一字不改**，指纹不变 ⟹ 不需要重跑 3.5h 评测；结构收益（单一来源 +
 * 跨投影断言）立刻拿到。真正的内容瘦身属于 Track-2，需单独配对跑批。
 *
 * 投影：
 *   · `SPAN_TEACHING_FULL` —— prompt 里的完整规则（模型教学用，讲清「为什么」与陷阱）；
 *   · `SPAN_DESCRIBE_*`   —— schema 的 API 文档（宿主/编辑器用，短、可读）。
 * 两者由同一个文件持有，并由 `check:prompt-teaching` 断言「同一条事实在两边都在」。
 */

/** prompt 规则原文（模型教学用） */
export const SPAN_TEACHING_FULL = 'Query-form and add/edit-form column width come from the FIELD, never the layout: to make the query form N columns set `querySpan` on each query field, and to make the add/edit form N columns set `formSpan` on each form field (values 1–24, so 2 columns = 12 each, 3 columns = 8 each). `formLayout` (top-level or per-dialog) carries ONLY `labelWidth`, `minFoldRows` and the form-grouping `layout` container — it has NO `span` key, so never express a column count there. When the description STATES a label width, you MUST emit it, in the slot that matches the form it describes: "查询表单标签宽度 90px" → top-level `formLayout: { labelWidth: "90px" }` (the top-level slot is the QUERY form); "新增/编辑表单标签宽 100px" → `dialogs.add.formLayout.labelWidth` AND `dialogs.edit.formLayout.labelWidth` (each dialog form carries its own). A stated label width is a requirement — dropping it, or putting it on a field, is a failure.'

/** `querySpan` 的 schema describe 原文 */
export const SPAN_DESCRIBE_QUERY_SPAN = 'Grid width of this field in the query form (1-24; 2 columns = 12 each). Column count is set PER FIELD — `formLayout` has no span key.'

/** `formSpan` 的 schema describe 原文 */
export const SPAN_DESCRIBE_FORM_SPAN = 'Grid width of this field in the add/edit form (1-24; 2 columns = 12 each). Column count is set PER FIELD — `formLayout` has no span key.'

/** `formLayout` 的 schema describe 原文 */
export const SPAN_DESCRIBE_FORM_LAYOUT = 'Form collapses when rows exceed this number'

/**
 * 跨投影锚点：同一事实的两个投影里都必须出现这些片段。
 * 由 `check:prompt-teaching` 逐条断言 —— 这是「单源不漂移」的可执行定义。
 */
export const SPAN_SHARED_ANCHORS = [
  'formLayout',
  'span',
  '12',
] as const
