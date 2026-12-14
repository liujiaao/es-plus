---
"@es-plus/vue3": minor
"@es-plus/vue2": minor
"@es-plus/adapter-antdv": minor
---

P0-2b-2（组合审计落地第四批）：`EsForm` 提交管道——`configBtn key='submit'` 的 opt-in 校验结果事件。

## 为什么（S-05）

此前 EsForm **零 emits**：`clickBtn` 里的 `await refs.value.validate()` 被注释，宿主想「校验通过才提交」只能
在每个 `configBtn[].click` 里手写 `validate()` + try/catch，三端各写一遍且写法各异；`EsForm` 也没有
`submit` / `invalid` 事件可监听。审计把它列为「校验与提交语义不在组件契约里」的核心缺口。

## 设计：opt-in，不改变既有行为

- `configBtn` 中 **`key: 'submit'`** 的按钮启用内建提交管道（与既有 `key: 'query' / 'rest'` + `triggerEvent`
  的键约定同构，无需新增 BtnConfig 字段）：
  1. 先校验（`getFormRef().validate()`）；
  2. 通过 → `emit('submit', { model })`；若按钮同时配了 `click`，随后调用（兼容旧写法）；
  3. 失败 → 只 `emit('invalid', { errors })`，**不发 submit、不调用 click**；
  4. 进行中重复点击被忽略；提交按钮自动 `loading` + `disabled`（三端一致）。
- **普通按钮**（无 `key: 'submit'`）与 `query` / `rest` 行为完全不变——既有示例把校验写在 `click` 里，
  不被内置校验改变语义；`confirm` / `reset` 仍然不派发。
- 三端实现同形：vue3 `notify` 统一分支、antdv 复用 `resolveBtnDisabled`、vue2 补齐 setup return 的
  `resolveBtnLoading`（真实浏览器抓到的漏返回）。

## 改动

- **三端 EsForm**：`defineEmits`/`emits` 增加 `submit` / `invalid`；`clickBtn` 增加 `key==='submit'` 分支；
  本地 `submitting` 闸门 + 按钮 loading/disabled 联动；vue2 新增 `emits: ['submit','invalid']`。
- **契约**：`EMIT_CONTRACT['es-form'].expected = ['submit','invalid']`（查询/重置仍不向外派发）。
- **文档**：三站 API 表补齐（vue3 `component-doc.data.ts` events、es-pc `EsForm.vue` 的 `formEvents` 表、
  es-eui `EsFormDocs` Events 表）；`check-site-api-drift` 移除两处 `noEmits: true` 并登记 es-pc 事件数组；
  BtnConfig `key` 说明补 `submit` 语义（docsData + es-pc 表单按钮表）；`llms` 生成物重生成。
- **新示例** `form/24-submit`（`Submit.vue`）：`configBtn key: 'submit'` + `@submit` / `@invalid`，
  页面实时显示「校验未通过 → invalid」/「校验通过 → submit：{model}」；登记 `docsData` + `feature-coverage`
  + `llms`（示例在「上传与按钮」组）。

## 验证

- 单测：vue3 `es-form.spec.ts` **33/33**（新增 submit 管道 2 例：校验失败→invalid/不调 click；通过→
  submit+click 且同 tick 连点只发一次；环境注记：happy-dom 下 EP `validate()` 对必填也 resolve true，
  故失败分支在单测中覆写 validate reject 验证接线）；antdv **25/25**；vue2 **30/30**。
- **真实浏览器 e2e 12/12**（vue3 / antdv / vue2 三端 `form-behavior.spec.ts` 新增 submit 用例：
  空必填→只发 invalid、不发 submit；填好→发 submit 含 model；三端 FormApp 夹具各加 submit 表单）。
- **文档站浏览器验收 9/9**（新示例：初始待提交 → 空提交 invalid + 真实校验错误文案「请输入标题/请输入负责人」
  → 填好后 submit 含 `{"title":"季度复盘","owner":"张三"}`；无本站资源失败、无 JS 错误；截图
  `.tmp-p02b2/shots/submit-example.png`）。
- 守卫：`check:parity` / `check:site-api-drift` / `check:component-api` / `check:api` / `check:threeway` /
  `check:feature-coverage` / `check:token-references` / `check:demo-residue` / `check:example-inline-style` /
  `check:llms` / `check:sitemap` 全绿；**一致性链 185/185**；三端构建通过。
