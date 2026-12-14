// Auto-generated from vue3/src/types/index.ts
// Do not edit manually — run "npm run bundle-types" to update

import type { VNode, RenderFunction } from 'vue'
import type { FormItemProps, FormProps, ButtonProps } from 'element-plus'
import type {
  ListenToCallBack as CoreListenToCallBack,
  FormDataOption,
  TableColumnDataOption,
  ColumnFilterMode,
  TableColumnFilterOption,
  VxeEditRender,
  VxeEditConfig,
  VxeExportConfig,
  VxeToolbarConfig,
  VxeColumnConfig,
  VxeKeyboardConfig,
  VxeMouseConfig,
  VxeValidConfig,
  VxeFooterMethod,
  VxeTreeConfig,
  VxeProxyConfig,
  VxeExpandConfig,
  VxeSeqConfig,
  EsTableGlobalConfig,
  EsFormGlobalConfig,
  LocaleOption,
  BuiltinMessages,
} from '@es-plus/core'

export type {
  FormDataOption,
  TableColumnDataOption,
  ColumnFilterMode,
  TableColumnFilterOption,
  VxeEditRender,
  VxeEditConfig,
  VxeExportConfig,
  VxeToolbarConfig,
  VxeColumnConfig,
  VxeKeyboardConfig,
  VxeMouseConfig,
  VxeValidConfig,
  VxeFooterMethod,
  VxeTreeConfig,
  VxeProxyConfig,
  VxeExpandConfig,
  VxeSeqConfig,
}

/**
 * 显隐算子 / 声明式条件 —— 与 core `types.ts` 的同名类型结构一致。
 *
 * 与 `FormItemOption` 一样，本文件是 core 契约的**框架特化副本**（渲染器契约
 * 各自声明、形状兼容）。此处只多一条约束：条件里**不得**出现函数，它是纯 JSON。
 */
export type FieldHiddenOp = 'eq' | 'ne' | 'in' | 'nIn' | 'empty' | 'notEmpty' | 'truthy' | 'falsy'
export interface FieldHiddenCondition {
  /** model 字段路径（支持 `user.name`），条件成立时隐藏该字段 */
  field: string
  op?: FieldHiddenOp
  value?: unknown
}

/**
 * 表达式算子（闭集）—— 与 core `expr.ts` 的 `EXPR_OPS` 同源。
 * 表达式是**纯 JSON**（JSONLogic 形态），用于旧 8 算子表达不了的谓词（OR / 序关系 / 嵌套 not）。
 */
export type FieldHiddenExprOp =
  | 'var'
  | '=='
  | '!='
  | '>'
  | '>='
  | '<'
  | '<='
  | 'in'
  | 'nin'
  | 'empty'
  | 'notEmpty'
  | 'truthy'
  | 'falsy'
  | 'and'
  | 'or'
  | 'not'
  | 'if'

/** JSON 表达式节点（AI-16 超集）：`{ var: 'status' }` 或 `{ '==': [{ var: 'status' }, 'pending'] }`。 */
export interface FieldHiddenExprNode {
  var?: string
  [op: string]: unknown
}

/** `isHidden` 的表达式形态：单节点或节点数组。 */
export type FieldHiddenExpr = FieldHiddenExprNode | FieldHiddenExprNode[]

/**
 * 字段联动 fulfillment（AI-07）—— 与 core `types.ts` 的同名类型结构一致，纯 JSON。
 *
 * `dataOptions` 是**字面量选项数组**（非表达式：AI-16 DSL 无对象字面量），
 * `required` / `disabled` / `value` 是表达式节点（`value` 存在时 `dependencies` 必填）。
 */
export interface FieldReactionFulfill {
  dataOptions?: FormDataOption[]
  required?: FieldHiddenExprNode
  disabled?: FieldHiddenExprNode
  value?: FieldHiddenExprNode
}

/** 字段联动规则（AI-07）：`when` 门控，`fulfill` 提供派生结果。 */
export interface FieldReaction {
  dependencies?: string[]
  when?: FieldHiddenExprNode
  fulfill: FieldReactionFulfill
}

