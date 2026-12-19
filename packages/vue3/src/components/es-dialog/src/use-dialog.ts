import { createVNode, getCurrentInstance, getCurrentScope, onScopeDispose, render } from 'vue'
import { assertClientSide } from '@es-plus/core'
import EsDialog from './component.vue'
import type { DialogCallOptions, DialogOptions } from '../../../types'

/**
 * useDialog 每次调用（DialogComponent(opts)）的统一返回结构。
 * 与 Vue 2 版本对齐：{ instance, close, destroy }。
 * - instance：本次弹窗的 vNode（Vue 3 中经 `instance.component.props.xxx = ...` 做响应式更新，
 *   如 `instance.component.props.loading = false`；对齐 Vue 2 的 `instance.loading = false`）。
 * - close：关闭本次（或该 cacheKey）弹窗。
 * - destroy：销毁——传 cacheKey 只销毁该缓存实例；不传则销毁当前实例与全部缓存。
 */
export interface DialogResult {
  instance: any
  close: () => void
  destroy: (cacheKey?: string) => void
}

export interface DialogCallable {
  (dialogOptions: DialogCallOptions & { cacheKey?: string }): DialogResult
  close: () => void
  /** 销毁：传 cacheKey 只销毁该缓存实例；不传则销毁当前实例与全部缓存 */
  destroy: (cacheKey?: string) => void
  /**
   * 只销毁**当前**实例（单例 vNode / 本次容器），**不动**任何 cacheKey 缓存。
   * 供"关闭这一弹窗"这类场景使用：`destroy()` 无参会连带清空别人的缓存，
   * 会把 `dialogs: { add: {cacheKey:'add'}, edit: {…} }` 里的 add 缓存一起误删。
   */
  destroyCurrent: () => void
}

export type DialogCallableWithDestroy = DialogCallable

/** 缓存实例的延迟自动销毁时长：关闭后 10 分钟未重新打开则回收（对齐 Vue 2 版本） */
const CACHE_TTL = 10 * 60 * 1000

const getAppendToElement = (appendTo?: string | HTMLElement) => {
  if (typeof appendTo === 'string') {
    return document.querySelector(appendTo) || document.body
  }
  return appendTo instanceof HTMLElement ? appendTo : document.body
}

/** 从调用参数中提取「会下发到弹窗组件」的键 —— 只剥掉 cacheKey（它只是本 hook 的缓存键） */
const pickProps = (opts: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  Object.keys(opts).forEach((k) => {
    if (k !== 'cacheKey') out[k] = opts[k]
  })
  return out
}

/**
 * 把一次调用的 props 写到**已挂载**的组件 vNode 上。
 *
 * 分两条通道是因为在 Vue 3 里两者是不同的容器（已实测）：
 * - 声明过的 prop（title / width / visible…）→ `component.props`，组件渲染读的是它；
 * - `onXxx` 事件 → **不在 component.props 里**：EsDialog 没把 onClosed 声明为 prop，
 *   写 `component.props.onClosed` 等于写进一个无人读取的槽（实测：写完再 emit 依然
 *   触发旧回调）；Vue 的 emit 查的是 `vNode.props`，只有写那里才生效。
 */
const applyPropsToVNode = (vNode: any, props: Record<string, unknown>) => {
  if (!vNode || !vNode.component) return
  const listeners: Record<string, unknown> = {}
  const declared: Record<string, unknown> = {}
  Object.keys(props).forEach((k) => {
    // 与 Vue 运行时判定事件键的规则一致（on + 非小写字母）
    if (/^on[^a-z]/.test(k)) listeners[k] = props[k]
    else declared[k] = props[k]
  })
  Object.assign(vNode.component.props, declared)
  Object.assign(vNode.props, listeners)
}

