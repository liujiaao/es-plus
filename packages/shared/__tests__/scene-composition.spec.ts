import { describe, it, expect } from 'vitest'
import {
  COMPOSITION_CONTRACT_VERSION,
  emitComposition,
  planComposition,
  type CompositionPlan,
} from '../src/scene/composition.js'

const FIELDS = [{ prop: 'name', label: '姓名' }, { prop: 'status', label: '状态' }]

function table(id = 'users', extra: Record<string, unknown> = {}) {
  return {
    id,
    plan: {
      scene: 'table' as const,
      intent: {
        fields: FIELDS,
        rowButtons: [{ key: 'edit', name: '编辑' }, { key: 'remove', name: '删除' }],
        ...extra,
      },
    },
  }
}

function form(id = 'filter', extra: Record<string, unknown> = {}) {
  return {
    id,
    plan: { scene: 'form' as const, intent: { fields: FIELDS, context: 'query' as const, buttons: 'query' as const, ...extra } },
  }
}

function dialog(id = 'edit', extra: Record<string, unknown> = {}) {
  return {
    id,
    plan: {
      scene: 'dialog' as const,
      intent: { fields: FIELDS, mode: 'component' as const, ...extra },
    },
  }
}

function plan(nodes: any[], extra: Partial<CompositionPlan> = {}): CompositionPlan {
  return { nodes, ...extra } as CompositionPlan
}

/**
 * 取出运行时组合页内嵌的 wires（JSON 数组）—— 与生成页同一份（P0-3b）。
 * 逐字符括号配对并跳过字符串字面量；页面里 wires 是 JSON.stringify 产物。
 */
function pageWires(code: string): any[] {
  const m = /\bwires:\s*\[/.exec(code)
  if (!m) throw new Error('Page.vue 没有 wires: [...]')
  const start = m.index + m[0].length - 1
  let depth = 0
  let inStr: string | null = null
  let esc = false
  for (let i = start; i < code.length; i++) {
    const ch = code[i]
    if (inStr) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === inStr) inStr = null
      continue
    }
    if (ch === '"' || ch === "'") {
      inStr = ch
      continue
    }
    if (ch === '[') depth++
    else if (ch === ']') {
      depth--
      if (depth === 0) return JSON.parse(code.slice(start, i + 1))
    }
  }
  throw new Error('Page.vue 的 wires 无法解析')
}

describe('composition — 接线派生', () => {
  it('table + form + dialog：四类接线全部按契约派生', () => {
    const a = planComposition(plan([table(), form(), dialog()]))
    expect(a.target).toBe('vue3')
    expect(a.wires).toEqual([
      { from: { node: 'users', channel: 'row-action' }, to: { node: 'edit', channel: 'open' }, when: { rowAction: 'edit' } },
      { from: { node: 'users', channel: 'row-action' }, to: { page: 'emit', event: 'row-action' }, when: { rowAction: 'remove' } },
      { from: { node: 'filter', channel: 'query' }, to: { node: 'users', channel: 'reload' } },
      { from: { node: 'filter', channel: 'submit' }, to: { page: 'emit', event: 'save' } },
      { from: { node: 'filter', channel: 'reset' }, to: { node: 'users', channel: 'reload' } },
      { from: { node: 'edit', channel: 'onSuccess' }, to: { node: 'users', channel: 'refresh' } },
    ])
    expect(a.faces.expose).toEqual(['refresh', 'reload', 'open'])
    expect(a.faces.emit).toEqual(['row-action', 'save'])
  })

  it('没有表格：查询 / 重置 / 成功都升级为页面事件，不静默丢弃', () => {
    const a = planComposition(plan([form(), dialog()]))
    expect(a.wires).toEqual([
      { from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'query' } },
      { from: { node: 'filter', channel: 'submit' }, to: { page: 'emit', event: 'save' } },
      { from: { node: 'filter', channel: 'reset' }, to: { page: 'emit', event: 'reset' } },
      { from: { node: 'edit', channel: 'onSuccess' }, to: { page: 'emit', event: 'success' } },
    ])
    expect(a.faces.emit).toEqual(['query', 'save', 'reset', 'success'])
    expect(a.faces.expose).toEqual(['open'])
  })

  it('只有表格：没有 form / dialog 时不派生任何接线', () => {
    const a = planComposition(plan([table('users', { rowButtons: [] })]))
    expect(a.wires).toEqual([])
    expect(a.faces).toEqual({ expose: ['refresh', 'reload'], emit: [] })
  })

  it('行动作重复 key 只接线一次', () => {
    const a = planComposition(
      plan([table('users', { rowButtons: [{ key: 'edit', name: '编辑' }, { key: 'edit', name: '编辑2' }] }), dialog()]),
    )
    expect(a.wires.filter((w) => w.from.channel === 'row-action')).toHaveLength(1)
  })
})

