import { describe, it, expect } from 'vitest'
import { isInteractiveEventTarget } from '../src/dom-interactive'

/**
 * 行点击 vs 行内交互控件的边界（三端共用）。
 *
 * 背景（2026-12-09 旗舰案例）：操作按钮点击后 el-table 仍派发 row-click，宿主在
 * `@row-click` 里打开「详情」，把刚打开的「驳回」顶掉 —— 必须由组件层统一拦住。
 *
 * 本包 vitest 跑在 node 环境（core 无 DOM 依赖），这里用「带 closest 的假 target」测
 * 判定契约，并断言选择器覆盖三端；真实 DOM 行为由三端组件测试 + 浏览器 e2e 覆盖。
 */
describe('isInteractiveEventTarget — 交互控件不算行点击', () => {
  /** 假 target：closest 命中则返回一个占位元素，否则 null。 */
  const target = (hit: boolean, selectorSeen?: string[]) =>
    ({
      closest: (selector: string) => {
        selectorSeen?.push(selector)
        return hit ? {} : null
      },
    }) as unknown as EventTarget

  it('closest 命中 → 是交互控件（不当作行点击）', () => {
    expect(isInteractiveEventTarget(target(true))).toBe(true)
  })

  it('closest 未命中 → 普通单元格，行点击照常', () => {
    expect(isInteractiveEventTarget(target(false))).toBe(false)
  })

  it('空目标 / 无 closest 的 target（如事件已销毁）→ 不算交互', () => {
    expect(isInteractiveEventTarget(null)).toBe(false)
    expect(isInteractiveEventTarget(undefined)).toBe(false)
    expect(isInteractiveEventTarget({} as EventTarget)).toBe(false)
  })

  it('选择器覆盖三端：原生控件 + Element 与 Ant 组件类名 + role', () => {
    const seen: string[] = []
    isInteractiveEventTarget(target(false, seen))
    const selector = seen[0]
    for (const token of [
      'button',
      'a[href]',
      'input',
      'textarea',
      'select',
      '[role="button"]',
      '.el-button',
      '.el-checkbox',
      '.ant-btn',
      '.ant-checkbox',
    ]) {
      expect(selector).toContain(token)
    }
  })
})
