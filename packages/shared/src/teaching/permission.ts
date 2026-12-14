/**
 * A33 单源块 B9：字段/列级权限门控（permissionValue）。
 *
 * prompt 的「per-field permission gate」规则与 schema 里字段/列的 permissionValue describe
 * 讲的是同一件事：这是 RBAC 权限码（宿主全局 permission(code) 消费），不是数据驱动条件
 * （后者是 isHidden / reactions）。原文搬运，值一字不改 ⟹ 指纹与快照不变 ⟹ 零评测成本。
 */

/** prompt 规则原文 */
export const PERMISSION_VALUE_TEACHING = '- per-field permission gate → `permissionValue` (a permission CODE string, consumed by the host\'s global permission(code) — this is RBAC, NOT a data-driven condition; for "depends on another field\'s value" use `isHidden` when the field merely appears/disappears, or `reactions` when its options / required / disabled / value must change)'

/** schema describe 原文 */
export const PERMISSION_VALUE_DESCRIBE = "Permission CODE gating this field (RBAC, checked by the host's global permission(code)) — NOT a data-driven condition: use `isHidden` for show/hide by another field's value, `reactions` for options/required/disabled linkage."
    

/** schema describe 原文 */
export const COLUMN_PERMISSION_VALUE_DESCRIBE = 'Permission code; the column is not rendered without it'

/** 跨投影锚点：同一事实的两个投影里都必须出现这些片段。 */
export const PERMISSION_SHARED_ANCHORS = ["permissionValue","permission"] as const
