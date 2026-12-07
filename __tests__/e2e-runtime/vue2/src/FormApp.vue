<template>
  <div class="fixture">
    <span data-testid="form-lib">{{ lib }}</span>
    <es-form :model="model" :form-item-list="items" :config-btn="[]" />
    <pre data-testid="form-model">{{ modelJson }}</pre>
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
}
</script>
