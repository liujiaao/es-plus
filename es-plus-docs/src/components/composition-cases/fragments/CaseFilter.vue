<template>
  <es-form ref="formRef" :model="model" :form-item-list="formItems" :config-btn="configBtn" />
</template>

<script setup>
import { reactive, ref } from 'vue'
import { EsForm } from '@es-plus/vue3'

const emit = defineEmits(['query', 'reset', 'submit'])

const formRef = ref(null)
const model = reactive({ keyword: '', status: '' })
const statusOptions = [
  { label: '待处理', value: 'pending' },
  { label: '处理中', value: 'processing' },
  { label: '已完成', value: 'done' }
]
const formItems = [
  { prop: 'keyword', label: '关键词', formtype: 'Input', span: 8, placeholder: '工单号 / 标题 / 负责人' },
  { prop: 'status', label: '状态', formtype: 'Select', span: 8, dataOptions: statusOptions, attrs: { clearable: true } }
]
const configBtn = [
  { name: '查询', key: 'query', type: 'primary', click: () => emit('query', { ...model }) },
  {
    name: '重置',
    key: 'rest',
    click: () => {
      model.keyword = ''
      model.status = ''
      formRef.value?.resetFields?.()
      emit('reset')
    }
  },
  { name: '保存条件', key: 'save', click: () => emit('submit', { ...model }) }
]
</script>
