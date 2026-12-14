import { describe, it, expect, vi } from 'vitest'
import {
  createTableSelectionBridge,
  type TableSelectionBridgeDeps,
  type SelectionTableRef,
} from '../src/table-selection-bridge'

/**
 * WP-C5 —— 跨页选择的「无渲染逻辑层」（三端 `use-table-selection` 的单源）。
 *
 * vue3 / vue2 两份原本除 `ref` 来源外**逐字相同**（143 / 146 行）。下沉后各剩薄绑定。
 * antdv 保留自己的声明式层（`rowSelection` / `selectedRowKeys`），语义确实不同。
 *
 * 用假 ref + 立即执行的 nextTick，把 D7 修过的三条关键语义钉住：
 *   1. rowkey **当场读**（快照会让跨页选择静默退化成单页）；
 *   2. 回收（`removeSelection` / `pruneSelection`）必须同时清缓存，否则会「复活」；
 *   3. `isInitChange` 必须复位（残留 true = 用户再也选不中任何行）。
 */
interface Box<T> {
  value: T
}

const makeDeps = () => {
  const tickCbs: Array<() => void> = []
  const deps: TableSelectionBridgeDeps<Box<unknown>['value'] extends never ? never : object> = {
    // 假 ref：返回普通对象（语义与 Vue ref 对 `.value` 一致）
    ref: <T,>(initial: T) => ({ value: initial }) as never,
    nextTick: (cb: () => void) => {
      tickCbs.push(cb)
    },
  } as never
  return { deps, tickCbs, flush: () => tickCbs.splice(0).forEach((cb) => cb()) }
}

const rowsOf = (...ids: number[]) => ids.map((id) => ({ id }))

describe('WP-C5 — createTableSelectionBridge', () => {
  it('选择变化后 multipleSelection 累积（跨页）', () => {
    const { deps } = makeDeps()
    const b = createTableSelectionBridge(deps, () => 'id')
    b.handleSelectionChange(rowsOf(1, 2), 1)
    expect(b.multipleSelection.value.map((r) => r.id)).toEqual([1, 2])
    b.handleSelectionChange(rowsOf(5), 2)
    expect(b.multipleSelection.value.map((r) => r.id)).toEqual([1, 2, 5])
  })

  it('rowkey 是 getter → 运行期切换生效（快照实现会一直用旧键）', () => {
    const { deps } = makeDeps()
    let key: string | undefined = undefined
    const b = createTableSelectionBridge(deps, () => key)
    // 异步到达前：没有 rowkey → 退化为单页（只保留最近一页）
    b.handleSelectionChange(rowsOf(1), 1)
    expect(b.multipleSelection.value.map((r) => r.id)).toEqual([1])
    // 运行期拿到 rowkey 后：开始真正跨页累积
    key = 'id'
    b.handleSelectionChange(rowsOf(1), 1)
    b.handleSelectionChange(rowsOf(5), 2)
    expect(b.multipleSelection.value.map((r) => r.id).sort()).toEqual([1, 5])
  })

  it('removeSelection 同时清缓存（只清读数会在下一次变化时复活）', () => {
    const { deps } = makeDeps()
    const b = createTableSelectionBridge(deps, () => 'id')
    b.handleSelectionChange(rowsOf(1, 2), 1)
    expect(b.removeSelection([2])).toBe(1)
    expect(b.multipleSelection.value.map((r) => r.id)).toEqual([1])
    // 再触发一次变化 → 2 不得复活
    b.handleSelectionChange(rowsOf(5), 2)
    expect(b.multipleSelection.value.map((r) => r.id).sort()).toEqual([1, 5])
  })

  it('pruneSelection 只清当前页、保留跨页缓存', () => {
    const { deps } = makeDeps()
    const b = createTableSelectionBridge(deps, () => 'id')
    b.handleSelectionChange(rowsOf(1, 2), 1)
    b.handleSelectionChange(rowsOf(5, 6), 2)
    // 第 1 页刷新后只剩 1
    expect(b.pruneSelection(rowsOf(1), 1)).toBe(1)
    expect(b.multipleSelection.value.map((r) => r.id).sort()).toEqual([1, 5, 6])
  })

  it('isInitChange 期间忽略选择变化；复位后恢复响应', () => {
    const { deps, flush } = makeDeps()
    const b = createTableSelectionBridge(deps, () => 'id')
    const tableRef: SelectionTableRef = { toggleRowSelection: vi.fn(), clearSelection: vi.fn() }
    b.initSelection(rowsOf(1), tableRef as never)
    // 初始化中：isInitChange = true，此时的选择变化必须被忽略
    b.handleSelectionChange(rowsOf(9), 1)
    expect(b.multipleSelection.value).toEqual([])
    flush()
    expect(b.isInitChange.value, 'isInitChange 没有复位 —— 用户会再也选不中任何行').toBe(false)
    b.handleSelectionChange(rowsOf(9), 1)
    expect(b.multipleSelection.value.map((r) => r.id)).toEqual([9])
  })

  it('clearAllSelection 复位 isInitChange（否则「清空后选不中」）', () => {
    const { deps } = makeDeps()
    const b = createTableSelectionBridge(deps, () => 'id')
    b.handleSelectionChange(rowsOf(1), 1)
    b.clearAllSelection(null)
    expect(b.multipleSelection.value).toEqual([])
    expect(b.isInitChange.value).toBe(false)
  })

  it('cachePageSelection=false 时不做跨页累积（等价单页）', () => {
    const { deps } = makeDeps()
    const b = createTableSelectionBridge(deps, () => 'id', () => false)
    b.handleSelectionChange(rowsOf(1), 1)
    b.handleSelectionChange(rowsOf(5), 2)
    expect(b.multipleSelection.value.map((r) => r.id)).toEqual([5])
  })

  it('无 tableRef 时 initSelection 立即复位（不挂起）', () => {
    const { deps } = makeDeps()
    const b = createTableSelectionBridge(deps, () => 'id')
    b.initSelection(rowsOf(1), null)
    expect(b.isInitChange.value).toBe(false)
  })

  it('handleSelectData 回显当前页已选行（调 toggleRowSelection）', () => {
    const { deps } = makeDeps()
    const b = createTableSelectionBridge(deps, () => 'id')
    b.handleSelectionChange(rowsOf(1), 1)
    const toggle = vi.fn()
    b.handleSelectData(rowsOf(1, 2), { toggleRowSelection: toggle })
    expect(toggle).toHaveBeenCalledWith({ id: 1 }, true)
    expect(toggle).not.toHaveBeenCalledWith({ id: 2 }, true)
  })
})
