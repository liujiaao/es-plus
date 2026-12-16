<!--
  ADV 适配器：EsTable 表格组件

  Ant Design Vue 版表格，核心差异：
  - a-table 替代 el-table，使用 columns 配置替代 el-table-column 子组件
  - 无虚拟滚动：a-table 没有 el-table-v2 那套虚拟表格，options.virtual 会告警并忽略，
    大数据量请改用 engine: 'vxe'（vxeConfig.scrollY）
  - 选择使用 rowSelection 声明式配置
  - 排序/分页变化统一由 @change 事件触发
  - a-spin 替代 v-loading 指令
  - a-pagination 替代 el-pagination
  - a-config-provider 替代 el-config-provider
-->
<template>
  <a-config-provider :locale="antLocale">
    <div :ref="setTableContainer" class="table_component" :class="{ 'table-striped': tableOptions.stripe }" :style="rootStyle">
      <a-spin :spinning="loadStatus" :tip="builtinLoadingText">
        <!-- aria-busy：读屏用户靠它知道「拿的是旧数据、正在刷新」；a-spin 只是视觉遮罩 -->
        <div class="table_containers" :aria-busy="loadStatus">
          <!-- 插槽区域 -->
          <div
            v-if="showHeaderBar"
            ref="headBarRef"
            class="btn-slot"
            :style="headerBarStyle"
            :class="headerBarClassList"
          >
            <div class="headerBar" v-if="hasDefaultSlot" :style="{ paddingBottom: hasDefaultSlot ? '10px' : '0px' }">
              <slot />
            </div>
          </div>

          <!-- 工具栏按钮 -->
          <table-btns
            ref="tbBtnRef"
            :instance="{ tableRef: instance, formInstance: formInstance, getVxeGrid: getVxeGridInstance }"
            v-if="((tableOptions.configBtn && (tableOptions.configBtn as any[]).length) || tableOptions.leftText) && !(isVxeEngine && ((tableOptions as any).toolbarConfig || (tableOptions as any).vxeConfig?.toolbarConfig))"
            :btn-config="(tableOptions.configBtn as any[])"
            :left-text="(tableOptions.leftText as string)"
          />

          <!-- vxe engine -->
          <!-- M-4: vxeFilteredColumns 注入了 operate.btns→render；M-7: v-bind="$attrs" 透传 -->
          <vxe-engine
            v-if="isVxeEngine"
            ref="vxeEngineRef"
            v-bind="$attrs"
            :columns="vxeFilteredColumns"
            :data-source="displayDataSource"
            :table-height="tableHeight"
            :options="tableOptions as any"
            :parent-slots="($slots as any)"
            @selection-change="handleVxeSelectionChange"
            @sort-change="handleVxeSortChange"
            @filter-change="(payload) => emit('filter-change', payload)"
            @cell-edit="(payload) => emit('cell-edit', payload)"
          />

          <!-- 表格主体 -->
          <!-- 排序方向交给 a-table 默认值（ascend → descend → 清除）：不传 sortDirections，
               与 el-table（第三击清除）/ vxe（clearable）保持同序，三端排序事件才能同构 -->
          <a-table
            v-else
            ref="tableRef"
            :columns="adaptedColumns"
            :dataSource="displayDataSource"
            :rowKey="rowKeyValue"
            :pagination="false"
            :loading="false"
            :bordered="tableOptions.border"
            :size="tableSize"
            :showHeader="tableOptions.showHeader !== false"
            :rowSelection="hasSelection ? resolvedRowSelection : undefined"
            :rowClassName="resolvedRowClassName"
            :customRow="resolvedCustomRow"
            :customHeaderRow="resolvedCustomHeaderRow"
            :scroll="tableScroll"
            :locale="{ emptyText: tableOptions.emptyText || builtinEmptyText }"
            :defaultExpandAllRows="tableOptions.treeConfig?.expandAll === true"
            :childrenColumnName="tableOptions.treeConfig?.childrenField || 'children'"
            @change="handleAdvTableChange"
            v-bind="tableBindAttrs"
          >
            <!-- 空态：a-table 的默认空态是 .ant-table-placeholder 里的一段纯文本，
                 没有语义角色；用 emptyText 插槽原样输出同一段文案，外挂 role="status"，
                 读屏在「请求回来但没数据」时才会播报（视觉逐像素不变） -->
            <template #emptyText>
              <!-- 宿主提供 #empty 时替换内建空态（vxe 分支经 parent-slots 同样消费） -->
              <slot name="empty">
                <div class="es-table__empty" role="status">
                  {{ tableOptions.emptyText || builtinEmptyText }}
                </div>
              </slot>
            </template>
            <!-- 展开行 -->
            <template v-if="expandEnabled" #expandedRowRender="{ record }">
              <slot v-if="hasExpandSlot" name="expand" :row="record" />
              <!-- AI-09 子项②：声明式展开内容（列上的 expandConfig 字段明细） -->
              <div v-if="expandContent" class="es-expand-content">
                <div v-if="expandContent.title" class="es-expand-title">{{ expandContent.title }}</div>
                <div v-for="f in expandContent.fields" :key="f.prop" class="es-expand-field">
                  <span class="es-expand-label">{{ fieldLabel(f) }}</span>
                  <span class="es-expand-value">{{ cellValue(record, f.prop) }}</span>
                </div>
              </div>
            </template>

            <!-- 自定义列渲染 (bodyCell 插槽) -->
            <template #bodyCell="{ column, text, record, index }">
              <!-- 操作列 -->
              <template v-if="isOperateColumn(column)">
                <a-button
                  v-for="(btn, bIdx) in getOperateBtns(column, record)"
                  :key="bIdx"
                  type="link"
                  size="small"
                  :style="operateBtnStyle(btn.type)"
                  @click.stop="btn.clickEvent?.(record)"
                >
                  <template #icon v-if="btn.icon">
                    <component :is="getAdvIconComponent(btn.icon)" />
                  </template>
                  {{ btn.name }}
                </a-button>
              </template>

              <!-- 自定义 render 函数列 -->
              <render-dom-tb
                v-else-if="getColumnRender(column)"
                :row="record"
                :index="index"
                :data-key="getColumnDataIndex(column)"
                :render="getColumnRender(column)"
              />

              <!-- scopedSlots 列 -->
              <template v-else-if="getColumnScopedSlotName(column)">
                <slot
                  v-bind="{ ...getColumnEsCol(column), row: record, column, index }"
                  :name="getColumnScopedSlotName(column)"
                />
              </template>

              <!--
                省略号（AN-10）：刻意**不**在这里手搓 tooltip 分支。
                修前这里有一条 `column.ellipsis && text.length > 20` 的 a-tooltip 分支：
                  1. 它排在 render/scopedSlots **之前**，两者同时存在时自定义单元格被静默吞掉；
                  2. 它直接用原始 `text`，同一列的 formatter 被绕过（与 vue3/vue2 不一致）；
                  3. 20 字是拍脑袋阈值，与列宽无关。
                省略号交给列上的 `advCol.ellipsis = true`（antd 的 CSS 截断 + 原生 title），
                这样 formatter / customRender / bodyCell 插槽都能正常叠加。
              -->
            </template>
          </a-table>

          <!-- 自定义 overlay 滚动条（对齐 Element Plus 的 el-scrollbar 视觉）：
               原生滚动条会占 body 内部 gutter，把行底边线/右边线截断在外框之前；
               这里隐藏原生滚动条、在框内自绘 thumb，滚动条成为表格的一部分。
               thumb 支持拖拽（pointerdown → 窗口级 pointermove/up），与真实滚动条等价。 -->
          <div v-if="scrollbarState.vertical || scrollbarState.horizontal" class="es-table-scrollbars" aria-hidden="true">
            <div
              v-if="scrollbarState.vertical"
              class="es-table-scrollbar es-table-scrollbar--vertical"
              :class="{ 'is-dragging': dragging === 'vertical' }"
              :style="verticalTrackStyle"
            >
              <div
                class="es-table-scrollbar__thumb"
                :style="verticalThumbStyle"
                @pointerdown.stop.prevent="onVerticalThumbPointerDown"
              />
            </div>
            <div
              v-if="scrollbarState.horizontal"
              class="es-table-scrollbar es-table-scrollbar--horizontal"
              :class="{ 'is-dragging': dragging === 'horizontal' }"
              :style="horizontalTrackStyle"
            >
              <div
                class="es-table-scrollbar__thumb"
                :style="horizontalThumbStyle"
                @pointerdown.stop.prevent="onHorizontalThumbPointerDown"
              />
            </div>
          </div>
        </div>

        <!-- 分页 -->
        <div
          v-if="showPagination && !isVxeProxyMode"
          ref="paginationRef"
          class="pagination_page"
        >
          <a-pagination
            v-model:current="paginationConfig.current"
            v-model:pageSize="paginationConfig.pageSize"
            :total="paginationConfig.total"
            :showSizeChanger="paginationShowSizeChanger"
            :showQuickJumper="paginationShowQuickJumper"
            :pageSizeOptions="paginationPageSizes.map(String)"
            :size="paginationIsSmall ? 'small' : 'default'"
            :showTotal="(total: number) => `共 ${total} 条`"
            @change="handleAdvPageChange"
            @showSizeChange="handleAdvSizeChange"
          />
        </div>
      </a-spin>
    </div>
  </a-config-provider>
</template>

<script lang="ts">
import type { TableOptions } from '../../../types'

export default { name: 'EsTable' }

const defaultOptions: TableOptions = {
  multiSelect: false,
  expand: false,
  snIndex: false,
  loading: false,
  border: false,
  size: 'small' as const,
  // 表头底色**刻意不做默认值**（三端同口径）：以前这里下发 `headerCellStyle: { background: '#f5f7fa' }`，
  // a-table 把它渲染成 <tr> 上的内联样式，压过暗色算法，只能靠宿主 !important 抢救。
  // 底色改由主题 CSS 决定（`.table_component .ant-table-thead > tr > th`）。
  highlightCurrentRow: true,
  cachePageSelection: true,
  showHeader: true,
  // W3-1：空态文案不再写进默认值 —— 这个对象在模块加载时求值，早于 install 的 locale。
  // 空态由模板的 `tableOptions.emptyText || builtinEmptyText` 兜底（locale 单源）。
}
</script>

<script setup lang="ts">
import { ref, computed, watch, inject, getCurrentInstance, provide, toRaw, unref, h, onMounted, onUpdated, onBeforeUnmount, nextTick, useAttrs, useSlots } from 'vue'
import { Table as ATable, Pagination as APagination, Spin as ASpin, ConfigProvider as AConfigProvider, Button as AButton, Tooltip as ATooltip, Tag as ATag } from 'ant-design-vue'
// 命名空间导入只为拿 theme.useToken：大量单测按需 mock 了 ant-design-vue，
// 不保证导出 theme（命名导入缺失会直接抛错），这里用命名空间 + 能力检测。
import * as AntdLib from 'ant-design-vue'
import { useAntLocale } from '../../../use-ant-locale'
import TableBtns from './table-btns.vue'
import { getGlobalConfig } from '../../../config'
import { useTableResize } from '../../../composables/use-table-resize'
import { useTableSelection } from '../../../composables/use-table-selection'
import { isObject, findValueByKey, mapSize } from '../../../utils/shared'
import { getAdvIconComponent } from '../../../utils/icon'
import {
  invokeListenToCallBack,
  TABLE_CONTEXT_INJECT_KEY,
  resolveKeepPage,
  resolveHttpRequest,
  resolveComponentConfig,
  resolveFieldOutputProvider,
  computeBoundaryRollback,
  buildColumnSpans,
  resolveMergeConfig,
  normalizeSpanResult,
  resolveTableCellDisplay,
  resolveSortParam,
  seedSortState,
  toTableSortState,
  sameSortState,
  buildSortParams,
  toCssSize,
  synthesizeLeadingColumns,
  checkPermissionValue,
  isRowButtonVisible,
  exportTableCsv,
  warnVxeOnlyKeysOutsideVxe,
  BASE_TABLE_INTERNAL_KEYS,
  withAutoFilters,
  isInteractiveEventTarget,
  isOperationColumn,
  checkConfigTableOut,
  mapConfigTableOut,
  runQueryTableList,
} from '@es-plus/core'
// locale 文案一律走包内桥（P2-4 热切换）
import { resolveBuiltinText } from '../../../locale'
import { adaptColumn, createSnAdvColumn } from './column-adapter'
import type { TableColumn, PaginationConfig } from '../../../types'
import type { CellEditPayload, TableSortState, FieldOutputProvider, CsvColumnLike } from '@es-plus/core'
import RenderDomTb from './render-dom-tb'
import VxeEngine from './engines/vxe-engine.vue'

// ─── Props ───────────────────────────────────────────
const props = withDefaults(
  defineProps<{
    /**
     * @deprecated 三端都**不再读取**该 prop（初始高度由 `options.tabHeight` / `options.height`
     * 与 `heightType` 决定）。保留声明只为不破坏既有调用，下一个 major 移除。
     */
    initTabHeight?: number
    headBarClass?: string | Record<string, unknown>
    showHeaderBar?: boolean
    // dataSource / columns 与 vue3 端保持一致为**可选**：两处都有默认值（[]），
    // 而请求模式（apiParams / proxyConfig）根本不传 dataSource。此处若声明为必填，
    // Vue 会在每个请求模式的页面上报 `Missing required prop: "dataSource"` ——
    // 三端类型契约不容许这种分叉。
    dataSource?: Record<string, unknown>[]
    columns?: TableColumn[]
    options?: TableOptions
    pagination?: PaginationConfig
  }>(),
  {
    initTabHeight: 400,
    showHeaderBar: true,
    dataSource: () => [],
    columns: () => [],
    options: () => ({}),
    pagination: () => ({}),
  }
)

