/**
 * 跨页选择的**无渲染逻辑层**（WP-C5：三端 `use-table-selection` 的单源）。
 *
 * ## 为什么在这里
 *
 * vue3 / vue2 / antdv 三份 `use-table-selection.ts`（143 / 146 / 213 行）里，
 * vue3 与 vue2 除了 `ref` / `nextTick` 的来源（`vue` vs `vue-compat`）**逐字相同** ——
 * 典型的三端副本。选择集合的合并、去重、回显、回收全在 core 的纯函数里（D7 已沉淀），
 * 缺的只是「把这些纯函数接到响应式状态上」的那层胶水。
 *
 * 这一层不 import 任何框架：`ref` 与 `nextTick` 由调用方注入，
 * 返回的容器原样保留调用方的 ref 类型（泛型 `R`），模板/computed 里照常用 `.value`。
 *
 * ## D7 修的那三个缺陷在这里显式保留
 *
 * 1. **rowkey 必须当场读**：旧签名在 `setup()` 里取快照，`options` 异步到达时
 *    rowkey 永远是 `undefined` → 跨页选择静默退化成单页；
 * 2. **回收**：`removeSelection` / `pruneSelection` 同时清 `selectionsByPage` 与
 *    `multipleSelection`（只清后者会在下一次 `applySelectionChange` 被旧缓存复活）；
 * 3. **`isInitChange` 必须复位**：它让 `applySelectionChange` early-return，
 *    残留 `true` 等于「用户再也选不中任何行」。
 */
import {
  createSelectionState,
  applySelectionChange,
  restoreSelectionForPage,
  clearAllSelection as coreClearAll,
  removeSelectionByKeys,
  pruneSelectionForPage,
  type TableRefLike,
} from './table-selection.js'

/** 值或 getter：传 getter 才能在运行期读到最新配置。 */
export type MaybeGetter<T> = T | (() => T)

const readMaybe = <T>(v: MaybeGetter<T>): T => (typeof v === 'function' ? (v as () => T)() : v)

/** 注入的框架能力（渲染器提供）。 */
export interface TableSelectionBridgeDeps<R> {
  /** 创建响应式容器（传本端的 `ref`）。返回类型原样透传。 */
  ref: <T>(initial: T) => R & { value: T }
  /** 下一 tick 执行（传本端的 `nextTick`）。 */
  nextTick: (cb: () => void) => void
}

/** 表格 ref 的最小形状（与 core 的 `TableRefLike` 一致，便于调用方直接传）。 */
export type SelectionTableRef = {
  toggleRowSelection?: (row: Record<string, unknown>, selected: boolean) => void
  clearSelection?: () => void
}

/** 桥对外暴露的 API（与三端原 composable 逐项一致）。 */
export interface TableSelectionBridge<R> {
  multipleSelection: R & { value: Record<string, unknown>[] }
  selectionsByPage: R & { value: Record<number, Record<string, unknown>[]> }
  isInitChange: R & { value: boolean }
  handleSelectionChange: (val: Record<string, unknown>[], currentPage: number) => void
  handleSelectData: (dataList: Record<string, unknown>[], tableRef: SelectionTableRef) => void
  clearAllSelection: (tableRef: TableRefLike | null | undefined) => void
  initSelection: (dataList: Record<string, unknown>[], tableRef: TableRefLike | null) => void
  removeSelection: (keys: readonly unknown[]) => number
  pruneSelection: (dataList: Record<string, unknown>[], currentPage: number) => number
}

/**
 * 创建跨页选择桥。
 *
 * @param deps 注入的 `ref` / `nextTick`
 * @param rowkeyInput 行主键（值或 getter；**getter 才能在运行期生效**）
 * @param cacheInput 是否跨页保留（值或 getter）
 */
export function createTableSelectionBridge<R>(
  deps: TableSelectionBridgeDeps<R>,
  rowkeyInput?: MaybeGetter<string | undefined>,
  cacheInput: MaybeGetter<boolean | undefined> = true,
): TableSelectionBridge<R> {
  const state = createSelectionState()
  const multipleSelection = deps.ref<Record<string, unknown>[]>([])
  const selectionsByPage = deps.ref<Record<number, Record<string, unknown>[]>>({})
  const isInitChange = deps.ref(false)

  /** 当场读配置（见头注第 1 条：快照是旧实现的真实缺陷）。 */
  const rowkey = () => readMaybe(rowkeyInput)
  const cachePageSelection = () => readMaybe(cacheInput) !== false

  const sync = () => {
    multipleSelection.value = [...state.multipleSelection]
    selectionsByPage.value = { ...state.selectionsByPage }
    isInitChange.value = state.isInitChange
  }

  const handleSelectionChange = (val: Record<string, unknown>[], currentPage: number) => {
    const rk = rowkey()
    if (state.isInitChange && rk && cachePageSelection()) return
    applySelectionChange(state, val, currentPage, rk, cachePageSelection())
    sync()
  }

  const handleSelectData = (dataList: Record<string, unknown>[], tableRef: SelectionTableRef) => {
    const rk = rowkey()
    if (dataList?.length && rk && cachePageSelection() && state.multipleSelection.length) {
      restoreSelectionForPage(state, dataList, tableRef as TableRefLike, rk)
    }
  }

  const pruneSelection = (dataList: Record<string, unknown>[], currentPage: number) => {
    const rk = rowkey()
    if (!rk) return 0
    const removed = pruneSelectionForPage(state, dataList, currentPage, rk)
    if (removed) sync()
    return removed
  }

  const removeSelection = (keys: readonly unknown[]) => {
    const removed = removeSelectionByKeys(state, keys, rowkey())
    if (removed) sync()
    return removed
  }

  const clearAllSelection = (tableRef: TableRefLike | null | undefined) => {
    if (!tableRef) {
      state.multipleSelection = []
      state.selectionsByPage = {}
      state.isInitChange = false
    } else {
      coreClearAll(state, tableRef)
    }
    sync()
  }

  const initSelection = (dataList: Record<string, unknown>[], tableRef: TableRefLike | null) => {
    const rk = rowkey()
    state.isInitChange = true
    sync()
    if (!tableRef) {
      state.isInitChange = false
      sync()
      return
    }
    if (rk && cachePageSelection()) {
      deps.nextTick(() => {
        restoreSelectionForPage(state, dataList, tableRef, rk)
        state.isInitChange = false
        sync()
      })
    } else {
      deps.nextTick(() => {
        tableRef.clearSelection?.()
        state.isInitChange = false
        sync()
      })
    }
  }

  return {
    multipleSelection,
    selectionsByPage,
    isInitChange,
    handleSelectionChange,
    handleSelectData,
    clearAllSelection,
    initSelection,
    removeSelection,
    pruneSelection,
  }
}
