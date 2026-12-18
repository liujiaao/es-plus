/**
 * P0-3：`useComposition` 运行时 SDL（@es-plus/core）。
 *
 * 覆盖三件事：
 *   1. 三个节点（表单 / 表格 / 弹窗）**不写 wires** 时复现生成器的派生接线（四类接线）；
 *   2. 派生出来的处理器真的按契约调用目标通道 / 派发页面事件（含 open 的宿主回调顺序、
 *      to.model 映射、多表 expose 命名、ui-only 档）；
 *   3. 非法通道 / 非 invokable 目标 / 缺 emit / 缺句柄在 setup 期抛错（错误文案与
 *      `planComposition` 同源由 shared 的 parity 测试逐字比对）。
 */
import { describe, it, expect, vi } from 'vitest'
import { useComposition } from '../src/index.js'

const tableHandle = () => ({ refresh: vi.fn(), reload: vi.fn() })
const formHandle = () => ({ validate: vi.fn(), resetFields: vi.fn() })
const dialogHandle = () => ({ open: vi.fn() })

const derivedWire = () => {
  const emit = vi.fn()
  const users = tableHandle()
  const filter = formHandle()
  const edit = dialogHandle()
  const page = useComposition({
    nodes: {
      filter: { artifact: 'form', ref: filter },
      users: { artifact: 'table', ref: users, role: 'master', rowActions: ['view', 'edit', 'remove'] },
      edit: { artifact: 'dialog-component', ref: edit, title: '编辑' },
    },
    emit,
  })
  return { emit, users, filter, edit, page }
}

describe('useComposition — 三节点复现生成器的派生接线', () => {
  it('不写 wires：四类派生接线与 faces 与 planComposition 同形', () => {
    const { page } = derivedWire()
    expect(page.wires).toEqual([
      { from: { node: 'users', channel: 'row-action' }, to: { page: 'emit', event: 'row-action' }, when: { rowAction: 'view' } },
      { from: { node: 'users', channel: 'row-action' }, to: { node: 'edit', channel: 'open' }, when: { rowAction: 'edit' } },
      { from: { node: 'users', channel: 'row-action' }, to: { page: 'emit', event: 'row-action' }, when: { rowAction: 'remove' } },
      { from: { node: 'filter', channel: 'query' }, to: { node: 'users', channel: 'reload' } },
      { from: { node: 'filter', channel: 'submit' }, to: { page: 'emit', event: 'save' } },
      { from: { node: 'filter', channel: 'reset' }, to: { node: 'users', channel: 'reload' } },
      { from: { node: 'edit', channel: 'onSuccess' }, to: { node: 'users', channel: 'refresh' } },
    ])
    expect(page.faces).toEqual({ expose: ['refresh', 'reload', 'open'], emit: ['row-action', 'save'] })
    expect(page.defaultTableId).toBe('users')
  })

  it('表单通道：query → reload(model)；submit → 页面事件 save；reset → reload', () => {
    const { emit, users, page } = derivedWire()
    page.onQuery!({ keyword: 'abc' })
    expect(users.reload).toHaveBeenCalledWith({ keyword: 'abc' })

    page.onSubmit!({ keyword: 'abc' })
    expect(emit).toHaveBeenCalledWith('save', { keyword: 'abc' })

    users.reload.mockClear()
    page.onReset!()
    // 与生成页一致：reset 走 reload('')（片段 wrapper 会把空串当无查询条件）
    expect(users.reload).toHaveBeenCalledWith('')
  })

  it('行按钮：命中弹窗 id → open(title,row,onSuccess)；未命中 → 页面事件 row-action', () => {
    const { emit, users, edit, page } = derivedWire()
    page.rowActionHandlers.users({ key: 'edit', row: { id: 7, name: '张三' } })
    expect(edit.open).toHaveBeenCalledTimes(1)
    const [title, row, success] = edit.open.mock.calls[0]
    expect(title).toBe('编辑')
    expect(row).toEqual({ id: 7, name: '张三' })
    expect(typeof success).toBe('function')

    // 弹窗成功 → 默认表格 refresh（行按钮来源不带宿主回调）
    users.refresh.mockClear()
    success({ ok: true })
    expect(users.refresh).toHaveBeenCalledTimes(1)

    page.rowActionHandlers.users({ key: 'view', row: { id: 7 } })
    expect(emit).toHaveBeenCalledWith('row-action', { key: 'view', row: { id: 7 } })
  })

  it('页面 open(id, options)：命中返回 true，成功先刷新默认表再调用宿主 onSuccess', () => {
    const { users, edit, page } = derivedWire()
    const hostCb = vi.fn()
    expect(page.open!('edit', { row: { id: 9 }, onSuccess: hostCb })).toBe(true)
    expect(page.open!('nope')).toBe(false)

    expect(edit.open).toHaveBeenCalledTimes(1)
    const [title, row, success] = edit.open.mock.calls[0]
    expect(title).toBe('编辑')
    expect(row).toEqual({ id: 9 })

    users.refresh.mockClear()
    success('saved')
    expect(users.refresh).toHaveBeenCalledTimes(1)
    expect(hostCb).toHaveBeenCalledWith('saved')
    // 顺序：先默认动作、后宿主回调
    expect(users.refresh.mock.invocationCallOrder[0]).toBeLessThan(hostCb.mock.invocationCallOrder[0])
  })

  it('expose 与 faces.expose 同源：refresh / reload / open 可调用', () => {
    const { users, edit, page } = derivedWire()
    page.expose.refresh!({ pageIndex: 2 })
    expect(users.refresh).toHaveBeenCalledWith({ pageIndex: 2 })
    page.expose.reload!(undefined)
    expect(users.reload).toHaveBeenCalled()
    expect(page.expose.open).toBe(page.open)
    expect(typeof page.open).toBe('function')
    expect(typeof edit.open).toBe('function')
  })
})

