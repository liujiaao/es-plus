/**
 * P1-2：`useComposition` 组合运行时的边界 / 错误分支（与 composition-wiring.spec.ts 配套）。
 *
 * `composition-wiring.spec.ts` 锁纯函数 `deriveCompositionWiring` 的行为；本文件锁运行时入口
 * `useComposition` 在**输入归一、guard 求值、句柄未挂载、open/title 回落、component 节点、
 * debug 视图**上的边界行为。每个用例都断言「调用到了 / 没调用到」与具体错误文案，而不是只跑路径。
 */
import { describe, it, expect, vi } from 'vitest'
import { ARTIFACT_RUNTIME, compositionChannelsOf, runtimeOf, useComposition } from '../src/index.js'

const tableHandle = () => ({ refresh: vi.fn(), reload: vi.fn() })
const formHandle = () => ({ validate: vi.fn(), resetFields: vi.fn() })
const dialogHandle = () => ({ open: vi.fn(), close: vi.fn() })

describe('useComposition — 接线输入归一（字符串 / 对象 / when）', () => {
  it('字符串简写解析失败 / 空页面事件 / 非字符串来源目标都报明确错误', () => {
    const nodes = {
      filter: { artifact: 'form', ref: formHandle() },
      orders: { artifact: 'table', ref: tableHandle() },
    }
    const run = (wires: unknown) => () => useComposition({ nodes, wires: wires as never, emit: vi.fn() } as never)
    for (const from of ['no-colon', 'a:b:c', ':query', 'filter:']) {
      expect(run([{ from, to: 'orders:reload' }])).toThrow(
        new RegExp(`useComposition: from=${JSON.stringify(from)} 无法解析`),
      )
    }
    expect(run([{ from: 123, to: 'orders:reload' }])).toThrow(/每条接线的 from 必须是字符串或 \{ node, channel \}/)
    expect(run([{ from: 'filter:query', to: 'page:emit:' }])).toThrow(/to="page:emit:<event>" 的 event 不能为空/)
    for (const to of ['bad', 'a:b:c', 'orders:', ':reload']) {
      expect(run([{ from: 'filter:query', to }])).toThrow(
        new RegExp(`useComposition: to=${JSON.stringify(to)} 无法解析`),
      )
    }
    expect(run([{ from: 'filter:query', to: 123 }])).toThrow(/每条接线的 to 必须是字符串/)
  })

  it('对象形态 from/to 可用；when.key 归一为 rowAction；page:emit 简写派发页面事件', () => {
    const emit = vi.fn()
    const reload = vi.fn()
    const page = useComposition({
      nodes: {
        filter: { artifact: 'form', ref: formHandle() },
        orders: { artifact: 'table', ref: { refresh: vi.fn(), reload }, rowActions: ['view'] },
        edit: { artifact: 'dialog-component', ref: dialogHandle(), title: '编辑' },
      },
      wires: [
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload' } },
        { from: { node: 'filter', channel: 'submit' }, to: { page: 'emit', event: 'saved' } },
        { from: { node: 'orders', channel: 'row-action' }, when: { key: 'view' }, to: { node: 'edit', channel: 'open' } },
      ],
      emit,
    })
    page.onQuery!({ q: 1 })
    expect(reload).toHaveBeenCalledWith({ q: 1 })
    page.onSubmit!({ q: 1 })
    expect(emit).toHaveBeenCalledWith('saved', { q: 1 })
    page.rowActionHandlers.orders({ key: 'view', row: { id: 1 } })
    const rowWire = page.wires.find((w) => w.from.node === 'orders' && w.from.channel === 'row-action')
    expect(rowWire?.when).toEqual({ rowAction: 'view' })
    expect(page.faces.emit).toEqual(['saved'])
  })

  it('when 形状 / 未知键 / 空 rowAction / 非对象 wire / 未知键各有明确错误', () => {
    const nodes = {
      filter: { artifact: 'form', ref: formHandle() },
      orders: { artifact: 'table', ref: tableHandle(), rowActions: ['view'] },
      edit: { artifact: 'dialog-component', ref: dialogHandle() },
    }
    const run = (wires: unknown) => () => useComposition({ nodes, wires: wires as never, emit: vi.fn() } as never)
    expect(run([null])).toThrow(/useComposition: wires\[0\] 必须是对象（\{ from, to, when\? \}）/)
    expect(run(['x'])).toThrow(/useComposition: wires\[0\] 必须是对象/)
    expect(run([{ from: 'orders:row-action', to: 'edit:open', when: null }])).toThrow(
      /组合接线的 when 必须是对象（\{ rowAction \}）/,
    )
    expect(run([{ from: 'orders:row-action', to: 'edit:open', when: 'view' }])).toThrow(
      /组合接线的 when 必须是对象/,
    )
    expect(run([{ from: 'orders:row-action', to: 'edit:open', when: { key: 'view', extra: 1 } }])).toThrow(
      /组合接线 orders\.row-action#view 的 when 含未知键 "extra" —— 只接受 rowAction \/ key/,
    )
    expect(run([{ from: 'orders:row-action', to: 'edit:open', when: { key: '' } }])).toThrow(
      /组合接线 when\.rowAction 必须是非空字符串/,
    )
    expect(run([{ from: 'orders:row-action', to: 'edit:open', when: { rowAction: 123 } }])).toThrow(
      /when\.rowAction 必须是非空字符串/,
    )
    expect(run([{ from: 'filter:query', to: 'orders:reload', extra: 1 }])).toThrow(
      /组合接线 filter\.query 含未知键 "extra" —— 只接受 from \/ to \/ when \/ guard/,
    )
  })
})

