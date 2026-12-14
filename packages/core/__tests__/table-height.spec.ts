import { describe, it, expect } from 'vitest'
import {
  parseTabHeight,
  computeTableHeight,
  DEFAULT_TABLE_HEIGHT,
  NEGATIVE_SLACK,
} from '../src/table-height'

/**
 * WP-C5 —— 表格高度算法的纯函数层（三端 `use-table-resize` 的单源）。
 *
 * 三份 `use-table-resize.ts`（161/196/170 行）镜像率最高，其中**真正会算错的**只有：
 *   1. `parseTabHeight` 的三类解析；
 *   2. 「容器高 − 表头 − 按钮条 − 分页器」的算式（含负值兜底）。
 * 其余是框架胶水，本来就必须各写一份。这里钉住这两段。
 */

describe('parseTabHeight — 三类解析（混为一谈就是静默吃单位）', () => {
  it('数字 → px', () => {
    expect(parseTabHeight(600)).toEqual({ kind: 'px', value: 600 })
    expect(parseTabHeight(0)).toEqual({ kind: 'px', value: 0 })
  })

  it('纯数字串 → px', () => {
    expect(parseTabHeight('600')).toEqual({ kind: 'px', value: 600 })
    expect(parseTabHeight(' 600 ')).toEqual({ kind: 'px', value: 600 })
  })

  it('带 px 的串 → px', () => {
    expect(parseTabHeight('600px')).toEqual({ kind: 'px', value: 600 })
    expect(parseTabHeight('600PX')).toEqual({ kind: 'px', value: 600 })
    expect(parseTabHeight('12.5px')).toEqual({ kind: 'px', value: 12.5 })
  })

  it('负数 px 也认（由调用方决定怎么用）', () => {
    expect(parseTabHeight('-40px')).toEqual({ kind: 'px', value: -40 })
  })

  it('**有单位**的其它值 → measure（必须交给「量真实容器」）', () => {
    for (const v of ['100%', '100vh', '1.5rem', '2em', '30vw']) {
      expect(parseTabHeight(v), v).toEqual({ kind: 'measure' })
    }
  })

  it('`100%` 不会被 parseInt 成 100（历史 bug：把「占满」当成 100px）', () => {
    expect(parseTabHeight('100%')).not.toEqual({ kind: 'px', value: 100 })
  })

  it('`1.5rem` 不会被 parseInt 成 1', () => {
    expect(parseTabHeight('1.5rem')).not.toEqual({ kind: 'px', value: 1 })
  })

  it('无法解析（undefined / 纯文本 / 空串）→ fallback', () => {
    for (const v of [undefined, '', '   ', 'auto', 'abc', 'px']) {
      expect(parseTabHeight(v as string | undefined), String(v)).toEqual({ kind: 'fallback' })
    }
  })

  it('NaN / Infinity 数字 → fallback（不是 px:NaN）', () => {
    expect(parseTabHeight(Number.NaN)).toEqual({ kind: 'fallback' })
    expect(parseTabHeight(Number.POSITIVE_INFINITY)).toEqual({ kind: 'fallback' })
  })
})

describe('computeTableHeight — 纯算式', () => {
  const base = {
    heightType: 'auto',
    tabHeight: { kind: 'fallback' } as const,
    containerHeight: 800,
    headBarHeight: 40,
    tbBtnHeight: 0,
    paginationHeight: 60,
  }

  it('fallback + auto → 默认 450 减去要减的部分', () => {
    // 450 - (40 + 0 + 60) = 350
    expect(computeTableHeight(base)).toBe(350)
  })

  it('像素 tabHeight 优先于 heightType', () => {
    expect(computeTableHeight({ ...base, tabHeight: { kind: 'px', value: 600 } })).toBe(500)
    // heightType 是 height 也不影响：px 优先
    expect(
      computeTableHeight({ ...base, heightType: 'height', tabHeight: { kind: 'px', value: 600 } }),
    ).toBe(500)
  })

  it('heightType=height 或「有单位」→ 用实测容器高', () => {
    expect(computeTableHeight({ ...base, heightType: 'height' })).toBe(800 - 100)
    expect(computeTableHeight({ ...base, tabHeight: { kind: 'measure' } })).toBe(800 - 100)
  })

  it('容器高是 NaN → 回退默认 450', () => {
    expect(computeTableHeight({ ...base, containerHeight: Number.NaN })).toBe(350)
  })

  it('容器比要减的还矮 → 用「要减的 + 余量」，不让高度变负', () => {
    // 注意：fallback 走默认 450，不会触发负值分支 —— 要让容器高真正参与，
    // 必须是 heightType='height'（或 tabHeight 带单位）。这是原实现的决策顺序。
    const h = computeTableHeight({ ...base, heightType: 'height', containerHeight: 50 })
    // base=50, total=100 → 50-100<0 → tabContainer = 100+300=400 → 400-100=300
    expect(h).toBe(NEGATIVE_SLACK)
    expect(h).toBeGreaterThan(0)
  })

  it('结果为整数（浏览器高度不认小数）', () => {
    const h = computeTableHeight({
      ...base,
      containerHeight: 800.7,
      headBarHeight: 40.4,
      paginationHeight: 60.4,
    })
    expect(Number.isInteger(h)).toBe(true)
  })

  it('各部分缺失（0 / undefined）按 0 处理', () => {
    expect(
      computeTableHeight({
        heightType: 'auto',
        tabHeight: { kind: 'fallback' },
        containerHeight: 0,
        headBarHeight: 0,
        tbBtnHeight: 0,
        paginationHeight: 0,
      }),
    ).toBe(DEFAULT_TABLE_HEIGHT)
  })

  it('extraHeight 参与扣减（antdv 的独立表头）', () => {
    // base: total = 40 + 0 + 60 = 100 → 450-100 = 350
    expect(computeTableHeight(base)).toBe(350)
    // 加 48 的表头 → total=148 → 450-148 = 302
    expect(
      computeTableHeight({ ...base, extraHeight: 48 }),
      'extraHeight 没被计入扣减 —— a-table 的「表头 + body」会超出容器盖住分页器',
    ).toBe(302)
  })

  it('extraHeight 缺省按 0（对 vue3/vue2 无影响）', () => {
    expect(computeTableHeight({ ...base, extraHeight: undefined })).toBe(computeTableHeight(base))
    expect(computeTableHeight({ ...base, extraHeight: 0 })).toBe(computeTableHeight(base))
  })

  it('extraHeight 也参与负值兜底的总和', () => {
    const h = computeTableHeight({
      ...base,
      heightType: 'height',
      containerHeight: 50,
      extraHeight: 20,
    })
    // total = 40+0+60+20 = 120 → 50-120<0 → tabContainer=120+300=420 → 420-120=300
    expect(h).toBe(NEGATIVE_SLACK)
  })

  it('常量是对外承诺（改它们会改变三端默认视觉）', () => {
    expect(DEFAULT_TABLE_HEIGHT).toBe(450)
    expect(NEGATIVE_SLACK).toBe(300)
  })
})
