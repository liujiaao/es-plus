/**
 * P1-1a：单一 `CrudPageIR`（合同 `es-plus.crud@4`）与 CRUD 页面的双向投影。
 *
 * 背景（审计 P1-1）：CRUD 页面过去有三套模型 —— 生成器输入 `StructuredCrudConfig`、
 * 运行时 `CrudPageSchema`、以及组合页 `CompositionPlan`。三套模型各自演进，于是「配置里
 * 有的、schema 里没有」「schema 里有的、读回时不知道」反复出现（审计里成组的 AI-xx /
 * AN-xx 缺陷根因）。这里定义**一个** JSON-safe 的页面 IR，并给出与运行时 schema 的
 * 双向投影：
 *
 *   - `toCrudPageSchema(ir)`：IR → `CrudPageSchema`（渲染路径）+ `host`（列表/写请求规格）。
 *     投影映射与生成器 `buildFormItem` / `buildTableColumn` / schema 模式弹窗装配同一套规则
 *     （默认栅格、`attrs.clearable`、`dataOptions` 列投影、`required` 自动规则…），因此
 *     `ir → schema` 与 `mode:'schema'` 的生成物在渲染面逐项一致。
 *   - `fromCrudPageSchema(schema, { host? })`：`CrudPageSchema` → IR。schema 本身能表达
 *     的 JSON 子集无损往返；schema 里函数式的逃生舱（`render` / `click` / `onConfirm` /
 *     自定义列 …）与只能由宿主承载的写请求，逐条写进 `losses`，**不静默丢弃**。
 *   - `resolveCrudRequest(spec, ctx)`：把 `RequestSpec`（`/api/orders/:id`）解析成运行时
 *     真正要发出的 `{ url, method, data }`；写路径由 host / `:ir` 运行时（P1-1b）执行。
 *
 * 设计纪律：
 *   1. **IR 只收 JSON 数据**。函数、Date、Map、symbol 一律在入口抛错（`CrudPageIR:` 前缀），
 *      不允许「写得进去、跑到一半坏掉」。JS 源码字符串（`render` / `formatter`）、自定义
 *      弹窗渲染不是 IR 的一部分 —— 它们属于逃生舱，读回时进 `losses`。
 *   2. **未知键不静默忽略**（与组合接线同一条纪律）：IR 的每个对象都按白名单校验，拼错的
 *      键在投影前就报错。
 *   3. **规范形（canonical）**：`to` 与生成器一样补默认值（`formtype:'Input'`、查询栅格
 *      6/8、弹窗栅格 24、`attrs.clearable:true`、`tableOptions.border:true` …）；`from` 把
 *      这些默认值折回「省略」。因此 `from(to(ir))` 对**规范形 IR** 逐键无损；显式写出默认
 *      值的 IR 会被规范化为同一形状（`losses` 标 `normalized`）。字段顺序的规范形是
 *      「查询面顺序 → 仅表格字段（列顺序）→ 仅弹窗字段（弹窗顺序）」。
 *   4. **写请求不塞进 schema**：`CrudPageSchema` 是渲染描述，写请求（`data.write`）属于宿主
 *      边界。`to` 把它放在 `host` 里；`from` 只有拿到 `{ host }` 才能恢复，否则逐条记
 *      `data.write` 的 loss（并说明「传 host 可恢复」）。
 */
import { validateExpr } from './expr.js'

// ─── 合同 ────────────────────────────────────────────────────────────────────

/** JSON 值（IR 只接受 JSON 数据；见文件头「设计纪律 1」）。 */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export const CRUD_PAGE_IR_CONTRACT = 'es-plus.crud@4' as const

export type CrudHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
export type CrudRequestBody = 'form' | 'row' | Record<string, string>
export type CrudRequestOnSuccess = 'refresh' | 'reload' | 'patch-row' | 'none'

const HTTP_METHODS: readonly CrudHttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
const ON_SUCCESS: readonly CrudRequestOnSuccess[] = ['refresh', 'reload', 'patch-row', 'none']
const CRUD_ACTIONS = ['add', 'edit', 'delete', 'view', 'export', 'import'] as const
export type CrudActionName = (typeof CRUD_ACTIONS)[number]

/**
 * 一个请求的声明式规格。
 *
 * - `url` 可带 `:param` 占位符（如 `/api/orders/:id`），由 `resolveCrudRequest` 从 row/form
 *   上下文取值并 `encodeURIComponent`；
 * - `body`：`'form'` = 弹窗表单模型，`'row'` = 当前行；对象形式是显式字段映射
 *   （值语法 `row.<path>` / `form.<path>`，单层路径），用于「只提交声明的字段」；
 * - `onSuccess` 仅对写请求（`data.write`）有意义：`refresh` 保留查询条件重取、`reload` 回
 *   第一页、`patch-row` 就地改行、`none` 不动表格。
 */
export interface RequestSpec {
  method: CrudHttpMethod
  url: string
  body?: CrudRequestBody
  onSuccess?: CrudRequestOnSuccess
}

/** 宿主侧请求面：列表 + 按动作 key 索引的写请求。 */
export interface CrudHostSpec {
  list: RequestSpec
  write: Record<string, RequestSpec>
}

/** `toCrudPageSchema` 的返回：渲染 schema + 宿主请求面 + 投影损失。 */
export interface ToCrudPageSchemaResult {
  schema: Record<string, unknown>
  host: CrudHostSpec
  losses: CrudProjectionLoss[]
}

export interface FromCrudPageSchemaOptions {
  /**
   * 写请求只能由宿主/wrapper 承载，schema 不携带。传入 `toCrudPageSchema(ir).host`（或至少
   * `{ write }`）即可让 `data.write` 无损读回；不传时逐条记 loss，**不猜**。
   */
  host?: { list?: RequestSpec; write?: Record<string, RequestSpec> }
}

export interface FromCrudPageSchemaResult {
  ir: CrudPageIR | null
  losses: CrudProjectionLoss[]
}

export interface CrudProjectionLoss {
  path: string
  kind: 'not-expressible' | 'normalized' | 'dropped' | 'ignored-in-mode'
  detail: string
}

// ─── IR 形状 ─────────────────────────────────────────────────────────────────

export interface CrudDataOption {
  label: string
  value: JsonValue
  tagType?: string
  disabled?: boolean
  children?: CrudDataOption[]
}

export interface CrudFieldRule {
  message: string
  required?: boolean
  pattern?: string
  min?: number
  max?: number
  type?: string
  trigger?: string
}

export interface CrudApiParams {
  url: string
  method?: 'GET' | 'POST'
  labelField?: string
  valueField?: string
}

/**
 * 字段 = 三面投影（inQuery / inTable / inForm）的单一事实。
 *
 * 表单面属性（`formtype/attrs/rules/required/spans/group/isHidden/reactions/apiParams`）
 * 同时服务查询与弹窗表单；列面属性（`width/.../filters`）只进表格。`inTable` 字段若同时
 * `inQuery`，列与查询项共用 `dataOptions`（列面只取 `label/value/tagType`）。
 */
export interface CrudFieldSpec {
  /**
   * P2-1b：出处字段 —— 来自 config 的 `fields[].$id` / `dialogs[*].formItems[].$id`（由
   * `crudIrFromSchema` 在拿到 config 时附加）。**不渲染**：`toCrudPageSchema` / 生成器忽略它；
   * `fromCrudPageSchema` 单独读回时没有该字段。用于区分 rename（同 $id 不同 prop）vs 增删。
   */
  $id?: string
  prop: string
  label: string
  labelKey?: string
  formtype?: string
  inQuery: boolean
  inTable: boolean
  inForm: boolean
  querySpan?: number
  formSpan?: number
  group?: string
  required?: boolean
  rules?: CrudFieldRule[]
  attrs?: Record<string, JsonValue>
  dataOptions?: CrudDataOption[]
  apiParams?: CrudApiParams
  isHidden?: JsonValue
  reactions?: JsonValue
  permissionValue?: string
  // 列面
  width?: number | string
  minWidth?: number | string
  align?: 'left' | 'center' | 'right'
  fixed?: boolean | 'left' | 'right'
  sortable?: boolean
  ellipsis?: boolean
  filters?: JsonValue
  filterMultiple?: boolean
  filterMode?: string
  autoFilters?: boolean
}

export interface CrudButtonSpec {
  key?: string
  name: string
  type?: string
  icon?: string
  dialogKey?: string
  actionType?: string
  confirm?: string | boolean
  permissionValue?: string
}

export interface CrudTableButtonSpec extends CrudButtonSpec {
  position?: 'left' | 'right'
  code?: 1 | 2
}

export interface CrudRowButtonSpec {
  key?: string
  name: string
  type?: string
  icon?: string
  dialogKey?: string
  confirm?: string | boolean
  permissionValue?: string
  /**
   * 是否隐藏该行按钮（布尔）。注意：占位用 JSONLogic 对象在表格 operate 列里会被当成
   * 常真（只认 boolean/function）—— 故隐藏只收布尔；**声明式条件显隐用 `visibleWhen`**。
   */
  hidden?: boolean
  /**
   * P1-2d：JSONLogic 条件显隐（真值 = 可见；与 isHidden 同一套算子，模型 `{ ...row, row }`）。
   * IR 只收单个表达式对象（JSON 可序列化）；运行时由三端 operate 列求值（fail-closed 隐藏）。
   */
  visibleWhen?: JsonValue
}

export interface CrudDialogButtonSpec {
  key?: string
  name: string
  type?: string
  icon?: string
  action?: 'confirm' | 'cancel' | 'custom'
}

export interface CrudFormLayout {
  labelWidth?: string | number
  minFoldRows?: number
  layout?: JsonValue
}

export interface CrudDialogSpec {
  title?: string
  width?: string | number
  /**
   * 弹窗自有表单字段。缺省 = 继承全局 `fields` 中 `inForm:true` 的字段。
   * 规范形：要么所有弹窗都不写 `fields`（继承全局），要么所有弹窗各自声明（全局
   * `inForm` 必须为 false）；混用时 `to` 记 `normalized` loss。
   */
  fields?: CrudFieldSpec[]
  layout?: CrudFormLayout
  buttons?: CrudDialogButtonSpec[]
  isDraggable?: boolean
  maxHeight?: string | number
  fullscreen?: boolean
  isHiddenFooter?: boolean
  showClose?: boolean
  destroyOnClose?: boolean
  modal?: boolean
  closeOnClickModal?: boolean
  closeOnPressEscape?: boolean
  hiddenFullBtn?: boolean
  appendTo?: string
  cacheKey?: string
}

export interface CrudOperationColumnSpec {
  label?: string
  width?: number | string
  fixed?: boolean | string
}

export interface CrudPageIR {
  contract: 'es-plus.crud@4'
  data: {
    /** 列表请求（`tableOptions.apiParams` 的产品化形态）。 */
    list: RequestSpec
    /** 写请求：key = 弹窗 key（add/edit/…）或按钮 key（delete/approve/…）。 */
    write: Record<string, RequestSpec>
  }
  fields: CrudFieldSpec[]
  buttons: {
    toolbar?: CrudButtonSpec[]
    table?: CrudTableButtonSpec[]
    row?: CrudRowButtonSpec[]
    operationColumn?: CrudOperationColumnSpec | false
  }
  dialogs?: Record<string, CrudDialogSpec>
  /** 显式动作清单；缺省不发射（运行时按 dialogs/buttons 推导，不猜）。 */
  actions?: CrudActionName[]
  pagination?: { pageSize?: number; pageSizes?: number[] }
  /** `tableOptions` 的 JSON 子集（`border/stripe/highlightCurrentRow/rowkey` 默认值省略）。 */
  table?: Record<string, unknown>
  formLayout?: CrudFormLayout
  /** 预留：P1-4 的页面布局（blocks）；当前投影不支持，`to` 记 loss。 */
  layout?: { blocks?: Array<Record<string, unknown>> }
}

