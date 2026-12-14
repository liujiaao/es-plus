---
"@es-plus/vue2": patch
---

记录并收口：vue2 + Element UI 的 locale **无法由本库注入**（D9 的 vue2 端）。

## 结论先说：这一端不能用 vue3/antdv 的做法

- vue3：`ElConfigProvider` + 可注入的 `localeContextKey` → 按子树注入（已做）；
- antdv：`ConfigProvider` + 可注入的 `localeData` → 按子树注入（已做）；
- **vue2 + Element UI 2.x：两者都没有。** 它的国际化是**全局单例** ——
  `element-ui/lib/locale` 里一个模块级 `lang` 变量，`use()` 改写它，所有组件通过 `t()` 读。

## 试过、不成立的两条路（都实测过）

1. **深路径 `require('element-ui/lib/locale')`**：本包产物是 `es` + `umd` 双格式，
   `import` 条件解析到 ESM 文件，而 **ESM 里没有 `require`** —— 生产环境直接失效，
   `try/catch` 只会把它变成「静默不生效」。另外该模块加载时会 `require('vue')` 并操作
   `Vue.prototype`（vue-i18n 兼容层），在纯 Node ESM interop 下**加载即抛**
   （vitest 里就是这样：`Cannot read properties of undefined (reading 'prototype')`）。
2. **静态 import 它**：会把 element-ui 的 utils 链打进本库产物；而且绕不开单例时序 ——
   宿主之后 `Vue.use(ElementUI, {locale})` 又会覆盖。

## 实际交付

- `packages/vue2/src/element-locale.ts`：
  - `applyElementLocale(name, { apply })` —— 把解析出的 locale 名交给**宿主钩子**
    `elementLocaleApply`（宿主用自己的方式对齐 Element UI）。契约：返回 `false` = 对不齐，
    无返回值/`true` = 成功，钩子抛错也只降级为 `false`（不许让 `install` 失败）。
  - `elementLocaleHint(name)` —— 宿主没提供钩子时的**可操作告警**：点明是 Element UI 的文案、
    为什么本库代劳不了，并给出两条可直接复制的修法（`Vue.use(ElementUI, {locale})` /
    `locale.use(en)`），以及「两边都配会互相覆盖」的坑。
- `install`：仅当宿主**显式传了 `locale`** 时才走这条路（没传就完全不干预，尊重宿主自己的配置）；
  对不齐时打一条告警，可用 `silenceLocaleNotice` 关掉。
- 主站 `es-plus-docs/src/docs/vue2.md`：在「不支持」表里把这条写清楚（含钩子说明）。

## 测试

`packages/vue2/__tests__/d9-element-locale.spec.ts` 10 条：钩子收到原样 locale 名、
`false`/无返回值/`true` 三种返回、无钩子时 `false`（不假装能对齐）、钩子抛错不冒泡、
告警文案必须点明原因 + 含两条可复制修法 + 提到互相覆盖的坑。

反向验证：把钩子存在性检查改成恒真 → 5 条红（含「宿主没提供钩子 → false（本库不假装能对齐）」）。

## 一处被守卫纠正的记录

告警文案里含 `import ElementUI from 'element-ui'` 的示例，用**普通字符串**写会被
`check-bundle-sources` 判成「本模块从根入口 import」（它只把**模板字面量**当展示示例）。
已改用模板字面量，并在函数注释里记下原因 —— 免得后来者又改回去。

## 待用户执行

vue2 宿主若要用英文 UI 文案，需在 `main.js` 自行配置 Element UI 的全局 locale
（或在 `Vue.use(EsPlus, { locale, elementLocaleApply })` 里提供对齐钩子）。
这不是本库能代劳的事，已在文档与告警里写清。
