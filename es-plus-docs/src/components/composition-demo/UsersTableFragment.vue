<template>
  <es-table :data-source="rows" :columns="columns" :options="tableOptions" />
</template>

<script setup>
import { ref } from 'vue'
import { EsTable } from '@es-plus/vue3'

/**
 * 表格片段（手写版；与 generate_table 产物同形）：
 *   - 只派发 `row-action`（`{ key, row }`）—— 行按钮不直接改别的组件；
 *   - 只暴露 `refresh / reload`（ARTIFACT_RUNTIME.table）。
 * 组合页用 useComposition 把这两条通道接到弹窗 / 表单。
 */
const emit = defineEmits(['row-action'])

const ALL = [
  { id: 1, name: '张三', department: '研发部', role: '前端工程师' },
  { id: 2, name: '李四', department: '产品部', role: '产品经理' },
  { id: 3, name: '王五', department: '研发部', role: '后端工程师' },
  { id: 4, name: '赵六', department: '运营部', role: '运营专员' },
]

// 行对象与 ALL 同引用：弹窗保存直接改行对象后，refresh 重算即可看到新值。
const rows = ref([...ALL])
const filter = ref({})

const tableOptions = {
  border: true,
  rowkey: 'id',
  leftText: '用户列表',
  heightType: 'height',
  tabHeight: 220,
}

const columns = [
  { prop: 'id', label: 'ID', width: 60 },
  { prop: 'name', label: '姓名', minWidth: 100 },
  { prop: 'department', label: '部门', width: 100 },
  { prop: 'role', label: '角色' },
  {
    prop: 'operate',
    label: '操作',
    width: 90,
    btns: [{ name: '编辑', type: 'primary', clickEvent: (row) => emit('row-action', { key: 'edit', row }) }],
  },
]

const applyFilter = () => {
  const keyword = String(filter.value?.keyword ?? '').trim()
  rows.value = ALL.filter(
    (r) => !keyword || r.name.includes(keyword) || r.department.includes(keyword),
  )
}

/** reload(model)：新搜索（回第 1 页语义）；refresh()：保留当前条件重取。 */
const reload = (model) => {
  filter.value = model && typeof model === 'object' ? { ...model } : {}
  applyFilter()
}
const refresh = () => applyFilter()

defineExpose({ refresh, reload })
</script>
