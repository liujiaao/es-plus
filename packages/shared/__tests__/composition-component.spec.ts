/**
 * P1-4b-2a：运行时侧 component 节点（不透明组件）—— manifest 通道校验、未接线 emit 自动升级为页面事件、
 * `useComposition` 的 `componentHandlers` 与 guard 门控（页面发射器在 P1-4b-2b）。
 */
import { describe, it, expect } from 'vitest'
import {
  deriveCompositionWiring,
  useComposition,
  validateCompositionDescriptors,
  type CompositionNodeDescriptor,
} from '@es-plus/core'
import { normalizeCompositionPlanV4, type CompositionPlanV4 } from '../src/scene/composition-v4.js'

const orders: CompositionNodeDescriptor = { id: 'orders', artifact: 'table', rowActions: ['view'] }
const chart: CompositionNodeDescriptor = {
  id: 'chart',
  artifact: 'component',
  manifest: { exposes: ['refresh'], emits: ['point-click', 'drill'] },
}
const bare: CompositionNodeDescriptor = {
  id: 'bare',
  artifact: 'component',
  manifest: { emits: ['ready'] },
}

describe('P1-4b-2a — 描述符与派生（component）', () => {
  it('component 通道来自 manifest；未知 emit / 未知 expose 被拒绝；manifest 形状校验', () => {
    expect(() =>
      deriveCompositionWiring({
        nodes: [orders, chart],
        wires: [{ from: { node: 'chart', channel: 'ghost' }, to: { page: 'emit', event: 'x' } }],
      }),
    ).toThrow(/不存在的通道 component\.ghost/)
    expect(() =>
      deriveCompositionWiring({
        nodes: [orders, chart],
        wires: [{ from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'nope' }, when: { rowAction: 'view' } }],
      }),
    ).toThrow(/不存在的暴露面 component\.nope/)
    expect(() =>
      validateCompositionDescriptors([{ id: 'x', artifact: 'component', manifest: { bogus: [] } as never }]),
    ).toThrow(/manifest 含未知键/)
    expect(() =>
      validateCompositionDescriptors([{ id: 'x', artifact: 'component', manifest: { emits: ['a', 'a'] } }]),
    ).toThrow(/重复通道 "a"/)
    expect(() =>
      validateCompositionDescriptors([{ id: 'x', artifact: 'component', manifest: { emits: ['bad name'] } }]),
    ).toThrow(/非法通道名/)
  })

  it('显式接线保留；未显式接线的 emit 自动升级为页面事件 <node>:<emit>；faces.emit 投影', () => {
    const r = deriveCompositionWiring({
      nodes: [orders, chart, bare],
      wires: [
        { from: { node: 'chart', channel: 'point-click' }, to: { node: 'orders', channel: 'reload' } },
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'refresh' }, when: { rowAction: 'view' } },
        { from: { node: 'chart', channel: 'drill' }, to: { page: 'emit', event: 'chart-drill' } },
      ],
    })
    expect(r.wires.some((w) => w.from.node === 'chart' && w.from.channel === 'point-click' && 'node' in w.to)).toBe(true)
    expect(r.wires.some((w) => w.from.node === 'chart' && w.from.channel === 'drill' && 'page' in w.to && w.to.event === 'chart-drill')).toBe(true)
    const auto = r.wires.find((w) => w.from.node === 'bare' && w.from.channel === 'ready')
    expect(auto && 'page' in auto.to ? auto.to.event : undefined).toBe('bare:ready')
    // 显式接线的 chart.point-click 不再自动升级；chart.drill 已显式
    expect(r.wires.some((w) => w.from.node === 'chart' && w.from.channel === 'point-click' && 'page' in w.to)).toBe(false)
    expect(r.wires.some((w) => w.from.node === 'chart' && w.from.channel === 'drill' && 'page' in w.to && w.to.event === 'chart:drill')).toBe(false)
    expect(r.faces.emit).toEqual(expect.arrayContaining(['chart-drill', 'bare:ready']))
  })
})

