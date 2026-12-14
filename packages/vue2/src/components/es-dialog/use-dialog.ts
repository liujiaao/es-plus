/**
 * useDialog 编程式弹窗 —— Vue 2 版本
 *
 * 与 Vue 3 实现的核心差异：
 *   Vue 3: createVNode(Component, props) → render(vNode, container) → 通过 vNode.component.props 修改
 *   Vue 2: Vue.extend(Component) → new Ctor({ propsData }) → $mount() → 实例方法/$props 修改
 *
 * 实现策略：
 *   1. Vue.extend 把组件定义转为可实例化的构造函数
 *   2. new Ctor({ propsData }) 创建实例
 *   3. $mount() 后把 $el 追加到 appendTo 元素（默认 document.body）
 *   4. 关闭时通过设置 dialogInstance.visible = false 触发动画 + emit closed
 *   5. destroy 时调用 $destroy() 并 remove DOM 节点
 *
 * 与 Vue 3 版本保持一致的对外 API：
 *   useDialog()(opts)   → 默认模式：单例式，重复调用复用同一实例
 *   useDialog(comp, { onlyInstance: true })(opts) → 每次都创建新实例
 *
 * 兼容性说明：
 *   - Vue 2 没有 appContext，但 Vue.extend 创建的实例会继承全局 plugin（如 Vue.use(ElementUI)）
 *   - 依赖注入：useDialog 创建的弹窗组件 与 父组件没有 provide/inject 关系
 *     若需要 i18n / 全局配置注入，请通过 props 显式传入
 */

import { Vue, getCurrentInstance, onUnmounted } from '../../vue-compat'
import { assertClientSide } from '@es-plus/core'
import EsDialog from './component.vue'
import type { DialogCallOptions, DialogOptions } from '@es-plus/core'

export interface DialogCallable {
  (dialogOptions: DialogCallOptions & { cacheKey?: string }): unknown
  close: () => void
  /** 销毁：传 cacheKey 只销毁该缓存实例；不传则销毁当前实例与全部缓存 */
  destroy: (cacheKey?: string) => void
  /**
   * 只销毁**当前**实例（单例 vm / 本次 vm），**不动**任何 cacheKey 缓存。
   * `destroy()` 无参会连带清空别人的缓存（对齐 vue3/antdv）。
   */
  destroyCurrent: () => void
}

export type DialogCallableWithDestroy = DialogCallable

/** 缓存实例的延迟自动销毁时长：关闭后 10 分钟未重新打开则回收 */
const CACHE_TTL = 10 * 60 * 1000

/**
 * 从调用参数中提取「会下发到弹窗组件」的键 —— 只剥掉 cacheKey（它只是本 hook 的缓存键）。
 *
 * 此前这里把全部 `on*` 一并剥掉，于是缓存命中时 `{ ...__baseProps, ...pickProps(opts) }`
 * 里**永远没有回调**：同一 cacheKey 第二次打开时传的新 onClosed/onOpened 全被丢弃，
 * 弹窗一直跑第一次那批回调，且再也没有机会更新。事件的下发通道见 applyOptionsToVm。
 */
const pickProps = (opts: Record<string, unknown>): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  Object.keys(opts).forEach((k) => {
    if (k !== 'cacheKey') out[k] = opts[k]
  })
  return out
}

const getAppendToElement = (appendTo?: string | HTMLElement): HTMLElement => {
  if (typeof appendTo === 'string') {
    return (document.querySelector(appendTo) as HTMLElement) || document.body
  }
  return appendTo instanceof HTMLElement ? appendTo : document.body
}

/** `onXxx` 键 → 事件名：'onClosed' → 'closed'，'onUpdate:visible' → 'update:visible' */
const eventNameFromKey = (key: string): string => {
  const rest = key.slice(2)
  return rest.charAt(0).toLowerCase() + rest.slice(1)
}

/**
 * Vue 2 中将 Vue 3 风格的 onXxx 事件回调转为 propsData/$on 监听
 *
 * Vue 3 用户写法：useDialog()({ onClosed: () => {} })
 * Vue 2 中需要：把 onClosed → 监听 'closed' 事件
 */
