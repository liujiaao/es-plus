/**
 * P1-2a：`defineCrudService` 与真实页面的集成（vue3）。
 *
 * 1. 三件套：`httpRequest` 进组件、`apiParams`/`configTableOut` 进 `tableOptions` ——
 *    挂载即拉数、查询带 query、响应信封被 `configTableOut` 映射，业务代码**零 formParams 手工拼装**
 *    （transport 收到的请求只有 `{ url, method, query?, data? }`）；
 * 2. `service.requestSpec` 直接产出 `CrudPageIR.data`（list/write）→ `<es-crud-page :ir>` 的
 *    新增/编辑/删除全部经 service 的 transport，写后自动 refresh。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import ElementPlus from 'element-plus'
import EsPlus, { defineCrudService } from '../src/index'
import EsCrudPage from '../src/components/es-crud-page/src/es-crud-page.vue'
import type { CrudPageSchema } from '../src/components/es-crud-page/src/types'
import type { CrudPageIR } from '@es-plus/core'
import { findButtonByText } from './runtime-harness'

interface Call {
  url: string
  method: string
  query?: Record<string, unknown>
  data?: Record<string, unknown>
}

function setupService(seed: Array<Record<string, unknown>>) {
  let store = seed.map((r) => ({ ...r }))
  let nextId = Math.max(0, ...store.map((r) => Number(r.id) || 0)) + 1
  const calls: Call[] = []
  const service = defineCrudService({
    baseUrl: 'https://api.example.com',
    resource: '/users',
    rowkey: 'id',
    response: { total: 'total', tableData: 'list', pageSize: 'pageSize', current: 'pageIndex' },
    transport: async ({ url, method, query, data }) => {
      calls.push({
        url,
        method,
        ...(query !== undefined ? { query } : {}),
        ...(data !== undefined ? { data: data as Record<string, unknown> } : {}),
      })
      if (method === 'GET') {
        const kw = String(query?.name ?? '').trim()
        const filtered = kw ? store.filter((r) => String(r.name || '').includes(kw)) : store
        const pageIndex = Number(query?.pageIndex ?? 1)
        const pageSize = Number(query?.pageSize ?? 10)
        const start = (pageIndex - 1) * pageSize
        return { total: filtered.length, list: filtered.slice(start, start + pageSize), pageSize, pageIndex }
      }
      if (method === 'POST' && url === 'https://api.example.com/users') {
        store.push({ id: nextId++, ...(data || {}) })
        return { code: 0 }
      }
      const m = /\/users\/(\d+)$/.exec(url)
      if (m && method === 'PUT') {
        const id = Number(m[1])
        const i = store.findIndex((r) => Number(r.id) === id)
        if (i >= 0) store[i] = { ...store[i], ...(data || {}) }
        return { code: 0 }
      }
      if (m && method === 'DELETE') {
        const id = Number(m[1])
        store = store.filter((r) => Number(r.id) !== id)
        return { code: 0 }
      }
      throw new Error(`unexpected request: ${method} ${url}`)
    },
  })
  return {
    service,
    calls,
    get store() {
      return store
    },
  }
}

async function settle() {
  await flushPromises()
  await nextTick()
}

function rowButton(rowText: string, buttonText: string): HTMLButtonElement | null {
  const rows = Array.from(document.querySelectorAll('.el-table__body-wrapper tbody tr.el-table__row'))
  const row = rows.find((r) => (r.textContent || '').includes(rowText))
  return row ? findButtonByText(row, buttonText) : null
}

let be: ReturnType<typeof setupService>

beforeEach(() => {
  be = setupService([
    { id: 1, name: 'Alice', status: 'active' },
    { id: 2, name: 'Bob', status: 'disabled' },
  ])
})

afterEach(() => {
  vi.restoreAllMocks()
  document.querySelectorAll('.dialog-containers, .el-overlay, .el-dialog').forEach((el) => el.remove())
  document.body.innerHTML = ''
})

describe('defineCrudService × <es-crud-page>（P1-2a）', () => {
  it('三件套：:http-request=service.httpRequest + tableOptions=service.tableOptions → 拉数/查询/信封映射；transport 只收规范请求', async () => {
    const schema: CrudPageSchema = {
      formItems: [{ prop: 'name', label: '姓名', formtype: 'Input', span: 8 }],
      columns: [
        { prop: 'name', label: '姓名' },
        { prop: 'status', label: '状态' },
      ],
      tableOptions: { ...be.service.tableOptions, border: true },
    }
    const wrapper = mount(EsCrudPage, {
      props: { schema, httpRequest: be.service.httpRequest },
      attachTo: document.body,
      global: { plugins: [ElementPlus, EsPlus] },
    })
    await settle()

    // 列表：query 归并 + 信封映射（total/list → total/tableData）；查询模型默认值也在 query 里
    expect(be.calls[0]).toEqual({
      url: 'https://api.example.com/users',
      method: 'GET',
      query: { name: '', pageIndex: 1, pageSize: 10 },
    })
    expect(wrapper.text()).toContain('Alice')
    expect(wrapper.text()).toContain('Bob')

    // 查询：query 带查询模型（业务零 formParams 拼装）
    const input = wrapper.element.querySelector('.el-input__inner') as HTMLInputElement
    input.value = 'Ali'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    findButtonByText(wrapper.element, '查询')!.click()
    await settle()
    const queryCall = be.calls.filter((c) => c.method === 'GET').at(-1)!
    expect(queryCall.query).toMatchObject({ name: 'Ali' })
    expect(queryCall.query).toHaveProperty('pageIndex')
    expect(queryCall.query).toHaveProperty('pageSize')
    // 所有请求只含规范化四键（url/method/query|data），没有 formParams/params 透传
    for (const c of be.calls) {
      expect(Object.keys(c).sort()).toEqual(c.method === 'GET' ? ['method', 'query', 'url'] : ['data', 'method', 'url'])
    }
    expect(wrapper.text()).toContain('Alice')
    expect(wrapper.text()).not.toContain('Bob')
  })

  it('service.requestSpec → CrudPageIR.data：:ir 的新增/编辑/删除都走 transport，写后自动 refresh', async () => {
    const ir: CrudPageIR = {
      contract: 'es-plus.crud@4',
      data: {
        list: be.service.requestSpec('list'),
        write: {
          add: be.service.requestSpec('add'),
          edit: be.service.requestSpec('edit'),
          delete: be.service.requestSpec('delete'),
        },
      },
      fields: [
        { prop: 'name', label: '姓名', inQuery: true, inTable: true, inForm: true, required: true },
        { prop: 'status', label: '状态', inQuery: true, inTable: true, inForm: true },
        { prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false, width: 60 },
      ],
      buttons: {
        toolbar: [{ key: 'add', name: '新增', type: 'primary', dialogKey: 'add' }],
        row: [
          { key: 'edit', name: '编辑', dialogKey: 'edit' },
          { key: 'delete', name: '删除' },
        ],
        operationColumn: { label: '操作', width: 140 },
      },
      dialogs: {
        add: {
          title: '新增用户',
          buttons: [
            { name: '取消', action: 'cancel' },
            { name: '确定', type: 'primary', action: 'confirm' },
          ],
        },
        edit: {
          title: '编辑用户',
          buttons: [
            { name: '取消', action: 'cancel' },
            { name: '确定', type: 'primary', action: 'confirm' },
          ],
        },
      },
      table: be.service.configTableOut ? { configTableOut: be.service.configTableOut } : undefined,
    }
    const wrapper: VueWrapper = mount(EsCrudPage, {
      props: { ir, httpRequest: be.service.httpRequest },
      attachTo: document.body,
      global: { plugins: [ElementPlus, EsPlus] },
    })
    await settle()
    expect(wrapper.text()).toContain('Alice')

    // 新增
    findButtonByText(wrapper.element, '新增')!.click()
    await settle()
    let dialog = document.querySelector('.el-dialog') as HTMLElement
    let input = dialog.querySelector('.el-input__inner') as HTMLInputElement
    input.value = 'Carol'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    findButtonByText(dialog, '确定')!.click()
    await settle()
    await settle()
    expect(be.calls.find((c) => c.method === 'POST')).toEqual({
      url: 'https://api.example.com/users',
      method: 'POST',
      data: { name: 'Carol', status: '' },
    })
    expect(wrapper.text()).toContain('Carol')

    // 编辑
    rowButton('Alice', '编辑')!.click()
    await settle()
    dialog = document.querySelector('.el-dialog') as HTMLElement
    input = dialog.querySelector('.el-input__inner') as HTMLInputElement
    expect(input.value).toBe('Alice')
    input.value = 'Alicia'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    findButtonByText(dialog, '确定')!.click()
    await settle()
    await settle()
    expect(be.calls.find((c) => c.method === 'PUT')).toEqual({
      url: 'https://api.example.com/users/1',
      method: 'PUT',
      data: { name: 'Alicia', status: 'active' },
    })
    expect(wrapper.text()).toContain('Alicia')

    // 删除
    rowButton('Alicia', '删除')!.click()
    await settle()
    await settle()
    expect(be.calls.find((c) => c.method === 'DELETE')).toEqual({
      url: 'https://api.example.com/users/1',
      method: 'DELETE',
    })
    expect(wrapper.text()).not.toContain('Alicia')
    expect(be.store.map((r) => r.name)).toEqual(['Bob', 'Carol'])
  })
})
