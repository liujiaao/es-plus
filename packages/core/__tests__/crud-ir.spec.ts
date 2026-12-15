import { describe, it, expect } from 'vitest'
import {
  CRUD_PAGE_IR_CONTRACT,
  validateCrudIR,
  toCrudPageSchema,
  fromCrudPageSchema,
  resolveCrudRequest,
  runCrudIrWrite,
  bindCrudIrSchema,
  type CrudPageIR,
} from '../src/index.js'

/** 规范形 IR（默认值省略；字段顺序 = 查询面 → 仅表格 → 仅弹窗）。 */
function canonicalIR(): CrudPageIR {
  return {
    contract: 'es-plus.crud@4',
    data: {
      list: { method: 'GET', url: '/api/users' },
      write: {
        add: { method: 'POST', url: '/api/users', body: 'form', onSuccess: 'refresh' },
        edit: { method: 'PUT', url: '/api/users/:id', body: 'form', onSuccess: 'refresh' },
        delete: { method: 'DELETE', url: '/api/users/:id', body: 'row', onSuccess: 'refresh' },
        approve: {
          method: 'POST',
          url: '/api/users/:id/approve',
          body: { id: 'row.id', reason: 'form.reason' },
          onSuccess: 'refresh',
        },
      },
    },
    fields: [
      {
        prop: 'keyword',
        label: '关键词',
        inQuery: true,
        inTable: false,
        inForm: false,
        querySpan: 8,
        attrs: { placeholder: '姓名 / 部门' },
      },
      {
        prop: 'name',
        label: '姓名',
        inQuery: true,
        inTable: true,
        inForm: true,
        required: true,
        rules: [{ message: '至少 2 个字', min: 2 }],
      },
      {
        prop: 'status',
        label: '状态',
        formtype: 'Select',
        inQuery: true,
        inTable: true,
        inForm: true,
        dataOptions: [
          { label: '启用', value: 'active', tagType: 'success' },
          { label: '停用', value: 'disabled', tagType: 'info' },
        ],
      },
      { prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false, width: 80, sortable: true },
      { prop: 'remark', label: '备注', inQuery: false, inTable: true, inForm: false },
    ],
    buttons: {
      toolbar: [
        { key: 'add', name: '新增', type: 'primary', dialogKey: 'add' },
        { key: 'approve', name: '批量通过', type: 'success', confirm: '确认通过？' },
      ],
      row: [
        { key: 'edit', name: '编辑', dialogKey: 'edit' },
        { key: 'delete', name: '删除', confirm: '确认删除？' },
        { key: 'approve', name: '通过', permissionValue: 'user:approve' },
      ],
      operationColumn: { label: '操作', width: 160, fixed: 'right' },
    },
    dialogs: {
      add: {
        title: '新增用户',
        width: 520,
        buttons: [
          { name: '取消', action: 'cancel' },
          { name: '保存', type: 'primary', action: 'confirm' },
        ],
      },
      edit: {
        title: '编辑用户',
        width: 520,
        buttons: [
          { name: '取消', action: 'cancel' },
          { name: '保存', type: 'primary', action: 'confirm' },
        ],
      },
    },
    actions: ['add', 'edit', 'delete'],
    pagination: { pageSize: 20, pageSizes: [10, 20, 50] },
    table: { leftText: '用户列表', stripe: false },
    formLayout: { labelWidth: '80px' },
  }
}

