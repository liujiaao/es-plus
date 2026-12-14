/**
 * A33 单源块 B1：三区归属（inQuery / inTable / inForm）。
 *
 * prompt 的排除规则（「描述明确排除某字段时写 false，并指明是哪一区」）与 schema 三个布尔键的
 * describe 讲同一组事实：默认全 true，只有明确排除才写 false。
 * 原文搬运，值一字不改 ⟹ 指纹与快照不变 ⟹ 零评测成本。
 */

/** prompt 规则原文 */
export const THREE_AREAS_TEACHING = 'Exclude ONLY where the description says so, and write that exclusion explicitly: emit `false` when the description EXCLUDES the field from an area — it enumerates that area ("查询条件有用户名、状态", "表格展示 A、B、C") and this field is not among them, or it says the field belongs elsewhere ("只在表格里看"). Do NOT invent an exclusion when the description simply never mentions that area — silence means included (the schema default is `true`, and an omitted key is treated as included everywhere downstream). Only an explicit `false` excludes. One trap before you emit `inForm:false`: a READ-ONLY page ("只读", `actions: ["view"]`) still derives its 查看 dialog from the fields with `inForm !== false` — marking EVERY field `inForm:false` leaves that dialog with no form items, so the 查看 button opens nothing (a silent dead button). Keep `inForm` default on the fields the detail view should show; only exclude fields the description says are not filled in a form.'

/** schema describe 原文 */
export const IN_QUERY_DESCRIBE = 'Show as a query/filter field above the table'

/** schema describe 原文 */
export const IN_TABLE_DESCRIBE = 'Show as a table column'

/** schema describe 原文 */
export const IN_FORM_DESCRIBE = 'Show in the add/edit form'

/**
 * 跨投影锚点**对**：同一概念在两个投影里的说法不同（prompt 用键名、describe 用英文语义），
 * 所以不能要求同一字面量两边都出现 —— 这里要求「每种说法各自出现在它该在的一侧」。
 */
export const THREE_AREAS_SHARED_ANCHOR_PAIRS = [
  ['查询条件', 'query/filter field'],
  ['表格展示', 'table column'],
  ['inForm', 'add/edit form'],
] as const
