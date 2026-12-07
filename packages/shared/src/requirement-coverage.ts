/**
 * 需求覆盖对账（Wave 3·B1）——「spec 说了什么」⟷「产物做了什么」。
 *
 * ## 它回答什么
 *
 * 确定性校验只能回答「这是不是一份合法配置」，不能回答「这是不是你想要的页面」。
 * 本模块把**需求原文里被明确说出的部分**抽成 requirement 清单，再逐项对账：
 *
 *   - `missing`     ：说了但没做（verb 不在 actions、字段不在对应面、控件不符）；
 *   - `unsupported` ：说了但声明式 schema 做不了（如字段级「区间」）；
 *   - `covered`     ：说了且做到了。
 *
 * ## 边界（必须随结果一起输出）
 *
 * 只认可判定措辞（穷举列举 / 动词 / 控件名词）。散文式需求（「体验要流畅」）不在
 * 覆盖范围内 —— `notDetectable` 会显式说明，避免宿主把「✓ 覆盖」误读成「需求全对」。
 *
 * ## 与评分器的关系
 *
 * 与 Wave 2 的 scoped 口径同源（只对「说出口的」记分），但方向相反：
 * scoped 让评分器**少扣分**，coverage **主动找漏项**。两者共用 `nl-evidence.ts`
 * 同一张证据表，口径不会漂。
 */
import {
  COVERAGE_SURFACES,
  CONSTRAINT_CUES,
  FORM_TYPE_CUES,
  controlEvidence,
  detectVerbs,
  extractSurfaceList,
  listMentions,
} from './nl-evidence.js'

export type RequirementKind = 'verb' | 'field' | 'control' | 'constraint'

export interface RequirementItem {
  kind: RequirementKind
  /** `verb:export` · `field:inQuery:金额` · `control:金额:InputNumber` · `constraint:range` */
  token: string
  /** 命中的原文片段（给宿主解释「凭什么说需求里有这一条」）。 */
  evidence: string
}

export interface CoverageTarget {
  fields: readonly { prop: string; label: string; formtype?: string }[]
  /** 产物的能力清单（`actions`）；intent 与 config 都有。 */
  actions?: readonly string[]
  /** 查询面实际包含的字段 label（intent 的 surfaces.query / config 的 inQuery!==false）。 */
  queryLabels?: readonly string[]
  /** 表格面实际包含的字段 label。 */
  tableLabels?: readonly string[]
}

export interface CoverageResult {
  detected: RequirementItem[]
  covered: RequirementItem[]
  missing: RequirementItem[]
  unsupported: RequirementItem[]
  /** 不可判定区（散文需求等）——永远非空，防止把「没检测到」读成「没要求」。 */
  notDetectable: string[]
}

const NOT_DETECTABLE = [
  '自由散文里的业务规则（语气、体验、跨系统流程）不在覆盖范围内：只对「明确列举的字段 / 动词 / 控件 / 区间」做判定。',
]

function snippetOf(spec: string, token: string): string {
  const at = spec.indexOf(token)
  if (at < 0) return token
  return spec.slice(Math.max(0, at - 8), Math.min(spec.length, at + token.length + 8)).trim()
}

/**
 * 从 spec 抽取 requirement 清单。
 *
 * @param spec 需求原文（PRD / 线框转写 / 一句话需求）
 * @param knownLabels 已知字段 label（intent/config 里的）。控件需求需要它来定位
 *        「这个控件名词是在说哪个字段」；不传则只抽动词 / 字段列举 / 约束。
 */