// ─── 小工具 ──────────────────────────────────────────────────────────────────

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

const clone = <T>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T))

const SELECT_LIKE = new Set([
  'Select',
  'Autocomplete',
  'Radio',
  'Checkbox',
  'Cascader',
  'TreeSelect',
  'DatePicker',
  'TimePicker',
  'Switch',
])

const TRUTHY_STRING = (v: unknown): v is string => typeof v === 'string' && v.length > 0

function fail(message: string): never {
  throw new Error(`CrudPageIR: ${message}`)
}

/** IR 只接受 JSON 值：函数 / Date / Map / Set / symbol / bigint / 非有限数字一律报错。 */
function assertJsonValue(value: unknown, path: string): void {
  if (value === null) return
  const t = typeof value
  if (t === 'string' || t === 'boolean') return
  if (t === 'number') {
    if (!Number.isFinite(value as number)) fail(`${path} 不是有限数字（JSON 不支持 NaN/Infinity）`)
    return
  }
  if (t === 'undefined') return
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertJsonValue(v, `${path}[${i}]`))
    return
  }
  if (t === 'object') {
    const proto = Object.getPrototypeOf(value)
    if (proto !== Object.prototype && proto !== null) fail(`${path} 不是纯 JSON 对象（${String(proto?.constructor?.name ?? 'unknown')}）`)
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue
      assertJsonValue(v, `${path}.${k}`)
    }
    return
  }
  fail(`${path} 不是 JSON 值（${t}）`)
}

function assertKnownKeys(obj: Record<string, unknown>, allowed: readonly string[], path: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) {
      fail(`${path} 含未知键 "${key}" —— 只接受 ${allowed.join(' / ')}（未知键不静默忽略）`)
    }
  }
}

// ─── 校验 ────────────────────────────────────────────────────────────────────

const IR_KEYS = [
  'contract',
  'data',
  'fields',
  'buttons',
  'dialogs',
  'actions',
  'pagination',
  'table',
  'formLayout',
  'layout',
] as const
const FIELD_KEYS = [
  'prop',
  'label',
  '$id',
  'labelKey',
  'formtype',
  'inQuery',
  'inTable',
  'inForm',
  'querySpan',
  'formSpan',
  'group',
  'required',
  'rules',
  'attrs',
  'dataOptions',
  'apiParams',
  'isHidden',
  'reactions',
  'permissionValue',
  'width',
  'minWidth',
  'align',
  'fixed',
  'sortable',
  'ellipsis',
  'filters',
  'filterMultiple',
  'filterMode',
  'autoFilters',
] as const
const BUTTON_KEYS = ['key', 'name', 'type', 'icon', 'dialogKey', 'actionType', 'confirm', 'permissionValue'] as const
const TABLE_BUTTON_KEYS = [...BUTTON_KEYS, 'position', 'code'] as const
const ROW_BUTTON_KEYS = ['key', 'name', 'type', 'icon', 'dialogKey', 'confirm', 'permissionValue', 'hidden', 'visibleWhen'] as const
const DIALOG_BUTTON_KEYS = ['key', 'name', 'type', 'icon', 'action'] as const
const DIALOG_KEYS = [
  'title',
  'width',
  'fields',
  'layout',
  'buttons',
  'isDraggable',
  'maxHeight',
  'fullscreen',
  'isHiddenFooter',
  'showClose',
  'destroyOnClose',
  'modal',
  'closeOnClickModal',
  'closeOnPressEscape',
  'hiddenFullBtn',
  'appendTo',
  'cacheKey',
] as const
const REQUEST_KEYS = ['method', 'url', 'body', 'onSuccess'] as const
const BUTTONS_KEYS = ['toolbar', 'table', 'row', 'operationColumn'] as const
const PAGINATION_KEYS = ['pageSize', 'pageSizes'] as const
const FORM_LAYOUT_KEYS = ['labelWidth', 'minFoldRows', 'layout'] as const
const LAYOUT_KEYS = ['blocks'] as const
const PROP_BAD_RE = /[/\\]|(^|\.)\.($|\.)|__proto__|constructor|prototype/

function checkField(field: unknown, path: string, seen: Set<string>, allowDuplicateProp = false): void {
  if (!isPlainObject(field)) fail(`${path} 必须是对象`)
  assertKnownKeys(field, FIELD_KEYS, path)
  assertJsonValue(field, path)
  if (!TRUTHY_STRING(field.prop)) fail(`${path}.prop 必须是非空字符串`)
  if (PROP_BAD_RE.test(field.prop as string)) fail(`${path}.prop "${String(field.prop)}" 含非法路径段（/ \\ . .. __proto__ 等）`)
  if (!TRUTHY_STRING(field.label)) fail(`${path}.label 必须是非空字符串`)
  if (field.$id !== undefined && !TRUTHY_STRING(field.$id)) {
    fail(`${path}.$id 必须是非空字符串（P2-1b 出处 id；不渲染，但必须是稳定标识）`)
  }
  if (!allowDuplicateProp) {
    if (seen.has(field.prop as string)) fail(`${path}.prop "${String(field.prop)}" 重复（同一字段面只允许一条定义）`)
    seen.add(field.prop as string)
  }
  for (const flag of ['inQuery', 'inTable', 'inForm'] as const) {
    if (typeof field[flag] !== 'boolean') fail(`${path}.${flag} 必须是布尔值（三面投影必须显式声明）`)
  }
  if (!field.inQuery && !field.inTable && !field.inForm) fail(`${path} 至少投影到一个面（inQuery/inTable/inForm 不能全为 false）`)
  for (const [k, v] of Object.entries(field)) {
    if (v === undefined) continue
    if (k === 'rules' && !Array.isArray(v)) fail(`${path}.rules 必须是数组`)
    if (k === 'attrs' && !isPlainObject(v)) fail(`${path}.attrs 必须是对象`)
    if (k === 'dataOptions' && !Array.isArray(v)) fail(`${path}.dataOptions 必须是数组`)
    if (k === 'apiParams' && !isPlainObject(v)) fail(`${path}.apiParams 必须是对象`)
    if (k === 'querySpan' || k === 'formSpan') {
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > 24) fail(`${path}.${k} 必须是 1..24 的整数`)
    }
  }
}

function checkRequest(spec: unknown, path: string): void {
  if (!isPlainObject(spec)) fail(`${path} 必须是 RequestSpec 对象`)
  assertKnownKeys(spec, REQUEST_KEYS, path)
  assertJsonValue(spec, path)
  if (!HTTP_METHODS.includes(spec.method as CrudHttpMethod)) {
    fail(`${path}.method 只支持 ${HTTP_METHODS.join(' / ')}（实际 ${JSON.stringify(spec.method)}）`)
  }
  if (!TRUTHY_STRING(spec.url)) fail(`${path}.url 必须是非空字符串（如 /api/orders/:id）`)
  if (spec.body !== undefined) {
    if (spec.body !== 'form' && spec.body !== 'row') {
      if (!isPlainObject(spec.body)) fail(`${path}.body 只支持 'form' / 'row' / 字段映射对象`)
      for (const [k, v] of Object.entries(spec.body)) {
        if (typeof v !== 'string' || !/^(row|form)\.[A-Za-z_$][\w$]*$/.test(v)) {
          fail(`${path}.body.${k} 必须是 "row.<字段>" 或 "form.<字段>"（单层路径），实际 ${JSON.stringify(v)}`)
        }
      }
    }
  }
  if (spec.onSuccess !== undefined && !ON_SUCCESS.includes(spec.onSuccess as CrudRequestOnSuccess)) {
    fail(`${path}.onSuccess 只支持 ${ON_SUCCESS.join(' / ')}（实际 ${JSON.stringify(spec.onSuccess)}）`)
  }
}

function checkButton(button: unknown, path: string, keys: readonly string[]): void {
  if (!isPlainObject(button)) fail(`${path} 必须是对象`)
  assertKnownKeys(button, keys, path)
  assertJsonValue(button, path)
  if (!TRUTHY_STRING(button.name)) fail(`${path}.name 必须是非空字符串`)
}

