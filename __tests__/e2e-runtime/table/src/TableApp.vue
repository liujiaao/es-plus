<template>
  <div class="fixture">
    <div class="fixture__bar">
      <button id="btn-export" type="button" class="fixture__btn" @click="handleExport">导出 CSV</button>
      <span id="export-result" class="fixture__result" data-testid="export-result">{{ exportResult }}</span>
    </div>

    <div id="main-table" class="fixture__table">
      <es-table
        ref="tableRef"
        :columns="columns"
        :options="options"
        :pagination="pagination"
        :data-source="rows"
        @change-table-sort="onSort"
        @selection-change="onSelectionChange"
        @update:selection="onUpdateSelection"
      />
    </div>

    <div v-if="withVxe" id="vxe-table" class="fixture__table">
      <es-table
        ref="vxeRef"
        :columns="editableColumns"
        :options="vxeOptions"
        :data-source="vxeRows"
      />
    </div>

    <!-- 空态 + 固定高度：模拟「查询表单 + 初始化无数据的表格」。
         回归点：表格必须从顶部紧贴插槽区、撑满到分页前，而不是被 space-between 推到底部。 -->
    <div v-if="withEmpty && !withEmptySlot" id="empty-table" class="fixture__table">
      <es-table :columns="columns" :options="emptyOptions" :data-source="[]">
        <div class="fixture-empty-header" style="height: 60px">筛选区</div>
      </es-table>
    </div>

    <!-- P0-2b-3：empty 插槽 —— 宿主提供 #empty 时替换内建空态（默认引擎；vxe/虚拟引擎经 parent-slots 同样消费） -->
    <div v-if="withEmpty && withEmptySlot" id="empty-slot-table" class="fixture__table">
      <es-table :columns="columns" :options="emptyOptions" :data-source="[]">
        <template #empty>
          <div class="fixture-empty-custom">自定义空态内容</div>
        </template>
      </es-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from 'vue'
import { makeColumns, makeEditableColumns, makeRows } from './data'

const params = new URLSearchParams(window.location.search)
const rowCount = Number(params.get('rows')) || 60
// D7：`?lateRowkey=1` 让 rowkey 在 mounted 之后才切换 —— 用来证明组件读的是
// **运行期最新值**而不是 setup 期快照（快照实现会一直用 'id'）。
const lateRowkey = params.get('lateRowkey') === '1'
const withLocalPagination = params.get('local') !== '0'
const withVxe = params.get('vxe') === '1'
const withEmpty = params.get('empty') === '1'
// P0-2b-3：自定义 empty 插槽（?emptySlot=1）
const withEmptySlot = params.get('emptySlot') === '1'

// D7：用 ref 而不是常量，才能模拟「宿主删掉一条后刷新」。
const rows = ref(makeRows(rowCount))
const columns = makeColumns()
const options = reactive({
  multiSelect: true,
  border: true,
  rowkey: 'id',
  ...(withLocalPagination ? { localPagination: true } : {}),
})
// 固定高度 + 空数据：容器给定高度（如弹窗/自适应高度卡片）时，表格必须顶部对齐并铺满。
const emptyOptions = { border: true, rowkey: 'id', heightType: 'height', tabHeight: 300 }
const pagination = { current: 1, pageSize: 20 }

const tableRef = ref<Record<string, any> | null>(null)
const exportResult = ref('')

/** 排序事件只留 `{ prop, order }`，断言不需要 el-table 的整列对象 */
const sortEvents: Array<{ prop: unknown; order: unknown }> = []
const onSort = (payload: Record<string, unknown>) => {
  sortEvents.push({ prop: payload?.prop, order: payload?.order })
}

/**
 * 选择事件记录（P0-2a）：断言 (a) 每次勾选恰好触发一次（无透传双触发）；
 * (b) 回调里**同步**读 getSelectionRows() 已等于 payload（先更新内部选区再 emit）。
 */
const selectionEvents: Array<{ ids: unknown[]; snapshotIds: unknown[] }> = []
/** update:selection 的 keys 载荷（按 rowkey 归一化） */
const selectionKeyEvents: unknown[][] = []
const onUpdateSelection = (keys: unknown[]) => {
  selectionKeyEvents.push(keys)
}
const onSelectionChange = (payload: Record<string, unknown>[]) => {
  selectionEvents.push({
    ids: payload.map((r) => r.id),
    snapshotIds: (tableRef.value?.getSelectionRows?.() ?? []).map((r: { id: unknown }) => r.id),
  })
}

// 默认引擎没有原生导出：这里走的是 core 的 exportTableCsv（DOM anchor 下载），
// 正是三端宿主真正会用到的那条路径。
const handleExport = () => {
  const ok = tableRef.value?.exportData?.({ filename: 'fixture-rows' })
  exportResult.value = String(ok)
}

// ── vxe 行内编辑 ─────────────────────────────────
const vxeRows = makeRows(5)
const editableColumns = makeEditableColumns()
const vxeOptions = {
  engine: 'vxe',
  border: true,
  rowkey: 'id',
  editConfig: { trigger: 'click', mode: 'cell' },
}
const vxeRef = ref<Record<string, any> | null>(null)

onMounted(async () => {
  await nextTick()
  // D7：rowkey 在 mounted 之后才切 —— setup 期快照的实现读不到这个变化。
  if (lateRowkey) options.rowkey = 'name'
  ;(window as unknown as Record<string, unknown>).__fixture = {
    lib: 'vue3',
    sortEvents,
    selectionEvents,
    selectionKeyEvents,
    selection: () => tableRef.value?.getSelectionRows?.() ?? [],
    updateRecords: () => vxeRef.value?.getUpdateRecords?.() ?? [],
    // D7：从数据源里删行但**不动选择**（验证组件自己在 dataSource 变化时回收）
    dropFromSource: (ids: number[]) => {
      rows.value = rows.value.filter((r) => !ids.includes(r.id))
    },
    // D7：删行 + 主动调 removeSelection（验证「精确剔除」这条 API）
    removeRows: (ids: number[]) => {
      rows.value = rows.value.filter((r) => !ids.includes(r.id))
      return tableRef.value?.removeSelection?.(ids) ?? -1
    },
    removeSelection: (ids: number[]) => tableRef.value?.removeSelection?.(ids) ?? -1,
    currentRowkey: () => options.rowkey,
  }
  ;(window as unknown as Record<string, unknown>).__fixtureReady = true
})
</script>
