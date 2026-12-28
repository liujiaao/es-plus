---
title: '快速开始'
route: '/guide/getting-started'
canonical: 'https://main.esplus-ai.com/guide/getting-started/'
source: 'es-plus-docs/src/docs/getting-started.md'
type: 'guide'
---
# 快速开始

:::warning 发布态（2026-12-21）
已发布。本文档对应 `master` 分支；2026-12-21 发布的 2.1.1 批次为 `@es-plus/adapter-antdv` 1.7.0 / `@es-plus/vue2` 1.7.1 / `@es-plus/vue3` 1.10.1；其余包保持 2.1.0 系列：`@es-plus/shared` 2.1.0 / `@es-plus/mcp-server` 2.1.0 / `@es-plus/cli` 2.1.0 / `@es-plus/core` 1.6.0、`create-es-plus` 0.2.0。P1-7 图标按需注册、P1-5 英文 21/21、strict 类型与 `FormItemOption` core 单源随本批次发布；自由组合（composition@4 / useComposition）、`patch@1`、`artifact@3`、`host-protocol@1`、`verify_artifact` 与 23 工具 / 17 前门已随 2.1.0 系列发布。发布说明见 `RELEASE-NOTES-2.1.1.md` 与 `RELEASE.md`。
:::

ES-Plus 是中后台 CRUD 的配置层：一份 JSON 配置描述查询、表格、表单与弹窗，由渲染器生成页面，常见 CRUD 页面的模板与事件胶水代码因此减少 76.5%。提供三个渲染端：

- **`@es-plus/vue3`** — Vue 3 + Element Plus（活跃开发）
- **`@es-plus/vue2`** — Vue 2 + Element UI（同 schema 兼容版本）
- **`@es-plus/adapter-antdv`** — Vue 3 + Ant Design Vue（同一份 schema 的第三端）

三个包共用同一份 `columns` / `formItemList` / `options` JSON 配置。本指南以 Vue 3 + Element Plus 为主示例；Vue 2 用法详见 [Vue 2 指南](/guide/vue2)，Ant Design Vue 端详见 [Ant Design Vue 适配](/guide/adapter-antdv)。

:::tip v1.4.0 包名重命名
v1.4.0 起，原 `es-plus-ui` 已重命名为 **`@es-plus/vue3`**。旧包仍可通过 stub 正常使用，但已被 `npm deprecate` 标记。详见 [迁移指南](/guide/migration)。
:::

## 两条主路：整页 CRUD 还是自由组合

ES-Plus 有两条都能落地的首跑路线，先选一条，不要混着写：

- **整页 CRUD（默认，覆盖大多数列表页）**：用一份 `StructuredCrudConfig` 描述查询 / 表格 / 弹窗，经 `generateFromConfig` 编译成 `CrudPageSchema` / `CrudPageIR` 后交给 `es-crud-page`；或直接用 `generate_scene({ scene: 'crud', intent })` 走前门生成整页 `Page.vue` —— 查询、分页、增删改、弹窗与请求接线都由运行时统一处理。
- **自由组合（多区块 / 自定义布局）**：用 `useComposition`（或 `generate_composition`）把 form / table / dialog 片段与手写 `component` / `slot` 节点装进一张页面；接线（行操作 → 弹窗、查询 → 表格刷新、弹窗成功 → 刷新）由运行时契约确定性派生，复杂区块再按需接 `wires` / `layout`。

两条路**共享基础组件、三端渲染与契约底座**（整页 CRUD 走 `CrudPageSchema`/IR，组合走 `compositionPlan`/`useComposition`，不是同一份运行时契约）：标准列表页先用整页 CRUD；只有「一张页面装多个独立区块 / 需要手写组件」时才拆成组合页。更多可直接抄的配置见 [实战配方](/guide/recipes)。

## 安装

```bash
npm install @es-plus/vue3 element-plus @element-plus/icons-vue
```

## 注册插件

### 全量引入

在入口文件中注册 ES-Plus，所有组件将全局可用：

