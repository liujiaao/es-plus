import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import EsTable from '../src/components/es-table/src/component.vue'

vi.stubGlobal(
  'ResizeObserver',
  vi.fn().mockImplementation(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
)

/**
 * D4：函数式 `spanMethod` 在 antdv 默认引擎上的通道。
 *
 * a-table **没有** `span-method` prop，可承载同一语义的是逐列
 * `customCell(record, rowIndex) => ({ rowSpan, colSpan })`。
 * 修前 antdv 只实现了声明式 `mergeConfig`，函数式 `spanMethod` 被**静默忽略**
 * —— 同一份配置在 vue3/vue2 上合并、在 antdv 上不合并，且零告警。
 *
 * 这条断言 `adaptedColumns` 上的 `customCell` 返回值，不依赖 dev server / dist 缓存
 * （浏览器级 parity 用例在复用旧 dev server 时会测到陈旧产物，读数不可信）。
 */
const rows = [
  { id: 1, dept: '研发部', name: '张三' },
  { id: 2, dept: '研发部', name: '李四' },
  { id: 3, dept: '市场部', name: '王五' },
]

const columns = [
  { prop: 'dept', label: '部门' },
  { prop: 'name', label: '姓名' },
]

const spanMethod = ({ rowIndex, columnIndex }: { rowIndex: number; columnIndex: number }): number[] => {
  if (columnIndex !== 0) return [1, 1]
  if (rowIndex === 0) return [2, 1]
  if (rowIndex === 1) return [0, 0]
  return [1, 1]
}

const mountTable = (options: Record<string, unknown>) =>
  mount(EsTable, {
    props: { columns: columns as never, dataSource: rows, options: options as never },
    attachTo: document.body,
  })

describe('D4 — antdv 引擎支持函数式 spanMethod', () => {
  it('首列 customCell 返回 rowSpan=2 / 0（与 el-table 语义一致）', () => {
    const wrapper = mountTable({ border: true, rowkey: 'id', spanMethod })
    const vm = wrapper.vm as unknown as { adaptedColumns: Array<Record<string, unknown>> }
    const deptCol = vm.adaptedColumns.find((c) => (c.dataIndex ?? c.prop) === 'dept')
    expect(deptCol, '没找到 dept 列').toBeTruthy()
    const customCell = deptCol!.customCell as
      | ((r: Record<string, unknown>, i: number) => Record<string, unknown>)
      | undefined
    expect(typeof customCell, 'spanMethod 没有被翻译成 customCell（antdv 端静默忽略）').toBe('function')
    expect(customCell!(rows[0], 0)).toMatchObject({ rowSpan: 2, colSpan: 1 })
    expect(customCell!(rows[1], 1)).toMatchObject({ rowSpan: 0, colSpan: 0 })
    expect(customCell!(rows[2], 2)).toMatchObject({ rowSpan: 1, colSpan: 1 })
    wrapper.unmount()
  })

  it('非首列不合并（spanMethod 返回 [1,1]）', () => {
    const wrapper = mountTable({ border: true, rowkey: 'id', spanMethod })
    const vm = wrapper.vm as unknown as { adaptedColumns: Array<Record<string, unknown>> }
    const nameCol = vm.adaptedColumns.find((c) => (c.dataIndex ?? c.prop) === 'name')
    const customCell = nameCol!.customCell as
      | ((r: Record<string, unknown>, i: number) => Record<string, unknown>)
      | undefined
    expect(customCell!(rows[0], 0)).toMatchObject({ rowSpan: 1, colSpan: 1 })
    wrapper.unmount()
  })

  it('没有 spanMethod 时不注入 customCell（不改变默认路径）', () => {
    const wrapper = mountTable({ border: true, rowkey: 'id' })
    const vm = wrapper.vm as unknown as { adaptedColumns: Array<Record<string, unknown>> }
    const deptCol = vm.adaptedColumns.find((c) => (c.dataIndex ?? c.prop) === 'dept')
    expect(deptCol!.customCell).toBeUndefined()
    wrapper.unmount()
  })

  it('声明式 mergeConfig 仍然生效（回归：别把已支持的情形改坏）', () => {
    const wrapper = mountTable({ border: true, rowkey: 'id', mergeConfig: { rowsBy: ['dept'] } })
    const vm = wrapper.vm as unknown as { adaptedColumns: Array<Record<string, unknown>> }
    const deptCol = vm.adaptedColumns.find((c) => (c.dataIndex ?? c.prop) === 'dept')
    const customCell = deptCol!.customCell as (r: Record<string, unknown>, i: number) => Record<string, unknown>
    expect(typeof customCell).toBe('function')
    expect(customCell(rows[0], 0)).toMatchObject({ rowSpan: 2 })
    expect(customCell(rows[1], 1)).toMatchObject({ rowSpan: 0 })
    wrapper.unmount()
  })
})
