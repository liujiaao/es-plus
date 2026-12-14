import { describe, it, expect, vi } from 'vitest'
import { createSSRApp, h, defineComponent } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { ElDialog } from 'element-plus'

vi.mock('../src/components/es-dialog/src/use-dialog', () => ({
  useDialog: vi.fn(() => ({ close: vi.fn(), destroy: vi.fn() })),
  default: vi.fn(() => ({ close: vi.fn(), destroy: vi.fn() })),
}))
vi.mock('../src/components/es-table', () => ({ default: { name: 'EsTable', install: vi.fn() } }))

import EsDialog from '../src/components/es-dialog/src/component.vue'

/**
 * D10 —— 弹窗必须能**服务端渲染**（SSR）。
 *
 * ## 缺陷（真实存在，且是本轮最严重的一类）
 *
 * `initDialogHeight` 是 **computed**，内部调 `getMaxContentHeight()` → `window.innerHeight`。
 * computed 在**渲染期**求值 —— 服务端没有 `window`，于是整页 SSR 直接抛
 * `window is not defined`。一个纯展示属性把整页打挂，而单元测试/浏览器测试都发现不了
 * （它们都有 window）。
 *
 * 对照：vue2 / antdv 两端**早就有** `typeof window !== 'undefined' ? window.innerHeight : 800`
 * 的守卫 —— 只有 vue3 漏了，典型的三端漂移。
 *
 * ## 这个测试一开始**没有牙齿**（两处都要记住）
 *
 * 1. `visible: false` 时 ElDialog 不渲染内容，`initDialogHeight` 这个 computed
 *    **根本不会被求值** → 有 bug 也是绿的。必须用 `visible: true`。
 * 2. `delete globalThis.window` 在 happy-dom 下**删不掉**（属性不可配置），
 *    于是「没有 window」的条件根本没建立。改为 `globalThis.window = undefined`：
 *    裸 `window` 取值为 undefined，`window.innerHeight` 才会真的抛。
 *
 * 判据：SSR 能渲染出 HTML 即通过；抛 `window is not defined` / `Cannot read properties of undefined`
 * 即失败（反向验证确认过）。
 */

/** 在「没有 window」的条件下跑一段渲染（Node/happy-dom 里模拟服务端）。 */
const withoutWindow = async <T,>(fn: () => Promise<T>): Promise<T> => {
  const g = globalThis as Record<string, unknown>
  const saved = g.window
  g.window = undefined
  try {
    return await fn()
  } finally {
    g.window = saved
  }
}

const renderDialog = () =>
  renderToString(
    createSSRApp(
      defineComponent({
        setup() {
          return () =>
            h(
              EsDialog,
              // 必须 visible: true —— 否则 ElDialog 不渲染内容，高度 computed 不会被求值
              { visible: true, title: 'SSR 弹窗', maxHeight: '600px' } as never,
              () => h('div', 'content'),
            )
        },
      }),
    ),
  )

describe('D10 — EsDialog 的 SSR 安全性', () => {
  it('没有 window 时也能渲染出 HTML（不再抛 window is not defined）', async () => {
    const html = await withoutWindow(renderDialog)
    expect(typeof html).toBe('string')
    expect(html.length).toBeGreaterThan(0)
  })

  it('SSR 输出里不含 NaN / undefined 高度', async () => {
    const html = await withoutWindow(renderDialog)
    expect(html).not.toContain('NaN')
    expect(html).not.toContain('undefinedpx')
  })

  it('有 window 时仍能渲染（对照：确认失败点确实在我们代码而非 UI 库）', async () => {
    const html = await renderDialog()
    expect(typeof html).toBe('string')
    expect(html.length).toBeGreaterThan(0)
  })

  it('ElDialog 本身在无 window 时也可渲染（把「谁崩的」钉在对照上）', async () => {
    const html = await withoutWindow(() =>
      renderToString(
        createSSRApp(
          defineComponent({
            setup() {
              return () => h(ElDialog, { modelValue: true } as never, () => h('div', 'x'))
            },
          }),
        ),
      ),
    )
    expect(typeof html).toBe('string')
  })
})
