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

    <!-- 固定高度 + 大量行：出现纵向滚动，回归「框内自绘 overlay 滚动条」：
         原生滚动条已隐藏（不占 gutter），行底边线/表头行线必须与外框相交。 -->
    <div v-if="withScroll" id="scroll-table" class="fixture__table">
      <es-table :columns="columns" :options="scrollOptions" :data-source="scrollRows" />
    </div>

    <!-- 宽列 + 无固定高度：横向滚动走 .ant-table-content（旗舰案例固定列同一条路径），
         回归横向 overlay 滚动条：原生隐藏、thumb 在框内、可拖动。 -->
    <div v-if="withHScroll" id="hscroll-table" class="fixture__table">
      <es-table :columns="wideColumns" :options="hScrollOptions" :data-source="rows" />
    </div>

    <!-- 无固定列 + 列宽总和 > 容器宽：antd 默认会把列**按比例压扁**，必须由适配器
         自动开 scroll.x 走横向滚动（2026-12-11 报障：/advanced 主表点选→从表重查
         的「订单号/客户」列被压成竖排单字、且没有滚动条）。 -->
    <div v-if="withOverflow" id="overflow-table" class="fixture__table fixture__table--narrow">
      <es-table :columns="overflowColumns" :options="overflowOptions" :data-source="rows" />
    </div>

    <!-- 全屏弹窗几何回归（2026-12-11：headful Windows 下弹窗贴到视口底部）：
         全屏 modal 必须绝对定位铺满 wrap，且 wrap 自身不得出现滚动条。 -->
    <div v-if="withDialog" class="fixture__bar">
      <button id="open-fullscreen-dialog" class="fixture__btn" @click="openFullscreenDialog">打开全屏弹窗</button>
    </div>

    <!-- 查询插槽 + 固定高度：高度算式依赖「表头/分页/头部槽」实测高度，首帧量到的
         antd 中间态（表头 61→39）会把表格高度多扣一行，`.table_containers` 的
         space-between 把多出来的空间塞到插槽与表头之间（2026-12-14 /advanced 完整后台
         管理页报障）。表格必须紧贴插槽。 -->
    <div v-if="withSlot" id="slot-table" class="fixture__table">
      <es-table
        :columns="columns"
        :options="slotOptions"
        :data-source="rows"
        v-model:pagination="slotPagination"
      >
        <div class="fixture__query-slot">查询条件</div>
      </es-table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { h, nextTick, onMounted, ref } from 'vue'
import { makeColumns, makeEditableColumns, makeRows } from './data'
import { useDialog } from '@es-plus/adapter-antdv'

// 与 TableApp.vue 同构，只是底层库换成 Ant Design Vue（`?lib=antdv`）。
const params = new URLSearchParams(window.location.search)
const rowCount = Number(params.get('rows')) || 60
const withLocalPagination = params.get('local') !== '0'
const withVxe = params.get('vxe') === '1'
const withEmpty = params.get('empty') === '1'
// P0-2b-3：自定义 empty 插槽（?emptySlot=1）
const withEmptySlot = params.get('emptySlot') === '1'
const withScroll = params.get('scroll') === '1'
const withHScroll = params.get('hscroll') === '1'
const withOverflow = params.get('overflow') === '1'
const withDialog = params.get('dialog') === '1'
const withSlot = params.get('slot') === '1'

// D7：用 ref 而不是常量，才能模拟「宿主删掉一条后刷新」。
const rows = ref(makeRows(rowCount))
const columns = makeColumns()
const options = {
  multiSelect: true,
  border: true,
  rowkey: 'id',
  ...(withLocalPagination ? { localPagination: true } : {}),
}
// 固定高度 + 空数据：容器给定高度（如弹窗/自适应高度卡片）时，表格必须顶部对齐并铺满。
const emptyOptions = { border: true, rowkey: 'id', heightType: 'height', tabHeight: 300 }
// 固定高度 + 40 行：制造纵向溢出，验证 overlay 滚动条与「行线到外框」的闭合。
const scrollRows = makeRows(40)
const scrollOptions = { border: true, rowkey: 'id', heightType: 'height', tabHeight: 300 }
// 宽列 + 固定右列（触发 antd scroll.x='max-content'）→ 横向滚动走 .ant-table-content；
// 列宽总和大于是容器宽，才有真实横向溢出。
const wideColumns = [
  { prop: 'id', label: 'ID', width: 80 },
  { prop: 'name', label: '姓名', width: 400 },
  { prop: 'amount', label: '金额', width: 400 },
  { prop: 'status', label: '状态', width: 400 },
  { prop: 'remark', label: '备注', width: 400, fixed: 'right' },
]
const hScrollOptions = { border: true, rowkey: 'id' }
// 列宽和 594px > 窄容器 360px；没有任何 fixed 列 —— 旧实现会压扁且无滚动条。
const overflowColumns = [
  { prop: 'id', label: 'ID', width: 64 },
  { prop: 'name', label: '姓名', minWidth: 140 },
  { prop: 'email', label: '邮箱', minWidth: 110 },
  { prop: 'department', label: '部门', width: 100 },
  { prop: 'amount', label: '金额', width: 110 },
  { prop: 'status', label: '状态', width: 90 },
]
const overflowOptions = { border: true, rowkey: 'id' }
const pagination = { current: 1, pageSize: 20 }

// 查询插槽 + 固定高度：复现 AdminPage 的「表单槽 + heightType:'height'」布局
const slotOptions = { border: true, rowkey: 'id', heightType: 'height', tabHeight: 520 }
const slotPagination = ref({ current: 1, pageSize: 10, total: rows.value.length })

// 全屏弹窗回归夹具：与站点 demo 同一调用方式（useDialog + fullscreen:true）
const dialog = useDialog()
function openFullscreenDialog() {
  dialog({
    title: '全屏弹窗',
    fullscreen: true,
    render: () => h('div', { class: 'fixture-dialog-body' }, '全屏模式'),
    configBtn: [{ name: '关闭', click: (_: unknown, { close }: { close: () => void }) => close() }],
  })
}

const tableRef = ref<Record<string, any> | null>(null)
const exportResult = ref('')

const sortEvents: Array<{ prop: unknown; order: unknown }> = []
const onSort = (payload: Record<string, unknown>) => {
  sortEvents.push({ prop: payload?.prop, order: payload?.order })
}

const handleExport = () => {
  const ok = tableRef.value?.exportData?.({ filename: 'fixture-rows' })
  exportResult.value = String(ok)
}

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
  ;(window as unknown as Record<string, unknown>).__fixture = {
    lib: 'antdv',
    sortEvents,
    selection: () => tableRef.value?.getSelectionRows?.() ?? [],
    updateRecords: () => vxeRef.value?.getUpdateRecords?.() ?? [],
    // D7：删掉若干行（模拟删除接口成功后重取数据），并返回 removeSelection 的移除数
    removeRows: (ids: number[]) => {
      rows.value = rows.value.filter((r) => !ids.includes(r.id))
      return tableRef.value?.removeSelection?.(ids) ?? -1
    },
    removeSelection: (ids: number[]) => tableRef.value?.removeSelection?.(ids) ?? -1,
  }
  ;(window as unknown as Record<string, unknown>).__fixtureReady = true
})
</script>