/** 入口校验：所有结构错误都在此抛出（`CrudPageIR:` 前缀），不留给投影/运行时。 */
export function validateCrudIR(ir: unknown): asserts ir is CrudPageIR {
  if (!isPlainObject(ir)) fail('IR 必须是对象')
  assertKnownKeys(ir, IR_KEYS, 'ir')
  assertJsonValue(ir, 'ir')
  if (ir.contract !== CRUD_PAGE_IR_CONTRACT) {
    fail(`contract 必须是 '${CRUD_PAGE_IR_CONTRACT}'（实际 ${JSON.stringify(ir.contract)}）`)
  }
  if (!isPlainObject(ir.data)) fail('data 必须是 { list, write } 对象')
  assertKnownKeys(ir.data, ['list', 'write'], 'data')
  checkRequest(ir.data.list, 'data.list')
  if (!isPlainObject(ir.data.write)) fail('data.write 必须是「动作 key → RequestSpec」对象')
  for (const [key, spec] of Object.entries(ir.data.write)) {
    if (!TRUTHY_STRING(key)) fail('data.write 的 key 必须是非空字符串')
    checkRequest(spec, `data.write.${key}`)
  }
  if (!Array.isArray(ir.fields)) fail('fields 必须是数组')
  const seen = new Set<string>()
  ir.fields.forEach((f, i) => checkField(f, `fields[${i}]`, seen))

  if (!isPlainObject(ir.buttons)) fail('buttons 必须是对象')
  assertKnownKeys(ir.buttons, BUTTONS_KEYS, 'buttons')
  if (ir.buttons.toolbar !== undefined) {
    if (!Array.isArray(ir.buttons.toolbar)) fail('buttons.toolbar 必须是数组')
    ir.buttons.toolbar.forEach((b, i) => checkButton(b, `buttons.toolbar[${i}]`, BUTTON_KEYS))
  }
  if (ir.buttons.table !== undefined) {
    if (!Array.isArray(ir.buttons.table)) fail('buttons.table 必须是数组')
    ir.buttons.table.forEach((b, i) => checkButton(b, `buttons.table[${i}]`, TABLE_BUTTON_KEYS))
  }
  if (ir.buttons.row !== undefined) {
    if (!Array.isArray(ir.buttons.row)) fail('buttons.row 必须是数组')
    ir.buttons.row.forEach((b, i) => {
      checkButton(b, `buttons.row[${i}]`, ROW_BUTTON_KEYS)
      const hidden = (b as { hidden?: unknown }).hidden
      if (hidden !== undefined && typeof hidden !== 'boolean') {
        fail(`buttons.row[${i}].hidden 只接受布尔（实际 ${JSON.stringify(hidden)}）；JSONLogic 行显隐请用 visibleWhen`)
      }
      const visibleWhen = (b as { visibleWhen?: unknown }).visibleWhen
      if (visibleWhen !== undefined) {
        if (!isPlainObject(visibleWhen)) {
          fail(`buttons.row[${i}].visibleWhen 必须是单个 JSONLogic 表达式对象（如 {"==":[{"var":"status"},"pending"]}）`)
        }
        try {
          validateExpr(visibleWhen, `buttons.row[${i}].visibleWhen`)
        } catch (err) {
          fail(`buttons.row[${i}].visibleWhen 非法（JSONLogic 子集，与 isHidden 同一套算子）：${err instanceof Error ? err.message : String(err)}`)
        }
      }
    })
  }
  if (ir.buttons.operationColumn !== undefined && ir.buttons.operationColumn !== false) {
    if (!isPlainObject(ir.buttons.operationColumn)) fail('buttons.operationColumn 必须是对象或 false')
    assertKnownKeys(ir.buttons.operationColumn, ['label', 'width', 'fixed'], 'buttons.operationColumn')
  }
  if (ir.buttons.operationColumn === false && Array.isArray(ir.buttons.row) && ir.buttons.row.length > 0) {
    fail('buttons.operationColumn=false 时不能同时声明 buttons.row（行按钮没有渲染位置）')
  }

  const dialogKeys = new Set<string>()
  if (ir.dialogs !== undefined) {
    if (!isPlainObject(ir.dialogs)) fail('dialogs 必须是「key → DialogSpec」对象')
    for (const [key, dialog] of Object.entries(ir.dialogs)) {
      const p = `dialogs.${key}`
      if (!TRUTHY_STRING(key)) fail('dialogs 的 key 必须是非空字符串')
      dialogKeys.add(key)
      if (!isPlainObject(dialog)) fail(`${p} 必须是对象`)
      assertKnownKeys(dialog, DIALOG_KEYS, p)
      assertJsonValue(dialog, p)
      if (dialog.fields !== undefined) {
        if (!Array.isArray(dialog.fields)) fail(`${p}.fields 必须是数组`)
        const dialogSeen = new Set<string>()
        dialog.fields.forEach((f, i) => checkField(f, `${p}.fields[${i}]`, dialogSeen))
      }
      if (dialog.layout !== undefined) {
        if (!isPlainObject(dialog.layout)) fail(`${p}.layout 必须是对象`)
        assertKnownKeys(dialog.layout, FORM_LAYOUT_KEYS, `${p}.layout`)
      }
      if (dialog.buttons !== undefined) {
        if (!Array.isArray(dialog.buttons)) fail(`${p}.buttons 必须是数组`)
        dialog.buttons.forEach((b, i) => checkButton(b, `${p}.buttons[${i}]`, DIALOG_BUTTON_KEYS))
      }
      if (dialog.buttons !== undefined) {
        // 弹窗按钮在 schema/IR 模式由运行时装配 click：只有 confirm/cancel 有确定行为。
        // custom 或省略 action 的按钮在 schema 模式是死按钮（生成器已告警），IR 没有 click 可挂 → 直接拒绝。
        dialog.buttons.forEach((b, i) => {
          const action = (b as CrudDialogButtonSpec).action
          if (action !== 'confirm' && action !== 'cancel') {
            fail(`${p}.buttons[${i}].action 必须是 'confirm' 或 'cancel'（实际 ${JSON.stringify(action)}）—— IR 不承载 click 函数`)
          }
        })
      }
    }
    // 全局 inForm 与弹窗字段的混用规则（规范形要求二选一，否则 to 会记 normalized loss）
    const globalInForm = (ir.fields as CrudFieldSpec[]).filter((f) => f.inForm)
    if (globalInForm.length > 0) {
      const anyOwn = (Object.values(ir.dialogs) as CrudDialogSpec[]).some((d) => d.fields !== undefined)
      if (Object.keys(ir.dialogs).length === 0) {
        fail('fields 有 inForm:true 但没有 dialogs 承载 —— 至少声明一个弹窗，或把 inForm 设为 false')
      }
      if (anyOwn) {
        fail(
          '全局 inForm 与 dialogs[k].fields 混用：规范形要求二选一 —— ' +
            '要么所有弹窗都不写 fields（继承全局 inForm），要么所有弹窗各自声明 fields 且全局字段 inForm:false',
        )
      }
    }
  } else if ((ir.fields as CrudFieldSpec[]).some((f) => f.inForm)) {
    fail('fields 有 inForm:true 但没有 dialogs 承载 —— 至少声明一个弹窗，或把 inForm 设为 false')
  }

  // 按钮引用校验：dialogKey 必须存在
  const buttonsToCheck = [
    ...(ir.buttons.toolbar ?? []).map((b, i) => [`buttons.toolbar[${i}]`, b] as const),
    ...(ir.buttons.table ?? []).map((b, i) => [`buttons.table[${i}]`, b] as const),
    ...(ir.buttons.row ?? []).map((b, i) => [`buttons.row[${i}]`, b] as const),
  ]
  for (const [path, b] of buttonsToCheck) {
    if (b.dialogKey !== undefined && !dialogKeys.has(b.dialogKey)) {
      fail(`${path}.dialogKey "${b.dialogKey}" 没有对应弹窗（dialogs 只有 ${dialogKeys.size ? [...dialogKeys].join(', ') : '（空）'}）`)
    }
  }

  if (ir.actions !== undefined) {
    if (!Array.isArray(ir.actions)) fail('actions 必须是数组')
    for (const [i, a] of ir.actions.entries()) {
      if (!(CRUD_ACTIONS as readonly string[]).includes(a as string)) fail(`actions[${i}] 只支持 ${CRUD_ACTIONS.join(' / ')}`)
    }
    if (new Set(ir.actions).size !== ir.actions.length) fail('actions 不允许重复项')
  }
  if (ir.pagination !== undefined) {
    if (!isPlainObject(ir.pagination)) fail('pagination 必须是对象')
    assertKnownKeys(ir.pagination, PAGINATION_KEYS, 'pagination')
    if (ir.pagination.pageSize !== undefined && (!Number.isInteger(ir.pagination.pageSize) || (ir.pagination.pageSize as number) < 1)) {
      fail('pagination.pageSize 必须是正整数')
    }
    if (ir.pagination.pageSizes !== undefined) {
      if (!Array.isArray(ir.pagination.pageSizes) || ir.pagination.pageSizes.some((n) => !Number.isInteger(n) || n < 1)) {
        fail('pagination.pageSizes 必须是正整数数组')
      }
    }
  }
  if (ir.table !== undefined && !isPlainObject(ir.table)) fail('table 必须是对象')
  if (ir.formLayout !== undefined) {
    if (!isPlainObject(ir.formLayout)) fail('formLayout 必须是对象')
    assertKnownKeys(ir.formLayout, FORM_LAYOUT_KEYS, 'formLayout')
  }
  if (ir.layout !== undefined) {
    if (!isPlainObject(ir.layout)) fail('layout 必须是对象')
    assertKnownKeys(ir.layout, LAYOUT_KEYS, 'layout')
    if (ir.layout.blocks !== undefined && !Array.isArray(ir.layout.blocks)) fail('layout.blocks 必须是数组')
  }
}

// ─── IR → CrudPageSchema ─────────────────────────────────────────────────────

const QUERY_DEFAULT_SPAN = (formtype: string): number => (formtype === 'DatePicker' || formtype === 'TimePicker' ? 8 : 6)
const FORM_DEFAULT_SPAN = 24
const requiredMessage = (label: string, formtype: string): string =>
  `请${SELECT_LIKE.has(formtype) ? '选择' : '输入'}${label}`
const requiredTrigger = (formtype: string): string => (SELECT_LIKE.has(formtype) ? 'change' : 'blur')

function projectColumnDataOptions(options: CrudDataOption[] | undefined): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(options) || options.length === 0) return undefined
  return options.map((o) => {
    const out: Record<string, unknown> = { label: o.label, value: o.value }
    if (o.tagType !== undefined) out.tagType = o.tagType
    return out
  })
}

function buildFormItemOf(field: CrudFieldSpec, context: 'query' | 'form', i18n: boolean): Record<string, unknown> {
  const formtype = field.formtype ?? 'Input'
  const item: Record<string, unknown> = {
    prop: field.prop,
    label: field.label,
  }
  if (field.labelKey) item.labelKey = field.labelKey
  else if (i18n) item.labelKey = `field.${field.prop}`
  item.formtype = formtype
  item.span =
    context === 'query'
      ? (field.querySpan ?? QUERY_DEFAULT_SPAN(formtype))
      : (field.formSpan ?? FORM_DEFAULT_SPAN)
  item.attrs = { clearable: true, ...(field.attrs ?? {}) }
  if (field.dataOptions) item.dataOptions = clone(field.dataOptions)
  if (field.apiParams) item.apiParams = clone(field.apiParams)
  if (field.group) item.group = field.group
  if (field.permissionValue) item.permissionValue = field.permissionValue
  if (field.isHidden !== undefined) item.isHidden = clone(field.isHidden)
  if (field.reactions !== undefined) item.reactions = clone(field.reactions)
  if (context === 'form') {
    const rules: Array<Record<string, unknown>> = []
    if (field.required) {
      rules.push({ required: true, message: requiredMessage(field.label, formtype), trigger: requiredTrigger(formtype) })
    }
    for (const r of field.rules ?? []) {
      const rule: Record<string, unknown> = { message: r.message }
      if (r.required) rule.required = true
      if (r.pattern !== undefined) rule.pattern = r.pattern
      if (r.min !== undefined) rule.min = r.min
      if (r.max !== undefined) rule.max = r.max
      if (r.type !== undefined) rule.type = r.type
      if (r.trigger !== undefined) rule.trigger = r.trigger
      rules.push(rule)
    }
    if (rules.length > 0) item.formItemOptions = { rules }
  }
  return item
}

function buildColumnOf(field: CrudFieldSpec, i18n: boolean): Record<string, unknown> {
  const col: Record<string, unknown> = { prop: field.prop, label: field.label }
  if (field.labelKey) col.labelKey = field.labelKey
  else if (i18n) col.labelKey = `field.${field.prop}`
  if (field.width !== undefined) col.width = field.width
  if (field.minWidth !== undefined) col.minWidth = field.minWidth
  if (field.align !== undefined) col.align = field.align
  if (field.fixed !== undefined) col.fixed = field.fixed
  if (field.sortable) col.sortable = true
  if (field.ellipsis) col.ellipsis = true
  if (field.filters !== undefined) col.filters = clone(field.filters)
  if (field.filterMultiple !== undefined) col.filterMultiple = field.filterMultiple
  if (field.filterMode !== undefined) col.filterMode = field.filterMode
  if (field.autoFilters) col.autoFilters = true
  if (field.permissionValue) col.permissionValue = field.permissionValue
  const colOptions = projectColumnDataOptions(field.dataOptions)
  if (colOptions) col.dataOptions = colOptions
  return col
}

const FORM_FACE_KEYS = [
  'formtype',
  'attrs',
  'querySpan',
  'formSpan',
  'group',
  'required',
  'rules',
  'apiParams',
  'isHidden',
  'reactions',
  'permissionValue',
  'dataOptions',
] as const
const COLUMN_FACE_KEYS = [
  'width',
  'minWidth',
  'align',
  'fixed',
  'sortable',
  'ellipsis',
  'filters',
  'filterMultiple',
  'filterMode',
  'autoFilters',
] as const

