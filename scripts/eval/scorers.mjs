#!/usr/bin/env node
/**
 * 按能力维度的记分卡（纯函数、无 SDK 依赖 —— 可在无 API key 下单测）。
 *
 * 背景：`scripts/eval-llm.mjs` 原来的 `exactIntent` 只 AND 了 prop 集合 + 4 个属性
 * (formtype/inQuery/inTable/inForm) + actions + tableBtn 的 code，**忽略** dialogs /
 * operationColumn / permissions / apiParams / dataOptions / render / formatter /
 * permissionValue / i18n / formLayout / target / mode / virtualScroll。合成单分无法
 * 定位回归（「总分掉了」vs「dialog 维度掉了」是两件事）。
 *
 * 这里把打分拆成一组**条件打分**的维度 scorer：每个维度只在 gold 真正用到它的 case 上
 * 计分（applicable-only），避免把一个特性在没用它的 case 上也算「通过」而灌水。
 *
 * gold 与 pred 都是 `StructuredCrudConfigSchema.parse()` 之后的值 —— 默认已解析
 * (inQuery/inTable/inForm=true, mode='schema', target='vue3', typescript=true,
 * i18n=false)，所以这里按解析后的具体值比较。
 *
 * 门禁策略（见 docs/internal/wave-1-eval-trust-design.md 决策 B）：
 *   - `exactIntentCore` = 历史 4 维（prop/attr/actions/tableBtn-code），门禁继续落在它；
 *   - `exactIntentFull` = 该 case 所有 applicable 维度的 AND，**只观测不门禁**，待基线后 ratchet。
 *
 * 字段身份（Ruler v3 / R2，2026-10-23 拍板）：默认按**归一化 label** 对齐后再判等，
 * 见 `scripts/eval/align.mjs`。`prop` 降为观测量（`propNameMatch`）。en 腿用
 * `scoreAll(..., { identity: 'prop' })` —— 标签是「中文 gold vs 英文 pred」，不可比。
 */
import { normalizeLabel, normalizePredForCompare, propNameMatch, structuralAlign } from './align.mjs'

/** 稳定序列化（键排序）——用于结构深等值比较。undefined 键在两侧都会被 JSON 丢弃，一致。 */
function canon(v) {
  if (Array.isArray(v)) return v.map(canon)
  if (v && typeof v === 'object') {
    const out = {}
    for (const k of Object.keys(v).sort()) out[k] = canon(v[k])
    return out
  }
  return v
}
function eq(a, b) {
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b))
}

function cloneDeep(v) {
  if (Array.isArray(v)) return v.map(cloneDeep)
  if (v && typeof v === 'object') {
    const out = {}
    for (const k of Object.keys(v)) out[k] = cloneDeep(v[k])
    return out
  }
  return v
}

// ── 条件 DSL 规范化（`isHidden` 的两套合法写法 → 一个范式）─────────────────────
//
// schema 对 `isHidden` 明确接受两套写法（`structured-config.schema.ts` 的 field.isHidden 说明）：
//   (1) 旧条件 `{ field, op, value }`，op ∈ eq|ne|in|nIn|empty|notEmpty|truthy|falsy；
//   (2) JSONLogic 形态表达式节点 `{ '==': [{ var:'x' }, 1] }`；
//   外加「条件数组 = AND，可与两种写法混用」。
// 换句话说，**同一个需求有多个都对的写法**。按原文深比较等于把「选了另一种合法写法」
// 算成理解失败 —— C 阶段 dump 里 115（`nin[a,b]` vs `!=a 且 !=b`）、121（数组 AND vs `{and}`）
// 两行就是这么被判负的，而两条 NL 都是被正确理解的。
//
// 范式（只做**等价变形**，不放宽任何语义）：
//   · 旧条件 → 表达式节点（`eq`→`==`、`ne`→`!=`、`nIn`→`nin`…）；单目算子只取操作数；
//   · 数组 → `{and:[…]}`；单元素 AND/OR 折回元素本身；嵌套 and/or 展平；
//   · `in`/`nin` 的字面量数组展开为 `or`/`and` 的 `==`/`!=`（`nin[x,[a,b]]` ≡ `!=a 且 !=b`）。
// 刻意**不**做：操作数排序（AND 虽可交换，但接受任意顺序会把「顺序写反」也放掉，
// 而现在没有任何证据表明模型会这么做——不放宽没有证据支持的东西）。
const LEGACY_OP_TO_EXPR = Object.freeze({
  eq: '==',
  ne: '!=',
  in: 'in',
  nIn: 'nin',
  empty: 'empty',
  notEmpty: 'notEmpty',
  truthy: 'truthy',
  falsy: 'falsy',
})
const UNARY_COND_OPS = new Set(['var', 'empty', 'notEmpty', 'truthy', 'falsy'])
const CONJUNCTION_OPS = new Set(['and', 'or'])

/** 旧条件形态：含字符串 `field`，其余键 ⊆ {field, op, value}。 */
const isLegacyCondition = (n) =>
  n &&
  typeof n === 'object' &&
  !Array.isArray(n) &&
  typeof n.field === 'string' &&
  Object.keys(n).every((k) => k === 'field' || k === 'op' || k === 'value')

const legacyToExpr = (n) => {
  const op = LEGACY_OP_TO_EXPR[n.op ?? 'eq']
  if (!op) return n // 未知算子：原样交给判负（不在尺子里发明语义）
  return UNARY_COND_OPS.has(op) ? { [op]: [{ var: n.field }] } : { [op]: [{ var: n.field }, n.value] }
}

/** 合取/析取的规范形：展平同类嵌套；单元素折回元素本身。 */
const combineFlat = (op, list) => {
  const flat = []
  for (const n of list) {
    const isSameOp = n && typeof n === 'object' && !Array.isArray(n) && Object.keys(n).length === 1 && n[op]
    if (isSameOp) flat.push(...n[op])
    else flat.push(n)
  }
  return flat.length === 1 ? flat[0] : { [op]: flat }
}

/** `canonCondition` 的纯表达式分支（数组在这里是**字面量数组**，不是 AND）。 */
function canonExpr(node) {
  if (Array.isArray(node)) return node.map(canonExpr)
  if (!node || typeof node !== 'object') return node
  if (isLegacyCondition(node)) return canonExpr(legacyToExpr(node))
  const keys = Object.keys(node)
  if (keys.length !== 1) {
    const out = {}
    for (const k of keys) out[k] = canonExpr(node[k])
    return out
  }
  const op = keys[0]
  if (op === 'var') return { var: node.var } // `{var}` 的取值是字符串（可含 `a.b` 路径），不是操作数数组
  const operands = Array.isArray(node[op]) ? node[op] : [node[op]]
  if (CONJUNCTION_OPS.has(op)) return combineFlat(op, operands.map(canonCondition))
  const args = operands.map(canonExpr)
  // `in`/`nin` 的右操作数字面量数组 → 展开成 ==/!= 的 or/and（等价，且是与「手写两条 !=」对齐的唯一办法）
  if ((op === 'in' || op === 'nin') && args.length === 2 && Array.isArray(args[1])) {
    const [subject, list] = args
    return combineFlat(op === 'in' ? 'or' : 'and', list.map((v) => ({ [op === 'in' ? '==' : '!=']: [subject, v] })))
  }
  return { [op]: args }
}

/**
 * 条件位置的规范化（根 / 条件数组元素 / and·or 的操作数）。
 * 这里数组语义是 **AND**（schema：条件数组全部成立才隐藏）。
 */
export function canonCondition(node) {
  if (Array.isArray(node)) return combineFlat('and', node.map(canonCondition))
  if (isLegacyCondition(node)) return canonCondition(legacyToExpr(node))
  return canonExpr(node)
}

// ── 条件字面量的身份（2026-10-29）─────────────────────────────────────────────
//
// 问题的形态与 AN-01（dataOptions）、`editRender.options/defaultValue`（2026-10-29）**完全同构**：
// 条件的右操作数是**某个字段的选项值**（`{ field: 'contractType', op: 'ne', value: 'framework' }`），
// 而 value 是后端数据模型的约定，NL 只给标签（「框架/普通」）。那三处早已改成按标签比，
// 条件 DSL 却还把码值字面比较 —— 模型写 `frame`、gold 写 `framework`（两边标签都是「框架」）
// 被判成「不理解需求」。2026-10-29 的 dump 里 112 / 39 / 46 / 134 / 42 五行全是这一种。
//
// 判据（与 dataOptions 同一条）：字面量先按**本侧自己的** dataOptions 解析成标签再比；
// 解析不到就保持原样（不是选项的裸值照常严格比较，`scorers.test.mjs` 钉住）。
//
// 布尔字段的 `truthy`/`falsy` 与 `== true`/`== false` 归一到 `==`：值的全集只有 true/false，
// 语义完全相同（116 gold=truthy/pred==true、117 反之）。**非布尔字段不归一** —— 那里
// `falsy` 还含 0/''/null，把 `== false` 当成等值是真正的误绿。

/** 某个 config 的条件比较上下文：字段 prop → (value→标签) / 标签集 / 是否布尔字段。 */
function conditionContext(config) {
  const labels = new Map()
  const labelSet = new Map()
  const bools = new Set()
  const formtypes = new Map()
  for (const f of config?.fields ?? []) {
    if (f.formtype !== undefined) formtypes.set(f.prop, f.formtype)
    const opts = f.dataOptions ?? []
    if (opts.length) {
      const byValue = new Map()
      const set = new Set()
      for (const o of flatOptions(opts)) {
        if (o.label === undefined) continue
        byValue.set(String(o.value), o.label)
        set.add(String(o.label))
      }
      if (byValue.size) {
        labels.set(f.prop, byValue)
        labelSet.set(f.prop, set)
      }
      const vals = optionValues(opts)
      if (vals.length && vals.every((v) => v === true || v === false)) bools.add(f.prop)
    }
    if (f.formtype === 'Switch') bools.add(f.prop)
  }
  return { labels, labelSet, bools, formtypes }
}

/** 字面量 → 标签身份；不是该字段的选项值/标签则返回 null（保持原样参与比较）。 */
function labelLiteral(lit, ctx, field) {
  if (typeof lit !== 'string' && typeof lit !== 'number') return null
  const byValue = ctx.labels.get(field)
  if (!byValue) return null
  const key = String(lit)
  if (byValue.has(key)) return { label: byValue.get(key) }
  // 模型直接写了标签（`value: '框架'`）：同样是「指向这个选项」，一并归一。
  if (ctx.labelSet.get(field)?.has(key)) return { label: key }
  return null
}

/**
 * 两侧**都**声明了 dataOptions 的字段。只有这些字段的字面量才归一成标签身份 ——
 * 与装饰键「任一侧没写就不比较」同一条纪律：若只有一侧有选项表，另一侧的字面量就是
 * 裸码（模型无从知道该字段承载选项），此时把一侧映射成标签、另一侧保持裸值，
 * 比较就变成**必然不等**，等于凭空判负。两侧都没有/只有一侧有时，照旧字面比较。
 *
 * 136 就是这个形状：gold 的 `region` 是纯 Input（值来自 province 的 `zj`/`gd`），
 * 模型给 region 声明了 华东/华南 选项并在条件里写码值 —— 两侧的码值域根本不同，
 * 该判的是「级联设计错了」，不是「码值写法不同」。
 */
function sharedOptionFields(gc, pc) {
  const out = new Set()
  for (const prop of gc.labels.keys()) if (pc.labels.has(prop)) out.add(prop)
  return out
}

/** 一次算出两侧上下文 + 可归一的共享字段集（所有比较点共用，避免各自算错）。 */
function conditionPair(gold, pred) {
  const g = conditionContext(gold)
  const p = conditionContext(pred)
  return { g, p, shared: sharedOptionFields(g, p) }
}

/** 已规范化的条件树再走一遍：布尔字段 truthy/falsy → `==`，右字面量 → 标签身份。 */
function conditionRewrite(node, ctx, shared) {
  if (Array.isArray(node)) return node.map((n) => conditionRewrite(n, ctx, shared))
  if (!node || typeof node !== 'object') return node
  const keys = Object.keys(node)
  if (keys.length !== 1) {
    const out = {}
    for (const k of keys) out[k] = conditionRewrite(node[k], ctx, shared)
    return out
  }
  const op = keys[0]
  if (op === 'var') return { var: node.var }
  const args = Array.isArray(node[op]) ? node[op] : [node[op]]
  const subject = args[0]
  const field =
    subject && typeof subject === 'object' && !Array.isArray(subject) && typeof subject.var === 'string'
      ? subject.var
      : null
  if (field !== null && (op === 'truthy' || op === 'falsy') && args.length === 1 && ctx.bools.has(field)) {
    return { '==': [{ var: field }, op === 'truthy'] }
  }
  return {
    [op]: args.map((a, i) => {
      if (i === 0 || field === null || !shared.has(field)) return conditionRewrite(a, ctx, shared)
      return labelLiteral(a, ctx, field) ?? conditionRewrite(a, ctx, shared)
    }),
  }
}

/**
 * 条件比较的**唯一**视图：规范化（`canonCondition`）+ 字面量身份（本函数）。
 * 四类判据（isHiddenEqual / FIELD_SCORERS.isHidden / reactionsView / describeDimMiss）共用它。
 * `shared` 为两侧都有选项表的字段集（默认空 ⟹ 只做规范化，不做身份归一）。
 */
export function conditionView(node, ctx, shared = new Set()) {
  return conditionRewrite(canonCondition(node), ctx, shared)
}

