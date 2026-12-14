---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：`formatConfigOut` 三份副本收敛（D8 第二批）。

## 为什么第一批没动它

`formatConfigOut` 和 `checkQueryFields` 不同：它**不是纯函数** —— 三端那份直接往组件
ref（`tableData` / `paginationConfig` / `showPagination` / `hasRequested`）里写。而 core
的同名函数走**内部** `listData` 约定、只返回映射结果。所以「core 版可复用」在这条上
本来就不成立，硬换会打断响应式写入。

## 收敛方式：纯映射下沉，落地层留在各端

新增 `core` 的 `mapConfigTableOut(row, configTableOut, keyList)`（**纯函数**），逐条对齐
三端原语义：

- 响应本身是数组且要 `tableData` → 整段作为列表，`total` 取长度（早先数组响应会得到空表）；
- 取值优先 `row[mapped]`，缺失时回落 `findValueByKey` 深度查找；
- `tableData` 强制数组；其它字段数字直通，否则 `parseInt` 失败为 0；
- 只提取**被要求（keyList）且被映射**的键，避免把未映射字段写成 0。

三端的本地函数改成薄层并**改名 `applyConfigOut`** —— 名字如实表达「把映射结果落到 ref」，
不再是「又一份漏斗实现」。它保住了各端**无法共用**的差异：

- vue3：`showPagination` 可直接赋值（返回 total 就点亮分页器）；
- vue2：累积后**一次性替换** `paginationConfig.value`，避免逐键 setter 触发多轮渲染；
- antdv：`showPagination` 是**只读 computed**（由 total 推导），不赋值。

## 守卫棘轮真的降了

`check-request-single-source` 的 `ALLOW` 删掉 3 条 `formatConfigOut`，
`DEBT_MAX` 6 → **3**，输出从「6/6 条」变成「3/3 条（仅 `queryTableListMethod` ×3）」。
棘轮的价值就在这里：收敛必须伴随登记下调，否则守卫会因「登记多余」而红。

## 测试

- `packages/core/__tests__/request-d8b-map.spec.ts` 10 条（数组快路径、深度回落、
  非数组退化、非法值 0、数字直通、keyList 过滤、未映射键不写、空映射不提取）；
- 端到端（映射真的落到 DOM）复用既有 golden 用例 `generated-runtime.spec` 的
  `31-inventory-response-map`（配置正是 `{ tableData:'list', total:'totalCount' }`，
  断言渲染行数）—— 重构前后都绿，说明行为等价。**没有**再写一条脆弱的 httpRequest
  装配用例去重复验证同一件事（试过：组件里驱动漏斗的成本高且易受装配细节影响）。

反向验证：让 vue3 落地层「拿到映射但什么都不写」→ `generated-runtime` 8 条红，
其中映射断言精确报 `configTableOut 应把 list 映射到 tableData（否则这里恒为空）`。
