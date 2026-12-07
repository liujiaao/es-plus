<template>
  <div class="fixture">
    <div class="fixture__bar">
      <span class="fixture__result" data-testid="form-lib">{{ lib }}</span>
    </div>
    <es-form ref="formRef" :model="model" :form-item-list="items" :config-btn="[]" />
    <pre data-testid="form-model" class="fixture__result">{{ JSON.stringify(model) }}</pre>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'

/**
 * 表单行为 fixture（Wave 3·C3）。
 *
 * 与表格 fixture 共用同一个 dev server：`?app=form&lib=vue3|antdv`。
 * 只放三条「属性必须真的到达 DOM」的控件：
 *   - Input.clearable（antdv 需映射成 allowClear，否则静默失效）
 *   - Select.filterable（antdv 需映射成 showSearch）
 *   - Input.disabled（三端原生支持，作为对照）
 */
const params = new URLSearchParams(window.location.search)
const lib = params.get('lib') === 'antdv' ? 'antdv' : 'vue3'

const model = reactive({ name: '', city: '', code: '' })
const formRef = ref()

const items = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 24, clearable: true, placeholder: '请输入姓名' },
  {
    prop: 'city',
    label: '城市',
    formtype: 'Select',
    span: 24,
    // 注意：`filterable` 不是顶层快捷键（顶层快捷键只有 placeholder/clearable/disabled），
    // 必须走 attrs —— 三端各自把它映射成原生 prop（EP filterable / antdv showSearch）。
    attrs: { filterable: true },
    placeholder: '请选择城市',
    dataOptions: [
      { label: '北京', value: 'bj' },
      { label: '上海', value: 'sh' },
      { label: '广州', value: 'gz' },
    ],
  },
  { prop: 'code', label: '编码', formtype: 'Input', span: 24, disabled: true, placeholder: '只读编码' },
]
</script>