export interface FormItemOption {
  prop: string
  label: string
  labelKey?: string
  formtype?: 'Input' | 'InputNumber' | 'Select' | 'DatePicker' | 'TimePicker' | 'Slider' | 'ColorPicker' | 'Transfer' | 'Cascader' | 'TreeSelect' | 'Autocomplete' | 'Radio' | 'Checkbox' | 'Switch' | 'Rate' | 'Upload'
  span?: number
  /** 分组键（P1-3）：与 `layoutFormProps.layout.groups[].key` 对应 */
  group?: string
  /**
   * 嵌套对象字段（P1-3 第二期，只支持一层）：本字段成为整行标题，子字段渲染在其下。
   * 子字段 prop 为相对路径时自动拼成 `<父 prop>.<子 prop>`；容器自身不绑定数据。
   * 摊平规则见 core `flattenFormItems`。
   */
  children?: FormItemOption[]
  /** Shortcut: auto-injected into attrs.placeholder */
  placeholder?: string
  /** 详情模式（EsForm mode="detail"）下空值的展示文本，默认 '-' */
  emptyPlaceholder?: string
  /** Shortcut: auto-injected into attrs.clearable */
  clearable?: boolean
  /** Shortcut: auto-injected into attrs.filterable (Select/Cascader searchable) */
  filterable?: boolean
  /** Shortcut: auto-injected into attrs.disabled */
  disabled?: boolean
  attrs?: Record<string, unknown>
  /**
   * 透传给输入控件的组件 props。
   * - 与 `attrs` 的区别：`props` 是组件声明 props，`attrs` 是宽松透传
   * - Vue 3 适配器中 `props` 与 `attrs` 会被合并后一起透传给 Element Plus 组件
   * - 兼容 es-eui 既有约定（formItemList 中可同时使用 attrs / props）
   */
  props?: Record<string, unknown>
  /**
   * 透传给输入控件的事件监听器。
   * 键名用组件事件名（如 `change`、`update:modelValue`），适配器会转换成 Vue 3
   * `h()` 需要的 `onXxx` 形式；已写成 `onXxx` 的键名原样透传。
   */
  on?: Record<string, unknown>
  dataOptions?: FormDataOption[]
  /**
   * 动态显隐判断：返回 true 表示**隐藏**该字段。
   *
   * - 函数形态：原生用法
   * - 声明式形态：单条件或条件数组（AND，纯 JSON），由 core `normalizeFormItem`
   *   在运行时编译为函数 —— 故渲染层只需照旧调用 `isHidden`
   */
  isHidden?:
    | FieldHiddenCondition
    | FieldHiddenCondition[]
    | FieldHiddenExpr
    | ((model: Record<string, unknown>, item: FormItemOption, formProps: FormProps) => boolean)
  /** 字段联动（AI-07）：声明式规则数组，纯 JSON、无回调；由 core `reactions.ts` 求值。 */
  reactions?: FieldReaction[]
  render?: (h: RenderFunction, model: Record<string, unknown>, ctx: { row: FormItemOption; index: number }) => VNode | string
  apiParams?: ApiParams
  /** Whether to auto-load API data on init, default true; set false to load manually via formItmeRequestInstance */
  isInitRun?: boolean
  callOptionListFormat?: (data: unknown[]) => unknown[]
  /** Custom HTTP request method override */
  httpRequest?: (params: Record<string, unknown>) => Promise<unknown>
  /**
   * Callback mapping. Supports readable names (recommended) and legacy abbreviations:
   * - responseTransform (recommended) / crtn (deprecated)
   * - beforeRequest (recommended) / brcb (deprecated)
   * - afterResponse (recommended) / qrcb (deprecated)
   */
  listenToCallBack?: CoreListenToCallBack | Record<string, (params: unknown) => unknown>
  components?: Record<string, unknown>
  /**
   * 表单项是否必填（与 rules 二选一）
   * 与 `formItemOptions.required` 同时存在时，**`formItemOptions` 优先**
   */
  required?: boolean
  /**
   * 校验规则（透传给 el-form-item 的 rules）
   * 与 form 级 rules 是叠加关系（本字段规则在前，消息优先）；
   * 与 `formItemOptions.rules` 同时存在时，**`formItemOptions` 优先**
   */
  rules?: Array<Record<string, unknown>>
  /**
   * 表单项布局配置（透传给 el-form-item）
   * 其中的 `required` / `rules` 优先于本类型上的同名字段
   */
  formItemOptions?: Record<string, unknown>
  width?: number | string
  /**
   * 字段级权限编码（配合全局 `permission` 函数过滤）：无权限时整个表单项不渲染
   * （在 es-form 的 `formItemListFilter` 里与 `isHidden` 同层过滤）。
   */
  permissionValue?: string
  [key: string]: unknown
}

