import { isExprNode, validateExpr } from '@es-plus/core'
import { z } from 'zod'
// A33：formtype 的教学规则与 prompt 共用同一份单源（teaching/form-controls.ts），
// schema 的 describe 不再手写第二份清单。
import { FORM_TYPE_DESCRIBE } from './teaching/form-controls.js'
import {
  SPAN_DESCRIBE_QUERY_SPAN,
  SPAN_DESCRIBE_FORM_SPAN,
  SPAN_DESCRIBE_FORM_LAYOUT,
} from './teaching/span.js'
import {
  MERGE_ROWS_BY_DESCRIBE,
  MERGE_CONFIG_DESCRIBE,
  TREE_CHILDREN_FIELD_DESCRIBE,
  EXPAND_TITLE_DESCRIBE
} from './teaching/table-structures.js'
import {
  SHOW_CLOSE_DESCRIBE,
  DESTROY_ON_CLOSE_DESCRIBE,
  MODAL_DESCRIBE,
  CLOSE_ON_CLICK_MODAL_DESCRIBE,
  CLOSE_ON_PRESS_ESCAPE_DESCRIBE,
  HIDDEN_FULL_BTN_DESCRIBE,
  APPEND_TO_DESCRIBE,
  CACHE_KEY_DESCRIBE,
  IS_DRAGGABLE_DESCRIBE,
  DIALOG_MAX_HEIGHT_DESCRIBE,
  DIALOG_FULLSCREEN_DESCRIBE,
  IS_HIDDEN_FOOTER_DESCRIBE,
  DIALOG_BASE_SHARED_ANCHORS,
} from './teaching/dialog.js'
import {
  TOOLBAR_BTNS_DESCRIBE,
  TABLE_BTNS_DESCRIBE,
  OPERATION_COLUMN_DESCRIBE,
  BTN_POSITION_DESCRIBE,
  BTN_CODE_DESCRIBE,
} from './teaching/buttons.js'
import {
  COLUMNS_DESCRIBE,
  COLUMN_PROP_DESCRIBE,
  COLUMN_TYPE_DESCRIBE,
  COLUMN_GROUPS_DESCRIBE,
} from './teaching/columns.js'
import {
  IN_QUERY_DESCRIBE,
  IN_TABLE_DESCRIBE,
  IN_FORM_DESCRIBE,
} from './teaching/three-areas.js'
import { CHILDREN_DESCRIBE } from './teaching/children.js'
import {
  TABLE_EDIT_CONFIG_DESCRIBE,
  FIELD_RENDER_DESCRIBE,
  EDIT_RENDER_PROPS_DESCRIBE,
} from './teaching/table-vxe.js'
import {
  REACTIONS_DESCRIBE,
  ISHIDDEN_DESCRIBE,
  REACTION_REQUIRED_DESCRIBE,
  REACTION_DISABLED_DESCRIBE,
  REACTION_VALUE_DESCRIBE,
  REACTION_DATA_OPTIONS_DESCRIBE,
} from './teaching/reactions.js'
import {
  PERMISSION_VALUE_DESCRIBE,
  COLUMN_PERMISSION_VALUE_DESCRIBE,
} from './teaching/permission.js'
import { VALID_FORM_TYPES, VALID_CRUD_ACTIONS, FORM_TYPE_ALIASES } from './contract.js'
import { isSafeProp } from './prop-safety.js'

// 教学面：`.describe()` 是宿主 LLM 唯一能看到的语义（CRUD prompt / 片段 prompt 都从
// 这里或它在 mcp 侧的镜像自省）。规则子键此前裸奔，模型只能靠猜 pattern/trigger 的含义。
const FieldRuleSchema = z.object({
  required: z
    .boolean()
    .optional()
    .describe("Enforce a value with this rule (same effect as field-level `required`; prefer the field-level key for unconditional requirements)."),
  pattern: z
    .string()
    .optional()
    .describe('RegExp SOURCE STRING the value must match (e.g. "^1\\d{10}$"), not a RegExp object.'),
  min: z.number().optional().describe("Minimum length for strings / minimum value for numbers."),
  max: z.number().optional().describe("Maximum length for strings / maximum value for numbers."),
  type: z
    .enum(['string', 'number', 'email', 'url', 'integer'])
    .optional()
    .describe("Value type validated by this rule."),
  message: z.string().describe("Message shown when the rule fails — REQUIRED, write it in the user's language."),
  trigger: z
    .enum(['blur', 'change'])
    .optional()
    .describe("'blur' validates when the field loses focus; 'change' validates while the value changes."),
})

const DataOptionSchema: z.ZodType<any> = z.lazy(() =>
  z.object({
    label: z.string(),
    value: z.union([z.string(), z.number(), z.boolean()]),
    disabled: z.boolean().optional(),
    children: z.array(DataOptionSchema).optional(),
    // 表格面的展示修饰（批 6）：字段级 dataOptions 会被复制到派生列上，故这里必须放行，
    // 否则 Zod 剥键 + unknown-keys 告警会把它当成拼错的键，染色静默丢失。
    tagType: z
      .enum(['primary', 'success', 'warning', 'danger', 'info'])
      .optional()
      .describe('Render this option as a tag in the TABLE cell, in this semantic colour. Ignored by the form controls.'),
  })
)

/**
 * formtype 的合法取值 = **规范写法 ∪ 旧别名**。
 *
 * 别名（`datePicker` / `timePicker`）是被文档承认、且在运行时生效的写法：
 * 三端 `use-form-inputs` 都先过 `normalizeFormType`（core 单源）再查组件表，
 * `form-item.schema.json` 的 describe 也写明 "deprecated but still accepted"。
 *
 * 校验侧必须与运行时一致。只用 `VALID_FORM_TYPES`（16 项 PascalCase）会拒绝一个
 * 实际可用的写法 —— 在 `generateFromConfig` 加了入口校验（A5）之后，这直接表现为
 * 「旧写法过去能生成、现在抛错」的回归，而报错文案只说"枚举不含它"，看不出别名本该被接受。
 */
const formTypeEnum = [
  ...VALID_FORM_TYPES,
  ...Object.keys(FORM_TYPE_ALIASES),
] as unknown as readonly [string, ...string[]]
const crudActionEnum = VALID_CRUD_ACTIONS as unknown as readonly [string, ...string[]]

/**
 * `prop` / `field` / `var` 的路径安全判据已抽到 `./prop-safety.ts`（单一真源）：
 * 权威 Zod schema 与场景侧的生成前校验（`scene/intent-validation.ts`）共用同一条规则，
 * 而 `@es-plus/shared/scene` 子路径不必被迫加载 zod / 本文件。
 */

/**
 * 显隐条件算子（与 core `FieldHiddenOp` 单一权威源对齐 —— core/types.ts）。
 * 这里刻意**不用裸 JS 字符串**：条件是可 JSON 化的数据，schema 模式下才能内联。
 */
const HIDDEN_OPS = ['eq', 'ne', 'in', 'nIn', 'empty', 'notEmpty', 'truthy', 'falsy'] as const

/**
 * 单条声明式显隐条件：**条件成立时隐藏该字段**。
 *
 * `field` 与 `prop` 同规（支持 `user.name` 嵌套），读的是同一 model —— 它同样会被
 * `parsePathSegments` 分段并在 model 上取值，因此与 `prop` 共用同一道 `isSafeProp` 防线。
 */
const HiddenConditionSchema = z.object({
  field: z.string().min(1).refine(isSafeProp, {
    message:
      'field 不得包含路径分隔符（/ \\）、空段/"."/".."，也不得使用 __proto__/constructor/prototype',
  }).describe('Model field path to test, e.g. "status" or "user.type"'),
  op: z.enum(HIDDEN_OPS).default('eq').describe(
    "Operator: eq/ne = equal/not-equal (default eq; number↔string tolerated, e.g. 1 matches '1'); in/nIn = in/not-in the given array; empty/notEmpty = ''/null/undefined/[]; truthy/falsy = JS truthiness. The field is hidden WHEN it holds."
  ),
  value: z.unknown().optional().describe(
    'Right-hand side of the comparison. REQUIRED for eq/ne (scalar) and in/nIn (array). IGNORED by empty/notEmpty/truthy/falsy.'
  ),
})

/**
 * 表达式算子（闭集）—— 与 core `expr.ts` 的 `EXPR_OPS` **逐项相等**（守卫断言）。
 * 与 HIDDEN_OPS 同理：刻意用可 JSON 化的数据，schema 模式下才能内联；不引任何库。
 */