const extractEventHandlers = (
  options: Record<string, unknown>
): { propsData: Record<string, unknown>; events: Record<string, Function> } => {
  const events: Record<string, Function> = {}
  const propsData: Record<string, unknown> = {}

  Object.entries(options).forEach(([key, value]) => {
    if (key.startsWith('on') && typeof value === 'function' && key.length > 2) {
      events[eventNameFromKey(key)] = value as Function
    } else {
      propsData[key] = value
    }
  })

  return { propsData, events }
}

/** kebab-case / snake → camelCase（用于把 options key 归一化后与声明的 props 名匹配） */
const camelize = (str: string): string => str.replace(/-(\w)/g, (_, c: string) => (c ? c.toUpperCase() : ''))

/** 取构造函数上「已声明的 props 名」集合（Vue 已归一化为 camelCase 键） */
const getDeclaredPropNames = (Ctor: any): Set<string> => {
  const declared = (Ctor && Ctor.options && Ctor.options.props) || {}
  return new Set(Object.keys(declared))
}

/**
 * 把 propsData 按「组件是否声明该 prop」拆成 props / attrs 两部分。
 *
 * 背景：Vue 2 里 `new Ctor({ propsData })` 只有「已声明的 prop」会被消费，
 * 未声明的键不会像模板用法那样落进 $attrs（编程式创建没有 parentVnode）。
 * 于是 el-dialog 的透传属性（customClass/top/center…）会被静默丢弃。
 * 拆出的 attrs 交给 EsDialog 的 passThroughAttrs prop，再在组件内 v-bind 到 el-dialog，
 * 行为对齐 Vue 3（createVNode 会把未声明 prop 归入 attrs）。
 */
const splitProps = (
  Ctor: any,
  propsData: Record<string, unknown>
): { props: Record<string, unknown>; attrs: Record<string, unknown> } => {
  const names = getDeclaredPropNames(Ctor)
  const props: Record<string, unknown> = {}
  const attrs: Record<string, unknown> = {}
  Object.keys(propsData).forEach((k) => {
    if (names.has(k) || names.has(camelize(k))) props[k] = propsData[k]
    else attrs[k] = propsData[k]
  })
  return { props, attrs }
}

/**
 * 取实例「声明 props 的缺省值」快照，供单例复用前复位（与 vue3 / antdv 同因同义）。
 *
 * 复用路径此前只把**本次调用传入**的键写进已挂载实例：本次省略的键
 * （renderHeader / renderFooter / configBtn / maxHeight / width / fullscreen…）
 * 会原样保留上一个弹窗的值 —— 先开「自定义头尾」再开普通弹窗，第二个会顶着第一个的头尾。
 * cacheKey 路径早用 `__baseProps` 做了同语义的回退，单例这条一直漏着。
 */
