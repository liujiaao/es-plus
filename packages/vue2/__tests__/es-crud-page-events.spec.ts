/**
 * Vue 2 适配器 — EsCrudPage 的 `query` / `row-click` 接线（AN-11⑥）。
 *
 * 这两个事件此前只写进 `emits: [...]`、**从未 emit**。Vue 2 与 Vue 3 的坑不同：
 *   - Vue 3：已声明的事件会被从 `$attrs` 摘掉 → 宿主监听既收不到、也不会经
 *     `v-bind="$attrs"` 落到内层组件；
 *   - Vue 2：`$listeners` 本就不在 `$attrs` 里，`v-bind="$attrs"` 带不走任何监听。
 *
 * 两端都要求组件**显式**接上内层 es-table / 在按钮 click 里派发，故本文件只断言
 * 接线（stub 掉 es-table / es-form / es-error-boundary，与 antdv 端同一组判据）。
 *
 * 挂载方式沿用本包既有做法（`new Vue({ render })`，见 es-table.spec.ts）：不加载
 * 真实 element-ui —— 它被 hoist 到仓库根、内部 CJS require('vue') 会解析到根部的
 * vue@3（版本错配在模块初始化时就崩）。这里按模块 mock 掉 MessageBox。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import Vue from 'vue'

// 桩组件的方法在实例上会被 Vue `bind` 成新函数（不再是 spy），故把 spy 放在模块作用域，
// 断言仍打在原始 spy 上（bound 包装调用时照样记录）。
const mocks = vi.hoisted(() => ({ httpRequestInstance: vi.fn(), exportData: vi.fn() }))

// 源码走按需子路径 `element-ui/lib/message-box`（主入口是 CJS 全量包），
// 而 vi.mock 按 import 说明符匹配 —— mock 入口拦不住子路径。
vi.mock('element-ui/lib/message-box', () => ({
  default: { confirm: vi.fn(() => Promise.resolve()) },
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
import type { CrudPageSchema } from '../src/components/es-crud-page/types'

function mountPage(
  schema: CrudPageSchema,
  extraListeners: Record<string, unknown> = {},
  options: { omitBtnClick?: boolean } = {}
) {
  const onQuery = vi.fn()
  const onRowClick = vi.fn()
  const onBtnClick = vi.fn()
  const onCellEdit = vi.fn()
  const listeners: Record<string, unknown> = {
    query: onQuery,
    'row-click': onRowClick,
    'btn-click': onBtnClick,
    'cell-edit': onCellEdit,
    ...extraListeners,
  }
  if (options.omitBtnClick) delete listeners['btn-click']
  const vm = new Vue({
    render: (h) =>
      h(EsCrudPage as any, {
        props: { schema, autoLoad: false },
        on: listeners,
      }),
  }).$mount() as any
  const page = vm.$children[0]
  return { vm, page, onQuery, onRowClick, onBtnClick, onCellEdit }
}

const columns: CrudPageSchema['columns'] = [{ prop: 'name', label: '姓名' }]

/** 页面需有 formItems 才渲染 es-form（查询区/操作键的宿主），导出键挂在它上面。 */
const formItems: CrudPageSchema['formItems'] = [{ prop: 'name', label: '姓名', formtype: 'Input' }]