/**
 * 取组件「声明 props 的缺省值」快照，供单例复用前复位。
 *
 * 复用路径此前只把**本次调用传入**的键写进已挂载实例：本次省略的键
 * （renderHeader / renderFooter / configBtn / maxHeight / width / fullscreen…）
 * 会原样保留上一个弹窗的值 —— 先开「自定义头尾」再开普通弹窗，第二个会顶着第一个的头尾；
 * 先开 700px 的、再开不传 width 的，宽度也留在 700px。文档站「先开任意弹窗、再开全屏弹窗
 * 就不全屏」正是这条。cacheKey 路径早用 `baseProps` 做了同语义的回退，单例这条一直漏着。
 */
const propDefaultsOf = (componentType: any): Record<string, unknown> => {
  const defs = (componentType && componentType.props) || {}
  const out: Record<string, unknown> = {}
  Object.keys(defs).forEach((key) => {
    const def = defs[key]
    if (def && typeof def === 'object' && 'default' in def) {
      const types = Array.isArray(def.type) ? def.type : [def.type]
      // 默认值写成工厂函数时（Object/Array）要调用取新值；Function 类型的 default 本身就是值
      out[key] = typeof def.default === 'function' && !types.includes(Function) ? def.default() : def.default
    } else {
      // 无 default：Boolean 缺省 false，其余缺省 undefined（对齐 Vue 的 prop 解析规则）
      const rawType = def && typeof def === 'object' ? def.type : def
      const types = Array.isArray(rawType) ? rawType : [rawType]
      out[key] = types.includes(Boolean) ? false : undefined
    }
  })
  return out
}

const initInstance = (Component: any, props: DialogOptions, container: HTMLElement, appContext: any) => {
  // 编程式 instance 没有父级 v-model:visible 来回写 visible：es-dialog 的关闭链
  // （configBtn 的 close / 右上角 X / 取消 / 遮罩 / ESC）内部只 emit('update:visible', false)，
  // 自身不改 props.visible。不把这个事件桥接回 props，dialogVisible 的 getter 就恒为 true
  // —— 弹窗关不掉（2026-12-10 三站复现）。用户显式传 onUpdate:visible 时以其为准，不覆盖。
  let vNode: any = null
  const mergedProps = { ...(props as Record<string, unknown>) }
  if (!('onUpdate:visible' in mergedProps) && !('onUpdateVisible' in mergedProps)) {
    mergedProps['onUpdate:visible'] = (val: boolean) => {
      if (vNode?.component?.props) vNode.component.props.visible = val
    }
  }
  vNode = createVNode(Component, mergedProps)

  if (appContext) {
    vNode.appContext = appContext

    // 用局部 appContext 而非 vNode.appContext：vNode.appContext 类型为 AppContext | null，
    // 此处已赋值非空，直接用 appContext 可避免 null 断言噪音
    if (!appContext.provides) {
      appContext.provides = {}
    }

    // 注入语言环境（如果父应用有提供）
    const injectedLocale = appContext.provides?.elLocale
    if (injectedLocale) {
      appContext.provides['elLocale'] = injectedLocale
    }

    if (!appContext.config) {
      appContext.config = {} as any
    }
    if (!appContext.config.globalProperties) {
      appContext.config.globalProperties = {}
    }
  }

  render(vNode, container)

  const target = getAppendToElement(props.appendTo)
  target.appendChild(container)
  return vNode
}