describe('useComposition — 档位 / 显式接线 / 多表', () => {
  it('ui-only：数据通道全部升级为页面事件，成功走 success 事件', () => {
    const emit = vi.fn()
    const users = tableHandle()
    const edit = dialogHandle()
    const page = useComposition({
      behavior: 'ui-only',
      nodes: {
        filter: { artifact: 'form', ref: formHandle() },
        users: { artifact: 'table', ref: users, rowActions: ['edit'] },
        edit: { artifact: 'dialog-component', ref: edit, title: '编辑' },
      },
      emit,
    })
    page.onQuery!({ q: 1 })
    expect(emit).toHaveBeenCalledWith('query', { q: 1 })
    page.onReset!()
    expect(emit).toHaveBeenCalledWith('reset')
    expect(emit.mock.calls.at(-1)).toEqual(['reset'])
    page.onSubmit!({ q: 1 })
    expect(emit).toHaveBeenCalledWith('save', { q: 1 })

    // 行按钮仍可直接开窗；成功不再刷表，而是页面事件 success({ id, data })
    page.rowActionHandlers.users({ key: 'edit', row: { id: 1 } })
    const success = edit.open.mock.calls[0][2]
    users.refresh.mockClear()
    success('ok')
    expect(users.refresh).not.toHaveBeenCalled()
    expect(emit).toHaveBeenCalledWith('success', { id: 'edit', data: 'ok' })
  })

  it('显式接线支持字符串简写与 when.key：users.row-action#edit → edit.open，remove → page:emit:remove', () => {
    const emit = vi.fn()
    const users = tableHandle()
    const edit = dialogHandle()
    const page = useComposition({
      nodes: {
        users: { artifact: 'table', ref: users, rowActions: ['edit', 'remove'] },
        edit: { artifact: 'dialog-component', ref: edit, title: '编辑' },
      },
      wires: [
        { from: 'users:row-action', when: { key: 'edit' }, to: 'edit:open' },
        { from: 'users:row-action', when: { key: 'remove' }, to: 'page:emit:remove' },
      ],
      emit,
    })
    page.rowActionHandlers.users({ key: 'remove', row: { id: 3 } })
    expect(emit).toHaveBeenCalledWith('remove', { key: 'remove', row: { id: 3 } })
    page.rowActionHandlers.users({ key: 'edit', row: { id: 3 } })
    expect(edit.open).toHaveBeenCalledTimes(1)
    // 显式接线覆盖同 from 的派生（不会再多发一条 row-action 页面事件）
    expect(emit.mock.calls.filter((c) => c[0] === 'row-action')).toHaveLength(0)
  })

  it('to.model：主从行 → 目标 reload 只映射声明字段', () => {
    const emit = vi.fn()
    const orders = tableHandle()
    const items = tableHandle()
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: orders, role: 'master', rowActions: ['view'] },
        'order-items': { artifact: 'table', ref: items },
      },
      wires: [
        {
          from: { node: 'orders', channel: 'row-action' },
          when: { key: 'view' },
          to: { node: 'order-items', channel: 'reload', model: { orderId: '$row.id', tenant: '$row.tenant' } },
        },
      ],
      emit,
    })
    page.rowActionHandlers.orders({ key: 'view', row: { id: 'o-1', tenant: 't1', name: '订单', extra: 'x' } })
    expect(items.reload).toHaveBeenCalledWith({ orderId: 'o-1', tenant: 't1' })
    // 多表暴露：默认别名 + 每表一对；行按钮页面事件带 table 来源
    expect(page.faces.expose).toEqual([
      'refresh',
      'reload',
      'ordersRefresh',
      'ordersReload',
      'orderItemsRefresh',
      'orderItemsReload',
    ])
    page.expose.orderItemsReload!({ q: 2 })
    expect(items.reload).toHaveBeenLastCalledWith({ q: 2 })
    page.expose.reload!({})
    expect(orders.reload).toHaveBeenCalledWith({})

    emit.mockClear()
    page.rowActionHandlers.orders({ key: 'view', row: { id: 'o-1' } })
    // view 被显式接线消费；再造一个未接线 key 走兜底转发
    const emit2 = vi.fn()
    const page2 = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: orders, role: 'master', rowActions: ['view', 'detail'] },
        'order-items': { artifact: 'table', ref: tableHandle() },
      },
      emit: emit2,
    })
    page2.rowActionHandlers.orders({ key: 'detail', row: { id: 'o-1' } })
    expect(emit2).toHaveBeenCalledWith('row-action', { table: 'orders', key: 'detail', row: { id: 'o-1' } })
  })

  it('纯句柄 + artifacts 简写：unref 模板 ref，显式 wires 生效', () => {
    const emit = vi.fn()
    const users = tableHandle()
    const filter = formHandle()
    const page = useComposition({
      nodes: { filter, users },
      artifacts: { filter: 'form', users: 'table' },
      wires: [{ from: 'filter:query', to: 'users:reload' }],
      emit,
    })
    page.onQuery!({ name: '李四' })
    expect(users.reload).toHaveBeenCalledWith({ name: '李四' })
    // 派生：submit → save（页面事件）；reset → reload
    page.onSubmit!({ name: '李四' })
    expect(emit).toHaveBeenCalledWith('save', { name: '李四' })
  })

  it('dialog-composable：经 row-action 分派调用 open(title,row,onSuccess)，无模板 ref 也可用', () => {
    const emit = vi.fn()
    const users = tableHandle()
    const openEdit = vi.fn()
    const page = useComposition({
      nodes: {
        users: { artifact: 'table', ref: users, rowActions: ['edit'] },
        edit: { artifact: 'dialog-composable', open: openEdit, title: '编辑' },
      },
      emit,
    })
    page.rowActionHandlers.users({ key: 'edit', row: { id: 1 } })
    expect(openEdit).toHaveBeenCalledTimes(1)
    expect(openEdit.mock.calls[0][0]).toBe('编辑')
    expect(openEdit.mock.calls[0][1]).toEqual({ id: 1 })
    expect(typeof openEdit.mock.calls[0][2]).toBe('function')
    // 成功 → 默认表格 refresh
    openEdit.mock.calls[0][2]()
    expect(users.refresh).toHaveBeenCalledTimes(1)
  })
})