// ── 装饰键投影（A2 / D15）─────────────────────────────────────────────────────
//
// 问题：`columns` / `expandConfig` 是**整体深等值**判定，而这两处承载了大量
// 「NL 没写、作者自选」的常量（列宽 100/120/180、`fixed`、`align`、展开区标题串）。
// 模型再完美也推不出 `width: 120` ⟹ 这些行在现有尺子下恒不可过（heldout 32 行，
// 把门禁上限定死在 83.5%，实证见 docs/internal/ai-95-gap-review-2026-10-27.md §9 D15）。
//
// 规则（`gold 有而 pred 无 ⟹ 不判负；两边都有 ⟹ 比值`，并**对称**到 `pred 有而 gold 无`）：
// 同一位置的装饰键，只要**任一侧没写**，两侧都不参与比较；两侧都写了就照常深比较
// （写错仍然判负）。这样「猜不到」不再等于「做错」，而「写错」照样扣分。
//
// 分类判据：**只影响布局呈现、NL 极少陈述**的键算装饰。`permissionValue`（无权限不出列）、
// `dataOptions`（码值→文案映射）、`btns`（行内按钮）、`editRender.name/type/options/props/
// defaultValue`（编辑器语义）都是行为契约，**不投影**。列筛选三键同理：`filters`（筛选选项
// 是列行为契约）、`filterMultiple` / `filterMode`（单选 vs 多选、等值 vs 包含都被 NL 陈述）
// 2026-11-08 随 W3-2 登记为结构键。
// `ellipsis` / `showOverflowTooltip` 今天在语料里 0 处，暂列结构键（保守：宁可暂严，不可误绿），
// 将来若出现「超出省略」类语料再议；`scorers.test.mjs` 的列键白名单会强制为新键做分类。
//
// 第三种分类 `unmeasured`：**两侧都会写、但 NL 从不陈述**的键（当前只有 expandConfig.title）。
// 装饰键的豁免条件是「任一侧没写」，对这类键不成立 —— 两侧都写，于是永远被比值。
// 它们无条件不参与比较，理由见 projectExpandNode 上方注释。
/**
 * 键分类表 —— 投影规则与 meta-eval 白名单的**同一个源**。
 * 语料里出现表外的键 ⟹ `scorers.test.mjs` 直接红，逼开发者先做分类（结构/装饰），
 * 防止「新装饰键悄悄把一个维度钉成不可过」（D15 的成因正是没有人给 `width` 分类）。
 */
export const COLUMN_KEY_CLASS = Object.freeze({
  prop: 'structural',
  label: 'structural',
  labelKey: 'structural',
  type: 'structural',
  permissionValue: 'structural',
  dataOptions: 'structural',
  groups: 'structural',
  btns: 'structural',
  editRender: 'structural',
  expandConfig: 'structural',
  ellipsis: 'structural',
  showOverflowTooltip: 'structural',
  filters: 'structural',
  filterMultiple: 'structural',
  filterMode: 'structural',
  width: 'decoration',
  minWidth: 'decoration',
  align: 'decoration',
  fixed: 'decoration',
  sortable: 'decoration',
})
export const EDIT_RENDER_KEY_CLASS = Object.freeze({
  name: 'structural',
  type: 'structural',
  options: 'structural',
  props: 'structural',
  defaultValue: 'structural',
  autofocus: 'decoration',
})
// `title` 是**不可测量键**（第三种分类，见下方 projectExpandNode 的说明）：
// 它是散文标题，NL 从不陈述，而两侧又总会各自写一个 —— 投影规则「任一侧没写才豁免」
// 对它永不触发。实测 2026-10-27 全量 dump 里 expandConfig 维度 9 条失败**全部**只差 title。
export const EXPAND_KEY_CLASS = Object.freeze({ fields: 'structural', title: 'unmeasured' })

const keysOf = (m, cls) => Object.keys(m).filter((k) => m[k] === cls)
const COLUMN_DECORATION_KEYS = keysOf(COLUMN_KEY_CLASS, 'decoration')
const EDIT_RENDER_DECORATION_KEYS = keysOf(EDIT_RENDER_KEY_CLASS, 'decoration')
const EXPAND_DECORATION_KEYS = keysOf(EXPAND_KEY_CLASS, 'decoration')
const EXPAND_UNMEASURED_KEYS = keysOf(EXPAND_KEY_CLASS, 'unmeasured')

const dropIfEitherSideMissing = (a, b, keys) => {
  for (const k of keys) {
    if (!(k in a) || !(k in b)) {
      delete a[k]
      delete b[k]
    }
  }
}

// 展开区节点。两类键两种处理：
//   - `fields` 结构键，照常深等值（顺序、label 都是渲染契约）；
//   - `title` **不可测量**：它是散文标题，NL 从不陈述（全语料 1 条含「标题」二字的用例
//     指的是表格列「工单标题」，不是展开区标题）。装饰键的「任一侧没写才豁免」对它无效——
//     两侧总会各写一个标题，于是每次都被比值，把 9 行钉成不可过。
//     所以这里**无条件**从两侧删除：模型不可能「写错」一个 NL 没说的串。
//     代价是这行不再测量标题；若将来真有语料陈述标题（如「展开区标题写处理信息」），
//     `scorers.test.mjs` 的语料扫描会红，那时再把它升回 structural 并走正式口径。
const projectExpandNode = (g, p) => {
  if (!g || !p || typeof g !== 'object' || typeof p !== 'object') return
  for (const k of EXPAND_UNMEASURED_KEYS) {
    delete g[k]
    delete p[k]
  }
  // 展开区字段标题与列标题同规：只归一排版差异（与 projectColumnNode 同一把尺子）。
  for (const side of [g, p]) {
    for (const f of side.fields ?? []) if (typeof f?.label === 'string') f.label = normalizeLabel(f.label)
  }
  dropIfEitherSideMissing(g, p, EXPAND_DECORATION_KEYS)
}

/**
 * 编辑器选项的投影：`options` 按**标签树 + 数量 + 唯一性**比（value 是后端约定，
 * NL 只给标签），`defaultValue` 先按各自的 options 解析回标签再比。
 *
 * 为什么必须同规：`$select` 的 `options` 与字段级 `dataOptions` 是同一件事的两种落点
 * （一个给单元格编辑器、一个给表单下拉），`value` 的猜中率完全一样。原文对 `dataOptions`
 * 早已改按标签树比（AN-01），却把 `editRender.options` 留在整数组深等值 ——
 * 2026-10-27 的 dump 里 106 就是这么被判负的：模型写 `mid`，gold 写 `medium`，
 * 两边的标签都是「中」。`defaultValue` 同理，它指向的是**选项**，不是 value 字面量。
 */
const editRenderOptionView = (opts) => {
  const vals = optionValues(opts)
  return {
    labels: optionLabelTree(opts),
    count: vals.length,
    unique: new Set(vals.map(String)).size === vals.length,
  }
}
const editRenderDefaultView = (er) => {
  if (er.defaultValue === undefined || !Array.isArray(er.options)) return er.defaultValue
  const hit = flatOptions(er.options).find((o) => String(o.value) === String(er.defaultValue))
  // 命中选项 ⟹ 用标签代表（value 不可推断）；否则保持原值（可能本就是字面量默认值）。
  return hit ? { label: hit.label } : er.defaultValue
}
/**
 * `editRender.props` 的投影：这是**第三方编辑器组件的 props 透传袋**（`{...props}` 直接落到
 * 编辑器组件上），不是本仓的声明式契约。两个键因此不能按字面比：
 *
 *   - `placeholder`：NL 只说「带必填提示」，**从不给字面串**（104 原文：「金额录入框带必填提示」）。
 *     两侧总会各写一个 —— 与 `expandConfig.title` 同形，不投影就永远比值。但「有没有提示」
 *     是 NL 真说了的，所以不能整键丢弃：投影成**布尔**（只比存在性）。
 *     这也覆盖了 104 的另一种写法：模型写 `placeholder:'必填'`（与仓内 RowEdit 示例同款），
 *     gold 写 `'请输入金额'`，两边都在表达同一条 NL 需求。
 *   - `required`：vxe 的 `$input` **没有这个 prop**（单元格校验走 `column.rules` /
 *     `vxeColumn.rules`，见 packages/core/src/types.ts 的 `validConfig` 注释）。
 *     落在 props 里会作为 DOM 属性挂到编辑器根节点上，**运行时无任何效果** ⟹ 不参与比较。
 *     （104 的 gold 原本两者都写，把一条 NL 需求落到了唯一无效的通道上。）
 *
 * 其余键（`type` / `min` / `max` / `digits` …）是真实的编辑器语义，照常深比较。
 */
const EDITOR_PROPS_INERT_KEYS = ['required']
const projectEditorProps = (g = {}, p = {}) => {
  for (const k of EDITOR_PROPS_INERT_KEYS) {
    delete g[k]
    delete p[k]
  }
  if ('placeholder' in g || 'placeholder' in p) {
    g.placeholder = Boolean(g.placeholder)
    p.placeholder = Boolean(p.placeholder)
  }
  // 投影后两侧都空 ⟹ 交给上面的调用点删除 `props`（`{}` 与「未声明」语义相同）。
}
const projectEditRender = (g, p) => {
  // 先解析 defaultValue（依赖原始 options），再替换 options 视图。
  const gd = editRenderDefaultView(g)
  const pd = editRenderDefaultView(p)
  if (Array.isArray(g.options)) g.options = editRenderOptionView(g.options)
  if (Array.isArray(p.options)) p.options = editRenderOptionView(p.options)
  if (gd !== undefined) g.defaultValue = gd
  if (pd !== undefined) p.defaultValue = pd
  if (g.props || p.props) {
    const gp = (g.props ??= {})
    const pp = (p.props ??= {})
    projectEditorProps(gp, pp)
    // 两侧都空 ⟹ 删除 props（`{}` 与「未声明」是同一件事）。
    if (!Object.keys(gp).length && !Object.keys(pp).length) {
      delete g.props
      delete p.props
    }
  }
}

/**
 * 列筛选的归一（2026-12-07，`+filter-value-unmeasured-v1`）。
 *
 * `filters[].value` 是**作者自选的码值**：NL 只给文案（「普通/黄金/白金」），
 * gold 选了 `1/2/3`、模型选了 `normal/gold/platinum` —— 两者语义等价，却被深等值判负。
 * 它与 `expandConfig.title` 同属「两侧都写、但 NL 从不陈述」的不可测量键，故删除后再比。
 *
 * `filterMultiple` / `filterMode` 的**默认值**也在这里补齐（true / 'equals'）：
 * 省略与显式默认在运行时同义，不补会让「gold 省略、pred 写全」被判负。
 */
function normalizeColumnFilters(node) {
  if (!node || !Array.isArray(node.filters)) return
  if (node.filterMultiple === undefined) node.filterMultiple = true
  if (node.filterMode === undefined) node.filterMode = 'equals'
  for (const f of node.filters) {
    if (f && typeof f === 'object') delete f.value
  }
}

const projectColumnNode = (g, p) => {
  if (!g || !p || typeof g !== 'object' || typeof p !== 'object') return
  normalizeColumnFilters(g)
  normalizeColumnFilters(p)
  // 列标题与字段身份同一把尺子：只归一排版差异（空白/标点/全半角），不做语义归一。
  // 否则「SKU名称」与「SKU 名称」会被当成两个不同的列（92 曾因此判负）。
  if (typeof g.label === 'string') g.label = normalizeLabel(g.label)
  if (typeof p.label === 'string') p.label = normalizeLabel(p.label)
  dropIfEitherSideMissing(g, p, COLUMN_DECORATION_KEYS)
  if (g.editRender && p.editRender) {
    dropIfEitherSideMissing(g.editRender, p.editRender, EDIT_RENDER_DECORATION_KEYS)
    projectEditRender(g.editRender, p.editRender)
  }
  if (g.expandConfig && p.expandConfig) projectExpandNode(g.expandConfig, p.expandConfig)
  // groups 递归：只有两侧元素个数一致时才逐位投影；个数不同是结构差异，原样交给深等值判负。
  if (Array.isArray(g.groups) && Array.isArray(p.groups) && g.groups.length === p.groups.length) {
    for (let i = 0; i < g.groups.length; i++) projectColumnNode(g.groups[i], p.groups[i])
  }
}

/** columns 数组的投影副本（不改入参）。长度不一致时原样返回，交由深等值判负。 */
export function projectColumns(gold, pred) {
  if (!Array.isArray(gold) || !Array.isArray(pred) || gold.length !== pred.length) return { gold, pred }
  const g = cloneDeep(gold)
  const p = cloneDeep(pred)
  for (let i = 0; i < g.length; i++) projectColumnNode(g[i], p[i])
  return { gold: g, pred: p }
}

// ── columns：省略即派生 + 展开列位置不测量 ────────────────────────────────────
//
// 两处「模型选了另一种合法写法」被原文判负，都写在 schema / prompt 里，不是模型错：
//
// 1. **省略 columns 就是派生列**。schema 原文：`Omit to keep the derived
//    one-field-one-column behavior.` 生成器 `buildTableColumn` 把 `inTable !== false`
//    的字段逐个变成列（label/labelKey、width/align/fixed、ellipsis、permissionValue、
//    dataOptions）。于是「gold 写 columns、pred 省略」与「两侧都写」是同一张表 ——
//    原文按「数组 vs null」判负，把 61 钉成不可过。
//
// 2. **展开列的位置不是契约**。schema 与 prompt 都写明：有顶层 `expandConfig` 而没有
//    `{type:'expand'}` 列时，生成器会**前置**注入一列（`you do NOT need to add the
//    expander column yourself`）；显式声明时位置由作者自选（64/74 的 gold 就放在末列）。
//    ⟹ 展开列**在不在**是契约，**排第几**不是（非数据的前置列本身还受引擎
//    `LEADING_COLUMN_ORDER` = 选择→序号→展开 约束，作者并不能任意摆）。
//
// 派生只复刻 `buildTableColumn` 的**结构键**；装饰键（width/minWidth/align/fixed）照样
// 带出但投影阶段本来就单侧豁免，带出来只为「两侧都写」时仍比值。
const LEADING_FLAGS = [
  ['selection', 'multiSelect'],
  ['index', 'snIndex'],
  ['expand', 'expand'],
]

