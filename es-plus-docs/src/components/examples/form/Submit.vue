<template>
  <div class="example-submit">
    <es-form
      :model="formModel"
      :form-item-list="formItems"
      :config-btn="configBtn"
      @submit="onSubmit"
      @invalid="onInvalid"
    />
    <div class="result-panel">
      <div class="result-title">提交管道 <em>{{ status }}</em></div>
      <p class="result-text">{{ message }}</p>
    </div>
  </div>
</template>

<script setup>
import { EsForm } from '@es-plus/vue3'
import { reactive, ref } from 'vue'

const formModel = reactive({ title: '', owner: '' })

const formItems = [
  {
    prop: 'title',
    label: '标题',
    formtype: 'Input',
    span: 12,
    placeholder: '请输入标题',
    formItemOptions: { rules: [{ required: true, message: '请输入标题' }] }
  },
  {
    prop: 'owner',
    label: '负责人',
    formtype: 'Input',
    span: 12,
    placeholder: '请输入负责人',
    formItemOptions: { rules: [{ required: true, message: '请输入负责人' }] }
  }
]

// 关键：按钮写 key: 'submit' 就走组件内建提交管道 —— 先校验：
//   通过 → emit('submit', { model })；失败 → 只 emit('invalid', { errors })；
//   提交进行中按钮自动 loading，重复点击被忽略。
// 普通按钮（不写 key: 'submit'）仍走原来的 click 回调，行为不变。
const configBtn = [{ name: '提交', key: 'submit', type: 'primary' }]

const status = ref('待提交')
const message = ref('点「提交」：必填未填只发 invalid、不发 submit；校验通过才发 submit。')

const onSubmit = (payload) => {
  status.value = 'submit'
  message.value = `校验通过 → submit：${JSON.stringify(payload.model)}`
}

const onInvalid = () => {
  status.value = 'invalid'
  message.value = '校验未通过 → invalid（没有触发 submit）'
}
</script>

<style scoped>
.example-submit {
  display: flex;
  flex-direction: column;
  gap: var(--es-space-3);
}

.result-panel {
  padding: var(--es-space-3);
  border: 1px solid var(--es-border);
  border-radius: var(--es-radius-md);
  background: var(--es-bg-subtle);
}

.result-title {
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
  margin-bottom: var(--es-space-2);
}

.result-title em {
  font-style: normal;
  color: var(--es-brand-strong);
  font-weight: 600;
}

.result-text {
  margin: 0;
  font-size: var(--es-text-sm);
  color: var(--es-text-secondary);
}
</style>
