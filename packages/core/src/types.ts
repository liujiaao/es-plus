/**
 * 框架无关的类型定义
 *
 * 这些类型描述 es-plus 的"配置层"数据形状（columns / formItemList / options 等），
 * 它们不依赖任何 Vue 或 Element 类型，可被 Vue 2 / Vue 3 渲染层共享。
 *
 * 设计原则：
 * 1. 不 import 任何 vue / element-plus / element-ui 类型
 * 2. 使用 unknown 替代具体 VNode 类型 —— 由各渲染层包装
 * 3. 对 Element 特定 props（type/size 等）使用宽松字面量联合
 *
 * 提取自 packages/vue3/src/types/index.ts，
 * 移除 VNode / RenderFunction / FormProps / ButtonProps 引用。
 */

// ============================================================================
// 通用基础类型
// ============================================================================

// 组件档的配置形状由 config.ts 定义（归一化规则也在那边），这里只引用类型
import type { EsTableGlobalConfig, EsFormGlobalConfig } from './config.js'
import type { BuiltinMessages, LocaleOption } from './locale.js'

/**
 * 通用 model 数据形状（表单/表格行数据）
 * 使用宽松约束，允许任意 JSON 兼容值
 */
export type ModelData = Record<string, unknown>

/**
 * 渲染上下文中的 h 函数 —— 由渲染层（Vue 2 createElement / Vue 3 h）注入
 * 此处使用 unknown 表示"任意可调用的渲染函数"
 */
export type RenderFn = (...args: unknown[]) => unknown

/**
 * 通用 VNode 占位符 —— 不引入 vue 依赖，渲染层自行约束
 */
export type AnyVNode = unknown

/**
 * 按钮类型字面量（覆盖 Element Plus / Element UI 通用集合）
 *
 * 包含 '' 空字符串：element-plus 的 ButtonProps['type'] 把 '' 视为
 * "无特定 type"（落到默认按钮样式），element-ui 同样接受空值。
 * 不加这个会让 vue3/vue2 的 BtnConfig.type（继承自 ButtonProps['type']）
 * 在传入 core 函数时类型不兼容。
 */
export type EsButtonType =
  | ''
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'text'

/**
 * 按钮尺寸字面量
 *
 * 包含 '' 空字符串：element-plus 的 ButtonProps['size'] 把 '' 视为
 * "继承父级尺寸"，element-ui 同样接受空值。同 EsButtonType，省略 ''
 * 会导致 vue3/vue2 的 BtnConfig 在传入 core 函数时类型不兼容。
 */
export type EsButtonSize = '' | 'large' | 'default' | 'small' | 'medium' | 'mini'

/**
 * 表格尺寸字面量（兼容 Element UI 的 medium/mini）
 */
export type EsTableSize = 'large' | 'default' | 'small' | 'medium' | 'mini'

// ============================================================================
// API 请求类型
// ============================================================================

/**
 * API 请求参数配置
 * 用于 EsTable.options.apiParams、FormItemOption.apiParams、CrudPage 的 dataSource 等
 */
export interface ApiParams {
  /** 请求 URL（必填） */
  url: string
  /** HTTP 方法 */
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | string
  /** 请求头 */
  headers?: Record<string, string>
  /** 默认 model 参数（合并到 formParams 之前） */
  model?: Record<string, unknown>
  /** 透传给底层 httpRequest 的额外配置 */
  options?: Record<string, unknown>
  /** 字段映射别名（labelField/valueField 用于下拉选项） */
  labelField?: string
  valueField?: string
}

// ============================================================================
// 表单字段类型
// ============================================================================

/**
 * 内置表单输入类型
 * - 'Input'        → ElInput / el-input
 * - 'InputNumber'  → ElInputNumber / el-input-number / a-input-number
 * - 'Select'       → ElSelect / el-select
 * - 'DatePicker'   → ElDatePicker / el-date-picker（推荐，旧写法 'datePicker' 仍可用）
 * - 'TimePicker'   → ElTimePicker / el-time-picker（推荐，旧写法 'timePicker' 仍可用）
 * - 'Slider'       → ElSlider / el-slider
 * - 'ColorPicker'  → ElColorPicker / el-color-picker
 * - 'Transfer'     → ElTransfer / el-transfer
 * - 'Cascader'     → ElCascader / el-cascader
 * - 'TreeSelect'   → ElTreeSelect / el-cascader(checkStrictly) / a-tree-select（树形数据、可选任意层级）
 * - 'Autocomplete' → 选项集上边输边筛的选择控件（三端复用 Select 的 filterable/showSearch；value 语义）
 * - 'Radio'        → ElRadioGroup
 * - 'Checkbox'     → ElCheckboxGroup
 * - 'Switch'       → ElSwitch
 * - 'Rate'         → ElRate
 * - 'Upload'       → ElUpload
 */
export type FormType =
  | 'Input'
  | 'InputNumber'
  | 'Select'
  | 'DatePicker'
  | 'TimePicker'
  | 'Slider'
  | 'ColorPicker'
  | 'Transfer'
  | 'Cascader'
  | 'TreeSelect'
  | 'Autocomplete'
  | 'Radio'
  | 'Checkbox'
  | 'Switch'
  | 'Rate'
  | 'Upload'

/**
 * `isHidden` 声明式条件的比较算子。
 *
 * 之所以是**数据**而非裸 JS：schema 模式（`mode: 'schema'`）的产物是纯 JSON
 * （`inlineJson` 序列化），函数无法内联；声明式条件可被 JSON 承载、可被三端
 * 一致求值，也留得住「可静态校验」的口子（对标 Amis `visibleOn`）。
 *
 *   eq / ne       —— 严格相等 / 不等（默认算子）
 *   in / nIn      —— 值 ∈ / ∉ 右侧数组
 *   empty / notEmpty —— 空串 / null / undefined / 空数组 判定
 *   truthy / falsy    —— 真值 / 假值判定（`!!v`）
 */
export type FieldHiddenOp = 'eq' | 'ne' | 'in' | 'nIn' | 'empty' | 'notEmpty' | 'truthy' | 'falsy'

/**
 * 单条声明式显隐条件：**当条件成立时隐藏该字段**。
 *
 * `field` 取 model 的字段路径（支持 `user.name` 嵌套，与 `prop` 同规）。
 * `op` 省略时按 `eq`。
 */
export interface FieldHiddenCondition {
  field: string
  op?: FieldHiddenOp
  value?: unknown
}

/**
 * 表达式字面量（可 JSON 序列化；**对象字面量刻意排除** —— 任何对象形态都必须是算子节点）。
 */
export type FieldHiddenLiteral = string | number | boolean | null

/**
 * 表达式算子（闭集）—— 与 core `expr.ts` 的 `EXPR_OPS` 同源（守卫断言逐项相等）。
 *
 *   var 取 model 路径值；== != 等/不等；> >= < <= 序关系；in nin 成员；
 *   empty notEmpty 空判定；truthy falsy 真值；and or not 逻辑；if 三元。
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

/**
 * JSON 表达式节点（AI-16 底座）—— JSONLogic 形态 / CEL 语义子集。
 *
 * 形如 `{ var: 'status' }`、`{ '==': [{ var: 'status' }, 'pending'] }`、
 * `{ or: [ { '==': [...] }, { '>': [...] } ] }`。操作数可为表达式、字面量或字面量数组。
 * 键 ∈ {@link FieldHiddenExprOp}；运行时由 core `expr.ts` 求值，Zod（shared 的
 * `HiddenExprSchema`）是静态权威。类型刻意保持宽松 —— 权威校验在运行时与 Zod。
 */
export interface FieldHiddenExprNode {
  /** 取 model 路径值（操作数是字符串路径） */
  var?: string
  /** 算子 → 操作数（表达式 / 字面量 / 字面量数组） */
  [op: string]: unknown
}

/** `isHidden` 的表达式形态：单节点或节点数组。 */
export type FieldHiddenExpr = FieldHiddenExprNode | FieldHiddenExprNode[]

/**
 * `isHidden` 的取值：单条件、条件数组（**全部成立 = AND 才隐藏**）、
 * JSON 表达式（AI-16 超集），或原生的函数式判断（`(model, item, formProps) => boolean`）。
 *
 * 声明式形态由 `normalizeFormItem`（compat）在运行时编译成函数，故三端
 * `formItemListFilter` 只需照旧调用 `isHidden`，无需感知两种形态。
 */
export type FieldHidden = FieldHiddenCondition | FieldHiddenCondition[] | FieldHiddenExpr

