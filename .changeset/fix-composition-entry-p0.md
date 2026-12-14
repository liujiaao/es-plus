---
"@es-plus/vue3": patch
---

P0-1（组合审计落地第一批）：文档示例可执行性 + 入门 CRUD 示例新契约 + `<EsDialog>` 组件页。

## 修的三个「最致命」文档缺陷

1. **`why-es-plus` 的假 schema**（4 处镜像）：示例里的 `api` / `fields` / `tableColumn` /
   `queryField` / `dialog` / `actions:['create']` **没有任何一个键真实存在**——头号卖点的示例
   复制后组件静默忽略，页面空白。已改为真实 `CrudPageSchema`（`formItems` / `columns` /
   `tableOptions` / `toolbarBtns` / `operationColumn` / `dialogs`），并补一句「旧 `actions` +
   `dialogFormItems` 仍兼容但已废弃」；根 `docs/` 为单源，`docs:sync` 同步到站点镜像。
2. **首个 `EsCrudPage` 示例教 deprecated 契约**：`crud-page.md` 的「最小配置」「零后端也能跑」、
   以及主站 / es-pc 的 `crud-page/Basic.vue` 仍用 `actions` + `dialogFormItems`。全部迁到
   `toolbarBtns` + `operationColumn` + `dialogs` + `dialogKey`，并用 `dialog-confirm` + `refresh()`
   把「新增/编辑入库、删除刷新」写成真正可跑的闭环（浏览器里点过）。
3. **主站没有 `<EsDialog>` 组件页**：`docs/product/components.json` 指向 `/components/es-dialog`，
   但 `component-doc.data.ts` 没有该 key —— 卡片点进去是空壳。已补 T3 六件套：
   since / reviewed / 主题说明 / 4 条 a11y 证据 / Props·Events·Slots·Expose 四张表 / 相关组件，
   并新增**第一个声明式 `<es-dialog>` 示例** `dialog/14-declarative`（v-model:visible + 默认插槽
   + configBtn + beforeClose 二次确认 + 同一份配置切 drawer）。

## 新增两条守卫（进一致性链，183 → 185 步）

- **`check:prose-schema`**：扫描面向读者的 markdown 代码块，`CrudPageSchema` 对象的顶层键必须来自
  运行时类型（从 `types.ts` 读契约，不在守卫里手抄），`actions` 必须落在 `CrudAction` 枚举内。
  反向验证：把 `api:` / `actions:['create']` 注入文档 → 红。
- **`check:crud-demo-contract`**：锁住「入门示例」这一小撮文件（3 个 `Basic.vue` + 文档前两个
  代码块），不得出现 `@deprecated` 键，且必须显式声明 `dialogs` + 按钮面。
  反向验证：注入 `actions: ['add']` → 红。
- 另强化 `check:component-catalog` 的 C 项：主站 `/components/<slug>` 的 slug 必须真的在
  `docsData` 里（此前只校验路由存在，空壳页抓不到）。

## 验证

- **一致性链 185/185**（新增 2 步全绿；`sitemap` / `llms` / `feature-coverage` / `token-references`
  已按生成物规则重生成，未手改生成物）；
- **Playwright 真实浏览器 21/21**：why-es-plus 示例含新契约、crud-page 前两段不含废弃键、
  es-dialog 页四张 API 表 + 声明式弹窗「空表单被校验拦截 / 填姓名后保存成功并关闭」、
  es-crud-page Basic 示例「新增 → 表格出现新行 → 弹窗关闭」；无本站资源失败、无未捕获 JS 错误；
- es-pc 构建通过（改写后的 `Basic.vue` 可编译）。