describe('composition — 结构化拒绝', () => {
  const cases: Array<[string, () => unknown, RegExp]> = [
    ['空节点', () => planComposition(plan([])), /至少需要一个节点/],
    [
      'crud 节点',
      () =>
        planComposition(
          plan([{ id: 'root', plan: { scene: 'crud', intent: { name: 'x', apiUrl: '/x', surfaces: {} } } }]),
        ),
      /crud 节点不能参与组合/,
    ],
    ['重复 id', () => planComposition(plan([table('x'), dialog('x')])), /id "x" 重复/],
    ['非法 id', () => planComposition(plan([table('Users')])), /只允许 kebab-case/],
    ['同一场景两个节点', () => planComposition(plan([form('a'), form('b')])), /form 场景出现了 2 个节点/],
    [
      '混装 target',
      () => planComposition(plan([table('users', { target: 'vue3' }), form('f', { target: 'antdv' })])),
      /target=vue3 与页面 target=antdv|target=antdv 与页面 target=vue3/,
    ],
    [
      'vue2 + composable 弹窗',
      () =>
        planComposition(
          plan([dialog('edit', { mode: 'composable', composableName: 'useEditDialog' })], { target: 'vue2' }),
        ),
      /vue2 页面只支持 mode: 'component'/,
    ],
    [
      '组件名冲突（a1 / a-1 都推导出 A1）',
      () => planComposition(plan([table('a1'), dialog('a-1')])),
      /同一个组件名/,
    ],
  ]

  for (const [name, run, re] of cases) {
    it(name, () => {
      expect(run).toThrow(re)
    })
  }
})

