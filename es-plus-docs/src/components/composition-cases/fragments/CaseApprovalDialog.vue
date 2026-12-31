<template>
  <es-dialog
    v-model:visible="visible"
    :title="dialogTitle"
    width="440px"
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
const dialogTitle = ref('审批工单')
const formRef = ref(null)
const model = reactive({ decision: 'approve', remark: '' })
const formItems = [
  {
    prop: 'decision',
    label: '审批结果',
    formtype: 'Select',
    dataOptions: [
      { label: '通过', value: 'approve' },
      { label: '退回处理中', value: 'reject' }
    ]
  },
  { prop: 'remark', label: '备注', formtype: 'Input', formItemOptions: { rules: [{ required: true, message: '请填写备注' }] } }
]
let editingRow = null
let successCb = null

const open = (title, row, onSuccess) => {
  dialogTitle.value = title || '审批工单'
  editingRow = row || {}
  successCb = typeof onSuccess === 'function' ? onSuccess : null
  model.decision = 'approve'
  model.remark = ''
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
    editingRow.status = model.decision === 'approve' ? 'done' : 'processing'
  }
  const payload = { ...model }
  visible.value = false
  ElMessage.success(model.decision === 'approve' ? '审批通过' : '已退回处理中')
  successCb?.(payload)
}

const configBtn = [
  { name: '取消', click: (_model, { close: closeDialog }) => closeDialog() },
  { name: '提交审批', type: 'primary', click: () => save() }
]

const onClosed = () => {
  editingRow = null
  successCb = null
}

defineExpose({ open, close })
</script>