describe('EsCrudPage(vue2) — AN-11⑥ query / row-click 接线', () => {
  beforeEach(() => {
    mocks.httpRequestInstance.mockClear()
    mocks.exportData.mockClear()
  })

  it('点击查询键 → 发起新搜索并 emit query（带当前查询模型）', async () => {
    const { page, onQuery } = mountPage({
      columns,
      formItems: [{ prop: 'name', label: '姓名', formtype: 'Input' }],
    })
    await page.$nextTick()
    const form = page.$refs.formRef
    expect(form).toBeTruthy()
    const btns = form.configBtn as any[]
    const queryBtn = btns.find((b: any) => b.key === 'query')
    expect(queryBtn).toBeDefined()
    // 不能用 triggerEvent：那条分支由 EsForm 独占、不回调 click
    expect(queryBtn.triggerEvent).toBeFalsy()
    queryBtn.click()
    expect(onQuery).toHaveBeenCalledTimes(1)
    expect(onQuery).toHaveBeenCalledWith({ name: '' })
    // 查询键自己发起了一次「新搜索」，且回到第 1 页
    expect(mocks.httpRequestInstance).toHaveBeenCalledWith({ name: '' }, { keepPage: false })
  })

  it('内层 es-table 的 row-click → 转发为本组件的 row-click', async () => {
    const { page, onRowClick } = mountPage({ columns })
    await page.$nextTick()
    const row = { id: 1, name: '张三' }
    page.$refs.tableRef.$emit('row-click', row)
    expect(onRowClick).toHaveBeenCalledTimes(1)
    expect(onRowClick).toHaveBeenCalledWith(row)
  })

  // 行内编辑：引擎把 vxe 的 edit-actived / edit-closed 归一成 `cell-edit`（带旧值），
  // es-table 再逐层转给页面。Vue 2 端 es-table 自己**不**重新 emit（`v-on="$listeners"` +
  // 具名 @cell-edit 会各触发一次，变成一发两条），所以这里只断言页面这一跳。
  it('内层 es-table 的 cell-edit → 转发为本组件的 cell-edit（载荷原样）', async () => {
    const { page, onCellEdit } = mountPage({ columns })
    await page.$nextTick()
    const payload = {
      row: { id: 1, name: '李四' },
      prop: 'name',
      value: '李四',
      oldValue: '张三',
    }
    page.$refs.tableRef.$emit('cell-edit', payload)
    expect(onCellEdit).toHaveBeenCalledTimes(1)
    expect(onCellEdit).toHaveBeenCalledWith(payload)
  })

  // 回归：显式 operationColumn.btns 里除 name/type/permissionValue 之外的契约键
  // （尤其是文档化的 `hidden`）此前被「三键重建」静默丢掉 —— 行内动态隐藏永远不生效。
  it('透传 operationColumn.btns 的 hidden / icon / visibleWhen（es-table 逐行消费 hidden + visibleWhen）', async () => {
    const hidden = (row: Record<string, unknown>) => row.status !== 'pending'
    const { page } = mountPage({
      columns,
      operationColumn: {
        btns: [
          { name: '编辑', type: 'primary', dialogKey: 'edit' },
          { name: '审批', type: 'warning', key: 'approve', icon: 'Check', hidden, visibleWhen: { '==': [{ var: 'row.status' }, 'pending'] } },
        ],
      },
    })
    await page.$nextTick()
    const cols = page.$refs.tableRef.columns as any[]
    const btn = cols.find((c: any) => c.prop === 'operate').btns.find((b: any) => b.name === '审批')
    expect(btn.hidden).toBe(hidden)
    expect(btn.icon).toBe('Check')
    expect(btn.visibleWhen).toEqual({ '==': [{ var: 'row.status' }, 'pending'] })
    expect(typeof btn.clickEvent).toBe('function')
  })

  it('行按钮未声明 key 时 btn-click 以按钮名兜底（AI 生成的按钮只有 name）', async () => {
    const { page, onBtnClick } = mountPage({
      columns,
      operationColumn: {
        btns: [
          { name: '通过' },
          { name: '驳回', permissionValue: 'approval:audit' },
        ],
      },
    })
    await page.$nextTick()
    const cols = page.$refs.tableRef.columns as any[]
    const actionCol = cols.find((c: any) => c.prop === 'operate')
    const row = { id: 1, name: '张三' }
    actionCol.btns.find((b: any) => b.name === '驳回').clickEvent(row)
    expect(onBtnClick).toHaveBeenCalledTimes(1)
    expect(onBtnClick).toHaveBeenCalledWith('驳回', row)
  })

  // P2-2：宿主没有监听 @export 时，导出按钮不能是空壳 —— 退回表格内置导出。
  it('export 按钮点击 → 宿主未监听时调用表格内置 exportData', async () => {
    const { page } = mountPage({ columns, formItems, actions: ['export'] }, {}, { omitBtnClick: true })
    await page.$nextTick()
    const exportBtn = (page.$refs.formRef.configBtn as any[]).find((b: any) => b.key === 'export')
    expect(exportBtn).toBeDefined()
    exportBtn.click()
    expect(mocks.exportData).toHaveBeenCalledTimes(1)
  })

  it('export 按钮点击 → 宿主监听 @export 时不自动导出（避免双份下载）', async () => {
    const onExport = vi.fn()
    const { page } = mountPage({ columns, formItems, actions: ['export'] }, { export: onExport })
    await page.$nextTick()
    const exportBtn = (page.$refs.formRef.configBtn as any[]).find((b: any) => b.key === 'export')
    exportBtn.click()
    expect(onExport).toHaveBeenCalledTimes(1)
    expect(mocks.exportData).not.toHaveBeenCalled()
  })

  // 回归：文档示例沿用 @btn-click 按 key 分派导出；不能因此再触发一次内置导出（双份下载）
  it('export 按钮点击 → 宿主监听 @btn-click（老用法）时同样不兜底', async () => {
    const { page, onBtnClick } = mountPage({ columns, formItems, actions: ['export'] })
    await page.$nextTick()
    const exportBtn = (page.$refs.formRef.configBtn as any[]).find((b: any) => b.key === 'export')
    exportBtn.click()
    // mountPage 默认就挂了 btn-click 监听
    expect(onBtnClick).toHaveBeenCalledWith('export', expect.any(Object))
    expect(mocks.exportData).not.toHaveBeenCalled()
  })

  it('P1-3：schema.formLayout.layout 真到 EsForm.layoutFormProps.layout', async () => {
    const { page } = mountPage({
      columns,
      formItems: [{ prop: 'name', label: '姓名', formtype: 'Input', group: 'basic' }],
      formLayout: { layout: { type: 'steps', groups: [{ key: 'basic', label: '基础信息' }] } },
    })
    await page.$nextTick()
    const form = page.$refs.formRef
    expect(form.layoutFormProps.layout).toEqual({ type: 'steps', groups: [{ key: 'basic', label: '基础信息' }] })
    expect((form.formItemList as any[])[0].group).toBe('basic')
  })
})
