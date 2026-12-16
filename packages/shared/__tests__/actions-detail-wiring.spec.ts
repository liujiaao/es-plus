/**
 * P1-2d（第一批）：`actionsDetail.confirm / permissionValue` 接线。
 *
 * 锁定：
 *   1. **显式按钮面**（toolbarBtns / tableBtns / operationColumn.btns）：命中动作 key 的按钮获得 confirm /
 *      permissionValue，并进入 schema 产物、IR（`crudIrFromConfig` / `generateFromConfig().ir`）与 wrapper；
 *   2. **按钮自带值优先**：显式按钮已有不同值时不被覆盖，并给出冲突告警；
 *   3. **SFC 派生按钮**：动作 add/export/import（queryBtns）、view/edit/delete（buildActionBtns）直接消费
 *      actionsDetail；`delete.confirm` 为字符串时改确认文案、为 `false` 时跳过确认（async handleDelete）；
 *   4. **schema/IR 派生按钮**：没有显式按钮时不静默 —— 告警明确说需要显式声明按钮；
 *   5. `visibleWhen` 仍告警（行按钮条件显隐待运行支持）。
 */
import { describe, it, expect } from 'vitest'
import { generateFromConfig } from '../src/structured-generator.js'
import { crudIrFromConfig } from '../src/crud-ir-from-config.js'
import { isRowButtonVisible, validateCrudIR } from '@es-plus/core'
import type { StructuredCrudConfig } from '../src/structured-config.schema.js'

function config(extra: Partial<StructuredCrudConfig> = {}): StructuredCrudConfig {
  return {
    name: 'OrderManage',
    apiUrl: '/api/orders',
    fields: [
      { prop: 'no', label: '单号', formtype: 'Input' },
      { prop: 'status', label: '状态', formtype: 'Input' },
    ],
    actions: ['add', 'edit', 'delete', 'view'],
    dialogs: {
      add: { title: '新增订单', formItems: [{ prop: 'no', label: '单号', formtype: 'Input' }] },
      edit: { title: '编辑订单', formItems: [{ prop: 'no', label: '单号', formtype: 'Input' }] },
      view: { title: '查看订单', formItems: [{ prop: 'no', label: '单号', formtype: 'Input' }] },
    },
    ...extra,
  } as StructuredCrudConfig
}

const explicit = () =>
  config({
    toolbarBtns: [
      { name: '新增', type: 'primary', dialogKey: 'add' },
      { name: '审批', type: 'primary', key: 'approve' },
    ],
    tableBtns: [{ name: '批量导出', key: 'export', actionType: 'export' }],
    operationColumn: {
      label: '操作',
      btns: [
        { name: '编辑', type: 'primary', dialogKey: 'edit' },
        { name: '删除', type: 'danger', key: 'delete' },
        { name: '审批', type: 'primary', key: 'approve' },
      ],
    },
    actionsDetail: {
      add: { confirm: '确认新增订单？', permissionValue: 'order:add' },
      edit: { confirm: '确认编辑？', permissionValue: 'order:edit' },
      delete: { confirm: '确认删除订单？', permissionValue: 'order:delete' },
      approve: { permissionValue: 'order:approve' },
      export: { permissionValue: 'order:export' },
    },
  } as never)