const emit = defineEmits<{
  'update:dataSource': [data: Record<string, unknown>[]]
  'update:pagination': [pagination: PaginationConfig]
  'pagination-current-change': [pagination: PaginationConfig]
  'size-change': [pagination: PaginationConfig, size: number]
  'change-table-sort': [column: Record<string, unknown>]
  // 选择变化：与 el-table 的 selection-change 同名同签名（当前页选中行数组）。
  // ADV 的选择态走 rowSelection.onChange，a-table 没有同名事件，若只靠 attrs 透传
  // 监听器会变成 a-table 根节点上一枚永不触发的 DOM 监听 —— 故在此显式转出。
  // options.cachePageSelection 打开时，跨页已选行请用 getSelectionRows() 取全集。
  'selection-change': [rows: Record<string, unknown>[]]
  // 选中行键数组（按 options.rowkey 归一化；未配 rowkey 时回落为行对象）——与 selection-change 同源同时序。
  'update:selection': [keys: unknown[]]
  // 自动加载（onMounted / visibleShow 显隐）失败时派发，携带原始错误。
  // 命令式的 refresh/reload 返回 Promise 由调用方自行 catch，不经此事件。（对齐 vue3）
  'request-error': [error: unknown]
  // 行内编辑提交（仅 vxe 引擎）：未改值不发。三端同形，见 core 的 CellEditPayload。
  'cell-edit': [payload: CellEditPayload]
  // 列筛选变化（W3-2）：载荷三端同形 `{ prop, values }`。
  // el-table/vxe 是逐列事件，a-table 的 change 一次性给出全部筛选列的当前状态，
  // 因此这里按列逐个转出（值清空时 values 为 []，与 el-table 的「取消勾选」等价）。
  'filter-change': [payload: { prop: string; values: unknown[] }]
}>()

const slots = useSlots() as any

// ─── 国际化 ─────────────────────────────────────────
// D9：locale 不再写死 `zhCN`。宿主 `app.use(ConfigProvider)` / provide 时尊重宿主，
// 否则按 `configureEsPlus({ locale })` 派生（en-US → ADV 的 en_US）。
const antLocale = useAntLocale()

// ─── 注入 ───────────────────────────────────────────
const instance = getCurrentInstance() as any
const $esPlusTable = inject<Record<string, unknown> | null>('$esPlusTable', null) ?? resolveComponentConfig(getGlobalConfig(), 'EsTable')
const esPlus = inject<Record<string, unknown> | null>('$EsPlus', null) ?? getGlobalConfig() ?? {}

// 实际生效的表格配置：defaultOptions 打底 → 全局 EsTable.defaults → 实例 :options。
// prop 默认值是空对象，否则「每个键都被显式给出」，全局 defaults 永远被压掉（配了等于没配）。
const tableOptions = computed(
  () =>
    ({
      ...defaultOptions,
      ...(($esPlusTable?.defaults as Record<string, unknown> | undefined) || {}),
      ...props.options,
    }) as TableOptions
)

// W3-1：内置文案走 locale 单源（安装时静态）。`tableOptions.emptyText` 仍是逐表覆盖。
// W3-1 内置文案。**必须是 computed**：模块级常量在 import 时求值，而宿主是在
// `app.use(EsPlus, { locale })` 里配置语言的（import 之后），写成常量会让英文宿主
// 永远拿到中文空态/加载文案（vue2 侧在 setup 里求值，一直是正确的）。
const builtinEmptyText = computed(() => resolveBuiltinText('emptyText'))
const builtinLoadingText = computed(() => resolveBuiltinText('loading'))

function getVxeGridInstance() {
  if (!isVxeEngine.value) return null
  return (vxeEngineRef.value as any)?.vxeInstance?.()
}

const checkPermission = (pvalue?: string): boolean =>
  checkPermissionValue(pvalue, esPlus.permission as ((v: string) => boolean) | undefined)

// ─── Refs ───────────────────────────────────────────
const tableRef = ref<any>(null)
const tbBtnRef = ref<any>(null)
const headBarRef = ref<HTMLElement | null>(null)
const paginationRef = ref<HTMLElement | null>(null)
const tableContainerRef = ref<HTMLElement | null>(null)
const tableData = ref<Record<string, unknown>[]>([])
// 请求模式是否已拿到过响应：一旦为 true，tableData 就是渲染唯一真相 ——
// 否则请求返回空页（tableData=[]）会回落父级旧 dataSource，删空后仍显示上一页的行。
const hasRequested = ref(false)
const columnRowList = ref<TableColumn[]>([...props.columns])
const loadingStatus = ref(false)
// 请求序号（递增 ticket）：每次 requestTableList 调用自增，只有最新序号的结果被采纳。
// 快速翻页时旧请求的响应/失败会被静默丢弃，不再覆盖新页数据、不再弹 request-error。
// 注意 computeBoundaryRollback 的递归调用会自增 ticket，从而正确“接管”外层请求，
// 不会因序号机制被误杀。（对齐 vue3）
const requestTicket = ref(0)

const setTableContainer = (el: any) => {
  if (el) tableContainerRef.value = el
}

watch(() => props.columns, (val) => { columnRowList.value = [...val] })

// ─── 表单耦合 ───────────────────────────────────────
const bodyFormInstance = inject<(inst: unknown) => void>('bodyFormInstance', () => undefined)
const getVisibleShow = inject<(() => boolean) | boolean>('getVisibleShow', () => false)
const visibleShow = computed(() => (typeof getVisibleShow === 'function' ? getVisibleShow() : getVisibleShow))
const formInstance = ref<unknown>(null)

// 从默认插槽扫 EsForm 取其 model（对齐 vue3 isFormInstance）
const isFormInstance = computed(() => {
  const defaultSlots = (instance as any)?.slots?.default?.() || []
  const formVNode = defaultSlots.find((vnode: any) => {
    const type = vnode.type
    return type?.name === 'EsForm' || type?.displayName === 'EsForm'
  })
  if (formVNode) {
    formInstance.value = (formVNode as any).ctx?.refs?.[(formVNode as any).props?.ref] || formVNode
    bodyFormInstance(formInstance.value)
  }
  return formVNode || {}
})

// entryQuery 兜底（对齐 vue3 getListEntry）
const getListEntry = computed(() => {
  if (tableOptions.value.entryQuery && isObject(tableOptions.value.entryQuery) && Object.keys(tableOptions.value.entryQuery).length) {
    return tableOptions.value.entryQuery
  }
  return {}
})

// ─── 分页 ───────────────────────────────────────────
const paginationConfig = ref<PaginationConfig>({
  pageSize: 10,
  current: 1,
  total: 0,
  pageSizes: [],
  size: 'small',
  isSmall: true,
  ...props.pagination,
})

// 出站/入站共用的值比较令牌：初值用空串哨兵（JSON.stringify 永不产出 ''），
// 保证入站 watch 的 immediate 首跑必然放行；随后与上次出站快照一致时 no-op，
// 从值层面切断 v-model:pagination 双向绑定回环（对齐 vue3/vue2）。
let lastPaginationStr = ''
watch(() => props.pagination, (val) => {
  const str = JSON.stringify(val || {})
  if (str === lastPaginationStr) return
  lastPaginationStr = str
  paginationConfig.value = { ...paginationConfig.value, ...val }
}, { deep: true, immediate: true })

/**
 * 值比较后再回传父组件（支持 v-model:pagination）。仅当分页状态相对上次已同步值
 * 确有变化时才 emit，并刷新 lastPaginationStr，使随后 v-model 写回时入站 watch 命中
 * 守卫而 no-op。统一所有出站点（请求成功/回退/翻页/改页大小），消除此前
 * 「请求路径按 props.pagination 存在性门控、翻页路径无条件 emit」的内部与三端不一致。
 */
const emitPaginationUpdate = () => {
  const str = JSON.stringify(paginationConfig.value)
  if (str === lastPaginationStr) return
  lastPaginationStr = str
  emit('update:pagination', { ...paginationConfig.value })
}

// ─── 表格尺寸 ───────────────────────────────────────
const tableSize = computed(() => mapSize(tableOptions.value.size, 'middle') as 'large' | 'middle' | 'small')

// ─── 虚拟滚动（本端不支持，显式告警）─────────────────
// `virtual` / `engine: 'virtual'` 是 Element Plus（el-table-v2）的概念；
// ant-design-vue 4.x 的 a-table 从未实现虚拟滚动，绑定 `:virtual` 只会变成一个
// 落不到任何逻辑上的 DOM 属性 —— 与其静默失效，不如告警并指明替代方案。
const virtualRequested = computed(() =>
  tableOptions.value.virtual === true || tableOptions.value.engine === 'virtual'
)
watch(virtualRequested, (requested) => {
  if (!requested) return
  console.warn(
    "[es-plus] antdv 适配器不支持 options.virtual / engine: 'virtual'（a-table 无虚拟滚动），已按默认引擎渲染；大数据量请改用 engine: 'vxe'。"
  )
}, { immediate: true })

// ─── vxe engine ─────────────────────────────────
const isVxeEngine = computed(() => tableOptions.value.engine === 'vxe')
// P0-1：vxe-only 键（editConfig / toolbarConfig / keyboardConfig …）配在非 vxe 引擎上会被静默剥掉。
// 手写 <es-table :options> 不经过生成器的告警，这里补运行时那一半（core 按键组合去重，不刷屏）。
watch(tableOptions, (opts) => warnVxeOnlyKeysOutsideVxe(opts as Record<string, unknown>, 'antdv'), { immediate: true })
const isVxeProxyMode = computed(() => {
  if (!isVxeEngine.value) return false
  const opts = tableOptions.value as any
  return !!(opts.proxyConfig || (opts.vxeConfig as any)?.proxyConfig)
})
const vxeEngineRef = ref<any>(null)

// ─── rowKey ─────────────────────────────────────────
const rowKeyValue = computed(() => {
  if (tableOptions.value.rowkey) return tableOptions.value.rowkey
  return 'id'
})

// ─── 表格滚动 ───────────────────────────────────────
// 固定列需 scroll.x 才能生效；无固定列时不设 scroll.x，让表格按容器宽度铺满，
// 弹性列（无 width）自动吸收剩余空间（对齐 el-table 铺满行为）。
const hasFixedColumn = computed(() => props.columns.some((col) => !!col.fixed))

// ─── 横向溢出判定（无固定列时也要能横滚）──────────────────────────────
// a-table 默认 table-layout + 宽度 100%：列的 width/minWidth 只是「建议值」，
// 列宽总和超过容器时浏览器会按比例压缩列（表头竖排单字、内容只剩「-」），
// **只有设置 scroll.x 才会切到固定列宽 + 横向滚动**。此前适配器只在有固定列时设
// scroll.x='max-content'，于是「无固定列、但列宽和 > 容器」的表格既被挤扁又没有
// 滚动条（2026-12-11 报障：/advanced 主表点选→从表重查，订单号/客户列竖排）。
// 这里在运行时量容器宽，用列宽和判定是否溢出；溢出则 scroll.x=列宽和。
const tableContainerWidth = ref(0)
/** 横向溢出时，既无 width 也无 minWidth 的弹性列落成的宽度。
 *  对齐 Element Plus el-table 的默认 min-width 80：EP 里弹性列也是「至少 80，超出容器才横滚」。 */
const FLEX_COLUMN_WIDTH = 80

/** 展平分组表头，算出「显式列宽」总和（弹性列按 FLEX_COLUMN_WIDTH 计）。 */
const columnWidthSum = computed(() => {
  const flatten = (list: readonly Record<string, unknown>[]): Record<string, unknown>[] =>
    list.flatMap((c) =>
      Array.isArray(c.children) && c.children.length
        ? flatten(c.children as Record<string, unknown>[])
        : [c],
    )
  let sum = 0
  let hasIndexColumn = false
  for (const c of flatten(props.columns as unknown as Record<string, unknown>[])) {
    // 选择列由 rowSelection 渲染、展开列由 expandedRowRender 渲染，不占数据列宽
    if (c.type === 'selection' || c.type === 'expand') continue
    if (c.type === 'index') hasIndexColumn = true
    // 隐藏列不渲染，不计入（避免「有隐藏的宽列」时误判溢出）
    if (c.hidCol) continue
    const width = Number(c.width)
    const minWidth = Number(c.minWidth)
    if (Number.isFinite(width) && width > 0) sum += width
    else if (Number.isFinite(minWidth) && minWidth > 0) sum += minWidth
    else if (c.btns && Array.isArray(c.btns)) sum += c.btns.length * 70 + 20
    else sum += FLEX_COLUMN_WIDTH
  }
  // 合成序号列（options.snIndex 且未显式声明 type:'index'）也要占宽
  if (tableOptions.value?.snIndex && !hasIndexColumn) sum += 60
  return sum
})
/** 列宽总和 > 容器宽 → 必须横滚（不能交给 a-table 压缩）。首帧容器宽未知（0）时按不溢出处理。 */
const isColumnOverflow = computed(() => tableContainerWidth.value > 0 && columnWidthSum.value > tableContainerWidth.value)

/** 递归把 minWidth 落成 width；overflow 模式下给弹性列补默认宽度，避免 scroll 模式压成 0。 */
const applyFixedColumnWidths = (list: Record<string, unknown>[], fillFlex: boolean) => {
  for (const c of list) {
    if (Array.isArray(c.children) && c.children.length) {
      applyFixedColumnWidths(c.children as Record<string, unknown>[], fillFlex)
      continue
    }
    if (c.width == null && c.minWidth != null) {
      c.width = c.minWidth
      delete c.minWidth
    } else if (fillFlex && c.width == null) {
      c.width = FLEX_COLUMN_WIDTH
    }
  }
}

