import { describe, it, expect } from 'vitest'
import {
  assessUndetermined,
  surfaceEntriesOfConfig,
  surfaceEntriesOfIntent,
  type SurfaceEntry,
} from '../src/undetermined.js'

// Wave 3·B2：欠定预算。spec 没说的决策 → 一条 assumption（可展示给用户确认）。
// 只报告、不判对错；显式 false 是「有意排除」，不是欠定。

const entry = (
  surface: SurfaceEntry['surface'],
  label: string,
  value?: boolean,
  formtype?: string,
): SurfaceEntry => ({
  surface,
  field: { prop: label.toLowerCase(), label, formtype },
  path: `/surfaces/${surface}/0`,
  value,
})

describe('assessUndetermined', () => {
  it('spec 只说了查询面：表格面的字段产生 nl-silent 假设', () => {
    const r = assessUndetermined(
      [entry('inQuery', '姓名'), entry('inTable', '手机号')],
      '学生管理，查询条件有姓名。',
    )
    expect(r.assumptions).toHaveLength(1)
    expect(r.assumptions[0]).toMatchObject({ reason: 'nl-silent' })
    expect(r.assumptions[0].question).toContain('手机号')
  })

  it('spec 穷举了表格面但没列该字段：nl-excluded（当前仍默认包含）', () => {
    const r = assessUndetermined(
      [entry('inTable', '邮箱')],
      '查询条件有姓名；表格展示姓名、手机号。',
    )
    expect(r.assumptions[0]).toMatchObject({ reason: 'nl-excluded' })
    expect(r.assumptions[0].question).toContain('没有「邮箱」')
  })

  it('显式 false = 有意排除，不产生假设', () => {
    const r = assessUndetermined([entry('inTable', '邮箱', false)], '查询条件有姓名。')
    expect(r.assumptions).toEqual([])
  })

  it('spec 明确提到进表单：inForm 不产生假设', () => {
    const r = assessUndetermined([entry('inForm', '姓名')], '表单里填姓名。')
    expect(r.assumptions).toEqual([])
  })

  it('formtype：没有控件措辞 → schema-default 假设（同一字段只报一次）', () => {
    const r = assessUndetermined(
      [
        entry('inTable', '金额', true, 'InputNumber'),
        entry('inForm', '金额', true, 'InputNumber'),
      ],
      '查询条件有金额。',
    )
    const types = r.assumptions.filter((a) => a.reason === 'schema-default')
    expect(types).toHaveLength(1)
    expect(types[0].question).toContain('InputNumber')
  })

  it('formtype：spec 说了控件 → 不产生假设', () => {
    const r = assessUndetermined(
      [entry('inForm', '金额', true, 'InputNumber')],
      '表单里金额用数字输入。',
    )
    expect(r.assumptions.filter((a) => a.reason === 'schema-default')).toEqual([])
  })

  it('无 spec → 没有依据归因，返回空', () => {
    expect(assessUndetermined([entry('inTable', '姓名')], '').assumptions).toEqual([])
  })

  it('limit / total：超出上限时截断但保留真实总数', () => {
    const entries = ['A', 'B', 'C', 'D'].map((x) => entry('inTable', x))
    const r = assessUndetermined(entries, '查询条件有姓名。', { limit: 2 })
    expect(r.assumptions).toHaveLength(2)
    expect(r.total).toBeGreaterThan(2)
  })
})

describe('投影助手', () => {
  it('surfaceEntriesOfConfig：显式 false 透传', () => {
    const entries = surfaceEntriesOfConfig({
      fields: [{ prop: 'a', label: 'A', inTable: false }],
    })
    expect(entries.find((e) => e.surface === 'inTable')?.value).toBe(false)
  })

  it('surfaceEntriesOfIntent：出现在该面即 true，路径带下标', () => {
    const entries = surfaceEntriesOfIntent({
      surfaces: { query: [{ prop: 'a', label: 'A' }], table: [] },
    })
    expect(entries).toHaveLength(1)
    expect(entries[0].path).toBe('/surfaces/inQuery/0')
    expect(entries[0].value).toBe(true)
  })
})
