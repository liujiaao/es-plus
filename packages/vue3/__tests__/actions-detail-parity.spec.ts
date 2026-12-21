/**
 * P1-2c：`actionsDetail` e2e —— 自定义动作 `approve` + `onSuccess:'none'` + 显式 URL/body 映射，
 * 在 **schema wrapper（真实 SFC 动态 import）** 与 **`:ir`** 两路逐项一致。
 *
 * 流程（同一内存后端）：审批 A-1（POST /api/orders/1/approve，body 映射 row.id/row.no）→
 * 编辑 B-2（PUT /api/orders/2，:id 由 @dialog-open 捕获的行解析，弹窗表单不含 id）→
 * 新增 C-3（POST /api/orders）→ 删除 C-3（DELETE /api/orders/3，onSuccess:'none' → 不刷新）。
 *
 * 断言：写请求逐条（method/url/data）相等；列表请求次数轨迹相等（approve/edit/add 各刷新一次，
 * delete:none 不刷新）；最终内存数据与页面文本相等；wrapper 不再依赖 key/title 约定。
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import EsPlus from '../src/index'
import EsCrudPage from '../src/components/es-crud-page/src/es-crud-page.vue'
import { generateFromConfig } from '../../shared/src/structured-generator'
import type { StructuredCrudConfig } from '../../shared/src/structured-config.schema'
import type { CrudPageIR } from '@es-plus/core'
import { findButtonByText } from './runtime-harness'

const __dirname_ = dirname(fileURLToPath(import.meta.url))
// 2026-12-21：按进程隔离临时生成目录（此前固定 `.tmp-actions-detail`；并发/重跑时
// 共享目录与动态 import 缓存会让全量套件偶发失败——单独跑与复跑却通过）。
const TMP_DIR = join(__dirname_, `.tmp-actions-detail-${process.pid}`)

function orderConfig(): StructuredCrudConfig {
  return {
    name: '订单管理',
    apiUrl: '/api/orders',
    fields: [
      { prop: 'no', label: '单号', formtype: 'Input' },
      { prop: 'status', label: '状态', formtype: 'Input' },
    ],
    actions: ['add', 'edit', 'delete'],
    tableOptions: {
      border: true,
      rowkey: 'id',
      configTableOut: { total: 'total', tableData: 'list', pageSize: 'pageSize', current: 'pageIndex' },
    },
    dialogs: {
      add: {
        title: '新增订单',
        formItems: [
          { prop: 'no', label: '单号', formtype: 'Input' },
          { prop: 'status', label: '状态', formtype: 'Input' },
        ],
      },
      // edit 弹窗**不含 id**：:id 必须从打开时的行回落（@dialog-open → dialogRows）
      edit: {
        title: '编辑订单',
        formItems: [
          { prop: 'no', label: '单号', formtype: 'Input' },
          { prop: 'status', label: '状态', formtype: 'Input' },
        ],
      },
    },
    toolbarBtns: [{ name: '新增', key: 'add', type: 'primary', dialogKey: 'add' }],
    operationColumn: {
      label: '操作',
      btns: [
        { name: '审批', key: 'approve', type: 'primary' },
        { name: '编辑', key: 'edit', dialogKey: 'edit' },
        { name: '删除', key: 'delete', type: 'danger' },
      ],
    },
    actionsDetail: {
      add: { request: { method: 'POST', url: '/api/orders', body: 'form' } },
      // 显式 PUT + 刷新语义；URL 参数 :id 由行回落解析
      edit: { request: { method: 'PUT', url: '/api/orders/:id', body: 'form' } },
      approve: {
        request: {
          method: 'POST',
          url: '/api/orders/:id/approve',
          body: { id: 'row.id', no: 'row.no' },
          onSuccess: 'refresh',
        },
      },
      // 删除后不刷新（表格保留原行直到手动刷新）
      delete: { request: { method: 'DELETE', url: '/api/orders/:id', onSuccess: 'none' } },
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
      return { total: store.length, list: store.map((r) => ({ ...r })), pageSize: 10, pageIndex: 1 }
    }
    const data = req.data as Record<string, unknown> | undefined
    calls.push({ method, url, ...(data !== undefined ? { data } : {}) })
    if (url === '/api/orders' && method === 'POST') {
      store.push({ id: nextId++, ...(data || {}) })
      return { code: 0 }
    }
    const approve = /^\/api\/orders\/([^/]+)\/approve$/.exec(url)
    if (approve && method === 'POST') {
      const id = Number(approve[1])
      const i = store.findIndex((r) => Number(r.id) === id)
      if (i >= 0) store[i] = { ...store[i], status: 'approved', approvedBy: data?.id }
      return { code: 0 }
    }
    const m = /^\/api\/orders\/([^/]+)$/.exec(url)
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
  const result = generateFromConfig({ ...orderConfig(), mode: 'schema' })
  if (!result.wrapperCode || !result.ir) throw new Error('schema 模式应同时产出 wrapperCode 与 ir')
  const sub = join(TMP_DIR, 'orders')
  mkdirSync(sub, { recursive: true })
  writeFileSync(join(sub, 'schema.ts'), result.code)
  writeFileSync(join(sub, 'Page.vue'), result.wrapperCode)
  return { ir: result.ir, spec: `./${basename(TMP_DIR)}/orders/Page.vue` }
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
  listTrace: number[]
  writes: Array<{ method: string; url: string; data?: Record<string, unknown> }>
  finalStore: Array<Record<string, unknown>>
  text: string
  afterDeleteText: string
}

async function runFlow(wrapper: VueWrapper): Promise<Trace> {
  await settle()
  expect(wrapper.text()).toContain('A-1')
  const trace: Trace = {
    listTrace: [backend.listCount()],
    writes: [],
    finalStore: [],
    text: '',
    afterDeleteText: '',
  }

  // 1) 审批 A-1：自定义 approve → POST /api/orders/1/approve + body 映射 { id, no }；refresh 保留页码
  const approveBtn = rowButton('A-1', '审批')
  expect(approveBtn, '行内应有自定义「审批」按钮').toBeTruthy()
  approveBtn!.click()
  await settle()
  await settle()
  trace.listTrace.push(backend.listCount())

  // 2) 编辑 B-2：PUT /api/orders/2（:id 来自 @dialog-open 捕获的行；弹窗表单无 id）
  const editBtn = rowButton('B-2', '编辑')
  expect(editBtn, '行内应有「编辑」').toBeTruthy()
  editBtn!.click()
  await settle()
  const dialog = document.querySelector('.el-dialog') as HTMLElement | null
  expect(dialog, '编辑弹窗应打开').toBeTruthy()
  const input = dialog!.querySelector('.el-input__inner') as HTMLInputElement
  input.value = 'B-2x'
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  findButtonByText(document.body, '确定')!.click()
  await settle()
  await settle()
  trace.listTrace.push(backend.listCount())

  // 3) 新增 C-3：POST /api/orders（body form）→ refresh
  findButtonByText(wrapper.element, '新增')!.click()
  await settle()
  const addDialog = document.querySelector('.el-dialog') as HTMLElement | null
  expect(addDialog, '新增弹窗应打开').toBeTruthy()
  const addInput = addDialog!.querySelector('.el-input__inner') as HTMLInputElement
  addInput.value = 'C-3'
  addInput.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
  findButtonByText(document.body, '确定')!.click()
  await settle()
  await settle()
  trace.listTrace.push(backend.listCount())

  // 4) 删除 C-3：DELETE /api/orders/3，onSuccess:'none' → **不刷新**（表格仍显示 C-3，直到手动刷新）
  const delBtn = rowButton('C-3', '删除')
  expect(delBtn, '新增后应出现 C-3 的「删除」').toBeTruthy()
  delBtn!.click()
  await settle()
  await settle()
  trace.listTrace.push(backend.listCount())
  trace.afterDeleteText = wrapper.text()

  trace.writes = backend.writes()
  trace.finalStore = backend.store.map((r) => ({ ...r }))
  trace.text = wrapper.text()
  // 同一测试内会先后挂载 IR 与 wrapper 两套页面；必须卸载前者，否则 document 查询会点到上一套页面的按钮
  wrapper.unmount()
  return trace
}

describe('P1-2c — actionsDetail e2e：approve / onSuccess:none / 显式 URL 映射（wrapper vs :ir）', () => {
  const seed = [
    { id: 1, no: 'A-1', status: 'pending' },
    { id: 2, no: 'B-2', status: 'pending' },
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

  it('审批→编辑→新增→删除(none)：写请求、列表次数轨迹与最终数据逐项一致', async () => {
    backend = createBackend(seed)
    const irTrace = await runFlow(mountIR())
    const irFinal = {
      writes: backend.writes(),
      store: backend.store.map((r) => ({ ...r })),
    }

    backend = createBackend(seed)
    const wrapperTrace = await runFlow(mountWrapper())

    // 写请求逐条：approve（含 row 映射 body）/ PUT（:id 来自捕获行）/ POST / DELETE
    expect(wrapperTrace.writes).toEqual(irTrace.writes)
    expect(wrapperTrace.writes).toEqual([
      { method: 'POST', url: '/api/orders/1/approve', data: { id: 1, no: 'A-1' } },
      { method: 'PUT', url: '/api/orders/2', data: { no: 'B-2x', status: 'pending' } },
      { method: 'POST', url: '/api/orders', data: { no: 'C-3', status: '' } },
      { method: 'DELETE', url: '/api/orders/3' },
    ])
    // 列表次数：初始 1 + approve/edit/add 各一次 refresh；delete onSuccess:none 不刷新
    expect(wrapperTrace.listTrace).toEqual([1, 2, 3, 4, 4])
    expect(irTrace.listTrace).toEqual(wrapperTrace.listTrace)
    // 最终数据：A-1 已审批；B-2 改名；C-3 已删除（即使页面尚未刷新）
    expect(wrapperTrace.finalStore).toEqual(irTrace.finalStore)
    expect(wrapperTrace.finalStore).toEqual([
      { id: 1, no: 'A-1', status: 'approved', approvedBy: 1 },
      { id: 2, no: 'B-2x', status: 'pending' },
    ])
    // 页面文本：两路一致；删除后未刷新 → 仍显示 C-3
    expect(wrapperTrace.text).toBe(irTrace.text)
    expect(wrapperTrace.afterDeleteText).toContain('C-3')
    expect(irTrace.afterDeleteText).toContain('C-3')
    // 审批后状态更新在刷新后的表格里可见
    expect(wrapperTrace.text).toContain('approved')
    expect(wrapperTrace.text).toContain('B-2x')
  })
})