export interface ApiParams {
  url: string
  method?: string
  headers?: Record<string, string>
  model?: Record<string, unknown>
  options?: Record<string, unknown>
  /**
   * 字段映射别名：把远端返回项映射成 `{ label, value }`。
   *
   * 由 @es-plus/core 的 getEveryFormQueryField 统一实现（三端共用同一条路径），
   * 但此前本端类型漏声明 —— 照文档写 `apiParams: { labelField: 'name' }` 的 vue3 用户
   * 会直接撞 TS2353（本接口没有索引签名兜底），而 vue2/antdv 的同名接口一直有此字段。
   */
  labelField?: string
  /** 见 labelField */
  valueField?: string
}

export interface BtnConfig {
  name: string
  key?: string
  type?: ButtonProps['type']
  size?: ButtonProps['size']
  icon?: string
  /** Button position (recommended, self-documenting): 'left' | 'right' */
  position?: 'left' | 'right'
  /** @deprecated Use position instead. 1=left, 2=right */
  code?: 1 | 2
  direction?: 'left' | 'right'
  loading?: boolean
  disabled?: boolean | (() => boolean)
  permissionValue?: string
  /**
   * 是否联动 EsTable 查询 —— `key` 为 'query'/'rest' 且本字段为 true 时，
   * 点击按钮触发一次表格刷新（见 es-form.vue 的按钮点击分支）。
   */
  triggerEvent?: boolean
  click?: (model: Record<string, unknown>, formRef: unknown, httpRequestInstance?: unknown) => void
  /** 关联弹窗 key（CRUD 场景，见 es-crud-page.vue 的 openDialog 分支） */
  dialogKey?: string
  /** 关联动作类型（CRUD 场景，如 export/import；无 key 时兜底作语义键） */
  actionType?: string
  /** 二次确认提示（true 用默认文案，字符串自定义文案） */
  confirm?: string | boolean
  [key: string]: unknown
}

/** 表单分组声明（P1-3）：与 `FormItemOption.group` 以 key 呼应，顺序即渲染顺序 */
export interface FormGroupOption {
  key: string
  label?: string
  labelKey?: string
  description?: string
}

/** 表单分组容器配置（P1-3）：tabs / steps / collapse */
export interface FormGroupLayout {
  type: 'tabs' | 'steps' | 'collapse'
  groups?: FormGroupOption[]
  ungrouped?: 'default' | 'first' | 'hidden'
  defaultLabel?: string
}

export interface LayoutFormProps {
  rowLayProps?: Record<string, unknown>
  /** Form layout config (recommended, correct spelling) */
  formLayProps?: {
    isBtnHidden?: boolean
    minFoldRows?: number
    btnColSpan?: number
    labelBtnWidth?: string | number
    labelWidth?: string | number
    size?: 'large' | 'default' | 'small' | 'medium' | 'mini'
  }
  /** @deprecated Use formLayProps instead (spelling correction) */
  fromLayProps?: {
    isBtnHidden?: boolean
    minFoldRows?: number
    btnColSpan?: number
    labelBtnWidth?: string | number
    labelWidth?: string | number
    size?: 'large' | 'default' | 'small' | 'medium' | 'mini'
  }
  setOptions?: boolean
  /** 分组容器（P1-3）：未配置时布局与历史行为完全一致 */
  layout?: FormGroupLayout
}

