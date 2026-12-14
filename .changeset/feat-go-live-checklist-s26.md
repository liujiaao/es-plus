---
"@es-plus/core": patch
---

阶段 4 第一项：新增「上线检查清单」页（WP-S4 / S26）——直接回应"无后顾之忧"。

## 为什么先做这一页

用户原始诉求里最实际的一条是：**"让开发者简单快速上手、无后顾之忧"**。
前面二十多轮修的都是"能力本身对不对"，而这一页回答的是"我用完了、要上线，还差点什么"——
它是全部修复的**出口**，也是唯一能把散落在各文档里的上线前提收拢到一处的位置。

## 内容（每条都对照源码核过，不写没根据的话）

四类：

1. **必须配**（不配会静默出错）：全局 `httpRequest`（不配则数据永远空且不报错）、
   返回值映射 `configTableOut`（含"为什么 `{}` 是错误配置"）、权限函数、locale。
2. **按场景配**：大数据量三档策略（后端分页 / `localPagination` / `engine: 'vxe'`）、
   弹窗高度、跨页选择必须配 `rowkey`（不配静默退化为单页）。
3. **部署相关**：SSR 能力边界（声明式 ✅ / `useDialog` ❌，附我们刚加的明确报错文案）、
   子路径部署的 `base`。
4. **上线前跑一遍**：`npx -y @es-plus/cli validate ./config.json`、typecheck、关键路径 e2e。

最后附"还是出问题了"的反馈模板（包与版本 / 渲染端 / 最小配置 JSON / 期望与实际）。

## 写作中改掉的三个错误（都是"文档与实现不符"）

1. 我把 `configTableOut` 写成点号路径 `{ tableData: 'data.records' }` ——
   实现是「先平铺字段名、再**按字段名递归查找**」，**不支持点号路径**。已改正并写明规则。
2. 我写 `npx es-plus validate` —— 守卫指出**包名是 `@es-plus/cli`**，`es-plus` 只是 bin 名，
   `npx` 需要包名。已改为 `npx -y @es-plus/cli`。
3. `validate` 的参数是 **JSON 配置文件**，不是 `.ts`。已改正。

第 1 条特别值得记：这类错误正是审计里"文档宣称 vs 实现不符"那一类缺陷，
如果我自己写文档时不逐条核实现对，等于又制造一条。

## 接线与验收

- 注册：`doc-meta`（标题）+ `doc-registry`（正文）+ 侧栏入口 + 中英 i18n（`sidebar.goLiveChecklist`）；
- 生成物：`npm run sitemap:gen`（50 条）、`npm run llms:gen`（33 个镜像）、`npm run prerender:gen`（28 页）；
- 浏览器验收：新增 `__tests__/e2e-runtime/tests/stage4-sites.spec.ts` ——
  打开 `/#/guide/go-live-checklist` → h1 在 → 正文含 `httpRequest`/`configTableOut` →
  侧栏有入口且**不是裸 i18n key**。

## 两个已踩并记入注释的坑

1. **主站是 hash 路由**：正确地址 `/#/guide/go-live-checklist`；写成 `/guide/...` 会落到别的页，
   h1 一直等不到，整条用例超时。
2. **dev server 看不到预渲染产物**：预渲染新鲜度归构建期守卫（`prerender:gen` + 一致性链），
   不要在浏览器用例里假装验证。
3. 还有一次真实事故：我给侧栏加的图标 `Finished` **没进导入**（我的脚本先插入用法、再判断
   "文件里是否已含 Finished"，判断自然为真，于是跳过了导入）——
   浏览器里 `ReferenceError: Finished is not defined`、整页空白。
   这类错误在构建期不报，只有真浏览器能抓到，也说明这条 e2e 用例值得存在。
