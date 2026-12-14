---
"@es-plus/core": patch
---

S15：Playground 三站化（主站加 EsCrudPage 选项卡，两子站 iframe 嵌入）。

## 缺陷

计划要求 Playground 三站可用：主站加 EsCrudPage 选项卡、子站嵌主站 iframe 并传 `renderer`。
此前：主站 Playground 只演示 `es-form` / `es-table` / `useDialog` **三个单组件**，
两子站**根本没有 Playground 页**。

单组件演示看不出本库最核心的卖点：**查询表单 / 表格 / 弹窗之间的联动**。

## 交付

### 主站 `Playground.vue`
- 第 4 个选项卡 **EsCrudPage**：整页 CRUD 演练（查询表单 + 表格 + 行操作），
  配置用 monaco 编辑器可改、可应用/重置，并给出**具体 JSON 错误位置**；
- 演示数据走**内存 httpRequest**（不接后端），照抄读者自己换成真接口即可；
- 关键配置点 `configTableOut: { tableData: 'data', total: 'total' }` 显式写出 ——
  EsTable 没有这个映射就**不会猜**响应里哪个是数组（`core/request.ts` 的 `mapConfigTableOut`
  直接返回空），这也正是上线检查清单里「必须配」的一项；
- 读 `?renderer=antdv|vue2`，在标题下提示「你从 X 端过来 —— 演练场运行在 Vue 3 + Element Plus 上，
  但配置完全一致（三端通用）」。

### 两子站
各新增一页（`es-pc` 的 `PlaygroundPage.vue`、`es-eui` 的 `playground.vue`）：
iframe 嵌主站 `https://main.esplus-ai.com/#/playground?renderer=<本站 key>`，
并写明「配置三端通用、运行时在 Element Plus 侧」——避免读者误以为本站教程只适用一端。
路由（`/playground`，标 `duplicate: true`）+ 导航入口（es-pc 侧栏、es-eui 顶栏）都补齐，
`check-nav-coverage` 通过。

## 三个「构建不报错、只有浏览器能发现」的问题

1. **EsCrudPage 的 props 猜错**：我按直觉写了 `:config` / `:mock`，真实是
   `schema` / `httpRequest` / `autoLoad`。
2. **schema 键名猜错**：写了 `tableOpts`，真实是 `tableOptions`；且 `columns` 是**必填**。
   结果表格渲染 0 行，vite 构建完全正常（模板只引用变量名）。
3. **不配 `configTableOut` 就不显示数据**：组件刻意不猜响应结构，`tableData` 映射缺了就返回空。

每一次都是「构建绿、页面空」。修正后浏览器实测 4 行订单数据、配置编辑器在位、`pageerror` 为 0。

## 守卫（并入 `check-site-pages`）

- 主站 Playground 必须有 `es-crud-page`、必须用 `.query.renderer` 读来源、
  **不得**用 `window.location.search`（hash 路由下取不到）；
- 两子站页面必须有 `<iframe>`、`?renderer=<本站 key>`、且写明「三端通用」。

反向验证四方向：去掉 `renderer=` / 去掉「三端通用」/ 去掉 EsCrudPage 选项卡 /
改用 `location.search` → 全部 exit 1；还原 exit 0。

> 反向验证本身也修了两次：R1 第一次没红是因为我 `replace` 只改了**注释里**的第一次出现
> （脚本里的还在）——守卫报绿是**正确的**，是我注入错了；改用 `replaceAll` 才成立。
> R3 第一次没红是因为只删了 radio 按钮、面板里的 `activeComponent === 'es-crud-page'` 还在。

## 连带修复

加了两站新页面后 `check:feature-coverage` 报「站点台账与磁盘不同步」→
重跑 `sites:coverage:gen`（es-eui 103 / es-pc 136 例，合计 239，映射 145）。
