import { describe, expect, it } from 'vitest'
import type {
  AnyRow,
  RowPath,
  TableColumn,
  TableColumnOf,
  TableQueryResultOf,
  TableSelectionOf,
} from '../src/types'

/**
 * D12（可增量部分）：行泛型。
 *
 * ## 为什么这组类型是「加法」而不是「改法」
 *
 * `TableColumn` 在 144 个文件、1490 处被引用。给它加**必填**泛型参数会让所有手写配置
 * 与生成器产物一起变红，而计划要求破坏性变更走 minor + 兼容别名。
 * 所以提供 `TableColumnOf<Row>`：结构与 `TableColumn` 相同，只有两处**类型层收窄**。
 *
 * ## 为什么不用 SFC 的 `<script setup generic="Row">`
 *
 * 本仓 Vue 版本是 `^3.2.0`，SFC 泛型要 3.3+。组件层拿不到行类型，只能在用户代码里
 * 用类型辅助应用（零运行时成本）。
 *
 * 下面每条 `@ts-expect-error` 都由 `npm run typecheck -w @es-plus/core`（tsc --noEmit）真的检查；
 * vitest 不做类型检查，所以同时留运行时断言，避免变成空测试套件。
 */
describe('行泛型（TableColumnOf<Row>）', () => {
  interface OrderRow {
    id: number
    status: 0 | 1 | 2
    amount: number
    user: { name: string }
  }

  it('prop 收窄到 Row 的键（含点路径），错键在类型层被拒绝', () => {
    const ok: TableColumnOf<OrderRow>[] = [
      { prop: 'amount', label: '金额' },
      { prop: 'status', label: '状态', dataOptions: [{ label: '已完成', value: 2 }] },
      // 点路径合法：三端渲染器都支持 `user.name`
      { prop: 'user.name', label: '下单人' },
    ]

    // 不存在的键：编译期报错（运行时会是空白列）
    // @ts-expect-error 'amout' 不是 OrderRow 的键
    const badKey: TableColumnOf<OrderRow> = { prop: 'amout', label: '金额' }

    // 默认泛型保持旧行为：任意字符串 prop 仍可用（既有代码零改动）
    const legacy: TableColumnOf = { prop: 'whatever', label: '任意' }
    const legacyInterface: TableColumn = { prop: 'whatever', label: '任意' }

    expect(ok).toHaveLength(3)
    expect(badKey.prop).toBe('amout')
    expect(legacy.prop).toBe('whatever')
    expect(legacyInterface.prop).toBe('whatever')
  })

  it('formatter / render 的 row 参数得到 Row 类型', () => {
    const col: TableColumnOf<OrderRow> = {
      prop: 'amount',
      // row.amount 是 number —— 下面这行能编译，正说明收窄生效
      formatter: (row) => row.amount.toFixed(2),
      render: (_h, ctx) => {
        // ctx.row 也是 OrderRow
        const id: number = ctx.row.id
        void id
        return null as never
      },
    }

    // 若 row 仍是 ModelData（Record<string, unknown>），`row.amount.toFixed` 会报
    // 「对象可能为 undefined」—— @ts-expect-error 因此必须落空。
    // 这里刻意反向写一条：对 Row 上不存在的属性访问必须报错。
    const bad: TableColumnOf<OrderRow> = {
      prop: 'amount',
      // @ts-expect-error OrderRow 没有 'missing' 字段
      formatter: (row) => String(row.missing),
    }

    // 分组列递归同一行类型
    const grouped: TableColumnOf<OrderRow> = {
      label: '金额组',
      groups: [{ prop: 'amount' }],
    }

    expect(typeof col.formatter).toBe('function')
    expect(typeof bad.formatter).toBe('function')
    expect(grouped.groups).toHaveLength(1)
  })

  it('查询结果与选中项带行类型；AnyRow 是默认形状', () => {
    const res: TableQueryResultOf<OrderRow> = { data: [{ id: 1, status: 0, amount: 9.5, user: { name: 'a' } }], total: 1 }
    const sel: TableSelectionOf<OrderRow> = { selectedRows: res.data, selectedKeys: [1] }
    const anyRow: AnyRow = { anything: 1 }

    type P = RowPath<OrderRow>
    const path: P = 'user.name'

    // @ts-expect-error data 必须是 OrderRow[]
    const badRes: TableQueryResultOf<OrderRow> = { data: [{ id: 'not-number' }] }
    // @ts-expect-error 'nope' 不是行上的路径
    const badPath: RowPath<OrderRow> = 'nope.nope'

    expect(sel.selectedRows[0].amount).toBe(9.5)
    expect(anyRow.anything).toBe(1)
    expect(path).toBe('user.name')
    expect(badRes.data[0].id).toBe('not-number')
    expect(badPath).toBe('nope.nope')
  })
})
