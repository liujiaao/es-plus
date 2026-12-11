/**
 * ADV 列配置适配器
 *
 * 将 ES-Plus TableColumn 转换为 Ant Design Vue 的 columns 配置。
 * 对齐 @es-plus/vue3 use-column-adapter 的列处理（labelKey/sortable/groups/emptyPlaceholder）。
 */
import { LEADING_COLUMN_DEFAULTS, synthesizeLeadingColumns, buildColumnFilterMethod } from '@es-plus/core'
import type { TableColumn } from '../../../types'

/**
 * 将单个 ES-Plus 列配置转换为 ADV Table 列配置
 * @param col ES-Plus 列配置
 * @param t   i18n 翻译函数（用于 labelKey）
 */
export function adaptColumn(
  col: TableColumn,
  t?: (key: string) => string,
  fallbackKey = 'col_0',
): Record<string, unknown> {
  const advCol: Record<string, unknown> = {}

  // 分组列表头：仅 title + children，不设 dataIndex
  if (col.groups && col.groups.length > 0) {
    const groupTitle = (col.labelKey && t ? t(col.labelKey) : undefined) || col.label
    if (groupTitle) advCol.title = groupTitle
    advCol.children = col.groups.map((child, i) => adaptColumn(child, t, `${fallbackKey}_${i}`))
    advCol._esCol = col
    return advCol
  }

  // a-table 的 `dataIndex` 字符串按**字面键**取值（'user.name' 会被当成顶层键
  // 'user.name'），嵌套字段必须传数组路径；el-table / vxe 都原生支持点号路径。
  // 不转换的话，同一份 prop:'user.name' 在 vue3/vue2 有值、在 antdv 渲染空单元格。
  const boundKey = col.prop || col.key
  advCol.dataIndex =
    typeof boundKey === 'string' && boundKey.indexOf('.') > 0
      ? boundKey.split('.')
      : boundKey
  // key 兜底必须是**确定性**的：此前用 Math.random()，导致既无 key 又无 prop 的列
  // 每次重算（computed 重新求值）都拿到新身份，使 a-table 的列状态（排序/筛选/列宽）
  // 与快照失稳。改用调用方传入的位置路径。
  advCol.key = col.key || col.prop || fallbackKey

  // labelKey 国际化优先，其次 label（对齐 vue3）
  const title = (col.labelKey && t ? t(col.labelKey) : undefined) || col.label
  if (title) advCol.title = title
  if (col.width) advCol.width = col.width
  if (col.minWidth) advCol.minWidth = col.minWidth
  // 默认居中对齐 —— 对齐 vue3/vue2 的 column-item（未显式配置时二者都强制 center）。
  // 此前此处仅在显式传 align 时才设置，落到 a-table 默认的 left；而本包自己的 vxe 引擎
  // 默认 center（use-vxe-column-adapter），造成「同一份配置三端三种对齐」+「同包内两引擎不一致」。
  advCol.align = col.align || 'center'

  // 固定列
  if (col.fixed === true) {
    advCol.fixed = 'left'
  } else if (col.fixed) {
    advCol.fixed = col.fixed
  }

  // 省略号（AN-10）：契约键是 `ellipsis`；`showOverflowTooltip` 是 el-table 的存量写法，
  // 一并认（否则同一份配置在 vue3/vue2 有 tooltip、到 a-table 静默消失）。
  if (col.ellipsis || (col as any).showOverflowTooltip) advCol.ellipsis = true

  // 排序：sortable:'custom'（服务端）与 sortable:true 均映射为 sorter:true，
  // 由 a-table @change 的 sorter 触发服务端排序（对齐 vue3 sortable:'custom'）。
  // 不再用 compare:()=>0 的本地 no-op 排序。
  if (col.sortable) {
    advCol.sorter = true
  }

  // W3-2 列筛选：契约键与 el-table / vxe 端同名同形（filters / filterMultiple / filterMode），
  // 适配到 a-table 的是 `filters` + `filterMultiple` + `onFilter`。比较语义由 core 单源合成，
  // 三端默认都是 equals；自定义 filterMethod 直接当 onFilter 用（签名恰好一致）。
  // 注意 a-table 的列 key 已在上方定成 `col.key || col.prop || fallbackKey`，
  // change 事件里的 `filters` 就以它为键 —— 组件层再映射回 prop。
  if (Array.isArray(col.filters) && col.filters.length > 0) {
    advCol.filters = col.filters.map((f) => ({ text: f.text, value: f.value }))
    advCol.filterMultiple = col.filterMultiple !== false
    const local =
      typeof col.filterMethod === 'function' ? col.filterMethod : buildColumnFilterMethod(col)
    if (local) advCol.onFilter = (value: unknown, record: Record<string, unknown>) => local(value, record)
  }

  // 单元格/表头类名
  if (col.cellClassName) advCol.className = col.cellClassName
  if (col.headerCellClassName) advCol.headerClassName = col.headerCellClassName

  // 保留原始列引用，供 bodyCell 插槽中的自定义渲染使用
  advCol._esCol = col

  return advCol
}

