---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
"@es-plus/mcp-server": patch
---

守卫加固第二批：类型文本比对、文档数字绑定、pre-commit 快速门禁。

## G5：`check:type-exports` 不再跳过非对象类型（24 处 → 0）

此前「两端都不是对象」（联合 / 工具类型）直接 `aliasSkipped++` 跳过 —— **24 处类型
因此在三端之间完全没有被比对过**：`EsButtonSize`、`EsTableSize`、`EsButtonType`、
`ModelData`、`RenderFn`、`AnyVNode`、`FormType`、`ColumnFilterMode`、`DialogCallOptions`。

这不是理论风险：`FormType` 是 16 个字面量的联合，漏一个就是「换 import 路径即编译错」；
`DialogCallOptions` 在 vue3 与 antdv **各写了一份**本该从 core 再导出的联合。

现在改为比对**归一化后的类型文本**（抹掉空白/引号风格/行尾分号等纯排版差异），
并新增：`ALIAS_EQUIVALENTS` 登记表（语义等价时的唯一合法出口，必须写理由）、
登记表过期检测、`aliasUnresolved`（取不到类型右侧时判红而不是装作比过了）。
反向验证：删掉 vue3 `DialogCallOptions` 的一个联合成员 → 守卫精确报出
`core: DialogModalOptions|DialogDrawerOptions / 本端: DialogModalOptions`。

顺带修掉一个真实缺陷：`viaCore` 分支（从 core 再导出的端）此前不返回 alias，
导致新的比对路径拿到 `undefined`。现在它回填 core 的那一份。

## G10：新增 `check:doc-numbers`

`check:readme` 只绑了 5 类数字，其余手写数字**没有任何守卫**。审计实测的漂移已经
发生过（`tools/index.ts` 注释写 generate_crud 80.9 KB、实际 132.3 KB；架构文档写
语料 188 条、实际 227；写 front-door 12 工具、实际 13）。

现在把「文档数字」与「可计算事实」做相等性断言：工具数（full / front-door）、
`tools/list` 体积（UTF-8 字节，与 `check-surface-budget` 同口径）、契约类型数、
formtype 数、AI 语料规模。锚点命中不到也判红（文案被改写 MUST 同步守卫，
否则守卫守的是一句已不存在的话）。反向验证：把 README 的「19 个工具」改成 17 → 红。

## G12：pre-commit 加 lint + 受影响包的 typecheck

此前本地提交只查 lockfile，什么都不跑；完整 159 步要 100+ 秒且依赖三站安装，
结果大家直接 `--no-verify`。现在只跑两件便宜且高频的：eslint（仅改动文件、秒级）
+ 改动包的 tsc（单包十秒级）。完整守卫仍只在 CI。
