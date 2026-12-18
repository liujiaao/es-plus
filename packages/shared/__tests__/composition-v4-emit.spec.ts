/**
 * P1-4b-2b：组合 @4 发射器（vue3 / antdv）—— component / slot / layout / guard。
 * 1) 页面能编译（@vue/compiler-sfc parse + compileScript + compileTemplate）；
 * 2) 模板/脚本真的含组件 import、ref、componentHandlers 绑定、slot、layout、guard；
 * 3) 信封/指纹/来源自洽；vue2 显式拒绝；片段字节与单独发射一致；
 * 4) 用声明的 wires 跑一遍运行时（useComposition）验证 component emit → 片段方法 / 页面事件。
 */
import { describe, it, expect } from 'vitest'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'
import { useComposition } from '@es-plus/core'
import {
  emitComposition,
  emitCompositionV4,
  emitSceneArtifact,
  readCompositionSource,
  type CompositionPlanV4,
} from '../src/index.js'

const field = (prop: string, label: string) => ({ prop, label, formtype: 'Input' })

function v4Plan(extra: Partial<CompositionPlanV4> = {}): CompositionPlanV4 {
  return {
    name: 'OpsDashboard',
    target: 'vue3',
    nodes: [
      { id: 'filter', kind: 'fragment', scene: 'form', intent: { fields: [field('status', '状态')], buttons: 'query' } },
      { id: 'orders', kind: 'fragment', scene: 'table', intent: { fields: [field('no', '单号'), field('status', '状态')], rowButtons: [{ key: 'view', name: '查看' }, { key: 'chart', name: '刷新图表' }] } },
      { id: 'edit', kind: 'fragment', scene: 'dialog', intent: { fields: [field('no', '单号')], mode: 'component' } },
      {
        id: 'chart',
        kind: 'component',
        component: '<HostChart>',
        importFrom: '@/components/HostChart',
        manifest: { exposes: ['refresh'], emits: ['point-click', 'drill'] },
      },
      { id: 'toolbar', kind: 'slot', slot: 'toolbar' },
    ],
    layout: {
      type: 'grid',
      regions: [
        { id: 'top', children: ['toolbar', 'filter', '@slot'] },
        { id: 'main', children: ['chart', 'orders', 'edit'] },
      ],
    },
    wires: [
      {
        from: { node: 'chart', channel: 'point-click' },
        to: { node: 'orders', channel: 'reload' },
        guard: { '==': [{ var: 'payload.kind' }, 'row'] },
      },
      { from: { node: 'orders', channel: 'row-action' }, to: { node: 'edit', channel: 'open' }, when: { rowAction: 'view' } },
      { from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'refresh' }, when: { rowAction: 'chart' } },
      { from: { node: 'chart', channel: 'drill' }, to: { page: 'emit', event: 'chart-drill' } },
    ],
    ...extra,
  }
}

/** 把全部 fragment intent 的 `typescript` 设为 false：页面顶层没有 typescript 旋钮，它是片段 intent 的字段。 */
function jsFragmentPlan(plan: CompositionPlanV4): CompositionPlanV4 {
  return {
    ...plan,
    nodes: plan.nodes.map((n) =>
      'kind' in n && n.kind === 'fragment' ? { ...n, intent: { ...n.intent, typescript: false } } : n,
    ),
  }
}

function compilePage(code: string): void {
  const { descriptor, errors } = parse(code, { filename: 'Page.vue' })
  expect(errors).toEqual([])
  const script = compileScript(descriptor, { id: 'v4-page' })
  const tpl = compileTemplate({ source: descriptor.template!.content, filename: 'Page.vue', id: 'v4-page', compilerOptions: { bindingMetadata: script.bindings } })
  expect(tpl.errors).toEqual([])
}

/** vue2：Options API 页面只编译模板（与 check-composition-contract 同一把尺子：vue@2.7 的 compiler-sfc）。 */
function compileVue2Page(code: string): void {
  const require = createRequire(fileURLToPath(new URL('../../vue2/package.json', import.meta.url)))
  const sfc = require('vue/compiler-sfc') as {
    parse: (o: { source: string; filename: string }) => { template?: { content: string } }
    compileTemplate: (o: { source: string; filename: string }) => { errors: unknown[] }
  }
  const descriptor = sfc.parse({ source: code, filename: 'Page.vue' })
  expect(descriptor.template).toBeTruthy()
  const compiled = sfc.compileTemplate({ source: descriptor.template!.content, filename: 'Page.vue' })
  expect(compiled.errors).toEqual([])
}

