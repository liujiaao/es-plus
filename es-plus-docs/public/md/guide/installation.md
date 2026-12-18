---
title: '安装'
route: '/guide/installation'
canonical: 'https://main.esplus-ai.com/guide/installation/'
source: 'es-plus-docs/src/docs/installation.md'
type: 'guide'
---
# 安装

:::warning 发布态（2026-12-17）
本文档对应 `main` 分支；npm latest 为 `@es-plus/shared 2.0.0` / `@es-plus/mcp-server 2.0.0` / `@es-plus/vue3 1.9.0` / `@es-plus/core 1.5.1`。文中自由组合（composition@4 / useComposition）、`patch@1`、`artifact@3`、`host-protocol@1`、`verify_artifact` 等能力尚未随 npm 发布；直接 `npm install` 得到的是已发布版本。发版/部署后撤下本提示并同步 README / 版本文档。
:::

ES-Plus 在 npm 上以多包形式发布。根据使用的 Vue 版本选择对应渲染层：

| 包 | 适用 | 安装命令 |
|---|---|---|
| **`@es-plus/vue3`** | Vue 3 + Element Plus | `npm install @es-plus/vue3 element-plus` |
| **`@es-plus/vue2`** | Vue 2 + Element UI | `npm install @es-plus/vue2 element-ui` |
| `@es-plus/core` | 框架无关核心（自动安装） | — |
| `@es-plus/cli` | CLI 工具（可选） | `npm install -D @es-plus/cli` |
| `@es-plus/mcp-server` | AI MCP 集成（可选） | 见 [MCP Server](/guide/mcp-server) |

:::tip v1.4.0 包名重命名
旧包 `es-plus-ui` 已重命名为 **`@es-plus/vue3`**。`es-plus-ui@1.4.0` 仍以 stub 形式可用（再导出 `@es-plus/vue3`），但已被 `npm deprecate`。新项目请直接安装 `@es-plus/vue3`，老项目按 [迁移指南](/guide/migration) 调整。
:::

## Vue 3 — `@es-plus/vue3`

### 环境要求

| 依赖 | 版本 |
|---|---|
| Vue | ^3.2.0 |
| Element Plus | ^2.2.0 |

ES-Plus 基于 Element Plus 构建，**必须先安装 Element Plus**。

### 包管理器安装

**npm**

```bash
npm install @es-plus/vue3 element-plus @element-plus/icons-vue
```

**yarn**

```bash
yarn add @es-plus/vue3 element-plus @element-plus/icons-vue
```

**pnpm**

```bash
pnpm add @es-plus/vue3 element-plus @element-plus/icons-vue
```

### 完整引入

推荐在入口文件中一次性注册所有组件：

```typescript
// main.ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import ESPlus from '@es-plus/vue3'
import '@es-plus/vue3/dist/style.css'
import 'element-plus/dist/index.css'
import App from './App.vue'

const app = createApp(App)
app.use(ElementPlus)
app.use(ESPlus)
app.mount('#app')
```

注册后即可在模板中直接使用 `<es-form>`、`<es-table>` 等组件，以及 `useDialog` Hook。

### 按需引入

如果只需部分组件，可以单独导入：

```typescript
import { EsForm, EsTable } from '@es-plus/vue3'
import { useDialog } from '@es-plus/vue3'

app.component('EsForm', EsForm)
app.component('EsTable', EsTable)
```

或直接在组件内导入：

```vue
<script setup>
import { EsForm } from '@es-plus/vue3'
</script>
```

:::warning
按需引入时仍需确保 Element Plus 已全局注册或按需导入其基础组件（如 ElInput、ElSelect 等），ES-Plus 内部依赖这些组件。
:::

### Vite 配置

如果使用子路径导入（如 `import EsForm from '@es-plus/vue3/components/es-form'`），需要在 `vite.config.ts` 中配置别名：

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { EsPlusResolver } from '@es-plus/vue3/resolver'

