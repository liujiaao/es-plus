---
"@es-plus/adapter-antdv": patch
---

修复：antdv 端 UI 库 locale 写死 / 缺注入点（D9 补齐 antdv）。

## 缺陷（与 vue3 端同源的镜像）

- `es-table`：`const antLocale = ref(zhCN)` —— **写死中文**；
- `es-dialog`：`ref(zhCN)` + 只认宿主注入，不认 `configureEsPlus({ locale })`；
- `es-form`：**连注入点都没有**。

而 ADV 的默认 locale 是 `en_US` —— 所以中文宿主里日期面板 / 上传列表 / 下拉「无数据」
全是英文，且没有地方能改；同时本库自己的字典（`emptyText` 等）又是中文，**同一个页面两种语言**。
宿主调 `configureEsPlus({ locale: 'en-US' })` 后，库字典切英文，ADV 控件却仍停在写死的那一种。

## 修法：走 ADV 自己的注入通道

ADV 的 `LocaleProvider` 就是 `provide('localeData', { antLocale, ANT_MARK__ })`
（见 `ant-design-vue/es/locale/index.js`），组件通过 `inject('localeData', {})` 读
`localeData.antLocale[componentName]`。所以本库 `provide` 同一形态即可：

- 语义等价（同一条注入通道，ADV 组件自然读到）；
- **不改 DOM** —— 包一层 `<a-config-provider>` 会让组件根变成 fragment，
  多根组件的属性透传 / `$el` / 按 DOM 定位的用法全变形（vue3 端已踩过这个坑）。

新增 `packages/adapter-antdv/src/use-ant-locale.ts`：

- `useAntLocale()`：`en-US` → ADV 的 `en_US`；返回 computed（依赖 core 的 locale 版本号，
  热切换会重算）。优先级：宿主注入（`localeData` / `antLocale` / `elLocale`）>
  `configureEsPlus({ locale })` > zh-CN。
- `provideAntLocale()`：宿主已注入时**不覆盖**（`provide()` 会盖掉祖先值）；
  状态用 `reactive` + `watchEffect` 维护 —— ADV 消费者读的是 `localeData.antLocale` **属性**
  而不是 `.value`，所以不能传 computed。带上 `exist: true`
  （ADV 的 `LocaleReceiver` 用它判断「是否真的配置过」）。

`es-table` / `es-dialog` 改用 `useAntLocale()`；`es-form` 在 setup 里调 `provideAntLocale()`。

## 测试

- `packages/adapter-antdv/__tests__/d9-ant-locale.spec.ts` 3 条：zh/en 配置下
  `a-config-provider` 的 locale prop、宿主用 `<a-config-provider>` 指定时尊重宿主；
- `packages/adapter-antdv/__tests__/d9-ant-form-locale.spec.ts` 3 条：`localeData.antLocale`
  的 `locale` 与 `exist` 标记、宿主已 provide 时不覆盖。

反向验证：`es-table` 退回写死 `zhCN`、`es-form` 去掉 provide → 3 条红，
其中精确报 `es-form 没有 provide localeData —— ADV 控件内置文案没有注入点`。
