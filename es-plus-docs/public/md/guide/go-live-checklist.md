---
title: '上线检查清单'
route: '/guide/go-live-checklist'
canonical: 'https://main.esplus-ai.com/guide/go-live-checklist/'
source: 'es-plus-docs/src/docs/go-live-checklist.md'
type: 'guide'
---
# 上线检查清单

> 这份清单回答一个问题：**我们的项目用 ES-Plus 写完、准备上线了，有没有漏配的东西？**
> 每一项都写明「不配会怎样」，以及「怎么自查」。全部配完，再上线。

清单分四类：**必须配**（不配会静默出错）、**按场景配**、**部署相关**、**上线前跑一遍**。

---

## 一、必须配（不配会静默出错）

### 1. 全局请求实例 `httpRequest`

ES-Plus 的表单/表格/CRUD 都会发请求（下拉选项、列表、详情、提交）。不配置时走内置的
"无请求"路径 —— 页面能渲染，但**数据永远为空、提交不会真的发出**，且控制台不一定报错。

```ts
import { configureEsPlus } from '@es-plus/core'

configureEsPlus({
  httpRequest: async ({ url, method, params, data }) => {
    const res = await myAxios({ url, method, params, data })
    return res.data // 返回什么、内部怎么取，见「返回值约定」
  },
})
```

**自查**：随便打开一个带远程下拉的页面，看是否真的发出了请求（Network 面板）。

### 2. 返回值约定与 `configTableOut`

表格拿到接口响应后，要知道**列表数据在哪、总数在哪**。默认按 `listData` / `total` 取；
如果后端字段不同，用 `configTableOut` 显式映射：

```ts
const tableOptions = {
  configTableOut: {
    tableData: 'records', // 列表数组的**字段名**（不是点号路径）
    total: 'totalCount', // 总条数的字段名
  },
}
```

取值规则是「先按**平铺字段名**取，取不到再**按字段名递归查找**」，所以响应嵌套
（`{ data: { records, totalCount } }`）也能匹配 —— 但**不能写点号路径** `'data.records'`，
那样会当作一个完整的字段名去找。

`configTableOut` 是**部分可用**的：只映射 `tableData` 也能工作，`total` 仍按默认字段找。
但**给了空对象 `{}` 会报错**（它等价于"我什么都没映射"，容易被误当成"用默认值"）。

**自查**：分页器上的总条数是否正确（这直接反映 `total` 有没有取对）。

### 3. 权限函数

按钮/列的权限判断若不接，`v-permission` 类判据会退化为"全部可见" ——
**不会报错，但越权入口会暴露在界面上**。

```ts
configureEsPlus({
  checkPermission: (code) => userStore.permissions.includes(code),
})
```

**自查**：用无权限的测试账号登录，确认该隐藏的按钮真的不见了。

### 4. 语言与 locale

- 内置文案（"暂无数据""请输入"等）跟随 `configureEsPlus({ locale })`；
- **UI 库自己的文案**（分页器、日期选择器）由各自的库控制，需要单独配置：
  - Vue 3 + Element Plus：ES-Plus 的 `EsForm` 会自动 `provide` 语言上下文，通常无需额外配置；
  - Ant Design Vue：同上，`EsForm` 会提供；
  - **Vue 2 + Element UI：本库无法代为注入**（该库的 locale 是全局单例）。
    请在入口自行配置 `Vue.use(ElementUI, { locale: en })`，或用本库的
    `elementLocaleApply` 钩子对齐。

**自查**：切换英文后翻一页表格，看分页器与空状态文案是否都是英文。

---

## 二、按场景配

### 5. 大数据量：分页策略

数据超过几千行时，默认的"前端全量分页"会明显卡顿。三种做法，按需选：

| 场景 | 做法 |
| --- | --- |
| 后端已分页 | 直接由 `httpRequest` 请求当前页（默认行为） |
| 数据一次性返回但量大 | 开 `localPagination` 让表格自己切片，避免一次渲染上千行 |
| 十万级以上、需要虚拟滚动 | 切引擎：`tableOptions.engine: 'vxe'`（antdv / vue3 均支持）；Vue 3 另有 `engine: 'virtual'` |

**自查**：把 `pageSize` 调到 100，滚动是否仍然顺畅。

### 6. 弹窗高度与内容

弹窗正文的高度由视口计算；若正文很长，确认 `maxHeight` 符合预期，避免出现"弹窗比屏幕高、
按钮点不到"的情况。宿主自己的 `appendTo` 目标元素要真实存在。

### 7. 跨页选择

要跨页累加选中，必须配 `rowkey`（行唯一键）。不配时选择会退化为单页，
**不会有任何提示**。删除数据后建议调用 `removeSelection(keys)` 精确剔除，
而不是 `clearAllSelection()` 把用户的其它勾选一起清掉。

**自查**：勾选第 1 页两行 → 翻到第 2 页再勾一行 → `getSelectionRows()` 应返回 3 行。

---

## 三、部署相关

### 8. SSR（服务端渲染）

| 能力 | SSR 可用 |
| --- | --- |
| `EsForm` / `EsTable` / `EsCrudPage` 等**声明式**组件 | ✅ 可渲染，水合后交互正常（具体仍受 UI 库 SSR 能力约束） |
| `useDialog()` 等**命令式** API | ❌ 仅客户端（需要 `document`） |

> **antdv 注意**：Ant Design Vue 4 的 CSS-in-JS 组件在无 window/document 的 Node 环境里会由上游库抛错；`@es-plus/adapter-antdv` 组件自身已做 window 保护并有隔离测试，但完整 antdv SSR 请按上游版本实测，或把相关区块放到客户端。

命令式 API 如果在 SSR 期被调用，会抛出带修法提示的错误，而不是裸 `ReferenceError`：

```
[@es-plus] `useDialog()` 只能在浏览器端调用：服务端渲染（SSR）时没有 document。
```

**做法**：把 `useDialog()` 的调用放进 `onMounted()` 或用户事件里。

### 9. 静态资源的 base 路径

如果站点部署在子路径（`https://example.com/admin/`），确认构建工具的 `base` 配置正确，
否则动态 import 的按需 chunk 会 404。

---

## 四、上线前跑一遍

在接入方仓库里加一条脚本，至少包含：

```bash
# 1. 配置能通过校验（会指出缺哪个键、该怎么改）
npx -y @es-plus/cli validate ./src/crud-config.json   # 参数是 JSON 配置文件

# 2. 类型检查通过
npm run typecheck

# 3. 关键页面在真实浏览器里点一遍（排序 / 选择 / 分页 / 提交）
npm run test:e2e
```

第 1 条尤其值得放进 CI：ES-Plus 的配置错误会在**运行期**才暴露，
`validate` 能在提交前把它们变成可读的错误信息（含"改法"提示）。

---

## 还是出问题了？

- **三端表现不一致** → 查[三端差异登记](/guide/comparison)，或提 Issue 时标注"三端不一致"；
- **AI 生成的配置跑不起来** → 附上生成的 JSON，用 `validate` 复现；
- **文档写的和实现不符** → 直接提 Issue 标注"文档错误"，附最小复现。

反馈时请附：**包与版本、渲染端（vue3/vue2/antdv）、最小配置 JSON、期望与实际**。
这四样齐了，绝大多数问题能一次定位。
