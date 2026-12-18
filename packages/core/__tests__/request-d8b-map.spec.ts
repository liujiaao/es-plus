import { describe, it, expect } from 'vitest'
import { mapConfigTableOut } from '../src/request'

/**
 * D8 第二批 —— core 纯映射的**契约**。
 *
 * 三端此前各写一份 `formatConfigOut`，而它是「取值 + 写 ref」混在一起的过程式函数，
 * 所以 core 的同名函数无法复用（它走**内部** `listData` 约定、返回映射结果）。
 * 抽出 `mapConfigTableOut` 纯映射后，三端只保留「把结果落到自己的 ref」的薄层
 * （`applyConfigOut`）——那一层无法共用：
 *
 *   · vue3 / vue2：`showPagination` 可直接赋值（服务端返回 total 就点亮分页器）；
 *   · antdv：`showPagination` 是**只读 computed**，不可赋值。
 *
 * 端到端（映射真的落到 DOM）由 `__tests__/generated-runtime.spec.ts` 的 golden 用例
 * `31-inventory-response-map` 见证：它的配置正是 `{ tableData: 'list', total: 'totalCount' }`，
 * 断言渲染出的行数 —— 这条用例在 D8 第二批重构前后都绿，说明重构行为等价。
 * 本文件只钉纯映射语义，避免再用脆弱的 httpRequest 装配去重复验证同一件事。
 */
const KEYLIST = ['total', 'tableData']

describe('D8b — mapConfigTableOut：数组响应快路径', () => {
  it('响应本身是数组 → 整段作列表，total 取长度', () => {
    const r = mapConfigTableOut([{ id: 1 }, { id: 2 }], { tableData: 'list', total: 'totalCount' }, KEYLIST)
    expect(r.hasTableData).toBe(true)
    expect(r.tableData).toHaveLength(2)
    expect(r.pagination.total).toBe(2)
    expect(r.hasTotal).toBe(true)
  })

  it('keyList 不含 tableData 时忽略数组响应（不误设数据）', () => {
    const r = mapConfigTableOut([{ id: 1 }], { tableData: 'list' }, ['total'])
    expect(r.hasTableData).toBe(false)
    expect(r.pagination.total).toBeUndefined()
  })
})

describe('D8b — mapConfigTableOut：按映射取值', () => {
  it('顶层键命中', () => {
    const r = mapConfigTableOut(
      { list: [{ id: 1 }], totalCount: 42 },
      { tableData: 'list', total: 'totalCount' },
      KEYLIST,
    )
    expect(r.tableData).toHaveLength(1)
    expect(r.pagination.total).toBe(42)
  })

  it('顶层缺失时回落到深度查找（后端把数据包在 data 里）', () => {
    const r = mapConfigTableOut(
      { data: { rows: [{ id: 7 }], count: '9' } },
      { tableData: 'rows', total: 'count' },
      KEYLIST,
    )
    expect(r.tableData).toHaveLength(1)
    expect(r.pagination.total).toBe(9)
  })

  it('tableData 映射到的不是数组 → 空数组（不把脏值当列表）', () => {
    const r = mapConfigTableOut({ list: 'oops' }, { tableData: 'list' }, KEYLIST)
    expect(r.hasTableData).toBe(true)
    expect(r.tableData).toEqual([])
  })

  it('total 非法值 → 0（与旧 parseInt 行为一致）', () => {
    const r = mapConfigTableOut({ totalCount: 'abc' }, { total: 'totalCount' }, ['total'])
    expect(r.pagination.total).toBe(0)
    expect(r.hasTotal).toBe(true)
  })

  it('数字直通（不被 parseInt 截断）', () => {
    const r = mapConfigTableOut({ pageSize: 20.5 }, { pageSize: 'pageSize' }, ['pageSize'])
    expect(r.pagination.pageSize).toBe(20.5)
  })
})

describe('D8b — mapConfigTableOut：只提取被要求且被映射的键', () => {
  it('keyList 之外的映射键不进结果', () => {
    const r = mapConfigTableOut(
      { list: [], totalCount: 1, cur: 3 },
      { tableData: 'list', total: 'totalCount', current: 'cur' },
      KEYLIST,
    )
    expect(r.pagination.current).toBeUndefined()
  })

  it('映射里没出现的分页键不写入（避免把未映射字段写成 0）', () => {
    const r = mapConfigTableOut({ list: [] }, { tableData: 'list' }, ['total', 'tableData'])
    expect('total' in r.pagination).toBe(false)
    expect(r.hasTotal).toBe(false)
  })

  it('映射为空/非对象 → 什么都不提取（对应「回落默认映射」的调用方语义）', () => {
    for (const cfg of [{}, null, undefined, 'x']) {
      const r = mapConfigTableOut({ list: [] }, cfg, KEYLIST)
      expect(r.hasTableData).toBe(false)
      expect(Object.keys(r.pagination)).toEqual([])
    }
  })
})