```typescript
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

### 按需自动导入

如果项目使用 `unplugin-vue-components` 按需导入 Element Plus，需在 `vite.config.ts` 中添加 `EsPlusResolver`：

```typescript title="vite.config.ts"
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { EsPlusResolver } from '@es-plus/vue3/resolver'

export default defineConfig({
  plugins: [
    Components({
      resolvers: [ElementPlusResolver(), EsPlusResolver()]
    })
  ]
})
```

:::tip
`EsPlusResolver` 会自动注入 es-plus 内部依赖的 Element Plus 组件样式，无需手动 `import 'element-plus/dist/index.css'`。详见 [安装文档 - 自动导入](/guide/installation)。
:::

## 第一个表单

用 JSON 配置替代逐行编写 `el-form-item`：

```vue {14-21}
<template>
  <es-form
    :model="form"
    :form-item-list="formItems"
    :config-btn="btns"
  />
</template>

<script setup>
import { reactive } from 'vue'

const form = reactive({ name: '', status: '' })

const formItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 12 },
  { prop: 'status', label: '状态', formtype: 'Select', span: 12,
    dataOptions: [
      { label: '启用', value: 1 },
      { label: '禁用', value: 0 }
    ] }
]

const btns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true }
]
</script>
```

对比传统写法，同样功能少写 **76.5%** 的模板与事件胶水代码：

| 传统 Element Plus | ES-Plus |
|---|---|
| 每个字段 5-8 行 `<el-form-item>` + `<el-input>` | 一行配置 `{ prop, label, formtype }` |
| 手动 `v-model` 绑定每个字段 | 自动绑定到 `model` |
| 手动 `@click` + `resetFields()` | `triggerEvent: true` 自动处理 |

### 在线试一下

<demo name="form-basic" />

## 第一个表格

配置化列定义 + 自动分页 + 请求联动：

```vue
<template>
  <es-table
    :columns="columns"
    :options="options"
    v-model:data-source="tableData"
    v-model:pagination="pagination"
  >
    <es-form
      :model="form"
      :form-item-list="formItems"
      :config-btn="btns"
    />
  </es-table>
</template>

<script setup>
import { reactive, ref } from 'vue'

const form = reactive({ name: '' })
const tableData = ref([])
const pagination = ref({ current: 1, pageSize: 10, total: 0 })

const formItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 6 }
]
const btns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true }
]

const columns = [
  { prop: 'name', label: '姓名' },
  { prop: 'age', label: '年龄' }
]

const options = {
  border: true,
  httpRequest: async (params) => {
    // 载荷 = { ...apiParams.model, pageIndex, pageSize }
    const res = await fetch(`/api/list?page=${params.pageIndex}&size=${params.pageSize}`)
    return res.json()
  }
}
</script>
```

`EsForm` 嵌套在 `EsTable` 内时，查询/重置/分页全自动联动，无需手动编写事件处理。

### 在线试一下

<demo name="table-basic" />

## 第一个弹窗

编程式调用，告别模板声明：

```typescript
import { useDialog } from '@es-plus/vue3'

const dialog = useDialog()

function openEditDialog(row) {
  dialog({
    title: '编辑',
    width: '500px',
    render: () => h('p', `编辑用户: ${row.name}`),
    configBtn: [
      { name: '取消', click: (_, { close }) => close() },
      { name: '确定', type: 'primary', click: (_, { close }) => {
        // 处理提交逻辑
        close()
      } }
    ]
  })
}
```

无需在模板中声明 `<el-dialog>`，无需手动管理 `visible` 状态。

## 下一步

- [安装](/guide/installation) — 详细安装与环境要求
- [使用](/guide/usage) — 全局配置、按需引入、TypeScript 支持
- [Vue 2 指南](/guide/vue2) — Vue 2 + Element UI 渲染层用法
- [迁移指南](/guide/migration) — 从 `es-plus-ui` / 原生 Element Plus 迁移
- [EsForm 文档](/components/es-form) — 表单完整 API 与高级用法
- [EsTable 文档](/components/es-table) — 表格完整 API 与数据联动
- [useDialog 文档](/advanced/use-dialog) — 弹窗高级功能
