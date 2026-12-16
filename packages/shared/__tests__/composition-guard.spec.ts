/**
 * P1-4b-1：wire `guard`（JSONLogic 子集）—— 计划校验/生成物/运行时门控（vue3 / antdv；vue2 显式拒绝）。
 */
import { describe, it, expect } from 'vitest'
import { useComposition } from '@es-plus/core'
import { emitComposition, planComposition } from '../src/scene/composition.js'
import type { CompositionPlan } from '../src/scene/composition.js'

const field = (prop: string, label: string) => ({ prop, label, formtype: 'Input' })

function guardPlan(target: 'vue3' | 'vue2' = 'vue3'): CompositionPlan {
  return {
    name: 'Guarded',
    target,
    nodes: [
      {
        id: 'filter',
        plan: { scene: 'form', intent: { fields: [field('status', '状态')], buttons: 'query', target } },
      },
      {
        id: 'orders',
        plan: { scene: 'table', intent: { fields: [field('no', '单号')], target } },
      },
    ],
    wires: [
      {
        from: { node: 'filter', channel: 'query' },
        to: { node: 'orders', channel: 'reload' },
        guard: { '==': [{ var: 'payload.status' }, 'open'] },
      },
    ],
  } as CompositionPlan
}

describe('P1-4b-1 — guard：计划校验与生成物', () => {
  it('planComposition：合法 guard 保留在 wires 里；非法 guard 被拒绝（未知算子 / 错 arity）', () => {
    const analysis = planComposition(guardPlan())
    const guarded = analysis.wires.find((w) => w.guard !== undefined)
    expect(guarded?.guard).toEqual({ '==': [{ var: 'payload.status' }, 'open'] })

    expect(() =>
      planComposition({
        ...guardPlan(),
        wires: [
          {
            from: { node: 'filter', channel: 'query' },
            to: { node: 'orders', channel: 'reload' },
            guard: { bogus: [1, 2] },
          },
        ],
      } as unknown as CompositionPlan),
    ).toThrow(/guard 非法/)
    expect(() =>
      planComposition({
        ...guardPlan(),
        wires: [
          {
            from: { node: 'filter', channel: 'query' },
            to: { node: 'orders', channel: 'reload' },
            guard: { '==': [1] },
          },
        ],
      } as unknown as CompositionPlan),
    ).toThrow(/guard 非法/)
  })

  it('emitComposition(vue3)：页面 wires JSON 与信封都带 guard（运行时页由 useComposition 门控）', () => {
    const res = emitComposition(guardPlan('vue3'))
    expect(res.isError).toBeFalsy()
    const page = res.files!.find((f) => f.path === 'Page.vue')!
    expect(page.code).toContain('"guard"')
    expect(page.code).toContain('"payload.status"')
    expect(res.envelope!.wires[0].guard).toEqual({ '==': [{ var: 'payload.status' }, 'open'] })
    // guard 计入组合指纹：加/改 guard 必变
    const noGuard = emitComposition({
      ...guardPlan('vue3'),
      wires: [{ from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload' } }],
    } as CompositionPlan)
    expect(noGuard.isError).toBeFalsy()
    expect(noGuard.envelope!.fingerprint).not.toBe(res.envelope!.fingerprint)
  })

  it('vue2 + guard：显式报错（内联页面暂未接线，避免静默失效）', () => {
    const emitted = emitComposition(guardPlan('vue2'))
    expect(emitted.isError).toBe(true)
    expect(emitted.text).toMatch(/只支持 vue3 \/ antdv|vue2/)
    expect(() => planComposition(guardPlan('vue2'))).toThrow(/只支持 vue3 \/ antdv|vue2/)
  })
})

describe('P1-4b-1 — guard：useComposition 运行时门控', () => {
  it('row-action：guard 不满足不调目标；满足才调，上下文含 row / action / node', () => {
    const calls: unknown[] = []
    const detailRef = { __v_isRef: true, value: { refresh: () => calls.push('refresh'), reload: (m: unknown) => calls.push(['reload', m]) } }
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: { value: { refresh: () => calls.push('orders-refresh') } }, rowActions: ['approve'] },
        detail: { artifact: 'table', ref: detailRef },
      },
      wires: [
        {
          from: { node: 'orders', channel: 'row-action' },
          to: { node: 'detail', channel: 'reload' },
          when: { rowAction: 'approve' },
          guard: { '==': [{ var: 'row.status' }, 'open'] },
        },
      ],
    })
    page.rowActionHandlers.orders({ key: 'approve', row: { id: 1, status: 'closed' } })
    expect(calls).toEqual([])
    page.rowActionHandlers.orders({ key: 'approve', row: { id: 2, status: 'open' } })
    expect(calls).toEqual([['reload', { id: 2, status: 'open' }]])
  })

  it('form：query/submit 的 guard 用 payload（模型）+ action/node 判定', () => {
    const calls: unknown[] = []
    const ordersRef = { __v_isRef: true, value: { refresh: () => calls.push('refresh') } }
    const page = useComposition({
      nodes: {
        filter: { artifact: 'form', ref: { value: { validate: async () => true, resetFields: () => {} } } },
        orders: { artifact: 'table', ref: ordersRef },
      },
      wires: [
        {
          from: { node: 'filter', channel: 'submit' },
          to: { node: 'orders', channel: 'refresh' },
          guard: { '==': [{ var: 'payload.status' }, 'ok'] },
        },
      ],
    })
    page.onSubmit!({ status: 'bad' } as Record<string, unknown>)
    expect(calls).toEqual([])
    page.onSubmit!({ status: 'ok' } as Record<string, unknown>)
    expect(calls).toEqual(['refresh'])
  })

  it('dialog onSuccess：guard 不满足不执行默认替换；满足才执行（hostCallback 仍运行）', () => {
    const calls: unknown[] = []
    let captured: ((data?: unknown) => void) | undefined
    const ordersRef = { __v_isRef: true, value: { refresh: () => calls.push('orders-refresh') } }
    const page = useComposition({
      nodes: {
        orders: { artifact: 'table', ref: ordersRef, rowActions: ['edit'] },
        edit: {
          artifact: 'dialog-component',
          ref: {
            __v_isRef: true,
            value: {
              open: (_title: string, _row: unknown, onSuccess?: (d?: unknown) => void) => {
                captured = onSuccess
              },
              close: () => {},
            },
          },
        },
      },
      wires: [
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'edit', channel: 'open' }, when: { rowAction: 'edit' } },
        {
          from: { node: 'edit', channel: 'onSuccess' },
          to: { node: 'orders', channel: 'refresh' },
          guard: { '==': [{ var: 'row.ok' }, true] },
        },
      ],
    })
    page.rowActionHandlers.orders({ key: 'edit', row: { id: 1 } })
    expect(typeof captured).toBe('function')
    captured!({ ok: false })
    expect(calls).toEqual([])
    captured!({ ok: true })
    expect(calls).toEqual(['orders-refresh'])
  })
})