function derivedColumnOf(field, i18n) {
  const col = { prop: field.prop }
  if (field.labelKey) col.labelKey = field.labelKey
  else if (i18n) col.labelKey = `field.${field.prop}`
  else col.label = field.label
  for (const k of ['width', 'minWidth', 'align', 'fixed']) if (field[k] !== undefined) col[k] = field[k]
  // AN-10：契约键是 `ellipsis`；`showOverflowTooltip` 只是存量写法，派生路径不发。
  if (field.ellipsis) col.ellipsis = true
  if (field.permissionValue) col.permissionValue = field.permissionValue
  if (Array.isArray(field.dataOptions) && field.dataOptions.length) col.dataOptions = field.dataOptions
  return col
}

/**
 * 某一侧的**有效列数组**（与生成器同源）：
 *   - 声明了非空 `columns` ⟹ 它就是整表列（override 非 merge）；
 *   - 省略 ⟹ 按 `inTable !== false` 派生，再按 `LEADING_COLUMN_ORDER` 前置缺的非数据列。
 * 顶层 `expandConfig` 存在而列里没有展开列时，生成器无论走哪条路都会补一列。
 */
export function resolveColumns(config) {
  const cfg = config ?? {}
  const cols = Array.isArray(cfg.columns) && cfg.columns.length
    ? cloneDeep(cfg.columns)
    : (cfg.fields ?? []).filter((f) => f.inTable !== false).map((f) => derivedColumnOf(f, cfg.i18n === true))
  const declared = new Set(cols.filter((c) => c && LEADING_FLAGS.some(([t]) => t === c.type)).map((c) => c.type))
  const opts = cfg.tableOptions ?? {}
  const leading = []
  for (const [type, flag] of LEADING_FLAGS) {
    if (opts[flag] !== true || declared.has(type)) continue
    leading.push({ type })
  }
  const out = [...leading, ...cols]
  if (cfg.expandConfig && !out.some((c) => c && c.type === 'expand')) out.unshift({ type: 'expand' })
  return out
}

/**
 * 顶层 `treeConfig`（跨端窄子集）的投影：**省略即默认值** + 别名归一。
 *
 * schema 明写 `childrenField` 默认 `'children'`、`expandAll` 默认 `false`，运行时还把
 * 弃用别名 `children` 归一成 `childrenField`。于是 `{}`、`{childrenField:'children'}` 与
 * `{children:'children'}` 是**同一份配置**，原文深比较把它们判成不同写法
 * （2026-10-27 的 89：NL 就是「子文档放在默认的 children 字段里」，模型写 `{}` 被判负）。
 * 其余键（vxe 那张宽表里的 transform/rowField/…）原样保留、照常深比较。
 */
export function projectTreeConfig(conf) {
  if (!conf || typeof conf !== 'object') return conf ?? null
  const out = { ...conf }
  const childrenField = out.childrenField ?? out.children ?? 'children'
  delete out.children
  out.childrenField = childrenField
  if (out.expandAll === undefined) out.expandAll = false
  return out
}

const splitExpandColumn = (cols) => {
  const rest = []
  let expand = null
  for (const c of cols ?? []) {
    if (c && c.type === 'expand') {
      if (!expand) expand = c
      continue // 重复的展开列没有信息量：一处声明即可
    }
    rest.push(c)
  }
  return { rest, expand }
}

/**
 * `columns` 维度的**唯一判定视图**：`{columns: 投影后的数据列, expand: 投影后的展开列|null}`。
 * pass 与 `describeDimMiss` 都取它 —— `want === got` 当且仅当该维度 pass。
 */
export function projectColumnSet(gold, pred) {
  const gs = splitExpandColumn(resolveColumns(gold))
  const ps = splitExpandColumn(resolveColumns(pred))
  const arrow = projectColumns(gs.rest, ps.rest)
  if (gs.expand && ps.expand) projectColumnNode(gs.expand, ps.expand)
  return {
    gold: { columns: arrow.gold, expand: gs.expand ?? null },
    pred: { columns: arrow.pred, expand: ps.expand ?? null },
  }
}

/** expandConfig 的投影副本（不改入参）。只有一侧声明时原样返回，交由深等值判负。 */
export function projectExpandConfig(gold, pred) {
  if (!gold || !pred || typeof gold !== 'object' || typeof pred !== 'object') return { gold, pred }
  const g = cloneDeep(gold)
  const p = cloneDeep(pred)
  projectExpandNode(g, p)
  return { gold: g, pred: p }
}

// ── editConfig：省略即默认值 + 展示开关不测量（A2 的同族问题）────────────────
//
// 两层公平问题，都是「模型与 gold 都对，写法不同」：
//   1. **省略即默认**。schema 与系统 prompt 都写明 `trigger` 缺省 `click`、`mode` 缺省 `cell`，
//      vxe 的 `isEnableConf(conf)` 是 `conf && conf.enabled !== false` ⟹ `enabled` 缺省为真。
//      于是 gold `{mode:'cell'}` 与 pred `{trigger:'click',mode:'cell'}` 是**同一份配置**，
//      原文深比较却判负（不是模型写错，是它把默认值写了出来）。
//      这与 `inQuery` 默认 `true` 的陷阱同构 —— 都是「省略」与「显式默认值」被当成不同东西。
//   2. **展示开关不该被测量**。`showStatus/showUpdateStatus/showInsertStatus/autoClear` 只控制
//      vxe 的状态标记与重编辑时清值，NL 从不陈述（C 阶段 102 行 gold 写了 `showStatus:true`，
//      NL 一个字没提）⟹ 按装饰键处理：任一侧没写就不比。
//
// 判据表与投影单一源；`scorers.test.mjs` 的键白名单会强制为新键做分类。
export const EDIT_CONFIG_KEY_CLASS = Object.freeze({
  trigger: 'structural',
  mode: 'structural',
  enabled: 'structural',
  showStatus: 'decoration',
  showUpdateStatus: 'decoration',
  showInsertStatus: 'decoration',
  autoClear: 'decoration',
})
const EDIT_CONFIG_DEFAULTS = Object.freeze({ trigger: 'click', mode: 'cell', enabled: true })
const EDIT_CONFIG_DECORATION_KEYS = keysOf(EDIT_CONFIG_KEY_CLASS, 'decoration')

/** editConfig 的投影副本（不改入参）：两侧都填默认值，再按装饰键规则豁免。 */
export function projectEditConfig(gold, pred) {
  const fill = (c) => {
    if (!c || typeof c !== 'object' || Array.isArray(c)) return c ?? null
    const out = { ...c }
    for (const [k, v] of Object.entries(EDIT_CONFIG_DEFAULTS)) if (out[k] === undefined) out[k] = v
    return out
  }
  const g = fill(gold)
  const p = fill(pred)
  if (g && p) dropIfEitherSideMissing(g, p, EDIT_CONFIG_DECORATION_KEYS)
  return { gold: g, pred: p }
}

// ── vxe 一等公民（AI-31）：`tableOptions` 的 11 个 JSON 键 ────────────────────
// 修前这批键在 AI 契约里根本不存在（经 AI 入口被静默 strip），故没有任何维度；
// 接入后必须能度量「NL 点名了某个 vxe 能力，模型是否真的declared 了它」。
export const VXE_JSON_KEYS = Object.freeze([
  'showFooter',
  'footerData',
  'exportConfig',
  'toolbarConfig',
  'columnConfig',
  'keepSource',
  'keyboardConfig',
  'mouseConfig',
  'validConfig',
  'seqConfig',
  'printConfig',
])

/**
 * `true` 与运行时的展开形态等价 —— 单一事实源是 core
 * `vxe-engine/build-grid-config.ts`：toolbarConfig:true → {export,refresh,custom}；
 * exportConfig / printConfig:true → {}。不投影会把两种合法写法判成理解失败。
 */
const VXE_TRUE_EXPANSION = Object.freeze({
  toolbarConfig: Object.freeze({ export: true, refresh: true, custom: true }),
  exportConfig: Object.freeze({}),
  printConfig: Object.freeze({}),
})

function projectVxeOption(key, value) {
  if (value === true && Object.prototype.hasOwnProperty.call(VXE_TRUE_EXPANSION, key)) {
    return VXE_TRUE_EXPANSION[key]
  }
  return value ?? null
}

/**
 * vxe 配置键的等值判定：**只比 gold 声明了的键**（NL 没点名的不惩罚，
 * 与 reactions / isHidden / mergeConfig 同规）。逐键投影后深比较。
 */
export function vxeConfigEqual(gold, pred) {
  const g = gold.tableOptions ?? {}
  const p = pred.tableOptions ?? {}
  return VXE_JSON_KEYS.every(
    (k) => g[k] === undefined || eq(projectVxeOption(k, g[k]), projectVxeOption(k, p[k]))
  )
}

export function f1(goldSet, predSet) {  const tp = [...goldSet].filter((x) => predSet.has(x)).length
  const fp = predSet.size - tp
  const fn = goldSet.size - tp
  const precision = tp + fp === 0 ? 1 : tp / (tp + fp)
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn)
  const score = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall)
  return { precision, recall, f1: score }
}

function fieldMap(config) {
  const m = new Map()
  for (const f of config.fields) m.set(f.prop, f)
  return m
}

function sharedFields(gold, pred) {
  const pm = fieldMap(pred)
  return gold.fields.filter((f) => pm.has(f.prop)).map((f) => ({ g: f, p: pm.get(f.prop) }))
}

/**
 * 嵌套对象容器（P1-3 第二期）：带非空 `children` 的字段。它**不渲染控件**，只是整行
 * 标题，故 `formtype` / 三面归属对它没有控制语义 —— 三个判据都跳过它，改由
 * `fieldChildren` 判结构。不跳过的话，gold 按 prompt 教学省略 `formtype`（容器无控件），
 * 而解析后的 pred 会被 Zod 默认填成 `"Input"`，完美答案也会被判负。
 */
const isNestedContainer = (f) => Array.isArray(f?.children) && f.children.length > 0

// ── en 腿：可译文本按「结构身份」归一（P0-4 / Ruler：+en-text-agnostic-v1）──
//
// gold 语料是中文，en 腿的 pred 是英文 —— `dataOptions.label` / 列 `label` /
// `tableBtns.name` 这些**必然被翻译**的文案，字面比较测的是「翻译策略」而不是
// 「懂不懂需求」。实测（2026-11-10，deepseek-flash dump）：en 的 dataOptions
// 只有 4/96，而同一批行里 prop 对齐率 76.8% —— 失败样本几乎全是
// gold `[{label:'启用',value:1}]` vs pred `[{label:'enabled',value:1}]`。
//
// 做法：不关闭比较，而是把 pred 的文案**按结构身份**改写成 gold 的写法，再走既有
// 判据。身份键是结构本身 —— 字段 prop、选项层级/顺序、列的 prop、按钮的
// actionType/code。结构一旦不同（少一个选项、多一列、换 actionType），投影无能为力，
// 照样判负。这样 en 腿量的是「结构与行为」，文本差异不背锅。
//
// zh 腿（门禁语言）**不启用**：那里 gold 与 pred 都是中文，文案就是契约的一部分。
const TEXT_LABEL_KEYS = ['label', 'labelKey']

/** 选项树按位置对齐后改写文案；层级/顺序/个数不同 = 结构差异，原样留给深等值判负。 */
function projectOptionLabels(goldOpts, predOpts) {
  if (!Array.isArray(goldOpts) || !Array.isArray(predOpts) || goldOpts.length !== predOpts.length) return
  for (let i = 0; i < goldOpts.length; i++) {
    const g = goldOpts[i]
    const p = predOpts[i]
    if (!g || !p || typeof g !== 'object' || typeof p !== 'object') continue
    for (const k of TEXT_LABEL_KEYS) if (g[k] !== undefined) p[k] = g[k]
    projectOptionLabels(g.children, p.children)
  }
}

/** 字段级文案：label/labelKey、dataOptions、reactions 的提示与联动选项。 */
function projectFieldText(g, p) {
  if (!g || !p) return
  if (g.labelKey !== undefined) p.labelKey = g.labelKey
  else if (g.label !== undefined) p.label = g.label
  projectOptionLabels(g.dataOptions, p.dataOptions)
  if (Array.isArray(g.reactions) && Array.isArray(p.reactions) && g.reactions.length === p.reactions.length) {
    for (let i = 0; i < g.reactions.length; i++) {
      const gr = g.reactions[i] ?? {}
      const pr = p.reactions[i] ?? {}
      if (gr.prompt !== undefined) pr.prompt = gr.prompt
      projectOptionLabels(gr.fulfill?.dataOptions, pr.fulfill?.dataOptions)
    }
  }
}

/** 显式列：按 prop 找到 gold 的同一列（含派生列），只改文案与选项标签。 */
function projectColumnText(gold, pred) {
  const byProp = new Map()
  const collect = (cols) => {
    for (const c of cols ?? []) {
      if (!c || typeof c !== 'object') continue
      if (c.prop !== undefined) byProp.set(c.prop, c)
      if (Array.isArray(c.groups)) collect(c.groups)
      if (Array.isArray(c.expandConfig?.fields)) collect(c.expandConfig.fields)
    }
  }
  collect(resolveColumns(gold))
  const walk = (cols, goldCols) => {
    ;(cols ?? []).forEach((p, i) => {
      if (!p || typeof p !== 'object') return
      // 数据列按 prop 认身份；分组表头没有 prop，只能按同一层级的位置对齐
      // （位置本身是 columns 维度的结构契约，位置变了照样判负）。
      const g =
        (p.prop !== undefined ? byProp.get(p.prop) : undefined) ??
        (Array.isArray(goldCols) && goldCols[i]?.prop === undefined ? goldCols[i] : undefined)
      if (g) {
        if (g.labelKey !== undefined) p.labelKey = g.labelKey
        else if (g.label !== undefined) p.label = g.label
        projectOptionLabels(g.dataOptions, p.dataOptions)
        if (g.editRender && p.editRender) projectOptionLabels(g.editRender.options, p.editRender.options)
      }
      if (Array.isArray(p.groups)) walk(p.groups, g?.groups)
    })
  }
  // 没有 prop 的分组表头只能按位置对齐。用 gold **原始** columns（存在时）而不是
  // resolveColumns 的结果：后者会前置注入展开列，位置会整体偏移一格。
  const goldCols = Array.isArray(gold?.columns) && gold.columns.length ? gold.columns : resolveColumns(gold)
  walk(pred.columns, goldCols)
}

