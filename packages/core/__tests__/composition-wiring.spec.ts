/**
 * P1-2：`deriveCompositionWiring` / `validateCompositionDescriptors` 的行为测试。
 *
 * 这些测试只锁**对外行为与错误文案**（生成器 `planComposition` 与运行时 `useComposition`
 * 共用的那一份），不测实现细节：
 *   - 节点基本约束：id / role / artifact / crud / 同场景 role 唯一；
 *   - component manifest：形状、未知键、通道名、重复通道；未声明 manifest 时的空契约；
 *   - behavior 档位与派生规则：data-wiring / ui-only、默认表、多表、无表、重复行按钮；
 *   - 显式接线校验：形状、未知键、guard、when、from/to 通道、composable/open 限制、
 *     to.model 映射、重复声明、死分支行按钮；
 *   - 显式接线对派生接线的覆盖，以及 faces.expose / faces.emit 的最终投影。
 *
 * 所有「非法」用例都断言具体错误文案；所有「合法」用例都断言产出的 wires / faces，
 * 不做只跑路径不验结果的空测试。
 */
import { describe, it, expect } from 'vitest'
import {
  deriveCompositionWiring,
  validateCompositionDescriptors,
  type CompositionNodeDescriptor,
  type CompositionWire,
  type CompositionWiringInput,
} from '../src/composition-wiring.js'

const table = (id = 'orders', extra: Partial<CompositionNodeDescriptor> = {}): CompositionNodeDescriptor => ({
  id,
  artifact: 'table',
  ...extra,
})
const form = (id = 'filter', extra: Partial<CompositionNodeDescriptor> = {}): CompositionNodeDescriptor => ({
  id,
  artifact: 'form',
  ...extra,
})
const dialog = (id = 'edit', extra: Partial<CompositionNodeDescriptor> = {}): CompositionNodeDescriptor => ({
  id,
  artifact: 'dialog-component',
  ...extra,
})

const derive = (nodes: readonly unknown[], extra: Record<string, unknown> = {}) =>
  deriveCompositionWiring({ nodes, ...extra } as unknown as CompositionWiringInput)

const validate = (nodes: unknown, options?: { allowCrud?: boolean }) =>
  validateCompositionDescriptors(nodes as never, options)

/**
 * 接线校验用的节点表：单默认表（master）+ 第二张表 + form + 两种 dialog + 两种 component。
 * 显式 wires 用 `deriveWires([...])` 校验；默认派生结果不在此处断言（由「派生」组覆盖）。
 */
const wireNodes = (): CompositionNodeDescriptor[] => [
  form('filter'),
  table('orders', { role: 'master', rowActions: ['view', 'edit'] }),
  table('items', { rowActions: ['view', 'edit'] }),
  dialog('edit'),
  { id: 'drawer', artifact: 'dialog-composable' },
  { id: 'chart', artifact: 'component', manifest: { exposes: ['refresh', 'open'], emits: ['point-click', 'drill'] } },
  { id: 'plain', artifact: 'component' },
]

const deriveWires = (
  wires: unknown,
  nodes: readonly CompositionNodeDescriptor[] = wireNodes(),
  extra: Record<string, unknown> = {},
) => deriveCompositionWiring({ nodes, wires: wires as CompositionWire[], ...extra } as unknown as CompositionWiringInput)

const wireLabel = (w: CompositionWire): string => {
  const from = `${w.from.node}.${w.from.channel}${w.when ? `#${w.when.rowAction}` : ''}`
  const to = 'page' in w.to ? `page:${w.to.event}` : `${w.to.node}.${w.to.channel}`
  return `${from}->${to}`
}