const EXPR_OPS = [
  'var',
  '==',
  '!=',
  '>',
  '>=',
  '<',
  '<=',
  'in',
  'nin',
  'empty',
  'notEmpty',
  'truthy',
  'falsy',
  'and',
  'or',
  'not',
  'if',
] as const

/** 构成**单键算子节点**的算子（排除 `var`，其操作数是字符串路径而非数组）。 */
const EXPR_NODE_OP_SET: ReadonlySet<string> = new Set(EXPR_OPS.filter((op) => op !== 'var'))

/** `var` 节点：取 model 路径值（与 field/prop 共用同一道 `isSafeProp` 防线）。 */
const HiddenExprVarSchema = z.strictObject({
  var: z
    .string()
    .min(1)
    .refine(isSafeProp, {
      message:
        'var 不得包含路径分隔符（/ \\）、空段/"."/".."，也不得使用 __proto__/constructor/prototype',
    })
    .describe('Model field path to read, e.g. "status" or "user.type"'),
})

/**
 * 算子节点：**恰好一个**键、键 ∈ EXPR_OPS（不含 var）、值为操作数数组。
 * 用 record + refine 而非逐个枚举算子 —— 键集闭在白名单内即沙箱闭合，运行时再校验 arity。
 */
const hiddenExprOpNode = (operand: z.ZodType<unknown>) =>
  z.record(z.string(), z.array(operand)).refine(
    (o) => {
      const keys = Object.keys(o)
      return keys.length === 1 && EXPR_NODE_OP_SET.has(keys[0])
    },
    { message: '表达式算子节点必须是恰含一个键的对象，且键 ∈ EXPR_OPS（不含 var）' }
  )

/**
 * 表达式节点（AI-16 底座，JSONLogic 形态 / CEL 语义子集）：`{ var }` 或算子节点。
 * 用于 `isHidden` 的**顶层**取值 —— 顶层不接受裸字面量（避免与「禁用 JS 串」的原则冲突）。
 */
const HiddenExprNodeSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([HiddenExprVarSchema, hiddenExprOpNode(HiddenExprOperandSchema)])
)

/** 表达式操作数：字面量 / 操作数数组 / 节点（递归）。 */
const HiddenExprOperandSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(HiddenExprOperandSchema),
    HiddenExprVarSchema,
    hiddenExprOpNode(HiddenExprOperandSchema),
  ])
)

/**
 * 显隐条件：单条件 / 单表达式节点，或条件数组（**全部成立 = AND 才隐藏**）。
 *
 * 顺序敏感：旧条件放首位（首匹配保旧行为）；两分支不相交（旧条件必有字符串 `field`，
 * 表达式节点必为不含 `field` 的 `{var}`/算子对象）。数组分支允许旧条件与表达式混用。
 */
const HiddenConditionListSchema = z.union([
  HiddenConditionSchema,
  HiddenExprNodeSchema,
  z.array(z.union([HiddenConditionSchema, HiddenExprNodeSchema])).min(1),
])

/**
 * 字段联动（AI-07）的 fulfillment —— 纯 JSON，**绝无 JS 回调**。
 *
 * - `dataOptions`：**字面量选项数组**（JSON 数据，非表达式）—— AI-16 表达式 DSL 刻意
 *   排除对象字面量，故「选项随另一字段变化」用**多条规则 + 各自的 `when`** 表达；
 * - `required` / `disabled`：求值为布尔的 AI-16 表达式节点；
 * - `value`：求值为**本字段自己**新值的表达式节点（写回 model；存在时 `dependencies` 必填）。
 */
const ReactionFulfillSchema = z.object({
  dataOptions: z.array(DataOptionSchema).optional().describe(
    REACTION_DATA_OPTIONS_DESCRIBE),
  required: HiddenExprNodeSchema.optional().describe(REACTION_REQUIRED_DESCRIBE),
  disabled: HiddenExprNodeSchema.optional().describe(REACTION_DISABLED_DESCRIBE),
  value: HiddenExprNodeSchema.optional().describe(REACTION_VALUE_DESCRIBE),
})

/** 字段联动规则（AI-07，对标 Formily `x-reactions` 的声明式子集）。 */
const ReactionSchema = z
  .object({
    dependencies: z
      .array(z.string().min(1).refine(isSafeProp, {
        message:
          'dependencies 项不得包含路径分隔符（/ \\）、空段/"."/".."，也不得使用 __proto__/constructor/prototype',
      }))
      .optional()
      .describe('Model paths that trigger re-evaluation of this rule. REQUIRED when `fulfill.value` is present.'),
    when: HiddenExprNodeSchema.optional().describe(
      'Optional gate: the rule applies only while it evaluates truthy. A JSONLogic EXPRESSION NODE (e.g. { "==": [{ var: "country" }, "us"] }) — never the { field, op, value } legacy form (that one belongs to isHidden), never a bare boolean. Plain JSON, never a JS function string.'
    ),
    fulfill: ReactionFulfillSchema,
  })
  .refine((r) => r.fulfill.value === undefined || (r.dependencies?.length ?? 0) > 0, {
    message: 'reactions.fulfill.value 需要非空 dependencies（否则任何 model 变更都会重算并覆盖用户手改）',
  })

/**
 * 表单分组容器（P1-3 第一期）—— `formLayout.layout` 的纯 JSON 形状。
 *
 * 字段上写 `group` 指向 `groups[].key`；容器（页签 / 分步 / 折叠面板）由 es-form 自己
 * 渲染。未在 `groups` 里声明的组按字段首次出现顺序追加；没有 `group` 的字段按
 * `ungrouped` 策略落进兜底组、并入首组或被丢弃。三端分桶规则来自 core
 *（`groupFormItems`），生成器只负责把这份 JSON 原样发射。
 */
const FormGroupOptionSchema = z.object({
  key: z.string().min(1).describe('Group key that fields reference via their `group` value.'),
  label: z
    .string()
    .optional()
    .describe('Group title shown in the container header (tab label / step title / panel header).'),
  labelKey: z
    .string()
    .optional()
    .describe("i18n key for the group title (takes precedence over `label` when the host provides a global t())."),
  description: z
    .string()
    .optional()
    .describe("Step subtitle. Consumed by `type:'steps'` only; ignored by tabs/collapse."),
})

const FormGroupLayoutSchema = z.object({
  type: z
    .enum(['tabs', 'steps', 'collapse'])
    .describe("Container type: 'tabs' = tab panes, 'steps' = one group at a time with built-in prev/next, 'collapse' = panels (all expanded by default)."),
  groups: z
    .array(FormGroupOptionSchema)
    .optional()
    .describe(
      'Declared groups in display order. Fields whose `group` is not listed are appended in first-appearance order; empty groups are dropped.'
    ),
  ungrouped: z
    .enum(['default', 'first', 'hidden'])
    .optional()
    .describe(
      "'default' (or omitted) = fields without a `group` go into a trailing bucket titled `defaultLabel`; 'first' = merge them into the first group; 'hidden' = do not render them."
    ),
  defaultLabel: z
    .string()
    .optional()
    .describe("Title of the fallback bucket under `ungrouped:'default'` (built-in default: 其他 / Other)."),
})

/**
 * 列筛选的四个键（W3-2 / D2）。**字段面与列面共用同一份 Zod 定义**。
 *
 * 字段级 `filters` 让「这一列可以按…筛选」（197/198）不必再写整份显式 `columns` ——
 * 后者是覆盖语义，少写一列就整列消失。生成器把字段上的四个键投影到派生列
 * （`buildTableColumn` / `buildTableColumnSFC`），显式列语义不变。
 * 解析时列白名单 `columnContractKeys` 仍从 ColumnSchema 推导（键名相同即可）。
 */
const ColumnFiltersSchema = z
  .array(
    z.object({
      text: z.string().describe('Option text shown in the filter dropdown.'),
      value: z
        .union([z.string(), z.number(), z.boolean()])
        .describe('Row value matched by this option (loose primitive compare: 1 matches "1").'),
    })
  )
  .optional()
  .describe(
    "Filter options (plain JSON, never a function). On a FIELD they project onto the derived column. Local filtering on the default/vxe engines only — vue3 engine:'virtual' has no filter UI."
  )
const FilterMultipleSchema = z
  .boolean()
  .optional()
  .describe('Multi-select filter (default true).')
const FilterModeSchema = z
  .enum(['equals', 'includes'])
  .optional()
  .describe("Filter match: 'equals' (default) or 'includes' (cell text contains).")