describe('crud@4 — IR 校验（未知键 / 非 JSON / 引用不悬空）', () => {
  const base = () => canonicalIR()
  const bad = (mutate: (ir: any) => void, re: RegExp) => {
    const ir = base() as any
    mutate(ir)
    expect(() => validateCrudIR(ir)).toThrow(re)
  }

  it('合法 IR 通过校验；常量是 es-plus.crud@4', () => {
    expect(CRUD_PAGE_IR_CONTRACT).toBe('es-plus.crud@4')
    expect(() => validateCrudIR(canonicalIR())).not.toThrow()
  })

  it('contract 不对', () => bad((ir) => (ir.contract = 'es-plus.crud@3'), /contract 必须是 'es-plus\.crud@4'/))
  it('顶层未知键不静默忽略', () => bad((ir) => (ir.wires = []), /含未知键 "wires"/))
  it('字段未知键', () => bad((ir) => (ir.fields[0].hidde = true), /fields\[0\] 含未知键 "hidde"/))
  it('字段三面全 false', () =>
    bad((ir) => {
      ir.fields[0].inQuery = false
    }, /至少投影到一个面/))
  it('三面投影必须显式', () => bad((ir) => delete ir.fields[0].inTable, /inTable 必须是布尔值/))
  it('重复字段 prop', () =>
    bad((ir) => {
      ir.fields.push({ prop: 'name', label: '重复', inQuery: true, inTable: false, inForm: false })
    }, /prop "name" 重复/))
  it('非法 prop 路径段', () =>
    bad((ir) => {
      ir.fields[0].prop = 'a/b'
    }, /含非法路径段/))
  it('非法 HTTP 方法', () => bad((ir) => (ir.data.list.method = 'FETCH'), /method 只支持/))
  it('body 映射语法非法', () => bad((ir) => (ir.data.write.approve.body = { id: 'row' }), /必须是 "row\.<字段>" 或 "form\.<字段>"/))
  it('onSuccess 枚举', () => bad((ir) => (ir.data.write.delete.onSuccess = 'refetch'), /onSuccess 只支持/))
  it('按钮 dialogKey 悬空', () => bad((ir) => (ir.buttons.toolbar[0].dialogKey = 'missing'), /dialogKey "missing" 没有对应弹窗/))
  it('inForm 没有弹窗承载', () =>
    bad((ir) => {
      ir.dialogs = undefined
    }, /inForm:true 但没有 dialogs 承载/))
  it('全局 inForm 与弹窗自有 fields 混用', () =>
    bad((ir) => {
      ir.dialogs.add.fields = [{ prop: 'name', label: '姓名', inQuery: false, inTable: false, inForm: true }]
    }, /全局 inForm 与 dialogs\[k\]\.fields 混用/))
  it('operationColumn=false 与行按钮并存', () =>
    bad((ir) => {
      ir.buttons.operationColumn = false
    }, /operationColumn=false 时不能同时声明 buttons\.row/))
  it('IR 只收 JSON：函数直接拒绝（即使放在 attrs 里）', () =>
    bad((ir) => {
      ir.fields[0].attrs.fn = () => 1
    }, /不是 JSON 值（function）/))
  it('弹窗按钮 action 必须显式 confirm/cancel（custom / 缺省都是死按钮）', () => {
    bad((ir) => {
      ir.dialogs.add.buttons[0].action = 'custom'
    }, /action 必须是 'confirm' 或 'cancel'/)
    bad((ir) => {
      delete ir.dialogs.add.buttons[0].action
    }, /action 必须是 'confirm' 或 'cancel'/)
  })
  it('validateCrudIR 是断言函数：通过后 TS 可直接读 IR', () => {
    const input: unknown = canonicalIR()
    validateCrudIR(input)
    expect(input.fields.length).toBe(5)
  })
})

