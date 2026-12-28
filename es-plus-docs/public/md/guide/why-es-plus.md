---
title: '为什么是 ES-Plus'
route: '/guide/why-es-plus'
canonical: 'https://main.esplus-ai.com/guide/why-es-plus/'
source: 'es-plus-docs/src/docs/why-es-plus.md'
type: 'guide'
---
# 为什么是 ES-Plus —— 中后台 CRUD、自由组合与可验证 AI 交付的配置层

> 一句话总结：**ES-Plus 把「查询—表格—弹窗—动作」这条中后台最高频的链路抽象成一份 JSON Schema：把同一页面里 115 行模板与事件胶水代码压到 27 行配置（−76.5%）；用自由组合（`composition@4` + `useComposition`）承载多区块页面；让 AI 只写配置/意图，由确定性生成器产出可运行、可审、可改、可验证的页面。同一份配置 / 同一 `pageSchema` 可在 Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI 三端运行——wrapper、事件与可用能力按端适配，视觉随组件库。**
>
> **发布态（2026-12-28）**：**master 未发布**。本文档对应 `master` 分支；2.2.0 发布准备中：`@es-plus/shared` / `@es-plus/mcp-server` / `@es-plus/cli` 2.2.0、`@es-plus/core` 1.7.0、`@es-plus/vue3` 1.11.0、`@es-plus/vue2` 1.8.0、`@es-plus/adapter-antdv` 1.8.0；`create-es-plus` 0.2.0 不变，上述版本尚未随 npm 发布。npm latest 仍为 2.1.1 批次（`@es-plus/adapter-antdv` 1.7.0 / `@es-plus/vue2` 1.7.1 / `@es-plus/vue3` 1.10.1，其余包保持 2.1.0 系列）。本次准备新增 CLI `es-plus verify` 编译证据包（`es-plus.evidence@1`）、`es-plus.spec@1` / `es-plus.design@1` 第一公里契约、capability ledger 站点化、公共类型与三端 SSR/loading parity；工具面仍 23 工具（17 前门）。安装与核对请看 [§7.7 发布态](#7-7-发布态-2026-12-21-已发布)（当前仍为 2.1.1 已发布读数）与 [安装页](/guide/installation)。

---

## 目录

1. [中后台开发的真实代价](#1-中后台开发的真实代价)
2. [复杂交互的隐形税](#2-复杂交互的隐形税)
3. [AI Coding 时代的新痛点](#3-ai-coding-时代的新痛点)
4. [解题思路：两条主线、共享底座与可验证交付](#4-解题思路-两条主线-共享底座与可验证交付)
5. [核心能力：整页 CRUD 与自由组合](#5-核心能力-整页-crud-与自由组合)
6. [与同类方案对比](#6-与同类方案对比)
7. [AI 可验证交付：工具面、契约、评测与发布态](#7-ai-可验证交付-工具面-契约-评测与发布态)
8. [ROI 假设推演（非实测）](#8-roi-假设推演-非实测)
9. [什么场景选、什么场景别选](#9-什么场景选-什么场景别选)
10. [3 步上手](#10-3-步上手)

---

## 1. 中后台开发的真实代价

去任意一家做 SaaS / 内部系统 / 数据中台的公司抓一个前端，问「你最近写的页面长什么样」，多数会得到同一种形态：

- **左上**：一排查询表单（姓名、状态、时间区间、所属部门……）
- **中间**：一张分页表格，固定操作列（编辑、删除、详情）
- **右下 / 弹层**：一个编辑弹窗，里面又是一张表单 + 取消/确定
- **右上**：导出 / 批量操作 / 新增

这就是中后台的 **CRUD 四段式**：查询 → 列表 → 弹窗 → 提交。绝大多数页面都是这个形态。痛苦在于它**重复但不机械**——每个页面字段不同、接口不同、状态机不同、校验不同、按钮权限不同，**复制粘贴每次都要改几十处**。

### 1.1 一个真实页面的代码膨胀

以一个 **4 字段查询 + 4 列表格（含操作列）+ 分页** 的「用户管理」页面为例（几乎所有中后台都有）：

| 模块 | 原生 Element Plus 写法 | 实测行数 |
|------|----------------------|------|
| 模板区 | `<el-form>` + 4 个 `<el-form-item>` + 控件 + 查询/重置按钮；`<el-table>` + 4 个 `<el-table-column>`（含状态 Tag 的 scope slot）+ 操作列 + `<el-pagination>` | **61 行** |
| 事件处理与取数 | `fetchDeptOptions` / `fetchData` / `handleQuery` / `handleReset` / `handlePageChange` / `handleSizeChange` / `handleEdit` / `handleDelete` | **54 行** |
| 其余（imports / state / 常量） | — | **36 行** |
| **合计** | | **151 行** |

**ES-Plus 侧写同样的页面是 90 行**（模板 18 + 事件 9 + 其余 63）：查询 / 重置 / 翻页 / 取数**一行事件代码都不用写**，`triggerEvent: true` 全自动接管。

更关键的是：那 **115 行模板与事件胶水代码**（61 + 54）正是每个 CRUD 页面里长得一模一样、只换字段名的部分——换成配置后只剩 **27 行**（−76.5%）。按这个口径，一个有 20 个 CRUD 页面的项目，光这一项就有 **1760 行**可以蒸发的代码。

> 以上行数由 `npm run one-config:gen` 从 `docs/brand/one-config/{native,esplus}.vue` **实测**得出，由 `npm run check:site-claims` 守住；两个样例是同一页面、同一功能范围，无省略号、无 stub。
> 口径：模板区行数 + `handle*`/`fetch*` 事件与取数函数行数。整页口径（含空行）为 151 → 90（−40.4%）。两个口径要一起看：只报 −76.5% 是不诚实的。

### 1.2 这些「死代码」的隐性成本

下面是**粗算（假设）**，不是实测工时：假设一行改动 1 分钟、Review 一行 0.5 分钟、每页测 30 分钟：

- **写**：1760 行 × 1 分钟/行 ≈ 29 小时
- **审**：1760 行 × 0.5 分钟/行 ≈ 15 小时
- **测**：20 个页面 × 30 分钟 ≈ 10 小时

数不清的（**真正杀人的部分**）是横向改动：

- 产品说「分页器加个 50/100 选项」→ 改 20 个页面
- 后端把 `data` 字段改成 `records` → 改 20 个页面
- UED 说所有查询按钮要加 loading → 改 20 个页面
- 合规要求所有删除二次确认 → 改 20 个页面
- i18n 一期上线 → 改 20 个页面
- 权限粒度从页面级细化到按钮级 → **改不动了，全部重写**

每一次这样的「横向需求」都让团队加班。**这才是中后台的真实成本**——不是写新代码慢，是改旧代码贵。

### 1.3 模板代码 vs 配置：从「写代码」到「写规则」

```vue
<!-- 传统：每加一个字段都要 5-8 行模板 -->
<el-form-item label="姓名" prop="name">
  <el-input v-model="form.name" placeholder="请输入姓名" clearable />
</el-form-item>
<el-form-item label="状态" prop="status">
  <el-select v-model="form.status" placeholder="请选择" clearable>
    <el-option label="启用" :value="1" />
    <el-option label="禁用" :value="0" />
  </el-select>
</el-form-item>
```

```typescript
// ES-Plus：每个字段一行，类型完备
const formItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 6, attrs: { clearable: true } },
  { prop: 'status', label: '状态', formtype: 'Select', span: 6,
    dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] },
]
```

差距不在「少几行」，而在**这份配置是数据**——可以被序列化、版本化、由后端下发、由 AI 生成、由 CI 校验。模板是结构化的字符串，配置是结构化的对象。**结构化对象可以被工具处理；字符串只能被人处理。** 这是后续所有能力的地基。

---

## 2. 复杂交互的隐形税

CRUD 页面的真正复杂度从来不在「渲染表单 + 表格」，而在它们之间的**联动**和**横切关切**（cross-cutting concerns）。这些问题大多数组件库视而不见，团队只能自己造轮子。

### 2.1 表单—表格联动：手敲 vs 自动

| 行为 | 传统做法 | ES-Plus |
|------|---------|---------|
| 点「查询」按钮 | 写 `handleQuery` → 取 form 值 → 拼参数 → 调 API → setLoading → setData → setTotal | `triggerEvent: true` |
| 点「重置」按钮 | 写 `handleReset` → `formRef.resetFields()` → 再调一次 query | `triggerEvent: true` + `key: 'rest'` |
| 切页 / 改 pageSize | 写 `handleCurrentChange` / `handleSizeChange` → 取当前 form 值（**坑：要拿最新值**）→ 调 API | **零代码**，分页自动带表单值请求 |
| 翻页保留勾选 | 维护 `selectedMap`，每次切页对比 rowKey 合并，再写回 `<el-table>` 的 selection | `cachePageSelection: true` |

ES-Plus 通过 `provide / inject` 让 **EsForm 放进 EsTable 的默认插槽就能自动发现父级表格**（见 [es-form.vue](https://github.com/liujiaao/es-plus/blob/master/packages/vue3/src/components/es-form/src/es-form.vue) 中的 `TABLE_CONTEXT_INJECT_KEY`），按钮的 `triggerEvent: true` 直接调用表格的 `httpRequest`。**在这组样例里，整个数据回路 0 行胶水代码。**

### 2.2 跨页选择：被严重低估的需求

「批量审核 50 条工单，分布在 3 页里」——这个需求 100% 会出现在审批/工单/对账类后台。原生 `<el-table>` 的 selection 切页就丢，社区方案普遍是手动维护 `Map<rowKey, row>`。

ES-Plus 的 `cachePageSelection` 把这个需求做成一行配置：

```typescript
options: {
  rowkey: 'id',
  cachePageSelection: true,  // 跨页保留勾选，底部 toolbar 显示已选数
}
```

实现细节在 [table-selection.ts](https://github.com/liujiaao/es-plus/blob/master/packages/core/src/table-selection.ts)——同一份选择状态算法（`applySelectionChange` / `restoreSelectionForPage`）被 Vue 3、Vue 2 与 Ant Design Vue 三个表格组件共用。**勾选行为是同一套实现与同一套契约，不靠各端各写一遍。**

### 2.3 表格自适应高度：靠 `100vh - 360px` 是技术债

中后台表格要「撑满剩余空间」是高频需求。社区有几种做法：

| 做法 | 问题 |
|------|------|
| `height: calc(100vh - 360px)` | 头/工具栏高度变了就崩，响应式断点切换跟不上 |
| 在 `mounted` 里手动算 `offsetHeight` | 路由切换 / 父容器尺寸变化失效 |
| `<el-table :max-height>` | 是 max，不是 fill；窗口缩小数据多时溢出难看 |

ES-Plus 内置 `ResizeObserver`（`useTableResize`），监听父容器尺寸变化自动重算（见 [es-table/component.vue](https://github.com/liujiaao/es-plus/blob/master/packages/vue3/src/components/es-table/src/component.vue)）。**用户拉浏览器、折叠侧栏、切换路由，表格都跟着变。**

### 2.4 任意后端：`configTableOut` 是接口适配层

中后台前端最常见的协议争论：

- 后端 A：`{ code: 0, data: { list: [...], total: 100 } }`
- 后端 B：`{ result: { items: [...], count: 100, pageNum: 1, pageSize: 10 } }`
- 后端 C：`{ records: [...], pagingInfo: { totalCount: 100 } }`

社区方案要么强迫前端写 axios 拦截器统一字段，要么强迫后端改协议。**ES-Plus 把「字段映射」作为表格配置的一等公民**：

```typescript
options: {
  configTableOut: {
    total: 'count',           // 后端的 count 当 total 用
    tableData: 'items',       // 后端的 items 当 data 用
    pageSize: 'pageSize',
    current: 'pageIndex',
  }
}
```

组件运行时先按顶层键取值，取不到时回落到按键名深度查找（`mapConfigTableOut`）；生成器的 schema 说明偏保守，只承诺平铺键。**写配置时建议用平铺键**，不要把隐式回退当契约。实战意义：**对接遗留系统不需要中间层**；每个表格 4 行映射即可接不同信封。

### 2.5 权限：声明式 vs 命令式

绝大多数中后台的按钮权限是这么写的：

```vue
<el-button v-if="hasPermission('user:delete')" @click="del(row)">删除</el-button>
```

`v-if` 散落在所有模板里。一旦权限点改名（`user:delete` → `iam.user.delete`），全工程搜索替换，**漏一个就是事故**。

ES-Plus 把权限收口到**全局配置 + 按钮属性**：

```typescript
// main.ts —— 注册一次
app.use(ESPlus, { permission: (v) => userPermissions.includes(v) })

// 任意按钮 —— 声明权限值，组件自动判定
{ name: '删除', type: 'danger', permissionValue: 'user:delete', click: del }
```

权限策略改了？改 `permission` 函数一个地方。权限点改名？改按钮配置的 `permissionValue`——而且因为配置是数据，可以用脚本批量替换、CI 校验全工程权限点合法性。

> **边界**：权限是 UI fail-closed（未配置 `permission` 时按钮/行/列按隐藏处理），它约束的是界面，**不是后端安全边界**；后端鉴权、数据权限与跨请求事务仍由宿主负责。

### 2.6 i18n：`labelKey` + 函数注入

ES-Plus 不绑定任何 i18n 库。安装时传一个 `t` 函数，配置里加 `labelKey`：

```typescript
app.use(ESPlus, { t: (key) => i18n.global.t(key) })

const formItems = [
  { prop: 'name', label: '姓名', labelKey: 'form.user.name', formtype: 'Input' }
]
// 有 labelKey + t → 用翻译值；否则回退到 label
```

兼容 `vue-i18n` / `@intlify/core` / 任意自研方案。**i18n 一期上线不需要全工程改 `label` 为 `$t(...)`**，加 `labelKey` 即可，零破坏改造。

---

## 3. AI Coding 时代的新痛点

2024-2026 年，Claude Code / Cursor / Continue / Cline 这些 AI 编程工具改变了很多团队的写法。但凡用过的工程师都体验过：**让 AI 写一个 CRUD 页面**比让它写一个算法**难得多**。

为什么？算法是封闭的、可验证的——AI 写完跑测试就知道对错。组件库是开放的、有大量隐式约定的——AI 写完看起来没问题，**运行起来全是坑**。

### 3.1 AI 写业务页的 4 个标准翻车场景

#### 场景 1：API 版本错乱

```vue
<!-- AI 学过 Element 1.x、2.x、3.x、Plus 早期、Plus 当前、Element UI（Vue 2），混在一起 -->
<el-table :data="data" border>
  <el-table-column type="selection" :selectable="row => row.status === 1" />  <!-- ❌ 这是 v3 -->
  <el-table-column prop="name" label="姓名" align="center" />
  <el-table-column slot-scope="scope">  <!-- ❌ 这是 Vue 2 语法 -->
    <el-button @click="$emit('on-click', scope.row)" />  <!-- ❌ 这是 Element 1.x 风格 -->
  </el-table-column>
</el-table>
```

代码看起来很正经，**就是不能跑**。

#### 场景 2：响应式陷阱

```typescript
// AI 写的「用户列表」
const tableData = ref([])
const total = ref(0)

async function loadData() {
  const res = await fetch('/api/users')
  tableData.value = res.data  // ❌ 接口返回的不是 array
  // 实际 res = { code: 0, data: { list: [...], total: 100 } }
}
```

AI 不知道你后端的协议长什么样，只能猜一个最常见的。**猜错很常见**。

#### 场景 3：联动逻辑硬编码

```typescript
// AI 不知道有 provide/inject 这种机制，把联动写成事件总线
function handleQuery() {
  emitter.emit('user-list:query', form.value)
}
// 在 EsTable 的 mounted 里再 emitter.on(...)
// —— 然后 hot reload 时事件挂两次、内存泄漏、找不到取消订阅的时机
```

AI 默认会用它见过最多的模式（事件总线、Pinia store、prop drill），**而不是组件库设计者推荐的模式**。

#### 场景 4：看起来对、编译挂

最阴险的一种。AI 写出的 SFC：

```vue
<script setup>
import { useDialog } from '@es-plus/vue3'
// ...
dialog({ render: (h) => <EsForm .../> })  // ❌ JSX 没启用
</script>
```

代码逻辑没问题，**就是 `<script setup>` 没标 `lang="jsx"`，vite 编译报错**。这种 bug AI 自己识别不出来——它的训练语料里全是写好的代码，没有「哪些组合会导致编译失败」的元知识。

### 3.2 根因：AI 不知道「你的组件库长什么样」

AI 工具拿到的上下文通常只有：

- 项目里现有的代码（如果有）
- npm 包名（顶多看到 `package.json` 的 deps）
- 你输入的自然语言描述

**它看不到组件库的 schema、不知道哪些 prop 合法、不知道哪些组合会编译失败、不知道你后端的协议、不知道你项目用 Vue 2 还是 Vue 3。**

常见应对方式有三种，**每一种都不够**：

1. **写超长 prompt 注入 API 文档**——token 烧不起，上下文窗口被吃光
2. **手写 `.cursorrules` / `CLAUDE.md`**——团队维护成本高，文档跟代码不同步
3. **完全靠 AI 猜**——翻车率不可控

### 3.3 答案：让 AI 通过协议拿到 schema，并把结果关进确定性闭环

这就是 **MCP（Model Context Protocol）** 要解决的事——AI 不用背你的组件库，**让组件库自己告诉 AI 它有什么**。

但「接了 MCP」只解决「看得到 schema」。真正难的是后半段：**模型写出来的东西可不可审、可不可改、改完怎么验、验完怎么回归**。ES-Plus 把这两半一起做成工程契约（见 [§4.4](#4-4-ai-原生-协议级标准化) 与 [§7](#7-ai-可验证交付-工具面-契约-评测与发布态)）。

---

## 4. 解题思路：两条主线、共享底座与可验证交付

### 4.1 两条主线

```
                 ┌─ 整页 CRUD 主线 ─────────────────────────────────────────────┐
意图 / 自然语言 ─►│ StructuredCrudConfig / surfaces 意图                         │
                 │   ─► generate_scene({ scene: 'crud', intent }) /             │
                 │      generate_crud_from_config                              │
                 │   ─► Page.vue + CrudPageSchema + CrudPageIR + artifact@3     │
                 │ 也可手写 EsCrudPage，或在 Playground 里直接调                 │
                 └──────────────────────────────────────────────────────────────┘
                 ┌─ 自由组合主线 ───────────────────────────────────────────────┐
                 │ 片段（form / table / dialog）+ component / slot              │
                 │   + layout（stack / grid / tabs）+ wires / guard             │
                 │   ─► generate_composition（composition@4）→ Page.vue         │
                 │ 或手写模板 + useComposition 运行时                           │
                 └──────────────────────────────────────────────────────────────┘
共享底座：同一套片段 / 组件 / 三端渲染 · artifact@3 · patch@1 · host-protocol@1 ·
          verify_artifact · handoff@1（仅整页 CRUD）· 23 个 MCP 工具 · eval / 守卫 / 单源文档
```

**这两条线共享底座，但不互相冒充**：整页 CRUD 的生成与运行时契约是 `CrudPageSchema` / `CrudPageIR`；自由组合是 `compositionPlan` / `useComposition`。共享的是渲染器、组件、产物信封、校验工具、评测与文档单源。选择方法见站内 `/two-routes` 的决策表。

### 4.2 配置驱动 = 把页面变成数据

ES-Plus 不是「另一个组件库」，它是**一层声明式 DSL**。这层 DSL 的产物是 `FormItemOption[]` / `TableColumn[]` / `DialogOptions` 等**可序列化的纯数据**。

| 把页面变成数据，意味着 | 你能做到 |
|---------------------|---------|
| 配置可以版本化 | git 直接 diff `users.config.ts` 就能看到字段变更 |
| 配置可以由后端下发 | 后端改字段不用前端发版（适合企业级场景） |
| 配置可以被 AI 生成 | MCP 工具输出的就是合法配置（[§7](#7-ai-可验证交付-工具面-契约-评测与发布态)） |
| 配置可以被 schema 校验 | CI 时跑 `validate_config` 直接拦下错误 |
| 配置可以跨框架复用 | 同一份 `columns` / `formItemList` 在三端渲染器中都有对应渲染；**UI 栈本身仍按端适配** |

### 4.3 三端：「同配置可运行、按端适配、视觉随组件库」

先说不成立的说法：**「三端只差一行 import」「三端渲染出一致界面」「字节级相同的三端代码」都不是事实**。

成立的是：

- **同一份配置 / 同一 `pageSchema`**，在 Vue 3 + Element Plus、Vue 3 + Ant Design Vue、Vue 2 + Element UI 三端可运行；
- **行为与结构契约一致**（同一套 schema、组件 API、校验、联动、权限/i18n 语义，由契约类型与守卫约束）；
- **wrapper、事件与组件按端适配**，三端实测代码存在真实差异（tri-render 中位差：AntDV 17 行、Vue2 78 行）；
- **能力有硬差异**：`virtual` 仅 Vue 3；`editConfig` 等行内编辑仅 vxe；AntDV / Vue2 没有虚拟滚动；复杂表格能力（树、展开、合并、导出）主要走 `engine: 'vxe'`；
- **视觉随组件库**：Element Plus、Ant Design Vue、Element UI 的视觉规范不同，不做像素级对齐。

Vue 2 的具体边界见 [§5.5](#5-5-自由组合-composition-4-usecomposition) 与 [Vue 2 指南](/guide/vue2)：**`@es-plus/vue2` 运行时与手写 Options API 兼容 Vue 2.6/2.7**；**生成器产物（整页 CRUD / 片段 / 组合）是 Vue 2.7 形状**（`defineComponent`/`ref` 来自 `'vue'`，片段默认 `<script lang="ts">`）：Vue 2.7 原生（需 `typescript:false` 或 TS loader）；Vue 2.6 需构建期 `vue$`→`@es-plus/vue2/vue26` 映射 + `typescript:false`（C 方案，es-eui `/demos/composition` 已实测运行）；无映射时 as-is 不可运行。@4 Page 缺 `components` 已修（P0）；手写 `useComposition` 在 2.6 需传 `isRef` 或 plain handle。详见 `ES-PLUS-VUE2-COMPOSITION-REVIEW.md`。

### 4.4 AI 原生：协议级标准化

> **架构澄清（重要）**：ES-Plus 的 MCP Server **自身不调用 LLM**。它是「工具提供者」——暴露 schema、约定、few-shot 示例给**宿主 LLM（Claude Code / Cursor 等）**，由宿主做语义推理（自然语言 → 结构化配置/意图），ES-Plus 负责把推理结果**确定性编译**成多端可运行代码，并提供校验、补丁、指纹与验证工具。所谓「AI 原生」，准确说是「**AI 推理 + 协议约束 + 确定性编译 + 可验证交付**」，不是「组件库自己会写代码」。

已落地的四层：

1. **MCP 工具面**：23 个 tools、10 类 resources、3 个 prompts；`ESPLUS_MCP_PROFILE=front-door` 时 17 个工具（隐藏 6 个兼容/片段/legacy 入口）。已发布的 `@es-plus/mcp-server` 2.1.0 同样为 23 个工具 / 17 个前门——见 [§7.7](#7-7-发布态-2026-12-21-已发布)。
2. **确定性编译**：配置由 zod / 生成器强约束；AI 生成内容先校验，错了重试；生成器产物带 `artifact@3` 指纹（SHA-256、`regionHashes`、generator 契约）。
3. **可审、可改、可验**：`read_page` 回读出处；`patch@1`（`$id`、`stale-base`、`fieldDiff`）产出可审 diff；`host-protocol@1` 状态机与 `verify_artifact` 只判不改；整页 CRUD 支持 handoff@1 / claim / eject 接管（**组合页不走 handoff base**，见 [§5.6](#5-6-契约与可验证交付-artifact-3-patch-1-host-protocol-1-verify-与-handoff-1)）。
4. **可复跑的评测与 CI**：eval 四口径 + 固定语料 + 基线；6 组 e2e 矩阵验证生成代码能过 `vite build`；浏览器 e2e 验证两条主线示例。**这些证明的是覆盖范围内的编译/行为，不是「任意自然语言都能用」或「业务正确」。**

---

## 5. 核心能力：整页 CRUD 与自由组合

### 5.1 EsForm —— 16 种 formtype × 静态/远程选项 × 条件显隐

```typescript
const formItems = [
  // 1. 文本输入
  { prop: 'name', label: '姓名', formtype: 'Input', span: 6 },

  // 2. 静态下拉
  { prop: 'status', label: '状态', formtype: 'Select', span: 6,
    dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] },

  // 3. 日期范围（透传 Element Plus 的 attrs）
  { prop: 'date', label: '日期', formtype: 'DatePicker', span: 8,
    attrs: { type: 'daterange', valueFormat: 'YYYY-MM-DD' } },

  // 4. 远程加载下拉（apiParams + 格式化回调）
  { prop: 'category', label: '分类', formtype: 'Select', span: 6,
    apiParams: { url: '/api/categories' },
    callOptionListFormat: (data) => data.map(i => ({ label: i.name, value: i.id })) },

  // 5. 条件显隐（响应式联动）
  { prop: 'remark', label: '备注', formtype: 'Input', span: 12,
    attrs: { type: 'textarea' },
    isHidden: (model) => model.status !== 1 },

  // 6. 完全自定义渲染（兜底逃生舱）：不写 formtype，只给 render
  { prop: 'custom', label: '自定义', span: 12,
    render: (h, model) => h(MyComponent, { value: model.custom }) },
]
```

目前的 **16 种 formtype**：`Input` / `InputNumber` / `Select` / `DatePicker` / `TimePicker` / `Slider` / `ColorPicker` / `Transfer` / `Cascader` / `TreeSelect` / `Autocomplete` / `Radio` / `Checkbox` / `Switch` / `Rate` / `Upload`（`formtype` 只认这 16 个；自定义控件不写 `formtype`，改由 `render` 逃生舱承担）。

**`render` 字段是关键**：ES-Plus 给 form-item 和 table-column 都留了 `render` —— 表单项写 `render: (h, model, { row, index }) => VNode`（`model` 是当前表单模型），表格列写 `render: (h, { row }) => VNode`，等于「这个字段我自己渲染」。配置驱动 + 逃生舱 = 享受多数场景的快速，又不在特殊场景里被困死。注意：`render` 是代码，不能 JSON 序列化；schema 模式会丢掉它或需要 SFC/宿主实现。

### 5.2 EsTable —— 多引擎、多级表头、操作列、跨页选择

`EsTable` 统一封装了多条渲染路径：

| 路径 | 何时启用 | 说明 |
|------|---------|------|
| 标准引擎 | 默认 | `el-table` / `a-table` / Element UI 表格；适合几十 ~ 几千行 |
| 虚拟引擎 | `options.virtual: true` | 仅 Vue 3：包 `el-table-v2`；**AntDV / Vue2 没有虚拟滚动** |
| 配置化树 / 展开 / 合并 | `treeConfig` / `expandConfig` / `mergeConfig` 等 | 跨端可用的窄子集；**vxe 富树、行内编辑、工具栏、导出**走 `engine: 'vxe'` |
| vxe 引擎 | `options.engine: 'vxe'` | 三端可用（Vue3 / AntDV 经各自 vxe 适配，Vue2 内置 vxe 引擎）；自 2026-07 起作为可选引擎 |

大表建议：Vue 3 可用 `virtual`；AntDV / Vue2 用 `engine: 'vxe'`。三端能力差异以能力地图与 `/advanced/vxe-table` 为准，**不要假设「全表格能力三端一致」**。

### 5.3 useDialog —— 命令式 + 表单验证集成 + 嵌套弹窗

`useDialog` 把弹窗从「模板里先声明、setup 里才知道要不要开」变成命令式调用：`registerRef` / `getRefs` 让弹窗里也能拿到表单 ref；`configBtn` 数组配置按钮，自带 loading/二次确认/权限；嵌套弹窗 z-index 自动叠加；JSX 渲染享受类型推导。

```typescript
const dialog = useDialog()

function openEdit(row) {
  const formData = reactive({ ...row })
  dialog({
    title: '编辑用户',
    width: '500px',
    render: (h, { registerRef }) => (
      <EsForm ref={el => el && registerRef('form', el)} model={formData} formItemList={[...]} />
    ),
    configBtn: [
      { name: '取消', click: (_, { close }) => close() },
      { name: '保存', type: 'primary', click: async (_, { close, getRefs }) => {
        await getRefs('form').validate()
        await api.update(formData)
        close()
      }},
    ],
  })
}
```

**边界**：`useDialog` 等命令式能力只在客户端可用；SSR 只覆盖声明式组件（详见 README「SSR 支持范围」）。

### 5.4 EsCrudPage —— 一份 Schema 出整页

标准「查询 + 表格 + 弹窗」页面可以直接传一份 `CrudPageSchema`（由 `generateFromConfig` / `generate_scene` 编译而来，也可手写），也可以吃 `CrudPageIR`：

```typescript
const schema: CrudPageSchema = {
  formItems: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select',
      dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] },
  ],
  columns: [
    { prop: 'name', label: '姓名' },
    { prop: 'status', label: '状态' },
    { prop: 'createTime', label: '创建时间' },
  ],
  tableOptions: {
    border: true,
    httpRequest: async (params) => request('/api/users', params),
    configTableOut: { tableData: 'data', total: 'total', current: 'pageIndex', pageSize: 'pageSize' },
  },
  toolbarBtns: [{ name: '新增', type: 'primary', dialogKey: 'add' }],
  operationColumn: {
    label: '操作',
    btns: [
      { name: '编辑', type: 'primary', dialogKey: 'edit' },
      { name: '删除', type: 'danger', key: 'delete', confirm: '确定删除该用户吗？' },
    ],
  },
  dialogs: {
    add: {
      title: '新增用户',
      formItems: [{ prop: 'name', label: '姓名', formtype: 'Input' }],
    },
    edit: {
      title: '编辑用户',
      formItems: [{ prop: 'name', label: '姓名', formtype: 'Input' }],
    },
  },
}
```

```vue
<es-crud-page :schema="schema" />
```

**边界与流程**：

- `StructuredCrudConfig` 不是直接塞给 `EsCrudPage` 的；先经 `generateFromConfig`（或 `generate_scene({ scene: 'crud' })`）编译为 `CrudPageSchema` / `CrudPageIR`。
- 新契约显式声明按钮面（`toolbarBtns` / `operationColumn`）与弹窗表（`dialogs`）；旧版 `actions` + `dialogFormItems` 仍兼容，但已标记废弃。
- 适合**真正只想出页面、不在乎细节定制**的场景；复杂场景退回到 EsForm + EsTable + useDialog 组合，或走自由组合。

### 5.5 自由组合：`composition@4` + `useComposition`

自由组合回答「非标多区块页面」：表单 + 表格 + 弹窗 + 图表/自定义组件混排，纯 CRUD 装不下，低代码又锁死。

**生成式**：`generate_composition` 消费 composition intent：

```jsonc
{
  "nodes": {
    "filters": { "kind": "fragment", "artifact": "form", "file": "filters.vue" },
    "orders":  { "kind": "fragment", "artifact": "table", "role": "master", "rowActions": ["edit"] },
    "edit":    { "kind": "fragment", "artifact": "dialog-component" },
    "chart":   { "kind": "component", "component": "InsightChart", "importFrom": "./InsightChart.vue" },
    "header":  { "kind": "slot", "name": "header" }
  },
  "layout": { "type": "tabs", "regions": [
    { "id": "ops", "children": ["filters", "orders", "edit"] },
    { "id": "insight", "children": ["chart", "header"] }
  ]},
  "wires": [],
  "guard": []
}
```

（以上是结构示意，完整可运行 intent 见站内 `/demos/composition` 与 [组合指南](/guide/composition)。）

- `layout` 只支持 `stack` / `grid` / `tabs` + `regions[{ id, children }]`；`@slot` 全页至多一次；每个节点必须恰好放置一次；省略 layout 时生成默认 stack。
- `component` 节点是**不透明**的：只声明 `component` / `importFrom` / `manifest{ exposes, emits }`，es-plus 不内省、不生成组件逻辑；`importFrom` 只接受项目内路径。
- `slot` 节点没有通道，不能作为 wire 的 `from` / `to`。
- 片段文件与单独生成（`generate_form` / `generate_table` / `generate_dialog`）**逐字节相同**；`crud` 节点不能参与组合（整页产物不能再装配）；一个页面至多一个 form。
- 接线从运行时契约派生：`query` / `reset` → 默认表 reload；`submit` → 页面事件 `save`；dialog `onSuccess` → refresh；行按钮 key 命中弹窗 id → `open`；组件未接线 emit → 页面事件 `<node>:<emit>`；显式 `wires` 支持 `when.rowAction`、`to.model`、JSONLogic `guard`。

**手写式**：`useComposition` 让模板与布局归你、接线归运行时：

```typescript
import { ref } from 'vue'
import { useComposition } from '@es-plus/vue3'

const filterRef = ref(null)
const ordersRef = ref(null)
const editRef = ref(null)
const emit = defineEmits(['row-action', 'save'])

const page = useComposition({
  nodes: {
    filter: { artifact: 'form', ref: filterRef },
    orders: { artifact: 'table', ref: ordersRef, role: 'master', rowActions: ['edit'] },
    edit: { artifact: 'dialog-component', ref: editRef, title: '编辑订单' },
  },
  emit,
  debug: true,
})
// 模板：<FilterForm ref="filterRef" @query="page.onQuery" @reset="page.onReset" />
//       <OrdersTable ref="ordersRef" @row-action="page.rowActionHandlers.orders" />
//       <EditDialog ref="editRef" />
```

- 运行时只负责接线与派发，**不负责布局与数据请求**；缺 ref / open / emit、未知通道、不可调用目标在 setup 期抛错；模板 ref 尚未挂载时调用为 no-op。
- `useComposition({ debug: true })` 返回 `resolution`（behavior / nodes / defaultTableId / faces）、`wiring`（最终 wires + 分组路由 + pageEvents）、`dispatches`（from → to，guard 拦截记 `blocked: 'guard'`，最多保留最近 200 条）与 `clear()`；生成器产出的 `Page.vue` 默认不传 `debug`。
- 需要接管时：改 intent 重生成，或直接维护生成的 `Page.vue`；`read_page` 对组合页返回 `kind: 'composition'` + `compositionPlan`（**不投影 surfaces、无单页 CRUD IR**）。

**三端状态（如实，2026-12-17 实测，见 `docs/demos/composition/compat.json`）**：

| 端 | 组合页状态 | 说明 |
|---|---|---|
| 主站（Vue 3 + Element Plus） | 真实运行 | 生成式组合 + 手写 `useComposition` 等价页均有 e2e |
| es-pc（Vue 3 + Ant Design Vue） | 真实运行 | 同一 OrderOps 生成页运行；`pc-composition.spec.ts` 有 e2e |
| Vue 2 生成物 | 已运行（2.7 原生 / 2.6 映射） | Vue 2 生成页是 **Vue 2.7 形状的 Options API 内联页 + composition-api 片段**（无 `useComposition` / debug）；P0 修 `components` 后：Vue 2.7 原生可运行（需 `typescript:false` 或 TS loader）；Vue 2.6 经 `vue$`→`@es-plus/vue2/vue26` + `typescript:false` 在 es-eui `/demos/composition` 真实运行（C） |
| es-eui（Vue 2.6.14 + `@vue/composition-api` 1.7.2） | **as-is not-runnable；C 映射已运行** | 实测：① 片段默认 `<script lang="ts">` 而 es-eui 无 TS 管线；② 片段从 `'vue'` 导入 `defineComponent`/`ref`，2.6 的 `vue` 不导出；③ composition-api ref 无 `__v_isRef`（`isRef()=true`、sealed），手写 `useComposition` 默认不解包（传 `isRef` / plain handle 后 `refreshCalls=1`）；④ @4 `Page.vue` 缺 `components` **已修（P0）**。生成页 as-is 阻塞：`typescript-default` / `vue-imports`；C：`vue$`→`@es-plus/vue2/vue26` + `typescript:false` → `/demos/composition` 真实运行（withMapping verified，`subsites.spec.ts`）；2.7 原生但同样需处理 TS。详见 `ES-PLUS-VUE2-COMPOSITION-REVIEW.md` |

**边界**：不是任意画布 / BI 大屏 / 拖拽编排；不做多页壳 / 路由 / 登录；多表主从有契约与单测、配方 5 有示例，组合工作台示例以单表 + component + slot 为主；`composition-ai` 仍是 partial（AI 画廊暂无 `origin=ai` 的冻结组合案例）。

### 5.6 契约与可验证交付：`artifact@3`、`patch@1`、`host-protocol@1`、verify 与 `handoff@1`

这一层是 ES-Plus 与「AI 生成代码」拉开差距的地方。完整闭环与活例见 [AI 可验证交付](/guide/ai-delivery)，这里只列语义与边界：

| 契约 | 它做什么 | 它不做什么 / 边界 |
|---|---|---|
| `artifact@3` | 整页 / 片段产物信封：`fingerprint` 用 SHA-256（64 hex），纳入 `regionHashes`；`generator` 记录 version + 7 个契约 | 指纹是**内容身份**，不是防篡改签名；`host` / `capability` / `generator` 不参与指纹；不证明可编译或运行正确。**组合 `@4` 信封的指纹是 16 位 FNV**（其节点信封仍是 artifact@3），不要笼统说「所有产物都是 SHA-256」 |
| `patch@1` | 对 `StructuredCrudConfig` 应用 `add` / `remove` / `replace` / `test` 的 JSON-Patch 子集（path 限 `/config/...`）；返回 `status`（`applied` / `no-change` / `rejected`）、`baseHash` / `nextHash`、`regionHashes`、`changedRegions`、`fieldDiff`（含 `renamed`） | 只改配置、只返回新配置与 diff，**不写盘**；`stale-base` 表示 baseHash 不匹配；rename 依赖字段唯一 `$id`，无 `$id` 只能表现为 remove + add；**不适用于组合页 / 源码**。同一引擎用于 MCP `patch_config` 与 CLI `es-plus patch` |
| `host-protocol@1` | 成功信封带 `host` 块：`state` / `states` / `ownership` / `preflight` / `runtime` / `preview` / `verify` / `next` / `budget`；状态机 `draft → validated → generated → read / patched → verified` | 是协议与纯函数，不是服务端强制；`next[]` 是建议不是自动执行 |
| `verify_artifact` | 确定性校验（只判不改）：文件形状、唯一且安全的相对路径、`target` / `mode`、`.vue` 的 `<template>` / `<script>` 结构、`compileLog` 错误特征；返回 `esplus.verify@1`，`summary.compile` 为 skipped/clean/error | **不编译、不执行、不读盘、不调模型**；`compileLog` 由宿主提供；不证明运行时行为或业务正确。**真实构建证据由 CLI `es-plus verify` 产出 `es-plus.evidence@1`**（显式 build/typecheck 命令 + 日志哈希 + 退出码） |
| `handoff@1` | 把**整页 CRUD** 页面文件拆成 managed 区与 host 区；宿主改 host 区在重生成时逐字节保留；`esplus_claim` 认领区域，`esplus_eject` 接管整页；重生成遇 `region-modified` / `ejected` / `region-claimed` 拒绝覆盖 | **仅支持 `scene: 'crud'` 的页面（SFC / schema）**；组合页没有 handoff base——对组合页调 `esplus_claim` / `esplus_eject` 会返回 `[no-handoff-meta]`；没有 handoff 元数据的旧产物 / 手写页同理；组合页的接管是 `read_page` → 改 plan → 重生成，或直接维护源码 |
| debug 三视图 | `useComposition({ debug: true })` 的 `resolution` / `wiring` / `dispatches` | 仅 `debug: true` 时存在；生成器产出的 `Page.vue` 默认不传 `debug`；Vue 2 生成页没有 debug 快照 |

> 换句话说：**`verify_artifact` 判的是「产物形状与结构像不像一个能合入的产物」，不是「它跑起来业务对不对」**。它和 e2e、eval 是互补的三层，谁也替代不了谁。

### 5.7 类型系统：46 个跨渲染器契约类型

从 `@es-plus/core` 可导入 46 个跨渲染器契约类型（`PUBLIC_CONTRACT_TYPES`，由 `check:doc-numbers` 对账），覆盖表单、表格、弹窗、请求、vxe 配置与运行时实例；常用核心类型包括 `FormItemOption`、`TableColumn`、`TableOptions`、`DialogOptions`、`BtnConfig`、`EsFormInstance`、`EsTableInstance`、`EsPlusOptions` 等。同一份 `columns` 数组在 Vue 3 / Vue 2 / AntDV 项目里类型一致。

---

## 6. 与同类方案对比

> 立场：不裁断谁更好，只谈结构差异、可验证数字与边界；**每个类别都写「它强在哪 / 我们不同 / 何时选它」**。完整对比（含外部项目链接与核对日期）见 [与其它方案对比](/guide/comparison)。外部定位核对日期：2026-12-17（本轮未重新联网复核；发布前按官方文档复核）。不引用竞品版本号、性能数字或星数。

| 类别 | 代表项目 | 它强在哪 | ES-Plus 的不同 / 何时选它 |
|---|---|---|---|
| 原生手写 | 你的模板 + 事件 | 零抽象、完全自由；小页面最快 | 同一功能 115 → 27 行胶水（−76.5%），但小场景可能更长（码值列 +19.4% 反例）；页面只有一两张表单时别引入配置层 |
| Admin 模板 / 脚手架 | vue-element-admin、vue-pure-admin、vben、soybean、Ant Design Pro 类 | 开箱后台壳：登录 / 路由 / 权限 / 布局 / 主题；一周内跑起来 | ES-Plus 是**库**，不提供壳；二者互补。初建项目要完整骨架时模板更快；已有工程里用 ES-Plus 写业务 CRUD |
| 配置化 CRUD / 表单引擎 | fast-crud、Avue、form-create、Formily | 单栈 CRUD / 表格成熟；Formily 表单深度高、有设计器 | 差异是「整页 CRUD + 自由组合 + 三端同配置 + 可验证 AI 交付」的组合。**fast-crud 等也支持多 UI，多 UI 本身不是护城河**；表单占九成选 Formily 类；单 UI 且不需要三端/验证闭环时 fast-crud/Avue 更成熟 |
| 低代码 / 整页 DSL / 内部工具平台 | amis、Appsmith、ToolJet 类 | 整页 / 任意页面编排、可视化搭建、平台化交付 | 不做平台、不自带组件；渲染在 Element Plus / Element UI / Ant Design Vue 上；只覆盖受限 CRUD + 组合（stack/grid/tabs + component/slot），**不做自由画布 / BI 大屏 / 拖拽搭建** |
| AI 页面 / 前端生成器 | OpenUI、bolt.diy、onlook、screenshot-to-code、v0/Lovable 类 | 自然语言 / 截图 → 任意 UI 或全栈代码；起步快、设计探索强 | ES-Plus 把 NL 约束为**配置 / 意图**，再确定性编译；强在可审、可改、可回滚、可验证、三端、嵌入现有 Vue 中后台；自由设计 / 营销页 / React 工程选 AI 生成器 |
| 通用 coding agent + 现有组件库 | Claude Code / Cursor / Codex + Element Plus / AntDV | 零新框架、直接写现有代码、任意页面；生态与迭代最快 | 互补：宿主 LLM 做语义，ES-Plus 提供 schema / 契约 / 三端渲染 / artifact / patch / verify / eval 的落地与约束；es-plus 自身不调用 LLM |
| 通用 UI 库 / 表格引擎 | Element Plus、Ant Design Vue、Element UI、vxe-table | 基础组件、设计系统、性能表格 | 不是竞品，是底座 / 可选引擎；ES-Plus 解决「CRUD 页面怎么搭」，视觉受底座约束 |
| 自研基建 | 自家表单 / 表格 / 生成平台 | 100% 定制；极特殊场景（金融风控表、医疗 DICOM 等）可能必须自研 | 自研要长期养 1–2 个前端并承担离职风险；ES-Plus 覆盖通用 CRUD 与组合，极端最后 5% 仍可 render / 源码逃生 |

ES-Plus 真正想占的位置是：**嵌在现有 Vue 中后台里、同时覆盖整页 CRUD 与非标组合、且把 AI 的产出关进可验证闭环的配置层**——不是「表单最强」「组件最多」「生态最大」，也不是「替代后台模板 / 低代码平台 / coding agent」。

---

## 7. AI 可验证交付：工具面、契约、评测与发布态

这一节是 ES-Plus 与「只是让 AI 写代码」拉开差距的地方。它不只讲工具数量，而是讲：**模型只写配置/意图 → 确定性编译 → 指纹 → 可审补丁 → 宿主验证 → 可复跑评测**，以及每一步的边界。

### 7.1 MCP Server 暴露的 23 个 Tools

MCP Server 暴露 23 个 tools、10 类 resources 与 3 个 prompts；设 `ESPLUS_MCP_PROFILE=front-door` 时收缩到 17 个（隐藏 6 个兼容/片段/legacy 入口：`generate_crud`、`generate_form`、`generate_table`、`generate_dialog`、`generate_crud_from_config`、`generate_crud_schema`）。按快照实测，`tools/list` 有效载荷从 **~354.7 KB 降到 ~29.3 KB**（UTF-8 字节，`packages/mcp-server/tools-list.snapshot.json`）。资源示例：`esplus://host-protocol`、`esplus://conventions`、`esplus://types`、`esplus://capabilities`。

参见 [packages/mcp-server/src/tools/index.ts](https://github.com/liujiaao/es-plus/blob/master/packages/mcp-server/src/tools/index.ts)：

| Tool | 作用 | 解决的痛点 |
|------|------|----------|
| `detect_project_target` | 读 package.json 推断 vue2/vue3/antdv | AI 不再猜你用哪个 Vue 版本 / 渲染端 |
| `generate_scene` | **前门 / 场景路由器**：`scene` + 场景意图表 → 与旧工具逐字节相同的产物 | 按「要建什么」而不是「记得哪个工具」选入口；路由仍由确定性代码完成 |
| `generate_composition` | **组合页（composition@4）**：片段 + 不透明 `component` + `slot` + `layout`（stack/grid/tabs）+ `wires`/`guard` → 一张 `Page.vue`；旧形状仍兼容 | 不再让宿主手写胶水；接线从运行时契约派生，漏接即失败 |
| `generate_crud` | **兼容入口**：填 `surfaces` 意图表（query / table / form / dialog 的任意子集）→ 组合并编译，与 `scene: 'crud'` 逐字节相同 | 主路径的稳定别名；语义映射由**宿主 LLM** 完成，路由与编译由确定性代码完成 |
| `generate_form` / `generate_table` / `generate_dialog` | 单组件片段：独立 es-form / es-table / useDialog | 明确只要一个组件，或要嵌在非 es-plus 组件旁边 |
| `generate_crud_from_config` | **ADVANCED**：完整 `StructuredCrudConfig` → 可运行代码（已持有类型化配置时用） | Schema-first 流程的确定性 codegen 步骤；自然语言请求走前门 |
| `generate_crud_schema` | **LEGACY FALLBACK**：自然语言 → CrudPageSchema | ⚠️ **无 LLM 回退**：本地正则/关键词解析（`schema-generator.ts`），覆盖有限，仅适合不能推理的宿主 |
| `validate_config` | zod 校验配置 | AI 生成错配置立即拦截，自动重试 |
| `refine_config` | 对已定配置做一轮纠正并回显 diff | 收敛回路：确定性校验 + diff，不回灌模型 |
| `read_page` | **回读闭环**：从上一轮生成物无损读回出处（`__esPlusSource`），并机械投影出可直接喂前门的 `surfaces`；组合页返回 `kind: 'composition'` + `compositionPlan`（不投影 surfaces、无单页 IR） | 改一列 / 加个弹窗时不用从源码反推；`lossy[]` 逐条说明输入与产物为何不同 |
| `esplus_claim` | **handoff 宿主区认领**：host 区记录 `claimed`（重生成保留）、managed 区记录接管（后续 base 重生成 `region-claimed`）；**只适用于带 handoff@1 的整页 CRUD 页面** | 宿主改生成页时声明「这块归我」；组合页会返回 `[no-handoff-meta]` |
| `esplus_eject` | **整页接管（eject）**：记录 `ejected`，之后 base 重生成返回 `ejected` 冲突、不覆盖；**只适用于整页 CRUD 页面** | 决定自己维护页面时给生成器一个明确的「别再覆盖」信号 |
| `list_form_types` | 返回 16 种 formtype 清单 + 说明 | AI 不再猜哪些控件名合法 |
| `get_component_api` | 返回组件的 prop / event / slot | AI 看到的就是协议级 API 文档 |
| `scaffold_page` | 最小页面脚手架 + 与生成页同一份 preflight 清单 | 需要一个空白起点时用 |
| `ingest_schema` | 既有 Schema → 草拟配置（需人审）；支持 OpenAPI JSON、JSON Schema、样例 JSON、TypeScript interface、SQL DDL | 存量项目起步；**不自动迁移其它 CRUD 框架或存量 SFC** |
| `doctor_page` | 静态检查宿主入口的 preflight 清单（UI 库 / 插件注册 / `httpRequest` / `permission` / `t` / JSX） | 「代码生成对了但跑不起来」的最后一公里 |
| `validate_intent` | 校验 `surfaces` 意图表（前门入参），可带 spec 文本核对 label 是否逐字出现 | 在生成前拦截不完整/冲突意图 |
| `coverage_report` | 报告生成产物对意图/能力的覆盖与缺口 | 让「哪些没覆盖」可读而不是静默 |
| `patch_config` | **patch@1**：对 `StructuredCrudConfig` 打 JSON-Patch 子集（stale-base/no-change/`$id` rename），返回新配置/diff，**不写盘** | 生成后改一列/加字段可审、可回滚 |
| `verify_artifact` | **确定性校验**（只判不改）：文件形状/路径/target·mode/.vue 结构/compileLog 错误特征 | 「生成对了但能不能合」的独立校验 |

**实现位置**：生成/校验/补丁/组合核心在 `@es-plus/shared` 与 `@es-plus/core`；MCP 工具注册、`host-protocol` 与 `verify_artifact` 在 `@es-plus/mcp-server`。CLI、测试与站内 AI 工坊复用同一批生成/校验函数（**不经过 MCP transport**），减少「MCP 一套、CLI 一套、页面一套」的漂移。

### 7.2 一行命令接入 Claude Code

```bash
claude mcp add es-plus -- npx -y @es-plus/mcp-server
```

> 注意：`npx @es-plus/mcp-server` 现在安装到的是 2.1.0（**23 个工具 / 17 个前门**），包含 `generate_composition`、`patch_config`、`verify_artifact` 等；见 [§7.7](#7-7-发布态-2026-12-21-已发布)。

接入之后，在任意项目里跟 Claude 说：

> 「在这个项目里加一个用户管理页面，查询条件：姓名、手机号、状态。表格列：姓名、手机号、邮箱、状态、创建时间。支持新增、编辑、删除。」

Claude 的工作流（以 main 工具面为例）：

1. 调 `detect_project_target` → 读你的 package.json → 知道你用 Vue 3 + Element Plus（或 Vue 2 / AntDV）
2. 读 `esplus://conventions` / `esplus://types` → 拿到该 target 的权威约定与组件类型
3. 调 `generate_scene({ scene: 'crud', intent })`（或 `generate_composition`）→ **自己填意图表**：把请求里的每个字段按**语义**分配到 query / table / form / dialog（组合页则填 nodes/layout/wires）
4. 读返回的 `warnings` / `host` → 每条 warning 都指向一处可能的映射错误；`next[]` 指回 `read_page` / `verify_artifact` / `patch_config`
5. 写入你的项目并注册路由；需要修改时用 `read_page` → `patch_config` → `verify_artifact`（整页 CRUD 可用 `esplus_claim` / `esplus_eject` 接管；组合页以 `read_page(plan)` + 重生成 / 人工接管）
6. 运行 `verify_artifact`、`validate_config`、你项目自己的编译 / e2e / review——**AI 产出的合入责任仍在人和宿主工程**，MCP 不替你做业务验收

**AI 全程不用猜组件库 API，因为它通过 MCP 协议拿到的就是权威 schema**；但「语义映射是否理解对」仍由宿主 LLM 与你的 review 负责。

### 7.3 CLI：CI 友好、脚本友好、离线友好

```bash
# 交互式生成（默认 schema 模式，本地规则离线解析）
npx @es-plus/cli create user-management

# 非交互式（适合 CI / 脚本；默认 schema 模式，不依赖 LLM）
npx @es-plus/cli create user-management \
  --target vue3 \
  -d "用户管理，查询姓名、手机号、状态，表格显示姓名、手机号、邮箱、状态、创建时间，支持新增编辑删除"

# 想要 SFC 整页产物：需 --ai（LLM 推理）或 --from-config（已有结构化配置）
npx @es-plus/cli create user-management --target vue3 --mode sfc --ai \
  -d "用户管理，查询姓名、手机号、状态，表格显示姓名、手机号、邮箱、状态、创建时间，支持新增编辑删除"

# 校验配置（CI 步骤）
npx @es-plus/cli validate ./config.json --schema form-item

# 对已有 StructuredCrudConfig 应用 patch@1 补丁（--ops 指向 ConfigPatchOperation[]）
npx @es-plus/cli patch ./config.json --ops ./ops.json
```

CLI 的默认 `schema` 模式不依赖任何 AI 服务——它用**本地正则/关键词规则**解析自然语言描述生成 Schema，**完全离线可用**，适合内网部署 / 涉密项目。注意：`--mode sfc` 不再支持离线自然语言生成（legacy 正则整页引擎已退役），必须走 `--ai`（LLM 路径）或 `--from-config`（已有结构化配置）；本地规则准确率受限于词表覆盖（字段名映射、类型推断），无法做到宿主 LLM 那样的语义理解，`--ai` 参数可切到 LLM 路径获得更强的语义推理。

### 7.4 E2E 矩阵与浏览器证据

**编译矩阵（生成代码能不能编）**：CI 跑一个 6 组合矩阵（[`.github/workflows/e2e.yml`](https://github.com/liujiaao/es-plus/blob/master/.github/workflows/e2e.yml)）：

```
matrix:
  target: [vue3, vue2, antdv]      ← 三个渲染器
  mode:   [schema, sfc]            ← 两种生成模式
```

每个 push / PR 跑 **6 个组合**（3 个渲染端 × 2 种模式），流程是：`npm pack` 本次构建的包 → 装进 fresh fixture → `npx @es-plus/cli create App --target X --mode Y` → `vite build`。任何编译错误 = CI 失败。

它证明的是：**这 6 种组合下，生成器发出的代码能通过 `vite build`**。它**不**证明运行时行为、后端联调或业务正确——那些由浏览器 e2e、单测、eval 与人工 review 分别覆盖。第一次跑这个矩阵时，vue2 sfc 模式确实挂过（暴露了一个 import 提取 bug），修完后保持通过。

**浏览器 e2e（示例与交互真的跑）**：主站有 `crud-demo.spec.ts`（整页 CRUD 完整故事）、`composition-demo.spec.ts`（组合工作台 + 手写等价页 + debug + mock 泄漏回归）、`guide-pages.spec.ts`（`/two-routes`、`/capabilities`、组合指南、AI 交付页）、`ai-gallery.spec.ts`（按案例 claim 执行）、`subsites.spec.ts` 等；es-pc 有 `pc-composition.spec.ts`（AntDV 组合生成页真实运行）；es-eui 有映射版组合页真实交互 e2e（`subsites.spec.ts`，Vue 2.6 + `@es-plus/vue2/vue26` + `typescript:false`）；Vue 2.7 生成页有真挂载 e2e（`vue2-order-ops.spec.ts`，6 passed；vue2 project 46 passed）。能力地图 `composition-three-end` 仍标 `partial`（2.6/2.7 都需 TS 设置，2.6 还需映射；不是 as-is 开箱即用），不把主站结果冒充「无需配置三端都跑」。

### 7.5 评测：四口径、日期与语料身份

当前实测（**2026-12-16**，模型 `deepseek-flash`，基线 **v9**，`corpusHash 98ead2e9d6c56485`，artifact commit `6bf0912a`；语料 239 例 / 留出 215）：门禁口径 definition95 为 **95.35%**（205/215），目标 **≥95%**，当前读数以 README 徽章与 `__tests__/golden/last-accuracy.json` 为准；这不是「业务可用率」。

| 口径 | 当前值 | 说明 |
|---|---|---|
| 门禁口径（定义式） | **95.35%**（205/215） | 零编辑 182 + 3 轮内脚本化收敛 23；`meanTurns 0.98`；目标 ≥95% |
| 首轮作用域内零编辑 | **84.65%** | 只看首轮、只算锁定维度（scoped） |
| 整份配置四维全等（core，zh / en） | **47.44%** / **52.11%** | zh 为 215 留出；en 为 190 条观测腿；不做维度裁剪。`exactIntentFull` 更严：32.56% |
| 可编译（compileRate） | **100%**（453/453） | 产物经真编译通过；`typecheck` 99.58%（238/239，1 例 TS2304） |
| en 腿门禁口径（观测） | **75.79%**（144/190） | 与 zh 门禁腿分开报告；en 的 `propSet` 91.1%（173/190）；约 1 小时全量 `eval:llm` 才能刷新 |

以上读数统一来自 2026-12-16 全量跑批（`deepseek-flash`，baseline v9，corpusHash `98ead2e9d6c56485`，artifact commit `6bf0912a`），不是长期承诺。

- 片段腿 `scoped` **95.65%**（69 例；corpusHash `98ead2e9d6c56485`）——与 CRUD 门禁口径是两个分母，不要互相稀释；`vxeConfig` 3/3（n=3，别把它当大样本结论）。
- 弱维（completeness；分母为全部 heldout 行）：`permissions 40%`、`tableBtns 48%`、`operationColumn 60%`（corpusHash `98ead2e9d6c56485`）、`membership 64.65%`、`dataOptions 52.94%`（corpusHash `98ead2e9d6c56485`）——这些维度仍需模型 / 提示词 / 语料继续补强。
- 复跑：`npm run eval:llm`（需 LLM key / 中继，全量约 1 小时）；逐条失败样例见 `__tests__/golden/last-accuracy-misses.json`；口径与复现细节见 [性能与准确率基准](/guide/benchmark)。

**必须同时说出的限制**：单模型（`deepseek-flash`）、固定 golden 语料、gold 由人撰写；`definition95` 的目标 ≥95%、当前读数见 README 徽章，它混合了「首轮零编辑」与「≤3 轮脚本化收敛」（修正由语料作者按 gold 撰写，不是真实用户反馈）；弱维、en 腿（门禁口径 `75.79%`，corpusHash `98ead2e9d6c56485`）与 en core（`52.11%`）说明覆盖仍不均衡；**不迁移到其它模型或任意自然语言，不是业务正确率、也不等于可合并率**。`check:eval-freshness` 会提示 artifact commit 落后 HEAD（预期：评测是某次快照，不是每次提交重跑）。

### 7.6 从生成到合入：一条可核对的最小闭环

以站内 `/demos/crud` 的真实产物为例：

1. **生成**：`generate_scene({ scene: 'crud', intent })` 或 `generate_crud_from_config` → `Page.vue` + `CrudPageSchema` + `CrudPageIR` + `artifact@3` 信封（含 `host` 块、`next[]`、`warnings`）。
2. **回读**：`read_page` 从 `__esPlusSource` 读回配置与 `lossy[]`。
3. **修改**：`patch_config` / `applyConfigPatch` 用 `$id` 或 path 改字段，返回 `fieldDiff`、`baseHash` / `nextHash`、`changedRegions`；`stale-base` 时不应用。
4. **验证**：`verify_artifact` 检查产物形状；`validate_config` 检查配置；宿主运行编译与测试。
5. **接管（可选）**：`handoff` 开启时，`esplus_claim` / `esplus_eject` 保护宿主修改；**组合页没有 handoff base**。
6. **回归**：`eval:llm`、`check:*`、e2e 与人工 review。

每一步的「保证 / 不保证 / 怎么复跑」在 [AI 可验证交付](/guide/ai-delivery) 的契约表里逐项列出；这里不重复，只强调：**确定性层能保证结构、指纹、补丁与可复跑的度量；它不能替代业务验收。**

### 7.7 发布态：2026-12-21 已发布

> 说明（2026-12-28）：以下为最近一次 npm 发布（2.1.1）的读数；`master` 当前正在准备 2.2.0，尚未随 npm 发布。发布后本节将更新为 2.2.0 读数。

**2026-12-21 已发布 2.1.1 批次**：2.1.0 系列能力（自由组合 / `patch@1` / `artifact@3` / `host-protocol@1` / `verify_artifact` / 23 工具）已随 2.1.0 发布；本批次为包级更新（`@es-plus/adapter-antdv` 1.7.0 / `@es-plus/vue2` 1.7.1 / `@es-plus/vue3` 1.10.1），新增 P1-7 图标按需注册、P1-5 英文 21/21、strict 类型与 `FormItemOption` core 单源（单源：`docs/product/release-state.json`，`checkedAt: 2026-12-21`，`status: released`）：

| 项 | 当前事实 |
|---|---|
| 发布通道 | `master` 分支；npm latest 已与本次发布对齐 |
| published 版本 | `@es-plus/shared` 2.1.0、`@es-plus/mcp-server` 2.1.0、`@es-plus/cli` 2.1.0、`@es-plus/vue3` 1.10.1、`@es-plus/vue2` 1.7.1、`@es-plus/adapter-antdv` 1.7.0、`@es-plus/core` 1.6.0、`create-es-plus` 0.2.0 |
| published 工具面 | **23 个工具 / 17 个前门**（`npx @es-plus/mcp-server` 装到的是这一版） |
| pending changesets | **0**（2026-12-21 发布后） |
| 本次发布（2.1.1 批次 / 三站同构建） | P1-7 图标按需注册（`registerAntdIcons`；es-pc 首屏 638.5→479.5 KB gz）、`@es-plus/vue2` / `@es-plus/vue3` strict 类型与 `FormItemOption` core 单源、P1-5 英文 21/21；2.1.0 系列的自由组合（`useComposition` / `composition@4`）、`patch@1` / `$id`、`artifact@3`、`host-protocol@1` / `verify_artifact` / `handoff@1` 与 23 工具（17 前门）保持不变；E2E/Deploy/Live Gate 与发布记录见 `RELEASE.md` §10 |

**这意味着**：

- 按本文 §5.5–§7.6 的能力写代码，`npm install` 即得到 2.1.1 批次（adapter-antdv 1.7.0 / vue2 1.7.1 / vue3 1.10.1）与 2.1.0 系列能力（shared/mcp/cli 2.1.0、core 1.6.0）；如遇缓存 / 镜像延迟，可先核对 `npm view @es-plus/mcp-server version` 应为 2.1.0；
- `npx @es-plus/mcp-server` 现在提供 `generate_composition` / `patch_config` / `verify_artifact` 等工具，工具面为 23 / 17；
- 发布态仍由 `docs/product/release-state.json` 单源驱动，三站横幅切到「已发布」（随三站部署生效）；发布后的核对与后续项见 [路线图与版本策略](/guide/roadmap)；
- 发布不改变未完成项：能力地图 `composition-three-end` 仍为 `partial`（Vue 2.6 需映射）、`composition-ai` 仍为 `partial`（缺 `origin=ai` 冻结案例）、Vue2 组合 A（升级 2.7）未做、渲染性能仍无测量装置；
- 本文档脚注中的版本号对应仓库 `packages/*/package.json`（2026-12 核对），与已发布版本一致。

---

## 8. ROI 假设推演（非实测）

> 以下是**假设推演**，不是实测或承诺：换团队 / 页面规模 / 后端形态，结果会变。可直接核对的是 §1.1 的 76.5% / 40.4% 行数实测与 §7.5 的评测四口径。我们假设一个**有 30 个 CRUD 页面的中后台项目**，团队 3 个前端，6 个月开发周期。

### 8.1 直接代码量节省

| 项 | 原生 Element | ES-Plus | 节省 |
|---|------------|---------|-----|
| 30 个页面的代码量 | 30 × 151 = 4530 行 | 30 × 90 = 2700 行 | **1830 行** |
| 30 个页面的写代码工时（假设 30 行/小时） | 4530 ÷ 30 = 151 小时 | 2700 ÷ 30 = 90 小时 | **61 小时** |
| Code Review 工时（假设 100 行/小时） | 4530 ÷ 100 = 45 小时 | 2700 ÷ 100 = 27 小时 | **18 小时** |

**直接节省：约 79 小时 ≈ 2 个工作周**（按整页行数外推；若只看模板与事件胶水那一项，节省比例更高）。

### 8.2 横向需求节省（假设）

假设项目周期内有 5 个横向需求（分页器加选项 / 全局 loading / 删除二次确认 / 权限粒度细化 / i18n 上线）：

| 项 | 原生 Element | ES-Plus |
|---|------------|---------|
| 单次横向需求改动 | 改 30 个页面 × 0.5 小时 = 15 小时 | 改 1-2 处配置/全局函数 = 0.5 小时 |
| 5 次合计 | 75 小时 | 2.5 小时 |

**横向需求节省：约 72 小时 ≈ 1.8 个工作周**（假设值；实际取决于配置抽象边界与改动类型）。

### 8.3 AI 协作：只报可复跑口径，不编对照基线

我们没有做过「不接 MCP 时 AI 写页面的可用率 / 工时」对照实验，因此**不引用**「~40% 可用率」「30 分钟 → 8 分钟」这类无来源数字。可以复跑的是 §7.5 的四口径：

| 维度 | 可核对的事实 |
|---|---|
| 门禁目标 | ≥95%；当前读数见 README 徽章与 `__tests__/golden/last-accuracy.json`（2026-12-16 · deepseek-flash · baseline v9 · corpusHash 98ead2e9d6c56485 · commit 6bf0912a） |
| 门禁定义 | 首轮零编辑（182/215）+ 3 轮内脚本化收敛（23/215）；**不是业务可用率** |
| 不能推出的结论 | 不能把 95.35% 当成「AI 生成的页面可以直接上线」，也不能直接换算成工时节省；仍需 review、编译、e2e 与业务验收 |

> 给团队的务实说法：AI 的价值不在于「替代 review」，而在于**把生成物变成可校验、可 diff、可回滚的对象**，从而降低 review 时「从零读一大段模板」的成本。这个收益存在，但本仓库没有用对照实验把它量化成百分比或分钟数。

### 8.4 维护期收益（项目上线后）

项目上线之后才是真正的成本中心。一个**有 5 年生命周期**的中后台：

| 项 | 原生 Element | ES-Plus |
|---|------------|---------|
| 接新后端字段映射 | 改 axios 拦截器 + 改受影响页面 | `configTableOut` 配置改一处（或按宿主 service 统一） |
| 加新字段到 30 个页面 | 改 30 处模板 | 改 30 处配置（行数少一个量级） |
| Vue 2 升 Vue 3（如果要） | 整个项目重写 | 业务配置（schema / 字段 / 规则）可复用；**壳、路由、组件库与组件差异仍需迁移**，是渐进迁移，不是「换一行 import 零成本」 |

**最后一项是潜在的项目救命稻草**：Vue 2 EOL 后，能不能分阶段迁移决定一个项目活不活。三端设计让「业务配置」可以复用、让迁移不必一次性重写所有页面；但它不消除壳 / 路由 / 组件库 / 构建链的迁移工作（见 [迁移指南](/guide/migration) 与 [Vue 2 支持周期](/guide/vue2-eol)）。

---

## 9. 什么场景选、什么场景别选

### 9.1 值得优先考虑

- ✅ **中后台 / 管理系统 / 数据中台 / 内部工具** —— 这是它的本命场景
- ✅ **CRUD 页面多（经验值 ≥ 10 个）** —— 配置层的摊薄开始明显（经验判断，不是实测拐点）
- ✅ **标准 CRUD 页 + 少量非标多区块页** —— 标准页走整页 CRUD，非标页走自由组合（stack/grid/tabs + component/slot + useComposition），不必在低代码平台与手写之间二选一
- ✅ **同时维护 Vue 2 / Vue 3 或多 UI 栈** —— 同一份配置 / pageSchema 复用，按端适配；注意 **`@es-plus/vue2` 运行时与手写 Options API 兼容 Vue 2.6/2.7**；**生成器产物（整页 CRUD / 片段 / 组合）是 Vue 2.7 形状**（`defineComponent`/`ref` 来自 `'vue'`，片段默认 `<script lang="ts">`）：Vue 2.7 原生（需 `typescript:false` 或 TS loader）；Vue 2.6 需构建期 `vue$`→`@es-plus/vue2/vue26` 映射 + `typescript:false`（C 方案，es-eui `/demos/composition` 已实测运行）；无映射时 as-is 不可运行。@4 Page 缺 `components` 已修（P0）；手写 `useComposition` 在 2.6 需传 `isRef` 或 plain handle。详见 `ES-PLUS-VUE2-COMPOSITION-REVIEW.md`。
- ✅ **团队规模 3+ 人，需要统一 CRUD 规范** —— 配置驱动天然收敛
- ✅ **用 Claude Code / Cursor / Cline 等 AI 编程工具，且要求可审可改** —— MCP + 契约 + verify + eval；工具面 23 / 17 已随 2.1.0 发布
- ✅ **后端协议多样、字段不统一** —— `configTableOut` + `defineCrudService`
- ✅ **需要复杂表格交互**（跨页选择、vxe 行内编辑 / 树 / 导出、自适应高度、固定列）—— 注意 `virtual` 与 `editConfig` 的端差异
- ✅ **内网 / 离线 / 合规** —— 本地规则 + 本地 MCP / CLI 可离线；宿主 LLM 可选

### 9.2 暂时别选

- ❌ **官网 / 营销页 / Landing Page** —— 用 Element / Vuetify / Naive 等通用 UI 库
- ❌ **任意 BI 大屏 / 自由画布 / 拖拽编排 / 低代码平台** —— 组合只到 stack/grid/tabs + component/slot，不是自由画布；整页 CRUD 也不做任意布局
- ❌ **表单是绝对主体**（尤其表单数组 / 子表单 / 深层嵌套）—— Formily 类更深；ES-Plus 嵌套仅一层 `children`
- ❌ **CRUD 页面很少（如只有一两张表单 / < 5 个）** —— 配置层的间接性大于收益
- ❌ **不使用 Element Plus / Element UI / Ant Design Vue** —— 渲染端绑定是刻意的；脱离这三者就没有「同一份配置」这回事
- ❌ **需要移动端卡片模式 / 严格键盘网格 / 像素级三端一致** —— 不在当前能力内
- ❌ **想要 AI 自由生成任意界面 / 全栈应用 / 营销页** —— 用 AI 页面生成器或 coding agent 更合适
- ❌ **需要完整后台外壳**（登录 / 菜单 / 路由守卫 / 多页壳）—— ES-Plus 是库，不生成后台（可用 Admin 模板做壳）
- ❌ **Vue 2.6 项目且既不愿升级 2.7、也不愿在构建期把 `vue$` 映射到 `@es-plus/vue2/vue26`** —— 生成产物 as-is 不可运行；愿意做映射 + `typescript:false` 则走 C（es-eui `/demos/composition` 已实测）；纯手写 Options API / 运行时不受影响
- ❌ **不接受配置驱动 / 不愿意做 review 与验证** —— 配置文件成为评审对象，这个习惯要么建立，要么别引入

### 9.3 中性场景（看具体情况）

- ⚠️ **重交互的特殊业务页**（审批流编辑器、看板设计器、可视化大屏）—— ES-Plus 不擅长，但你的 CRUD 后台部分仍然可以用
- ⚠️ **已有大量 Element 自研轮子** —— 评估迁移成本，可以**渐进式 only-in-new-pages** 接入
- ⚠️ **想从其它 CRUD 框架 / 存量 SFC 迁移** —— `ingest_schema` 只吃 OpenAPI JSON / JSON Schema / TypeScript interface / SQL DDL / 样例 JSON；**不自动迁移壳、路由或存量组件**；配置可以复用，但迁移量要逐项评估（见 [迁移指南](/guide/migration)）

---

## 10. 3 步上手

### Step 1 安装

**Vue 3**：

```bash
npm install @es-plus/vue3 element-plus @element-plus/icons-vue
```

**Vue 2.7**：

```bash
npm install @es-plus/vue2 element-ui
```

> 以上安装到的是 npm 已发布版本（`@es-plus/vue3` 1.10.1 / `@es-plus/vue2` 1.7.1 / `@es-plus/adapter-antdv` 1.7.0 / `@es-plus/core` 1.6.0 / `@es-plus/shared` 2.1.0 等）；自由组合、`patch@1`、`artifact@3` 等已随 2.1.0 系列发布，见 [§7.7](#7-7-发布态-2026-12-21-已发布)。Vue 2.6 + `@vue/composition-api` 不在组合页支持范围内。

### Step 2 注册插件

```typescript
// main.ts (Vue 3)
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import ESPlus from '@es-plus/vue3'
import '@es-plus/vue3/dist/style.css'

createApp(App)
  .use(ElementPlus)
  .use(ESPlus, {
    permission: (v) => userPermissions.includes(v),  // 可选；未传时 UI 权限 fail-closed
    t: (key) => i18n.global.t(key),                  // 可选
  })
  .mount('#app')
```

### Step 3 写第一个 CRUD 页面

```vue
<template>
  <es-table v-model:data-source="data" v-model:pagination="pagination"
            :columns="columns" :options="options">
    <es-form :model="form" :form-item-list="formItems" :config-btn="btns" />
  </es-table>
</template>

<script setup>
import { reactive, ref } from 'vue'

const form = reactive({ name: '', status: '' })
const data = ref([])
const pagination = ref({ current: 1, pageSize: 10, total: 0 })

const formItems = [
  { prop: 'name', label: '姓名', formtype: 'Input', span: 6 },
  { prop: 'status', label: '状态', formtype: 'Select', span: 6,
    dataOptions: [{ label: '启用', value: 1 }, { label: '禁用', value: 0 }] },
]

const btns = [
  { name: '查询', type: 'primary', key: 'query', triggerEvent: true },
  { name: '重置', key: 'rest', triggerEvent: true },
]

const columns = [
  { prop: 'name', label: '姓名' },
  { prop: 'status', label: '状态' },
  { prop: 'operate', label: '操作', btns: [
    { name: '编辑', type: 'primary', clickEvent: (row) => edit(row) },
    { name: '删除', type: 'danger', clickEvent: (row) => del(row) },
  ]},
]

const options = {
  border: true,
  // httpRequest 收到的参数含 { formParams, pageIndex, pageSize, ... }；这里把查询值与分页一起发给后端
  httpRequest: ({ formParams, pageIndex, pageSize }) => fetch('/api/users', {
    method: 'POST',
    body: JSON.stringify({ ...formParams, pageIndex, pageSize }),
  }).then(r => r.json()),
  configTableOut: { total: 'total', tableData: 'data', pageSize: 'pageSize', current: 'pageIndex' },
}
</script>
```

**这样一份配置，就是一个带查询 + 列表 + 分页 + 操作的中后台页面。**

### 想更快？让 AI 写

```bash
claude mcp add es-plus -- npx -y @es-plus/mcp-server
```

```
> 给我加一个用户管理页面，查询姓名+状态，表格显示姓名/邮箱/状态/创建时间，支持新增编辑删除
```

AI 通过 MCP 协议拿到 ES-Plus 的 Schema，生成配置与代码，写入文件并注册路由。**你仍然要 review、编译、运行测试**；需要增量修改时用 `read_page` → `patch_config` → `verify_artifact`（2.1.0 工具面；发布态见 [§7.7](#7-7-发布态-2026-12-21-已发布)）。

### 两条主线与完整示例（站内入口）

- `/two-routes`：两条主路决策表、最小代码对照、完整示例对照、边界
- `/demos/crud`：整页 CRUD 完整故事（配置 → Page.vue → IR → artifact → patch → verify）
- `/demos/composition`：组合工作台（生成式 composition@4 + 手写 `useComposition` + debug + verify）
- `/capabilities`：37 项能力地图（verified / partial / roadmap / not-supported）
- `/guide/ai-delivery`：AI 可验证交付闭环、契约表、eval 四口径与发布态
- `/guide/composition`：组合指南；`/advanced/use-composition`：手写运行时

---

## 资源链接

- **文档站**：<https://main.esplus-ai.com/>
- **Playground（在线配置演练）**：[站内 /playground](/playground)
- **AI 工坊（本地规则 / 可接宿主的 AI CRUD 演示）**：[站内 /ai-crud](/ai-crud)
- **两条主线**：站内 `/two-routes`、`/demos/crud`、`/demos/composition`
- **npm 包**：
  - [@es-plus/vue3](https://www.npmjs.com/package/@es-plus/vue3)
  - [@es-plus/vue2](https://www.npmjs.com/package/@es-plus/vue2)
  - [@es-plus/core](https://www.npmjs.com/package/@es-plus/core)
  - [@es-plus/mcp-server](https://www.npmjs.com/package/@es-plus/mcp-server)
  - [@es-plus/cli](https://www.npmjs.com/package/@es-plus/cli)
- **GitHub**：<https://github.com/liujiaao/es-plus>
- **更新日志**：<https://github.com/liujiaao/es-plus/releases>
- **迁移指南**：[站内 /guide/migration](/guide/migration)；[v1.4 迁移源文件](https://github.com/liujiaao/es-plus/blob/master/docs/migrate-v1.4.md)

---

## 结语：组件库的下一站

2014 年 Element 1.x 发布，让 Vue 生态有了第一个工业级 UI 库。  
2020 年 Element Plus 上线，让 Vue 3 中后台开发有了标准答案。  
2024 年 MCP 协议诞生，让 AI 真正能「读懂」代码库。

下一阶段的竞争，**不是 prop 多不多、样式好不好看**，而是：

- 能不能让 AI 写出**可审、可改、可验证**的页面，而不是看起来对的代码；
- 能不能让一份配置在**多个 Vue / UI 栈**上成立，且把差异讲清楚；
- 能不能把团队的横向需求收口到配置层，并让「生成 → 修改 → 验证 → 回归」可复跑。

ES-Plus 选择把这三件事做成可复跑的工程约束，同时也把边界写清楚：**不做后台壳、不做任意画布、不做表单数组、不保证业务正确率**。知道它不做什么，和知道它能做什么一样重要。

**Star、Try、Feedback**：<https://github.com/liujiaao/es-plus>

---

<small>本文档版本对应（2026-12）：Vue3 1.11.0 / Vue2 1.8.0 / AntDV 1.8.0 / Core 1.7.0 / Shared 2.2.0 / CLI 2.2.0 / MCP-Server 2.2.0。master 未发布（2.2.0 准备中），npm latest 仍为 2.1.1 批次；版本与工具面见 §7.7。所有引用的源文件链接均指向当前仓库 master 分支。</small>