describe('P1-4b-2b — emitCompositionV4（component / slot / layout / guard）', () => {
  it('生成 vue3 页面并通过 SFC 编译；component import/ref/componentHandlers/slot/layout 都在', () => {
    const res = emitCompositionV4(v4Plan())
    expect(res.isError).toBeFalsy()
    expect(res.envelope!.contract).toBe('es-plus.composition@4')
    const page = res.files!.find((f) => f.path === 'Page.vue')!
    compilePage(page.code)
    // 片段文件字节与单独发射一致
    const standalone = emitSceneArtifact({ scene: 'table', intent: { ...((v4Plan().nodes[1] as { intent: Record<string, unknown> }).intent), target: 'vue3' } as never })
    expect(res.files!.find((f) => f.path === 'orders.vue')!.code).toBe(standalone.envelope!.files[0].code)
    // component / slot / layout
    expect(page.code).toContain("import HostChart from '@/components/HostChart'")
    expect(page.code).toContain('const chartRef = ref(null)')
    expect(page.code).toContain('@point-click="page.componentHandlers[\'chart\'][\'point-click\']"')
    expect(page.code).toContain('<slot name="toolbar" />')
    expect(page.code).toContain('<slot />')
    expect(page.code).toContain('data-layout="grid"')
    expect(page.code).toContain('data-region="top"')
    expect(page.code).toContain('data-region="main"')
    // guard 进入页面 wires 与信封
    expect(page.code).toContain('"guard"')
    expect(page.code).toContain('"payload.kind"')
    expect(res.envelope!.wires.find((w) => w.from.node === 'chart' && w.from.channel === 'point-click')!.guard).toEqual({
      '==': [{ var: 'payload.kind' }, 'row'],
    })
    // component 未接线的 emit 自动升级为页面事件；faces.emit 投影
    expect(res.envelope!.faces.emit).toEqual(expect.arrayContaining(['chart-drill', 'save']))
    expect(res.envelope!.components).toHaveLength(1)
    expect(res.envelope!.slots).toHaveLength(1)
    expect(res.envelope!.layout.type).toBe('grid')
    // 出处可回读
    const src = readCompositionSource(page.code)
    expect(src.kind).toBe('ok')
    if (src.kind === 'ok') expect(src.source.contract).toBe('es-plus.composition-source@1')
    // 文本摘要
    expect(res.text).toContain('es-plus.composition@4')
    expect(res.text).toContain('component "chart"')
    expect(res.text).toContain('[guard]')
    // P0：Vue2 契约 warning 只挂在 vue2 目标上（vue3 / antdv 不应出现）。
    expect(res.warnings!.join('\n')).not.toContain('@es-plus/vue2/vue26')
  })

  it('tabs 布局生成 activeTab 切换；antdv 用 adapter 包；默认/无 component 的 @4 也成立', () => {
    const tabs = emitCompositionV4(
      v4Plan({
        target: 'antdv',
        nodes: [
          { id: 'orders', kind: 'fragment', scene: 'table', intent: { fields: [field('no', '单号')] } },
          { id: 'toolbar', kind: 'slot', slot: 'toolbar' },
        ],
        layout: { type: 'tabs', regions: [{ id: 'list', children: ['toolbar', 'orders'] }, { id: 'empty', children: ['@slot'] }] },
        wires: [],
      }),
    )
    expect(tabs.isError).toBeFalsy()
    const page = tabs.files!.find((f) => f.path === 'Page.vue')!
    compilePage(page.code)
    expect(tabs.envelope!.target).toBe('antdv')
    expect(page.code).toContain("from '@es-plus/adapter-antdv'")
    expect(page.code).toContain('const activeTab = ref("list")')
    expect(page.code).toContain("@click=\"activeTab = 'empty'\"")
    expect(page.code).toContain('data-layout="tabs"')

    // 省略 layout → 默认 stack（warning）；无 component
    const stack = emitCompositionV4({ nodes: [{ id: 'orders', kind: 'fragment', scene: 'table', intent: { fields: [field('no', '单号')] } }] })
    expect(stack.isError).toBeFalsy()
    expect(stack.envelope!.layout.type).toBe('stack')
    expect(stack.warnings!.join('\n')).toContain('默认 stack')
    compilePage(stack.files!.find((f) => f.path === 'Page.vue')!.code)
  })

  it('vue2 + @4：生成 Options API 内联页面（layout/slot/component + inline guard + components 注册），模板可编译；旧 @3 仍输出 @3', () => {
    const res = emitCompositionV4(v4Plan({ target: 'vue2' }))
    expect(res.isError).toBeFalsy()
    expect(res.envelope!.target).toBe('vue2')
    const page = res.files!.find((f) => f.path === 'Page.vue')!
    compileVue2Page(page.code)
    expect(page.code).toContain('<script>')
    expect(page.code).not.toContain('<script setup')
    expect(page.code).toContain("import { evalExpr } from '@es-plus/vue2'")
    expect(page.code).toContain("import HostChart from '@/components/HostChart'")
    expect(page.code).toContain('onRowAction(&#39;orders&#39;, $event)'.replace(/&#39;/g, "'"))
    expect(page.code).toContain("onComponentEmit('chart', 'point-click', $event)")
    expect(page.code).toContain('<slot name="toolbar" />')
    expect(page.code).toContain('<slot />')
    expect(page.code).toContain('data-layout="grid"')
    expect(page.code).toContain('evalExpr(wire.guard, ctx)')
    expect(page.code).toContain('"guard"')
    expect(page.code).toContain('DIALOG_TITLES')
    expect(page.code).toContain('__dispatch')
    // P0：Options API 不会自动注册子组件 —— components 必须覆盖全部片段（pascalOf(id)）与宿主组件（component 名）。
    expect(page.code).toContain('components: { Filter, Orders, Edit, HostChart },')
    const registered = /components:\s*\{([^}]*)\}/.exec(page.code)?.[1].split(',').map((s) => s.trim())
    expect(registered).toEqual(['Filter', 'Orders', 'Edit', 'HostChart'])
    // 每个默认导入的本地组件名都必须注册；evalExpr 是具名导入，不参与。
    const defaultImports = [...page.code.matchAll(/^import\s+([A-Za-z_$][\w$]*)\s+from\s+['"][^'"]+['"]/gm)].map((m) => m[1])
    expect(defaultImports).toEqual(['Filter', 'Orders', 'Edit', 'HostChart'])
    for (const name of defaultImports) expect(registered).toContain(name)
    // P0：Vue2 契约 warning（2.7 形状 / 默认 TS / 2.6 映射 + TS 选择）随 warnings 与文本产出。
    const warnings = res.warnings!.join('\n')
    expect(warnings).toContain('Vue 2.7 形状')
    expect(warnings).toContain('typescript:false')
    expect(warnings).toContain('@es-plus/vue2/vue26')
    expect(warnings).toContain('vue$')
    expect(res.text).toContain('Vue 2.7 形状')
    // 片段字节与单独发射一致（vue2）
    const standalone = emitSceneArtifact({ scene: 'table', intent: { ...((v4Plan().nodes[1] as { intent: Record<string, unknown> }).intent), target: 'vue2' } as never })
    expect(res.files!.find((f) => f.path === 'orders.vue')!.code).toBe(standalone.envelope!.files[0].code)

    const legacy = emitComposition({
      name: 'Legacy',
      target: 'vue3',
      nodes: [{ id: 'orders', plan: { scene: 'table', intent: { fields: [field('no', '单号')] } } }],
    })
    expect(legacy.isError).toBeFalsy()
    expect(legacy.envelope!.contract).toBe('es-plus.composition@3')
  })

  it('vue2 + typescript:false：页与片段全部输出 JS（无 lang="ts" / interface / ref<any>），components 仍注册', () => {
    const res = emitCompositionV4(jsFragmentPlan(v4Plan({ target: 'vue2' })))
    expect(res.isError).toBeFalsy()
    const page = res.files!.find((f) => f.path === 'Page.vue')!
    expect(page.code).toContain('<script>')
    expect(page.code).toContain('components: { Filter, Orders, Edit, HostChart },')
    for (const f of res.files!) expect(f.code).not.toContain('lang="ts"')
    // 片段真的输出 JS（不是只去掉 lang="ts"）：TS 接口与泛型 ref 都必须消失。
    const form = res.files!.find((f) => f.path === 'filter.vue')!
    expect(form.code).toContain('<script>')
    expect(form.code).not.toContain('interface FormModel')
    expect(form.code).not.toContain('reactive<FormModel>')
    const orders = res.files!.find((f) => f.path === 'orders.vue')!
    expect(orders.code).toContain('<script>')
    expect(orders.code).not.toContain('ref<any>')
    compileVue2Page(page.code)
  })

  it('注册名冲突：片段 pascalOf(id) 与 component 名（或两个片段）撞名 → 结构化拒绝，不产出半坏页面', () => {
    const table = (id: string) => ({ id, kind: 'fragment' as const, scene: 'table' as const, intent: { fields: [field('no', '单号')] } })
    const conflict = emitCompositionV4({
      target: 'vue2',
      nodes: [
        table('chart'),
        { id: 'host', kind: 'component', component: '<Chart>', importFrom: '@/components/Chart', manifest: { exposes: [], emits: [] } },
      ],
    })
    expect(conflict.isError).toBe(true)
    expect(conflict.files).toBeUndefined()
    expect(conflict.envelope).toBeUndefined()
    expect(conflict.text).toContain('组合注册名冲突')
    expect(conflict.text).toContain('Chart')
    expect(conflict.text).toContain('片段 "chart"')
    expect(conflict.text).toContain('组件 "host"')

    // 片段之间也会撞：chart2 与 chart-2 的 PascalCase 都是 Chart2（vue3 的默认 import 同样会重名）。
    const fragments = emitCompositionV4({ target: 'vue3', nodes: [table('chart2'), table('chart-2')] })
    expect(fragments.isError).toBe(true)
    expect(fragments.text).toContain('组合注册名冲突')
    expect(fragments.text).toContain('Chart2')

    // vue2 内联页的顶层常量名（REFS/WIRES/DIALOG_TITLES/COMPONENT_IDS/MULTI_TABLE）不能被注册名占用
    // —— 否则 import 本地名与 const 重复声明；vue3 没有这些顶层常量，不受此限。
    const reservedPlan = {
      target: 'vue2' as const,
      nodes: [
        table('orders'),
        { id: 'refs', kind: 'component' as const, component: 'REFS', importFrom: '@/components/Refs', manifest: { exposes: [], emits: [] } },
      ],
    }
    const reserved = emitCompositionV4(reservedPlan)
    expect(reserved.isError).toBe(true)
    expect(reserved.text).toContain('组合注册名冲突')
    expect(reserved.text).toContain('REFS')
    expect(reserved.text).toContain('与 vue2 页面内联常量同名')
    expect(emitCompositionV4({ ...reservedPlan, target: 'vue3' }).isError).toBeFalsy()
  })

  it('运行时：v4 页面声明的 wires 可直接喂 useComposition（component emit → 片段方法 + guard；row-action → component expose）', () => {
    const res = emitCompositionV4(v4Plan())
    const calls: unknown[] = []
    const events: unknown[] = []
    const page = useComposition({
      nodes: {
        filter: { artifact: 'form', ref: { __v_isRef: true, value: {} } },
        orders: { artifact: 'table', ref: { __v_isRef: true, value: { reload: (m: unknown) => calls.push(['reload', m]), refresh: () => calls.push('refresh') } }, rowActions: ['view', 'chart'] },
        edit: { artifact: 'dialog-component', ref: { __v_isRef: true, value: { open: () => {} } } },
        chart: { artifact: 'component', ref: { __v_isRef: true, value: { refresh: () => calls.push('chart-refresh') } }, manifest: { exposes: ['refresh'], emits: ['point-click', 'drill'] } },
      },
      wires: res.wires as never,
      emit: (event: string, ...args: unknown[]) => events.push([event, ...args]),
    })
    page.componentHandlers.chart['point-click']({ kind: 'row', id: 1 })
    expect(calls).toEqual([['reload', { kind: 'row', id: 1 }]])
    page.componentHandlers.chart['point-click']({ kind: 'other' })
    page.componentHandlers.chart.drill({ id: 2 })
    expect(events).toEqual([['chart-drill', { id: 'chart', data: { id: 2 } }]])
    page.rowActionHandlers.orders({ key: 'chart', row: { id: 3 } })
    expect(calls).toEqual([['reload', { kind: 'row', id: 1 }], 'chart-refresh'])
  })
})