/** 顶层展开区：fields 逐位对齐后改 label / 选项标签（title 本就不测量）。 */
function projectExpandFields(g, p) {
  if (!g || !p || !Array.isArray(g.fields) || !Array.isArray(p.fields) || g.fields.length !== p.fields.length) return
  for (let i = 0; i < g.fields.length; i++) {
    const gf = g.fields[i] ?? {}
    const pf = p.fields[i] ?? {}
    if (gf.label !== undefined) pf.label = gf.label
    projectOptionLabels(gf.dataOptions, pf.dataOptions)
  }
}

/**
 * 按钮文案按行为键对齐：`actionType|code|action` 是行为契约（译不动），name 才是可译文案。
 * 键完全相同的按钮两两配对；键不同 ⟹ 行为契约已错，投影不动它，交给判定翻红。
 */
function projectButtonNames(goldBtns, predBtns) {
  if (!Array.isArray(goldBtns) || !Array.isArray(predBtns) || goldBtns.length !== predBtns.length) return
  const keyOf = (b) => `${b?.actionType ?? ''}|${b?.action ?? ''}|${b?.code ?? ''}`
  const g = [...goldBtns].sort((a, b) => keyOf(a).localeCompare(keyOf(b)))
  const p = [...predBtns].sort((a, b) => keyOf(a).localeCompare(keyOf(b)))
  for (let i = 0; i < g.length; i++) {
    if (g[i]?.name !== undefined && p[i]) p[i].name = g[i].name
  }
}

/** 行操作列：gold 显式声明时按位置对齐；gold 省略（组件按 actions 派生中文名）时按 action/type 回填。 */
function projectOperationColumn(g, p) {
  const oc = p?.operationColumn
  if (!oc || oc === false || !Array.isArray(oc.btns)) return
  const gBtns = Array.isArray(g?.operationColumn?.btns) ? g.operationColumn.btns : null
  if (gBtns && gBtns.length === oc.btns.length) {
    for (let i = 0; i < gBtns.length; i++) if (gBtns[i]?.name !== undefined) oc.btns[i].name = gBtns[i].name
    return
  }
  if (!gBtns) {
    for (const b of oc.btns) {
      const label = ROW_ACTION_LABEL[b?.action ?? b?.type]
      if (label) b.name = label
    }
  }
}

/** 分组容器的组名（key 是身份，label/labelKey/description 是可译文案）。 */
function projectFormLayoutText(g, p) {
  const gl = g?.formLayout?.layout ?? g?.layout
  const pl = p?.formLayout?.layout ?? p?.layout
  if (!gl || !pl) return
  if (gl.defaultLabel !== undefined) pl.defaultLabel = gl.defaultLabel
  if (!Array.isArray(gl.groups) || !Array.isArray(pl.groups)) return
  const byKey = new Map(gl.groups.map((x) => [x?.key, x]))
  for (const pg of pl.groups) {
    const gg = byKey.get(pg?.key)
    if (!gg) continue
    if (gg.labelKey !== undefined) pg.labelKey = gg.labelKey
    else if (gg.label !== undefined) pg.label = gg.label
    if (gg.description !== undefined) pg.description = gg.description
  }
}

/** 弹窗底栏按钮：key 与 gold 相同时按位置改文案（`action|type|permissionValue` 是行为契约）。 */
function projectDialogButtonNames(g, p) {
  const gd = g?.dialogs ?? {}
  const pd = p?.dialogs ?? {}
  for (const k of Object.keys(gd)) {
    const gb = gd[k]?.configBtn
    const pb = pd[k]?.configBtn
    if (!Array.isArray(gb) || !Array.isArray(pb) || gb.length !== pb.length) continue
    for (let i = 0; i < gb.length; i++) if (gb[i]?.name !== undefined && pb[i]) pb[i].name = gb[i].name
  }
}

/**
 * en 腿的统一投影入口（`scoreAll` / `describeDimMiss` 共用，保证
 * `want === got ⟺ pass` 的不变量在英文腿也成立）。只改 pred 的可译文案，不动结构。
 */
export function projectTranslatableText(gold, pred) {
  const p = cloneDeep(pred)
  const goldFields = new Map((gold?.fields ?? []).map((f) => [f.prop, f]))
  for (const pf of p?.fields ?? []) {
    const gf = goldFields.get(pf?.prop)
    if (gf) projectFieldText(gf, pf)
  }
  projectColumnText(gold, p)
  projectExpandFields(gold?.expandConfig, p?.expandConfig)
  projectButtonNames(gold?.tableBtns, p?.tableBtns)
  projectOperationColumn(gold, p)
  projectDialogButtonNames(gold, p)
  projectFormLayoutText(gold, p)
  return p
}

// ── 维度判定（pass: (gold, pred) => boolean）─────────────────────────────────

/**
 * 为什么空交集必须判负（AN-01 修正）
 *
 * `[].every(...)` 恒为 true。旧写法让「模型把 prop 全写错 / 一个都没对上」的行在
 * formtype / membership 两个维度上白拿 pass —— 维度率被系统性抬高，且与 propSet 的
 * 判定自相矛盾（同一行 propSet 已经判负）。这不是保守宽松，是**真空真**。
 * 维度仍然 applicable（gold 确实用了它），只是这一行**一个都没命中** = 未命中。
 */
function formtypeEqual(gold, pred) {
  const shared = sharedFields(gold, pred).filter(({ g }) => !isNestedContainer(g))
  return shared.length > 0 && shared.every(({ g, p }) => g.formtype === p.formtype)
}

function membershipEqual(gold, pred) {
  const shared = sharedFields(gold, pred).filter(({ g }) => !isNestedContainer(g))
  return (
    shared.length > 0 &&
    shared.every(({ g, p }) => g.inQuery === p.inQuery && g.inTable === p.inTable && g.inForm === p.inForm)
  )
}

/**
 * 嵌套对象容器结构（P1-3 第二期）：gold 每个带 `children` 的字段，pred 同名字段必须也是
 * 容器，且子字段的 **prop 序列**逐位相等（顺序即渲染顺序），gold 声明了 `formtype` 的子字段
 * 还要同名同型。子字段是相对 prop（`city` 绑定 `address.city`），与顶层字段命名空间不冲突，
 * 故不需要经 `alignFields` 改名。
 *
 * 判据 gold 驱动（与 reactions/isHidden 同规）：gold 没写 `children` 的字段，pred 自作主张
 * 加容器不追责 —— NL 没锁它。
 */
function fieldChildrenEqual(gold, pred) {
  const pm = fieldMap(pred)
  for (const f of gold.fields) {
    if (!isNestedContainer(f)) continue
    const pf = pm.get(f.prop)
    if (!pf || !isNestedContainer(pf)) return false
    const gc = f.children
    const pc = pf.children
    if (gc.length !== pc.length) return false
    for (let i = 0; i < gc.length; i++) {
      if (gc[i].prop !== pc[i].prop) return false
      if (gc[i].formtype !== undefined && gc[i].formtype !== pc[i].formtype) return false
    }
  }
  return true
}

/** tableBtns 的比较键元素（排序多重集）：name + 归一化 code（左右）+ actionType。
 *  抽成单源，判定（tableBtnsEqual）与诊断输出（describeDimMiss）复用同一套键，不会漂移。 */
const tableBtnKeyParts = (c) =>
  (c.tableBtns || []).map((b) => `${b.name}|${b.code ?? 1}|${b.actionType ?? ''}`).sort()

/** 不止比 code：name + 归一化后 code（左右）+ actionType 的多重集相等。 */
function tableBtnsEqual(gold, pred) {
  return tableBtnKeyParts(gold).join(',,') === tableBtnKeyParts(pred).join(',,')
}

/**
 * AI-27 收进 AI 契约、并逐键转发到弹窗的**底座数据键**（`dialogsEqual` 只比这批）。
 * 见 `dialogsEqual` 头注：前 AI-27 时代的 `width`/`isDraggable`/… 刻意不在列。
 */
const DIALOG_BASE_KEYS = [
  'showClose', 'destroyOnClose', 'modal', 'closeOnClickModal',
  'closeOnPressEscape', 'hiddenFullBtn', 'appendTo', 'cacheKey',
]

/**
 * 声明式底栏按钮的可比投影：`name|type|action|permissionValue`。
 * 不比 `click` —— 它是函数值，AI 契约里根本不存在（运行时按 `action` 现场装配），
 */
function normDialogBtns(btns) {
  return (btns ?? [])
    .map((b) => `${b?.name ?? ''}|${b?.type ?? ''}|${b?.action ?? ''}|${b?.permissionValue ?? ''}`)
    .join(',,')
}

/**
 * dialog key 是**作者自选的标识符**，不是 NL 能推断的内容 —— 与字段 `prop` 同理，
 * 身份应该由「谁打开它」决定：同一个按钮（按 `name`）在 gold 指向 `detail`、在 pred 指向
 * `view`，是**同一个弹窗**（191 就是这么被判负的）。这里把这层身份对齐补上。
 *
 * 三个来源的按钮都算：
 *   - `toolbarBtns` / `tableBtns` / `operationColumn.btns` 的 `{name, dialogKey}`；
 *   - 从 `actions` **派生**的内置行/表头按钮（add/edit/view）—— 它们的 dialogKey 就是动作键。
 *
 * 只在「双向都不冲突」时重映射：pred 的键若在 gold 里已被占用、或 gold 的键在 pred 里已存在，
 * 说明不是同一件事，宁可不动（把猜测失败留给判定去判负）。
 */
function dialogKeyByButtonName(config) {
  const m = new Map()
  const btns = [
    ...(config?.toolbarBtns ?? []),
    ...(config?.tableBtns ?? []),
    ...(config?.operationColumn?.btns ?? []),
  ]
  for (const b of btns) {
    if (!b || typeof b.name !== 'string') continue
    const key = typeof b.dialogKey === 'string' ? b.dialogKey : b.name
    if (!m.has(b.name)) m.set(b.name, key)
  }
  return m
}

/**
 * 页面是否走 **legacy 弹窗派生** —— 逐字镜像 `render-plan` 的 `anyRenders`：
 * `dialogs` 只有**非空 record** 才算声明（`dialogs: {}` 等同省略），而
 * `toolbarBtns` / `tableBtns` / `operationColumn` 只看是否出现（`[]` / `false`
 * 也算显式交出按钮面，此时即使没写 `dialogs` 也不会退回 legacy）。
 */
function usesLegacyDialogMode(cfg) {
  const d = cfg?.dialogs
  const hasDialogs = !!d && typeof d === 'object' && !Array.isArray(d) && Object.keys(d).length > 0
  const hasButtonSurface =
    cfg?.toolbarBtns !== undefined || cfg?.tableBtns !== undefined || cfg?.operationColumn !== undefined
  return !hasDialogs && !hasButtonSurface
}

/**
 * legacy 派生弹窗 —— 镜像三端 `normalizedDialogs`：`schema.dialogFormItems`
 * （= `inForm !== false` 字段）+ `actions`（默认 `['add','edit','delete']`）派生
 * add/edit/view。生成器在 legacy 模式下同样只在这两个条件同时成立时才发弹窗。
 */
function legacyDerivedDialogs(cfg) {
  const formFields = (cfg?.fields ?? []).filter((f) => f && f.inForm !== false)
  const actions = cfg?.actions?.length ? cfg.actions : ['add', 'edit', 'delete']
  const hasDialogAction = actions.some((a) => a === 'add' || a === 'edit' || a === 'view')
  if (!formFields.length || !hasDialogAction) return {}
  const formItems = formFields.map((f) => ({ prop: f.prop }))
  const out = {}
  if (actions.includes('add')) out.add = { title: '新增', formItems }
  if (actions.includes('edit')) out.edit = { title: '编辑', formItems }
  if (actions.includes('view')) out.view = { title: '查看', isHiddenFooter: true, formItems }
  return out
}

/**
 * 配置的**有效弹窗视图** —— 忠实镜像三端 `normalizedDialogs` 与 `structured-generator`：
 *
 * - **显式模式**（`dialogs` 非空，或声明了按钮面）：条目**原样**。生成器只在
 *   `dlg.formItems` 真声明时才拷贝，运行时也只把这些条目交给弹窗 ——
 *   「声明了 `dialogs.add` 却没写 `formItems`」渲染出的是一个**空弹窗**；
 *   `hasCustomRender` 是唯一例外（弹窗体由宿主 render 提供）。
 * - **legacy 模式**：由 `inForm !== false` 字段 + `actions` 派生 add/edit/view。
 *
 * 尺子此前把「省略 formItems ⟹ 按字段派生」当成两侧同规的渲染期事实（P12 复核），
 * 那是错的：三端 `normalizedDialogs` 都是 `if (props.schema.dialogs) return props.schema.dialogs`
 * 原样返回，生成器也从不回填。那个建模给「声明了弹窗但没写表单」的白卷判对，并把
 * gold 语料自身的同类错误（`12-role-form-layout`）合法化。派生只发生在 legacy 模式。
 */
function effectiveDialogs(cfg) {
  if (usesLegacyDialogMode(cfg)) return legacyDerivedDialogs(cfg)
  return cfg?.dialogs ?? {}
}

/** gold 自己的有效视图（gold 声明了 dialogs ⟹ 恒为显式模式，即原样）。 */
function goldDialogsView(gold) {
  return effectiveDialogs(gold)
}

/**
 * pred 的 dialogs 在 gold 命名空间下的**有效视图**：
 *   1. 按按钮名重映射 pred 自选的 dialog key（见上；legacy 模式的键本就固定为 add/edit/view）；
 *   2. legacy 模式下 pred 的派生弹窗按同一套键名参与比较。
 * 显式模式下**不做任何回填**：pred 没声明 `dialogs[k]` 就是没有这个弹窗
 * （入口按钮点了打不开），不能靠字段表替它补出表单项。
 */