describe('useComposition — setup 期错误（与 planComposition 同源）', () => {
  const table = () => ({ artifact: 'table' as const, ref: tableHandle() })
  const form = () => ({ artifact: 'form' as const, ref: formHandle() })
  const dialog = () => ({ artifact: 'dialog-component' as const, ref: dialogHandle(), title: '编辑' })

  it('未知 from 通道：错误文案来自 ARTIFACT_RUNTIME 通道表', () => {
    expect(() =>
      useComposition({
        nodes: { filter: form(), users: table() },
        wires: [{ from: 'filter:nope', to: 'users:reload' }],
        emit: vi.fn(),
      }),
    ).toThrow(/组合接线引用了不存在的通道 form\.nope/)
  })

  it('目标通道不是 expose / 不是 invokable 都拒绝', () => {
    expect(() =>
      useComposition({
        nodes: { filter: form(), users: table() },
        wires: [{ from: 'filter:query', to: 'users:validate' }],
        emit: vi.fn(),
      }),
    ).toThrow(/不存在的暴露面 table\.validate（契约声明：refresh\/reload）/)

    expect(() =>
      useComposition({
        nodes: { users: table(), filter: form() },
        wires: [{ from: 'users:row-action', when: { key: 'x' }, to: 'filter:model' }],
        emit: vi.fn(),
      }),
    ).toThrow(/不是可调用通道/)
  })

  it('行按钮 key 未声明（声明了 rowActions 时）与未声明 when 都拒绝', () => {
    expect(() =>
      useComposition({
        nodes: {
          users: { artifact: 'table', ref: tableHandle(), rowActions: ['view'] },
          edit: dialog(),
        },
        wires: [{ from: 'users:row-action', when: { key: 'edit' }, to: 'edit:open' }],
        emit: vi.fn(),
      }),
    ).toThrow(/指向该表未声明的行按钮 key/)
    expect(() =>
      useComposition({
        nodes: {
          users: { artifact: 'table', ref: tableHandle(), rowActions: ['view'] },
          edit: dialog(),
        },
        wires: [{ from: 'users:row-action', to: 'edit:open' }],
        emit: vi.fn(),
      }),
    ).toThrow(/必须声明 when\.rowAction/)
  })

  it('会产生页面事件却没传 emit：setup 期报错而不是静默丢事件', () => {
    expect(() =>
      useComposition({
        nodes: { filter: form(), users: table() },
      }),
    ).toThrow(/没有提供 emit\(\)/)
  })

  it('缺 ref / 缺 open / 非法 artifact / 多表单 / 未知节点都拒绝', () => {
    expect(() => useComposition({ nodes: { users: { artifact: 'table' } }, emit: vi.fn() })).toThrow(/缺少 ref/)
    expect(() =>
      useComposition({ nodes: { edit: { artifact: 'dialog-composable' } }, emit: vi.fn() }),
    ).toThrow(/需要 open 函数/)
    expect(() =>
      useComposition({ nodes: { users: { artifact: 'nope', ref: tableHandle() } }, emit: vi.fn() }),
    ).toThrow(/artifact="nope" 非法/)
    expect(() =>
      useComposition({ nodes: { a: form(), b: form() }, emit: vi.fn() }),
    ).toThrow(/一个页面只能有一个 form 片段/)
    expect(() =>
      useComposition({
        nodes: { users: table() },
        wires: [{ from: 'ghost:query', to: 'users:reload' }],
        emit: vi.fn(),
      }),
    ).toThrow(/引用未知节点 "ghost"/)
    expect(() =>
      useComposition({
        nodes: { users: table() },
        wires: [{ from: 'users:row-action', when: { key: 'x' }, to: 'ghost:reload' }],
        emit: vi.fn(),
      }),
    ).toThrow(/引用未知节点 "ghost"/)
  })
})

