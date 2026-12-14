import { describe, it, expect } from 'vitest'
import {
  checkQueryFields,
  checkConfigTableOut,
  CONFIG_FORM_FIELD_KEYS,
  CONFIG_TABLE_OUT_KEYS,
} from '../src/request'

/**
 * D8 —— 两套字段映射的键集**不是**同一套，判据语义也**刻意不同**。
 *
 * · `ConfigFormFieldOut`（内部）：total / pageSize / current / **listData**
 *   被原样当作 fieldOutput 用，少一个键就留下 undefined 的取值路径 → **要求齐全**。
 * · `ConfigTableOut`（用户面）：total / pageSize / current / **tableData**
 *   宿主只需映射与默认不同的字段 → **部分映射合法**。
 *
 * ## 这条测试曾经写反过，值得记一笔
 *
 * 我最初判断三端本地判据（「对象里的键都在白名单」，不要求齐全）是 bug，
 * 理由是「漏 tableData 会被原样采用 → 空表」。改成「要求 4 个键齐全」后，
 * `generated-runtime.spec` 的 golden 用例 `31-inventory-response-map` 立刻变红 ——
 * 它的配置正是 `{ tableData: 'list', total: 'totalCount' }`（只映射 2 个键），
 * 而消费侧逐键遍历、只映射出现的键。
 *
 * 结论：**部分映射是既有契约**，我原来的「修复」是回归。保留这条注释是为了
 * 让后来者不要用同样的推理再改坏一次。
 */
describe('D8 — checkConfigTableOut（用户面，允许部分映射）', () => {
  it('完整映射通过', () => {
    expect(
      checkConfigTableOut({ total: 'records', pageSize: 'size', current: 'pageNo', tableData: 'rows' }),
    ).toBe(true)
  })

  it('**部分映射必须通过**（golden 用例的真实形状）', () => {
    expect(
      checkConfigTableOut({ tableData: 'list', total: 'totalCount' }),
      '部分映射被拒 → 整份配置回落默认映射 → 空表（这正是 golden 用例抓到的回归）',
    ).toBe(true)
    expect(checkConfigTableOut({ tableData: 'rows' })).toBe(true)
  })

  it('空对象不通过（否则「配了个空映射」被原样采用 → 什么都不映射）', () => {
    expect(checkConfigTableOut({})).toBe(false)
  })

  it('白名单外的键不通过（拼写错误的映射会静默失效，必须拦住）', () => {
    expect(checkConfigTableOut({ tableData: 'rows', extra: 'x' })).toBe(false)
    expect(checkConfigTableOut({ tabelData: 'rows' })).toBe(false)
  })

  it('非空字符串之外的值不通过', () => {
    expect(checkConfigTableOut({ tableData: '' })).toBe(false)
    expect(checkConfigTableOut({ tableData: 1 })).toBe(false)
  })

  it('内部键 listData 不算用户面的键（两套键不能混用）', () => {
    expect(checkConfigTableOut({ listData: 'rows' })).toBe(false)
  })

  it('非对象一律不通过', () => {
    for (const v of [null, undefined, [], 'x', 1, true]) expect(checkConfigTableOut(v)).toBe(false)
  })
})

describe('D8 — checkQueryFields（内部约定，要求齐全）', () => {
  it('完整内部映射通过（含 listData）', () => {
    expect(
      checkQueryFields({ total: 'records', pageSize: 'pageSize', current: 'pageNo', listData: 'rows' }),
    ).toBe(true)
  })

  it('少一个键就不通过（内部路径会把缺键带成 undefined 取值）', () => {
    expect(checkQueryFields({ total: 'records', pageSize: 'p', current: 'c' })).toBe(false)
  })

  it('用户面的 tableData 不算内部完整映射', () => {
    expect(checkQueryFields({ total: 'a', pageSize: 'b', current: 'c', tableData: 'd' })).toBe(false)
  })
})

describe('D8 — 键集常量是唯一真源', () => {
  it('两套键集各自 4 项且只有第 4 项不同', () => {
    expect([...CONFIG_FORM_FIELD_KEYS]).toEqual(['total', 'pageSize', 'current', 'listData'])
    expect([...CONFIG_TABLE_OUT_KEYS]).toEqual(['total', 'pageSize', 'current', 'tableData'])
    expect(CONFIG_FORM_FIELD_KEYS.slice(0, 3)).toEqual(CONFIG_TABLE_OUT_KEYS.slice(0, 3))
  })
})
