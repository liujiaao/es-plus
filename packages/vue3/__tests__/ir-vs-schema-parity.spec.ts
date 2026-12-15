/**
 * P1-1c：`:ir` 与 `mode:'schema'` 生成物的 **e2e 等价**（vue3，真实组件 + 同一内存后端）。
 *
 * 两路输入来自同一份 `StructuredCrudConfig`：
 *   A. `generateFromConfig({...config, mode:'schema'})` → 真实 wrapper SFC（`wrapperCode`）+
 *      `schema.ts`（`code`），写到 `__tests__/.tmp-ir-parity/` 后动态 import 挂载；
 *   B. 同一次生成的 `ir`（`generateFromConfig().ir`，与 pageSchema 同源读回）挂到
 *      `<es-crud-page :ir>`。
 *
 * 在**同一内存后端**上按同一套用户动作走完：查询 → 新增 → 编辑 → 删除，逐项比较：
 *   - 渲染面：列头 / 工具栏按钮 / 行按钮 / 弹窗标题；
 *   - 请求面：列表请求次数轨迹 + 写请求（method/url/data）逐条相等；
 *   - 结果面：最终内存数据 + 页面文本。
 *
 * 另覆盖 P1-1c 的 wrapper 修复：edit 弹窗不含 rowkey 字段时，wrapper 通过 `@dialog-open`
 * 捕获的行兜底（否则会 PUT `/api/users/undefined`）。
 */