describe('P2-3 — useComposition debug 三视图（解析 / 接线 / 请求派发）', () => {
  it('debug 关闭时返回形状不变（无 debug 键）', () => {
    const users = tableHandle()
    const page = useComposition({ nodes: { users: { artifact: 'table', ref: users, role: 'master' } } })
    expect('debug' in page).toBe(false)
    expect(page.debug).toBeUndefined()
  })

  it('debug: true → resolution / wiring / dispatches 三视图；guard 拦截记 blocked 且不调用目标；clear 清空', () => {
    const emit = vi.fn()
    const users = tableHandle()
    const filter = formHandle()
    const edit = dialogHandle()
    const page = useComposition({
      nodes: {
        filter: { artifact: 'form', ref: filter },
        users: { artifact: 'table', ref: users, role: 'master', rowActions: ['edit', 'blocked', 'remove'] },
        edit: { artifact: 'dialog-component', ref: edit, title: '编辑' },
      },
      wires: [
        { from: 'filter:query', to: 'users:reload' },
        { from: 'filter:submit', to: 'page:emit:save' },
        { from: 'filter:reset', to: 'users:reload' },
        { from: 'users:row-action', when: { key: 'edit' }, to: 'edit:open' },
        { from: 'users:row-action', when: { key: 'blocked' }, to: 'users:reload', guard: { '==': [{ var: 'payload.key' }, 'never'] } },
        { from: 'users:row-action', when: { key: 'remove' }, to: 'page:emit:remove' },
        { from: 'edit:onSuccess', to: 'users:refresh' },
      ],
      emit,
      debug: true,
    })
    const dbg = page.debug!
    expect(dbg).toBeDefined()

    // ① 解析结果
    expect(dbg.resolution.behavior).toBe('data-wiring')
    expect(dbg.resolution.nodes.map((n) => n.id)).toEqual(['filter', 'users', 'edit'])
    expect(dbg.resolution.defaultTableId).toBe('users')
    expect(dbg.resolution.faces.expose).toContain('refresh')

    // ② 接线
    expect(dbg.wiring.rowRoutes.map((r) => `${r.when}->${r.to}`)).toEqual([
      'edit->edit:open',
      'blocked->users:reload',
      'remove->page:emit:remove',
    ])
    expect(dbg.wiring.rowRoutes.find((r) => r.when === 'blocked')?.guard).toEqual({ '==': [{ var: 'payload.key' }, 'never'] })
    expect(dbg.wiring.formRoutes.map((r) => r.from)).toEqual(['filter:query', 'filter:submit', 'filter:reset'])
    expect(dbg.wiring.dialogSuccessRoutes.map((r) => `${r.from}->${r.to}`)).toEqual(['edit:onSuccess->users:refresh'])
    expect(dbg.wiring.pageEvents).toEqual(expect.arrayContaining(['remove', 'save']))

    // ③ 请求/派发：行按钮 → open
    page.rowActionHandlers.users({ key: 'edit', row: { id: 1, name: '张三' } })
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'row-action', from: 'users:row-action#edit', to: 'edit:open' })
    expect(edit.open).toHaveBeenCalledTimes(1)

    // guard 拦截：记录 blocked，目标不被调用
    users.reload.mockClear()
    page.rowActionHandlers.users({ key: 'blocked', row: { id: 1 } })
    expect(users.reload).not.toHaveBeenCalled()
    expect(dbg.dispatches.at(-1)).toMatchObject({
      kind: 'row-action',
      from: 'users:row-action#blocked',
      to: 'users:reload',
      blocked: 'guard',
    })

    // 表单 query → reload
    page.onQuery!({ keyword: 'abc' })
    expect(users.reload).toHaveBeenCalledWith({ keyword: 'abc' })
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'form', from: 'filter:query', to: 'users:reload' })

    // 弹窗 onSuccess → refresh
    page.rowActionHandlers.users({ key: 'edit', row: { id: 2 } })
    const success = edit.open.mock.calls.at(-1)![2] as (data?: unknown) => void
    users.refresh.mockClear()
    success({ id: 2 })
    expect(users.refresh).toHaveBeenCalledTimes(1)
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'dialog-success', from: 'edit:onSuccess', to: 'users:refresh' })

    // 页面事件
    page.rowActionHandlers.users({ key: 'remove', row: { id: 3 } })
    expect(emit).toHaveBeenCalledWith('remove', expect.objectContaining({ key: 'remove' }))
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'row-action', from: 'users:row-action#remove', to: 'page:emit:remove' })

    // expose / open
    page.refresh!({ q: 1 })
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'expose', from: 'page', to: 'users:refresh' })
    page.open!('edit', { row: { id: 9 } })
    expect(dbg.dispatches.at(-1)).toMatchObject({ kind: 'open', from: 'page', to: 'edit:open' })

    // clear 只清派发记录，不动解析/接线
    dbg.clear()
    expect(dbg.dispatches).toEqual([])
    expect(dbg.resolution.nodes).toHaveLength(3)
    expect(dbg.wiring.wires.length).toBeGreaterThan(0)
  })
})

