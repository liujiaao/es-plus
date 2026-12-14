/**
 * Vue 2 + Element UI 的 locale 缺口（D9 的 vue2 端）：**本库无法自动对齐**，只能由宿主配置。
 *
 * ## 为什么 vue2 与其他两端不同
 *
 * - vue3（Element Plus）：有 `ElConfigProvider` + 可注入的 `localeContextKey` → 按子树注入；
 * - antdv：有 `ConfigProvider` + 可注入的 `localeData` → 按子树注入；
 * - **vue2（Element UI 2.x）：两者都没有。** 它的国际化是**全局单例** ——
 *   `element-ui/lib/locale` 里一个模块级 `lang` 变量，由 `use()` 改写，所有组件通过 `t()` 读。
 *   要改只能 `Vue.use(ElementUI, { locale })`（或在 main.js 里 `locale.use(lang)`）。
 *
 * ## 为什么本库不替宿主调 `use()`
 *
 * 试过，两条路都不成立：
 *
 * 1. **深路径 `require('element-ui/lib/locale')`**：本包产物是 `es` + `umd` 双格式，
 *    `import` 条件解析到 ESM 文件，而 **ESM 里没有 `require`** —— 运行期直接失效
 *    （即使包成 `try/catch` 也只是「静默不生效」）。此外该模块加载时会 `require('vue')`
 *    并操作 `Vue.prototype`（vue-i18n 兼容层），在纯 Node ESM interop 下加载即抛。
 * 2. **静态 import 它**：会把整个 element-ui 的 utils 链打进本库产物，且同样绕不开
 *    「模块级单例」的时序问题（宿主之后 `Vue.use(ElementUI, {locale})` 又会覆盖）。
 *
 * 所以本库只提供**一个宿主钩子**（`elementLocaleApply`）：宿主显式传 locale 时，
 * 本库把解析出的 locale 名交给它，由宿主用自己的方式对齐 Element UI。
 * 没提供钩子时**明确告警**，而不是静默让分页器/空态停在宿主的语言上。
 */

/**
 * 宿主提供的对齐钩子。
 *
 * 收到本库解析出的 locale 名（`'zh-CN'` / `'en-US'` / 自定义名），返回：
 *   - `true` / 无返回值：已对齐；
 *   - `false`：宿主明确表示对不齐（本库会告警）。
 */
export type ElementLocaleApply = (localeName: string) => boolean | void

/** `applyElementLocale` 的可注入依赖（测试用）。 */
export interface ElementLocaleDeps {
  /** 宿主钩子；缺省 = 宿主没提供。 */
  apply?: ElementLocaleApply
}

/**
 * 把 locale 名交给宿主钩子，完成 Element UI 的全局对齐。
 *
 * @param name `resolveLocaleName()` 的结果
 * @param deps 测试注入点
 * @returns 是否已对齐（`false` = 宿主没提供钩子 / 钩子返回 false / 钩子抛错）
 */
export function applyElementLocale(name: string, deps: ElementLocaleDeps = {}): boolean {
  const hook = deps.apply
  if (typeof hook !== 'function') return false
  try {
    // 无返回值视为成功（宿主只需「拿到名字后自己切」）
    return hook(name) !== false
  } catch {
    // 宿主的钩子炸了不该让组件库 install 失败
    return false
  }
}

/**
 * 宿主没有提供钩子时的可操作告警文案（install 里用一次）。
 *
 * ⚠ 这里必须用**模板字面量**而不是单/双引号字符串：
 * `scripts/check-bundle-sources.mjs` 会把「字符串里的根入口 import」当成真依赖扫出来
 * （它只把模板字面量当「被展示的示例」）。这段文案里含 `import ElementUI from '...'`
 * 的示例，用普通字符串写会被守卫判成「本模块从 Element UI 根入口 import」——实测踩过。
 */
export function elementLocaleHint(name: string): string {
  return `[@es-plus/vue2] 已把本库文案设为 locale=${JSON.stringify(name)}，但 **Element UI 的** UI 文案
（分页器「共 N 条」、表格空态、日期面板…）需要在宿主侧配置 —— Element UI 2.x 没有
ConfigProvider，locale 是全局单例，本库无法按子树注入。

  修法（main.js 里二选一）：
    import ElementUI from 'element-ui'
    import en from 'element-ui/lib/locale/lang/en'
    Vue.use(ElementUI, { locale: en })            // ① 安装时指定
    // 或：import locale from 'element-ui/lib/locale' ; locale.use(en)   // ② 运行期切换

  若已通过 ① 配置，则不必再给 ESPlus 传 locale；两者都配会互相覆盖（谁后跑谁生效）。`
}
