/**
 * A33 单源块 B5：表格结构（行合并 mergeConfig / 树形 treeConfig / 行展开 expandConfig）。
 *
 * 这三块在 prompt 里各有一条教学规则，在 schema 里各有一组 describe，讲的是同一组事实：
 *   · mergeConfig：rowsBy 按相邻相等值合并（rowspan），与 spanMethod 的区别；
 *   · treeConfig：childrenField / 变换模式，静态树 vs 懒加载；
 *   · expandConfig：展开行的只读字段列表（与 tableOptions.expandConfig 的 vxe 开关不是一回事）。
 *
 * 搬家方式：**原文搬运**（值一字不改）→ promptFingerprint 与 tools/list 快照都不变，
 * 因此不需要重跑评测；收益是「同一块只有一处持有原文 + 跨投影锚点断言」。
 */

/** prompt：行合并教学规则（原文） */
export const MERGE_CONFIG_TEACHING = 'Row merge / grouped rows ("合并单元格", "同一个部门只显示一次", "分组表", "同一类只显示一次") → the top-level `mergeConfig`: `{ rowsBy: [...] }` (a non-empty STRING ARRAY). Each named column is grouped by ADJACENT-EQUAL values: the first row of each run keeps the cell with `rowspan` = run length, the rest are merged away. The `rowsBy` ORDER IS the grouping axis — name the columns in the order the NL lists them. It is cross-renderer declarative DATA: the renderers translate it (el-table `span-method` / a-table column `customCell` / vxe `mergeMethod`), so NEVER hand-write a span function. DISTINCT from the FUNCTIONAL `tableOptions.spanMethod` (an arbitrary JS closure — Tier-3 and NOT cross-renderer): if both are set the explicit `spanMethod` wins and the generator warns. NOTE this is GROUPING, not a tree: rows stay FLAT (adjacent horizontal merge) — for parent/child nesting use the top-level `treeConfig` instead.'

/** prompt：树形教学规则（原文） */
export const TREE_CONFIG_TEACHING = 'Tree / hierarchical data ("树形", "部门树", "分类树", "父子层级", "子节点嵌套在父节点下") → the top-level `treeConfig`: `{ childrenField?, expandAll? }` — STATIC trees only. It renders parent/child levels from the nested child array in each row; `row-key` is emitted automatically (the default `rowkey` already covers it), so do NOT add anything for it. Set `childrenField` ONLY when the API nests children under a key other than `children` (e.g. `subItems`); set `expandAll: true` when the NL asks for all nodes expanded by default. Do NOT model lazy/async loading here (out of scope). SAME NAME but DIFFERENT LAYER from `tableOptions.treeConfig` (the vxe-only VxeTreeConfig) — always use the TOP-LEVEL key.'

/** prompt：行展开教学规则（原文） */
export const EXPAND_CONFIG_TEACHING = 'Row-expand content ("每行可展开查看…", "点击行展开显示…") → the top-level `expandConfig`: `{ title?, fields: [ { prop, label? } ] }` (fields non-empty). Its presence makes the table render ONE row-expander whose content is a read-only `label: value` list read from `row[prop]`. The listed props are typically detail-only fields (mark them `inTable:false` so they are not also a column). If `columns` already declares a `{ type: "expand" }` column the content attaches to it (position kept); otherwise the generator prepends one expander column — you do NOT need to add the expander column yourself. This is DISTINCT from `tableOptions.expandConfig` (the vxe `{ accordion }` switch) — never use that for row-expand content.'

/** schema：rowsBy describe（原文） */
export const MERGE_ROWS_BY_DESCRIBE = 'Column props to merge. Each is grouped by ADJACENT-EQUAL values: the first row of a run keeps the cell with rowspan = run length, the rest are merged away.'

/** schema：mergeConfig describe（原文） */
export const MERGE_CONFIG_DESCRIBE = "Declarative row-merge (AI-23). `rowsBy: ['dept','team']` merges those columns across consecutive rows with equal values (the standard 'grouped rows' table). Cross-renderer narrow subset: el-table (span-method), a-table (per-column customCell) and vxe (mergeMethod) all honor it. The FUNCTIONAL escape hatch `tableOptions.spanMethod` remains Tier-3 and is NOT cross-renderer (a-table has no span-method channel) — if both are set, the explicit `spanMethod` wins."

/** schema：childrenField describe（原文） */
export const TREE_CHILDREN_FIELD_DESCRIBE = "Child array field (default 'children')."

/** schema：展开行 `title` 的 describe（原文；expandedConfig 的子字段，不是 expandConfig 顶层） */
export const EXPAND_TITLE_DESCRIBE = 'Optional title shown at the top of the expanded row.'

/** 跨投影锚点：同一事实的两个投影里都必须出现这些片段（由 check:prompt-teaching 断言）。 */
export const TABLE_STRUCTURE_SHARED_ANCHORS = ["rowsBy","childrenField","expandConfig","rowspan"] as const
