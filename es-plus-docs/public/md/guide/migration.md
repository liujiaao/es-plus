---
title: '迁移指南'
route: '/guide/migration'
canonical: 'https://main.esplus-ai.com/guide/migration/'
source: 'es-plus-docs/src/docs/migration.md'
type: 'guide'
---
# 迁移指南

本文按**你的起点**分四条路，另给一个可复核的真实迁移案例与 Vue 2 的边界：

1. **真实迁移案例：Vue 2 + Element UI 老 ERP 商品页 → es-plus 配置** — 从旧后端契约 / 手写列表页到可运行配置，含证据、步骤与回退（[见下文](#真实迁移案例-vue-2-element-ui-老-erp-商品页-es-plus-配置)）
2. **Vue 2 端的两条边界** — 组合页在 Vue 2.6 不可直接运行、升级路径与 EOL（[见下文](#vue-2-端的两条边界-组合页与升级路径)）
3. **从原生 Element Plus 迁移** — 把现有 `el-form` / `el-table` / 手写弹窗重写为 `es-form` / `es-table` / `useDialog`
4. **包与工具链升级** — v2.0.0 工具链 major（legacy 自然语言整页引擎退役）与 v1.4.0 包名重命名

| 你的起点 | 先读 | 成本边界（先说清） |
|---|---|---|
| 存量 Vue 2 + Element UI 列表 / CRUD 页 | 真实迁移案例、Vue 2 端边界 | **配置可复用，壳 / 路由 / 状态 / 组件库 / 构建仍需迁移**；Vue 2.6 + `@vue/composition-api` 不能直接运行组合生成物 |
| 原生 Element Plus 页面 | 从原生 Element Plus 迁移 | 字段 / 列 / 按钮改成配置；复杂 `render`、自定义弹窗与联动仍有代码 |
| 只升级 ES-Plus 包 | v2.0.0、v1.4.0 | 三个渲染器的公开组件 API 不变；工具面与包名变化见对应小节 |

> **先把「不夸大」说在前面**：迁移不是「换一行 import、成本接近 0」。ES-Plus 让**同一份配置 / 同一 pageSchema 在三端运行**、把字段/列/按钮/校验/动作从模板收进配置；它不替你做壳、路由、状态管理、设计系统与构建链的迁移，也不自动迁移其它 CRUD 框架或存量 SFC。本页每节都写清「迁移后你还得自己做什么」。

---

## v2.0.0（当前）— legacy 自然语言整页引擎退役

v2.0.0 是 `@es-plus/shared` / `@es-plus/cli` / `@es-plus/mcp-server` 三个包的**同步 major**。三个渲染器包（`@es-plus/vue3` / `@es-plus/vue2` / `@es-plus/adapter-antdv`）的公开组件 API 不变 —— 如果你的项目只消费渲染器，按常规升级即可。

### 1. `generateCrudPage()` 已删除

`@es-plus/shared` 不再导出 `generateCrudPage()`、`GenerateResult`、`PRESET_EXAMPLES`。这个引擎把自然语言经本地正则/关键词表解析成整页 SFC，产物与 `generate_scene`（`scene: 'crud'`）逐字节相同，却无法随宿主模型的推理能力一起进步。

| 你原来调用 | 迁移到 |
|---|---|
| `generateCrudPage(desc)` | `generate_scene({ scene: 'crud', intent: desc })` |
| MCP 的 `generate_crud_page` | `generate_scene`（`scene: 'crud'`）或 `generate_crud` |
| 需要 `CrudPageSchema` 形态 | `generate_crud_schema` |

`generateScaffold()` / `generateAppEntry()` 仍然导出（实现移到 `scaffold-generator.ts`），调用方式不变。

### 2. CLI 的离线自然语言生成

`es-plus create` 的 **sfc 模式不再有本地正则兜底**。`--mode sfc` 仍可与 `--ai` / `--from-config` 一起用；纯离线描述生成请改用 `--mode schema` 或 `--from-config <file>`。

### 3. MCP 工具组成变化（v2.0.0 发布时总数不变；当前已增至 23 / 17）

`generate_crud_page` 被删除的同时新增了 `read_page`，因此 **v2.0.0 发布时**工具**总数**仍是 full **19** / front-door **13**，但组成不同。当前 main 已增至 full **23** / front-door **17**（`read_page` 等后续工具；以 `packages/mcp-server/tools-list.snapshot.json` 为准，`npm run check:doc-numbers` 对账）——读旧版迁移文时不要把 19 / 13 当作当前数字：

- `read_page` 从上一轮产物的 `__esPlusSource` 出处里把配置**无损读回**（`formItems` 展开、可见性压平、schema 模式没有 `permissions` 这些差异都由出处记录，不靠反推），支撑「回读 → 改一列 → 再生成」的闭环。
- 没有出处标记的页面（2.0.0 之前生成或手写）会明确报错，不做有损反推。

---

## v1.4.0 包名重命名（`es-plus-ui` → `@es-plus/vue3`）

v1.4.0 起 npm 包名调整：

| v1.3.x 之前 | v1.4.0+ |
|---|---|
| `es-plus-ui` | **`@es-plus/vue3`**（Vue 3 + Element Plus） |
| — | **`@es-plus/vue2`**（Vue 2 + Element UI，新增） |
| — | **`@es-plus/core`**（框架无关核心，新增） |

> **TL;DR — 你的代码继续运行。** `es-plus-ui@1.4.0` 已变为 stub，内部 re-export `@es-plus/vue3@1.4.0`。现有项目无需立刻调整即可用，运行时会打印一次性 deprecation 警告。建议在下一次例行升级时一并迁移。

### 1. 更新 `package.json`

```diff
{
  "dependencies": {
-   "es-plus-ui": "^1.3.5"
+   "@es-plus/vue3": "^1.4.0"
  }
}
```

### 2. 更新 import

```diff
- import EsPlus from 'es-plus-ui'
- import 'es-plus-ui/dist/style.css'
+ import EsPlus from '@es-plus/vue3'
+ import '@es-plus/vue3/dist/style.css'
```

### 3. 更新 auto-import resolver（如果使用）

```diff
// vite.config.ts
- import { EsPlusResolver } from 'es-plus-ui/resolver'
+ import { EsPlusResolver } from '@es-plus/vue3/resolver'
```

### 4.（可选）更新类型 import

```diff
- import type { TableColumn, FormItemOption } from 'es-plus-ui'
+ import type { TableColumn, FormItemOption } from '@es-plus/vue3'
```

**公共 API 100% 不变。** 如果不愿立刻迁移，可设置 `ES_PLUS_SILENCE_DEPRECATION=1` 暂时抑制 stub 警告。

### Deprecation 时间线

| 版本范围 | 状态 |
|---|---|
| `es-plus-ui@<1.4.0` | 已 `npm deprecate`，仍可安装但 install 时会提示 |
| `es-plus-ui@1.4.0+` | Stub 包，re-export `@es-plus/vue3`，仅维护向后兼容、不再增加新功能 |
| `@es-plus/vue3@1.4.0+` | **活跃开发分支**。新功能 / bug fix / 版本发布在此 |

### 同时使用 Vue 2 渲染层

如果你的项目同时维护 Vue 2 与 Vue 3 代码库，可让两端共享同一份配置：

```bash
# Vue 2 项目
npm install @es-plus/vue2 element-ui
```

详见 [Vue 2 指南](/guide/vue2)。

```ts
// shared/columns.ts —— 在两个项目中复用
import type { TableColumn } from '@es-plus/core/types'

export const userColumns: TableColumn[] = [
  { prop: 'name', label: '姓名', width: 120 },
  { prop: 'email', label: '邮箱' },
]
```

---

## 真实迁移案例：Vue 2 + Element UI 老 ERP 商品页 → es-plus 配置

案例资产是仓库里的 [`legacy-erp-api`](/ai-gallery/legacy-erp-api)（「异构后端接管」，`origin: config`，**不是** AI 生成案例）：后端是老 ERP 的接口契约，前端原本是手写列表页。两个典型不兼容点 —— 列表信封是 `{ list, totalCount }`（本库默认是 `{ rows, records }`），供应商下拉来自另一个接口 —— 迁移后都变成配置声明。

### 证据边界：哪些是真实文件，哪些不是

- **真实可复核**：旧后端契约（`docs/cases/generated/legacy-erp-api.mock.js`）、冻结配置（`docs/cases/generated/legacy-erp-api.config.json`）、生成产物（`docs/cases/generated/legacy-erp-api.json`）、元数据（`docs/cases/generated/legacy-erp-api.meta.json`）、案例清单（`docs/cases/ai-cases.json`：origin / targets / sites / replay / e2e）、可运行页面、e2e、三站副本。
- **不是原始旧页**：仓库里没有保留一份旧 ERP 商品页的 Vue 2 源文件。下面「Before」不贴编造的旧代码，而是引用两份真实文件还原旧写法：完整手写对照 `docs/examples/native/filter-table.vue`（Vue 3 + Element Plus，123 行 / 7 事件 / 6 函数 / 2 个 `v-if`，度量见 `docs/cases/cases-metrics.json`）与 Vue 2 + Element UI 的 `slot-scope` 写法 `es-eui/src/examples/dialog/Drawer.vue`（15–33 行）。**旧契约与旧形态是真的，迁移后的配置 / 产物 / 运行证据也是真的；旧 ERP 页面的原始源码不在仓库里。**

### Before：旧写法与痛点

旧后端契约（`docs/cases/generated/legacy-erp-api.mock.js:5-6,47,64`）：

```js
// 列表接口：老 ERP 的 { list, totalCount }（默认契约是 { rows, records }）
return { list: rows.slice(start, start + pageSize), totalCount: rows.length }
// 供应商选项：另一个接口，前端自己再取一次并做 id → name 映射
if (url.includes('/api/suppliers')) { /* ... */ }
```

手写页面的三个重复面（真实文件）：

- 状态列要自己写 `v-if` 分支、操作列要自己绑点击、分页要自己维护 current/size：`docs/examples/native/filter-table.vue:24-52`；
- 取数要手写过滤 + 分页 + 装填：`docs/examples/native/filter-table.vue:87-97`；
- Vue 2 侧的对应写法是 `slot-scope` + `statusMap` 手写映射：`es-eui/src/examples/dialog/Drawer.vue:15-33`（`<template slot-scope="{ row }">`、`@click="openEdit(row)"`）。

痛点很具体：**后端信封 / 远程选项 / 校验 / 权限 / 动作各自散落在页面代码里**，换一个后端契约就要改模板与 `fetch`；同一页面 Vue 3 / Vue 2 两端还要各写一遍。

### After：一份配置 → 生成产物 → 可运行页

冻结配置 `docs/cases/generated/legacy-erp-api.config.json`（节选，行号为文件内位置）：

```json
"fields": [
  { "prop": "sku", "label": "商品编码", "formtype": "Input", "inQuery": true, "inTable": true, "inForm": true, "required": true, "querySpan": 6 },
  { "prop": "supplierId", "label": "供应商", "formtype": "Select",
    "apiParams": { "url": "/api/suppliers", "method": "GET", "labelField": "name", "valueField": "id" } }
],
"actions": ["add", "edit"],
"tableOptions": {
  "rowkey": "id",
  "configTableOut": { "tableData": "list", "total": "totalCount" }
},
"pagination": { "pageSize": 10 }
```

- **生成**：`docs/cases/generated/legacy-erp-api.meta.json` 记录 `origin: config`、`generator: 手写冻结配置 → generateFromConfig（0 次模型调用）`、`generatedAt: 2026-10-26`，命令为 `node scripts/gen-ai-case-artifact.mjs docs/cases/generated/legacy-erp-api.config.json docs/cases/generated/legacy-erp-api.json`。
- **产物**：`docs/cases/generated/legacy-erp-api.json` 是 `CrudPageSchema`（`configTableOut` 在 69 行、`required` 规则在 90 / 108 行等、`actions` 在 224 行、`__esPlusSource` 出处块在 231 行起）。
- **运行**：主站 [AI 与配置案例画廊 · legacy-erp-api](/ai-gallery/legacy-erp-api)（`origin: config`，claim = execute）。
- **Vue 2 端复用**：`es-eui/src/cases/generated/legacy-erp-api.json` 与 `docs/cases`、主站、es-pc 四份**逐字节一致**（`check:ai-cases` 的站点副本断言）；`es-eui/src/cases/generated/registry.js` 注册同一案例，`es-eui/src/components/ai-case-host.vue:62` 用 `EsCrudPage`（`@es-plus/vue2`）渲染。注意其子站 claim 是 **compile**（没有子站 e2e），不是三端可交互。

### 关键差异

| 维度 | 迁移前（手写 / 旧契约） | 迁移后（es-plus 配置 / 产物） | 证据与边界 |
|---|---|---|---|
| 字段与列 | `<el-form-item>` / `<el-table-column>` 逐个写 | `fields[]` 一处声明，`inQuery` / `inTable` / `inForm` 派生查询项、列与弹窗字段 | `legacy-erp-api.config.json:5-19`；`legacy-erp-api.json` 的 `formItems` / `columns` |
| 后端信封 | `fetch` 后手写 `res.list` / `res.totalCount` | `tableOptions.configTableOut: { tableData: 'list', total: 'totalCount' }` | 配置 68 行、产物 69 行；e2e 断言总条数 23 |
| 远程下拉 | 页面里另取一次 + `id → name` | 字段级 `apiParams`（`url` / `labelField` / `valueField`），选项请求走全局 `httpRequest` | 配置 15 行；e2e 断言 4 个供应商选项 |
| 事件与按钮 | 查询 / 重置 / 翻页 / 编辑 / 删除逐个 `@click` | 查询 / 重置 / 翻页由 `triggerEvent` 与表格生命周期接管；`actions` 声明 add / edit，弹窗用 `dialogs` | e2e 点「新增」打开弹窗；**本案例未声明自定义按钮 key** |
| 校验 | 模板里手写 `:rules`，提交前手动 `validate()` | `required: true` 生成 `formItemOptions.rules`（「请输入商品编码」/「请输入商品名称」） | 配置 5–6 / 30–31 行；产物 90 / 108 行；**本案例 e2e 未断言校验失败路径** |
| 权限 | 手写 `v-if` / 指令 | `permissions` / `visibleWhen` 声明 | **本案例不使用权限**；见 [旗舰案例](/flagship-approval) 与 [权限与国际化](/guide/permission-i18n) |
| i18n | 模板里写死或手写 `$t` | `label` 可给 i18n key，`i18n` 开关 | 本案例 `i18n: false`，**不演示 i18n**；见 [权限与国际化](/guide/permission-i18n) |
| 动作 | `handleAdd` / `handleEdit` 等函数 | `actions: ["add", "edit"]` + `dialogs.add/edit`（无 delete） | 配置 21 / 26 行；产物 224 行 |
| 三端 | Vue 2 旧页与 Vue 3 页面各写一遍 | 同一 schema 三端加载；wrapper / 事件 / 组件按端适配 | 四份副本逐字节一致；es-eui 用 `@es-plus/vue2`；子站 claim=compile |

### 可运行 / 可验证证据

- **可运行**：主站 `/ai-gallery/legacy-erp-api`；数据是本地 mock（不是真实后端联调，`crud-backend` 在能力地图里是 **partial**）。
- **e2e**：`__tests__/e2e-runtime/tests/ai-gallery.spec.ts` 的「异构后端：信封映射出总条数，远端下拉拿到宿主 mock 的供应商」用例 —— 断言每页 10 行、总条数 23、首行含「华东供应链」、点「新增」弹出「新增商品」、供应商下拉 4 项且含「远航包装」。本次收尾实跑（2026-12-18）：`npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=ai-gallery-docs -g "异构后端"` → **1 passed（30.9s）**。
- **守卫**：`npm run check:ai-cases`（重放等式：产物 == `generateFromConfig(冻结配置)`；站点副本逐字节一致；claim 不得超过能力矩阵；e2e 已登记）；`npm run check:ai-cases -- --strict-coverage` 另查覆盖门。
- **复跑**：

```bash
node scripts/gen-ai-case-artifact.mjs docs/cases/generated/legacy-erp-api.config.json docs/cases/generated/legacy-erp-api.json
npm run check:ai-cases
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=ai-gallery-docs -g "异构后端"
```

（若本地没装 Chromium，e2e 需先 `npx playwright install chromium`。本案例的产物与站点副本也由 `check:ai-cases` 守护；文档改动本身不改变这些产物。）

### 分步迁移与回退

1. **冻结旧契约**：把旧列表响应、选项接口、字段 / 必填 / 动作列成清单（本案例的 mock 就是可执行版本）。先别改旧页。
2. **配读路径**：`fields[]` 标 `inQuery` / `inTable`；`tableOptions` 写 `apiUrl` / `rowkey` / `configTableOut` / `pagination`。
3. **配写路径**：`actions` + `dialogs.add/edit` + 必填；需要权限 / i18n / 自定义按钮时再加对应键，并另配测试。
4. **生成并落盘**：`generateFromConfig`（本案例命令见上；真实项目走 MCP / CLI 同一路径），保留 `__esPlusSource` 出处以支持 `read_page` 回读。
5. **宿主接管请求**：真实项目把 mock 换成 `httpRequest`，`configTableOut` 按后端契约读；鉴权、重试、错误三通道与事务是宿主责任。
6. **灰度与回退**：新旧页并存，按路由 / 菜单灰度；旧页保留即可回退。新页验收（含 e2e）通过后再删旧页与手写请求。

**回退边界**：配置与产物独立于旧页，回退只需切回旧路由；冻结配置可重新生成产物做 diff。**不要**把「配置复用」说成「0 成本迁移」：本案例只覆盖一个 6 字段 + 2 弹窗的列表页，壳 / 路由 / 状态 / 构建 / 设计系统，以及权限 / i18n / 自定义动作都没有替你做。

## Vue 2 端边界：生成产物、C 映射与升级路径

存量项目还在 Vue 2 + Element UI 上时，先分清三件事：**整页 CRUD 的配置 / schema 可以复用**；**`@es-plus/vue2` 运行时 + 手写 Options API 支持 Vue 2.6/2.7**；**生成器产物（整页 CRUD / 片段 / 组合）是 Vue 2.7 形状 + 片段默认 TS** —— Vue 2.7 原生（设 `typescript:false` 或 TS loader）；Vue 2.6 需构建期 `vue$`→`@es-plus/vue2/vue26` 映射 + `typescript:false`（C 方案，es-eui `/demos/composition` 已实测运行）；无映射时 as-is 不可运行。@4 Page 缺 `components` 与 target 继承已由 P0 修复。

### 1）整页 CRUD：同一份 schema 可以复用

- `@es-plus/vue2` 是 Vue 2 + Element UI 渲染器；同一份配置 / pageSchema 可在三端加载（能力地图 `docs/product/capability-map.json` 的 `three-renderers` 为 verified；es-eui 是真实的 Vue 2 站点）。
- 本页案例 `legacy-erp-api` 在 es-eui 侧复用同一份产物（四份副本逐字节一致，`check:ai-cases` 断言）；其 claim 停在 **compile**（子站 claim 守则），因为 es-eui 没有该案例的 e2e。
- 仍需自己迁移：壳、路由、状态、构建链，以及 Element UI 的版本 / 按需注册。硬差异也在：`virtual`（虚拟滚动）仅 Vue 3、`editConfig` 仅 vxe 引擎等 —— 完整清单见 [能力地图](/capabilities) 与 [与其它方案对比](/guide/comparison)。

### 2）生成产物：Vue 2.6 as-is 不可运行；C 映射已实测

`docs/demos/composition/compat.json` 是实测记录（不是推测）：

- es-eui 是 **Vue 2.6.14 + `@vue/composition-api` 1.7.2**；`vue` 包不导出 `defineComponent` / `ref` / `reactive`（`vueExports` 均为 `undefined`），composition-api 的 `ref` 没有 `__v_isRef`（`hasVIsRef: false`，`isRef()=true`）；
- 手写 `useComposition` 在 Vue 2.6 上默认不解包 composition-api ref（`compApiRef.refreshCalls = 0`）；传 `isRef` 后 `1`，plain handle 也 `1`；
- 同 plan 生成的 vue2 片段从 `'vue'` 导入 `defineComponent` / `ref`（**Vue 2.7 形状**）且默认 `<script lang="ts">` → 生成页 as-is 阻塞为 `typescript-default` / `vue-imports`，`verdict: "not-runnable-as-is"`。
- P0 已修：@4 `Page.vue` 注册 `components`（`Filters / Orders / Edit / HostChart`）、`generate_composition` 页面 target 向下继承、`useComposition.isRef`、Vue2 产物 warning（2.7 形状 + TS + 2.6 映射提示）。
- **C 映射实测**：es-eui 保持 Vue 2.6，构建期 `vue$`→`@es-plus/vue2/vue26`（默认导出真 Vue + 命名导出取自 `@vue/composition-api`）、生成时 `typescript:false`；`/demos/composition` 真实运行（6 行/查询/编辑 guard/保存/PUT/图表 refresh/emit/代码 tabs/离开恢复请求；e2e `subsites.spec.ts` 5 passed），`compat.esEui.withMapping` 为 `verified`。
- **Vue 2.7 原生**：生成页在 Vue 2.7.16 夹具上真挂载并交互（`vue2-order-ops.spec.ts` 6 passed；vue2 project 46 passed），同样需 `typescript:false` 或 TS loader（不需要 shim）。
- 能力地图 `composition-three-end` 保持 **partial**：2.6/2.7 均需 TS 设置、2.6 还需映射；不是 as-is 开箱即用。生成页是 Options API 内联 + composition-api 片段（无 `useComposition` / debug）。

### 3）路径选择

- **C（已落地，推荐）**：保留 Vue 2.6，构建期 `vue$`→`@es-plus/vue2/vue26` + `typescript:false`；手写 `useComposition` 传 `isRef`（`@vue/composition-api` 的 `isRef`）或 plain handle。详见 `docs/internal/history/ES-PLUS-VUE2-COMPOSITION-REVIEW.md` 与 `packages/vue2/README.md`「Vue 2.6 宿主映射（C）」。
- **A（未做）**：es-eui 升级 Vue 2.7（4.5–9 人日；不解决 2.6；44 个 examples 与 TS 管线需回归）。
- **B（不推荐）**：生成器双形状（3.5–7 人日 + 长期双份维护）。
- Vue 2 已 EOL（2023-12-31）；新项目不应从 Vue 2 起步。Vue 2 → Vue 3 的迁移成本在**壳 / 路由 / 组件库 / 构建**，业务配置与 schema 可复用 —— 不是「换一行 import」。见 [Vue 2 支持周期](/guide/vue2-eol) 与 [Vue 2 指南](/guide/vue2)。

---

## 从原生 Element Plus 迁移

如果你已经在使用 Element Plus，可以按页面渐进迁移。ES-Plus 构建在 Element Plus 之上，原生组件仍可与 ES-Plus 组件混用；它提供更高层的配置化抽象，不替代 Element Plus。**「完全兼容其 API」不是承诺**：组件内部使用 Element Plus 原生组件，透传范围以各组件 API 页为准（见 [组件总览](/components)）。

> 想看带后端契约、可运行与 e2e 的完整迁移，先读上面的 [真实迁移案例](#真实迁移案例-vue-2-element-ui-老-erp-商品页-es-plus-配置)；本节只给表单 / 表格 / 弹窗的逐块对照。

## 迁移策略

ES-Plus 不替代 Element Plus，而是增强它。你可以：

1. **渐进迁移** — 新页面用 ES-Plus，旧页面保持不变
2. **混合使用** — 同一页面中 ES-Plus 组件与 Element Plus 原生组件并存
3. **全量迁移** — 用 ES-Plus 重写现有 CRUD 页面
4. **跨端复用** — 同一份 schema 用 `@es-plus/vue2` / `@es-plus/adapter-antdv` 在另两端渲染；壳 / 路由 / 组件库仍需各自处理（见 [Vue 2 端的两条边界](#vue-2-端的两条边界-组合页与升级路径)）

## 表单迁移

### Element Plus 原生写法

```vue
<template>
  <el-form :model="form" :rules="rules" ref="formRef" label-width="80px">
    <el-row :gutter="20">
      <el-col :span="6">
        <el-form-item label="姓名" prop="name">
          <el-input v-model="form.name" placeholder="请输入" clearable />
        </el-form-item>
      </el-col>
      <el-col :span="6">
        <el-form-item label="状态" prop="status">
          <el-select v-model="form.status" clearable placeholder="请选择">
            <el-option v-for="item in statusOptions" :key="item.value"
              :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
      </el-col>
      <el-col :span="6">
        <el-form-item label="日期" prop="date">
          <el-date-picker v-model="form.date" type="daterange"
            value-format="YYYY-MM-DD" start-placeholder="开始" end-placeholder="结束" />
        </el-form-item>
      </el-col>
      <el-col :span="6">
        <el-form-item label-width="0">
          <el-button type="primary" @click="handleQuery">查询</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </el-col>
    </el-row>
  </el-form>
</template>

<script setup>
import { ref, reactive } from 'vue'
const formRef = ref()
const form = reactive({ name: '', status: '', date: [] })
const rules = { name: [{ required: true, message: '请输入姓名' }] }
const statusOptions = [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }]
const handleQuery = () => { /* 手动触发查询 */ }
const handleReset = () => { formRef.value.resetFields() }
</script>
```

### ES-Plus 写法

```vue
<template>
  <es-form
    :model="form"
    :form-item-list="formItems"
    :config-btn="btns"
  />
</template>

<script setup>
import { reactive } from 'vue'
const form = reactive({ name: '', status: '', date: [] })
const formItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 6, attrs: { placeholder: '请输入', clearable: true } },
  { prop: 'status', label: '状态', formtype: 'Select', span: 6,
    dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }],
    attrs: { clearable: true } },
  { prop: 'date', label: '日期', formtype: 'datePicker', span: 6,
    attrs: { type: 'daterange', valueFormat: 'YYYY-MM-DD', startPlaceholder: '开始', endPlaceholder: '结束' } }
]
const btns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true }
]
</script>
```

**关键差异：**

| Element Plus | ES-Plus | 说明 |
|---|---|---|
| `el-form-item` + `el-input` 每个字段 5-8 行 | `formItemList` 一行配置 | 配置替代模板 |
| 手动 `v-model` 绑定 | 自动绑定到 `model` | 减少重复代码 |
| 手动 `@click` 查询/重置 | `triggerEvent: true` 自动触发 | 零事件代码 |
| 手动 `resetFields()` | 自动重置 | 无需手动调用 |

## 表格迁移

### Element Plus 原生写法

```vue
<template>
  <el-table :data="tableData" border>
    <el-table-column prop="name" label="姓名" width="120" />
    <el-table-column prop="status" label="状态" width="100">
      <template #default="{ row }">
        <el-tag :type="row.status === 1 ? 'success' : 'info'">
          {{ row.status === 1 ? '启用' : '禁用' }}
        </el-tag>
      </template>
    </el-table-column>
    <el-table-column prop="operate" label="操作" width="160">
      <template #default="{ row }">
        <el-button type="primary" text @click="handleEdit(row)">编辑</el-button>
        <el-button type="danger" text @click="handleDelete(row)">删除</el-button>
      </template>
    </el-table-column>
  </el-table>
  <el-pagination
    background
    layout="total, sizes, prev, pager, next"
    :total="total"
    :page-size="pageSize"
    :current-page="currentPage"
    @size-change="handleSizeChange"
    @current-change="handlePageChange"
  />
</template>
```

### ES-Plus 写法

```vue
<template>
  <es-table
    :columns="columns"
    :options="options"
    v-model:data-source="tableData"
    v-model:pagination="pagination"
  />
</template>

<script setup>
const columns = [
  { prop: 'name', label: '姓名', width: 120 },
  { prop: 'status', label: '状态', width: 100,
    render: (_, { row }) => h(ElTag, { type: row.status === 1 ? 'success' : 'info' }, () => row.status === 1 ? '启用' : '禁用') },
  { prop: 'operate', label: '操作', width: 160,
    btns: [
      { name: '编辑', type: 'primary', clickEvent: (row) => handleEdit(row) },
      { name: '删除', type: 'danger', clickEvent: (row) => handleDelete(row) }
    ] }
]
const options = { border: true, httpRequest: mockRequest, apiParams: { url: '/api/list' }, rowkey: 'id' }
</script>
```

## 弹窗迁移

### Element Plus 原生写法

```vue
<template>
  <el-dialog v-model="visible" title="编辑" width="600px">
    <el-form :model="form" ref="formRef">
      <!-- 表单内容 -->
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" @click="handleSubmit">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
const visible = ref(false)
const formRef = ref()
const open = () => { visible.value = true }
const handleSubmit = async () => {
  await formRef.value.validate()
  // 提交逻辑
  visible.value = false
}
</script>
```

### ES-Plus 写法

```tsx
const dialog = useDialog()

function openEditDialog(row) {
  const formData = reactive({ ...row })
  dialog({
    title: '编辑',
    width: '600px',
    render: (h, { registerRef }) => (
      <es-form
        ref={(el) => { if (el) registerRef('formRef', el) }}
        model={formData}
        formItemList={[{ prop: 'name', label: '名称', formtype: 'Input', span: 24 }]}
      />
    ),
    configBtn: [
      { name: '取消', click: (_, { close }) => close() },
      { name: '确定', type: 'primary', click: (_, { close, getRefs }) => {
        getRefs('formRef')?.validate().then(() => { /* 提交 */ close() })
      }}
    ]
  })
}
```

**关键差异：**

| Element Plus | ES-Plus | 说明 |
|---|---|---|
| 模板声明 `<el-dialog>` | 函数调用 `dialog()` | 命令式，无需模板 |
| 手动管理 `visible` 状态 | 自动管理 | 减少状态管理 |
| `ref` 引用表单 | `registerRef` + `getRefs` | 更安全的引用传递 |

## 兼容性

- ES-Plus 组件内部使用 Element Plus 原生组件；Element Plus 属性通过 `attrs` 透传（个别被组件自身逻辑接管的键以各组件 API 页为准，见 [组件总览](/components)）
- 表单 / 表格实例可通过 `getFormRef()`、`refs` 获取，用于调用暴露的方法
- 全量注册（`app.use(ElementPlus, { size: 'small' })`）时，全局尺寸等配置会生效；按需注册下没有 `app.use`，尺寸改由根组件的 `<ElConfigProvider size="small">` 提供（文档内嵌示例子应用是另一个 app，需自行再包一层）
- Vue 2 / Ant Design Vue 端的能力差异见 [Vue 2 指南](/guide/vue2) 与 [能力地图](/capabilities)
