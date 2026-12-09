<template>
  <div ref="tableContainerEl" class="table_component" :style="containerStyle">
    <div class="table_containers">
      <div
        v-if="showHeaderBar"
        ref="headBarRef"
        class="btn-slot"
        :style="slotStyleValue"
        :class="slotClassValue"
      >
        <div
          v-if="hasDefaultSlot"
          class="headerBar"
          :style="{ paddingBottom: hasDefaultSlot ? '10px' : '0px' }"
        >
          <slot />
        </div>
      </div>

      <div
        v-loading="loadStatus"
        element-loading-background="rgba(0, 0, 0, 0.03)"
        :element-loading-text="builtinLoadingText"
        :aria-busy="loadStatus"
        class="page-loading-con tableContainer"
      >
        <div class="table_inner_containers">
          <table-btns
            v-if="((tableOptions.configBtn && tableOptions.configBtn.length) || tableOptions.leftText) && !hasVxeToolbar"
            ref="tbBtnRef"
            :instance="{ tableRef: instance, formInstance: formInstance }"
            :btn-config="tableOptions.configBtn"
            :left-text="tableOptions.leftText"
          />

          <!-- vxe-table 引擎（options.engine === 'vxe' 时启用） -->
          <!-- M-7: 透传 row-click/dblclick/contextmenu 等原生事件给 vxe-grid；
               row-click 先过「交互控件不算行点击」的闸（vxeListeners）。 -->
          <vxe-engine
            v-if="isVxeEngine"
            ref="vxeEngineRef"
            :columns="filteredColumns"
            :data-source="effectiveDataSource"
            :table-height="tableHeight"
            :options="mergedOptions"
            :parent-slots="$scopedSlots"
            v-on="vxeListeners()"
            @selection-change="handleTableSelectionChange"
            @sort-change="handleVxeSortChange"
          />

          <!--
            Vue 2 / Element UI 版本不支持虚拟滚动 (Element UI 无 el-table-v2)
            当用户配置 options.virtual === true 时，控制台会警告，仍按普通 el-table 渲染
          -->
          <!--
            v-on="$listeners" 把宿主在 <es-table> 上写的所有监听器透传到 <el-table>，
            让 row-click / cell-click / select / header-click 等 Element UI Table 原生事件
            能直接被使用方监听。Vue 2 的 _g 会把 $listeners 与下面显式的 @sort-change /
            @selection-change 合并为数组，不会覆盖我们的内部处理。
          -->
          <el-table
            v-else
            class="el-dp_tables"
            :id="tableId"
            :key="tableId"
            ref="tableRef"
            style="width: 100%"
            v-bind="tableBindAttrs"
            v-on="elTableListeners()"
            :data="effectiveDataSource"
            @sort-change="changeTableSort"
            @filter-change="handleColumnFilterChange"
            @selection-change="handleTableSelectionChange"
          >
            <template #empty>
              <div class="es-empty es-empty-normal" role="status">
                <div class="es-empty-image">
                  <svg
                    class="es-empty-img-simple"
                    width="64"
                    height="41"
                    viewBox="0 0 64 41"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <g transform="translate(0 1)" fill="none" fill-rule="evenodd">
                      <ellipse
                        class="es-empty-img-simple-ellipse"
                        cx="32"
                        cy="33"
                        rx="32"
                        ry="7"
                      />
                      <g class="es-empty-img-simple-g" fill-rule="nonzero">
                        <path
                          d="M55 12.76L44.854 1.258C44.367.474 43.656 0 42.907 0H21.093c-.749 0-1.46.474-1.947 1.257L9 12.761V22h46v-9.24z"
                        />
                        <path
                          d="M41.613 15.931c0-1.605.994-2.93 2.227-2.931H55v18.137C55 33.26 53.68 35 52.05 35h-40.1C10.32 35 9 33.259 9 31.137V13h11.16c1.233 0 2.227 1.323 2.227 2.928v.022c0 1.605 1.005 2.901 2.237 2.901h14.752c1.232 0 2.237-1.308 2.237-2.913v-.007z"
                          class="es-empty-img-simple-path"
                        />
                      </g>
                    </g>
                  </svg>
                </div>
                <div class="es-empty-description">{{ tableOptions.emptyText || builtinEmptyText }}</div>
              </div>
            </template>

            <column-item
              v-for="(cols, index) in elTableColumns"
              :key="cols.prop || cols.key || cols.type || index"
              :cols="Object.assign({}, cols, { columnIndex: index })"
            >
              <template
                v-if="cols.scopedSlots && cols.scopedSlots.customRender"
                #[cols.scopedSlots.customRender]="{ scope }"
              >
                <slot
                  :name="cols.scopedSlots.customRender"
                  v-bind="
                    Object.assign({}, cols, {
                      columnIndex: index,
                      row: scope.row,
                      column: scope.column,
                    })
                  "
                  :scope="scope"
                />
              </template>
            </column-item>
          </el-table>
        </div>
      </div>

      <!--
        分页区域放在 v-loading 元素之外（作为 .table_containers 的子元素），
        以避免 loading mask（z-index 2000）遮挡分页；
        分页用 static 定位（默认）参与 flex 列布局，使 .tableContainer (flex:1) 自动让出空间。
      -->
      <div
        v-if="showPagination && !isVxeProxyMode"
        ref="paginationRef"
        class="pagination_page"
      >
        <!--
          Element UI 与 Element Plus 分页组件 API 差异：
            - current-page: .sync 双向绑定 (vs Vue 3 v-model:current-page)
            - page-size: .sync 双向绑定
            - 尺寸：Element UI 的分页**没有 `size` prop**（`size` 是 Element Plus 才加的），
              只有布尔 `small`。此前这里是从 vue3 逐字抄来的
              `:size="paginationIsSmall ? 'small' : paginationConfig.size"`，
              在 vue2 里两个分支都是空转：`size` 不是已声明 prop，只会作为属性落到
              分页根 div 上（`inheritAttrs` 未关闭），既不报错也没有任何样式效果 ——
              于是 `pagination.isSmall: true` 在本端完全无效。
              改为映射到 Element UI 自己的 `small`。Element UI 分页只区分「默认 / 小」，
              所以只有 `size === 'small'` 有对应物，其余取值（large/mini/medium）在本端
              天然无表达，与 adapter-antdv 只认 small 的取舍一致。
        -->
        <el-pagination
          :background="paginationBackground"
          :small="!!paginationIsSmall || paginationConfig.size === 'small'"
          :total="paginationConfig.total"
          :page-size.sync="paginationConfig.pageSize"
          :page-sizes="paginationPageSizes"
          :current-page.sync="paginationConfig.current"
          :layout="layout"
          :prev-text="paginationPrevText"
          :next-text="paginationNextText"
          style="padding: 0; margin: 10px 0; text-align: center"
          @size-change="handleSizeChange"
          @current-change="handleIndexChange"
        />
      </div>
    </div>
  </div>
</template>

<script lang="ts">
/**
 * EsTable 表格组件 —— Vue 2 版本
 *
 * 与 Vue 3 版本的核心差异：
 *   1. <script setup> → defineComponent + setup()，props/emits/expose 通过返回值与 setup 第二参数实现
 *   2. el-pagination 双向绑定从 v-model:current-page → :current-page.sync
 *   3. ElConfigProvider 在 Element UI 中不存在 —— 国际化 locale 由用户在 main.js 中
 *      通过 Vue.use(ElementUI, { locale }) 全局配置
 *   4. 虚拟滚动 (virtual: true) Element UI 无对应 el-table-v2，本版本不支持，
 *      仅控制台警告并降级为普通 el-table 渲染
 *   5. ElButton 用于操作列时，Element UI 的 type='text' 取代 Element Plus 的 text 属性
 *   6. v-loading 指令在 Element UI 中由 Vue.use(ElementUI) 自动注册，无需 ./vLoading 导入
 *
 * 业务逻辑（请求/分页/选择/列规范化）100% 与 Vue 3 版本保持一致。
 */
import {
  defineComponent,
  ref,
  computed,
  watch,
  inject,
  provide,
  getCurrentInstance,
  markRaw,
  onMounted,
  h,
  nextTick,
} from '../../vue-compat'
import {
  getGlobalConfig,
  resolveHttpRequest,
  resolveComponentConfig,
  resolveFieldOutputProvider,
  getCallback,
  getNestedValue,
  TABLE_CONTEXT_INJECT_KEY,
  isObject,
  findValueByKey,
  resolveKeepPage,
  computeBoundaryRollback,
  buildRowSpanMethod,
  resolveMergeConfig,
  resolveTableCellDisplay,
  toCssSize,
  buildLeadingColumns,
  resolveSortParam,
  seedSortState,
  toTableSortState,
  sameSortState,
  buildSortParams,
  checkPermissionValue,
  exportTableCsv,
  buildColumnFilterMethod,
  withAutoFilters,
  hasColumnFilters,
  columnFilterKey,
  type TableColumn,
  type TableSortState,
  type PaginationConfig,
  type TableOptions,
  type FieldOutputProvider,
  type CsvColumnLike,
  warnVxeOnlyKeysOutsideVxe,
  BASE_TABLE_INTERNAL_KEYS,
  isInteractiveEventTarget,
} from '@es-plus/core'
// locale 文案一律走包内桥（P2-4 热切换）
import { resolveBuiltinText } from '../../locale'
import ColumnItem from './column-item.vue'
import TableBtns from './table-btns.vue'
import VxeEngine from './engines/vxe-engine.vue'
import { useTableResize } from '../../composables/use-table-resize'
import { useTableSelection } from '../../composables/use-table-selection'
import { mapSize } from '../../utils/size'

