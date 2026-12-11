<template>
  <div class="virtual-sort-demo">
    <h4 style="margin-bottom: 12px; color: var(--es-text-regular);">排序与固定列 — sortable + fixed 左右冻结（1 万行 · 客户端分页）</h4>
    <es-table
      ref="tableRef"
      :columns="columns"
      :options="tableOptions"
      v-model:data-source="tableData"
      v-model:pagination="pagination"
      @change-table-sort="handleSort"
    />
    <p style="margin-top: 8px; color: #909399; font-size: 12px;">
      当前排序：{{ sortInfo || '无' }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { EsTable } from '@es-plus/adapter-antdv'

const tableRef = ref<InstanceType<typeof EsTable> | null>(null)
const sortInfo = ref('')

const columns = [
  // antd 要求 fixed:'left' 的列从第 0 列开始连续排列，否则告警
  // 「Index 0 of `columns` missing `fixed='left'` prop」且冻结列视觉错位 ——
  // 序号列也是前置列，必须一起冻结。
  { type: 'index', label: '序号', width: 70, fixed: 'left' },
  { prop: 'name', label: '姓名', width: 120, fixed: 'left' },
  { prop: 'age', label: '年龄', width: 80, sortable: true },
  { prop: 'score', label: '分数', width: 100, sortable: true },
  { prop: 'email', label: '邮箱', minWidth: 220 },
  { prop: 'city', label: '城市', width: 120 },
  { prop: 'department', label: '部门', width: 120 },
  { prop: 'salary', label: '薪资', width: 120, sortable: true, fixed: 'right' },
]

const tableOptions = {
  border: true,
  stripe: true,
  snIndex: false,
  rowkey: 'id',
  heightType: 'height' as const,
  tabHeight: 420,
  // 1 万行只在内存中，按页渲染（a-table 无虚拟滚动，一次性渲染会冻结页面）
  localPagination: true,
}

const pagination = ref({ pageSize: 100, current: 1, total: 0 })

const cities = ['北京', '上海', '广州', '深圳', '杭州', '成都', '武汉', '西安']
const departments = ['技术部', '产品部', '设计部', '市场部', '运营部']

function generateData(count: number) {
  const data: Record<string, unknown>[] = []
  for (let i = 1; i <= count; i++) {
    data.push({
      id: i,
      name: `用户${i}`,
      age: 20 + (i % 30),
      score: Math.round(Math.random() * 100),
      email: `user${i}@example.com`,
      city: cities[i % cities.length],
      department: departments[i % departments.length],
      salary: `¥${(5000 + Math.floor(Math.random() * 30000)).toLocaleString()}`,
    })
  }
  return data
}

const tableData = ref<Record<string, unknown>[]>([])

function handleSort(sortPayload: Record<string, unknown>) {
  const { prop, order } = sortPayload as { prop: string; order: string | null }
  if (!order) {
    sortInfo.value = ''
    tableData.value = generateData(10000)
  } else {
    sortInfo.value = `${prop} ${order === 'ascending' ? '升序' : '降序'}`
    tableData.value = [...tableData.value].sort((a: any, b: any) => {
      const aVal = typeof a[prop] === 'string' ? parseFloat(a[prop].replace(/[^0-9.]/g, '')) || a[prop] : a[prop]
      const bVal = typeof b[prop] === 'string' ? parseFloat(b[prop].replace(/[^0-9.]/g, '')) || b[prop] : b[prop]
      return order === 'ascending' ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1)
    })
  }
}

onMounted(() => {
  tableData.value = generateData(10000)
  pagination.value.total = tableData.value.length
})
</script>

<style scoped>
.virtual-sort-demo {
  padding: 0;
}
</style>
