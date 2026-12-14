/**
 * UI 库 locale 的单源派生（D9）。
 *
 * ## 问题
 *
 * `es-table` 里写的是 `const locale = ref(zhCn)` —— **写死中文**。宿主即使调了
 * `configureEsPlus({ locale: 'en-US' })`，Element Plus 自己的文案（分页器「共 N 条」、
 * 表格空态「暂无数据」、日期选择器、上传列表…）仍然是中文。而 `es-form` 里根本没有
 * `el-config-provider`，那些控件连注入点都没有。
 *
 * ## 优先级（与宿主预期一致）
 *
 * 1. **宿主已配置**：`app.use(ElementPlus, { locale })` 会把 locale 放进
 *    `app.provide('elLocale')`，此时**尊重宿主**，本库不覆盖。
 * 2. 否则按 `configureEsPlus({ locale })` 的配置名派生（`en-US` → `en`）。
 * 3. 都没有 → `zh-CN`（历史默认，向后兼容）。
 *
 * 注意 `en-US` 与 Element Plus 的 `en` 不是同名：EP 只导出 `en` / `zh-cn` 等。
 * 映射表刻意写在这里而不是散在组件里，避免「表格是英文、表单还是中文」。
 */
import { computed, inject, provide, ref, type ComputedRef } from 'vue'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import en from 'element-plus/es/locale/lang/en'
import type { Language } from 'element-plus/es/locale'
// 从**公共入口**取注入键：`element-plus/es/hooks/use-locale` 这类深路径不在包的
// exports 里，vite/vitest 会解析失败（`Failed to resolve import`）。
import { localeContextKey } from 'element-plus'
import { getLocaleVersion, resolveLocaleName, subscribeLocaleChange } from '@es-plus/core'

/** locale 名 → Element Plus 的 locale 对象。未知名字按 zh-CN 兜底（与文案字典同规）。 */
function elementLocaleOf(name: string): Language {
  return String(name).toLowerCase().startsWith('en') ? en : zhCn
}

/**
 * 取当前应传给 `el-config-provider` 的 locale。
 *
 * 返回的是 `computed`：`configureEsPlus` 切换语言后它会重算（依赖 locale 版本号），
 * 组件不必自己监听。
 */
/**
 * 把 locale 注入给子树里的 EP 组件（等价于 `el-config-provider :locale`，但**不改 DOM**）。
 *
 * 为什么不用 `<el-config-provider>` 包一层：它的插槽是直接渲染的，组件根会变成
 * **fragment** —— 这会让「多根组件」的属性透传、`$el` 定位、以及按 DOM 结构写的
 * 既有用法（含测试里的 `element.contains(...)`）全部变形。EP 的 ConfigProvider 本身就是
 * `provide(localeContextKey, ...)`，这里直接做同一件事，语义等价、DOM 结构不变。
 *
 * **宿主优先**：祖先已经 provide 了（宿主 `app.use(ElementPlus, { locale })` 走的就是
 * 这条路）就不再 provide —— `provide()` 会**覆盖**祖先值，那等于把宿主的设置抢掉。
 * 这条不是理论问题：单测里「宿主给中文、配置是 en-US，期望中文」一开始就是红的。
 */
export function provideElementLocale(): void {
  if (inject(localeContextKey, null)) return
  provide(localeContextKey, useElementLocale())
}

export function useElementLocale(): ComputedRef<Language> {
  // 宿主已配置则尊重宿主（一次性读取即可：宿主换 locale 会重新 mount 应用）
  const injected = inject<Language | null>('elLocale', null)
  const tick = ref(getLocaleVersion())
  subscribeLocaleChange(() => {
    tick.value = getLocaleVersion()
  })

  return computed<Language>(() => {
    if (injected) return injected
    void tick.value // 依赖登记：locale 变化要重算
    return elementLocaleOf(resolveLocaleName())
  })
}
