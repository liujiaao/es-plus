---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：请求漏斗判据三份副本且 core 版**不可复用**（D8 第一批）。附带记录一次误判与纠正。

## 缺陷

`checkQueryFields` 在 core 与三个渲染器里**各有一份**，而且它们回答的不是同一个问题：

| 位置 | 键集 | 语义 |
|---|---|---|
| core `request.ts` | total / pageSize / current / **listData** | 要求 4 键**齐全** |
| vue3 / vue2 / antdv | total / pageSize / current / **tableData** | 只要求「对象里的键都在白名单」 |

核心是**两套键**：`ConfigFormFieldOut`（内部约定）用 `listData`，用户面 `ConfigTableOut` 用
`tableData`（更早版本里叫 `listData`，所以两者长得很像但不同义）。因此 core 的
`checkQueryFields` **不能**被渲染器复用 —— 这正是审计写的「core 版不可复用」。

收敛后：

- `checkQueryFields`（内部）：文档化两套键的区别，语义保持不变（要求齐全）；
- **新增 `checkConfigTableOut`**（用户面）：三端共用，语义保持不变（允许部分映射，
  白名单外键与非空字符串校验同旧实现）；
- 导出 `CONFIG_FORM_FIELD_KEYS` / `CONFIG_TABLE_OUT_KEYS` 作为键集的唯一真源；
- 三个渲染器删掉本地副本，改用 core。

## 一次误判（值得留档）

我最初的判断是：三端本地判据「不要求键齐全」是个 bug —— 漏 `tableData` 的部分映射
会被当成完整映射原样采用，`tableData` 为 undefined → 空表。我甚至用 vue3 单测证明了
`configTableField.tableData === undefined`，然后把判据改成「要求 4 个键齐全」。

**这个"修复"是回归。** `generated-runtime.spec` 的 golden 用例
`31-inventory-response-map` 立刻变红：它的配置正是

```json
"configTableOut": { "tableData": "list", "total": "totalCount" }
```

只映射 2 个键 —— 因为**部分映射就是契约**：消费侧逐键遍历 `configTableField`，
只映射出现的键，缺失的键保持默认。我那句「`tableData` undefined」观察是真的，
但推论错了：那不是「映射被误用」，而是「这个键本来就没映射」。

已有测试抓住了它，我把判据改回按历史行为保真，并把这个过程写进测试注释与
changeset，避免后来者用同样的推理再改坏一次。

顺带修掉一个真实的小洞：判据现在拒绝**空对象**。此前 `{}` 会被判为有效并被原样采用
（什么都不映射），而 `fieldOutput` 那条调用支路没有额外的非空守卫。

## 守卫

新增 `scripts/check-request-single-source.mjs`：禁止渲染器里再出现
`checkQueryFields` / `checkConfigTableOut` / `formatConfigOut` / `queryTableListMethod`
的本地定义。已进 `check:consistency`（161 步）。

剩余的两类副本（`formatConfigOut` ×3、`queryTableListMethod` ×3）以**显式债务**登记在
守卫的 `ALLOW` 里并带棘轮（`DEBT_MAX = 6`，只许降）—— 它们是 D8 的第二、三批，
签名与回调形状差异较大（vue3 93 行 / vue2 48 行 / antdv 87 行），不适合和判据一起改。

反向验证：往 vue2 加回一份本地 `checkQueryFields` → 守卫精确报红。

## 测试

- `packages/core/__tests__/request-d8.spec.ts` 12 条（两套键集互不混用、部分映射通过、
  空对象拒绝、白名单外键拒绝、内部要求齐全）；
- `packages/vue3/__tests__/d8-config-table-out.spec.ts` 3 条（部分映射被采用、空映射回落、
  拼错的键回落）。