export interface TableColumn {
  prop?: string
  key?: string
  label?: string
  labelKey?: string
  width?: number | string
  minWidth?: number | string
  align?: string
  fixed?: boolean | string
  formatter?: (row: Record<string, unknown>) => string
  render?: (h: RenderFunction, ctx: { row: Record<string, unknown>; value: unknown; index: number }) => VNode | string
  scopedSlots?: { customRender?: string }
  groups?: TableColumn[]
  /**
   * 行展开内容（仅 `type:'expand'` 列消费）—— AI-09 子项②。
   * 展开行内渲染一组只读「标签: 值」（值取 `row[prop]`）。与 `TableOptions.expandConfig`
   * （vxe `{ accordion }`）**不同概念**：那是 vxe 引擎的展开行为开关，这里是展开的内容。
   */
  expandConfig?: { title?: string; fields: Array<{ prop: string; label?: string; labelKey?: string }> }
  ellipsis?: boolean
  /** 空值占位文本，默认 '-'（null / undefined / '' 时显示） */
  emptyPlaceholder?: string
  /**
   * 声明式「码值 → 展示」映射（可选带上标签染色）。
   *
   * 命中 `value` 时显示 `label`；带 `tagType` 时以 ElTag 渲染。未命中回退原始值。
   * 纯 JSON，可直接进 schema 模式；生成器会把 `fields[].dataOptions` 复制到派生列。
   * 用户显式 `render` / `scopedSlots.customRender` / `formatter` 优先级更高。
   */
  dataOptions?: TableColumnDataOption[]
  /** 列筛选（W3-2）：纯 JSON 选项，`value` 为行数据存储值 */
  filters?: TableColumnFilterOption[]
  /** P2-3：由同列 dataOptions 自动派生 filters（显式 filters 优先；虚拟引擎不合成） */
  autoFilters?: boolean
  /** 筛选是否多选（缺省 true，三端显式对齐） */
  filterMultiple?: boolean
  /** 本地匹配模式，缺省 `'equals'` */
  filterMode?: ColumnFilterMode
  /** 自定义本地筛选谓词（Tier C 函数扩展点，不进 AI 契约） */
  filterMethod?: (value: unknown, row: Record<string, unknown>, column?: unknown) => boolean
  hidCol?: boolean
  /** 字段级权限编码（配合全局 `permission` 函数过滤）：无权限时该列不渲染（在 es-table 的 filteredColumns 里与 hidCol 同层过滤）。 */
  permissionValue?: string
  type?: 'index' | 'selection' | 'expand'
  sortable?: boolean | 'custom'
  btns?: Array<{
    name: string
    type?: string
    icon?: string
    permissionValue?: string
    hidden?: boolean | ((row: Record<string, unknown>) => boolean)
    clickEvent?: (row: Record<string, unknown>) => void
    [key: string]: unknown
  }>
  /** Inline edit renderer (vxe engine only, requires options.editConfig) */
  editRender?: VxeEditRender
  /** Footer cell formatter (vxe engine + options.showFooter only) */
  footerFormatter?: (params: {
    items: unknown[]
    _columnIndex: number
    column: { field: string; title: string; [key: string]: unknown }
    columns: Array<{ field: string; title: string; [key: string]: unknown }>
  }) => string
  [key: string]: unknown
}