export function extractRequirements(
  spec: string,
  knownLabels: readonly string[] = [],
): RequirementItem[] {
  const text = String(spec ?? '')
  const items: RequirementItem[] = []

  for (const { verb, evidence } of detectVerbs(text)) {
    items.push({ kind: 'verb', token: `verb:${verb}`, evidence })
  }

  for (const surface of COVERAGE_SURFACES) {
    const list = extractSurfaceList(text, surface)
    if (!list) continue
    for (const raw of list) {
      // 「金额区间」是 range 约束，字段本身叫「金额」——去掉后缀让 token 对得上 label。
      const token = raw.replace(/(范围|区间)$/, '').trim() || raw
      items.push({ kind: 'field', token: `field:${surface}:${token}`, evidence: raw })
    }
  }

  // 控件：只在「该字段之后紧邻的窗口」里找 cue（见 `controlEvidence` 的保守判据）。
  // 同一字段有多个 cue 时按表内顺序取第一个命中，避免发出互相冲突的两条要求。
  for (const label of knownLabels) {
    for (const [formtype] of Object.entries(FORM_TYPE_CUES)) {
      if (controlEvidence(text, label, formtype)) {
        items.push({ kind: 'control', token: `control:${label}:${formtype}`, evidence: label })
        break
      }
    }
  }

  for (const { token, re } of CONSTRAINT_CUES) {
    const m = text.match(re)
    if (m) items.push({ kind: 'constraint', token: `constraint:${token}`, evidence: snippetOf(text, m[0]) })
  }

  return items
}

const actionSet = (target: CoverageTarget): Set<string> =>
  new Set((target.actions ?? []).map((a) => String(a)))

function findField(target: CoverageTarget, label: string) {
  return target.fields.find((f) => f.label === label) ??
    target.fields.find((f) => f.label.includes(label) || label.includes(f.label))
}

/**
 * 逐项对账。只判、不改、不调模型。
 */
export function checkRequirementCoverage(
  spec: string,
  target: CoverageTarget,
): CoverageResult {
  const labels = target.fields.map((f) => f.label)
  const detected = extractRequirements(spec, labels)
  const covered: RequirementItem[] = []
  const missing: RequirementItem[] = []
  const unsupported: RequirementItem[] = []

  for (const item of detected) {
    if (item.kind === 'verb') {
      // 片段场景（单弹窗/单表单）没有页面级 actions 概念 —— 不判定，避免
      // 「用户编辑弹窗」里的「编辑」被当成缺失的动作。
      if (!target.actions) {
        covered.push(item)
        continue
      }
      const verb = item.token.slice('verb:'.length)
      if (actionSet(target).has(verb)) covered.push(item)
      else missing.push(item)
      continue
    }

    if (item.kind === 'field') {
      const [, surface, token] = item.token.split(':')
      const actual = surface === 'inQuery' ? target.queryLabels : target.tableLabels
      if (!actual) {
        // 目标没有这个面的概念（如单表单片段）——不判，交给宿主人工确认。
        covered.push(item)
        continue
      }
      if (listMentions(actual, token)) covered.push(item)
      else missing.push(item)
      continue
    }

    if (item.kind === 'control') {
      const [, label, formtype] = item.token.split(':')
      const field = findField(target, label)
      if (!field) missing.push(item)
      else if (!field.formtype || field.formtype === formtype) covered.push(item)
      else missing.push(item)
      continue
    }

    // constraint：声明式 schema 没有字段级区间，统一报 unsupported。
    unsupported.push(item)
  }

  return { detected, covered, missing, unsupported, notDetectable: [...NOT_DETECTABLE] }
}

/** 给人类读的一行摘要（MCP / CLI 共用同一句，避免两处措辞分叉）。 */
export function summarizeCoverage(result: CoverageResult): string {
  const total = result.detected.length
  if (total === 0) return 'coverage: no detectable requirement in the provided spec (silent ≠ satisfied)'
  return (
    `coverage: ${result.covered.length}/${total} covered` +
    (result.missing.length ? ` · ${result.missing.length} missing` : '') +
    (result.unsupported.length ? ` · ${result.unsupported.length} unsupported` : '')
  )
}

/** 仅供测试/宿主构造：把 config 投影成 CoverageTarget。 */
export function coverageTargetOfConfig(config: {
  fields?: readonly { prop: string; label: string; formtype?: string; inQuery?: boolean; inTable?: boolean }[]
  actions?: readonly string[]
}): CoverageTarget {
  const fields = config.fields ?? []
  return {
    fields,
    // 没有 actions 键 = 该产物不建模页面动作（如独立弹窗片段）→ 不判定动词。
    actions: config.actions,
    queryLabels: fields.filter((f) => f.inQuery !== false).map((f) => f.label),
    tableLabels: fields.filter((f) => f.inTable !== false).map((f) => f.label),
  }
}
