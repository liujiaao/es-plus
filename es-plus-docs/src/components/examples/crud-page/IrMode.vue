<template>
  <div class="example-crud-ir-mode">
    <ElAlert type="success" :closable="false" show-icon>
      <template #title>
        <b>一份 CrudPageIR 同时表达渲染与请求</b> — 没有 wrapper、没有 <code>@btn-click</code> / <code>@delete</code>：
        <code>data.list</code> 拉列表，<code>data.write</code> 由运行时按 <code>dialogKey</code> / 按钮 key 自动执行
        （新增 POST、编辑 PUT、批准 POST + <code>patch-row</code>、删除 DELETE + <code>reload</code>）。
      </template>
    </ElAlert>

    <es-crud-page :ir="ir" :http-request="httpRequest" />

    <div class="ir-log">
      <span class="ir-log-label">mock 后端</span>
      <span>最近写请求 <code data-testid="ir-last-write">{{ lastWrite }}</code></span>
      <span>最近一次请求 <code data-testid="ir-last-call">{{ lastCall }}</code></span>
      <span class="ir-log-count">当前 <b data-testid="ir-total">{{ total }}</b> 条</span>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { EsCrudPage } from '@es-plus/vue3'
import { ElAlert } from 'element-plus'

// 内存后端：让 :ir 的 data.list / data.write 真正走一次请求并落到数据源
let store = [
  { id: 1, name: '张三', status: '待审批' },
  { id: 2, name: '李四', status: '已批准' },
  { id: 3, name: '王五', status: '待审批' },
  { id: 4, name: '赵六', status: '待审批' },
  { id: 5, name: '孙七', status: '已批准' }
]
let nextId = 6
const lastCall = ref('（尚无请求）')
const lastWrite = ref('（尚无写请求）')
const total = ref(store.length)

async function httpRequest(req) {
  const url = String(req.url || '')
  const method = String(req.method || 'GET').toUpperCase()
  const data = req.data && typeof req.data === 'object' ? req.data : {}
  lastCall.value = `${method} ${url}`
  if (method !== 'GET') lastWrite.value = `${method} ${url}`
  await new Promise((resolve) => setTimeout(resolve, 120))

  if (url === '/api/users' && method === 'GET') {
    const keyword = String(data.keyword ?? data.name ?? '').trim()
    const status = data.status
    const rows = store.filter(
      (r) =>
        (!keyword || r.name.includes(keyword)) &&
        (status === undefined || status === '' || r.status === status)
    )
    total.value = rows.length
    return { records: rows.length, rows: rows.map((r) => ({ ...r })), pageSize: 10, pageIndex: 1 }
  }
  if (url === '/api/users' && method === 'POST') {
    store.push({ id: nextId++, name: String(data.name ?? '未命名'), status: String(data.status ?? '待审批') })
    total.value = store.length
    return { code: 0 }
  }
  const byId = /^\/api\/users\/(\d+)$/.exec(url)
  if (byId && method === 'PUT') {
    const id = Number(byId[1])
    const i = store.findIndex((r) => r.id === id)
    if (i >= 0) store[i] = { ...store[i], name: String(data.name ?? store[i].name), status: String(data.status ?? store[i].status) }
    return { code: 0 }
  }
  if (byId && method === 'DELETE') {
    const id = Number(byId[1])
    store = store.filter((r) => r.id !== id)
    total.value = store.length
    return { code: 0 }
  }
  const approve = /^\/api\/users\/(\d+)\/approve$/.exec(url)
  if (approve && method === 'POST') {
    const id = Number(approve[1])
    const i = store.findIndex((r) => r.id === id)
    if (i >= 0) store[i] = { ...store[i], status: '已批准' }
    // onSuccess: 'patch-row' —— 返回的对象就地合并进当前行（不重取列表）
    return { id, status: '已批准' }
  }
  throw new Error(`unexpected request: ${method} ${url}`)
}

/**
 * CrudPageIR（es-plus.crud@4）：与 read_page({ir:true}) / crudIrFromConfig(config).ir 同一份形状。
 * 这里手写一份，等价于 `generateFromConfig(config, { mode: 'schema' }).ir` 的产物。
 */
const ir = {
  contract: 'es-plus.crud@4',
  data: {
    list: { method: 'GET', url: '/api/users' },
    write: {
      add: { method: 'POST', url: '/api/users', body: 'form', onSuccess: 'refresh' },
      edit: { method: 'PUT', url: '/api/users/:id', body: 'form', onSuccess: 'refresh' },
      approve: { method: 'POST', url: '/api/users/:id/approve', body: 'row', onSuccess: 'patch-row' },
      delete: { method: 'DELETE', url: '/api/users/:id', body: 'row', onSuccess: 'reload' }
    }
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
        { label: '待审批', value: '待审批' },
        { label: '已批准', value: '已批准' }
      ]
    },
    { prop: 'id', label: 'ID', inQuery: false, inTable: true, inForm: false, width: 60 }
  ],
  buttons: {
    toolbar: [{ key: 'add', name: '新增', type: 'primary', dialogKey: 'add' }],
    row: [
      { key: 'edit', name: '编辑', dialogKey: 'edit' },
      { key: 'approve', name: '批准', type: 'success', confirm: '确认批准该用户？' },
      { key: 'delete', name: '删除', type: 'danger', confirm: '确认删除该用户？' }
    ],
    operationColumn: { label: '操作', width: 200 }
  },
  dialogs: {
    add: {
      title: '新增用户',
      width: 520,
      buttons: [
        { name: '取消', action: 'cancel' },
        { name: '保存', type: 'primary', action: 'confirm' }
      ]
    },
    edit: {
      title: '编辑用户',
      width: 520,
      buttons: [
        { name: '取消', action: 'cancel' },
        { name: '保存', type: 'primary', action: 'confirm' }
      ]
    }
  }
}
</script>

<style scoped>
.example-crud-ir-mode {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}
.ir-log {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--es-space-2);
  padding: var(--es-space-2) var(--es-space-3);
  border: 1px dashed var(--es-border);
  border-radius: var(--es-radius-sm);
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
}
.ir-log code {
  color: var(--es-text-primary);
  font-weight: 600;
}
.ir-log-count {
  margin-left: auto;
}
</style>