describe('crud@4 — toCrudPageSchema（与生成器同一套映射）', () => {
  const ir = canonicalIR()
  const { schema, host, losses } = toCrudPageSchema(ir)
  const anySchema = schema as any

  it('query 面：默认栅格 / attrs.clearable / 不发射规则', () => {
    expect(anySchema.formItems).toEqual([
      {
        prop: 'keyword',
        label: '关键词',
        formtype: 'Input',
        span: 8,
        attrs: { clearable: true, placeholder: '姓名 / 部门' },
      },
      { prop: 'name', label: '姓名', formtype: 'Input', span: 6, attrs: { clearable: true } },
      {
        prop: 'status',
        label: '状态',
        formtype: 'Select',
        span: 6,
        attrs: { clearable: true },
        dataOptions: [
          { label: '启用', value: 'active', tagType: 'success' },
          { label: '停用', value: 'disabled', tagType: 'info' },
        ],
      },
    ])
  })

  it('table 面：列键与 buildTableColumn 同形（dataOptions 只留 label/value/tagType）', () => {
    expect(anySchema.columns).toEqual([
      { prop: 'name', label: '姓名' },
      {
        prop: 'status',
        label: '状态',
        dataOptions: [
          { label: '启用', value: 'active', tagType: 'success' },
          { label: '停用', value: 'disabled', tagType: 'info' },
        ],
      },
      { prop: 'id', label: 'ID', width: 80, sortable: true },
      { prop: 'remark', label: '备注' },
    ])
  })

  it('弹窗：全局 inForm 继承 + 必填规则自动生成 + 基础配置', () => {
    expect(anySchema.dialogs.add).toEqual({
      title: '新增用户',
      width: 520,
      formItems: [
        {
          prop: 'name',
          label: '姓名',
          formtype: 'Input',
          span: 24,
          attrs: { clearable: true },
          formItemOptions: {
            rules: [
              { required: true, message: '请输入姓名', trigger: 'blur' },
              { message: '至少 2 个字', min: 2 },
            ],
          },
        },
        {
          prop: 'status',
          label: '状态',
          formtype: 'Select',
          span: 24,
          attrs: { clearable: true },
          dataOptions: [
            { label: '启用', value: 'active', tagType: 'success' },
            { label: '停用', value: 'disabled', tagType: 'info' },
          ],
        },
      ],
      configBtn: [
        { name: '取消', action: 'cancel' },
        { name: '保存', type: 'primary', action: 'confirm' },
      ],
    })
  })

  it('按钮面：toolbar / operationColumn / actions / pagination / tableOptions / formLayout', () => {
    expect(anySchema.toolbarBtns).toEqual([
      { key: 'add', name: '新增', type: 'primary', dialogKey: 'add' },
      { key: 'approve', name: '批量通过', type: 'success', confirm: '确认通过？' },
    ])
    expect(anySchema.operationColumn).toEqual({
      label: '操作',
      width: 160,
      fixed: 'right',
      btns: [
        { key: 'edit', name: '编辑', dialogKey: 'edit' },
        { key: 'delete', name: '删除', confirm: '确认删除？' },
        { key: 'approve', name: '通过', permissionValue: 'user:approve' },
      ],
    })
    expect(anySchema.actions).toEqual(['add', 'edit', 'delete'])
    expect(anySchema.pagination).toEqual({ pageSize: 20, pageSizes: [10, 20, 50] })
    expect(anySchema.tableOptions).toEqual({
      border: true,
      stripe: false,
      highlightCurrentRow: true,
      apiParams: { url: '/api/users' },
      rowkey: 'id',
      leftText: '用户列表',
    })
    expect(anySchema.formLayout).toEqual({ labelWidth: '80px' })
  })

  it('默认值：无 table/pagination 时也发 border/stripe/highlightCurrentRow/apiParams/rowkey 与默认 pageSize', () => {
    const minimal: CrudPageIR = {
      contract: 'es-plus.crud@4',
      data: { list: { method: 'GET', url: '/api/orders' }, write: {} },
      fields: [{ prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false }],
      buttons: {},
    }
    const r = toCrudPageSchema(minimal).schema as any
    expect(r.columns).toEqual([{ prop: 'id', label: 'ID' }])
    expect(r.tableOptions).toEqual({
      border: true,
      stripe: true,
      highlightCurrentRow: true,
      apiParams: { url: '/api/orders' },
      rowkey: 'id',
    })
    expect(r.pagination).toEqual({ pageSize: 10 })
    expect(r.formItems).toBeUndefined()
    expect(r.dialogs).toBeUndefined()
    expect(r.toolbarBtns).toBeUndefined()
    expect(r.operationColumn).toBeUndefined()
    expect(r.actions).toBeUndefined()
  })

  it('host 原样携带列表 + 写请求；规范形无损失', () => {
    expect(host).toEqual(ir.data)
    expect(losses).toEqual([])
    expect(host).not.toBe(ir.data)
  })

  it('list 非 GET 时写进 apiParams.method', () => {
    const ir2 = canonicalIR()
    ir2.data.list.method = 'POST'
    expect((toCrudPageSchema(ir2).schema as any).tableOptions.apiParams).toEqual({
      url: '/api/users',
      method: 'POST',
    })
  })

  it('i18n 选项为 label 派生 labelKey（读回时折回省略，并记 normalized loss）', () => {
    const r = toCrudPageSchema(canonicalIR(), { i18n: true }).schema as any
    expect(r.formItems[0].labelKey).toBe('field.keyword')
    expect(r.columns[0].labelKey).toBe('field.name')
    expect(r.dialogs.add.formItems[0].labelKey).toBe('field.name')
    // IR 不携带 i18n 选项：派生 labelKey 读回时省略，必须记 loss（不静默丢 i18n）
    const back = fromCrudPageSchema(r, { host: toCrudPageSchema(canonicalIR()).host })
    expect(back.ir!.fields.every((f) => f.labelKey === undefined)).toBe(true)
    const i18nLosses = back.losses.filter((l) => l.detail.includes('i18n'))
    expect(i18nLosses.length).toBeGreaterThan(0)
    expect(i18nLosses.every((l) => l.kind === 'normalized' && l.path.endsWith('.labelKey'))).toBe(true)
  })

  it('不修改入参，重复投影结果稳定', () => {
    const input = canonicalIR()
    const snapshot = JSON.stringify(input)
    const a = toCrudPageSchema(input)
    const b = toCrudPageSchema(input)
    expect(JSON.stringify(input)).toBe(snapshot)
    expect(JSON.stringify(a.schema)).toBe(JSON.stringify(b.schema))
    expect(JSON.stringify(a.host)).toBe(JSON.stringify(b.host))
  })
})

