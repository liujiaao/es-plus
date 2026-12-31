<template>
  <div class="case-crud">
    <div class="case-crud__bar">
      <span>当前角色：</span>
      <el-radio-group v-model="currentRole" size="small" @change="applyPermission">
        <el-radio-button value="admin">管理员</el-radio-button>
        <el-radio-button value="editor">编辑员</el-radio-button>
        <el-radio-button value="viewer">访客</el-radio-button>
      </el-radio-group>
      <span class="case-crud__hint">权限：{{ rolePermissions[currentRole].join(', ') || '只读' }}</span>
    </div>
    <es-crud-page
      :key="currentRole"
      ref="crudRef"
      :schema="schema"
      @dialog-open="handleDialogOpen"
      @dialog-confirm="handleDialogConfirm"
      @delete="handleDelete"
    />
  </div>
</template>

<script setup>
import { onUnmounted, ref } from 'vue'
import { EsCrudPage, configureEsPlus } from '@es-plus/vue3'
import { ElMessage } from 'element-plus'
import { WORK_ORDERS } from './fragments/case-data.js'

const currentRole = ref('admin')
const crudRef = ref(null)
const rows = WORK_ORDERS.map((row) => ({ ...row }))
const statusOptions = [
  { label: '待处理', value: 'pending' },
  { label: '处理中', value: 'processing' },
  { label: '已完成', value: 'done' }
]
const rolePermissions = {
  admin: ['order:add', 'order:edit', 'order:delete', 'order:export'],
  editor: ['order:edit'],
  viewer: []
}
const applyPermission = () => {
  configureEsPlus({
    permission: (value) => rolePermissions[currentRole.value].includes(value)
  })
}
applyPermission()
onUnmounted(() => configureEsPlus({ permission: () => true }))

const fields = [
  { prop: 'code', label: '工单号', formtype: 'Input', formItemOptions: { rules: [{ required: true, message: '请输入工单号' }] } },
  { prop: 'title', label: '标题', formtype: 'Input' },
  { prop: 'status', label: '状态', formtype: 'Select', dataOptions: statusOptions },
  { prop: 'owner', label: '负责人', formtype: 'Input' }
]

const schema = {
  formItems: [
    { prop: 'keyword', label: '关键词', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select', dataOptions: statusOptions }
  ],
  columns: [
    { prop: 'code', label: '工单号', width: 110 },
    { prop: 'title', label: '标题' },
    { prop: 'status', label: '状态', width: 90, formatter: (row) => statusOptions.find((item) => item.value === row.status)?.label || row.status },
    { prop: 'owner', label: '负责人', width: 90 }
  ],
  tableOptions: {
    border: true,
    apiParams: { url: '/api/case-orders' },
    httpRequest: async ({ pageIndex, pageSize, formParams }) => {
      const keyword = String(formParams?.keyword || '').trim().toLowerCase()
      const filtered = rows.filter((row) => {
        const hitKeyword = !keyword || [row.code, row.title, row.owner].some((v) => String(v).toLowerCase().includes(keyword))
        return hitKeyword && (!formParams?.status || row.status === formParams.status)
      })
      const start = (pageIndex - 1) * pageSize
      return { data: filtered.slice(start, start + pageSize), total: filtered.length, pageSize, pageIndex }
    },
    configTableOut: { total: 'total', tableData: 'data', pageSize: 'pageSize', current: 'pageIndex' }
  },
  toolbarBtns: [
    { name: '新增工单', type: 'primary', icon: 'Plus', dialogKey: 'add', permissionValue: 'order:add' },
    { name: '导出', icon: 'Download', actionType: 'export', permissionValue: 'order:export' }
  ],
  operationColumn: {
    label: '操作',
    width: 180,
    btns: [
      { name: '编辑', type: 'primary', dialogKey: 'edit', permissionValue: 'order:edit' },
      { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除这条工单吗？', permissionValue: 'order:delete' }
    ]
  },
  dialogs: {
    add: { title: '新增工单', width: '460px', formItems: fields },
    edit: { title: '编辑工单', width: '460px', formItems: fields }
  }
}

let editingRow = null
const handleDialogOpen = (key, row) => {
  editingRow = key === 'edit' ? row || null : null
}
const handleDialogConfirm = (key, data) => {
  if (key === 'add') {
    rows.unshift({ id: Math.max(0, ...rows.map((row) => row.id)) + 1, priority: '中', ...data })
    ElMessage.success(`已新增：${data.title || data.code}`)
  }
  if (key === 'edit' && editingRow) {
    Object.assign(editingRow, data)
    ElMessage.success(`已保存：${data.title || data.code}`)
  }
  crudRef.value?.refresh?.()
}
const handleDelete = (row) => {
  const index = rows.findIndex((item) => item.id === row.id)
  if (index > -1) rows.splice(index, 1)
  crudRef.value?.refresh?.()
  ElMessage.warning(`已删除：${row.title}`)
}
</script>

<style scoped>
.case-crud {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
  padding: 0;
}

.case-crud__bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--es-space-3);
  color: var(--text-color-regular);
  font-size: var(--es-text-sm);
}

.case-crud__hint {
  color: var(--text-color-secondary);
}
</style>