describe('useComposition — guard 运行时', () => {
  it('form 通道：guard 不满足 / 求值抛错都拦截；满足才调用；debug 记 blocked 且 formRoutes 保留 guard', () => {
    const reload = vi.fn()
    const emit = vi.fn()
    const guard = { '==': [{ var: 'payload.status' }, 'open'] }
    const page = useComposition({
      nodes: {
        filter: { artifact: 'form', ref: formHandle() },
        orders: { artifact: 'table', ref: { refresh: vi.fn(), reload } },
      },
      wires: [{ from: 'filter:query', to: 'orders:reload', guard }],
      emit,
      debug: true,
    })
    const dbg = page.debug!
    page.onQuery!({ status: 'closed' })
    expect(reload).not.toHaveBeenCalled()
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'form', from: 'filter:query', to: 'orders:reload', blocked: 'guard' })
    expect(dbg.wiring.formRoutes.find((r) => r.from === 'filter:query')).toEqual({
      from: 'filter:query',
      to: 'orders:reload',
      guard,
    })
    // 同组里不带 guard 的派生接线：路由里不应凭空多出 guard 字段
    expect(dbg.wiring.formRoutes.find((r) => r.from === 'filter:submit')).toEqual({
      from: 'filter:submit',
      to: 'page:emit:save',
    })

    // guard 求值期间 payload getter 抛错 → fail-safe 当作不通过（不崩、不调用目标）
    const exploding: Record<string, unknown> = {}
    Object.defineProperty(exploding, 'status', {
      enumerable: true,
      get() {
        throw new Error('boom')
      },
    })
    page.onQuery!(exploding)
    expect(reload).not.toHaveBeenCalled()
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'form', from: 'filter:query', to: 'orders:reload', blocked: 'guard' })

    page.onQuery!({ status: 'open' })
    expect(reload).toHaveBeenCalledWith({ status: 'open' })
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'form', from: 'filter:query', to: 'orders:reload' })
    expect(dbg.dispatches.at(-1)!.blocked).toBeUndefined()
  })

  it('dialog onSuccess：guard 不满足不刷表、debug 记 blocked；满足才执行默认动作；dialogSuccessRoutes 保留 guard', () => {
    const refresh = vi.fn()
    let captured: ((data?: unknown) => void) | undefined
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: { refresh, reload: vi.fn() }, rowActions: ['edit'] },
        edit: {
          artifact: 'dialog-component',
          ref: {
            __v_isRef: true,
            value: {
              open: (_title: string, _row: unknown, onSuccess?: (data?: unknown) => void) => {
                captured = onSuccess
              },
              close: vi.fn(),
            },
          },
          title: '编辑',
        },
      },
      wires: [{ from: 'edit:onSuccess', to: 'orders:refresh', guard: { '==': [{ var: 'row.ok' }, true] } }],
      emit: vi.fn(),
      debug: true,
    })
    const dbg = page.debug!
    page.rowActionHandlers.orders({ key: 'edit', row: { id: 1 } })
    expect(typeof captured).toBe('function')
    expect(dbg.wiring.dialogSuccessRoutes).toEqual([
      { from: 'edit:onSuccess', to: 'orders:refresh', guard: { '==': [{ var: 'row.ok' }, true] } },
    ])

    captured!({ ok: false })
    expect(refresh).not.toHaveBeenCalled()
    expect(dbg.dispatches.at(-1)).toMatchObject({
      kind: 'dialog-success',
      from: 'edit:onSuccess',
      to: 'orders:refresh',
      blocked: 'guard',
    })

    captured!({ ok: true })
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'dialog-success', from: 'edit:onSuccess', to: 'orders:refresh' })
    expect(dbg.dispatches.at(-1)!.blocked).toBeUndefined()
  })
})

