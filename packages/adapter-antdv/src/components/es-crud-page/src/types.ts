import type { CrudPageIR } from '@es-plus/core'
import type { VNode, RenderFunction } from 'vue'
import type { FormItemOption, BtnConfig, TableColumn, TableOptions, PaginationConfig, DialogOptions, LayoutFormProps, FormGroupLayout } from '../../../types'

// ─── 核心 Schema ───

export interface CrudPageSchema {
  /** 查询表单字段配置（对齐 vue3） */
  formItems?: FormItemOption[]
  /** 表单布局配置（对齐 vue3） */
  formLayout?: { labelWidth?: string | number; minFoldRows?: number; layout?: FormGroupLayout }
  /** 工具栏按钮（渲染在 EsForm 按钮区域） */
  toolbarBtns?: CrudBtnConfig[]
  /** 兼容旧命名 */
  queryBtns?: BtnConfig[]
  /** 表格工具栏按钮（渲染在 EsTable 上方的 configBtn 区域） */
  tableBtns?: TableBtnConfig[]
  /** 表格列配置 */
  columns: TableColumn[]
  /** 表格选项配置 */
  tableOptions?: Partial<TableOptions>
  /** 分页配置 */
  pagination?: PaginationConfig
  /** 操作列配置（false = 不显示操作列） */
  operationColumn?: OperationColumnConfig | false
  /** 多弹窗配置（key 作为弹窗标识，按钮通过 dialogKey 绑定） */
  dialogs?: Record<string, CrudDialogConfig>

  // ─── 向后兼容（已废弃但仍可用） ───
  /** @deprecated 使用 toolbarBtns + operationColumn 替代 */
  actions?: CrudAction[]
  /** @deprecated 使用 dialogs 替代 */
  dialogFormItems?: FormItemOption[]
  /** @deprecated 使用 dialogs 替代 */
  dialogOptions?: Partial<DialogOptions>
  /**
   * `es-plus.page-source@1` —— 生成器写入的**出处**（W4 回读闭环）。
   *
   * 运行时忽略此键：它是数据，不是配置。`read_page` 把它无损解压回生成器当时的输入，
   * 宿主改完再生成即可；`lossy[]` 逐条说明输入与产物为何不完全一致。
   * 单源见 `@es-plus/shared` 的 `page-source.ts` —— 本包不依赖 shared 运行时，
   * 故这里是同形的手写镜像（新增字段时两处必须同批改）。
   */
  __esPlusSource?: EsPlusPageSource
}

/** 见上方 `__esPlusSource` 的说明：与 `@es-plus/shared` 的 `EsPlusPageSource` 同形。 */
export interface EsPlusPageSource {
  contract: 'es-plus.page-source@1'
  generator: 'es-plus'
  target: 'vue3' | 'vue2' | 'antdv'
  mode: 'schema' | 'sfc'
  config: Record<string, unknown>
  lossy: Array<{
    path: string
    kind: 'dropped' | 'ignored-in-mode' | 'not-expressible' | 'normalized'
    detail: string
  }>
}

export type { LayoutFormProps }

// ─── 工具栏按钮 ───

export interface CrudBtnConfig extends BtnConfig {
  /** 点击时打开的弹窗 key */
  dialogKey?: string
  /** 语义动作类型（用于事件 emit） */
  actionType?: string
  /** 点击前确认提示（true = 默认提示文字，string = 自定义提示文字） */
  confirm?: string | boolean
}

// ─── 表格工具栏按钮 ───

export interface TableBtnConfig extends CrudBtnConfig {
  /** Button position (recommended): 'left' | 'right' */
  position?: 'left' | 'right'
  /** @deprecated Use position instead. 1=left, 2=right */
  code?: 1 | 2
}

// ─── 操作列 ───

export interface OperationColumnConfig {
  /** 列标题，默认 '操作' */
  label?: string
  /** 列宽 */
  width?: number | string
  /** 固定方向，默认 'right' */
  fixed?: boolean | string
  /** 行操作按钮列表 */
  btns: RowBtnConfig[]
}

export interface RowBtnConfig {
  /** 按钮文字 */
  name: string
  /** 按钮标识 key（`btn-click` 事件里用它分派；未声明时以 name 兜底） */
  key?: string
  /** 按钮类型 */
  type?: string
  /** 图标 */
  icon?: string
  /** 权限标识 */
  permissionValue?: string
  /** 点击时打开的弹窗 key，自动将当前行数据传入弹窗 */
  dialogKey?: string
  /** 点击前确认提示（如删除确认） */
  confirm?: string | boolean
  /** 是否隐藏（支持动态判断） */
  hidden?: boolean | ((row: Record<string, unknown>) => boolean)
  /** 自定义点击处理 */
  click?: (row: Record<string, unknown>, context: RowBtnContext) => void
}

export interface RowBtnContext {
  /** 刷新表格数据 */
  refresh: () => void
  /** 回第 1 页重取（onSuccess:'reload'） */
  reload: () => void
  /** 获取表格选中行 */
  getSelectedRows: () => Record<string, unknown>[]
  /** 主动打开某个弹窗 */
  openDialog: (key: string, row?: Record<string, unknown>) => void
}

// ─── 弹窗配置 ───