/** 记「该字段声明了这一面的属性，但它不投影到任何面」的 loss（不静默忽略）。 */
function reportUnprojectedFieldProps(
  field: CrudFieldSpec,
  path: string,
  losses: CrudProjectionLoss[],
): void {
  const formUsed = field.inQuery || field.inForm
  const tableUsed = field.inTable
  const present = (key: string): boolean => (field as unknown as Record<string, unknown>)[key] !== undefined
  if (!formUsed) {
    for (const key of FORM_FACE_KEYS) {
      if (present(key)) {
        losses.push({
          path: `${path}.${key}`,
          kind: 'dropped',
          detail: `字段只投影到表格（inQuery/inForm=false）：表单面属性 ${key} 不参与渲染`,
        })
      }
    }
    // 列面的 dataOptions 只保留 label/value/tagType
    const extras = field.dataOptions?.some((o) => o.children !== undefined || o.disabled !== undefined)
    if (extras) {
      losses.push({
        path: `${path}.dataOptions`,
        kind: 'dropped',
        detail: '表格列只消费 dataOptions 的 label/value/tagType；children/disabled 仅表单面使用',
      })
    }
  }
  if (!tableUsed) {
    for (const key of COLUMN_FACE_KEYS) {
      if (present(key)) {
        losses.push({
          path: `${path}.${key}`,
          kind: 'dropped',
          detail: `字段不投影到表格（inTable=false）：列面属性 ${key} 不参与渲染`,
        })
      }
    }
  }
  if (!field.inForm) {
    for (const key of ['required', 'rules', 'formSpan'] as const) {
      if (present(key)) {
        losses.push({
          path: `${path}.${key}`,
          kind: 'dropped',
          detail: `inForm=false：${key} 只作用于弹窗表单，查询表单不会消费它`,
        })
      }
    }
  }
  if (!field.inQuery && field.inForm && present('querySpan')) {
    losses.push({
      path: `${path}.querySpan`,
      kind: 'dropped',
      detail: 'inQuery=false：querySpan 只作用于查询表单',
    })
  }
}

const BUTTON_KEY_ORDER = ['key', 'name', 'type', 'icon', 'dialogKey', 'actionType', 'confirm', 'permissionValue'] as const

function pickButton(button: CrudButtonSpec | CrudTableButtonSpec | CrudRowButtonSpec, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const key of keys) {
    const v = (button as unknown as Record<string, unknown>)[key]
    if (v !== undefined) out[key] = clone(v)
  }
  return out
}

const DIALOG_PASSTHROUGH_KEYS = [
  'isDraggable',
  'maxHeight',
  'fullscreen',
  'isHiddenFooter',
  'showClose',
  'destroyOnClose',
  'modal',
  'closeOnClickModal',
  'closeOnPressEscape',
  'hiddenFullBtn',
  'appendTo',
  'cacheKey',
] as const

/**
 * 把 `CrudPageIR` 投影成运行时 `CrudPageSchema` + 宿主请求面。
 *
 * 不修改入参（深拷贝）；重复调用结果稳定。投影前先 `validateCrudIR`，所有「表达不了」
 * 都进 `losses`，不会悄悄丢。
 */
export function toCrudPageSchema(ir: CrudPageIR, opts: { i18n?: boolean } = {}): ToCrudPageSchemaResult {
  validateCrudIR(ir)
  const i18n = opts.i18n === true
  const losses: CrudProjectionLoss[] = []
  const fields = ir.fields
  const pathOfField = new Map<string, number>()
  fields.forEach((f, i) => {
    if (!pathOfField.has(f.prop)) pathOfField.set(f.prop, i)
  })
  const schema: Record<string, unknown> = {}

  // 查询表单（inQuery）
  const queryFields = fields.filter((f) => f.inQuery)
  if (queryFields.length > 0) {
    schema.formItems = queryFields.map((f) => buildFormItemOf(f, 'query', i18n))
  }

  // 表格列（inTable）—— 与 buildTableColumn 同一套列面键
  const tableFields = fields.filter((f) => f.inTable)
  schema.columns = tableFields.map((f) => buildColumnOf(f, i18n))

  // tableOptions：默认值对齐生成器；apiParams 来自 data.list
  const table = isPlainObject(ir.table) ? ir.table : {}
  const list = clone(ir.data.list)
  const apiParams: Record<string, unknown> = { url: list.url }
  if (list.method !== 'GET') apiParams.method = list.method
  const tableRest: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(table)) {
    if (
      k === 'apiParams' ||
      k === 'border' ||
      k === 'stripe' ||
      k === 'highlightCurrentRow' ||
      k === 'rowkey'
    ) {
      continue
    }
    tableRest[k] = clone(v)
  }
  schema.tableOptions = {
    border: table.border !== false,
    stripe: table.stripe !== false,
    highlightCurrentRow: table.highlightCurrentRow !== false,
    apiParams,
    rowkey: table.rowkey !== undefined ? table.rowkey : 'id',
    ...tableRest,
  }

  // formLayout（查询表单）
  if (ir.formLayout !== undefined) schema.formLayout = clone(ir.formLayout)

  // 弹窗：每个弹窗的字段 = 自有 fields（若声明）否则全局 inForm
  if (ir.dialogs !== undefined && Object.keys(ir.dialogs).length > 0) {
    const globalInForm = fields.filter((f) => f.inForm)
    const anyOwn = Object.values(ir.dialogs).some((d) => d.fields !== undefined)
    if (globalInForm.length > 0 && anyOwn) {
      // validateCrudIR 已拒绝；防御性保留
      losses.push({
        path: 'fields.inForm',
        kind: 'normalized',
        detail: '全局 inForm 与弹窗自有 fields 混用',
      })
    }
    const dialogs: Record<string, unknown> = {}
    for (const [key, dialog] of Object.entries(ir.dialogs)) {
      const dialogFields = dialog.fields !== undefined ? dialog.fields : globalInForm
      const out: Record<string, unknown> = {}
      if (dialog.title !== undefined) out.title = dialog.title
      if (dialog.width !== undefined) out.width = dialog.width
      if (dialogFields.length > 0) {
        out.formItems = dialogFields.map((f) => buildFormItemOf(f, 'form', i18n))
      }
      if (dialog.fields !== undefined && dialog.fields.length === 0) {
        losses.push({
          path: `dialogs.${key}.fields`,
          kind: 'normalized',
          detail: '空 fields 等价于不声明（to 不发射 formItems，读回时省略该键）；只有全局 inForm 时弹窗才会继承字段',
        })
      }
      if (dialog.layout !== undefined) out.formLayout = clone(dialog.layout)
      for (const k of DIALOG_PASSTHROUGH_KEYS) {
        if (dialog[k] !== undefined && dialog[k] !== false) out[k] = clone(dialog[k])
      }
      if (dialog.buttons !== undefined) out.configBtn = dialog.buttons.map((b) => pickButton(b, DIALOG_BUTTON_KEYS))
      // 确认按钮（显式 confirm 或省略 buttons 时组件自动生成的「确定」）需要 data.write[key]：
      // 没有时 :ir 模式不会自己发写请求，只能退回 legacy 的 btn-click 宿主事件。
      const hasConfirm = dialog.buttons === undefined || dialog.buttons.some((b) => b.action === 'confirm')
      if (hasConfirm && ir.data.write[key] === undefined) {
        losses.push({
          path: `dialogs.${key}.write`,
          kind: 'normalized',
          detail: `弹窗 "${key}" 有确认按钮但 data.write 没有 "${key}"：:ir 模式确认后不会发写请求（会退回宿主 btn-click 事件）`,
        })
      }
      dialogs[key] = out
    }
    schema.dialogs = dialogs
  } else {
    const globalInForm = fields.filter((f) => f.inForm)
    if (globalInForm.length > 0) {
      losses.push({
        path: 'fields.inForm',
        kind: 'dropped',
        detail: '没有弹窗承载 inForm 字段（dialogs 为空）',
      })
    }
  }

  // 按钮面
  if (ir.buttons.toolbar !== undefined) {
    schema.toolbarBtns = ir.buttons.toolbar.map((b) => pickButton(b, BUTTON_KEY_ORDER))
  }
  if (ir.buttons.table !== undefined) {
    schema.tableBtns = ir.buttons.table.map((b) => pickButton(b, TABLE_BUTTON_KEYS))
  }
  const rowButtons = ir.buttons.row ?? []
  if (ir.buttons.operationColumn === false) {
    schema.operationColumn = false
    if (rowButtons.length > 0) {
      // validateCrudIR 已拒绝；防御性保留
      losses.push({ path: 'buttons.row', kind: 'dropped', detail: 'operationColumn=false 时行按钮无渲染位置' })
    }
  } else if (ir.buttons.operationColumn !== undefined || rowButtons.length > 0) {
    const oc = isPlainObject(ir.buttons.operationColumn) ? ir.buttons.operationColumn : {}
    schema.operationColumn = {
      ...clone(oc),
      btns: rowButtons.map((b) => pickButton(b, ROW_BUTTON_KEYS)),
    }
  }

  // actions：显式声明才发射（不猜）
  if (ir.actions !== undefined) schema.actions = [...ir.actions]

  // pagination：与生成器一致，始终发射 pageSize（默认 10）；pageSizes 仅在声明时发射
  schema.pagination = {
    pageSize: ir.pagination?.pageSize ?? 10,
    ...(ir.pagination?.pageSizes ? { pageSizes: [...ir.pagination.pageSizes] } : {}),
  }

  // 逐字段 loss：声明了但不投影的面属性 / 弹窗字段的列面属性
  for (const f of fields) reportUnprojectedFieldProps(f, `fields[${pathOfField.get(f.prop) ?? 0}]`, losses)
  for (const [key, dialog] of Object.entries(ir.dialogs ?? {})) {
    for (const [i, f] of (dialog.fields ?? []).entries()) {
      reportUnprojectedFieldProps(f, `dialogs.${key}.fields[${i}]`, losses)
    }
  }
  if (ir.layout?.blocks !== undefined && ir.layout.blocks.length > 0) {
    losses.push({
      path: 'layout.blocks',
      kind: 'not-expressible',
      detail: '页面布局 blocks 属于 P1-4（composition@4 布局）；当前 CrudPageSchema 不承载',
    })
  }

  const host: CrudHostSpec = {
    list: clone(ir.data.list),
    write: clone(ir.data.write),
  }
  return { schema, host, losses }
}

// ─── CrudPageSchema → IR ─────────────────────────────────────────────────────

const SCHEMA_TOP_KEYS = [
  'formItems',
  'formLayout',
  'toolbarBtns',
  'tableBtns',
  'columns',
  'tableOptions',
  'pagination',
  'operationColumn',
  'dialogs',
  'actions',
  'dialogFormItems',
  'dialogOptions',
  'queryBtns',
  '__esPlusSource',
] as const

const FORM_ITEM_KNOWN = [
  'prop',
  'label',
  'labelKey',
  'formtype',
  'span',
  'attrs',
  'dataOptions',
  'apiParams',
  'group',
  'permissionValue',
  'isHidden',
  'reactions',
  'formItemOptions',
] as const

