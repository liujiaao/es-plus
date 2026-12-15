<template>
  <es-dialog
    v-model:visible="visible"
    :title="dialogTitle"
    width="420px"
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

/**
 * 编辑弹窗片段（手写版；与 generate_dialog(mode:'component') 产物同形）：
 *   - 暴露 `open(title?, row?, onSuccess?)` + `close()`（ARTIFACT_RUNTIME['dialog-component']）；
 *   - 成功后回调 onSuccess —— 「刷新哪张表」由组合页的 useComposition 决定，片段自己不知道表格。
 */
const visible = ref(false)
const dialogTitle = ref('编辑用户')
const formRef = ref(null)
const model = reactive({ name: '', department: '' })
const formItems = [
  {
    prop: 'name',
    label: '姓名',
    formtype: 'Input',
    span: 24,
    formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] },
  },
  { prop: 'department', label: '部门', formtype: 'Input', span: 24 },
]

let editingRow = null
let successCb = null

const open = (title, row, onSuccess) => {
  dialogTitle.value = title || '编辑用户'
  editingRow = row || {}
  successCb = typeof onSuccess === 'function' ? onSuccess : null
  model.name = editingRow.name ?? ''
  model.department = editingRow.department ?? ''
  visible.value = true
}

const close = () => {
  visible.value = false
}

const save = async () => {
  try {
    await formRef.value?.validate?.()
  } catch {
    // 校验失败：EsForm 自己高亮，保持弹窗打开
    return
  }
  // 演示用「就地保存」：行对象来自表格片段，保存后 refresh 即可看到新值
  if (editingRow) {
    editingRow.name = model.name
    editingRow.department = model.department
  }
  const payload = { ...model }
  visible.value = false
  ElMessage.success(`已保存：${payload.name}`)
  successCb?.(payload)
}

const configBtn = [
  { name: '取消', click: (_model, { close: closeDialog }) => closeDialog() },
  { name: '保存', type: 'primary', click: () => save() },
]

const onClosed = () => {
  editingRow = null
  successCb = null
}

defineExpose({ open, close })
</script>