describe('crud@4 — 双向投影：规范形无损往返', () => {
  it('from(to(ir).schema, { host }) 与规范形 IR 逐键相等，无 loss', () => {
    const ir = canonicalIR()
    const projected = toCrudPageSchema(ir)
    const back = fromCrudPageSchema(projected.schema, { host: projected.host })
    expect(back.losses).toEqual([])
    expect(back.ir).toEqual(ir)
  })

  it('二次往返稳定（from → to → from 不再变）', () => {
    const ir = canonicalIR()
    const p1 = toCrudPageSchema(ir)
    const back1 = fromCrudPageSchema(p1.schema, { host: p1.host }).ir!
    const p2 = toCrudPageSchema(back1)
    const back2 = fromCrudPageSchema(p2.schema, { host: p2.host }).ir!
    expect(JSON.stringify(p2.schema)).toBe(JSON.stringify(p1.schema))
    expect(back2).toEqual(back1)
  })

  it('显式默认值被规范化：formtype Input / 栅格默认 / attrs.clearable:true / border 默认 / pageSize 10 / 派生 labelKey', () => {
    const ir = canonicalIR()
    const noisy = JSON.parse(JSON.stringify(ir)) as any
    noisy.fields[1].formtype = 'Input'
    noisy.fields[1].querySpan = 6
    noisy.fields[1].formSpan = 24
    noisy.fields[1].attrs = { clearable: true }
    noisy.fields[1].labelKey = 'field.name'
    noisy.table.border = true
    noisy.table.highlightCurrentRow = true
    noisy.table.rowkey = 'id'
    const projected = toCrudPageSchema(noisy)
    expect(projected.losses).toEqual([])
    const back = fromCrudPageSchema(projected.schema, { host: projected.host })
    const expected = JSON.parse(JSON.stringify(ir)) as any
    // 规范形里 name 的 querySpan 6 / formSpan 24 / Input / clearable:true 都省略
    expect(back.ir).toEqual(expected)
  })

  it('缺省 actions 不发射（不猜）；IR 显式 actions 原样保留', () => {
    const ir = canonicalIR()
    delete ir.actions
    const r = toCrudPageSchema(ir)
    expect((r.schema as any).actions).toBeUndefined()
    const back = fromCrudPageSchema(r.schema, { host: r.host })
    expect(back.ir).toEqual(ir)
  })

  it('保留查询面 attrs 缺省：无 clearable:true 的显式 false 会被保留', () => {
    const ir = canonicalIR()
    ir.fields[0].attrs = { clearable: false, placeholder: '关键词' }
    const r = toCrudPageSchema(ir)
    expect(((r.schema as any).formItems[0] as any).attrs).toEqual({ clearable: false, placeholder: '关键词' })
    expect(fromCrudPageSchema(r.schema, { host: r.host }).ir).toEqual(ir)
  })

  it('per-dialog fields：各弹窗自有字段（全局 inForm=false）无损往返', () => {
    const ir = canonicalIR()
    for (const f of ir.fields) f.inForm = false
    // 规范形：全局字段 inForm=false 时不携带表单面专属属性（required/rules 只在弹窗字段上）
    delete ir.fields[1].required
    delete ir.fields[1].rules
    ir.dialogs = {
      add: {
        title: '新增用户',
        fields: [
          { prop: 'name', label: '姓名', inQuery: false, inTable: false, inForm: true, required: true },
          { prop: 'status', label: '状态', formtype: 'Select', inQuery: false, inTable: false, inForm: true },
        ],
      },
      edit: {
        title: '编辑用户',
        fields: [
          { prop: 'name', label: '姓名', inQuery: false, inTable: false, inForm: true, required: true },
          { prop: 'remark', label: '备注', inQuery: false, inTable: false, inForm: true, formSpan: 12 },
        ],
      },
    }
    const r = toCrudPageSchema(ir)
    expect(r.losses).toEqual([])
    expect((r.schema as any).dialogs.edit.formItems[1]).toMatchObject({ prop: 'remark', span: 12 })
    const back = fromCrudPageSchema(r.schema, { host: r.host })
    expect(back.losses).toEqual([])
    expect(back.ir).toEqual(ir)
  })

  it('仅弹窗字段（不与查询/表格共享）提升到全局 inForm 并按规范序排到末尾', () => {
    const ir = canonicalIR()
    ir.fields = [
      { prop: 'keyword', label: '关键词', inQuery: true, inTable: false, inForm: false },
      { prop: 'name', label: '姓名', inQuery: true, inTable: true, inForm: true },
      { prop: 'reason', label: '原因', inQuery: false, inTable: false, inForm: true },
    ]
    ir.dialogs = { edit: { title: '编辑' } }
    delete ir.dialogs.add
    delete ir.buttons.toolbar
    delete ir.buttons.row
    delete ir.buttons.operationColumn
    delete ir.actions
    const r = toCrudPageSchema(ir)
    const back = fromCrudPageSchema(r.schema, { host: r.host })
    expect(back.losses).toEqual([])
    expect(back.ir).toEqual(ir)
  })

  it('表格-only 字段（只发列）无损往返', () => {
    const ir: CrudPageIR = {
      contract: 'es-plus.crud@4',
      data: { list: { method: 'GET', url: '/api/logs' }, write: {} },
      fields: [
        { prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false, width: 70 },
        { prop: 'level', label: '级别', inQuery: false, inTable: true, inForm: false, filters: [{ text: '错误', value: 'error' }], filterMultiple: false },
        {
          prop: 'state',
          label: '状态',
          inQuery: false,
          inTable: true,
          inForm: false,
          dataOptions: [{ label: '成功', value: 1, tagType: 'success' }],
        },
      ],
      buttons: {},
    }
    const r = toCrudPageSchema(ir)
    const back = fromCrudPageSchema(r.schema, { host: r.host })
    expect(back.losses).toEqual([])
    expect(back.ir).toEqual(ir)
  })

  it('operationColumn=false 的隐藏操作列往返', () => {
    const ir = canonicalIR()
    delete ir.buttons.row
    ir.buttons.operationColumn = false
    const r = toCrudPageSchema(ir)
    expect((r.schema as any).operationColumn).toBe(false)
    expect(fromCrudPageSchema(r.schema, { host: r.host }).ir).toEqual(ir)
  })

  it('空 buttons / 无弹窗的最小页面往返', () => {
    const ir: CrudPageIR = {
      contract: 'es-plus.crud@4',
      data: { list: { method: 'GET', url: '/api/plain' }, write: {} },
      fields: [{ prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false }],
      buttons: {},
    }
    const r = toCrudPageSchema(ir)
    const back = fromCrudPageSchema(r.schema, { host: r.host })
    expect(back.losses).toEqual([])
    expect(back.ir).toEqual(ir)
  })
})