const AutoFiltersSchema = z
  .boolean()
  .optional()
  .describe("Derive `filters` from this field's `dataOptions` (explicit `filters` wins).")

const FieldConfigBaseSchema = z.object({
  prop: z.string().min(1).refine(isSafeProp, {
    message:
      'prop 不得包含路径分隔符（/ \\）、空段/"."/".."，也不得使用 __proto__/constructor/prototype',
  }).describe('Field key in the data model (camelCase), e.g. "userName"'),
  label: z.string().min(1).describe('Human-readable column/form label, e.g. "用户名"'),
  labelKey: z.string().optional().describe(
    "i18n key for this field's label (instead of `label`; derived as `field.<prop>` when omitted). Only takes effect once the HOST assembles the plugin with a `t` option (else falls back to `label`)."
  ),
  formtype: z.enum(formTypeEnum).default('Input').describe(FORM_TYPE_DESCRIBE),
  inQuery: z.boolean().default(true).describe(IN_QUERY_DESCRIBE),
  inTable: z.boolean().default(true).describe(IN_TABLE_DESCRIBE),
  inForm: z.boolean().default(true).describe(IN_FORM_DESCRIBE),
  querySpan: z.number().int().min(1).max(24).optional().describe(SPAN_DESCRIBE_QUERY_SPAN),
  formSpan: z.number().int().min(1).max(24).optional().describe(SPAN_DESCRIBE_FORM_SPAN),
  group: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Form-group key for the FORM face. Fields sharing a key are rendered inside that group's container; declare the containers in `formLayout.layout` (query form) or `dialogs[k].formLayout.layout` (dialog form). Ignored by the table column. Omit to follow the layout's `ungrouped` strategy."
    ),
  required: z.boolean().optional(),
  rules: z
    .array(FieldRuleSchema)
    .optional()
    .describe(
      "Validation rules for this field. Use `pattern`/`min`/`max`/`type` for format constraints and `trigger` for when validation runs; `message` is REQUIRED. " +
        "CONFIG-side (artifact: `formItemOptions.rules`). " +
        "A rule carrying `type` is dispatched ONLY to that type validator (async-validator `getValidationMethod`) — a `pattern` on the SAME rule is silently ignored, so when the user states BOTH a regex and a type, emit them as TWO separate rules. " +
        "For a plain text length cap (e.g. '最多 20 字') prefer `attrs.maxlength`; a `min`/`max` rule validates values with a message but does not block typing. " +
        "Emit these rather than dropping a format/range requirement the user stated."
    ),
  attrs: z.record(z.string(), z.unknown()).optional().describe("Extra component props, e.g. { type: 'textarea', maxlength: 200 }"),
  dataOptions: z.array(DataOptionSchema).optional().describe('Static options for Select/Radio/Checkbox/Cascader/TreeSelect/Autocomplete. Use this for known fixed enums.'),
  apiParams: z.object({
    url: z.string(),
    method: z.enum(['GET', 'POST']).optional(),
    labelField: z.string().optional(),
    valueField: z.string().optional(),
  }).optional().describe('Remote options source for Select/Cascader/TreeSelect — use instead of dataOptions when options come from an API.'),
  width: z.union([z.number(), z.string()]).optional(),
  minWidth: z.union([z.number(), z.string()]).optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  fixed: z.union([z.boolean(), z.literal('left'), z.literal('right')]).optional(),
  ellipsis: z.boolean().optional(),
  // D2：列筛选也能写在字段上（投影到派生列），不必为「这一列可筛选」写整份显式 columns。
  filters: ColumnFiltersSchema,
  filterMultiple: FilterMultipleSchema,
  filterMode: FilterModeSchema,
  autoFilters: AutoFiltersSchema,
  formatter: z.string().optional().describe(
    'Extension point: JS arrow-function source for read-only cell formatting, e.g. "(row) => row.amount.toFixed(2)".'
  ),
  render: z.string().optional().describe(
    FIELD_RENDER_DESCRIBE),
  permissionValue: z
    .string()
    .optional()
    .describe(
      PERMISSION_VALUE_DESCRIBE),
  isHidden: HiddenConditionListSchema.optional().describe(
    ISHIDDEN_DESCRIBE),
  reactions: z.array(ReactionSchema).optional().describe(
    REACTIONS_DESCRIBE),
})

/**
 * 嵌套对象字段（P1-3 第二期）—— 一层 `children`。
 *
 * 子 schema 用**不含 children 的基座**：结构上就堵死两层以上（深层无处表达），与运行时
 * `flattenFormItems` 的「只支持一层」严格一致 —— AI 产物里不会出现运行时会静默丢弃的配置。
 * 容器自身不绑定数据（不产出输入控件、不派生表格列），子字段 `prop` 相对容器
 * （`city` → `address.city`）或已是绝对路径均可。
 */
export const FieldConfigSchema = FieldConfigBaseSchema.extend({
  // P2-1b：稳定字段 id（**只进出处**，不渲染）—— 进 CrudPageIR.fields[].$id 与 fieldDiff 的 rename 匹配；
  // 永远不进 CrudPageSchema / 生成代码（surface 形状也刻意排除它，避免前门 prompt/形状漂移）。
  $id: z
    .string()
    .min(1)
    .optional()
    .describe(
      'Provenance-only stable field id (P2-1b): carried into CrudPageIR.fields[].$id and used by config-patch to tell a rename from add/remove. Never rendered. Keep unique across fields/dialogs.',
    ),
  children: z
    .array(FieldConfigBaseSchema)
    .min(1)
    .optional()
    .describe(
      CHILDREN_DESCRIBE),
})

/**
 * 显式表格列（`columns` 逃生数组的元素）—— 对齐组件契约 `TableColumn`。
 *
 * `fields`（扁平）只能派生「一个字段 = 一列」，表达不了**多级表头**（`groups` 自指递归）
 * 与**非字段列**（`type:'index'|'selection'|'expand'` —— 它们没有 `prop`/`label`/`formtype`，
 * 塞进 `FieldConfigSchema` 只能放宽那三个硬必填）。这层就是为此存在的窄口径承载：
 * 只收结构化列属性，**不收** `render`/`formatter` 源码字符串（自定义单元格仍走字段级扩展点）。
 *
 * `groups` 递归（组件 `TableColumn.groups?: TableColumn[]` 同形；JSON 单源
 * `table-column.schema.json` 亦以 `$ref:"#"` 自指）。跨端安全上限 = **2 级表头**
 * （antdv N 级递归，vue3/vue2 默认仅 1 级）—— 超 2 级由生成器降级告警，不在此拒绝。
 */
