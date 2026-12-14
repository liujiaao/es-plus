---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

测试：三端行为矩阵第一批（操作列两种写法），并让 5 个守卫不再「空集即绿」。

## 三端行为矩阵（WP-C1 第 1 批）

`__tests__/e2e-runtime` 新增 parity fixture 与 spec：**同一份配置**在真实
Element Plus / Element UI / Ant Design Vue 上各渲染一遍，断言只落在行为上。

第一批覆盖 D1：`prop: 'operate'`（生成器 SFC 模式）与 `prop: 'action'`（AI 契约
CrudPage 模式）必须**都**渲染出行内按钮；而 `action` 不带 `btns` 时必须仍按普通
数据列显示业务值（审计日志式「操作类型」字段不能被吃掉）。

为什么必须在浏览器里跑：单测能证明 `isOperationColumn()` 返回 true，证明不了
「btns 真的变成了单元格里的按钮」—— D1 能长期存活，正是因为三层断言都止步于
「列对象上有 btns」，中间那一步没人看。反向验证：撤掉修复后该用例在真实浏览器里
变红（`expected 0 to be 3`）。

## 守卫加固（WP-G1/G2/G11）

- 新增 `scripts/lib/guard-hardening.mjs`：`requireFloor`（扫描面下限）、
  `createSkipCounter`（跳过率上限）、`--bless` 语义（必须带 `--reason`，CI 禁用）。
- 5 个「扫不到文件 ⇒ 循环 0 次 ⇒ 打印 ✅」的守卫加下限：
  `check-pc-large-data-guard`、`check-design-tokens`、`check-demo-validate-promise`、
  `check-code-block`，以及 `check-render-plan`（同一类结构）。
- `--update` 改名 `--bless`：`check-design-tokens`、`check-render-plan` 两条基线守卫
  现在**先校验理由再写盘**（此前「忘了写理由」也会把基线/快照改掉），理由与日期
  落盘到基线文件的 `blessedReason` / `blessedAt`；旧参数名被调用时直接报错并给出指引。
- `check-bundle-budget` 与 `gen-prerender --check` 从「只在合并到 master 后跑」
  前移到 PR 阶段的 docs-build job（它们需要真产物，而那里刚好构建完）。
