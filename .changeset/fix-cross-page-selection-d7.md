---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：跨页选择的三处缺陷（D7）—— 新增 `removeSelection`、自动回收失效行、rowkey 不再是快照。

## 1. 新增 `removeSelection(keys)`（三端同名同义）

修前只有 `clearSelection()` / `clearAllSelection()` 这一个出口，语义是**清空全部**。
宿主删掉一行之后要么自己 filter、要么把用户的其它勾选一起清掉 —— 两者都不对。

现在可以精确剔除：`tableRef.value.removeSelection([2, 3])`，返回实际移除的行数。
`selectionsByPage` 与 `multipleSelection` 同时更新（只改后者会在下一次
`applySelectionChange` 被旧缓存**复活**）。

**实现要点**：必须同时**取消 DOM 勾选**。只改内部状态的话，那些行的复选框仍是选中态，
下一次 `selection-change` 的载荷里还带着它们，`applySelectionChange` 会把它们拼回全集 ——
实测就是「删了又复活」。反向验证过：注释掉取消勾选那一行，`removeSelection` 用例立刻红
（`Received array: [1, 2, 3, 4, 5]`，被删的 2 又回来了）。

## 2. 数据刷新后自动剔除本页已不存在的行

删一条记录再 `refresh()` 时，那行的对象仍在 `selectionsByPage` 里，
`getSelectionRows()` 继续返回它 —— 拿它去批量删除会打到 404。现在 `dataSource` 变化时
先 `pruneSelection` 再回显（顺序不能反，否则被删的行会先被勾上、视觉闪一下）。

刻意**只清理当前页**：其它页的行不在本次 `dataList` 里，跨页缓存要保留。
本页拿到**空数据**时也不清 —— 空页可能是请求失败/筛选无结果，不代表行被删。
两条不对称的取舍都写在 core 的注释里，因为「误清 = 用户勾选丢失且无提示」的代价更大。

## 3. `rowkey` / `cachePageSelection` 改为运行期读取

旧签名在 `setup()` 里传 `tableOptions.value.rowkey` —— 那是**取值那一刻的快照**。于是
`options` 异步到达（从接口取 UI 配置）时 rowkey 永远是 `undefined`，跨页选择**静默退化成
单页**；运行期改 rowkey 也不生效。三端里只有 antdv 传 getter 是对的。

现在 vue3 / vue2 也接受 `string | (() => string)`，每次判据当场读。传字符串仍可用（向后兼容）。

## 测试

- core 单测 10 条（含「删除后不复活」「其它页保留」「空页不清」「数字/字符串键等价」）；
- e2e 6 条（vue3 + antdv 真实浏览器，断言落在 `getSelectionRows()` 到底还回不返回那一行）。

`check-exposed-api` 的权威快照同步加入 `removeSelection`（三端同时新增 —— 这正是快照要求
的形态）；三站 API 文档表与 `component-doc.data.ts` 一并补齐（`check-site-api-drift` 守着）。

> vue2 的 e2e 未覆盖：其 e2e 项目跑的是 CRUD fixture，没有表格页与 `__fixture` 钩子。
> 已在 playwright 配置里显式排除并写明原因，属待补项（需要给 vue2 建一个 table fixture）。