export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      resolvers: [ElementPlusResolver()]
    }),
    Components({
      resolvers: [
        ElementPlusResolver(),
        EsPlusResolver()  // 自动注入 es-plus 依赖的 EP 组件样式
      ]
    })
  ]
})
```

配置后，模板中使用 `<es-table>`、`<es-form>` 时，构建工具会自动注入：
- `@es-plus/vue3/dist/style.css`（es-plus 自身样式）
- es-plus 内部依赖的所有 Element Plus 组件的按需样式

:::tip 不会重复引入
如果你同时配了 `ElementPlusResolver()`，相同组件的样式构建工具会自动去重，不会重复打包。
:::

### EsPlusResolver 选项

```typescript
EsPlusResolver({
  // 如果你已经全量引入了 Element Plus 样式，可以关闭 EP 样式注入
  importElementStyles: false,

  // 使用 SASS 源文件（适合自定义 Element Plus 主题）
  importStyle: 'sass'  // 默认 'css'
})
```

| 选项 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `importElementStyles` | `boolean` | `true` | 是否注入 es-plus 依赖的 EP 组件样式 |
| `importStyle` | `'css' \| 'sass'` | `'css'` | CSS 编译后文件 / SASS 源文件 |

### 常见场景对照

| 你的项目配置 | 需要做什么 |
|---|---|
| 全量引入 `import 'element-plus/dist/index.css'` | 只需 `import '@es-plus/vue3/dist/style.css'`，无需 resolver |
| `ElementPlusResolver()` 按需导入 | 必须添加 `EsPlusResolver()` |
| `ElementPlusResolver()` + 自定义主题 | 添加 `EsPlusResolver({ importStyle: 'sass' })` |

:::warning 不配置 EsPlusResolver 的后果
如果只配了 `ElementPlusResolver()` 而没有 `EsPlusResolver()`：
- es-plus 组件功能正常（JS 逻辑不受影响）
- 但内部 Element Plus 组件**无样式**（表格无边框、表单无布局、弹窗无遮罩等）
:::

## Vite 基础配置

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@es-plus/vue3/components': '@es-plus/vue3/es/components'
    }
  }
})
```

### JSX 支持（高级用法）

如果你需要使用 `useDialog` 的 JSX `render` 能力（如分步弹窗、动态表单弹窗），项目需要配置 JSX 插件：

```bash
npm install -D @vitejs/plugin-vue-jsx
```

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'

export default defineConfig({
  plugins: [vue(), vueJsx()]
})
```

:::tip
如果只使用模板语法（`<es-form>`、`<es-table>` 等），无需安装此插件。JSX 仅在使用 `useDialog` 的 `render` / `renderFooter` 等函数式渲染场景时需要。
:::

## Vue 2 — `@es-plus/vue2`

如果你的项目还在 Vue 2 + Element UI 上，使用 `@es-plus/vue2`。完整用法参考 [Vue 2 指南](/guide/vue2)。

### 环境要求

| 依赖 | 版本 |
|---|---|
| Vue | `^2.6.14 \|\| ^2.7.0` |
| Element UI | `^2.15.0` |
| `@vue/composition-api` | `^1.7.0`（peer dependency，必须安装；**不要**在 `main.js` 里手动 `Vue.use`） |

### 包管理器安装

```bash
# Vue 2.7+（推荐）
npm install @es-plus/vue2 element-ui vue@^2.7 @vue/composition-api@^1.7.0

# Vue 2.6 —— 同样需要装 polyfill 的 peer（npm 7+ 会自动装）
npm install @es-plus/vue2 element-ui vue@^2.6 @vue/composition-api@^1.7.0
```

::: tip 1.1.x 自动适配
- **1.1.0+**：`vue-compat` 在模块加载时读取 `Vue.version`，自动选择 Composition API 来源（Vue 2.7 走原生，Vue 2.6 走 polyfill）

> **Vue 2.6 生成产物**：生成器输出的 Vue2 代码是 2.7 形状 + 片段默认 TS。2.6 项目要运行整页 CRUD / 片段 / 组合页，需在构建期把 `vue# 安装

:::warning 发布态（2026-12-17）
本文档对应 `main` 分支；npm latest 为 `@es-plus/shared 2.0.0` / `@es-plus/mcp-server 2.0.0` / `@es-plus/vue3 1.9.0` / `@es-plus/core 1.5.1`。文中自由组合（composition@4 / useComposition）、`patch@1`、`artifact@3`、`host-protocol@1`、`verify_artifact` 等能力尚未随 npm 发布；直接 `npm install` 得到的是已发布版本。发版/部署后撤下本提示并同步 README / 版本文档。
:::

ES-Plus 在 npm 上以多包形式发布。根据使用的 Vue 版本选择对应渲染层：

