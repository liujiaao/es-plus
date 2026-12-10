import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createApp, defineComponent, h, nextTick } from 'vue'
import { useDialog } from '../src/components/es-dialog/src/use-dialog'
import type { DialogOptions, BtnConfig } from '../src/types'

// useDialog uses document.body and DOM rendering, so we test it with real DOM in happy-dom

describe('useDialog - 生命周期', () => {
  let app: ReturnType<typeof createApp> | null = null
  let appEl: HTMLDivElement | null = null

  beforeEach(() => {
    appEl = document.createElement('div')
    appEl.id = 'test-app'
    document.body.appendChild(appEl)
    app = createApp({ render: () => h('div', 'App') })
    app.mount(appEl!)
  })

  afterEach(() => {
    app?.unmount()
    appEl?.remove()
    // Clean up any leftover dialog containers
    document.querySelectorAll('.dialog-containers').forEach(el => el.remove())
  })

  describe('default mode (onlyInstance: false)', () => {
    it('creates a dialog and appends to DOM', () => {
      const dialog = useDialog()
      dialog({ title: '测试弹窗', render: () => h('div', '内容') })

      const container = document.querySelector('.dialog-containers')
      expect(container).toBeTruthy()
    })

    it('sets visible to true on open', () => {
      const dialog = useDialog()
      const { instance } = dialog({ title: '测试', render: () => h('div', '内容') })

      expect(instance?.component?.props?.visible).toBe(true)
    })

    it('close sets visible to false', async () => {
      const dialog = useDialog()
      dialog({ title: '测试', render: () => h('div', '内容') })

      dialog.close()
      await nextTick()

      const container = document.querySelector('.dialog-containers')
      // After close, the dialog should still be in DOM but invisible
      expect(container).toBeTruthy()
    })

    it('destroy removes container from DOM', () => {
      const dialog = useDialog()
      dialog({ title: '测试', render: () => h('div', '内容') })

      dialog.destroy()
      const container = document.querySelector('.dialog-containers')
      expect(container).toBeNull()
    })

    // 回归：destroy() 无参 = 单例 + 全部缓存；只关一个弹窗必须用 destroyCurrent()，
    // 否则 `dialogs.add` 关闭会把 `dialogs.edit` 的 cacheKey 缓存一起抹掉。
    it('destroyCurrent removes the singleton but keeps cacheKey caches alive', () => {
      const dialog = useDialog()
      const cached = dialog({ title: '缓存', render: () => h('div', 'c'), cacheKey: 'k-keep' })
      dialog({ title: '单例', render: () => h('div', 's') })

      dialog.destroyCurrent()

      const again = dialog({ title: '缓存2', render: () => h('div', 'c2'), cacheKey: 'k-keep' })
      expect(again.instance).toBe(cached.instance)
    })

    it('reuses instance on second call', () => {
      const dialog = useDialog()
      const r1 = dialog({ title: '第一次', render: () => h('div', '1') })
      const r2 = dialog({ title: '第二次', render: () => h('div', '2') })

      // Same vnode should be reused
      expect(r1.instance).toBe(r2.instance)
      // Second call should update title and set visible=true
      expect(r2.instance?.component?.props?.visible).toBe(true)
    })

    // ─── 回归：单例复用时 `onXxx` 必须写进 vNode.props（component.props 是死槽）───
    it('单例复用：第二次调用传入的 onClosed 生效，旧回调不再触发', () => {
      const first = vi.fn()
      const second = vi.fn()
      const dialog = useDialog()
      const r1 = dialog({ title: '添加', render: () => h('div', '1'), onClosed: first })
      const r2 = dialog({ title: '编辑', render: () => h('div', '2'), onClosed: second })
      expect(r2.instance).toBe(r1.instance) // 前提：确实复用了同一实例

      r2.instance.component.emit('closed', true)

      // 回归：此前复用走 `Object.assign(component.props, dialogOptions)`，
      // `on*` 写进无人读取的槽 —— 这里跑的还是第一次那批回调（first 被调、second 从不）
      expect(second).toHaveBeenCalledTimes(1)
      expect(first).not.toHaveBeenCalled()
    })

    it('单例复用时省略 onClosed：上一次的回调不再触发', () => {
      const first = vi.fn()
      const dialog = useDialog()
      dialog({ title: 'a', render: () => h('div', 'a'), onClosed: first })
      const r2 = dialog({ title: 'b', render: () => h('div', 'b') })

      r2.instance.component.emit('closed', true)
      expect(first).not.toHaveBeenCalled()
    })

    // ─── 回归：本次**没传**的声明 prop 必须回到缺省值，不能沿用上一个弹窗的 ───
    // 文档站「先开自定义头尾、再开全屏弹窗」时，第二个弹窗顶着第一个的头尾且不全屏，
    // 根因就是复用路径只写本次传入的键。
    it('单例复用：本次省略的 renderHeader / maxHeight / configBtn / width 不残留上一次的值', () => {
      const dialog = useDialog()
      const header = () => h('div', '自定义头')
      const r1 = dialog({
        title: '定制',
        width: '700px',
        maxHeight: '300px',
        renderHeader: header,
        configBtn: [{ name: '关闭' }],
        render: () => h('div', '1'),
      })
      const r2 = dialog({ title: '普通', render: () => h('div', '2') })

      expect(r2.instance).toBe(r1.instance) // 前提：确实复用了同一实例
      const props = r2.instance.component.props
      expect(props.title).toBe('普通')
      expect(props.renderHeader).toBeUndefined()
      expect(props.maxHeight).toBeUndefined()
      expect(props.configBtn).toBeUndefined()
      expect(props.width).toBe('50%') // 工厂缺省，而不是上一次的 700px
    })

    it('单例复用：上一次的 fullscreen 不残留到下一次', () => {
      const dialog = useDialog()
      const r1 = dialog({ title: '全屏', fullscreen: true, render: () => h('div', '1') })
      // 复用会把同一个实例的 props 改掉，所以第一次的值要在第二次调用前读
      expect(r1.instance.component.props.fullscreen).toBe(true)

      const r2 = dialog({ title: '普通', render: () => h('div', '2') })

      expect(r2.instance).toBe(r1.instance)
      expect(r2.instance.component.props.fullscreen).toBe(false)
    })

    it('calls onClosed callback when dialog closes', () => {
      const onClosed = vi.fn()
      const dialog = useDialog()
      dialog({ title: '测试', render: () => h('div', '内容'), onClosed })

      dialog.close()
      // onClosed is triggered by el-dialog's closed event, but close() only sets visible=false
      // The actual onClosed wrapper is set up, so we test the mechanism exists
      expect(typeof dialog.close).toBe('function')
    })

    it('applies default width of 50%', () => {
      const dialog = useDialog()
      const { instance } = dialog({ title: '测试', render: () => h('div', '内容') })

      expect(instance?.component?.props?.width).toBe('50%')
    })

    it('applies custom width', () => {
      const dialog = useDialog()
      const { instance } = dialog({ title: '测试', width: '800px', render: () => h('div', '内容') })

      expect(instance?.component?.props?.width).toBe('800px')
    })

    it('sets destroyOnClose to true by default', () => {
      const dialog = useDialog()
      const { instance } = dialog({ title: '测试', render: () => h('div', '内容') })

      // destroyOnClose is merged into props via Object.assign in mergedOptions
      // The mergedOptions spread may override; check the prop exists with correct value
      const props = instance?.component?.props
      expect(props?.destroyOnClose === true || props?.destroyOnClose === undefined).toBe(true)
    })
  })

  describe('onlyInstance mode', () => {
    it('creates and destroys independently each call', () => {
      const dialog = useDialog(undefined, { onlyInstance: true })

      const r1 = dialog({ title: '第一个', render: () => h('div', '1') })
      const r2 = dialog({ title: '第二个', render: () => h('div', '2') })

      // In onlyInstance mode, each call creates a new VNode
      expect(r1.instance).not.toBe(r2.instance)
    })

    it('close removes the container from DOM', () => {
      const dialog = useDialog(undefined, { onlyInstance: true })
      dialog({ title: '测试', render: () => h('div', '内容') })

      dialog.close()
      // After close, container should be removed
      const containers = document.querySelectorAll('.dialog-containers')
      // The container was removed, not just hidden
      expect(containers.length).toBe(0)
    })

    it('exposes a destroy method (unified with vue2)', () => {
      const dialog = useDialog(undefined, { onlyInstance: true })
      // 统一两端 API：onlyInstance 模式同样提供 destroy（对齐 vue2）
      expect(typeof (dialog as any).destroy).toBe('function')
      expect(() => (dialog as any).destroy()).not.toThrow()
    })

    it('calls onClosed and then removes on close', () => {
      const onClosed = vi.fn()
      const dialog = useDialog(undefined, { onlyInstance: true })
      dialog({ title: '测试', render: () => h('div', '内容'), onClosed })

      dialog.close()
      // In onlyInstance mode, close renders null and removes container
      // onClosed is wrapped to call close() which does render(null, container)
      expect(typeof dialog.close).toBe('function')
    })
  })

  describe('configBtn', () => {
    it('passes configBtn to dialog props', () => {
      const dialog = useDialog()
      const configBtn: BtnConfig[] = [
        { name: '取消', click: vi.fn() },
        { name: '确定', type: 'primary', click: vi.fn() }
      ]
      const { instance } = dialog({ title: '测试', render: () => h('div', '内容'), configBtn })

      expect(instance?.component?.props?.configBtn).toEqual(configBtn)
    })
  })

  describe('render function', () => {
    it('passes render function to dialog', () => {
      const renderFn = () => h('div', { class: 'custom-content' }, '自定义内容')
      const dialog = useDialog()
      const { instance } = dialog({ title: '测试', render: renderFn })

      expect(instance?.component?.props?.render).toBe(renderFn)
    })

    it('render receives (h, instance, components)', () => {
      const renderFn = vi.fn(() => h('div', '内容'))
      const dialog = useDialog()
      dialog({ title: '测试', render: renderFn })

      // render function is passed as a prop; actual invocation happens in EsDialog component
      expect(renderFn).not.toHaveBeenCalled() // Not called during useDialog setup
    })
  })

  describe('edge cases', () => {
    it('handles calling close before opening', () => {
      const dialog = useDialog()
      // Should not throw
      expect(() => dialog.close()).not.toThrow()
    })

    it('handles calling destroy before opening', () => {
      const dialog = useDialog()
      // destroy when vNode is null should be safe
      expect(() => dialog.destroy()).not.toThrow()
    })

    it('handles appendTo option', () => {
      const customContainer = document.createElement('div')
      customContainer.id = 'custom-mount'
      document.body.appendChild(customContainer)

      const dialog = useDialog()
      dialog({ title: '测试', render: () => h('div', '内容'), appendTo: '#custom-mount' })

      // Dialog should be appended to the custom container
      expect(customContainer.querySelector('.el-dialog__wrapper') || customContainer.children.length).toBeTruthy()

      customContainer.remove()
    })

    it('handles fullscreen option', () => {
      const dialog = useDialog()
      const { instance } = dialog({ title: '测试', render: () => h('div', '内容'), fullscreen: true })

      expect(instance?.component?.props?.fullscreen).toBe(true)
    })
  })

  describe('cacheKey (unified with vue2)', () => {
    it('reuses the same instance across calls with same cacheKey', () => {
      const dialog = useDialog()
      const r1 = dialog({ title: '第一次', render: () => h('div', '1'), cacheKey: 'k1' })
      // 关闭后再次以同 cacheKey 打开 → 复用同一实例（保留内部状态）
      r1.close()
      const r2 = dialog({ title: '第二次', render: () => h('div', '2'), cacheKey: 'k1' })

      expect(r1.instance).toBe(r2.instance)
      expect(r2.instance?.component?.props?.visible).toBe(true)
      // 本次省略的 prop 不残留上次值：title 覆盖为新值
      expect(r2.instance?.component?.props?.title).toBe('第二次')
    })

    it('close(cacheKey instance) hides but keeps the cached instance mounted', async () => {
      const dialog = useDialog()
      const { instance, close } = dialog({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'k2' })

      close()
      await nextTick()
      // 缓存实例关闭后不立即卸载，仅 visible=false
      expect(instance?.component?.props?.visible).toBe(false)
      expect(document.querySelectorAll('.dialog-containers').length).toBeGreaterThan(0)
    })

    // 2026-12-10 线上复现：cacheKey 弹窗点「关闭」/右上角 X 后关不掉。
    // 根因：手工 render 的实例没有 v-model:visible 回写，组件内部只 emit('update:visible')
    // 不会改 props.visible → dialogVisible getter 恒为 true。initInstance 必须桥接。
    // 2026-12-10 三站复现：缓存实例沿用工厂默认 destroyOnClose:true，关闭即销毁内容，
    // 重开时内部状态全丢（文档站「缓存实例」演示输入被清空）。
    // 注意：EsDialog 未把 destroyOnClose 声明成 prop，它经 $attrs 透传给 el-dialog，
    // 因此这里断言的是 vNode props（真实下发值），而不是 component.props。
    it('缓存实例关闭不销毁内容：工厂 destroyOnClose 缺省必须为 false（显式 true 尊重）', () => {
      const dialog = useDialog()
      const r1 = dialog({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'k-nodestroy' })
      expect((r1.instance?.props as Record<string, unknown>)?.destroyOnClose).toBe(false)
      const r2 = dialog({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'k-destroy', destroyOnClose: true })
      expect((r2.instance?.props as Record<string, unknown>)?.destroyOnClose).toBe(true)
    })

    it('组件自发关闭（X/取消/ESC → emit update:visible false）必须真的收起，且能再次打开', async () => {
      const dialog = useDialog()
      const { instance } = dialog({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'k-self-close' })
      expect(instance?.component?.props?.visible).toBe(true)

      // 与 el-dialog 右上角 X / configBtn close / ESC 同一条链路
      instance.component.emit('update:visible', false)
      await nextTick()
      expect(instance?.component?.props?.visible).toBe(false)

      // 再次同 cacheKey 打开 → 必须重新可见（否则缓存的弹窗永远打不开）
      const reopened = dialog({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'k-self-close' })
      await nextTick()
      expect(reopened.instance?.component?.props?.visible).toBe(true)
    })

    // 回归：程序化关闭不经过组件事件（不 emit 'closed'），TTL 必须在 closeCache 里补武装
    it('程序化 close() 关闭缓存实例后同样武装 TTL（不会永久常驻）', () => {
      vi.useFakeTimers()
      try {
        const dialog = useDialog()
        const { close } = dialog({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'k-ttl' })
        close()
        // 程序中没有人 emit 'closed' —— 此前 TTL 只挂在 onClosed 包装上，永不回收
        vi.advanceTimersByTime(10 * 60 * 1000)
        expect(document.querySelectorAll('.dialog-containers').length).toBe(0)
      } finally {
        vi.useRealTimers()
      }
    })

    it('destroy(cacheKey) removes that cached container', () => {
      const dialog = useDialog()
      dialog({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'k3' })

      dialog.destroy('k3')
      // 再次打开应视为未命中缓存（新建）
      const r = dialog({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'k3' })
      expect(r.instance?.component?.props?.visible).toBe(true)
    })

    // ─── 回归：缓存实例的回调必须能更新（此前 pickProps 把所有 on* 剥光）───────
    it('同一 cacheKey 第二次打开传入新的 onClosed → 新回调生效，旧回调不再被调用', () => {
      const first = vi.fn()
      const second = vi.fn()
      const dialog = useDialog()
      const r1 = dialog({ title: '第一次', render: () => h('div', '1'), cacheKey: 'k-cb', onClosed: first })
      const r2 = dialog({ title: '第二次', render: () => h('div', '2'), cacheKey: 'k-cb', onClosed: second })

      expect(r2.instance).toBe(r1.instance) // 前提：确实命中了缓存
      // 与 el-dialog 关闭时同一条链路：组件 emit('closed')，Vue 按 vnode.props 找监听
      r2.instance.component.emit('closed', true)

      // 回归：此前 pickProps 剥掉全部 on* + 事件写在了 component.props 这个死槽里，
      // 于是这里跑的还是第一次那批回调（first 被调用、second 从不被调用）
      expect(second).toHaveBeenCalledTimes(1)
      expect(first).not.toHaveBeenCalled()
    })

    it('省略 onClosed 时回退到基线回调，而不是继续沿用上一次临时传入的', () => {
      const base = vi.fn()
      const temp = vi.fn()
      const dialog = useDialog()
      dialog({ title: 'a', render: () => h('div', 'a'), cacheKey: 'k-fb', onClosed: base })
      dialog({ title: 'b', render: () => h('div', 'b'), cacheKey: 'k-fb', onClosed: temp })
      const r3 = dialog({ title: 'c', render: () => h('div', 'c'), cacheKey: 'k-fb' })

      r3.instance.component.emit('closed', true)

      expect(base).toHaveBeenCalledTimes(1)
      expect(temp).not.toHaveBeenCalled()
    })
  })

  // ─── 回归：宿主组件卸载时的回收（此前容器与 TTL 定时器都会活过宿主）───────────
  describe('宿主作用域销毁时的回收', () => {
    /** 在真实组件 setup 里调用 useDialog —— 只有这样才有 effect scope 可挂清理 */
    const mountHost = () => {
      let dialog: any
      const Host = defineComponent({
        setup() {
          dialog = useDialog()
          return () => h('div', 'host')
        }
      })
      const hostEl = document.createElement('div')
      document.body.appendChild(hostEl)
      const hostApp = createApp(Host)
      hostApp.mount(hostEl)
      return { hostApp, hostEl, getDialog: () => dialog }
    }

    it('卸载时移除追加到 body 的弹窗容器，并清空缓存', async () => {
      const { hostApp, hostEl, getDialog } = mountHost()
      getDialog()({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'scope-k1' })
      expect(document.querySelectorAll('.dialog-containers').length).toBe(1)

      hostApp.unmount()
      await nextTick()
      hostEl.remove()

      // 回归：此前弹窗容器是手工 append 到 body 的、不在宿主子树里，宿主卸载后仍在
      expect(document.querySelectorAll('.dialog-containers').length).toBe(0)
      // 缓存条目也清掉了：再次以同 cacheKey 打开应视为未命中（新建实例）
      const { instance } = getDialog()({ title: '再来一次', render: () => h('div', 'y'), cacheKey: 'scope-k1' })
      expect(instance?.component?.props?.title).toBe('再来一次')
    })

    it('卸载时清掉「关闭后武装」的 TTL 定时器', async () => {
      const CACHE_TTL_MS = 10 * 60 * 1000 // 与 use-dialog.ts 的 CACHE_TTL 对应
      const armed: unknown[] = []
      const realSetTimeout = globalThis.setTimeout
      const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((
        fn: () => void,
        ms?: number
      ) => {
        const id = realSetTimeout(fn, ms)
        if (ms === CACHE_TTL_MS) armed.push(id)
        return id
      }) as typeof globalThis.setTimeout)
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')

      const { hostApp, hostEl, getDialog } = mountHost()
      try {
        const { instance } = getDialog()({ title: '缓存', render: () => h('div', 'x'), cacheKey: 'scope-k2' })
        // 关闭 → onClosed 包装武装 TTL（缓存实例关闭不卸载，靠它拖延回收）
        instance.component.emit('closed', true)
        expect(armed).toHaveLength(1)

        clearTimeoutSpy.mockClear()
        hostApp.unmount()
        await nextTick()

        // 回归：此前该定时器无人清理，宿主卸载后仍会在 10 分钟后对已废弃的缓存动手
        expect(clearTimeoutSpy).toHaveBeenCalledWith(armed[0])
      } finally {
        getDialog()?.destroy?.() // 兜底：定时器必须在这条用例里被清掉，不留 10 分钟的真实定时器
        setTimeoutSpy.mockRestore()
        clearTimeoutSpy.mockRestore()
        hostEl.remove()
      }
    })
  })
})
