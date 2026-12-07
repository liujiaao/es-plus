/**
 * 「NL 到底说了什么」的确定性证据表 —— 单一出处。
 *
 * ## 为什么在 shared 而不是 scripts
 *
 * 这张表原本只活在 `scripts/lib/{membership-trap,nl-evidence}.mjs`，用途仅限于
 * **守卫语料自报的 `nlStatedDims` 是否诚实**（`check:membership-trap` / `crud-fairness`）。
 * 于是出现一个结构性浪费：仓库已经能确定性地读出「需求说了什么」，却只用它检查
 * 自己的语料，从未用它检查**产物**。
 *
 * Wave 3·B1 把它下沉到这里，一次实现两处使用：
 *   1. 脚本守卫（经 `@es-plus/shared` 复用同一份表）；
 *   2. 运行时需求对账（`requirement-coverage.ts` → `validate_intent` / CLI）。
 *
 * ## 纪律：保守下界
 *
 * 只认**明确的措辞**：穷举列举（「查询条件有 A、B」）、动词、控件名词。
 * 认不出就返回 false / 不产生 requirement —— 宁可漏判，也不把「没检测到」说成「没要求」。
 * 调用方必须把这一条写进输出（`notDetectable`），否则宿主会误以为覆盖报告是全集。
 */

export type SurfaceName = 'inQuery' | 'inTable' | 'inForm'

/**
 * 穷举式列举的引导词。只认「有 / 为 / 包括 / ：」—— 它们蕴含「就是这些」。
 * 「按…查询」「可以按…筛选」不认：那是**附加**能力，不是枚举全集。
 */
const LEADS: Partial<Record<SurfaceName, RegExp>> = {
  // 必须有「有/为/是/包括/：」这类分隔，否则「查询区用页签…」会被当成字段列举。
  inQuery: /查询\s*(?:条件|项|字段|参数)?\s*(?:有|为|是|包括|：|:)\s*/,
  inTable: /表格(?:展示|显示|列出|列序|列有|列|有|包含)\s*(?:是|有|为|：|:)?\s*[：:]?\s*/,
}

/** 列表右边界：句末标点，或下一个界面/动作/说明词前的位置（`，表格展示…` 的列表到此为止）。 */
const STOPS: Partial<Record<SurfaceName, RegExp>> = {
  inQuery: /[。；;]|(?:，|,)?(?:表格|列表|表单|支持|可|并|同时|另|其中|以及|另外|需要|需|用|全部|只读)/,
  inTable: /[。；;]|(?:支持|表单|随后|并|另|其中|以及|另外|同时|需要|需|用|全部|只读)/,
}

/**
 * 列举项清洗：去掉序号/连接词前缀与「…列」后缀；非字段列（勾选/序号/操作/展开）
 * 直接丢弃 —— 它们不是「需求里点名的数据字段」。
 */
const NOISE_PREFIX = /^(?:其次|再次|再接|最后|以及|另外|首列|末列|第[一二三四五六七八九十]+列|其中|且)\s*/
const NON_FIELD_TOKEN = /^(?:勾选|复选框|序号|操作|展开|索引|全部)$/
const cleanToken = (t: string): string =>
  t
    .replace(NOISE_PREFIX, '')
    .replace(/^.*下的/, '')
    .replace(/列$/, '')
    .trim()

const splitList = (s: string): string[] =>
  s
    .split(/[、，,]|\s*和\s*|\s*及\s*/)
    .map(cleanToken)
    .filter((x) => x.length > 0 && !NON_FIELD_TOKEN.test(x))

/**
 * `inForm` 不判：语料的 NL 从不穷举表单字段集（穷举的是隐藏/必填/禁用规则），
 * 而 gold 的 `inForm:false` 承载 NL 未言明的领域知识（如「注册时间是系统字段」）——
 * 那不是矛盾，是语义推断。查了必误红，故不查。
 */
export const COVERAGE_SURFACES: readonly SurfaceName[] = ['inQuery', 'inTable']

const stripParens = (s: string): string =>
  s.replace(/（[^）]*）|\([^)]*\)/g, '').replace(/[（(][^）)]*$/, '')

/**
 * 抽出 NL 对某界面的**穷举**字段列举；非穷举表述返回 null（= 不作判定）。
 */