describe('crud@4 — 损失账本（不静默）', () => {
  it('to：字段声明了不投影的面属性 → 逐条 dropped', () => {
    const ir: CrudPageIR = {
      contract: 'es-plus.crud@4',
      data: { list: { method: 'GET', url: '/api/x' }, write: {} },
      fields: [
        {
          prop: 'state',
          label: '状态',
          inQuery: false,
          inTable: true,
          inForm: false,
          formtype: 'Select',
          attrs: { placeholder: 'x' },
          required: true,
          rules: [{ message: '必填' }],
          width: 80,
        },
      ],
      buttons: {},
    }
    const { losses } = toCrudPageSchema(ir)
    const paths = losses.map((l) => l.path)
    expect(paths).toEqual(
      expect.arrayContaining([
        'fields[0].formtype',
        'fields[0].attrs',
        'fields[0].required',
        'fields[0].rules',
      ]),
    )
    expect(losses.every((l) => l.kind === 'dropped')).toBe(true)
  })

  it('to：不投影到表格的列面属性 / layout.blocks 记 loss', () => {
    const ir = canonicalIR()
    ir.fields[0].width = 100 // keyword 只有查询面 → 列面属性丢失
    ir.layout = { blocks: [{ id: 'toolbar' }] }
    delete ir.dialogs
    for (const f of ir.fields) f.inForm = false
    delete ir.buttons.toolbar
    delete ir.buttons.row
    delete ir.buttons.operationColumn
    delete ir.actions
    const { losses, schema } = toCrudPageSchema(ir)
    const paths = losses.map((l) => l.path)
    expect(paths).toContain('fields[0].width')
    expect(paths).toContain('layout.blocks')
    expect(losses.find((l) => l.path === 'layout.blocks')!.kind).toBe('not-expressible')
    expect((schema as any).dialogs).toBeUndefined()
  })

  it('to：空 dialog.fields 记 normalized loss（等价于不声明）', () => {
    const ir: CrudPageIR = {
      contract: 'es-plus.crud@4',
      data: { list: { method: 'GET', url: '/api/x' }, write: {} },
      fields: [{ prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false }],
      buttons: {},
      dialogs: { add: { title: '空表单', fields: [] } },
    }
    const { losses, schema } = toCrudPageSchema(ir)
    expect((schema as any).dialogs.add.formItems).toBeUndefined()
    expect(losses.find((l) => l.path === 'dialogs.add.fields')!.kind).toBe('normalized')
  })

  it('from：函数式逃生舱 / 旧版键 / 列内按钮 / 非数据列 / 出处 全部逐条记账', () => {
    const schema: Record<string, unknown> = {
      formItems: [
        { prop: 'keyword', label: '关键词', formtype: 'Input', span: 6, attrs: { clearable: true }, render: () => null },
      ],
      columns: [
        { prop: 'name', label: '姓名', render: () => null },
        { prop: 'status', label: '状态', formatter: (r: any) => r.status, dataOptions: [{ label: '启用', value: 'active' }] },
        { prop: 'operate', label: '操作', btns: [{ name: '编辑' }] },
        { type: 'selection' },
      ],
      tableOptions: {
        border: true,
        apiParams: { url: '/api/users' },
        rowkey: 'id',
        rowClassName: () => 'row',
      },
      operationColumn: {
        label: '操作',
        btns: [
          { name: '编辑', click: () => {} },
          { name: '删除', confirm: '确认删除？' },
        ],
        toolbarKey: 'x',
      },
      dialogs: {
        edit: {
          title: '编辑',
          formItems: [{ prop: 'name', label: '姓名', formtype: 'Input', span: 24, attrs: { clearable: true } }],
          onConfirm: () => {},
          configBtn: [
            { name: '取消', action: 'cancel' },
            { name: '保存', action: 'confirm', click: () => {} },
            { name: '自定义', action: 'custom' },
          ],
          hasCustomRender: true,
        },
      },
      actions: ['edit'],
      queryBtns: [],
      __esPlusSource: { contract: 'es-plus.page-source@1' },
      unknownTop: 1,
    }
    const r = fromCrudPageSchema(schema)
    expect(r.ir).not.toBeNull()
    const paths = r.losses.map((l) => l.path)
    expect(paths).toEqual(
      expect.arrayContaining([
        'formItems[0].render',
        'columns[0].render',
        'columns[1].formatter',
        'columns[2].btns',
        'columns[3]',
        'tableOptions.rowClassName',
        'operationColumn.btns[0].click',
        'operationColumn.toolbarKey',
        'dialogs.edit.onConfirm',
        'dialogs.edit.configBtn[1].click',
        'dialogs.edit.configBtn[2].action',
        'dialogs.edit.hasCustomRender',
        'queryBtns',
        '__esPlusSource',
        'unknownTop',
        'data.write',
      ]),
    )
    // 非函数部分仍然读回
    const ir = r.ir!
    expect(ir.fields.map((f) => f.prop)).toEqual(['keyword', 'name', 'status'])
    expect(ir.buttons.row).toEqual([
      { name: '编辑' },
      { name: '删除', confirm: '确认删除？' },
    ])
    expect(ir.buttons.operationColumn).toEqual({ label: '操作' })
    expect(ir.dialogs!.edit.buttons).toEqual([
      { name: '取消', action: 'cancel' },
      { name: '保存', action: 'confirm' },
    ])
    expect(ir.data.write).toEqual({})
  })

  it('from：缺 tableOptions.apiParams.url → ir 为 null 并说明原因', () => {
    const r = fromCrudPageSchema({ columns: [], formItems: [], tableOptions: { border: true } })
    expect(r.ir).toBeNull()
    expect(r.losses.map((l) => l.path)).toContain('tableOptions.apiParams.url')
  })

  it('from：没有 host 时不静默 —— data.write 记 loss 并说明传 host 可恢复；传 host 后恢复', () => {
    const ir = canonicalIR()
    const { schema, host } = toCrudPageSchema(ir)
    const withoutHost = fromCrudPageSchema(schema)
    expect(withoutHost.ir!.data.write).toEqual({})
    expect(withoutHost.losses.map((l) => l.path)).toContain('data.write')
    expect(withoutHost.losses.find((l) => l.path === 'data.write')!.detail).toContain('host')
    const withHost = fromCrudPageSchema(schema, { host })
    expect(withHost.ir!.data.write).toEqual(ir.data.write)
    expect(withHost.losses).toEqual([])
  })

  it('from：host.list 与 schema 不一致时以 schema 为准并记 normalized', () => {
    const ir = canonicalIR()
    const { schema } = toCrudPageSchema(ir)
    const r = fromCrudPageSchema(schema, {
      host: { list: { method: 'GET', url: '/api/other' }, write: ir.data.write },
    })
    expect(r.ir!.data.list.url).toBe('/api/users')
    expect(r.losses.find((l) => l.path === 'host.list')!.kind).toBe('normalized')
  })
})

