<template>
  <div class="example-dialog-declarative">
    <el-button type="primary" @click="open">声明式弹窗（v-model:visible）</el-button>
    <el-button @click="openDrawer">同一套配置切抽屉</el-button>

    <es-dialog
      v-model:visible="visible"
      :type="type"
      title="声明式弹窗"
      width="480px"
      :config-btn="configBtn"
      :before-close="beforeClose"
      @open="log = 'open：弹窗已打开'"
      @closed="onClosed"
    >
      <!-- 标题槽：不传时回退 title prop；这里让标题随表单内容联动，演示插槽的响应式 -->
      <template #title>
        <span class="example-dialog-declarative__title">
          声明式弹窗<em v-if="model.name"> · {{ model.name }}</em>
        </span>
      </template>
      <es-form ref="formRef" :model="model" :form-item-list="formItems" />
    </es-dialog>

    <p v-if="log" class="example-dialog-declarative__log">{{ log }}</p>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { EsDialog, EsForm } from '@es-plus/vue3'

const visible = ref(false)
const type = ref('dialog')
const saving = ref(false)
const formRef = ref(null)
const log = ref('')

const model = reactive({ name: '', status: 1 })
const formItems = [
  {
    prop: 'name',
    label: '姓名',
    formtype: 'Input',
    formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] }
  },
  {
    prop: 'status',
    label: '状态',
    formtype: 'Select',
    dataOptions: [
      { label: '启用', value: 1 },
      { label: '禁用', value: 0 }
    ]
  }
]

// 底部按钮走 configBtn（纯 JSON 形状）：click(model, { close }) 里自己决定校验/关闭
const configBtn = [
  { name: '取消', click: (_model, { close }) => close() },
  { name: '保存', type: 'primary', click: () => save() }
]

const open = () => {
  type.value = 'dialog'
  visible.value = true
}
const openDrawer = () => {
  type.value = 'drawer'
  visible.value = true
}

// 关闭前拦截：表单有内容时二次确认。X / 遮罩 / ESC 都经过这个闸门，避免误关丢输入
const beforeClose = (done) => {
  if (!model.name) {
    done()
    return
  }
  ElMessageBox.confirm('表单尚未保存，确定关闭吗？', '提示', { type: 'warning' })
    .then(() => done())
    .catch(() => {})
}

// 声明式用法没有内置提交钩子：宿主自己校验 + 提交，成功后再关闭
const save = async () => {
  if (saving.value) return
  saving.value = true
  try {
    await formRef.value?.validate?.()
    await new Promise((resolve) => setTimeout(resolve, 300))
    ElMessage.success(`已保存：${model.name}`)
    visible.value = false
  } catch {
    // 校验失败：EsForm 自己高亮，这里保持弹窗打开
  } finally {
    saving.value = false
  }
}

const onClosed = () => {
  log.value = 'closed：弹窗已完全关闭（动画结束）'
}
</script>

<style scoped>
.example-dialog-declarative {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
  align-items: flex-start;
}
.example-dialog-declarative__log {
  margin: 0;
  color: var(--es-text-secondary);
  font-size: var(--es-text-sm);
}
.example-dialog-declarative__title {
  font-weight: 600;
}
.example-dialog-declarative__title em {
  font-style: normal;
  font-weight: 500;
  color: var(--es-brand-strong);
}
</style>
