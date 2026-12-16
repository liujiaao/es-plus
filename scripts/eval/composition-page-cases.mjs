/**
 * 组合页 AI eval 腿的**冻结语料**（P1-4c）—— 8 个逻辑案例 × 3 target = 24 条（≥20）。
 *
 * 语料是「AI 按需求会产出的组合计划」的冻结形态：每条都是完整的 `composition@4` 计划
 * （fragment / component / slot / layout / wires），由 `composition-page-eval.mjs` 逐条
 * 生成、编译、运行时驱动与计分。**不含 API key / 不调用模型**：计划已冻结，评测的是
 * 生成器的确定性口径（结构合法 ∧ 接线零死分支 ∧ 编译 100% ∧ 运行时可达）。
 *
 * 覆盖类别：master-detail、多弹窗、slot + grid、不透明组件 + guard、tabs + 多表、
 * 双组件互连、默认 stack、ui-only 页面事件升级。
 */
const field = (prop, label) => ({ prop, label, formtype: 'Input' })

const table = (id, rowButtons, extra = {}) => ({
  id,
  kind: 'fragment',
  scene: 'table',
  intent: { fields: [field('no', '单号'), field('status', '状态')], rowButtons, ...extra },
})

const dialog = (id, extra = {}) => ({
  id,
  kind: 'fragment',
  scene: 'dialog',
  intent: { fields: [field('no', '单号')], mode: 'component', ...extra },
})

const component = (id, componentName, importFrom, manifest) => ({
  id,
  kind: 'component',
  component: componentName,
  importFrom,
  manifest,
})

const slot = (id, name) => ({ id, kind: 'slot', slot: name })

