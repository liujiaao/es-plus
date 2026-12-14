import { describe, it, expect, vi } from 'vitest'
import { invokeListenToCallBack } from '../src/request'

/**
 * D8 同类副本收敛 —— `invokeListenToCallBack`。
 *
 * 三端此前各写一份 `getListenToCallBack`（vue3 9 行 / vue2 7 行 / antdv 7 行），
 * 逻辑逐字相同。这类副本的代价不是行数，而是「改一处忘两端」：
 * 例如某端给宿主回调加了 try/catch，另两端就没有。
 *
 * `listenToCallBack` 是「事件名 → 函数」的**映射**，且支持旧名别名
 * （由 core 的 `getCallback` 解析：`brcb`→`beforeRequest`、`qrcb`→`afterResponse`）。
 * 本函数只补「没配置 → undefined」「解析结果不是函数 → undefined」两条。
 *
 * 注意：传**裸函数**不会对全部事件生效（`getCallback` 按属性名取值，函数上没有该属性）——
 * 这是既有约定，测试里明确钉住，免得有人按「单函数通用」的直觉改错。
 */
describe('D8d — invokeListenToCallBack', () => {
  it('映射形态：命中事件名时调用并返回其结果', () => {
    const before = vi.fn(() => ({ rewritten: true }))
    const after = vi.fn(() => 'after')
    const cb = { beforeRequest: before, afterResponse: after }
    expect(invokeListenToCallBack(cb, 'beforeRequest', { a: 1 })).toEqual({ rewritten: true })
    expect(before).toHaveBeenCalledWith({ a: 1 })
    expect(invokeListenToCallBack(cb, 'afterResponse', { b: 2 })).toBe('after')
    expect(after).toHaveBeenCalledWith({ b: 2 })
  })

  it('映射里没有该事件名 → undefined（不是抛错）', () => {
    const before = vi.fn()
    expect(invokeListenToCallBack({ beforeRequest: before }, 'afterResponse', {})).toBeUndefined()
    expect(before).not.toHaveBeenCalled()
  })

  it('裸函数**不**对全部事件生效（既有约定：必须是映射）', () => {
    const fn = vi.fn()
    expect(invokeListenToCallBack(fn, 'beforeRequest', { a: 1 })).toBeUndefined()
    expect(fn).not.toHaveBeenCalled()
  })

  it('旧名别名可用（brcb → beforeRequest、qrcb → afterResponse）', () => {
    const legacyBefore = vi.fn(() => 'legacy-before')
    const legacyAfter = vi.fn(() => 'legacy-after')
    expect(invokeListenToCallBack({ brcb: legacyBefore }, 'beforeRequest', {})).toBe('legacy-before')
    expect(invokeListenToCallBack({ qrcb: legacyAfter }, 'afterResponse', {})).toBe('legacy-after')
  })

  it('新名优先于旧名（同一配置里两个都给了）', () => {
    const newer = vi.fn(() => 'new')
    const legacy = vi.fn(() => 'legacy')
    expect(invokeListenToCallBack({ beforeRequest: newer, brcb: legacy }, 'beforeRequest', {})).toBe('new')
    expect(legacy).not.toHaveBeenCalled()
  })

  it('未配置（undefined / null / 空对象）→ undefined', () => {
    for (const v of [undefined, null, {}, 'not-a-fn', 0, false]) {
      expect(invokeListenToCallBack(v, 'beforeRequest', {}), String(v)).toBeUndefined()
    }
  })

  it('宿主回调的返回值原样透传（含 undefined/falsy）', () => {
    expect(invokeListenToCallBack({ beforeRequest: () => undefined }, 'beforeRequest', {})).toBeUndefined()
    expect(invokeListenToCallBack({ beforeRequest: () => 0 }, 'beforeRequest', {})).toBe(0)
    expect(invokeListenToCallBack({ beforeRequest: () => '' }, 'beforeRequest', {})).toBe('')
    expect(invokeListenToCallBack({ beforeRequest: () => false }, 'beforeRequest', {})).toBe(false)
  })

  it('宿主回调抛错 → 原样冒泡（由调用方决定是否吞）', () => {
    const boom = new Error('host boom')
    const cb = {
      beforeRequest: () => {
        throw boom
      },
    }
    expect(() => invokeListenToCallBack(cb, 'beforeRequest', {})).toThrow(boom)
  })

  it('参数原样透传（引用不变，不做深拷贝）', () => {
    const payload = { nested: { deep: true } }
    let received: unknown
    invokeListenToCallBack(
      {
        beforeRequest: (p: unknown) => {
          received = p
        },
      },
      'beforeRequest',
      payload,
    )
    expect(received).toBe(payload)
  })
})