/**
 * 表单静态选项：`FormItemOption.dataOptions` / 联动 `fulfill.dataOptions` 的元素。
 *
 * 这是**唯一权威形状**。此前四处各写一份内联字面量，漂移出了真实缺陷：AI 前门的
 * `DataOptionSchema` 放行 `children` / `tagType`，而 vue3 / antdv 的 `FormItemOption`
 * 没有 ⟹ 前门校验通过的配置被自己的类型判红（typecheck 腿把它们记成模型错）。
 * 故：三端类型、JSON Schema、MCP 文档都必须与它逐键对齐
 * （守卫：`scripts/check-option-shape.mjs`，红=某处又分叉了）。
 *
 * 关于 `tagType`：它是**表格面**的展示修饰，但生成器会把字段级 `dataOptions`
 * **整份**复制到派生列（`structured-generator.ts` 的列继承），所以在字段上声明
 * `tagType` 是合法且有意义的；表单控件渲染时忽略它。
 */
export interface FormDataOption {
  /** 展示文本 */
  label: string
  /** 选项值（AI 契约限定 string | number | boolean；手写代码可用任意值） */
  value: unknown
  /** 该选项是否禁用 */
  disabled?: boolean
  /** Cascader 子选项（递归） */
  children?: FormDataOption[]
  /** 被复制到派生列时以「标签」渲染的语义色；表单控件忽略 */
  tagType?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
}

/**
 * 字段联动（AI-07）的一条规则里，`fulfill` 的取值：
 *
 * - `dataOptions`：**字面量选项数组**（JSON 数据，非表达式）—— AI-16 DSL 刻意排除对象
 *   字面量，`[{label,value}]` 无法由表达式构造，故「选项随另一字段变化」用**多条规则 +
 *   各自的 `when` 谓词**表达（每个分支一套选项）
 * - `required` / `disabled`：求值为布尔的 AI-16 **表达式节点**
 * - `value`：求值为**本字段自己**新值的 AI-16 **表达式节点**（写回 model；此处
 *   `dependencies` 必填）
 *
 * 全部为纯 JSON 数据，**绝无 JS 回调**。类型保持宽松 —— 权威校验在 Zod，
 * 运行时求值在 core `reactions.ts`。
 */
export interface FieldReactionFulfill {
  /** 字面量选项数组。非数组则该键被丢弃、保留静态 dataOptions */
  dataOptions?: FormDataOption[]
  /** 是否必填（表达式节点）。求值结果非布尔则该键被丢弃 */
  required?: unknown
  /** 是否禁用（表达式节点）。求值结果非布尔则该键被丢弃 */
  disabled?: unknown
  /** 本字段的新值（表达式节点，写回）。存在时 `dependencies` 必填 */
  value?: unknown
}

/**
 * 字段联动规则（AI-07，对标 Formily `x-reactions` 的声明式子集）。
 *
 * - `dependencies`：触发重算的 model 路径；`fulfill.value` 存在时**必填**
 * - `when`：可选 AI-16 表达式节点，门控整条规则（假值 = 不生效）
 * - `fulfill`：要求联动的字段属性集合
 */
export interface FieldReaction {
  dependencies?: string[]
  when?: FieldHiddenExprNode
  fulfill: FieldReactionFulfill
}

/**
 * 表单字段选项
 *
 * 注意 render 签名：
 *   - Vue 3 传入全局 h 函数
 *   - Vue 2 传入 createElement 函数
 *   两者签名不同，但用户写法可保持一致：始终用第一个参数 h 来创建 VNode
 */
export interface FormItemOption {
  /** model 字段路径，支持嵌套（如 'user.name'） */
  prop: string
  /** 字段标签 */
  label: string
  /** i18n 标签 key（优先于 label） */
  labelKey?: string
  /** 内置控件类型 */
  formtype?: FormType
  /** 栅格 span（1-24，默认 6） */
  span?: number
  /**
   * 分组键（P1-3）：与 `layoutFormProps.layout.groups[].key` 对应。
   * 只在启用了分组容器（`layout.type`）时生效；未声明 → 归入「未分组」桶。
   */
  group?: string
  /**
   * 嵌套对象字段（P1-3 第二期，**只支持一层**）：本字段成为整行的标题，
   * 子字段按声明顺序渲染在标题之下。
   *
   * - 子字段 `prop` 若已是绝对路径（等于 `<父 prop>` 或以 `<父 prop>.` 开头）原样使用，
   *   否则拼成 `<父 prop>.<子 prop>`；子字段绑定的是 `model` 上的嵌套路径。
   * - 容器自身**不绑定数据**：不渲染输入控件、不产生校验规则，`formtype` 等控件字段被忽略。
   * - 子字段继承容器的 `group`（自己声明的优先）；子字段上的 `children` 被忽略并告警一次。
   * - 子字段全部被 `isHidden` / 权限过滤时，标题行一并消失。
   *
   * 摊平规则由 core `flattenFormItems` 单源定义，三端只负责画标题。
   */
  children?: FormItemOption[]
  /** 占位文本快捷方式（自动注入到 attrs.placeholder，attrs 中的同名属性优先） */
  placeholder?: string
  /**
   * 详情模式（`EsForm mode="detail"`）下空值的展示文本，默认 `'-'`。
   * 编辑模式不消费此字段（输入控件用 `placeholder`）。
   */
  emptyPlaceholder?: string
  /** 是否可清除快捷方式（自动注入到 attrs.clearable，attrs 中的同名属性优先） */
  clearable?: boolean
  /**
   * 是否可搜索/过滤快捷方式（自动注入到 attrs.filterable，attrs 中的同名属性优先）。
   *
   * 与 `clearable` 同级：Select / Cascader / DatePicker 等控件都能消费；ADV 侧由
   * adapter 映射成 `showSearch`（并补 `optionFilterProp: 'label'`，见 use-form-inputs）。
   */
  filterable?: boolean
  /** 是否禁用快捷方式（自动注入到 attrs.disabled / props.disabled，attrs 中的同名属性优先） */
  disabled?: boolean
  /** 透传给输入控件的 HTML 属性（Vue 2 createElement 的 attrs / Vue 3 的非组件 props） */
  attrs?: Record<string, unknown>
  /**
   * 透传给输入控件的组件 props（Vue 2 createElement 的 props 字段）
   * - 与 `attrs` 的区别：`props` 是组件声明 props（Vue 2 严格区分），`attrs` 是宽松透传
   * - Vue 3 适配器中 `props` 与 `attrs` 会被合并到一起透传给 Element Plus 组件
   * - 兼容 es-eui 既有约定（formItemList 中可同时使用 attrs / props）
   */
  props?: Record<string, unknown>
  /** 透传给输入控件的事件监听器 */
  on?: Record<string, unknown>
  /** 静态选项（Select/Radio/Checkbox/Cascader 用） */
  dataOptions?: FormDataOption[]
  /**
   * 动态显隐判断：返回 true 表示**隐藏**该字段。
   *
   * - 函数形态：`(model, item, formProps) => boolean`（原生用法）
   * - 声明式形态：`FieldHiddenCondition | FieldHiddenCondition[]`（AI 生成 / JSON schema
   *   用；数组为 AND）或 JSON 表达式（`FieldHiddenExpr`，AI-16 超集），由
   *   `normalizeFormItem` 在运行时编译为函数
   */
  isHidden?: FieldHidden | ((model: ModelData, item: FormItemOption, formProps: unknown) => boolean)
  /**
   * 字段联动（AI-07，声明式，对标 Formily `x-reactions`）：本字段的值/选项/必填/禁用
   * 由**其他字段**的当前值决定。纯 JSON 数据（**绝无 JS 回调**）。
   *
   * 由 core `reactions.ts` 在调用点求值：显示派生（`dataOptions`/`required`/`disabled`）
   * 在三端 `formItemListFilter` 内合并；值回写（`fulfill.value`）由渲染层的 model watcher
   * 落盘。表单作用域（查询表单 + 新增/编辑弹窗），**非表格列**。
   */
  reactions?: FieldReaction[]
  /** 自定义渲染函数（h, model, ctx） */
  render?: (h: RenderFn, model: ModelData, ctx: { row: FormItemOption; index: number }) => AnyVNode
  /** 远程加载选项配置 */
  apiParams?: ApiParams
  /** 是否在组件初始化时自动加载接口数据，默认 true */
  isInitRun?: boolean
  /** 选项格式化（接收原始数据，返回 [{ label, value }]） */
  callOptionListFormat?: (data: unknown[]) => unknown[]
  /** 自定义 HTTP 请求方法（覆盖全局） */
  httpRequest?: (params: Record<string, unknown>) => Promise<unknown>
  /**
   * 响应数据回调映射
   * - responseTransform(data) → 从 API 响应转换为 dataOptions 格式（推荐）
   * - beforeRequest(params) → 请求前拦截（推荐）
   * - afterResponse(res) → 响应后拦截（推荐）
   * - crtn(data) → 旧写法，同 responseTransform（@deprecated）
   * - brcb(params) → 旧写法，同 beforeRequest（@deprecated）
   * - qrcb(res) → 旧写法，同 afterResponse（@deprecated）
   */
  listenToCallBack?: ListenToCallBack
  /**
   * 表单项是否必填（与 rules 二选一）
   *
   * 与 `formItemOptions.required` 同时存在时，**`formItemOptions` 优先**
   * （低层透传袋优先，与 `attrs` > `placeholder`/`clearable`/`disabled` 同构）。
   */
  required?: boolean
  /**
   * 校验规则（透传给 form-item 的 rules）
   *
   * 与 form 级 `rules` 是**叠加**关系而非覆盖：底层组件会把本字段的规则排在
   * form 级规则之前，因此本字段的校验消息优先。与 `formItemOptions.rules`
   * 同时存在时，**`formItemOptions` 优先**。
   */
  rules?: Array<Record<string, unknown>>
  /**
   * 表单项布局配置（透传给 el-form-item / a-form-item）
   *
   * 这是直接透传给底层组件的低层逃生舱，其中的 `required` / `rules` 优先于
   * 本类型上的同名快捷字段。
   */
  formItemOptions?: Record<string, unknown>
  /** 自定义控件相关 */
  components?: Record<string, unknown>
  /** 列宽（表格场景下） */
  width?: number | string
  /**
   * 字段级权限编码（配合全局 `permission` 函数过滤）
   *
   * 与按钮级 `permissionValue` 同一机制、不同粒度：无权限时**整个表单项不渲染**
   * （在 `formItemListFilter` 里与 `isHidden` 同层过滤）。与 `isHidden` 的区别是
   * 前者按权限编码、后者按数据动态判定。未配置全局 `permission` 时按 fail-closed
   * **拒绝**（P5）：声明了权限码就必须有判定函数，否则不渲染；没有权限码的元素不受影响。
   */
  permissionValue?: string
  /** 允许任意扩展键 */
  [key: string]: unknown
}

