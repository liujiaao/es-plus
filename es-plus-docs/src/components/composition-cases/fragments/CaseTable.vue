<template>
  <es-table :data-source="rowsView" :columns="columns" :options="tableOptions" />
</template>

<script setup>
import { computed, ref } from 'vue'
import { EsTable } from '@es-plus/vue3'

const props = defineProps({
  title: { type: String, default: '工单列表' },
  rows: { type: Array, default: () => [] },
  rowButtons: { type: Array, default: () => [{ name: '编辑', key: 'edit', type: 'primary' }] },
  labels: { type: Object, default: () => ({ code: '工单号', title: '标题', owner: '负责人' }) },
  height: { type: Number, default: 220 }
})

const emit = defineEmits(['row-action'])

const STATUS_LABELS = { pending: '待处理', processing: '处理中', done: '已完成' }
const rowsView = ref([...props.rows])
const currentFilter = ref({})

const applyFilter = () => {
  const model = currentFilter.value || {}
  const keyword = String(model.keyword ?? '').trim().toLowerCase()
  rowsView.value = props.rows.filter((row) => {
    const matchesKeyword =
      !keyword ||
      [row.code, row.title, row.owner].some((value) => String(value ?? '').toLowerCase().includes(keyword))
    const matchesStatus = !model.status || row.status === model.status
    const matchesOwner = !model.owner || row.owner === model.owner
    const matchesId = model.id === undefined || row.id === model.id
    return matchesKeyword && matchesStatus && matchesOwner && matchesId
  })
}

const reload = (model) => {
  currentFilter.value = model && typeof model === 'object' ? { ...model } : {}
  applyFilter()
}

const refresh = () => applyFilter()

const columns = computed(() => {
  const result = [
    { prop: 'code', label: props.labels.code || '工单号', width: 110 },
    { prop: 'title', label: props.labels.title || '标题', minWidth: 150 },
    { prop: 'status', label: '状态', width: 90, formatter: (row) => STATUS_LABELS[row.status] || row.status },
    { prop: 'owner', label: props.labels.owner || '负责人', width: 90 },
    { prop: 'priority', label: '优先级', width: 80 }
  ]
  if (props.rowButtons.length) {
    result.push({
      prop: 'operate',
      label: '操作',
      width: 190,
      btns: props.rowButtons.map((btn) => ({
        name: btn.name,
        type: btn.type || 'primary',
        clickEvent: (row) => emit('row-action', { key: btn.key || btn.name, row })
      }))
    })
  }
  return result
})

const tableOptions = computed(() => ({
  border: true,
  stripe: true,
  rowkey: 'id',
  leftText: props.title,
  heightType: 'height',
  tabHeight: props.height
}))

defineExpose({ refresh, reload })
</script>
