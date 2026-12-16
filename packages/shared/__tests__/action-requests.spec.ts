/**
 * P1-2b：`actionsDetail` 契约 + 显式动作请求表（IR 写请求面同源）。
 *
 * 锁定：
 *   1. 无 actionsDetail 的旧配置：旧约定（add POST / 弹窗 PUT / delete DELETE）原样保留、**无告警**（不破坏存量）；
 *   2. 声明 actionsDetail 后：request 优先；缺 key 回退旧约定并给 deprecated 告警；自定义动作（approve）进
 *      entries/customKeys 与 IR `data.write`；
 *   3. `confirm` / `visibleWhen` / `permissionValue` 进契约但 P1-2b 未接线 → 显式告警（不静默）；
 *   4. `view`/`export`/`import` 的 request 不生成写请求（告警）；`patch-row` 在生成物暂按 refresh（告警）；
 *   5. i18n 开/关不影响 method/url（写请求是数据，不是标题约定）；
 *   6. 配置校验：非法 method / body 映射被 Zod 拒绝；合法 actionsDetail 通过校验。
 */
import { describe, it, expect } from 'vitest'
import { StructuredCrudConfigSchema } from '../src/structured-config.schema.js'
import { normalizeActionRequest, planActionRequests } from '../src/action-requests.js'
import { generateFromConfig } from '../src/structured-generator.js'
import { crudIrFromConfig } from '../src/crud-ir-from-config.js'
import type { StructuredCrudConfig } from '../src/structured-config.schema.js'

function baseConfig(extra: Partial<StructuredCrudConfig> = {}): StructuredCrudConfig {
  return {
    name: 'OrderManage',
    apiUrl: '/api/orders',
    fields: [
      { prop: 'no', label: '单号', formtype: 'Input' },
      { prop: 'status', label: '状态', formtype: 'Input' },
    ],
    actions: ['add', 'edit', 'delete'],
    dialogs: {
      add: {
        title: '新增订单',
        formItems: [
          { prop: 'no', label: '单号', formtype: 'Input' },
          { prop: 'status', label: '状态', formtype: 'Input' },
        ],
      },
      edit: {
        title: '编辑订单',
        formItems: [
          { prop: 'no', label: '单号', formtype: 'Input' },
          { prop: 'status', label: '状态', formtype: 'Input' },
        ],
      },
    },
    ...extra,
  } as StructuredCrudConfig
}

describe('actionsDetail — 配置契约（Zod）', () => {
  it('合法 actionsDetail 通过校验（request + 预留字段）', () => {
    const parsed = StructuredCrudConfigSchema.safeParse(
      baseConfig({
        actionsDetail: {
          approve: { request: { method: 'POST', url: '/api/orders/:id/approve' } },
          edit: {
            request: {
              method: 'PUT',
              url: '/api/orders/:id',
              body: { id: 'row.id', status: 'form.status' },
              onSuccess: 'reload',
            },
            confirm: '确认保存？',
            permissionValue: 'order:edit',
          },
        },
      } as never),
    )
    expect(parsed.success).toBe(true)
  })

  it('非法 method / body 映射被拒绝（不静默通过）', () => {
    const badMethod = StructuredCrudConfigSchema.safeParse(
      baseConfig({ actionsDetail: { approve: { request: { method: 'FETCH', url: '/x' } } } } as never),
    )
    expect(badMethod.success).toBe(false)
    const badBody = StructuredCrudConfigSchema.safeParse(
      baseConfig({
        actionsDetail: { approve: { request: { method: 'POST', url: '/x', body: { id: 'id' } } } },
      } as never),
    )
    expect(badBody.success).toBe(false)
    expect(JSON.stringify(badBody)).toContain('row.<字段>')
  })

  it('normalizeActionRequest：方法大写/默认字段/非法映射抛错', () => {
    expect(normalizeActionRequest({ method: 'post', url: '/x' }, 'p')).toEqual({ method: 'POST', url: '/x' })
    expect(() => normalizeActionRequest({ method: 'NOPE', url: '/x' }, 'p')).toThrow(/只支持/)
    expect(() => normalizeActionRequest({ method: 'POST', url: '/x', body: { a: 'row.id.deep' } }, 'p')).toThrow(
      /单层路径/,
    )
    expect(() => normalizeActionRequest({ method: 'POST', url: '/x', onSuccess: 'refetch' }, 'p')).toThrow(/onSuccess/)
  })
})