describe('composition — 产物', () => {
  it('三个节点 + Page.vue：文件路径、导入、按契约接线、暴露面', () => {
    const result = emitComposition(plan([table(), form(), dialog()], { name: '订单页' }))
    expect(result.isError).toBeUndefined()
    expect(result.files!.map((f) => f.path)).toEqual(['users.vue', 'filter.vue', 'edit.vue', 'Page.vue'])
    expect(result.files!.every((f) => f.language === 'vue')).toBe(true)

    const page = result.page!
    expect(page.code).toContain("import Users from './users.vue'")
    expect(page.code).toContain("import Filter from './filter.vue'")
    expect(page.code).toContain("import Edit from './edit.vue'")
    // P0-3b：vue3 页面走 useComposition —— 节点描述符 + 内嵌 wires（不再内联 open/onSuccess/ref.value）
    expect(page.code).toContain("import { useComposition } from '@es-plus/vue3'")
    expect(page.code).toContain('const page = useComposition({')
    expect(page.code).toContain("'users': { artifact: 'table', ref: usersRef, rowActions: [\"edit\",\"remove\"] }")
    expect(page.code).toContain("'edit': { artifact: 'dialog-component', ref: editRef, title: '编辑' }")
    expect(page.code).toContain("'filter': { artifact: 'form', ref: filterRef }")
    expect(page.code).toContain('@query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset"')
    expect(page.code).toContain("@row-action=\"page.rowActionHandlers['users']\"")
    expect(page.code).toContain(
      'defineExpose({ refresh: page.expose.refresh, reload: page.expose.reload, open: page.expose.open })',
    )
    const wires = pageWires(page.code)
    expect(wires).toEqual(result.wires)
    expect(wires).toContainEqual({
      from: { node: 'users', channel: 'row-action' },
      to: { node: 'edit', channel: 'open' },
      when: { rowAction: 'edit' },
    })
    expect(wires).toContainEqual({
      from: { node: 'users', channel: 'row-action' },
      to: { page: 'emit', event: 'row-action' },
      when: { rowAction: 'remove' },
    })
    expect(wires).toContainEqual({ from: { node: 'filter', channel: 'query' }, to: { node: 'users', channel: 'reload' } })
    expect(wires).toContainEqual({ from: { node: 'filter', channel: 'submit' }, to: { page: 'emit', event: 'save' } })
    expect(wires).toContainEqual({ from: { node: 'filter', channel: 'reset' }, to: { node: 'users', channel: 'reload' } })
    expect(wires).toContainEqual({ from: { node: 'edit', channel: 'onSuccess' }, to: { node: 'users', channel: 'refresh' } })
  })

  it('弹窗节点 id 与表格撞名时不会产生重复声明（id=table 回归）', () => {
    const result = emitComposition(plan([table('users'), dialog('table')]))
    expect(result.isError).toBeUndefined()
    const page = result.page!
    const decls = [...page.code.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=/g)].map((m) => m[1])
    expect(decls.filter((x, i) => decls.indexOf(x) !== i)).toEqual([])
    // 表格 ref 由节点 id 派生，弹窗用表格的旧名字也不会撞。
    expect(page.code).toContain('const usersRef = ref(null)')
    expect(page.code).toContain('const tableRef = ref(null)')
    expect(page.code).toContain("'table': { artifact: 'dialog-component', ref: tableRef, title: 'table' }")
  })

  it('弹窗标题优先取节点 intent.defaultTitle（与单独发射同一真源）', () => {
    const result = emitComposition(
      plan([table('users', { rowButtons: [{ key: 'edit', name: '编辑' }] }), dialog('edit', { defaultTitle: '编辑用户' })]),
    )
    const page = result.page!
    expect(page.code).toContain("'编辑用户'")
    expect(page.code).not.toContain("'编辑'")
  })

  it('页面 open 走运行时 expose（选项对象 / 返回值 / 宿主 onSuccess 由 useComposition 实现）', () => {
    const page = emitComposition(plan([table(), dialog()])).page!
    // 页面只暴露运行时给的 open；options 语义由 core 的 useComposition 单测锁定。
    expect(page.code).toContain('open: page.expose.open')
    expect(page.code).toContain("'edit': { artifact: 'dialog-component', ref: editRef, title: '编辑' }")
    expect(pageWires(page.code)).toContainEqual({
      from: { node: 'edit', channel: 'onSuccess' },
      to: { node: 'users', channel: 'refresh' },
    })
  })

  it('composable 弹窗：按返回值解构 open，带标题回落，无表格时成功升级为页面事件', () => {
    const result = emitComposition(
      plan([dialog('add', { mode: 'composable', composableName: 'useAddDialog' })]),
    )
    const page = result.page!
    expect(page.code).toContain("import { useAddDialog } from './add.tsx'")
    expect(page.code).toContain('const { open: openAdd } = useAddDialog()')
    expect(page.code).toContain("'add': { artifact: 'dialog-composable', open: openAdd, title: '新增' }")
    expect(pageWires(page.code)).toContainEqual({
      from: { node: 'add', channel: 'onSuccess' },
      to: { page: 'emit', event: 'success' },
    })
    expect(page.code).toContain("defineEmits(['success'])")
    expect(page.code).toContain('defineExpose({ open: page.expose.open })')
  })

  it('vue2：Options API 页面与 $refs 调用，不生成 script setup', () => {
    const result = emitComposition(
      plan([table(), form(), dialog()], { target: 'vue2' }),
    )
    const page = result.page!
    expect(page.code).toContain('<script lang="ts">')
    expect(page.code).not.toContain('script setup')
    expect(page.code).toContain('export default {')
    expect(page.code).toContain("this.$refs.editRef.open('编辑', payload.row, (data) => { this.$refs.usersRef.refresh() })")
    expect(page.code).toContain('<users ref="usersRef" @row-action="onRowAction" />')
    expect(page.code).toContain('open(id, options = {}) {')
    expect(page.code).toContain('return false')
    expect(page.code).toContain('return this.$refs.usersRef.reload(model)')
    expect(page.code).toContain('return this.$refs.usersRef.reload()')
  })

  it('文本与信封同源：每份代码都出现在文本里，信封身份自洽', () => {
    const result = emitComposition(plan([table(), form(), dialog()]))
    for (const file of result.files!) {
      expect(result.text).toContain(`## ${file.path}`)
      expect(result.text).toContain(file.code)
    }
    const env = result.envelope!
    expect(env.contract).toBe(COMPOSITION_CONTRACT_VERSION)
    expect(env.target).toBe('vue3')
    expect(env.nodes.map((n) => n.artifact)).toEqual(['table', 'form', 'dialog-component'])
    expect(env.wires).toEqual(result.wires)
    expect(env.faces).toEqual(result.faces)
    expect(env.fingerprint).toMatch(/^[0-9a-f]{16}$/)
    expect(Object.isFrozen(env)).toBe(true)
    // 同一份输入 → 同一指纹；改一个节点字段 → 指纹变
    const again = emitComposition(plan([table(), form(), dialog()]))
    expect(again.envelope!.fingerprint).toBe(env.fingerprint)
    const changed = emitComposition(
      plan([table('users', { rowButtons: [{ key: 'edit', name: '编辑' }] }), form(), dialog()]),
    )
    expect(changed.envelope!.fingerprint).not.toBe(env.fingerprint)
  })

  it('失败分支只有错误正文：没有文件、没有信封', () => {
    const result = emitComposition(plan([form('a'), form('b')]))
    expect(result.isError).toBe(true)
    expect(result.text).toMatch(/^Error composing page: /)
    expect(result.files).toBeUndefined()
    expect(result.envelope).toBeUndefined()
  })

  it('节点产物与单独发射逐字节一致（组合只重命名，不改片段）', () => {
    const result = emitComposition(plan([table(), dialog()]))
    const tableFile = result.files!.find((f) => f.path === 'users.vue')!
    const solo = emitComposition(plan([table()]))
    expect(tableFile.code).toBe(solo.files!.find((f) => f.path === 'users.vue')!.code)
  })
})