describe('P1-2 — 节点约束（validateCompositionDescriptors）', () => {
  it('nodes 缺失 / 非数组 / 空数组都拒绝，文案与生成器一致', () => {
    const msg = /组合计划至少需要一个节点（table \/ form \/ dialog）/
    expect(() => validate(null)).toThrow(msg)
    expect(() => validate('x')).toThrow(msg)
    expect(() => validate([])).toThrow(msg)
    expect(() => deriveCompositionWiring({ nodes: undefined as never })).toThrow(msg)
    expect(() => deriveCompositionWiring({ nodes: [] })).toThrow(msg)
    expect(() => deriveCompositionWiring({} as never)).toThrow(msg)
    // 显式关闭节点校验时，空/缺省 nodes 不再抛错，得到空结果（生成器侧已自行校验的场景）
    expect(deriveCompositionWiring({ nodes: undefined as never, validateNodes: false })).toEqual({
      wires: [],
      faces: { expose: [], emit: [] },
      defaultTableId: undefined,
    })
  })

  it('id 非法 / 缺 id / null 节点 / page 冲突 / 重复 id 各自报明确错误', () => {
    for (const badId of ['', 'Bad', 'bad_id', '1bad', '-bad', 'bad-', 'bad--id']) {
      expect(() => validate([{ id: badId, artifact: 'table' }])).toThrow(
        new RegExp(`组合节点 id "${badId}" 非法：只允许 kebab-case`),
      )
    }
    expect(() => validate([{ artifact: 'table' }])).toThrow(/组合节点 id "" 非法/)
    expect(() => validate([null])).toThrow(/组合节点 id "" 非法/)
    expect(() => validate([{ id: 'page', artifact: 'table' }])).toThrow(
      /组合节点 id "page" 与组合页文件 Page.vue 冲突，请换一个 id/,
    )
    expect(() => validate([table('orders'), table('orders')])).toThrow(/组合节点 id "orders" 重复/)
  })

  it('未知 artifact 拒绝并列出支持形态；crud 节点默认不可组合，allowCrud 可放行', () => {
    expect(() => validate([{ id: 'x', artifact: 'widget' }])).toThrow(
      /组合节点 "x" 的 artifact="widget" 非法：只支持 crud-page \/ table \/ form \/ dialog-composable \/ dialog-component \/ component/,
    )
    expect(() => validate([{ id: 'x', artifact: undefined }])).toThrow(/artifact=undefined 非法/)
    expect(() => validate([{ id: 'x', artifact: 'crud-page' }])).toThrow(/crud 节点不能参与组合：它是整页产物/)
    expect(() => derive([{ id: 'x', artifact: 'crud-page' }])).toThrow(/crud 节点不能参与组合/)
    // 生成器自身可能要校验 crud 整页（非片段），allowCrud 放行；默认（组合）仍拒绝
    expect(() => validate([{ id: 'x', artifact: 'crud-page' }], { allowCrud: true })).not.toThrow()
  })

  it('role 只接受 kebab-case；同场景重复 role 冲突；跨场景同名允许；两种 dialog 共用 dialog 场景', () => {
    for (const badRole of ['Master', 'master_detail', '', 123]) {
      expect(() => validate([{ id: 'orders', artifact: 'table', role: badRole }])).toThrow(
        /role=.*非法：只允许小写 kebab-case（如 master \/ detail \/ filter）/,
      )
    }
    // 不同场景可以同名
    expect(() =>
      validate([
        table('orders', { role: 'master' }),
        form('filter', { role: 'master' }),
      ]),
    ).not.toThrow()
    // 同场景重复：错误里带两个节点 id
    expect(() =>
      validate([table('orders', { role: 'master' }), table('orders2', { role: 'master' })]),
    ).toThrow(/组合里 table 场景的两个节点都声明了 role="master"（orders 与 orders2）/)
    // dialog-component 与 dialog-composable 都归 dialog 场景
    expect(() =>
      validate([
        dialog('edit', { role: 'detail' }),
        { id: 'view', artifact: 'dialog-composable', role: 'detail' },
      ]),
    ).toThrow(/组合里 dialog 场景的两个节点都声明了 role="detail"（edit 与 view）/)
    // 合法的 role 组合正常通过
    expect(() =>
      validate([
        table('orders', { role: 'master' }),
        table('order-items', { role: 'detail' }),
        form('filter', { role: 'filter' }),
      ]),
    ).not.toThrow()
  })
})