describe('P1-2d — actionsDetail.confirm / permissionValue 接线（显式按钮面）', () => {
  it('schema 产物：显式按钮拿到 confirm / permissionValue（含 dialogKey 匹配与表格/操作列按钮）', () => {
    const res = generateFromConfig(explicit())
    expect(res.isError).toBeFalsy()
    const schema = res.schema as any
    const add = schema.toolbarBtns.find((b: any) => b.dialogKey === 'add')
    expect(add.confirm).toBe('确认新增订单？')
    expect(add.permissionValue).toBe('order:add')
    const approve = schema.toolbarBtns.find((b: any) => b.key === 'approve')
    expect(approve.permissionValue).toBe('order:approve')
    expect(approve.confirm).toBeUndefined()
    const exportBtn = schema.tableBtns.find((b: any) => b.key === 'export')
    expect(exportBtn.permissionValue).toBe('order:export')
    const del = schema.operationColumn.btns.find((b: any) => b.key === 'delete')
    expect(del.confirm).toBe('确认删除订单？')
    expect(del.permissionValue).toBe('order:delete')
    const edit = schema.operationColumn.btns.find((b: any) => b.dialogKey === 'edit')
    expect(edit.confirm).toBe('确认编辑？')
    expect(edit.permissionValue).toBe('order:edit')
    // 写请求面不受影响（仍由 actionsDetail.request / 旧约定生成）
    expect(res.ir!.data.write.add).toEqual({ method: 'POST', url: '/api/orders', body: 'form', onSuccess: 'refresh' })
    // 已接线 → 不再出现 confirm/permissionValue 的「尚未接线 / 需要显式按钮」告警
    const warn = res.warnings.join('\n')
    expect(warn).not.toContain('尚未接线')
    expect(warn).not.toContain('需要在 toolbarBtns')
  })

  it('IR：crudIrFromConfig / generateFromConfig().ir 的按钮面同样带 confirm / permissionValue', () => {
    const direct = crudIrFromConfig(explicit())
    const toolbarAdd = direct.ir.buttons!.toolbar.find((b: any) => b.dialogKey === 'add')
    expect(toolbarAdd).toMatchObject({ confirm: '确认新增订单？', permissionValue: 'order:add' })
    const toolbarApprove = direct.ir.buttons!.toolbar.find((b: any) => b.key === 'approve')
    expect(toolbarApprove).toMatchObject({ permissionValue: 'order:approve' })
    const row = direct.ir.buttons!.row ?? []
    expect(row.find((b: any) => b.key === 'delete')).toMatchObject({ confirm: '确认删除订单？', permissionValue: 'order:delete' })
    expect(row.find((b: any) => b.dialogKey === 'edit')).toMatchObject({ confirm: '确认编辑？', permissionValue: 'order:edit' })
    const tableBtn = direct.ir.buttons!.table.find((b: any) => b.key === 'export')
    expect(tableBtn).toMatchObject({ permissionValue: 'order:export' })
    expect(direct.warnings.join('\n')).not.toContain('尚未接线')
  })

  it('按钮自带值优先：不被 actionsDetail 覆盖，并给出冲突告警', () => {
    const cfg = config({
      operationColumn: { label: '操作', btns: [{ name: '删除', type: 'danger', key: 'delete', confirm: '按钮自带确认' }] },
      actionsDetail: { delete: { confirm: 'actionsDetail 确认' } },
    } as never)
    const res = generateFromConfig(cfg)
    expect(res.isError).toBeFalsy()
    const del = (res.schema as any).operationColumn.btns.find((b: any) => b.key === 'delete')
    expect(del.confirm).toBe('按钮自带确认')
    expect(res.warnings.join('\n')).toContain('actionsDetail.delete.confirm 已登记，但显式按钮自带 confirm')
    expect(res.warnings.join('\n')).toContain('按钮值优先，未覆盖')
  })

  it('schema/IR 派生按钮（无显式按钮）：不静默，告警说明需要显式声明；visibleWhen 仍告警', () => {
    const res = generateFromConfig(
      config({ actionsDetail: { delete: { confirm: '确认删除？', permissionValue: 'order:delete', visibleWhen: { '==': [{ var: 'status' }, 'pending'] } } } } as never),
    )
    expect(res.isError).toBeFalsy()
    const warn = res.warnings.join('\n')
    expect(warn).toContain('actionsDetail.delete.confirm 已登记：schema/IR 模式需要在 toolbarBtns / tableBtns / operationColumn.btns 显式声明 key="delete"')
    expect(warn).toContain('actionsDetail.delete.permissionValue 已登记：schema/IR 模式需要')
    expect(warn).toContain('actionsDetail.delete.visibleWhen 已登记：schema/IR 模式需要在 operationColumn.btns 显式声明 key="delete" 的行按钮才生效')
  })
})

