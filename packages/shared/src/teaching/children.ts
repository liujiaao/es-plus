/**
 * A33 单源块 B10a：嵌套对象表单分区（Field.children）。
 *
 * prompt 的「Nested-object form sections」规则与 schema `children` 的 describe 讲同一组事实：
 * 父字段变成整行分区标题、子字段 prop 相对父级、容器不绑数据（永远不是表格列）、只允许一层、
 * 子字段不能再带 children（数组子表单不在声明式契约内）。
 * 原文搬运，值一字不改 ⟹ 指纹与快照不变 ⟹ 零评测成本。
 */

/** prompt 规则原文 */
export const CHILDREN_TEACHING = 'Nested-object form sections ("地址是一组字段 / 收货信息包含省市区和详细地址 / 联系人和电话属于同一个对象") → put a `children` array on the PARENT field instead of flattening the group into top-level fields. The parent becomes a full-width heading row and renders NO input control of its own, so OMIT its `formtype` (and `attrs`/`rules`/`dataOptions`). Write each child\'s `prop` RELATIVE to the parent — child `city` binds `address.city` — unless it is already absolute (`address.city` stays as written); the parent `prop` is just the object key (`address`). ONE level only: a child MUST NOT carry its own `children` (deeper nesting is ignored at runtime with a warning). The container binds no data and is NEVER a table column, so do not put it in `columns` and leave its `inTable` flag at the default; children inherit the parent\'s `group` unless they name their own, and each child still follows the normal three-area partition (inQuery / inTable / inForm). Do not use this for grouping without an object: "分成基础信息/权限设置两块" is the form-grouping `layout`, not `children`; and for a list of repeated sub-records (array sub-form) this key is out of scope.'

/** schema：`children` 的 describe 原文 */
export const CHILDREN_DESCRIBE = "Nested-object FORM grouping (ONE level only): this field becomes a full-width section heading; its children render under it. Child `prop` is relative to this field (`city` → `address.city`) unless absolute. The container binds NO data (never a table column) — omit `formtype`; children cannot declare `children` (array sub-forms are OUT of the declarative contract — use `render` or host-owned UI)."
    

/** 跨投影锚点：同一事实的两个投影里都必须出现这些片段。 */
export const CHILDREN_SHARED_ANCHORS = ['children', 'formtype', 'children`'] as const
