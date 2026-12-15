/**
 * P1-4a：组合契约 v4 计划层（`normalizeCompositionPlanV4`）—— 节点种类（fragment/component/slot）、
 * `layout` 与 wire `guard` 的归一/校验（发射器与运行时接线在 P1-4b）。
 */
import { describe, it, expect } from 'vitest'
import { validateExpr, ExprEvalError } from '@es-plus/core'
import {
  COMPOSITION_V4_CONTRACT,
  normalizeCompositionPlanV4,
  type CompositionPlanV4,
} from '../src/scene/composition-v4.js'

const field = (prop: string, label: string) => ({ prop, label, formtype: 'Input' })

function fragmentNode(id: string, scene: 'table' | 'form' | 'dialog', extra: Record<string, unknown> = {}) {
  const intent =
    scene === 'table'
      ? { fields: [field('no', '单号')], rowButtons: [{ key: 'approve', name: '审批' }] }
      : scene === 'form'
        ? { fields: [field('no', '单号')], buttons: 'query' }
        : { fields: [field('no', '单号')], mode: 'component' }
  return { id, kind: 'fragment' as const, scene, intent: { ...intent, ...extra } }
}

function basePlan(extra: Partial<CompositionPlanV4> = {}): CompositionPlanV4 {
  return { nodes: [fragmentNode('orders', 'table')], ...extra }
}