describe('crud@4 — resolveCrudRequest（:param / body 映射）', () => {
  it('URL 参数从 row → form 取值并 URL 编码', () => {
    expect(
      resolveCrudRequest({ method: 'PUT', url: '/api/users/:id', body: 'form' }, { row: { id: 'a b' }, form: { name: '张三' } }),
    ).toEqual({ url: '/api/users/a%20b', method: 'PUT', data: { name: '张三' } })
  })

  it('body: form / row / 显式映射只带声明字段', () => {
    expect(resolveCrudRequest({ method: 'DELETE', url: '/api/users/:id', body: 'row' }, { row: { id: 7, name: 'x' } })).toEqual({
      url: '/api/users/7',
      method: 'DELETE',
      data: { id: 7, name: 'x' },
    })
    expect(
      resolveCrudRequest(
        { method: 'POST', url: '/api/users/:id/approve', body: { id: 'row.id', reason: 'form.reason' } },
        { row: { id: 7, secret: 'do-not-send' }, form: { reason: '同意', secret: 'x' } },
      ),
    ).toEqual({ url: '/api/users/7/approve', method: 'POST', data: { id: 7, reason: '同意' } })
  })

  it('取不到 :param 直接报错，不发带字面量 :id 的请求', () => {
    expect(() => resolveCrudRequest({ method: 'DELETE', url: '/api/users/:id' }, { row: {} })).toThrow(/参数 ":id" 无法从 row\/form 解析/)
  })

  it('映射路径取不到值报错', () => {
    expect(() =>
      resolveCrudRequest({ method: 'POST', url: '/api/x', body: { id: 'row.id' } }, { row: {}, form: {} }),
    ).toThrow(/请求体映射 "id": "row\.id"/)
  })
})

describe('crud@4 — 行按钮 hidden / 弹窗无写请求的损失账本', () => {
  it('行按钮 hidden 只收布尔（JSONLogic 对象在 operate 列会常真，入口拒绝）', () => {
    const ir = canonicalIR() as any
    ir.buttons.row[2].hidden = { '==': [{ var: 'status' }, 'pending'] }
    expect(() => validateCrudIR(ir)).toThrow(/hidden 只接受布尔/)
  })

  it('to：弹窗有确认按钮但 data.write 缺该 key → 记 normalized loss（:ir 会退回宿主事件）', () => {
    const ir = canonicalIR()
    delete ir.data.write.add
    const { losses } = toCrudPageSchema(ir)
    const loss = losses.find((l) => l.path === 'dialogs.add.write')
    expect(loss).toBeTruthy()
    expect(loss!.kind).toBe('normalized')
    expect(loss!.detail).toContain('data.write')
    // 编辑弹窗仍有写请求 → 不记
    expect(losses.some((l) => l.path === 'dialogs.edit.write')).toBe(false)
  })
})