/**
 * `FormItemOption` 的 formtype 判别辅助（增量类型，不改变运行时契约）。
 *
 * 现有 `FormItemOption` 保留宽松字段以兼容大量手写配置；需要更强校验时用本类型：
 * ```ts
 * const item: FormItemOptionOf<'Select', { options: unknown[] }> = {
 *   prop: 'status', label: '状态', formtype: 'Select', attrs: { options: [] },
 * }
 * ```
 */
export type FormItemOptionOf<
  T extends FormType,
  Attrs extends Record<string, unknown> = Record<string, unknown>,
> = Omit<FormItemOption, 'formtype' | 'attrs'> & {
  formtype: T
  attrs?: Attrs
}

/** 表单模型别名（只提供命名便利；模型就是页面里的数据对象）。 */
export type EsFormModel<T extends object = Record<string, unknown>> = T

// ============================================================================
// 按钮配置类型
// ============================================================================

/**
 * 通用按钮配置（表单按钮、表格工具栏按钮、Dialog 底部按钮通用）
 */
export interface BtnConfig {
  /** 按钮显示文本 */
  name: string
  /** 按钮唯一标识（query/rest/add/export...）；未声明时 `btn-click` 以 name 作为标识 */
  key?: string
  /** 按钮类型 */
  type?: EsButtonType
  /** 按钮尺寸 */
  size?: EsButtonSize
  /** 图标（Element Plus 用组件名 / Element UI 用 class 字符串） */
  icon?: string
  /**
   * 按钮位置（推荐，语义自解释）
   * - 'left' = 左侧（默认）
   * - 'right' = 右侧
   */
  position?: 'left' | 'right'
  /**
   * 表格工具栏按钮的位置标记（@deprecated 使用 position 替代）
   * - 1 = 左侧（默认）
   * - 2 = 右侧
   */
  code?: 1 | 2
  /** 表单按钮方向（left/right 区分上下位置） */
  direction?: 'left' | 'right'
  /** 加载态 */
  loading?: boolean
  /** 禁用态（可用函数动态计算） */
  disabled?: boolean | ((model?: ModelData) => boolean)
  /** 权限编码（配合全局 permission 函数过滤） */
  permissionValue?: string
  /**
   * 是否触发 EsTable 的查询行为
   * - true：query/rest 等内置 key 会自动调起表格刷新
   */
  triggerEvent?: boolean
  /** 点击回调（model, formRef, httpRequestInstance?） */
  click?: (model: ModelData, formRef: unknown, httpRequestInstance?: unknown) => void
  /** 关联 dialog（CRUD 场景） */
  dialogKey?: string
  /** 关联动作类型（CRUD 场景，如 export/import） */
  actionType?: string
  /** 二次确认提示（true 用默认文案，字符串自定义文案） */
  confirm?: string | boolean
  /** 允许任意扩展键 */
  [key: string]: unknown
}

// ============================================================================
// 表单分组容器（P1-3 第一期）
// ============================================================================

/**
 * 一个表单分组的声明。
 *
 * 与 `FormItemOption.group` 以 `key` 呼应：字段声明 `group: 'basic'`，这里声明
 * `{ key: 'basic', label: '基本信息' }`。**顺序即渲染顺序**。
 */
export interface FormGroupOption {
  /** 分组键，与 `FormItemOption.group` 对应 */
  key: string
  /** 分组标题（tabs 页签 / steps 步骤名 / collapse 面板标题） */
  label?: string
  /** i18n 标题 key（优先于 label，经宿主的 `t` 解析） */
  labelKey?: string
  /** 分组说明（steps 的 description / collapse 的副标题，可选） */
  description?: string
}

/**
 * 表单分组容器配置（`layoutFormProps.layout`）。
 *
 * 纯 JSON（无回调），因此可直接进 AI 结构化配置；三端渲染语义一致：
 * - `tabs`：`el-tabs` / `a-tabs`，切换不销毁字段（校验仍覆盖全部字段）；
 * - `steps`：`el-steps` / `a-steps`，按组顺序分步，内置上一步/下一步；
 * - `collapse`：`el-collapse` / `a-collapse`，缺省全部展开。
 *
 * 只有**真正分组**时才启用容器，规则见 core `groupFormItems`：
 * 没有任何字段声明 `group` 且未声明 `groups` 时原样走扁平布局（历史行为不变）。
 */
export interface FormGroupLayout {
  /** 容器形态 */
  type: 'tabs' | 'steps' | 'collapse'
  /** 分组声明（顺序即渲染顺序；未声明的组按字段首次出现顺序追加） */
  groups?: FormGroupOption[]
  /**
   * 未声明 `group` 的字段如何安置：
   * - `'default'`（缺省）：单独成组，排在最后，标题取 `defaultLabel`；
   * - `'first'`：并入第一个分组；
   * - `'hidden'`：不渲染（只在确实存在分组时生效）。
   */
  ungrouped?: 'default' | 'first' | 'hidden'
  /** `ungrouped: 'default'` 的组标题；缺省用库内置文案「其他」 */
  defaultLabel?: string
}

// ============================================================================
// 表单布局类型
// ============================================================================

/**
 * EsForm 的 layoutFormProps 配置
 * 控制查询表单的栅格、按钮位置、折叠展开
 */
export interface LayoutFormProps {
  /** el-row 透传 props（gutter 等） */
  rowLayProps?: Record<string, unknown>
  /** 表单本体配置（推荐写法） */
  formLayProps?: {
    /** 隐藏内置按钮区域 */
    isBtnHidden?: boolean
    /** 折叠时显示行数（>0 启用折叠功能） */
    minFoldRows?: number
    /** 按钮所在 col 的 span */
    btnColSpan?: number
    /** 按钮区 label 宽度 */
    labelBtnWidth?: string | number
    /** 表单 label 宽度 */
    labelWidth?: string | number
    /** 表单尺寸 */
    size?: EsButtonSize
  }
  /** @deprecated 使用 formLayProps 替代（拼写修正） */
  fromLayProps?: {
    /** 隐藏内置按钮区域 */
    isBtnHidden?: boolean
    /** 折叠时显示行数（>0 启用折叠功能） */
    minFoldRows?: number
    /** 按钮所在 col 的 span */
    btnColSpan?: number
    /** 按钮区 label 宽度 */
    labelBtnWidth?: string | number
    /** 表单 label 宽度 */
    labelWidth?: string | number
    /** 表单尺寸 */
    size?: EsButtonSize
  }
  /** 是否显示"列设置"等扩展按钮 */
  setOptions?: boolean
  /**
   * 分组容器（P1-3）：`tabs` / `steps` / `collapse`。
   * 配合表单项的 `group` 字段使用；未配置时布局与历史行为完全一致。
   */
  layout?: FormGroupLayout
}

// ============================================================================
// 表格列与选项类型
// ============================================================================

/**
 * 表格列定义
 *
 * 可选 prop+label 表示数据列；可选 groups 表示分组表头。
 * type='index'/'selection'/'expand' 用于内置列。
 */
