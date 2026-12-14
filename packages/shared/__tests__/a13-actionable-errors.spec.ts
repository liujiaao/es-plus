import { describe, it, expect } from 'vitest'
import { generateFromConfig } from '../src/structured-generator'
import { emitScene } from '../src/scene/emit'

/**
 * A13 —— 错误信息必须**可操作**：路径、期望值、did-you-mean、改法。
 *
 * 两个真实缺陷（都是「错误说了，但说了等于没说」）：
 *
 * 1. `generateFromConfig` 只给 `path: message`，没有 did-you-mean、没有「该怎么改」；
 *    更糟的是**嵌套层的未知键根本不报** —— zod 默认 strip，配置看着对、产物里没有那个键。
 * 2. `emitScene` 缺必填键时只剩 JS 内部细节：`Cannot read properties of undefined
 *    (reading 'length')`。既没有路径也没说该补什么，读者只会以为库坏了。
 */

const capture = (fn: () => unknown): string => {
  try {
    fn()
    return '(没有抛错)'
  } catch (e) {
    return String((e as Error).message)
  }
}

describe('A13 — generateFromConfig 的错误可操作', () => {
  it('未知键给出 did-you-mean（拼错的顶层键）', () => {
    const msg = capture(() =>
      generateFromConfig({ name: 'X', apiUrl: '/a', fidels: [], action: ['edit'] } as never),
    )
    expect(msg).toContain('did you mean "fields"')
    expect(msg).toContain('did you mean "actions"?')
    // 未知键必须单独成块，并说清后果（不会被读取）
    expect(msg).toContain('不会被读取')
  })

  it('类型错误附带「改法」而不是只复述错误', () => {
    const msg = capture(() =>
      generateFromConfig({ name: 'X', apiUrl: '/a', fields: 'nope', actions: ['edit'] } as never),
    )
    expect(msg).toContain('fields:')
    expect(msg).toContain('改法：')
  })

  it('枚举取值错误给出的改法点名大小写（Input ≠ input）', () => {
    const msg = capture(() =>
      generateFromConfig({
        name: 'X',
        apiUrl: '/a',
        fields: [{ prop: 'a', label: 'A', formtype: 123 }],
        actions: ['edit'],
      } as never),
    )
    expect(msg).toMatch(/formtype/)
    expect(msg).toContain('改法：')
    expect(msg).toMatch(/允许值|允许集合/)
  })

  it('错误带「共几处」的总数，便于判断是否值得一次修完', () => {
    const msg = capture(() =>
      generateFromConfig({ name: 'X', apiUrl: '/a' } as never),
    )
    expect(msg).toMatch(/校验（\d+ 处）/)
  })

  it('合法配置不抛错（回归：别把闸门收得误伤）', () => {
    expect(() =>
      generateFromConfig({
        name: 'X',
        apiUrl: '/a',
        fields: [{ prop: 'a', label: 'A', formtype: 'Input' }],
        actions: ['edit'],
      } as never),
    ).not.toThrow()
  })
})

describe('A13 — emitScene 的失败必须能定位', () => {
  it('缺必填 fields 时列出契约问题，而不是只抛 JS 内部错误', () => {
    const r = emitScene({ scene: 'table', intent: { columns: [{ label: 'X' }] } as never })
    expect(r.isError).toBe(true)
    const text = String(r.text)
    // 判据一：必须点出缺的是哪个键
    expect(text).toContain('fields')
    // 判据二：必须列出该场景**接受**的键（否则读者不知道能填什么）
    expect(text).toMatch(/accepted keys|接受/)
    // 判据三：原始异常保留，便于排查「是不是库自己的 bug」
    expect(text).toContain('原始异常')
  })

  it('缺必填时不再把裸 TypeError 当唯一信息', () => {
    const r = emitScene({ scene: 'table', intent: {} as never })
    const text = String(r.text)
    expect(text).not.toBe('Error generating table: Cannot read properties of undefined (reading \'length\')')
    expect(text).toContain('输入不合场景契约')
  })

  it('合法意图照常发射（回归）', () => {
    const r = emitScene({
      scene: 'table',
      intent: { fields: [{ prop: 'a', label: 'A', formtype: 'Input' }] } as never,
    })
    expect(r.isError).toBeFalsy()
    expect(String(r.text)).toContain('es-table')
  })
})
