/**
 * antdv 侧的 UI 库 locale 桥（D9 补齐 antdv 端）。
 *
 * ## 问题（与 vue3 端同源）
 *
 * - `es-table` / `es-dialog` 里写的是 `const antLocale = ref(zhCN)` —— **写死中文**；
 * - `es-form` 里**连注入点都没有** —— ADV 的默认 locale 是 `en_US`，所以中文宿主看到的
 *   日期面板、上传列表、下拉「无数据」全是英文，且没有任何地方能改。
 *
 * 宿主调 `configureEsPlus({ locale: 'en-US' })` 之后，本库自己的字典（`emptyText` 等）
 * 会切英文，ADV 控件却仍停在写死的那一种 —— 同一个页面两种语言。
 *
 * ## 为什么用 `provide('localeData', …)` 而不是包 `<a-config-provider>`
 *
 * ADV 的 `LocaleProvider` 本身就是 `provide('localeData', { antLocale, ANT_MARK__ })`
 * （见 `ant-design-vue/es/locale/index.js`），组件通过 `inject('localeData', {})` 读取
 * `localeData.antLocale[componentName]`。直接 provide 同一形态：
 *
 *   - 语义等价（走的是同一条注入通道）；
 *   - **不改 DOM 结构** —— 包一层 ConfigProvider 会让组件根变成 fragment（vue3 端已经踩过，
 *     多根组件的属性透传 / `$el` / 按 DOM 定位的用法全变形）。
 *
 * ## 优先级
 *
 * 1. 宿主已配置：`inject('localeData')`（ADV ConfigProvider / LocaleProvider）、
 *    或宿主自行 provide 的 `'antLocale'` / `'elLocale'`（历史约定）→ **尊重宿主**；
 * 2. `configureEsPlus({ locale })` 派生（`en-US` → ADV 的 `en_US`）；
 * 3. `zh-CN` 兜底（历史默认，保持向后兼容）。
 */
import { computed, inject, provide, reactive, ref, watchEffect, type ComputedRef } from 'vue'
import zhCN from 'ant-design-vue/es/locale/zh_CN'
import enUS from 'ant-design-vue/es/locale/en_US'
import { getLocaleVersion, resolveLocaleName, subscribeLocaleChange } from '@es-plus/core'

/** antdv 的 locale 对象形状（`ant-design-vue/es/locale/*` 的默认导出）。 */
export type AntLocale = typeof zhCN

/** locale 名 → ADV 的 locale 对象。未知名字按 zh-CN 兜底（与文案字典同规）。 */
function antLocaleOf(name: string): AntLocale {
  return String(name).toLowerCase().startsWith('en') ? (enUS as AntLocale) : zhCN
}

/** 宿主注入的 ADV 配置（`localeData` 的 `antLocale` 段）。 */
function injectedHostLocale(): unknown {
  const data = inject<{ antLocale?: unknown } | null>('localeData', null)
  if (data && data.antLocale) return data.antLocale
  return inject<unknown>('antLocale', null) ?? inject<unknown>('elLocale', null)
}

/**
 * 取当前应传给 `a-config-provider` 的 locale（locale 热切换感知）。
 *
 * 返回 `computed`：`configureEsPlus` 切换语言后重算，组件不必自己监听。
 */
export function useAntLocale(): ComputedRef<AntLocale> {
  const host = injectedHostLocale()
  const tick = ref(getLocaleVersion())
  subscribeLocaleChange(() => {
    tick.value = getLocaleVersion()
  })
  return computed<AntLocale>(() => {
    if (host) return host as AntLocale
    void tick.value // 依赖登记：locale 变化要重算
    return antLocaleOf(resolveLocaleName())
  })
}

/**
 * 把 locale 注入给子树的 ADV 组件（等价于 `a-config-provider`，但不改 DOM）。
 *
 * **宿主优先**：祖先已经 provide 了就不覆盖 —— `provide()` 会盖掉祖先值。
 * 状态用 `reactive` + `watchEffect` 维护，让热切换能传导（ADV 的消费者读的是
 * `localeData.antLocale` 属性，不是 `.value`，所以不能传 computed）。
 */
export function provideAntLocale(): void {
  if (injectedHostLocale()) return
  const locale = useAntLocale()
  const state = reactive({ antLocale: { ...locale.value, exist: true } as Record<string, unknown> })
  watchEffect(() => {
    state.antLocale = { ...locale.value, exist: true }
  })
  provide('localeData', state)
}
