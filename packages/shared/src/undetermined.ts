/**
 * 欠定预算（Wave 3·B2）——「模型替你决定了什么」。
 *
 * ## 问题
 *
 * Wave 2 的 scoped 口径证明：大量决策 NL 不会说，由模型按 schema 默认值填。
 * 但这些决策在生产链路里是隐形的——用户只看到「校验通过」，不知道哪些地方是猜的。
 *
 * ## 做法
 *
 * 用与需求覆盖对账**同一张证据表**（`nl-evidence.ts`）判断每个决策有没有 spec 依据：
 *   - `nl-silent`     ：spec 没提这个面 → 按 schema 默认（true / 按语义推断的 formtype）填；
 *   - `nl-excluded`   ：spec 穷举了这个面但没列它 → 当前仍按默认包含，需要确认；
 *   - `schema-default`：formtype 没有控件措辞依据，按语义推断。
 *
 * 每条都带一句可直接展示给用户的 `question`。**只报告、不判定对错**——
 * 「模型替你决定」不等于「决定错了」，它只是必须被看见。
 */
import {
  COVERAGE_SURFACES,
  FORM_TYPE_CUES,
  controlEvidence,
  extractSurfaceList,
  listMentions,
  sentencesOf,
  sentenceMentions,
} from './nl-evidence.js'

export type AssumptionReason = 'nl-silent' | 'nl-excluded' | 'schema-default'

export interface Assumption {
  /** 产物里的路径，如 `/fields/2/inQuery`、`/surfaces/table/0/inTable`。 */
  path: string
  value: unknown
  reason: AssumptionReason
  /** 可直接展示给用户的一句话。 */
  question: string
}

export interface UndeterminedField {
  prop: string
  label: string
  formtype?: string
}

/** 一个「字段出现在某个面」的条目（intent 的 surfaces / config 的 fields 都能投影出来）。 */
export interface SurfaceEntry {
  surface: 'inQuery' | 'inTable' | 'inForm'
  field: UndeterminedField
  /** 该字段在这一面上的产物路径（含数组下标）。 */
  path: string
  /** 当前值：config 的布尔；intent 里「出现在该面」即 true。 */
  value?: boolean
}

const surfaceNoun: Record<'inQuery' | 'inTable' | 'inForm', string> = {
  inQuery: '查询条件',
  inTable: '表格列',
  inForm: '新增/编辑表单',
}

/** 该字段是否在 spec 里被明确提到「要进入这个面」。 */
function statedForSurface(spec: string, surface: 'inQuery' | 'inTable' | 'inForm', label: string): boolean {
  if (surface === 'inForm') {
    // 表单没有穷举列举的概念：只要有一句同时提到字段与「填/表单/录入/输入」即算说过。
    return sentencesOf(spec).some(
      (s) => sentenceMentions(s, label) && /填|表单|录入|输入|编辑/.test(s),
    )
  }
  const list = extractSurfaceList(spec, surface)
  if (list) return listMentions(list, label)
  return false
}

/** 该字段是否在 spec 里完全没被提到（用于区分「说了别的面」与「整段没提」）。 */
function mentionedAnywhere(spec: string, label: string): boolean {
  return sentencesOf(spec).some((s) => sentenceMentions(s, label))
}

/**
 * 评估欠定决策。
 *
 * @param entries 字段 × 面的条目（由宿主从 intent / config 投影）
 * @param spec 需求原文；为空时返回空数组（没有 spec 就无法归因「谁决定的」）
 * @param limit 上限（默认 20）——超出只返回前 N 条，`total` 给出真实数量
 */
export function assessUndetermined(
  entries: readonly SurfaceEntry[],
  spec: string,
  { limit = 20 }: { limit?: number } = {},
): { assumptions: Assumption[]; total: number } {
  const text = String(spec ?? '').trim()
  if (!text) return { assumptions: [], total: 0 }

  const out: Assumption[] = []
  const seenType = new Set<string>()

  for (const entry of entries) {
    const { surface, field, path } = entry
    const label = field.label || field.prop
    const stated = statedForSurface(text, surface, label)
    if (stated) continue

    // config 显式写了 false，是**有意排除**，不是欠定。
    if (entry.value === false) continue

    const list = surface === 'inForm' ? null : extractSurfaceList(text, surface)
    const reason: AssumptionReason =
      list && !listMentions(list, label) ? 'nl-excluded' : 'nl-silent'
    const reasonText =
      reason === 'nl-excluded'
        ? `需求列举了${surfaceNoun[surface]}但没有「${label}」，当前仍按默认包含`
        : `需求没有提到「${label}」在${surfaceNoun[surface]}里`
    out.push({
      path: `${path}/${surface}`,
      value: entry.value ?? true,
      reason,
      question: `${reasonText}——${surfaceNoun[surface]}里保留它，对吗？`,
    })

    // formtype：同一字段只报一次，且只在它真的会出现在表单/表格时才有意义。
    if (
      surface !== 'inQuery' &&
      field.formtype &&
      FORM_TYPE_CUES[field.formtype] &&
      !seenType.has(field.prop) &&
      !controlEvidence(text, label, field.formtype) &&
      mentionedAnywhere(text, label)
    ) {
      seenType.add(field.prop)
      out.push({
        path: `${path}/formtype`,
        value: field.formtype,
        reason: 'schema-default',
        question: `「${label}」用 ${field.formtype}（按语义推断，需求没指定控件），对吗？`,
      })
    }
  }

  return { assumptions: out.slice(0, limit), total: out.length }
}

/** 从 config 投影条目（`fields` 的布尔是显式值）。 */
export function surfaceEntriesOfConfig(config: {
  fields?: readonly (UndeterminedField & { inQuery?: boolean; inTable?: boolean })[]
}): SurfaceEntry[] {
  const out: SurfaceEntry[] = []
  ;(config.fields ?? []).forEach((f, i) => {
    for (const surface of COVERAGE_SURFACES) {
      out.push({
        surface,
        field: f,
        path: `/fields/${i}`,
        value: (f as unknown as Record<string, unknown>)[surface] as boolean | undefined,
      })
    }
    // inForm 只用于 formtype 判断
    out.push({ surface: 'inForm', field: f, path: `/fields/${i}`, value: undefined })
  })
  return out
}

/** 从 intent 的 surfaces 投影条目（出现在该面 = true）。 */
export function surfaceEntriesOfIntent(intent: {
  surfaces?: Record<string, readonly UndeterminedField[] | undefined>
  fields?: readonly UndeterminedField[]
}): SurfaceEntry[] {
  const out: SurfaceEntry[] = []
  const pushList = (surface: 'inQuery' | 'inTable' | 'inForm', list?: readonly UndeterminedField[]) => {
    ;(list ?? []).forEach((f, i) => {
      out.push({ surface, field: f, path: `/surfaces/${surface}/${i}`, value: true })
    })
  }
  pushList('inQuery', intent.surfaces?.query)
  pushList('inTable', intent.surfaces?.table)
  pushList('inForm', intent.surfaces?.form)
  if (Array.isArray(intent.fields)) {
    intent.fields.forEach((f, i) => {
      out.push({ surface: 'inForm', field: f, path: `/fields/${i}`, value: true })
    })
  }
  return out
}
