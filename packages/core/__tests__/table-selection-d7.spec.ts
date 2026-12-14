import { describe, it, expect } from 'vitest'
import {
  createSelectionState,
  applySelectionChange,
  removeSelectionByKeys,
  pruneSelectionForPage,
} from '../src/table-selection'

/**
 * D7：跨页选择的**回收**与**失效行剔除**。
 *
 * 修前只有 `clearAllSelection` 这一个出口 —— 它清空全部。于是宿主删掉一行之后，
 * 那一行仍留在 `getSelectionRows()` 里（拿它去批量删就打到 404）；想精确剔除只能
 * 自己 filter，而 `selectionsByPage` 会在下一次 selection-change 把旧数据**复活**。
 */
const rows = (...ids: number[]) => ids.map((id) => ({ id, name: `r${id}` }))

describe('D7 removeSelectionByKeys', () => {
  it('从跨页缓存与对外读数里同时移除，且只影响命中的 key', () => {
    const state = createSelectionState()
    applySelectionChange(state, rows(1, 2), 1, 'id')
    applySelectionChange(state, rows(5, 6), 2, 'id')
    expect(state.multipleSelection.map((r) => r.id).sort()).toEqual([1, 2, 5, 6])

    const removed = removeSelectionByKeys(state, [2], 'id')
    expect(removed).toBe(1)
    expect(state.multipleSelection.map((r) => r.id).sort()).toEqual([1, 5, 6])
    // 缓存里也要没有 —— 否则下一次 applySelectionChange 会把它拼回来
    expect(state.selectionsByPage[1].map((r) => r.id)).toEqual([1])
  })

  it('删除后再次 applySelectionChange 不会「复活」被移除的行', () => {
    const state = createSelectionState()
    applySelectionChange(state, rows(1, 2), 1, 'id')
    removeSelectionByKeys(state, [2], 'id')
    // 模拟用户在第 2 页勾选，触发重算全集
    applySelectionChange(state, rows(5), 2, 'id')
    expect(state.multipleSelection.map((r) => r.id).sort()).toEqual([1, 5])
  })

  it('数字与字符串 key 等价（1 移除 "1"）', () => {
    const state = createSelectionState()
    applySelectionChange(state, [{ id: '1' }, { id: '2' }], 1, 'id')
    expect(removeSelectionByKeys(state, [1], 'id')).toBe(1)
    expect(state.multipleSelection.map((r) => r.id)).toEqual(['2'])
  })

  it('整页被清空时把该页的键也删掉（不留空数组）', () => {
    const state = createSelectionState()
    applySelectionChange(state, rows(1, 2), 1, 'id')
    removeSelectionByKeys(state, [1, 2], 'id')
    expect(Object.keys(state.selectionsByPage)).toEqual([])
    expect(state.multipleSelection).toEqual([])
  })

  it('无 rowkey / 空 keys ⇒ 不动状态，返回 0', () => {
    const state = createSelectionState()
    applySelectionChange(state, rows(1), 1, 'id')
    expect(removeSelectionByKeys(state, [1], undefined)).toBe(0)
    expect(removeSelectionByKeys(state, [], 'id')).toBe(0)
    expect(state.multipleSelection).toHaveLength(1)
  })

  it('缺 rowkey 的行保守保留（无法判断它是谁）', () => {
    const state = createSelectionState()
    applySelectionChange(state, rows(1), 1, 'id')
    state.selectionsByPage[1] = [...state.selectionsByPage[1], { name: 'no-id' }]
    state.multipleSelection = [...state.multipleSelection, { name: 'no-id' }]
    removeSelectionByKeys(state, [1], 'id')
    expect(state.multipleSelection).toEqual([{ name: 'no-id' }])
  })
})

describe('D7 pruneSelectionForPage', () => {
  it('本页已不存在的行被剔除（删除一条后 refresh 的场景）', () => {
    const state = createSelectionState()
    applySelectionChange(state, rows(1, 2, 3), 1, 'id')
    // 刷新后本页只剩 1 和 3（2 被删了）
    const removed = pruneSelectionForPage(state, rows(1, 3), 1, 'id')
    expect(removed).toBe(1)
    expect(state.multipleSelection.map((r) => r.id).sort()).toEqual([1, 3])
  })

  it('**其它页**的选择必须保留（跨页缓存的意义）', () => {
    const state = createSelectionState()
    applySelectionChange(state, rows(1, 2), 1, 'id')
    applySelectionChange(state, rows(5, 6), 2, 'id')
    // 第 1 页刷新后只剩 1
    pruneSelectionForPage(state, rows(1), 1, 'id')
    expect(state.multipleSelection.map((r) => r.id).sort()).toEqual([1, 5, 6])
  })

  it('本页拿到空数据时不清除（空页可能是请求失败/筛选无结果，不代表行被删）', () => {
    const state = createSelectionState()
    applySelectionChange(state, rows(1, 2), 1, 'id')
    expect(pruneSelectionForPage(state, [], 1, 'id')).toBe(0)
    expect(state.multipleSelection).toHaveLength(2)
  })

  it('本页无缓存 / 无 rowkey ⇒ 返回 0 且不动状态', () => {
    const state = createSelectionState()
    expect(pruneSelectionForPage(state, rows(1), 1, 'id')).toBe(0)
    applySelectionChange(state, rows(1), 1, 'id')
    expect(pruneSelectionForPage(state, rows(9), 1, undefined)).toBe(0)
    expect(state.multipleSelection).toHaveLength(1)
  })
})