export interface TableColumn {
  /** 数据字段名 */
  prop?: string
  /** 兼容字段名（部分场景使用 key 而非 prop） */
  key?: string
  /** 列标题 */
  label?: string
  /** i18n 标签 key */
  labelKey?: string
  /** 列宽 */
  width?: number | string
  /** 最小列宽 */
  minWidth?: number | string
  /** 对齐方式（左/中/右） */
  align?: string
  /** 固定列 */
  fixed?: boolean | 'left' | 'right' | string
  /** 内置列类型 */
  type?: 'index' | 'selection' | 'expand'
  /** 是否可排序 */
  sortable?: boolean | 'custom'
  /** 单元格 formatter（接收 row 返回字符串） */
  formatter?: (row: ModelData, col?: unknown, value?: unknown, index?: number) => string
  /** 自定义渲染函数 */
  render?: (
    h: RenderFn,
    ctx: { row: ModelData; value: unknown; index: number; columnIndex?: number }
  ) => AnyVNode
  /** 命名插槽渲染 */
  scopedSlots?: { customRender?: string }
  /** 分组列（嵌套表头） */
  groups?: TableColumn[]
  /**
   * 行展开内容（仅 `type:'expand'` 列有意义）—— AI-09 子项②。
   *
   * 声明式字段明细：展开行内渲染一组只读「标签: 值」（值取 `row[prop]`）。
   * 与 `TableOptions.expandConfig`（vxe `{ accordion }`）**不同概念**：那是 vxe 引擎的
   * 展开行为开关，这里是展开的**内容**，三端默认引擎均消费。
   */
  expandConfig?: ExpandRowConfig
  /** 文本超出省略号 + tooltip */
  ellipsis?: boolean
  /**
   * 空值占位文本，默认 `'-'`
   *
   * 单元格值为 `null` / `undefined` / `''` 时显示该文本（三端一致）。
   * 此前的类型漏声明了它，只能在索引签名下「碰巧」通过类型检查。
   */
  emptyPlaceholder?: string
  /**
   * 声明式「码值 → 展示」映射（可选带上标签染色）。
   *
   * 单元格值命中 `value` 时显示 `label`；命中项带 `tagType` 时以标签渲染
   * （三端各自落到 ElTag / el-tag / a-tag 的语义色）。未命中则回退原始值。
   *
   * 纯 JSON 数据 —— 可直接内联进 schema 模式的 pageSchema，不需要 render/formatter
   * 这类函数扩展点。生成器会把 `fields[].dataOptions` 复制到派生列上，因此
   * 「表单是下拉、表格却显示 0/1/2」这种最常见的割裂不需要任何额外配置。
   *
   * 优先级：用户显式 `render` / `scopedSlots.customRender` / `formatter` 均高于本键。
   *
   * @example { prop: 'status', label: '状态', dataOptions: [
   *   { label: '待处理', value: 0, tagType: 'info' },
   *   { label: '已完成', value: 2, tagType: 'success' },
   * ] }
   */
  dataOptions?: TableColumnDataOption[]
  /**
   * 列筛选（W3-2）：筛选面板的选项列表。**纯 JSON**，`value` 必须是行数据里的存储值。
   *
   * - 默认引擎：el-table 透传 `filters`、a-table 透传 `filters` + 合成 `onFilter`；
   * - vxe 引擎：列上 `filters` + 合成 `filterMethod`；
   * - 虚拟引擎不渲染筛选 UI（DEV 下告警）；
   * - 本地匹配语义见 core `table-filter.ts`（默认 `equals`，number ↔ string 宽松相等）。
   */
  filters?: TableColumnFilterOption[]
  /**
   * 从同列的 `dataOptions` 自动派生 `filters`（P2-3）。
   *
   * 缺省 `false`。开启且本列未声明 `filters` 时，列适配器把 `dataOptions` 的
   * `label/value` 映射成筛选面板的 `text/value` —— 「表单用下拉、筛选面板却要手写一份
   * 同样的选项」这种重复配置消失。显式 `filters` 永远优先；`dataOptions` 为空则不合成。
   * 已开启时 `filterMode` / `filterMultiple` / `filterMethod` 照常生效。
   * 虚拟引擎（vue3 `engine:'virtual'`）无筛选 UI，不会合成。
   */
  autoFilters?: boolean
  /** 是否多选（缺省 true，三端显式对齐，不依赖各引擎默认值） */
  filterMultiple?: boolean
  /** 本地匹配模式，缺省 `'equals'`；`'includes'` 为字符串包含 */
  filterMode?: ColumnFilterMode
  /**
   * 自定义本地筛选谓词（函数扩展点，Tier C，不进 AI 契约）。
   * 声明后三端都原样使用它，不再按 `filterMode` 合成。
   */
  filterMethod?: (value: unknown, row: ModelData, column?: unknown) => boolean
  /** 隐藏列（保留配置但不渲染） */
  hidCol?: boolean
  /**
   * 字段级权限编码（配合全局 `permission` 函数过滤）
   *
   * 与 `hidCol` 的区别：`hidCol` 是**静态**隐藏，本字段是**按权限**隐藏
   * （在 `filteredColumns` 里与 `hidCol` 同层过滤）。与操作列 `btns[].permissionValue`
   * 同一机制、不同粒度。未配置全局 `permission` 时按 fail-closed **拒绝**（P5）。
   */
  permissionValue?: string
  /** 操作按钮列 */
  btns?: Array<{
    name: string
    type?: EsButtonType
    icon?: string
    permissionValue?: string
    /** 是否隐藏（布尔 / 按行函数；函数返回 true = 隐藏）。 */
    hidden?: boolean | ((row: ModelData) => boolean)
    /** P1-2d：JSONLogic 条件显隐（真值 = 可见；模型 = { ...row, row }；与 isHidden 同一套算子）。 */
    visibleWhen?: Record<string, unknown>
    clickEvent?: (row: ModelData) => void
    [key: string]: unknown
  }>
  /**
   * 行内编辑渲染器（仅 vxe 引擎生效，需配合 options.editConfig 使用）
   * @example
   * { prop: 'price', editRender: { name: '$input', props: { type: 'number' } } }
   * { prop: 'type',  editRender: { name: '$select', options: [{ label: '是', value: 1 }] } }
   */
  editRender?: VxeEditRender
  /**
   * 表尾单元格格式化（仅 vxe 引擎 + options.showFooter 生效）
   * @example
   * footerFormatter: ({ items }) => `¥${items.reduce((s, v) => s + Number(v), 0).toFixed(2)}`
   */
  footerFormatter?: (params: {
    items: unknown[]
    _columnIndex: number
    column: { field: string; title: string; [key: string]: unknown }
    columns: Array<{ field: string; title: string; [key: string]: unknown }>
  }) => string
  /** 允许任意扩展键 */
  [key: string]: unknown
}

/**
 * 表格列的声明式码值选项：单元格值命中 `value` 时展示 `label`。
 *
 * 与表单 `FormItemOption.dataOptions`（`FormDataOption`）同形（label/value），
 * 少一个 `children`（表格单元格不做级联），只多一个 `tagType`：
 * 它是**表格专属**的展示修饰 —— 表单的下拉选项不需要颜色，而状态列需要。
 */
export interface TableColumnDataOption {
  /** 单元格展示文本 */
  label: string
  /** 行数据里的存储值（数字/字符串按字符串宽松相等比较，见 `findTableDataOption`） */
  value: string | number | boolean
  /** 命中后以「标签」渲染，三端分别映射到 ElTag / el-tag / a-tag 的语义色 */
  tagType?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
}

/** 列筛选的本地匹配模式（`TableColumn.filterMode`，W3-2）。 */
export type ColumnFilterMode = 'equals' | 'includes'

/** 列筛选面板的一个选项：`value` 与行数据比较，`text` 只用于展示。 */
export interface TableColumnFilterOption {
  /** 筛选面板里展示的文本 */
  text: string
  /** 与行数据比较的存储值（number/string 宽松相等） */
  value: string | number | boolean
}

/**
 * 行展开的**内容**描述（AI-09 子项②）。
 *
 * 挂在 `TableColumn.expandConfig` 上，仅 `type:'expand'` 列消费：展开行内渲染一组
 * 只读「标签: 值」，值取 `row[field.prop]`。纯 JSON 数据 —— 可直接内联进 schema 模式
 * 的 pageSchema，无需宿主插槽（与 antdv `#expandedRowRender` 的 slot 约定互补）。
 */
export interface ExpandRowConfig {
  /** 展开区标题（可选，纯文本，不参与 i18n） */
  title?: string
  /** 展开区字段明细（至少一列） */
  fields: ExpandRowField[]
}

/** 展开区的一个只读字段。`labelKey` 配合全局 t() 时优先于 `label`。 */
export interface ExpandRowField {
  /** 取值字段名（`row[prop]`） */
  prop: string
  /** 标签文本 */
  label?: string
  /** i18n 标签 key（配合全局 t()） */
  labelKey?: string
}

/**
 * 后端响应字段映射
 * 把后端响应的 { data, total, ... } 映射到组件内部约定字段
 */
export interface ConfigTableOut {
  /** 总数字段名 */
  total?: string
  /** 数据数组字段名 */
  tableData?: string
  /** 每页大小字段名 */
  pageSize?: string
  /** 当前页字段名 */
  current?: string
}