export function extractSurfaceList(nl: string, surface: SurfaceName): string[] | null {
  const lead = LEADS[surface]
  if (!lead) return null
  const text = String(nl ?? '')
  const m = text.match(lead)
  if (!m || m.index === undefined) return null
  let rest = text.slice(m.index + m[0].length)
  // 「查询有 条件员工姓名」：条件落在分隔词之后，剥掉再切列表。
  rest = rest.replace(/^(?:条件|项|字段|参数)\s*/, '')
  const stop = rest.search(STOPS[surface] as RegExp)
  if (stop >= 0) rest = rest.slice(0, stop)
  const parts = splitList(stripParens(rest))
  return parts.length ? parts : null
}

/** 列举项与 label 的归一化：去空白/引号、去「范围 / 区间」后缀。 */
const normToken = (s: string): string =>
  String(s ?? '')
    .replace(/[\s「」『』"'“”]/g, '')
    .replace(/(范围|区间)$/, '')

/** 双向包含匹配：「公告标题」↔「标题」、带后缀的列举项 ↔ 裸 label。 */
export function listMentions(list: readonly string[], label: string): boolean {
  const L = normToken(label)
  return list.some((t) => {
    const T = normToken(t)
    return T.length > 0 && (T.includes(L) || L.includes(T))
  })
}

/**
 * 严格匹配（**只用于反向判定**）：归一后精确相等，或列举项包含 label。
 *
 * 为什么不许反方向的「label 包含列举项」：表格列举「姓名、班级」而展开区字段是
 * 「家长姓名」时，宽松匹配会把一个根本不在表格里的字段判成「NL 点名进表格」。
 */
export function listMentionsStrict(list: readonly string[], label: string): boolean {
  const L = normToken(label)
  return list.some((t) => {
    const T = normToken(t)
    return T.length > 0 && (T === L || T.includes(L))
  })
}

/** 「完全没有这个界面」的全否表述。 */
const NO_SURFACE: Partial<Record<SurfaceName, RegExp>> = {
  inQuery: /(?:不提供|没有|无)\s*查询/,
}

/** NL 是否**可判定地**声明了某界面的归属（穷举列举，或「不提供查询」这类全否表述）。 */
export function statesSurface(nl: string, surface: SurfaceName): boolean {
  if (extractSurfaceList(nl, surface)) return true
  return !!NO_SURFACE[surface]?.test(String(nl ?? ''))
}

/** 按句切分（`；` / `。` 算句界，逗号不算——列举常在逗号之间）。 */
export function sentencesOf(nl: string): string[] {
  return String(nl ?? '')
    .split(/[；;。]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 把 label 归一化后判断某句是否提到它。 */
export function sentenceMentions(sentence: string, label: string): boolean {
  return listMentions([sentence], label)
}

/** 所有提到该字段的句子。 */
export function clausesOf(nl: string, label: string): string[] {
  return sentencesOf(nl).filter((s) => sentenceMentions(s, label))
}

/**
 * 动作动词 → 能力值。`创建时间` / `修改人` 这类字段名不是动作，故加负向前瞻。
 */
export const VERB_CUES: Readonly<Record<string, RegExp>> = {
  add: /新增|添加|新建|创建(?!时间|人|日期|者)/,
  edit: /编辑|修改(?!时间|人|日期|者)/,
  view: /查看|详情/,
  delete: /删除/,
  export: /导出/,
  import: /导入/,
}

/** 控件名词 → formtype。只认控件名词，不认裸语义词（日期、文本），避免误判。 */
export const FORM_TYPE_CUES: Readonly<Record<string, RegExp>> = {
  Input: /输入框|文本框|文本域|多行文本|单行文本/,
  InputNumber: /数字输入|数值输入|数字框|输入数字|保留两位小数/,
  Select: /下拉|选择器|选择框/,
  Radio: /单选/,
  Checkbox: /多选|复选框/,
  Switch: /开关/,
  DatePicker: /日期选择|日期范围|选日期|日期控件/,
  TimePicker: /时间选择|时间范围|时段选择|时间控件/,
  Slider: /滑块/,
  ColorPicker: /颜色选择/,
  Transfer: /穿梭/,
  Cascader: /级联/,
  TreeSelect: /树选择|树形选择|树状选择|树形下拉|组织树|部门树/,
  Autocomplete: /联想|自动补全|输入建议|边输边筛|可搜索选择/,
  Rate: /评分|星级/,
  Upload: /上传/,
}

/**
 * 该字段在 NL 里是否被点名了某个控件（「状态用下拉」「金额用数字输入」）。
 *
 * 判据刻意是**同一条列举项内、紧邻且在后**：从 label 之后取 ≤10 字，遇到
 * `、，,；;。` 立即截断。同一句里常并列多个字段（「查询有商品名、所属分类（分类下拉…）」），
 * 不截断就会把下一个字段的控件算到前一个头上 —— 宁可漏判，也不发错要求。
 */
export function controlEvidence(nl: string, label: string, formtype?: string): boolean {
  const cue = formtype ? FORM_TYPE_CUES[formtype] : undefined
  if (!cue) return false
  const labelText = String(label ?? '').trim()
  if (!labelText) return false
  return clausesOf(nl, labelText).some((clause) => {
    // 「等级列可以多选筛选」说的是**列筛选**，不是表单控件 —— 不参与控件对账。
    if (/筛选|过滤/.test(clause)) return false
    const at = clause.indexOf(labelText)
    if (at < 0) return false
    const after = clause.slice(at + labelText.length)
    const stop = after.search(/[、，,；;。]/)
    const window = (stop >= 0 ? after.slice(0, stop) : after).slice(0, 10)
    return cue.test(window)
  })
}

/**
 * 动作动词检测（带否定与「能力句」闸门）。
 *
 * 三个降噪规则，全部来自语料体检：
 *   1. **去掉括号内容**：`操作类型（登录/登出/新增/编辑/删除）` 里的词是枚举值，不是页面动作；
 *   2. **能力句闸门**：动词必须出现在含「支持/可以/可/能够/允许/提供」的句子里；
 *   3. **否定前缀**：`不可编辑` / `禁止删除` 不算能力。
 * 另外 `增删改查` 整体映射为 add/edit/delete/view。
 */
const CAPABILITY_CUE = /支持|可以|可|能够|允许|提供|具备/
const NEGATION_PREFIX = /(?:不|无|禁止|不支持|不可|不能)$/

export function detectVerbs(spec: string): Array<{ verb: string; evidence: string }> {
  const text = String(spec ?? '')
  const noParens = text.replace(/（[^）]*）|\([^)]*\)/g, '')
  const out: Array<{ verb: string; evidence: string }> = []
  const seen = new Set<string>()

  if (/增删改查/.test(noParens)) {
    for (const verb of ['add', 'edit', 'delete', 'view']) {
      out.push({ verb, evidence: '增删改查' })
      seen.add(verb)
    }
  }

  for (const s of sentencesOf(noParens)) {
    if (!CAPABILITY_CUE.test(s)) continue
    for (const [verb, re] of Object.entries(VERB_CUES)) {
      if (seen.has(verb)) continue
      const m = s.match(re)
      if (!m || m.index === undefined) continue
      if (NEGATION_PREFIX.test(s.slice(Math.max(0, m.index - 3), m.index))) continue
      // 「展开查看…」是行展开内容，「权限码 xxx:view」是 RBAC —— 都不是 view 动作。
      if (verb === 'view' && /展开|权限/.test(s)) continue
      out.push({
        verb,
        evidence: s.slice(Math.max(0, m.index - 6), m.index + m[0].length + 6).trim(),
      })
      seen.add(verb)
    }
  }
  return out
}

/**
 * 需求里出现的约束性措辞。目前只认「区间/范围」——它在声明式 schema 里没有
 * 字段级对应物（只有日期选择器的 `attrs.type='range'`），覆盖报告应报 `unsupported`
 * 而不是 `missing`。
 *
 * `日期范围 / 时间范围` 是**已支持**的控件形态（DatePicker/TimePicker 的 range），
 * 不是缺口，故用负向后顾排除。
 */
export const CONSTRAINT_CUES: ReadonlyArray<{ token: string; re: RegExp }> = [
  { token: 'range', re: /(?<!日期)(?<!时间)(?<!权限)(?<!适用)(?:区间|范围)/ },
]
