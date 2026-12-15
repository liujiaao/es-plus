/**
 * P0-3 验收：`useComposition` 与 `planComposition` 的**同一性**。
 *
 * 生成器与运行时是同一套接线规则的两个入口：
 *   1. 节点表 + 行为档位相同 ⇒ 派生 wires / faces 逐字相同（三节点 / ui-only / 多表 / 显式覆盖）；
 *   2. 非法接线在两边抛出的错误文案逐字相同（未知通道 / 非 invokable / 未声明行按钮 key /
 *      未知节点 / to.model 规则）—— 因为两边共用 `@es-plus/core` 的 `deriveCompositionWiring`。
 */
import { describe, it, expect, vi } from 'vitest'
import { useComposition } from '@es-plus/core'
import { planComposition, type CompositionPlan, type CompositionNode } from '../src/scene/composition.js'

const FIELDS = [{ prop: 'name', label: '姓名' }]

function table(id = 'users', extra: Record<string, unknown> = {}): CompositionNode {
  return {
    id,
    plan: {
      scene: 'table',
      intent: {
        fields: FIELDS,
        rowButtons: [{ key: 'edit', name: '编辑' }, { key: 'remove', name: '删除' }],
        ...extra,
      },
    },
  } as CompositionNode
}
function form(id = 'filter', extra: Record<string, unknown> = {}): CompositionNode {
  return {
    id,
    plan: { scene: 'form', intent: { fields: FIELDS, context: 'query', buttons: 'query', ...extra } },
  } as CompositionNode
}
function dialog(id = 'edit', extra: Record<string, unknown> = {}): CompositionNode {
  return {
    id,
    plan: { scene: 'dialog', intent: { fields: FIELDS, mode: 'component', ...extra } },
  } as CompositionNode
}
function plan(nodes: CompositionNode[], extra: Partial<CompositionPlan> = {}): CompositionPlan {
  return { nodes, ...extra } as CompositionPlan
}

/** 从 plan 的节点意图里投影出运行时节点描述（与生成器/`planComposition` 同一来源）。 */
function runtimeNodes(plan: CompositionPlan): Record<string, any> {
  const out: Record<string, any> = {}
  for (const node of plan.nodes) {
    const scene = node.plan.scene
    const intent = node.plan.intent as {
      rowButtons?: { key?: string; name?: string }[]
      mode?: string
      defaultTitle?: string
    }
    const artifact =
      scene === 'dialog' ? (intent.mode === 'component' ? 'dialog-component' : 'dialog-composable') : scene
    if (artifact === 'dialog-composable') {
      out[node.id] = { artifact, open: vi.fn(), title: intent.defaultTitle ?? node.id, role: node.role }
      continue
    }
    const handle =
      artifact === 'table'
        ? { refresh: vi.fn(), reload: vi.fn() }
        : artifact === 'form'
          ? { validate: vi.fn(), resetFields: vi.fn() }
          : { open: vi.fn(), close: vi.fn() }
    out[node.id] = {
      artifact,
      ref: handle,
      role: node.role,
      ...(artifact === 'table'
        ? { rowActions: (intent.rowButtons ?? []).map((b) => String(b.key ?? b.name)) }
        : {}),
      ...(scene === 'dialog' ? { title: intent.defaultTitle ?? node.id } : {}),
    }
  }
  return out
}

function runtimeWiring(plan: CompositionPlan, wires?: unknown) {
  const analysis = planComposition(plan)
  const page = useComposition({
    nodes: runtimeNodes(plan),
    behavior: plan.behavior,
    // 未显式传 wires 时沿用 plan 的显式接线（生成页同样把 plan.wires 交给运行时）
    ...(wires !== undefined ? { wires: wires as never } : plan.wires ? { wires: plan.wires as never } : {}),
    emit: vi.fn(),
  })
  return { analysis, page }
}

