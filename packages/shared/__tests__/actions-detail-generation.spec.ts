/**
 * P1-2c：`actionsDetail` → 生成物（schema 新/旧 wrapper + SFC 显式请求表）。
 *
 * 锁定：
 *   1. 生成物不再按 `key === 'add'` / `title === '新增'` 推导 method/url —— method/url/body/onSuccess 全在
 *      `ACTION_REQUESTS` 表里（与 IR `data.write` 同一份解析）；
 *   2. `approve` 自定义动作：schema wrapper `handleBtnClick` 分发到 runAction；SFC 暴露 `handleAction`；
 *      URL 模板 `/api/orders/:id/approve` 原样生成；
 *   3. `i18n` 开/关：请求表逐字节相同（method/url 不受标签/标题影响）；
 *   4. 旧约定回退仍可用（`actionsDetail` 未声明静默；声明后缺 key 告警）；
 *   5. 映射 body / onSuccess（reload/none）进表；旧 wrapper 的 add-confirm/edit-confirm 也走 runAction；
 *   6. `@delete` 由 runAction('delete', …) 执行（不再手写 URL 拼接）。
 */
import { describe, it, expect } from 'vitest'
import { generateFromConfig } from '../src/structured-generator.js'
import type { StructuredCrudConfig } from '../src/structured-config.schema.js'

function config(extra: Partial<StructuredCrudConfig> = {}): StructuredCrudConfig {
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
    toolbarBtns: [
      { name: '新增', type: 'primary', dialogKey: 'add' },
      { name: '审批', type: 'primary', key: 'approve' },
    ],
    operationColumn: {
      label: '操作',
      btns: [
        { name: '编辑', type: 'primary', dialogKey: 'edit' },
        { name: '删除', type: 'danger', key: 'delete' },
      ],
    },
    actionsDetail: {
      add: { request: { method: 'POST', url: '/api/orders', body: 'form' } },
      edit: {
        request: { method: 'PUT', url: '/api/orders/:id', body: 'form', onSuccess: 'reload' },
      },
      approve: {
        request: {
          method: 'POST',
          url: '/api/orders/:id/approve',
          body: { id: 'row.id', note: 'form.note' },
          onSuccess: 'none',
        },
      },
      delete: { request: { method: 'DELETE', url: '/api/orders/:id', onSuccess: 'none' } },
    },
    ...extra,
  } as StructuredCrudConfig
}

function requestTable(code: string): string {
  const start = code.indexOf('const ACTION_REQUESTS')
  if (start < 0) return ''
  const end = code.indexOf('\n}', start)
  return code.slice(start, end + 2)
}