const tableScroll = computed(() => {
  const scroll: Record<string, unknown> = {}
  if (heightType.value === 'height' || heightType.value === 'maxHeight') {
    scroll.y = tableHeight.value
  }
  if (hasFixedColumn.value) {
    scroll.x = 'max-content'
  } else if (isColumnOverflow.value) {
    // 数字 x：表格宽度 = 列宽和，超出的部分交给 .ant-table-content 横滚 + overlay thumb
    scroll.x = columnWidthSum.value
  }
  return Object.keys(scroll).length ? scroll : undefined
})

// ─── 数据 ───────────────────────────────────────────
const loadStatus = computed(() => tableOptions.value.loading || loadingStatus.value)
const isRequestConf = computed(() =>
  !!tableOptions.value.actionUrl ||
  (tableOptions.value.apiParams && isObject(tableOptions.value.apiParams) && Object.keys(tableOptions.value.apiParams).length > 0) ||
  !!(tableOptions.value?.httpRequest && typeof tableOptions.value.httpRequest === 'function')
)
// 内建客户端分页：全量 dataSource 由组件内部切片、自管 current/pageSize/total。
// 仅在非请求模式且非 vxe proxy 时生效（对齐 vue3/vue2）。
const isLocalPagination = computed(
  () => tableOptions.value?.localPagination === true && !isRequestConf.value && !isVxeProxyMode.value
)
// 分页栏显示：外部显式传入 total 时按外部值显示；请求模式（actionUrl/apiParams）必然带分页，始终显示；本地分页始终显示
const showPagination = computed(() => {
  if (props.pagination.total !== undefined) return true
  if (isRequestConf.value) return true
  if (isLocalPagination.value) return true
  return false
})
// 模板渲染用的数据源：本地分页时切当前页，否则维持 tableData(请求)/dataSource 回退。
const displayDataSource = computed(() => {
  if (isLocalPagination.value) {
    const src = Array.isArray(props.dataSource) ? props.dataSource : []
    const size = Number(paginationConfig.value.pageSize) || 10
    const cur = Number(paginationConfig.value.current) || 1
    const start = (cur - 1) * size
    return src.slice(start, start + size)
  }
  return tableData.value.length || hasRequested.value ? tableData.value : props.dataSource
})
// 依据全量 dataSource 回填 total + 边界回收（当前页超范围则回退到最后有效页）。
const syncLocalPagination = () => {
  if (!isLocalPagination.value) return
  const total = Array.isArray(props.dataSource) ? props.dataSource.length : 0
  const size = Number(paginationConfig.value.pageSize) || 10
  const maxPage = Math.max(1, Math.ceil(total / size))
  const current = Math.min(Number(paginationConfig.value.current) || 1, maxPage)
  paginationConfig.value.total = total
  paginationConfig.value.current = current
  emitPaginationUpdate()
}
const hasDefaultSlot = computed(() => !!slots.default?.())
const hasExpandSlot = computed(() => !!(slots as any).expand)
// 展开：options.expand 或显式声明 type:'expand' 列（对齐 el-table/vxe 约定）均启用
const hasExpandColumn = computed(() => props.columns.some((c) => c.type === 'expand'))
// AI-09 子项②：声明式展开内容（列上的 expandConfig 字段明细）。takes 展开列里的第一个。
const expandContent = computed(() => props.columns.find((c) => c.type === 'expand')?.expandConfig)
const hasExpandConfig = computed(() => !!expandContent.value)
// 展开启用条件放宽：宿主 expand 插槽**或**声明式 expandConfig 二者其一即可
// （此前只认插槽 → 纯 JSON 的 schema 模式无法触发展开）。
const expandEnabled = computed(
  () => (!!tableOptions.value.expand || hasExpandColumn.value) && (hasExpandSlot.value || hasExpandConfig.value)
)

/**
 * 行展开字段明细（AI-09 子项②）—— 展开行内的只读「标签: 值」。
 * 标签走 `labelKey` + 全局 t()（缺省回退 label，再回退 prop）；值取 `record[prop]`。
 */
const fieldLabel = (f: { prop: string; label?: string; labelKey?: string }): string => {
  const t = typeof esPlus.t === 'function' ? (esPlus.t as (k: string) => string) : undefined
  if (f.labelKey && t) return t(f.labelKey)
  return f.label || f.prop
}
const cellValue = (row: Record<string, unknown> | undefined, prop: string): unknown => {
  const v = row ? row[prop] : undefined
  return v == null || v === '' ? '-' : v
}
const heightType = computed(() => (tableOptions.value.heightType || 'auto') as 'auto' | 'height' | 'maxHeight')

const slotStyles = computed(() => {
  const raw = props.headBarClass
  if (typeof raw === 'string') return { type: 'string', value: raw }
  if (isObject(raw)) return { type: 'object', value: raw }
  return { type: 'object', value: {} }
})

const headerBarStyle = computed(() => {
  if (slotStyles.value.type === 'object') {
    return slotStyles.value.value as Record<string, string | number>
  }
  return undefined
})

const headerBarClassList = computed(() => {
  const list: (string | Record<string, unknown>)[] = []
  if (props.headBarClass) list.push(props.headBarClass)
  if (slotStyles.value.type === 'string') {
    list.push(slotStyles.value.value as string)
  } else if (slotStyles.value.type !== 'object') {
    list.push({ slotClass: hasDefaultSlot.value })
  }
  return list
})

const tabHeight = computed(() => {
  // `height` / `tabHeight` 的契约是 `number | string`（core types 与 MCP zod 同口径）。
  // 旧实现只认 number，字符串（`'420'` / `'420px'`）被静默忽略并回落 `100%` —— 声明与运行时漂移。
  const own = toCssSize(tableOptions.value.tabHeight)
  if (own !== undefined) return own
  if (heightType.value === 'height') return toCssSize(tableOptions.value.height) ?? '100%'
  return '100%'
})

/**
 * 表格外框颜色取 antd 自身 token（`colorBorderSecondary`，默认 #f0f0f0），与单元格边框同色。
 * 不能再用站点 token `--es-border`（#d8dee6 偏深）：外框和单元格会呈现「两种灰」，
 * 2026-12-09 反馈的「整个表格外框边线颜色与 antd 表格颜色不协调」即此。
 * 透传给 CSS 自定义属性，样式块里用 `var(--es-plus-table-border, #f0f0f0)` 消费。
 *
 * 单测会按需 mock ant-design-vue（常常没有 theme）；vitest 的模块代理在访问缺失导出时
 * 会直接抛错，所以这里包一层 try/catch + 默认值兜底，组件在测试环境照样可挂载。
 */
let antdTheme: { useToken?: () => unknown } | undefined
try {
  antdTheme = (AntdLib as unknown as { theme?: { useToken?: () => unknown } }).theme
} catch {
  antdTheme = undefined
}
let antdToken: unknown
try {
  antdToken = typeof antdTheme?.useToken === 'function' ? antdTheme.useToken() : undefined
} catch {
  antdToken = undefined
}
const tableBorderColor = computed(
  () =>
    (antdToken as { token?: { value?: { colorBorderSecondary?: string } } } | undefined)?.token
      ?.value?.colorBorderSecondary ?? '#f0f0f0',
)
/**
 * 固定高度（heightType: 'height'/'maxHeight'）时 a-table 的 body 只拿到 `max-height`：
 * 数据为空/行数不足时 body 会收缩到内容高（实测空态 194px vs 239px），
 * `.table_containers` 的 `justify-content: space-between` 随即把表格推到底部，
 * 查询表单与表头之间出现大块空白（2026-12-09 反馈「初始化没有数据时表格跑到最下面」）。
 * 这里把 scroll.y 透传成 body 的 min-height，让表格从顶部铺满、与 EP/Element UI 的
 * 固定高度表格行为一致。
 */
const tableBodyMinHeight = computed(() => toCssSize(tableScroll.value?.y as number | string | undefined) ?? '0px')

/**
 * 框内 overlay 滚动条（对齐 Element Plus 的 el-scrollbar 视觉）。
 *
 * 为什么不用原生滚动条：经典滚动条（Windows Chrome/Edge，本仓还自定义了
 * `::-webkit-scrollbar 6px`）会在 `.ant-table-body` 内部占一条 gutter，行底边线/右边线
 * 到 gutter 就断，而外框在根节点最外缘 → 行线与外框之间空 6px（2026-12-09 多次反馈）。
 * 把外框向内缩虽然能闭合，但滚动条会「外挂」在表格外、表头底边线还会溢出 6px。
 *
 * 最终方案：隐藏原生滚动条（不占布局），在表格框内自绘 thumb —— 与 EP 表格一致：
 *   · 行线铺到外框、表头行线不再溢出；
 *   · thumb 浮在单元格上（pointer-events:none，不挡点击），视觉上属于表格；
 *   · 无滚动时（scrollHeight ≤ clientHeight）不渲染，行为与普通表格完全一致。
 */
const scrollbarState = ref({
  vertical: false,
  horizontal: false,
  top: 0,
  left: 0,
  width: 0,
  height: 0,
  scrollHeight: 0,
  scrollWidth: 0,
  scrollTop: 0,
  scrollLeft: 0,
})
/**
 * 滚动宿主：antd 有两种滚动容器 ——
 *   · 固定表头（scroll.y）→ `.ant-table-body`（表头/表体拆成两张 <table>）；
 *   · 只横向滚动（scroll.x，如固定列）→ `.ant-table-content`（单张 <table>）。
 * 两种都要隐藏原生滚动条并绘制 overlay thumb，否则横向滚动条仍会占 gutter/
 * 落在框外（旗舰案例 scroll.x 走的就是 content）。
 */
const getScrollHost = () => {
  const root = tableContainerRef.value
  return (
    (root?.querySelector?.('.ant-table-body') as HTMLElement | null) ??
    (root?.querySelector?.('.ant-table-content') as HTMLElement | null)
  )
}
const measureScrollbar = () => {
  const holders = tableContainerRef.value?.querySelector?.('.table_containers') as HTMLElement | null
  const body = getScrollHost()
  if (!holders || !body) {
    if (scrollbarState.value.vertical || scrollbarState.value.horizontal) {
      scrollbarState.value = {
        vertical: false,
        horizontal: false,
        top: 0,
        left: 0,
        width: 0,
        height: 0,
        scrollHeight: 0,
        scrollWidth: 0,
        scrollTop: 0,
        scrollLeft: 0,
      }
    }
    return
  }
  const hr = holders.getBoundingClientRect()
  const br = body.getBoundingClientRect()
  // 容器可用宽：驱动 isColumnOverflow（列宽和 > 容器 → 自动横滚）。
  // 只在数值变化时写 ref，避免 onUpdated → measure → 重渲染自激。
  const containerWidth = holders.clientWidth
  if (containerWidth > 0 && containerWidth !== tableContainerWidth.value) {
    tableContainerWidth.value = containerWidth
  }
  const next = {
    vertical: body.scrollHeight > body.clientHeight + 1,
    horizontal: body.scrollWidth > body.clientWidth + 1,
    top: Math.round(br.top - hr.top),
    left: Math.round(br.left - hr.left),
    width: body.clientWidth,
    height: body.clientHeight,
    scrollHeight: body.scrollHeight,
    scrollWidth: body.scrollWidth,
    scrollTop: body.scrollTop,
    scrollLeft: body.scrollLeft,
  }
  const prev = scrollbarState.value
  if (
    next.vertical !== prev.vertical ||
    next.horizontal !== prev.horizontal ||
    next.top !== prev.top ||
    next.left !== prev.left ||
    next.width !== prev.width ||
    next.height !== prev.height ||
    next.scrollHeight !== prev.scrollHeight ||
    next.scrollWidth !== prev.scrollWidth ||
    next.scrollTop !== prev.scrollTop ||
    next.scrollLeft !== prev.scrollLeft
  ) {
    scrollbarState.value = next
  }
}
/**
 * 窗口/容器尺寸变化时必须重算 overlay 滚动条：
 *   · window resize 会改变表格宽度（以及 heightType:'height' 下的可视高），
 *     但**不一定**触发本组件重渲染（antd 内部自行 resize 列宽），只靠 onUpdated 会漏；
 *   · 因此额外监听 window resize + ResizeObserver（观察组件根节点），
 *     用 rAF 合并抖动，双 rAF 等 antd/layout 完成后再量（2026-12-09「窗体变化时
 *     滚动条位置没有跟着变」）。
 */
let measureRaf = 0
let resizeObserver: ResizeObserver | null = null
const scheduleMeasure = () => {
  if (measureRaf) cancelAnimationFrame(measureRaf)
  measureRaf = requestAnimationFrame(() => {
    measureRaf = requestAnimationFrame(() => {
      measureRaf = 0
      measureScrollbar()
    })
  })
}
/**
 * 表格子树的 DOM 变化观察者（观察组件根，而不是某一个滚动宿主）。
 *
 * 为什么需要：antd 的「异步数据填充 / 列宽二次布局 / 固定表头与固定列的 DOM 迁移」会在
 * 本组件 onUpdated 与 nextTick 之后才把 scrollWidth 撑开，且这些内部重渲染**不会**触发
 * 父组件的 onUpdated（2026-12-11 报障：/advanced 的 row-approval 表 heightType 固定表头，
 * scrollWidth 846→900 发生在测量之后，横向 overlay thumb 一直不出现，手动 resize 才出现）。
 * ResizeObserver 只看盒尺寸，heightType 下表体高度固定 → 不会触发。
 *
 * 因此观察**组件根**的子树（行/单元格增删、colgroup style 宽度、body↔content 结构切换
 * 都在根内），rAF 合并后重测；自身 overlay thumb 的 style 变化也会命中，但 measure 在
 * 尺寸未变时不写 ref，一次即停，不会自激。
 */