const ColumnSchema: z.ZodType<any> = z.lazy(() =>
  z.object({
    prop: z.string().min(1).refine(isSafeProp, {
      message:
        'prop 不得包含路径分隔符（/ \\）、空段/"."/".."，也不得使用 __proto__/constructor/prototype',
    }).optional().describe(COLUMN_PROP_DESCRIBE),
    label: z.string().optional().describe('Column header text. Omit for non-field columns.'),
    labelKey: z.string().optional().describe('i18n key alternative to label (used when i18n is on)'),
    type: z.enum(['index', 'selection', 'expand']).optional().describe(
      COLUMN_TYPE_DESCRIBE),
    width: z.union([z.number(), z.string()]).optional(),
    minWidth: z.union([z.number(), z.string()]).optional(),
    align: z.enum(['left', 'center', 'right']).optional(),
    fixed: z.union([z.boolean(), z.literal('left'), z.literal('right')]).optional(),
    sortable: z.boolean().optional(),
    ellipsis: z.boolean().optional(),
    showOverflowTooltip: z.boolean().optional(),
    // W3-2 列筛选：**纯 JSON**（text/value），不含函数。三端默认引擎（el-table /
    // element-ui / a-table）与 vxe 引擎都认；虚拟引擎（vue3 engine:'virtual'）无筛选 UI。
    // 必须在这里声明：生成器的列白名单 `columnContractKeys` 正是从本 schema 推导，
    // 漏声明 = 配置被 `sanitizeExplicitColumns` 剥掉且零告警（与 expandConfig 同一条坑）。
    // D2 起与字段面共用同一份定义（见 ColumnFiltersSchema）。
    filters: ColumnFiltersSchema,
    filterMultiple: FilterMultipleSchema,
    filterMode: FilterModeSchema,
    autoFilters: AutoFiltersSchema,
    permissionValue: z.string().optional().describe(COLUMN_PERMISSION_VALUE_DESCRIBE),
    dataOptions: z
      .array(
        z.object({
          label: z.string().describe('Cell text shown when this option matches.'),
          value: z
            .union([z.string(), z.number(), z.boolean()])
            .describe('Stored row value this option matches (number/string compare loosely: 1 matches "1").'),
          tagType: z
            .enum(['primary', 'success', 'warning', 'danger', 'info'])
            .optional()
            .describe(
              "Render the matched label as a tag in this semantic colour (ElTag / el-tag / a-tag; primary = default/blue). Omit for plain text."
            ),
        })
      )
      .optional()
      .describe(
        'Declarative code→label mapping for the CELL (all three renderers, all engines; pure JSON — safe in schema mode). Unmatched values fall back to the raw value, null/empty to `emptyPlaceholder`. Explicit `render`/`scopedSlots`/`formatter` win. Derived columns get this automatically from `fields[].dataOptions`, so declare it on the COLUMN only when you want a display mapping that differs from (or is absent in) the field config, e.g. `{prop:"status", dataOptions:[{label:"已完成",value:2,tagType:"success"}]}`.'
      ),
    groups: z.array(ColumnSchema).optional().describe(
      COLUMN_GROUPS_DESCRIBE),
    btns: z.array(z.record(z.string(), z.unknown())).optional().describe('In-cell action buttons (operation column)'),
    editRender: z
      .object({
        name: z.string().optional().describe("Inline-edit renderer name, e.g. '$input' | '$select' | '$textarea' | '$date' (vxe engine only)."),
        type: z.enum(['default', 'visible']).optional().describe("'default' = enter edit on trigger; 'visible' = editor always shown."),
        options: z
          .array(z.object({ label: z.string(), value: z.union([z.string(), z.number(), z.boolean()]) }))
          .optional()
          .describe("Option list for a '$select' editor (label/value pairs)."),
        props: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            EDIT_RENDER_PROPS_DESCRIBE),
        autofocus: z.union([z.string(), z.boolean()]).optional(),
        defaultValue: z.unknown().optional(),
      })
      .optional()
      .describe("Column-level inline editor (AI-09 子项④). vxe engine only — requires tableOptions.editConfig AND tableOptions.engine:'vxe'. Function-valued fields (events) and custom-registered renderers are out of scope (Tier-3)."),
    // 列级 `expandConfig`（AI-09 子项② 的列内形态）。与顶层同形状、同语义，钉在
    // `type:'expand'` 列上 —— 用于「展开器不在首列」或「columns 是唯一真相」的配置。
    //
    // 为什么必须声明：Zod 默认 strip 未知键，而**生成器的列契约白名单正是从本
    // schema 的 ColumnSchema 推导**（structured-generator.ts 的 `columnContractKeys`）。
    // 漏声明 = 只在展开列上写 expandConfig 的配置在 schema 模式被 `sanitizeExplicitColumns`
    // 剥掉、展开器内容恒空，且零告警（SFC 模式的 pushSfcColumn 本来就会发它）。
    // 两层同时给出时顶层胜（生成器的 applyExpandConfig / SFC 分支都这样合并）。
    expandConfig: z
      .object({
        title: z.string().optional().describe(EXPAND_TITLE_DESCRIBE),
        fields: z
          .array(
            z.object({
              prop: z.string().min(1).describe('Row field to display (value = `row[prop]`).'),
              label: z.string().optional().describe('Label text for this field.'),
              labelKey: z.string().optional().describe('i18n label key (used with a global t() function; takes precedence over `label`).'),
            })
          )
          .min(1)
          .describe('Read-only fields rendered inside the expanded row, one per line as `label: value`.'),
      })
      .optional()
      .describe(
        "Row-expand content declared ON the `type:'expand'` column (AI-09 子项②). Same shape/semantics as the top-level `expandConfig`; use it when the expander is not the leading column or when `columns` is the source of truth. If BOTH are set, the top-level one wins on the expand column. Distinct from `tableOptions.expandConfig` (the vxe `{accordion}` switch)."
      ),
  })
)

const ToolbarBtnSchema = z
  .object({
    name: z.string().min(1),
    key: z.string().optional(),
    type: z.string().optional(),
    icon: z.string().optional(),
    direction: z
      .enum(['left', 'right'])
      .optional()
      .describe("Form-button direction (legacy form-side positioning field; wins over 'position')"),
    position: z.enum(['left', 'right']).optional().describe(BTN_POSITION_DESCRIBE),
    code: z
      .union([z.literal(1), z.literal(2)])
      .optional()
      .describe(BTN_CODE_DESCRIBE),
    dialogKey: z.string().optional(),
    actionType: z.string().optional(),
    confirm: z.union([z.string(), z.boolean()]).optional(),
    permissionValue: z.string().optional(),
    triggerEvent: z.boolean().optional(),
  })
  // 与 TableBtnSchema 同形，但**兜底方向相反**：表单工具栏按钮的文档化默认是**右侧**
  // （core 的 splitButtonsByDirection「默认（不配 direction）视为右侧」），表格按钮才是左侧。
  // 抄 TableBtnSchema 的 `b.code ?? 1` 会把每个没写 position 的表单按钮从右侧翻到左侧。
  //
  // 背景与 TableBtnSchema 相同：Zod 默认 strip 未知键，`code` 未声明时宿主 LLM 写
  // `code:1`（左侧）会被静默丢弃、按钮落到默认的右侧，解析成功且无告警。
  //
  // `direction` 同理但此前被漏掉：core 的 resolveButtonSide 早就把表单链定为
  // `direction → position → code → right`（见 field-resolver.ts 的注释），而本 schema
  // 只声明 position/code —— 写 `direction:'left'` 会被静默 strip 掉、按钮落到右侧。
  // 这里把优先级对齐 core：direction 优先，再 position，最后 code。
  //
  // 必须是**短路优先**而不是「左侧 OR / 右侧 OR」：后者在两者冲突时会把
  // `{direction:'right', position:'left'}` 判成左侧（code:1），而 core 的
  // resolveButtonSide 取的是 `direction ?? position` = 右侧 —— 归一化出的 code
  // 与运行时实际落位相反。用 ?? 串联，字段优先级与 core 逐字对齐。
  .transform((b) => {
    const side = b.direction ?? b.position
    if (side) return { ...b, code: (side === 'left' ? 1 : 2) as 1 | 2 }
    return { ...b, code: (b.code ?? 2) as 1 | 2 }
  })

/**
 * AN-07：表格按钮的规范键归一 —— `label→name`、`action→actionType`，
 * 并保持 `position → code` 的既有归一（表格按钮默认左侧）。
 *
 * 单源实现：Zod 的 `.transform()` 与生成器入口（`generateFromConfig`）都调它。
 * 为什么生成器要单独调一次？`transform` 只作用于 `.parse()` 的**返回值**，而
 * `generateFromConfig` 刻意不消费 parse 结果（见 `assertValidConfig` 头注：schema 带大量
 * `.default()`，改用解析值会顺带改写既有语义）。只把别名加进 Zod 而不在生成器入口归一，
 * 结果就是「校验通过、产物里按钮仍没有名字」—— 正是本项要消灭的那种静默。
 */
export function normalizeTableBtn<T extends Record<string, any>>(b: T) {
  const rest = { ...b }
  delete rest.label
  delete rest.action
  const actionType = b.actionType ?? b.action
  return {
    ...rest,
    name: (b.name ?? b.label) as string,
    code: (b.position === 'right' ? 2 : b.position === 'left' ? 1 : (b.code ?? 1)) as 1 | 2,
    ...(actionType !== undefined ? { actionType } : {}),
  }
}