function predDialogsView(gold, pred) {
  const gd = gold.dialogs ?? {}
  const gKeys = new Set(Object.keys(gd))
  const pRaw = effectiveDialogs(pred)
  const pKeys = new Set(Object.keys(pRaw))
  const remap = new Map()
  const gNames = dialogKeyByButtonName(gold)
  const pNames = dialogKeyByButtonName(pred)
  for (const [name, gKey] of gNames) {
    const pKey = pNames.get(name)
    if (pKey === undefined || pKey === gKey) continue
    if (gKeys.has(pKey) || pKeys.has(gKey)) continue
    remap.set(pKey, gKey)
  }
  const out = {}
  for (const [k, v] of Object.entries(pRaw)) out[remap.get(k) ?? k] = v
  return out
}

/**
 * 每个 gold 声明的 dialog：formItems prop 集合相等 ∧ **AI-27 的底座数据键/声明式底栏**相等。
 *
 * 为什么把底座键并进本维度而不是新开一个维度：新维度会改 applicable 分母与 `byDimension`
 * 基线键（须等一次夜间跑批才能重定基线，本地无法验证），而 AI-27 收的这批键**语义上就是
 * 「这个 dialog 配置对了没有」的一部分** —— 同一个 `dialogs` 意图，两半判据。故并进来：
 * 分母不变、既有基线键不变、既有语料（无一例声明这批键）判据不变。
 *
 * 比法（gold 驱动，与 isHidden/reactions/fieldSpan 同规）：gold 声明了哪个键就比哪个，
 * gold 没锁的键 pred 多写/少写不追责。**key 集合不再要求双向相等**（2026-10-27 修正）：
 * 那段相等检查与本函数自己的注释（「pred 多写不追责」）自相矛盾，且把「key 名自选」
 * （191 的 detail vs view）与「派生弹窗」（187 省略 dialogs.edit）两件都不是模型错的事
 * 判成 miss。`width` 等**前 AI-27 时代**的键**刻意不在此列** —— 它们本就由硬编码转发
 * （不属本次收缩范围），收进来会顺手改掉 `12-role-form-layout` 的判定并动到既有维度基线，
 * 把两件事混成一件。这条边界是**故意的**，不是遗漏。
 */
function dialogsEqual(gold, pred) {
  const gd = goldDialogsView(gold)
  const pd = predDialogsView(gold, pred)
  for (const k of Object.keys(gd)) {
    const g = gd[k] ?? {}
    const p = pd[k]
    if (p === undefined) return false
    const gi = (g.formItems ?? []).map((f) => f.prop).sort()
    const pi = (p.formItems ?? []).map((f) => f.prop).sort()
    if (gi.join(',') !== pi.join(',')) return false
    for (const key of DIALOG_BASE_KEYS) {
      if (g[key] === undefined) continue
      if (!eq(g[key], p[key])) return false
    }
    if (g.configBtn) {
      if (normDialogBtns(g.configBtn) !== normDialogBtns(p.configBtn)) return false
    }
  }
  return true
}

/** 行操作列的行按钮 name（排序）—— 判定与诊断同源。 */
const rowBtnNames = (o) => (o?.btns ?? []).map((b) => b.name).sort()

/**
 * 组件 es-crud-page `normalizedOperationColumn` 的判定镜像。
 *
 * 关键：配置**省略** operationColumn 时，组件并非「无操作列」，而是按 actions 自动派生行按钮
 * （view→查看 / edit→编辑 / delete→删除；无任何行动作则整列关闭 false）。所以「省略 operationColumn
 * + actions=[add,edit,delete]」与「显式 operationColumn.btns=[编辑,删除]」渲染出**同一组行按钮**。
 * 旧 operationColumnEqual 把 `undefined` 当空集，会把前者（正确的极简配置）误判为 miss —— 这是库默认
 * 未被判定建模的老问题，与 inQuery 默认陷阱同构。这里改为比较**有效行按钮集**（库默认→scorer，非 overfit）。
 * 自定义行按钮（如示例 TicketManage 的「处理/关闭」）不在 actions 派生范围内，模型省略它们仍会正确判负。
 */
const ROW_ACTION_LABEL = { view: '查看', edit: '编辑', delete: '删除' }
function effectiveRowBtns(cfg) {
  const oc = cfg.operationColumn
  if (oc === false) return { disabled: true, names: [] }
  if (oc !== undefined) return { disabled: false, names: rowBtnNames(oc) }
  // 省略 → 镜像组件按 actions 派生（无行动作时组件返回 false=整列关闭）。
  const actions = cfg.actions ?? ['add', 'edit', 'delete']
  const names = ['view', 'edit', 'delete'].filter((a) => actions.includes(a)).map((a) => ROW_ACTION_LABEL[a])
  return names.length ? { disabled: false, names: names.sort() } : { disabled: true, names: [] }
}

/** 比较**有效**行按钮集：关闭态须一致，行按钮 name 集须相等（结构意图，不逐一比样式）。 */
function operationColumnEqual(gold, pred) {
  const g = effectiveRowBtns(gold)
  const p = effectiveRowBtns(pred)
  return g.disabled === p.disabled && g.names.join(',') === p.names.join(',')
}

/**
 * 深等值维度（columns / treeConfig / editConfig）的投影 —— 与 `eq()` **同源**：
 * 直接印 `canon()` 规范化后的 JSON，故两侧字符串相等 ⟺ `eq()` 为真，不存在
 * 「打印器只取子集、日志说两侧相同却报 miss」的空隙。
 *
 * 为什么不再手写可读摘要：这三个维度的判据是**整对象深等值**，任何手写摘要都必然漏键，
 * 一漏就在日志里制造「want === got 却是 miss」的矛盾（2026-10-22 全量跑批实测，
 * `101-schedule-date-edit-vue3` 的 editConfig 就是这样）。可读性让位于忠实性：
 * 诊断的价值在于**能定位**，不在于短。
 */
const canonicalView = (v) => (v === undefined || v === null ? '（未配置）' : JSON.stringify(canon(v)))

/**
 * `dialogs` 维度的投影 —— 与 `dialogsEqual` **逐半同源**：dialog key 集合、每个 dialog 的
 * formItems prop 集合、gold 声明的底座键（`DIALOG_BASE_KEYS`）、gold 声明了 `configBtn` 时的
 * 声明式底栏投影（`normDialogBtns`）。
 *
 * 底座键与底栏都按 **gold 门控**打印（gold 没锁的键 pred 多写不追责），因此
 * `want === got` 当且仅当 `dialogsEqual` 为真；同时也把「模型把 showClose 写反 / 把
 * confirm 写成 cancel」这类真实 miss 从「一行无声的维度名」变成可读证据。
 */
function dialogsView(gold, cfg) {
  const gd = goldDialogsView(gold)
  // 与 dialogsEqual 同源：key 对齐 + 有效弹窗视图（legacy 派生 / 显式原样）才是判定依据。
  const cd = predDialogsView(gold, cfg)
  const keys = [...new Set([...Object.keys(gd), ...Object.keys(cd)])].sort()
  if (!keys.length) return '（未配置）'
  const one = (d, k) => {
    if (!(k in d)) return `${k}:（缺）`
    const it = d[k] ?? {}
    const g = gd[k] ?? {}
    const props = (it.formItems ?? []).map((f) => f.prop).sort().join(',')
    const base = DIALOG_BASE_KEYS.filter((key) => g[key] !== undefined)
      .map((key) => `${key}=${JSON.stringify(canon(it[key]))}`)
      .join(',')
    const btns = g.configBtn !== undefined ? ` btn[${normDialogBtns(it.configBtn)}]` : ''
    return `${k}:[${props}]${base ? `{${base}}` : ''}${btns}`
  }
  return keys.map((k) => one(cd, k)).join(' ; ')
}

/**
 * 结构化维度（tableBtns / operationColumn / dialogs / treeConfig / editConfig / columns /
 * expandConfig）的「期望 vs 实得」键 —— 供 eval 诊断输出。
 *
 * **不变量：`want === got` 当且仅当该维度 pass。** 每个分支都必须与对应 pass() 同源
 * （复用同一套键函数，或直接印 `canon()` 的深等值投影）；`scripts/eval/scorers.test.mjs`
 * 里有一整节双向断言钉住它 —— 这条不变量是诊断可信度的全部依据，破一次就有 60+ 条
 * 真实 miss 不可定位。
 */
export function describeDimMiss(dim, gold, pred, opts = {}) {
  // 与 scoreAll 同源：先按 label 身份把 pred 的命名空间改写成 gold 的，再投影。
  // 否则 label 身份下 pass 了、日志却打出两边不同的 prop，不变量当场失效。
  pred = normalizePredForCompare(gold, pred, opts).pred
  // 与 scoreAll 同源：en 腿的可译文案投影也必须在诊断里生效，否则
  // 「pass 了却打出两边不同的文案」会让 want===got ⟺ pass 的不变量失真。
  if (opts.textAgnostic) pred = projectTranslatableText(gold, pred)
  if (dim === 'tableBtns') {
    const show = (c) => tableBtnKeyParts(c).join(' · ') || '（无）'
    return { want: show(gold), got: show(pred) }
  }
  if (dim === 'operationColumn') {
    // 显示**有效**行按钮集（镜像组件派生），与 operationColumnEqual 同源 → want===got 当且仅当 pass。
    const show = (c) => {
      const e = effectiveRowBtns(c)
      if (e.disabled) return 'false（关闭操作列）'
      return e.names.join(' · ') || '（无行按钮）'
    }
    return { want: show(gold), got: show(pred) }
  }
  if (dim === 'dialogs') {
    return { want: dialogsView(gold, gold), got: dialogsView(gold, pred) }
  }
  if (dim === 'treeConfig') {
    return { want: canonicalView(projectTreeConfig(gold.treeConfig)), got: canonicalView(projectTreeConfig(pred.treeConfig)) }
  }
  if (dim === 'editConfig') {
    // 与 editConfig 维度同源：填默认值 + 装饰键豁免后的副本才是判定依据。
    const proj = projectEditConfig(gold.tableOptions?.editConfig, pred.tableOptions?.editConfig)
    return { want: canonicalView(proj.gold), got: canonicalView(proj.pred) }
  }
  if (dim === 'columns') {
    // 与 columns 维度同源：省略即派生、展开列位置不测量、装饰键豁免后的视图才是判定依据。
    const proj = projectColumnSet(gold, pred)
    return { want: canonicalView(proj.gold), got: canonicalView(proj.pred) }
  }
  if (dim === 'expandConfig') {
    const proj = projectExpandConfig(gold.expandConfig, pred.expandConfig)
    return { want: canonicalView(proj.gold), got: canonicalView(proj.pred) }
  }
  if (dim === 'isHidden' || dim === 'reactions') {
    // 与 isHiddenEqual / reactionsEqual 同源：显示**规范化后 + 字面量身份归一后**的条件，
    // 否则「两套等价写法」或「两种码值指向同一选项」会让判正的行打出不同的 want/got。
    // 必须 gold 驱动（维度判据只对 gold 声明过的字段负责）——否则 pred 多挂一个 isHidden
    // 就会让判正的行 want≠got，不变量当场失效。
    const pm = fieldMap(pred)
    const { g: gc, p: pc, shared } = conditionPair(gold, pred)
    const want = {}
    const got = {}
    for (const f of gold.fields) {
      if (f[dim] === undefined) continue
      const pf = pm.get(f.prop)
      want[f.prop] = dim === 'isHidden' ? conditionView(f[dim], gc, shared) : reactionsView(f[dim], gc, shared)
      got[f.prop] =
        pf && pf[dim] !== undefined
          ? dim === 'isHidden'
            ? conditionView(pf[dim], pc, shared)
            : reactionsView(pf[dim], pc, shared)
          : '（无）'
    }
    return { want: canonicalView(want), got: canonicalView(got) }
  }
  if (dim === 'fieldChildren') {
    // 与 fieldChildrenEqual 同源：只展示 gold 声明过容器的字段，故判正的行 want===got。
    const pm = fieldMap(pred)
    const want = {}
    const got = {}
    for (const f of gold.fields) {
      if (!isNestedContainer(f)) continue
      want[f.prop] = f.children.map((c) => (c.formtype === undefined ? c.prop : `${c.prop}:${c.formtype}`))
      const pf = pm.get(f.prop)
      got[f.prop] = isNestedContainer(pf)
        ? pf.children.map((c) => (c.formtype === undefined ? c.prop : `${c.prop}:${c.formtype}`))
        : '（无）'
    }
    return { want: canonicalView(want), got: canonicalView(got) }
  }
  if (dim === 'defaultSort') {
    return {
      want: canonicalView(gold.tableOptions?.defaultSort),
      got: canonicalView(pred.tableOptions?.defaultSort),
    }
  }
  if (dim === 'vxeConfig') {
    // 与 vxeConfigEqual 同源：只比 gold 声明了的键，且两侧都先过 projectVxeOption
    // （`toolbarConfig:true` 与 `{export,refresh,custom}` 等价）。判正的行两边视图必同。
    const g = gold.tableOptions ?? {}
    const p = pred.tableOptions ?? {}
    const want = {}
    const got = {}
    for (const k of VXE_JSON_KEYS) {
      if (g[k] === undefined) continue
      want[k] = projectVxeOption(k, g[k])
      got[k] = p[k] === undefined ? '（无）' : projectVxeOption(k, p[k])
    }
    return { want: canonicalView(want), got: canonicalView(got) }
  }
  return null
}

function permissionsEqual(gold, pred) {
  return eq(gold.permissions ?? {}, pred.permissions ?? {})
}

/** gold 每个带 apiParams 的 field，pred 同名 field 必须有等值的 apiParams。 */
function apiParamsEqual(gold, pred) {
  const pm = fieldMap(pred)
  for (const f of gold.fields) {
    if (!f.apiParams) continue
    const pf = pm.get(f.prop)
    if (!pf || !pf.apiParams || !eq(f.apiParams, pf.apiParams)) return false
  }
  return true
}