let hostObserver: MutationObserver | null = null
const bindScrollHostObserver = () => {
  const root = tableContainerRef.value
  if (!root || hostObserver) return
  if (typeof MutationObserver === 'undefined') return
  hostObserver = new MutationObserver(() => scheduleMeasure())
  hostObserver.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['style', 'class'],
  })
}
const onTableScrollCapture = (event: Event) => {
  const target = event.target as HTMLElement | null
  if (!target) return
  // .ant-table-body（固定表头）或 .ant-table-content（仅横向滚动）都算
  if (!target.classList?.contains('ant-table-body') && !target.classList?.contains('ant-table-content')) return
  // 滚动只更新两枚偏移，避免每次滚动都量布局
  if (target.scrollTop !== scrollbarState.value.scrollTop || target.scrollLeft !== scrollbarState.value.scrollLeft) {
    scrollbarState.value = {
      ...scrollbarState.value,
      scrollTop: target.scrollTop,
      scrollLeft: target.scrollLeft,
    }
  }
}
onMounted(() => {
  void nextTick(() => {
    measureScrollbar()
    // 宿主 DOM 就绪后再挂观察者：antd 异步数据/二次布局晚于 onUpdated 时靠它补测
    bindScrollHostObserver()
  })
  tableContainerRef.value?.addEventListener('scroll', onTableScrollCapture, true)
  window.addEventListener('resize', scheduleMeasure)
  if (typeof ResizeObserver !== 'undefined' && tableContainerRef.value) {
    resizeObserver = new ResizeObserver(() => scheduleMeasure())
    resizeObserver.observe(tableContainerRef.value)
  }
})
onBeforeUnmount(() => {
  tableContainerRef.value?.removeEventListener('scroll', onTableScrollCapture, true)
  window.removeEventListener('resize', scheduleMeasure)
  resizeObserver?.disconnect()
  resizeObserver = null
  hostObserver?.disconnect()
  hostObserver = null
  if (measureRaf) {
    cancelAnimationFrame(measureRaf)
    measureRaf = 0
  }
})
// onUpdated 比逐一订阅列宽/数据/分页更稳：数据、列、容器高度变化都会触发一次重渲染；
// 只在尺寸真变时写 ref，避免自激循环（第二次 onUpdated 读到相同值即停）。
// 同时重绑宿主观察者：scroll.x 开关会让 antd 在 .ant-table-body / .ant-table-content
// 两种结构间切换，观察者要跟着换节点，否则新的滚动宿主没人观察。
onUpdated(() => {
  bindScrollHostObserver()
  measureScrollbar()
})

const verticalTrackStyle = computed(() => ({
  top: `${scrollbarState.value.top}px`,
  left: `${scrollbarState.value.left + scrollbarState.value.width - 8}px`,
  width: '8px',
  height: `${scrollbarState.value.height}px`,
}))
const verticalThumbStyle = computed(() => {
  const { height, scrollHeight, scrollTop } = scrollbarState.value
  if (!height || !scrollHeight) return {}
  const thumbHeight = Math.max(24, Math.round((height * height) / scrollHeight))
  const maxScroll = Math.max(1, scrollHeight - height)
  const maxOffset = Math.max(0, height - thumbHeight)
  return {
    height: `${thumbHeight}px`,
    transform: `translateY(${Math.round((scrollTop / maxScroll) * maxOffset)}px)`,
  }
})
const horizontalTrackStyle = computed(() => ({
  top: `${scrollbarState.value.top + scrollbarState.value.height - 8}px`,
  left: `${scrollbarState.value.left}px`,
  width: `${scrollbarState.value.width}px`,
  height: '8px',
}))
const horizontalThumbStyle = computed(() => {
  const { width, scrollWidth, scrollLeft } = scrollbarState.value
  if (!width || !scrollWidth) return {}
  const thumbWidth = Math.max(24, Math.round((width * width) / scrollWidth))
  const maxScroll = Math.max(1, scrollWidth - width)
  const maxOffset = Math.max(0, width - thumbWidth)
  return {
    width: `${thumbWidth}px`,
    transform: `translateX(${Math.round((scrollLeft / maxScroll) * maxOffset)}px)`,
  }
})

/**
 * overlay 滚动条拖拽：thumb 是 pointer-events:auto 的真实元素，
 * pointerdown 后挂窗口级 pointermove/up（指针移出 thumb 也继续拖），
 * 把位移按「1px thumb ≈ (scrollHeight-clientHeight)/(trackHeight-thumbHeight) px 内容」
 * 换算成 body.scrollTop / scrollLeft；pointerup / unmount 时清理监听。
 */