const TableBtnSchema = z
  .object({
    // AN-07：`name` 不是必填本身，而是「name ?? label」归一化后的结果 —— 见下方
    // superRefine（两个都没有才算错）。前门此前把示例写成 `{ label, action }`，
    // 而 schema 只认 `{ name, actionType }`：Zod 默认 strip 未知键，照抄示例会得到
    // 「成功解析、按钮却没有名字/动作」的空壳（实测 tableBtns 维度 2/10）。
    name: z.string().min(1).optional(),
    /** @deprecated `name` 的别名（宿主 LLM / 旧示例常写 label）。归一化后不保留。 */
    label: z.string().optional().describe('Alias of `name` (legacy example shape: label/action)'),
    key: z.string().optional(),
    type: z.string().optional(),
    icon: z.string().optional(),
    position: z.enum(['left', 'right']).optional().describe(BTN_POSITION_DESCRIBE),
    code: z.union([z.literal(1), z.literal(2)]).optional().describe(BTN_CODE_DESCRIBE),
    dialogKey: z.string().optional(),
    actionType: z.string().optional(),
    /** @deprecated `actionType` 的别名（旧示例写法）。归一化后不保留。 */
    action: z.string().optional().describe('Alias of `actionType` (legacy example shape: label/action)'),
    confirm: z.union([z.string(), z.boolean()]).optional(),
    permissionValue: z.string().optional(),
  })
  .superRefine((b, ctx) => {
    // 归一化后仍没有名字 = 按钮点不出来的空壳；在解析期报错，而不是让下游渲染一个空按钮。
    if (!b.name && !b.label) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'tableBtns[] 缺少 name（别名 label 也未给）—— 按钮必须有显示名',
      })
    }
  })
  // position 与 code 的关系在合并层收敛，避免两处语义分叉。
  //
  // 背景（已实测）：Zod 默认 strip 未知键，因此只声明 code 时，宿主 LLM 若按
  // `esplus://crud-page-schema` 示例写 `position: 'right'`，会被**静默改写成 code:1（左侧）**——
  // 解析报成功、无任何告警，按钮跑到错误的一侧。而渲染器契约（三端 BtnConfig）恰恰把
  // position 标为推荐、把 code 标为 deprecated，core 的 getButtonPosition 也优先读 position。
  //
  // 归一化策略：position 为准，若只给 position 则同步生成一致的 code。
  // 这样既不再丢 position，又保证下游（渲染器 / golden 评分器 / 生成物 JSON）读 code 永远正确。
  //
  // AN-07：同时把别名收敛到规范键 —— `label→name`、`action→actionType`，并**删掉别名键**
  // （否则下游会同时看到 name 与 label，两处可能不一致）。superRefine 已保证此时 name 非空。
  .transform((b) => normalizeTableBtn(b))

const RowBtnSchema = z
  .object({
    name: z.string().min(1),
    key: z.string().optional(),
    type: z.string().optional(),
    icon: z.string().optional(),
    dialogKey: z.string().optional(),
    confirm: z.union([z.string(), z.boolean()]).optional(),
    permissionValue: z.string().optional(),
    /** 静态隐藏（配置 JSON 仅布尔；按行动态隐藏用 visibleWhen 或手写 CrudPageSchema/SFC 的函数 hidden）。 */
    hidden: z.boolean().optional(),
    /**
     * P1-2d：JSONLogic 条件显隐（真值 = 可见；模型 { ...row, row }；与 isHidden 同一套算子）。
     * 这里用宽松 record + superRefine 校验（避免递归 HiddenExprNodeSchema 在工具 JSON Schema 里重复膨胀
     * 撑爆工具面预算）；非法表达式在入口即报错，运行时坏表达式 fail-closed 隐藏。
     */
    visibleWhen: z.record(z.string(), z.unknown()).optional().describe('JSONLogic row-button visibility (truthy = visible; model { ...row, row }; single expression only)'),
  })
  .superRefine((b, ctx) => {
    if (b.visibleWhen === undefined) return
    if (!isExprNode(b.visibleWhen)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'visibleWhen 必须是单个 JSONLogic 表达式对象（如 {"==":[{"var":"status"},"pending"]}）；数组/旧 {field,op,value} 不接线',
      })
      return
    }
    try {
      validateExpr(b.visibleWhen)
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `visibleWhen 非法（JSONLogic 子集，与 isHidden 同一套算子）：${err instanceof Error ? err.message : String(err)}`,
      })
    }
  })

const OperationColumnSchema = z.union([
  z.literal(false),
  z.object({
    label: z.string().optional(),
    width: z.union([z.number(), z.string()]).optional(),
    fixed: z.union([z.boolean(), z.literal('left'), z.literal('right')]).optional(),
    btns: z.array(RowBtnSchema).min(1),
  })
])

/**
 * 弹窗底部按钮的**声明式子集**（AI-27）。
 *
 * 运行时 `DialogBtnConfig extends BtnConfig`，但 `click` 由 `EsCrudPage` 的
 * `resolveDialogBtns` **按 `action` 自动装配**（`confirm` → 校验后提交，`cancel` → 关闭），
 * 所以 AI 面只收 `{ name, type, action, permissionValue }` —— 这四键足以表达
 * 「加一个自定义按钮 / 改确定按钮样式 / 按权限码隐藏」，全部是纯 JSON，
 * 且**逐个都有运行时消费者**。函数值（`click`）与位置类键（`position`/`code`/`direction`）
 * 是表格/表单工具栏的概念，在弹窗底部无意义，故不收。
 */
const DialogBtnSchema = z.object({
  name: z.string().min(1).describe('Button label text.'),
  type: z.string().optional().describe("Button type, e.g. 'primary' | 'danger' | 'default'."),
  action: z
    .enum(['confirm', 'cancel', 'custom'])
    .optional()
    .describe("Button behaviour. 'confirm' = validate the dialog form then run the dialog's submit path; 'cancel' = close and emit dialog-cancel; 'custom' (or omitted) = plain button whose click must be wired by the host wrapper."),
  permissionValue: z.string().optional().describe('Permission code; the button is filtered out unless the globally configured permission function grants it.'),
})

const DialogConfigSchema = z.object({
  title: z.string().optional(),
  width: z.union([z.string(), z.number()]).optional(),
  formItems: z.array(FieldConfigSchema).optional(),
  formLayout: z.object({
    labelWidth: z.union([z.string(), z.number()]).optional(),
    minFoldRows: z.number().int().optional().describe(SPAN_DESCRIBE_FORM_LAYOUT),
    layout: FormGroupLayoutSchema.optional().describe(
      "Group containers for this dialog's form (P1-3). Fields reference groups via their `group` key. Omit for a flat grid form."
    ),
  }).optional(),
  hasCustomRender: z
    .boolean()
    .optional()
    .describe('Declares that the dialog body is hand-implemented in the wrapper SFC (there is no JSON transport for a render function). Setting it relaxes the "a mutating dialog needs formItems" check and makes the generator emit a TODO(es-plus) marker; it is NOT forwarded to the dialog component.'),
  isDraggable: z.boolean().optional().describe(IS_DRAGGABLE_DESCRIBE),
  maxHeight: z.union([z.string(), z.number()]).optional().describe(DIALOG_MAX_HEIGHT_DESCRIBE),
  fullscreen: z.boolean().optional().describe(DIALOG_FULLSCREEN_DESCRIBE),
  isHiddenFooter: z.boolean().optional().describe(IS_HIDDEN_FOOTER_DESCRIBE),
  // ── 弹窗底座数据键（AI-27）────────────────────────────────────────────────
  // 这 6 个 + appendTo + cacheKey 是 core `DialogOptions` 的**具名键**，三端 es-dialog
  // 都真消费（vue3 经 attrs 透传给 el-dialog、vue2 声明为 props 或经 passThroughAttrs、
  // antdv 声明为 props）。此前 AI 契约零声明 → 宿主 LLM 在 `.dialogs[k]` 里写它们会被
  // Zod 静默剥掉，而运行时又**确实**有消费者（同 cachePageSelection / isHidden 一族）。
  showClose: z.boolean().optional().describe(SHOW_CLOSE_DESCRIBE),
  destroyOnClose: z.boolean().optional().describe(DESTROY_ON_CLOSE_DESCRIBE),
  modal: z.boolean().optional().describe(MODAL_DESCRIBE),
  closeOnClickModal: z.boolean().optional().describe(CLOSE_ON_CLICK_MODAL_DESCRIBE),
  closeOnPressEscape: z.boolean().optional().describe(CLOSE_ON_PRESS_ESCAPE_DESCRIBE),
  hiddenFullBtn: z.boolean().optional().describe(HIDDEN_FULL_BTN_DESCRIBE),
  appendTo: z
    .string()
    .optional()
    .describe(APPEND_TO_DESCRIBE),
  cacheKey: z
    .string()
    .optional()
    .describe(CACHE_KEY_DESCRIBE),
  configBtn: z
    .array(DialogBtnSchema)
    .min(1)
    .optional()
    .describe(
      "Declarative footer buttons. When omitted a cancel+confirm pair is generated automatically by <es-crud-page>. 'confirm' / 'cancel' get their click handler attached by the runtime from `action`; 'custom' (or an omitted action) gets NO handler — in mode:'schema' the generated wrapper is template-only, so a custom button stays dead (use mode:'sfc' to wire it, or drop it).",
    ),
})