describe('useComposition — 节点归一 / options / 句柄', () => {
  it('缺少 nodes / 空 nodes / 非数组 wires 在 setup 期拒绝；wires:null 等价缺省', () => {
    expect(() => useComposition(undefined as never)).toThrow(/useComposition: 缺少 nodes/)
    expect(() => useComposition(null as never)).toThrow(/useComposition: 缺少 nodes/)
    expect(() => useComposition({} as never)).toThrow(/useComposition: 缺少 nodes/)
    expect(() => useComposition({ nodes: 'x' } as never)).toThrow(/useComposition: 缺少 nodes/)
    expect(() => useComposition({ nodes: [] } as never)).toThrow(/组合计划至少需要一个节点/)
    expect(() => useComposition({ nodes: {} })).toThrow(/组合计划至少需要一个节点/)
    expect(() =>
      useComposition({ nodes: { orders: { artifact: 'table', ref: {} } }, wires: 'x' as never }),
    ).toThrow(/组合 wires 必须是数组/)
    expect(() =>
      useComposition({ nodes: { orders: { artifact: 'table', ref: {} } }, wires: null as never }),
    ).not.toThrow()
  })

  it('artifacts 简写：form/table/component/dialog-composable 均归一；缺 artifact / 非法 hint 报错', () => {
    const reload = vi.fn()
    const openDrawer = vi.fn()
    const page = useComposition({
      nodes: {
        filter: formHandle(),
        orders: { refresh: vi.fn(), reload },
        chart: { refresh: vi.fn() },
        drawer: openDrawer,
      },
      artifacts: { filter: 'form', orders: 'table', chart: 'component', drawer: 'dialog-composable' },
      wires: [
        { from: 'filter:query', to: 'orders:reload' },
        { from: 'orders:row-action', when: { rowAction: 'open-drawer' }, to: 'drawer:open' },
      ],
      emit: vi.fn(),
    })
    page.onQuery!({ q: 1 })
    expect(reload).toHaveBeenCalledWith({ q: 1 })
    // 组件无 manifest → 不注册任何 emit handler
    expect(page.componentHandlers.chart).toBeUndefined()
    // dialog-composable 的函数简写 + row-action 分派：open(title, row, onSuccess)
    page.rowActionHandlers.orders({ key: 'open-drawer', row: { id: 3 } })
    expect(openDrawer).toHaveBeenCalledWith('drawer', { id: 3 }, expect.any(Function))
    expect(page.faces.expose).toEqual(['refresh', 'reload', 'open'])

    expect(() => useComposition({ nodes: { users: { refresh: vi.fn() } } })).toThrow(/节点 "users" 缺少 artifact/)
    expect(() => useComposition({ nodes: { users: {} } })).toThrow(/节点 "users" 缺少 artifact/)
    expect(() => useComposition({ nodes: { users: {} }, artifacts: { users: 'nope' as never } })).toThrow(
      /artifact="nope" 非法/,
    )
    expect(() => useComposition({ nodes: { edit: {} }, artifacts: { edit: 'dialog-composable' } })).toThrow(
      /节点 "edit"（dialog-composable）需要 open 函数/,
    )

    // dialog-composable 的对象简写 { open: fn }；只有弹窗时 onSuccess 走页面事件 → 需 emit
    const emit = vi.fn()
    const openObj = vi.fn()
    const page2 = useComposition({
      nodes: { drawer: { open: openObj } },
      artifacts: { drawer: 'dialog-composable' },
      emit,
    })
    expect(page2.open!('drawer', { row: { a: 1 } })).toBe(true)
    expect(openObj).toHaveBeenCalledWith('drawer', { a: 1 }, expect.any(Function))
    expect(page2.faces.emit).toEqual(['success'])
  })

  it('table 的 rowActions 必须是非空字符串数组；空数组 / 合法数组放行', () => {
    for (const rowActions of ['view', ['view', ''], [1], [null]]) {
      expect(() =>
        useComposition({ nodes: { users: { artifact: 'table', ref: tableHandle(), rowActions } } }),
      ).toThrow(/节点 "users" 的 rowActions 必须是非空字符串数组/)
    }
    expect(() =>
      useComposition({ nodes: { users: { artifact: 'table', ref: tableHandle(), rowActions: [] } } }),
    ).not.toThrow()
    expect(() =>
      useComposition({ nodes: { users: { artifact: 'table', ref: tableHandle(), rowActions: ['view', 'edit'] } }, emit: vi.fn() }),
    ).not.toThrow()
  })

  it('ref 未挂载 / 缺方法 / 非对象 ref 时调用静默 no-op；isRef 不接触非对象 ref', () => {
    const emit = vi.fn()
    const isRef = vi.fn(() => false)
    const page = useComposition({
      isRef,
      nodes: {
        filter: { artifact: 'form', ref: null },
        orders: { artifact: 'table', ref: null },
        other: { artifact: 'table', ref: 'not-an-object' },
      },
      wires: [
        { from: 'filter:query', to: 'orders:reload' },
        { from: 'filter:reset', to: 'other:refresh' },
      ],
      emit,
    })
    page.onQuery!({ q: 1 })
    page.onReset!()
    expect(isRef).not.toHaveBeenCalled()
    expect(emit).not.toHaveBeenCalled()
  })
})

