/**
 * 组合 @4（component / slot / layout / guard）的契约守卫 —— 由 `check-composition-contract.mjs` 调用。
 *
 * 钉住：
 *   ① **页面能编译**（三端编译见证复用调用方传入的 `compilePage`：vue3/antdv 运行时页 + vue2 Options API 内联页）；
 *   ② **逐通道「接上或升级为页面事件」**：component 每个 emit 要么有显式接线，要么自动派生 `<node>:<emit>` 页面事件；
 *      slot 节点不得作为任何 wire 端点；component 的 from/to 必须来自 manifest；片段端点仍按 ARTIFACT_RUNTIME；
 *   ③ **layout 完整**：每个节点（含 slot）恰好放置一次；`@slot` 至多一次；
 *   ④ **guard 原样进入信封与页面**，且指纹随 guard/组件/manifest 变化；
 *   ⑤ **片段字节不变**：@4 片段文件与单独 `emitSceneArtifact` 逐字节相同；
 *   ⑥ **信封/来源自洽**：contract=@4、files 唯一、来源可回读、两次指纹一致；
 *   ⑦ **结构化拒绝**：非法 guard / 未声明通道 / slot 端点 / 漏放或多放节点 / @slot 两次 / vue2 / 非法 importFrom / 重复接线。
 */

const field = (prop, label) => ({ prop, label, formtype: 'Input' })

function fragment(id, scene, intent) {
  return { id, kind: 'fragment', scene, intent }
}

export const V4_CASES = [
  {
    label: 'vue3 / component+slot+grid+guard',
    target: 'vue3',
    plan: {
      name: 'OpsDashboard',
      nodes: [
        fragment('filter', 'form', { fields: [field('status', '状态')], context: 'query', buttons: 'query' }),
        fragment('orders', 'table', {
          fields: [field('no', '单号'), field('status', '状态')],
          rowButtons: [
            { key: 'view', name: '查看' },
            { key: 'chart', name: '刷新图表' },
          ],
        }),
        fragment('edit', 'dialog', { fields: [field('no', '单号')], mode: 'component' }),
        {
          id: 'chart',
          kind: 'component',
          component: '<HostChart>',
          importFrom: '@/components/HostChart',
          manifest: { exposes: ['refresh'], emits: ['point-click', 'drill', 'hover'] },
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
        { from: { node: 'chart', channel: 'drill' }, to: { page: 'emit', event: 'chart-drill' } },
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'edit', channel: 'open' }, when: { rowAction: 'view' } },
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'refresh' }, when: { rowAction: 'chart' } },
      ],
    },
  },
  {
    label: 'antdv / tabs+slot+component',
    target: 'antdv',
    plan: {
      name: 'ChartTabs',
      nodes: [
        fragment('orders', 'table', {
          fields: [field('no', '单号')],
          rowButtons: [{ key: 'refresh', name: '刷新图表' }],
        }),
        {
          id: 'chart',
          kind: 'component',
          component: 'HostChart',
          importFrom: './HostChart.vue',
          manifest: { exposes: ['refresh'], emits: ['ready'] },
        },
        { id: 'toolbar', kind: 'slot', slot: 'toolbar' },
      ],
      layout: {
        type: 'tabs',
        regions: [
          { id: 'main', children: ['toolbar', 'orders'] },
          { id: 'side', children: ['chart'] },
        ],
      },
      wires: [
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'refresh' }, when: { rowAction: 'refresh' } },
      ],
    },
  },
  {
    label: 'vue2 / component+slot+grid+guard（Options API 内联页）',
    target: 'vue2',
    plan: {
      name: 'Vue2Ops',
      nodes: [
        fragment('orders', 'table', {
          fields: [field('no', '单号'), field('status', '状态')],
          rowButtons: [
            { key: 'view', name: '查看' },
            { key: 'chart', name: '刷新图表' },
          ],
        }),
        fragment('edit', 'dialog', { fields: [field('no', '单号')], mode: 'component' }),
        {
          id: 'chart',
          kind: 'component',
          component: 'HostChart',
          importFrom: '@/components/HostChart',
          manifest: { exposes: ['refresh'], emits: ['point-click', 'ready'] },
        },
        { id: 'toolbar', kind: 'slot', slot: 'toolbar' },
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
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'edit', channel: 'open' }, when: { rowAction: 'view' } },
        { from: { node: 'orders', channel: 'row-action' }, to: { node: 'chart', channel: 'refresh' }, when: { rowAction: 'chart' } },
      ],
    },
  },
  {
    label: 'vue3 / 默认 stack（无 layout，fragments+slot）',
    target: 'vue3',
    plan: {
      name: 'DefaultStack',
      nodes: [
        fragment('orders', 'table', { fields: [field('no', '单号')] }),
        { id: 'toolbar', kind: 'slot', slot: 'default' },
      ],
    },
  },
]