/**
 * 片段 `generate_dialog` 的 `options` 形状（AI-28 / W2）—— `DialogConfigSchema` 的
 * **声明式底座子集**：只保留三端 es-dialog 真消费、且由 `DIALOG_OPTION_ORDER` 逐个
 * 发射的数据键（`width` 由生成器单发，故不在顺序表里）。
 *
 * 为什么在这里 pick、而不是让 mcp 再写一份：`generate_dialog` 与声明式
 * `dialogs[k]` 用的是同一批运行时键。此前 mcp 侧手写镜像（13 行 describe + 键表），
 * 与本文件的差异只能靠 `check-fragment-contract` 逐键对账；pick 之后不再有第二份键表。
 */
export const DialogBlockOptionsSchema = DialogConfigSchema.pick({
  width: true,
  maxHeight: true,
  isDraggable: true,
  fullscreen: true,
  isHiddenFooter: true,
  showClose: true,
  destroyOnClose: true,
  modal: true,
  closeOnClickModal: true,
  closeOnPressEscape: true,
  hiddenFullBtn: true,
  appendTo: true,
  cacheKey: true,
})

/**
 * 单面字段（surfaces 的 query/table/form 元素）—— `FieldConfigSchema` 去掉三面成员标志。
 *
 * 成员关系由 `composeCrudConfig` 按「字段落在哪个面」推导，调用方不该也**不能**传；
 * 同时这是片段工具（`generate_form` / `generate_table` / `generate_dialog`）与旧前门
 * `generate_crud` 的字段形状来源。此前它是 mcp 侧 120 行的手写 Zod 镜像，与
 * `compose-crud-config.ts` 的 `SurfaceField` 接口靠正则对账（W2 退役）。
 */
export const SurfaceFieldSchema = FieldConfigSchema.omit({
  inQuery: true,
  inTable: true,
  inForm: true,
  $id: true,
})

/**
 * P1-2b：声明式动作请求（与 `@es-plus/core` 的 `RequestSpec` 同形；`CrudPageIR.data.write` 与
 * `actionsDetail` 共用）。`url` 可带 `:param`（由行/表单字段填充）；`body` 缺省 = 不发送请求体。
 */
const RequestSpecSchema = z
  .object({
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
    url: z.string().min(1).describe('URL; :params from row/form'),
    body: z
      .union([z.literal('form'), z.literal('row'), z.record(z.string(), z.string())])
      .optional()
      .describe("'form'|'row'|{field:'row.x'|'form.x'}; omit = no body"),
    onSuccess: z
      .enum(['refresh', 'reload', 'patch-row', 'none'])
      .optional()
      .describe("'refresh'(default)|'reload'|'patch-row'|'none'"),
  })
  .superRefine((spec, ctx) => {
    if (spec.body && typeof spec.body === 'object') {
      for (const [field, expr] of Object.entries(spec.body)) {
        if (!/^(row|form)\.[A-Za-z_$][\w$]*$/.test(expr)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['body', field],
            message: `body.${field} 必须是 "row.<字段>" 或 "form.<字段>"（单层路径），实际 ${JSON.stringify(expr)}`,
          })
        }
      }
    }
  })

/**
 * P1-2b：按动作 key 声明写请求与（预留）条件/确认/权限。
 *
 * `actionsDetail` 与 `CrudPageIR.data.write` 同源：**同一份 request** 既可用于 IR（`data.write[key]`），
 * 也可用于生成器（schema wrapper / SFC 的显式请求表）。本批（P1-2b）`request` 生效；`visibleWhen` /
 * `confirm` / `permissionValue` 自 P1-2d 起接线到按钮面（显式按钮优先、SFC 派生按钮直接消费；schema/IR 派生按钮需显式声明）；
 * `visibleWhen` 仍待行按钮条件显隐运行支持（显式告警、不静默）。
 */
const ActionDetailSchema = z.object({
  request: RequestSpecSchema.optional(),
  visibleWhen: HiddenConditionListSchema.optional().describe('Row-button JSONLogic visibility (truthy = visible; model { ...row, row }; single expression only — arrays/legacy conditions warn & are ignored). Explicit operationColumn.btns or SFC view/edit/delete derived buttons; button value wins.'),
  confirm: z.union([z.string(), z.boolean()]).optional().describe('Button confirm text/boolean: applied to explicit toolbar/table/row buttons matching this key, and to SFC derived buttons (add/view/edit/delete/export/import); explicit button value wins.'),
  permissionValue: z.string().optional().describe('Button permission code: applied to explicit toolbar/table/row buttons matching this key, and to SFC derived buttons; explicit button value wins.'),
})