describe('planActionRequests — 显式优先 + 旧约定回退', () => {
  it('未声明 actionsDetail：旧约定原样保留，且无 deprecated 告警', () => {
    const plan = planActionRequests(baseConfig())
    expect(plan.entries).toEqual({
      add: { method: 'POST', url: '/api/orders', body: 'form', onSuccess: 'refresh' },
      edit: { method: 'PUT', url: '/api/orders/:id', body: 'form', onSuccess: 'refresh' },
      delete: { method: 'DELETE', url: '/api/orders/:id', onSuccess: 'refresh' },
    })
    expect(plan.warnings).toEqual([])
    expect(plan.customKeys).toEqual([])
    expect(plan.conventionKeys.sort()).toEqual(['add', 'delete', 'edit'])
  })

  it('自定义 rowkey：约定 URL 用 :rowkey；actionsDetail.request 显式覆盖优先', () => {
    const plan = planActionRequests(
      baseConfig({
        tableOptions: { rowkey: 'orderNo' },
        actionsDetail: {
          add: { request: { method: 'POST', url: '/api/orders/create' } },
          approve: { request: { method: 'POST', url: '/api/orders/:orderNo/approve' } },
        },
      } as never),
    )
    expect(plan.entries.add).toEqual({ method: 'POST', url: '/api/orders/create' })
    expect(plan.entries.approve).toEqual({ method: 'POST', url: '/api/orders/:orderNo/approve' })
    expect(plan.entries.edit).toEqual({
      method: 'PUT',
      url: '/api/orders/:orderNo',
      body: 'form',
      onSuccess: 'refresh',
    })
    expect(plan.entries.delete).toEqual({ method: 'DELETE', url: '/api/orders/:orderNo', onSuccess: 'refresh' })
    expect(plan.customKeys).toEqual(['approve'])
    // 缺 request 的 edit/delete 走旧约定 → deprecated 告警点名
    const warn = plan.warnings.join('\n')
    expect(warn).toContain('缺少 actionsDetail.edit.request')
    expect(warn).toContain('缺少 actionsDetail.delete.request')
    expect(warn).toContain('deprecated')
    expect(warn).not.toContain('缺少 actionsDetail.add.request')
    expect(warn).not.toContain('缺少 actionsDetail.approve.request')
  })

  it('confirm / permissionValue 需显式按钮才接线；visibleWhen 仍显式告警（不静默）', () => {
    const plan = planActionRequests(
      baseConfig({
        actionsDetail: {
          delete: {
            request: { method: 'DELETE', url: '/api/orders/:id' },
            confirm: '确认删除？',
            permissionValue: 'order:delete',
            visibleWhen: { '==': [{ var: 'status' }, 'pending'] },
          },
        },
      } as never),
    )
    const warn = plan.warnings.join('\n')
    // P1-2d：confirm / permissionValue 已接线 —— 无显式按钮时明确告知需要显式声明（派生按钮不接线）
    expect(warn).toContain('actionsDetail.delete.confirm 已登记：schema/IR 模式需要在 toolbarBtns / tableBtns / operationColumn.btns 显式声明 key="delete" 的按钮才生效')
    expect(warn).toContain('actionsDetail.delete.permissionValue 已登记：schema/IR 模式需要在 toolbarBtns / tableBtns / operationColumn.btns 显式声明 key="delete" 的按钮才生效')
    // visibleWhen 仍待运行支持
    expect(warn).toContain('actionsDetail.delete.visibleWhen 已登记：schema/IR 模式需要在 operationColumn.btns 显式声明 key="delete" 的行按钮才生效')
    expect(warn).not.toContain('actionsDetail.delete.confirm 已登记但 P1-2b 尚未接线')
    // request 仍生效
    expect(plan.entries.delete).toEqual({ method: 'DELETE', url: '/api/orders/:id' })
  })

  it('view/export/import 的 request 不生成写请求；无 request 的自定义 key 只告警；patch-row 提示', () => {
    const plan = planActionRequests(
      baseConfig({
        actions: ['add', 'edit', 'delete', 'view', 'export'],
        dialogs: {
          add: { title: '新增' },
          view: { title: '查看' },
        },
        actionsDetail: {
          view: { request: { method: 'PUT', url: '/api/orders/:id' } },
          export: { request: { method: 'POST', url: '/api/orders/export' } },
          ghost: { confirm: 'x' },
          audit: { request: { method: 'POST', url: '/api/orders/:id/audit', onSuccess: 'patch-row' } },
        },
      } as never),
    )
    expect(plan.entries.view).toBeUndefined()
    expect(plan.entries.export).toBeUndefined()
    expect(plan.entries.ghost).toBeUndefined()
    expect(plan.entries.audit).toEqual({
      method: 'POST',
      url: '/api/orders/:id/audit',
      onSuccess: 'patch-row',
    })
    const warn = plan.warnings.join('\n')
    expect(warn).toContain('actionsDetail.view.request 不会生成')
    expect(warn).toContain('actionsDetail.export.request 不会生成')
    expect(warn).toContain('actionsDetail.ghost 缺少 request')
    // P1-2c：patch-row 已接线（生成物与 :ir 同语义）→ 不再告警
    expect(warn).not.toContain("onSuccess='patch-row'")
    // 自定义动作 audit 未出现在任何按钮面 → 明确提示不会自动触发
    expect(warn).toContain('actionsDetail.audit：按钮面未声明 key="audit"')
  })
})

