import { describe, it, expect } from 'vitest'
import { normalizeSpanResult } from '../src/merge-span'

/**
 * `spanMethod` 返回值归一化（D4）。
 *
 * `spanMethod` 是宿主写的任意闭包，返回值有三种合法形态（el-table 支持数组与
 * `{rowspan,colspan}`，vxe/antdv 用 `{rowSpan,colSpan}`）。归一化放在 core 而不是
 * 三端各写一份 —— 「三端等价」由构造保证，不靠复制实现对齐。
 *
 * 非法值刻意**不抛错**：它是渲染期代码，抛错会把整张表打掉；按「不合并」处理更安全。
 */
describe('normalizeSpanResult', () => {
  it('数组形态 [rowspan, colspan]', () => {
    expect(normalizeSpanResult([2, 1])).toEqual({ rowSpan: 2, colSpan: 1 })
    expect(normalizeSpanResult([0, 0])).toEqual({ rowSpan: 0, colSpan: 0 })
  })

  it('小写对象形态 { rowspan, colspan }（el-table 文档写法）', () => {
    expect(normalizeSpanResult({ rowspan: 3, colspan: 2 })).toEqual({ rowSpan: 3, colSpan: 2 })
  })

  it('驼峰对象形态 { rowSpan, colSpan }（vxe / antdv 写法）', () => {
    expect(normalizeSpanResult({ rowSpan: 4, colSpan: 1 })).toEqual({ rowSpan: 4, colSpan: 1 })
  })

  it('缺一个键时另一个按 1 兜底', () => {
    expect(normalizeSpanResult({ rowSpan: 2 })).toEqual({ rowSpan: 2, colSpan: 1 })
    expect(normalizeSpanResult({ colSpan: 3 })).toEqual({ rowSpan: 1, colSpan: 3 })
  })

  it('非法值一律按「不合并」，且**不抛错**（渲染期抛错会打掉整表）', () => {
    for (const v of [undefined, null, 1, 'x', true, {}, [], [NaN, NaN]]) {
      expect(() => normalizeSpanResult(v)).not.toThrow()
      expect(normalizeSpanResult(v)).toEqual({ rowSpan: 1, colSpan: 1 })
    }
  })

  it('字符串数字被接受（宿主可能从 JSON 里拿到 "2"）', () => {
    expect(normalizeSpanResult(['2', '1'])).toEqual({ rowSpan: 2, colSpan: 1 })
  })
})