const defaultOptions: TableOptions = {
  multiSelect: false,
  expand: false,
  snIndex: false,
  loading: false,
  border: false,
  size: 'small',
  // 表头底色**刻意不做默认值**（同 vue3）：以前下发 `{ backgroundColor: '#f5f7fa' }`，
  // 内联样式压过 Element UI 的主题，暗色只得靠宿主 `!important` 压回。
  // 底色改由主题 CSS 决定；宿主不定义时就是组件库自己的表头色。
  // 另注：若将来重新引入内联值，必须用 backgroundColor 而非 background 简写 ——
  // vxe 引擎的表头竖线/底线画在 .vxe-header--column 的 background-image(linear-gradient) 上，
  // background 简写会把 background-image 一并重置为 none，表头竖线消失（#5）。el-table 引擎不受影响。
  highlightCurrentRow: true,
  cachePageSelection: true,
}

/**
 * 操作列文字按钮的语义色板 —— 复刻 vue3 (`text: true` + `type: btn.type || 'primary'`) 的着色效果。
 *
 * Element UI v2 的 `type="text"` 与语义色（danger/success/…）互斥，无法像 Element Plus 那样
 * 「文字样式 + 语义色」并存；且颜色在 SCSS 编译期固化、无 CSS 变量可引用。为在保持文字按钮
 * 外观的同时表达按钮语义（如删除按钮显示危险红），此处按类型注入内联 color。
 * 未命中的类型（含缺省）不注入，沿用 el-button--text 默认主色（#409EFF，等价 vue3 的 `|| 'primary'`）。
 */
const OPERATION_BTN_TYPE_COLOR: Record<string, string> = {
  primary: '#409EFF',
  success: '#67C23A',
  warning: '#E6A23C',
  danger: '#F56C6C',
  info: '#909399',
}

// es-table 内部选项键，不应透传给 el-table。
// 跨端公共键的单源在 @es-plus/core（BASE_TABLE_INTERNAL_KEYS）；
// 守卫 check:table-internal-keys 断言「三端都剥掉全部基础键」+「三端共同新增的键
// 必须回填单源」。
const TABLE_INTERNAL_KEYS = new Set<string>([
  ...BASE_TABLE_INTERNAL_KEYS,
  // Element UI 端专有：懒加载树由本端组件消费，不是 el-table 的直接 prop。
  'lazyLoad',
])

const firstWordUpperCase = (str: string): string => {
  return str.toLowerCase().replace(/(\s|^)[a-z]/g, (char) => char.toUpperCase())
}

/**
 * 把 options 中的中划线属性、key/prop 双向映射等规范化为 el-table 可接受的 props
 */
const columnBindAttr = (cols: Record<string, unknown>) => {
  const options: Record<string, unknown> = {}
  for (const t in cols) {
    if (t === 'groups' || t === 'scopedSlots' || t === 'render') continue

    if (t.includes('-')) {
      const parts = t.split('-')
      let newkey = parts[0]
      for (let j = 1; j < parts.length; j++) {
        newkey += firstWordUpperCase(parts[j])
      }
      options[newkey] = cols[t]
    } else if (t === 'key') {
      options.prop = cols[t]
      options[t] = cols[t]
    } else {
      options[t] = cols[t]
    }
  }
  if (!options.align) {
    options.align = 'center'
  }
  return options
}

const checkQueryFields = (obj: Record<string, unknown>): boolean => {
  const checkListKey = ['total', 'pageSize', 'current', 'tableData']
  if (isObject(obj)) {
    return Object.keys(obj).every((it) => {
      return checkListKey.find((its) => its === it) && obj[it] && typeof obj[it] === 'string'
    })
  }
  return false
}