describe('P1-2c — schema wrapper 显式请求表', () => {
  it('ACTION_REQUESTS 携带 approve/edit/delete/add 的 method/url/body/onSuccess（映射体原样）', () => {
    const { wrapperCode } = generateFromConfig({ ...config(), mode: 'schema' })
    const table = requestTable(wrapperCode)
    expect(table).toContain("'add': { method: 'POST', url: '/api/orders', body: 'form' }")
    expect(table).toContain("'edit': { method: 'PUT', url: '/api/orders/:id', body: 'form', onSuccess: 'reload' }")
    expect(table).toContain("'approve': { method: 'POST', url: '/api/orders/:id/approve', body: {\"id\":\"row.id\",\"note\":\"form.note\"}, onSuccess: 'none' }")
    expect(table).toContain("'delete': { method: 'DELETE', url: '/api/orders/:id', onSuccess: 'none' }")
  })

  it('不再按 key 约定推导 method/url；handleBtnClick 分发自定义 approve；handleDialogConfirm 走 runAction', () => {
    const { wrapperCode } = generateFromConfig({ ...config(), mode: 'schema' })
    expect(wrapperCode).not.toContain("key === 'add' ? 'POST' : 'PUT'")
    expect(wrapperCode).not.toContain('method = ') // 没有任何运行时 method 推导变量
    expect(wrapperCode).toContain('async function runAction(')
    expect(wrapperCode).toContain('const req = ACTION_REQUESTS[key]')
    expect(wrapperCode).toContain("if (key === 'approve') {")
    expect(wrapperCode).toContain("runAction('approve', payloadRow, payloadRow)")
    expect(wrapperCode).toContain("runAction('add', dialogRows[dialogKey] || {}, data || {})")
    expect(wrapperCode).toContain("runAction('edit', dialogRows[dialogKey] || {}, data || {})")
    // URL 参数 row 优先、form 回落；映射缺值报错（与 IR resolveCrudRequest 同语义）
    expect(wrapperCode).toContain('let value = (row || {})[name]')
    expect(wrapperCode).toContain("if (value === undefined || value === null || value === '') value = (form || {})[name]")
    expect(wrapperCode).toContain("throw new Error('请求体映射 ' + field + ' 取不到值：' + expr)")
    // 删除：确认后 runAction('delete', …)
    expect(wrapperCode).toContain("await runAction('delete', row, row, '删除成功', '删除失败')")
    expect(wrapperCode).not.toContain("method: 'DELETE' })")
  })

  it('onSuccess 语义接线：reload → httpRequestInstance；none 不刷新；默认 refresh；patch-row 就地合并', () => {
    const { wrapperCode } = generateFromConfig({ ...config(), mode: 'schema' })
    expect(wrapperCode).toContain("if (mode === 'reload') {")
    expect(wrapperCode).toContain('table?.httpRequestInstance?.()')
    expect(wrapperCode).toContain("} else if (mode === 'patch-row') {")
    expect(wrapperCode).toContain('Object.assign(row, patch)')
    expect(wrapperCode).toContain("} else if (mode !== 'none') {")
    expect(wrapperCode).toContain('crudRef.value?.refresh?.()')
    const patch = generateFromConfig({
      ...config(),
      actionsDetail: { approve: { request: { method: 'POST', url: '/api/orders/:id/approve', onSuccess: 'patch-row' } } },
    } as never)
    expect(patch.warnings.join('\n')).not.toContain("onSuccess='patch-row'")
    expect(patch.wrapperCode).toContain("onSuccess: 'patch-row'")
  })

  it('i18n 开/关：请求表逐字节相同（写请求是数据，不是标签/标题约定）', () => {
    const off = generateFromConfig({ ...config({ i18n: false }), mode: 'schema' })
    const on = generateFromConfig({ ...config({ i18n: true }), mode: 'schema' })
    expect(requestTable(off.wrapperCode)).toBe(requestTable(on.wrapperCode))
    expect(requestTable(off.wrapperCode)).toContain("url: '/api/orders/:id/approve'")
    expect(requestTable(off.wrapperCode)).toContain("method: 'POST'")
  })

  it('旧约定回退：声明 actionsDetail 但缺 add → 表里仍是 POST /api/orders + deprecated 告警', () => {
    const cfg = config({ actionsDetail: { approve: { request: { method: 'POST', url: '/api/orders/:id/approve' } } } } as never)
    const r = generateFromConfig({ ...cfg, mode: 'schema' })
    expect(requestTable(r.wrapperCode)).toContain("'add': { method: 'POST', url: '/api/orders', body: 'form', onSuccess: 'refresh' }")
    expect(r.warnings.join('\n')).toContain('缺少 actionsDetail.add.request')
    expect(r.warnings.join('\n')).toContain('deprecated')
  })
})