const dragging = ref<'vertical' | 'horizontal' | null>(null)
const getScrollableBody = () => getScrollHost()
const beginThumbDrag = (
  axis: 'vertical' | 'horizontal',
  startPos: number,
) => {
  const body = getScrollableBody()
  if (!body) return
  dragging.value = axis
  const startScroll = axis === 'vertical' ? body.scrollTop : body.scrollLeft
  const onMove = (event: PointerEvent) => {
    const el = getScrollableBody()
    if (!el) return
    if (axis === 'vertical') {
      const { height, scrollHeight } = scrollbarState.value
      const thumbHeight = Math.max(24, Math.round((height * height) / scrollHeight))
      const maxOffset = Math.max(1, height - thumbHeight)
      const ratio = Math.max(1, scrollHeight - height) / maxOffset
      el.scrollTop = startScroll + (event.clientY - startPos) * ratio
    } else {
      const { width, scrollWidth } = scrollbarState.value
      const thumbWidth = Math.max(24, Math.round((width * width) / scrollWidth))
      const maxOffset = Math.max(1, width - thumbWidth)
      const ratio = Math.max(1, scrollWidth - width) / maxOffset
      el.scrollLeft = startScroll + (event.clientX - startPos) * ratio
    }
  }
  const onUp = () => {
    dragging.value = null
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}
const onVerticalThumbPointerDown = (event: PointerEvent) => {
  beginThumbDrag('vertical', event.clientY)
}
const onHorizontalThumbPointerDown = (event: PointerEvent) => {
  beginThumbDrag('horizontal', event.clientX)
}

const rootStyle = computed(() => ({
  [heightType.value]: tabHeight.value,
  '--es-plus-table-border': tableBorderColor.value,
  '--es-plus-table-body-min-height': tableBodyMinHeight.value,
}))

// ─── 分页布局配置 ───────────────────────────────────
const paginationLayoutConfig = computed(() => {
  const cfg = $esPlusTable?.paginationLayout
  if (!cfg) return null
  return typeof cfg === 'function' ? cfg() : cfg
})
const paginationPageSizes = computed(() =>
  paginationLayoutConfig.value?.pageSizes || paginationConfig.value.pageSizes || [10, 20, 50, 100]
)
const paginationIsSmall = computed(() => paginationLayoutConfig.value?.isSmall ?? paginationConfig.value.isSmall)
// 分页布局（Element 语法）：a-pagination **没有** `layout` prop，无法定制排布；
// 但 `sizes` / `jumper` 两个 token 有等价开关，必须兑现 —— 否则
// `:pagination="{ layout: 'total, prev, pager, next' }"` 在 vue3/vue2 隐藏了
// 每页条数选择器与跳页框，在 antdv 却原样显示，同一份契约三端三种样子。
const paginationLayout = computed<string | undefined>(
  () => paginationLayoutConfig.value?.layout || paginationConfig.value.layout || undefined
)
const paginationShowSizeChanger = computed(() =>
  paginationLayout.value ? paginationLayout.value.includes('sizes') : true,
)
const paginationShowQuickJumper = computed(() =>
  paginationLayout.value ? paginationLayout.value.includes('jumper') : true,
)

// ─── 表格选择 ───────────────────────────────────────
const {
  rowSelection,
  multipleSelection,
  handleSelectionChange,
  initSelection,
  clearAllSelection,
  clearSelection,
  toggleRowSelection,
  setCurrentPage,
  removeSelection,
  pruneSelection,
} = useTableSelection(() => tableOptions.value.rowkey, tableOptions.value.cachePageSelection)

// ─── 过滤列 ─────────────────────────────────────────
// 列上是否已有**用户显式**的单元格渲染（它们优先于声明式 dataOptions）。
const hasCustomCell = (col: TableColumn): boolean =>
  typeof col.render === 'function' ||
  typeof col.formatter === 'function' ||
  !!(col.scopedSlots as any)?.customRender

/**
 * 声明式 `dataOptions` → 单元格 render（含分组子列递归）。
 *
 * 与 vue3 / vue2 同规：解析（取值 / 空值兜底 / 码值匹配）全在 core 的
 * `resolveTableCellDisplay`，本端只负责包成 `a-tag`。
 *
 * a-tag 用**状态色**（processing/success/warning/error/default）而不是预设色
 * （blue/green/…）：预设色是深底白字的实心标签，与 Element 两端的浅底标签并排时
 * 视觉重量完全不同；状态色才是 antd 里「状态」的标准表达。
 */
const ADV_TAG_STATUS: Record<string, string> = {
  primary: 'processing',
  success: 'success',
  warning: 'warning',
  danger: 'error',
  info: 'default',
}

const withDataOptions = (col: TableColumn): TableColumn => {
  if (Array.isArray(col.groups) && col.groups.length) {
    // 分组表头：子列各自消费自己的 dataOptions（浅拷贝共享 groups 数组，必须重建）
    return { ...col, groups: col.groups.map(withDataOptions) }
  }
  if (!Array.isArray(col.dataOptions) || !col.dataOptions.length || hasCustomCell(col)) return col
  return {
    ...col,
    render: (hb: any, { row }: { row: Record<string, unknown> }) => {
      const { text, tagType } = resolveTableCellDisplay(col, row)
      if (!tagType) return text
      return hb(ATag, { color: ADV_TAG_STATUS[tagType] || 'default' }, () => text)
    },
  }
}

const filteredColumns = computed(() => {
  // 列级 permissionValue 与 hidCol 同层过滤：无权限的列直接不渲染（声明了门但宿主没配 permission() 时按 fail-closed 拒绝）。
  // 拷贝一层：`withDataOptions` 会写 render，绝不能落到父组件传入的列对象上。
  return columnRowList.value
    .filter((item) => !item.hidCol && checkPermission(item.permissionValue))
    .map((item) => withDataOptions(withAutoFilters({ ...item } as TableColumn)))
})

// M-4: vxe 引擎专用列（注入 operate 列的 btns→render；普通列注入 emptyPlaceholder formatter，对齐 a-table 路径行为）
const vxeFilteredColumns = computed(() => {
  return filteredColumns.value.map((item) => {
    const col = { ...item }
    if (isOperationColumn(col) && col.btns && !col.render) {
      col.render = (_h: any, { row }: { row: Record<string, unknown> }) =>
        h('div', { style: 'display:flex;gap:4px;flex-wrap:wrap;justify-content:center' }, [
          (col.btns?.filter((btn: any) => {
            if (!checkPermission(btn.permissionValue)) return false
            // P1-2d：hidden（布尔/函数）与 visibleWhen（JSONLogic，真值可见）统一走 core 单一实现。
            return isRowButtonVisible(btn, row)
          }) || [])
            .map((btn: any) =>
              h(AButton, {
                // 与 a-table 路径同一形态：文本按钮（link）+ 语义色 inline style。
                // 行内按钮点击不是「行点击」（customRow.onClick 也会收到这次点击）。
                type: 'link',
                style: operateBtnStyle(btn.type),
                size: 'small',
                // 行内按钮点击不是「行点击」：ADV 的 customRow.onClick 也会收到这次点击，
                // 宿主在 @row-click 里开另一个弹窗会把本次动作顶掉（与 vue3/vue2 同因）。
                onClick: (e: Event) => {
                  e.stopPropagation()
                  btn.clickEvent?.(row)
                },
              }, () => btn.name)
            ),
        ])
    } else if (!col.render && !(col.scopedSlots as any)?.customRender && !col.formatter) {
      // 注入 emptyPlaceholder 兜底，对齐 a-table 路径的 customRender 占位符行为
      const ph = (col.emptyPlaceholder as string) || '-'
      const field = (col.prop || col.key) as string
      col.formatter = (row: Record<string, unknown>) => {
        const value = row[field]
        if (value == null || value === '') return ph
        return String(value)
      }
    } else if (col.formatter) {
      // 有用户自定义 formatter 时也追加 emptyPlaceholder 兜底
      const ph = (col.emptyPlaceholder as string) || '-'
      const orig = col.formatter as (row: Record<string, unknown>) => string
      col.formatter = (row: Record<string, unknown>) => {
        const result = orig(row)
        if (result == null || result === '') return ph
        return String(result)
      }
    }
    return col
  })
})

// ─── 选择列（type:'selection' 等价 options.multiSelect，对齐 vue3 约定）──
// ADV 通过 rowSelection 自动渲染复选框列，故选择列不进 adaptedColumns；
// 此处仅检测其存在，并把 width/align/fixed 合并进 rowSelection。
const selectionCol = computed(() => filteredColumns.value.find((c) => c.type === 'selection'))
const hasSelection = computed(() => tableOptions.value.multiSelect || !!selectionCol.value)
const resolvedRowSelection = computed(() => {
  const rs = rowSelection.value
  const col = selectionCol.value
  const merged: Record<string, unknown> = { ...rs }
  // 转出公共 selection-change（rowSelection.onChange 是 a-table 的入口，组件里再 emit 一次）
  const innerOnChange = rs.onChange as ((keys: (string | number)[], rows: Record<string, unknown>[]) => void) | undefined
  merged.onChange = (keys: (string | number)[], rows: Record<string, unknown>[]) => {
    innerOnChange?.(keys, rows)
    emit('selection-change', rows)
    emit('update:selection', selectionKeysOf(rows))
  }
  if (!col) return merged
  if (col.width) merged.columnWidth = col.width
  if (col.align) merged.columnAlign = col.align
  if (col.fixed === true) merged.fixed = 'left'
  else if (col.fixed) merged.fixed = col.fixed
  return merged
})

// ─── 适配列 ─────────────────────────────────────────
const adaptedColumns = computed(() => {
  const cols: Record<string, unknown>[] = []
  const visible = filteredColumns.value

  // AN-09：前置列判据走 core 单源（选择 → 序号 → 展开）。ADV 的差异在**消费者**：
  // 选择列由 rowSelection 渲染、展开列由 expandedRowRender 整行渲染，二者都不是数据列，
  // 因此这里只把序号列注入列集合。
  //
  // 判据必须喂**原始列**（`columnRowList`），不能喂 `filteredColumns`：core 的契约是
  // 「columns 原始列（未做权限/隐藏过滤）」。喂过滤后的列会让被 `hidCol` / 列级权限筛掉的
  // `type:'index'` 列不再「算作已声明」，于是又合成一条默认序号列 —— 用户的隐藏/拒绝被
  // 合成列直接推翻（权限列甚至会因此可见）。vue3/vue2 传的都是原始列，三端同规。
  for (const spec of synthesizeLeadingColumns(tableOptions.value, columnRowList.value)) {
    if (spec.type === 'index') cols.push(createSnAdvColumn())
  }

  const t = typeof esPlus.t === 'function' ? (esPlus.t as (k: string) => string) : undefined
  for (const [colIndex, col] of visible.entries()) {
    // 选择列：ADV 通过 rowSelection 渲染，此处跳过（对齐 vue3 type:'selection' 约定）
    if (col.type === 'selection') continue

    // 序号列：type:'index' 等价 options.snIndex
    if (col.type === 'index') {
      cols.push(createSnAdvColumn(col))
      continue
    }

    // 展开列：ADV 通过 expandedRowRender 整行渲染展开内容，不作为数据列。
    // 若混入数据列，其 scopedSlots.customRender 会让 bodyCell 在每行的窄单元格内
    // 内联渲染展开内容（如宽 50 的列 → 中文逐字竖排换行）。对齐 vxe/vue3 type:'expand'。
    if (col.type === 'expand') continue

    // 操作列：添加 buttons
    if (isOperationColumn(col) && col.btns) {
      const filteredBtns = col.btns.filter((btn) => checkPermission(btn.permissionValue))
      const operateTitle = (col.labelKey && t ? t(col.labelKey) : undefined) || col.label || resolveBuiltinText('operation')
      cols.push({
        dataIndex: 'operate',
        key: 'operate',
        title: operateTitle,
        width: col.width || (filteredBtns.length * 70 + 20),
        align: 'center',
        fixed: col.fixed === true ? 'right' : col.fixed || undefined,
        _esCol: { ...col, btns: filteredBtns },
      } as any)
      continue
    }

    // 普通列（adaptColumn 处理 labelKey/sortable/groups）
    // 传入位置路径作为 key 兜底：既无 key 又无 prop 的列需要确定性身份
    const advCol = adaptColumn(col, t, `col_${colIndex}`)
    const placeholder = (col.emptyPlaceholder as string) || '-'

    // 格式化函数：有 formatter 时使用 formatter；否则兜底显示文本（对齐 vue3 emptyPlaceholder）
    if (col.formatter) {
      advCol.customRender = ({ text, record }: { text: unknown; record: Record<string, unknown> }) => {
        return col.formatter?.(record) ?? (text == null || text === '' ? placeholder : String(text))
      }
    // 有 render（含 dataOptions 注入的）时不再兜底 customRender：
    // bodyCell 的 render 分支优先，customRender 永远轮不到，注入只会误导排错。
    } else if ((col.prop || col.key) && !advCol.customRender && !col.render) {
      advCol.customRender = ({ text }: { text: unknown }) => {
        if (text == null || text === '') return placeholder
        return String(text)
      }
    }

    cols.push(advCol)
  }

  // AN-10：`tableOptions.defaultSort` → 目标列的 `defaultSortOrder`。
  // a-table 没有整表 default-sort prop（此前该键在 ADV 上**完全没人读**，静默失效），
  // 默认排序状态只能落在列上。门槛与 el-table 一致：只有可排序列才认 —— antd 在无
  // `sorter` 时同样静默忽略 `defaultSortOrder`，这里不硬塞 `sorter`（那会让不可排序
  // 的列凭空可点，反而与 vue3/vue2 不一致）。
  const ds = tableOptions.value.defaultSort
  if (ds && ds.prop) {
    const target = cols.find((c) => columnBoundPath(c) === ds.prop)
    if (target && target.sorter) {
      target.defaultSortOrder = ds.order === 'descending' ? 'descend' : 'ascend'
    }
  }

  // 宽度自适应：如果没有弹性列，将最后一列的 width → minWidth
  const allFixedWidth = cols.length > 0 && cols.every((c) => c.width && !c.minWidth)
  if (allFixedWidth) {
    let flexIdx = cols.length - 1
    for (let i = cols.length - 1; i >= 0; i--) {
      if (!cols[i].fixed && cols[i].dataIndex !== 'operate') { flexIdx = i; break }
    }
    if (flexIdx >= 0) {
      const c = cols[flexIdx]
      c.minWidth = c.width
      delete c.width
    }
  }

  // a-table 的列**只有 width、没有 minWidth**（ant-design-vue 4.x 的 column 类型里
  // minWidth 不是受支持的列属性）。两种场景必须把宽度落成 width：
  //   · 固定列：scroll.x='max-content'（表格宽度=列宽和）；
  //   · 列宽和 > 容器（isColumnOverflow）：scroll.x=列宽和，否则列被按比例压缩。
  // 不落 width 的 minWidth 在这些横向滚动模式里没有宽度可依，会被内容压到几十 px：
  // 表头竖排单字、内容只剩「-」（2026-12-10 全站审计：/es-table#fixed 的
  // 「性别/爱好/特长」minWidth:200 实测 37px；2026-12-11 无固定列的溢出表同样被挤扁）。
  // 非滚动表保持 minWidth 语义不动 —— 那里 a-table 按容器宽 100% 排布，没有 minWidth 实现。
  if (hasFixedColumn.value || isColumnOverflow.value) {
    applyFixedColumnWidths(cols, isColumnOverflow.value)
  }

  // 合并单元格：a-table **没有** span-method prop，跨端通道是**列级 customCell**
  // （`(record, rowIndex) => ({ rowSpan, colSpan })`，0 = 该格被合并掉）。
  //
  // D4：**函数式 `spanMethod` 优先**（它是 Tier-3 逃生舱，el-table/vue2 都直接支持）。
  // 此前 antdv 只实现了声明式 mergeConfig，函数式被**静默忽略** —— 同一份配置在
  // vue3/vue2 上合并、在 antdv 上不合并，且没有任何告警。
  const explicitSpanMethod = (tableOptions.value as Record<string, unknown>).spanMethod as
    | ((params: { row: unknown; column: unknown; rowIndex: number; columnIndex: number }) => unknown)
    | undefined
  if (typeof explicitSpanMethod === 'function') {
    const rowsForSpan = displayDataSource.value as Record<string, unknown>[]
    cols.forEach((c, columnIndex) => {
      const anyCol = c as Record<string, unknown>
      const prev = anyCol.customCell as
        | ((record: Record<string, unknown>, rowIndex: number) => Record<string, unknown>)
        | undefined
      anyCol.customCell = (record: Record<string, unknown>, rowIndex: number) => {
        // 宿主写的是 el-table 的签名（column 是列对象，含 prop/label），这里把 a-table
        // 的列形状补成同一副样子，使同一份 spanMethod 在三端都能读懂 column.prop。
        const span = normalizeSpanResult(
          explicitSpanMethod({
            row: record ?? rowsForSpan[rowIndex],
            column: { ...anyCol, prop: anyCol.prop ?? anyCol.dataIndex, label: anyCol.label ?? anyCol.title },
            rowIndex,
            columnIndex,
          }),
        )
        return {
          ...(typeof prev === 'function' ? prev(record, rowIndex) : {}),
          rowSpan: span.rowSpan,
          colSpan: span.colSpan,
        }
      }
    })
  }

  // 声明式合并（AI-23）：用 core 的 buildColumnSpans 预计算每列 span，避免逐格重算。
  // 与显式 spanMethod 并存时**显式优先**（与 vue3 同规），并告警说明 mergeConfig 被忽略。
  // 注意：es-plus 的 `TableColumn` **不声明** customCell（adaptColumn 也不转发它），故此刻
  // 该列不可能已带 customCell —— `typeof` 守卫是**防御性**的（防未来 adaptColumn 转发后
  // 被静默覆盖），不是今天可达的逃生舱。
  const mergeCfg = resolveMergeConfig(tableOptions.value)
  if (mergeCfg && typeof explicitSpanMethod === 'function') {
    console.warn(
      '[es-plus] 同时设置了 tableOptions.spanMethod 与 mergeConfig —— 显式 spanMethod 生效，mergeConfig 被忽略。',
    )
  } else if (mergeCfg) {
    const rows = displayDataSource.value as Record<string, unknown>[]
    for (const c of cols) {
      const prop = columnBoundPath(c)
      if (!prop || !mergeCfg.rowsBy.includes(prop)) continue
      if (typeof c.customCell === 'function') continue
      const spans = buildColumnSpans(rows.map((r) => (r == null ? undefined : readColumnValue(r, prop))))
      c.customCell = (_record: unknown, rowIndex: number) => ({
        rowSpan: spans[rowIndex] === undefined ? 1 : spans[rowIndex],
        colSpan: 1,
      })
    }
  }

  // ── cell-click 三端对齐 ──────────────────────────────────────────
  // a-table 没有 cell-click 事件，跨端通道是列级 `customCell` 的 onClick。
  // 与 mergeConfig 生成的 customCell 合并（保留 rowSpan/colSpan），并把 a-table 的
  // `{ dataIndex, title }` 补成 es-plus 的 `{ prop, label }` 形状，让同一份
  // `handleCellClick(row, column, cell, event)` 在 el-table / vxe / antdv 三端通用。
  const onCellClick = (instance.attrs as Record<string, unknown>)?.onCellClick as
    | ((record: Record<string, unknown>, column: Record<string, unknown>, event: Event) => void)
    | undefined
  if (typeof onCellClick === 'function') {
    for (const c of cols) {
      const anyCol = c as Record<string, unknown>
      const prev = anyCol.customCell as
        | ((record: Record<string, unknown>, rowIndex: number) => Record<string, unknown>)
        | undefined
      const shimmedCol = { ...anyCol, prop: anyCol.dataIndex, label: anyCol.title }
      anyCol.customCell = (record: Record<string, unknown>, rowIndex: number) => ({
        ...(typeof prev === 'function' ? prev(record, rowIndex) : {}),
        onClick: (event: Event) => {
          // 在按钮/链接/输入控件上的点击交给它们自己的 handler，不算 cell-click
          if (isInteractiveEventTarget(event?.target)) return
          onCellClick(record, shimmedCol, event)
        },
      })
    }
  }

  return cols
})

// ─── 服务端排序（`tableOptions.sortParam`）───────────
// 求值全在 core 的 table-sort 模块：这里只留一份状态 + 一个漏斗合并点。
// 初值来自 defaultSort —— a-table 侧它同时经上面 computedColumns 落成列上的
// defaultSortOrder，故首屏指示器与首次请求参数来自同一个声明。
// 注意：ADV 的 `sortable` 本来就映射成 `sorter: true`（a-table 从不本地排序），
// 所以这里不需要像 el-table 那样把 sortable 改成 custom。
const serverSort = computed(() => resolveSortParam(tableOptions.value))
const sortState = ref<TableSortState | null>(seedSortState(tableOptions.value?.defaultSort))

// ─── 表格 attrs 透传 ────────────────────────────────
// 跨端公共键的单源在 @es-plus/core（BASE_TABLE_INTERNAL_KEYS）；
// 守卫 check:table-internal-keys 断言「三端都剥掉全部基础键」+「三端共同新增的键
// 必须回填单源」。
const TABLE_INTERNAL_KEYS = new Set<string>([
  ...BASE_TABLE_INTERNAL_KEYS,
  // a-table 端专有：这些键由模板显式映射（:bordered / :size / :showHeader / :locale /
  // highlightCurrentRow / headerCellStyle / 类名 stripe），若再作为 attr 落到根节点
  // 就是一枚没人读的死属性。
  'border',
  'stripe',
  'size',
  'showHeader',
  'emptyText',
  'headerCellStyle',
  'highlightCurrentRow',
])

const fallthroughAttrs = useAttrs()
const tableBindAttrs = computed(() => {
  const result: Record<string, unknown> = {}
  if (tableOptions.value.rowkey) result.rowKey = tableOptions.value.rowkey
  for (const [k, v] of Object.entries(fallthroughAttrs)) {
    // AN-11⑥：`onRowClick` 由 `resolvedCustomRow` 翻译成 a-table 的行点击回调，
    // 不能再原样落到 a-table 上（a-table 没有 row-click 事件，会变成一枚挂在根节点、
    // 名字为 rowclick 的惰性 DOM 监听）。
    if (k === 'onRowClick') continue
    // AN-11⑥ 同理：`onCellClick` 由 computedColumns 翻译成列级 customCell.onClick，
    // 原样落到 a-table 只会变成根节点上名为 cellclick 的死监听。
    if (k === 'onCellClick') continue
    if (!TABLE_INTERNAL_KEYS.has(k)) result[k] = v
  }
  return result
})

// ─── 行样式/类名（对齐 vue3 签名 {row, rowIndex}）──────
const currentRowKey = ref<unknown>(null)

const resolvedRowClassName = computed(() => {
  const rc = tableOptions.value.rowClassName
  const highlighted = tableOptions.value.highlightCurrentRow
  const rk = rowKeyValue.value
  return (record: Record<string, unknown>, index: number): string => {
    const classes: string[] = []
    if (typeof rc === 'function') {
      const c = rc({ row: record, rowIndex: index })
      if (c) classes.push(c)
    } else if (typeof rc === 'string') {
      classes.push(rc)
    }
    // 高亮当前行（对齐 vue3 highlightCurrentRow）
    if (highlighted && currentRowKey.value !== null) {
      const key = (record as any)?.[rk] ?? index
      if (key === currentRowKey.value) classes.push('ant-table-row-highlighted')
    }
    return classes.join(' ')
  }
})

/**
 * 行属性（对齐 vue3 的 rowStyle/highlightCurrentRow）+ **行点击**（AN-11⑥）。
 *
 * a-table 没有 `row-click` 事件：行事件只能经 `customRow` 返回的 `onClick` 挂。
 * 此前 `<es-table @row-click>` 在 ADV 端把 `onRowClick` 当普通 attr 绑到 a-table 上，
 * 变成一枚永不触发的 DOM 监听 —— 与 vue3/vue2（原生事件透传）结构性不一致。
 * 这里读 `fallthroughAttrs.onRowClick`（与 vue3 同口径：row-click 都是**透传**而非
 * 声明事件，`useAttrs()` 响应式，父级换监听器无需重挂），并与高亮共用同一个 onClick。
 */
const resolvedCustomRow = computed((): any => {
  const rowStyle = tableOptions.value.rowStyle
  const highlighted = tableOptions.value.highlightCurrentRow
  const rk = rowKeyValue.value
  const onRowClick = fallthroughAttrs.onRowClick as
    | ((record: Record<string, unknown>, index: number, event: Event) => void)
    | undefined
  if (!rowStyle && !highlighted && !onRowClick) return undefined
  return (record: Record<string, unknown>, index: number) => {
    const s: Record<string, unknown> = {}
    if (typeof rowStyle === 'function') Object.assign(s, rowStyle({ row: record, rowIndex: index }))
    else if (rowStyle) Object.assign(s, rowStyle)
    const onClick = (event: Event) => {
      // 行内交互控件上的点击不是「行点击」（三端同一判据，见 core dom-interactive）
      if (isInteractiveEventTarget(event?.target)) return
      if (highlighted) currentRowKey.value = (record as any)?.[rk] ?? index
      onRowClick?.(record, index, event)
    }
    return { style: Object.keys(s).length ? s : undefined, onClick: (highlighted || onRowClick) ? onClick : undefined }
  }
})

// 表头样式（对齐 vue3 headerCellStyle → ADV customHeaderRow）
const resolvedCustomHeaderRow = computed((): any => {
  const hs = tableOptions.value.headerCellStyle
  if (!hs) return undefined
  return () => ({ style: hs })
})

// ─── 高度自适应 ─────────────────────────────────────
// heightType / tabHeight 以 computed 传入，运行期修改 options 时能即时生效（此前是原始值快照）。
const resizeTabHeight = computed(() =>
  tableOptions.value.tabHeight ?? (heightType.value === 'height' ? tableOptions.value.height : undefined)
)
const { tableHeight, resizeObservers } = useTableResize(
  tableContainerRef, headBarRef, tbBtnRef, paginationRef,
  {
    heightType,
    tabHeight: resizeTabHeight,
  }
)

// ─── vxe sort 事件（格式已对齐 el-table/vue3 约定）──
// vxe 的 sort-change 与 a-table 的 change 语义一致（field/order），汇到同一处理器：
// 服务端排序时同样要「写状态 + 保留当前页重取」，否则 vxe 分支点表头不动数据。
function handleVxeSortChange(sortInfo: { column: Record<string, unknown>; prop: string; order: string | null }) {
  handleAdvTableChange(undefined, undefined, sortInfo)
}

const selectionKeysOf = (rows: Record<string, unknown>[]) => {
  const rk = tableOptions.value.rowkey
  return rk ? rows.map((r) => (r ? r[rk] : undefined)) : [...rows]
}

/**
 * vxe 引擎的选择变化。
 *
 * 背景（2026-12-14 更新）：vue3 的 EsTable 现已把 `selection-change` 声明进 emits
 * （先更新内部选区再显式 emit），但两条分支的**原因仍然成立**：
 * 宿主监听器留在 `$attrs` 里，经 `vxePassthroughAttrs` 直达引擎；ADV 为了把 a-table
 * 的 `rowSelection.onChange` 转成同名事件，**声明**了该事件 —— 而 Vue 3 对已声明事件
 * 的监听器不放进 `$attrs`（`isEmitListener` 过滤），于是 `v-bind="$attrs"` 不会把它
 * 带到 vxe-engine，引擎 emit 出来只有下面这个内部处理器收得到，宿主静默收不到。
 * 因此 vxe 分支必须和 a-table 分支一样显式转出一次。
 */
function handleVxeSelectionChange(rows: Record<string, unknown>[]) {
  handleSelectionChange(rows, paginationConfig.value.current || 1)
  emit('selection-change', rows)
  emit('update:selection', selectionKeysOf(rows))
}

// ─── ADV Table 统一 change 事件 ─────────────────────
/**
 * a-table 的 `filters` 载荷以**列 key** 为键（本包在 adaptColumn 里定成
 * `col.key || col.prop || 位置兜底`），值是选中项 value 的数组；取消全部勾选时
 * 该键仍在，值为 null/undefined。这里把 key 映射回 prop 后逐列转出，与 el-table /
 * vxe 的 `{ prop, values }` 同形（values 统一成数组，空即「无筛选」）。
 */
function emitColumnFilterChange(filters: Record<string, unknown> | undefined | null) {
  if (!filters || typeof filters !== 'object') return
  const findByKey = (
    cols: Record<string, unknown>[],
    key: string,
  ): Record<string, unknown> | undefined => {
    for (const c of cols) {
      if (c.key === key) return c
      const children = c.children as Record<string, unknown>[] | undefined
      if (Array.isArray(children)) {
        const hit = findByKey(children, key)
        if (hit) return hit
      }
    }
    return undefined
  }
  for (const [advKey, rawValues] of Object.entries(filters)) {
    const advCol = findByKey(adaptedColumns.value, advKey)
    // 筛不到列时无法还原契约字段名，宁可不发也不发空 prop
    if (!advCol) continue
    const esCol = advCol._esCol as TableColumn | undefined
    const prop = esCol?.prop || esCol?.key || advKey
    emit('filter-change', {
      prop: String(prop),
      values: Array.isArray(rawValues) ? rawValues : [],
    })
  }
}

function handleAdvTableChange(
  _pag: any,
  filters: any,
  sorter: any
) {
  // W3-2：列筛选事件（渲染/本地过滤由列上的 filters + onFilter 完成，这里只做转出）
  emitColumnFilterChange(filters)
  // 对齐 vue3 changeTableSort：emit { column, prop, order }，含排序清除（order: null）。
  // 清除时 a-table 的 sorter 走「legacy」形态：column 变成 undefined、只留 field，
  // 所以判据用 field，而不是 column —— 否则第三击清除永远不发事件，外部数据停留在旧排序。
  //
  // 服务端排序（sortParam）声明后：写入状态并按新排序重取，且**保留当前页**
  // （排序是同一批数据的另一种顺序，不该把用户踢回第 1 页）。只有状态真的变了才重取：
  // 引擎在挂载时会为 defaultSort 回抛一次 change，那次与初值等价，不能变成第二次请求。
  if (sorter && (sorter as any).field) {
    const s = sorter as { column: Record<string, unknown>; order: string | null; field: string }
    const order = s.order === 'ascend' ? 'ascending' : s.order === 'descend' ? 'descending' : null
    const next = toTableSortState({ column: s.column, prop: s.field, order })
    if (serverSort.value && next) {
      const changed = !sameSortState(sortState.value, next)
      sortState.value = next
      if (changed) {
        httpRequestInstance(undefined, { keepPage: true }).catch(() => {})
      }
    }
    emit('change-table-sort', { column: s.column, prop: s.field, order })
  }
}

// ─── 分页事件 ───────────────────────────────────────
function handleAdvPageChange(page: number) {
  paginationConfig.value.current = page
  setCurrentPage(page)
  if (isRequestConf.value) {
    changePageIndexRequest()
  } else {
    emitPaginationUpdate()
    emit('pagination-current-change', { ...paginationConfig.value })
  }
}

function handleAdvSizeChange(current: number, size: number) {
  paginationConfig.value.pageSize = size
  paginationConfig.value.current = 1
  setCurrentPage(1)
  if (isRequestConf.value) {
    changePageSizeRequest()
  } else {
    emitPaginationUpdate()
    emit('size-change', { ...paginationConfig.value }, size)
  }
}

// ─── 操作列按钮 ─────────────────────────────────────
/**
 * 操作列按钮在三端统一渲染为**文本按钮**（可点击的文字，而不是实心按钮）。
 *
 * vue3 用 ElButton `text: true`、vue2 用 `type: 'text'`；AntDV 4.2 的 Button **没有**
 * `text` 属性（4.6 才有），所以这里用 `type="link"`（同样无底/无边框）再注入语义色。
 * 2026-12-09 线上反馈：antd 站操作列是一排实心按钮，与另两端不一致 —— 根因就是这里
 * 只绑了 `:type`（primary/danger → 实心），漏了文本形态。
 *
 * 颜色沿用 Ant 色板（与 vue2 按 EP 色板注入内联 color 同规）：内联 color 同时压过
 * link 的默认蓝和 hover 色，保证同一份 schema 在三端语义色一致。
 */
const OPERATION_BTN_TYPE_COLOR: Record<string, string> = {
  primary: '#1677ff',
  success: '#52c41a',
  warning: '#faad14',
  danger: '#ff4d4f',
  info: '#8c8c8c',
}
function operateBtnStyle(type?: string): Record<string, string> {
  return {
    color: OPERATION_BTN_TYPE_COLOR[type || 'primary'] ?? OPERATION_BTN_TYPE_COLOR.primary,
    marginRight: '4px',
  }
}

const isOperateColumn = (column: any) => column?.dataIndex === 'operate' || column?.key === 'operate'
const getColumnEsCol = (column: any) => column?._esCol || {}
const getColumnRender = (column: any) => getColumnEsCol(column)?.render
const getColumnDataIndex = (column: any) => getColumnEsCol(column)?.prop || column?.dataIndex
const getColumnScopedSlot = (column: any) => getColumnEsCol(column)?.scopedSlots?.customRender
const getColumnScopedSlotName = (column: any): string | undefined => getColumnScopedSlot(column)

/**
 * 列的绑定路径（点号标量）：原始 prop 优先；a-table 的 dataIndex 可能是数组路径
 * （嵌套字段），join 回点号后与 defaultSort / mergeConfig 里的 prop 可比。
 */
function columnBoundPath(column: any): string | undefined {
  const esProp = column?._esCol?.prop
  if (typeof esProp === 'string' && esProp) return esProp
  const di = column?.dataIndex
  if (Array.isArray(di)) return di.join('.')
  return typeof di === 'string' ? di : undefined
}

/** 按点号路径读行值（与 el-table / vxe 的嵌套字段取值语义一致）。 */
function readColumnValue(row: Record<string, unknown>, path: string): unknown {
  if (path.indexOf('.') < 0) return row[path]
  return path.split('.').reduce<any>((acc, key) => (acc == null ? undefined : acc[key]), row)
}

function getOperateBtns(column: any, row: Record<string, unknown>): any[] {
  const esCol = (column as any)?._esCol || {}
  const sourceBtns = esCol.btns
    ? esCol.btns
    : filteredColumns.value.find((c) => isOperationColumn(c))?.btns || []

  return sourceBtns.filter((b: any) => {
    if (!checkPermission(b.permissionValue)) return false
    // P1-2d：hidden（布尔/函数）与 visibleWhen（JSONLogic，真值可见）统一走 core 单一实现。
    return isRowButtonVisible(b, row)
  })
}

// ─── 配置化请求 ─────────────────────────────────────
const configTableField = computed(() => {
  if (
    tableOptions.value.configTableOut &&
    isObject(tableOptions.value.configTableOut) &&
    Object.keys(tableOptions.value.configTableOut).length &&
    checkConfigTableOut(tableOptions.value.configTableOut)
  ) {
    return tableOptions.value.configTableOut
  }
  // 全局字段映射：字面量形态叠加在默认映射之上，函数形态按默认映射求值。
  // 此前只认函数，字面量被静默忽略（配了等于没配）。
  const fieldOutput = resolveFieldOutputProvider(
    $esPlusTable?.configQueryFieldOutput as FieldOutputProvider | undefined
  )
  if (fieldOutput) {
    const configFields = fieldOutput({
      total: 'records', pageSize: 'pageSize', current: 'pageNo', tableData: 'rows',
    })
    if (checkConfigTableOut(configFields)) return configFields
  }
  return { total: 'records', pageSize: 'pageSize', current: 'pageNo', tableData: 'rows' }
})

// D8：判据收敛到 core（`checkConfigTableOut`）。本地那份不要求键齐全，
// 漏 `tableData` 的部分映射会被当成完整映射原样采用 → 表格静默空表。


/**
 * 把响应按 `configTableOut` 映射落进本组件的 ref（D8 第二批）。
 *
 * 取值逻辑在 core 的 `mapConfigTableOut`（纯函数、三端共用）。
 * antdv 这里**不点亮分页器**：它的 `showPagination` 是只读 computed
 * （由 `pagination.total` / `isRequestConf` 推导），不可赋值 —— 这正是「落地层」
 * 无法共用、必须留在各端的原因。
 */
function applyConfigOut(row: Record<string, unknown> | unknown[], keyList: string[]) {
  const mapped = mapConfigTableOut(row, configTableField.value, keyList)
  if (mapped.hasTableData) {
    tableData.value = mapped.tableData as Record<string, unknown>[]
    hasRequested.value = true
  }
  if (Object.keys(mapped.pagination).length) {
    Object.assign(paginationConfig.value as Record<string, unknown>, mapped.pagination)
  }
}

type QueryTableListCallbacks = {
  // isCurrent=false 表示本次请求已被更新的请求淘汰（序号过期）：调用方应静默丢弃结果，
  // 但仍需让回调把外层 Promise settle，避免调用方 await 永久挂起。
  success?: (res: Record<string, unknown>, isCurrent: boolean) => void
  fail?: (err: unknown, isCurrent: boolean) => void
}

const requestTableList = (params: Record<string, unknown>, options: QueryTableListCallbacks = {}) => {
  // D8 第三批：请求漏斗（排序合并 / 序号淘汰 / settle 归一 / 请求函数回落）在 core 的
  // `runQueryTableList`。这里只解包响应式值 —— core 不感知 Vue。
  const formData = Object.keys(isFormInstance.value).length
    ? (toRaw(unref((isFormInstance.value as any).props?.model)) as Record<string, unknown>)
    : null
  const apiParams = toRaw(unref((tableOptions.value?.apiParams || {}) as Record<string, any>))
  runQueryTableList({
    params,
    tableOptions: tableOptions.value as Record<string, unknown>,
    sortState: sortState.value,
    apiParams,
    formData,
    listEntry: (getListEntry.value as Record<string, unknown>) || null,
    injected: $esPlusTable as Record<string, any>,
    globalConfig: getGlobalConfig() as Record<string, unknown>,
    onBeforeRequest: (payload) => invokeListenToCallBack(tableOptions.value.listenToCallBack, 'beforeRequest', payload),
    onAfterResponse: (res) => invokeListenToCallBack(tableOptions.value.listenToCallBack, 'afterResponse', res),
    nextTicket: () => ++requestTicket.value,
    isCurrentTicket: (ticket) => ticket === requestTicket.value,
    setLoading: (v) => { loadingStatus.value = v },
    success: options.success,
    fail: options.fail,
  })
}

const httpRequestInstance = (model?: Record<string, unknown>, reqOptions?: { keepPage?: boolean }) => {
  // 是否保留当前页码：本次调用显式传入的 keepPage 优先，其次回退到表级
  // refetchKeepPage（默认 false，向后兼容）。查询/重置按钮显式传 keepPage:false，
  // 使「查询」始终回到第 1 页（搜索语义），不受 refetchKeepPage 影响。（对齐 vue3）
  const keepPage = resolveKeepPage(reqOptions?.keepPage, tableOptions.value?.refetchKeepPage)
  // vxe proxy mode：vxe 的 proxyConfig 接管请求层，ES-Plus 直接委托给 vxe 的内置查询触发器
  if (isVxeProxyMode.value) {
    // 'reload' 回到第 1 页（搜索语义），'query' 保留当前页
    ;(vxeEngineRef.value?.getTableRef?.() as any)?.commitProxy?.(keepPage ? 'query' : 'reload')
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    if (!keepPage) {
      paginationConfig.value.current = 1
    }
    requestTableList(
      { ...(model || {}), pageIndex: paginationConfig.value.current, pageSize: paginationConfig.value.pageSize },
      {
        success: (res, isCurrent) => {
          // 被更新的请求淘汰：静默丢弃结果并 settle，不写数据、不清错、不回滚页码。
          if (!isCurrent) {
            resolve(undefined)
            return
          }
          // 加载成功：清除上一轮自动加载的错误态（若有）（对齐 vue3）
          requestError.value = null
          applyConfigOut(res, ['total', 'tableData'])
          emitPaginationUpdate()
          // 分页边界回退：保留页模式下，若拉取后当前页已无数据且非首页
          //（如删除了本页最后一条），回退到最后一个有效页并再次拉取。（对齐 vue3）
          const { shouldRollback, maxPage } = computeBoundaryRollback({
            keepPage,
            rowCount: tableData.value?.length ?? 0,
            current: paginationConfig.value.current,
            total: paginationConfig.value.total,
            pageSize: paginationConfig.value.pageSize,
          })
          if (shouldRollback) {
            paginationConfig.value.current = maxPage
            // 递归调用会自增 requestTicket，自动接管“最新请求”身份：
            // 外层请求的 finally 因序号过期不会复位 loadingStatus，由递归请求负责收起。
            requestTableList(
              { ...(model || {}), pageIndex: maxPage, pageSize: paginationConfig.value.pageSize },
              {
                success: (res2, isCurrent2) => {
                  if (!isCurrent2) {
                    resolve(undefined)
                    return
                  }
                  applyConfigOut(res2, ['total', 'tableData'])
                  emitPaginationUpdate()
                  emit('pagination-current-change', { ...paginationConfig.value })
                  resolve(res2)
                },
                fail: (err, isCurrent2) => {
                  if (!isCurrent2) {
                    resolve(undefined)
                    return
                  }
                  surfaceRequestError(err)
                  reject(err)
                },
              }
            )
            return
          }
          resolve(res)
        },
        fail: (err, isCurrent) => {
          // 被淘汰请求的失败静默丢弃，但必须 settle，避免 refresh() 等待的 Promise 悬空。
          if (!isCurrent) {
            resolve(undefined)
            return
          }
          surfaceRequestError(err)
          reject(err)
        },
      }
    )
  })
}