const propDefaultsOf = (vm: any): Record<string, unknown> => {
  const defs = (vm && vm.$options && vm.$options.props) || {}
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

/**
 * 复用已存在实例时应用新 options：已声明 prop 直接写 vm[k]；
 * 未声明的透传属性汇入 vm.passThroughAttrs（若该组件声明了此 prop）。
 *
 * @param applyEvents 是否同时更新 onXxx 监听，默认 false。只有缓存实例该传 true：
 *   缓存实例创建时给 onClosed 套的包装只做「透传用户回调」（TTL 由 cacheInstance
 *   另挂的监听负责），换掉它没有副作用；而单例复用实例上的那个包装里还压着
 *   destroyOnClose 的延迟销毁，覆盖它会静默丢掉这条清理路径。
 *
 *   换监听时按「注册时记下的那个 handler」精确摘除（vm.__esEventHandlers），
 *   不能用 `$off(eventName)` 整体摘 —— 同一事件上还挂着 TTL 武装监听与
 *   update:visible 桥接，会被一并摘掉。
 */
const applyOptionsToVm = (vm: any, opts: Record<string, unknown>, applyEvents = false) => {
  const declared = new Set(Object.keys((vm && vm.$options && vm.$options.props) || {}))
  const attrs: Record<string, unknown> = {}
  const handlers: Record<string, Function> = vm.__esEventHandlers || {}
  Object.keys(opts).forEach((k) => {
    if (k === 'cacheKey' || k === 'passThroughAttrs') return
    if (k.startsWith('on')) {
      if (!applyEvents) return
      const handler = opts[k]
      if (typeof handler !== 'function') return
      const eventName = eventNameFromKey(k)
      const prev = handlers[eventName]
      if (prev) vm.$off(eventName, prev)
      vm.$on(eventName, handler)
      handlers[eventName] = handler
      return
    }
    if (declared.has(k) || declared.has(camelize(k))) {
      vm[k] = opts[k]
    } else {
      attrs[k] = opts[k]
    }
  })
  if (declared.has('passThroughAttrs')) {
    vm.passThroughAttrs = attrs
  }
}

const initInstance = (
  Component: any,
  options: DialogOptions,
  appendTo?: string | HTMLElement
) => {
  const { propsData, events } = extractEventHandlers(options as Record<string, unknown>)

  // Vue.extend(Component) 把组件定义转为构造函数
  const Ctor = (Vue as any).extend(Component)

  // 拆分「已声明 prop」与「未声明透传属性」；仅当组件声明了 passThroughAttrs 时才走透传，
  // 否则维持原行为（未声明键随 propsData 传入，由 Vue 自行忽略）。
  const declared = getDeclaredPropNames(Ctor)
  let finalPropsData: Record<string, unknown> = propsData
  if (declared.has('passThroughAttrs')) {
    const { props, attrs } = splitProps(Ctor, propsData)
    finalPropsData = { ...props, passThroughAttrs: attrs }
  }

  const vm = new Ctor({ propsData: finalPropsData })

  // 编程式实例没有父级 :visible.sync / v-model:visible 来回写 visible。
  // es-dialog 关闭（X/取消/遮罩/ESC）只 emit('update:visible', false)，自身不改 props.visible；
  // 若无人回写，props.visible 恒为 true、弹窗关不掉（尤其 cacheKey 复用实例——onClosed 提前 return
  // 不销毁，又没有 destroy 兜底藏 DOM）。此处桥接 update:visible → vm.visible，等价父级 .sync 回写，
  // 使组件自身的关闭链路真正翻转 visible。用户显式传 onUpdate:visible 时以其为准，不覆盖。
  if (!events['update:visible']) {
    vm.$on('update:visible', (val: boolean) => {
      vm.visible = val
    })
  }

  // 注册事件监听（注意：Vue 2 中通过 $on 监听）
  // 同时记下「本次注册的 onXxx 监听」，供缓存命中时精确摘除旧监听（见 applyOptionsToVm）
  const registeredEvents: Record<string, Function> = {}
  Object.entries(events).forEach(([eventName, handler]) => {
    vm.$on(eventName, handler)
    registeredEvents[eventName] = handler
  })
  ;(vm as any).__esEventHandlers = registeredEvents

  // $mount() 不传参数 = 创建一个游离的 $el（不挂到 DOM 树）
  // 然后我们手工 appendChild 到目标节点
  vm.$mount()
  const target = getAppendToElement(appendTo)
  target.appendChild(vm.$el)

  return vm
}

export function useDialog(
  Component?: any,
  opt?: { onlyInstance?: false }
): DialogCallableWithDestroy
export function useDialog(Component?: any, opt?: { onlyInstance: true }): DialogCallable
export function useDialog(Component?: any, opt: { onlyInstance?: boolean } = {}) {
  // D10：命令式弹窗依赖 document（创建容器 + 挂到 body），SSR 期调用只会得到裸
  // ReferenceError。这里前置一条可操作错误（三端同一份实现，见 core 的 assertClientSide）。
  assertClientSide('useDialog')

  Component = Component || EsDialog
  const options = Object.assign({ onlyInstance: false }, opt)

  // ─── cacheKey → 实例缓存（跨多次调用的状态保持）───
  const instanceCache = new Map<string, any>()

  /** 尝试从 cacheKey 获取已缓存实例，命中则更新 props 并显示 */
  const tryCacheHit = (opts: Record<string, unknown>): any | null => {
    const cacheKey = opts.cacheKey as string | undefined
    if (!cacheKey) return null
    const cached = instanceCache.get(cacheKey)
    if (!cached) return null
    if (cached._isDestroyed) {
      // 陈旧条目（已被销毁）——清理后视为未命中
      instanceCache.delete(cacheKey)
      return null
    }
    // 重新打开：取消上一轮关闭时武装的「延迟自动销毁」定时器
    clearTimeout((cached as any).__cacheTimeout)
    // props 覆盖：以创建时的基线 props 为底叠加本次 opts，
    // 使本次省略的 prop 回退到基线值，而非残留上一次调用的值。
    // applyEvents=true：缓存实例的 onXxx 也要跟着换，否则第二次打开传的回调被丢弃。
    const nextProps = { ...((cached as any).__baseProps || {}), ...pickProps(opts) }
    applyOptionsToVm(cached, nextProps, true)
    cached.visible = true
    return cached
  }

  /**
   * 武装缓存实例的「延迟自动销毁」定时器（每次关闭都重新计时）。
   *
   * 两条关闭路径都必须调它：组件 emit('closed')（用户点 X / 取消 / 遮罩 / ESC）
   * 与程序化 `close()`（直接翻转 visible，**不**经组件事件）。只挂 `$on('closed')`
   * 会漏掉后者 —— 编程式关闭的缓存实例从此常驻，动态 cacheKey 时内存无界增长。
   */
  const armCacheDestroy = (cacheKey: string, vm: any) => {
    clearTimeout((vm as any).__cacheTimeout)
    ;(vm as any).__cacheTimeout = setTimeout(() => {
      if (vm.visible === false && instanceCache.get(cacheKey) === vm) {
        instanceCache.delete(cacheKey)
        vm.$destroy()
        if (vm.$el?.parentNode) vm.$el.parentNode.removeChild(vm.$el)
      }
    }, CACHE_TTL)
  }

  /** 关闭指定 cacheKey 缓存实例（翻转 visible 并武装 TTL），不销毁 —— 缓存语义 */
  const closeCache = (cacheKey: string) => {
    const vm = instanceCache.get(cacheKey)
    if (!vm || vm.visible === false) return
    vm.visible = false
    armCacheDestroy(cacheKey, vm)
  }

  /** 将新实例写入缓存，关闭后延迟自动销毁（每次关闭都重新计时） */
  const cacheInstance = (cacheKey: string, vm: any, baseProps: Record<string, unknown>) => {
    instanceCache.set(cacheKey, vm)
    // 记录创建时的基线 props，供 tryCacheHit 做「省略即回退」的 props 覆盖
    ;(vm as any).__baseProps = baseProps
    // 用 $on（非 $once）：实例复用后每次关闭都会重新武装定时器，避免只生效一次导致泄漏
    vm.$on('closed', () => armCacheDestroy(cacheKey, vm))
  }

  /** 销毁指定/全部缓存实例 */
  const destroyCache = (cacheKey?: string) => {
    if (cacheKey) {
      const vm = instanceCache.get(cacheKey)
      if (vm) {
        clearTimeout((vm as any).__cacheTimeout)
        vm.$destroy()
        if (vm.$el?.parentNode) vm.$el.parentNode.removeChild(vm.$el)
        instanceCache.delete(cacheKey)
      }
    } else {
      instanceCache.forEach((vm, key) => {
        clearTimeout((vm as any).__cacheTimeout)
        vm.$destroy()
        if (vm.$el?.parentNode) vm.$el.parentNode.removeChild(vm.$el)
        instanceCache.delete(key)
      })
    }
  }

  if (options.onlyInstance) {
    // ─── 多实例模式：每次调用都创建新弹窗 ───
    let lastVm: any = null

    const close = () => {
      // 捕获本次被关闭的实例：延迟回调只能销毁它，不能在 300ms 内重开新弹窗后
      // 误销毁 `lastVm` 指向的新实例。
      const target = lastVm
      if (!target || target.visible === false) return
      target.visible = false
      // 等动画结束后销毁
      setTimeout(() => {
        // 期间被重新打开（visible 被置回 true）→ 不销毁，避免误杀正在显示的弹窗
        if (target.visible !== false) return
        target.$destroy()
        if (target.$el && target.$el.parentNode) {
          target.$el.parentNode.removeChild(target.$el)
        }
        // 仅当 `lastVm` 仍指向本实例时才清空引用，避免抹掉期间新建的实例
        if (lastVm === target) lastVm = null
      }, 300)
    }

    /** 销毁：传 cacheKey 只销毁该缓存实例；不传则销毁当前实例与全部缓存 */
    const destroy = (k?: string) => {
      if (k) {
        destroyCache(k)
        return
      }
      // 无参：销毁当前实例 + 全部缓存
      if (lastVm) {
        lastVm.$destroy()
        if (lastVm.$el && lastVm.$el.parentNode) {
          lastVm.$el.parentNode.removeChild(lastVm.$el)
        }
        lastVm = null
      }
      destroyCache()
    }

    /** 统一对外返回结构（多实例模式），语义同单例分支 */
    const buildResult = (dialogVm: any) => ({ instance: dialogVm, close, destroy })

    /**
     * 缓存实例的返回结构：`close` 只翻转 visible 并武装 TTL —— **不**销毁。
     *
     * 此前缓存命中/创建都复用了上面的 `close`，它会在 300ms 后 `$destroy()` 目标实例：
     * 于是 `d({cacheKey:'add'}); d.close()` 把缓存本身拆了，`cacheKey` 的意义（跨次打开
     * 保留内部状态）当场失效；缓存命中时 `close` 还指向 `lastVm`（可能是**另一个**
     * 弹窗），关错实例、本实例原地不动。与 vue3 的 `close: () => closeCache(cacheKey)` 对齐。
     */
    const buildCacheResult = (dialogVm: any, cacheKey: string) => ({
      instance: dialogVm,
      close: () => closeCache(cacheKey),
      destroy,
    })

    // 具体弹窗入口先单独成函数，再由下面的 Object.assign 与静态键合成对外 callable。
    // 不能在这里直接叫 DialogComponent 并在函数体里引用它：`buildResult` 曾用
    // `DialogComponent.destroy(k)` 回指自身，形成自引用推断，TS 会退化成 any。
    const callable = (dialogOptions: DialogOptions) => {
      // ── cacheKey 快速路径 ──
      const cached = tryCacheHit(dialogOptions as Record<string, unknown>)
      if (cached) return buildCacheResult(cached, (dialogOptions as Record<string, unknown>).cacheKey as string)

      if (dialogOptions.visible === undefined) {
        dialogOptions.visible = true
      }

      const cacheKey = (dialogOptions as Record<string, unknown>).cacheKey as string | undefined
      const originalOnClosed = (dialogOptions as Record<string, unknown>).onClosed as
        | Function
        | undefined

      // 捕获「本次调用创建的实例」：延迟销毁只作用于它。
      // 关闭后 300ms 内重新 open 会创建新实例并覆盖 lastVm，若回调仍读 lastVm
      // 就会误销毁新弹窗。
      let createdVm: any = null

      ;(dialogOptions as Record<string, unknown>).onClosed = (...args: unknown[]) => {
        originalOnClosed?.(...args)
        if (cacheKey) return // 缓存实例不销毁，保留在 cache 中
        setTimeout(() => {
          // 与单例分支一致：期间被重新打开则不销毁
          if (createdVm && createdVm.visible === false) {
            createdVm.$destroy()
            if (createdVm.$el && createdVm.$el.parentNode) {
              createdVm.$el.parentNode.removeChild(createdVm.$el)
            }
            if (lastVm === createdVm) lastVm = null
          }
        }, 300)
      }

      lastVm = initInstance(Component, dialogOptions, dialogOptions.appendTo)
      createdVm = lastVm
      if (cacheKey) {
        cacheInstance(cacheKey, lastVm, pickProps(dialogOptions as Record<string, unknown>))
        return buildCacheResult(lastVm, cacheKey)
      }
      return buildResult(lastVm)
    }

    // 三个静态键经 Object.assign 一次性挂上：它们会进入 callable 的**推断类型**，
    // 实现签名因此真正满足 `DialogCallable`（含 destroyCurrent）。此前用
    // `(DialogComponent as any).destroyCurrent = …` 事后赋值：运行时确实有这个键，
    // 但类型里没有 —— 第一条 overload(`=> DialogCallableWithDestroy`) 的返回类型
    // 与实现签名不兼容，直接 TS2394（vue3 端因别的自引用把返回类型推成了 any 才侥幸躲过）。
    const DialogComponent: DialogCallable = Object.assign(callable, {
      close,
      destroy,
      // 只销毁当前实例（close 会在 300ms 动画后销毁 lastVm），不动缓存
      destroyCurrent: close,
    })

    // 宿主组件卸载时回收编程式弹窗：$el 是手工 append 到目标节点的，不在任何组件
    // 子树里，宿主卸载不会连带移除；缓存实例的 TTL 定时器同理。
    // destroy() 无参 = 销毁当前实例 + 全部缓存。
    if (getCurrentInstance()) onUnmounted(() => destroy())
    return DialogComponent
  } else {
    // ─── 单例模式：复用同一弹窗实例 ───
    let vm: any = null

    const close = () => {
      if (!vm || vm.visible === false) return
      vm.visible = false
    }

    const destroy = () => {
      if (vm) {
        vm.$destroy()
        if (vm.$el && vm.$el.parentNode) {
          vm.$el.parentNode.removeChild(vm.$el)
        }
        vm = null
      }
    }

    /**
     * 统一的对外返回结构：{ instance, close, destroy }
     * - instance：本次弹窗的组件实例（可直接读写其响应式 prop，如 instance.loading = false）
     * - close/destroy：与 DialogComponent.close/destroy 行为一致
     * 使调用处 `const { instance } = useDialog()(opts)` / `const { close } = ...` 均成立。
     */
    const buildResult = (dialogVm: any) => ({ instance: dialogVm, close, destroy })

    const callable = (dialogOptions: DialogOptions) => {
      // ── cacheKey 快速路径（独立于单例 vm）──
      const cacheKey = (dialogOptions as Record<string, unknown>).cacheKey as string | undefined
      if (cacheKey) {
        const cached = tryCacheHit(dialogOptions as Record<string, unknown>)
        // close 必须指向**本次这个**缓存实例：单例 close 关的是 `vm`（可能为 null 或
        // 另一个弹窗），既关不掉缓存实例，又可能误伤单例。
        if (cached) return { instance: cached, close: () => closeCache(cacheKey), destroy: destroyAll }
      }

      // 单例模式（无 cacheKey）：已有实例 → 复用
      if (!cacheKey && vm) {
        const reusedVm = vm
        // 事件必须跟着换（applyEvents=true）：/ 只写 props 的话，第二次调用传的
        // onClosed 永远不生效，关闭时跑的仍是第一次那批回调。
        // 但**不能**直接下发用户的裸回调 —— 创建时套的包装里压着 destroyOnClose 的
        // 延迟销毁（见下方 mergedOptions.onClosed），覆盖掉它等于静默丢掉清理路径。
        // 这里按同一规则重新包一层，等价于「用本次 options 再创建一次」。
        //
        // 以「组件缺省值」为底再叠本次 opts：本次省略的键必须回到缺省值，而不是沿用
        // 上一个弹窗的（见 propDefaultsOf 的注释）。中间两层是首次创建时的工厂缺省值
        // （mergedOptions）：本组件的 destroyOnClose 缺省是 false，useDialog 的语义是 true。
        const nextProps: Record<string, unknown> = {
          ...propDefaultsOf(reusedVm),
          width: '50%',
          destroyOnClose: true,
          ...pickProps(dialogOptions as Record<string, unknown>),
        }
        const originalOnClosed = nextProps.onClosed as Function | undefined
        nextProps.onClosed = (...args: unknown[]) => {
          originalOnClosed?.(...args)
          // destroyOnClose 的**生效值**是 vm 上的当前 prop（本次没传就沿用创建时的
          // 缺省 true），不能用 dialogOptions 判 —— 省略会在复用路径上静默变成「不销毁」。
          setTimeout(() => {
            if (vm === reusedVm && vm.visible === false && reusedVm.destroyOnClose) destroy()
          }, 300)
        }
        applyOptionsToVm(reusedVm, nextProps, true)
        reusedVm.visible = true
        return buildResult(reusedVm)
      }

      const mergedOptions: DialogOptions = {
        visible: true,
        width: '50%',
        destroyOnClose: true,
        ...dialogOptions,
      } as DialogOptions

      // cacheKey 的语义是「复用实例、保留内部状态」，关闭后不能销毁内容：
      // 工厂默认 destroyOnClose:true（普通弹窗关闭即卸载），缓存实例若沿用它会一次
      // 关闭就把内部状态清空 —— 文档站「缓存实例」演示重开输入为空正是这条
      // （2026-12-10 三站复现）。用户显式传 destroyOnClose:true 时尊重之。
      if (cacheKey) {
        mergedOptions.destroyOnClose = (dialogOptions as Record<string, unknown>).destroyOnClose === true
      }

      const originalOnClosed = (mergedOptions as Record<string, unknown>).onClosed as
        | Function
        | undefined

      // 捕获本次创建的实例：关闭后 300ms 内重开会复用同一单例并把 visible 置回 true，
      // 延迟销毁回调必须确认「仍是本实例且仍处于关闭态」才动手，否则会销毁刚重开的弹窗。
      let createdVm: any = null

      ;(mergedOptions as Record<string, unknown>).onClosed = (...args: unknown[]) => {
        // 透传事件载荷：组件 emit('closed', val) 带的是关闭后的 visible 值，
        // 此前这里的包装不收参数，用户写的 `onClosed: (val) => …` 在 Vue 2 端恒拿到 undefined
        // （Vue 3 / antdv 两端的同一包装都透传，只有这里漏了）
        originalOnClosed?.(...args)
        if (cacheKey) return // 缓存实例不销毁
        if (mergedOptions.destroyOnClose) {
          setTimeout(() => {
            if (vm === createdVm && vm.visible === false) destroy()
          }, 300)
        }
      }

      const newVm = initInstance(Component, mergedOptions, mergedOptions.appendTo)
      createdVm = newVm
      if (cacheKey) {
        cacheInstance(cacheKey, newVm, pickProps(mergedOptions as Record<string, unknown>))
        // 同多实例分支：缓存实例的 close 必须是「隐藏 + 武装 TTL」，不是销毁。
        return { instance: newVm, close: () => closeCache(cacheKey), destroy: destroyAll }
      }
      vm = newVm
      return buildResult(newVm)
    }

    /** 对外 destroy：传 cacheKey 只销毁该缓存实例，不误伤单例 vm；不传则单例 + 全部缓存一起销毁 */
    const destroyAll = (k?: string) => {
      if (k) {
        destroyCache(k)
        return
      }
      destroy()
      destroyCache()
    }

    // 同多实例分支：静态键走 Object.assign 进入推断类型，实现签名才真正满足
    // `DialogCallable`（详见上面的说明）。
    const DialogComponent: DialogCallable = Object.assign(callable, {
      close,
      destroy: destroyAll,
      // 只销毁单例 vm，不动任何 cacheKey 缓存（见 DialogCallable.destroyCurrent）
      destroyCurrent: destroy,
    })

    // 同上：destroy() 无参 = 拆掉单例 vm 并移除其 $el + 清空全部缓存
    if (getCurrentInstance()) onUnmounted(() => destroyAll())
    return DialogComponent
  }
}

export default useDialog