/** 从表单条目读回字段（query / form 两面共用；调用方填 inQuery/inTable/inForm）。 */
function fieldFromFormItem(
  item: unknown,
  ctx: 'query' | 'form',
  path: string,
  losses: CrudProjectionLoss[],
  flags: { inQuery: boolean; inTable: boolean; inForm: boolean },
): CrudFieldSpec | null {
  if (!isPlainObject(item)) {
    losses.push({ path, kind: 'not-expressible', detail: 'formItem 不是对象' })
    return null
  }
  if (!TRUTHY_STRING(item.prop) || !TRUTHY_STRING(item.label)) {
    losses.push({ path, kind: 'not-expressible', detail: 'formItem 缺 prop/label，无法投影为字段' })
    return null
  }
  if (Array.isArray(item.children)) {
    losses.push({ path: `${path}.children`, kind: 'not-expressible', detail: '嵌套表单容器（children）不在 P1-1a 的 IR 子集内' })
  }
  const field: CrudFieldSpec = { prop: item.prop, label: item.label, ...flags }
  for (const key of Object.keys(item)) {
    if (key === 'prop' || key === 'label' || key === 'children') continue
    if (!(FORM_ITEM_KNOWN as readonly string[]).includes(key)) {
      losses.push({ path: `${path}.${key}`, kind: 'not-expressible', detail: `formItem 键 ${key} 未投影（函数/自定义渲染属于逃生舱）` })
    }
  }
  // labelKey：派生键 field.<prop> 折回省略
  if (typeof item.labelKey === 'string') {
    if (item.labelKey !== `field.${field.prop}`) field.labelKey = item.labelKey
    else {
      losses.push({
        path: `${path}.labelKey`,
        kind: 'normalized',
        detail: '派生 labelKey（field.<prop>）来自 i18n：IR 不携带 i18n 选项，读回时省略（生成侧保留 i18n 配置即可）',
      })
    }
  } else if (item.labelKey !== undefined) {
    losses.push({ path: `${path}.labelKey`, kind: 'not-expressible', detail: 'labelKey 不是字符串' })
  }
  // formtype：默认 Input 省略
  if (typeof item.formtype === 'string') {
    if (item.formtype !== 'Input') field.formtype = item.formtype
  } else if (item.formtype !== undefined) {
    losses.push({ path: `${path}.formtype`, kind: 'not-expressible', detail: 'formtype 不是字符串' })
  }
  const formtype = field.formtype ?? 'Input'
  // span：默认值省略
  if (typeof item.span === 'number') {
    if (ctx === 'query') {
      const def = QUERY_DEFAULT_SPAN(formtype)
      if (item.span !== def) field.querySpan = item.span
    } else if (item.span !== FORM_DEFAULT_SPAN) {
      field.formSpan = item.span
    }
  } else if (item.span !== undefined) {
    losses.push({ path: `${path}.span`, kind: 'not-expressible', detail: 'span 不是数字' })
  }
  // attrs：剥掉默认 clearable:true
  if (isPlainObject(item.attrs)) {
    const attrs: Record<string, JsonValue> = {}
    for (const [k, v] of Object.entries(item.attrs)) {
      if (k === 'clearable' && v === true) continue
      if (v === undefined) continue
      attrs[k] = clone(v) as JsonValue
    }
    if (Object.keys(attrs).length > 0) field.attrs = attrs
  } else if (item.attrs !== undefined) {
    losses.push({ path: `${path}.attrs`, kind: 'not-expressible', detail: 'attrs 不是对象' })
  }
  if (item.dataOptions !== undefined) {
    if (Array.isArray(item.dataOptions)) field.dataOptions = clone(item.dataOptions) as CrudDataOption[]
    else losses.push({ path: `${path}.dataOptions`, kind: 'not-expressible', detail: 'dataOptions 不是数组' })
  }
  if (item.apiParams !== undefined) {
    if (isPlainObject(item.apiParams)) field.apiParams = clone(item.apiParams) as unknown as CrudApiParams
    else losses.push({ path: `${path}.apiParams`, kind: 'not-expressible', detail: 'apiParams 不是对象' })
  }
  if (typeof item.group === 'string' && item.group) field.group = item.group
  else if (item.group !== undefined) losses.push({ path: `${path}.group`, kind: 'not-expressible', detail: 'group 不是字符串' })
  if (typeof item.permissionValue === 'string' && item.permissionValue) field.permissionValue = item.permissionValue
  else if (item.permissionValue !== undefined) losses.push({ path: `${path}.permissionValue`, kind: 'not-expressible', detail: 'permissionValue 不是字符串' })
  if (item.isHidden !== undefined) {
    if (typeof item.isHidden === 'function') losses.push({ path: `${path}.isHidden`, kind: 'not-expressible', detail: 'isHidden 函数属于逃生舱' })
    else field.isHidden = clone(item.isHidden) as JsonValue
  }
  if (item.reactions !== undefined) {
    if (typeof item.reactions === 'function') losses.push({ path: `${path}.reactions`, kind: 'not-expressible', detail: 'reactions 函数属于逃生舱' })
    else field.reactions = clone(item.reactions) as JsonValue
  }
  // formItemOptions.rules：仅弹窗表单；自动 required 规则折回 required:true
  if (ctx === 'query') {
    if (item.formItemOptions !== undefined) {
      losses.push({ path: `${path}.formItemOptions`, kind: 'not-expressible', detail: '查询表单条目带 formItemOptions（生成器查询面不消费规则）' })
    }
  } else if (isPlainObject(item.formItemOptions)) {
    const unknownFIO = Object.keys(item.formItemOptions).filter((k) => k !== 'rules')
    for (const k of unknownFIO) losses.push({ path: `${path}.formItemOptions.${k}`, kind: 'not-expressible', detail: `formItemOptions.${k} 未投影` })
    if (item.formItemOptions.rules !== undefined) {
      if (!Array.isArray(item.formItemOptions.rules)) {
        losses.push({ path: `${path}.formItemOptions.rules`, kind: 'not-expressible', detail: 'rules 不是数组' })
      } else {
        const rules: CrudFieldRule[] = []
        let first = true
        for (const [ri, raw] of (item.formItemOptions.rules as unknown[]).entries()) {
          if (!isPlainObject(raw)) {
            losses.push({ path: `${path}.formItemOptions.rules[${ri}]`, kind: 'not-expressible', detail: 'rule 不是对象' })
            continue
          }
          const expected = { required: true, message: requiredMessage(field.label, formtype), trigger: requiredTrigger(formtype) }
          if (
            first &&
            raw.required === true &&
            raw.message === expected.message &&
            raw.trigger === expected.trigger &&
            Object.keys(raw).every((k) => ['required', 'message', 'trigger'].includes(k))
          ) {
            field.required = true
            first = false
            continue
          }
          first = false
          const known = ['message', 'required', 'pattern', 'min', 'max', 'type', 'trigger'] as const
          const rule: CrudFieldRule = { message: typeof raw.message === 'string' ? raw.message : '' }
          for (const k of Object.keys(raw)) {
            if (!(known as readonly string[]).includes(k)) {
              losses.push({ path: `${path}.formItemOptions.rules[${ri}].${k}`, kind: 'not-expressible', detail: `规则键 ${k} 未投影` })
            }
          }
          if (raw.required !== undefined) rule.required = raw.required === true
          if (typeof raw.pattern === 'string') rule.pattern = raw.pattern
          if (typeof raw.min === 'number') rule.min = raw.min
          if (typeof raw.max === 'number') rule.max = raw.max
          if (typeof raw.type === 'string') rule.type = raw.type
          if (typeof raw.trigger === 'string') rule.trigger = raw.trigger
          rules.push(rule)
        }
        if (rules.length > 0) field.rules = rules
      }
    }
  } else if (item.formItemOptions !== undefined) {
    losses.push({ path: `${path}.formItemOptions`, kind: 'not-expressible', detail: 'formItemOptions 不是对象' })
  }
  return field
}

const COLUMN_KNOWN = [
  'prop',
  'label',
  'labelKey',
  'width',
  'minWidth',
  'align',
  'fixed',
  'sortable',
  'ellipsis',
  'filters',
  'filterMultiple',
  'filterMode',
  'autoFilters',
  'permissionValue',
  'dataOptions',
] as const

/** 从表格列读回字段；非数据列 / 带 btns 的操作列 / 函数列进 losses 并跳过。 */
function fieldFromColumn(
  col: unknown,
  path: string,
  losses: CrudProjectionLoss[],
): CrudFieldSpec | null {
  if (!isPlainObject(col)) {
    losses.push({ path, kind: 'not-expressible', detail: '列不是对象' })
    return null
  }
  if (col.type !== undefined || !TRUTHY_STRING(col.prop)) {
    losses.push({ path, kind: 'not-expressible', detail: '非数据列（index/selection/expand 或无 prop）不投影为字段' })
    return null
  }
  if (Array.isArray(col.groups)) {
    losses.push({ path: `${path}.groups`, kind: 'not-expressible', detail: '多级表头（groups）不在 P1-1a 的 IR 子集内' })
    return null
  }
  if (col.btns !== undefined) {
    losses.push({ path: `${path}.btns`, kind: 'not-expressible', detail: '列内按钮（btns）不是行按钮面；IR 只有 operationColumn 行按钮' })
    return null
  }
  const label = typeof col.label === 'string' ? col.label : String(col.prop)
  const field: CrudFieldSpec = { prop: col.prop, label, inQuery: false, inTable: true, inForm: false }
  for (const key of Object.keys(col)) {
    if (key === 'prop' || key === 'label') continue
    if (!(COLUMN_KNOWN as readonly string[]).includes(key)) {
      losses.push({
        path: `${path}.${key}`,
        kind: 'not-expressible',
        detail: `列键 ${key} 未投影${key === 'render' || key === 'formatter' || key === 'scopedSlots' ? '（函数/插槽属于逃生舱）' : ''}`,
      })
    }
  }
  if (typeof col.labelKey === 'string') {
    if (col.labelKey !== `field.${field.prop}`) field.labelKey = col.labelKey
    else {
      losses.push({
        path: `${path}.labelKey`,
        kind: 'normalized',
        detail: '派生 labelKey（field.<prop>）来自 i18n：IR 不携带 i18n 选项，读回时省略（生成侧保留 i18n 配置即可）',
      })
    }
  } else if (col.labelKey !== undefined) {
    losses.push({ path: `${path}.labelKey`, kind: 'not-expressible', detail: 'labelKey 不是字符串' })
  }
  if (typeof col.width === 'number' || typeof col.width === 'string') field.width = col.width
  else if (col.width !== undefined) losses.push({ path: `${path}.width`, kind: 'not-expressible', detail: 'width 类型不支持' })
  if (typeof col.minWidth === 'number' || typeof col.minWidth === 'string') field.minWidth = col.minWidth
  else if (col.minWidth !== undefined) losses.push({ path: `${path}.minWidth`, kind: 'not-expressible', detail: 'minWidth 类型不支持' })
  if (col.align === 'left' || col.align === 'center' || col.align === 'right') field.align = col.align
  else if (col.align !== undefined) losses.push({ path: `${path}.align`, kind: 'not-expressible', detail: 'align 值不支持' })
  if (typeof col.fixed === 'boolean' || col.fixed === 'left' || col.fixed === 'right') field.fixed = col.fixed
  else if (col.fixed !== undefined) losses.push({ path: `${path}.fixed`, kind: 'not-expressible', detail: 'fixed 值不支持' })
  if (col.sortable === true) field.sortable = true
  else if (col.sortable !== undefined && col.sortable !== false) losses.push({ path: `${path}.sortable`, kind: 'not-expressible', detail: 'sortable 非布尔值' })
  if (col.ellipsis === true) field.ellipsis = true
  else if (col.ellipsis !== undefined && col.ellipsis !== false) losses.push({ path: `${path}.ellipsis`, kind: 'not-expressible', detail: 'ellipsis 非布尔值' })
  if (col.filters !== undefined) field.filters = clone(col.filters) as JsonValue
  if (col.filterMultiple !== undefined) field.filterMultiple = col.filterMultiple as boolean
  if (col.filterMode !== undefined) field.filterMode = String(col.filterMode)
  if (col.autoFilters !== undefined) field.autoFilters = col.autoFilters as boolean
  if (typeof col.permissionValue === 'string' && col.permissionValue) field.permissionValue = col.permissionValue
  else if (col.permissionValue !== undefined) losses.push({ path: `${path}.permissionValue`, kind: 'not-expressible', detail: 'permissionValue 不是字符串' })
  if (col.dataOptions !== undefined) {
    if (Array.isArray(col.dataOptions)) field.dataOptions = clone(col.dataOptions) as CrudDataOption[]
    else losses.push({ path: `${path}.dataOptions`, kind: 'not-expressible', detail: 'dataOptions 不是数组' })
  }
  return field
}