/**
 * P0 — Vue 2.6 + `@vue/composition-api`：真实 ref 是 `Object.seal` 的 RefImpl（只有 `value`、
 * 没有 `__v_isRef`，`isRef` 靠 `instanceof`）。`useComposition` 默认仍只认 `__v_isRef`；宿主
 * 传 `isRef` 后按 `value` 解包；plain handle 始终可用，不依赖该选项。
 */
describe('useComposition — Vue 2.6 composition-api ref（isRef 选项 / plain handle）', () => {
  /** 形状对齐 @vue/composition-api 的 RefImpl：sealed、只有 value、无 __v_isRef。 */
  class CompositionApiRef<T> {
    private _value: T
    constructor(value: T) {
      this._value = value
      Object.seal(this)
    }
    get value(): T {
      return this._value
    }
  }
  const isRef = (v: unknown): boolean => v instanceof CompositionApiRef

  it('默认（不传 isRef）：sealed ref 不解包；plain handle 与 __v_isRef 原生 ref 仍工作', () => {
    const sealedRefresh = vi.fn()
    const sealed = new CompositionApiRef({ refresh: sealedRefresh })
    expect(Object.isSealed(sealed)).toBe(true)
    expect('__v_isRef' in sealed).toBe(false)
    const page = useComposition({
      nodes: { orders: { artifact: 'table', ref: sealed, role: 'master' } },
    })
    page.refresh!()
    expect(sealedRefresh).not.toHaveBeenCalled()

    // plain handle 不依赖 marker
    const plainRefresh = vi.fn()
    const page2 = useComposition({
      nodes: { orders: { artifact: 'table', ref: { refresh: plainRefresh }, role: 'master' } },
    })
    page2.refresh!()
    expect(plainRefresh).toHaveBeenCalledTimes(1)

    // Vue 3 / Vue 2.7 原生 ref（__v_isRef）仍被解包
    const nativeRefresh = vi.fn()
    const page3 = useComposition({
      nodes: { orders: { artifact: 'table', ref: { __v_isRef: true, value: { refresh: nativeRefresh } }, role: 'master' } },
    })
    page3.refresh!()
    expect(nativeRefresh).toHaveBeenCalledTimes(1)
  })

  it('传 isRef：sealed composition-api ref 被解包 —— 表单通道 / expose / 行按钮开窗 / 弹窗成功全部可达', () => {
    const emit = vi.fn()
    const usersHandle = { refresh: vi.fn(), reload: vi.fn() }
    const editHandle = { open: vi.fn() }
    const page = useComposition({
      isRef,
      nodes: {
        filter: { artifact: 'form', ref: new CompositionApiRef(formHandle()) },
        users: { artifact: 'table', ref: new CompositionApiRef(usersHandle), role: 'master', rowActions: ['edit', 'view'] },
        edit: { artifact: 'dialog-component', ref: new CompositionApiRef(editHandle), title: '编辑' },
      },
      emit,
    })
    // 表单 query → 表格 reload（sealed ref 解包后调用到 handle 方法）
    page.onQuery!({ keyword: 'abc' })
    expect(usersHandle.reload).toHaveBeenCalledWith({ keyword: 'abc' })
    // expose refresh
    page.refresh!({ pageIndex: 2 })
    expect(usersHandle.refresh).toHaveBeenCalledWith({ pageIndex: 2 })
    // 行按钮 → 弹窗 open（openDialog 也走同一套 isRef 解包）
    page.rowActionHandlers.users({ key: 'edit', row: { id: 7 } })
    expect(editHandle.open).toHaveBeenCalledTimes(1)
    expect(editHandle.open.mock.calls[0][0]).toBe('编辑')
    // 弹窗成功 → 默认表格 refresh
    usersHandle.refresh.mockClear()
    ;(editHandle.open.mock.calls[0][2] as (data?: unknown) => void)({ ok: true })
    expect(usersHandle.refresh).toHaveBeenCalledTimes(1)
    // 未命中弹窗的行按钮仍升级为页面事件
    page.rowActionHandlers.users({ key: 'view', row: { id: 8 } })
    expect(emit).toHaveBeenCalledWith('row-action', { key: 'view', row: { id: 8 } })
  })

  it('传 isRef：plain handle 仍当句柄用（不被误判为 ref）；原生 __v_isRef ref 可与 composition-api ref 混用', () => {
    const emit = vi.fn()
    const users = tableHandle()
    const edit = dialogHandle()
    const page = useComposition({
      isRef,
      nodes: {
        filter: { artifact: 'form', ref: formHandle() },
        users: { artifact: 'table', ref: users, role: 'master', rowActions: ['edit'] },
        edit: { artifact: 'dialog-component', ref: edit, title: '编辑' },
      },
      wires: [{ from: 'filter:query', to: 'users:reload' }],
      emit,
    })
    page.onQuery!({ keyword: 'x' })
    expect(users.reload).toHaveBeenCalledWith({ keyword: 'x' })
    page.rowActionHandlers.users({ key: 'edit', row: { id: 1 } })
    expect(edit.open).toHaveBeenCalledTimes(1)

    // 混用：原生 __v_isRef ref 仍被识别（isRef 对它返回 false）
    const nativeRefresh = vi.fn()
    const page2 = useComposition({
      isRef,
      nodes: { orders: { artifact: 'table', ref: { __v_isRef: true, value: { refresh: nativeRefresh } }, role: 'master' } },
    })
    page2.refresh!()
    expect(nativeRefresh).toHaveBeenCalledTimes(1)
  })

  it('isRef 抛错不拖垮 setup：按「不是 ref」处理，plain handle 路径照常工作', () => {
    const refresh = vi.fn()
    const page = useComposition({
      isRef: () => {
        throw new Error('bad predicate')
      },
      nodes: { orders: { artifact: 'table', ref: { refresh }, role: 'master' } },
    })
    page.refresh!()
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})