describe('P1-2d — actionsDetail 应用到 SFC 派生按钮', () => {
  it('queryBtns（add/export/import）与行按钮（view/edit/delete）消费 actionsDetail；delete.confirm 改确认文案', () => {
    const res = generateFromConfig(
      config({
        mode: 'sfc',
        actions: ['add', 'edit', 'delete', 'view', 'export', 'import'],
        actionsDetail: {
          add: { confirm: '确认新增？', permissionValue: 'order:add' },
          export: { permissionValue: 'order:export' },
          import: { confirm: '确认导入？' },
          view: { confirm: '确认查看？', permissionValue: 'order:view' },
          edit: { permissionValue: 'order:edit' },
          delete: { confirm: '确认删除？', permissionValue: 'order:delete' },
        },
      } as never),
    )
    expect(res.isError).toBeFalsy()
    const code = res.code
    // queryBtns：add / export / import
    expect(code).toContain('confirm: "确认新增？"')
    expect(code).toContain("permissionValue: 'order:add'")
    expect(code).toContain("permissionValue: 'order:export'")
    expect(code).toContain('confirm: "确认导入？"')
    // 行按钮：view / edit / delete
    expect(code).toContain('confirm: "确认查看？"')
    expect(code).toContain("permissionValue: 'order:view'")
    expect(code).toContain("permissionValue: 'order:edit'")
    expect(code).toContain('confirm: "确认删除？"')
    expect(code).toContain("permissionValue: 'order:delete'")
    // delete confirm 文案进入确认块（ElMessageBox/Modal）
    expect(code).toContain("确认删除？")
    // 不再有 confirm/permissionValue 的未接线告警（SFC 已应用）
    const warn = res.warnings.join('\n')
    expect(warn).not.toContain('尚未接线')
    expect(warn).not.toContain('需要在 toolbarBtns')
  })

  it('delete.confirm=false：跳过确认（async handleDelete 直接 runAction）；不产生未接线告警', () => {
    const res = generateFromConfig(
      config({ mode: 'sfc', actions: ['add', 'edit', 'delete'], actionsDetail: { delete: { confirm: false } } } as never),
    )
    expect(res.isError).toBeFalsy()
    expect(res.code).toContain('async function handleDelete(')
    expect(res.code).toContain("await runAction('delete', row, row")
    // 确认块不在 handleDelete 内（默认文案仍可能出现在其他位置；这里断言 handleDelete 后紧跟 runAction）
    const idx = res.code.indexOf('async function handleDelete(')
    const slice = res.code.slice(idx, idx + 220)
    expect(slice).toContain("await runAction('delete'")
    expect(slice).not.toContain('ElMessageBox.confirm')
  })

  it('schema wrapper：delete.confirm 字符串/ false 同样作用于 wrapper 的 handleDelete', () => {
    const str = generateFromConfig(
      config({ mode: 'schema', actions: ['add', 'edit', 'delete'], actionsDetail: { delete: { confirm: '确认要删除吗？' } } } as never),
    )
    expect(str.isError).toBeFalsy()
    expect(str.wrapperCode ?? '').toContain('确认要删除吗？')
    const off = generateFromConfig(
      config({ mode: 'schema', actions: ['add', 'edit', 'delete'], actionsDetail: { delete: { confirm: false } } } as never),
    )
    expect(off.isError).toBeFalsy()
    expect(off.wrapperCode ?? '').toContain('async function handleDelete(')
  })
})


