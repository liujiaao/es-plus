---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：`--target` 之外的可复现性——`initTabHeight` 明确标注废弃。

三端都声明并给了默认值 `400`，但**没有任何一处读取它**（初始高度由
`options.tabHeight` / `options.height` + `heightType` 决定）。README 与组件页却仍在
「初始表格高度」一栏把它当能力宣传。

本次只做文档与类型上的诚实化：源码加 `@deprecated` 说明，文档标明「不再被读取，
下一个 major 移除」。保留声明是为了不破坏既有调用。