describe('P1-2 — component manifest 校验与通道', () => {
  it('manifest 必须是 { exposes?, emits? } 对象，未知键 / 非数组字段都拒绝', () => {
    const bad = (manifest: unknown, msg: RegExp) =>
      expect(() => validate([{ id: 'chart', artifact: 'component', manifest }])).toThrow(msg)
    bad(null, /manifest 必须是 \{ exposes\?, emits\? \} 对象/)
    bad([], /manifest 必须是 \{ exposes\?, emits\? \} 对象/)
    bad('refresh', /manifest 必须是 \{ exposes\?, emits\? \} 对象/)
    bad(42, /manifest 必须是 \{ exposes\?, emits\? \} 对象/)
    bad({ bogus: [] }, /manifest 含未知键 "bogus" —— 只接受 exposes \/ emits/)
    bad({ exposes: 'refresh' }, /manifest\.exposes 必须是字符串数组/)
    bad({ emits: {} }, /manifest\.emits 必须是字符串数组/)
    bad({ exposes: null }, /manifest\.exposes 必须是字符串数组/)
  })

  it('通道名必须是标识符 / kebab 名；同名重复拒绝；kebab / $ / _ 名放行', () => {
    const bad = (manifest: unknown, msg: RegExp) =>
      expect(() => validate([{ id: 'chart', artifact: 'component', manifest }])).toThrow(msg)
    for (const ch of ['bad name', '', '-lead', '1lead', 'a.b', 123, null]) {
      bad({ emits: [ch] }, /manifest\.emits 含非法通道名 .*（需为标识符 \/ kebab 名，如 refresh \/ point-click）/)
    }
    bad({ exposes: ['ok', 'ok'] }, /manifest\.exposes 含重复通道 "ok"/)
    bad({ emits: ['point-click', 'point-click'] }, /manifest\.emits 含重复通道 "point-click"/)
    expect(() =>
      validate([
        {
          id: 'chart',
          artifact: 'component',
          manifest: { exposes: ['refresh', '$reset', '_sync', 'point-click', 'a1'], emits: ['ready', 'row-open'] },
        },
      ]),
    ).not.toThrow()
  })

  it('未声明 manifest 的 component 没有任何通道；from/to 引用时报 (空) 契约', () => {
    const bare = [{ id: 'chart', artifact: 'component' }]
    expect(derive(bare)).toEqual({ wires: [], faces: { expose: [], emit: [] }, defaultTableId: undefined })
    expect(() =>
      deriveWires([{ from: { node: 'chart', channel: 'click' }, to: { page: 'emit', event: 'x' } }], [
        ...wireNodes().filter((n) => n.id !== 'chart'),
        { id: 'chart', artifact: 'component' },
      ]),
    ).toThrow(/不存在的通道 component\.click（契约声明：\(空\)）/)
    expect(() =>
      deriveWires(
        [{ from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'chart', channel: 'refresh' } }],
        [...wireNodes().filter((n) => n.id !== 'chart'), { id: 'chart', artifact: 'component' }],
      ),
    ).toThrow(/不存在的暴露面 component\.refresh（契约声明：\(空\)）/)
  })

  it('通道来自 manifest：emit 可显式接线 / 自动升级为页面事件；expose 可被 row-action 调用', () => {
    const nodes: CompositionNodeDescriptor[] = [
      table('orders'),
      { id: 'chart', artifact: 'component', manifest: { exposes: ['refresh', 'open'], emits: ['point-click', 'drill', 'ready'] } },
    ]
    const r = derive(nodes, {
      wires: [
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'chart', channel: 'refresh' } },
        { from: { node: 'chart', channel: 'point-click' }, to: { page: 'emit', event: 'chart-click' } },
      ],
    })
    // 显式接线在前；未接线的 emit 自动升级为 "<node>:<emit>"；已显式接线的 point-click 不再自动升级
    expect(r.wires.map(wireLabel)).toEqual([
      'orders.row-action#view->chart.refresh',
      'chart.point-click->page:chart-click',
      'chart.drill->page:chart:drill',
      'chart.ready->page:chart:ready',
    ])
    expect(r.faces).toEqual({ expose: ['refresh', 'reload'], emit: ['chart-click', 'chart:drill', 'chart:ready'] })
    expect(r.defaultTableId).toBe('orders')
  })

  it('component.open 只是普通 expose 方法（不受弹窗 open 规则限制）；但 component emit → dialog.open 被拒绝', () => {
    // component 的 open：row-action 源可调用（目标不是弹窗节点，不触发「open 需要行数据」规则）
    const compOpen = derive(
      [table('orders'), dialog('edit'), { id: 'chart', artifact: 'component', manifest: { exposes: ['open'], emits: [] } }],
      {
        wires: [
          { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'open-chart' }, to: { node: 'chart', channel: 'open' } },
        ],
      },
    )
    expect(compOpen.wires.map(wireLabel)).toContain('orders.row-action#open-chart->chart.open')

    const nodes: CompositionNodeDescriptor[] = [
      table('orders'),
      dialog('edit'),
      { id: 'chart', artifact: 'component', manifest: { exposes: ['open'], emits: ['request-open'] } },
    ]
    // component emit 没有「当前行」：直接调 dialog.open 被拒绝
    expect(() =>
      derive(nodes, { wires: [{ from: { node: 'chart', channel: 'request-open' }, to: { node: 'edit', channel: 'open' } }] }),
    ).toThrow(/组合接线 chart\.request-open 指向 open，但 open 需要标题与行数据 —— 只有 row-action 源携带行/)
    // 非 open 的 dialog 方法（close）允许 component emit 调用
    expect(() =>
      derive(nodes, { wires: [{ from: { node: 'chart', channel: 'request-open' }, to: { node: 'edit', channel: 'close' } }] }),
    ).not.toThrow()

    // 发给 composable 弹窗的任何 component emit 都被拒绝（composable 只能由 row-action 分派 open）
    expect(() =>
      derive(
        [table('orders'), { id: 'drawer', artifact: 'dialog-composable' }, { id: 'chart', artifact: 'component', manifest: { emits: ['x'] } }],
        { wires: [{ from: { node: 'chart', channel: 'x' }, to: { node: 'drawer', channel: 'open' } }] },
      ),
    ).toThrow(/组合接线 chart\.x 指向 composable 弹窗/)
  })

  it('derive 默认会校验 component manifest（重复通道在组合入口同样被拒）', () => {
    expect(() => derive([{ id: 'chart', artifact: 'component', manifest: { emits: ['a', 'a'] } }])).toThrow(
      /manifest\.emits 含重复通道 "a"/,
    )
  })
})

