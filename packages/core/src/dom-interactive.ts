/**
 * 行内交互与行级事件的边界（三端共用）。
 *
 * 背景（2026-12-09 旗舰案例「合同审批」）：操作列按钮（查看/通过/驳回）点击后，
 * el-table 仍会把同一次点击当成 `row-click` 派发；宿主在 `@row-click` 里打开「详情」，
 * 于是刚打开的「驳回」被「详情」顶掉 —— 用户看到的是「点驳回出现查看弹窗」。
 *
 * 正确语义：**点在按钮/链接/输入控件上的点击不是「行点击」**。三端（Element Plus /
 * Element UI / Ant Design Vue）在透传/翻译 row-click 时都先过这一道判据，而不是让每个
 * 宿主自己在 `@row-click` 里 `closest()` 一遍。
 *
 * 判据刻意宽：原生交互元素 + 三端组件类名 + `[role=button/link]` + contenteditable。
 * 宁可少触发一次行点击，也不要在删除/审批按钮上顺手打开详情。
 */
const INTERACTIVE_SELECTOR = [
  'button',
  'a[href]',
  'input',
  'textarea',
  'select',
  'label',
  '[role="button"]',
  '[role="link"]',
  '[role="checkbox"]',
  '[role="radio"]',
  '[contenteditable="true"]',
  // Element Plus / Element UI
  '.el-button',
  '.el-checkbox',
  '.el-radio',
  '.el-switch',
  '.el-input',
  '.el-select',
  '.el-dropdown',
  // Ant Design Vue
  '.ant-btn',
  '.ant-checkbox',
  '.ant-radio',
  '.ant-switch',
  '.ant-input',
  '.ant-select',
].join(',')

/** 事件目标（或它的祖先）是否是交互控件 —— 是则不应当作「行点击」。 */
export function isInteractiveEventTarget(target: EventTarget | null | undefined): boolean {
  const el = target as (Element & { closest?: (selector: string) => Element | null }) | null | undefined
  if (!el || typeof el.closest !== 'function') return false
  return !!el.closest(INTERACTIVE_SELECTOR)
}
