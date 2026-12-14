/**
 * locale 热切换的**响应式桥工厂**（WP-C5：三端镜像收敛）。
 *
 * ## 为什么需要这一层
 *
 * `resolveBuiltinText` 读的是普通全局单例，单例本身**不是响应式的** —— 只发版本号，
 * 已挂载的组件不会重算。所以渲染器侧要有一个 `ref` 承载版本号：调用点在 computed /
 * render / 模板里读它一下，就把「locale 变化」登记成依赖，`configureEsPlus({ locale })`
 * 之后自动重算。
 *
 * ## 为什么下沉到 core
 *
 * vue3 / vue2 / antdv 三份 `locale.ts` 此前各写一遍同样的约 20 行（实测行重合率 **91.7%**，
 * 是镜像率最高的运行时文件），差异只有 `ref` 的来源（`vue` vs `vue-compat`）。
 * 抽成「参数化 ref 的工厂」后，三端各自只剩两行：传入本端的 `ref`，导出
 * `resolveBuiltinText`。
 *
 * 放在独立模块而不是塞进 `locale.ts`：`config.ts`（locale 版本号）与 `locale.ts`
 * （全局配置读取）之间已有一处循环引用（后者 → 前者）。本模块同时需要两者，
 * 单独成文件可以避免把循环加深进 `locale.ts`。
 */
import { getLocaleVersion, subscribeLocaleChange } from './config.js'
import { resolveBuiltinText as resolveCoreBuiltinText, type BuiltinTextKey } from './locale.js'

/** 一个「值容器」的最小形状（`ref` 的返回值）。 */
export interface LocaleTickRef<T> {
  value: T
}

/** `createReactiveLocaleBridge` 需要的依赖（由渲染器注入）。 */
export interface ReactiveLocaleBridgeDeps {
  /** 创建一个响应式容器（传自己的 `ref` 即可）。 */
  ref: <T>(initial: T) => LocaleTickRef<T>
}

/**
 * 创建「locale 热切换感知」的文案桥。
 *
 * @param deps 注入的 `ref` 工厂
 * @returns 与 core 同名函数签名一致的 `resolveBuiltinText`（但**这个才会重算**）
 */
export function createReactiveLocaleBridge(deps: ReactiveLocaleBridgeDeps): {
  resolveBuiltinText: (key: BuiltinTextKey) => string
} {
  const tick = deps.ref(getLocaleVersion())
  subscribeLocaleChange(() => {
    tick.value = getLocaleVersion()
  })
  return {
    resolveBuiltinText(key: BuiltinTextKey): string {
      // `void tick.value` 只为**依赖登记**，不参与返回值。
      void tick.value
      return resolveCoreBuiltinText(key)
    },
  }
}
