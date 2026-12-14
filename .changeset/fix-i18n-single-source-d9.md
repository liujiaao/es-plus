---
"@es-plus/core": patch
"@es-plus/vue3": patch
---

修复：i18n 两处硬编码（D9）—— `reactions` 的必填文案与 UI 库 locale。

## 1. `reactions` 派生的必填文案写死中文（core）

`buildReactionRequiredRule` 里 `'该字段' / '请选择' / '请输入'` 是裸中文字面量。它在
**core** 里，而 core 与框架无关 —— 于是 en-US 宿主拿到的校验消息是「请选择姓名」这种
中英混排，且宿主**没有地方改**：reactions 是纯 JSON 规则，没有写 message 的位置。

三个键进字典（`requiredField` / `pleaseSelect` / `pleaseInput`），zh 与 en 同时填值。
英文模板自带尾随空格（`'Please select '`），与中文的零空格拼接对齐，所以拼接逻辑不用按
语言分支写。

## 2. `es-form` 完全没有 UI 库 locale 的注入点（vue3）

- `es-table` 里是 `const locale = ref(zhCn)` —— **写死中文**。宿主调了
  `configureEsPlus({ locale: 'en-US' })` 之后，分页器仍是「共 N 条」、空态仍是「暂无数据」。
- `es-form` 里**连注入点都没有**：DatePicker / Upload / Select 的内置文案永远是中文，
  而表格那边早就有 provider —— 同一个页面两种语言。

新增 `packages/vue3/src/use-element-locale.ts`：

- `useElementLocale()`：locale 名 → EP 的 locale 对象（`en-US` → EP 的 `en`，注意两者不是
  同名）。优先级：宿主注入 > `configureEsPlus({locale})` > zh-CN。返回 computed，
  依赖 core 的 locale 版本号，所以热切换会重算。
- `provideElementLocale()`：把 locale 注入给子树的 EP 组件，**宿主已 provide 时不注入**
  （`provide()` 会覆盖祖先值，那等于把宿主的设置抢掉）。

`es-table` 改用它（替掉写死的 `zhCn`）；`es-form` 在 setup 里调用 `provideElementLocale()`。

### 为什么用 `provide` 而不是包一层 `<el-config-provider>`

我先按直觉包了一层，`fragment-runtime.spec` 立刻红：`ElConfigProvider` 的插槽是直接渲染的，
组件根会变成 **fragment** —— 多根组件的属性透传、`$el`、以及按 DOM 结构定位的既有用法
全部变形。EP 的 ConfigProvider 本身就是 `provide(localeContextKey, ...)`，直接做同一件事
语义等价、DOM 结构不变。

### 两个注入相关的坑（单测直接踩到）

1. `element-plus/es/hooks/use-locale` 这类**深路径**不在包的 exports 里，vite/vitest
   解析失败 → 必须从公共入口 `element-plus` 取 `localeContextKey`。
2. 断言注入不能看 `appContext.provides`（那是应用根）：组件里的 `provide()` 写进的是
   **instance.provides**，且键是 **symbol**。

## 测试

- `packages/core/__tests__/d9-reactions-locale.spec.ts` 6 条：zh/en 两种文案、en-US 下
  **不得出现中文**（含 label 本身是中文时）、label/prop 兜底顺序、Select 类用「请选择」；
- `packages/vue3/__tests__/d9-ui-locale.spec.ts` 3 条：zh 空态、en-US 空态变英文、
  宿主注入 elLocale 时尊重宿主；
- `packages/vue3/__tests__/d9-form-locale.spec.ts` 3 条：en/zh 注入值、宿主优先。

反向验证：`reactions` 改回硬编码 → 2 条红（含「en-US 下仍出现中文」）；撤掉 es-form 的
注入 → `es-form 没有 provide locale —— EP 控件内置文案没有注入点`。