/**
 * 选项**标签树**（AN-01）：只取 label/children，丢弃 value。
 *
 * 为什么不像 isHidden/reactions 那样整数组深等值：`value` 是**后端数据模型的约定**
 * （`draft` / `1` / `unpaid`…），NL 在中文语料里只给标签（「草稿/已发布」），
 * 让模型猜中 value 等于要求它读心；拿它判负会把「语义正确」的产物系统性打成 miss。
 * 但**只比 presence**又太弱（标签写错、漏项、层级拍平都能过）。
 *
 * 故取中间判据：标签树（含层级与顺序）必须一致；value 只校验**数量与唯一性**
 * （漏项/重复值是真错，具体取值不计）。这是本仓「可推断的才计分」的一贯边界。
 */
function optionLabelTree(opts) {
  return (opts ?? []).map((o) => [
    normalizeLabel(o.label),
    (o.children ?? []).length ? optionLabelTree(o.children) : null,
  ])
}

/** 展平后的 value 列表（含 children），仅用于计数与唯一性。 */
function optionValues(opts) {
  const out = []
  for (const o of opts ?? []) {
    out.push(o.value)
    if ((o.children ?? []).length) out.push(...optionValues(o.children))
  }
  return out
}

/** 展平后的选项对象（含 children），用于「value → 标签」的回查。 */
function flatOptions(opts) {
  const out = []
  for (const o of opts ?? []) {
    out.push(o)
    if ((o.children ?? []).length) out.push(...flatOptions(o.children))
  }
  return out
}

/** gold 每个挂 dataOptions 的字段，pred 同名字段必须有同标签树 + 同选项数的选项。 */
function dataOptionsEqual(gold, pred) {
  const pm = fieldMap(pred)
  let any = false
  for (const f of gold.fields) {
    if (!(f.dataOptions ?? []).length) continue
    any = true
    const pf = pm.get(f.prop)
    if (!pf || !(pf.dataOptions ?? []).length) return false
    if (!eq(optionLabelTree(f.dataOptions), optionLabelTree(pf.dataOptions))) return false
    const gv = optionValues(f.dataOptions)
    const pv = optionValues(pf.dataOptions)
    if (gv.length !== pv.length) return false
    if (new Set(pv.map(String)).size !== pv.length) return false
  }
  return any
}

function virtualScrollEqual(gold, pred) {
  const virt = (c) => c.tableOptions?.virtual === true
  const engine = (c) => c.tableOptions?.engine ?? 'default'
  return virt(gold) === virt(pred) && engine(gold) === engine(pred)
}

/** 后端响应字段映射：整对象等值（未声明 ≡ null）。仅当 gold 声明了非空映射时才 applicable。 */
function configTableOutEqual(gold, pred) {
  const g = gold.tableOptions?.configTableOut ?? null
  const p = pred.tableOptions?.configTableOut ?? null
  return eq(g, p)
}

/**
 * 声明式条件显隐：gold 每个带 `isHidden` 的 field，pred 同名 field 必须存在**且条件等值**。
 *
 * 「等值」= 先规范化到同一个范式（`canonCondition`，见其头注），再深比较。
 * 为什么不能直接深比较原始对象：schema 明确接受**两套等价写法** ——
 *   · 单条件 `{field,op,value}` 与表达式节点 `{op:[{var},value]}`；
 *   · 条件数组（语义 = AND）与 `{and:[…]}`。
 * 同一份需求，模型写哪一套都对；直接比原文会把「选了另一种合法写法」判成理解失败
 * （C 阶段 dump 里 115、121 两行正是如此）。
 *
 * 规范化**不**放宽行为契约：算子、取值、先后次序都照旧比 —— `eq` 写成 `ne`、
 * `value` 类型/顺序不符仍然判负（`scorers.test.mjs` 2c 的扰动逐条钉住这一点）。
 */
function isHiddenEqual(gold, pred) {
  const pm = fieldMap(pred)
  const { g: gc, p: pc, shared } = conditionPair(gold, pred)
  for (const f of gold.fields) {
    if (!f.isHidden) continue
    const pf = pm.get(f.prop)
    if (!pf || !pf.isHidden || !eq(conditionView(f.isHidden, gc, shared), conditionView(pf.isHidden, pc, shared))) return false
  }
  return true
}

/**
 * 字段联动（AI-07）：gold 每个带 `reactions` 的 field，pred 同名 field 必须存在**且联动规则等值**。
 *
 * 「等值」= 把 `fulfill.dataOptions` 换成与 `dataOptionsEqual` **同一条判据**再深比较：
 * 标签树（含层级与顺序）必须一致，value 只校验数量与唯一性。
 *
 * 为什么：`reactions` 里的 dataOptions 与字段级 dataOptions 是**同一种东西**（选项数组），
 * NL 只给标签（「登录失败/密码重置」），value 是后端数据模型的约定。125 行 gold 写
 * `loginFail`/`resetPwd`、模型写 `login_fail`/`password_reset`，语义一模一样，却被
 * 整数组深等值判负 —— 与字段级 dataOptions 曾经的问题完全同构（AN-01 已修，这一处漏了）。
 * `dependencies` / `when` / `required` / `disabled` / `value` 仍是行为契约：写错照旧判负
 * （`value`↔`dataOptions` 互换、`when` 谓词错、`dependencies` 缺项都算未命中）。
 * `dependencies` 的**顺序**不计（schema：「retrigger 的路径」是集合，片段腿一直按集合比，
 * 2026-10-29 对齐）；`when` 可省略的等价形态见 `reactionsView` 的 AI-51 归一。
 */
function reactionsEqual(gold, pred) {
  const pm = fieldMap(pred)
  const { g: gc, p: pc, shared } = conditionPair(gold, pred)
  for (const f of gold.fields) {
    if (!f.reactions) continue
    const pf = pm.get(f.prop)
    if (!pf || !pf.reactions) return false
    if (!eq(reactionsView(f.reactions, gc, shared), reactionsView(pf.reactions, pc, shared))) return false
  }
  return true
}

/**
 * reactions 的比较视图：`fulfill.dataOptions` → { 标签树, 选项数, 值是否互异 }，其余键原样。
 * 判据与 `dataOptionsEqual` 逐字一致（含「重复 value 判负」）。
 *
 * 2026-10-29：`when` / `fulfill.required` / `fulfill.disabled` / `fulfill.value` 四个表达式节点
 * 走 `conditionView`（与 isHidden 同一条视图）—— 它们的右操作数同样指向选项值，
 * 也同样是「options 与 dataOptions 是同一件事」的落点。134 行 gold `{== insuranceType "auto"}`、
 * 模型 `"car"`（两边标签都是「车险」）就是在这里被判负的。
 */
/**
 * `if(empty(X), '', X)` ≡ `X` —— 只对**文本类字段**成立（D3 / 128，ruler 段
 * `+reaction-value-empty-equiv-v1`）。
 *
 * 背景（128 行）：gold 写 `fulfill.value = {var:'storeName'}`，pred 写
 * `{ if: [ { empty: [ {var:'storeName'} ] }, '', {var:'storeName'} ] }` —— 两者在运行时
 * 对字符串字段都得「空」，差异只在 `undefined` 与 `''`，而表单模型两者都渲染为空。
 * 这是教学面自相矛盾（中文说「`var` 已含空值语义」，英文却要求套 `if(empty)`）造成的，
 * 不该由模型背。教学已在 D3 同批统一，尺子在这里跟上。
 *
 * **刻意只归一一类形态**：三参 `if`、条件恰为 `empty(X)`、空值分支是 `''`/`null`、
 * 回退分支**就是 X 本身**、且 X 是 `{var: 路径}`、该路径的 `formtype` ∈ 文本类。
 * 其余形态（数字字段、`X` 改成别的表达式、分支顺序颠倒）一概不归一 —— 数字字段上
 * `''` 与 `undefined` 在表单校验里不是同一件事，归一会把真错判成对。
 */
const EMPTY_GUARD_TEXT_FORMTYPES = new Set(['Input', 'Select', 'Radio', 'Autocomplete', 'TreeSelect', 'Cascader'])

function normalizeEmptyGuard(node, ctx) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return node
  const keys = Object.keys(node)
  if (keys.length !== 1 || keys[0] !== 'if') return node
  const args = node.if
  if (!Array.isArray(args) || args.length !== 3) return node
  const [cond, emptyBranch, fallback] = args
  if (emptyBranch !== '' && emptyBranch !== null) return node
  if (!cond || typeof cond !== 'object' || Array.isArray(cond)) return node
  const ck = Object.keys(cond)
  if (ck.length !== 1 || ck[0] !== 'empty') return node
  const tested = Array.isArray(cond.empty) && cond.empty.length === 1 ? cond.empty[0] : null
  const path = tested && typeof tested === 'object' && typeof tested.var === 'string' ? tested.var : null
  if (!path) return node
  if (!eq(tested, fallback)) return node
  if (!EMPTY_GUARD_TEXT_FORMTYPES.has(ctx.formtypes?.get(path))) return node
  return fallback
}

function reactionsView(reactions, ctx, shared) {
  return (reactions ?? []).map((r) => {
    const out = cloneDeep(r)
    const opts = out.fulfill?.dataOptions
    if (Array.isArray(opts)) {
      const vals = optionValues(opts)
      out.fulfill.dataOptions = {
        labels: optionLabelTree(opts),
        count: vals.length,
        unique: new Set(vals.map(String)).size === vals.length,
      }
    }
    // `dependencies` 只表示「哪些路径触发重算」，顺序无语义（schema 原话）。
    if (Array.isArray(out.dependencies)) out.dependencies = [...out.dependencies].sort()
    // 表达式节点（与 isHidden 同一条视图）：规范化 + 字面量按标签身份。
    for (const k of REACTION_EXPR_KEYS) {
      if (out[k] !== undefined) out[k] = conditionView(out[k], ctx, shared)
      if (out.fulfill?.[k] !== undefined) {
        // D3 / 128：`fulfill.value` 上的空值守卫先归一再走条件视图（顺序无关，二者互不干扰）。
        const raw = k === 'value' ? normalizeEmptyGuard(out.fulfill[k], ctx) : out.fulfill[k]
        out.fulfill[k] = conditionView(raw, ctx, shared)
      }
    }
    // AI-51 同规（与片段腿 canonReactionRule 逐字同源）：无 `when` + fulfill 只含布尔键
    // 且这些表达式彼此相同 ⟹ 运行时等价于 `{when: E, …}`。依据是 core `resolveReactionOverlay`
    // 的行为：无 `when` 的规则直接生效（ruleActive 缺省 true），再把布尔键当表达式求值；
    // 有 `when` 时 E 为假则不生效、静态值缺省即 false —— 两条路殊途同归。
    // CRUD 腿此前没跟这条，模型省 `when` 会被罚（片段腿早就不罚）。
    const f = out.fulfill ?? {}
    if (out.when === undefined && Object.keys(f).length > 0 && Object.keys(f).every((k) => REACTION_BOOL_KEYS.includes(k))) {
      const nodes = REACTION_BOOL_KEYS.filter((k) => f[k] !== undefined).map((k) => JSON.stringify(f[k]))
      if (nodes.length && nodes.every((n) => n === nodes[0])) out.when = JSON.parse(nodes[0])
    }
    return out
  })
}

/** reactions 里的表达式节点键：`when` 在外层，其余三个在 `fulfill` 里。 */
const REACTION_EXPR_KEYS = ['when', 'required', 'disabled', 'value']
/** `fulfill` 里求值为布尔的键（AI-51 的「等价格控」只涉及这两个）。 */
const REACTION_BOOL_KEYS = ['required', 'disabled']

const hasExtPoint = (f) => !!(f.render || f.formatter || f.permissionValue)

/** 该字段是否声明了列宽（查询面 querySpan 或表单面 formSpan）。 */
const hasFieldSpan = (f) => f.querySpan !== undefined || f.formSpan !== undefined

/**
 * 字段级列宽（AI-31③）：gold 每个声明了 `querySpan`/`formSpan` 的字段，pred 同名 field 必须
 * **完全等值**（含「gold 给了 pred 没给」= 未命中）。与 reactionsEqual/isHiddenEqual 同规：
 * gold 驱动——gold 未声明的字段，pred 多加/漏加 span 不追责（NL 没锁它）。
 */
function fieldSpanEqual(gold, pred) {
  const pm = fieldMap(pred)
  for (const f of gold.fields) {
    if (!hasFieldSpan(f)) continue
    const pf = pm.get(f.prop)
    if (!pf) return false
    if ((f.querySpan ?? null) !== (pf.querySpan ?? null)) return false
    if ((f.formSpan ?? null) !== (pf.formSpan ?? null)) return false
  }
  return true
}

/** mark-never-drop 的 LLM 侧对偶：gold 每个扩展点在 pred 同名 field 上必须也存在（不比内容）。 */
function extPointsEqual(gold, pred) {
  const pm = fieldMap(pred)
  for (const f of gold.fields) {
    for (const kind of ['render', 'formatter', 'permissionValue']) {
      if (f[kind]) {
        const pf = pm.get(f.prop)
        if (!pf || !pf[kind]) return false
      }
    }
  }
  return true
}

/**
 * 维度注册表。`applicable(gold)`=该 case 是否用到此维度；`pass(gold,pred)`=是否命中。
 * 恒 applicable 的维度（prop/formtype/membership/actions）承担基础 CRUD，其余按 gold 是否声明。
 */