describe('composition@3 — 多弹窗 / 多表 / 显式接线 / behavior', () => {
  function plainTable(id: string, extra: Record<string, unknown> = {}, rowButtons: any[] = []) {
    return { id, plan: { scene: 'table' as const, intent: { fields: FIELDS, rowButtons, ...extra } } }
  }

  it('多弹窗：每个 dialog 一个 open 分派，行按钮各接各的', () => {
    const a = planComposition(
      plan([
        table('users', { rowButtons: [{ key: 'edit', name: '编辑' }, { key: 'view', name: '查看' }] }),
        dialog('edit'),
        dialog('view', { defaultTitle: '查看用户' }),
      ]),
    )
    expect(a.wires.filter((w) => w.from.channel === 'row-action')).toEqual([
      { from: { node: 'users', channel: 'row-action' }, to: { node: 'edit', channel: 'open' }, when: { rowAction: 'edit' } },
      { from: { node: 'users', channel: 'row-action' }, to: { node: 'view', channel: 'open' }, when: { rowAction: 'view' } },
    ])
    const page = emitComposition(
      plan([
        table('users', { rowButtons: [{ key: 'edit', name: '编辑' }, { key: 'view', name: '查看' }] }),
        dialog('edit'),
        dialog('view', { defaultTitle: '查看用户' }),
      ]),
    ).page!
    expect(page.code).toContain("'edit': { artifact: 'dialog-component', ref: editRef, title: '编辑' }")
    expect(page.code).toContain("'view': { artifact: 'dialog-component', ref: viewRef, title: '查看用户' }")
    expect(page.code).toContain("'查看用户'")
    expect(pageWires(page.code)).toContainEqual({
      from: { node: 'users', channel: 'row-action' },
      to: { node: 'view', channel: 'open' },
      when: { rowAction: 'view' },
    })
  })

  it('master-detail：显式接线把主表行数据传给明细表 reload(row)', () => {
    const master = { ...table('orders', { rowButtons: [{ key: 'view', name: '查看' }] }), role: 'master' }
    const detail = { ...plainTable('items'), role: 'detail' }
    const p = plan([master, detail], {
      wires: [
        {
          from: { node: 'orders', channel: 'row-action' },
          to: { node: 'items', channel: 'reload' },
          when: { rowAction: 'view' },
        },
      ],
    })
    const a = planComposition(p)
    expect(a.wires).toEqual([
      {
        from: { node: 'orders', channel: 'row-action' },
        to: { node: 'items', channel: 'reload' },
        when: { rowAction: 'view' },
      },
    ])
    expect(a.faces.expose).toEqual([
      'refresh',
      'reload',
      'ordersRefresh',
      'ordersReload',
      'itemsRefresh',
      'itemsReload',
    ])
    const page = emitComposition(p).page!
    // 多表：行按钮处理器按表 id → page.rowActionHandlers；只给真有行接线的表绑监听
    expect(page.code).toContain("@row-action=\"page.rowActionHandlers['orders']\"")
    expect(page.code).not.toContain("page.rowActionHandlers['items']")
    expect(pageWires(page.code)).toContainEqual({
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'items', channel: 'reload' },
      when: { rowAction: 'view' },
    })
    // master 别名 refresh/reload + 每表一对暴露面（与 faces.expose 同序）
    expect(page.code).toContain(
      'defineExpose({ refresh: page.expose.refresh, reload: page.expose.reload, ordersRefresh: page.expose.ordersRefresh, ordersReload: page.expose.ordersReload, itemsRefresh: page.expose.itemsRefresh, itemsReload: page.expose.itemsReload })',
    )
  })

  it('角色：多表页面里 form 查询/重置默认落到 role=master 的表', () => {
    const master = { ...table('orders', { rowButtons: [] }), role: 'master' }
    const detail = { ...plainTable('items'), role: 'detail' }
    const a = planComposition(plan([master, detail, form()]))
    expect(a.wires).toEqual([
      { from: { node: 'filter', channel: 'query' }, to: { node: 'orders', channel: 'reload' } },
      { from: { node: 'filter', channel: 'submit' }, to: { page: 'emit', event: 'save' } },
      { from: { node: 'filter', channel: 'reset' }, to: { node: 'orders', channel: 'reload' } },
    ])
  })

  it('多表且没有 master：不猜目标，查询/重置升级为页面事件', () => {
    const a = planComposition(plan([plainTable('orders'), plainTable('items'), form()]))
    expect(a.wires).toContainEqual({ from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'query' } })
    expect(a.wires).toContainEqual({ from: { node: 'filter', channel: 'reset' }, to: { page: 'emit', event: 'reset' } })
    expect(a.faces.expose).toEqual([
      'ordersRefresh',
      'ordersReload',
      'itemsRefresh',
      'itemsReload',
    ])
  })

  it('显式接线覆盖同 from 的派生接线（不重复、不静默）', () => {
    const a = planComposition(
      plan([table('users', { rowButtons: [] }), form(), plainTable('archive')], {
        wires: [{ from: { node: 'filter', channel: 'query' }, to: { node: 'archive', channel: 'reload' } }],
      }),
    )
    const queries = a.wires.filter((w) => w.from.channel === 'query')
    expect(queries).toEqual([{ from: { node: 'filter', channel: 'query' }, to: { node: 'archive', channel: 'reload' } }])
    const page = emitComposition(
      plan([table('users', { rowButtons: [] }), form(), plainTable('archive')], {
        wires: [{ from: { node: 'filter', channel: 'query' }, to: { node: 'archive', channel: 'reload' } }],
      }),
    ).page!
    expect(pageWires(page.code)).toContainEqual({
      from: { node: 'filter', channel: 'query' },
      to: { node: 'archive', channel: 'reload' },
    })
    expect(page.code).toContain("'archive': { artifact: 'table', ref: archiveRef, rowActions: [] }")
  })

  it('behavior=ui-only：只装配 UI 接线，数据通道全部升级为页面事件', () => {
    const p = plan([table(), form(), dialog()], { behavior: 'ui-only' })
    const a = planComposition(p)
    expect(a.behavior).toBe('ui-only')
    expect(a.wires).toEqual([
      { from: { node: 'users', channel: 'row-action' }, to: { node: 'edit', channel: 'open' }, when: { rowAction: 'edit' } },
      { from: { node: 'users', channel: 'row-action' }, to: { page: 'emit', event: 'row-action' }, when: { rowAction: 'remove' } },
      { from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'query' } },
      { from: { node: 'filter', channel: 'submit' }, to: { page: 'emit', event: 'save' } },
      { from: { node: 'filter', channel: 'reset' }, to: { page: 'emit', event: 'reset' } },
      { from: { node: 'edit', channel: 'onSuccess' }, to: { page: 'emit', event: 'success' } },
    ])
    expect(a.faces.emit).toEqual(['row-action', 'query', 'save', 'reset', 'success'])
    const page = emitComposition(p).page!
    // 行按钮 → 弹窗仍是 UI 接线；数据通道全部升级为页面事件（没有指向表格的 reload/refresh）
    const wires = pageWires(page.code)
    expect(wires).toContainEqual({
      from: { node: 'users', channel: 'row-action' },
      to: { node: 'edit', channel: 'open' },
      when: { rowAction: 'edit' },
    })
    expect(wires).toContainEqual({ from: { node: 'filter', channel: 'query' }, to: { page: 'emit', event: 'query' } })
    expect(wires).toContainEqual({ from: { node: 'filter', channel: 'reset' }, to: { page: 'emit', event: 'reset' } })
    expect(wires.some((w) => 'node' in w.to && w.to.node === 'users')).toBe(false)
  })

  it('信封带 behavior / roles，且指纹对它们敏感', () => {
    const p = plan([{ ...table(), role: 'master' }, form()], { behavior: 'data-wiring' })
    const env = emitComposition(p).envelope!
    expect(env.contract).toBe('es-plus.composition@3')
    expect(env.behavior).toBe('data-wiring')
    expect(env.roles).toEqual({ users: 'master' })
    const changed = emitComposition(plan([{ ...table(), role: 'master' }, form()], { behavior: 'ui-only' })).envelope!
    expect(changed.fingerprint).not.toBe(env.fingerprint)
  })
})