export function useDialog(Component?: any, opt?: { onlyInstance?: false }): DialogCallableWithDestroy
export function useDialog(Component?: any, opt?: { onlyInstance: true }): DialogCallable
export function useDialog(Component?: any, opt: { onlyInstance?: boolean } = {}): DialogCallable {
  // D10：命令式弹窗依赖 document（创建容器 + 挂到 body），SSR 期调用只会得到裸
  // ReferenceError。这里前置一条可操作错误（三端同一份实现，见 core 的 assertClientSide）。
  assertClientSide('useDialog')

  Component = Component || EsDialog
  const options = Object.assign({ onlyInstance: false }, opt)
  const instance = getCurrentInstance()
  const appContext = instance?.appContext || null

  // ─── cacheKey → 实例缓存（跨多次调用的状态保持，两分支共用）───
  // 每个 cacheKey 拥有独立 container；关闭时不卸载，改武装 TTL 延迟回收。
  const instanceCache = new Map<string, { vNode: any; container: HTMLElement; baseProps: Record<string, unknown>; timer: any }>()

  /** 尝试从 cacheKey 获取已缓存实例，命中则以「基线 props + 本次 opts」覆盖并显示 */
  const tryCacheHit = (opts: Record<string, unknown>): { vNode: any } | null => {
    const cacheKey = opts.cacheKey as string | undefined
    if (!cacheKey) return null
    const cached = instanceCache.get(cacheKey)
    if (!cached) return null
    // vNode.component 为空视为已卸载 —— 清理后视为未命中
    if (!cached.vNode || !cached.vNode.component) {
      instanceCache.delete(cacheKey)
      return null
    }
    // 重新打开：取消上一轮关闭时武装的「延迟自动销毁」定时器
    clearTimeout(cached.timer)
    // props 覆盖：以创建时的基线 props 为底叠加本次 opts，
    // 使本次省略的 prop 回退到基线值，而非残留上一次调用的值
    const merged = { ...(cached.baseProps || {}), ...pickProps(opts) }
    applyPropsToVNode(cached.vNode, { ...toCacheProps(merged, cacheKey), visible: true })
    return cached
  }

  /** 关闭指定 cacheKey 缓存实例（翻转其 vNode 的 visible 并武装 TTL） */
  const closeCache = (cacheKey: string) => {
    const cached = instanceCache.get(cacheKey)
    if (cached && cached.vNode?.component) {
      cached.vNode.component.props.visible = false
      // 程序化关闭**不**经过组件事件（直接写 props.visible，不会 emit 'closed'），
      // 而 TTL 只挂在 onClosed 包装上 —— 不在这里补武装，`d.close()` 关掉的缓存实例
      // 就再也不回收，动态 cacheKey 时内存无界增长。
      armCacheDestroy(cacheKey)
    }
  }

  /** 关闭后武装延迟自动销毁定时器（每次关闭都重新计时，避免只生效一次） */
  const armCacheDestroy = (cacheKey: string) => {
    const cached = instanceCache.get(cacheKey)
    if (!cached) return
    clearTimeout(cached.timer)
    cached.timer = setTimeout(() => {
      const c = instanceCache.get(cacheKey)
      if (c && c.vNode?.component?.props?.visible === false) {
        render(null, c.container)
        c.container.remove()
        instanceCache.delete(cacheKey)
      }
    }, CACHE_TTL)
  }

  /** 销毁指定/全部缓存实例 */
  const destroyCache = (cacheKey?: string) => {
    const drop = (key: string, c: { container: HTMLElement; timer: any }) => {
      clearTimeout(c.timer)
      render(null, c.container)
      c.container.remove()
      instanceCache.delete(key)
    }
    if (cacheKey) {
      const c = instanceCache.get(cacheKey)
      if (c) drop(cacheKey, c)
    } else {
      instanceCache.forEach((c, key) => drop(key, c))
    }
  }

  /**
   * 构造「一次调用真正要下发到缓存实例」的 props。
   *
   * onClosed 必须包一层：缓存实例关闭时**不卸载**，靠这里武装 TTL 回收。
   * 首次创建与缓存命中都要过这里 —— 命中路径此前既不下发 `on*`，也不重新包装，
   * 于是缓存实例收不到新回调，TTL 也只在首次创建那次挂得上。
   */
  const toCacheProps = (opts: Record<string, unknown>, cacheKey: string): Record<string, unknown> => {
    const out = pickProps(opts)
    const originalOnClosed = out.onClosed as Function | undefined
    out.onClosed = (...args: unknown[]) => {
      originalOnClosed?.(...args)
      // 组件**自发关闭**（configBtn 的 close / 右上角 X / ESC / 点遮罩）走的是
      // 组件内部 doClose → emit('closed')，不会回写 visible —— 手工 render 的 vNode
      // 没有 `update:visible` 监听者。缓存实例若不在这里把 visible 落回 false，
      // 弹窗就永远关不掉（2026-12-10 三站复现：点「关闭」后弹窗仍在）。
      const cached = instanceCache.get(cacheKey)
      if (cached?.vNode?.component?.props) {
        cached.vNode.component.props.visible = false
      }
      armCacheDestroy(cacheKey)
    }
    return out
  }

  /** 为一次 cacheKey 打开创建独立缓存条目（独立 container，关闭不卸载） */
  const openCached = (cacheKey: string, dialogOptions: DialogOptions, explicitDestroyOnClose = false) => {
    const cacheContainer = document.createElement('div')
    cacheContainer.className = 'dialog-containers'

    // cacheKey 的语义是「复用实例、保留内部状态」，所以关闭后**不能**销毁内容：
    // 工厂默认 destroyOnClose:true（普通弹窗关闭即卸载），缓存实例若沿用它会一次关闭
    // 就把内部状态清空 —— 文档站「缓存实例」演示重开输入为空正是这条（2026-12-10 三站复现）。
    // 用户显式传 destroyOnClose:true 时尊重之。
    const cacheOptions = { ...(dialogOptions as Record<string, unknown>), destroyOnClose: explicitDestroyOnClose }

    const cVNode = initInstance(
      Component,
      toCacheProps(cacheOptions, cacheKey) as DialogOptions,
      cacheContainer,
      appContext
    )
    instanceCache.set(cacheKey, {
      vNode: cVNode,
      container: cacheContainer,
      // 基线存**原始** props（不含包装）：命中时以它为底叠加本次 opts，
      // 包装交给 toCacheProps 统一再套一层，避免基线里压着一层过期包装
      baseProps: pickProps(cacheOptions),
      timer: null,
    })
    return cVNode
  }

  if (options.onlyInstance) {
    // ─── 多实例模式：每次调用（非缓存）都创建新弹窗，close 卸载 ───
    const container = document.createElement('div')
    container.className = 'dialog-containers'

    const close = () => {
      render(null, container)
      container.remove()
    }

    const destroy = (cacheKey?: string) => {
      if (cacheKey) {
        destroyCache(cacheKey)
        return
      }
      // 无参：销毁当前实例 + 全部缓存
      close()
      destroyCache()
    }

    // 只销毁本次容器，不动缓存（见 DialogCallable.destroyCurrent）
    const destroyCurrent = () => close()

    const DialogComponent = (dialogOptions: DialogOptions) => {
      const cacheKey = (dialogOptions as Record<string, unknown>).cacheKey as string | undefined

      // ── cacheKey 快速路径 ──
      const cached = tryCacheHit(dialogOptions as Record<string, unknown>)
      if (cached) {
        return { instance: cached.vNode, close: () => closeCache(cacheKey as string), destroy }
      }

      if (dialogOptions.visible === undefined) {
        dialogOptions.visible = true
      }

      if (cacheKey) {
        const cVNode = openCached(cacheKey, dialogOptions, (dialogOptions as Record<string, unknown>).destroyOnClose === true)
        return { instance: cVNode, close: () => closeCache(cacheKey), destroy }
      }

      const originalOnClosed = (dialogOptions as Record<string, unknown>).onClosed as Function | undefined

      ;(dialogOptions as Record<string, unknown>).onClosed = (...args: unknown[]) => {
        ;(originalOnClosed as Function)?.(...args)
        close()
      }

      const vNode = initInstance(Component, dialogOptions, container, appContext)
      return { instance: vNode, close, destroy }
    }

    const callable = DialogComponent as unknown as DialogCallable
    callable.close = close
    callable.destroy = destroy
    callable.destroyCurrent = destroyCurrent

    // 宿主组件作用域销毁（卸载）时回收本 hook 持有的一切：
    // 弹窗容器是**手工**追加到 body 的，不属于任何组件的子树，宿主卸载不会连带移除；
    // 缓存实例的 TTL 定时器同理。不注册的话，组件没了、弹窗与定时器还在。
    // destroy() 无参 = 销毁当前实例 + 全部缓存（含清 timer、移除 container）。
    if (getCurrentScope()) onScopeDispose(() => destroy())
    return callable
  } else {
    // ─── 单例模式：复用同一弹窗实例（无 cacheKey）───
    const container = document.createElement('div')
    container.className = 'dialog-containers'
    let vNode: any = null

    const close = () => {
      if (vNode && vNode.component) {
        vNode.component.props.visible = false
      }
    }

    // 只销毁单例 vNode，不动任何 cacheKey 缓存（见 DialogCallable.destroyCurrent）
    const destroyCurrent = () => {
      if (vNode) {
        render(null, container)
        container.remove()
        vNode = null
      }
    }

    const destroy = (cacheKey?: string) => {
      // 传 cacheKey 只销毁该缓存实例，不误伤单例 vNode；不传则单例 + 全部缓存一起销毁
      if (cacheKey) {
        destroyCache(cacheKey)
        return
      }
      destroyCurrent()
      destroyCache()
    }

    const DialogComponent = (dialogOptions: DialogOptions) => {
      const cacheKey = (dialogOptions as Record<string, unknown>).cacheKey as string | undefined

      // ── cacheKey 快速路径（独立于单例 vNode）──
      if (cacheKey) {
        const cached = tryCacheHit(dialogOptions as Record<string, unknown>)
        if (cached) {
          return { instance: cached.vNode, close: () => closeCache(cacheKey), destroy }
        }
      }

      // 单例模式（无 cacheKey）：已有实例 → 复用
      if (!cacheKey && vNode && vNode.component) {
        // 复用必须走 applyPropsToVNode（见其注释）：`onXxx` 只认 vNode.props，
        // 直接 Object.assign 到 component.props 的话，本次调用传的 onClosed 永远不生效，
        // 关闭时跑的仍是**第一次**那批回调（add 的回调在 edit 弹窗上触发）。
        //
        // 以「组件缺省值」为底再叠本次 opts：本次省略的键必须回到缺省值，
        // 而不是沿用上一个弹窗的（见 propDefaultsOf 的注释）。
        // 中间两层是首次创建时的工厂缺省值（mergedOptions）：组件缺省不能盖掉工厂语义
        // （如 antdv 组件的 destroyOnClose 缺省 false，useDialog 的语义是 true）。
        const nextProps: Record<string, unknown> = {
          ...propDefaultsOf(vNode.component.type),
          width: '50%',
          destroyOnClose: true,
          ...pickProps(dialogOptions as Record<string, unknown>),
        }
        const originalOnClosed = nextProps.onClosed as Function | undefined
        // 与首次创建同一条包装：手工 render 的 vNode 收不到父级 v-model 回写
        // `update:visible`，关闭动作要靠 close() 自己落 visible=false。
        nextProps.onClosed = (...args: unknown[]) => {
          originalOnClosed?.(...args)
          close()
        }
        applyPropsToVNode(vNode, { ...nextProps, visible: true })
        return { instance: vNode, close, destroy }
      }

      const mergedOptions: DialogOptions = {
        visible: true,
        width: '50%',
        destroyOnClose: true,
        ...dialogOptions,
      }

      if (cacheKey) {
        const cVNode = openCached(cacheKey, mergedOptions, (dialogOptions as Record<string, unknown>).destroyOnClose === true)
        return { instance: cVNode, close: () => closeCache(cacheKey), destroy }
      }

      const { onClosed: originalOnClosed } = mergedOptions as Record<string, any>

      ;(mergedOptions as Record<string, unknown>).onClosed = () => {
        originalOnClosed?.()
        close()
      }

      vNode = initInstance(Component, mergedOptions, container, appContext)
      return { instance: vNode, close, destroy }
    }

    const callable = DialogComponent as unknown as DialogCallable
    callable.close = close
    callable.destroy = destroy
    callable.destroyCurrent = destroyCurrent

    // 同上：destroy() 无参 = 拆掉单例 vNode 并移除它的 container + 清空全部缓存
    if (getCurrentScope()) onScopeDispose(() => destroy())
    return callable
  }
}

export default useDialog