describe('useComposition — 弹窗 open / title 回落 / 目标方法', () => {
  it('open：未知 id / 非弹窗节点返回 false；title 缺省或空串回落节点 id；无 options 时 row 默认 {}', () => {
    const open = vi.fn()
    const drawerOpen = vi.fn()
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: tableHandle() },
        edit: { artifact: 'dialog-component', ref: { open } },
        draft: { artifact: 'dialog-component', ref: { open }, title: '' },
        drawer: { artifact: 'dialog-composable', open: drawerOpen },
        bare: { artifact: 'dialog-component', ref: {} },
      },
      emit: vi.fn(),
    })
    expect(page.open!('nope')).toBe(false)
    // 节点存在但不是弹窗（table）→ false
    expect(page.open!('orders')).toBe(false)
    // 标题回落：edit 无 title → 'edit'；row 省略 → {}
    expect(page.open!('edit')).toBe(true)
    expect(open).toHaveBeenCalledWith('edit', {}, expect.any(Function))
    // 空串 title 同样回落节点 id
    expect(page.open!('draft', { row: { id: 5 } })).toBe(true)
    expect(open).toHaveBeenLastCalledWith('draft', { id: 5 }, expect.any(Function))
    // dialog-composable 走 open(title, row, onSuccess)
    expect(page.open!('drawer')).toBe(true)
    expect(drawerOpen).toHaveBeenCalledWith('drawer', {}, expect.any(Function))
    // 没有 open 方法：静默返回 true，不抛错
    expect(page.open!('bare', { row: { id: 1 } })).toBe(true)
  })

  it('row-action 未命中 key 时按最终 wires 决定是否兜底 page emit row-action', () => {
    const emit = vi.fn()
    const page = useComposition({
      nodes: { orders: { artifact: 'table', ref: tableHandle(), rowActions: ['view'] } },
      wires: [{ from: 'orders:row-action', when: { rowAction: 'view' }, to: { page: 'emit', event: 'custom-view' } }],
      emit,
    })
    page.rowActionHandlers.orders({ key: 'view', row: { id: 1 } })
    expect(emit).toHaveBeenCalledWith('custom-view', { key: 'view', row: { id: 1 } })
    // 未命中的 key：显式页事件不是 row-action，不兜底转发
    emit.mockClear()
    page.rowActionHandlers.orders({ key: 'ghost', row: { id: 2 } })
    expect(emit).not.toHaveBeenCalled()

    // 行按钮升级为页面事件时：未命中的 key 兜底转发 row-action（debug 记 page:emit:row-action）
    const fallbackEmit = vi.fn()
    const page2 = useComposition({
      nodes: { orders: { artifact: 'table', ref: tableHandle(), rowActions: ['view', 'detail'] } },
      emit: fallbackEmit,
      debug: true,
    })
    page2.rowActionHandlers.orders({ key: 'ghost', row: { id: 3 } })
    expect(fallbackEmit).toHaveBeenCalledWith('row-action', { key: 'ghost', row: { id: 3 } })
    expect(page2.debug!.dispatches.at(-1)).toMatchObject({
      kind: 'row-action',
      from: 'orders:row-action#ghost',
      to: 'page:emit:row-action',
    })
    // 处理器被无 payload 调用时不崩：按空 key 兜底转发（事件不带参数）
    page2.rowActionHandlers.orders(undefined as never)
    expect(fallbackEmit).toHaveBeenLastCalledWith('row-action')
    expect(page2.debug!.dispatches.at(-1)).toMatchObject({
      kind: 'row-action',
      from: 'orders:row-action#',
      to: 'page:emit:row-action',
    })
  })

  it('row-action → dialog.close 走 callNode（不带行参数）；未命中 key 且无页面升级时静默；to.model 无 row 映射为 undefined', () => {
    const close = vi.fn()
    const open = vi.fn()
    const emit = vi.fn()
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: tableHandle(), rowActions: ['view', 'close-it'] },
        edit: { artifact: 'dialog-component', ref: { open, close }, title: '编辑' },
      },
      wires: [
        { from: 'orders:row-action', when: { rowAction: 'view' }, to: 'edit:open' },
        { from: 'orders:row-action', when: { rowAction: 'close-it' }, to: 'edit:close' },
      ],
      emit,
      debug: true,
    })
    page.rowActionHandlers.orders({ key: 'close-it', row: { id: 9 } })
    // 行按钮 → 弹窗非 open 方法：走 callNode(id, channel)（不传行；行只随 open 传入）
    expect(close).toHaveBeenCalledTimes(1)
    expect(close.mock.calls[0]).toEqual([])
    expect(open).not.toHaveBeenCalled()
    // 显式接线覆盖全部声明 key 后，未命中的 key 没有 row-action 页面升级可兜底 → 静默
    page.rowActionHandlers.orders({ key: 'ghost', row: { id: 10 } })
    expect(emit).not.toHaveBeenCalled()
    expect(open).not.toHaveBeenCalled()
    expect(page.debug!.dispatches.some((d) => d.kind === 'row-action' && d.to === 'page:emit:row-action')).toBe(false)

    // to.model：payload 没有 row → 用空对象映射，字段为 undefined（不崩）
    const items = tableHandle()
    const page2 = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: tableHandle(), role: 'master', rowActions: ['view'] },
        items: { artifact: 'table', ref: items },
      },
      wires: [
        {
          from: 'orders:row-action',
          when: { rowAction: 'view' },
          to: { node: 'items', channel: 'reload', model: { orderId: '$row.id' } },
        },
      ],
    })
    page2.rowActionHandlers.orders({ key: 'view' })
    expect(items.reload).toHaveBeenCalledWith({ orderId: undefined })
  })
})