describe('composition@3 — 显式接线与角色校验', () => {
  const cases: Array<[string, () => unknown, RegExp]> = [
    [
      '未知通道',
      () =>
        planComposition(
          plan([table('users', { rowButtons: [] })], {
            wires: [{ from: { node: 'users', channel: 'nope' }, to: { page: 'emit', event: 'x' } }],
          }),
        ),
      /不存在的通道/,
    ],
    [
      '行动作接线缺 when',
      () =>
        planComposition(
          plan([table('users'), dialog('edit')], {
            wires: [{ from: { node: 'users', channel: 'row-action' }, to: { node: 'edit', channel: 'open' } }],
          }),
        ),
      /必须声明 when\.rowAction/,
    ],
    [
      '未知目标节点',
      () =>
        planComposition(
          plan([table('users', { rowButtons: [] })], {
            wires: [{ from: { node: 'users', channel: 'row-action' }, to: { node: 'ghost', channel: 'refresh' }, when: { rowAction: 'x' } }],
          }),
        ),
      /未知节点 "ghost"/,
    ],
    [
      '重复显式接线',
      () =>
        planComposition(
          plan([table('users', { rowButtons: [{ key: 'x', name: 'X' }] })], {
            wires: [
              { from: { node: 'users', channel: 'row-action' }, to: { page: 'emit', event: 'a' }, when: { rowAction: 'x' } },
              { from: { node: 'users', channel: 'row-action' }, to: { page: 'emit', event: 'b' }, when: { rowAction: 'x' } },
            ],
          }),
        ),
      /重复声明/,
    ],
    [
      '同场景重复角色',
      () =>
        planComposition(
          plan([
            { ...table('a', { rowButtons: [] }), role: 'master' },
            { ...table('b', { rowButtons: [] }), role: 'master' },
          ]),
        ),
      /都声明了 role="master"/,
    ],
    ['非法 behavior', () => planComposition(plan([table()], { behavior: 'auto' as any })), /behavior="auto" 非法/],
  ]
  for (const [name, run, re] of cases) {
    it(name, () => {
      expect(run).toThrow(re)
    })
  }
})