export default defineComponent({
  name: 'EsTable',
  components: { ColumnItem, TableBtns, VxeEngine },
  // 关闭自动 attrs 继承，避免 fallthrough 重复绑定
  inheritAttrs: false,
  props: {
    initTabHeight: { type: Number, default: 400 },
    headBarClass: {
      type: [String, Object] as unknown as () => string | Record<string, unknown>,
      default: '',
    },
    showHeaderBar: { type: Boolean, default: true },
    dataSource: {
      type: Array as () => Record<string, unknown>[],
      default: () => [],
    },
    columns: {
      type: Array as () => TableColumn[],
      default: () => [],
    },
    options: {
      // 默认值刻意是空对象：原来给的是 `{ ...defaultOptions }`，等于「每个键都被显式给出」，
      // 全局 EsTable.defaults 永远被压掉（配了等于没配）。内置默认值改在 tableOptions 里合并。
      type: Object as () => TableOptions,
      default: () => ({}),
    },
    pagination: {
      type: Object as () => PaginationConfig,
      default: () => ({}),
    },
  },
  // Vue 2.6 + @vue/composition-api 下，emit('update:pagination') 与父组件的 .sync /
  // v-model:pagination 绑定会形成 reactive 反馈链路，裸 emit 会触发 "[Vue warn]:
  // You may have an infinite update loop"。此处通过 emitPaginationUpdate() 的「值比较」
  // 守卫安全重新开启双向绑定：emit 前先更新 lastPaginationStr 快照，父组件写回 props 时
  // 入站 watcher 命中 str === lastPaginationStr 而 no-op，从值层面切断回环。
  //
  // cell-edit（行内编辑提交，仅 vxe 引擎）刻意**不进**下面这张表：vxe-engine 上的
  // v-on 透传（listeners）已经把宿主的监听直连到引擎，引擎 emit 时宿主直接收到
  // （与 selection-change 同一条投递方式）。列进 emits 会让 check:parity 的
  // EMIT_CONTRACT 判成「声明了却没有 emit 调用点」，也容易误导后来者在这里补一次
  // $emit（那会变成同一事件触发两遍）。投递链路登记在
  // scripts/renderer-contract.mjs 的 forwarded.vue2 一节。
  emits: [
    'update:pagination',
    'pagination-current-change',
    'size-change',
    'change-table-sort',
    // 列筛选变化（W3-2）：`{ prop, values }`，三端同形。el-table 的原始 filter-change
    // 由 handleColumnFilterChange 归一后派发；vxe 分支由引擎直接派发（经 $listeners 透传）。
    'filter-change',
    // 自动加载（onMounted / visibleShow）失败时吞掉 rejection 并向外暴露错误（对齐 vue3）
    'request-error',
  ],
  setup(props, { emit, slots, attrs, expose }) {
    // ─── 注入全局配置 ─────────────────────────
    // markRaw：es-table 的 vm 持有响应式数组（tableData / filteredColumns 等），
    // 若把 getCurrentInstance() 包装对象原样返回给 setup，@vue/composition-api 的
    // customReactive 会因 hasReactiveArrayChild(instance)===true 而深度遍历 instance.proxy
    // （即本 vm），进而 observe 其 $options 并沿 $parent 链级联到外层 el-dialog 的
    // $options.propsData / _parentListeners，使这些对象变为响应式。此后 el-dialog 每次
    // patch（全屏切换 / 关闭动画）触发的 updateChildComponent 写入都会 dep.notify，
    // 反复重新入队 EsDialog 渲染 watcher → "infinite update loop"。markRaw 让 customReactive
    // 在 isRaw 短路处直接跳过整个 vm，从根上切断级联。es-form 因 vm 不含响应式数组
    //（hasReactiveArrayChild 为 false）本就不触发 customReactive，故无此问题。
    const instance = markRaw(
      getCurrentInstance() as unknown as Record<string, unknown>
    )
    // 回落到单例时必须经 resolveComponentConfig 展平 `methods`：configureEsPlus 写进
    // 单例的是原样的 `{ methods: {...} }`，而下面的读取点全是平键。
    const $esPlusTable =
      inject<Record<string, unknown>>(
        '$esPlusTable',
        null as unknown as Record<string, unknown>
      ) ??
      resolveComponentConfig(getGlobalConfig(), 'EsTable')
    const esPlus =
      inject<Record<string, unknown>>('$EsPlus', null as unknown as Record<string, unknown>) ??
      (getGlobalConfig() as Record<string, unknown>) ??
      {}

    // 实际生效的表格配置：defaultOptions 打底 → 全局 EsTable.defaults → 实例 :options。
    // prop 默认值是空对象，否则「每个键都被显式给出」，全局 defaults 永远被压掉。
    const tableOptions = computed(
      () =>
        ({
          ...defaultOptions,
          ...(($esPlusTable?.defaults as Record<string, unknown> | undefined) || {}),
          ...props.options,
        }) as TableOptions
    )

    const checkPermission = (pvalue?: string): boolean =>
      checkPermissionValue(pvalue, esPlus.permission as ((v: string) => boolean) | undefined)

    // ─── 虚拟滚动降级 ─────────────────────────
    if (tableOptions.value.virtual === true || tableOptions.value.engine === 'virtual') {
      // eslint-disable-next-line no-console
      console.warn(
        '[@es-plus/vue2] 虚拟滚动 (virtual: true) 在 Vue 2 + Element UI 下不可用，已降级为普通 el-table 渲染。如需虚拟滚动请使用 Vue 3 + Element Plus 版本（@es-plus/vue3）。'
      )
    }

    // ─── Engine dispatch ──────────────────────
    const isVxeEngine = computed(() => tableOptions.value.engine === 'vxe')
    // P0-1：vxe-only 键（editConfig / toolbarConfig / keyboardConfig …）配在非 vxe 引擎上会被静默剥掉。
    // 手写 <es-table :options> 不经过生成器的告警，这里补运行时那一半（core 按键组合去重，不刷屏）。
    watch(tableOptions, (opts) => warnVxeOnlyKeysOutsideVxe(opts as Record<string, unknown>, 'vue2'), { immediate: true })
    // vxeConfig.toolbarConfig 非 TableOptions 契约字段，需局部断言取值；且模板不能
    // 写 TS 断言（会破坏 vite build），故在此 script 内收敛为布尔供模板绑定。
    const hasVxeToolbar = computed(
      () =>
        isVxeEngine.value &&
        Boolean(
          tableOptions.value.toolbarConfig ||
            (tableOptions.value.vxeConfig as Record<string, unknown> | undefined)?.toolbarConfig,
        ),
    )
    const isVxeProxyMode = computed(() => {
      if (!isVxeEngine.value) return false
      const opts = tableOptions.value as any
      return !!(opts.proxyConfig || (opts.vxeConfig as any)?.proxyConfig)
    })
    const mergedOptions = computed(() => ({ ...defaultOptions, ...tableOptions.value }))

    // ─── Refs ─────────────────────────────────
    const tableRef = ref<any>(null)
    const vxeEngineRef = ref<any>(null)
    const tbBtnRef = ref<any>(null)
    const headBarRef = ref<HTMLElement | null>(null)
    const paginationRef = ref<HTMLElement | null>(null)
    const tableContainerRef = ref<HTMLElement | null>(null)
    const tableId = ref(`table_${Math.random().toString(36).substring(2, 12)}`)
    const tableData = ref<Record<string, unknown>[]>([])
    // 请求模式是否已拿到过响应：一旦为 true，tableData 就是渲染唯一真相 ——
    // 否则请求返回空页（tableData=[]）会回落父级旧 dataSource，删空后仍显示上一页的行。
    const hasRequested = ref(false)

    // Effective data source: 内部 tableData 优先（接口请求的数据），
    // 兼容父组件不使用 .sync 但又希望看到接口拉取数据的场景。
    // 当父组件传入了非空 dataSource 且内部 tableData 为空时，使用 dataSource。
    const effectiveDataSource = computed(() => {
      // 内建客户端分页：对全量 dataSource 做当前页切片
      if (isLocalPagination.value) {
        const src = Array.isArray(props.dataSource) ? props.dataSource : []
        const size = Number(paginationConfig.value.pageSize) || 10
        const cur = Number(paginationConfig.value.current) || 1
        const start = (cur - 1) * size
        return src.slice(start, start + size)
      }
      if (tableData.value.length || hasRequested.value) return tableData.value
      return props.dataSource
    })
    const columnRowList = ref<TableColumn[]>([...props.columns])

    // Only watch the columns array reference — not deep mutations.
    // deep: true would react to el.formatter / el.render / el.minWidth mutations
    // that filteredColumns applies to the column objects during render. In Vue 2,
    // props come from the parent's deeply observed data; each mutation triggers the
    // watcher → columnRowList reassign → filteredColumns recompute → potential
    // "infinite update loop" warning. Vue 3 avoids this because its props are
    // shallow-reactive by default.
    watch(
      () => props.columns,
      (val) => {
        columnRowList.value = [...val]
      }
    )

    const loadingStatus = ref(false)
    // 请求序号（递增 ticket）：每次 queryTableListMethod 调用自增，只有最新序号的结果被采纳。
    // 快速翻页时旧请求的响应/失败会被静默丢弃，不再覆盖新页数据、不再弹 request-error。
    // 注意 computeBoundaryRollback 的递归调用会自增 ticket，从而正确“接管”外层请求，
    // 不会因序号机制被误杀。
    const requestTicket = ref(0)
    const slotState = ref(false)
    const showPagination = ref(false)

    // Vue 2 + @vue/composition-api 下函数式 ref `:ref="setterFn"` 在 SFC 模板中
    // 不会被运行时调用（已知兼容性问题）。改用字符串 ref（模板中 ref="xxx"），
    // 在 onMounted 内通过 vm.$refs.xxx 手动同步到 setup 中的 ref 变量。
    // 这是 Vue 2 + composition-api 下 100% 可靠的 DOM 引用方式。
    const syncDomRefs = () => {
      const proxy = (instance as any)?.proxy
      if (!proxy || !proxy.$refs) return
      tableContainerRef.value = (proxy.$refs.tableContainerEl as HTMLElement) || null
      headBarRef.value = (proxy.$refs.headBarRef as HTMLElement) || null
      paginationRef.value = (proxy.$refs.paginationRef as HTMLElement) || null
      // tbBtnRef 是 TableBtns 组件实例（不是 DOM），useTableResize 通过 .$el.offsetHeight 读高度。
      // 必须同步，否则 tbBtnHeight 永远为 0，导致 tableHeight 多算一个 toolbar 的高度（~40px），
      // 让 el-table 撞穿 .tableContainer 的 overflow:hidden 边界把最后一行裁掉。
      tbBtnRef.value = (proxy.$refs.tbBtnRef as any) || null
      // tableRef 同理 —— 虽然 useTableResize 不直接读它的高度，但 expose 出去的
      // clearSelection / refresh / scrollToRow / toggleSelection 等都依赖它指向真实 el-table 实例。
      tableRef.value = (proxy.$refs.tableRef as any) || null
      vxeEngineRef.value = (proxy.$refs.vxeEngineRef as any) || null
    }

    // ─── 与 EsForm 的耦合 ─────────────────────
    const bodyFormInstance = inject<(inst: unknown) => void>('bodyFormInstance', () => {})
    const getVisibleShow = inject<(() => boolean) | boolean>('getVisibleShow', false)

    const visibleShow = computed(() =>
      typeof getVisibleShow === 'function' ? getVisibleShow() : getVisibleShow
    )

    const paginationConfig = ref<PaginationConfig>({
      pageSize: 10,
      current: 1,
      total: 0,
      pageSizes: [],
      size: 'small',
      isSmall: true,
      ...props.pagination,
    })

    const formInstance = ref<unknown>(null)

    // ─── 计算属性 ──────────────────────────────
    const getListEntry = computed(() => {
      const eq = tableOptions.value.entryQuery
      if (eq && isObject(eq) && Object.keys(eq).length) {
        return eq
      }
      return {}
    })

    const configTableField = computed(() => {
      if (
        tableOptions.value.configTableOut &&
        isObject(tableOptions.value.configTableOut) &&
        Object.keys(tableOptions.value.configTableOut).length &&
        checkQueryFields(tableOptions.value.configTableOut)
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
          total: 'records',
          pageSize: 'pageSize',
          current: 'pageNo',
          tableData: 'rows',
        })
        if (checkQueryFields(configFields)) return configFields
      }

      return {
        total: 'records',
        pageSize: 'pageSize',
        current: 'pageNo',
        tableData: 'rows',
      }
    })

    /**
     * 探测 default slot 中是否含 EsForm 实例 —— Vue 2 的 $children 模式
     *
     * 与 Vue 3 不同：Vue 2 中 vnode 没有 ctx，需要通过 $children 遍历查找。
     * 这里采用：等待挂载后，在 instance.$children 中找 name === 'EsForm' 的子组件。
     */
    const isFormInstance = computed(() => {
      const proxy = (instance as any)?.proxy
      if (!proxy || !proxy.$children) return {}
      const formChild = proxy.$children.find((child: any) => {
        const n = child?.$options?.name
        return n === 'EsForm'
      })
      if (formChild) {
        formInstance.value = formChild
        bodyFormInstance(formChild)
        // 返回的对象至少要保证 .props.model 可用
        return formChild
      }
      return {}
    })

    const hasDefaultSlot = computed(() => {
      // Vue 2 的 slots 是函数集合，调用后取得 vnode 数组
      const fn = (slots as any).default
      if (typeof fn === 'function') {
        const result = fn()
        return Array.isArray(result) ? result.length > 0 : !!result
      }
      // 兼容老式：$slots 是 vnode 数组
      const vnodes = (slots as any).default
      return Array.isArray(vnodes) && vnodes.length > 0
    })

    const heightType = computed(
      () => (tableOptions.value.heightType || 'auto') as 'auto' | 'height' | 'maxHeight'
    )

    const tabHeight = computed(() => {
      // `height` / `tabHeight` 的契约是 `number | string`（core types 与 MCP zod 同口径）。
      // 旧实现只认 number，字符串（`'420'` / `'420px'`）被静默忽略并回落 `100%` —— 声明与运行时漂移。
      const own = toCssSize(tableOptions.value.tabHeight)
      if (own !== undefined) return own
      if (heightType.value === 'height') return toCssSize(tableOptions.value.height) ?? '100%'
      return '100%'
    })

    const containerStyle = computed(() => ({
      [heightType.value]: tabHeight.value,
    }))

    const slotStyles = computed(() => {
      if (props.headBarClass) {
        return {
          type: typeof props.headBarClass === 'string' ? 'string' : 'object',
          value: props.headBarClass,
        }
      }
      return { type: 'string', value: '' }
    })

    /** Typed style/class for header bar slot — avoids Vue StyleValue type mismatch in template */
    const slotStyleValue = computed<Record<string, string | number>>(() => {
      const s = slotStyles.value
      if (s.type === 'object' && s.value && typeof s.value === 'object') {
        return s.value as Record<string, string | number>
      }
      return {}
    })
    const slotClassValue = computed<string>(() => {
      const s = slotStyles.value
      return s.type === 'string' ? (s.value as string) : ''
    })

    // ─── 分页布局配置（来自全局 EsTable 配置） ──
    const paginationLayoutConfig = computed(() => {
      const cfg = $esPlusTable?.paginationLayout
      if (!cfg) return null
      return typeof cfg === 'function' ? (cfg as Function)() : cfg
    })

    // 回落顺序与同级 pageSizes / isSmall / background 一致：全局 $esPlusTable.paginationLayout
    // 优先，其次才是 pagination prop。本端 PaginationConfig 直接复用 core 的定义（一直有 layout），
    // 但此前只读全局那一路，于是 `:pagination="{ layout }"` 被静默忽略 —— 与 vue3 同一处漏读，一并修正。
    const layout = computed(
      () =>
        (paginationLayoutConfig.value as any)?.layout ||
        paginationConfig.value.layout ||
        'prev, pager, next, jumper, sizes, ->, total'
    )
    // 分页每页条数选项：始终包含当前生效的 pageSize，否则 el-pagination 的
    // size 选择器会因「pageSize 不在 page-sizes 列表中」回退到 pageSizes[0]/10，
    // 导致播种的 pageSize（如 5）在分页器上显示成 10（每页条数与实际请求数不一致）。
    const paginationPageSizes = computed(() => {
      const configured =
        (paginationLayoutConfig.value as any)?.pageSizes || paginationConfig.value.pageSizes
      const size = Number(paginationConfig.value.pageSize) || 10
      const base =
        Array.isArray(configured) && configured.length
          ? configured.map((n: unknown) => Number(n))
          : [10, 20, 30, 50, 100]
      return base.includes(size) ? base : [size, ...base].sort((a, b) => a - b)
    })
    const paginationIsSmall = computed(
      () => (paginationLayoutConfig.value as any)?.isSmall ?? paginationConfig.value.isSmall
    )
    const paginationBackground = computed(
      () => (paginationLayoutConfig.value as any)?.background ?? true
    )
    // prev/next 文字：未配置时返回空字符串，让 el-pagination 渲染默认 ‹/› 箭头
    const paginationPrevText = computed(
      () => ((paginationLayoutConfig.value as any)?.prevText as string) || ''
    )
    const paginationNextText = computed(
      () => ((paginationLayoutConfig.value as any)?.nextText as string) || ''
    )

    const paginationStyle = computed(() => ({
      position: heightType.value === 'height' ? ('absolute' as const) : ('static' as const),
      bottom: '0px',
      left: '0px',
      // z-index 必须高于 element-loading 蒙层（默认 2000），否则请求加载过程中分页会被蒙层遮挡。
      zIndex: 2001,
      // 写死 #fff 会让深色站点上出现一条白色分页带；--es-bg 是设计 token 的
      // 面板底色（未定义时回落 #fff，行为不变）
      background: 'var(--es-bg, #fff)',
    }))

    const loadStatus = computed(() => tableOptions.value.loading || loadingStatus.value)
    const isRequestConf = computed(
      () =>
        !!tableOptions.value.actionUrl ||
        (tableOptions.value.apiParams &&
          isObject(tableOptions.value.apiParams) &&
          Object.keys(tableOptions.value.apiParams).length > 0) ||
        !!(tableOptions.value?.httpRequest && typeof tableOptions.value.httpRequest === 'function')
    )

    // 内建客户端分页：全量 dataSource 由组件内部切片、自管 current/pageSize/total。
    // 仅在非请求模式且非 vxe proxy 时生效。
    const isLocalPagination = computed(
      () =>
        tableOptions.value?.localPagination === true &&
        !isRequestConf.value &&
        !isVxeProxyMode.value
    )

    // 依据全量 dataSource 回填 total / showPagination，并做边界回收：
    // 数据缩减导致当前页超出范围时（如删除本页最后一条），回退到最后一个有效页。
    // 当前页数据切片由 effectiveDataSource 自动派生，无需在此处理。
    const syncLocalPagination = () => {
      if (!isLocalPagination.value) return
      const total = Array.isArray(props.dataSource) ? props.dataSource.length : 0
      const size = Number(paginationConfig.value.pageSize) || 10
      const maxPage = Math.max(1, Math.ceil(total / size))
      const current = Math.min(Number(paginationConfig.value.current) || 1, maxPage)
      paginationConfig.value = { ...paginationConfig.value, total, current }
      showPagination.value = true
      // 边界回收可能改动 current/total（如删除本页最后一条回退一页），值比较后回传父组件
      emitPaginationUpdate()
    }

    // ─── 列处理 ────────────────────────────────
    // filteredColumns 计算列配置的渲染就绪版本。
    //
    // 关键约束：绝对不能修改 columnRowList / props.columns 中的原始列对象。
    // 这些对象是父组件通过 props 传入的，在 Vue 2 中属于父组件的深度观察数据。
    // 直接 set el.formatter / el.render / el.minWidth 会触发父组件 observer 通知，
    // 在单页中多实例（如 EsTableDocs 有 15+ 个 es-table）同时 render 时可导致
    // "[Vue warn]: You may have an infinite update loop in a component render function."
    //
    // 解决方式：通过 .map() 对每列做浅拷贝 ({ ...el })，再在拷贝上设置 formatter/render
    // 和做 width→minWidth 转换，最后返回副本数组。computed 缓存让副本只在 columnRowList
    // 变化时重新生成。
    // 列上是否已有**用户显式**的单元格渲染（它们优先于声明式 dataOptions）。
    const hasCustomCell = (col: TableColumn): boolean =>
      typeof col.render === 'function' ||
      typeof col.formatter === 'function' ||
      !!(col.scopedSlots && col.scopedSlots.customRender)

    /**
     * 声明式 `dataOptions` → 单元格 render（含分组子列递归）。
     *
     * 解析（取值 / 空值兜底 / 码值匹配）全在 core 的 `resolveTableCellDisplay`，
     * 本端只负责把结果包成 Element UI 的 `el-tag` —— 与 vue3（ElTag）/ antdv（a-tag）
     * 的差异只在标签组件本身。
     *
     * Element UI 的 tag type 没有 'primary'（缺省即主色），故 'primary' 映射为不传 type。
     */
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
          return hb('el-tag', { props: { type: tagType === 'primary' ? '' : tagType } }, text)
        },
      }
    }

    /**
     * W3-2：列筛选 → 本地筛选谓词（三端同规，比较语义在 core `table-filter.ts`）。
     *
     * Element UI 的 `filter-method(value, row, column)` 与 vue3 同形，这里只做签名适配；
     * 分组列递归（筛选按钮挂在子列上）。自定义 `filterMethod` 原样透传。
     */
    const withColumnFilters = (col: TableColumn): TableColumn => {
      if (Array.isArray(col.groups) && col.groups.length) {
        return { ...col, groups: col.groups.map(withColumnFilters) }
      }
      if (typeof col.filterMethod === 'function' || !hasColumnFilters(col)) return col
      const local = buildColumnFilterMethod(col)
      if (!local) return col
      return {
        ...col,
        filterMethod: (value: unknown, row: Record<string, unknown>) => local(value, row),
      }
    }

    const filteredColumns = computed(() => {
      // 列级 permissionValue 与 hidCol 同层过滤：无权限的列直接不渲染（声明了门但宿主没配 permission() 时按 fail-closed 拒绝）。
      const originals = columnRowList.value.filter((item) => !item.hidCol && checkPermission(item.permissionValue))
      const list = originals.map((el) => {
        const col = withColumnFilters(withDataOptions(withAutoFilters({ ...el } as TableColumn)))
        // 已有自定义单元格（dataOptions 注入的 render / 用户 render / 插槽）时不注入 formatter：
        // 三端引擎都按 render > slot > formatter 取用，注入的 formatter 永远轮不到，只会误导排错。
        if (
          col.prop !== 'operate' &&
          col.key !== 'operate' &&
          (col.prop || col.key) &&
          !hasCustomCell(col)
        ) {
          col.formatter = (row: Record<string, unknown>) => {
            // 用 ?? 避免把 0/false 等假值塌缩成 '-'；用 getNestedValue 支持嵌套 prop（a.b.c）（对齐 vue3）
            const value = getNestedValue(row, col.prop as string) ?? getNestedValue(row, col.key as string)
            if (value == null || value === '') {
              return (col.emptyPlaceholder as string) || '-'
            }
            return value as string
          }
        }

        if ((col.prop === 'operate' || col.key === 'operate') && col.btns && !col.render) {
          col.render = (_h: any, { row }: { row: Record<string, unknown> }) => {
            return h('div', [
              col.btns
                ?.filter((btn: any) => {
                  if (!checkPermission(btn.permissionValue)) return false
                  if (typeof btn.hidden === 'function') return !btn.hidden(row)
                  return !btn.hidden
                })
                .map((btn: any) =>
                  // Element UI text 按钮：type="text" 而非 text 属性
                  h(
                    'el-button',
                    {
                      props: {
                        type: 'text',
                      },
                      attrs: {
                        // data-btn-type 保留为外部样式钩子
                        ...(btn.type ? { 'data-btn-type': btn.type } : {}),
                      },
                      // 语义色内联复刻 vue3 的 (text + type) 着色，弥补 Element UI v2 的 type 互斥限制
                      style: OPERATION_BTN_TYPE_COLOR[btn.type as string]
                        ? { color: OPERATION_BTN_TYPE_COLOR[btn.type as string] }
                        : undefined,
                      on: {
                        // 行内按钮的点击不是「行点击」：Element UI 的 el-table 同样会在
                        // 按钮点击后继续派发 row-click，宿主在 @row-click 里打开另一个弹窗
                        // 会把本次按钮动作顶掉（旗舰案例「点驳回出现查看弹窗」）。
                        click: (e: Event) => {
                          e.stopPropagation()
                          btn.clickEvent?.(row)
                        },
                      },
                    },
                    btn.name
                  )
                ),
            ])
          }
        }

        return col
      })

      // 当所有列都设置了固定 width 且没有 minWidth 时，把最后一个非固定列的 width 转为 minWidth
      const allFixedWidth = list.length > 0 && list.every((col) => col.width && !col.minWidth)
      if (allFixedWidth) {
        let flexIdx = -1
        for (let i = list.length - 1; i >= 0; i--) {
          const col = list[i]
          if (!col.fixed && col.prop !== 'operate' && col.key !== 'operate') {
            flexIdx = i
            break
          }
        }
        if (flexIdx === -1) flexIdx = list.length - 1
        if (flexIdx >= 0) {
          const col = list[flexIdx]
          col.minWidth = col.width
          delete col.width
        }
      }

      // AN-09：前置非数据列（选择 → 序号 → 展开）由 core 单源合成，顺序/宽度与 vue3 / vxe 引擎一致。
      // 已显式声明同类型列（含 hidCol 隐藏列）时不重复注入；合成列没有 prop/key，
      // 因此不参与上面的 formatter 注入，也不参与 width→minWidth 转换（放在最后一步）。
      const leadingColumns = buildLeadingColumns(mergedOptions.value, columnRowList.value)
      return [...leadingColumns, ...list]
    })

    /**
     * 服务端排序（tableOptions.sortParam）：声明才生效，求值全在 core 的 table-sort。
     * 状态只需存一份 —— 请求参数由 queryTableListMethod 这个唯一漏斗合并。
     * 初值来自 defaultSort：它既是首屏排序指示器，也是首次请求的排序参数。
     */
    const serverSort = computed(() => resolveSortParam(tableOptions.value))
    const sortState = ref<TableSortState | null>(seedSortState(tableOptions.value && tableOptions.value.defaultSort))

    /**
     * el-table 分支使用的列：开了服务端排序时 sortable 改成 'custom'
     * （表头照常可点、照常抛 sort-change，但不在本地排当前页）。vxe 分支不走这里。
     */
    const elTableColumns = computed(() => {
      if (!serverSort.value) return filteredColumns.value
      return filteredColumns.value.map((col) =>
        col.sortable ? ({ ...col, sortable: 'custom' } as unknown as TableColumn) : col,
      )
    })

    const tableAttrs = computed(() => {
      const merged = columnBindAttr({ ...defaultOptions, ...tableOptions.value })
      const { align: _align, ...rest } = merged
      const result: Record<string, unknown> = {}
      for (const key in rest) {
        if (!TABLE_INTERNAL_KEYS.has(key)) {
          result[key] = rest[key]
        }
      }
      // 把 Element Plus 语义的 size（large/default/small）映射到 Element UI v2 语义
      // （medium/small/mini），让两套版本同一份 options 渲染出一致的视觉密度。
      // 详见 packages/vue2/src/utils/size.ts。
      if (result.size !== undefined) {
        const mapped = mapSize(result.size)
        if (mapped !== undefined) {
          result.size = mapped
        }
      }
      // Element UI 的 el-table 懒加载回调 prop 叫 load，但我们的公开 API 用 lazyLoad
      // 与 Vue 3 版本保持一致（el-table-v2 中也是 load）。映射后 el-table 的懒加载行为
      //（loadOrToggle → loadData → 用户提供的 lazyLoad 回调）才能正常工作。
      if (typeof tableOptions.value.lazyLoad === 'function') {
        result.load = tableOptions.value.lazyLoad
      }
      return result
    })

    // ─── ResizeObserver 自适应高度 ─────────────
    // heightType / tabHeight 以 computed 传入，运行期修改 options 时能即时生效（此前是原始值快照）。
    const resizeTabHeight = computed(() =>
      tableOptions.value.tabHeight ?? (heightType.value === 'height' ? tableOptions.value.height : undefined)
    )
    const { tableHeight, resizeObservers } = useTableResize(
      tableContainerRef,
      headBarRef,
      tbBtnRef,
      paginationRef,
      {
        heightType,
        tabHeight: resizeTabHeight,
      }
    )

    /**
     * 统一的"延迟重算高度"：等 DOM（分页器 / 工具栏 / EsForm）布局完成后再同步 refs 并重算。
     *
     * 关键场景：httpRequest 异步表格在 onMounted 阶段还没拿到数据，showPagination 仍为 false、
     * 分页器尚未渲染（offsetHeight=0）。此时算出的 tableHeight 少扣了分页器高度 → el-table 偏高，
     * 撞穿 .tableContainer 的 overflow:hidden，把最后一行裁掉；只有等窗口 resize 命中容器 observer
     * 才纠正。数据到达、分页器出现后主动重算即可根除（与 tbBtn 那处 0 高度裁行是同一类问题）。
     */
    const scheduleResize = () => {
      const ht = heightType.value
      if (ht !== 'height' && ht !== 'maxHeight') return
      nextTick(() => {
        if (typeof requestAnimationFrame !== 'undefined') {
          requestAnimationFrame(() => {
            syncDomRefs()
            resizeObservers()
          })
        } else {
          syncDomRefs()
          resizeObservers()
        }
      })
    }

    // 分页器由隐藏→显示（异步数据到达点亮 showPagination，或客户端分页播种）会改变可用高度，
    // 此刻必须重算，否则表格保持"分页器未计入"时的偏大高度而裁掉末行。
    watch(showPagination, () => scheduleResize())

    // 合并 options + fallthrough attrs，供 el-table 使用
    const tableBindAttrs = computed(() => {
      const result: Record<string, unknown> = { ...tableAttrs.value, ...(attrs as any) }
      if (tableOptions.value.rowkey) {
        result.rowKey = tableOptions.value.rowkey
      }
      // 默认排序（AN-10）：options.defaultSort → Element UI 的 `default-sort`，与 vue3 同口径。
      // 目标列的 sortable 由生成器补（见 shared/structured-generator 的 AN-10 分支）：
      // el-table 对**不可排序列**的 default-sort 一律静默忽略。
      if (tableOptions.value.defaultSort) {
        result.defaultSort = tableOptions.value.defaultSort
      }
      // 树表（AI-09 子项③）：options.treeConfig → el-table（Element UI）原生 prop，
      // 与 vue3 同款映射 —— tree-props 仅在自定义子键名时发，expandAll → default-expand-all。
      const treeCfg = tableOptions.value.treeConfig
      if (treeCfg) {
        if (treeCfg.childrenField && treeCfg.childrenField !== 'children') {
          result.treeProps = { children: treeCfg.childrenField }
        }
        if (treeCfg.expandAll) {
          result.defaultExpandAll = true
        }
      }
      if (heightType.value === 'height') {
        result.height = tableHeight.value
      } else if (heightType.value === 'maxHeight') {
        result.maxHeight = tableHeight.value
      }
      // 合并单元格（AI-23）：声明式 mergeConfig → el-table 的 spanMethod。
      // 显式 spanMethod 是 Tier-3 逃生舱、优先级更高（两者并存时告警，不静默覆盖）。
      const mergeCfg = resolveMergeConfig(tableOptions.value)
      if (mergeCfg) {
        if (typeof result.spanMethod === 'function') {
          console.warn('[es-plus] 同时设置了 tableOptions.spanMethod 与 mergeConfig —— 显式 spanMethod 生效，mergeConfig 被忽略。')
        } else {
          result.spanMethod = buildRowSpanMethod(
            mergeCfg.rowsBy,
            effectiveDataSource.value as Record<string, unknown>[],
          )
        }
      }
      return result
    })

    // ─── 选择逻辑 ──────────────────────────────
    const {
      multipleSelection,
      handleSelectionChange,
      initSelection,
      clearAllSelection: clearAllSelectionInternal,
    } = useTableSelection(tableOptions.value.rowkey, tableOptions.value.cachePageSelection)

    const handleTableSelectionChange = (val: Record<string, unknown>[]) => {
      handleSelectionChange(val, paginationConfig.value.current || 1)
    }

    // ─── 请求失败统一暴露（对齐 vue3） ─────
    // 所有请求失败路径（onMounted / visibleShow 的 fire-and-forget 自动加载，
    // 以及 httpRequestInstance 内部 queryTableListMethod 的 fail 回调）都经此暴露：
    // 写入 requestError（可 expose 供外部读取）+ emit('request-error')。
    // 命令式调用者（EsForm 查询/重置、EsCrudPage.refresh、翻页）拿到的 rejected
    // Promise 由各自 `.catch(() => {})` 兜底，避免 unhandled rejection；
    // 成功路径会在 httpRequestInstance 内清空 requestError。
    const requestError = ref<unknown>(null)
    const surfaceRequestError = (err: unknown) => {
      requestError.value = err
      emit('request-error', err)
    }

    // ─── Watchers ─────────────────────────────
    watch(visibleShow, async (val, oldVal) => {
      if (val && val !== oldVal) {
        if (tableOptions.value.actionUrl && !isVxeProxyMode.value) {
          // fail 回调已经 surfaceRequestError，这里只需吞掉 rejection 防 unhandled
          await httpRequestInstance().catch(() => {})
        }
        if (isVxeEngine.value) {
          vxeEngineRef.value?.doLayout?.()
        } else {
          ;(tableRef.value as any)?.doLayout?.()
        }
      }
    })

    let lastPaginationStr = JSON.stringify(props.pagination || {})
    if (props.pagination && Object.keys(props.pagination).length) {
      paginationConfig.value = { ...paginationConfig.value, ...props.pagination }
      showPagination.value = (props.pagination as PaginationConfig).total !== undefined
    }
    // 入站：同步外部 pagination prop 到内部 paginationConfig（值比较守卫，避免与出站 emit 形成回环）
    watch(
      () => props.pagination,
      (val: PaginationConfig) => {
        const str = JSON.stringify(val || {})
        if (str === lastPaginationStr) return
        lastPaginationStr = str
        paginationConfig.value = { ...paginationConfig.value, ...val }
        showPagination.value = val.total !== undefined
      }
    )

    /**
     * 值比较后再回传父组件（支持 :pagination.sync / v-model:pagination）。
     *
     * 仅当分页状态相对"上次已同步值"确有变化时才 emit，并同步刷新 lastPaginationStr；
     * 这样随后 .sync 写回 props.pagination 时，入站 watcher 命中 str === lastPaginationStr 而 no-op，
     * 从值层面切断 Vue2.6 + composition-api 下 .sync 的响应式反馈回环（旧版正因此回环才移除该 emit）。
     */
    const emitPaginationUpdate = () => {
      const str = JSON.stringify(paginationConfig.value)
      if (str === lastPaginationStr) return
      lastPaginationStr = str
      emit('update:pagination', paginationConfig.value)
    }

    // 内建客户端分页：初始播种 total/showPagination，并在 dataSource 长度变化时
    // 自动回填 total 与边界回收（当前页超范围则回退）。当前页切片由 effectiveDataSource 派生。
    syncLocalPagination()
    watch(
      () => (Array.isArray(props.dataSource) ? props.dataSource.length : 0),
      () => syncLocalPagination()
    )

    // 兼容性修复：移除 deep，仅监听数组引用变化即可触发 selection 重置。
    // M-6: vxe 引擎模式下不调用 initSelection（tableRef.value 为 null，且 vxe 自管选择状态）
    // 跨页选择记忆：监听 effectiveDataSource（渲染中的真实数据）而非 props.dataSource。
    // httpRequest 模式下数据落在内部 tableData（Vue2 已移除 update:dataSource 回传，
    // props.dataSource 恒为空），只有监听 effectiveDataSource 才能在翻页加载后触发
    // restoreSelectionForPage 勾选回来。
    watch(
      effectiveDataSource,
      (val) => {
        if (isVxeEngine.value) return
        initSelection(val, tableRef.value)
      }
    )

    onMounted(() => {
      // 立即同步一次 vm.$refs 到 setup 中的 ref 变量
      syncDomRefs()
      if (isRequestConf.value && tableOptions.value.isInitRun !== false && !isVxeProxyMode.value) {
        httpRequestInstance().catch(() => {})
      }
      // 等待所有子元素（含 pagination / EsForm）挂载完成后再同步并重算高度。
      nextTick(() => {
        syncDomRefs()
        // eslint-disable-next-line no-unused-expressions
        isFormInstance.value
        if (typeof requestAnimationFrame !== 'undefined') {
          requestAnimationFrame(() => {
            syncDomRefs()
            resizeObservers()
          })
        } else {
          resizeObservers()
        }
      })
    })

    // ─── 请求逻辑 ──────────────────────────────
    const getListenToCallBack = (eventName: string, params: unknown) => {
      const cb = tableOptions.value.listenToCallBack
      if (!cb) return undefined
      const fn = getCallback(cb as any, eventName)
      if (typeof fn === 'function') return fn(params)
      return undefined
    }

    const formatConfigOut = (row: Record<string, unknown> | unknown[], keyList: string[]) => {
      // 裸数组响应：直接作为表格数据（total = 长度）。此前数组响应会得到空表。
      if (Array.isArray(row)) {
        if (keyList.includes('tableData')) {
          tableData.value = row as Record<string, unknown>[]
          hasRequested.value = true
          if (keyList.includes('total')) {
            paginationConfig.value = { ...paginationConfig.value, total: row.length }
            showPagination.value = true
          }
        }
        return
      }
      const cf = configTableField.value as Record<string, unknown>
      if (isObject(cf) && Object.keys(cf).length) {
        // 累积所有 pagination 字段更新，最后一次性整体替换 paginationConfig.value，
        // 避免直接 paginationConfig.value[key] = x 触发多次 setter / 多轮渲染。
        const paginationPatch: Record<string, unknown> = {}
        Object.entries(cf).forEach(([key, value]) => {
          const isKeyUsed = keyList.includes(key)
          if (!isKeyUsed) return

          const rowData = row[value as string] ?? findValueByKey(row, value as string)
          if (key === 'tableData') {
            tableData.value = Array.isArray(rowData) ? rowData : []
            hasRequested.value = true
          } else {
            paginationPatch[key] =
              typeof rowData === 'number' ? rowData : parseInt(rowData as string, 10) || 0
          }
        })
        if (Object.keys(paginationPatch).length) {
          paginationConfig.value = { ...paginationConfig.value, ...paginationPatch }
          // 服务端返回了 configTableOut 映射的 total 字段，即表示该表启用了服务端分页，
          // 自动点亮分页器 —— 否则未显式传 :pagination 的 httpRequest 表格分页器恒不显示
          // （#2「服务器分页器也无法显示」的根因）。仅置 true，永不隐藏，不影响既有行为。
          if ('total' in paginationPatch) {
            showPagination.value = true
          }
        }
      }
    }

    type QueryTableListCallbacks = {
      // isCurrent=false 表示本次请求已被更新的请求淘汰（序号过期）：调用方应静默丢弃结果，
      // 但仍需让回调把外层 Promise settle，避免调用方 await 永久挂起。
      success?: (res: Record<string, unknown>, isCurrent: boolean) => void
      fail?: (err: unknown, isCurrent: boolean) => void
    }

    const queryTableListMethod = (
      params: Record<string, unknown>,
      options: QueryTableListCallbacks = {}
    ) => {
      const { success, fail } = options
      // 服务端排序：请求漏斗这一处合并排序参数，首屏 / 翻页 / 边界回退 / 表头重取行为必然一致。
      // 未声明时 buildSortParams 返回 {}，与历史行为逐字节相同。
      const requestParams = { ...params, ...buildSortParams(tableOptions.value, sortState.value) }
      // 抢占序号：同步自增，保证并发调用按发起顺序确定“最新”。
      const ticket = ++requestTicket.value
      const apiParams = (tableOptions.value?.apiParams || {}) as Record<string, any>
      const url = tableOptions.value?.actionUrl || apiParams.url || ''

      // 无 url/apiParams 但配置了直接 httpRequest 时仍可发请求；否则 fail 让 Promise settle
      if ((!url || !Object.keys(apiParams).length) && !tableOptions.value.httpRequest) {
        // 同步配置错误不是“被淘汰请求”，必须按当前请求暴露（isCurrent=true）。
        // 本调用已抢占最新序号：此前若有在途请求，其 finally 会因序号过期而跳过收起 loading，这里补收。
        if (ticket === requestTicket.value) loadingStatus.value = false
        if (typeof fail === 'function') fail(new Error('no url/apiParams configured'), true)
        return
      }

      // Vue 2 中响应式对象天然是 plain object，无需 toRaw / unref
      const formObj = isFormInstance.value as any
      const formData =
        formObj && formObj.props && formObj.props.model
          ? { ...formObj.props.model }
          : getListEntry.value || {}

      const fnParams = getListenToCallBack('beforeRequest', {
        ...formData,
        ...requestParams,
        ...(apiParams.model || {}),
      })
      const finalParams = isObject(fnParams)
        ? fnParams
        : { ...formData, ...(apiParams.model || {}), ...requestParams }
      const requestOption = { ...(apiParams.options || {}) }
      if (apiParams?.method) {
        requestOption.method = apiParams?.method
      }

      const requestHandler = async (requestFn: Function) => {
        // 不再用 loadingStatus 当互斥锁：并发请求各自持有序号，由序号决定谁的结果生效。
        loadingStatus.value = true
        let isCurrent = false
        try {
          const res = await requestFn({
            url,
            formParams: finalParams,
            headers: apiParams.headers || {},
            ...requestOption,
            ...requestParams,
          })
          isCurrent = ticket === requestTicket.value
          const responseData = getListenToCallBack('afterResponse', res) || res
          // 空 / 非对象响应（204、拦截器 return undefined、原始值）以及数组响应也要调用 success ——
          // httpRequestInstance 的 Promise 只在 success/fail 中 settle，否则表格加载永久挂起。
          // 非对象 / 空响应归一为 {}：本地 formatConfigOut 得到空结果（清空行、total 归 0），
          // 这是有意的取舍（不再挂起，代价是 204 会被当作空列表）。数组响应同样会 settle，
          // 但表格本地映射没有数组直传分支，会渲染为空表。
          if (typeof success === 'function') {
            const normalized = responseData && (isObject(responseData) || Array.isArray(responseData))
              ? responseData
              : {}
            success(normalized as Record<string, unknown>, isCurrent)
          }
        } catch (e) {
          isCurrent = ticket === requestTicket.value
          if (typeof fail === 'function') {
            fail(e, isCurrent)
          }
        } finally {
          // 只有最新请求才负责收起 loading；被淘汰请求不得清掉仍在途的最新请求的加载态。
          if (ticket === requestTicket.value) loadingStatus.value = false
        }
      }

      if (tableOptions.value.httpRequest) {
        requestHandler(tableOptions.value.httpRequest as Function)
      } else {
        // 回落顺序：注入的 $esPlusTable.$httpRequest（更具体）→ core 的全局解析。
        // 后者必须走 resolveHttpRequest：它同时认顶层 `httpRequest`（core 权威字段，
        // 也是文档推荐写法）与 `EsTable.methods.$httpRequest`。此前这里只看注入值，
        // 于是「只配 app.use(EsPlus, { httpRequest })」的应用里，独立 es-table 直接报
        // "no httpRequest configured" —— 与同配置下 EsForm 的远端下拉、自由的
        // httpRequest() 三端不一致。
        const resolved =
          ($esPlusTable.httpRequest as Function | undefined) ||
          ($esPlusTable.$httpRequest as Function | undefined) ||
          (resolveHttpRequest(getGlobalConfig()) as Function | null) ||
          undefined
        if (resolved) {
          requestHandler(resolved)
        } else {
          // 无任何请求函数 → fail 让 Promise settle，避免挂起（isCurrent=true，非淘汰请求）
          if (ticket === requestTicket.value) loadingStatus.value = false
          if (typeof fail === 'function') fail(new Error('no httpRequest configured'), true)
        }
      }
    }

    const httpRequestInstance = (
      model?: Record<string, unknown>,
      reqOptions?: { keepPage?: boolean }
    ) => {
      // 是否保留当前页码：本次调用显式传入的 keepPage 优先，其次回退到表级
      // refetchKeepPage（默认 false，向后兼容）。查询/重置按钮会显式传 keepPage:false，
      // 使「查询」始终回到第 1 页（搜索语义），不受 refetchKeepPage 影响。
      const keepPage = resolveKeepPage(reqOptions?.keepPage, tableOptions.value?.refetchKeepPage)
      // vxe proxy mode：vxe 的 proxyConfig 接管请求层，ES-Plus 直接委托给 vxe 的内置查询触发器。
      // 'reload' 会回到第 1 页（搜索语义），'query' 保留当前页——须按 keepPage 派发，
      // 否则查询/重置（keepPage:false）在 vxe 模式下会停留在当前页（对齐 vue3/antdv）。
      if (isVxeProxyMode.value) {
        ;(vxeEngineRef.value?.getTableRef?.() as any)?.commitProxy?.(keepPage ? 'query' : 'reload')
        return Promise.resolve()
      }
      return new Promise((resolve, reject) => {
        if (!keepPage) {
          paginationConfig.value = { ...paginationConfig.value, current: 1 }
        }
        queryTableListMethod(
          {
            ...(model || {}),
            pageIndex: paginationConfig.value.current,
            pageSize: paginationConfig.value.pageSize,
          },
          {
            success: (res, isCurrent) => {
              // 被更新的请求淘汰：静默丢弃结果并 settle，不写数据、不清错、不回滚页码。
              if (!isCurrent) {
                resolve(undefined)
                return
              }
              // 成功即清空上一次自动加载留下的错误状态（对齐 vue3）
              requestError.value = null
              formatConfigOut(res, ['total', 'tableData'])
              emitPaginationUpdate()
              // 分页边界回退：保留页模式下，若拉取后当前页已无数据且非首页
              //（如删除了本页最后一条），回退到最后一个有效页并再次拉取。
              const { shouldRollback, maxPage } = computeBoundaryRollback({
                keepPage,
                rowCount: tableData.value?.length ?? 0,
                current: paginationConfig.value.current,
                total: paginationConfig.value.total,
                pageSize: paginationConfig.value.pageSize,
              })
              if (shouldRollback) {
                // 仅在页码确实需要回退时递归一次，避免死循环。
                // 递归调用会自增 requestTicket，自动接管“最新请求”身份：
                // 外层请求的 finally 因序号过期不会复位 loadingStatus，由递归请求负责收起。
                paginationConfig.value = { ...paginationConfig.value, current: maxPage }
                queryTableListMethod(
                  { ...(model || {}), pageIndex: maxPage, pageSize: paginationConfig.value.pageSize },
                  {
                    success: (res2, isCurrent2) => {
                      if (!isCurrent2) {
                        resolve(undefined)
                        return
                      }
                      formatConfigOut(res2, ['total', 'tableData'])
                      emitPaginationUpdate()
                      emit('pagination-current-change', paginationConfig.value)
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

    const changePageIndexRequest = () => {
      queryTableListMethod(
        {
          pageIndex: paginationConfig.value.current,
          pageSize: paginationConfig.value.pageSize,
        },
        {
          success: (res, isCurrent) => {
            // 页码已被后续翻页更新时丢弃本次旧页响应，否则数据会回跳到旧页。
            if (!isCurrent) return
            formatConfigOut(res, ['total', 'tableData'])
            emitPaginationUpdate()
            emit('pagination-current-change', paginationConfig.value)
          },
          // 翻页失败同样经统一暴露（对齐 F2）。
          // 被淘汰请求的失败不暴露（避免快速翻页时误报 request-error）。
          fail: (err, isCurrent) => {
            if (isCurrent) surfaceRequestError(err)
          },
        }
      )
    }

    const changePageSizeRequest = () => {
      queryTableListMethod(
        {
          pageIndex: paginationConfig.value.current,
          pageSize: paginationConfig.value.pageSize,
        },
        {
          success: (res, isCurrent) => {
            if (!isCurrent) return
            formatConfigOut(res, ['total', 'tableData'])
            emitPaginationUpdate()
          },
          fail: (err, isCurrent) => {
            if (isCurrent) surfaceRequestError(err)
          },
        }
      )
    }

    const handleSizeChange = (size: number) => {
      paginationConfig.value = { ...paginationConfig.value, pageSize: size, current: 1 }
      if (isRequestConf.value) {
        changePageSizeRequest()
      } else {
        emitPaginationUpdate()
        emit('size-change', paginationConfig.value, size)
      }
    }

    const handleIndexChange = (val: number) => {
      paginationConfig.value = { ...paginationConfig.value, current: val }
      if (isRequestConf.value) {
        changePageIndexRequest()
      } else {
        emitPaginationUpdate()
        emit('pagination-current-change', paginationConfig.value)
      }
    }

    /**
     * 表头排序变化（el-table 与 vxe 都汇到这里）。
     *
     * 服务端排序（tableOptions.sortParam）声明后：写入状态 → 保留当前页重取。
     * 只有状态真的变了才重取 —— 三个引擎在挂载时都会为 defaultSort 回抛一次
     * sort-change，那一次与初值等价，不能变成第二次请求。
     */
    const changeTableSort = (payload: Record<string, unknown>) => {
      const next = toTableSortState(payload as { prop?: unknown; order?: unknown; column?: unknown })
      if (serverSort.value && next) {
        const changed = !sameSortState(sortState.value, next)
        sortState.value = next
        if (changed) {
          // 排序是「同一批数据的另一种顺序」，不把用户踢回第 1 页（与 a-table 的 change 语义一致）
          httpRequestInstance(undefined, { keepPage: true }).catch(() => {})
        }
      }
      emit('change-table-sort', payload)
    }

    // vxe 的 sort-change 与 el-table 的语义一致（prop / order），汇到同一处理器：
    // 服务端排序时同样要「写状态 + 保留当前页重取」，否则 vxe 分支点表头不动数据。
    const handleVxeSortChange = (sortInfo: { column: Record<string, unknown>; prop: string; order: string | null }) => {
      changeTableSort(sortInfo as unknown as Record<string, unknown>)
    }

    /**
     * W3-2：列筛选变化归一成 `{ prop, values }`（三端同形）。
     *
     * Element UI 的原始载荷键是 `columnKey || 内部列 id`（未设 columnKey 时是数字），
     * 宿主无法映射回字段；`column-item` 已把 columnKey 固定为 `prop || key`。
     * 模板上 `v-on="elTableListeners()"` 已剔除 `$listeners` 里的同名监听，
     * 保证宿主只收到归一形态一次。
     */
    const handleColumnFilterChange = (raw: Record<string, unknown>) => {
      if (!raw || typeof raw !== 'object') return
      for (const [key, value] of Object.entries(raw)) {
        const col = columnRowList.value.find(
          (c) => (c.prop || c.key) === key || c.key === key
        )
        emit('filter-change', {
          prop: columnFilterKey(col ?? ({} as TableColumn)) || key,
          values: Array.isArray(value) ? value : [],
        })
      }
    }

    /**
     * el-table 的宿主监听器透传表：去掉原生的 `filter-change`（载荷键是内部列 id），
     * 由上面的归一处理器 + 显式 `@filter-change` 重新派发。其余事件原样透传。
     *
     * 用**函数**而非 computed：Vue 2 的 `$listeners` 不是响应式字段，父组件换监听器时
     * computed 不会重算，函数在每次渲染求值才能始终拿到当前监听器。
     *
     * 模板里必须写成 `v-on="elTableListeners()"`（带括号）：Vue 2 的 `v-on` 无参数形态
     * 走 `bindObjectListeners`，收到函数会告警「expects an Object value」并把**整份监听器
     * 丢弃**（生产环境无告警）。
     */
    const elTableListeners = () => {
      const all = ((instance.proxy as any)?.$listeners || {}) as Record<string, unknown>
      const rest: Record<string, unknown> = { ...all }
      delete rest['filter-change']
      // 行内按钮/输入上的点击不是「行点击」（三端同一判据，见 core dom-interactive）。
      // el-table 的 row-click 载荷是 (row, column, event)。
      const rowClick = rest['row-click'] as
        | ((row: any, column: any, event: Event) => void)
        | undefined
      if (typeof rowClick === 'function') {
        rest['row-click'] = (row: any, column: any, event: Event) => {
          if (isInteractiveEventTarget(event?.target)) return
          rowClick(row, column, event)
        }
      }
      return rest
    }

    /**
     * vxe 分支的监听器透传：与 el-table 同一道「交互控件不算行点击」的闸。
     * vxe 的 row-click 载荷是 (row, event)，这里按「参数里找 Event」兼容两种签名。
     */
    const vxeListeners = () => {
      const all = ((instance.proxy as any)?.$listeners || {}) as Record<string, unknown>
      const rest: Record<string, unknown> = { ...all }
      const rowClick = rest['row-click'] as ((...args: any[]) => void) | undefined
      if (typeof rowClick === 'function') {
        rest['row-click'] = (...args: any[]) => {
          const event = args.find((a) => a instanceof Event) as Event | undefined
          if (isInteractiveEventTarget(event?.target)) return
          rowClick(...args)
        }
      }
      return rest
    }

    // ─── 提供给子组件的实例 ────────────────────
    // P5: vxe 引擎下 tableRef 为 null，需委托给 vxeEngineRef
    provide(TABLE_CONTEXT_INJECT_KEY, () => ({
      tableRef: isVxeEngine.value ? vxeEngineRef : tableRef,
      toggleSelection: (rows: Record<string, unknown>[]) => {
        if (isVxeEngine.value) {
          if (rows) {
            rows.forEach((row) => vxeEngineRef.value?.toggleRowSelection?.(row))
          } else {
            vxeEngineRef.value?.clearSelection?.()
          }
        } else if (rows) {
          rows.forEach((row) => {
            ;(tableRef.value as any)?.toggleRowSelection?.(row)
          })
        } else {
          ;(tableRef.value as any)?.clearSelection?.()
        }
      },
      clearAllSelection: () => {
        if (isVxeEngine.value) vxeEngineRef.value?.clearSelection?.()
        else clearAllSelectionInternal(tableRef.value)
      },
      refsInstance: () => isVxeEngine.value ? vxeEngineRef.value?.vxeInstance?.() : tableRef.value,
      httpRequestInstance,
    }))

    // ─── 暴露方法（Vue 2 通过 expose 或 return） ──
    // 纯重排列宽/布局（不重新取数），供方法族与逃生舱复用。
    const doLayoutFn = () => {
      if (isVxeEngine.value) vxeEngineRef.value?.doLayout?.()
      else (tableRef.value as any)?.doLayout?.()
    }

    /**
     * 清除选择：**两引擎同义 = 清空全部**（含跨页缓存）。
     *
     * el-table 原生的 `clearSelection()` 只清当前页勾选，跨页缓存里其它页的行还在，
     * 翻回上一页会被 `restoreSelectionForPage` 重新勾上（表现为「清空没生效」）；
     * vxe 的引擎级清空本来就整表清掉。统一成「清空全部」，`clearAllSelection`
     * 保留为同义别名（旧代码在用）。与 vue3 / antdv 同一决定。
     */
    const clearSelectionAll = () => {
      if (isVxeEngine.value) vxeEngineRef.value?.clearSelection?.()
      else clearAllSelectionInternal(tableRef.value)
    }

    const exposed = {
      httpRequestInstance,
      // 最近一次自动加载（onMounted / visibleShow）的错误；成功后清空（对齐 vue3）
      requestError,
      getSelectionRows: () => {
        if (isVxeEngine.value) return vxeEngineRef.value?.getSelectedRows?.() || []
        return multipleSelection.value
      },
      clearSelection: clearSelectionAll,
      clearAllSelection: clearSelectionAll,
      toggleRowSelection: (row: Record<string, unknown>, selected?: boolean) => {
        if (isVxeEngine.value) vxeEngineRef.value?.toggleRowSelection?.(row, selected)
        else (tableRef.value as any)?.toggleRowSelection?.(row, selected)
      },
      // 刷新当前页：保留页码重新取数 + 重排。统一命令式刷新入口。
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
        // 本地/静态：无网络，重排即可（本地分页顺带回收边界并回传父组件）
        syncLocalPagination()
        doLayoutFn()
        return Promise.resolve()
      },
      // 重新加载：回到第 1 页重新取数。搜索/重置语义。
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
        paginationConfig.value = { ...paginationConfig.value, current: 1 }
        syncLocalPagination()
        doLayoutFn()
        return Promise.resolve()
      },
      // 仅重排列宽/布局，不重新取数（旧 refresh 行为的逃生舱）
      doLayout: doLayoutFn,
      scrollToRow: (row: number) => {
        if (isVxeEngine.value) vxeEngineRef.value?.scrollToRow?.(row)
        // noop for el-table in Vue 2
      },
      // ─── vxe 行内编辑 CRUD 转发（对齐 vue3 / antdv）──
      // 引擎已实现全部方法（engines/vxe-engine.vue），此处仅做纯转发。
      // 非 vxe 引擎时返回空数组 / undefined / null，语义与 vue3 一致。
      getUpdateRecords: () => (isVxeEngine.value ? vxeEngineRef.value?.getUpdateRecords?.() ?? [] : []),
      getInsertRecords: () => (isVxeEngine.value ? vxeEngineRef.value?.getInsertRecords?.() ?? [] : []),
      getRemoveRecords: () => (isVxeEngine.value ? vxeEngineRef.value?.getRemoveRecords?.() ?? [] : []),
      revertData: (rows?: Record<string, unknown> | Record<string, unknown>[]) =>
        isVxeEngine.value ? vxeEngineRef.value?.revertData?.(rows) : undefined,
      clearActived: () => (isVxeEngine.value ? vxeEngineRef.value?.clearActived?.() : undefined),
      clearValidate: () => (isVxeEngine.value ? vxeEngineRef.value?.clearValidate?.() : undefined),
      validate: (rows?: Record<string, unknown>[]) =>
        isVxeEngine.value ? vxeEngineRef.value?.validate?.(rows) : undefined,
      // ─── 导出 / 打印转发（对齐 vue3 / antdv）──
      exportData: (opts?: Record<string, unknown>) => {
        if (isVxeEngine.value && typeof vxeEngineRef.value?.exportData === 'function') {
          return vxeEngineRef.value.exportData(opts)
        }
        const cfg = tableOptions.value.exportConfig
        const merged = { ...(cfg && cfg !== true ? cfg : {}), ...(opts || {}) } as Record<string, unknown>
        return exportTableCsv({
          rows: effectiveDataSource.value as Record<string, unknown>[],
          columns: filteredColumns.value as unknown as CsvColumnLike[],
          filename: merged.filename as string | undefined,
          type: merged.type as string | undefined,
        })
      },
      print: (opts?: Record<string, unknown>) =>
        isVxeEngine.value ? vxeEngineRef.value?.print?.(opts) : undefined,
      getPrintHtml: (opts?: Record<string, unknown>) =>
        isVxeEngine.value ? vxeEngineRef.value?.getPrintHtml?.(opts) : undefined,
      vxeInstance: () => (isVxeEngine.value ? vxeEngineRef.value?.vxeInstance?.() : null),
    }

    if (typeof expose === 'function') {
      expose(exposed)
    }

    return {
      // refs
      tableRef,
      tbBtnRef,
      headBarRef,
      paginationRef,
      tableId,
      tableData,
      effectiveDataSource,
      // W3-1：内置空态/加载文案（locale 单源；tableOptions.emptyText 仍是逐表覆盖）。
      // P2-4：用 computed 保留热切换 —— setup() 返回值只求值一次，字符串快照会冻住语言。
      builtinEmptyText: computed(() => resolveBuiltinText('emptyText')),
      builtinLoadingText: computed(() => resolveBuiltinText('loading')),
      // state
      loadStatus,
      paginationConfig,
      formInstance,
      // vxe engine
      isVxeEngine,
      hasVxeToolbar,
      isVxeProxyMode,
      mergedOptions,
      vxeEngineRef,
      // computeds
      tableOptions,
      filteredColumns,
      elTableColumns,
      tableBindAttrs,
      hasDefaultSlot,
      heightType,
      tabHeight,
      slotStyles,
      slotStyleValue,
      slotClassValue,
      slotState,
      showPagination,
      containerStyle,
      paginationStyle,
      layout,
      paginationPageSizes,
      paginationIsSmall,
      paginationBackground,
      paginationPrevText,
      paginationNextText,
      // handlers
      handleTableSelectionChange,
      handleVxeSortChange,
      changeTableSort,
      handleColumnFilterChange,
      elTableListeners,
      vxeListeners,
      handleSizeChange,
      handleIndexChange,
      // exposed methods (also accessible via $refs.tableRef.xxx in Vue 2)
      ...exposed,
      instance,
      resizeObservers,
      tableHeight,
    }
  },
})
</script>

<style lang="scss" scoped>
.el-dp_tables {
  height: auto;
  ::v-deep(.el-table__body-wrapper) {
    height: auto;
  }
}

.table_component {
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-start;
  overflow: hidden;
}

.table_containers {
  flex: 1;
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: space-between;
  flex-direction: column;
  align-items: flex-start;
  position: relative;
}

.pagination_page {
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
}

.btn-slot {
  width: 100%;

  .headerBar {
    box-sizing: border-box;
    // 同分页带：走 token 才跟得上深色主题（接入方未定义时仍是 #fff）
    background-color: var(--es-bg, #fff);
    border-radius: 6px;

    ::v-deep(.el-form-item--small .el-form-item__label) {
      box-sizing: border-box;
    }
  }
}

.tableContainer {
  border-radius: 0px;
  flex: 1;
  // flex 子项默认 min-height: auto（= min-content）会拒绝收缩到比内容还小，
  // 导致表单展开时 el-table prop height 还没更新的那 1-2 帧里
  // .tableContainer 被旧表格内容撑高，把分页栏推出视口然后回弹 —— 视觉上分页栏在跳。
  // min-height:0 + overflow:hidden 让 .tableContainer 严格服从 flex 分配的尺寸，
  // 内部表格尺寸暂时偏大时被裁住而不影响外部布局，分页栏全程稳定。
  min-height: 0;
  overflow: hidden;
  width: 100%;
  display: flex;
  justify-content: space-between;
  flex-direction: column;
  align-items: flex-start;

  .table_inner_containers {
    width: 100%;
  }

  ::v-deep(.el-table__empty-block) {
    width: 100% !important;
    margin: 32px 0;
    font-size: 14px;
    line-height: 1.5715;

    .el-table__empty-text {
      width: auto !important;
    }

    .es-empty-image {
      height: 40px;
      margin-bottom: 8px;

      .es-empty-img-simple-ellipse {
        fill: #f5f5f5;
      }

      .es-empty-img-simple-g {
        stroke: #d9d9d9;
      }

      .es-empty-img-simple-path {
        fill: #fafafa;
      }
    }

    .es-empty-description {
      line-height: 1.5715;
      color: rgba(0, 0, 0, 0.25);
    }
  }

  ::v-deep(.el-tag) {
    height: 20px;
    padding: 0 7px;
    line-height: 20px;
    background: #fafafa;
    border: none;
    border-radius: 4px;

    &.el-tag--info {
      color: rgba(0, 0, 0, 0.85);
    }

    &.el-tag--success {
      color: #52c41a;
      background: #f6ffed;
      border-color: #b7eb8f;
    }
  }
}
</style>
