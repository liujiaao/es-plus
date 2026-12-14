/**
 * A33 单源块 B6：字段联动（reactions / isHidden / fulfill）。
 *
 * prompt 三条规则（选项随字段变化、选值必填、条件显隐）与 schema 的 reactions/isHidden
 * describe、reaction 规则内 required/disabled/value/dataOptions 的 describe 讲同一组事实。
 * 原文搬运，值一字不改 ⟹ 指纹与快照不变 ⟹ 零评测成本。
 */

/** prompt 规则原文 */
export const REACTIONS_TEACHING = '「一个字段的下拉选项随另一字段变化」= 字段联动 `reactions`（纯 JSON，绝不是函数回调）。`dataOptions` 是**字面量选项数组、不是表达式** —— 表达式 DSL 刻意没有对象字面量，所以「选项随条件分支」要写成**每个分支一条规则**，各带自己的 `when` 谓词：省份为 zj 出一条、为 js 出一条，后声明者覆盖先声明者（last-wins）。`dependencies` 列出触发重算的 model 路径（province）。这是**表单作用域**的联动（查询表单 + 新增/编辑弹窗），不是表格列。省份与城市都是有限枚举 → Select + dataOptions，规则里的 value 必须与之一致。'

/** prompt 规则原文 */
export const FULFILL_REQUIRED_TEACHING = '「选某值时必须填写」= 字段级 `reactions` 的 `fulfill.required`（求值为布尔的 JSONLogic 表达式节点，**不是**裸 boolean，也不是 `{field,op,value}` 旧条件）；「某值自动填另一字段」= 同字段的 `fulfill.value`（表达式 `if`，三操作数允许 else 分支）——两者都是纯 JSON，绝不是 JS 回调。`fulfill.value` 规则**必须**带非空 `dependencies`（否则任何编辑都会重算并覆盖用户手改）。`required` 不需要 `when`：表达式本身已编码条件，运行时直接按求值结果切换必填。注意 `remark` 同时是表格列与表单字段（不是 isHidden —— 字段始终可见，只是条件必填）。'

/** prompt 规则原文 */
export const ISHIDDEN_TEACHING = '「只在…时才需要填写」= 条件显隐，且是**反相**的：字段在「退款方式 ≠ 部分退款」时隐藏，所以在退款原因字段上写 `isHidden: { field: "refundType", op: "ne", value: "part" }`（语义是「条件成立即隐藏」，op 省略时默认 eq）。它是**纯 JSON 数据**，绝不是函数字符串 —— 不要写成 permissionValue（那是权限码）或 render/formatter。退款方式是有限枚举 → Select + dataOptions，value 用英文码，条件里的 value 必须与之一致；退款金额是数值 → InputNumber。查询条件按 NL 只有两个 → 其余字段 inQuery:false；退款单号是系统生成的业务单号 → inForm:false。'

/** schema describe 原文 */
export const REACTIONS_DESCRIBE = "Field-level linkage / computed rules (AI-07) — PLAIN JSON, never JS callbacks. Use when THIS field's options/required/disabled/value depend on ANOTHER field. Each rule `{ dependencies?, when?, fulfill }`: `dependencies` = model paths that re-trigger it (REQUIRED when `fulfill.value` is set); `when` gates the rule; `fulfill` supplies `dataOptions` (literal array), `required`/`disabled` (boolean expressions) and/or `value` (this field's new value, written back). `when`/`required`/`disabled`/`value` are JSONLogic EXPRESSION NODES only (e.g. `{ '==': [{ var: 'country' }, 'us'] }`) — never the `{ field, op, value }` legacy form, never a bare boolean. Example: `city` options follow `province` → one rule per province with `when: { '==': [{ var: 'province' }, 'zj'] }` and `fulfill.dataOptions: [{label:'杭州',value:'hz'}]`. Applies to the query/add/edit forms — NOT the table column. HARD RULE: branching on a dropdown LABEL ('跨境结算') requires that field's `dataOptions` and comparing the VALUE ('cross') — rows carry codes, not labels; `validate_config` warns (non-blocking)."
  

/** schema describe 原文 */
export const ISHIDDEN_DESCRIBE = "Hidden when the condition HOLDS — PLAIN JSON DATA, never a JS function string (functions cannot be inlined into a schema-mode pageSchema). `{ field: 'payType', op: 'eq', value: 'cash' }` = hidden while payType is cash; an ARRAY of conditions is AND. TWO forms, never mixed within one node: (1) legacy `{ field, op, value }` with op ∈ eq|ne|in|nIn|empty|notEmpty|truthy|falsy (default eq) — preferred for simple comparisons; (2) a JSONLogic-shaped expression when a plain condition can't express it (OR, ordering, nesting): `{ or: [ { '==': [{ var: 'status' }, 'pending'] }, { '>': [{ var: 'amount' }, 100] } ] }`; expression ops (closed set): var == != > >= < <= in nin empty notEmpty truthy falsy and or not if. A form-(2) op inside a form-(1) node is INVALID (runtime warns and treats the field as visible). Applies to the query/filter and add/edit dialog forms (its `inQuery`/`inForm` placement) — NOT to the table column (`inTable`). Evaluated live by the three renderers."
  

/** schema describe 原文 */
export const REACTION_REQUIRED_DESCRIBE = 'Expression node evaluating to a boolean: make this field required.'

/** schema describe 原文 */
export const REACTION_DISABLED_DESCRIBE = 'Expression node evaluating to a boolean: disable this field.'

/** schema describe 原文 */
export const REACTION_VALUE_DESCRIBE = 'Expression node evaluating to this field\'s new value, written back to the model (requires a non-empty `dependencies`).'

/** schema describe 原文 */
export const REACTION_DATA_OPTIONS_DESCRIBE = 'Literal option array for this field when the rule is active (NOT an expression — the DSL forbids object literals, so branch by declaring one rule per case with its own `when`).'
  

/** 跨投影锚点：同一事实的两个投影里都必须出现这些片段。 */
export const REACTIONS_SHARED_ANCHORS = ["reactions","isHidden","fulfill","dependencies","when"] as const
