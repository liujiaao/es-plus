import { describe, it, expect } from 'vitest'
import {
  checkRequirementCoverage,
  coverageTargetOfConfig,
  extractRequirements,
  summarizeCoverage,
  type CoverageTarget,
} from '../src/requirement-coverage.js'

// Wave 3·B1：需求覆盖对账。只对「spec 里明确说出」的部分判定；
// 认不出不等于没要求（notDetectable 永远非空）。

const target = (over: Partial<CoverageTarget> = {}): CoverageTarget => ({
  fields: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'phone', label: '手机号', formtype: 'Input' },
    { prop: 'amount', label: '金额', formtype: 'InputNumber' },
  ],
  actions: ['add', 'edit', 'delete'],
  queryLabels: ['姓名'],
  tableLabels: ['姓名', '手机号'],
  ...over,
})

describe('extractRequirements — 只抽明确措辞', () => {
  it('动词：新增/编辑/删除/导出 全部抽出', () => {
    const items = extractRequirements('支持新增、编辑、删除与导出')
    const verbs = items.filter((i) => i.kind === 'verb').map((i) => i.token).sort()
    expect(verbs).toEqual(['verb:add', 'verb:delete', 'verb:edit', 'verb:export'])
  })

  it('「创建时间」「修改人」不算动作', () => {
    const verbs = extractRequirements('表格展示创建时间、修改人')
      .filter((i) => i.kind === 'verb')
      .map((i) => i.token)
    expect(verbs).toEqual([])
  })

  it('括号里的枚举值不算动作（操作类型（登录/登出/新增/编辑/删除））', () => {
    const verbs = extractRequirements('表格展示操作类型（登录/登出/新增/编辑/删除）')
      .filter((i) => i.kind === 'verb')
      .map((i) => i.token)
    expect(verbs).toEqual([])
  })

  it('否定句不算能力（不可编辑、禁止删除）', () => {
    const verbs = extractRequirements('支持新增；记录提交后不可编辑、禁止删除')
      .filter((i) => i.kind === 'verb')
      .map((i) => i.token)
    expect(verbs).toContain('verb:add')
    expect(verbs).not.toContain('verb:edit')
    expect(verbs).not.toContain('verb:delete')
  })

  it('「增删改查」整体映射为四个动作', () => {
    const verbs = extractRequirements('支持增删改查')
      .filter((i) => i.kind === 'verb')
      .map((i) => i.token)
      .sort()
    expect(verbs).toEqual(['verb:add', 'verb:delete', 'verb:edit', 'verb:view'])
  })

  it('穷举列举：查询条件 / 表格展示', () => {
    const items = extractRequirements('查询条件有姓名、手机号；表格展示姓名、邮箱')
    const fields = items.filter((i) => i.kind === 'field').map((i) => i.token)
    expect(fields).toContain('field:inQuery:姓名')
    expect(fields).toContain('field:inQuery:手机号')
    expect(fields).toContain('field:inTable:姓名')
    expect(fields).toContain('field:inTable:邮箱')
  })

  it('非穷举表述不产生字段要求（「支持按 X 查询」不是全集）', () => {
    const fields = extractRequirements('支持按姓名查询')
      .filter((i) => i.kind === 'field')
      .map((i) => i.token)
    expect(fields).toEqual([])
  })

  it('控件：只在提到该字段的句子里取 cue', () => {
    const items = extractRequirements('状态用下拉选择，金额用数字输入', ['状态', '金额'])
    const controls = items.filter((i) => i.kind === 'control').map((i) => i.token)
    expect(controls).toContain('control:状态:Select')
    expect(controls).toContain('control:金额:InputNumber')
  })

  it('控件：同句并列时不得把前一个字段的 cue 算到后一个头上', () => {
    const items = extractRequirements('状态用下拉选择，金额填数字', ['状态', '金额'])
    const controls = items.filter((i) => i.kind === 'control').map((i) => i.token)
    expect(controls).toEqual(['control:状态:Select'])
  })

  it('约束：「区间」报 constraint:range', () => {
    const items = extractRequirements('查询条件有金额区间')
    expect(items.some((i) => i.token === 'constraint:range')).toBe(true)
  })
})

describe('checkRequirementCoverage — 对账', () => {
  it('漏动词 → missing，其余 covered', () => {
    const r = checkRequirementCoverage('支持新增、编辑、删除与导出', target())
    expect(r.missing.map((m) => m.token)).toContain('verb:export')
    expect(r.covered.map((m) => m.token)).toContain('verb:add')
  })

  it('漏查询字段 → missing', () => {
    const r = checkRequirementCoverage('查询条件有姓名、手机号', target())
    expect(r.missing.map((m) => m.token)).toContain('field:inQuery:手机号')
  })

  it('控件不符 → missing；相符 → covered', () => {
    const ok = checkRequirementCoverage('金额用数字输入', target())
    expect(ok.missing).toEqual([])
    const bad = checkRequirementCoverage(
      '金额用数字输入',
      target({ fields: [{ prop: 'amount', label: '金额', formtype: 'Input' }] }),
    )
    expect(bad.missing.map((m) => m.token)).toContain('control:金额:InputNumber')
  })

  it('区间 → unsupported（不是 missing），字段本身按查询面判定', () => {
    const r = checkRequirementCoverage(
      '查询条件有金额区间',
      target({ queryLabels: ['姓名', '金额'] }),
    )
    expect(r.unsupported.map((m) => m.token)).toContain('constraint:range')
    expect(r.missing).toEqual([])
  })

  it('spec 没有任何可判定要求：detected 为空，但 notDetectable 必须非空（沉默 ≠ 满足）', () => {
    const r = checkRequirementCoverage('页面要好看一点，体验流畅', target())
    expect(r.detected).toEqual([])
    expect(r.notDetectable.length).toBeGreaterThan(0)
    expect(summarizeCoverage(r)).toContain('silent ≠ satisfied')
  })

  it('片段场景（无面概念）：字段列举不判定，不误报 missing', () => {
    const r = checkRequirementCoverage('查询条件有姓名、手机号', {
      fields: [{ prop: 'name', label: '姓名', formtype: 'Input' }],
      actions: [],
      queryLabels: undefined,
      tableLabels: undefined,
    })
    expect(r.missing.filter((m) => m.kind === 'field')).toEqual([])
  })
})

describe('coverageTargetOfConfig', () => {
  it('inQuery:false 的字段不进查询面；inTable 默认包含', () => {
    const t = coverageTargetOfConfig({
      fields: [
        { prop: 'name', label: '姓名' },
        { prop: 'phone', label: '手机号', inQuery: false },
      ],
      actions: ['add'],
    })
    expect(t.queryLabels).toEqual(['姓名'])
    expect(t.tableLabels).toEqual(['姓名', '手机号'])
  })
})
