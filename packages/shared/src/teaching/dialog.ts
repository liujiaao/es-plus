/**
 * A33 单源块 B2：弹窗底座（`dialogs[k]` 的外观/关闭行为数据键）。
 *
 * 这些键（showClose / closeOnClickModal / closeOnPressEscape / destroyOnClose / modal /
 * hiddenFullBtn / appendTo / cacheKey / isDraggable / fullscreen / isHiddenFooter / maxHeight）
 * 在 prompt 里由一条教学规则集中列出，在 schema 里各有 describe —— 同一组事实两处维护。
 *
 * 原文搬运（值一字不改）⟹ promptFingerprint 与 tools/list 快照不变 ⟹ 无需重跑评测。
 * 由 check:prompt-teaching 的 [A33-B2] 断言守住：schema 不得再贴回原文、跨投影锚点两边都在。
 */

/** prompt 规则原文：Dialog appearance and close behaviour（模型教学用） */
export const DIALOG_BASE_TEACHING = 'Dialog appearance and close behaviour ("不要关闭按钮/X", "点遮罩不要关", "按 ESC 不要关", "每次打开都重置表单", "弹窗挂到 #app-dialogs 下", "弹窗要能拖拽 / 要全屏 / 隐藏底部 / 限制高度") → the matching data key on the dialog: `showClose` (hide the X, default true), `closeOnClickModal`, `closeOnPressEscape`, `destroyOnClose` (reset state on each open), `appendTo` (a CSS SELECTOR string — never a DOM node), `isDraggable`, `fullscreen`, `isHiddenFooter`, `maxHeight`, `modal` (the mask), `hiddenFullBtn`. These are plain booleans/strings, usually defaulting to true, so write `false` to turn one off; all three renderers forward them verbatim to the underlying dialog. Put them on `dialogs[k]` — do NOT drop the requirement, and do NOT express it as a comment.'

/** schema：`showClose` 的 describe 原文 */
export const SHOW_CLOSE_DESCRIBE = 'Show the built-in close (X) entry; default true. false hides the self-drawn X and the native one together (the dialog then only closes via footer buttons).'

/** schema：`destroyOnClose` 的 describe 原文 */
export const DESTROY_ON_CLOSE_DESCRIBE = 'Destroy the dialog content on close (resets internal state each open).'

/** schema：`modal` 的 describe 原文 */
export const MODAL_DESCRIBE = 'Render the mask/overlay; default true.'

/** schema：`closeOnClickModal` 的 describe 原文 */
export const CLOSE_ON_CLICK_MODAL_DESCRIBE = 'Close when the mask is clicked; default true.'

/** schema：`closeOnPressEscape` 的 describe 原文 */
export const CLOSE_ON_PRESS_ESCAPE_DESCRIBE = 'Close when Escape is pressed; default true.'

/** schema：`hiddenFullBtn` 的 describe 原文 */
export const HIDDEN_FULL_BTN_DESCRIBE = 'Hide the built-in fullscreen toggle button.'

/** schema：`appendTo` 的 describe 原文 */
export const APPEND_TO_DESCRIBE = "CSS selector of the mount node for the dialog (e.g. 'body' or '#app-dialogs'). A DOM element cannot travel in JSON, so only the selector form is accepted — the runtime resolves it with querySelector and falls back to document.body."

/** schema：`cacheKey` 的 describe 原文 */
export const CACHE_KEY_DESCRIBE = 'Instance cache key: repeat calls with the same key reuse one dialog instance so its internal state survives close/reopen (recycled 10 minutes after close). Implemented identically by all three runtimes (vue3 / vue2 / ant-design-vue).'

/** schema：`isDraggable` 的 describe 原文 */
export const IS_DRAGGABLE_DESCRIBE = 'Make the dialog draggable by its header.'

/** schema：`maxHeight` 的 describe 原文 */
export const DIALOG_MAX_HEIGHT_DESCRIBE = 'Max height of the dialog body (scrolls beyond it).'

/** schema：`fullscreen` 的 describe 原文 */
export const DIALOG_FULLSCREEN_DESCRIBE = 'Open the dialog fullscreen.'

/** schema：`isHiddenFooter` 的 describe 原文 */
export const IS_HIDDEN_FOOTER_DESCRIBE = 'Hide the whole footer (overrides configBtn).'

/** 跨投影锚点：同一事实的两个投影里都必须出现这些片段。 */
export const DIALOG_BASE_SHARED_ANCHORS = ['showClose', 'closeOnClickModal', 'closeOnPressEscape', 'appendTo', 'destroyOnClose', 'modal'] as const
