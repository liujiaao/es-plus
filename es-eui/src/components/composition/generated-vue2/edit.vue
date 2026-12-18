<template>
  <es-dialog
    :visible.sync="visible"
    :title="title"
    :width="520"
    :config-btn="configBtn"
  >
    <es-form
      ref="formRef"
      :model="formData"
      :form-item-list="formItems"
      :layout-form-props="{ formLayProps: { labelWidth: '100px', isBtnHidden: true } }"
    />
  </es-dialog>
</template>

<script>
import { defineComponent, computed, reactive, ref } from 'vue'
import { httpRequest } from '@es-plus/vue2'

export default defineComponent({
  setup() {
const DEFAULTS = { orderNo: '', customer: '', amount: null, status: '', owner: '' }
const formData = reactive({ ...DEFAULTS })
const visible = ref(false)
const title = ref('')
const formRef = ref(null)
let successHandler
let requestOverride

const formItems = [
  {
    "prop": "orderNo",
    "label": "订单号",
    "formtype": "Input",
    "span": 24,
    "attrs": {
      "clearable": true
    }
  },
  {
    "prop": "customer",
    "label": "客户",
    "formtype": "Input",
    "span": 24,
    "attrs": {
      "clearable": true
    }
  },
  {
    "prop": "amount",
    "label": "金额",
    "formtype": "InputNumber",
    "span": 24,
    "attrs": {
      "clearable": true
    }
  },
  {
    "prop": "status",
    "label": "状态",
    "formtype": "Select",
    "span": 24,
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
  },
  {
    "prop": "owner",
    "label": "负责人",
    "formtype": "Input",
    "span": 24,
    "attrs": {
      "clearable": true
    }
  }
]

function open(t = '编辑订单', row = {}, onSuccess, request) {
  title.value = t
  Object.assign(formData, DEFAULTS, row)
  successHandler = onSuccess
  requestOverride = request
  visible.value = true
}

function close() {
  visible.value = false
}

async function handleConfirm() {
  try {
    await formRef.value?.validate()
  } catch {
    return // 校验未通过:静默中止,等用户修正
  }
  // TODO(es-plus): 宿主编排槽 —— 提交前后的额外业务逻辑写在这里
  const method = requestOverride?.method ?? (title.value === '新增' ? 'POST' : 'PUT')
  const url = requestOverride?.url ?? (title.value === '新增' ? '/api/demo/ops-orders' : `/api/demo/ops-orders/${formData.id}`)
  await httpRequest({ url, method, data: formData })
  close()
  successHandler?.(formData)
}

const isView = computed(() => title.value === '查看')
const configBtn = computed(() => isView.value
  ? [
    { name: '关闭', click: () => close() }
  ]
  : [
    { name: '取消', click: () => close() },
    { name: '确定', type: 'primary', click: () => handleConfirm() }
  ])

    return { visible, title, formData, formRef, formItems, configBtn, open, close }
  }
})
</script>