<template>
  <div class="fixture">
    <span data-testid="form-lib">{{ lib }}</span>
    <es-form :model="model" :form-item-list="items" :config-btn="[]" />
    <pre data-testid="form-model">{{ modelJson }}</pre>

    <!-- D2：Upload 必须有可点击的默认触发器（与 vue3/antdv 的 FormApp 同形） -->
    <es-form
      id="upload-form"
      :model="uploadModel"
      :form-item-list="uploadItems"
      :config-btn="[]"
    />

    <!-- D11：点路径 / 数组路径的必填校验（与 vue3/antdv 的 FormApp 同形） -->
    <es-form
      id="path-form"
      ref="pathForm"
      :model="pathModel"
      :form-item-list="pathItems"
      :config-btn="[]"
    />
    <button id="btn-validate-path" type="button" @click="runPathValidate">校验路径表单</button>
    <pre data-testid="path-validate-result">{{ pathValidateResult }}</pre>

    <!-- P0-2b-2：configBtn key='submit' 的 opt-in 提交管道（必填未填只发 invalid；填好发 submit） -->
    <es-form
      id="submit-form"
      :model="submitModel"
      :form-item-list="submitItems"
      :config-btn="submitBtns"
      @submit="onSubmit"
      @invalid="onInvalid"
    />
    <pre data-testid="submit-events">{{ submitLog }}</pre>
  </div>
</template>

<script>
/**
 * Vue 2 表单行为 fixture（Wave 3·C3）。
 *
 * 与 vue3/antdv 的 FormApp.vue 保持同一份字段配置，用来验证「同一份配置 →
 * 三端属性都真的到达 DOM」：clearable / filterable(attrs) / disabled。
 */
export default {
  name: 'FormApp',
  data() {
    return {
      lib: 'vue2',
      model: { name: '', city: '', code: '' },
      // ── D2 ──
      uploadModel: { avatar: [] },
      uploadItems: [
        { prop: 'avatar', label: '头像', formtype: 'Upload', span: 24, attrs: { listType: 'text' } },
      ],
      // ── D11 ──
      pathModel: { user: { name: '' }, list: [{ code: '' }] },
      pathItems: [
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
      ],
      pathValidateResult: '(未运行)',
      // ── P0-2b-2：submit 管道 ──
      submitModel: { title: '' },
      submitItems: [
        {
          prop: 'title',
          label: '标题',
          formtype: 'Input',
          span: 24,
          placeholder: '请输入标题',
          formItemOptions: { rules: [{ required: true, message: '请输入标题' }] },
        },
      ],
      submitBtns: [{ name: '提交', key: 'submit', type: 'primary' }],
      submitEvents: [],
      submitLog: '[]',
      items: [
        { prop: 'name', label: '姓名', formtype: 'Input', span: 24, clearable: true, placeholder: '请输入姓名' },
        {
          prop: 'city',
          label: '城市',
          formtype: 'Select',
          span: 24,
          attrs: { filterable: true },
          placeholder: '请选择城市',
          dataOptions: [
            { label: '北京', value: 'bj' },
            { label: '上海', value: 'sh' },
            { label: '广州', value: 'gz' },
          ],
        },
        { prop: 'code', label: '编码', formtype: 'Input', span: 24, disabled: true, placeholder: '只读编码' },
      ],
    }
  },
  computed: {
    modelJson() {
      return JSON.stringify(this.model)
    },
  },
  methods: {
    onSubmit(payload) {
      this.submitEvents.push('submit:' + JSON.stringify(payload && payload.model))
      this.submitLog = JSON.stringify(this.submitEvents)
    },
    onInvalid() {
      this.submitEvents.push('invalid')
      this.submitLog = JSON.stringify(this.submitEvents)
    },
    async runPathValidate() {
      try {
        await this.$refs.pathForm.validate()
        this.pathValidateResult = 'PASSED'
      } catch (e) {
        // 三端 reject 载荷结构不同（EP: {errorFields,…} / ADV、EUI: 各自形状），
        // 故只记录「被拒」这一事实；错误文案由 spec 在 DOM 里断言。
        const keys = e && typeof e === 'object' ? Object.keys(e).sort().join(',') : String(e)
        this.pathValidateResult = `REJECTED:${keys}`
      }
    },
  },
}
</script>