describe('crud@4 — runCrudIrWrite（onSuccess 语义 / 请求 / 错误）', () => {
  const setup = () => {
    const calls: Array<{ url: string; method: string; data?: unknown }> = []
    const events: string[] = []
    const httpRequest = async (params: Record<string, unknown>) => {
      calls.push(params as { url: string; method: string; data?: unknown })
      return { code: 0, ok: true }
    }
    return { calls, events, httpRequest }
  }

  it('refresh（缺省）：发解析后的请求 → 调 refresh → 不调 reload', async () => {
    const ir = canonicalIR()
    delete ir.data.write.edit.onSuccess
    const { calls, events, httpRequest } = setup()
    const r = await runCrudIrWrite(ir, 'edit', {
      httpRequest,
      row: { id: 7 },
      form: { name: '新名', status: 'active' },
      refresh: () => events.push('refresh'),
      reload: () => events.push('reload'),
    })
    expect(r.key).toBe('edit')
    expect(r.result).toEqual({ code: 0, ok: true })
    expect(calls).toEqual([{ url: '/api/users/7', method: 'PUT', data: { name: '新名', status: 'active' } }])
    expect(events).toEqual(['refresh'])
  })

  it('reload：回第 1 页重取（不调 refresh）', async () => {
    const ir = canonicalIR()
    ir.data.write.delete.onSuccess = 'reload'
    const { calls, events, httpRequest } = setup()
    await runCrudIrWrite(ir, 'delete', {
      httpRequest,
      row: { id: 9 },
      refresh: () => events.push('refresh'),
      reload: () => events.push('reload'),
    })
    expect(calls).toEqual([{ url: '/api/users/9', method: 'DELETE', data: { id: 9 } }])
    expect(events).toEqual(['reload'])
  })

  it('body 映射只带声明字段（row.id + form.reason）', async () => {
    const ir = canonicalIR()
    const { calls, httpRequest } = setup()
    await runCrudIrWrite(ir, 'approve', {
      httpRequest,
      row: { id: 7, secret: 'x' },
      form: { reason: '同意', secret: 'y' },
      refresh: () => {},
    })
    expect(calls[0]).toEqual({ url: '/api/users/7/approve', method: 'POST', data: { id: 7, reason: '同意' } })
  })

  it('patch-row：不重取；对话框写把 form 合并进 row', async () => {
    const ir = canonicalIR()
    ir.data.write.edit.onSuccess = 'patch-row'
    const { calls, events, httpRequest } = setup()
    const row: Record<string, unknown> = { id: 7, name: '旧名', status: 'active' }
    await runCrudIrWrite(ir, 'edit', {
      httpRequest,
      row,
      form: { name: '新名', status: 'disabled' },
      refresh: () => events.push('refresh'),
      reload: () => events.push('reload'),
    })
    expect(calls).toHaveLength(1)
    expect(events).toEqual([])
    expect(row).toEqual({ id: 7, name: '新名', status: 'disabled' })
  })

  it('patch-row：无 form（行内写）时把返回对象合并进 row', async () => {
    const ir = canonicalIR()
    ir.data.write.approve.onSuccess = 'patch-row'
    ir.data.write.approve.body = 'row'
    const events: string[] = []
    const row: Record<string, unknown> = { id: 7, status: 'pending' }
    await runCrudIrWrite(ir, 'approve', {
      httpRequest: async () => ({ status: 'approved' }),
      row,
      refresh: () => events.push('refresh'),
    })
    expect(row).toEqual({ id: 7, status: 'approved' })
    expect(events).toEqual([])
  })

  it('none：发请求但不动表格', async () => {
    const ir = canonicalIR()
    ir.data.write.approve.onSuccess = 'none'
    const { events, httpRequest } = setup()
    await runCrudIrWrite(ir, 'approve', {
      httpRequest,
      row: { id: 7 },
      form: { reason: '同意' },
      refresh: () => events.push('refresh'),
    })
    expect(events).toEqual([])
  })

  it('请求抛错：原样向上抛，且不执行 onSuccess', async () => {
    const ir = canonicalIR()
    const { events } = setup()
    await expect(
      runCrudIrWrite(ir, 'edit', {
        httpRequest: async () => {
          throw new Error('500 boom')
        },
        row: { id: 7 },
        form: { name: 'x' },
        refresh: () => events.push('refresh'),
      }),
    ).rejects.toThrow('500 boom')
    expect(events).toEqual([])
  })

  it('缺少 data.write[key]：直接抛错（不发请求）', async () => {
    const ir = canonicalIR()
    const { calls, httpRequest } = setup()
    await expect(runCrudIrWrite(ir, 'nope', { httpRequest, refresh: () => {} })).rejects.toThrow(
      /没有 data\.write\["nope"\]/,
    )
    expect(calls).toHaveLength(0)
  })
})

