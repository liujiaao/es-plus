<template>
  <es-form ref="formRef" :model="model" :form-item-list="formItems" :config-btn="configBtn" />
</template>

<script setup>
import { reactive, ref } from 'vue'
import { EsForm } from '@es-plus/vue3'

/**
 * 查询表单片段（手写版；与 generate_form 产物同形）：
 *   - 派发 `query / reset / submit`（ARTIFACT_RUNTIME.form.emits）；
 *   - 不自己调表格 —— 「查询/重置落到哪张表」由组合页的 useComposition 决定。
 */
const emit = defineEmits(['query', 'reset', 'submit'])

const formRef = ref(null)
const model = reactive({ keyword: '' })
const formItems = [
  { prop: 'keyword', label: '关键词', formtype: 'Input', span: 8, placeholder: '姓名 / 部门' },
]

const configBtn = [
  { name: '查询', key: 'query', type: 'primary', click: () => emit('query', { ...model }) },
  {
    name: '重置',
    key: 'rest',
    click: () => {
      formRef.value?.resetFields?.()
      emit('reset')
    },
  },
  // 演示 form.submit → 页面事件 save（「保存到哪」只有宿主知道）
  { name: '保存条件', key: 'save', click: () => emit('submit', { ...model }) },
]
</script>