function flattenChildren(layout) {
  return layout.regions.flatMap((r) => r.children)
}

function planWires(plan) {
  return plan.wires ?? []
}

function wireKey(w) {
  return `${w.from.node}.${w.from.channel}${w.when?.rowAction ? `#${w.when.rowAction}` : ''}`
}

export async function checkCompositionV4(mod, ctx) {
  const { compilePage, fail, FINGERPRINT_RE } = ctx
  const { emitCompositionV4, emitSceneArtifact, COMPOSITION_V4_CONTRACT, readCompositionSource } = mod
  if (typeof emitCompositionV4 !== 'function') {
    fail('check-composition-contract: shared 未导出 emitCompositionV4')
    return 0
  }
  let count = 0

  for (const { label, target, plan } of V4_CASES) {
    const full = { target, ...plan }
    const res = emitCompositionV4(full)
    if (res.isError || !res.envelope) {
      fail(`${label}: 期望成功，得到错误：${String(res.text).slice(0, 200)}`)
      continue
    }
    count++
    const env = res.envelope
    if (env.contract !== COMPOSITION_V4_CONTRACT) fail(`${label}: contract=${env.contract}`)
    if (env.target !== target) fail(`${label}: envelope.target=${env.target}`)
    if (JSON.stringify(env.layout) !== JSON.stringify(full.layout ?? env.layout)) fail(`${label}: layout 与输入不一致`)
    if (JSON.stringify(env.wires) !== JSON.stringify(res.wires)) fail(`${label}: 信封 wires 与结果不一致`)
    if (JSON.stringify(env.faces) !== JSON.stringify(res.faces)) fail(`${label}: 信封 faces 与结果不一致`)

    // ③ layout：每个节点恰好放置一次；@slot 至多一次
    const children = flattenChildren(env.layout)
    if (children.filter((c) => c === '@slot').length > 1) fail(`${label}: @slot 出现多于一次`)
    for (const node of full.nodes) {
      const n = children.filter((c) => c === node.id).length
      if (n !== 1) fail(`${label}: 节点 "${node.id}" 在 layout 中出现 ${n} 次（必须恰好一次）`)
    }
    for (const c of children) {
      if (c === '@slot') continue
      if (!full.nodes.some((n) => n.id === c)) fail(`${label}: layout 引用了未知节点 "${c}"`)
    }

    // ② 逐通道覆盖 + 端点校验
    const declared = new Map(full.nodes.map((n) => [n.id, n]))
    const explicitKeys = new Set(planWires(full).map(wireKey))
    for (const node of full.nodes) {
      if (node.kind !== 'component') continue
      const emits = node.manifest?.emits ?? []
      for (const ch of emits) {
        const explicit = planWires(full).find((w) => w.from.node === node.id && w.from.channel === ch)
        const auto = env.wires.find((w) => w.from.node === node.id && w.from.channel === ch && 'page' in w.to)
        if (explicit) {
          if (auto && auto.to.event === `${node.id}:${ch}`) fail(`${label}: 组件 "${node.id}.${ch}" 已显式接线却仍自动升级`)
        } else {
          if (!auto) fail(`${label}: 组件 "${node.id}.${ch}" 既未接线也未升级为页面事件`)
          else if (auto.to.event !== `${node.id}:${ch}`) fail(`${label}: 自动升级事件=${auto.to.event}，期望 ${node.id}:${ch}`)
          if (!env.faces.emit.includes(`${node.id}:${ch}`)) fail(`${label}: faces.emit 缺少自动升级事件 ${node.id}:${ch}`)
        }
        if (explicitKeys.has(`${node.id}.${ch}`) && !explicit) fail(`${label}: 显式接线登记不一致 ${node.id}.${ch}`)
      }
    }
    for (const w of env.wires) {
      for (const end of [w.from, 'node' in w.to ? w.to : undefined].filter(Boolean)) {
        const node = declared.get(end.node)
        if (!node) {
          fail(`${label}: wire 端点引用未知节点 "${end.node}"`)
          continue
        }
        if (node.kind === 'slot') fail(`${label}: slot 节点 "${end.node}" 不得作为 wire 端点`)
      }
      const fromNode = declared.get(w.from.node)
      if (fromNode?.kind === 'component') {
        if (!(fromNode.manifest?.emits ?? []).includes(w.from.channel)) {
          fail(`${label}: component "${w.from.node}" 的 from 通道 "${w.from.channel}" 不在 manifest.emits`)
        }
      }
      if ('node' in w.to) {
        const toNode = declared.get(w.to.node)
        if (toNode?.kind === 'component') {
          if (!(toNode.manifest?.exposes ?? []).includes(w.to.channel)) {
            fail(`${label}: component "${w.to.node}" 的 to 通道 "${w.to.channel}" 不在 manifest.exposes`)
          }
        }
      }
    }
    // 未显式接线的 component emit 必须全部自动升级（不得漏）
    for (const node of full.nodes) {
      if (node.kind !== 'component') continue
      for (const ch of node.manifest?.emits ?? []) {
        if (planWires(full).some((w) => w.from.node === node.id && w.from.channel === ch)) continue
        if (!env.wires.some((w) => w.from.node === node.id && w.from.channel === ch && 'page' in w.to)) {
          fail(`${label}: 组件 "${node.id}.${ch}" 未自动升级`)
        }
      }
    }

    // ④ guard 保留
    for (const pw of planWires(full)) {
      if (pw.guard === undefined) continue
      const got = env.wires.find((w) => wireKey(w) === wireKey(pw))
      if (!got || JSON.stringify(got.guard) !== JSON.stringify(pw.guard)) fail(`${label}: guard 未原样保留（${wireKey(pw)}）`)
    }

    // ⑤ 片段字节不变
    const firstFrag = full.nodes.find((n) => n.kind === 'fragment')
    if (firstFrag) {
      const standalone = emitSceneArtifact({ scene: firstFrag.scene, intent: { ...firstFrag.intent, target } })
      const file = res.files.find((f) => f.path.startsWith(`${firstFrag.id}.`))
      if (!file || standalone.isError || !standalone.envelope) fail(`${label}: 片段 "${firstFrag.id}" 无法比对单独发射`)
      else if (file.code !== standalone.envelope.files[0].code) fail(`${label}: 片段 "${firstFrag.id}" 字节与单独发射不一致`)
    }

    // ⑥ 信封/来源/指纹
    const paths = res.files.map((f) => f.path)
    if (new Set(paths).size !== paths.length) fail(`${label}: files 路径不唯一：${paths.join(', ')}`)
    const page = res.files.find((f) => f.path === 'Page.vue')
    if (!page) {
      fail(`${label}: 缺少 Page.vue`)
      continue
    }
    if (!FINGERPRINT_RE.test(env.fingerprint)) fail(`${label}: fingerprint=${env.fingerprint}`)
    const again = emitCompositionV4(full)
    if (again.envelope?.fingerprint !== env.fingerprint) fail(`${label}: 同输入两次指纹不一致`)
    const src = readCompositionSource(page.code)
    if (src.kind !== 'ok') fail(`${label}: 来源不可回读（${src.error ?? src.kind}）`)
    // 指纹非空证明：改一个字段必变（优先改组件 manifest / 片段字段）
    const mutated = JSON.parse(JSON.stringify(full))
    const comp = mutated.nodes.find((n) => n.kind === 'component')
    if (comp) comp.manifest.exposes = [...(comp.manifest.exposes ?? []), 'extraProbe']
    else {
      const frag = mutated.nodes.find((n) => n.kind === 'fragment')
      frag.intent.fields[0].label = `${frag.intent.fields[0].label}-mut`
    }
    const changed = emitCompositionV4(mutated)
    if (!changed.isError && changed.envelope?.fingerprint === env.fingerprint) fail(`${label}: 改字段后指纹未变`)

    // ① 三端编译（vue3/antdv 运行时页；vue2 Options API 内联页）
    await compilePage(target, page.code, label)

    // 页面内容断言：component / slot / layout / handler / guard
    for (const node of full.nodes) {
      if (node.kind === 'component') {
        const name = String(node.component).replace(/^<([^>]+)>$/, '$1')
        if (!page.code.includes(`import ${name} from '${node.importFrom}'`)) fail(`${label}: 页面缺少组件 import ${name}`)
        for (const ch of node.manifest?.emits ?? []) {
          const binding =
            target === 'vue2'
              ? `onComponentEmit('${node.id}', '${ch}', $event)`
              : `page.componentHandlers['${node.id}']['${ch}']`
          if (!page.code.includes(binding)) fail(`${label}: 页面缺少 ${node.id}.${ch} 的事件绑定`)
        }
      }
      if (node.kind === 'slot') {
        const expected = node.slot === 'default' ? '<slot />' : `<slot name="${node.slot}" />`
        if (!page.code.includes(expected)) fail(`${label}: 页面缺少 ${expected}`)
      }
    }
    if (target === 'vue2') {
      if (!page.code.includes("import { evalExpr } from '@es-plus/vue2'")) fail(`${label}: vue2 页面缺少 evalExpr 导入`)
      if (!page.code.includes('__dispatch')) fail(`${label}: vue2 页面缺少内联 __dispatch`)
      if (page.code.includes('<script setup')) fail(`${label}: vue2 页面不应是 <script setup>`)
    }
    if (!page.code.includes(`data-layout="${env.layout.type}"`)) fail(`${label}: 页面缺少 data-layout`)
    for (const region of env.layout.regions) {
      if (!page.code.includes(`data-region="${region.id}"`)) fail(`${label}: 页面缺少 data-region="${region.id}"`)
    }
    const hasGuard = planWires(full).some((w) => w.guard !== undefined)
    if (hasGuard && !page.code.includes('"guard"')) fail(`${label}: 页面 wires 未包含 guard`)
    if (hasGuard && !page.code.includes('"payload.kind"')) fail(`${label}: 页面 wires 未包含 guard 表达式`)
  }

  // ⑦ 结构化拒绝
  const base = () => JSON.parse(JSON.stringify(V4_CASES[0].plan))
  const rejects = [
    [
      '非法 guard',
      () => {
        const p = base()
        p.wires[0].guard = { bogus: [1] }
        return p
      },
      /guard 非法/,
    ],
    [
      'component 未声明 emit',
      () => {
        const p = base()
        p.wires[0].from.channel = 'ghost'
        return p
      },
      /manifest\.emits 未声明通道/,
    ],
    [
      'component 未声明 expose',
      () => {
        const p = base()
        p.wires[2].to = { node: 'chart', channel: 'nope' }
        return p
      },
      /manifest\.exposes 未声明方法/,
    ],
    [
      'slot 作为 wire 端点',
      () => {
        const p = base()
        p.wires.push({ from: { node: 'toolbar', channel: 'change' }, to: { page: 'emit', event: 'x' } })
        return p
      },
      /slot 节点 "toolbar" 没有任何通道/,
    ],
    [
      'layout 漏放节点',
      () => {
        const p = base()
        p.layout.regions[1].children = ['chart', 'orders']
        return p
      },
      /漏放节点：edit/,
    ],
    [
      'layout 多放节点',
      () => {
        const p = base()
        p.layout.regions[0].children.push('orders')
        return p
      },
      /被放置了多次/,
    ],
    [
      '@slot 两次',
      () => {
        const p = base()
        p.layout.regions[1].children.push('@slot')
        return p
      },
      /至多出现一次/,
    ],
    [
      'vue2 + composable 弹窗',
      () => {
        const p = base()
        p.target = 'vue2'
        p.nodes[2].intent = { ...p.nodes[2].intent, mode: 'composable' }
        return p
      },
      /vue2 页面只支持 mode: 'component'/,
    ],
    [
      '非法 importFrom（URL）',
      () => {
        const p = base()
        p.nodes[3].importFrom = 'https://cdn.example.com/x.js'
        return p
      },
      /importFrom/,
    ],
    [
      '重复显式接线',
      () => {
        const p = base()
        p.wires.push({ from: { node: 'chart', channel: 'drill' }, to: { page: 'emit', event: 'again' } })
        return p
      },
      /重复声明/,
    ],
  ]
  let rejectCount = 0
  for (const [name, build, re] of rejects) {
    const plan = build()
    const got = emitCompositionV4(plan)
    if (!got.isError) fail(`@4 拒绝用例「${name}」未报错`)
    else if (!re.test(got.text)) fail(`@4 拒绝用例「${name}」错误文案不符：${String(got.text).slice(0, 160)}`)
    else rejectCount++
  }
  return { plans: count, rejects: rejectCount }
}