import { describe, it, expect, beforeEach, afterEach, afterAll, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import EsPlus from '../src/index'
import EsCrudPage from '../src/components/es-crud-page/src/es-crud-page.vue'
import { generateFromConfig } from '../../shared/src/structured-generator'
import type { StructuredCrudConfig } from '../../shared/src/structured-config.schema'
import type { CrudPageIR } from '@es-plus/core'
import { findButtonByText } from './runtime-harness'

const __dirname_ = dirname(fileURLToPath(import.meta.url))
const TMP_DIR = join(__dirname_, '.tmp-ir-parity')

/** 同一份配置：多弹窗模式；edit 弹窗**故意不含 id**（验证 rowkey 兜底）。 */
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

interface Call {
  method: string
  url: string
  data?: Record<string, unknown>
  list?: boolean
}

function createBackend(seed: Array<Record<string, unknown>>) {
  let store = seed.map((r) => ({ ...r }))
  let nextId = Math.max(0, ...store.map((r) => Number(r.id) || 0)) + 1
  const calls: Call[] = []
  const httpRequest = async (req: Record<string, any>) => {
    const url = String(req.url || '')
    const method = String(req.method || 'GET').toUpperCase()
    if (method === 'GET') {
      calls.push({ method, url, list: true })
      return { records: store.length, rows: store.map((r) => ({ ...r })), pageSize: 10, pageIndex: 1 }
    }
    const data = req.data as Record<string, unknown> | undefined
    calls.push({ method, url, ...(data !== undefined ? { data } : {}) })
    if (url === '/api/users' && method === 'POST') {
      store.push({ id: nextId++, ...(data || {}) })
      return { code: 0 }
    }
    const m = /^\/api\/users\/([^/]+)$/.exec(url)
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
  }
  return {
    httpRequest,
    calls,
    get store() {
      return store
    },
    listCount: () => calls.filter((c) => c.list).length,
    writes: () => calls.filter((c) => !c.list),
  }
}

type Backend = ReturnType<typeof createBackend>

let backend: Backend
let ir: CrudPageIR
let SchemaPage: any

async function settle() {
  await flushPromises()
  await nextTick()
}

function writeGeneratedArtifacts(): { ir: CrudPageIR; spec: string } {
  const result = generateFromConfig({ ...parityConfig(), mode: 'schema' })
  if (!result.wrapperCode || !result.ir) throw new Error('schema 模式应同时产出 wrapperCode 与 ir')
  const sub = join(TMP_DIR, 'parity')
  mkdirSync(sub, { recursive: true })
  writeFileSync(join(sub, 'schema.ts'), result.code)
  writeFileSync(join(sub, 'Page.vue'), result.wrapperCode)
  return { ir: result.ir, spec: './.tmp-ir-parity/parity/Page.vue' }
}

function mountIR(): VueWrapper {
  return mount(EsCrudPage, {
    props: { ir, httpRequest: backend.httpRequest },
    attachTo: document.body,
    global: { plugins: [ElementPlus, EsPlus] },
  })
}

function mountWrapper(): VueWrapper {
  return mount(SchemaPage, {
    attachTo: document.body,
    global: { plugins: [ElementPlus, [EsPlus, { httpRequest: backend.httpRequest }]] },
  })
}

function rowButton(rowText: string, buttonText: string): HTMLButtonElement | null {
  const rows = Array.from(document.querySelectorAll('.el-table__body-wrapper tbody tr.el-table__row'))
  const row = rows.find((r) => (r.textContent || '').includes(rowText))
  if (!row) return null
  return findButtonByText(row, buttonText)
}

interface Trace {
  columns: string[]
  toolbar: string[]
  rowButtons: string[]
  addTitle: string
  editTitle: string
  editPrefill: string
  listTrace: number[]
  writes: Array<{ method: string; url: string; data?: Record<string, unknown> }>
  finalStore: Array<Record<string, unknown>>
  text: string
}

/** 对任一挂载跑同一套用户动作，收集可比对的 trace。 */
async function runFlow(wrapper: VueWrapper): Promise<Trace> {
  await settle()
  const trace: Trace = {
    columns: Array.from(wrapper.element.querySelectorAll('.el-table__header th'))
      .map((th) => (th.textContent || '').trim())
      .filter(Boolean),
    toolbar: ['新增'].filter((t) => findButtonByText(wrapper.element, t)),
    rowButtons: ['编辑', '删除'].filter((t) => rowButton('Alice', t)),
    addTitle: '',
    editTitle: '',
    editPrefill: '',
    listTrace: [backend.listCount()],
    writes: [],
    finalStore: [],
    text: '',
  }

  // 1) 查询 → 列表重新取数
  const queryBtn = findButtonByText(wrapper.element, '查询')
  expect(queryBtn, '查询表单应有「查询」按钮').toBeTruthy()
  queryBtn!.click()
  await settle()
  trace.listTrace.push(backend.listCount())

  // 2) 新增：点工具栏「新增」→ 填姓名 → 确定
  findButtonByText(wrapper.element, '新增')!.click()
  await settle()
  let dialog = document.querySelector('.el-dialog') as HTMLElement | null
  expect(dialog, '新增弹窗应打开').toBeTruthy()
  trace.addTitle = (dialog!.querySelector('.dialog-title')?.textContent || dialog!.textContent || '').trim()
  let input = dialog!.querySelector('.el-input__inner') as HTMLInputElement
  input.value = 'Carol'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  findButtonByText(document.body, '确定')!.click()
  await settle()
  await settle()
  trace.listTrace.push(backend.listCount())

  // 3) 编辑：行「编辑」→ 改姓名 → 确定（edit 弹窗无 id 字段 → 验证 rowkey 兜底）
  const editBtn = rowButton('Alice', '编辑')
  expect(editBtn, '行内应有「编辑」').toBeTruthy()
  editBtn!.click()
  await settle()
  dialog = document.querySelector('.el-dialog') as HTMLElement | null
  expect(dialog, '编辑弹窗应打开').toBeTruthy()
  trace.editTitle = (dialog!.querySelector('.dialog-title')?.textContent || dialog!.textContent || '').trim()
  input = dialog!.querySelector('.el-input__inner') as HTMLInputElement
  trace.editPrefill = input.value
  input.value = 'Alicia'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  findButtonByText(document.body, '确定')!.click()
  await settle()
  await settle()
  trace.listTrace.push(backend.listCount())

  // 4) 删除：行「删除」（wrapper 走 ElMessageBox 确认；:ir 直接执行写请求）
  const delBtn = rowButton('Alicia', '删除')
  expect(delBtn, '行内应有「删除」').toBeTruthy()
  delBtn!.click()
  await settle()
  await settle()
  trace.listTrace.push(backend.listCount())

  trace.writes = backend.writes()
  trace.finalStore = backend.store.map((r) => ({ ...r }))
  trace.text = wrapper.text()
  return trace
}

describe('P1-1c — :ir 与 mode:schema 生成物 e2e 等价（vue3）', () => {
  const seed = [
    { id: 1, name: 'Alice', status: 'active' },
    { id: 2, name: 'Bob', status: 'disabled' },
  ]

  beforeAll(async () => {
    mkdirSync(TMP_DIR, { recursive: true })
    const written = writeGeneratedArtifacts()
    ir = written.ir
    SchemaPage = (await import(/* @vite-ignore */ written.spec)).default
  })

  afterAll(() => {
    rmSync(TMP_DIR, { recursive: true, force: true })
  })

  beforeEach(() => {
    backend = createBackend(seed)
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as any)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.querySelectorAll('.dialog-containers, .el-overlay, .el-dialog, .el-message-box').forEach((el) => el.remove())
    document.body.innerHTML = ''
  })

  it('同一用户动作流（查询→新增→编辑→删除）：列/按钮/弹窗标题、请求轨迹与最终数据逐项一致', async () => {
    backend = createBackend(seed)
    const irTrace = await runFlow(mountIR())
    const irBackendSnapshot = { writes: backend.writes(), store: backend.store.map((r) => ({ ...r })) }
    // 清场后同一后端状态重跑生成物路径
    backend = createBackend(seed)
    const schemaTrace = await runFlow(mountWrapper())

    // 渲染面
    expect(irTrace.columns).toEqual(schemaTrace.columns)
    expect(irTrace.toolbar).toEqual(schemaTrace.toolbar)
    expect(irTrace.rowButtons).toEqual(schemaTrace.rowButtons)
    expect(irTrace.addTitle).toContain('新增用户')
    expect(schemaTrace.addTitle).toContain('新增用户')
    expect(irTrace.editTitle).toContain('编辑用户')
    expect(schemaTrace.editTitle).toContain('编辑用户')
    expect(irTrace.editPrefill).toBe('Alice')
    expect(schemaTrace.editPrefill).toBe('Alice')

    // 请求面：列表次数轨迹 + 写请求逐条（method/url/data）
    expect(irTrace.listTrace).toEqual([1, 2, 3, 4, 5])
    expect(schemaTrace.listTrace).toEqual(irTrace.listTrace)
    expect(irTrace.writes).toEqual([
      { method: 'POST', url: '/api/users', data: { name: 'Carol', status: '' } },
      { method: 'PUT', url: '/api/users/1', data: { name: 'Alicia', status: 'active' } },
      { method: 'DELETE', url: '/api/users/1' },
    ])
    expect(schemaTrace.writes).toEqual(irTrace.writes)

    // 结果面
    expect(irTrace.finalStore).toEqual([
      { id: 2, name: 'Bob', status: 'disabled' },
      { id: 3, name: 'Carol', status: '' },
    ])
    expect(schemaTrace.finalStore).toEqual(irTrace.finalStore)
    expect(irTrace.text).toContain('Carol')
    expect(schemaTrace.text).toContain('Carol')
    expect(irTrace.text).not.toContain('Alicia')
    expect(schemaTrace.text).not.toContain('Alicia')

    // 自证：两路后端都真的发生了写请求（不是「都没发所以相等」）
    expect(irBackendSnapshot.writes).toHaveLength(3)
    expect(irBackendSnapshot.store).toHaveLength(2)
  })
})