export const StructuredCrudConfigSchema = z.object({
  name: z.string().min(1).refine(
    (v) => !/[\\/]/.test(v) && v !== '.' && v !== '..' && !/^[A-Za-z]:/.test(v),
    { message: 'name 会被用作文件/目录名，不得包含路径分隔符、"." 或 ".."' }
  ).describe('Page/component name in PascalCase, e.g. "UserManage"'),
  apiUrl: z.string().min(1).describe('API base URL, e.g. "/api/users"'),
  fields: z.array(FieldConfigSchema).min(1).describe('Field definitions'),
  actions: z.array(z.enum(crudActionEnum)).min(1).describe('Enabled CRUD actions. `import` renders only a BUTTON that emits an import event — es-plus never parses files (encoding, size, backend validation are host concerns); wire your own upload handler.'),
  tableOptions: z.object({
    border: z.boolean().default(true),
    stripe: z.boolean().default(true),
    rowkey: z.string().default('id'),
    heightType: z
      .enum(['height', 'auto', 'maxHeight'])
      .optional()
      .describe(
        "How the container height is applied: 'height' = fixed height (value from `height`, or `tabHeight` if set); 'maxHeight' = capped at `tabHeight` (a `height` value is IGNORED); 'auto' = no container height constraint. Default 'auto'."
      ),
    tabHeight: z
      .union([z.number(), z.string()])
      .optional()
      .describe(
        "Table height consumed for EVERY heightType: under 'height' it overrides `height`; under 'maxHeight' it is the cap. number → px, string → raw CSS value (e.g. '60vh'). Prefer it over `height` whenever a concrete height is needed — it is the only height key that applies when heightType is 'maxHeight'."
      ),
    height: z
      .union([z.number(), z.string()])
      .optional()
      .describe(
        "Container height used ONLY when heightType is 'height' (ignored for 'auto' / 'maxHeight' — use tabHeight there). Takes precedence over nothing: an explicit tabHeight always wins."
      ),
    multiSelect: z.boolean().optional(),
    highlightCurrentRow: z.boolean().default(true),
    headerCellStyle: z.record(z.string(), z.string()).optional(),
    virtual: z
      .boolean()
      .optional()
      .describe(
        'Enable virtual scrolling for large datasets. vue3 renders the el-table-v2 engine. antdv and vue2 have NO virtual scrolling: a-table never implemented it and Element UI has no el-table-v2 — both targets warn and render a plain table. For large data on antdv/vue2 use `engine: \'vxe\'` instead.'
      ),
    engine: z
      .enum(['default', 'virtual', 'vxe'])
      .optional()
      .describe(
        "Table rendering engine, an alternative to `virtual: true`. 'default' = el-table / a-table / el-table. 'virtual' = vue3 el-table-v2 only; antdv and vue2 have no virtual engine and degrade to a plain table with a warning. 'vxe' = vxe-table, available on ALL THREE targets — vue3 and antdv through their own vxe adapters, and vue2 through @es-plus/vue2's vxe engine. Use 'vxe' for large data on antdv/vue2, where 'virtual' is not available."
      ),
    rowHeight: z
      .number()
      .optional()
      .describe('Row height in px for virtual mode (vue3 / el-table-v2 only; default 50)'),
    estimatedRowHeight: z
      .number()
      .optional()
      .describe('Estimated row height for dynamic-height virtual scrolling (vue3 / el-table-v2 only)'),
    overscanCount: z
      .number()
      .int()
      .optional()
      .describe('Buffer rows outside the visible area (vue3 / el-table-v2 only; default 2)'),
    rowClassName: z.string().optional().describe('Custom row CSS class name'),
    // ── AI-22：闭合 strip-hazard。以下键在 core `TableOptions` / JSON 单源
    //    `table-options.schema.json` 已有、三端运行时也已消费，唯独两处 AI Zod 零声明
    //    —— 此前经 AI 入口传入会被**静默剥掉**（解析成功、零告警）。此块补齐并纳入
    //    `check-schema-contract.mjs` 的 STRUCTURED_TABLE_CONTRACT 守卫。
    size: z
      .enum(['large', 'default', 'small'])
      .optional()
      .describe("Table density. Default 'small' at runtime; el-table and a-table both accept these."),
    showHeader: z.boolean().optional().describe('Show the table header (default true). Set false to hide it.'),
    emptyText: z.string().optional().describe("Text shown when there are no rows (default '暂无数据')."),
    snIndex: z.boolean().optional().describe('Render a leading row-index (serial number) column.'),
    leftText: z.string().optional().describe('Text shown on the left side of the table toolbar.'),
    cachePageSelection: z
      .boolean()
      .optional()
      .describe(
        'Persist the checkbox selection across page changes (needs a stable rowkey). Default true at runtime; set false to reset selection on page change.'
      ),
    refetchKeepPage: z
      .boolean()
      .optional()
      .describe('Keep the current page when re-fetching (default false). Query/reset still return to page 1.'),
    localPagination: z
      .boolean()
      .optional()
      .describe('Paginate already-fetched data client-side instead of requesting each page from the API.'),
    // 服务端排序契约（AI 契约，三端唯一求值点在 core 的 table-sort）。写成 union 而不是
    // 嵌套 `.object().optional()`：本块捕获区非贪婪地停在首个 `}).optional()`（defaultSort），
    // union 内的对象闭合后紧跟 `])`，不会提前截断契约键区。
    sortParam: z
      .union([
        z.boolean(),
        z.object({ field: z.string().optional(), order: z.string().optional() }),
      ])
      .optional()
      .describe(
        "Server-side sorting: when set, the table stops sorting the current page locally and every list request carries { sortField, sortOrder } (order = 'asc' | 'desc'); a header click refetches the SAME page. { field, order } renames the two request keys. Also seeds from defaultSort, so the first request is already sorted. Omit to keep client-side sorting of the current page."
      ),
    // 注意：`defaultSort` 是本块唯一带嵌套 `.object({}).optional()` 的键，必须放**末尾** ——
    // check-schema-contract 的 tableOptions 块捕获非贪婪地停在首个 `}).optional()`，否则它
    // 之后的契约键会落在捕获区外、漏检。
    defaultSort: z
      .object({ prop: z.string(), order: z.enum(['ascending', 'descending']) })
      .optional()
      .describe('Default sort applied on first render.'),
    editConfig: z
      .object({
        trigger: z.enum(['click', 'dblclick', 'manual']).optional().describe(TABLE_EDIT_CONFIG_DESCRIBE),
        mode: z.enum(['cell', 'row']).optional().describe("'cell' = single cell; 'row' = whole row."),
        showStatus: z.boolean().optional(),
        showUpdateStatus: z.boolean().optional(),
        showInsertStatus: z.boolean().optional(),
        autoClear: z.boolean().optional(),
        enabled: z.boolean().optional(),
      })
      .optional()
      .describe(
        "Enable vxe inline editing (AI-09 子项④). vxe engine only — MUST be paired with tableOptions.engine:'vxe'. A cell is only editable when its column also declares `editRender`. An edit writes STRAIGHT into the row object of `:data-source` (the table holds the same row references, so the host also gets `update:dataSource`); `keepSource` is auto-enabled only to keep a snapshot for `revertData()`, it is NOT a private copy. To learn WHICH cell changed and what the previous value was, listen to the `cell-edit` event — `{ row, prop, value, oldValue }`, emitted on blur / row switch in cell mode (one per changed cell in row mode), never for an unchanged cell."
      ),
    configTableOut: z
      .object({
        total: z.string().optional(),
        tableData: z.string().optional(),
        pageSize: z.string().optional(),
        current: z.string().optional(),
      })
      .optional()
      .describe(
        'Map the LIST API response onto table semantics when the backend does not use the default flat shape. Default mapping is { total: "records", tableData: "rows", pageSize: "pageSize", current: "pageNo" }. Each value is the FLAT response key (no deep paths — the component only reads top-level keys). e.g. a backend returning { list: [...], count: N } → { tableData: "list", total: "count" }. Only the keys you set are remapped; omit a key to keep its default.'
      ),
    // ── AN-08：补 schema 缺失键，避免误杀 ────────────────────────────────
    // `tableOptions.treeConfig` / `tableOptions.expandConfig` 是 core `TableOptions`
    // 的具名键、vxe 引擎真消费，且官方示例
    // （es-plus-docs/src/components/examples/vxe-table/TreeData.vue）就写着
    // `treeConfig: { rowField, parentField, transform }`。此前 AI Zod 零声明：
    // 经结构化配置传入会被**静默剥掉**，页面不是树表、且零告警。
    //
    // 只收 **JSON 可承载** 的子集：`loadMethod` / `toggleMethod` 是函数（Tier-3 扩展点），
    // 不进 AI 契约。与顶层 `treeConfig`（跨端窄子集）是**不同层**：两者都写时由生成器
    // 合并到运行时唯一家 `tableOptions.treeConfig`，顶层覆盖同名字键（见 structured-generator）。
    //
    // 位置：放在 `configTableOut` 之后。`check-schema-contract` 的 tableOptions 块捕获
    // 非贪婪地停在首个 `}).optional()`（即 `defaultSort`），此后的键不在其捕获区，
    // 因此这两个嵌套对象**不能**插在 `defaultSort` 之前，否则会让契约键整段失检。
    treeConfig: z
      .object({
        transform: z
          .boolean()
          .optional()
          .describe('Build the tree client-side from FLAT rows (needs rowField + parentField). vxe only.'),
        rowField: z.string().optional().describe("Row id field for transform mode (default 'id')."),
        parentField: z.string().optional().describe("Parent id field for transform mode (default 'parentId')."),
        childrenField: z.string().optional().describe(TREE_CHILDREN_FIELD_DESCRIBE),
        children: z.string().optional().describe("@deprecated vxe v4 alias of childrenField; normalized at runtime."),
        mapChildren: z
          .string()
          .optional()
          .describe("Field that caches original children in transform mode (default '_X_ROW_CHILD')."),
        expandAll: z.boolean().optional().describe('Start with every node expanded.'),
        lazy: z
          .boolean()
          .optional()
          .describe('Lazy-load children (vxe only; the loader function itself is a Tier-3 extension point and cannot travel in JSON).'),
      })
      .optional()
      .describe(
        "vxe-only rich tree config (the SAME-NAME top-level `treeConfig` is the cross-renderer narrow subset; when both are set the generator merges them into tableOptions.treeConfig with the top-level key winning). Use `treeConfig.transform:true + rowField + parentField` to build a tree from FLAT rows; use the top-level `treeConfig` for nested `children` arrays on el-table / a-table."
      ),
    expandConfig: z
      .object({
        expandAll: z.boolean().optional().describe('Expand every row by default.'),
        accordion: z.boolean().optional().describe('Accordion mode: at most one row expanded at a time.'),
        lazy: z
          .boolean()
          .optional()
          .describe('Lazy-load expand content (vxe only; the loader function itself is a Tier-3 extension point).'),
      })
      .optional()
      .describe(
        "vxe-only row-expand switch (paired with `expand: true` / an expand column). Distinct from the top-level `expandConfig` (declarative read-only field list honored by all three renderers)."
      ),
    // ── vxe 一等公民（JSON 安全子集，AI-31）─────────────────────────────
    // 这六个键在 core `TableOptions` / vxe-engine `build-grid-config.ts` 已有并真消费，
    // 但两处 AI Zod 长期零声明 —— 经 AI 入口传入被静默 strip。只收 JSON 可承载形态：
    // `footerMethod` / `proxyConfig.ajax` / `exportConfig.download` 等函数仍走 vxeConfig 逃生舱。
    // 运行时只在 engine:'vxe' 生效；默认 / 虚拟引擎忽略。
    showFooter: z
      .boolean()
      .optional()
      .describe("Show the vxe footer row. Advanced: only consumed with engine:'vxe'."),
    footerData: z
      .array(z.array(z.unknown()))
      .optional()
      .describe(
        "Static footer rows, a 2-D array ([row][column]). Advanced: only with engine:'vxe'. The function form `footerMethod` cannot travel in JSON — use `vxeConfig` at runtime."
      ),
    exportConfig: z
      .union([z.boolean(), z.record(z.string(), z.unknown())])
      .optional()
      .describe(
        "vxe export config: `true` for defaults, or an object with filename / type ('xlsx'|'csv'|'html'|'xml'|'txt') / useStyle / isColgroup. Advanced: only with engine:'vxe'. Non-CSV formats need the vxe export plugin; the `download` callback is a function and is out of the JSON contract."
      ),
    toolbarConfig: z
      .union([z.boolean(), z.record(z.string(), z.unknown())])
      .optional()
      .describe(
        "vxe toolbar config (`true` for defaults, or { buttons: [...] } etc.). Advanced: only with engine:'vxe'."
      ),
    columnConfig: z
      .record(z.string(), z.unknown())
      .optional()
      .describe(
        "vxe column config, e.g. { resizable: true, drag: true, showOverflow: 'tooltip' }. Advanced: only with engine:'vxe'."
      ),
    keepSource: z
      .boolean()
      .optional()
      .describe(
        "Keep a pre-edit snapshot of each row so revertData() / getUpdateRecords() / getInsertRecords() work. Auto-enabled when editConfig is set. Advanced: vxe inline editing only."
      ),
    // ── vxe 一等公民 · 配置型（JSON 安全子集，AI-31 Batch 2B）────────────
    // 与上一组同因：core `TableOptions` 已声明、`build-grid-config.ts` 直传 vxe-grid，
    // 但此前 AI Zod 零声明 → 经 AI 入口被静默 strip。只收 JSON 可承载的形态：
    // `seqConfig.seqMethod` 是函数，不进契约（Tier-3 逃生舱）。
    keyboardConfig: z
      .object({
        isArrow: z.boolean().optional().describe('Arrow keys move the cell focus.'),
        isTab: z.boolean().optional().describe('Tab moves to the next cell.'),
        isEnter: z.boolean().optional().describe('Enter confirms and moves down.'),
        isEdit: z.boolean().optional().describe('Any printable character enters edit mode.'),
        isDel: z.boolean().optional().describe('Delete / Backspace clears the cell.'),
        enterToTab: z.boolean().optional().describe('Enter behaves like Tab.'),
      })
      .optional()
      .describe(
        "vxe keyboard navigation. Advanced: only consumed with engine:'vxe', typically together with editConfig."
      ),
    mouseConfig: z
      .object({
        selected: z.boolean().optional().describe('Click a cell to highlight/select it (arrow keys then move it).'),
      })
      .optional()
      .describe(
        "vxe cell-selection mode (`{ selected: true }` enables click-to-select). Advanced: only with engine:'vxe'."
      ),
    validConfig: z
      .object({
        autoPos: z.boolean().optional().describe('Scroll the first invalid cell into view.'),
        message: z
          .enum(['default', 'tooltip', 'modal', 'none'])
          .optional()
          .describe("How validation feedback is shown (default 'default')."),
        msgMode: z
          .enum(['single', 'full'])
          .optional()
          .describe("Show one message or the full message list (default 'single')."),
      })
      .optional()
      .describe(
        "vxe cell validation feedback (pair with `rules` on the column's editRender). Advanced: only with engine:'vxe'."
      ),
    seqConfig: z
      .object({
        startIndex: z.number().int().optional().describe('First serial number (default 1).'),
      })
      .optional()
      .describe(
        "vxe sequence-column config (needs `snIndex: true` or a type:'index' column). Only `startIndex` is JSON-safe — `seqMethod` is a function and stays in the runtime escape hatch. Advanced: only with engine:'vxe'."
      ),
    printConfig: z
      .union([z.boolean(), z.record(z.string(), z.unknown())])
      .optional()
      .describe(
        "vxe print config: `true` for defaults, or e.g. { columns: [{ field: 'name' }] }. Advanced: only with engine:'vxe'."
      ),
  }).optional(),
  pagination: z.object({
    pageSize: z.number().int().default(10).describe('Rows per page on first render (default 10).'),
    pageSizes: z.array(z.number().int()).optional().describe('Selectable page-size options shown in the pager, e.g. [10, 20, 50].'),
  }).optional(),
  mode: z.enum(['schema', 'sfc']).default('schema').describe('Output mode'),
  target: z.enum(['vue3', 'vue2', 'antdv']).default('vue3').describe('Target framework: "vue3" (@es-plus/vue3 + Element Plus, default), "vue2" (@es-plus/vue2 + Element UI), or "antdv" (@es-plus/adapter-antdv + Ant Design Vue)'),
  typescript: z.boolean().default(true).describe('Generate TypeScript'),
  permissions: z.record(z.string(), z.string()).optional().describe('Permission codes for action buttons'),
  i18n: z.boolean().default(false).describe('Use labelKey for i18n'),
  formLayout: z.object({
    labelWidth: z.union([z.string(), z.number()]).optional(),
    minFoldRows: z.number().int().optional().describe('Query form collapses when rows exceed this number'),
    layout: FormGroupLayoutSchema.optional().describe(
      "Group containers for the QUERY form (P1-3). Fields reference groups via their `group` key. Omit for a flat query grid."
    ),
  }).optional().describe('Query form layout config'),
  toolbarBtns: z.array(ToolbarBtnSchema).optional().describe(TOOLBAR_BTNS_DESCRIBE),
  tableBtns: z.array(TableBtnSchema).optional().describe(TABLE_BTNS_DESCRIBE),
  operationColumn: OperationColumnSchema.optional().describe(OPERATION_COLUMN_DESCRIBE),
  dialogs: z.record(z.string(), DialogConfigSchema).optional().describe(
    'Per-dialog configs keyed by dialog ID (add/edit/view/…). Declaring `dialogs` gives a dialog its own base keys (appearance/close behaviour, `configBtn`, `formItems`) and does NOT suppress button derivation — the toolbar and row-action buttons are still derived from `actions` unless `toolbarBtns`/`operationColumn` are declared explicitly (those two, never `dialogs`, hand the button surface over).'
  ),
  actionsDetail: z
    .record(z.string(), ActionDetailSchema)
    .optional()
    .describe(
      'Per-action write requests keyed by action/dialog/button key (add/edit/delete/approve/…): RequestSpec { method, url, body?, onSuccess? }, same shape as CrudPageIR.data.write. Missing keys fall back to legacy conventions with a deprecation warning (no actionsDetail = legacy unchanged). confirm/visibleWhen/permissionValue: reserved (warned, not wired).'
    ),
  columns: z.array(ColumnSchema).optional().describe(
    COLUMNS_DESCRIBE),
  expandConfig: z
    .object({
      title: z.string().optional().describe('Optional title shown at the top of the expanded row.'),
      fields: z
        .array(
          z.object({
            prop: z.string().min(1).describe('Row field to display (value = `row[prop]`).'),
            label: z.string().optional().describe('Label text for this field.'),
            labelKey: z.string().optional().describe('i18n label key (used with a global t() function; takes precedence over `label`).'),
          })
        )
        .min(1)
        .describe('Read-only fields rendered inside the expanded row, one per line as `label: value`.'),
    })
    .optional()
    .describe(
      "Row-expand content (AI-09 子项②). When set, the table gets ONE row-expander whose expanded content is a read-only field list. If `columns` already declares a `{type:'expand'}` column it is used as-is (position preserved) and the content attaches to it; otherwise the generator prepends a leading expand column. Distinct from `tableOptions.expandConfig` (the vxe `{accordion}` switch)."
    ),
  treeConfig: z
    .object({
      childrenField: z
        .string()
        .optional()
        .describe("Key name that holds a row's nested child nodes (default 'children'). Set only when the API nests children under a different key."),
      expandAll: z.boolean().optional().describe('Whether all nodes start expanded (default false).'),
    })
    .optional()
    .describe(
      "Declarative tree table (AI-09 子项③). When set, the table renders parent/child levels from the nested child array in each row (row-key is emitted automatically). Static trees only — lazy/async loading is out of scope for this key. SAME NAME but DIFFERENT LAYER from `tableOptions.treeConfig` (the vxe-only VxeTreeConfig): this top-level key is the cross-renderer narrow subset, honored by el-table / a-table as well as vxe."
    ),
  mergeConfig: z
    .object({
      rowsBy: z
        .array(z.string().min(1))
        .min(1)
        .describe(MERGE_ROWS_BY_DESCRIBE),
    })
    .optional()
    .describe(MERGE_CONFIG_DESCRIBE),
})

export type StructuredCrudConfig = z.infer<typeof StructuredCrudConfigSchema>
/** Pre-parse shape (defaults still optional) — use when authoring/emitting configs before validation. */
export type StructuredCrudConfigInput = z.input<typeof StructuredCrudConfigSchema>
export type FieldConfig = z.infer<typeof FieldConfigSchema>
export type FieldRule = z.infer<typeof FieldRuleSchema>
