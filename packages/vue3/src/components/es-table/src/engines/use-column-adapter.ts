import { computed, h, ref, type Ref, type Slots, type VNode } from 'vue'
import { ElCheckbox, ElIcon, ElTooltip } from 'element-plus'
import { synthesizeLeadingColumns } from '@es-plus/core'
import type { TableColumn } from '../../../../types'

export interface VirtualColumn {
  key: string
  dataKey: string
  title: string
  width: number
  fixed?: true | 'left' | 'right'
  sortable?: boolean
  align?: 'left' | 'center' | 'right'
  cellRenderer?: (params: CellRendererParams) => any
  headerCellRenderer?: (params: HeaderCellRendererParams) => any
}

interface CellRendererParams {
  cellData: unknown
  column: VirtualColumn
  columnIndex: number
  rowData: Record<string, unknown>
  rowIndex: number
}

interface HeaderCellRendererParams {
  column: VirtualColumn
  columns: VirtualColumn[]
  columnIndex: number
  headerIndex: number
}

export interface ColumnAdapterOptions {
  multiSelect?: boolean
  snIndex?: boolean
  expand?: boolean
  selectedKeys: Ref<Set<string>>
  allSelected: Ref<boolean>
  indeterminate: Ref<boolean>
  onSelectAll: (val: boolean) => void
  onSelectRow: (rowKey: string, val: boolean) => void
  // 支持 ref/computed：渲染/交互时读取最新 rowkey，避免运行期切换后仍用旧键。
  rowkey: string | Ref<string>
  parentSlots?: Slots
  t?: (key: string) => string
  expandedKeys?: Ref<Set<string>>
  onToggleExpand?: (rowKey: string) => void
  /** 展开后各行的层级（0 = 顶层）。树形数据展开时用于缩进，与 EL 的 depth×indentSize 同义 */
  depths?: Ref<Map<string, number>>
}

const DEFAULT_WIDTH = 150

/** 展开列的列 key —— 引擎摊平数据与列适配器共用同一常量，避免魔法字符串分叉 */
export const EXPAND_COLUMN_KEY = '__expand__'

/** 树形数据每加深一层的缩进像素（EL TableV2 的 indentSize 默认值） */
const INDENT_SIZE = 16

const resolveRowkey = (rowkey: string | Ref<string>): string =>
  typeof rowkey === 'string' ? rowkey : rowkey.value

export function useColumnAdapter(
  columns: Ref<TableColumn[]>,
  options: ColumnAdapterOptions
): Ref<VirtualColumn[]> {
  return computed(() => {
    const result: VirtualColumn[] = []

    // AN-09：开关 → 前置列的判据收敛到 `synthesizeLeadingColumns`（选择 → 序号 → 展开），
    // 与 vxe 适配器和两个默认引擎共用同一份顺序/宽度/去重规则。
    for (const spec of synthesizeLeadingColumns(
      { multiSelect: options.multiSelect, snIndex: options.snIndex, expand: options.expand },
      columns.value
    )) {
      if (spec.type === 'selection') result.push(createSelectionColumn(options))
      else if (spec.type === 'index') result.push(createIndexColumn())
      else result.push(createExpandColumn(options))
    }

    for (const col of columns.value) {
      if (col.type === 'selection') {
        result.push(createSelectionColumn(options, col))
        continue
      }
      if (col.type === 'index') {
        result.push(createIndexColumn(col))
        continue
      }
      if (col.type === 'expand') {
        result.push(createExpandColumn(options, col))
        continue
      }

      if (col.groups && col.groups.length > 0) {
        // el-table-v2 不支持多级表头（children），这里展平子列、父级 group 标题会丢失。
        // DEV 下显式警告，避免"组头文字静默消失"看起来像 bug。
        if (import.meta.env.DEV) {
          console.warn(`[es-plus] virtual engine does not support multi-level headers — group "${col.label}" is flattened into its child columns (group title dropped). Use the standard or vxe engine for grouped headers.`)
        }
        for (const child of col.groups) {
          result.push(adaptColumn(child, options))
        }
      } else {
        result.push(adaptColumn(col, options))
      }
    }

    return result
  })
}

function adaptColumn(col: TableColumn, options: ColumnAdapterOptions): VirtualColumn {
  const key = (col.prop || col.key || '') as string
  const title = col.labelKey && options.t
    ? options.t(col.labelKey as string)
    : (col.label || '') as string

  const width = typeof col.width === 'number'
    ? col.width
    : typeof col.width === 'string'
      ? parseInt(col.width, 10) || DEFAULT_WIDTH
      : typeof col.minWidth === 'number'
        ? col.minWidth
        : typeof col.minWidth === 'string'
          ? parseInt(col.minWidth, 10) || DEFAULT_WIDTH
          : DEFAULT_WIDTH

  const base: VirtualColumn = {
    key,
    dataKey: key,
    title,
    width,
    align: (col.align as VirtualColumn['align']) || 'center',
  }

  if (col.fixed) {
    base.fixed = col.fixed === true ? 'left' : col.fixed as 'left' | 'right'
  }

  if (col.sortable) {
    base.sortable = true
  }

  if (col.render) {
    base.cellRenderer = createRenderCellRenderer(col)
  } else if (col.scopedSlots?.customRender && options.parentSlots) {
    base.cellRenderer = createSlotCellRenderer(col, options.parentSlots)
  // AN-10：契约键 `ellipsis`；`showOverflowTooltip` 是 el-table 的存量写法，一并认。
  } else if (col.ellipsis || (col as any).showOverflowTooltip) {
    base.cellRenderer = createEllipsisCellRenderer(col)
  } else if (col.formatter) {
    base.cellRenderer = createFormatterCellRenderer(col)
  }

  return base
}