// ============================================================================
// vxe 引擎专属类型（一等公民 API，不依赖 vxe-table 安装即可获得类型提示）
// ============================================================================

/** 行内编辑渲染器配置 */
export interface VxeEditRender {
  /** 渲染器名称：'$input' | '$select' | '$textarea' | '$date' | 自定义注册名 */
  name?: string
  /** 渲染模式：'default'=点击进入编辑 / 'visible'=常驻可见 */
  type?: 'default' | 'visible'
  /** 下拉选项（用于 $select 渲染器） */
  options?: { label: string; value: unknown }[]
  /** 传递给渲染器组件的 props */
  props?: Record<string, unknown>
  /** 渲染器事件（key = 组件事件名，如 'change'） */
  events?: Record<string, (...args: unknown[]) => unknown>
  /** 自动聚焦（CSS 选择器或 true） */
  autofocus?: string | boolean
  /** 默认值 */
  defaultValue?: unknown
}

/** 表格行内编辑配置 */
export interface VxeEditConfig {
  /** 触发方式：click / dblclick / manual */
  trigger?: 'click' | 'dblclick' | 'manual'
  /** 编辑模式：cell 单元格级 / row 整行级 */
  mode?: 'cell' | 'row'
  /** 显示单元格编辑状态角标 */
  showStatus?: boolean
  showUpdateStatus?: boolean
  showInsertStatus?: boolean
  /** 点击其他区域自动关闭编辑 */
  autoClear?: boolean
  enabled?: boolean
}

/** Excel / CSV 导出配置 */
export interface VxeExportConfig {
  filename?: string
  sheetName?: string
  /**
   * 导出格式
   * xlsx 格式需额外安装并注册 @vxe-table/plugin-export-xlsx：
   *   import VXETable from 'vxe-table'
   *   import VxeTablePluginExportXLSX from '@vxe-table/plugin-export-xlsx'
   *   VXETable.use(VxeTablePluginExportXLSX)
   */
  type?: 'xlsx' | 'csv' | 'html' | 'xml' | 'txt'
  types?: ('xlsx' | 'csv' | 'html' | 'xml' | 'txt')[]
  /** 保留单元格样式导出（仅 xlsx） */
  useStyle?: boolean
  /** 支持多级表头导出 */
  isColgroup?: boolean
  /** 导出合并单元格 */
  isMerge?: boolean
  columnFilterMethod?: (params: { column: Record<string, unknown> }) => boolean
  dataFilterMethod?: (params: { row: Record<string, unknown> }) => boolean
}

/** 工具栏配置（含导出/刷新/自定义列/打印按钮） */
export interface VxeToolbarConfig {
  refresh?: boolean | { queryMethod?: () => void | Promise<void> }
  export?: boolean | { isPrint?: boolean }
  print?: boolean
  /** 全屏切换按钮 */
  zoom?: boolean
  /** 自定义列显示/隐藏按钮 */
  custom?: boolean
  slots?: { buttons?: string; tools?: string }
}

/** 列宽拖拽调整配置 */
export interface VxeColumnConfig {
  resizable?: boolean
  minResizableWidth?: number
  maxResizableWidth?: number
}

/** 键盘导航配置 */
export interface VxeKeyboardConfig {
  /** 方向键移动单元格焦点 */
  isArrow?: boolean
  /** Tab 切换单元格 */
  isTab?: boolean
  /** Enter 确认并移动 */
  isEnter?: boolean
  /** 任意字符触发进入编辑 */
  isEdit?: boolean
  /** Delete/Backspace 清空单元格内容 */
  isDel?: boolean
  /** Enter 等同 Tab 行为 */
  enterToTab?: boolean
}

/** 单元格选中模式配置 */
export interface VxeMouseConfig {
  /** 点击单元格高亮选中 */
  selected?: boolean
}

/** 单元格内容校验配置 */
export interface VxeValidConfig {
  autoPos?: boolean
  message?: 'default' | 'tooltip' | 'modal' | 'none'
  msgMode?: 'single' | 'full'
}

/**
 * 表尾合计行计算函数
 * - columns：vxe 适配后的列对象（含 field/title）
 * - data：当前页数据
 * - 返回二维数组 [行][列] = 合计单元格内容
 */
export type VxeFooterMethod = (params: {
  columns: Array<{ field: string; title: string; [key: string]: unknown }>
  data: Record<string, unknown>[]
}) => unknown[][]

/** 树形数据配置（vxe engine:vxe + 树状数据；`childrenField` / `expandAll` 亦被默认引擎认，见下） */
export interface VxeTreeConfig {
  /** 平铺数据转树（需配合 rowField + parentField） */
  transform?: boolean
  /** 行唯一标识字段名（默认 'id'） */
  rowField?: string
  /** 父节点字段名（默认 'parentId'） */
  parentField?: string
  /**
   * 子节点字段名（默认 'children'），vxe v4 推荐用法。
   * **跨端子集**：el-table / a-table 的默认引擎也读此键（翻译为 tree-props / childrenColumnName）。
   */
  childrenField?: string
  /**
   * @deprecated vxe v4 已更名为 childrenField；仍可传入，es-plus 会自动归一化为 childrenField。
   */
  children?: string
  /** transform 模式下缓存原始子节点的字段名（默认 '_X_ROW_CHILD'） */
  mapChildren?: string
  /**
   * 默认展开全部。
   * **跨端子集**：el-table（default-expand-all）/ a-table（defaultExpandAllRows）也认。
   */
  expandAll?: boolean
  /** 懒加载子节点（vxe 专有） */
  lazy?: boolean
  /** 懒加载方法（vxe 专有） */
  loadMethod?: (params: { row: Record<string, unknown> }) => Promise<unknown[]>
}

/** 代理数据源配置（vxe 内置分页 + 远程请求） */
export interface VxeProxyConfig {
  /** 初始化时自动触发加载，默认 true */
  autoLoad?: boolean
  ajax?: {
    /** 查询数据方法 */
    query?: (params: Record<string, unknown>) => Promise<{
      result: unknown[]
      page?: { total: number }
    }>
  }
  /** 响应字段映射 */
  props?: {
    /** 数据数组字段名，默认 'result' */
    result?: string
    /** 总数字段名，默认 'total' */
    total?: string
  }
}

/** 行展开配置 */
export interface VxeExpandConfig {
  /** 默认展开所有行 */
  expandAll?: boolean
  /** 手风琴模式（一次只展开一行） */
  accordion?: boolean
  /** 懒加载展开内容 */
  lazy?: boolean
  /** 懒加载方法 */
  loadMethod?: (params: { row: Record<string, unknown> }) => Promise<void>
  /** 是否允许展开的判断方法 */
  toggleMethod?: (params: { row: Record<string, unknown> }) => boolean
}

/** 序号列配置 */
export interface VxeSeqConfig {
  /** 起始序号（默认 1） */
  startIndex?: number
  /** 自定义序号格式化方法 */
  seqMethod?: (params: {
    rowIndex: number
    row: Record<string, unknown>
  }) => number | string
}

/**
 * EsTable 选项配置
 */
export interface TableOptions {
  // ─── 基础外观 ─────────────────────────────────────
  border?: boolean
  stripe?: boolean
  size?: EsTableSize
  headerCellStyle?: Record<string, unknown>
  highlightCurrentRow?: boolean
  /** 是否显示表头，默认 true */
  showHeader?: boolean
  /** 空数据时显示的文本，默认 '暂无数据' */
  emptyText?: string

  // ─── 内置列 ──────────────────────────────────────
  multiSelect?: boolean
  expand?: boolean
  snIndex?: boolean

  // ─── 状态 ────────────────────────────────────────
  loading?: boolean
  cachePageSelection?: boolean

  // ─── 高度 ────────────────────────────────────────
  heightType?: 'auto' | 'height' | 'maxHeight'
  tabHeight?: number | string
  height?: number | string

  // ─── 行 ──────────────────────────────────────────
  rowkey?: string
  rowClassName?: string | ((params: { row: ModelData; rowIndex: number }) => string)
  /** 行样式（对象或函数形式） */
  rowStyle?: Record<string, unknown> | ((params: { row: ModelData; rowIndex: number }) => Record<string, unknown>)
  /** 默认排序 { prop, order } */
  defaultSort?: { prop: string; order: 'ascending' | 'descending' }
  /**
   * 服务端排序契约：声明后「排序由后端算」——
   *   ① 本端关掉本地排序（el/el-plus → `sortable: 'custom'`，vxe → `sortConfig.remote`，
   *      a-table 的 `sorter: true` 本就是服务端语义，虚拟引擎本就不排）；
   *   ② 每次请求带上 `{ sortField, sortOrder }`（字段名可改）；
   *   ③ 点表头时保留当前页重新请求。
   * 不声明 = 保持本地排序（历史行为）。求值见 `@es-plus/core` 的 `table-sort`。
   */
  sortParam?: boolean | { field?: string; order?: string }
  /** 合并单元格方法 */
  spanMethod?: (data: { row: ModelData; column: unknown; rowIndex: number; columnIndex: number }) => [number, number]
  /**
   * 声明式合并单元格（跨端窄子集）：`{ rowsBy: ['列 prop', ...] }`，按「相邻行该列取值相等」合并。
   * 三端同一语义；antdv 默认引擎（a-table 无 span-method prop）只能走这条，
   * 函数式 `spanMethod` 在 antdv 上不生效。求值见 `@es-plus/core` 的 `merge-span`。
   */
  mergeConfig?: { rowsBy: string[] }
  /** 单元格类名 */
  cellClassName?: string | ((data: { row: ModelData; column: unknown; rowIndex: number; columnIndex: number }) => string)
  /** 单元格样式 */
  cellStyle?: Record<string, unknown> | ((data: { row: ModelData; column: unknown; rowIndex: number; columnIndex: number }) => Record<string, unknown>)
  /** 表头单元格类名 */
  headerCellClassName?: string | ((data: { column: unknown; rowIndex: number }) => string)

