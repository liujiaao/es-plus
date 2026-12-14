/**
 * A33 单源块 B3：按钮面（tableBtns / toolbarBtns / operationColumn 与 position/code）。
 *
 * 这几条事实在 prompt 里有 4 条教学规则（两个按钮面的区别、工具栏定位、只列命名按钮、
 * 按语义绑定 dialogKey/actionType），在 schema 里对应 3 个顶层 describe + position/code 两个
 * 子键 describe（其中 position/code 的文本在两个按钮 schema 里各出现一次 —— 这里收敛成一个常量）。
 *
 * 原文搬运（值一字不改）⟹ 指纹与 tools/list 快照不变 ⟹ 零评测成本。
 */

/** prompt 规则原文 */
export const TOOLBAR_PLACEMENT_TEACHING = '工具栏按钮的左右定位用 position："left"/"right"（三端渲染器都读它；code:1/2 是仍被接受的旧别名）。按钮的动作绑定按语义分两类：打开弹窗的 add/edit/view 用 dialogKey（新增→dialogKey:"add" 才会打开新增弹窗），导出/导入这类副作用用 actionType（actionType:"export"/"import"）—— 二者不可混用，给新增写 actionType:"add" 不会打开任何弹窗（是个死按钮）。**声明 tableBtns / toolbarBtns / operationColumn 任一面即进入显式弹窗模式：运行时只认 `dialogs`，不会从 fields 派生** —— 每个被 dialogKey 指向的键（这里 add、view）都必须在 `dialogs` 里写明自己的 `formItems`；漏写就是点开空弹窗 / 按钮点了没反应。金额的两位小数显示是 schema 无法声明的展示逻辑 → 落成 formatter 扩展点串，而不是丢弃。'

/** prompt 规则原文 */
export const TWO_BUTTON_SURFACES_TEACHING = 'Two DIFFERENT button surfaces — pick by WHERE the description puts the buttons, never by habit. `tableBtns` renders ABOVE THE TABLE (the table toolbar: "表格上方左侧…右侧…", "表格工具栏加一个…", "列表顶部"); `toolbarBtns` renders in the QUERY-FORM button area, appended after 查询/重置 ("查询区旁边加一个…", "表单按钮区"). They are NOT aliases and NOT interchangeable: writing the wrong one puts working buttons in the wrong slot and silently drops the placement. **Only `tableBtns` honours `position: "left" | "right"`** — the query-form button area appends everything after 查询/重置 with no left/right side. So whenever the description names a side (「左侧…右侧…」, "on the left/right of the table"), you MUST use `tableBtns`; a `toolbarBtns` entry carrying `position` loses that requirement at runtime. Both bind behaviour the same way (`dialogKey` for dialog buttons, `actionType` for export/import, `confirm` for row delete), and both replace the `actions`-derived toolbar when declared.'

/** prompt 规则原文 */
export const TABLE_BTNS_ONLY_NAMED_TEACHING = 'Toolbar button placement uses position: "left" | "right" — all three renderers read it (the renderer types mark code as deprecated). code:1 = left / code:2 = right is a legacy alias that is still accepted and auto-normalized. `tableBtns` lists ONLY the toolbar buttons the description names: the built-in 新增/编辑/查看/导出/导入 buttons are already DERIVED from `actions`, so do NOT copy one into `tableBtns` unless the description explicitly customizes it there (a custom label like 「新增合同」, an icon, or a side). Copying an unmodified built-in button renders it TWICE.'

/** prompt 规则原文 */
export const BUTTON_BINDING_TEACHING = 'Bind each button to its behavior by semantics, matching the library defaults: dialog buttons (add / edit / view) use `dialogKey` (the "新增" toolbar button → dialogKey:"add" opens the built-in add dialog; row 编辑 → dialogKey:"edit", 查看 → dialogKey:"view"); side-effect buttons (export / import) use `actionType` ("导出" → actionType:"export", "导入" → actionType:"import"); the row delete button uses `confirm`. NEVER put actionType:"add" on an add button — only `dialogKey` opens the built-in dialog, so an actionType:"add" button does nothing.'

/** schema describe 原文 */
export const TOOLBAR_BTNS_DESCRIBE = 'Buttons rendered in the QUERY-FORM button area, appended after 查询/重置. This area has NO left/right placement — when the description names a side ("左侧…右侧…", "on the left/right of the table"), use `tableBtns` instead, or the placement requirement is silently lost.'

/** schema describe 原文 */
export const TABLE_BTNS_DESCRIBE = 'Table toolbar buttons rendered ABOVE EsTable — the only button surface that honours `position: "left" | "right"` (legacy alias code:1=left/2=right, auto-normalized). Default to this one for toolbar buttons the NL positions.'

/** schema describe 原文 */
export const OPERATION_COLUMN_DESCRIBE = 'Operation column config (false = hidden)'

/** schema describe 原文 */
export const BTN_POSITION_DESCRIBE = 'left | right (recommended positioning field)'

/** schema describe 原文 */
export const BTN_CODE_DESCRIBE = '1=left, 2=right (legacy alias of position; normalized automatically)'

/** 跨投影锚点：同一事实的两个投影里都必须出现这些片段。 */
export const BUTTONS_SHARED_ANCHORS = ['tableBtns', 'toolbarBtns', 'position', 'dialogKey', 'actionType'] as const