const TOOLBAR_BUTTON_KNOWN = ['key', 'name', 'type', 'icon', 'dialogKey', 'actionType', 'confirm', 'permissionValue'] as const
const TABLE_BUTTON_KNOWN = [...TOOLBAR_BUTTON_KNOWN, 'position', 'code'] as const
const ROW_BUTTON_KNOWN = ['key', 'name', 'type', 'icon', 'dialogKey', 'confirm', 'permissionValue', 'hidden', 'visibleWhen'] as const
const DIALOG_BUTTON_KNOWN = ['key', 'name', 'type', 'icon', 'action'] as const

function readButton(
  raw: unknown,
  path: string,
  known: readonly string[],
  losses: CrudProjectionLoss[],
): Record<string, unknown> | null {
  if (!isPlainObject(raw)) {
    losses.push({ path, kind: 'not-expressible', detail: '按钮不是对象' })
    return null
  }
  if (!TRUTHY_STRING(raw.name)) {
    losses.push({ path, kind: 'not-expressible', detail: '按钮缺 name' })
    return null
  }
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(raw)) {
    if (key === 'click' || typeof raw[key] === 'function') {
      losses.push({ path: `${path}.${key}`, kind: 'not-expressible', detail: `按钮的 ${key} 是函数（逃生舱），IR 不承载` })
      continue
    }
    if (!known.includes(key)) {
      losses.push({ path: `${path}.${key}`, kind: 'not-expressible', detail: `按钮键 ${key} 未投影` })
      continue
    }
    if (raw[key] !== undefined) out[key] = clone(raw[key])
  }
  if (out.hidden !== undefined && typeof out.hidden !== 'boolean') {
    // operate 列只认 boolean/function（对象会被当常真）→ IR 只保留布尔，其余记 loss
    losses.push({
      path: `${path}.hidden`,
      kind: 'not-expressible',
      detail: '行按钮 hidden 只支持布尔；声明式条件显隐请用 visibleWhen（JSONLogic 子集，P1-2d；函数式条件由宿主写法承担）',
    })
    delete out.hidden
  }
  return out as Record<string, unknown>
}

/**
 * `CrudPageSchema` → `CrudPageIR`。
 *
 * 只投影 JSON 可表达的规范子集；所有读不回的东西都进 `losses`。写请求需要 `{ host }`
 * 才能恢复（schema 不承载写请求）；没有 `host.write` 时记 `data.write` 的 loss。
 * 结构不成立（非对象 / 缺 columns / 缺 `tableOptions.apiParams.url`）时 `ir` 为 `null`。
 */