export interface TableOptions {
  multiSelect?: boolean
  expand?: boolean
  snIndex?: boolean
  loading?: boolean
  border?: boolean
  stripe?: boolean
  size?: 'large' | 'default' | 'small'
  headerCellStyle?: Record<string, unknown>
  highlightCurrentRow?: boolean
  /** Whether to show table header, default true */
  showHeader?: boolean
  /** Empty text when no data */
  emptyText?: string
  cachePageSelection?: boolean
  heightType?: 'auto' | 'height' | 'maxHeight'
  tabHeight?: number | string
  isInitRun?: boolean
  actionUrl?: string
  apiParams?: ApiParams
  httpRequest?: (params: Record<string, unknown>) => Promise<unknown>
  /**
   * Callback mapping. Supports readable names and legacy abbreviations:
   * - beforeRequest (recommended) / brcb (deprecated)
   * - afterResponse (recommended) / qrcb (deprecated)
   */
  listenToCallBack?: CoreListenToCallBack | Record<string, (params: unknown) => unknown>
  configTableOut?: Record<string, string>
  entryQuery?: Record<string, unknown>
  /**
   * httpRequestInstance() 重新拉取时是否保留当前页码（表级默认值，默认 false）。
   *
   * 消费点：component.vue 的 `resolveKeepPage(reqOptions?.keepPage, props.options?.refetchKeepPage)`。
   * core 的 TableOptions 一直声明它，本端此前漏了 —— 差值被索引签名吃掉，不报错但无补全。
   */
  refetchKeepPage?: boolean
  /**
   * 内建客户端分页：传入全量 dataSource，组件内部切片并自管 current/pageSize/total。
   * 仅在非请求模式且非 vxe proxy 时生效（见 component.vue 的 isLocalPagination）。
   */
  localPagination?: boolean
  configBtn?: BtnConfig[]
  leftText?: string
  rowkey?: string
  height?: number | string
  /** Enable virtual scrolling (same as engine: 'virtual') */
  virtual?: boolean
  /** Table engine: default=el-table, virtual=el-table-v2, vxe=vxe-table */
  engine?: 'default' | 'virtual' | 'vxe'
  /** Virtual scroll row height (default 50) */
  rowHeight?: number
  /** Dynamic row height estimate */
  estimatedRowHeight?: number
  /** Overscan count for virtual scroll (default 2) */
  overscanCount?: number
  /** Row class name (supports function in virtual mode) */
  rowClassName?: string | ((params: { row: Record<string, unknown>; rowIndex: number }) => string)
  /** Row style (object or function) */
  rowStyle?: Record<string, unknown> | ((params: { row: Record<string, unknown>; rowIndex: number }) => Record<string, unknown>)
  /** Default sort { prop, order } */
  defaultSort?: { prop: string; order: 'ascending' | 'descending' }
  /**
   * 服务端排序声明：存在即表示「排序由后端算」——本端关掉本地排序，
   * 每次请求带 { sortField, sortOrder }（字段名可改），点表头时保留当前页重取。
   * 缺省 = 本地排序（历史行为）。求值与参数拼装在 core 的 table-sort。
   */
  sortParam?: boolean | { field?: string; order?: string }
  /** Span method for merging cells */
  spanMethod?: (data: { row: Record<string, unknown>; column: unknown; rowIndex: number; columnIndex: number }) => [number, number]
  /** 声明式合并单元格（跨端窄子集）：`{ rowsBy: ['列 prop', ...] }`，按「相邻行该列取值相等」合并 */
  mergeConfig?: { rowsBy: string[] }
  /** Cell class name */
  cellClassName?: string | ((data: { row: Record<string, unknown>; column: unknown; rowIndex: number; columnIndex: number }) => string)
  /** Cell style */
  cellStyle?: Record<string, unknown> | ((data: { row: Record<string, unknown>; column: unknown; rowIndex: number; columnIndex: number }) => Record<string, unknown>)
  /** Header cell class name */
  headerCellClassName?: string | ((data: { column: unknown; rowIndex: number }) => string)
  // ── vxe engine first-class options ──────────────────────────────
  /** Show footer totals row (vxe engine only) */
  showFooter?: boolean
  /** Footer totals calculation function (vxe engine; mutually exclusive with footerData) */
  footerMethod?: VxeFooterMethod
  /** Static footer totals data 2D array (vxe engine; mutually exclusive with footerMethod) */
  footerData?: unknown[][]
  /** Inline editing config (vxe engine only, requires column.editRender) */
  editConfig?: VxeEditConfig
  /** Keep original data snapshot so getUpdateRecords/getInsertRecords work (auto-enabled when editConfig is set) */
  keepSource?: boolean
  /** Excel/CSV export config (vxe engine only; xlsx requires extra plugin) */
  exportConfig?: VxeExportConfig | true
  /** Toolbar config — hides ES-Plus configBtn to avoid double toolbars (vxe engine only) */
  toolbarConfig?: VxeToolbarConfig | boolean
  /** Column width drag resize (vxe engine only) */
  columnConfig?: VxeColumnConfig
  /** Keyboard navigation (vxe engine only) */
  keyboardConfig?: VxeKeyboardConfig
  /** Cell click highlight mode (vxe engine only) */
  mouseConfig?: VxeMouseConfig
  /** Cell content validation (vxe engine only) */
  validConfig?: VxeValidConfig
  /** Tree data config; requires column.treeNode:true (vxe engine only) */
  treeConfig?: VxeTreeConfig
  /** Proxy data source — vxe internal pagination + remote query (vxe engine only; mutually exclusive with actionUrl/apiParams) */
  proxyConfig?: VxeProxyConfig
  /** Row expand config (vxe engine only) */
  expandConfig?: VxeExpandConfig
  /** Sequence column config (vxe engine only; requires snIndex:true or type:'index') */
  seqConfig?: VxeSeqConfig
  /** 打印配置（vxe engine only；true 用默认配置）。由 core 的 vxe-engine/build-grid-config.ts 消费 */
  printConfig?: Record<string, unknown> | true
  /** Raw vxe-grid config escape hatch (deep-merged after first-class options; overrides anything above) */
  vxeConfig?: Record<string, unknown>
  /** vxe-grid event injection via config (key = event name, e.g. 'cell-click') */
  vxeOn?: Record<string, (...args: unknown[]) => unknown>
  [key: string]: unknown
}

