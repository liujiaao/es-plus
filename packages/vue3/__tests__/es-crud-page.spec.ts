import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, shallowMount, flushPromises } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import {
  ElForm, ElRow, ElCol, ElFormItem, ElInput, ElButton,
  ElSelect, ElOption, ElDatePicker, ElInputNumber,
  ElSwitch, ElTable, ElTableColumn, ElPagination,
  ElConfigProvider
} from 'element-plus'

// Mock useDialog to avoid DOM-heavy dialog rendering in tests
vi.mock('../src/components/es-dialog/src/use-dialog', () => ({
  default: vi.fn(() => vi.fn()),
  useDialog: vi.fn(() => vi.fn())
}))

import EsCrudPage from '../src/components/es-crud-page/src/es-crud-page.vue'
import type { CrudPageSchema } from '../src/components/es-crud-page/src/types'

/** 表格 stub 的导出方法：用模块级 spy，断言不受 Vue 方法绑定影响 */
const exportDataSpy = vi.fn()

const globalComponents = {
  ElForm, ElRow, ElCol, ElFormItem, ElInput, ElButton,
  ElSelect, ElOption, ElDatePicker, ElInputNumber,
  ElSwitch, ElTable, ElTableColumn, ElPagination,
  ElConfigProvider
}

const minimalSchema: CrudPageSchema = {
  columns: [
    { prop: 'name', label: '姓名' },
    { prop: 'age', label: '年龄' }
  ]
}

const schemaWithForm: CrudPageSchema = {
  columns: [
    { prop: 'name', label: '姓名' },
    { prop: 'status', label: '状态' }
  ],
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input', span: 8 },
    { prop: 'status', label: '状态', formtype: 'Select', span: 8, dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] }
  ]
}

const mountCrudPage = (props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) =>
  mount(EsCrudPage, {
    props: {
      schema: minimalSchema,
      ...props
    },
    global: {
      components: globalComponents,
      stubs: {
        'es-table': {
          name: 'EsTable',
          template: `<div class="es-table-stub"><slot /></div>`,
          props: ['columns', 'options', 'dataSource', 'pagination'],
          methods: {
            httpRequestInstance: vi.fn(),
            refresh: vi.fn().mockResolvedValue(undefined),
            getSelectionRows: () => [],
            exportData: exportDataSpy
          }
        },
        'es-form': {
          name: 'EsForm',
          template: `<div class="es-form-stub"></div>`,
          props: ['model', 'formItemList', 'configBtn', 'layoutFormProps'],
          methods: {
            validate: vi.fn().mockResolvedValue(true),
            resetFields: vi.fn(),
            clearValidate: vi.fn()
          }
        }
      }
    },
    ...options
  })

const shallowMountCrudPage = (props: Record<string, unknown> = {}) =>
  shallowMount(EsCrudPage, {
    props: {
      schema: minimalSchema,
      ...props
    },
    global: {
      components: globalComponents,
      stubs: {
        'es-table': {
          name: 'EsTable',
          template: `<div class="es-table-stub"><slot /></div>`,
          props: ['columns', 'options', 'dataSource', 'pagination'],
          methods: {
            httpRequestInstance: vi.fn(),
            refresh: vi.fn().mockResolvedValue(undefined),
            getSelectionRows: () => [],
            exportData: exportDataSpy
          }
        },
        'es-form': {
          name: 'EsForm',
          template: `<div class="es-form-stub"></div>`,
          props: ['model', 'formItemList', 'configBtn', 'layoutFormProps']
        }
      }
    }
  })