  // ─── 数据请求 ─────────────────────────────────────
  isInitRun?: boolean
  actionUrl?: string
  apiParams?: ApiParams
  httpRequest?: (params: Record<string, unknown>) => Promise<unknown>
  /**
   * 响应数据回调映射
   * - beforeRequest(params) → 请求前拦截（推荐）
   * - afterResponse(res) → 响应后拦截（推荐）
   * - brcb(params) → 旧写法（@deprecated）
   * - qrcb(res) → 旧写法（@deprecated）
   */
  listenToCallBack?: ListenToCallBack
  configTableOut?: ConfigTableOut
  entryQuery?: Record<string, unknown>
  /**
   * httpRequestInstance() 重新拉取时是否保留当前页码（表级默认值）。
   * - false（默认）：重新拉取回到第 1 页（向后兼容的原有行为）
   * - true：保留当前页码；若拉取后当前页已无数据且非首页（如删除了本页最后一条），
   *   自动回退到最后一个有效页并再次拉取。
   *
   * 注意：查询/重置按钮属于「新搜索」语义，始终回到第 1 页，不受此配置影响
   * （内部以 httpRequestInstance(model, { keepPage: false }) 触发）。
   * 编辑/删除后手动调用 httpRequestInstance() 才会遵循此表级默认值。
   */
  refetchKeepPage?: boolean

  /**
   * 内建客户端分页：传入全量 `dataSource`，组件内部自动切片并自管
   * current/pageSize/total，无需再写 pagedData 切片、无需监听
   * pagination-current-change / size-change。数据变化时自动回收边界
   * （当前页超出范围则回退到最后一个有效页）。
   * - 仅在非请求模式（无 httpRequest/apiParams/actionUrl）且非 vxe proxy 时生效。
   * - 初始 pageSize / pageSizes 可用 `:pagination="{ pageSize, pageSizes }"` 播种（无需 total）。
   */
  localPagination?: boolean

  // ─── 工具栏 ──────────────────────────────────────
  configBtn?: BtnConfig[]
  leftText?: string

  // ─── 虚拟滚动（三个 target 都接受该键，但只有 vue3 有实现） ────────
  /**
   * 启用虚拟滚动。
   *
   * 引擎按 target 分派：vue3 走 el-table-v2；**antdv 与 vue2 都没有实现**
   * （`a-table` / `el-table` 无虚拟表格），二者会打 console 警告并降级为默认引擎
   * 全量渲染 —— **不是静默忽略**。大数据量在这两端请用 `engine: 'vxe'`
   * （vxe-table 自带虚拟滚动，三端都有适配器）。
   */
  virtual?: boolean
  /** 渲染引擎选择。'vxe' 三端均支持：vue3 / antdv / vue2 各有自己的 vxe 适配器
   *  （vxe-table 本身支持 Vue 2；三端都用 optional peerDependency 声明，vue2 用 ^3.8.0）。 */
  engine?: 'default' | 'virtual' | 'vxe'
  /** 虚拟滚动行高（默认 50）—— 仅 vue3 / el-table-v2 消费 */
  rowHeight?: number
  /** 动态行高预估值 —— 仅 vue3 / el-table-v2 消费 */
  estimatedRowHeight?: number
  /** 可视区域外预渲染行数（默认 2）—— 仅 vue3 / el-table-v2 消费 */
  overscanCount?: number

  // ─── vxe 引擎一等公民 API（仅 engine:'vxe' 生效，其他引擎安全忽略）──────────

  /** 是否显示表尾合计行 */
  showFooter?: boolean
  /**
   * 合计行计算函数（动态，与 footerData 二选一）
   * @example
   * showFooter: true,
   * footerMethod: ({ columns, data }) => [
   *   columns.map((col, i) => i === 0 ? '合计' : data.reduce((s, r) => s + Number(r[col.field] || 0), 0))
   * ]
   */
  footerMethod?: VxeFooterMethod
  /**
   * 合计行静态数据（与 footerMethod 二选一，格式：[行][列] 二维数组）
   * @example
   * footerData: [['合计', 1000, 500]]
   */
  footerData?: unknown[][]
  /**
   * 行内编辑配置（需同时为列设置 column.editRender）
   * @example
   * editConfig: { trigger: 'click', mode: 'row', showStatus: true }
   */
  editConfig?: VxeEditConfig
  /**
   * 保留原始数据快照，使 getUpdateRecords / getInsertRecords 可用
   * （设置 editConfig 时自动开启）。
   *
   * 由本包的 vxe-engine/build-grid-config.ts 消费，vue3 / adapter-antdv 两个 vxe 端
   * 一直各自声明了它、core 却漏了 —— 于是本包自己的引擎在读它，公开类型里却没有这个字段。
   * 放在 core 而非各端：它的消费方是本包的共享构建器，且类型不依赖 vxe-table 包
   * （对比 vxeConfig / vxeOn 必须留在各端的 declare module 增强里 —— core 不允许有依赖）。
   *
   * @example
   * editConfig: { mode: 'row' }, keepSource: false  // 不留快照（revertData/getUpdateRecords 不可用）；编辑照样就地写进行对象
   */
  keepSource?: boolean
  /**
   * Excel / CSV 导出配置
   * xlsx 格式需额外安装：npm i @vxe-table/plugin-export-xlsx
   * 并在 app.use 前注册：VXETable.use(VxeTablePluginExportXLSX)
   * @example
   * exportConfig: { filename: '财务报表', type: 'xlsx', useStyle: true }
   * exportConfig: true  // 使用默认配置
   */
  exportConfig?: VxeExportConfig | true
  /**
   * 打印配置（仅 engine:'vxe' 生效，vxe-table 内置打印功能必需）
   * @example
   * printConfig: true  // 使用默认配置
   * printConfig: { columns: [{ field: 'name' }] }  // 指定打印列
   */
  printConfig?: Record<string, unknown> | true
  /**
   * 工具栏（含导出/刷新/自定义列/打印按钮）
   * 启用后自动隐藏 ES-Plus 的 configBtn 工具栏，避免双工具栏冲突
   * @example
   * toolbarConfig: { export: true, refresh: true, custom: true }
   * toolbarConfig: true  // 等同 { export: true, refresh: true, custom: true }
   */
  toolbarConfig?: VxeToolbarConfig | boolean
  /**
   * 列宽拖拽调整
   * @example
   * columnConfig: { resizable: true }
   */
  columnConfig?: VxeColumnConfig
  /**
   * 键盘导航（方向键/Tab/Enter/字符触发编辑）
   * @example
   * keyboardConfig: { isArrow: true, isEnter: true, isEdit: true }
   */
  keyboardConfig?: VxeKeyboardConfig
  /**
   * 单元格点击高亮选中模式（点击单元格高亮，方向键可移动选中格）
   * @example
   * mouseConfig: { selected: true }
   */
  mouseConfig?: VxeMouseConfig
  /**
   * 单元格内容校验（配合 column.editRender 的 rules 字段使用）
   * @example
   * validConfig: { autoPos: true, message: 'tooltip' }
   */
  validConfig?: VxeValidConfig

  // ─── vxe 进阶：树形 / 代理数据源 / 展开 / 序号 ─────────────────
  /**
   * 树形数据配置（需配合 column.treeNode:true 标记树节点列）
   * @example
   * treeConfig: { transform: true, rowField: 'id', parentField: 'parentId' }
   */
  treeConfig?: VxeTreeConfig
  /**
   * 代理数据源（vxe 内置分页 + 远程查询，与 actionUrl/apiParams 模式互斥）
   * @example
   * proxyConfig: { autoLoad: true, ajax: { query: ({ page }) => fetchData(page) } }
   */
  proxyConfig?: VxeProxyConfig
  /**
   * 行展开配置
   * @example
   * expand: true, expandConfig: { accordion: true }
   */
  expandConfig?: VxeExpandConfig
  /**
   * 序号列配置（需配合 snIndex: true 或 type:'index' 列使用）
   * @example
   * seqConfig: { startIndex: 10 }
   */
  seqConfig?: VxeSeqConfig

