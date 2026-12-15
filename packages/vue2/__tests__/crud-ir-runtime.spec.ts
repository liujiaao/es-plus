/**
 * P1-1b：`<es-crud-page :ir>` 运行时（vue2 适配器）。
 *
 * vue2 端测试沿用 `es-crud-page-events.spec.ts` 的挂载方式：mock 掉 element-ui 的
 * MessageBox / 子组件（根部的 element-ui 是与 vue@3 错配的 CJS），只验证 IR 的装配与
 * 写请求执行链路：
 *   - `:ir` 投影出与 `toCrudPageSchema(ir)` 同形的运行时 schema（列/弹窗/按钮）；
 *   - 弹窗 onConfirm 由 `bindCrudIrSchema` 挂上 → POST `/api/users`（body:form）→ refresh；
 *   - 行按钮 click（删除）→ DELETE `/api/users/:id`（body:row）→ refresh。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import Vue from 'vue'

const mocks = vi.hoisted(() => ({ httpRequestInstance: vi.fn(), exportData: vi.fn() }))

vi.mock('element-ui/lib/message-box', () => ({
  default: { confirm: vi.fn(() => Promise.resolve()), alert: vi.fn(() => Promise.resolve()) },
}))
vi.mock('../src/components/es-dialog/use-dialog', () => ({
  default: vi.fn(() => vi.fn()),
}))
vi.mock('../src/components/es-table/component.vue', () => ({
  default: {
    name: 'EsTable',
    props: ['columns', 'options', 'dataSource', 'pagination'],
    render(this: any, h: any) {
      return h('div', { class: 'es-table-stub' }, this.$slots?.default)
    },
    methods: {
      httpRequestInstance: mocks.httpRequestInstance,
      getSelectionRows: () => [],
      exportData: mocks.exportData,
    },
  },
}))
vi.mock('../src/components/es-form/es-form.vue', () => ({
  default: {
    name: 'EsForm',
    props: ['model', 'formItemList', 'configBtn', 'layoutFormProps'],
    render(this: any, h: any) {
      return h('div', { class: 'es-form-stub' })
    },
  },
}))
vi.mock('../src/components/es-error-boundary/es-error-boundary.vue', () => ({
  default: {
    name: 'EsErrorBoundary',
    render(this: any, h: any) {
      return h('div', this.$slots?.default)
    },
  },
}))

import EsCrudPage from '../src/components/es-crud-page/es-crud-page.vue'
import type { CrudPageIR } from '@es-plus/core'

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
      { prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false, width: 60 },
    ],
    buttons: {
      toolbar: [{ key: 'add', name: '新增', type: 'primary', dialogKey: 'add' }],
      row: [{ key: 'delete', name: '删除', confirm: '确认删除？' }],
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

function mountIr() {
  const httpRequest = vi.fn(async () => ({ code: 0 }))
  const vm = new Vue({
    render: (h) =>
      h(EsCrudPage as any, {
        props: { ir: makeIR(), httpRequest, autoLoad: false },
      }),
  }).$mount() as any
  return { vm, page: vm.$children[0], httpRequest }
}

describe('EsCrudPage(vue2) :ir 运行时（P1-1b）', () => {
  beforeEach(() => {
    mocks.httpRequestInstance.mockClear()
  })

  it('只传 IR：activeSchema 由 IR 投影（列/按钮/弹窗），与 :schema 同一份形状', async () => {
    const { page } = mountIr()
    await page.$nextTick()
    const schema = page.activeSchema
    expect(schema, 'setup 应暴露 activeSchema 供模板复用').toBeTruthy()
    expect(schema.columns.map((c: any) => c.prop)).toEqual(['name', 'id'])
    expect(schema.dialogs.add.title).toBe('新增用户')
    expect(schema.toolbarBtns[0].dialogKey).toBe('add')
    expect(schema.operationColumn.btns[0].name).toBe('删除')
    // IR 的写请求已挂到既有扩展点
    expect(typeof schema.dialogs.add.onConfirm).toBe('function')
    expect(typeof schema.operationColumn.btns[0].click).toBe('function')
    // 列表请求仍由表格（此处 stub）发起，组件不额外发
    expect(mocks.httpRequestInstance).not.toHaveBeenCalled()
  })

  it('弹窗确认 → data.write.add 发请求（body:form）→ onSuccess refresh → close', async () => {
    const { page, httpRequest } = mountIr()
    await page.$nextTick()
    const schema = page.activeSchema
    const close = vi.fn()
    await schema.dialogs.add.onConfirm({ name: 'Carol' }, { row: {}, close })
    expect(httpRequest).toHaveBeenCalledTimes(1)
    expect(httpRequest).toHaveBeenCalledWith({ url: '/api/users', method: 'POST', data: { name: 'Carol' } })
    expect(mocks.httpRequestInstance).toHaveBeenCalledTimes(1)
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('行按钮删除 → data.write.delete（body:row，URL :id 解析）→ refresh', async () => {
    const { page, httpRequest } = mountIr()
    await page.$nextTick()
    const schema = page.activeSchema
    schema.operationColumn.btns[0].click({ id: 7, name: 'Alice' })
    await new Promise((r) => setTimeout(r, 0))
    expect(httpRequest).toHaveBeenCalledWith({ url: '/api/users/7', method: 'DELETE', data: { id: 7, name: 'Alice' } })
    expect(mocks.httpRequestInstance).toHaveBeenCalledTimes(1)
  })
})