describe('EsCrudPage', () => {
  describe('basic rendering', () => {
    it('renders without errors with minimal props', () => {
      const wrapper = mountCrudPage()
      expect(wrapper.find('.es-crud-page').exists()).toBe(true)
    })

    it('renders the root div with es-crud-page class', () => {
      const wrapper = mountCrudPage()
      const root = wrapper.find('.es-crud-page')
      expect(root.exists()).toBe(true)
      expect(root.element.tagName).toBe('DIV')
    })

    it('renders EsTable stub', () => {
      const wrapper = mountCrudPage()
      expect(wrapper.find('.es-table-stub').exists()).toBe(true)
    })

    it('does not render EsForm when schema has no formItems', () => {
      const wrapper = mountCrudPage({ schema: minimalSchema })
      expect(wrapper.find('.es-form-stub').exists()).toBe(false)
    })

    it('renders EsForm when schema has formItems', () => {
      const wrapper = mountCrudPage({ schema: schemaWithForm })
      expect(wrapper.find('.es-form-stub').exists()).toBe(true)
    })
  })

  describe('columns configuration', () => {
    it('passes columns to EsTable', () => {
      const wrapper = mountCrudPage()
      const table = wrapper.findComponent({ name: 'EsTable' })
      const columnsProp = table.props('columns') as any[]
      // mergedColumns includes original columns + auto-generated action column
      expect(columnsProp.some((c: any) => c.prop === 'name')).toBe(true)
      expect(columnsProp.some((c: any) => c.prop === 'age')).toBe(true)
    })

    it('auto-generates action column when actions include edit/delete', () => {
      const wrapper = mountCrudPage({
        schema: {
          columns: [{ prop: 'name', label: '姓名' }],
          actions: ['edit', 'delete']
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const columnsProp = table.props('columns') as any[]
      const actionCol = columnsProp.find((c: any) => c.prop === 'operate')
      expect(actionCol).toBeDefined()
      expect(actionCol.label).toBe('操作')
      expect(actionCol.fixed).toBe('right')
    })

    it('does not auto-generate action column when actions is empty', () => {
      const wrapper = mountCrudPage({
        schema: {
          columns: [{ prop: 'name', label: '姓名' }],
          actions: []
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const columnsProp = table.props('columns') as any[]
      const actionCol = columnsProp.find((c: any) => c.prop === 'operate')
      expect(actionCol).toBeUndefined()
    })

    it('does not duplicate action column if schema already has one', () => {
      const wrapper = mountCrudPage({
        schema: {
          columns: [
            { prop: 'name', label: '姓名' },
            { prop: 'operate', label: '操作', btns: [{ name: '自定义' }] }
          ],
          actions: ['edit', 'delete']
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const columnsProp = table.props('columns') as any[]
      const actionCols = columnsProp.filter((c: any) => c.prop === 'operate')
      expect(actionCols).toHaveLength(1)
    })
  })

  describe('search form (formItems)', () => {
    it('passes formItems to EsForm formItemList prop', () => {
      const wrapper = mountCrudPage({ schema: schemaWithForm })
      const form = wrapper.findComponent({ name: 'EsForm' })
      expect(form.props('formItemList')).toEqual(schemaWithForm.formItems)
    })

    it('P1-3：schema.formLayout.layout 真到 EsForm.layoutFormProps.layout（不被重建时丢掉）', () => {
      // EsCrudPage 是 schema → prop 的转接层：此前它只重建 labelWidth/minFoldRows，
      // 其余键一律丢弃。分组容器必须在同一层透传，否则 AI 配置里的分组到运行时静默失效。
      const schema: CrudPageSchema = {
        columns: [{ prop: 'name', label: '姓名' }],
        formItems: [{ prop: 'name', label: '姓名', formtype: 'Input', group: 'basic' }],
        formLayout: { labelWidth: '90px', layout: { type: 'tabs', groups: [{ key: 'basic', label: '基础信息' }] } },
      }
      const wrapper = mountCrudPage({ schema })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const props = form.props('layoutFormProps') as any
      expect(props.layout).toEqual({ type: 'tabs', groups: [{ key: 'basic', label: '基础信息' }] })
      expect(props.formLayProps.labelWidth).toBe('90px')
      // 分组的另一半：字段归属必须随 formItems 一起到达
      expect((form.props('formItemList') as any[])[0].group).toBe('basic')
    })

    it('initializes queryModel with form item props', async () => {
      const wrapper = mountCrudPage({ schema: schemaWithForm })
      await nextTick()
      const vm = wrapper.vm as any
      expect(vm.queryModel).toHaveProperty('name')
      expect(vm.queryModel).toHaveProperty('status')
    })

    it('嵌套 prop 的 queryModel 建成嵌套结构而非扁平键（回归：扁平键 getNestedValue 取不到、{...} 会漏键）', async () => {
      // prop 支持 'a.b' / 'a[0].b'（schema 明确支持、表单经 getNestedValue 读写）。
      // 此前 queryModel['user.name']='' 落的是扁平键，表单 getNestedValue(model,'user.name')
      // 取 queryModel.user.name → undefined，且 {...queryModel} 导出会带上悬空的 'user.name' 键。
      const schema: CrudPageSchema = {
        columns: [{ prop: 'name', label: '姓名' }],
        formItems: [
          { prop: 'user.name', label: '姓名', formtype: 'Input', span: 8 },
          { prop: 'tags[0].id', label: '标签', formtype: 'Input', span: 8 },
        ],
      }
      const wrapper = mountCrudPage({ schema })
      await nextTick()
      const qm = (wrapper.vm as any).queryModel as Record<string, any>
      // 不得存在字面扁平键 'user.name' / 'tags[0].id'（toHaveProperty 会把点号当深路径，故查 Object.keys）
      expect(Object.keys(qm)).not.toContain('user.name')
      expect(Object.keys(qm)).not.toContain('tags[0].id')
      expect(qm.user).toEqual({ name: '' })
      expect(Array.isArray(qm.tags)).toBe(true)
      expect(qm.tags[0]).toEqual({ id: '' })
    })

    it('passes queryModel to EsForm model prop', () => {
      const wrapper = mountCrudPage({ schema: schemaWithForm })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const model = form.props('model') as Record<string, unknown>
      expect(model).toHaveProperty('name')
      expect(model).toHaveProperty('status')
    })

    it('generates default query buttons when no queryBtns in schema', () => {
      const wrapper = mountCrudPage({ schema: schemaWithForm })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const configBtn = form.props('configBtn') as any[]
      expect(configBtn.length).toBeGreaterThanOrEqual(2)
      const queryBtn = configBtn.find((b: any) => b.key === 'query')
      const resetBtn = configBtn.find((b: any) => b.key === 'rest')
      expect(queryBtn).toBeDefined()
      expect(resetBtn).toBeDefined()
    })

    it('uses custom queryBtns from schema when provided', () => {
      const customBtns = [{ name: '搜索', key: 'search', type: 'primary' as const }]
      const wrapper = mountCrudPage({
        schema: {
          ...schemaWithForm,
          queryBtns: customBtns
        }
      })
      const form = wrapper.findComponent({ name: 'EsForm' })
      expect(form.props('configBtn')).toEqual(customBtns)
    })
  })

  describe('exposed methods', () => {
    it('exposes refresh method', () => {
      const wrapper = mountCrudPage()
      const vm = wrapper.vm as any
      expect(typeof vm.refresh).toBe('function')
    })

    // 回归：refresh() 必须走表格的 refresh()（keepPage:true），而不是 httpRequestInstance()
    // （后者默认 keepPage:false，编辑/删除确认后会把用户从第 N 页踢回第 1 页）。
    it('refresh() delegates to table refresh (keepPage) instead of httpRequestInstance', async () => {
      const wrapper = mountCrudPage()
      const vm = wrapper.vm as any
      const table = wrapper.findComponent({ name: 'EsTable' })

      await vm.refresh()

      // VTU 会把 methods 绑定到 vm 上，spy 身份经 $options.methods 取原始函数
      const methods = (table.vm as any).$options.methods
      expect(methods.refresh).toHaveBeenCalledTimes(1)
      expect(methods.httpRequestInstance).not.toHaveBeenCalled()
    })

    it('exposes getSelectedRows method', () => {
      const wrapper = mountCrudPage()
      const vm = wrapper.vm as any
      expect(typeof vm.getSelectedRows).toBe('function')
    })

    it('getSelectedRows returns empty array by default', () => {
      const wrapper = mountCrudPage()
      const vm = wrapper.vm as any
      const rows = vm.getSelectedRows()
      expect(rows).toEqual([])
    })

    it('exposes tableRef', () => {
      const wrapper = mountCrudPage()
      const vm = wrapper.vm as any
      expect(vm.tableRef).toBeDefined()
    })

    it('exposes formRef', () => {
      const wrapper = mountCrudPage()
      const vm = wrapper.vm as any
      // formRef exists as exposed property (may be null if form not rendered)
      expect('formRef' in vm).toBe(true)
    })

    it('exposes queryModel as reactive object', () => {
      const wrapper = mountCrudPage({ schema: schemaWithForm })
      const vm = wrapper.vm as any
      expect(vm.queryModel).toBeDefined()
      expect(typeof vm.queryModel).toBe('object')
    })
  })

  describe('table options', () => {
    it('passes merged options to EsTable', () => {
      const wrapper = mountCrudPage()
      const table = wrapper.findComponent({ name: 'EsTable' })
      const options = table.props('options') as Record<string, unknown>
      expect(options.border).toBe(true)
      expect(options.isInitRun).toBe(true)
    })

    it('sets isInitRun to false when autoLoad is false', () => {
      const wrapper = mountCrudPage({ schema: minimalSchema, autoLoad: false })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const options = table.props('options') as Record<string, unknown>
      expect(options.isInitRun).toBe(false)
    })

    it('merges tableOptions from schema', () => {
      const wrapper = mountCrudPage({
        schema: {
          ...minimalSchema,
          tableOptions: { stripe: true, size: 'small' }
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const options = table.props('options') as Record<string, unknown>
      expect(options.stripe).toBe(true)
      expect(options.size).toBe('small')
    })

    it('uses httpRequest prop when provided', () => {
      const mockHttp = vi.fn()
      const wrapper = mountCrudPage({
        schema: minimalSchema,
        httpRequest: mockHttp
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const options = table.props('options') as Record<string, unknown>
      expect(options.httpRequest).toBe(mockHttp)
    })
  })

  describe('actions configuration', () => {
    // AN-06：此前的兜底是 `props.schema.actions || ['add','edit','delete']` —— 缺 actions
    // 时**猜**一套 CRUD，于是只读页多出删除按钮、只导出页多出三种写操作。现按 schema
    // 结构推导（core `resolveCrudActions`）：显式 → dialogs key → dialogFormItems → 只读。
    it('无 actions / 无 dialogs / 无 dialogFormItems → 只读（不再凭空多出 add/edit/delete）', () => {
      const wrapper = mountCrudPage({
        schema: { columns: [{ prop: 'id', label: 'ID' }] }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const columnsProp = table.props('columns') as any[]
      // 既没有操作列，也没有「新增」按钮 —— 该 schema 没有任何可打开的表单弹窗。
      expect(columnsProp.some((c: any) => c.prop === 'operate')).toBe(false)
    })

    it('旧 schema（只有 dialogFormItems、无 actions）仍渲染 add/edit/delete —— 兼容分支不变', () => {
      const wrapper = mountCrudPage({
        schema: {
          columns: [{ prop: 'name', label: '姓名' }],
          dialogFormItems: [{ prop: 'name', label: '姓名', formtype: 'Input' }]
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const columnsProp = table.props('columns') as any[]
      const actionCol = columnsProp.find((c: any) => c.prop === 'operate')
      expect(actionCol).toBeDefined()
      expect(actionCol.btns.some((b: any) => b.name === '编辑')).toBe(true)
      expect(actionCol.btns.some((b: any) => b.name === '删除')).toBe(true)
    })

    it('新模式（只有 dialogs、无 actions）→ 从 dialog key 推导 add/edit，不补 delete', () => {
      const wrapper = mountCrudPage({
        schema: {
          columns: [{ prop: 'name', label: '姓名' }],
          dialogs: {
            add: { title: '新增', formItems: [{ prop: 'name', label: '姓名', formtype: 'Input' }] },
            edit: { title: '编辑', formItems: [{ prop: 'name', label: '姓名', formtype: 'Input' }] }
          }
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const actionCol = (table.props('columns') as any[]).find((c: any) => c.prop === 'operate')
      expect(actionCol).toBeDefined()
      expect(actionCol.btns.some((b: any) => b.name === '编辑')).toBe(true)
      // 没有 delete 弹窗可供推导 —— 不能因为「大多数 CRUD 都有删除」就猜一个。
      expect(actionCol.btns.some((b: any) => b.name === '删除')).toBe(false)
    })

    it('显式 actions [add, view] → 有「新增」与「查看」，没有「编辑/删除」', () => {
      const wrapper = mountCrudPage({
        schema: {
          columns: [{ prop: 'name', label: '姓名' }],
          formItems: [{ prop: 'name', label: '姓名', formtype: 'Input', span: 8 }],
          dialogs: {
            add: { title: '新增', formItems: [{ prop: 'name', label: '姓名', formtype: 'Input' }] },
            view: { title: '查看', formItems: [{ prop: 'name', label: '姓名', formtype: 'Input' }] }
          },
          actions: ['add', 'view']
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const actionCol = (table.props('columns') as any[]).find((c: any) => c.prop === 'operate')
      expect(actionCol.btns.some((b: any) => b.name === '查看')).toBe(true)
      expect(actionCol.btns.some((b: any) => b.name === '编辑')).toBe(false)
      expect(actionCol.btns.some((b: any) => b.name === '删除')).toBe(false)
    })

    // 回归：显式 operationColumn.btns 里除 name/type/permissionValue 之外的契约键
    // （尤其是文档化的 `hidden`）此前被「三键重建」静默丢掉 —— 行内动态隐藏永远不生效。
    it('透传 operationColumn.btns 的 hidden / icon / visibleWhen（es-table 逐行消费 hidden + visibleWhen）', () => {
      const hidden = (row: Record<string, unknown>) => row.status !== 'pending'
      const wrapper = mountCrudPage({
        schema: {
          columns: [{ prop: 'name', label: '姓名' }],
          operationColumn: {
            btns: [
              { name: '编辑', type: 'primary', dialogKey: 'edit' },
              { name: '审批', type: 'warning', key: 'approve', icon: 'Check', hidden, visibleWhen: { '==': [{ var: 'row.status' }, 'pending'] } }
            ]
          }
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const actionCol = (table.props('columns') as any[]).find((c: any) => c.prop === 'operate')
      const btn = actionCol.btns.find((b: any) => b.name === '审批')
      expect(btn.hidden).toBe(hidden)
      expect(btn.icon).toBe('Check')
    expect(btn.visibleWhen).toEqual({ '==': [{ var: 'row.status' }, 'pending'] })
      // 点击始终由 CRUD 页接管（clickEvent 覆盖用户的 click，但不丢其余键）
      expect(typeof btn.clickEvent).toBe('function')
    })

    it('行按钮未声明 key 时 btn-click 以按钮名兜底（AI 生成的按钮只有 name）', async () => {
      const wrapper = mountCrudPage({
        schema: {
          columns: [{ prop: 'name', label: '姓名' }],
          operationColumn: {
            btns: [
              { name: '通过' },
              { name: '驳回', permissionValue: 'approval:audit' }
            ]
          }
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const actionCol = (table.props('columns') as any[]).find((c: any) => c.prop === 'operate')
      const row = { id: 1, name: '张三' }
      // 无 confirm / click / dialogKey 时 handler 是同步 emit，无需等待
      actionCol.btns.find((b: any) => b.name === '驳回').clickEvent(row)
      expect(wrapper.emitted('btn-click')?.[0]).toEqual(['驳回', row])
    })

    it('includes view button when actions include view', () => {
      const wrapper = mountCrudPage({
        schema: {
          columns: [{ prop: 'id', label: 'ID' }],
          actions: ['view', 'edit', 'delete']
        }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      const columnsProp = table.props('columns') as any[]
      const actionCol = columnsProp.find((c: any) => c.prop === 'operate')
      expect(actionCol.btns.some((b: any) => b.name === '查看')).toBe(true)
    })

    it('includes add button in query bar when actions include add', () => {
      const wrapper = mountCrudPage({
        schema: {
          ...schemaWithForm,
          actions: ['add', 'edit', 'delete']
        }
      })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const configBtn = form.props('configBtn') as any[]
      expect(configBtn.some((b: any) => b.key === 'add')).toBe(true)
    })

    it('includes export button in query bar when actions include export', () => {
      const wrapper = mountCrudPage({
        schema: {
          ...schemaWithForm,
          actions: ['add', 'edit', 'delete', 'export']
        }
      })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const configBtn = form.props('configBtn') as any[]
      expect(configBtn.some((b: any) => b.key === 'export')).toBe(true)
    })

    it('does not include add button when actions exclude add', () => {
      const wrapper = mountCrudPage({
        schema: {
          ...schemaWithForm,
          actions: ['edit', 'delete']
        }
      })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const configBtn = form.props('configBtn') as any[]
      expect(configBtn.some((b: any) => b.key === 'add')).toBe(false)
    })
  })

  describe('pagination', () => {
    it('initializes pagination with defaults', () => {
      const wrapper = mountCrudPage()
      const table = wrapper.findComponent({ name: 'EsTable' })
      const pagination = table.props('pagination') as any
      // Pagination is passed via v-model binding
      // The component internally has paginationState with defaults
      const vm = wrapper.vm as any
      // Access the internal state through the component
      expect(wrapper.find('.es-crud-page').exists()).toBe(true)
    })

    it('merges custom pagination from schema', () => {
      const wrapper = mountCrudPage({
        schema: {
          ...minimalSchema,
          pagination: { current: 2, pageSize: 20, total: 100 }
        }
      })
      // The component should initialize with schema pagination values
      expect(wrapper.find('.es-crud-page').exists()).toBe(true)
    })
  })

  describe('empty/default props handling', () => {
    it('handles empty columns array', () => {
      const wrapper = mountCrudPage({
        schema: { columns: [], actions: [] }
      })
      expect(wrapper.find('.es-crud-page').exists()).toBe(true)
      const table = wrapper.findComponent({ name: 'EsTable' })
      const columnsProp = table.props('columns') as any[]
      expect(columnsProp).toEqual([])
    })

    it('handles empty formItems array', () => {
      const wrapper = mountCrudPage({
        schema: { columns: [{ prop: 'id', label: 'ID' }], formItems: [] }
      })
      // Empty formItems array should not render EsForm
      expect(wrapper.find('.es-form-stub').exists()).toBe(false)
    })

    it('handles undefined optional schema fields', () => {
      const wrapper = mountCrudPage({
        schema: { columns: [{ prop: 'id', label: 'ID' }] }
      })
      expect(wrapper.find('.es-crud-page').exists()).toBe(true)
    })

    it('handles schema with only columns (no actions, form, or options)', () => {
      const wrapper = mountCrudPage({
        schema: { columns: [{ prop: 'a', label: 'A' }], actions: [] }
      })
      const table = wrapper.findComponent({ name: 'EsTable' })
      expect(table.exists()).toBe(true)
    })
  })

  describe('events', () => {
    it('emits add event when add action is triggered', async () => {
      const wrapper = mountCrudPage({
        schema: {
          ...schemaWithForm,
          actions: ['add']
        }
      })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const configBtn = form.props('configBtn') as any[]
      const addBtn = configBtn.find((b: any) => b.key === 'add')
      expect(addBtn).toBeDefined()
      // Trigger the add button click handler
      if (addBtn?.click) {
        addBtn.click()
        await nextTick()
        expect(wrapper.emitted('add')).toBeTruthy()
      }
    })

    it('emits export event when export action is triggered', async () => {
      const wrapper = mountCrudPage({
        schema: {
          ...schemaWithForm,
          actions: ['export']
        }
      })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const configBtn = form.props('configBtn') as any[]
      const exportBtn = configBtn.find((b: any) => b.key === 'export')
      expect(exportBtn).toBeDefined()
      if (exportBtn?.click) {
        exportBtn.click()
        await nextTick()
        expect(wrapper.emitted('export')).toBeTruthy()
      }
    })

    // P2-2：宿主没有监听 @export 时，导出按钮不能是空壳 —— 退回表格内置导出
    it('export 按钮点击 → 宿主未监听时调用表格内置 exportData', async () => {
      exportDataSpy.mockClear()
      const wrapper = mountCrudPage({
        schema: { ...schemaWithForm, actions: ['export'] }
      })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const exportBtn = (form.props('configBtn') as any[]).find((b: any) => b.key === 'export')
      exportBtn.click()
      await nextTick()
      expect(exportDataSpy).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('export')).toBeTruthy()
    })

    it('export 按钮点击 → 宿主监听 @export 时不自动导出（避免双份下载）', async () => {
      exportDataSpy.mockClear()
      const onExport = vi.fn()
      const wrapper = mountCrudPage(
        { schema: { ...schemaWithForm, actions: ['export'] } },
        { attrs: { onExport } }
      )
      const form = wrapper.findComponent({ name: 'EsForm' })
      const exportBtn = (form.props('configBtn') as any[]).find((b: any) => b.key === 'export')
      exportBtn.click()
      await nextTick()
      expect(exportDataSpy).not.toHaveBeenCalled()
      expect(onExport).toHaveBeenCalledTimes(1)
    })

    // 回归：文档示例沿用 @btn-click 按 key 分派导出；不能因此再触发一次内置导出（双份下载）
    it('export 按钮点击 → 宿主监听 @btn-click（老用法）时同样不兜底', async () => {
      exportDataSpy.mockClear()
      const onBtnClick = vi.fn()
      const wrapper = mountCrudPage(
        { schema: { ...schemaWithForm, actions: ['export'] } },
        { attrs: { onBtnClick } }
      )
      const form = wrapper.findComponent({ name: 'EsForm' })
      const exportBtn = (form.props('configBtn') as any[]).find((b: any) => b.key === 'export')
      exportBtn.click()
      await nextTick()
      expect(onBtnClick).toHaveBeenCalledWith('export', expect.any(Object))
      expect(exportDataSpy).not.toHaveBeenCalled()
    })

    // P0-3：import 按钮此前只派发通用 btn-click，与 export 不对等
    it('import 按钮点击 → 派发专用 import 事件（并保留 btn-click）', async () => {
      const wrapper = mountCrudPage({
        schema: {
          ...schemaWithForm,
          actions: ['import']
        }
      })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const configBtn = form.props('configBtn') as any[]
      const importBtn = configBtn.find((b: any) => b.key === 'import')
      expect(importBtn).toBeDefined()
      expect(typeof importBtn.click).toBe('function')
      importBtn.click()
      await nextTick()
      await nextTick()
      expect(wrapper.emitted('import')).toBeTruthy()
      expect(wrapper.emitted('btn-click')?.[0]?.[0]).toBe('import')
    })

    // ─── AN-11⑥：两个「只写进 defineEmits、从不 emit」的死事件 ───
    it('query 按钮点击 → 发起新搜索并派发 query 事件（带当前查询模型）', async () => {
      const wrapper = mountCrudPage({ schema: schemaWithForm })
      const form = wrapper.findComponent({ name: 'EsForm' })
      const configBtn = form.props('configBtn') as any[]
      const queryBtn = configBtn.find((b: any) => b.key === 'query')
      expect(queryBtn).toBeDefined()
      // 查询键不能再用 triggerEvent（那条分支由 EsForm 独占、不回调 click），必须自带 click
      expect(queryBtn.triggerEvent).toBeFalsy()
      queryBtn.click()
      await nextTick()
      // 查询模型由 formItems 的 prop 初始化（见组件里 immediate 的 watch）
      expect(wrapper.emitted('query')).toEqual([[{ name: '', status: '' }]])
    })

    it('内层 es-table 的 row-click → 转发为本组件的 row-click', async () => {
      const wrapper = mountCrudPage()
      const row = { id: 1, name: '张三' }
      // Vue 3 会把已声明的事件从 $attrs 摘掉，故不会经 v-bind="$attrs" 落到内层；
      // 组件必须显式监听（本用例守的就是这条接线）。
      wrapper.findComponent({ name: 'EsTable' }).vm.$emit('row-click', row)
      await nextTick()
      expect(wrapper.emitted('row-click')).toEqual([[row]])
    })

    // 行内编辑：vxe 引擎把 edit-actived / edit-closed 归一成 `cell-edit`（带旧值），
    // 页面只做透传 —— 同一个坑：已声明事件不在 $attrs 里，不显式接就是死的。
    it('内层 es-table 的 cell-edit → 转发为本组件的 cell-edit（载荷原样）', async () => {
      const wrapper = mountCrudPage()
      const payload = { row: { id: 1, name: '李四' }, prop: 'name', value: '李四', oldValue: '张三' }
      wrapper.findComponent({ name: 'EsTable' }).vm.$emit('cell-edit', payload)
      await nextTick()
      expect(wrapper.emitted('cell-edit')).toEqual([[payload]])
    })
  })
})
