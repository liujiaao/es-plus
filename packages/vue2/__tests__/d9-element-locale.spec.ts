import { describe, it, expect } from 'vitest'
import { applyElementLocale, elementLocaleHint, type ElementLocaleApply } from '../src/element-locale'

/**
 * D9（vue2 端）—— Element UI 没有可注入的 locale，本库只能**交给宿主**。
 *
 * 这段代码的价值不是「自己切 UI 语言」，而是：
 *   1. 提供一个**明确的钩子**（`elementLocaleApply`），让宿主用一行代码接上；
 *   2. 宿主没接时**明确告警**并给出可复制的修法 —— 而不是静默让分页器停在另一种语言。
 *
 * 本文件钉住钩子的行为契约（`true`/无返回值 = 成功，`false`/抛错 = 失败），
 * 以及降级路径不抛错 —— 组件库的 install 不该因为宿主的钩子写坏而失败。
 */
describe('D9(vue2) — applyElementLocale：宿主钩子的契约', () => {
  it('钩子收到解析出的 locale 名，无返回值视为成功', () => {
    const seen: string[] = []
    const apply: ElementLocaleApply = (name) => {
      seen.push(name)
    }
    expect(applyElementLocale('en-US', { apply })).toBe(true)
    expect(seen).toEqual(['en-US'])
  })

  it('钩子显式返回 false → 视为未对齐（install 会告警）', () => {
    expect(applyElementLocale('en-US', { apply: () => false })).toBe(false)
  })

  it('钩子返回 true → 对齐成功', () => {
    expect(applyElementLocale('zh-CN', { apply: () => true })).toBe(true)
  })

  it('宿主没提供钩子 → false（本库不假装能对齐）', () => {
    expect(applyElementLocale('en-US')).toBe(false)
    expect(applyElementLocale('en-US', {})).toBe(false)
  })

  it('钩子抛错 → false，且不把异常抛给 install', () => {
    const apply: ElementLocaleApply = () => {
      throw new Error('host hook boom')
    }
    expect(() => applyElementLocale('en-US', { apply })).not.toThrow()
    expect(applyElementLocale('en-US', { apply })).toBe(false)
  })

  it('locale 名原样传给宿主（不做大小写/别名归一，避免宿主对不上）', () => {
    const seen: string[] = []
    const apply: ElementLocaleApply = (n) => {
      seen.push(n)
    }
    for (const name of ['en-US', 'zh-CN', 'en-GB', 'ja-JP']) applyElementLocale(name, { apply })
    expect(seen).toEqual(['en-US', 'zh-CN', 'en-GB', 'ja-JP'])
  })
})

describe('D9(vue2) — 告警文案必须可操作', () => {
  const text = elementLocaleHint('en-US')

  it('点明是 Element UI 的文案、且原因是没有 ConfigProvider', () => {
    expect(text).toContain('Element UI')
    expect(text).toContain('ConfigProvider')
  })

  it('给出可直接复制的两种修法', () => {
    expect(text).toContain('Vue.use(ElementUI, { locale: en })')
    expect(text).toContain('locale.use(en)')
  })

  it('说明「两边都配会互相覆盖」的坑', () => {
    expect(text).toMatch(/互相覆盖|谁后跑谁生效/)
  })

  it('带上宿主传入的 locale 名，便于核对', () => {
    expect(text).toContain('en-US')
  })
})