export interface CrudDialogConfig {
  /** 弹窗标题（支持动态标题） */
  title?: string | ((row?: Record<string, unknown>) => string)
  /** 弹窗宽度 */
  width?: string | number
  /** 内容模式 1：表单字段（简单场景） */
  formItems?: FormItemOption[]
  /** 表单布局 */
  formLayout?: { labelWidth?: string | number; layout?: FormGroupLayout }
  /** 内容模式 2：自定义渲染（复杂场景） */
  render?: (h: any, context: DialogRenderContext) => VNode | any
  /** 弹窗底部按钮（不传则根据 onConfirm 自动生成取消+确定） */
  configBtn?: DialogBtnConfig[]
  /** 可拖拽 */
  isDraggable?: boolean
  /** 最大高度 */
  maxHeight?: string | number
  /** 全屏 */
  fullscreen?: boolean
  /** 隐藏底部 */
  isHiddenFooter?: boolean
  // ─── 弹窗底座数据键（AI-27）—— openDialog 白名单逐键透传 ───
  /** 是否显示关闭入口（默认 true） */
  showClose?: boolean
  /** 关闭时销毁内容 */
  destroyOnClose?: boolean
  /** 是否需要遮罩层，默认 true */
  modal?: boolean
  /** 点击遮罩层是否关闭，默认 true */
  closeOnClickModal?: boolean
  /** 按下 ESC 是否关闭，默认 true */
  closeOnPressEscape?: boolean
  /** 隐藏全屏按钮 */
  hiddenFullBtn?: boolean
  /** 挂载点（CSS 选择器；DOM 元素无法经 JSON 传递） */
  appendTo?: string | HTMLElement
  /**
   * 实例缓存键。
   *
   * antdv 的 `use-dialog` 已实现与 vue3/vue2 同构的实例缓存（同一 cacheKey 跨多次
   * 调用复用实例，关闭后 TTL 10 分钟回收）—— 本键在三端均真生效。
   */
  cacheKey?: string
  /**
   * AI-only 注解键（AN-14）：弹窗体是函数，无法经 JSON 传输；生成器看到它会转成
   * wrapper SFC 里的 `TODO(es-plus)` 占位并告警。**不是**弹窗 prop —— 运行时白名单
   * `DIALOG_PASSTHROUGH_KEYS` 刻意不转发它（见 es-crud-page.vue 的注释）。
   */
  hasCustomRender?: boolean
  /** 弹窗打开时回调 */
  onOpen?: (row?: Record<string, unknown>) => void
  /** 确认回调（未提供 configBtn 时自动生成确认按钮调用此方法） */
  onConfirm?: (data: Record<string, unknown>, context: DialogActionContext) => void | Promise<void>
  /** 弹窗关闭时回调 */
  onClose?: () => void
}

export interface DialogRenderContext {
  /** 打开弹窗时传入的行数据 */
  row: Record<string, unknown>
  /** 响应式表单模型 */
  model: Record<string, unknown>
  /** 注册组件引用（供 footer 按钮通过 getRefs 访问） */
  registerRef: (name: string, el: any) => void
  /** 关闭弹窗 */
  close: () => void
  /** 刷新表格 */
  refresh: () => void
}

export interface DialogBtnConfig extends BtnConfig {
  /** 按钮行为类型 */
  action?: 'confirm' | 'cancel' | 'custom'
}

export interface DialogActionContext {
  /** 关闭弹窗 */
  close: () => void
  /** 刷新表格数据 */
  refresh: () => void
  /** 回第 1 页重取（onSuccess:'reload'） */
  reload: () => void
  /** 获取弹窗内组件引用 */
  getRefs: (name?: string) => any
  /** 当前行数据 */
  row: Record<string, unknown>
}

// ─── 向后兼容类型 ───

export type CrudAction = 'add' | 'edit' | 'delete' | 'view' | 'export' | 'import'

// ─── 组件 Props / Emits / Expose ───

export interface CrudPageProps {
  /** CRUD 页面完整配置（与 ir 二选一） */
  schema?: CrudPageSchema
  /** P1-1b：单一 CrudPageIR（与 schema 二选一；IR 模式自动执行 data.write 写请求） */
  ir?: CrudPageIR
  /** 自定义 HTTP 请求方法 */
  httpRequest?: (params: Record<string, unknown>) => Promise<unknown>
  /** 是否在挂载时自动请求数据，默认 true */
  autoLoad?: boolean
}

export interface CrudPageEmits {
  (e: 'query', model: Record<string, unknown>): void
  (e: 'add'): void
  (e: 'edit', row: Record<string, unknown>): void
  (e: 'delete', row: Record<string, unknown>): void
  (e: 'view', row: Record<string, unknown>): void
  (e: 'export', model: Record<string, unknown>): void
  (e: 'row-click', row: Record<string, unknown>): void
  (e: 'btn-click', key: string, payload?: Record<string, unknown>): void
  (e: 'dialog-confirm', dialogKey: string, data: Record<string, unknown>): void
  (e: 'dialog-cancel', dialogKey: string): void
  (e: 'dialog-open', dialogKey: string, row?: Record<string, unknown>): void
}

export interface CrudPageExpose {
  /** 刷新表格数据 */
  refresh: () => void
  /** 获取选中行 */
  getSelectedRows: () => Record<string, unknown>[]
  /** 表格组件实例 */
  tableRef: any
  /** 表单组件实例 */
  formRef: any
  /** 当前查询表单模型 */
  queryModel: Record<string, unknown>
  /** 主动打开弹窗 */
  openDialog: (key: string, row?: Record<string, unknown>) => void
  /** 主动关闭弹窗 */
  closeDialog: (key: string) => void
}
