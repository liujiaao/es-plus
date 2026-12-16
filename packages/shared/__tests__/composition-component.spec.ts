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
})