  /** 允许任意扩展键 */
  [key: string]: unknown
}

/**
 * 分页配置
 */
export interface PaginationConfig {
  /** 每页条数 */
  pageSize?: number
  /** 当前页 */
  current?: number
  /** 总数 */
  total?: number
  /** 可选每页大小 */
  pageSizes?: number[]
  /** 控件尺寸 */
  size?: EsButtonSize
  /** Element UI 紧凑模式 */
  isSmall?: boolean
  /** 显示布局（如 'total, sizes, prev, pager, next, jumper'） */
  layout?: string
}

// ============================================================================
// Dialog 类型
// ============================================================================

/**
 * useDialog 配置项
 */
export interface DialogOptions {
  /**
   * 底座形态：`'dialog'`（默认，居中弹窗）或 `'drawer'`（侧边抽屉）。
   *
   * drawer 复用弹窗的全部能力（render / renderHeader / renderFooter / configBtn /
   * beforeClose / cacheKey 缓存 / 权限过滤），只把底座换成各渲染端的抽屉组件，
   * 因此 `useDialog({ type: 'drawer' })` 与 `<es-dialog type="drawer">` 都是同一套 API。
   * 抽屉不适用的两个键会被忽略：`isDraggable`（抽屉无拖拽手柄）与 `fullscreen`
   * （抽屉本身就是整条边，缩放由 `direction` + `width` 决定）。
   */
  type?: 'dialog' | 'drawer'
  /**
   * 抽屉的弹出方向，默认 `'rtl'`（从右向左滑出）。
   *
   * 仅 `type: 'drawer'` 时生效，dialog 忽略。`'rtl' | 'ltr'` 时 `width` 作用于宽度，
   * `'ttb' | 'btt'` 时作用于高度（对齐 Element Plus / Element UI 的 `size` 语义）。
   */
  direction?: 'rtl' | 'ltr' | 'ttb' | 'btt'
  /** 标题 */
  title?: string
  /** 宽度 */
  width?: string | number
  /** 弹窗显示状态（编程式调用通常为 true） */
  visible?: boolean
  /** 弹窗主体内容 */
  render?: (h: RenderFn, instance: unknown, components: Record<string, unknown>) => AnyVNode
  /** 自定义头部 */
  renderHeader?: (h: RenderFn, instance: unknown) => AnyVNode
  /** 自定义底部 */
  renderFooter?: (h: RenderFn, instance: unknown) => AnyVNode
  /** 底部按钮 */
  configBtn?: BtnConfig[]
  /** 关闭后回调 */
  onClosed?: () => void
  /** 是否可拖拽 */
  isDraggable?: boolean
  /** 隐藏全屏按钮 */
  hiddenFullBtn?: boolean
  /** 隐藏底部 */
  isHiddenFooter?: boolean
  /** 内容最大高度 */
  maxHeight?: string | number
  /** 挂载点 */
  appendTo?: string | HTMLElement
  /** 全屏 */
  fullscreen?: boolean
  /** 内容加载态：true 时在弹窗主体显示 loading 遮罩 */
  loading?: boolean
  /**
   * 关闭按钮显示，默认 true。
   *
   * 传 false 会同时隐藏内置头部里自绘的那个 X 与原生按钮（弹窗不再有关闭入口，
   * 只能靠底部按钮或 `doClose()`）。保持默认时由组件择一绘制：内置头部用自绘的，
   * 自定义 `renderHeader` 时用 el-dialog / a-modal 原生的 —— 不会出现两个 X。
   */
  showClose?: boolean
  /** 关闭时销毁内容 */
  destroyOnClose?: boolean
  /** 是否需要遮罩层，默认 true */
  modal?: boolean
  /** 点击遮罩层是否关闭弹窗，默认 true */
  closeOnClickModal?: boolean
  /** 按下 ESC 是否关闭弹窗，默认 true */
  closeOnPressEscape?: boolean
  /** 关闭前的回调，调用 done() 关闭弹窗 */
  beforeClose?: (done: () => void) => void
  /** 实例缓存键：同一 cacheKey 跨多次调用复用同一弹窗实例（保留内部状态），关闭后延迟 10 分钟自动回收 */
  cacheKey?: string
  /** 是否垂直居中弹窗 */
  alignCenter?: boolean
  /** Dialog CSS 中的 margin-top 值，默认 '15vh' */
  top?: string
  /** 遮罩层自定义类名 */
  modalClass?: string
  /** 允许任意扩展键 */
  [key: string]: unknown
}

/**
 * 弹窗形态入参（`type` 省略或 `'dialog'`）。
 *
 * `direction` 是抽屉专有键：弹窗形态下传它没有任何运行时效果，此处在**类型层**
 * 直接拒绝（`never`），不再依赖文档约定。`[key: string]: unknown` 索引签名保留 ——
 * 扩展键仍是公开契约的一部分，具名 `never` 属性会覆盖索引签名，故不会被它放行。
 */
export interface DialogModalOptions extends DialogOptions {
  type?: 'dialog'
  direction?: never
}

/**
 * 抽屉形态入参（`type: 'drawer'`）。
 *
 * 抽屉没有拖拽手柄、没有全屏按钮、也没有弹窗的居中/外边距（尺寸由 `width` +
 * `direction` 决定）。这几个键在抽屉形态下类型为 `never`，误传即编译报错 ——
 * 此前它们只被运行时静默忽略。
 */
export interface DialogDrawerOptions extends DialogOptions {
  type: 'drawer'
  isDraggable?: never
  fullscreen?: never
  hiddenFullBtn?: never
  alignCenter?: never
  top?: never
}

/**
 * `useDialog` / `<es-dialog>` 的判别联合入参。
 *
 * 与 `DialogOptions` 的关系：`DialogOptions` 仍是**扁平全量**的公开形状（CRUD 配置、
 * 缓存合并等场景需要在不知道 `type` 时携带全部键）；调用侧用本联合按 `type` 收窄。
 */
export type DialogCallOptions = DialogModalOptions | DialogDrawerOptions

// ============================================================================
// 回调映射接口
// ============================================================================

/**
 * 统一的回调映射接口
 *
 * 提供可读性强的回调名，同时保留旧缩写别名（@deprecated）用于向后兼容。
 * 内部读取时优先新名称，fallback 旧名称，确保两种写法均可使用。
 */
export interface ListenToCallBack {
  /** 将 API 响应转换为 dataOptions 格式（推荐） */
  responseTransform?: (data: unknown) => unknown[]
  /** @deprecated 使用 responseTransform */
  crtn?: (data: unknown) => unknown[]

  /** 请求发送前的参数拦截/转换（推荐） */
  beforeRequest?: (params: unknown) => unknown
  /** @deprecated 使用 beforeRequest */
  brcb?: (params: unknown) => unknown

  /** 响应返回后的数据拦截/转换（推荐） */
  afterResponse?: (res: unknown) => unknown
  /** @deprecated 使用 afterResponse */
  qrcb?: (res: unknown) => unknown

  /** 允许扩展其他回调 */
  [key: string]: ((...args: unknown[]) => unknown) | undefined
}

// ============================================================================
// 组件实例类型（公开方法签名）
// ============================================================================

/**
 * EsForm 实例方法
 */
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

/**
 * EsTable 实例方法
 */
export interface EsTableInstance {
  /** 触发请求（可传额外查询参数） */
  httpRequestInstance: (model?: Record<string, unknown>) => Promise<unknown>
  /** 最近一次自动加载（onMounted / visibleShow）的错误；成功后复位为 null */
  requestError: unknown
  /** 当前选中行（当前页；cachePageSelection 开启时含跨页缓存） */
  getSelectionRows: () => ModelData[]
  /** 清除当前页选择 */
  clearSelection: () => void
  /** 切换某一行的选中状态 */
  toggleRowSelection: (row: ModelData, selected?: boolean) => void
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
  getUpdateRecords: () => ModelData[]
  getInsertRecords: () => ModelData[]
  getRemoveRecords: () => ModelData[]
  /** vxe 行内编辑：撤销修改（可指定行）；非 vxe 引擎为空操作 */
  revertData: (rows?: ModelData | ModelData[]) => void
  /** vxe 行内编辑：清除激活单元格 */
  clearActived: () => void
  /** vxe 行内编辑：清空校验态 */
  clearValidate: () => void
  /** vxe 行内编辑：触发校验（可指定行）；非 vxe 引擎为空操作 */
  validate: (rows?: ModelData[]) => Promise<unknown> | unknown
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

// ============================================================================
// 全局插件配置类型
// ============================================================================

/**
 * Vue.use(EsPlus, options) 的 options
 */
export interface EsPlusOptions {
  /** 权限校验函数（接收 permissionValue 返回是否有权限） */
  permission?: (value: string) => boolean
  /** i18n 翻译函数 */
  t?: (key: string) => string
  /** 库内置文案语言（W3-1；只管框架文案，与 `t` / `labelKey` 是两个命名空间） */
  locale?: LocaleOption
  /** 内置文案单键覆盖（优先级高于 `locale` 字典） */
  messages?: BuiltinMessages
  /** 是否注册全局属性（$useDialog 等） */
  globalProperties?: boolean
  /** 跳过组件全局注册（自动导入模式下设为 true） */
  skipComponentRegistration?: boolean
  /** 全局 httpRequest 函数 */
  httpRequest?: (params: Record<string, unknown>) => Promise<unknown>
  /** 各组件级默认配置（形状见 config.ts 的 `EsTableGlobalConfig` / `EsFormGlobalConfig`） */
  EsTable?: EsTableGlobalConfig
  EsForm?: EsFormGlobalConfig
  EsDialog?: Record<string, unknown>
  /** 允许任意扩展键 */
  [key: string]: unknown
}

// ============================================================================
// 引擎接口（跨包共享，不含 Vue 依赖）
// ============================================================================

/**
 * 所有渲染引擎必须实现的公开方法接口
 * 由 vue3 / adapter-antdv / vue2 的各 engine 组件 defineExpose 满足
 */
export interface TableEngineExposed {
  getTableRef: () => unknown
  doLayout: () => void
  toggleRowSelection: (row: Record<string, unknown>, selected?: boolean) => void
  clearSelection: () => void
  getSelectedRows: () => Record<string, unknown>[]
  scrollToRow: (row: number) => void
  /** vxe 原始实例（完整访问 vxe-grid 60+ 方法） */
  vxeInstance?: () => unknown