describe('useComposition — component 节点（emit / expose / guard）', () => {
  it('component emit → 片段方法（guard 门控）/ 自动升级页面事件；row-action → component.expose；无 manifest/emits 不注册 handler', () => {
    const reload = vi.fn()
    const chartRefresh = vi.fn()
    const events: unknown[] = []
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: { refresh: vi.fn(), reload }, rowActions: ['view'] },
        chart: {
          artifact: 'component',
          ref: { refresh: chartRefresh },
          manifest: { exposes: ['refresh'], emits: ['point-click', 'drill'] },
        },
        bare: { artifact: 'component', ref: {} },
        silent: { artifact: 'component', ref: {}, manifest: { exposes: ['refresh'] } },
      },
      wires: [
        { from: 'chart:point-click', to: 'orders:reload', guard: { '==': [{ var: 'payload.kind' }, 'row'] } },
        { from: 'orders:row-action', when: { rowAction: 'view' }, to: 'chart:refresh' },
      ],
      emit: (event: string, ...args: unknown[]) => events.push([event, ...args]),
      debug: true,
    })
    const dbg = page.debug!
    expect(Object.keys(page.componentHandlers).sort()).toEqual(['chart'])
    expect(Object.keys(page.componentHandlers.chart).sort()).toEqual(['drill', 'point-click'])

    page.componentHandlers.chart['point-click']({ kind: 'other' })
    expect(reload).not.toHaveBeenCalled()
    expect(dbg.dispatches.at(-1)).toMatchObject({
      kind: 'component-emit',
      from: 'chart:point-click',
      to: 'orders:reload',
      blocked: 'guard',
    })
    // componentRoutes：带 guard 的显式 emit 保留 guard；自动升级的 emit 无 guard
    expect(dbg.wiring.componentRoutes).toEqual([
      { from: 'chart:point-click', to: 'orders:reload', guard: { '==': [{ var: 'payload.kind' }, 'row'] } },
      { from: 'chart:drill', to: 'page:emit:chart:drill' },
    ])

    page.componentHandlers.chart['point-click']({ kind: 'row', id: 1 })
    expect(reload).toHaveBeenCalledWith({ kind: 'row', id: 1 })
    expect(dbg.dispatches.at(-1)!.blocked).toBeUndefined()

    page.componentHandlers.chart.drill({ id: 2 })
    expect(events).toContainEqual(['chart:drill', { id: 'chart', data: { id: 2 } }])

    // row-action → component.expose：非弹窗目标走 callNode，payload 的行作为参数
    page.rowActionHandlers.orders({ key: 'view', row: { id: 3 } })
    expect(chartRefresh).toHaveBeenCalledWith({ id: 3 })
    expect(page.wires.find((w) => w.from.node === 'orders' && w.when?.rowAction === 'view')).toEqual({
      from: { node: 'orders', channel: 'row-action' },
      when: { rowAction: 'view' },
      to: { node: 'chart', channel: 'refresh' },
    })

    // 无 manifest / 只有 exposes 的 component 不注册 handler
    expect(page.componentHandlers.bare).toBeUndefined()
    expect(page.componentHandlers.silent).toBeUndefined()
  })

  it('component emit → dialog.close 走 callNode(payload)；component emit → table.reload 直接透传', () => {
    const close = vi.fn()
    const reload = vi.fn()
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: { refresh: vi.fn(), reload } },
        edit: { artifact: 'dialog-component', ref: { open: vi.fn(), close }, title: '编辑' },
        chart: { artifact: 'component', ref: {}, manifest: { emits: ['dismiss', 'refresh-orders'] } },
      },
      wires: [
        { from: 'chart:dismiss', to: 'edit:close' },
        { from: 'chart:refresh-orders', to: 'orders:reload' },
      ],
      emit: vi.fn(),
    })
    page.componentHandlers.chart.dismiss({ reason: 'esc' })
    expect(close).toHaveBeenCalledWith({ reason: 'esc' })
    page.componentHandlers.chart['refresh-orders']({ scope: 'all' })
    expect(reload).toHaveBeenCalledWith({ scope: 'all' })
  })
})