/**
 * P11 复核 —— 显式接线只承诺页面真的调得动的东西。
 *
 * 这组用例挡的是三类「编译得过、行为悄悄错」：幽灵页面事件、指向无 ref 节点的
 * 接线（form / composable 弹窗）、以及指向未声明行按钮的死分支。每一条都源自
 * 对 `emitComposition` 产物逐行核对的结果，不是假设。
 */
describe('composition@3 复核 — 可调用性 / 幽灵事件 / 死分支', () => {
  it('显式接线覆盖派生页面事件后，faces.emit 不再留下幽灵事件', () => {
    const p = plan([table('users', { rowButtons: [] }), form()], {
      wires: [{ from: { node: 'filter', channel: 'submit' }, to: { page: 'emit', event: 'saved' } }],
    })
    const a = planComposition(p)
    expect(a.faces.emit).toEqual(['saved'])
    const page = emitComposition(p).page!
    expect(page.code).toContain("defineEmits(['saved'])")
    expect(pageWires(page.code)).toContainEqual({
      from: { node: 'filter', channel: 'submit' },
      to: { page: 'emit', event: 'saved' },
    })
    expect(page.code).not.toContain("emit('save',")
  })

  it('表单节点生成模板 ref：onSuccess → resetFields 真的可调用', () => {
    const p = plan([form(), dialog('edit')], {
      wires: [{ from: { node: 'edit', channel: 'onSuccess' }, to: { node: 'filter', channel: 'resetFields' } }],
    })
    const page = emitComposition(p).page!
    expect(page.code).toContain('const filterRef = ref(null)')
    expect(page.code).toContain('ref="filterRef"')
    expect(pageWires(page.code)).toContainEqual({
      from: { node: 'edit', channel: 'onSuccess' },
      to: { node: 'filter', channel: 'resetFields' },
    })

    const vue2 = emitComposition(
      plan([form(), dialog('edit')], {
        target: 'vue2',
        wires: [{ from: { node: 'edit', channel: 'onSuccess' }, to: { node: 'filter', channel: 'resetFields' } }],
      }),
    ).page!
    expect(vue2.code).toContain('ref="filterRef"')
    expect(vue2.code).toContain('this.$refs.filterRef.resetFields()')
  })

  it('行按钮接线按目标通道发射：close 不再是 open 的复制品', () => {
    const p = plan([table('users', { rowButtons: [{ key: 'dismiss', name: '关闭' }] }), dialog('edit')], {
      wires: [
        {
          from: { node: 'users', channel: 'row-action' },
          to: { node: 'edit', channel: 'close' },
          when: { rowAction: 'dismiss' },
        },
      ],
    })
    const page = emitComposition(p).page!
    const wires = pageWires(page.code)
    expect(wires).toContainEqual({
      from: { node: 'users', channel: 'row-action' },
      to: { node: 'edit', channel: 'close' },
      when: { rowAction: 'dismiss' },
    })
    expect(wires.some((w) => 'node' in w.to && w.to.channel === 'open')).toBe(false)
    expect(page.code).not.toContain("editRef.value?.open('编辑', payload.row")
  })

  const rejects: Array<[string, () => unknown, RegExp]> = [
    [
      '行按钮接线指向未声明的 key（死分支）',
      () =>
        planComposition(
          plan([table('users')], {
            wires: [
              {
                from: { node: 'users', channel: 'row-action' },
                to: { page: 'emit', event: 'x' },
                when: { rowAction: 'ghost' },
              },
            ],
          }),
        ),
      /rowButtons 只有 \[edit\/remove\]/,
    ],
    [
      '接线目标不是可调用通道（form.model 是数据）',
      () =>
        planComposition(
          plan([table('users'), form()], {
            wires: [
              {
                from: { node: 'users', channel: 'row-action' },
                to: { node: 'filter', channel: 'model' },
                when: { rowAction: 'edit' },
              },
            ],
          }),
        ),
      /不是可调用通道/,
    ],
    [
      'composable 弹窗没有模板 ref，不能被接线调用',
      () =>
        planComposition(
          plan(
            [
              dialog('edit', { mode: 'composable', composableName: 'useEdit' }),
              dialog('view', { mode: 'composable', composableName: 'useView' }),
            ],
            {
              wires: [{ from: { node: 'edit', channel: 'onSuccess' }, to: { node: 'view', channel: 'open' } }],
            },
          ),
        ),
      /composable 弹窗/,
    ],
    [
      'open 只接受 row-action 源（需要标题与行数据）',
      () =>
        planComposition(
          plan([form(), dialog('edit')], {
            wires: [{ from: { node: 'filter', channel: 'submit' }, to: { node: 'edit', channel: 'open' } }],
          }),
        ),
      /open 需要标题与行数据/,
    ],
    [
      'to 不能同时给 node 与 page',
      () =>
        planComposition(
          plan([dialog('edit')], {
            wires: [
              {
                from: { node: 'edit', channel: 'onSuccess' },
                to: { node: 'edit', channel: 'close', page: 'emit', event: 'x' } as any,
              },
            ],
          }),
        ),
      /不能同时给 node 与 page/,
    ],
    [
      'to.page 必须是字面量 emit',
      () =>
        planComposition(
          plan([dialog('edit')], {
            wires: [{ from: { node: 'edit', channel: 'onSuccess' }, to: { page: 'send', event: 'x' } as any }],
          }),
        ),
      /必须是字面量 'emit'/,
    ],
    [
      'wire 的未知键不静默忽略',
      () =>
        planComposition(
          plan([dialog('edit')], {
            wires: [
              { from: { node: 'edit', channel: 'onSuccess' }, to: { page: 'emit', event: 'x' }, label: '保存后' } as any,
            ],
          }),
        ),
      /含未知键 "label"/,
    ],
  ]
  for (const [name, run, re] of rejects) {
    it(name, () => {
      expect(run).toThrow(re)
    })
  }
})

