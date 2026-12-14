<template>
  <div class="fixture">
    <div class="fixture__bar">
      <span class="fixture__result" data-testid="form-lib">{{ lib }}</span>
    </div>
    <es-form ref="formRef" :model="model" :form-item-list="items" :config-btn="[]" />
    <pre data-testid="form-model" class="fixture__result">{{ JSON.stringify(model) }}</pre>

    <!-- D2：Upload 必须有**可点击的默认触发器**。没有 triggerRender 时若不给默认插槽，
         ElUpload / AUpload 会渲染成一块看不见也点不到的控件（配置合法、零告警）。 -->
    <es-form
      id="upload-form"
      :model="uploadModel"
      :form-item-list="uploadItems"
      :config-btn="[]"
    />

    <!-- D11：嵌套 / 数组路径字段的校验是否真的生效。
         审计把它列为【推断】，这里用真实浏览器给结论。 -->
    <es-form
      id="path-form"
      ref="pathFormRef"
      :model="pathModel"
      :form-item-list="pathItems"
      :config-btn="[]"
    />
    <button id="btn-validate-path" type="button" @click="runPathValidate">校验路径表单</button>
    <pre data-testid="path-validate-result" class="fixture__result">{{ pathValidateResult }}</pre>

    <!-- P0-2b-2：configBtn key='submit' 的 opt-in 提交管道（必填未填只发 invalid；填好发 submit） -->
    <es-form
      id="submit-form"
      :model="submitModel"
      :form-item-list="submitItems"
      :config-btn="submitBtns"
      @submit="onSubmit"
      @invalid="onInvalid"
    />
    <pre data-testid="submit-events" class="fixture__result">{{ submitLog }}</pre>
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

// ── D2：Upload 默认触发器 ──────────────────────────────
// 只给 formtype，**不给 triggerRender** —— 这正是用户按文档写出来的形状。
const uploadModel = reactive({ avatar: [] as unknown[] })
const uploadItems = [{ prop: 'avatar', label: '头像', formtype: 'Upload', span: 24, attrs: { listType: 'text' } }]

// ── D11：点路径 / 数组路径的校验 ───────────────────────
// 三个字段都是空值 + 必填：validate() 必须把三条都拦住（reject）。
const pathModel = reactive({ user: { name: '' }, list: [{ code: '' }] })
const pathItems = [
  {
    prop: 'user.name',
    label: '姓名',
    formtype: 'Input',
    span: 24,
    formItemOptions: { rules: [{ required: true, message: '请输入姓名' }] },
  },
  {
    prop: 'list[0].code',
    label: '编码',
    formtype: 'Input',
    span: 24,
    formItemOptions: { rules: [{ required: true, message: '请输入编码' }] },
  },
]
// ── P0-2b-2：submit 管道 ──────────────────────────────
const submitModel = reactive({ title: '' })
const submitItems = [
  {
    prop: 'title',
    label: '标题',
    formtype: 'Input',
    span: 24,
    placeholder: '请输入标题',
    formItemOptions: { rules: [{ required: true, message: '请输入标题' }] },
  },
]
const submitBtns = [{ name: '提交', key: 'submit', type: 'primary' }]
const submitEvents: string[] = []
const submitLog = ref('[]')
const onSubmit = (payload: { model?: Record<string, unknown> }) => {
  submitEvents.push('submit:' + JSON.stringify(payload?.model))
  submitLog.value = JSON.stringify(submitEvents)
}
const onInvalid = () => {
  submitEvents.push('invalid')
  submitLog.value = JSON.stringify(submitEvents)
}

const pathFormRef = ref()
const pathValidateResult = ref('(未运行)')

const runPathValidate = async () => {
  try {
    await pathFormRef.value?.validate?.()
    pathValidateResult.value = 'PASSED'
  } catch (e) {
    // ElForm 的 reject 载荷是各字段的 error map；只取键名便于断言
    const keys = e && typeof e === 'object' ? Object.keys(e).sort().join(',') : String(e)
    pathValidateResult.value = `REJECTED:${keys}`
  }
}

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