describe('P1-2 — behavior / 派生接线 / faces', () => {
  const filter = form('filter')
  const orders = table('orders', { role: 'master', rowActions: ['view', 'edit'] })
  const edit = dialog('edit')

  it('缺省 behavior = data-wiring：四类派生接线、faces、默认表都可预期', () => {
    const r = derive([filter, orders, edit])
    expect(r.wires.map(wireLabel)).toEqual([
      'orders.row-action#view->page:row-action',
      'orders.row-action#edit->edit.open',
      'filter.query->orders.reload',
      'filter.submit->page:save',
      'filter.reset->orders.reload',
      'edit.onSuccess->orders.refresh',
    ])
    expect(r.faces).toEqual({ expose: ['refresh', 'reload', 'open'], emit: ['row-action', 'save'] })
    expect(r.defaultTableId).toBe('orders')
    // behavior: null 与缺省同样回落到 data-wiring
    expect(derive([filter, orders, edit], { behavior: null })).toEqual(r)
  })

  it('非法 behavior 被拒绝并列出合法档位；ui-only 把数据通道升级为页面事件', () => {
    expect(() => derive([filter, orders, edit], { behavior: 'wiring' })).toThrow(
      /组合 behavior="wiring" 非法：只支持 data-wiring \/ ui-only/,
    )
    expect(() => derive([filter, orders, edit], { behavior: '' })).toThrow(/组合 behavior="" 非法/)
    const r = derive([filter, orders, edit], { behavior: 'ui-only' })
    expect(r.wires.map(wireLabel)).toEqual([
      'orders.row-action#view->page:row-action',
      'orders.row-action#edit->edit.open',
      'filter.query->page:query',
      'filter.submit->page:save',
      'filter.reset->page:reset',
      'edit.onSuccess->page:success',
    ])
    expect(r.faces).toEqual({
      expose: ['refresh', 'reload', 'open'],
      emit: ['row-action', 'query', 'save', 'reset', 'success'],
    })
    expect(r.defaultTableId).toBe('orders')
  })

  it('没有表格：data-wiring 无默认表，form/dialog 通道升级为页面事件；多表无 master 同理', () => {
    const noTable = derive([filter, edit])
    expect(noTable.defaultTableId).toBeUndefined()
    expect(noTable.wires.map(wireLabel)).toEqual([
      'filter.query->page:query',
      'filter.submit->page:save',
      'filter.reset->page:reset',
      'edit.onSuccess->page:success',
    ])
    expect(noTable.faces).toEqual({ expose: ['open'], emit: ['query', 'save', 'reset', 'success'] })

    const twoTables = derive([
      table('orders', { rowActions: ['view'] }),
      table('order-items', { rowActions: ['view'] }),
      filter,
    ])
    expect(twoTables.defaultTableId).toBeUndefined()
    // data-wiring 但没有默认表 → 数据通道升级为页面事件；多表 expose 只有具名别名
    expect(twoTables.faces.expose).toEqual(['ordersRefresh', 'ordersReload', 'orderItemsRefresh', 'orderItemsReload'])
    expect(twoTables.faces.emit).toEqual(['row-action', 'query', 'save', 'reset'])
    expect(twoTables.wires).toContainEqual({ from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'query' } })
    expect(twoTables.wires).toContainEqual({ from: { node: 'filter', channel: 'reset' }, to: { page: 'emit', event: 'reset' } })
  })

  it('多表 + master：data-wiring 指向 master；expose 同时含通用别名与每表别名；显式 to.model 保留', () => {
    const r = derive(
      [
        table('orders', { role: 'master', rowActions: ['view'] }),
        table('order-items'),
        filter,
        edit,
      ],
      {
        wires: [
          {
            from: { node: 'orders', channel: 'row-action' },
            when: { rowAction: 'view' },
            to: { node: 'order-items', channel: 'reload', model: { orderId: '$row.id' } },
          },
        ],
      },
    )
    expect(r.defaultTableId).toBe('orders')
    expect(r.wires.find((w) => w.from.node === 'filter' && w.from.channel === 'query')).toEqual({
      from: { node: 'filter', channel: 'query' },
      to: { node: 'orders', channel: 'reload' },
    })
    expect(r.wires.find((w) => w.from.node === 'edit')).toEqual({
      from: { node: 'edit', channel: 'onSuccess' },
      to: { node: 'orders', channel: 'refresh' },
    })
    expect(r.wires.find((w) => w.from.node === 'orders')).toEqual({
      from: { node: 'orders', channel: 'row-action' },
      when: { rowAction: 'view' },
      to: { node: 'order-items', channel: 'reload', model: { orderId: '$row.id' } },
    })
    expect(r.faces.expose).toEqual([
      'refresh',
      'reload',
      'ordersRefresh',
      'ordersReload',
      'orderItemsRefresh',
      'orderItemsReload',
      'open',
    ])
    expect(r.faces.emit).toEqual(['save'])
  })

  it('单表（无 role）自动成为默认表；重复 rowActions key 只派生一条；无 rowActions 不派生行接线', () => {
    const r = derive([
      table('users', { rowActions: ['view', 'view', 'edit', 'edit'] }),
      filter,
    ])
    expect(r.defaultTableId).toBe('users')
    expect(r.wires.filter((w) => w.from.channel === 'row-action').map(wireLabel)).toEqual([
      'users.row-action#view->page:row-action',
      'users.row-action#edit->page:row-action',
    ])
    expect(r.wires.find((w) => w.from.node === 'filter' && w.from.channel === 'query')).toEqual({
      from: { node: 'filter', channel: 'query' },
      to: { node: 'users', channel: 'reload' },
    })

    const noButtons = derive([table('users')])
    expect(noButtons.wires).toEqual([])
    expect(noButtons.faces).toEqual({ expose: ['refresh', 'reload'], emit: [] })
    expect(noButtons.defaultTableId).toBe('users')
  })

  it('多个 form 节点被拒绝（即使 role 不同）；dialog-composable 与 dialog-component 共用派生规则', () => {
    expect(() => derive([form('a'), form('b')])).toThrow(
      /组合里 form 场景出现了 2 个节点（a, b）：一个页面只能有一个 form 片段/,
    )
    const r = derive([form('filter'), { id: 'drawer', artifact: 'dialog-composable' }])
    expect(r.wires).toContainEqual({ from: { node: 'drawer', channel: 'onSuccess' }, to: { page: 'emit', event: 'success' } })
    expect(r.faces).toEqual({ expose: ['open'], emit: ['query', 'save', 'reset', 'success'] })
  })

  it('wires 缺省 / null 视为空；非数组被拒绝', () => {
    expect(derive([table('users')], { wires: null }).wires).toEqual([])
    expect(() => derive([table('users')], { wires: 'x' })).toThrow(/组合 wires 必须是数组/)
    expect(() => derive([table('users')], { wires: {} })).toThrow(/组合 wires 必须是数组/)
  })

  it('显式接线覆盖同 from 的派生（form / 行按钮 / 组件 emit）；faces.emit 由最终 wires 投影', () => {
    // form.query 显式带 guard，覆盖派生 query → reload；派生 submit/reset 仍在
    const r1 = derive([form('filter'), table('orders')], {
      wires: [
        {
          from: { node: 'filter', channel: 'query' },
          to: { node: 'orders', channel: 'reload' },
          guard: { '==': [{ var: 'payload.status' }, 'open'] },
        },
      ],
    })
    const queries = r1.wires.filter((w) => w.from.node === 'filter' && w.from.channel === 'query')
    expect(queries).toHaveLength(1)
    expect(queries[0].guard).toEqual({ '==': [{ var: 'payload.status' }, 'open'] })
    expect(r1.wires).toContainEqual({ from: { node: 'filter', channel: 'submit' }, to: { page: 'emit', event: 'save' } })

    // 行按钮显式覆盖：view 改派发自定义事件；未覆盖的 edit 仍开窗
    const r2 = derive([table('orders', { rowActions: ['view', 'edit'] }), dialog('edit')], {
      wires: [
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { page: 'emit', event: 'custom' } },
      ],
    })
    expect(r2.wires.filter((w) => w.from.channel === 'row-action').map(wireLabel)).toEqual([
      'orders.row-action#view->page:custom',
      'orders.row-action#edit->edit.open',
    ])
    expect(r2.faces.emit).toEqual(['custom'])

    // 组件 emit 显式接线后不再自动升级；未接线的 emit 仍升级
    const r3 = derive([{ id: 'chart', artifact: 'component', manifest: { emits: ['ready', 'drill'] } }], {
      wires: [{ from: { node: 'chart', channel: 'ready' }, to: { page: 'emit', event: 'chart-ready' } }],
    })
    expect(r3.wires.map(wireLabel)).toEqual([
      'chart.ready->page:chart-ready',
      'chart.drill->page:chart:drill',
    ])
    expect(r3.faces).toEqual({ expose: [], emit: ['chart-ready', 'chart:drill'] })
  })

  it('validateNodes:false 跳过节点校验（生成器已校验过的入口）', () => {
    const r = derive([{ id: 'Bad', artifact: 'table' }], { validateNodes: false })
    expect(r.defaultTableId).toBe('Bad')
    expect(r.faces).toEqual({ expose: ['refresh', 'reload'], emit: [] })
  })
})

