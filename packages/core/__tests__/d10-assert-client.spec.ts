import { describe, it, expect, beforeEach, afterEach } from 'vitest'

/**
 * D10 —— 命令式弹窗在**服务端调用**时必须报一条清晰的错（而不是裸 ReferenceError）。
 *
 * ## 缺陷
 *
 * `useDialog()` 要 `document.createElement` 造容器、挂到 `document.body`、解析 `appendTo`
 * 选择器。SSR 期调用只会得到 `document is not defined` —— 堆栈指不到本库 API，
 * 用户分不清「是我在 setup 里调了它」还是「库坏了」。
 *
 * 修法：core 的 `assertClientSide(api)` 在入口前置一条**可操作**的错误，
 * 三端 `useDialog` 都调（同一份实现）。
 *
 * ## 环境注意
 *
 * core 的测试环境是 **node**（压根没有 document），所以两个方向都要**显式构造**：
 * 断言抛错时要确认真的是「没有 document」，断言不抛时要**临时造一个** document。
 * 直接写 `expect(typeof document).not.toBe('undefined')` 会依赖环境 —— 第一版就这么错了。
 */
type G = Record<string, unknown>

const withDocument = async <T,>(doc: unknown, fn: () => Promise<T> | T): Promise<T> => {
  const g = globalThis as G
  const saved = g.document
  if (doc === undefined) delete g.document
  else g.document = doc
  try {
    return await fn()
  } finally {
    if (saved === undefined) delete g.document
    else g.document = saved
  }
}

const catchError = async (fn: () => void): Promise<Error | null> => {
  try {
    fn()
    return null
  } catch (e) {
    return e as Error
  }
}

describe('D10 — assertClientSide', () => {
  let assertClientSide: (api: string, hint?: string) => void

  beforeEach(async () => {
    ;({ assertClientSide } = await import('../src/a11y'))
  })

  afterEach(() => {
    const g = globalThis as G
    delete g.document
  })

  it('浏览器端（有 document）不抛', async () => {
    await withDocument({ createElement: () => ({}) }, () => {
      expect(() => assertClientSide('useDialog')).not.toThrow()
    })
  })

  it('无 document 时抛错，且信息含 API 名 / SSR / document', async () => {
    const err = await withDocument(undefined, () => catchError(() => assertClientSide('useDialog')))
    expect(err, 'SSR 下调用 useDialog 竟没有报错 —— 会在别处以裸 ReferenceError 炸掉').toBeTruthy()
    const msg = String(err?.message ?? '')
    expect(msg).toContain('useDialog')
    expect(msg).toContain('SSR')
    expect(msg).toContain('document')
  })

  it('错误信息给出**正确做法**（onMounted / 客户端判断），不是只骂一句', async () => {
    const err = await withDocument(undefined, () => catchError(() => assertClientSide('useDialog')))
    const msg = String(err?.message ?? '')
    expect(msg).toMatch(/onMounted|客户端/)
    expect(msg).toMatch(/EsForm|EsTable|弹窗是客户端能力/)
  })

  it('自定义 hint 会被带上（宿主排查时有上下文）', async () => {
    const err = await withDocument(undefined, () =>
      catchError(() => assertClientSide('useDialog', '提示：改到 onMounted 里')),
    )
    expect(String(err?.message ?? '')).toContain('提示：改到 onMounted 里')
  })

  it('判据是 document 而不是 window（只给 window 的环境仍算服务端缺失）', async () => {
    const g = globalThis as G
    const savedWin = g.window
    g.window = {} // 有 window
    try {
      const err = await withDocument(undefined, () => catchError(() => assertClientSide('useDialog')))
      expect(err, '只有 window 没有 document 时也应拒绝 —— 本库要的是 document').toBeTruthy()
    } finally {
      if (savedWin === undefined) delete g.window
      else g.window = savedWin
    }
  })
})