describe('useComposition ↔ planComposition 同一性', () => {
  const cases: Array<[string, CompositionPlan]> = [
    ['三节点 data-wiring（四类派生接线）', plan([table(), form(), dialog()])],
    ['ui-only（数据通道升级为页面事件）', plan([table(), form(), dialog()], { behavior: 'ui-only' })],
    [
      '多表 + master + 显式 to.model',
      plan(
        [table('orders', { rowButtons: [{ key: 'view', name: '查看' }] }), table('order-items'), form()],
        {
          wires: [
            {
              from: { node: 'orders', channel: 'row-action' },
              when: { rowAction: 'view' },
              to: { node: 'order-items', channel: 'reload', model: { orderId: '$row.id' } },
            },
          ],
        },
      ),
    ],
    [
      '显式覆盖派生（edit 行按钮 → 页面事件 custom）',
      plan([table(), form(), dialog()], {
        wires: [
          {
            from: { node: 'users', channel: 'row-action' },
            when: { rowAction: 'edit' },
            to: { page: 'emit', event: 'custom' },
          },
        ],
      }),
    ],
    ['composable 弹窗（row-action → open）', plan([table(), dialog('edit', { mode: 'composable' })])],
    ['无表格（查询/成功全升级为页面事件）', plan([form(), dialog()])],
  ]

  for (const [name, p] of cases) {
    it(`${name}：派生 wires 与 faces 逐字相同`, () => {
      const { analysis, page } = runtimeWiring(p)
      expect(page.wires).toEqual(analysis.wires)
      expect(page.faces).toEqual(analysis.faces)
      expect(page.defaultTableId).toBe(
        analysis.nodes.find((n) => n.id === p.nodes.find((x) => x.role === 'master')?.id)?.id ??
          (analysis.nodes.filter((n) => n.scene === 'table').length === 1
            ? analysis.nodes.find((n) => n.scene === 'table')!.id
            : undefined),
      )
    })
  }
})

describe('useComposition ↔ planComposition 错误文案逐字一致', () => {
  const badWires: Array<[string, unknown]> = [
    ['未知 from 通道', [{ from: { node: 'filter', channel: 'nope' }, to: { node: 'users', channel: 'reload' } }]],
    ['目标不是 expose 通道', [{ from: { node: 'filter', channel: 'query' }, to: { node: 'users', channel: 'validate' } }]],
    ['目标是数据不是方法（form.model）', [{ from: { node: 'users', channel: 'row-action' }, when: { rowAction: 'edit' }, to: { node: 'filter', channel: 'model' } }]],
    ['未知目标节点', [{ from: { node: 'filter', channel: 'query' }, to: { node: 'ghost', channel: 'reload' } }]],
    ['未知来源节点', [{ from: { node: 'ghost', channel: 'query' }, to: { node: 'users', channel: 'reload' } }]],
    ['行按钮 key 未声明', [{ from: { node: 'users', channel: 'row-action' }, when: { rowAction: 'approve' }, to: { page: 'emit', event: 'approve' } }]],
    ['row-action 缺 when', [{ from: { node: 'users', channel: 'row-action' }, to: { page: 'emit', event: 'x' } }]],
    ['to.model 值非法', [{ from: { node: 'users', channel: 'row-action' }, when: { rowAction: 'edit' }, to: { node: 'users', channel: 'reload', model: { id: 'id' } } }]],
    ['重复接线', [
      { from: { node: 'filter', channel: 'query' }, to: { node: 'users', channel: 'reload' } },
      { from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'query' } },
    ]],
    ['未知键', [{ from: { node: 'filter', channel: 'query' }, to: { node: 'users', channel: 'reload' }, extra: 1 }]],
    ['composable 弹窗非 row-action 指向', [{ from: { node: 'filter', channel: 'query' }, to: { node: 'edit', channel: 'open' } }]],
  ]

  for (const [name, wires] of badWires) {
    it(name, () => {
      const base = plan([table(), form(), dialog('edit', { mode: 'composable' })])
      let planErr: Error | undefined
      try {
        planComposition({ ...base, wires } as CompositionPlan)
      } catch (e) {
        planErr = e as Error
      }
      expect(planErr, `planComposition 应当抛错（${name}）`).toBeInstanceOf(Error)

      let runtimeErr: Error | undefined
      try {
        useComposition({
          nodes: runtimeNodes(base),
          wires: wires as never,
          emit: vi.fn(),
        })
      } catch (e) {
        runtimeErr = e as Error
      }
      expect(runtimeErr, `useComposition 应当抛错（${name}）`).toBeInstanceOf(Error)
      expect(runtimeErr!.message).toBe(planErr!.message)
    })
  }
})