| 包 | 适用 | 安装命令 |
|---|---|---|
| **`@es-plus/vue3`** | Vue 3 + Element Plus | `npm install @es-plus/vue3 element-plus` |
| **`@es-plus/vue2`** | Vue 2 + Element UI | `npm install @es-plus/vue2 element-ui` |
| `@es-plus/core` | 框架无关核心（自动安装） | — |
| `@es-plus/cli` | CLI 工具（可选） | `npm install -D @es-plus/cli` |
| `@es-plus/mcp-server` | AI MCP 集成（可选） | 见 [MCP Server](/guide/mcp-server) |

:::tip v1.4.0 包名重命名
旧包 `es-plus-ui` 已重命名为 **`@es-plus/vue3`**。`es-plus-ui@1.4.0` 仍以 stub 形式可用（再导出 `@es-plus/vue3`），但已被 `npm deprecate`。新项目请直接安装 `@es-plus/vue3`，老项目按 [迁移指南](/guide/migration) 调整。
:::

## Vue 3 — `@es-plus/vue3`

### 环境要求

| 依赖 | 版本 |
|---|---|
| Vue | ^3.2.0 |
| Element Plus | ^2.2.0 |

ES-Plus 基于 Element Plus 构建，**必须先安装 Element Plus**。

### 包管理器安装

**npm**

```bash
npm install @es-plus/vue3 element-plus @element-plus/icons-vue
```

**yarn**

```bash
yarn add @es-plus/vue3 element-plus @element-plus/icons-vue
```

**pnpm**

```bash
pnpm add @es-plus/vue3 element-plus @element-plus/icons-vue
```

### 完整引入

推荐在入口文件中一次性注册所有组件：

```typescript
// main.ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import ESPlus from '@es-plus/vue3'
import '@es-plus/vue3/dist/style.css'
import 'element-plus/dist/index.css'
import App from './App.vue'

const app = createApp(App)
app.use(ElementPlus)
app.use(ESPlus)
app.mount('#app')
```

注册后即可在模板中直接使用 `<es-form>`、`<es-table>` 等组件，以及 `useDialog` Hook。

### 按需引入

如果只需部分组件，可以单独导入：

```typescript
import { EsForm, EsTable } from '@es-plus/vue3'
import { useDialog } from '@es-plus/vue3'

app.component('EsForm', EsForm)
app.component('EsTable', EsTable)
```

或直接在组件内导入：

```vue
<script setup>
import { EsForm } from '@es-plus/vue3'
</script>
```

:::warning
按需引入时仍需确保 Element Plus 已全局注册或按需导入其基础组件（如 ElInput、ElSelect 等），ES-Plus 内部依赖这些组件。
:::

### Vite 配置

如果使用子路径导入（如 `import EsForm from '@es-plus/vue3/components/es-form'`），需要在 `vite.config.ts` 中配置别名：

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { EsPlusResolver } from '@es-plus/vue3/resolver'

export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      resolvers: [ElementPlusResolver()]
    }),
    Components({
      resolvers: [
        ElementPlusResolver(),
        EsPlusResolver()  // 自动注入 es-plus 依赖的 EP 组件样式
      ]
    })
  ]
})
```

配置后，模板中使用 `<es-table>`、`<es-form>` 时，构建工具会自动注入：
- `@es-plus/vue3/dist/style.css`（es-plus 自身样式）
- es-plus 内部依赖的所有 Element Plus 组件的按需样式

:::tip 不会重复引入
如果你同时配了 `ElementPlusResolver()`，相同组件的样式构建工具会自动去重，不会重复打包。
:::

### EsPlusResolver 选项

```typescript
EsPlusResolver({
  // 如果你已经全量引入了 Element Plus 样式，可以关闭 EP 样式注入
  importElementStyles: false,

  // 使用 SASS 源文件（适合自定义 Element Plus 主题）
  importStyle: 'sass'  // 默认 'css'
})
```

| 选项 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| `importElementStyles` | `boolean` | `true` | 是否注入 es-plus 依赖的 EP 组件样式 |
| `importStyle` | `'css' \| 'sass'` | `'css'` | CSS 编译后文件 / SASS 源文件 |

### 常见场景对照

| 你的项目配置 | 需要做什么 |
|---|---|
| 全量引入 `import 'element-plus/dist/index.css'` | 只需 `import '@es-plus/vue3/dist/style.css'`，无需 resolver |
| `ElementPlusResolver()` 按需导入 | 必须添加 `EsPlusResolver()` |
| `ElementPlusResolver()` + 自定义主题 | 添加 `EsPlusResolver({ importStyle: 'sass' })` |

:::warning 不配置 EsPlusResolver 的后果
如果只配了 `ElementPlusResolver()` 而没有 `EsPlusResolver()`：
- es-plus 组件功能正常（JS 逻辑不受影响）
- 但内部 Element Plus 组件**无样式**（表格无边框、表单无布局、弹窗无遮罩等）
:::

## Vite 基础配置

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@es-plus/vue3/components': '@es-plus/vue3/es/components'
    }
  }
})
```