describe('P1-2d-2b — actionsDetail.visibleWhen（行按钮 JSONLogic 条件显隐）', () => {
  const expr = { '==': [{ var: 'status' }, 'pending'] }

  it('显式行按钮：schema / wrapper / IR 均带 visibleWhen；无「未接线」告警', () => {
    const cfg = config({
      operationColumn: { label: '操作', btns: [{ name: '审批', type: 'primary', key: 'approve' }, { name: '删除', type: 'danger', key: 'delete' }] },
      actionsDetail: { approve: { visibleWhen: expr }, delete: { visibleWhen: { '!=': [{ var: 'row.status' }, 'closed'] } } },
    } as never)
    const res = generateFromConfig(cfg)
    expect(res.isError).toBeFalsy()
    const schema = res.schema as any
    const approve = schema.operationColumn.btns.find((b: any) => b.key === 'approve')
    expect(approve.visibleWhen).toEqual(expr)
    const del = schema.operationColumn.btns.find((b: any) => b.key === 'delete')
    expect(del.visibleWhen).toEqual({ '!=': [{ var: 'row.status' }, 'closed'] })
    const warn = res.warnings.join('\n')
    expect(warn).not.toContain('visibleWhen 已登记')
    expect(warn).not.toContain('不接线')

    const ir = crudIrFromConfig(cfg).ir
    expect(ir.buttons!.row!.find((b: any) => b.key === 'approve')!.visibleWhen).toEqual(expr)
    expect(() => validateCrudIR(ir)).not.toThrow()
  })

  it('按钮自带 visibleWhen 优先：不被 actionsDetail 覆盖，并给出冲突告警', () => {
    const own = { '==': [{ var: 'status' }, 'own'] }
    const cfg = config({
      operationColumn: { label: '操作', btns: [{ name: '审批', type: 'primary', key: 'approve', visibleWhen: own }] },
      actionsDetail: { approve: { visibleWhen: expr } },
    } as never)
    const res = generateFromConfig(cfg)
    expect(res.isError).toBeFalsy()
    expect((res.schema as any).operationColumn.btns[0].visibleWhen).toEqual(own)
    expect(res.warnings.join('\n')).toContain('actionsDetail.approve.visibleWhen 已登记，但显式行按钮自带 visibleWhen')
  })

  it('非单个 JSONLogic 表达式（数组 / 旧条件）不接线并明确告警；IR 入口拒绝非法 visibleWhen', () => {
    const arr = generateFromConfig(
      config({ operationColumn: { label: '操作', btns: [{ name: '审批', key: 'approve' }] }, actionsDetail: { approve: { visibleWhen: [expr] } } } as never),
    )
    expect(arr.isError).toBeFalsy()
    expect(arr.warnings.join('\n')).toContain('actionsDetail.approve.visibleWhen 不接线：仅支持单个 JSONLogic 表达式对象')
    expect((arr.schema as any).operationColumn.btns[0].visibleWhen).toBeUndefined()

    const legacy = generateFromConfig(
      config({ operationColumn: { label: '操作', btns: [{ name: '审批', key: 'approve' }] }, actionsDetail: { approve: { visibleWhen: { field: 'status', op: 'eq', value: 'pending' } } } } as never),
    )
    expect(legacy.warnings.join('\n')).toContain('actionsDetail.approve.visibleWhen 不接线')

    const badIr = {
      contract: 'es-plus.crud@4',
      data: { list: { method: 'GET', url: '/api/orders' }, write: {} },
      fields: [{ prop: 'status', label: '状态', inQuery: true, inTable: true, inForm: true }],
      buttons: { row: [{ name: '审批', key: 'approve', visibleWhen: { bogus: [1] } }] },
    }
    expect(() => validateCrudIR(badIr)).toThrow(/visibleWhen 非法/)
  })

  it('SFC 派生行按钮（view/edit/delete）消费 visibleWhen；工具栏动作（add/export/import）不支持行条件并告警', () => {
    const res = generateFromConfig(
      config({
        mode: 'sfc',
        actions: ['add', 'edit', 'delete', 'view', 'export'],
        actionsDetail: {
          view: { visibleWhen: expr },
          edit: { visibleWhen: { '==': [{ var: 'status' }, 'editable'] } },
          delete: { visibleWhen: { '!=': [{ var: 'status' }, 'locked'] } },
          add: { visibleWhen: expr },
          export: { visibleWhen: expr },
        },
      } as never),
    )
    expect(res.isError).toBeFalsy()
    expect(res.code).toContain('visibleWhen: {"==":[{"var":"status"},"pending"]}')
    expect(res.code).toContain('visibleWhen: {"!=":[{"var":"status"},"locked"]}')
    const warn = res.warnings.join('\n')
    expect(warn).toContain('actionsDetail.add.visibleWhen 已登记：schema/IR 模式需要在 operationColumn.btns 显式声明 key="add" 的行按钮才生效')
    expect(warn).toContain('actionsDetail.export.visibleWhen 已登记：schema/IR 模式需要在 operationColumn.btns 显式声明 key="export" 的行按钮才生效')
    // view/edit/delete 已由 SFC 派生行按钮消费 → 不告警
    expect(warn).not.toContain('actionsDetail.view.visibleWhen')
    expect(warn).not.toContain('actionsDetail.edit.visibleWhen')
    expect(warn).not.toContain('actionsDetail.delete.visibleWhen')
  })

  it('显式行按钮 hidden（静态布尔）：纳入配置契约（不再报未知键），schema / IR 保留', () => {
    const cfg = config({
      operationColumn: { label: '操作', btns: [{ name: '删除', type: 'danger', key: 'delete', hidden: true }] },
    } as never)
    const res = generateFromConfig(cfg)
    expect(res.isError).toBeFalsy()
    expect(res.warnings.join('\n')).not.toContain('未知键 "hidden"')
    expect((res.schema as any).operationColumn.btns[0].hidden).toBe(true)
    const ir = crudIrFromConfig(cfg).ir
    expect(ir.buttons!.row![0].hidden).toBe(true)
    expect(() => validateCrudIR(ir)).not.toThrow()
  })

  it('核心 isRowButtonVisible：hidden（布尔/函数）+ visibleWhen（真值可见 / 坏表达式 fail-closed / {row} 模型）', () => {
    const row = { status: 'pending', row: undefined as unknown }
    expect(isRowButtonVisible({}, row)).toBe(true)
    expect(isRowButtonVisible({ hidden: false }, row)).toBe(true)
    expect(isRowButtonVisible({ hidden: true }, row)).toBe(false)
    expect(isRowButtonVisible({ hidden: (r: any) => r.status === 'pending' }, row)).toBe(false)
    expect(isRowButtonVisible({ hidden: (r: any) => r.status === 'closed' }, row)).toBe(true)
    expect(isRowButtonVisible({ visibleWhen: expr }, row)).toBe(true)
    expect(isRowButtonVisible({ visibleWhen: { '==': [{ var: 'row.status' }, 'closed'] } }, row)).toBe(false)
    expect(isRowButtonVisible({ visibleWhen: { bogus: [1] } }, row)).toBe(false)
    // hidden 优先：hidden=true 时即使 visibleWhen 为真也隐藏
    expect(isRowButtonVisible({ hidden: true, visibleWhen: expr }, row)).toBe(false)
    // 坏函数 fail-closed
    expect(isRowButtonVisible({ hidden: () => { throw new Error('x') } }, row)).toBe(false)
  })
})
