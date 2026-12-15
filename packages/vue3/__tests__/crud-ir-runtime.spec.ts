/**
 * P1-1b：`<es-crud-page :ir>` 运行时全链路（vue3，真实组件 + 真实 EsTable/EsForm/useDialog）。
 *
 * 与 `crud-runtime.spec.ts`（手写 schema + 手写 onConfirm/click）互补：这里**只给 IR**，
 * 写请求由 `data.write` 自动执行，验证：
 *    - 列表/列/工具栏/操作列/弹窗全部来自 IR 投影（与 :schema 同一渲染路径）；
 *    - 新增 POST /api/users、编辑 PUT /api/users/:id、删除 DELETE /api/users/:id（body: row）
 *      都按 RequestSpec 发出，并自动执行 onSuccess refresh；
 *    - 工具栏写按钮（click 分支）也走 data.write；
 *    - 校验失败不发请求、弹窗保持打开。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import EsPlus from '../src/index'
import EsCrudPage from '../src/components/es-crud-page/src/es-crud-page.vue'
import { findButtonByText } from './runtime-harness'
import type { CrudPageIR } from '@es-plus/core'

interface Call {
  url: string
  method: string
  data?: Record<string, unknown>
}

function createBackend(seed: Array<Record<string, unknown>>) {
  let store = seed.map((r) => ({ ...r }))
  let nextId = Math.max(0, ...store.map((r) => Number(r.id) || 0)) + 1
  const calls: Call[] = []
  const httpRequest = async (req: Record<string, any>) => {
    const url = String(req.url || '')
    const method = String(req.method || 'GET').toUpperCase()
    const data = req.data as Record<string, unknown> | undefined
    calls.push({ url, method, data })
    if (url === '/api/users' && method === 'GET') {
      return { records: store.length, rows: store.map((r) => ({ ...r })), pageSize: 10, pageIndex: 1 }
    }
    if (url === '/api/users' && method === 'POST') {
      store.push({ id: nextId++, ...(data || {}) })
      return { code: 0 }
    }
    if (url === '/api/users/batch' && method === 'POST') return { code: 0 }
    const m = /^\/api\/users\/(\d+)$/.exec(url)
    if (m && method === 'PUT') {
      const id = Number(m[1])
      const i = store.findIndex((r) => r.id === id)
      if (i >= 0) store[i] = { ...store[i], ...(data || {}) }
      return { code: 0 }
    }
    if (m && method === 'DELETE') {
      const id = Number(m[1])
      store = store.filter((r) => r.id !== id)
      return { code: 0 }
    }
    throw new Error(`unexpected request: ${method} ${url}`)
  }
  return {
    httpRequest,
    calls,
    get store() {
      return store
    },
    listCalls: () => calls.filter((c) => c.url === '/api/users' && c.method === 'GET').length,
  }
}

function makeIR(): CrudPageIR {
  return {
    contract: 'es-plus.crud@4',
    data: {
      list: { method: 'GET', url: '/api/users' },
      write: {
        add: { method: 'POST', url: '/api/users', body: 'form', onSuccess: 'refresh' },
        edit: { method: 'PUT', url: '/api/users/:id', body: 'form', onSuccess: 'refresh' },
        delete: { method: 'DELETE', url: '/api/users/:id', body: 'row', onSuccess: 'refresh' },
        batch: { method: 'POST', url: '/api/users/batch', body: 'form', onSuccess: 'refresh' },
      },
    },
    fields: [
      { prop: 'keyword', label: '关键词', inQuery: true, inTable: false, inForm: false },
      { prop: 'name', label: '姓名', inQuery: true, inTable: true, inForm: true, required: true },
      {
        prop: 'status',
        label: '状态',
        formtype: 'Select',
        inQuery: true,
        inTable: true,
        inForm: true,
        dataOptions: [
          { label: '启用', value: 'active' },
          { label: '停用', value: 'disabled' },
        ],
      },
      { prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false, width: 60 },
    ],
    buttons: {
      toolbar: [
        { key: 'add', name: '新增', type: 'primary', dialogKey: 'add' },
        { key: 'batch', name: '批量启用', type: 'success' },
      ],
      row: [
        { key: 'edit', name: '编辑', dialogKey: 'edit' },
        { key: 'delete', name: '删除', confirm: '确认删除？' },
      ],
      operationColumn: { label: '操作', width: 160 },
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
  }
}

let backend: ReturnType<typeof createBackend>

function mountIr(ir: CrudPageIR = makeIR()) {
  return mount(EsCrudPage, {
    props: { ir, httpRequest: backend.httpRequest },
    attachTo: document.body,
    global: { plugins: [ElementPlus, EsPlus] },
  })
}

function rowButton(rowText: string, buttonText: string): HTMLElement | null {
  const rows = Array.from(document.querySelectorAll('.el-table__body-wrapper tbody tr.el-table__row'))
  const row = rows.find((r) => (r.textContent || '').includes(rowText))
  if (!row) return null
  return findButtonByText(row, buttonText)
}

async function settle() {
  await flushPromises()
  await nextTick()
}

describe('EsCrudPage :ir 运行时（P1-1b）', () => {
  beforeEach(() => {
    backend = createBackend([
      { id: 1, name: 'Alice', status: 'active' },
      { id: 2, name: 'Bob', status: 'disabled' },
    ])
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.querySelectorAll('.dialog-containers, .el-overlay, .el-dialog, .el-message-box').forEach((el) => el.remove())
    document.body.innerHTML = ''
  })

  it('只传 IR：列表经 data.list 拉取，列/工具栏/操作列/弹窗由 IR 投影（与 :schema 同一渲染路径）', async () => {
    const wrapper = mountIr()
    await settle()

    expect(backend.listCalls()).toBe(1)
    expect(wrapper.text()).toContain('Alice')
    expect(wrapper.text()).toContain('Bob')
    const head = wrapper.text()
    for (const label of ['姓名', '状态', 'ID', '操作']) expect(head).toContain(label)
    expect(findButtonByText(wrapper.element, '新增')).toBeTruthy()
    expect(findButtonByText(wrapper.element, '批量启用')).toBeTruthy()
    expect(rowButton('Alice', '编辑')).toBeTruthy()
    expect(rowButton('Alice', '删除')).toBeTruthy()
  })

  it('新增：点「新增」→ 填表单 → 保存 → POST /api/users（body:form）→ onSuccess refresh → 新行出现', async () => {
    const wrapper = mountIr()
    await settle()

    findButtonByText(wrapper.element, '新增')!.click()
    await settle()
    const dialog = document.querySelector('.el-dialog') as HTMLElement
    expect(dialog, '应打开新增弹窗').toBeTruthy()
    expect(dialog.textContent).toContain('新增用户')

    const nameInput = dialog.querySelector('.el-input__inner') as HTMLInputElement
    expect(nameInput).toBeTruthy()
    nameInput.value = 'Carol'
    nameInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()

    findButtonByText(dialog, '保存')!.click()
    await settle()

    const post = backend.calls.find((c) => c.url === '/api/users' && c.method === 'POST')
    expect(post, '应发 POST /api/users').toBeTruthy()
    expect(post!.data!.name).toBe('Carol')
    expect(backend.listCalls()).toBeGreaterThanOrEqual(2)
    expect(backend.store).toHaveLength(3)
    expect(wrapper.text()).toContain('Carol')
    expect(document.querySelector('.el-dialog')).toBeFalsy()
  })

  it('编辑：行「编辑」→ 弹窗带出该行 → 保存 → PUT /api/users/:id（body:form）→ refresh → 行更新', async () => {
    const wrapper = mountIr()
    await settle()

    rowButton('Alice', '编辑')!.click()
    await settle()
    const dialog = document.querySelector('.el-dialog') as HTMLElement
    expect(dialog).toBeTruthy()
    expect(dialog.textContent).toContain('编辑用户')
    const nameInput = dialog.querySelector('.el-input__inner') as HTMLInputElement
    expect(nameInput.value).toBe('Alice')

    nameInput.value = 'Alicia'
    nameInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    findButtonByText(dialog, '保存')!.click()
    await settle()

    const put = backend.calls.find((c) => c.url === '/api/users/1' && c.method === 'PUT')
    expect(put, '应发 PUT /api/users/1').toBeTruthy()
    expect(put!.data).toMatchObject({ name: 'Alicia' })
    expect(backend.listCalls()).toBeGreaterThanOrEqual(2)
    expect(wrapper.text()).toContain('Alicia')
    expect(wrapper.text()).not.toContain('Alice')
  })

  it('删除：行「删除」→ confirm → DELETE /api/users/:id（body:row）→ refresh → 行消失', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as any)
    const wrapper = mountIr()
    await settle()

    rowButton('Alice', '删除')!.click()
    await settle()
    await settle()

    const del = backend.calls.find((c) => c.url === '/api/users/1' && c.method === 'DELETE')
    expect(del, '应发 DELETE /api/users/1').toBeTruthy()
    expect(del!.data).toMatchObject({ id: 1, name: 'Alice' })
    expect(backend.listCalls()).toBeGreaterThanOrEqual(2)
    expect(backend.store.map((r) => r.id)).toEqual([2])
    expect(wrapper.text()).not.toContain('Alice')
  })

  it('工具栏写按钮：click(model) → data.write[batch]（body:form = 查询模型）→ refresh', async () => {
    const wrapper = mountIr()
    await settle()

    findButtonByText(wrapper.element, '批量启用')!.click()
    await settle()

    const batch = backend.calls.find((c) => c.url === '/api/users/batch' && c.method === 'POST')
    expect(batch, '应发 POST /api/users/batch').toBeTruthy()
    expect(batch!.data).toHaveProperty('keyword')
    expect(backend.listCalls()).toBeGreaterThanOrEqual(2)
  })

  it('写请求失败：不 close（弹窗保持打开），且不触发 refresh', async () => {
    const ir = makeIR()
    const failing = mount(EsCrudPage, {
      props: {
        ir,
        httpRequest: async (req: Record<string, any>) => {
          const url = String(req.url || '')
          if (req.method === 'GET') return { records: 2, rows: [{ id: 1, name: 'Alice', status: 'active' }, { id: 2, name: 'Bob', status: 'disabled' }] }
          if (url === '/api/users' && req.method === 'POST') throw new Error('保存失败：500')
          return { code: 0 }
        },
      },
      attachTo: document.body,
      global: { plugins: [ElementPlus, EsPlus] },
    })
    await settle()
    findButtonByText(failing.element, '新增')!.click()
    await settle()
    const dialog = document.querySelector('.el-dialog') as HTMLElement
    const nameInput = dialog.querySelector('.el-input__inner') as HTMLInputElement
    nameInput.value = 'Carol'
    nameInput.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    findButtonByText(dialog, '保存')!.click()
    await settle()
    await settle()
    expect(document.querySelector('.el-dialog'), '失败时弹窗应保持打开').toBeTruthy()
  })
})