export const CAPABILITY_SCORERS = [
  { key: 'propSet', applicable: () => true, pass: (g, p) => f1(new Set(g.fields.map((f) => f.prop)), new Set(p.fields.map((f) => f.prop))).f1 === 1 },
  { key: 'formtype', applicable: () => true, pass: formtypeEqual },
  { key: 'membership', applicable: () => true, pass: membershipEqual },
  { key: 'actions', applicable: () => true, pass: (g, p) => f1(new Set(g.actions), new Set(p.actions)).f1 === 1 },
  { key: 'tableBtns', applicable: (g) => !!(g.tableBtns && g.tableBtns.length), pass: tableBtnsEqual },
  { key: 'dialogs', applicable: (g) => !!(g.dialogs && Object.keys(g.dialogs).length), pass: dialogsEqual },
  { key: 'operationColumn', applicable: (g) => g.operationColumn !== undefined, pass: operationColumnEqual },
  { key: 'permissions', applicable: (g) => !!(g.permissions && Object.keys(g.permissions).length), pass: permissionsEqual },
  { key: 'apiParams', applicable: (g) => g.fields.some((f) => f.apiParams), pass: apiParamsEqual },
  { key: 'dataOptions', applicable: (g) => g.fields.some((f) => (f.dataOptions ?? []).length), pass: dataOptionsEqual },
  { key: 'i18n', applicable: (g) => g.i18n === true, pass: (g, p) => g.i18n === p.i18n },
  { key: 'formLayout', applicable: (g) => g.formLayout !== undefined, pass: (g, p) => eq(g.formLayout ?? null, p.formLayout ?? null) },
  // P1-3 第二期：嵌套对象容器（`children` 一层）。gold 含容器才适用。
  { key: 'fieldChildren', applicable: (g) => g.fields.some(isNestedContainer), pass: fieldChildrenEqual },
  {
    // 字段级列宽（AI-31③）：查询面 `querySpan` / 表单面 `formSpan` 的按字段等值。
    //
    // 为何单列一维：`formLayout.span` 曾是**幽灵键**（core 从不读，AI-31③ 已删），
    // 真正的列宽/列数由**字段**决定（生成器 buildFormItem 消费 querySpan/formSpan）。
    // 故 NL 里的「查询表单分 2 列 / 表单分 2 列」只能在字段级度量；若只删幽灵键而
    // 不立此维，那句 NL 需求会**无维度可量**（能力静默丢失，与「mark, never drop」相悖）。
    // 语义与 reactions/isHidden 同规：gold 驱动的**按字段等值**（gold 声明了 span 的字段，
    // pred 同名必须同值；gold 未声明的字段，pred 猜错免责）——仅当 gold 有任一字段声明时才 applicable。
    key: 'fieldSpan',
    applicable: (g) => g.fields.some(hasFieldSpan),
    pass: fieldSpanEqual,
  },
  { key: 'target', applicable: (g) => g.target !== 'vue3', pass: (g, p) => g.target === p.target },
  { key: 'mode', applicable: (g) => g.mode === 'sfc', pass: (g, p) => g.mode === p.mode },
  { key: 'virtualScroll', applicable: (g) => g.tableOptions?.virtual === true || ['virtual', 'vxe'].includes(g.tableOptions?.engine), pass: virtualScrollEqual },
  {
    key: 'configTableOut',
    applicable: (g) => !!(g.tableOptions?.configTableOut && Object.keys(g.tableOptions.configTableOut).length),
    pass: configTableOutEqual,
  },
  {
    key: 'isHidden',
    applicable: (g) => g.fields.some((f) => f.isHidden !== undefined),
    pass: isHiddenEqual,
  },
  {
    // 字段联动（AI-07）：整数组深等值。选项联动/必填/禁用/值回写都是行为契约，
    // 「写了 reactions 但 fulfillment 内容不对」不算命中。仅当 gold 声明时才 applicable。
    key: 'reactions',
    applicable: (g) => g.fields.some((f) => f.reactions !== undefined),
    pass: reactionsEqual,
  },
  {
    // 显式列逃生数组（AI-09 子项①）：投影后的整数组深等值。列序/多级表头/非字段列/
    // 权限码/单元格码值映射都是行为契约；纯布局常量（宽/对齐/固定/排序）按装饰键投影
    // ——**任一侧没写就不比较**，两侧都写才比值（见 projectColumns 的注释与 D15）。
    // 仅当 gold 声明非空 columns 时 applicable。
    key: 'columns',
    applicable: (g) => !!(g.columns && g.columns.length),
    pass: (g, p) => {
      const proj = projectColumnSet(g, p)
      return eq(proj.gold, proj.pred)
    },
  },
  {
    // 声明式行展开内容（AI-09 子项②）：投影后的整体深等值。字段序/字段标签是渲染契约；
    // 标题串属装饰键（与 columns 同规）。仅当 gold 声明时才 applicable。
    key: 'expandConfig',
    applicable: (g) => !!g.expandConfig,
    pass: (g, p) => {
      const proj = projectExpandConfig(g.expandConfig ?? null, p.expandConfig ?? null)
      return eq(proj.gold, proj.pred)
    },
  },
  {
    // 声明式树表（AI-09 子项③）：整体深等值。childrenField / expandAll 都是行为契约，
    // 「给了 treeConfig 但子键名或默认展开状态不对」不算命中。仅当 gold 声明时才 applicable。
    key: 'treeConfig',
    applicable: (g) => !!g.treeConfig,
    pass: (g, p) => eq(projectTreeConfig(g.treeConfig), projectTreeConfig(p.treeConfig)),
  },
  {
    // vxe 行内编辑开关（AI-09 子项④）：tableOptions.editConfig 按**投影**后等值。
    // trigger/mode/enabled 的**省略**等价于默认值（schema 与 prompt 都写明 click / cell；
    // vxe 的 isEnableConf 是 `enabled !== false`），show*/autoClear 是 NL 从不陈述的展示开关。
    // 其余键、以及 trigger/mode 的**取值**仍是行为契约：写错照旧判负。
    // （列级 editRender 已由 columns 维度整体深等覆盖。）仅当 gold 声明时才 applicable。
    key: 'editConfig',
    applicable: (g) => g.tableOptions?.editConfig != null,
    pass: (g, p) => {
      const proj = projectEditConfig(g.tableOptions?.editConfig, p.tableOptions?.editConfig)
      return eq(proj.gold ?? null, proj.pred ?? null)
    },
  },
  {
    // 声明式合并单元格（AI-23）：顶层 mergeConfig 整体深等值。rowsBy 的**列集合与顺序**都是
    // 渲染契约（前者决定哪几列合并、后者决定分组主轴），「给了 mergeConfig 但列不对/顺序反了」
    // 不算命中。仅当 gold 声明时才 applicable。
    key: 'mergeConfig',
    applicable: (g) => !!g.mergeConfig,
    pass: (g, p) => eq(g.mergeConfig ?? null, p.mergeConfig ?? null),
  },
  {
    // vxe 一等公民的 JSON 子集（AI-31）：gold 点名了哪些键，pred 就该同键同值。
    // 只比 gold 声明过的键（NL 没要求的不惩罚）；`true` 先投影成运行时展开形态，
    // 避免「true vs {export,refresh,custom}」这种同义写法被判负。
    // 仅当 gold 在 tableOptions 里写了这 11 键之一时才 applicable。
    key: 'vxeConfig',
    applicable: (g) => VXE_JSON_KEYS.some((k) => g.tableOptions?.[k] !== undefined),
    pass: vxeConfigEqual,
  },
  {
    // 首屏默认排序（AI-10/AN-10）：`tableOptions.defaultSort` 整体深等值。
    //
    // 为什么必须单列一维：它是**服务端排序契约**的种子（core 的 table-sort 由它播种首屏，
    // 并把 prop 译成请求参数 sortField/sortOrder），NL 里常被明说（「默认按发布时间倒序」，
    // 见 166）。此前它**没有任何维度**覆盖 —— 166 的头号需求模型漏写也照判满分，属
    // 「mark, never drop」缺口（本维在写 Ruler v3 测试矩阵时补上）。
    // 装饰键豁免不适用：`sortable`（列级可点）是 UI 能力，而 defaultSort 是行为契约。
    // 仅当 gold 声明时才 applicable（与 expandConfig/treeConfig/mergeConfig 同规）。
    key: 'defaultSort',
    applicable: (g) => !!g.tableOptions?.defaultSort,
    pass: (g, p) => eq(g.tableOptions?.defaultSort ?? null, p.tableOptions?.defaultSort ?? null),
  },
  { key: 'extPoints', applicable: (g) => g.fields.some(hasExtPoint), pass: extPointsEqual },
]

// ── 字段级 scorer（供 scoped 口径的 `维度:字段` token 使用）─────────────────────
// B2 的承重点：NL 常常只锁定「某一列」的某个属性（如「金额列用数值类型」），而不是
// 全表所有字段。粗粒度维度会把 NL 没提的字段也拖进 AND，又把欠定惩罚带回来。于是
// 对可按字段细化的维度，提供「只看这一个 prop」的判定；`pinnedDims` 里写 `formtype:amount`
// 即只记金额列的 formtype，status/createdAt 猜错不扣分（因为 NL 没锁它们）。
const memberAttrEqual = (attr, gold, pred, prop) => {
  const g = fieldMap(gold).get(prop)
  const p = fieldMap(pred).get(prop)
  return !!g && !!p && g[attr] === p[attr]
}
const FIELD_SCORERS = {
  formtype: (gold, pred, prop) => {
    const g = fieldMap(gold).get(prop)
    const p = fieldMap(pred).get(prop)
    return !!g && !!p && g.formtype === p.formtype
  },
  membership: (gold, pred, prop) => {
    const g = fieldMap(gold).get(prop)
    const p = fieldMap(pred).get(prop)
    return !!g && !!p && g.inQuery === p.inQuery && g.inTable === p.inTable && g.inForm === p.inForm
  },
  // membership 的三个分量，供「NL 只锁其一」的更细标注（如「查询条件不含头像」→ inQuery:avatar）。
  inQuery: (gold, pred, prop) => memberAttrEqual('inQuery', gold, pred, prop),
  inTable: (gold, pred, prop) => memberAttrEqual('inTable', gold, pred, prop),
  inForm: (gold, pred, prop) => memberAttrEqual('inForm', gold, pred, prop),
  extPoints: (gold, pred, prop) => {
    const g = fieldMap(gold).get(prop)
    const p = fieldMap(pred).get(prop)
    if (!g || !p) return false
    for (const kind of ['render', 'formatter', 'permissionValue']) if (g[kind] && !p[kind]) return false
    return true
  },
  apiParams: (gold, pred, prop) => {
    const g = fieldMap(gold).get(prop)
    const p = fieldMap(pred).get(prop)
    if (!g || !g.apiParams) return true // 该字段本就不要求 apiParams → 空钉即过
    return !!p && !!p.apiParams && eq(g.apiParams, p.apiParams)
  },
  dataOptions: (gold, pred, prop) => {
    const g = fieldMap(gold).get(prop)
    const p = fieldMap(pred).get(prop)
    if (!g || !(g.dataOptions ?? []).length) return true // 该字段本就不要求静态选项 → 空钉即过
    if (!p || !(p.dataOptions ?? []).length) return false
    // 与 dataOptionsEqual 同源判据：标签树 + 选项数量/唯一性（value 字面值不判，理由见函数头注）。
    if (!eq(optionLabelTree(g.dataOptions), optionLabelTree(p.dataOptions))) return false
    const gv = optionValues(g.dataOptions)
    const pv = optionValues(p.dataOptions)
    return gv.length === pv.length && new Set(pv.map(String)).size === pv.length
  },
  isHidden: (gold, pred, prop) => {
    const g = fieldMap(gold).get(prop)
    const p = fieldMap(pred).get(prop)
    if (!g || !g.isHidden) return true // 该字段本就不要求条件显隐 → 空钉即过
    if (!p || !p.isHidden) return false
    // 与 isHiddenEqual 同源判据：规范化 + 字面量身份（两套合法写法 / 两种码值等价）
    const { g: gc, p: pc, shared } = conditionPair(gold, pred)
    return eq(conditionView(g.isHidden, gc, shared), conditionView(p.isHidden, pc, shared))
  },
  reactions: (gold, pred, prop) => {
    const g = fieldMap(gold).get(prop)
    const p = fieldMap(pred).get(prop)
    if (!g || !g.reactions) return true // 该字段本就不要求联动 → 空钉即过
    if (!p || !p.reactions) return false
    // 与 reactionsEqual 同源：dataOptions 按「标签树 + 数量 + 唯一性」比，表达式节点走 conditionView
    const { g: gc, p: pc, shared } = conditionPair(gold, pred)
    return eq(reactionsView(g.reactions, gc, shared), reactionsView(p.reactions, pc, shared))
  },
}

/** 可按字段细化的维度名（`维度:字段` 的合法左半），供 check 校验标注合法性。 */
export const FIELD_SCORABLE_DIMS = Object.keys(FIELD_SCORERS)
/** 可整维度钉定的名（`维度` 的合法形态），供 check 校验标注合法性。 */
export const WHOLE_SCORABLE_DIMS = CAPABILITY_SCORERS.map((s) => s.key)

/** 解析一个 pinnedDims token：`formtype:amount` → {dim,field}；`actions` → {dim}。 */
export function parsePinnedDim(token) {
  const i = String(token).indexOf(':')
  return i === -1 ? { dim: token, field: undefined } : { dim: token.slice(0, i), field: token.slice(i + 1) }
}

/** 一个 pinnedDims token 是否合法：整维度须是 capability key；`维度:字段` 的维度须可字段细化。 */
export function isValidPinnedDim(token) {
  const { dim, field } = parsePinnedDim(token)
  return field === undefined ? WHOLE_SCORABLE_DIMS.includes(dim) : FIELD_SCORABLE_DIMS.includes(dim) && !!field
}

/** 对单个 pinnedDims token 判定命中（整维度走 CAPABILITY_SCORERS.pass；`维度:字段` 走 FIELD_SCORERS）。 */
function scoreDimension(gold, pred, token) {
  const { dim, field } = parsePinnedDim(token)
  if (field !== undefined) {
    const scorer = FIELD_SCORERS[dim]
    if (!scorer) throw new Error(`pinnedDims: 维度 "${dim}" 不支持字段级细化（可用：${FIELD_SCORABLE_DIMS.join(', ')}）`)
    return !!scorer(gold, pred, field)
  }
  const s = CAPABILITY_SCORERS.find((s) => s.key === dim)
  if (!s) throw new Error(`pinnedDims: 未知维度 "${dim}"（可用：${WHOLE_SCORABLE_DIMS.join(', ')}）`)
  return !!s.pass(gold, pred)
}