/** 8 个逻辑案例；build() 省略 target（由 runner 逐端补齐）。 */
const LOGICAL = [
  {
    id: 'master-detail',
    category: 'master-detail',
    build: () => ({
      name: 'MasterDetail',
      nodes: [
        table('orders', [{ key: 'view', name: '查看' }, { key: 'edit', name: '编辑' }]),
        table('items', []),
        dialog('edit', { defaultTitle: '编辑订单' }),
      ],
      layout: {
        type: 'grid',
        regions: [
          { id: 'main', children: ['orders'] },
          { id: 'side', children: ['items', 'edit'] },
        ],
      },
      wires: [
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'items', channel: 'reload', model: { orderId: '$row.id' } }, when: { rowAction: 'view' } },
      ],
    }),
  },
  {
    id: 'multi-dialog',
    category: '多弹窗',
    build: () => ({
      name: 'MultiDialog',
      nodes: [
        table('orders', [{ key: 'edit', name: '编辑' }, { key: 'view', name: '查看' }]),
        dialog('edit', { defaultTitle: '编辑订单' }),
        dialog('view', { defaultTitle: '查看订单' }),
      ],
      layout: { type: 'stack', regions: [{ id: 'main', children: ['orders', 'edit', 'view'] }] },
    }),
  },
  {
    id: 'slot-grid',
    category: 'slot + grid',
    build: () => ({
      name: 'SlotGrid',
      nodes: [
        table('orders', [{ key: 'chart', name: '刷新图表' }]),
        component('chart', 'HostChart', '@/components/HostChart', { exposes: ['refresh'], emits: ['ready'] }),
        slot('toolbar', 'toolbar'),
      ],
      layout: {
        type: 'grid',
        regions: [
          { id: 'top', children: ['toolbar', '@slot'] },
          { id: 'main', children: ['orders', 'chart'] },
        ],
      },
      wires: [
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'refresh' }, when: { rowAction: 'chart' } },
      ],
    }),
  },
  {
    id: 'opaque-component-guard',
    category: '不透明组件 + guard',
    guardSources: [{ node: 'chart', channel: 'point-click' }],
    build: () => ({
      name: 'OpaqueGuard',
      nodes: [
        table('orders', [{ key: 'view', name: '查看' }, { key: 'chart', name: '刷新图表' }]),
        dialog('edit', { defaultTitle: '编辑订单' }),
        component('chart', '<HostChart>', '@/components/HostChart', {
          exposes: ['refresh'],
          emits: ['point-click', 'hover', 'drill'],
        }),
        slot('toolbar', 'toolbar'),
      ],
      layout: {
        type: 'grid',
        regions: [
          { id: 'top', children: ['toolbar', '@slot'] },
          { id: 'main', children: ['chart', 'orders', 'edit'] },
        ],
      },
      wires: [
        {
          from: { node: 'chart', channel: 'point-click' },
          to: { node: 'orders', channel: 'reload' },
          guard: { '==': [{ var: 'payload.kind' }, 'row'] },
        },
        { from: { node: 'chart', channel: 'drill' }, to: { page: 'emit', event: 'chart-drill' } },
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'edit', channel: 'open' }, when: { rowAction: 'view' } },
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'refresh' }, when: { rowAction: 'chart' } },
      ],
    }),
  },
  {
    id: 'tabs-multi-table',
    category: 'tabs + 多表',
    build: () => ({
      name: 'TabsMultiTable',
      nodes: [
        table('orders', [{ key: 'refresh', name: '刷新' }]),
        table('items', []),
        component('kpi', 'HostKpi', '@/components/HostKpi', { exposes: ['refresh'], emits: ['loaded'] }),
        slot('toolbar', 'toolbar'),
      ],
      layout: {
        type: 'tabs',
        regions: [
          { id: 'left', children: ['orders', 'kpi'] },
          { id: 'right', children: ['items', 'toolbar'] },
        ],
      },
    }),
  },
  {
    id: 'dual-component',
    category: '不透明组件 / 组件互连',
    build: () => ({
      name: 'DualComponent',
      nodes: [
        component('chart', 'HostChart', '@/components/HostChart', { exposes: ['refresh'], emits: ['drill'] }),
        component('kpi', 'HostKpi', '@/components/HostKpi', { exposes: ['refresh', 'highlight'], emits: ['loaded', 'click'] }),
        table('orders', [{ key: 'refresh', name: '刷新 KPI' }]),
        slot('toolbar', 'toolbar'),
      ],
      layout: {
        type: 'stack',
        regions: [{ id: 'main', children: ['chart', 'kpi', 'orders', 'toolbar'] }],
      },
      wires: [
        { from: { node: 'chart', channel: 'drill' }, to: { node: 'kpi', channel: 'refresh' } },
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'kpi', channel: 'highlight' }, when: { rowAction: 'refresh' } },
      ],
    }),
  },
  {
    id: 'default-stack',
    category: '默认布局 + slot',
    build: () => ({
      name: 'DefaultStack',
      nodes: [
        table('orders', [{ key: 'view', name: '查看' }]),
        dialog('view', { defaultTitle: '查看订单' }),
        slot('toolbar', 'default'),
      ],
    }),
  },
  {
    id: 'ui-only-page-events',
    category: 'ui-only / 页面事件升级',
    build: () => ({
      name: 'UiOnlyPage',
      behavior: 'ui-only',
      nodes: [
        table('orders', [{ key: 'edit', name: '编辑' }, { key: 'view', name: '查看' }]),
        dialog('edit', { defaultTitle: '编辑订单' }),
        dialog('view', { defaultTitle: '查看订单' }),
        component('chart', 'HostChart', '@/components/HostChart', { exposes: [], emits: ['click'] }),
        slot('toolbar', 'toolbar'),
      ],
      layout: {
        type: 'grid',
        regions: [
          { id: 'main', children: ['orders', 'chart'] },
          { id: 'side', children: ['edit', 'view', 'toolbar'] },
        ],
      },
    }),
  },
]

const TARGETS = ['vue3', 'vue2', 'antdv']

/** 24 条冻结用例（8 逻辑 × 3 端）。 */
export function compositionPageCases() {
  const out = []
  for (const target of TARGETS) {
    for (const logical of LOGICAL) {
      out.push({
        id: `${logical.id}@${target}`,
        logical: logical.id,
        category: logical.category,
        target,
        plan: { ...logical.build(), target },
        guardSources: logical.guardSources ?? [],
      })
    }
  }
  return out
}

export const COMPOSITION_PAGE_LOGICAL_IDS = LOGICAL.map((l) => l.id)