function changePageIndexRequest() {
  requestTableList(
    { pageIndex: paginationConfig.value.current, pageSize: paginationConfig.value.pageSize },
    {
      success: (res, isCurrent) => {
        // 页码已被后续翻页更新时丢弃本次旧页响应，否则数据会回跳到旧页。
        if (!isCurrent) return
        applyConfigOut(res, ['total', 'tableData'])
        emitPaginationUpdate()
        emit('pagination-current-change', { ...paginationConfig.value })
      },
      // 翻页失败同样经统一暴露（对齐 F2）；被淘汰请求的失败不暴露。
      fail: (err, isCurrent) => {
        if (isCurrent) surfaceRequestError(err)
      },
    }
  )
}

function changePageSizeRequest() {
  requestTableList(
    { pageIndex: paginationConfig.value.current, pageSize: paginationConfig.value.pageSize },
    {
      success: (res, isCurrent) => {
        if (!isCurrent) return
        applyConfigOut(res, ['total', 'tableData'])
        emitPaginationUpdate()
      },
      fail: (err, isCurrent) => {
        if (isCurrent) surfaceRequestError(err)
      },
    }
  )
}

// ─── 生命周期 ───────────────────────────────────────
// 请求失败统一暴露（对齐 vue3）：所有失败路径——onMounted / visibleShow 两处「触发即忘」的
// 自动请求，以及 httpRequestInstance 内部 requestTableList 的 fail 回调——都经此暴露：
//   - requestError：暴露给命令式消费方与测试读取
//   - emit('request-error')：供上层 UI 呈现失败态
// 命令式调用者（EsForm 查询/重置、EsCrudPage.refresh、翻页）拿到 rejected Promise
// 后各自 `.catch(() => {})` 兜底，避免 unhandled rejection。
const requestError = ref<unknown>(null)
const surfaceRequestError = (err: unknown) => {
  requestError.value = err
  emit('request-error', err)
}
onMounted(() => {
  if (isRequestConf.value && tableOptions.value.isInitRun !== false && !isVxeProxyMode.value) {
    httpRequestInstance().catch(() => {})
  }
})

