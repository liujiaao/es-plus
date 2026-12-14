---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：多级表头只渲染两层（D3）与 antdv 静默忽略函数式 `spanMethod`（D4）。

## D3：多级表头改为自递归，层级不再是常量

README 的示例是三层（基本信息 → 地址 → 省份/城市），而 vue3 / vue2 的 `column-item`
手写了**两层**：内层 `el-table-column` 不再看 `item.groups`。于是第三层被**静默丢弃**
—— 不报错、不告警，只是列不见了。vxe 引擎与 antdv 端都递归到 N 层，所以同一份配置
换个引擎/换个渲染器就少一列。

- vue3：`column-item.vue` 自己渲染自己（额外挂一个普通 `<script>` 块导出 `name`，
  因为 `<script setup>` 在 Vue 3.2 里没有 `defineOptions`）；
- vue2：Vue 2 的模板解析不按文件名自引用，用 `beforeCreate` 把 `$options` 注册进本地
  组件表（Vue 2 的标准自递归写法）。

## D4：antdv 支持函数式 `spanMethod`

`spanMethod` 是 Tier-3 逃生舱（任意闭包），el-table / Element UI 直接支持；a-table 没有
`span-method` prop，但可以用逐列 `customCell(record, rowIndex) => ({ rowSpan, colSpan })`
承载同一语义。此前 antdv 只实现了声明式 `mergeConfig`，函数式**被静默忽略**。

- core 新增 `normalizeSpanResult()`：数组 / `{rowspan,colspan}` / `{rowSpan,colSpan}`
  三种形态统一归一化；非法值按「不合并」处理且**不抛错**（它是渲染期代码，抛错会打掉整表）。
- antdv 在列适配阶段把 `spanMethod` 翻译成 `customCell`，并把 a-table 的列形状补成
  `{ prop, label }`，让同一份 `spanMethod` 在三端都能读懂 `column.prop`。
- 与 `mergeConfig` 并存时**显式 spanMethod 优先**并告警 —— 与 vue3 同规，不静默覆盖。

## 测试

- core 单测 6 条（三种返回形态 + 非法值不抛错 + 字符串数字）；
- vue3 单测 3 条（三层表头的第三层叶子列出现在表头与表体；两层写法回归）；
- adapter-antdv 单测 4 条（`customCell` 的 rowSpan/colSpan；无 spanMethod 时不注入；
  `mergeConfig` 回归）；
- e2e 2 条 × 三端（D3 三层表头、D4 `rowspan=2` 且被合并格真的消失），跑在真实
  Element Plus / Element UI / Ant Design Vue 上。

**反向验证**：还原成两层表头 → `expected '基本信息姓名地址' to contain '省份'`；
禁用 antdv 的 spanMethod 分支 → `expected 'undefined' to be 'function'`。

> 途中记一笔：先在 e2e 层做 D4 的反向验证没生效 —— Playwright 的 `reuseExistingServer`
> 复用了仍带旧 dist 的 dev server。结论是**浏览器级反向验证必须确认产物是新的**，
> 不能只看「跑通了」。因此 D4 的反向验证改在单测层做（不经过 dev server 缓存）。