export interface PaginationConfig {
  pageSize?: number
  current?: number
  total?: number
  pageSizes?: number[]
  size?: 'large' | 'default' | 'small'
  isSmall?: boolean
  /**
   * 分页布局（如 'total, sizes, prev, pager, next, jumper'）。
   *
   * 优先级与同级的 pageSizes / isSmall / background 一致：
   * 全局 `$esPlusTable.paginationLayout.layout` 优先，其次才是本 prop。
   * 此前 `layout` 只读全局那一路（component.vue 的 layout computed），
   * 于是 core 公开契约里的这个字段在 `:pagination="{ layout }"` 上被静默忽略。
   */
  layout?: string
}

export interface DialogOptions {
  /** 底座形态：'dialog'（默认）或 'drawer'（侧边抽屉，复用弹窗全部能力） */
  type?: 'dialog' | 'drawer'
  /** 抽屉弹出方向，默认 'rtl'；type 为 'dialog' 时忽略 */
  direction?: 'rtl' | 'ltr' | 'ttb' | 'btt'
  title?: string
  width?: string | number
  /**
   * 弹窗显示状态。
   *
   * useDialog 会在未显式传入时补 true（use-dialog.ts 的 `dialogOptions.visible === undefined` 分支），
   * 缓存实例的开关也全靠翻转这个 prop —— 属于 useDialog 的公开入参，此前类型里没有。
   */
  visible?: boolean
  /** 内容加载态：true 时在弹窗主体显示 loading 遮罩（component.vue 的 v-loading="props.loading"） */
  loading?: boolean
  render?: (h: RenderFunction, instance: unknown, components: Record<string, unknown>) => VNode
  renderHeader?: (h: RenderFunction, instance: unknown) => VNode
  renderFooter?: (h: RenderFunction, instance: unknown) => VNode
  configBtn?: BtnConfig[]
  onClosed?: () => void
  isDraggable?: boolean
  hiddenFullBtn?: boolean
  isHiddenFooter?: boolean
  maxHeight?: string | number
  appendTo?: string | HTMLElement
  fullscreen?: boolean
  showClose?: boolean
  destroyOnClose?: boolean
  /** Whether a mask layer is shown, default true */
  modal?: boolean
  /** Whether clicking the mask closes the dialog, default true */
  closeOnClickModal?: boolean
  /** Whether pressing ESC closes the dialog, default true */
  closeOnPressEscape?: boolean
  /** Callback before dialog closes, call done() to close */
  beforeClose?: (done: () => void) => void
  /** 实例缓存键：同一 cacheKey 跨多次调用复用同一弹窗实例（保留内部状态），关闭后延迟 10 分钟自动回收 */
  cacheKey?: string
  /** Whether to vertically center the dialog */
  alignCenter?: boolean
  /** Dialog CSS margin-top, default '15vh' */
  top?: string
  /** Custom class for the mask layer */
  modalClass?: string
  [key: string]: unknown
}

/** 弹窗形态入参：`direction` 为抽屉专有键，弹窗形态下类型层拒绝（详见 core 同名类型） */
export interface DialogModalOptions extends DialogOptions {
  type?: 'dialog'
  direction?: never
}

/** 抽屉形态入参：拖拽 / 全屏 / 居中 / 外边距为弹窗专有键，抽屉形态下类型层拒绝 */
export interface DialogDrawerOptions extends DialogOptions {
  type: 'drawer'
  isDraggable?: never
  fullscreen?: never
  hiddenFullBtn?: never
  alignCenter?: never
  top?: never
}

/** `useDialog` / `<es-dialog>` 的判别联合入参 */
export type DialogCallOptions = DialogModalOptions | DialogDrawerOptions

export interface EsFormInstance {
  validate: () => Promise<boolean>
  resetFields: () => void
  clearValidate: (props?: string | string[]) => void
  /** 校验单个 / 一组字段（返回 Promise；失败时 reject，同 validate） */
  validateField: (props: string | string[]) => Promise<unknown>
  /** 滚动到指定字段 */
  scrollToField: (prop: string) => void
  /** 底层表单实例（逃生舱；类型由宿主自行断言） */
  getFormRef: () => unknown
  /** 按字段 prop 列表触发远程选项加载（apiParams） */
  formItmeRequestInstance: (propsList: string[]) => Promise<void>
  /** 手动同步一次「错误文案 ↔ 控件 aria」关联（D29） */
  syncA11y: () => void
}