export function fromCrudPageSchema(
  input: unknown,
  opts: FromCrudPageSchemaOptions = {},
): FromCrudPageSchemaResult {
  const losses: CrudProjectionLoss[] = []
  const schema = input as Record<string, unknown>
  if (!isPlainObject(schema)) {
    return { ir: null, losses: [{ path: 'schema', kind: 'not-expressible', detail: 'schema 不是对象' }] }
  }
  if (!Array.isArray(schema.columns)) {
    return { ir: null, losses: [{ path: 'columns', kind: 'not-expressible', detail: 'schema 缺 columns 数组，不是 CrudPageSchema' }] }
  }
  // 顶层未知键
  for (const key of Object.keys(schema)) {
    if (!(SCHEMA_TOP_KEYS as readonly string[]).includes(key)) {
      losses.push({ path: key, kind: 'not-expressible', detail: `schema 顶层键 ${key} 未投影` })
    }
  }
  if (schema.__esPlusSource !== undefined) {
    losses.push({
      path: '__esPlusSource',
      kind: 'ignored-in-mode',
      detail: '生成出处由 read_page/readCompositionSource 管理，IR 不携带',
    })
  }
  for (const legacy of ['queryBtns', 'dialogFormItems', 'dialogOptions'] as const) {
    if (schema[legacy] !== undefined) {
      losses.push({ path: legacy, kind: 'not-expressible', detail: `旧版 schema 键 ${legacy} 未投影（请用 IR 的 buttons/dialogs）` })
    }
  }

  // 列表请求
  const tOpts = isPlainObject(schema.tableOptions) ? schema.tableOptions : {}
  const rawApi = isPlainObject(tOpts.apiParams) ? tOpts.apiParams : undefined
  if (!rawApi || !TRUTHY_STRING(rawApi.url)) {
    return {
      ir: null,
      losses: [...losses, { path: 'tableOptions.apiParams.url', kind: 'not-expressible', detail: '缺 apiParams.url，无法恢复 IR.data.list（IR 要求列表请求）' }],
    }
  }
  for (const k of Object.keys(rawApi)) {
    if (!['url', 'method'].includes(k)) {
      losses.push({ path: `tableOptions.apiParams.${k}`, kind: 'not-expressible', detail: `apiParams.${k} 未投影` })
    }
  }
  const rawMethod = rawApi.method === undefined ? 'GET' : rawApi.method
  if (!HTTP_METHODS.includes(rawMethod as CrudHttpMethod)) {
    losses.push({ path: 'tableOptions.apiParams.method', kind: 'not-expressible', detail: `apiParams.method=${JSON.stringify(rawMethod)} 不是支持的 HTTP 方法` })
  }
  const list: RequestSpec = {
    method: HTTP_METHODS.includes(rawMethod as CrudHttpMethod) ? (rawMethod as CrudHttpMethod) : 'GET',
    url: rawApi.url,
  }

  // 查询字段
  const queryFields: CrudFieldSpec[] = []
  if (schema.formItems !== undefined && !Array.isArray(schema.formItems)) {
    losses.push({ path: 'formItems', kind: 'not-expressible', detail: 'formItems 不是数组' })
  } else {
    for (const [i, item] of ((schema.formItems as unknown[] | undefined) ?? []).entries()) {
      const f = fieldFromFormItem(item, 'query', `formItems[${i}]`, losses, { inQuery: true, inTable: false, inForm: false })
      if (f) queryFields.push(f)
    }
  }

  // 表格列
  const tableFields: CrudFieldSpec[] = []
  for (const [i, col] of (schema.columns as unknown[]).entries()) {
    const f = fieldFromColumn(col, `columns[${i}]`, losses)
    if (f) tableFields.push(f)
  }

  // 合并查询面 + 表格面 → 基础字段（查询顺序在前，仅表格字段按列序追加在后面）
  const baseFields: CrudFieldSpec[] = queryFields.map((f) => ({ ...f }))
  const baseByProp = new Map<string, CrudFieldSpec>()
  for (const f of baseFields) baseByProp.set(f.prop, f)
  for (const tf of tableFields) {
    const base = baseByProp.get(tf.prop)
    if (base) {
      base.inTable = true
      // 列面属性 → 基础字段
      for (const k of COLUMN_FACE_KEYS) {
        const v = (tf as unknown as Record<string, unknown>)[k]
        if (v !== undefined) (base as unknown as Record<string, unknown>)[k] = clone(v)
      }
      // 表格列 dataOptions：仅当基础字段没有（查询面）dataOptions 时取列的
      if (base.dataOptions === undefined && tf.dataOptions !== undefined) base.dataOptions = clone(tf.dataOptions)
      // 表格列 label 与查询面 label 不同：查询面为基（弹窗/列共用 label）；列面差异不可表达 → loss
      if (tf.label !== base.label) {
        losses.push({ path: `columns[字段 ${tf.prop}]`, kind: 'normalized', detail: `列 label "${tf.label}" 与查询 label "${base.label}" 不同；IR 单字段共用一个 label（保留查询面）` })
      }
      if (tf.labelKey !== undefined && tf.labelKey !== base.labelKey) {
        losses.push({ path: `columns[字段 ${tf.prop}].labelKey`, kind: 'normalized', detail: '列表头 labelKey 与查询面不同；IR 单字段共用一个 labelKey' })
      }
      if (tf.dataOptions !== undefined && base.dataOptions !== undefined && JSON.stringify(tf.dataOptions) !== JSON.stringify(base.dataOptions)) {
        losses.push({ path: `columns[字段 ${tf.prop}].dataOptions`, kind: 'normalized', detail: '列面 dataOptions 与表单面不同；IR 单字段共用一份 dataOptions（保留查询面）' })
      }
    } else {
      baseFields.push({ ...tf })
      baseByProp.set(tf.prop, baseFields[baseFields.length - 1]!)
    }
  }

  // 弹窗
  const dialogsIn = isPlainObject(schema.dialogs) ? schema.dialogs : undefined
  if (schema.dialogs !== undefined && !isPlainObject(schema.dialogs)) {
    losses.push({ path: 'dialogs', kind: 'not-expressible', detail: 'dialogs 不是对象' })
  }
  interface ParsedDialog {
    key: string
    fields: CrudFieldSpec[] | null // null = 无 formItems
    meta: Record<string, unknown>
    configBtn?: CrudDialogButtonSpec[]
    path: string
  }
  const parsedDialogs: ParsedDialog[] = []
  if (dialogsIn) {
    const DIALOG_META_KEYS = ['title', 'width', 'formLayout', ...DIALOG_PASSTHROUGH_KEYS] as const
    for (const [key, raw] of Object.entries(dialogsIn)) {
      const p = `dialogs.${key}`
      if (!isPlainObject(raw)) {
        losses.push({ path: p, kind: 'not-expressible', detail: '弹窗不是对象' })
        continue
      }
      for (const k of Object.keys(raw)) {
        if (k === 'formItems' || k === 'configBtn' || (DIALOG_META_KEYS as readonly string[]).includes(k)) continue
        losses.push({ path: `${p}.${k}`, kind: 'not-expressible', detail: `弹窗键 ${k} 未投影${k === 'render' || k === 'onConfirm' || k === 'onOpen' || k === 'onClose' || k === 'hasCustomRender' ? '（函数/自定义渲染属于逃生舱）' : ''}` })
      }
      const meta: Record<string, unknown> = {}
      if (raw.title !== undefined) {
        if (typeof raw.title === 'string') meta.title = raw.title
        else losses.push({ path: `${p}.title`, kind: 'not-expressible', detail: 'title 是函数（动态标题），IR 不承载' })
      }
      if (raw.width !== undefined) {
        if (typeof raw.width === 'string' || typeof raw.width === 'number') meta.width = raw.width
        else losses.push({ path: `${p}.width`, kind: 'not-expressible', detail: 'width 类型不支持' })
      }
      if (raw.formLayout !== undefined) {
        if (isPlainObject(raw.formLayout)) {
          const fl: Record<string, unknown> = {}
          for (const k of Object.keys(raw.formLayout)) {
            if ((FORM_LAYOUT_KEYS as readonly string[]).includes(k)) fl[k] = clone(raw.formLayout[k])
            else losses.push({ path: `${p}.formLayout.${k}`, kind: 'not-expressible', detail: `formLayout.${k} 未投影` })
          }
          if (Object.keys(fl).length > 0) meta.layout = fl
        } else {
          losses.push({ path: `${p}.formLayout`, kind: 'not-expressible', detail: 'formLayout 不是对象' })
        }
      }
      for (const k of DIALOG_PASSTHROUGH_KEYS) {
        const v = raw[k]
        if (v === undefined) continue
        if (typeof v === 'function') {
          losses.push({ path: `${p}.${k}`, kind: 'not-expressible', detail: `${k} 是函数，IR 不承载` })
          continue
        }
        if (k === 'appendTo' && typeof v !== 'string') {
          losses.push({ path: `${p}.appendTo`, kind: 'not-expressible', detail: 'appendTo 为 DOM 元素，IR 只收字符串选择器' })
          continue
        }
        if (v !== false) meta[k] = clone(v)
      }
      let fields: CrudFieldSpec[] | null = null
      if (raw.formItems !== undefined) {
        if (!Array.isArray(raw.formItems)) {
          losses.push({ path: `${p}.formItems`, kind: 'not-expressible', detail: 'formItems 不是数组' })
        } else {
          fields = []
          for (const [i, item] of raw.formItems.entries()) {
            const f = fieldFromFormItem(item, 'form', `${p}.formItems[${i}]`, losses, { inQuery: false, inTable: false, inForm: true })
            if (f) fields.push(f)
          }
        }
      }
      let configBtn: CrudDialogButtonSpec[] | undefined
      if (raw.configBtn !== undefined) {
        if (!Array.isArray(raw.configBtn)) {
          losses.push({ path: `${p}.configBtn`, kind: 'not-expressible', detail: 'configBtn 不是数组' })
        } else {
          configBtn = []
          for (const [i, b] of raw.configBtn.entries()) {
            const btn = readButton(b, `${p}.configBtn[${i}]`, DIALOG_BUTTON_KNOWN, losses)
            if (!btn) continue
            const action = (btn as { action?: unknown }).action
            if (action !== 'confirm' && action !== 'cancel') {
              losses.push({
                path: `${p}.configBtn[${i}].action`,
                kind: 'not-expressible',
                detail: `schema 模式的 configBtn "action=${String(action)}" 没有 click（死按钮/自定义按钮）；IR 只承载 confirm/cancel`,
              })
              continue
            }
            configBtn.push(btn as unknown as CrudDialogButtonSpec)
          }
        }
      }
      parsedDialogs.push({ key, fields, meta, configBtn, path: p })
    }
  }

  // 弹窗字段提升（hoist）：所有弹窗都有相同字段集且与查询面兼容 → 全局 inForm
  let hoisted = false
  let perDialogFields: Map<string, CrudFieldSpec[]> | undefined
  const dialogsWithForm = parsedDialogs.filter((d) => d.fields !== null)
  if (dialogsWithForm.length > 0 && dialogsWithForm.length === parsedDialogs.length) {
    // 所有弹窗都带 formItems：先看成否一致
    const first = dialogsWithForm[0]!.fields!
    const same = dialogsWithForm.every(
      (d) =>
        d.fields !== null &&
        d.fields.length === first.length &&
        d.fields.every((f, i) => formFaceEqual(f, first[i]!)),
    )
    if (same) {
      // 与查询/表格面兼容：相同 prop 的查询面属性必须与弹窗一致（required/rules/formSpan 由弹窗带入）
      let compatible = true
      for (const df of first) {
        const base = baseByProp.get(df.prop)
        if (!base) continue
        if (!base.inQuery && !base.inTable) continue
        if (!formFaceCompatibleWithQuery(base, df, losses)) compatible = false
      }
      if (compatible) {
        hoisted = true
        for (const df of first) {
          const base = baseByProp.get(df.prop)
          if (base) {
            base.inForm = true
            base.required = df.required
            if (base.required === undefined) delete base.required
            base.rules = df.rules
            if (base.rules === undefined) delete base.rules
            base.formSpan = df.formSpan
            if (base.formSpan === undefined) delete base.formSpan
          } else {
            const nf: CrudFieldSpec = { ...df, inQuery: false, inTable: false, inForm: true }
            baseFields.push(nf)
            baseByProp.set(nf.prop, nf)
          }
        }
      }
    }
    if (!hoisted) {
      perDialogFields = new Map()
      for (const d of dialogsWithForm) perDialogFields.set(d.key, d.fields!)
    }
  } else if (dialogsWithForm.length > 0) {
    // 只有部分弹窗带 formItems：按弹窗保留字段（全局 inForm 不成立）
    perDialogFields = new Map()
    for (const d of dialogsWithForm) perDialogFields.set(d.key, d.fields!)
  }

  // 弹窗组装
  const dialogsOut: Record<string, CrudDialogSpec> = {}
  for (const d of parsedDialogs) {
    const out: CrudDialogSpec = { ...(d.meta as unknown as CrudDialogSpec) }
    if (perDialogFields?.has(d.key)) {
      const list = perDialogFields.get(d.key)!
      if (list.length > 0) out.fields = list
    }
    if (d.configBtn !== undefined) {
      // custom 按钮没有 click（schema 模式已告警）：读回时保留 action，交给宿主/后续批次
      out.buttons = d.configBtn
    }
    dialogsOut[d.key] = out
  }

  // 按钮面
  const buttons: CrudPageIR['buttons'] = {}
  if (schema.toolbarBtns !== undefined) {
    if (!Array.isArray(schema.toolbarBtns)) losses.push({ path: 'toolbarBtns', kind: 'not-expressible', detail: 'toolbarBtns 不是数组' })
    else {
      const list: CrudButtonSpec[] = []
      schema.toolbarBtns.forEach((b, i) => {
        const btn = readButton(b, `toolbarBtns[${i}]`, TOOLBAR_BUTTON_KNOWN, losses)
        if (btn) list.push(btn as unknown as CrudButtonSpec)
      })
      buttons.toolbar = list
    }
  }
  if (schema.tableBtns !== undefined) {
    if (!Array.isArray(schema.tableBtns)) losses.push({ path: 'tableBtns', kind: 'not-expressible', detail: 'tableBtns 不是数组' })
    else {
      const list: CrudTableButtonSpec[] = []
      schema.tableBtns.forEach((b, i) => {
        const btn = readButton(b, `tableBtns[${i}]`, TABLE_BUTTON_KNOWN, losses)
        if (btn) list.push(btn as unknown as CrudTableButtonSpec)
      })
      buttons.table = list
    }
  }
  if (schema.operationColumn === false) {
    buttons.operationColumn = false
  } else if (schema.operationColumn !== undefined) {
    if (!isPlainObject(schema.operationColumn)) {
      losses.push({ path: 'operationColumn', kind: 'not-expressible', detail: 'operationColumn 既非 false 也非对象' })
    } else {
      const oc: CrudOperationColumnSpec = {}
      for (const [k, v] of Object.entries(schema.operationColumn)) {
        if (k === 'btns') continue
        if (k === 'label' || k === 'width' || k === 'fixed') (oc as Record<string, unknown>)[k] = clone(v)
        else losses.push({ path: `operationColumn.${k}`, kind: 'not-expressible', detail: `operationColumn.${k} 未投影` })
      }
      if (Object.keys(oc).length > 0) buttons.operationColumn = oc
      if (schema.operationColumn.btns !== undefined) {
        if (!Array.isArray(schema.operationColumn.btns)) {
          losses.push({ path: 'operationColumn.btns', kind: 'not-expressible', detail: 'operationColumn.btns 不是数组' })
        } else {
          const row: CrudRowButtonSpec[] = []
          schema.operationColumn.btns.forEach((b, i) => {
            const btn = readButton(b, `operationColumn.btns[${i}]`, ROW_BUTTON_KNOWN, losses)
            if (btn) row.push(btn as unknown as CrudRowButtonSpec)
          })
          buttons.row = row
        }
      }
    }
  } else if (schema.operationColumn === undefined) {
    // schema 未显式给 operationColumn：若 columns 里带 btns 的操作列已在上方记为 loss
  }

  // tableOptions → table + list（剥默认值）
  const table: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(tOpts)) {
    if (k === 'apiParams' || k === 'border' || k === 'stripe' || k === 'highlightCurrentRow' || k === 'rowkey') continue
    if (typeof v === 'function') {
      losses.push({ path: `tableOptions.${k}`, kind: 'not-expressible', detail: `tableOptions.${k} 是函数（逃生舱），IR 不承载` })
      continue
    }
    table[k] = clone(v)
  }
  if (tOpts.border === false) table.border = false
  if (tOpts.stripe === false) table.stripe = false
  if (tOpts.highlightCurrentRow === false) table.highlightCurrentRow = false
  if (tOpts.rowkey !== undefined && tOpts.rowkey !== 'id') table.rowkey = clone(tOpts.rowkey)

  // pagination
  let pagination: CrudPageIR['pagination']
  if (schema.pagination !== undefined) {
    if (!isPlainObject(schema.pagination)) {
      losses.push({ path: 'pagination', kind: 'not-expressible', detail: 'pagination 不是对象' })
    } else {
      for (const k of Object.keys(schema.pagination)) {
        if (!['pageSize', 'pageSizes'].includes(k)) losses.push({ path: `pagination.${k}`, kind: 'not-expressible', detail: `pagination.${k} 未投影` })
      }
      const pg: { pageSize?: number; pageSizes?: number[] } = {}
      if (typeof schema.pagination.pageSize === 'number' && schema.pagination.pageSize !== 10) pg.pageSize = schema.pagination.pageSize
      if (Array.isArray(schema.pagination.pageSizes)) pg.pageSizes = [...(schema.pagination.pageSizes as number[])]
      if (Object.keys(pg).length > 0) pagination = pg
    }
  }

  // formLayout（查询）
  let formLayout: CrudFormLayout | undefined
  if (schema.formLayout !== undefined) {
    if (!isPlainObject(schema.formLayout)) {
      losses.push({ path: 'formLayout', kind: 'not-expressible', detail: 'formLayout 不是对象' })
    } else {
      const fl: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(schema.formLayout)) {
        if ((FORM_LAYOUT_KEYS as readonly string[]).includes(k)) fl[k] = clone(v)
        else losses.push({ path: `formLayout.${k}`, kind: 'not-expressible', detail: `formLayout.${k} 未投影` })
      }
      if (Object.keys(fl).length > 0) formLayout = fl as CrudFormLayout
    }
  }

  // actions
  let actions: CrudActionName[] | undefined
  if (schema.actions !== undefined) {
    if (Array.isArray(schema.actions) && schema.actions.every((a) => (CRUD_ACTIONS as readonly string[]).includes(a as string))) {
      actions = [...(schema.actions as CrudActionName[])]
    } else {
      losses.push({ path: 'actions', kind: 'not-expressible', detail: 'actions 不是合法的动作名数组' })
    }
  }

  // 写请求：只从 host 恢复
  const write: Record<string, RequestSpec> = {}
  const hostWrite = opts.host?.write
  if (hostWrite !== undefined) {
    if (!isPlainObject(hostWrite)) {
      losses.push({ path: 'host.write', kind: 'not-expressible', detail: 'host.write 不是对象' })
    } else {
      for (const [k, spec] of Object.entries(hostWrite)) {
        try {
          checkRequest(spec, `host.write.${k}`)
          write[k] = clone(spec as RequestSpec)
        } catch (err) {
          losses.push({ path: `host.write.${k}`, kind: 'not-expressible', detail: (err as Error).message })
        }
      }
    }
  } else {
    losses.push({
      path: 'data.write',
      kind: 'not-expressible',
      detail: 'schema 不承载写请求；传入 { host: toCrudPageSchema(ir).host } 可无损恢复（否则 IR.data.write 为空对象）',
    })
  }
  const hostList = opts.host?.list
  if (hostList !== undefined && JSON.stringify(hostList) !== JSON.stringify(list)) {
    losses.push({
      path: 'host.list',
      kind: 'normalized',
      detail: `host.list 与 schema.tableOptions.apiParams 不一致（${JSON.stringify(hostList)} vs ${JSON.stringify(list)}）；以 schema 为准`,
    })
  }

  const ir: CrudPageIR = {
    contract: CRUD_PAGE_IR_CONTRACT,
    data: { list, write },
    fields: baseFields,
    buttons,
    ...(Object.keys(dialogsOut).length > 0 ? { dialogs: dialogsOut } : {}),
    ...(actions !== undefined ? { actions } : {}),
    ...(pagination !== undefined ? { pagination } : {}),
    ...(Object.keys(table).length > 0 ? { table } : {}),
    ...(formLayout !== undefined ? { formLayout } : {}),
  }
  return { ir, losses }
}

