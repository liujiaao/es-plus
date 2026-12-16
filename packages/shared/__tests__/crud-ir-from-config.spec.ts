/**
 * P1-1c：`StructuredCrudConfig → CrudPageIR` 投影（生成器 IR 出口）。
 *
 * 锁定：
 *   1. `generateFromConfig(mode:'schema')` 附带 `ir`（与 pageSchema 同源）与 `irLosses`；
 *   2. `crudIrFromConfig(config)` 与生成结果的 `ir` 同一份；
 *   3. `toCrudPageSchema(ir).schema` 与生成器 schema 语义相等（忽略出处键 `__esPlusSource`）——
 *      IR × 生成 schema 的**渲染面对账**；
 *   4. 写请求面按 wrapper 约定：add POST、其余非 view 弹窗 PUT `/:rowkey`、delete DELETE（无 body）；
 *   5. 逃生舱（render/formatter/旧版 dialogFormItems）逐条进 `irLosses`，不静默丢弃；
 *   6. wrapper（新/旧）edit 写请求的 rowkey 兜底：弹窗表单不含 rowkey 时回落到 `@dialog-open` 捕获的行。
 */
import { describe, it, expect } from 'vitest'
import { toCrudPageSchema } from '@es-plus/core'
import { generateFromConfig } from '../src/structured-generator.js'
import { buildCrudHostFromConfig, crudIrFromSchema } from '../src/crud-ir-host.js'
import { crudIrFromConfig } from '../src/crud-ir-from-config.js'
import type { StructuredCrudConfig } from '../src/structured-config.schema.js'

function parityConfig(): StructuredCrudConfig {
  return {
    name: '用户管理',
    apiUrl: '/api/users',
    fields: [
      { prop: 'name', label: '姓名', formtype: 'Input' },
      { prop: 'status', label: '状态', formtype: 'Input' },
    ],
    actions: ['add', 'edit', 'delete'],
    dialogs: {
      add: {
        title: '新增用户',
        formItems: [
          { prop: 'name', label: '姓名', formtype: 'Input' },
          { prop: 'status', label: '状态', formtype: 'Input' },
        ],
      },
      edit: {
        title: '编辑用户',
        formItems: [
          { prop: 'name', label: '姓名', formtype: 'Input' },
          { prop: 'status', label: '状态', formtype: 'Input' },
        ],
      },
    },
    toolbarBtns: [{ name: '新增', key: 'add', type: 'primary', dialogKey: 'add' }],
    operationColumn: {
      label: '操作',
      btns: [
        { name: '编辑', key: 'edit', dialogKey: 'edit' },
        { name: '删除', key: 'delete' },
      ],
    },
  } as StructuredCrudConfig
}

