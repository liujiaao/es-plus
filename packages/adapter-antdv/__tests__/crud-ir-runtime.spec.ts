/**
 * P1-1b：`<es-crud-page :ir>` 运行时（adapter-antdv，真实组件 + 内存后端）。
 *
 * 与 vue3 的 `crud-ir-runtime.spec.ts` 同构：只传 IR、写请求由 `data.write` 自动执行；
 * 差异仅厂商 DOM 选择器（a-modal → `.ant-modal`，按钮文字间会被插空格）。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import '../src/index'
import EsCrudPage from '../src/components/es-crud-page/src/es-crud-page.vue'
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
    const m = /^\/api\/users\/(\d+)$/.exec(url)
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
        delete: { method: 'DELETE', url: '/api/users/:id', body: 'row', onSuccess: 'refresh' },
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
        { key: 'delete', name: '删除', confirm: '确认删除？' },
      ],
      operationColumn: { label: '操作', width: 120 },
    },
    dialogs: {
      add: {
        title: '新增用户',
        width: 480,
        buttons: [
          { name: '取消', action: 'cancel' },
          { name: '保存', type: 'primary', action: 'confirm' },
        ],
      },
    },
  }
}

// ant-design-vue 会在 CJK 字符间插空格（"保存" → "保 存"）
function findButton(root: ParentNode, text: string): HTMLButtonElement | null {
  const norm = (s: string) => s.replace(/\s/g, '')
  const btns = Array.from(root.querySelectorAll('button')) as HTMLButtonElement[]
  return btns.find((b) => norm(b.textContent || '').includes(norm(text))) || null
}

async function settle() {
  await flushPromises()
  await nextTick()
}

let backend: ReturnType<typeof createBackend>

describe('EsCrudPage :ir 运行时（adapter-antdv，P1-1b）', () => {
  beforeEach(() => {
    backend = createBackend([
      { id: 1, name: 'Alice', status: 'active' },
      { id: 2, name: 'Bob', status: 'disabled' },
    ])
  })

  afterEach(() => {
    document.querySelectorAll('.dialog-containers, .ant-modal-root, .ant-modal-wrap, .ant-modal').forEach((el) => el.remove())
    document.body.innerHTML = ''
  })

  it('只传 IR：列表经 data.list 拉取、列与按钮来自 IR 投影', async () => {
    const wrapper = mount(EsCrudPage, {
      props: { ir: makeIR(), httpRequest: backend.httpRequest },
      attachTo: document.body,
    })
    await settle()
    expect(backend.listCalls()).toBe(1)
    expect(wrapper.text()).toContain('Alice')
    expect(wrapper.text()).toContain('Bob')
    expect(findButton(wrapper.element, '新增')).toBeTruthy()
    expect(findButton(wrapper.element, '删除')).toBeTruthy()
  })

  it('新增：保存 → POST /api/users（body:form）→ onSuccess refresh → 新行出现', async () => {
    const wrapper = mount(EsCrudPage, {
      props: { ir: makeIR(), httpRequest: backend.httpRequest },
      attachTo: document.body,
    })
    await settle()
    findButton(wrapper.element, '新增')!.click()
    await settle()
    const modal = document.querySelector('.ant-modal') as HTMLElement
    expect(modal, '应打开新增弹窗').toBeTruthy()
    const input = modal.querySelector('input') as HTMLInputElement
    input.value = 'Carol'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    findButton(modal, '保存')!.click()
    await settle()
    await settle()
    const post = backend.calls.find((c) => c.url === '/api/users' && c.method === 'POST')
    expect(post, '应发 POST /api/users').toBeTruthy()
    expect(post!.data!.name).toBe('Carol')
    expect(backend.listCalls()).toBeGreaterThanOrEqual(2)
    expect(wrapper.text()).toContain('Carol')
  })
})