describe('actionsDetail — IR 写请求面同源（generator / crudIrFromConfig）', () => {
  const withDetail = (i18n: boolean): StructuredCrudConfig =>
    baseConfig({
      i18n,
      actionsDetail: {
        add: { request: { method: 'POST', url: '/api/orders' } },
        approve: { request: { method: 'POST', url: '/api/orders/:id/approve' } },
        delete: { request: { method: 'DELETE', url: '/api/orders/:id', onSuccess: 'reload' } },
      },
    } as never)

  it('generateFromConfig(mode:schema) 的 ir.data.write 采用 actionsDetail（含自定义 approve）', () => {
    const result = generateFromConfig({ ...withDetail(false), mode: 'schema' })
    expect(result.ir!.data.write.approve).toEqual({ method: 'POST', url: '/api/orders/:id/approve' })
    expect(result.ir!.data.write.add).toEqual({ method: 'POST', url: '/api/orders' })
    expect(result.ir!.data.write.delete).toEqual({
      method: 'DELETE',
      url: '/api/orders/:id',
      onSuccess: 'reload',
    })
    // 未声明 request 的 edit 仍走约定（并 deprecated 告警）
    expect(result.ir!.data.write.edit).toEqual({
      method: 'PUT',
      url: '/api/orders/:id',
      body: 'form',
      onSuccess: 'refresh',
    })
    const warn = result.warnings.join('\n')
    expect(warn).toContain('缺少 actionsDetail.edit.request')
    // 自定义 approve 无按钮面：提示不会自动触发（请求表/IR 写面仍生成）
    expect(warn).toContain('actionsDetail.approve：按钮面未声明 key="approve"')
  })

  it('i18n 开/关不影响写请求的 method/url（写是数据，不是标题约定）', () => {
    const off = generateFromConfig({ ...withDetail(false), mode: 'schema' })
    const on = generateFromConfig({ ...withDetail(true), mode: 'schema' })
    expect(off.ir!.data.write).toEqual(on.ir!.data.write)
    expect(crudIrFromConfig(withDetail(false)).host.write).toEqual(crudIrFromConfig(withDetail(true)).host.write)
    expect(JSON.stringify(off.ir!.data.write)).toContain('"/api/orders/:id/approve"')
    expect(JSON.stringify(on.ir!.data.write)).toContain('"/api/orders/:id/approve"')
  })

  it('crudIrFromConfig：warnings 与生成器一致；host.write 含自定义动作；预留字段进告警', () => {
    const config = baseConfig({
      actionsDetail: {
        approve: {
          request: { method: 'POST', url: '/api/orders/:id/approve' },
          permissionValue: 'order:approve',
        },
      },
    } as never)
    const direct = crudIrFromConfig(config)
    const gen = generateFromConfig({ ...config, mode: 'schema' })
    expect(direct.warnings).toEqual(gen.warnings)
    expect(direct.host.write.approve).toEqual({ method: 'POST', url: '/api/orders/:id/approve' })
    expect(direct.warnings.join('\n')).toContain('actionsDetail.approve.permissionValue 已登记：schema/IR 模式需要在 toolbarBtns / tableBtns / operationColumn.btns 显式声明 key="approve" 的按钮才生效')
  })
})