function createSelectionColumn(options: ColumnAdapterOptions, col?: TableColumn): VirtualColumn {
  const width = typeof col?.width === 'number' ? col.width
    : typeof col?.width === 'string' ? parseInt(col.width, 10) || 50
    : 50
  const fixed = col?.fixed != null
    ? (col.fixed === true ? 'left' : col.fixed as 'left' | 'right')
    : 'left'
  return {
    key: '__selection__',
    dataKey: '__selection__',
    title: '',
    width,
    fixed,
    align: 'center',
    cellRenderer: ({ rowData }) => {
      const rowKey = String(rowData[resolveRowkey(options.rowkey)] ?? '')
      const checked = options.selectedKeys.value.has(rowKey)
      return h(ElCheckbox, {
        modelValue: checked,
        'onUpdate:modelValue': (val: unknown) => options.onSelectRow(rowKey, Boolean(val)),
        onClick: (e: Event) => e.stopPropagation(),
      })
    },
    headerCellRenderer: () => {
      return h(ElCheckbox, {
        modelValue: options.allSelected.value,
        indeterminate: options.indeterminate.value,
        'onUpdate:modelValue': (val: unknown) => options.onSelectAll(Boolean(val)),
      })
    },
  }
}

function createIndexColumn(col?: TableColumn): VirtualColumn {
  return {
    key: '__index__',
    dataKey: '__index__',
    title: (col?.label as string) || '#',
    width: typeof col?.width === 'number' ? col.width : 60,
    align: 'center',
    cellRenderer: ({ rowIndex }) => h('span', String(rowIndex + 1)),
  }
}

function createExpandColumn(options: ColumnAdapterOptions, col?: TableColumn): VirtualColumn {
  if (col?.render && import.meta.env.DEV) {
    // el-table-v2 没有「详情行」概念（行高由 rowHeight 统一决定，且单元格不支持跨列），
    // 展开区内容无法就地渲染。此前该 render 被静默丢弃 —— 显式警告，
    // 与同级 group 标题被摊平时丢掉的处理一致（见 useColumnAdapter 内的多级表头分支）。
    console.warn(
      '[es-plus] virtual engine cannot render `render` on a `type: "expand"` column — ' +
      'el-table-v2 has no detail-row concept. Only `children` (tree data) is revealed on expand. ' +
      'Use the standard or vxe engine if you need custom expand content.'
    )
  }
  return {
    key: EXPAND_COLUMN_KEY,
    dataKey: EXPAND_COLUMN_KEY,
    title: (col?.label as string) || '',
    width: typeof col?.width === 'number' ? col.width : 50,
    fixed: 'left',
    align: 'center',
    cellRenderer: ({ rowData }) => {
      const rowKey = String(rowData[resolveRowkey(options.rowkey)] ?? '')
      const expanded = options.expandedKeys?.value.has(rowKey) ?? false
      // 树形数据每深一层右移 INDENT_SIZE，与 EL 自身的 depth×indentSize 语义一致
      const depth = options.depths?.value.get(rowKey) ?? 0
      return h('span', {
        class: ['es-virtual-expand-icon', expanded ? 'is-expanded' : ''],
        style: {
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          transition: 'transform 0.2s',
          marginInlineStart: `${depth * INDENT_SIZE}px`,
          transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)',
        },
        onClick: (e: Event) => {
          e.stopPropagation()
          options.onToggleExpand?.(rowKey)
        },
      }, h(ElIcon, { size: 14 }, () => h('svg', {
        viewBox: '0 0 1024 1024',
        width: '1em',
        height: '1em',
      }, h('path', {
        fill: 'currentColor',
        d: 'M384 192v640l384-320z',
      }))))
    },
  }
}

function createRenderCellRenderer(col: TableColumn) {
  return ({ cellData, rowData, rowIndex }: CellRendererParams) => {
    const renderFn = col.render as (h: typeof import('vue')['h'], ctx: any) => VNode
    return renderFn(h, { value: cellData, row: rowData, index: rowIndex })
  }
}

function createSlotCellRenderer(col: TableColumn, parentSlots: Slots) {
  const slotName = (col.scopedSlots as any).customRender as string
  return ({ cellData, rowData, rowIndex }: CellRendererParams) => {
    const slotFn = parentSlots[slotName]
    if (slotFn) {
      return slotFn({ row: rowData, column: col, scope: { row: rowData, $index: rowIndex }, value: cellData })
    }
    return h('span', String(cellData ?? ''))
  }
}

function createEllipsisCellRenderer(col: TableColumn) {
  return ({ cellData, rowData, rowIndex }: CellRendererParams) => {
    let text: string
    if (col.formatter) {
      const formatter = col.formatter as (row: any, column: any, cellValue: any, index: number) => string
      text = String(formatter(rowData, col, cellData, rowIndex) ?? '')
    } else {
      text = String(cellData ?? '')
    }
    return h(ElTooltip, { content: text, placement: 'top', showAfter: 300 }, {
      default: () => h('div', {
        style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
      }, text)
    })
  }
}

function createFormatterCellRenderer(col: TableColumn) {
  const formatter = col.formatter as (row: any, column: any, cellValue: any, index: number) => string
  return ({ cellData, rowData, rowIndex }: CellRendererParams) => {
    const formatted = formatter(rowData, col, cellData, rowIndex)
    return h('span', String(formatted ?? ''))
  }
}
