---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：`formtype: 'Upload'` 在 vue3 / antdv 渲染成不可点击的空控件（D2）。

`ElUpload` / `AUpload` 的**可点击区就是它们的默认插槽**。vue3 与 antdv 的渲染分支只在
调用方给了 `triggerRender` 时才挂插槽 —— 于是按文档写 `{ prop: 'avatar', formtype: 'Upload' }`
得到的是一块看不见、点不到的区域：配置合法、零告警、校验也照常，用户只会觉得「上传坏了」。
vue2 端一直有默认「选择文件」按钮，三端因此行为不一致。

- vue3 / antdv 补默认触发器（`el-button` / `a-button`，primary + small），
  `picture-card` 模式落到 `trigger` 插槽、其余落 `default`（ADV 无 `trigger`，落 `default`）；
- 文案走新增的内置字典键 `selectFile`（zh: 选择文件 / en: Choose file）——
  顺带把 vue2 里写死的「选择文件」也收进字典，英文宿主不再拿到中文按钮；
- 文案从**包内** locale 桥取（`../locale`），`configureEsPlus({ locale })` 后按钮文案会跟着重算。

## 同时：D11「数组路径校验失效」经实测**不成立**，已从缺陷清单更正

审计把这条列为【推断】（依据是 vue3 模板 `:prop="item.prop"` 原样透传、而 antdv 写了
`toAdvNamePath`）。真实浏览器实测：`user.name` 与 `list[0].code` 的必填校验在三端**都生效**
（页面真的出现了「请输入姓名」「请输入编码」两条错误文案）。因此不做「修复」，只补用例钉住。

## 测试

`__tests__/e2e-runtime` 新增 `tests/form-parity.spec.ts` 与三端 fixture 区块（D2 + D11），
6 条用例跑在真实 Element Plus / Element UI / Ant Design Vue 上。

反向验证：撤掉 vue3 的默认触发器并重构建 → D2 用例在真实浏览器里红（`toBeVisible() failed`）。

> 途中两次单测探测给出相反结论（一次 `wrapper.vm.validate` 不存在、TypeError 被 catch 当成
> 「拦住了」；一次连扁平字段都不校验）—— 这正是「必须用真实浏览器判定」与「探针要自证」的
> 实例，已在 spec 头注里记下。