describe('P1-4a — 节点种类与旧形状归一', () => {
  it('旧 @3 { id, plan } 节点 → 归一为 kind:"fragment"，并给出显式 warning；默认布局按声明顺序', () => {
    const plan = {
      name: '订单页',
      nodes: [
        { id: 'orders', plan: { scene: 'table', intent: { fields: [field('no', '单号')] } } },
        { id: 'edit', plan: { scene: 'dialog', intent: { fields: [field('no', '单号')], mode: 'component' } } },
      ],
    } as unknown as CompositionPlanV4
    const n = normalizeCompositionPlanV4(plan)
    expect(n.contract).toBe(COMPOSITION_V4_CONTRACT)
    expect(n.fragments.map((f) => `${f.id}:${f.scene}`)).toEqual(['orders:table', 'edit:dialog'])
    expect(n.layoutExplicit).toBe(false)
    expect(n.layout).toEqual({
      type: 'stack',
      regions: [
        { id: 'orders', children: ['orders'] },
        { id: 'edit', children: ['edit'] },
      ],
    })
    expect(n.warnings.join('\n')).toContain('使用 @3 的 { id, plan } 形状')
    expect(n.components).toEqual([])
    expect(n.slots).toEqual([])
  })

  it('v4 三节点：fragment / component（归一 <HostChart>） / slot；manifest 缺省为空数组', () => {
    const n = normalizeCompositionPlanV4({
      name: '仪表盘',
      nodes: [
        fragmentNode('orders', 'table'),
        { id: 'chart', kind: 'component', component: '<HostChart>', importFrom: '@/components/chart', manifest: { exposes: ['refresh'], emits: ['point-click'] } },
        { id: 'toolbar', kind: 'slot', slot: 'toolbar' },
        { id: 'bare', kind: 'component', component: 'BareWidget', importFrom: './BareWidget.vue' },
      ],
      layout: {
        type: 'grid',
        regions: [
          { id: 'top', children: ['toolbar', '@slot'] },
          { id: 'main', children: ['chart', 'orders', 'bare'] },
        ],
      },
    })
    expect(n.components.map((c) => `${c.id}=${c.component}`)).toEqual(['chart=HostChart', 'bare=BareWidget'])
    expect(n.components[0].manifest).toEqual({
      exposes: ['refresh'],
      emits: ['point-click'],
    })
    expect(n.components[1].manifest).toEqual({ exposes: [], emits: [] })
    expect(n.slots).toEqual([{ id: 'toolbar', kind: 'slot', slot: 'toolbar' }])
    expect(n.layout).toEqual({
      type: 'grid',
      regions: [
        { id: 'top', children: ['toolbar', '@slot'] },
        { id: 'main', children: ['chart', 'orders', 'bare'] },
      ],
    })
    expect(n.layoutExplicit).toBe(true)
    expect(n.warnings.some((w) => w.includes('@3'))).toBe(false)
  })

  it('layout：tabs + @slot 占位；未知布局类型 / 空 regions / 重复 region / 非法 region id 报错', () => {
    const ok = normalizeCompositionPlanV4({
      ...basePlan(),
      layout: { type: 'tabs', regions: [{ id: 'main', children: ['orders', '@slot'] }] },
    })
    expect(ok.layout.type).toBe('tabs')
    expect(() => normalizeCompositionPlanV4({ ...basePlan(), layout: { type: 'flex' as never, regions: [{ id: 'main', children: ['orders'] }] } })).toThrow(/layout\.type/)
    expect(() => normalizeCompositionPlanV4({ ...basePlan(), layout: { type: 'stack', regions: [] } })).toThrow(/regions 必须是非空数组/)
    expect(() => normalizeCompositionPlanV4({ ...basePlan(), layout: { type: 'stack', regions: [{ id: 'Main', children: ['orders'] }] } })).toThrow(/region id/)
    expect(() =>
      normalizeCompositionPlanV4({
        ...basePlan({ nodes: [fragmentNode('orders', 'table'), fragmentNode('edit', 'dialog')] }),
        layout: { type: 'stack', regions: [{ id: 'a', children: ['orders'] }, { id: 'a', children: ['edit'] }] },
      }),
    ).toThrow(/region id "a" 重复/)
  })

  it('layout 必须恰好放置每个节点一次；@slot 至多一次；children 只能引用存在节点或 @slot', () => {
    const twoNodes = { nodes: [fragmentNode('orders', 'table'), fragmentNode('edit', 'dialog')] }
    expect(() =>
      normalizeCompositionPlanV4({
        ...twoNodes,
        layout: { type: 'stack', regions: [{ id: 'main', children: ['orders'] }] },
      }),
    ).toThrow(/漏放节点：edit/)
    expect(() =>
      normalizeCompositionPlanV4({
        ...twoNodes,
        layout: { type: 'stack', regions: [{ id: 'main', children: ['orders', 'edit', 'orders'] }] },
      }),
    ).toThrow(/被放置了多次/)
    expect(() =>
      normalizeCompositionPlanV4({
        ...twoNodes,
        layout: { type: 'stack', regions: [{ id: 'main', children: ['orders', 'ghost', 'edit'] }] },
      }),
    ).toThrow(/不存在的节点 "ghost"/)
    expect(() =>
      normalizeCompositionPlanV4({
        ...basePlan(),
        layout: { type: 'stack', regions: [{ id: 'a', children: ['@slot', 'orders'] }, { id: 'b', children: ['@slot'] }] },
      }),
    ).toThrow(/至多出现一次/)
  })

  it('非法节点：crud 片段 / 未知 kind / 非法 component / 非法 importFrom / 重复组件名 / 非法 slot 名 / 未知键', () => {
    expect(() =>
      normalizeCompositionPlanV4({ nodes: [{ id: 'x', kind: 'fragment', scene: 'crud', intent: {} }] } as never),
    ).toThrow(/crud 节点不能参与组合/)
    expect(() => normalizeCompositionPlanV4({ nodes: [{ id: 'x', kind: 'widget' }] } as never)).toThrow(/kind="widget" 非法/)
    expect(() =>
      normalizeCompositionPlanV4({ nodes: [{ id: 'x', kind: 'component', component: 'bad-name', importFrom: '@/x' }] } as never),
    ).toThrow(/PascalCase/)
    for (const bad of ['https://cdn/x.js', 'C:/x.js', '../x.js']) {
      expect(() =>
        normalizeCompositionPlanV4({ nodes: [{ id: 'x', kind: 'component', component: 'HostX', importFrom: bad }] } as never),
      ).toThrow(/importFrom/)
    }
    expect(() =>
      normalizeCompositionPlanV4({
        nodes: [
          { id: 'a', kind: 'component', component: 'HostX', importFrom: '@/x' },
          { id: 'b', kind: 'component', component: 'HostX', importFrom: '@/x' },
        ],
      } as never),
    ).toThrow(/组件名 HostX 与另一个节点重复/)
    expect(() => normalizeCompositionPlanV4({ nodes: [{ id: 's', kind: 'slot', slot: '1bad' }] } as never)).toThrow(/slot 名/)
    expect(() =>
      normalizeCompositionPlanV4({ nodes: [{ id: 'x', kind: 'slot', slot: 'toolbar', extra: 1 }] } as never),
    ).toThrow(/未知键 "extra"/)
    expect(() =>
      normalizeCompositionPlanV4({
        ...basePlan({ nodes: [fragmentNode('orders', 'table'), fragmentNode('edit', 'dialog')] }),
        layout: { type: 'stack', regions: [{ id: 'main', children: ['orders', 'edit'] }] },
      }),
    ).not.toThrow()
  })

  it('fragment target 与页面不一致 / vue2 + composable 弹窗 报错；旧形状 role 同场景唯一', () => {
    expect(() =>
      normalizeCompositionPlanV4({
        target: 'vue3',
        nodes: [fragmentNode('orders', 'table', { target: 'vue2' })],
      }),
    ).toThrow(/target=vue2 与页面 target=vue3 不一致/)
    expect(() =>
      normalizeCompositionPlanV4({
        target: 'vue2',
        nodes: [fragmentNode('edit', 'dialog', { mode: 'composable' })],
      }),
    ).toThrow(/vue2 页面只支持 mode: 'component'/)
    expect(() =>
      normalizeCompositionPlanV4({
        nodes: [
          { id: 't1', kind: 'fragment', scene: 'table', intent: { fields: [] }, role: 'master' },
          { id: 't2', kind: 'fragment', scene: 'table', intent: { fields: [] }, role: 'master' },
        ],
      } as never),
    ).toThrow(/同一作用域内 role 必须唯一/)
  })
})

