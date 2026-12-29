<template>
  <es-dialog
    v-model:visible="visible"
    :title="dialogTitle"
    width="460px"
    :config-btn="configBtn"
    @closed="onClosed"
  >
    <es-form ref="formRef" :model="model" :form-item-list="formItems" />
  </es-dialog>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { EsDialog, EsForm } from '@es-plus/vue3'

const visible = ref(false)
const dialogTitle = ref('编辑工单')
const formRef = ref(null)
const model = reactive({ code: '', title: '', status: '', owner: '' })
const statusOptions = [
  { label: '待处理', value: 'pending' },
  { label: '处理中', value: 'processing' },
  { label: '已完成', value: 'done' }
]
const formItems = [
  { prop: 'code', label: '工单号', formtype: 'Input', formItemOptions: { rules: [{ required: true, message: '请输入工单号' }] } },
  { prop: 'title', label: '标题', formtype: 'Input' },
  { prop: 'status', label: '状态', formtype: 'Select', dataOptions: statusOptions },
  { prop: 'owner', label: '负责人', formtype: 'Input' }
]
let editingRow = null
let successCb = null

const open = (title, row, onSuccess) => {
  dialogTitle.value = title || '编辑工单'
  editingRow = row || null
  successCb = typeof onSuccess === 'function' ? onSuccess : null
  const source = editingRow || {}
  model.code = source.code ?? ''
  model.title = source.title ?? ''
  model.status = source.status ?? 'pending'
  model.owner = source.owner ?? ''
  visible.value = true
}

const close = () => {
  visible.value = false
}

const save = async () => {
  try {
    await formRef.value?.validate?.()
  } catch {
    return
  }
  if (editingRow) {
    editingRow.code = model.code
    editingRow.title = model.title
    editingRow.status = model.status
    editingRow.owner = model.owner
  }
  const payload = { ...model }
  visible.value = false
  ElMessage.success(`已保存：${payload.title || payload.code}`)
  successCb?.(payload)
}

const configBtn = [
  { name: '取消', click: (_model, { close: closeDialog }) => closeDialog() },
  { name: '保存', type: 'primary', click: () => save() }
]

const onClosed = () => {
  editingRow = null
  successCb = null
}

defineExpose({ open, close })
</script>
