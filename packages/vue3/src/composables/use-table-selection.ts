/**
 * 跨页选择 composable —— Vue 3 绑定层。
 *
 * 状态机（合并 / 去重 / 回显 / 回收 / `isInitChange` 复位）全在 core 的
 * `createTableSelectionBridge`（三端同一份），这里只把本端的 `ref` / `nextTick`
 * 注进去。历史差异（vue3/vue2 除 ref 来源外逐字相同）就此消失。
 *
 * ## 为什么参数是「值或 getter」
 *
 * 旧签名在 `setup()` 里取 `tableOptions.value.rowkey` 的**快照**，于是 `options`
 * 异步到达时 rowkey 永远是 `undefined` → 跨页选择静默退化成单页；运行期改 rowkey
 * 也不生效。getter 让判据当场读（D7 修复，行为细节见 core 的注释）。
 */
import { ref, nextTick } from 'vue'
import { createTableSelectionBridge, type MaybeGetter } from '@es-plus/core'

export function useTableSelection(
  rowkeyInput?: MaybeGetter<string | undefined>,
  cacheInput: MaybeGetter<boolean | undefined> = true,
) {
  return createTableSelectionBridge({ ref, nextTick }, rowkeyInput, cacheInput)
}
