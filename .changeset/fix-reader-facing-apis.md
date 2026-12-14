---
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
"@es-plus/mcp-server": patch
---

文档与守卫：删掉不存在的 EsForm `confirm` / `reset`，新增读者面 API 守卫。

EsForm **从不 emit** `confirm` / `reset`（源码里没有 `defineEmits`），但 README 的 Events
表与三站快速开始都在教 `@confirm` —— 宿主照抄过去得到的是永久静默：按钮点了、页面没反应、
也没有任何报错。按「文档服从实现」处理，删除这些示例，改为文档化真实写法
（`configBtn` 的 `click`，或 `triggerEvent` + `key: 'query' | 'rest'` 联动外层表格）。

同时修掉同一类的另两处「读者面教了不存在/已废弃的东西」：

- 快速开始与安装页仍 `import { EsPlusResolver } from 'es-plus-ui/resolver'`（v1.4 已改名
  `@es-plus/vue3`），新用户第一段复制粘贴即失败；`why-es-plus` 的示例同样；
- 站点 Playground 的 EsForm 面板绑的是 `@confirm` / `@reset`，于是「提交结果」面板
  从来不会出现。

新增 `check:reader-api` 守卫（进 `check:consistency` 的 site-docs 组）：面向读者的
markdown / 站点视图里不得出现 `from 'es-plus-ui…'` 的 import、`<es-form>` 标签上不得挂
`@confirm` / `@reset`；例外走带理由的白名单。守卫自带扫描数下限，避免改名后静默空转。
