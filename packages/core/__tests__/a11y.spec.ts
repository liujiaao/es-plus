import { describe, it, expect, beforeEach } from 'vitest'

/**
 * WP-C4 / D29 —— 表单错误的 aria 关联（core 的 `wireFormItemA11y`）。
 *
 * core 的测试环境没有 DOM，故这里用最小 DOM 桩验证**纯逻辑**：
 * 哪些节点配对、id 是否唯一、恢复时是否精确回收。
 * 真实浏览器里的效果由 `__tests__/e2e-runtime/tests/a11y.spec.ts` 见证
 * （那是唯一能证明「读屏真的能读到」的层）。
 */

/** 极简 DOM 桩：只实现本函数用到的 API。 */
class FakeEl {
  tag: string
  attrs = new Map<string, string>()
  classes = new Set<string>()
  children: FakeEl[] = []
  id = ''

  constructor(tag: string) {
    this.tag = tag
  }
  get classList() {
    return {
      contains: (c: string) => this.classes.has(c),
    }
  }
  getAttribute(name: string) {
    if (name === 'id') return this.id || null
    return this.attrs.get(name) ?? null
  }
  setAttribute(name: string, value: string) {
    if (name === 'id') this.id = value
    else this.attrs.set(name, value)
  }
  removeAttribute(name: string) {
    if (name === 'id') this.id = ''
    else this.attrs.delete(name)
  }
  querySelectorAll(sel: string): FakeEl[] {
    const out: FakeEl[] = []
    for (const c of this.children) {
      if (matches(c, sel)) out.push(c)
      out.push(...c.querySelectorAll(sel))
    }
    return out
  }
  querySelector(sel: string): FakeEl | null {
    return this.querySelectorAll(sel)[0] ?? null
  }
  appendChild(c: FakeEl) {
    this.children.push(c)
    return c
  }
}

function matches(el: FakeEl, sel: string): boolean {
  if (sel.includes(',')) return sel.split(',').some((s) => matches(el, s.trim()))
  if (sel.startsWith('.')) return el.classes.has(sel.slice(1))
  if (sel === 'input' || sel === 'textarea' || sel === 'select') return el.tag === sel
  return false
}

/** 造一个「表单项 → 错误节点 + 输入控件」的最小结构。 */
const makeItem = (withError: boolean, errorText = '请输入') => {
  const item = new FakeEl('div')
  item.classes.add('el-form-item')
  if (withError) item.classes.add('is-error')
  const input = new FakeEl('input')
  item.appendChild(input)
  if (withError) {
    const err = new FakeEl('div')
    err.classes.add('el-form-item__error')
    ;(err as FakeEl & { textContent?: string }).textContent = errorText
    item.appendChild(err)
  }
  return { item, input }
}

const SEL = {
  itemSelector: '.el-form-item',
  errorSelector: '.el-form-item__error',
  errorClassName: 'is-error',
  idPrefix: 'es-err',
}

// 动态 import：避免 core 在无 DOM 环境下顶层访问 document
const load = async () => {
  const mod = await import('../src/a11y')
  return mod.wireFormItemA11y
}

describe('WP-C4 — wireFormItemA11y（DOM 桩）', () => {
  let wire: Awaited<ReturnType<typeof load>>
  beforeEach(async () => {
    wire = await load()
  })

  it('错误态：控件得到 aria-invalid + aria-describedby 指向错误节点', () => {
    const root = new FakeEl('form')
    const { item, input } = makeItem(true)
    root.appendChild(item)
    expect(wire(root as never, SEL)).toBe(1)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const errId = item.querySelector('.el-form-item__error')!.id
    expect(errId, '错误节点没有 id —— aria-describedby 无处可指').toBeTruthy()
    expect(input.getAttribute('aria-describedby')).toBe(errId)
  })

  it('多个表单项的错误节点 id **互不相同**', () => {
    const root = new FakeEl('form')
    const a = makeItem(true)
    const b = makeItem(true)
    root.appendChild(a.item)
    root.appendChild(b.item)
    wire(root as never, SEL)
    const idA = a.item.querySelector('.el-form-item__error')!.id
    const idB = b.item.querySelector('.el-form-item__error')!.id
    expect(idA).toBeTruthy()
    expect(idB).toBeTruthy()
    // 曾用「每次调用重置的局部序号 + Date.now()」→ 两次 pass 撞成同一个 id，
    // 第二条错误文案被读屏跳过。改成模块级自增后必须不同。
    expect(idA, '两个错误节点拿到同一个 id —— aria-describedby 只指得到第一条').not.toBe(idB)
  })

  it('保留宿主已有的 aria-describedby（不覆盖，只追加）', () => {
    const root = new FakeEl('form')
    const { item, input } = makeItem(true)
    input.setAttribute('aria-describedby', 'host-hint')
    root.appendChild(item)
    wire(root as never, SEL)
    const ids = (input.getAttribute('aria-describedby') || '').split(' ')
    expect(ids).toContain('host-hint')
    expect(ids.length).toBe(2)
  })

  it('恢复后精确回收：aria-invalid 清掉、宿主的 describedby 原样保留', () => {
    const root = new FakeEl('form')
    const { item, input } = makeItem(true)
    input.setAttribute('aria-describedby', 'host-hint')
    root.appendChild(item)
    wire(root as never, SEL)
    expect((input.getAttribute('aria-describedby') || '').split(' ').length).toBe(2)

    // 变成「校验通过」：去掉 is-error 与错误节点
    item.classes.delete('is-error')
    item.children = item.children.filter((c) => !c.classes.has('el-form-item__error'))
    expect(wire(root as never, SEL)).toBe(0)
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(input.getAttribute('aria-describedby')).toBe('host-hint')
  })

  it('幂等：反复调用不重复追加 id', () => {
    const root = new FakeEl('form')
    const { item, input } = makeItem(true)
    root.appendChild(item)
    wire(root as never, SEL)
    const first = input.getAttribute('aria-describedby')
    wire(root as never, SEL)
    wire(root as never, SEL)
    expect(input.getAttribute('aria-describedby')).toBe(first)
    expect((first || '').split(' ').length).toBe(1)
  })

  it('无错误态的表单项不动（不给正常控件加 aria-invalid）', () => {
    const root = new FakeEl('form')
    const { item, input } = makeItem(false)
    root.appendChild(item)
    expect(wire(root as never, SEL)).toBe(0)
    expect(input.getAttribute('aria-invalid')).toBeNull()
    expect(input.getAttribute('aria-describedby')).toBeNull()
  })

  it('传 null / 非元素节点时安全返回 0', () => {
    expect(wire(null, SEL)).toBe(0)
    expect(wire(undefined, SEL)).toBe(0)
    expect(wire({} as never, SEL)).toBe(0)
  })
})