### JSX 支持（高级用法）

如果你需要使用 `useDialog` 的 JSX `render` 能力（如分步弹窗、动态表单弹窗），项目需要配置 JSX 插件：

```bash
npm install -D @vitejs/plugin-vue-jsx
```

```typescript
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'

export default defineConfig({
  plugins: [vue(), vueJsx()]
})
```

:::tip
如果只使用模板语法（`<es-form>`、`<es-table>` 等），无需安装此插件。JSX 仅在使用 `useDialog` 的 `render` / `renderFooter` 等函数式渲染场景时需要。
:::

## Vue 2 — `@es-plus/vue2`

如果你的项目还在 Vue 2 + Element UI 上，使用 `@es-plus/vue2`。完整用法参考 [Vue 2 指南](/guide/vue2)。

### 环境要求

| 依赖 | 版本 |
|---|---|
| Vue | `^2.6.14 \|\| ^2.7.0` |
| Element UI | `^2.15.0` |
| `@vue/composition-api` | `^1.7.0`（peer dependency，必须安装；**不要**在 `main.js` 里手动 `Vue.use`） |

### 包管理器安装

```bash
# Vue 2.7+（推荐）
npm install @es-plus/vue2 element-ui vue@^2.7 @vue/composition-api@^1.7.0

# Vue 2.6 —— 同样需要装 polyfill 的 peer（npm 7+ 会自动装）
npm install @es-plus/vue2 element-ui vue@^2.6 @vue/composition-api@^1.7.0
```

::: tip 1.1.x 自动适配
 映射到 `@es-plus/vue2/vue26` 并设 `typescript:false`（C 方案）。示例见 es-eui `/demos/composition`；完整说明见 [Vue 2 指南](/guide/vue2) 与 `packages/vue2/README.md`。
- `@vue/composition-api` **是 peer dependency，没有内联进 dist**：内联会产生两份模块实例，Vue 2.6 下注册表不共享，`setup()` 里会抛 `No vue dependency found`。它必须出现在依赖树里，但**不需要**手动 `Vue.use`

**用户 `main.js` 不需要写 `Vue.use(VueCompositionAPI)`**——Vue 2.6 下 polyfill 在 `import '@es-plus/vue2'` 的模块求值阶段就已安装，早于任何组件创建。
:::

### 注册插件

```javascript
// main.js — Vue 2.6 / 2.7 通用
import Vue from 'vue'
import ElementUI from 'element-ui'
import 'element-ui/lib/theme-chalk/index.css'
import EsPlus from '@es-plus/vue2'
import '@es-plus/vue2/dist/style.css'

Vue.use(ElementUI)
Vue.use(EsPlus)
// 不需要 Vue.use(VueCompositionAPI) —— polyfill 在 import 时已自动安装（Vue 2.6）
```

::: warning 从 1.1.0 之前升级
如果你之前的 `main.js` 写过 `Vue.use(VueCompositionAPI)`，**升级到 1.1.0+ 后请删除**。保留会在 Vue 2.7 上触发 `setup()` 双跑警告。详见 [Vue 2 指南](/guide/vue2#安装)。
:::

:::tip 配置完全一致
Vue 2 与 Vue 3 共用同一份 `columns` / `formItemList` / `options` JSON 配置。同一份业务配置在两个项目中渲染结果一致，可通过 `@es-plus/core/types` 共享类型定义。
:::

## 浏览器兼容性

| 浏览器 | 最低版本 |
|---|---|
| Chrome | >= 80 |
| Firefox | >= 78 |
| Safari | >= 13 |
| Edge | >= 80 |

## 下一步

- [使用](/guide/usage) — 全局配置与组件用法
- [Vue 2 指南](/guide/vue2) — Vue 2 渲染层差异、限制与示例
- [迁移指南](/guide/migration) — 从 `es-plus-ui` 迁移到 `@es-plus/vue3`
- [快速开始](/guide/getting-started) — 快速体验 ES-Plus