/** 表单面配置是否等价（用于弹窗字段提升判定）。 */
function formFaceEqual(a: CrudFieldSpec, b: CrudFieldSpec): boolean {
  const pick = (f: CrudFieldSpec): Record<string, unknown> => {
    const out: Record<string, unknown> = {
      prop: f.prop,
      label: f.label,
      labelKey: f.labelKey,
      formtype: f.formtype ?? 'Input',
      attrs: f.attrs ?? {},
      required: f.required === true,
      rules: f.rules ?? [],
      formSpan: f.formSpan ?? FORM_DEFAULT_SPAN,
      group: f.group,
      permissionValue: f.permissionValue,
      isHidden: f.isHidden,
      reactions: f.reactions,
      dataOptions: f.dataOptions,
      apiParams: f.apiParams,
    }
    return out
  }
  return JSON.stringify(pick(a)) === JSON.stringify(pick(b))
}

/** 查询/表格基础字段的查询面属性是否与弹窗字段兼容（弹窗可补齐 required/rules/formSpan）。 */
function formFaceCompatibleWithQuery(base: CrudFieldSpec, dialogField: CrudFieldSpec, losses: CrudProjectionLoss[]): boolean {
  if (!base.inQuery) {
    // 仅表格字段没有查询面属性：弹窗字段可自由定义（表单面属性已在 from 时被列为「查询/表格面不消费」之外）
    return true
  }
  const faceKeys = ['label', 'labelKey', 'formtype', 'attrs', 'group', 'permissionValue', 'isHidden', 'reactions', 'dataOptions', 'apiParams'] as const
  for (const k of faceKeys) {
    const a = (base as unknown as Record<string, unknown>)[k]
    const b = (dialogField as unknown as Record<string, unknown>)[k]
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      losses.push({
        path: `dialogs[字段 ${dialogField.prop}]`,
        kind: 'normalized',
        detail: `弹窗表单与查询面的 ${k} 不同；IR 单字段共用一个表单面，读回不提升为全局 inForm（保留为弹窗字段）`,
      })
      return false
    }
  }
  return true
}

// ─── RequestSpec 运行时解析（P1-1b 的 host/:ir 运行时共用） ────────────────────

export interface CrudRequestContext {
  row?: Record<string, unknown>
  form?: Record<string, unknown>
}

export interface ResolvedCrudRequest {
  url: string
  method: CrudHttpMethod
  data?: Record<string, unknown>
}

const PARAM_RE = /:([A-Za-z_$][\w$]*)/g

function readPath(source: Record<string, unknown> | undefined, path: string): unknown {
  if (!source) return undefined
  let cur: unknown = source
  for (const seg of path.split('.')) {
    if (!isPlainObject(cur)) return undefined
    cur = cur[seg]
  }
  return cur
}

/**
 * 把 `RequestSpec` 解析成实际请求参数。
 *
 * - `url` 的 `:param` 从 `row[param]` → `form[param]` 取（`id` 依次回退）；取不到直接抛错，
 *   不发出带字面量 `:id` 的请求；
 * - `body:'form'` → 表单模型；`'row'` → 当前行；对象映射 → 按 `row.<path>` / `form.<path>`
 *   取值（单层路径，不把整行倒出去）。
 */
export function resolveCrudRequest(spec: RequestSpec, ctx: CrudRequestContext = {}): ResolvedCrudRequest {
  const row = ctx.row ?? {}
  const form = ctx.form ?? {}
  const url = spec.url.replace(PARAM_RE, (_m, name: string) => {
    let value = row[name]
    if (value === undefined || value === null || value === '') value = form[name]
    if (value === undefined || value === null) {
      fail(`请求 URL "${spec.url}" 的参数 ":${name}" 无法从 row/form 解析`)
    }
    return encodeURIComponent(String(value))
  })
  const out: ResolvedCrudRequest = { url, method: spec.method }
  if (spec.body === 'form') out.data = clone(form)
  else if (spec.body === 'row') out.data = clone(row)
  else if (isPlainObject(spec.body)) {
    const data: Record<string, unknown> = {}
    for (const [field, expr] of Object.entries(spec.body)) {
      const [source, key] = expr.split('.') as ['row' | 'form', string]
      const value = readPath(source === 'row' ? row : form, key)
      if (value === undefined) {
        fail(`请求体映射 "${field}": "${expr}" 在 ${source} 上取不到值`)
      }
      data[field] = clone(value)
    }
    out.data = data
  }
  return out
}

// ─── IR 写请求执行（P1-1b 的 :ir 运行时 / 宿主共用） ────────────────────────────

export interface CrudIrWriteOptions {
  /** 宿主注入的请求函数（组件 props.httpRequest 或全局 httpRequest）。 */
  httpRequest: (params: Record<string, unknown>) => Promise<unknown>
  /** onSuccess:'refresh' —— 保留查询条件重取当前页。 */
  refresh?: () => unknown
  /** onSuccess:'reload' —— 回第 1 页重取。 */
  reload?: () => unknown
  /** 当前行（对话框确认时的原行 / 行按钮的 row）。 */
  row?: Record<string, unknown>
  /** 表单模型（对话框确认时的 formData；工具栏按钮为查询模型）。 */
  form?: Record<string, unknown>
}

export interface CrudIrWriteResult {
  key: string
  spec: RequestSpec
  result: unknown
}

/**
 * 执行一个 IR 写请求：`data.write[key]` → `resolveCrudRequest` → `httpRequest` → `onSuccess`。
 *
 * `onSuccess` 语义（缺省 `'refresh'`）：
 *   - `refresh`：保留查询条件重取当前页；
 *   - `reload`：回第 1 页重取；
 *   - `patch-row`：**不重取** —— 有 `row` 时把 `form`（对话框编辑）或返回对象（行内写）
 *     合并进该行；适合就地更新，删除类写请求请用 `refresh`/`reload`；
 *   - `none`：不动表格。
 *
 * 请求抛错时原样向上抛（不执行 onSuccess）；调用方（组件）负责提示并保持弹窗打开。
 */
export async function runCrudIrWrite(
  ir: CrudPageIR,
  key: string,
  options: CrudIrWriteOptions,
): Promise<CrudIrWriteResult> {
  const spec = ir.data.write[key]
  if (!spec) fail(`没有 data.write["${key}"]：无法执行写请求`)
  const params = resolveCrudRequest(spec, { row: options.row, form: options.form })
  const result = await options.httpRequest(params as unknown as Record<string, unknown>)
  const onSuccess = spec.onSuccess ?? 'refresh'
  if (onSuccess === 'refresh') {
    await options.refresh?.()
  } else if (onSuccess === 'reload') {
    await options.reload?.()
  } else if (onSuccess === 'patch-row') {
    const row = options.row
    if (row) {
      if (options.form && isPlainObject(options.form)) {
        for (const [k, v] of Object.entries(options.form)) row[k] = clone(v)
      } else if (isPlainObject(result)) {
        for (const [k, v] of Object.entries(result)) row[k] = clone(v)
      }
    }
  }
  return { key, spec, result }
}

// ─── :ir 运行时绑定（P1-1b；三端 es-crud-page 共用） ───────────────────────────

export interface CrudIrBindHooks {
  /** 组件传入的 httpRequest prop 或全局 httpRequest。 */
  httpRequest: (params: Record<string, unknown>) => Promise<unknown>
  /** 保留查询条件重取当前页（组件 refresh）。 */
  refresh?: () => unknown
  /** 回第 1 页重取（组件 reload）。 */
  reload?: () => unknown
  /** 写请求失败时的提示回调（组件接目标 UI 库的 message.error）。 */
  onError?: (error: unknown) => void
}

/**
 * 把 `CrudPageIR` 投影成「可直接喂给 `<es-crud-page :schema>` 的运行时 schema」。
 *
 * 三端 `es-crud-page` 的 `:ir` 模式共用本函数：`toCrudPageSchema(ir)` 得到渲染 schema，
 * 再把 `data.write` 执行的闭包按**既有扩展点**挂回去（不新增事件协议）：
 *   - 弹窗确认：`dialogs[k].onConfirm(formData, context)`（组件 `validateAndConfirm` 已支持）；
 *     成功后由闭包 `context.close()`；失败先 `onError` 再抛出（组件保持弹窗打开）；
 *   - 行按钮 / 工具栏按钮 / 表格工具栏按钮：无 `dialogKey`、有 `data.write[key]` 时挂 `click`；
 *     失败 `onError`（不冒泡成 unhandled rejection）。
 *
 * 键的取值与组件分派一致：行按钮 `key || name`；工具栏/表格按钮 `key || actionType || name`；
 * 弹窗用弹窗 key。没有 `data.write[key]` 的按钮/弹窗保持原行为（宿主事件 / legacy emit），
 * 不在这里猜。
 */
export function bindCrudIrSchema(ir: CrudPageIR, hooks: CrudIrBindHooks): Record<string, unknown> {
  const { schema, host } = toCrudPageSchema(ir)
  const write = host.write
  const report = (error: unknown): void => {
    hooks.onError?.(error)
  }
  const doWrite = async (
    key: string,
    ctx: { row?: Record<string, unknown>; form?: Record<string, unknown> },
  ): Promise<CrudIrWriteResult> =>
    runCrudIrWrite(ir, key, {
      httpRequest: hooks.httpRequest,
      refresh: hooks.refresh,
      reload: hooks.reload,
      row: ctx.row,
      form: ctx.form,
    })

  // 弹窗确认 → data.write[弹窗 key]
  const dialogs = schema.dialogs as Record<string, Record<string, unknown>> | undefined
  for (const [key, dialog] of Object.entries(dialogs ?? {})) {
    if (write[key] === undefined || typeof dialog.onConfirm === 'function') continue
    dialog.onConfirm = async (
      formData: Record<string, unknown>,
      context: { row?: Record<string, unknown>; close?: () => void },
    ): Promise<void> => {
      try {
        await doWrite(key, { row: context?.row, form: formData })
        context?.close?.()
      } catch (error) {
        report(error)
        throw error
      }
    }
  }

  // 行按钮 → data.write[key]
  const opCol = schema.operationColumn as { btns?: Array<Record<string, unknown>> } | false | undefined
  if (opCol && typeof opCol === 'object' && Array.isArray(opCol.btns)) {
    for (const btn of opCol.btns) {
      const key = typeof btn.key === 'string' && btn.key ? btn.key : typeof btn.name === 'string' ? btn.name : ''
      if (!key || btn.dialogKey || typeof btn.click === 'function' || write[key] === undefined) continue
      btn.click = (row: Record<string, unknown>): void => {
        void doWrite(key, { row }).catch(report)
      }
    }
  }

  // 工具栏 / 表格工具栏按钮 → data.write[key]
  for (const listKey of ['toolbarBtns', 'tableBtns'] as const) {
    const list = schema[listKey]
    if (!Array.isArray(list)) continue
    for (const btn of list as Array<Record<string, unknown>>) {
      const key =
        typeof btn.key === 'string' && btn.key
          ? btn.key
          : typeof btn.actionType === 'string' && btn.actionType
            ? btn.actionType
            : typeof btn.name === 'string'
              ? btn.name
              : ''
      if (!key || btn.dialogKey || typeof btn.click === 'function' || write[key] === undefined) continue
      btn.click = (model: Record<string, unknown>): void => {
        void doWrite(key, { form: model }).catch(report)
      }
    }
  }

  return schema
}
