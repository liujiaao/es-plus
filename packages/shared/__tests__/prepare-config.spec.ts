import { describe, it, expect } from 'vitest'
import { prepareConfig } from '../src/prepare-config.js'

// prepareConfig 是 Wave 3·A1 的「唯一配置准备管线」：
//   normalize → 有界 repair → 严格校验（含 unknown-keys）。
// 本 spec 钉住三件事：合法零改动、未知键判红并带 did-you-mean、修复可回显但**不改语义**。

const valid = () => ({
  name: 'UserManage',
  apiUrl: '/api/users',
  fields: [{ prop: 'userName', label: '用户名', formtype: 'Input' }],
  actions: ['add', 'edit'],
})

describe('prepareConfig — 唯一配置准备管线', () => {
  it('合法配置：零改动、validation 通过', () => {
    const r = prepareConfig(valid())
    expect(r.validation.valid).toBe(true)
    expect(r.changes).toEqual([])
  })

  it('未知键：判非法，且 did-you-mean 指向正确键', () => {
    const r = prepareConfig({
      ...valid(),
      fields: [{ prop: 'userName', label: '用户名', formtype: 'Input', inQueryy: true }],
    })
    expect(r.validation.valid).toBe(false)
    const text = r.validation.errors.join('\n')
    expect(text).toContain('inQueryy')
    expect(text).toMatch(/did you mean "inQuery"/)
  })

  it('别名/搬迁：进入配置并记录在 changes（可回显）', () => {
    const r = prepareConfig({ ...valid(), rowkey: 'id' })
    expect(r.validation.valid).toBe(true)
    expect(r.changes.length).toBeGreaterThan(0)
    expect((r.config as { tableOptions?: { rowkey?: string } }).tableOptions?.rowkey).toBe('id')
  })

  it('不把省略键补成显式默认值（不改写输入语义）', () => {
    const r = prepareConfig(valid())
    expect(JSON.stringify(r.config)).not.toContain('inQuery')
  })

  it('畸形输入不抛错：回结构化 errors（管线保持 total）', () => {
    const r = prepareConfig({ name: 1, fields: 'nope' })
    expect(r.validation.valid).toBe(false)
    expect(r.validation.errors.length).toBeGreaterThan(0)
  })
})