describe('P1-4a — wire 通道校验（component / slot / fragment）与 guard', () => {
  const nodes = [
    fragmentNode('orders', 'table'),
    { id: 'chart', kind: 'component' as const, component: 'HostChart', importFrom: '@/components/chart', manifest: { exposes: ['refresh'], emits: ['point-click'] } },
    { id: 'toolbar', kind: 'slot' as const, slot: 'toolbar' },
  ]
  const layout = { type: 'stack' as const, regions: [{ id: 'main', children: ['orders', 'chart', 'toolbar'] }] }

  it('合法接线：组件 emit → 表格 reload；表格 row-action → 组件 expose；guard 原样保留；组件 emit → 页面事件', () => {
    const n = normalizeCompositionPlanV4({
      nodes,
      layout,
      wires: [
        {
          from: { node: 'chart', channel: 'point-click' },
          to: { node: 'orders', channel: 'reload' },
          guard: { '==': [{ var: 'action' }, 'point-click'] },
        },
        {
          from: { node: 'orders', channel: 'row-action' },
          to: { node: 'chart', channel: 'refresh' },
          when: { rowAction: 'approve' },
        },
        {
          from: { node: 'chart', channel: 'point-click' },
          to: { page: 'emit', event: 'chart-point-click' },
          guard: { and: [{ '!=': [{ var: 'row.status' }, 'closed'] }, { in: [{ var: 'row.id' }, [1, 2, 3]] }] },
        },
      ],
    })
    expect(n.wires).toHaveLength(3)
    expect(n.wires[0]).toEqual({
      from: { node: 'chart', channel: 'point-click' },
      to: { node: 'orders', channel: 'reload' },
      guard: { '==': [{ var: 'action' }, 'point-click'] },
    })
    expect(n.wires[1].when).toEqual({ rowAction: 'approve' })
    expect(n.wires[2].to).toEqual({ page: 'emit', event: 'chart-point-click' })
    expect(n.wires[2].guard).toEqual({ and: [{ '!=': [{ var: 'row.status' }, 'closed'] }, { in: [{ var: 'row.id' }, [1, 2, 3]] }] })
  })

  it('未知通道 / slot 端点 / 未声明 manifest / 死分支 rowAction / 未知节点 报错', () => {
    expect(() =>
      normalizeCompositionPlanV4({
        nodes,
        layout,
        wires: [{ from: { node: 'chart', channel: 'nope' }, to: { node: 'orders', channel: 'reload' } }],
      } as never),
    ).toThrow(/manifest\.emits 未声明通道 "nope"/)
    expect(() =>
      normalizeCompositionPlanV4({
        nodes,
        layout,
        wires: [{ from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'reload' } }],
      } as never),
    ).toThrow(/manifest\.exposes 未声明方法 "reload"/)
    expect(() =>
      normalizeCompositionPlanV4({
        nodes,
        layout,
        wires: [{ from: { node: 'toolbar', channel: 'change' }, to: { page: 'emit', event: 'x' } }],
      } as never),
    ).toThrow(/slot 节点 "toolbar" 没有任何通道/)
    expect(() =>
      normalizeCompositionPlanV4({
        nodes,
        layout,
        wires: [{ from: { node: 'orders', channel: 'row-action' }, to: { page: 'emit', event: 'x' }, when: { rowAction: 'ghost' } }],
      } as never),
    ).toThrow(/死分支/)
    expect(() =>
      normalizeCompositionPlanV4({
        nodes,
        layout,
        wires: [{ from: { node: 'orders', channel: 'row-action' }, to: { node: 'ghost', channel: 'refresh' } }],
      } as never),
    ).toThrow(/不存在的节点 "ghost"/)
    expect(() =>
      normalizeCompositionPlanV4({
        nodes,
        layout,
        wires: [{ from: { node: 'orders', channel: 'row-action' }, to: { page: 'emit', event: 'x' }, when: { rowAction: 'approve' }, extra: 1 }],
      } as never),
    ).toThrow(/未知键 "extra"/)
  })

  it('guard：未知算子 / 错 arity / 函数 / 非对象 报错；合法 guard 通过（与 isHidden 同一套 EXPR_OPS）', () => {
    const wire = (guard: unknown) => ({
      nodes,
      layout,
      wires: [{ from: { node: 'chart', channel: 'point-click' }, to: { page: 'emit', event: 'x' }, guard }],
    })
    for (const bad of [
      { unknownOp: [1, 2] },
      { '==': [1] },
      { var: '' },
      { and: 'x' },
      { not: [] },
    ]) {
      expect(() => normalizeCompositionPlanV4(wire(bad) as never)).toThrow(/guard 非法/)
    }
    expect(() => normalizeCompositionPlanV4(wire(() => true) as never)).toThrow(/guard 非法/)
    expect(() => normalizeCompositionPlanV4(wire({ and: [{ '==': [{ var: 'row.id' }, 1] }, { truthy: [{ var: 'row.ok' }] }] }) as never)).not.toThrow()
    // 非 JSON 值（函数）在数组里也拒绝
    expect(() => validateExpr({ and: [() => true] })).toThrow(ExprEvalError)
    expect(() => validateExpr({ '==': [{ var: 'row.id' }, 1] })).not.toThrow()
  })

  it('to.model 路径校验；无 guard 的旧 wire 仍接受', () => {
    expect(() =>
      normalizeCompositionPlanV4({
        nodes,
        layout,
        wires: [{ from: { node: 'orders', channel: 'row-action' }, to: { node: 'orders', channel: 'reload', model: { id: 'row.id' } } }],
      } as never),
    ).toThrow(/\$row\.<字段>/)
    const ok = normalizeCompositionPlanV4({
      nodes: [fragmentNode('orders', 'table'), fragmentNode('detail', 'table')],
      layout: { type: 'stack', regions: [{ id: 'main', children: ['orders', 'detail'] }] },
      wires: [
        {
          from: { node: 'orders', channel: 'row-action' },
          to: { node: 'detail', channel: 'reload', model: { id: '$row.id' } },
          when: { rowAction: 'approve' },
        },
      ],
    })
    expect(ok.wires[0]).toEqual({
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'detail', channel: 'reload', model: { id: '$row.id' } },
      when: { rowAction: 'approve' },
    })
    expect('guard' in ok.wires[0]).toBe(false)
  })
})