  // ── 行内编辑 CRUD 追踪（仅 vxe 引擎实现）─────────────────────
  /** 清除当前激活的编辑单元格 */
  clearActived?: () => Promise<void>
  /** 清除所有单元格校验提示 */
  clearValidate?: () => Promise<void>
  /** 校验所有/指定行（校验失败时 reject） */
  validate?: (rows?: Record<string, unknown>[]) => Promise<unknown>
  /** 获取新增行列表（insert 后未保存） */
  getInsertRecords?: () => Record<string, unknown>[]
  /** 获取已修改行列表 */
  getUpdateRecords?: () => Record<string, unknown>[]
  /** 获取已删除行列表 */
  getRemoveRecords?: () => Record<string, unknown>[]
  /** 还原行到编辑前状态 */
  revertData?: (rows?: Record<string, unknown> | Record<string, unknown>[]) => Promise<void>

  // ── 导出 / 打印 ────────────────────────────────────────────
  /** 触发导出（参数覆盖 options.exportConfig） */
  exportData?: (options?: VxeExportConfig) => Promise<void>
  /** 触发打印 */
  print?: (options?: Record<string, unknown>) => Promise<void>
  /**
   * 生成打印 HTML（不直接打印）。
   *
   * vxe-grid 只代理 `tableComponentMethodKeys` 白名单里的方法，`print/getPrintHtml/exportData`
   * 都不在其中 —— 引擎内部改为转发到 `getRefMaps().refTable`。三方组件统一经此处调用，
   * 避免宿主写 `vxeInstance().getPrintHtml()` 在 vxe4 上是 undefined。
   */
  getPrintHtml?: (options?: Record<string, unknown>) => Promise<{ html: string }>
}

/**
 * `cell-edit` 事件的载荷（三端同形，仅 vxe 引擎会发）。
 *
 * vxe 原生的 `edit-closed` 给的是 `{ row, rowIndex, column, $columnIndex }` —— 没有旧值，
 * 字段名也埋在 `column.property` 里。宿主真要持久化时缺的正是这两样，于是引擎在
 * 「进入编辑时拍快照 / 退出时比一遍」之后发这个归一载荷：
 *
 * ```vue
 * <es-table :options="{ engine: 'vxe', editConfig: {} }" @cell-edit="onCellEdit" />
 * ```
 *
 * 未改值的单元格（点一下再失焦）**不发**事件。行模式下一次会话改多格 → 每格一条。
 */
export interface CellEditPayload {
  /** 被编辑的那一行（就是你在 `data-source` 里传进去的同一个对象引用）。 */
  row: Record<string, unknown>
  /** 字段名（vxe 的 `column.property` / vxe3 的 `field` / el-table 的 `prop` 归一后的值）。 */
  prop: string
  /** 编辑后的值。 */
  value: unknown
  /** 编辑前的值（进入编辑时快照里的值）。 */
  oldValue: unknown
}

// ═══════════════════════════════════════════════════════════════════════════
// 行泛型（WP-C6 · D12 的可增量部分）
// ═══════════════════════════════════════════════════════════════════════════
/**
 * 为什么单独给一组带泛型的类型，而不是直接给 `TableColumn` 加泛型参数：
 *
 * 1. **不能破坏既有用法**。`TableColumn` 在 144 个文件、1490 处被引用，其中大量是
 *    手写配置对象与生成器产物；给它加一个**必填**泛型参数会让所有调用点变成类型错误。
 *    计划（§6）也明确要求「破坏性变更走 minor + 保留兼容别名至少一个 minor 周期」。
 * 2. **组件层拿不到泛型**。Vue 版本是 `^3.2.0`，而 SFC 的 `<script setup generic="Row">`
 *    要 Vue 3.3+。所以「行类型」只能以**类型辅助**的形式提供，由用户在自己的页面里应用。
 *
 * 用法（用户侧，零运行时成本）：
 * ```ts
 * interface OrderRow { id: number; status: 0 | 1 | 2; amount: number }
 * const columns: TableColumnOf<OrderRow>[] = [
 *   { prop: 'amount', label: '金额', formatter: (row) => row.amount.toFixed(2) },
 * ]
 * ```
 * `prop` 会收窄到 `keyof OrderRow`（以及点路径 `a.b` 的宽松写法），
 * `formatter` / `render` 的 `row` 参数直接得到 `OrderRow` —— 手写错键名会在编译期报错，
 * 而不是在运行时显示一列空白。
 */
/**
 * 一行数据的默认形状（未提供泛型时）。
 *
 * 注意约束写的是 `object` 而不是 `Record<string, unknown>`：普通 `interface Order { id: number }`
 * **没有索引签名**，用 Record 作约束会把它判为不满足（TS 的既有行为）。
 * 第一版就是这么写的，类型测试当场报「Index signature for type 'string' is missing」。
 */

export type AnyRow = Record<string, unknown>

/**
 * 列 `prop` 的可选值：`Row` 的键，或**至多两层的点路径**（`user.name`）。
 *
 * 为什么允许点路径：三端渲染器都支持 `prop: 'user.name'` 取值，实际配置里也在用。
 * 若只收窄成 `keyof Row`，这类合法写法会被误报。
 *
 * 为什么不是 `${string}.${string}`（第一版就是那么写的）：那等于**放行任意点路径**，
 * 收窄完全失效 —— 类型测试里 `'nope.nope'` 能通过，正好证明它什么都没守住。
 * 现在按 Row 的结构递归出两层的合法路径，'user.name' 通过、'nope.nope' 报错。
 *
 * 已知边界：深于两层的路径（`a.b.c`）不在收窄范围内。真实配置里极少见；
 * 真需要时用未收窄的 `TableColumn`（不带泛型）即可 —— 那是刻意保留的逃生口。
 */
export type RowPath<Row> = Row extends object
  ? { [K in keyof Row & string]: Row[K] extends readonly unknown[]
      ? K
      : Row[K] extends object
        ? K | `${K}.${keyof Row[K] & string}`
        : K }[keyof Row & string]
  : never

/**
 * 带行类型的表格列。
 *
 * 与 `TableColumn` 的差别只有两处**类型层**收窄，运行时结构完全相同：
 * · `prop` / `key` 从任意 `string` 收窄为 `RowPath<Row>`；
 * · `formatter` / `render` / `expandConfig` 里的行参数是 `Row` 而不是 `ModelData`。
 */
export interface TableColumnOf<Row extends object = AnyRow>
  extends Omit<TableColumn, 'prop' | 'key' | 'formatter' | 'render' | 'groups'> {
  prop?: RowPath<Row>
  key?: RowPath<Row>
  formatter?: (row: Row, col?: unknown, value?: unknown, index?: number) => string
  render?: (
    h: RenderFn,
    ctx: { row: Row; value: unknown; index: number; columnIndex?: number },
  ) => AnyVNode
  /** 分组列递归同一行类型（子列也受约束） */
  groups?: TableColumnOf<Row>[]
}

/** 表格查询结果（带行类型）：`httpRequest` / 分页接口的返回值形状 */
export interface TableQueryResultOf<Row extends object = AnyRow> {
  data: Row[]
  total?: number
}

/** 行选择桥接（带行类型）：选中项是 `Row` 而不是 `ModelData` */
export interface TableSelectionOf<Row extends object = AnyRow> {
  selectedRows: Row[]
  selectedKeys: Array<string | number>
}
