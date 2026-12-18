---
"@es-plus/shared": minor
"@es-plus/core": minor
"@es-plus/mcp-server": minor
"@es-plus/vue2": minor
---

feat(vue2): P0+C — Vue2 组合兼容（Vue 2.6 映射 + Vue 2.7 原生）

- shared：@4 Vue2 Page 注册 `components`（片段 + component；重名结构化拒绝）；Vue2 target 产物 warning（2.7 形状 + TS + 2.6 映射提示）；`VUE2_TARGET_WARNING` 导出。
- mcp-server：`generate_composition` 页面 target 向未显式声明 target 的节点 intent 继承（parse 前注入；显式冲突仍报错）；target 描述修正；tools/list 快照更新。
- core：`useComposition` 新增 `isRef` 选项（Vue 2.6 `@vue/composition-api` sealed ref 解包；默认 `__v_isRef` / plain handle 行为不变）。
- vue2：新增 `@es-plus/vue2/vue26` host shim 子路径（默认导出真实 Vue 运行时 + 命名导出取自 `@vue/composition-api`；2.6 自动安装 polyfill；2.7 原生安全）；README 补 C 映射用法。
- 站点/文档：es-eui 保持 Vue 2.6，`vue$`→`@es-plus/vue2/vue26` + `typescript:false` 新增 `/demos/composition` 映射运行实例；Vue 2.7 生成页真挂载 e2e；compat/能力地图/why/comparison/migration/README 口径更新（as-is 2.6 不可运行；C 映射已实测；2.7 原生；能力行仍 partial）。
