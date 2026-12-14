/**
 * 表单控件的**教学单源**（A33）。
 *
 * ## 为什么需要它
 *
 * 审计 A33：生产 system prompt 里约 48% 的散文与 schema 的 `.describe()` 逐字重复 ——
 * 同一件事写在两处，就必然漂移。formtype 的选择规则是其中最典型、也最长的一块：
 * prompt 里有一份决策清单，schema 的 `formtype.describe()` 里又有另一份措辞不同的清单。
 * 模型看 prompt，宿主/编辑器看 describe，两边说的却不是同一套规则。
 *
 * 现在两边都从这里取：
 *   · prompt 用 `formControlTeachingLines()`（**全部**规则逐条渲染，便于模型逐条对照）；
 *   · schema 用 `FORM_TYPE_DESCRIBE`（同一组规则的**紧凑投影**：只取 `compact !== false`
 *     的核心规则拼成一行）。
 *
 * ## 为什么 schema 侧是「投影」而不是全文
 *
 * formtype.describe() 会进 `tools/list` 的 inputSchema（每个工具都会带一份），
 * 全文搬过去实测让 generate_crud 的 schema 涨 5.3 KB —— 那是把「去重」办成了「放大」。
 * 紧凑投影保留核心决策（枚举→Select、日期→DatePicker、文件→Upload…），
 * 与 prompt 仍同源（同一组规则筛选），只是信息密度不同。
 *
 * ## 约束
 *
 * 本模块是**纯数据 + 纯函数**（不引 Node 内建、不引 zod），因为 `@es-plus/shared`
 * 会被浏览器侧打包；schema 与 prompt 都在运行时直接引用它。
 */

export interface FormControlRule {
  /** 规则 id（稳定标识：投影按它筛，不按中文措辞筛） */
  id: string
  /** 什么语义/措辞 → 条件描述（教学里的左半边） */
  when: string
  /** 用什么控件（右半边） */
  control: string
  /** 补充说明（只进 prompt 的逐条清单，不进 describe 的单行摘要） */
  note?: string
  /** 是否进 schema 的紧凑摘要（默认 true；长句/例外句用 false 瘦身） */
  compact?: boolean
  /**
   * 紧凑摘要里的**短标签投影**（{ when, control }）。
   *
   * 为什么需要：formtype.describe() 会被复制进 19 个工具的 inputSchema，
   * 逐字搬全文实测让 total 涨 3.5 KB（超预算）。单源要保，体积也要保 ——
   * 于是同一组规则给出「长文教学」与「短标签」两种投影。
   */
  short?: { when: string; control: string }
}

/**
 * formtype 决策规则（顺序即优先级，先匹配先得）。
 *
 * 这些是「按语义选控件」的全部规则；prompt 与 schema describe 都从这里派生。
 */
export const FORM_CONTROL_RULES: ReadonlyArray<FormControlRule> = [
  { id: 'enum', when: 'status / type / enum / gender / a small fixed set', control: 'Select (with dataOptions)', short: { when: 'status/enum', control: 'Select' } },
  {
    id: 'api-options',
    when: 'options that come from an API',
    control: 'Select/Cascader with apiParams (NOT dataOptions)',
    compact: false,
  },
  { id: 'date', when: 'date / time', control: 'DatePicker / TimePicker', short: { when: 'date/time', control: 'DatePicker' } },
  { id: 'file', when: 'image / avatar / attachment / file', control: 'Upload', short: { when: 'file/attachment', control: 'Upload' } },
  {
    id: 'long-text',
    when: 'long text / remark / description',
    control: 'Input with attrs.type = "textarea"', short: { when: 'long text', control: 'Input+attrs.type=textarea' },
  },
  { id: 'boolean', when: 'boolean on/off toggle', control: 'Switch', short: { when: 'on/off', control: 'Switch' } },
  { id: 'radio', when: 'single-choice shown inline (a few options)', control: 'Radio', short: { when: 'inline single-choice', control: 'Radio' } },
  { id: 'checkbox', when: 'multi-choice', control: 'Checkbox', short: { when: 'multi-choice', control: 'Checkbox' } },
  {
    id: 'explicit',
    when: 'the request EXPLICITLY names the control ("用开关 / Switch", "用下拉 / Select", "用单选")',
    control: 'that choice WINS over the semantic defaults',
    compact: false,
  },
  { id: 'region', when: 'region / category hierarchy (地区/分类: a few cascading levels)', control: 'Cascader', short: { when: 'region/category tree', control: 'Cascader' } },
  {
    id: 'dept-tree',
    when: 'department / organization tree ("部门树" / "组织架构" / "树形选择…任意层级")',
    control: 'TreeSelect — NOT Cascader',
  },
  {
    id: 'closed-set',
    when: 'a field whose meaning is a small closed set even when the values are not enumerated ("数据权限范围" / "拜访方式" / "审批状态" / "级别")',
    control: 'Select',
    compact: false,
  },
  {
    id: 'autocomplete',
    when: 'autocomplete / type-ahead / "联想输入" / "可搜索选择" / "边输边筛"',
    control: 'Autocomplete (with a static dataOptions list, or apiParams when the candidates come from an API) — NOT Select + filterable',
    note: 'Autocomplete stores the SELECTED option\'s value; the input text is only the search string',
    compact: false,
  },
  { id: 'score', when: 'score / rating', control: 'Rate', short: { when: 'score', control: 'Rate' } },
  {
    id: 'number',
    when: 'numeric value / amount / price / quantity / stock / count / money / integer',
    control: 'InputNumber', short: { when: 'number/amount', control: 'InputNumber' },
  },
  { id: 'fallback', when: 'otherwise', control: 'Input', short: { when: 'otherwise', control: 'Input' } },
]

/** 嵌套对象容器例外（describe 与 prompt 共用） */
export const FORM_CONTROL_EXCEPTION =
  'OMIT only for a nested-object container (a field carrying `children`) — it renders no input.'

/**
 * prompt 里的逐条教学清单（A33：由规则渲染，不手写）。
 * @param prefix 每条前缀（默认 `- `）
 */
export function formControlTeachingLines(prefix = '- '): string[] {
  return FORM_CONTROL_RULES.map((r) => `${prefix}${r.when} → ${r.control}${r.note ? ` (${r.note})` : ''}`)
}

/**
 * schema `formtype.describe()` 的单行摘要 —— 与 prompt 同源，只是取核心规则做紧凑投影。
 *
 * 注意它**不是**第二份清单：内容完全由 `FORM_CONTROL_RULES`（`compact !== false` 的子集）生成。
 */
export const FORM_TYPE_DESCRIBE =
  'Pick by MEANING, never by keyword matching: ' +
  FORM_CONTROL_RULES.flatMap((r) => (r.compact !== false && r.short ? [`${r.short.when} → ${r.short.control}`] : []))
    .join('; ') +
  '. ' +
  FORM_CONTROL_EXCEPTION
