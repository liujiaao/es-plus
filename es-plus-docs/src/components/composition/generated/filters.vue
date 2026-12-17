<template>
  <es-form ref="formRef" :model="model" :form-item-list="formItems" :config-btn="configBtn" :layout-form-props="layoutFormProps" />
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'

const emit = defineEmits(['submit', 'query', 'reset'])
interface FormModel {
  keyword: string
  status: string | number | ''
}

const model = reactive<FormModel>({ keyword: '', status: '' })
const formRef = ref<{ validate: () => Promise<unknown>; resetFields: () => void } | null>(null)
const formItems = [
  {
    "prop": "keyword",
    "label": "关键词",
    "formtype": "Input",
    "span": 6,
    "attrs": {
      "clearable": true
    }
  },
  {
    "prop": "status",
    "label": "状态",
    "formtype": "Select",
    "span": 6,
    "attrs": {
      "clearable": true
    },
    "dataOptions": [
      {
        "label": "待处理",
        "value": "pending",
        "tagType": "warning"
      },
      {
        "label": "处理中",
        "value": "processing",
        "tagType": "info"
      },
      {
        "label": "已完成",
        "value": "done",
        "tagType": "success"
      }
    ]
  }
]
const layoutFormProps = { formLayProps: {"labelWidth":"80px"} }

const configBtn = [
  { name: '查询', type: 'primary', key: 'query', click: (model) => emit('query', { ...model }) },
  { name: '重置', key: 'rest', click: () => emit('reset') },
]

const validate = () => formRef.value?.validate()
const resetFields = () => formRef.value?.resetFields()

defineExpose({ model, validate, resetFields })
</script>