describe('P1-2 — 显式接线校验', () => {
  it('每条 wire 必须有对象形态的 from / to；未知顶级键不静默忽略', () => {
    const msg = /组合 wires 的每一条都必须有 from \/ to（对象）/
    for (const bad of [null, 'x', 42, []]) expect(() => deriveWires([bad])).toThrow(msg)
    expect(() => deriveWires([{ to: { page: 'emit', event: 'x' } }])).toThrow(msg)
    expect(() => deriveWires([{ from: 'x', to: { page: 'emit', event: 'x' } }])).toThrow(msg)
    expect(() => deriveWires([{ from: { node: 'filter', channel: 'query' } }])).toThrow(msg)
    expect(() => deriveWires([{ from: { node: 'filter', channel: 'query' }, to: 'orders:reload' }])).toThrow(msg)
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload' }, extra: 1 },
      ]),
    ).toThrow(/组合接线 filter\.query 含未知键 "extra" —— 只接受 from \/ to \/ when \/ guard（未知键不静默忽略）/)
  })

  it('from 只接受 node/channel；未知节点 / 未知通道 / 空通道契约都有明确错误', () => {
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query', extra: 1 }, to: { page: 'emit', event: 'x' } },
      ]),
    ).toThrow(/组合接线 filter\.query 的 from 含未知键 "extra" —— 只接受 node \/ channel/)
    expect(() =>
      deriveWires([{ from: { node: 'ghost', channel: 'query' }, to: { page: 'emit', event: 'x' } }]),
    ).toThrow(/组合接线引用未知节点 "ghost"/)
    // 契约声明直接读 ARTIFACT_RUNTIME：form.model 是数据不是事件
    expect(() =>
      deriveWires([{ from: { node: 'filter', channel: 'model' }, to: { page: 'emit', event: 'x' } }]),
    ).toThrow(/组合接线引用了不存在的通道 form\.model（契约声明：submit\/query\/reset/)
    // 没有任何通道的 component → 契约清单显示 (空)
    expect(() =>
      deriveWires([{ from: { node: 'plain', channel: 'anything' }, to: { page: 'emit', event: 'x' } }]),
    ).toThrow(/不存在的通道 component\.anything（契约声明：\(空\)）/)
  })

  it('guard 与 isHidden 同一套 JSONLogic 子集校验：嵌套原因 / 非 JSON 值 / 不可序列化都拒绝，合法 guard 保留', () => {
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload' }, guard: { bogus: [1] } },
      ]),
    ).toThrow(/组合接线 filter\.query 的 guard 非法（JSONLogic 子集，与 isHidden 同一套算子）：.*未知表达式算子 "bogus"/)
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload' }, guard: { '==': [1] } },
      ]),
    ).toThrow(/guard 非法.*操作数个数 1 不在 2 范围内/)
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload' }, guard: () => true },
      ]),
    ).toThrow(/guard 非法.*表达式只能是 JSON 值/)

    // 能通过 validateExpr，但 JSON.stringify 失败（toJSON 抛错）→ 明确拒绝
    const unserializable: Record<string, unknown> = { '==': [{ var: 'payload.id' }, 1] }
    Object.defineProperty(unserializable, 'toJSON', {
      value: () => {
        throw new Error('nope')
      },
    })
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload' }, guard: unserializable },
      ]),
    ).toThrow(/guard 必须是可 JSON 序列化的表达式（不要放函数 \/ 循环引用）/)

    const guard = { and: [{ '!=': [{ var: 'row.status' }, 'closed'] }, { in: [{ var: 'row.id' }, [1, 2]] }] }
    const r = deriveWires([
      { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'orders', channel: 'refresh' }, guard },
    ])
    expect(r.wires.find((w) => w.from.node === 'orders' && w.when?.rowAction === 'view')).toEqual({
      from: { node: 'orders', channel: 'row-action' },
      when: { rowAction: 'view' },
      to: { node: 'orders', channel: 'refresh' },
      guard,
    })
  })

  it('when 形状 / 未知键 / 行按钮分派约束', () => {
    expect(() =>
      deriveWires([{ from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'x' }, when: null }]),
    ).toThrow(/组合接线的 when 必须是对象（\{ rowAction \}）/)
    expect(() =>
      deriveWires([{ from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'x' }, when: 'view' }]),
    ).toThrow(/组合接线的 when 必须是对象（\{ rowAction \}）/)
    expect(() =>
      deriveWires([
        {
          from: { node: 'orders', channel: 'row-action' },
          to: { page: 'emit', event: 'x' },
          when: { rowAction: 'view', extra: 1 },
        },
      ]),
    ).toThrow(/组合接线 orders\.row-action#view 的 when 含未知键 "extra" —— 只接受 rowAction/)
    // derive 只认 rowAction；key 是 useComposition 手写简写，归一后才进这里
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, to: { page: 'emit', event: 'x' }, when: { key: 'view' } },
      ]),
    ).toThrow(/when 含未知键 "key"/)
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, to: { page: 'emit', event: 'x' }, when: { rowAction: '' } },
      ]),
    ).toThrow(/组合接线 when\.rowAction 必须是非空字符串/)
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, to: { page: 'emit', event: 'x' }, when: { rowAction: 123 } },
      ]),
    ).toThrow(/组合接线 when\.rowAction 必须是非空字符串/)
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'x' }, when: { rowAction: 'view' } },
      ]),
    ).toThrow(/组合接线 filter\.query 带了 when —— when 只用于 row-action 的按键分派/)
    expect(() =>
      deriveWires([{ from: { node: 'orders', channel: 'row-action' }, to: { page: 'emit', event: 'x' } }]),
    ).toThrow(/组合接线 orders\.row-action 必须声明 when\.rowAction（按 key 分派；通配会把所有行按钮接向同一目标）/)
  })

  it('to 必须且只能是节点目标或页面目标；页面目标字段严格校验', () => {
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload', page: 'emit', event: 'x' } },
      ]),
    ).toThrow(/to 必须且只能是 \{ node, channel \} 或 \{ page: 'emit', event \} 之一（不能同时给 node 与 page，也不能两者都不给）/)
    expect(() =>
      deriveWires([{ from: { node: 'filter', channel: 'query' }, to: { channel: 'reload' } }]),
    ).toThrow(/to 必须且只能是 \{ node, channel \} 或 \{ page: 'emit', event \} 之一/)
    expect(() =>
      deriveWires([{ from: { node: 'filter', channel: 'query' }, to: { page: 'save', event: 'x' } }]),
    ).toThrow(/to\.page 必须是字面量 'emit'（实际 "save"）/)
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'x', extra: 1 } },
      ]),
    ).toThrow(/组合接线 filter\.query 的 to 含未知键 "extra" —— 页面目标只接受 page \/ event/)
    for (const event of ['', 123, undefined, null]) {
      expect(() =>
        deriveWires([{ from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event } }]),
      ).toThrow(/组合接线的 to\.page\.event 必须是非空字符串/)
    }
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload', extra: 1 } },
      ]),
    ).toThrow(/组合接线 filter\.query 的 to 含未知键 "extra" —— 节点目标只接受 node \/ channel \/ model/)
    expect(() =>
      deriveWires([{ from: { node: 'filter', channel: 'query' }, to: { node: 'ghost', channel: 'reload' } }]),
    ).toThrow(/组合接线引用未知节点 "ghost"/)
    expect(() =>
      deriveWires([{ from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'validate' } }]),
    ).toThrow(/组合接线引用了不存在的暴露面 table\.validate（契约声明：refresh\/reload）/)
    // 暴露面里有、但不是可调用方法（form.model 是数据）
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'filter', channel: 'model' } },
      ]),
    ).toThrow(
      /目标 form\.model 不是可调用通道 —— form 暴露的 model\/validate\/resetFields 里只有 \[validate\/resetFields\] 是方法，其余是数据/,
    )
    // component 目标：未知 expose / 空 expose 契约
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'chart', channel: 'nope' } },
      ]),
    ).toThrow(/不存在的暴露面 component\.nope（契约声明：refresh\/open）/)
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'plain', channel: 'refresh' } },
      ]),
    ).toThrow(/不存在的暴露面 component\.refresh（契约声明：\(空\)）/)
  })

  it('composable 弹窗只有 row-action→open 一条路径；dialog open 只能由 row-action 源触发', () => {
    expect(() =>
      deriveWires([{ from: { node: 'filter', channel: 'query' }, to: { node: 'drawer', channel: 'open' } }]),
    ).toThrow(/组合接线 filter\.query 指向 composable 弹窗 —— 它没有模板 ref，只有 row-action 分派能调用 open\(\)/)
    // component emit 也不是 row-action：发给 composable 的任何通道都拒绝
    expect(() =>
      deriveWires([{ from: { node: 'chart', channel: 'point-click' }, to: { node: 'drawer', channel: 'open' } }]),
    ).toThrow(/指向 composable 弹窗/)
    // row-action → composable.open 是唯一合法路径
    const ok = deriveWires([
      { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'drawer', channel: 'open' } },
    ])
    expect(ok.wires.find((w) => w.from.node === 'orders' && w.when?.rowAction === 'view')).toEqual({
      from: { node: 'orders', channel: 'row-action' },
      when: { rowAction: 'view' },
      to: { node: 'drawer', channel: 'open' },
    })

    // dialog-component 的 open 需要标题与行数据：只有 row-action 源允许
    expect(() =>
      deriveWires([{ from: { node: 'filter', channel: 'query' }, to: { node: 'edit', channel: 'open' } }]),
    ).toThrow(/组合接线 filter\.query 指向 open，但 open 需要标题与行数据 —— 只有 row-action 源携带行/)
    expect(() =>
      deriveWires([{ from: { node: 'chart', channel: 'point-click' }, to: { node: 'edit', channel: 'open' } }]),
    ).toThrow(/指向 open，但 open 需要标题与行数据/)
    // row-action → dialog.open 与 row-action → component.open 都合法；dialog.close 也合法
    const ok2 = deriveWires([
      { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'edit', channel: 'open' } },
      { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'edit' }, to: { node: 'chart', channel: 'open' } },
    ])
    expect(ok2.wires.filter((w) => w.from.node === 'orders' && w.from.channel === 'row-action').map(wireLabel)).toEqual([
      'orders.row-action#view->edit.open',
      'orders.row-action#edit->chart.open',
    ])
    const ok3 = deriveWires([
      { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'edit', channel: 'close' } },
    ])
    expect(ok3.wires.find((w) => w.from.node === 'orders' && w.when?.rowAction === 'view')).toEqual({
      from: { node: 'orders', channel: 'row-action' },
      when: { rowAction: 'view' },
      to: { node: 'edit', channel: 'close' },
    })
  })

  it('to.model 只能用于 row-action → reload，值是单层 $row.<字段>；合法映射原样保留', () => {
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload', model: { id: '$row.id' } } },
      ]),
    ).toThrow(/组合接线 filter\.query 的 to\.model 只能用于 row-action 源/)
    expect(() =>
      deriveWires([
        {
          from: { node: 'orders', channel: 'row-action' },
          when: { rowAction: 'view' },
          to: { node: 'orders', channel: 'refresh', model: { id: '$row.id' } },
        },
      ]),
    ).toThrow(/to\.model 只适用于 reload 通道（实际 refresh）/)
    for (const model of [null, [], 'id', 42]) {
      expect(() =>
        deriveWires([
          { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'items', channel: 'reload', model } },
        ]),
      ).toThrow(/to\.model 必须是对象（\{ 参数名: '\$row\.字段' \}）/)
    }
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'items', channel: 'reload', model: {} } },
      ]),
    ).toThrow(/to\.model 不能为空对象 —— 省略 model 即整行透传/)
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'items', channel: 'reload', model: { '': '$row.id' } } },
      ]),
    ).toThrow(/to\.model 含空参数名/)
    for (const value of ['id', '$row.a.b', '$row.', 1, '$row.1bad', '$row.a-b']) {
      expect(() =>
        deriveWires([
          {
            from: { node: 'orders', channel: 'row-action' },
            when: { rowAction: 'view' },
            to: { node: 'items', channel: 'reload', model: { orderId: value } },
          },
        ]),
      ).toThrow(/to\.model\.orderId=.*非法：值必须是 '\$row\.<字段>'（单层行字段，如 '\$row\.id'）；不支持常量与多级路径/)
    }

    const model = { orderId: '$row.id', tenant: '$row.$tenant', _x: '$row._x', n1: '$row.a1' }
    const r = deriveWires([
      { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { node: 'items', channel: 'reload', model } },
    ])
    expect(r.wires.find((w) => w.from.node === 'orders' && w.when?.rowAction === 'view')).toEqual({
      from: { node: 'orders', channel: 'row-action' },
      when: { rowAction: 'view' },
      to: { node: 'items', channel: 'reload', model },
    })
  })

  it('同一触达点只能一条显式接线；同一行按钮不同 when 可并存', () => {
    expect(() =>
      deriveWires([
        { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload' } },
        { from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'query' } },
      ]),
    ).toThrow(/组合接线 filter\.query 重复声明 —— 同一触达点只能有一条显式接线/)
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { page: 'emit', event: 'a' } },
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { page: 'emit', event: 'b' } },
      ]),
    ).toThrow(/组合接线 orders\.row-action#view 重复声明/)
    const ok = deriveWires([
      { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'view' }, to: { page: 'emit', event: 'a' } },
      { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'edit' }, to: { page: 'emit', event: 'b' } },
    ])
    expect(
      ok.wires
        .filter((w) => w.from.node === 'orders' && w.from.channel === 'row-action')
        .map((w) => w.when?.rowAction),
    ).toEqual(['view', 'edit'])
  })

  it('行按钮分支必须真有触发源：未声明 key / 空清单拒绝；未声明 rowActions 时不校验也不派生', () => {
    expect(() =>
      deriveWires([
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'approve' }, to: { page: 'emit', event: 'approve' } },
      ]),
    ).toThrow(/组合接线 orders\.row-action#approve 指向该表未声明的行按钮 key —— orders 的 rowButtons 只有 \[view\/edit\]，分支永远不会触发/)

    // 空清单：错误里显示 (空)
    expect(() =>
      deriveWires(
        [{ from: { node: 'items', channel: 'row-action' }, when: { rowAction: 'view' }, to: { page: 'emit', event: 'x' } }],
        wireNodes().map((n) => (n.id === 'items' ? { ...n, rowActions: [] } : n)),
      ),
    ).toThrow(/items 的 rowButtons 只有 \[\(空\)\]/)

    // 手写页省略 rowActions：不校验 key、也不派生任何行按钮接线
    const handwritten: CompositionNodeDescriptor[] = [table('orders'), dialog('edit')]
    const r = derive(handwritten, {
      wires: [
        { from: { node: 'orders', channel: 'row-action' }, when: { rowAction: 'anything' }, to: { node: 'edit', channel: 'open' } },
      ],
    })
    expect(r.wires).toContainEqual({
      from: { node: 'orders', channel: 'row-action' },
      when: { rowAction: 'anything' },
      to: { node: 'edit', channel: 'open' },
    })
    expect(r.wires.some((w) => w.from.channel === 'row-action' && 'page' in w.to)).toBe(false)
    expect(r.faces).toEqual({ expose: ['refresh', 'reload', 'open'], emit: [] })
  })
})
