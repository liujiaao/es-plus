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
    expect(warn).toContain('actionsDetail.delete.visibleWhen 已登记但尚未接线')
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