describe('P1-2c — 旧 wrapper 也走显式请求表', () => {
  const legacy = {
    name: '旧版',
    apiUrl: '/api/legacy',
    fields: [{ prop: 'name', label: '名称', formtype: 'Input' }],
    actions: ['add', 'edit', 'delete'],
    dialogFormItems: [{ prop: 'name', label: '名称', formtype: 'Input' }],
    actionsDetail: {
      add: { request: { method: 'POST', url: '/api/legacy/new' } },
      edit: { request: { method: 'PUT', url: '/api/legacy/:id', onSuccess: 'reload' } },
    },
  } as unknown as StructuredCrudConfig

  it('add-confirm / edit-confirm 映射到 runAction；告警保留 deprecated 的 delete 回退', () => {
    const r = generateFromConfig({ ...legacy, mode: 'schema' })
    // 旧 wrapper 不再手写 `httpRequest({ url, method: 'POST', data })` 约定分支
    expect(r.wrapperCode).not.toContain("method: 'POST', data")
    expect(r.wrapperCode).not.toContain("method: 'PUT', data")
    expect(requestTable(r.wrapperCode)).toContain("'add': { method: 'POST', url: '/api/legacy/new' }")
    expect(requestTable(r.wrapperCode)).toContain("'edit': { method: 'PUT', url: '/api/legacy/:id', onSuccess: 'reload' }")
    expect(r.wrapperCode).toContain("runAction('add', {}, data || {}, '新增成功', '新增失败')")
    expect(r.wrapperCode).toContain("const row = dialogRows.edit || (data && typeof data === 'object' ? data : {})")
    expect(r.wrapperCode).toContain("runAction('edit', row, data || {}, '编辑成功', '编辑失败')")
    expect(r.warnings.join('\n')).toContain('缺少 actionsDetail.delete.request')
  })
})

describe('P1-2c — SFC 模式显式请求表 + handleAction', () => {
  it('SFC 用 DIALOG_ACTION_KEYS 映射标题→action key；runAction 查表（不再有 POST/PUT 三元约定）', () => {
    const r = generateFromConfig({ ...config(), mode: 'sfc', target: 'vue3', typescript: true })
    expect(r.code).not.toContain("? 'POST' : 'PUT'")
    expect(r.code).not.toContain("title === ${q(DIALOG_TITLES.add)}")
    expect(r.code).toContain("const DIALOG_ACTION_KEYS: Record<string, string> = { ['新增']: 'add', ['编辑']: 'edit' }")
    expect(r.code).toContain("const actionKey = DIALOG_ACTION_KEYS[title] || ''")
    expect(r.code).toContain("const ok = await runAction(actionKey, row, formData, title + '成功', title + '失败')")
    expect(r.code).toContain('if (ok) close()')
    expect(requestTable(r.code)).toContain("'approve': { method: 'POST', url: '/api/orders/:id/approve'")
    expect(requestTable(r.code)).toContain("'edit': { method: 'PUT', url: '/api/orders/:id', body: 'form', onSuccess: 'reload' }")
    expect(r.code).toContain("await runAction('delete', row, row, '删除成功', '删除失败')")
  })

  it('自定义动作在 SFC 暴露 handleAction（vue3 defineExpose / vue2 return）+ 显式告警（不自动造按钮）', () => {
    const v3 = generateFromConfig({ ...config(), mode: 'sfc', target: 'vue3', typescript: true })
    expect(v3.code).toContain('async function handleAction(key: string, row: any = {}, form: any = row) {')
    expect(v3.code).toContain('return runAction(key, row, form)')
    expect(v3.code).toContain('defineExpose({ handleAction })')
    expect(v3.warnings.join('\n')).toContain('actionsDetail 自定义动作（approve）在 SFC 模式以 handleAction 暴露')
    const v2 = generateFromConfig({ ...config(), mode: 'sfc', target: 'vue2' })
    expect(v2.code).toContain('handleAction')
    expect(v2.code).toContain('return { queryForm')
    expect(v2.code).not.toContain('defineExpose(')
    expect(v2.code).toContain('handleAction')
  })

  it('SFC i18n 开/关：请求表逐字节相同', () => {
    const off = generateFromConfig({ ...config({ i18n: false }), mode: 'sfc' })
    const on = generateFromConfig({ ...config({ i18n: true }), mode: 'sfc' })
    expect(requestTable(off.code)).toBe(requestTable(on.code))
    expect(requestTable(off.code)).toContain("url: '/api/orders/:id/approve'")
  })
})
