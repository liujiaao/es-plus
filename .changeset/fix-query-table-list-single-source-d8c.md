---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：`queryTableListMethod` 三份副本收敛到 core（D8 第三批，D8 收官）。

## 缺陷

三端各写一份请求漏斗（vue3 92 行 / vue2 101 行 / antdv 86 行），**算法完全一致**，
差异只有「怎么解包响应式值」（`toRaw(unref(x))` vs 普通对象）。core 里那份
`queryTableListMethod` 不可复用：它没有序号淘汰、没有 hooks、没有 settle 归一、
请求函数回落链也不同。这正是审计说的「请求漏斗三份副本，core 版不可复用」。

## 收敛

core 新增 `runQueryTableList(ctx)` —— 三端唯一的请求漏斗，包含四条**曾经出过故障**的行为：

1. **排序参数在漏斗内合并**：首屏 / 翻页 / 边界回退 / 表头重取四个构造点因此行为一致；
2. **序号淘汰**：每次调用同步自增序号，只有最新序号的响应被采纳；
3. **被淘汰的请求不得收起 loading** —— 否则会清掉仍在途的最新请求的加载态；
4. **空/非对象响应归一为 `{}` 后仍调用 `success`** —— `httpRequestInstance` 的 Promise
   只在 success/fail 里 settle，漏掉会让表格加载**永久挂起**（代价：204 被视为空列表）。

框架无关：core 不 import 任何 Vue API，响应式解包由调用方做（`formData` / `apiParams` /
`sortState` 传进来时已是普通值）。三端的本地函数缩成 25–27 行的薄调用，改名
**`requestTableList`** —— 名字如实表达「解包 + 交给 core」，不再冒充一份漏斗实现。

## 守卫棘轮归零

`check-request-single-source` 的 `ALLOW` 清空、`DEBT_MAX` **3 → 0**；
`runQueryTableList` 加入受保护单源清单（谁再在渲染器里重写它就红）。
输出变成「已知债务 0/0 条」。

## 测试

- core `request-d8c-runner.spec.ts` 12 条：payload 拼装（params/formData/model/headers/options）、
  `actionUrl` 优先、两条同步配置错误（`no url/apiParams configured` / `no httpRequest configured`
  且 `isCurrent=true` + 收起 loading）、三级请求函数回落、序号淘汰下旧响应 `isCurrent=false`、
  空响应 settle、数组响应原样交回、抛错透传、`beforeRequest`/`afterResponse` 钩子。
- 既有三端单测与 e2e（82 条）全部保持绿 —— 请求漏斗是这些用例的核心路径，
  重构前后全绿是行为等价的最强证据。

反向验证：把「空响应归一为 {}」改成「不回 {} 就不调 success」→
`expected [] to have a length of 1 but got +0`（成功回调没被调用 = 加载会挂起）。
