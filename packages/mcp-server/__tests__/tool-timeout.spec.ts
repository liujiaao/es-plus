import { describe, expect, it, vi, afterEach } from 'vitest'
import { resolveToolTimeoutMs, withToolTimeout } from '../src/tools/_tool-timeout.js'

/**
 * A39：工具的 per-call 超时与取消。
 *
 * 此前工具没有时间上限、也不看 `extra.signal` —— 宿主超时/取消后我们这边还在算，
 * 下一次调用会叠加上一次没结束的计算。这组用例钉住三条行为：
 *
 *   1. 正常快返回：原样透传（不能被包装改变结果形状）；
 *   2. 超时：回 **可操作的** 错误（说明「本次没有任何结果」+ 怎么调超时），不是干等；
 *   3. 取消：开始前已 abort 不启动 handler；执行中 abort 立即结束。
 */
afterEach(() => {
  vi.useRealTimers()
})

const textOf = (r: any) => String(r?.content?.[0]?.text ?? '')

describe('withToolTimeout（A39）', () => {
  it('快返回原样透传（包装不改变结果）', async () => {
    const result = await withToolTimeout('t_fast', () => ({ content: [{ type: 'text', text: 'ok' }] }), undefined, 1000)
    expect(result).toEqual({ content: [{ type: 'text', text: 'ok' }] })
  })

  it('同步抛错照常冒泡（不是超时，不能被吞）', async () => {
    await expect(
      withToolTimeout(
        't_throw',
        () => {
          throw new Error('boom')
        },
        undefined,
        1000,
      ),
    ).rejects.toThrow('boom')
  })

  it('超时：返回 isError + 工具名 + 两条改法，且明确「没有任何结果」', async () => {
    vi.useFakeTimers()
    const p = withToolTimeout('t_slow', () => new Promise((r) => setTimeout(() => r('late'), 5000)), undefined, 50)
    await vi.advanceTimersByTimeAsync(60)
    const r: any = await p
    expect(r.isError).toBe(true)
    const t = textOf(r)
    expect(t).toContain('t_slow')
    expect(t, '必须说明本次没有产出，避免宿主以为拿到了部分结果').toContain('没有产出任何结果')
    expect(t, '要给出可操作的改法').toContain('ES_PLUS_TOOL_TIMEOUT_MS')
    expect(t).toContain('拆小')
  })

  it('开始前已取消：不启动 handler，直接回可读结果', async () => {
    const run = vi.fn(() => 'should-not-run')
    const ctrl = new AbortController()
    ctrl.abort()
    const r: any = await withToolTimeout('t_pre', run, { signal: ctrl.signal }, 1000)
    expect(run, '已取消时不应启动 handler').not.toHaveBeenCalled()
    expect(r.isError).toBe(true)
    expect(textOf(r)).toContain('t_pre')
    expect(textOf(r)).toContain('没有执行任何计算')
  })

  it('执行中取消：立即结束并回可读结果（不等满超时）', async () => {
    const ctrl = new AbortController()
    const p = withToolTimeout(
      't_abort',
      () => new Promise((r) => setTimeout(() => r('late'), 5000)),
      { signal: ctrl.signal },
      30_000,
    )
    ctrl.abort()
    const r: any = await p
    expect(r.isError).toBe(true)
    expect(textOf(r)).toContain('已被宿主取消')
  })

  it('timeoutMs=0：显式关闭超时（本地逃生舱）', async () => {
    vi.useFakeTimers()
    const p = withToolTimeout(
      't_off',
      () => new Promise((r) => setTimeout(() => r('done'), 10_000)),
      undefined,
      0,
    )
    await vi.advanceTimersByTimeAsync(10_100)
    const r: any = await p
    expect(r).toBe('done')
  })

  it('resolveToolTimeoutMs：默认 60s；环境变量覆盖；非法值回落默认', () => {
    expect(resolveToolTimeoutMs({} as NodeJS.ProcessEnv)).toBe(60_000)
    expect(resolveToolTimeoutMs({ ES_PLUS_TOOL_TIMEOUT_MS: '1500' } as NodeJS.ProcessEnv)).toBe(1500)
    expect(resolveToolTimeoutMs({ ES_PLUS_TOOL_TIMEOUT_MS: '0' } as NodeJS.ProcessEnv)).toBe(0)
    // 拼错/负数 不抛错、回落默认（环境变量坏掉不该让服务器起不来）
    expect(resolveToolTimeoutMs({ ES_PLUS_TOOL_TIMEOUT_MS: 'abc' } as NodeJS.ProcessEnv)).toBe(60_000)
    expect(resolveToolTimeoutMs({ ES_PLUS_TOOL_TIMEOUT_MS: '-5' } as NodeJS.ProcessEnv)).toBe(60_000)
  })
})