describe('composition@3 复核 — 主从参数映射与 behavior 改名', () => {
  const masterDetail = (wires: any[]) =>
    plan([table('orders', { rowButtons: [{ key: 'view', name: '查看' }] }), table('items')], {
      behavior: 'ui-only',
      wires,
    })

  it('to.model 只把声明的行字段映射进 reload(model)，不再整行倒进查询参数', () => {
    const p = masterDetail([
      {
        from: { node: 'orders', channel: 'row-action' },
        to: { node: 'items', channel: 'reload', model: { orderId: '$row.id' } },
        when: { rowAction: 'view' },
      },
    ])
    const page = emitComposition(p).page!
    expect(pageWires(page.code)).toContainEqual({
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'items', channel: 'reload', model: { orderId: '$row.id' } },
      when: { rowAction: 'view' },
    })
    // 映射由运行时按内嵌 wires 执行，页面不再内联 payload.row?.id
    expect(page.code).not.toContain('payload.row')
    // 信封里保留映射声明（宿主可据此重建请求）
    expect(emitComposition(p).envelope!.wires[0].to).toEqual({
      node: 'items',
      channel: 'reload',
      model: { orderId: '$row.id' },
    })
  })

  it('省略 to.model 时保持整行透传（@3 早期行为不变）', () => {
    const p = masterDetail([
      {
        from: { node: 'orders', channel: 'row-action' },
        to: { node: 'items', channel: 'reload' },
        when: { rowAction: 'view' },
      },
    ])
    expect(pageWires(emitComposition(p).page!.code)).toContainEqual({
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'items', channel: 'reload' },
      when: { rowAction: 'view' },
    })
  })

  it('to.model 只接受 row-action 源 + reload 目标 + 单层 $row.<字段>', () => {
    const wire = (to: any) =>
      masterDetail([{ from: { node: 'orders', channel: 'row-action' }, to, when: { rowAction: 'view' } }])
    expect(() =>
      planComposition(wire({ node: 'items', channel: 'refresh', model: { orderId: '$row.id' } })),
    ).toThrow(/只适用于 reload 通道/)
    expect(() => planComposition(wire({ node: 'items', channel: 'reload', model: { orderId: 'id' } }))).toThrow(
      /必须是 '\$row\.<字段>'/,
    )
    expect(() => planComposition(wire({ node: 'items', channel: 'reload', model: {} }))).toThrow(/不能为空对象/)
  })

  it('behavior 的默认值是 data-wiring，旧名 crud-requests 被拒绝', () => {
    const env = emitComposition(plan([table('users'), form()])).envelope!
    expect(env.behavior).toBe('data-wiring')
    expect(() => planComposition(plan([table('users')], { behavior: 'crud-requests' as any }))).toThrow(
      /只支持 data-wiring \/ ui-only/,
    )
  })

  it('没有行按钮接线的表不绑定 @row-action（不生成指向未定义方法的监听）', () => {
    const r = emitComposition(plan([table('orders'), table('items', { rowButtons: [] })]))
    expect(r.isError).toBeFalsy()
    const code = r.page!.code
    // 主表有行按钮 → 模板绑定到 rowActionHandlers['orders']。
    expect(code).toContain("@row-action=\"page.rowActionHandlers['orders']\"")
    // 明细表没有任何行按钮接线 → 不绑定监听（否则 Vue 运行期告警）。
    expect(code).not.toContain("page.rowActionHandlers['items']")
  })

  it('多表且无 master 时明确告警：派生数据接线已升级为页面事件', () => {
    const r = emitComposition(plan([table('orders'), table('items')]))
    expect(r.isError).toBeFalsy()
    expect(r.envelope!.warnings.join('\n')).toMatch(/没有声明 role: 'master'/)
    // 告警必须点名**页面真的暴露的方法**：节点 id 是 kebab-case，暴露面是 camelCase。
    // 写 `<id>Refresh` 会让宿主拼出 `order-listRefresh` 这种不存在的方法。
    const kebab = emitComposition(plan([table('order-list'), table('order-items')]))
    const warning = kebab.envelope!.warnings.join('\n')
    expect(warning).toContain('orderListRefresh / orderListReload')
    expect(warning).toContain('orderItemsRefresh / orderItemsReload')
    expect(warning).not.toContain('<id>')
    for (const name of ['orderListRefresh', 'orderListReload', 'orderItemsRefresh', 'orderItemsReload']) {
      expect(kebab.envelope!.faces.expose).toContain(name)
    }
    // 声明 master 后告警消失（数据接线有唯一默认表）。
    const withMaster = emitComposition(plan([{ ...table('orders'), role: 'master' }, table('items')]))
    expect(withMaster.envelope!.warnings.join('\n')).not.toMatch(/没有声明 role: 'master'/)
    // ui-only 本来就把数据通道全部交给宿主，不重复告警。
    const uiOnly = emitComposition(plan([table('orders'), table('items')], { behavior: 'ui-only' }))
    expect(uiOnly.envelope!.warnings.join('\n')).not.toMatch(/没有声明 role: 'master'/)
  })

  it('表单按钮不可达的接线必须告警（buttons 决定片段真的会发哪些事件）', () => {
    // 缺省 buttons:'none'：片段不渲染任何按钮，query/submit/reset 都不会发生，
    // 派生出来的三根线全是死分支。
    const none = emitComposition(plan([table(), form('filter', { buttons: undefined })]))
    expect(none.isError).toBeFalsy()
    const wNone = none.envelope!.warnings.join('\n')
    expect(wNone).toMatch(/buttons:'none'（缺省）/)
    expect(wNone).toContain('不渲染任何按钮')
    for (const channel of ['query', 'submit', 'reset']) expect(wNone).toContain(channel)
    // 告警必须给出**可执行的**恢复办法（而不是只说「接不上」）。
    expect(wNone).toContain("buttons:'query'")
    expect(wNone).toContain("buttons:'submit'")

    // buttons:'query' 只发 query/reset：派生的 submit→save 是死分支。
    const query = emitComposition(plan([table(), form()]))
    const wQuery = query.envelope!.warnings.join('\n')
    expect(wQuery).toMatch(/buttons:'query'/)
    expect(wQuery).toContain('submit 的接线永远不会被触发')
    expect(wQuery).not.toContain('query 的接线永远不会被触发')
    expect(wQuery).not.toContain('reset 的接线永远不会被触发')

    // buttons:'submit' 只发 submit/reset：查询走不通；提交/重置不告警。
    const submit = emitComposition(plan([table(), form('filter', { buttons: 'submit' })]))
    const wSubmit = submit.envelope!.warnings.join('\n')
    expect(wSubmit).toContain('query 的接线永远不会被触发')
    expect(wSubmit).not.toContain('submit 的接线永远不会被触发')
    expect(wSubmit).not.toContain('reset 的接线永远不会被触发')
  })
})