describe('useComposition — debug 视图边界 & 通道表', () => {
  it('无默认表时 resolution 不出现 defaultTableId；200 条环形缓冲丢最旧记录', () => {
    const noTable = useComposition({
      nodes: { filter: { artifact: 'form', ref: formHandle() } },
      emit: vi.fn(),
      debug: true,
    })
    const resolution = noTable.debug!.resolution
    expect('defaultTableId' in resolution).toBe(false)
    expect(resolution).toMatchObject({
      behavior: 'data-wiring',
      faces: { expose: [], emit: ['query', 'save', 'reset'] },
    })
    expect(noTable.debug!.wiring.rowRoutes).toEqual([])

    const emit = vi.fn()
    const page = useComposition({
      nodes: { orders: { artifact: 'table', ref: tableHandle(), rowActions: ['view'] } },
      emit,
      debug: true,
    })
    const dbg = page.debug!
    page.rowActionHandlers.orders({ key: 'view', row: { id: 1 } })
    expect(dbg.dispatches).toHaveLength(1)
    expect(dbg.dispatches[0]).toMatchObject({
      kind: 'row-action',
      from: 'orders:row-action#view',
      to: 'page:emit:row-action',
    })
    for (let i = 0; i < 205; i++) page.refresh!()
    expect(dbg.dispatches).toHaveLength(200)
    // 最早的一条（row-action）已被移出；缓冲里只剩最近 200 条 expose 派发
    expect(dbg.dispatches.every((d) => d.kind === 'expose')).toBe(true)
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'expose', from: 'page', to: 'orders:refresh' })
    expect(dbg.wiring.rowRoutes).toHaveLength(1)
    dbg.clear()
    expect(dbg.dispatches).toEqual([])
  })

  it('compositionChannelsOf 与 ARTIFACT_RUNTIME 同源；runtimeOf 未知形态抛错', () => {
    expect(compositionChannelsOf('table')).toEqual({ from: ['row-action'], to: ['refresh', 'reload'] })
    expect(compositionChannelsOf('form').to).toEqual(['validate', 'resetFields'])
    expect(compositionChannelsOf('dialog-composable')).toEqual({ from: ['onSuccess'], to: ['open'] })
    expect(runtimeOf('table')).toBe(ARTIFACT_RUNTIME.table)
    expect(() => runtimeOf('nope' as never)).toThrow(/未知 artifact 形态：nope/)
  })
})