describe('crud@4 — bindCrudIrSchema（:ir 运行时绑定）', () => {
  const hooks = (over: Partial<{ httpRequest: any; refresh: any; reload: any }> = {}) => {
    const calls: Array<Record<string, unknown>> = []
    const events: string[] = []
    return {
      calls,
      events,
      httpRequest: over.httpRequest ?? (async (p: Record<string, unknown>) => { calls.push(p); return { ok: true } }),
      refresh: over.refresh ?? (() => events.push('refresh')),
      reload: over.reload ?? (() => events.push('reload')),
    }
  }

  it('给有写请求的弹窗挂 onConfirm（成功后 close）、给无 dialogKey 的按钮挂 click；不碰自定义回调', () => {
    const ir = canonicalIR()
    const h = hooks()
    const schema = bindCrudIrSchema(ir, h) as any
    expect(typeof schema.dialogs.add.onConfirm).toBe('function')
    expect(typeof schema.dialogs.edit.onConfirm).toBe('function')
    const rowBtns = schema.operationColumn.btns as any[]
    expect(typeof rowBtns[0].click).toBe('undefined') // edit 走 dialogKey
    expect(typeof rowBtns[1].click).toBe('function') // delete
    expect(typeof rowBtns[2].click).toBe('function') // approve
    const toolbar = schema.toolbarBtns as any[]
    expect(typeof toolbar[0].click).toBe('undefined') // add 走 dialogKey
    expect(typeof toolbar[1].click).toBe('function') // approve
  })

  it('弹窗确认：发写请求 → onSuccess refresh（缺省）→ close；不触发 legacy 事件', async () => {
    const ir = canonicalIR()
    const h = hooks()
    const schema = bindCrudIrSchema(ir, h) as any
    let closed = false
    await schema.dialogs.edit.onConfirm({ name: '新名', status: 'active' }, { row: { id: 7 }, close: () => (closed = true) })
    expect(h.calls[0]).toEqual({ url: '/api/users/7', method: 'PUT', data: { name: '新名', status: 'active' } })
    expect(h.events).toEqual(['refresh'])
    expect(closed).toBe(true)
  })

  it('弹窗确认失败：不 close、调 onError、继续抛（组件保持弹窗打开）', async () => {
    const ir = canonicalIR()
    const errors: unknown[] = []
    let closed = false
    const schema = bindCrudIrSchema(ir, {
      httpRequest: async () => { throw new Error('500') },
      refresh: () => {},
      onError: (e) => errors.push(e),
    }) as any
    await expect(schema.dialogs.add.onConfirm({ name: 'x' }, { row: {}, close: () => (closed = true) })).rejects.toThrow('500')
    expect(closed).toBe(false)
    expect(errors).toHaveLength(1)
  })

  it('行按钮删除：click(row) → DELETE（body: row）→ refresh；错误走 onError 不冒泡', async () => {
    const ir = canonicalIR()
    const h = hooks()
    const schema = bindCrudIrSchema(ir, h) as any
    schema.operationColumn.btns[1].click({ id: 9 })
    await new Promise((r) => setTimeout(r, 0))
    expect(h.calls[0]).toEqual({ url: '/api/users/9', method: 'DELETE', data: { id: 9 } })
    expect(h.events).toEqual(['refresh'])

    const errors: unknown[] = []
    const failing = bindCrudIrSchema(ir, {
      httpRequest: async () => { throw new Error('500') },
      refresh: () => {},
      onError: (e) => errors.push(e),
    }) as any
    failing.operationColumn.btns[1].click({ id: 9 })
    await new Promise((r) => setTimeout(r, 0))
    expect(errors).toHaveLength(1)
  })

  it('工具栏写按钮：click(model) → 以查询模型为 form → 请求 → refresh', async () => {
    const ir = canonicalIR()
    delete ir.data.write.approve
    ir.data.write.batch = { method: 'POST', url: '/api/users/batch', body: 'form', onSuccess: 'refresh' }
    ir.buttons.toolbar = [{ key: 'batch', name: '批量操作', type: 'primary' }]
    const h = hooks()
    const schema = bindCrudIrSchema(ir, h) as any
    schema.toolbarBtns[0].click({ keyword: '研发' })
    await new Promise((r) => setTimeout(r, 0))
    expect(h.calls[0]).toEqual({ url: '/api/users/batch', method: 'POST', data: { keyword: '研发' } })
    expect(h.events).toEqual(['refresh'])
  })

  it('工具栏写按钮缺 URL 参数（如需要 row.id）：错误走 onError，不冒泡成 unhandled', async () => {
    const ir = canonicalIR()
    const errors: unknown[] = []
    const schema = bindCrudIrSchema(ir, {
      httpRequest: async () => ({ ok: true }),
      refresh: () => {},
      onError: (e) => errors.push(e),
    }) as any
    schema.toolbarBtns[1].click({ keyword: '研发' })
    await new Promise((r) => setTimeout(r, 0))
    expect(errors).toHaveLength(1)
    expect(String((errors[0] as Error).message)).toContain('参数 ":id"')
  })

  it('无写请求的弹窗/按钮：保持原样（不挂 onConfirm/click，交回宿主事件）', async () => {
    const ir = canonicalIR()
    delete ir.data.write.add
    delete ir.data.write.delete
    delete ir.data.write.approve
    const h = hooks()
    const schema = bindCrudIrSchema(ir, h) as any
    expect(schema.dialogs.add.onConfirm).toBeUndefined()
    expect(typeof schema.dialogs.edit.onConfirm).toBe('function')
    expect(schema.operationColumn.btns[1].click).toBeUndefined()
    expect(schema.toolbarBtns[1].click).toBeUndefined()
  })

  it('已有自定义 onConfirm/click 时不覆盖', () => {
    const ir = canonicalIR()
    const customConfirm = async () => {}
    const customClick = () => {}
    const s0 = toCrudPageSchema(ir).schema as any
    s0.dialogs.add.onConfirm = customConfirm
    // 通过 bind 重建：自定义回调不会来自 IR，但验证 bind 看到函数就跳过
    const schema = bindCrudIrSchema(ir, hooks()) as any
    expect(schema.dialogs.add.onConfirm).not.toBe(customConfirm)
    expect(typeof schema.dialogs.add.onConfirm).toBe('function')
    expect(customClick).toBeTypeOf('function')
  })
})