describe('P1-4b-2a — useComposition componentHandlers 与 guard', () => {
  function setup() {
    const calls: unknown[] = []
    const events: unknown[] = []
    const tableRef = { __v_isRef: true, value: { reload: (m: unknown) => calls.push(['reload', m]), refresh: () => calls.push('refresh') } }
    const chartRef = { __v_isRef: true, value: { refresh: () => calls.push('chart-refresh') } }
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: tableRef, rowActions: ['view'] },
        chart: {
          artifact: 'component',
          ref: chartRef,
          manifest: { exposes: ['refresh'], emits: ['point-click', 'drill'] },
        },
        bare: { artifact: 'component', ref: { __v_isRef: true, value: {} }, manifest: { emits: ['ready'] } },
      },
      wires: [
        {
          from: { node: 'chart', channel: 'point-click' },
          to: { node: 'orders', channel: 'reload' },
          guard: { '==': [{ var: 'payload.kind' }, 'row'] },
        },
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'refresh' }, when: { rowAction: 'view' } },
        { from: { node: 'chart', channel: 'drill' }, to: { page: 'emit', event: 'chart-drill' } },
      ],
      emit: (event: string, ...args: unknown[]) => events.push([event, ...args]),
    })
    return { page, calls, events }
  }

  it('component emit → 目标片段方法（payload 透传）且受 guard 门控', () => {
    const { page, calls } = setup()
    expect(typeof page.componentHandlers.chart['point-click']).toBe('function')
    page.componentHandlers.chart['point-click']({ kind: 'other' })
    expect(calls).toEqual([])
    page.componentHandlers.chart['point-click']({ kind: 'row', id: 7 })
    expect(calls).toEqual([['reload', { kind: 'row', id: 7 }]])
  })

  it('fragment → component expose（row-action → chart.refresh）与 component → page emit（{id,data}）', () => {
    const { page, calls, events } = setup()
    page.rowActionHandlers.orders({ key: 'view', row: { id: 1 } })
    expect(calls).toEqual(['chart-refresh'])
    page.componentHandlers.chart.drill({ id: 9 })
    expect(events).toEqual([['chart-drill', { id: 'chart', data: { id: 9 } }]])
    // 未显式接线的 emit 自动升级为 "<node>:<emit>" 页面事件
    page.componentHandlers.bare.ready({ ok: true })
    expect(events).toEqual([
      ['chart-drill', { id: 'chart', data: { id: 9 } }],
      ['bare:ready', { id: 'bare', data: { ok: true } }],
    ])
    expect(page.faces.emit).toEqual(expect.arrayContaining(['chart-drill', 'bare:ready']))
    expect(page.faces.expose).toEqual(expect.arrayContaining(['refresh', 'reload']))
  })

  it('多组件各自注册 handler：guard 不满足不调用；component emit → dialog.close 透传 payload；显式接线不自动升级', () => {
    const events: unknown[] = []
    const reload = vi.fn()
    const close = vi.fn()
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: { __v_isRef: true, value: { refresh: vi.fn(), reload } }, rowActions: ['view'] },
        chart: {
          artifact: 'component',
          ref: { __v_isRef: true, value: { refresh: vi.fn() } },
          manifest: { exposes: ['refresh'], emits: ['point-click', 'drill'] },
        },
        gauge: { artifact: 'component', ref: { __v_isRef: true, value: {} }, manifest: { emits: ['ready'] } },
        edit: { artifact: 'dialog-component', ref: { __v_isRef: true, value: { open: vi.fn(), close } }, title: '编辑' },
      },
      wires: [
        {
          from: { node: 'chart', channel: 'point-click' },
          to: { node: 'orders', channel: 'reload' },
          guard: { '==': [{ var: 'payload.kind' }, 'row'] },
        },
        { from: { node: 'chart', channel: 'drill' }, to: { node: 'edit', channel: 'close' } },
        { from: { node: 'gauge', channel: 'ready' }, to: { page: 'emit', event: 'gauge-ready' } },
      ],
      emit: (event: string, ...args: unknown[]) => events.push([event, ...args]),
    })

    expect(Object.keys(page.componentHandlers).sort()).toEqual(['chart', 'gauge'])
    // guard 不满足：不调用目标
    page.componentHandlers.chart['point-click']({ kind: 'other' })
    expect(reload).not.toHaveBeenCalled()
    // guard 满足：调用目标并透传 payload
    page.componentHandlers.chart['point-click']({ kind: 'row', id: 1 })
    expect(reload).toHaveBeenCalledWith({ kind: 'row', id: 1 })
    // component emit → dialog.close：走 callNode，payload 作为参数；不再自动升级为页面事件
    page.componentHandlers.chart.drill({ reason: 'esc' })
    expect(close).toHaveBeenCalledWith({ reason: 'esc' })
    // 另一组件的显式页面事件：{ id, data }
    page.componentHandlers.gauge.ready({ ok: true })
    expect(events).toEqual([['gauge-ready', { id: 'gauge', data: { ok: true } }]])
  })
})