/** 忽略对象键顺序的稳定序列化（用于「语义相等」断言）。 */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    return `{${Object.keys(obj)
      .sort()
      .filter((k) => obj[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable(obj[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

describe('crudIrFromConfig — 生成器 IR 出口（P1-1c）', () => {
  it('schema 模式附带 ir / irLosses；与 crudIrFromConfig 同一份', () => {
    const config = parityConfig()
    const result = generateFromConfig({ ...config, mode: 'schema' })
    expect(result.ir, 'schema 模式应附带 ir').toBeTruthy()
    expect(result.ir!.contract).toBe('es-plus.crud@4')
    // 生成器产物带出处键 → 读回时如实记 loss（不静默）
    expect(result.irLosses!.map((l) => l.path)).toContain('__esPlusSource')
    const direct = crudIrFromConfig(config)
    expect(direct.ir).toEqual(result.ir)
    expect(direct.warnings).toEqual(result.warnings)
    // sfc 模式不附带 ir（SFC 的模板不是数据；需要 :ir 用 schema 模式/直接投影）
    const sfc = generateFromConfig({ ...config, mode: 'sfc' })
    expect(sfc.ir).toBeUndefined()
  })

  it('IR 渲染面：字段三面投影 / 对话字段提升 / 按钮 / 数据请求', () => {
    const result = generateFromConfig({ ...parityConfig(), mode: 'schema' })
    const ir = result.ir!
    expect(ir.fields.map((f) => ({ prop: f.prop, q: f.inQuery, t: f.inTable, f: f.inForm }))).toEqual([
      { prop: 'name', q: true, t: true, f: true },
      { prop: 'status', q: true, t: true, f: true },
    ])
    // 两个弹窗字段一致且与查询面兼容 → 提升为全局 inForm，弹窗不各自带 fields
    expect(ir.dialogs!.add).toEqual({ title: '新增用户' })
    expect(ir.dialogs!.edit).toEqual({ title: '编辑用户' })
    expect(ir.buttons).toEqual({
      toolbar: [{ name: '新增', key: 'add', type: 'primary', dialogKey: 'add' }],
      operationColumn: { label: '操作' },
      row: [
        { name: '编辑', key: 'edit', dialogKey: 'edit' },
        { name: '删除', key: 'delete' },
      ],
    })
    expect(ir.data).toEqual({
      list: { method: 'GET', url: '/api/users' },
      write: {
        add: { method: 'POST', url: '/api/users', body: 'form', onSuccess: 'refresh' },
        edit: { method: 'PUT', url: '/api/users/:id', body: 'form', onSuccess: 'refresh' },
        delete: { method: 'DELETE', url: '/api/users/:id', onSuccess: 'refresh' },
      },
    })
  })

  it('IR × 生成 schema 对账：toCrudPageSchema(ir).schema 与生成器 schema 语义相等', () => {
    const result = generateFromConfig({ ...parityConfig(), mode: 'schema' })
    const regenerated = toCrudPageSchema(result.ir!).schema
    const generated = { ...result.schema! } as Record<string, unknown>
    delete generated.__esPlusSource
    expect(stable(regenerated)).toBe(stable(generated))
  })

  it('写请求面：自定义弹窗键 → PUT；view / hasCustomRender 不发写；无 delete 动作不派生 delete 写', () => {
    const base = {
      name: 'X',
      apiUrl: 'https://api.example.com/orders/',
      fields: [{ prop: 'id', label: 'ID', formtype: 'Input' }],
      actions: ['view', 'add', 'approve'],
      tableOptions: { rowkey: 'orderId' },
      dialogs: {
        add: { title: '新增' },
        view: { title: '查看' },
        approve: { title: '审批' },
        upload: { title: '上传', hasCustomRender: true },
      },
    } as unknown as StructuredCrudConfig
    const host = buildCrudHostFromConfig(base)
    expect(host.list).toEqual({ method: 'GET', url: 'https://api.example.com/orders' })
    expect(Object.keys(host.write).sort()).toEqual(['add', 'approve'])
    expect(host.write.add).toEqual({
      method: 'POST',
      url: 'https://api.example.com/orders',
      body: 'form',
      onSuccess: 'refresh',
    })
    expect(host.write.approve).toEqual({
      method: 'PUT',
      url: 'https://api.example.com/orders/:orderId',
      body: 'form',
      onSuccess: 'refresh',
    })
    expect(host.write.delete).toBeUndefined()
  })

  it('旧版 dialogFormItems 模式：不静默 —— irLosses 点名 dialogFormItems，且不伪造 add/edit 写请求', () => {
    const legacy = {
      name: '旧版',
      apiUrl: '/api/legacy',
      fields: [{ prop: 'name', label: '名称', formtype: 'Input' }],
      actions: ['add', 'edit', 'delete'],
      dialogFormItems: [{ prop: 'name', label: '名称', formtype: 'Input' }],
    } as unknown as StructuredCrudConfig
    const result = generateFromConfig({ ...legacy, mode: 'schema' })
    const paths = result.irLosses!.map((l) => l.path)
    expect(paths).toContain('dialogFormItems')
    expect(result.ir!.dialogs).toBeUndefined()
    // P1-2b：旧版模式（dialogFormItems）的 add-confirm / edit-confirm / @delete 也按旧约定进写请求面
    // （与旧 wrapper 的 POST/PUT/DELETE 对齐）；但弹窗字段本身不承载（ir.dialogs 缺失 + losses 点名）
    expect(result.ir!.dialogs).toBeUndefined()
    expect(result.ir!.data.write).toEqual({
      add: { method: 'POST', url: '/api/legacy', body: 'form', onSuccess: 'refresh' },
      edit: { method: 'PUT', url: '/api/legacy/:id', body: 'form', onSuccess: 'refresh' },
      delete: { method: 'DELETE', url: '/api/legacy/:id', onSuccess: 'refresh' },
    })
  })

  it('逃生舱（render/formatter）进 irLosses/警告；to(ir) 不再发射非法函数占位', () => {
    const withEscapes = {
      name: '逃生舱',
      apiUrl: '/api/x',
      fields: [
        { prop: 'status', label: '状态', formtype: 'Input', render: "(row) => row.status" },
        { prop: 'amount', label: '金额', formtype: 'Input', formatter: '(row) => row.amount.toFixed(2)' },
      ],
      actions: ['add'],
    } as unknown as StructuredCrudConfig
    const result = generateFromConfig({ ...withEscapes, mode: 'schema' })
    const paths = result.irLosses!.map((l) => l.path)
    // render → schema 列上的 scopedSlots 插槽（函数无法进 JSON）→ 读回记 loss
    expect(paths).toContain('columns[0].scopedSlots')
    // 无 dialogs 走旧版模式：dialogFormItems 不投影（同一条不静默纪律）
    expect(paths).toContain('dialogFormItems')
    // formatter 在 schema 生成期已被降级为告警（生成物无函数），IR 读回无 loss 但告警仍在
    expect(result.warnings.join('\n')).toContain('formatter')
    // 读回的 IR 能再次投影（不把 render/formatter 字符串当函数发射）
    const back = toCrudPageSchema(result.ir!).schema as Record<string, unknown>
    expect(JSON.stringify(back)).not.toContain('row.status')
    expect(JSON.stringify(back)).not.toContain('toFixed')
  })

  it('crudIrFromSchema：schema 无法读回（缺 apiParams.url）时抛错，不返回半成品 IR', () => {
    expect(() => crudIrFromSchema({ columns: [] }, { apiUrl: '/api/x', actions: ['add'] } as any)).toThrow(
      /无法读回为 IR/,
    )
  })
})

describe('wrapper 生成物 — edit 写请求的 rowkey 兜底（P1-1c）', () => {
  it('新 wrapper：监听 @dialog-open、PUT 的 rowkey 从打开时的行回落（P1-2c 起在 runAction 里统一解析）', () => {
    const { wrapperCode } = generateFromConfig({ ...parityConfig(), mode: 'schema' })
    expect(wrapperCode).toContain('@dialog-open="handleDialogOpen"')
    expect(wrapperCode).toContain('const dialogRows = {}')
    expect(wrapperCode).toContain('if (row) dialogRows[key] = row')
    expect(wrapperCode).toContain('dialogRows[dialogKey]')
    // 弹窗确认把打开时的行与表单一起交给 runAction；URL 参数 row 优先、form 回落
    expect(wrapperCode).toContain("runAction('edit', dialogRows[dialogKey] || {}, data || {})")
    expect(wrapperCode).toContain('let value = (row || {})[name]')
    expect(wrapperCode).toContain("if (value === undefined || value === null || value === '') value = (form || {})[name]")
    // 请求表里 edit PUT 仍是 /:rowkey 模板
    expect(wrapperCode).toContain("'edit': { method: 'PUT', url: '/api/users/:id'")
  })

  it('旧 wrapper：@dialog-open 捕获行，edit-confirm 交给 runAction（row 回落 dialogRows.edit）', () => {
    const legacy = {
      name: '旧版',
      apiUrl: '/api/legacy',
      fields: [{ prop: 'name', label: '名称', formtype: 'Input' }],
      actions: ['add', 'edit', 'delete'],
      dialogFormItems: [{ prop: 'name', label: '名称', formtype: 'Input' }],
    } as unknown as StructuredCrudConfig
    const { wrapperCode } = generateFromConfig({ ...legacy, mode: 'schema' })
    expect(wrapperCode).toContain('@dialog-open="handleDialogOpen"')
    expect(wrapperCode).toContain('const row = dialogRows.edit || (data && typeof data === \'object\' ? data : {})')
    expect(wrapperCode).toContain("runAction('edit', row, data || {}, '编辑成功', '编辑失败')")
    expect(wrapperCode).toContain("'edit': { method: 'PUT', url: '/api/legacy/:id'")
  })
})

/**
 * P2-1b：`fields[].$id` 只进出处（IR），不渲染。
 */
describe('P2-1b — fields[].$id 出处（只进 IR，不渲染）', () => {
  const cfg = (): StructuredCrudConfig =>
    ({
      name: '字段出处',
      apiUrl: '/api/fields',
      fields: [
        { $id: 'f-name', prop: 'name', label: '姓名', formtype: 'Input' },
        { $id: 'f-status', prop: 'status', label: '状态', formtype: 'Input' },
        { prop: 'remark', label: '备注', formtype: 'Input' },
      ],
      actions: ['add', 'edit', 'delete'],
      dialogs: {
        add: {
          title: '新增',
          formItems: [
            { $id: 'f-name', prop: 'name', label: '姓名', formtype: 'Input' },
            { $id: 'f-dialog-note', prop: 'note', label: '说明', formtype: 'Input' },
          ],
        },
      },
    }) as unknown as StructuredCrudConfig

  it('IR 字段按 prop 匹配 config.fields / dialogs[].formItems 的 $id；无 $id 的字段不伪造', () => {
    const r = crudIrFromConfig(cfg())
    const byProp = new Map(r.ir.fields.map((f) => [f.prop, f]))
    expect(byProp.get('name')?.$id).toBe('f-name')
    expect(byProp.get('status')?.$id).toBe('f-status')
    expect(byProp.get('remark')?.$id).toBeUndefined()
    // 只出现在弹窗 formItems 的字段也带出处
    if (byProp.has('note')) expect(byProp.get('note')?.$id).toBe('f-dialog-note')
    // 同一 $id 出现在 fields 与 dialogs 时按 prop 首次匹配，不产生重复
    const ids = r.ir.fields.map((f) => f.$id).filter(Boolean)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('$id 不渲染：页 schema / 生成代码不把 $id 作为字段键；只可能出现在 __esPlusSource 出处', () => {
    const { schema } = generateFromConfig({ ...cfg(), mode: 'schema' })
    const withoutSource = JSON.parse(JSON.stringify(schema, (k, v) => (k === '__esPlusSource' ? '[source]' : v)))
    expect(JSON.stringify(withoutSource)).not.toContain('"$id"')
    // 渲染面（columns / formItems）不含 $id
    const s = withoutSource as any
    const items = [...(s.columns ?? []), ...(s.formItems ?? []), ...(s.dialogs?.add?.formItems ?? [])]
    for (const it of items) expect(it.$id).toBeUndefined()
    // 直接 toCrudPageSchema（IR 带 $id）也不把 $id 写进渲染面
    const ir = crudIrFromConfig(cfg()).ir
    const rendered = toCrudPageSchema(ir)
    expect(JSON.stringify(rendered.schema)).not.toContain('"$id"')
  })
})
