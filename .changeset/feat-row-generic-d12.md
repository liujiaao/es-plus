---
"@es-plus/core": minor
---

D12（可增量部分）：行泛型类型辅助 `TableColumnOf<Row>` 等 5 个类型。

## D12 的两半，本轮做哪一半

D12 原文：「无 formtype 判别联合、无行类型泛型」。核实后两半的可行性差别很大：

### 不能在本轮正确完成：formtype 判别联合

判别联合的前提是「每种 formtype 接受哪些字段」有一份**权威清单**。核实结果：

- `form-item.schema.json` 只有 `formtype` 的**枚举**（17 个值），**没有任何 `if/then`/`allOf`
  按类型分叉**（唯一的 `oneOf` 是 `width` 的 number|string）；
- `props` / `attrs` 是 `additionalProperties: true`（透传给底层组件），本来就不按类型收窄；
- `formtype` 在 **144 个文件、1490 处**被引用。

要正确做这件事，得先**新建**一份「formtype × 各端可用字段」的数据源——那是 17 种类型 ×
三端 UI 库的字段语义表，属于设计与数据编写工作，不是类型重构。凭印象写会把错规则编码成
「类型安全」，比没有更糟。计划也把它列为**破坏性变更**（需 minor + 兼容别名跨版本）。
因此本轮**不做**，并把阻塞条件写清楚（见 changeset 末尾）。

### 本轮完成：行泛型（加法式，零运行时成本）

新增并由 `@es-plus/core` 导出：

| 类型 | 作用 |
| --- | --- |
| `AnyRow` | 未提供泛型时的默认行形状 |
| `RowPath<Row>` | 列 `prop`/`key` 的合法值：Row 的键，或**至多两层**的点路径 |
| `TableColumnOf<Row>` | 与 `TableColumn` 结构相同，只收窄 `prop`/`key`，并把 `formatter`/`render`/`groups` 的行参数换成 `Row` |
| `TableQueryResultOf<Row>` | `httpRequest` / 分页返回：`data: Row[]` |
| `TableSelectionOf<Row>` | 选中项：`selectedRows: Row[]` |

关键取舍：**没有**给 `TableColumn` 加必填泛型参数。它在 144 个文件、1490 处被引用，
加了会让所有手写配置与生成器产物一起变红；计划要求破坏性变更走 minor + 兼容别名。
新类型默认泛型是 `AnyRow`，**既有代码零改动**（core `tsc --noEmit` 与 675 条测试全绿）。

## 为什么不能做在组件层（SFC 泛型）

`<script setup generic="Row">` 需要 Vue **3.3+**；本仓三个渲染包声明的都是 `vue: ^3.2.0`。
所以「行类型」只能以类型辅助形式提供，由用户在页面里显式应用（运行时零成本）。

## 类型测试抓到的两个真问题（都改了实现，不是改测试）

1. **约束写错**：`Row extends Record<string, unknown>` 会**拒绝普通 interface**
   （`interface Order { id: number }` 没有索引签名）→ 改成 `Row extends object`。
   第一版就是这么写的，测试当场报 `Index signature for type 'string' is missing`。
2. **`RowPath` 没有收窄**：第一版是 `` (keyof Row & string) | `${string}.${string}` ``，
   等于放行**任意**点路径 —— 测试里 `'nope.nope'` 能通过，正好证明它什么都没守住。
   改成按 Row 结构递归的两层路径后，`user.name` 通过、`nope.nope` 报错。
   已知边界：深于两层的路径不在收窄内，可用未收窄的 `TableColumn` 作为逃生口（已在注释写明）。

## 验证

- `packages/core/__tests__/row-generic.types.spec.ts`：3 个用例、9 条 `@ts-expect-error`，
  由 `npm run typecheck -w @es-plus/core` 真实检查（vitest 不做类型检查，故同时有运行时断言）；
- core `tsc --noEmit` 通过；core 单测 **675**（+3）；
- `check:consistency` **178/178**。

## formtype 判别联合的阻塞条件（留给后续）

1. 需要新建「formtype × 三端可用字段」的单源数据（建议放在 `packages/shared` 的契约里，
   由 `contract:sync` 生成到 core，与 `VALID_FORM_TYPES` 同一条链路）；
2. 需要一次破坏性变更窗口（minor）：`FormItem` 收窄为判别联合 + 保留旧类型别名；
3. 需要先补齐三端字段差异的事实（Element Plus / Element UI 2.x / Ant Design Vue 各自支持什么），
   否则类型会把错的约束固化。