watch(visibleShow, async (val, oldVal) => {
  if (val && val !== oldVal) {
    if (tableOptions.value.actionUrl && !isVxeProxyMode.value) {
      // fail 回调已 surfaceRequestError，这里只需吞掉 rejection 防 unhandled
      await httpRequestInstance().catch(() => {})
    }
    // ADV a-table 无 doLayout，等价重排（对齐 vue3 tableRef.doLayout）
    resizeObservers?.()
    tableRef.value?.$forceUpdate?.()
    vxeEngineRef.value?.doLayout?.()  // vxe 引擎：重算列宽（对齐 vue3/vue2 路径）
  }
})

// P0-2：antdv a-table 无虚拟滚动，一次渲染上千行会明显卡顿（实测 5k 行首渲染约 12s）。
// 判的是**实际渲染的行数**（displayDataSource：本地分页已切片、请求模式取 tableData），
// 所以「5k 行但每页 20 条」不会误报；immediate 让「一挂载就是 5k 行」也能被抓到。
//
// 刻意**不**用 import.meta.env.DEV 门控：本包经 vite lib 构建发布，DEV 在 dist 里被静态替换成
// false —— 门控后的告警对使用者永远不会出现（已实测：dist 里 DEV 门控的告警串计数为 0）。
// 与本组件其它配置告警同规：无条件；每个表格实例只告一次（<script setup> 顶层 let 是实例级）。
const ANTDV_ROW_WARN_THRESHOLD = 1000
let antdvRowWarnFired = false
watch(
  () => (Array.isArray(displayDataSource.value) ? displayDataSource.value.length : 0),
  (rows) => {
    if (antdvRowWarnFired || isVxeEngine.value || rows <= ANTDV_ROW_WARN_THRESHOLD) return
    antdvRowWarnFired = true
    console.warn(
      `[es-plus/antdv] es-table 一次渲染了 ${rows} 行。a-table 没有虚拟滚动，` +
        `超过 ${ANTDV_ROW_WARN_THRESHOLD} 行会明显卡顿（实测 5k 行首渲染约 12s）。` +
        `请改用服务端分页 / localPagination，或 engine: 'vxe'（vxe-grid 内置虚拟滚动）。`
    )
  },
  { immediate: true }
)

watch(() => props.dataSource, (val) => {
  const rows = Array.isArray(val) ? (val as Record<string, unknown>[]) : []
  // D7：先剔除本页已不存在的行再回显（与 vue3/vue2 同规）。
  pruneSelection(rows, paginationConfig.value.current || 1)
  initSelection(val)
}, { deep: true })

// 内建客户端分页：初始播种 total，并在 dataSource 长度变化时自动回填 total 与边界回收。
// 当前页切片由 displayDataSource 派生。
syncLocalPagination()
watch(
  () => (Array.isArray(props.dataSource) ? props.dataSource.length : 0),
  () => syncLocalPagination()
)

watch(tableData, (val) => {
  if (Array.isArray(val)) emit('update:dataSource', val)
}, { deep: true })

// ─── Provide ─────────────────────────────────────────
provide(TABLE_CONTEXT_INJECT_KEY, () => ({
  ...(instance?.setupState || {}),
  tableRef: isVxeEngine.value ? vxeEngineRef : tableRef,
  toggleSelection: (rows: Record<string, unknown>[]) => {
    if (isVxeEngine.value) {
      if (rows) rows.forEach((r) => vxeEngineRef.value?.toggleRowSelection?.(r, true))
      else vxeEngineRef.value?.clearSelection?.()
    } else {
      if (rows) rows.forEach((r) => toggleRowSelection(r, true))
      else clearSelection()
    }
  },
  clearAllSelection: () => {
    clearAllSelection()
    if (isVxeEngine.value) vxeEngineRef.value?.clearSelection?.()
  },
  refsInstance: () => isVxeEngine.value ? vxeEngineRef.value?.vxeInstance?.() : tableRef.value,
  httpRequestInstance,
}))

// 全量重排：a-table 无 doLayout，用 resizeObservers + forceUpdate 等价重排；vxe 引擎调 doLayout
const doLayoutFn = () => {
  if (isVxeEngine.value) {
    vxeEngineRef.value?.doLayout?.()
  } else {
    resizeObservers?.()
    tableRef.value?.$forceUpdate?.()
  }
}

// ─── Expose（对齐 vue3 expose 集）─────────────────────
// 清除选择：**两引擎同义 = 清空全部**（含跨页缓存）。a-table 的
// `clearSelection()` 只清当前页的 selectedRowKeys，跨页缓存里其它页的行还在，
// 翻回上一页会被 `restoreSelectionForPage` 重新勾上（表现为「清空没生效」）；
// vxe 的引擎级清空本来就整表清掉。统一成「清空全部」，`clearAllSelection`
// 保留为同义别名（旧代码在用）。与 vue3 同一决定。
function clearSelectionAll() {
  clearAllSelection()
  if (isVxeEngine.value) vxeEngineRef.value?.clearSelection?.()
}