describe('composition — 出处（es-plus.composition-source@1）', () => {
  it('产物带出处，读回后原样重放 → 逐字节相同', async () => {
    const { readCompositionSource, COMPOSITION_SOURCE_CONTRACT } = await import('../src/page-source.js')
    const p = plan([table(), form(), dialog()])
    const first = emitComposition(p)
    const page = first.page!
    expect(page.code).toContain('// __esPlusCompositionSource: ')

    const read = readCompositionSource(page.code)
    expect(read.kind).toBe('ok')
    if (read.kind !== 'ok') return
    expect(read.source.contract).toBe(COMPOSITION_SOURCE_CONTRACT)
    expect(read.source.plan).toEqual(JSON.parse(JSON.stringify(p)))

    const again = emitComposition(read.source.plan as unknown as CompositionPlan)
    expect(again.page!.code).toBe(page.code)
  })

  it('没有出处 → absent（调用方继续按页面出处读），坏出处 → error（不许退回猜）', async () => {
    const { readCompositionSource } = await import('../src/page-source.js')
    expect(readCompositionSource('<template><div /></template>').kind).toBe('absent')
    const bad = readCompositionSource('// __esPlusCompositionSource: { not json')
    expect(bad.kind).toBe('error')
    const wrongVersion = readCompositionSource(
      '// __esPlusCompositionSource: {"contract":"es-plus.composition-source@0","plan":{}}',
    )
    expect(wrongVersion.kind).toBe('error')
    if (wrongVersion.kind === 'error') expect(wrongVersion.error).toContain('composition-source@0')
  })
})