/**
 * 对一对 (gold, pred) 打分。返回 byCapability（条件打分）+ 向后兼容的明细分
 * （propF1 / attrAcc / attrMisses / actionsF1 / tableBtnsMatch）+ 三个合成分。
 *
 * `mask`（可选）= 该 case 的规格掩码 `{ pinnedDims?: string[] }`——NL 真正锁定的维度/字段
 * 清单。给了就只对这些 token 记 `exactIntentScoped`；没给则 scoped ≡ core（向后兼容）。
 * `fixedFields` 不在此参与打分（它只用于喂模型，见 eval-llm.mjs）。
 */
export function scoreAll(gold, pred, mask, opts = {}) {
  // Ruler v3 / R2：先按 label 身份把 pred 的字段命名空间改写成 gold 的，再走既有判定。
  // 单一改造点 —— 所有维度（含 fieldMap/sharedFields/深等值）都经这一份 pred。
  // `opts.identity === 'prop'` 供 en 腿（标签不可比）与历史复算使用。
  const { pred: alignedPred, align } = normalizePredForCompare(gold, pred, opts)
  // en 腿的第一道结构归一（L1 ①）：字段数与 formtype 序列逐位相等时，按位次把 prop
  // 命名改写成 gold 的（见 align.mjs `structuralAlign`）。必须放在 textAgnostic 之前 ——
  // 文案投影是按 prop 找 gold 字段的，命名不同就一格都投不上。
  const structural = opts.structuralFallback ? structuralAlign(gold, alignedPred) : { pred: alignedPred, applied: false }
  // en 腿的第二道身份归一：可译文案按结构身份改写成 gold 的写法（见头注）。
  // 与 normalizePredForCompare 同一处收口 —— 所有维度都经这一份 pred。
  const scoredPred = opts.textAgnostic ? projectTranslatableText(gold, structural.pred) : structural.pred

  const byCapability = {}
  for (const s of CAPABILITY_SCORERS) {
    const applicable = !!s.applicable(gold)
    byCapability[s.key] = applicable
      ? { applicable: true, pass: !!s.pass(gold, scoredPred) }
      : { applicable: false, pass: null }
  }

  // ── 向后兼容的明细分（控制台与历史 record 字段沿用）────────────────────────
  const goldFields = fieldMap(gold)
  const predFields = fieldMap(scoredPred)
  const propF1 = f1(new Set(goldFields.keys()), new Set(predFields.keys()))

  // 容器字段不参与 4 属性诊断（不渲染控件、不派生列，formtype 会被 Zod 默认填充成
  // "Input"），否则完美答案也凭空多出 miss 行。
  const shared = [...goldFields.keys()].filter((p) => predFields.has(p) && !isNestedContainer(goldFields.get(p)))
  const attrs = ['formtype', 'inQuery', 'inTable', 'inForm']
  let attrHits = 0
  let attrTotal = 0
  const attrMisses = []
  for (const prop of shared) {
    const g = goldFields.get(prop)
    const p = predFields.get(prop)
    for (const a of attrs) {
      attrTotal++
      if (g[a] === p[a]) attrHits++
      else attrMisses.push(`${prop}.${a} (want ${g[a]}, got ${p[a]})`)
    }
  }
  // 属性准确率**只在有共享字段时才有定义**。旧写法在零共享字段时返回 1（"没有可错的"），
  // 于是一个 prop 全写错的行把诊断均值抬到 98.9%。返回 null = 该行不适用；
  // eval 聚合时只对 numeric 行取均值，并单独报出「属性可测行数」。
  const attrAcc = attrTotal === 0 ? null : attrHits / attrTotal

  const actionsF1 = f1(new Set(gold.actions), new Set(scoredPred.actions))

  // 与 `tableBtns` 维度同源（name|归一化 code|actionType），不再只比 code。
  // 旧口径下「按钮文案/作用写错、code 写对」仍算 core 命中 —— 与维度判定自相矛盾。
  const tableBtnsMatch = tableBtnsEqual(gold, scoredPred)

  // 历史门禁口径（prop + 4 属性 + actions + tableBtns）。attrTotal=0 时属性无可测项，
  // 不能算命中（否则「prop 全错」会被 attrAcc 的真空真放行）。
  const exactIntentCore =
    propF1.f1 === 1 && attrTotal > 0 && attrHits === attrTotal && actionsF1.f1 === 1 && tableBtnsMatch

  // 更严：该 case 所有 applicable 维度都命中。只观测，不门禁。
  const exactIntentFull = Object.values(byCapability).every((c) => (c.applicable ? c.pass : true))

  // scoped 口径（B2）：只 AND 掩码里 NL 真正锁定的 token。无掩码 → 退化为 core（向后兼容）。
  const pinned = mask && Array.isArray(mask.pinnedDims) ? mask.pinnedDims : []
  const exactIntentScoped = pinned.length ? pinned.every((t) => scoreDimension(gold, scoredPred, t)) : exactIntentCore
  // W5 归因：**哪几个** pin 的维度没命中。只有布尔值时，弱维度复盘只能靠人工 rescore
  // 一遍还要自己重跑判据；逐 token 的失败清单让产物自己带证据（membership / dataOptions
  // 这类维度才有「为什么没中」的原始数据）。无掩码时为空 —— 与 scoped ≡ core 的语义一致。
  const scopedMisses = pinned.filter((t) => !scoreDimension(gold, scoredPred, t))

  return {
    byCapability,
    propF1,
    // 观测量（不进门禁）：被对齐到的字段里，**prop 写法也相同**的占比。它把「猜命名」
    // 与「懂不懂 NL」解耦 —— label 身份放宽后，命名能力靠这个数才看得见。
    propNameMatch: propNameMatch(gold, pred, opts),
    alignMode: align.mode,
    // en 腿结构回退是否启用（L1 ①）：观测用，回答「这一行的 propSet 是命名对上的，
    // 还是位次对上的」。不参与任何判定（判定已经在 scoredPred 里体现）。
    structuralFallback: structural.applied,
    alignUnmatchedGold: align.unmatchedGold,
    alignUnmatchedPred: align.unmatchedPred,
    alignAmbiguous: align.ambiguous,
    attrAcc,
    attrMisses,
    actionsF1,
    tableBtnsMatch,
    exactIntentCore,
    exactIntentFull,
    exactIntentScoped,
    // 逐 token 的 scoped 失败清单（W5 归因；空数组 = 全中或无掩码）。
    scopedMisses,
  }
}

// ── B3 收敛（refinement loop）：多轮精修里「第几轮收敛」的纯判定 ───────────────────
//
// 判定口径复用 scoped（exactIntentScoped）——与「95% = scoped zero-edit ∨ ≤K 轮收敛」的
// 良定义一致。初稿 = 第 0 轮（0 次纠正即过 = zero-edit）；每喂一条纠正 +1 轮。

/**
 * 给定按轮次排列的 scoreAll 结果数组（index 0 = 初稿，1 = 第 1 轮纠正后…），返回首个
 * `exactIntentScoped===true` 的 0-based 轮次号；全程未收敛返回 null。
 * @param {Array<{ exactIntentScoped?: boolean } | boolean>} scores
 * @returns {number | null}
 */
export function firstConvergedTurn(scores) {
  if (!Array.isArray(scores)) return null
  for (let i = 0; i < scores.length; i++) {
    const s = scores[i]
    const converged = typeof s === 'boolean' ? s : !!(s && s.exactIntentScoped)
    if (converged) return i
  }
  return null
}

/**
 * 收敛语料聚合（只观测、不门禁）。rows 每项 `{ firstTurn: number|null }`（见 firstConvergedTurn）。
 *   - rateAtK           : firstTurn !== null && firstTurn <= k 的占比（≤K 轮内收敛率）
 *   - meanTurnsToConverge: 已收敛案例 firstTurn 的均值（未收敛不计入；null 若无一收敛）
 *   - converged / total : 旁证——高均值+极少收敛不至于被误读为「平均很快」
 *   - turn0 / scripted  : **两条腿拆开**（AN-02）。turn0 = 初稿即 scoped 命中（零编辑）；
 *     scripted = 脚本化纠正后（firstTurn 1..k）才收敛。二者混算会把「宿主/脚本把答案说出来了」
 *     记成「模型一次就做对」—— 95% 定义里它们是 OR 的两条腿，但报告必须能分开看。
 * @param {Array<{ firstTurn: number|null }>} rows
 * @param {number} k
 */
/**
 * A26：**schema 自修复**的独立聚合（与语义收敛分开）。
 *
 * 两者是不同故障：
 *   · schemaRepairs > 0 ⟹ 模型首稿**格式/结构**不合法，我们自动重试到可解析；
 *   · semanticTurns > 0 ⟹ 配置合法但**需求理解**不对，需要用户追加更正。
 * 共用一个「≤K 轮」的说法会让报告无法回答「到底是模型不会写 JSON，还是没听懂需求」。
 *
 * @param {Array<{schemaRepairs?:number, schemaRepairCalls?:number}>} rows
 */
export function summarizeSchemaRepair(rows) {
  const all = Array.isArray(rows) ? rows : []
  const measured = all.filter((r) => typeof r?.schemaRepairs === 'number')
  const total = measured.length
  if (!total) {
    return { total: 0, firstTry: 0, repaired: 0, meanRepairs: null, extraCalls: 0, rateFirstTry: null }
  }
  const firstTry = measured.filter((r) => (r.schemaRepairs ?? 0) === 0).length
  const repaired = total - firstTry
  const sumRepairs = measured.reduce((a, r) => a + (r.schemaRepairs ?? 0), 0)
  return {
    total,
    firstTry,
    repaired,
    meanRepairs: sumRepairs / total,
    extraCalls: sumRepairs,
    rateFirstTry: firstTry / total,
  }
}

export function summarizeConvergence(rows, k) {
  const total = Array.isArray(rows) ? rows.length : 0
  if (!total) return { rateAtK: null, meanTurnsToConverge: null, converged: 0, total: 0, turn0: 0, scripted: 0, withinK: 0 }
  const convergedAny = rows.filter((r) => r.firstTurn !== null && r.firstTurn !== undefined)
  const withinK = convergedAny.filter((r) => r.firstTurn <= k)
  const turn0 = rows.filter((r) => r.firstTurn === 0).length
  const meanTurns = convergedAny.length
    ? convergedAny.reduce((a, r) => a + r.firstTurn, 0) / convergedAny.length
    : null
  return {
    rateAtK: withinK.length / total,
    meanTurnsToConverge: meanTurns,
    converged: convergedAny.length,
    total,
    turn0,
    // ≤K 内、但需要纠正才收敛的样本 = 第二条腿真实贡献的部分。
    scripted: withinK.filter((r) => r.firstTurn > 0).length,
    withinK: withinK.length,
  }
}

// ── 「95% 定义」统一判定：scoped zero-edit ∨ ≤K 轮收敛 ───────────────────────────
//
// 两条腿的 OR——「95% = scoped zero-edit ∨ ≤K 轮收敛」的真实单一数字。此前 eval 只分开
// 报 scoped-zero-edit 与 convergence@K，无人把它们按 case OR 起来；而定义里的 95% 恰恰是这个
// per-case 的 OR。只观测、不门禁（沿用 B2/B3 先例），但第一次把「95」落成可读的一个数。

/**
 * 单行是否满足「95% 定义」：scoped zero-edit ∨ ≤k 轮收敛。
 *   - 有收敛语料的行（带 convergence）：firstTurn !== null && firstTurn <= k。
 *     firstTurn=0 即 zero-edit（天然涵盖第一条腿）；1..k 即第二条腿的精修恢复。
 *   - 无收敛语料的行：只有第一条腿可判 → exactIntentScoped（即 turn-0 scoped 命中）。
 * @param {{ exactIntentScoped?: boolean, convergence?: { firstTurn: number|null } | null }} row
 * @param {number} k
 * @returns {boolean}
 */
export function meets95Definition(row, k) {
  if (row && row.convergence) {
    const ft = row.convergence.firstTurn
    return ft !== null && ft !== undefined && ft <= k
  }
  return !!(row && row.exactIntentScoped)
}

/**
 * 「95% 定义」聚合（只观测、不门禁）：rows 按 meets95Definition 判，返回占比 + 旁证计数。
 *
 * R1/D5：两条完成腿**分列**报告（门禁仍只看合数）——
 *   · `zeroEdit`：turn-0 就命中（无收敛语料的行 = exactIntentScoped；有收敛语料的行 = firstTurn 0）；
 *   · `convergenceOnly`：只有第二腿（1..K 轮）救回来的行。
 * 两个数相加 = `pass`。读者据此能分清「模型一次答对的能力」与「收敛兜底」。
 * `meanTurns` 只对**有收敛语料**的行取均值（firstTurn=null 的行是「没测到收敛」，
 * 算进均值会把「没收敛」记成 0 轮）；与 `convergence.meanTurnsToConverge` 同源口径。
 *
 * @param {Array<{ exactIntentScoped?: boolean, convergence?: { firstTurn: number|null } | null }>} rows
 * @param {number} k
 */
export function summarize95(rows, k) {
  const total = Array.isArray(rows) ? rows.length : 0
  if (!total) return { rate: null, pass: 0, total: 0, zeroEdit: { pass: 0, total: 0 }, convergenceOnly: { pass: 0, total: 0 }, meanTurns: null }
  let pass = 0
  let zeroEditPass = 0
  let convergenceOnlyPass = 0
  let turnsSum = 0
  let turnsN = 0
  for (const r of rows) {
    const ok = meets95Definition(r, k)
    if (ok) pass++
    const hasConv = !!(r && r.convergence)
    const ft = hasConv ? r.convergence.firstTurn : null
    const isZeroEdit = ok && (!hasConv || ft === 0)
    if (isZeroEdit) zeroEditPass++
    else if (ok) convergenceOnlyPass++
    if (hasConv && typeof ft === 'number') {
      turnsSum += ft
      turnsN++
    }
  }
  return {
    rate: pass / total,
    pass,
    total,
    zeroEdit: { pass: zeroEditPass, total },
    convergenceOnly: { pass: convergenceOnlyPass, total },
    meanTurns: turnsN ? Number((turnsSum / turnsN).toFixed(2)) : null,
  }
}