defineExpose({
  httpRequestInstance,
  // 最近一次自动加载（onMounted/visibleShow）的错误；成功后复位为 null（对齐 vue3）
  requestError,
  getSelectionRows: () => {
    if (isVxeEngine.value) return vxeEngineRef.value?.getSelectedRows?.() || []
    return multipleSelection.value
  },
  clearSelection: clearSelectionAll,
  clearAllSelection: clearSelectionAll,
  /**
   * D7：按行键移除选择（与 vue3/vue2 同名同义）。
   *
   * 只改内部状态不够：被移除的行在 DOM 里仍是勾选态，下一次 selection-change
   * 会带着它们回来（「删了又复活」，实测确认）。所以同时取消勾选。
   * @returns 实际移除的行数
   */
  removeSelection: (keys: readonly unknown[] | unknown) => {
    const list = (Array.isArray(keys) ? keys : [keys]).filter(
      (k) => k !== undefined && k !== null,
    )
    const removed = removeSelection(list)
    const rk = tableOptions.value.rowkey
    if (rk && list.length) {
      const drop = new Set(list.map((k) => String(k)))
      const current = (props.dataSource ?? []) as Record<string, unknown>[]
      for (const row of current) {
        if (row && drop.has(String(row[rk]))) toggleRowSelection(row, false)
      }
    }
    return removed
  },
  // 刷新当前页：保留页码重新取数 + 重排。统一命令式刷新入口。（对齐 vue3）
  refresh: (model?: Record<string, unknown>) => {
    if (isVxeProxyMode.value) {
      ;(vxeEngineRef.value?.getTableRef?.() as any)?.commitProxy?.('query')
      return Promise.resolve()
    }
    if (isRequestConf.value) {
      return httpRequestInstance(model, { keepPage: true }).then((r) => {
        doLayoutFn()
        return r
      })
    }
    // 本地/静态：无网络，重排即可
    doLayoutFn()
    return Promise.resolve()
  },
  // 重新加载：回到第 1 页重新取数。搜索/重置语义。（对齐 vue3）
  reload: (model?: Record<string, unknown>) => {
    if (isVxeProxyMode.value) {
      ;(vxeEngineRef.value?.getTableRef?.() as any)?.commitProxy?.('reload')
      return Promise.resolve()
    }
    if (isRequestConf.value) {
      // httpRequestInstance 在 !keepPage 时内部已把 current 置 1
      return httpRequestInstance(model, { keepPage: false }).then((r) => {
        doLayoutFn()
        return r
      })
    }
    // 本地/静态：回到第 1 页
    paginationConfig.value.current = 1
    doLayoutFn()
    return Promise.resolve()
  },
  scrollToRow: (row: number) => {
    if (isVxeEngine.value) {
      vxeEngineRef.value?.scrollToRow?.(row)
    } else {
      tableRef.value?.$el?.querySelectorAll?.('.ant-table-row')?.[row]?.scrollIntoView?.({ block: 'center' })
    }
  },
  toggleRowSelection: (row: Record<string, unknown>, selected?: boolean) => {
    if (isVxeEngine.value) vxeEngineRef.value?.toggleRowSelection?.(row, selected)
    else toggleRowSelection(row, selected !== false)
  },
  // 仅重排列宽/布局，不重新取数（旧 refresh 行为的逃生舱）（对齐 vue3）
  doLayout: doLayoutFn,
  // vxe 行内编辑 CRUD（engine:'vxe' 时有效）
  getUpdateRecords: () => isVxeEngine.value ? vxeEngineRef.value?.getUpdateRecords?.() ?? [] : [],
  getInsertRecords: () => isVxeEngine.value ? vxeEngineRef.value?.getInsertRecords?.() ?? [] : [],
  getRemoveRecords: () => isVxeEngine.value ? vxeEngineRef.value?.getRemoveRecords?.() ?? [] : [],
  revertData: (rows?: Record<string, unknown> | Record<string, unknown>[]) => vxeEngineRef.value?.revertData?.(rows),
  clearActived: () => vxeEngineRef.value?.clearActived?.(),
  clearValidate: () => vxeEngineRef.value?.clearValidate?.(),
  validate: (rows?: Record<string, unknown>[]) => vxeEngineRef.value?.validate?.(rows),
  // 导出：vxe 引擎优先用原生 exportData；默认引擎走 core 的 CSV 兜底
  exportData: (opts?: Record<string, unknown>) => {
    if (isVxeEngine.value && typeof vxeEngineRef.value?.exportData === 'function') {
      return vxeEngineRef.value.exportData(opts)
    }
    const cfg = (tableOptions.value.exportConfig || {}) as Record<string, unknown>
    const merged = { ...cfg, ...(opts || {}) }
    return exportTableCsv({
      rows: displayDataSource.value as Record<string, unknown>[],
      columns: filteredColumns.value as unknown as CsvColumnLike[],
      filename: merged.filename as string | undefined,
      type: merged.type as string | undefined,
    })
  },
  print: (opts?: Record<string, unknown>) => vxeEngineRef.value?.print?.(opts),
  getPrintHtml: (opts?: Record<string, unknown>) => vxeEngineRef.value?.getPrintHtml?.(opts),
  // vxe 原始实例（100% vxe 方法/事件访问入口）
  vxeInstance: () => isVxeEngine.value ? vxeEngineRef.value?.vxeInstance?.() : null,
})
</script>

<style lang="scss" scoped>
.table_component {
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-start;
  overflow: hidden;

  // a-spin 在 align-items:flex-start 的 flex 容器中会收缩到内容宽度，
  // 显式铺满并建立完整 flex 链（table_component → a-spin → ant-spin-container → table_containers + pagination），
  // 确保在固定高度容器（heightType: 'height'）中分页器始终可见。
  :deep(.ant-spin-nested-loading) {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  :deep(.ant-spin-container) {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
  }
}

.table_containers {
  flex: 1;
  width: 100%;
  min-height: 0;
  overflow: hidden;
  display: flex;
  justify-content: space-between;
  flex-direction: column;
  align-items: flex-start;
  position: relative;

  // a-table 根在 flex 容器中会收缩到内容宽度，显式铺满以触发弹性列吸收剩余空间。
  :deep(.ant-table-wrapper) {
    width: 100%;
  }

  // vxe-grid / vxe-table 同样在 align-items:flex-start 的 flex 容器中收缩到内容宽度，
  // 导致 vxe 测量到的容器宽 = 各列宽之和，无剩余空间可分配，弹性列（仅设 minWidth）无法撑开。
  // 显式铺满后 vxe 才能按容器宽把剩余空间分配给弹性列。
  :deep(.vxe-grid),
  :deep(.vxe-table) {
    width: 100%;
  }
}

.pagination_page {
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 10px 0;
}

// 斑马纹（对齐 vue3 stripe）
.table-striped {
  :deep(.ant-table-tbody > tr:nth-child(even)) {
    background: #fafafa;
  }
}

// 高亮当前行（对齐 vue3 highlightCurrentRow）
:deep(.ant-table-row-highlighted) {
  background: #e6f4ff !important;
}

.btn-slot {
  width: 100%;
  .headerBar {
    box-sizing: border-box;
    // 写死 #fff 会让深色站点上出现一块白条；--es-bg 是设计 token 的面板底色
    // （接入方未定义时回落 #fff，行为不变）
    background-color: var(--es-bg, #fff);
    border-radius: 6px;
  }
}
</style>

<style lang="scss">
/**
 * 边框表格的外框统一由 `.ant-table-container` 单个元素绘制（2026-12-09 修复）。
 *
 * 为什么需要：antd 4.x 的「边框表格」把外框拆在三处画 ——
 *   · 左边线：`.ant-table-container` 的 `border-inline-start`；
 *   · 顶边线：表头 `<table>` 的 `border-top`（顶部滚动模式下表头是独立 table）；
 *   · 右边线：靠各单元格自己的 `border-inline-end` 拼出来。
 * 一旦开启固定表头（纵向滚动），表头/表体被拆成两个 `<table>`：表头 table 比外层宽
 * 一个「滚动条占位列」（本仓实测 850 vs 845），顶边线被 overflow 裁掉，右侧竖线又由
 * 单元格 + 占位列阴影各画一次 —— 表现为**右上角悬空不闭合 + 右侧表头竖线加粗**。
 *
 * 修法：外框只由 container 画（天然四角闭合、单线），内部再画的顶/右/底线全部去掉：
 *   · 三张 table 的 `border-top`；
 *   · 表头/表体 div 的 `border-inline-end` / `border-bottom`（旧站点补丁画在这里，
 *     与 container 重复）；
 *   · 滚动条占位列的右边线与阴影（它是表头右侧「加粗」的直接来源）。
 *
 * 直角：antd 默认 8px 圆角与另两端（Element 直角）不一致，一并归零。
 * antd 样式经 CSS-in-JS 运行时注入、顺序晚于静态 CSS，故用 !important 保证生效。
 * 前缀 `.table_component` 收敛作用域，避免影响宿主自己的其它 a-table。
 */
.table_component {
  .ant-table,
  .ant-table-container,
  .ant-table-content,
  .ant-table-header,
  .ant-table-body,
  .ant-table-container table > thead > tr:first-child > *,
  .ant-table-container table > tbody > tr:last-child > * {
    border-radius: 0 !important;
    border-start-start-radius: 0 !important;
    border-start-end-radius: 0 !important;
    border-end-start-radius: 0 !important;
    border-end-end-radius: 0 !important;
  }

  .ant-table.ant-table-bordered > .ant-table-container {
    // 外框**不能用真实 border**：固定高度（heightType: 'height'）时 .table_containers
    // 有 overflow:hidden，真实 border 会让表格总高多 2px，被裁掉的恰好是底边线
    // （2026-12-09 反馈「有滚动条时表格底部没有边框线」）。
    border: 0 !important;
  }

  // 外框覆盖层必须挂在**表格根节点**上：
  //   · .ant-table-container 的 ::before/::after 已被 antd 用作左右 30px 横向滚动阴影
  //     （position:absolute;width:30px;z-index:4），挂那里会被覆盖/错位；
  //   · 覆盖层 z-index 要高于固定列的 sticky 单元格（antd 设置 z-index 2~5），
  //     否则左右边线会被固定列背景盖住。
  // 不占布局（position:absolute），所以不会把固定高度表格撑出 1~2px 被裁。
  .ant-table.ant-table-bordered {
    position: relative;
  }

  .ant-table.ant-table-bordered::after {
    content: '' !important;
    position: absolute !important;
    // 原生滚动条已隐藏（见下方 .ant-table-body 规则），不再有 gutter，外框可贴根节点四边、
    // 行底边线/表头行线都能与外框相交。
    inset: 0 !important;
    border: 1px solid var(--es-plus-table-border, #f0f0f0) !important;
    pointer-events: none !important;
    z-index: 10 !important;
  }

  // 隐藏原生滚动条：经典滚动条的 gutter 会把行线截断在外框之前（见脚本 scrollbarState 注释）。
  // 滚动能力保留（wheel/键盘/触控板），视觉滚动条由模板里的 .es-table-scrollbars 自绘。
  // 两种滚动宿主都覆盖：固定表头用 .ant-table-body，仅横向滚动（scroll.x/固定列）用
  // .ant-table-content —— 旗舰案例的横向滚动条走的是后者。
  .ant-table-body,
  .ant-table-content {
    scrollbar-width: none !important;
    -ms-overflow-style: none !important;
  }

  .ant-table-body::-webkit-scrollbar,
  .ant-table-content::-webkit-scrollbar {
    width: 0 !important;
    height: 0 !important;
    display: none !important;
  }

  // ── 自绘 overlay 滚动条（对齐 Element Plus el-scrollbar 视觉）────────────────
  .es-table-scrollbars {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 12;
  }

  .es-table-scrollbar {
    position: absolute;
    pointer-events: none;
  }

  .es-table-scrollbar__thumb {
    background: var(--es-border, rgba(0, 0, 0, 0.18));
    border-radius: 3px;
    opacity: 0.75;
    transition: opacity 0.2s ease;
    // 可拖拽：track 本身 pointer-events:none（不挡单元格点击），只有 thumb 接收指针
    pointer-events: auto;
    cursor: pointer;
    touch-action: none;
    user-select: none;
  }

  .es-table-scrollbar.is-dragging .es-table-scrollbar__thumb,
  .es-table-scrollbar__thumb:hover {
    opacity: 1;
  }

  .es-table-scrollbar--vertical .es-table-scrollbar__thumb {
    width: 6px;
    margin-left: 1px;
  }

  .es-table-scrollbar--horizontal .es-table-scrollbar__thumb {
    height: 6px;
    margin-top: 1px;
  }

  .ant-table.ant-table-bordered > .ant-table-container > .ant-table-header > table,
  .ant-table.ant-table-bordered > .ant-table-container > .ant-table-body > table,
  .ant-table.ant-table-bordered > .ant-table-container > .ant-table-content > table {
    border-top: 0 !important;
  }

  .ant-table.ant-table-bordered > .ant-table-container > .ant-table-header,
  .ant-table.ant-table-bordered > .ant-table-container > .ant-table-body {
    border-inline-end: 0 !important;
    border-bottom: 0 !important;
  }

  // 固定高度时空表/少行数据：body 至少撑到 scroll.y（见脚本里 tableBodyMinHeight 注释），
  // 否则 max-height 不生效、表格被 space-between 推到底部。
  .ant-table-body {
    min-height: var(--es-plus-table-body-min-height, 0);
  }

  // 最后一行的底边线 / 最后一列的右边线由外框覆盖层负责；
  // 不清掉会与外框叠成 2px（非滚动表尤其明显：底部线此前「靠表格行自己的底边线」）。
  .ant-table.ant-table-bordered > .ant-table-container table > thead > tr > th:last-child,
  .ant-table.ant-table-bordered > .ant-table-container table > tbody > tr > td:last-child {
    border-inline-end: 0 !important;
  }

  .ant-table.ant-table-bordered > .ant-table-container table > tbody > tr:last-child > td {
    border-bottom: 0 !important;
  }

  .ant-table.ant-table-bordered
    > .ant-table-container
    > .ant-table-header
    > table
    > thead
    > tr
    > th.ant-table-cell-scrollbar {
    border-inline-end: 0 !important;
    box-shadow: none !important;
    // 占位列在 guttered 经典滚动条场景下会落在外框之外，保留表头底色会变成一条
    // 悬空的灰色竖条；透明后与页面底色一致（外框已把内容区包住）。
    background: transparent !important;
  }
}
</style>