/**
 * 序号列（type:'index' / options.snIndex）→ ADV 列
 *
 * el-table 的 type:'index' 在 ADV 中无原生等价，用 customRender 渲染行序号。
 * @param col ES-Plus 列配置（可选，提供时取其 label/width/align）
 */
export function createSnAdvColumn(col?: TableColumn): Record<string, unknown> {
  // 默认宽度 / 标题取 core 的单一来源（AN-09），避免三端序号列各写一份字面量
  const defaults = LEADING_COLUMN_DEFAULTS.index
  const snCol: Record<string, unknown> = {
    dataIndex: '_sn',
    key: '_sn',
    title: (col?.label as string) || defaults.label,
    width: typeof col?.width === 'number' ? col.width : defaults.width,
    align: col?.align || defaults.align,
    customRender: ({ index }: { index: number }) => index + 1,
  }
  // 冻结列必须转发：antd 的 useColumns 会校验「fixed:'left' 的列必须从第 0 列连续」，
  // 序号列是最常见的第 0 列。若声明了 fixed:'left' 却被适配器丢掉，用户要么看到
  // `Index 0 of columns missing fixed='left' prop` 告警，要么冻结列从第 1 列才生效
  // （2026-12-10 审计：pc /advanced 排序+固定列示例每次加载都刷这条告警）。
  if (col?.fixed === true) snCol.fixed = 'left'
  else if (col?.fixed) snCol.fixed = col.fixed
  return snCol
}

/**
 * 批量列转换（含序号列前置处理、groups 展平）
 *
 * 选择列（type:'selection'）由组件通过 ADV rowSelection 渲染，此处跳过，
 * 不再生成空 dataIndex 列（对齐 vue3 type:'selection' 约定）。
 */
export function adaptColumns(
  columns: TableColumn[],
  options: {
    snIndex?: boolean
    t?: (key: string) => string
  } = {},
): Record<string, unknown>[] {
  const result: Record<string, unknown>[] = []

  // 序号列（options.snIndex 注入；已存在 type:'index' 列时跳过，避免重复）—— 判据走 core 单源
  for (const spec of synthesizeLeadingColumns({ snIndex: options.snIndex }, columns)) {
    if (spec.type === 'index') result.push(createSnAdvColumn())
  }

  for (const [i, col] of columns.entries()) {
    // 选择列：ADV 通过 rowSelection 渲染，跳过
    if (col.type === 'selection') continue
    // 展开列：ADV 通过 expandedRowRender 整行渲染，不作为数据列（对齐 vxe/vue3）
    if (col.type === 'expand') continue
    // 序号列：type:'index' 等价 options.snIndex
    if (col.type === 'index') {
      result.push(createSnAdvColumn(col))
      continue
    }
    // 普通列（含 groups → children 递归）
    result.push(adaptColumn(col, options.t, `col_${i}`))
  }

  return result
}
