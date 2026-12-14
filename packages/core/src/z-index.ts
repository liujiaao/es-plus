/**
 * 弹窗叠放顺序管理器（D24 · 方案 B：「我们自己的 dialog 之间保证后开的在上」）。
 *
 * ## 解决什么
 *
 * 三端 `es-dialog` 都直接把 z-index 交给底层库：Element Plus 有 `useZIndex`
 * 上下文、Ant Design Vue 有默认 `zIndex`、Element UI 有 `PopupManager`。
 * 三个计数器互相不知道对方，于是多层弹窗（A 打开 B）与 `useDialog` 命令式 API
 * 混用时，**新弹窗可能落在老弹窗下面**——顺序取决于库的内部行为，不是我们能控制的。
 *
 * 本模块是一个**进程级号码池**：弹窗打开时取号、关闭时归还。它只做一件事：
 *
 *   > 只要先开的那个还没归还，后取的号就一定比它大。
 *
 * ## 不做什么（决策文档 D24 的方案 A 为什么不做）
 *
 * 不接管全局 z-index —— 不写 CSS 变量、不改底层库的 z-index 上下文。库自己的
 * popup（select / dropdown / tooltip / message）层级仍由库负责；本模块只覆盖
 * 「我们自己创建的 dialog 之间」的叠放。跨库 / 跨组件的层级协调不在本方案承诺内。
 *
 * ## 基准为什么是 2000
 *
 * Element Plus 的 `initialZIndex` 是 2000，Ant Design Vue 的 modal 默认是 1000。
 * 从 2000 起算（首个号码 2001）不会贴到 0 / 1 这种会与库内层级撞车的低值，
 * 符合决策里「base 取库的 initialZIndex 之上」的要求。
 *
 * ## 为什么全部归还后要复位
 *
 * 弹窗是高频开关的组件。号码只增不减的话，长时间运行或一次次「打开-关闭」之后
 * 会无限增长（最终可能撞上浏览器对 z-index 的上限）。活跃集合清空即说明当前没有
 * 我们管理的弹窗在显示，旧号码不会再被比较，复位是安全的。
 */

/** 号码基准：首取的号码是 `Z_INDEX_BASE + 1`。 */
export const Z_INDEX_BASE = 2000

/** 下一个待分配的号码。 */
let current = Z_INDEX_BASE

/** 当前活跃（已取号、尚未归还）的 z-index 集合。 */
const activeZIndexes = new Set<number>()

/**
 * 取一个新号码（自增并返回）。
 *
 * 返回的号码一定大于**当前仍活跃**的任意号码 —— 这是「后开的在上」的唯一保证。
 * 调用方必须在弹窗关闭时把同一个号码交给 {@link releaseZIndex}，否则：
 *   · 活跃集合永远清不空 → 基准不会复位（号码缓慢增长）；
 *   · 该号码之后的号码都排在它上面（对已关闭的弹窗无害，但对后续弹窗是浪费）。
 */
export function nextZIndex(): number {
  current += 1
  const zIndex = current
  activeZIndexes.add(zIndex)
  return zIndex
}

/**
 * 归还一个号码。
 *
 * 只回收**确实活跃**的号码：重复归还、归还一个从未取过的号码都是安全的空操作。
 * 活跃集合清空时基准复位到 {@link Z_INDEX_BASE}，避免号码无限增长。
 */
export function releaseZIndex(zIndex: number): void {
  if (!activeZIndexes.delete(zIndex)) return
  if (activeZIndexes.size === 0) current = Z_INDEX_BASE
}

/**
 * 清空全部状态（测试用；也可在宿主的热重载 / 单测隔离场景调用）。
 */
export function resetZIndex(): void {
  activeZIndexes.clear()
  current = Z_INDEX_BASE
}