export interface EsTableInstance {
  /** 触发请求（可传额外查询参数） */
  httpRequestInstance: (model?: Record<string, unknown>) => Promise<unknown>
  /** 最近一次自动加载（onMounted / visibleShow）的错误；成功后复位为 null */
  requestError: unknown
  /** 当前选中行（当前页；cachePageSelection 开启时含跨页缓存） */
  getSelectionRows: () => Record<string, unknown>[]
  /** 清除当前页选择 */
  clearSelection: () => void
  /** 切换某一行的选中状态 */
  toggleRowSelection: (row: Record<string, unknown>, selected?: boolean) => void
  /** 清除所有页选择（含跨页缓存） */
  clearAllSelection: () => void
  /** 按行键移除选择（同时取消勾选）；返回实际移除的行数 */
  removeSelection: (keys: readonly unknown[] | unknown) => number
  /** 刷新当前页：保留页码重新取数 + 重排布局（请求模式下会发起一次请求），返回 Promise */
  refresh: (model?: Record<string, unknown>) => Promise<unknown> | void
  /** 重新加载：回到第 1 页重新取数（搜索/重置语义），返回 Promise */
  reload: (model?: Record<string, unknown>) => Promise<unknown> | void
  /** 仅重排列宽/布局，不重新取数（纯布局逃生舱） */
  doLayout: () => void
  /** 滚动到指定行（行索引） */
  scrollToRow: (row: number) => void
  /** vxe 行内编辑：已修改 / 新增 / 删除的行（非 vxe 引擎返回空数组） */
  getUpdateRecords: () => Record<string, unknown>[]
  getInsertRecords: () => Record<string, unknown>[]
  getRemoveRecords: () => Record<string, unknown>[]
  /** vxe 行内编辑：撤销修改（可指定行）；非 vxe 引擎为空操作 */
  revertData: (rows?: Record<string, unknown> | Record<string, unknown>[]) => void
  /** vxe 行内编辑：清除激活单元格 */
  clearActived: () => void
  /** vxe 行内编辑：清空校验态 */
  clearValidate: () => void
  /** vxe 行内编辑：触发校验（可指定行）；非 vxe 引擎为空操作 */
  validate: (rows?: Record<string, unknown>[]) => Promise<unknown> | unknown
  /**
   * 导出：引擎有原生 exportData 时用它（vxe-table）；默认引擎（el-table / a-table）
   * 走 core 的 CSV 兜底，`exportConfig.type` 仅支持 `csv`（其它格式只能配 vxe 引擎）。
   * 默认引擎下返回 `boolean`（是否真正触发下载，SSR 为 false）。
   * vxe4 的 <vxe-grid> 不代理该方法，组件内部已下沉到 <vxe-table>。
   */
  exportData: (opts?: Record<string, unknown>) => Promise<unknown> | boolean | void
  /** 打印：内部已下沉到 <vxe-table>（vxe4 grid 不代理 print） */
  print: (opts?: Record<string, unknown>) => Promise<unknown> | void
  /** 取打印用 HTML（保留完整多级表头，配合 patchHtmlRowSpans 修正合并单元格） */
  getPrintHtml: (opts?: Record<string, unknown>) => Promise<{ html: string }>
  /** 原始 vxe 实例（仅 vxe 引擎；其余返回 null）—— 100% vxe 方法/事件访问入口 */
  vxeInstance: () => unknown
}

export interface EsPlusOptions {
  permission?: (value: string) => boolean
  t?: (key: string) => string
  /** 库内置文案语言（W3-1；与 `t` / `labelKey` 是两个命名空间） */
  locale?: LocaleOption
  /** 内置文案单键覆盖（优先级高于 `locale` 字典） */
  messages?: BuiltinMessages
  globalProperties?: boolean
  /** 跳过组件全局注册（自动导入模式下设为 true，见 index.ts 的 install） */
  skipComponentRegistration?: boolean
  /**
   * 全局 httpRequest（core 的权威字段，见 core/config.ts 的 resolveHttpRequest）。
   * 组件级 options.httpRequest 优先于此。
   */
  httpRequest?: (params: Record<string, unknown>) => Promise<unknown>
  /** 各组件级默认配置：install 时按组件名下发（index.ts 的 `options[component.name]`） */
  EsTable?: EsTableGlobalConfig
  EsForm?: EsFormGlobalConfig
  EsDialog?: Record<string, unknown>
  [key: string]: unknown
}

// Re-export core ListenToCallBack for convenience
export type { ListenToCallBack } from '@es-plus/core'