describe('P1-2 — component / slot / grid / stack 边界（v4 计划层）', () => {
  const fields = [{ prop: 'no', label: '单号' }]
  const tableFragment = (id = 'orders') => ({ id, kind: 'fragment' as const, scene: 'table' as const, intent: { fields } })
  const componentWith = (manifest: unknown) => ({
    id: 'chart',
    kind: 'component',
    component: 'HostChart',
    importFrom: '@/components/HostChart',
    manifest,
  })
  const planWith = (manifest: unknown) =>
    normalizeCompositionPlanV4({ nodes: [componentWith(manifest)] } as never)
  const normalize = (plan: unknown) => normalizeCompositionPlanV4(plan as CompositionPlanV4)

  it('v4 component manifest 边界：非对象 / 未知键 / 非数组 / 非法通道名 / 重复通道都拒绝，合法名归一', () => {
    expect(() => planWith(null)).toThrow(/组合节点 "chart" 的 manifest 必须是 \{ exposes\?, emits\? \} 对象/)
    expect(() => planWith([])).toThrow(/组合节点 "chart" 的 manifest 必须是 \{ exposes\?, emits\? \} 对象/)
    expect(() => planWith({ bogus: [] })).toThrow(/组合节点 "chart" 的 manifest 含未知键 "bogus" —— 只接受 exposes \/ emits/)
    expect(() => planWith({ exposes: 'refresh' })).toThrow(/组合节点 "chart" 的 manifest\.exposes 必须是字符串数组/)
    expect(() => planWith({ emits: ['bad name'] })).toThrow(/manifest\.emits 含非法通道名 "bad name"/)
    expect(() => planWith({ emits: ['a', 'a'] })).toThrow(/manifest\.emits 含重复通道 "a"/)

    const ok = normalize({ nodes: [componentWith({ exposes: ['refresh', '$reset', '_sync'], emits: ['point-click', 'row-open'] })] })
    expect(ok.components[0].manifest).toEqual({
      exposes: ['refresh', '$reset', '_sync'],
      emits: ['point-click', 'row-open'],
    })
  })

  it('slot 节点没有任何通道：可作为 layout 的节点，但不能作为 wire 的 from / to', () => {
    const nodes = [
      { id: 'chart', kind: 'component' as const, component: 'HostChart', importFrom: '@/components/HostChart', manifest: { emits: ['point-click'] } },
      { id: 'toolbar', kind: 'slot' as const, slot: 'toolbar' },
    ]
    const layout = { type: 'grid' as const, regions: [{ id: 'top', children: ['chart'] }, { id: 'side', children: ['toolbar'] }] }
    // 合法：slot 只是布局里的宿主插槽，不参与接线
    const ok = normalize({ nodes, layout })
    expect(ok.slots).toEqual([{ id: 'toolbar', kind: 'slot', slot: 'toolbar' }])
    expect(ok.layout).toEqual(layout)
    // 非法：component emit 指向 slot（slot 没有可调用通道）
    expect(() =>
      normalize({
        nodes,
        layout,
        wires: [{ from: { node: 'chart', channel: 'point-click' }, to: { node: 'toolbar', channel: 'change' } }],
      }),
    ).toThrow(/slot 节点 "toolbar" 没有任何通道，不能作为 to/)
    // 非法：slot 也不能作为 from
    expect(() =>
      normalize({
        nodes,
        layout,
        wires: [{ from: { node: 'toolbar', channel: 'change' }, to: { page: 'emit', event: 'x' } }],
      }),
    ).toThrow(/slot 节点 "toolbar" 没有任何通道，不能作为 from/)
  })

  it('grid + @slot + 多 slot 节点：layout 原样保留，slots 投影与声明顺序一致；显式 stack 可把多节点放同一 region', () => {
    const dashboard = normalize({
      nodes: [
        { id: 'toolbar', kind: 'slot', slot: 'toolbar' },
        { id: 'footer', kind: 'slot', slot: 'default' },
        { id: 'chart', kind: 'component', component: '<HostChart>', importFrom: '@/components/HostChart', manifest: { exposes: ['refresh'], emits: ['point-click'] } },
      ],
      layout: {
        type: 'grid',
        regions: [
          { id: 'top', children: ['toolbar'] },
          { id: 'main', children: ['chart', '@slot'] },
          { id: 'bottom', children: ['footer'] },
        ],
      },
    })
    expect(dashboard.layout.type).toBe('grid')
    expect(dashboard.layoutExplicit).toBe(true)
    expect(dashboard.slots.map((s) => `${s.id}:${s.slot}`)).toEqual(['toolbar:toolbar', 'footer:default'])
    // 组件名 <HostChart> 归一为 HostChart；manifest 缺省字段补空数组
    expect(dashboard.components[0]).toMatchObject({ id: 'chart', component: 'HostChart', manifest: { exposes: ['refresh'], emits: ['point-click'] } })

    const stacked = normalize({
      nodes: [tableFragment('orders'), { id: 'toolbar', kind: 'slot', slot: 'toolbar' }],
      layout: { type: 'stack', regions: [{ id: 'main', children: ['orders', 'toolbar'] }] },
    })
    expect(stacked.layout).toEqual({ type: 'stack', regions: [{ id: 'main', children: ['orders', 'toolbar'] }] })
    expect(stacked.layoutExplicit).toBe(true)
  })

  it('grid / stack 布局边界：非对象 layout、未知键、非对象 region、空 / 非数组 children 都报明确错误', () => {
    const base = () => ({ nodes: [tableFragment('orders')] })
    for (const layout of [null, 'grid']) {
      expect(() => normalize({ ...base(), layout })).toThrow(/组合 layout 必须是 \{ type, regions \} 对象/)
    }
    expect(() =>
      normalize({ ...base(), layout: { type: 'grid', regions: [{ id: 'main', children: ['orders'] }], extra: 1 } }),
    ).toThrow(/组合 layout 含未知键 "extra" —— 只接受 type \/ regions/)
    expect(() => normalize({ ...base(), layout: { type: 'grid', regions: [null] } })).toThrow(
      /组合 layout\.regions\[0\] 必须是 \{ id, children \} 对象/,
    )
    expect(() =>
      normalize({ ...base(), layout: { type: 'grid', regions: [{ id: 'main', children: ['orders'], extra: 1 }] } }),
    ).toThrow(/组合 layout\.regions\[0\] 含未知键 "extra" —— 只接受 id \/ children/)
    for (const children of [[], 'orders']) {
      expect(() =>
        normalize({ ...base(), layout: { type: 'grid', regions: [{ id: 'main', children }] } }),
      ).toThrow(/组合 layout region "main" 的 children 必须是非空数组（节点 id 或 "@slot"）/)
    }
  })
})
