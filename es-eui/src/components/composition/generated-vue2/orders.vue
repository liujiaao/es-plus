<template>
  <es-table
    ref="tableRef"
    :columns="columns"
    :options="options"
    :data-source="tableData"
    :pagination.sync="pagination"
  />
</template>

<script>
import { defineComponent, ref } from 'vue'

export default defineComponent({
  emits: ['row-action'],
  setup(props, ctx) {
    const emit = ctx.emit
const columns = [
  { prop: 'orderNo', label: '订单号' },
  { prop: 'customer', label: '客户' },
  { prop: 'amount', label: '金额', align: 'right' },
  { prop: 'status', label: '状态', dataOptions: [{"label":"待处理","value":"pending","tagType":"warning"},{"label":"处理中","value":"processing","tagType":"info"},{"label":"已完成","value":"done","tagType":"success"}] },
  { prop: 'owner', label: '负责人' },
  {
    prop: 'operate',
    label: '操作',
    width: 180,
    fixed: 'right',
    btns: [
      { name: '编辑', type: 'primary', key: 'edit', clickEvent: (row) => emit('row-action', { key: 'edit', row }) },
      { name: '刷新图表', key: 'sync-chart', clickEvent: (row) => emit('row-action', { key: 'sync-chart', row }) },
    ]
  },
]

const options = {
  border: true,
  stripe: true,
  highlightCurrentRow: true,
  apiParams: { url: '/api/demo/ops-orders' },
  rowkey: 'id',
  configTableOut: {"total":"total","tableData":"data","pageSize":"pageSize","current":"pageIndex"},
}

const tableData = ref([])
const tableRef = ref(null)
const pagination = ref({ current: 1, pageSize: 10, total: 0 })

const refresh = (model) => tableRef.value?.refresh?.(model)
const reload = (model) => tableRef.value?.reload?.(model)

    return { columns, options, tableData, tableRef, pagination, refresh, reload }
  }
})
</script>