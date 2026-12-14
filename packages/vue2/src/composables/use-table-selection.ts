/**
 * 跨页选择 composable —— Vue 2 绑定层。
 *
 * 状态机（合并 / 去重 / 回显 / 回收 / `isInitChange` 复位）全在 core 的
 * `createTableSelectionBridge`（三端同一份），这里只把本端的 `ref` / `nextTick`
 * 注进去（`vue-compat` 负责 Vue 2.7 原生 / 2.6 polyfill 的分流）。
 *
 * 与 vue3 版本的唯一差别就是这一行 import —— 此前两份 143/146 行的文件除它之外逐字相同。
 */
import { ref, nextTick } from '../vue-compat'
import { createTableSelectionBridge, type MaybeGetter } from '@es-plus/core'

export function useTableSelection(
  rowkeyInput?: MaybeGetter<string | undefined>,
  cacheInput: MaybeGetter<boolean | undefined> = true,
) {
  return createTableSelectionBridge({ ref, nextTick }, rowkeyInput, cacheInput)
}
