---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：表单错误与控件之间**没有 aria 关联**（D29 / WP-C4）。

## 先说一条被证伪的结论

审计列出三项 a11y 缺口：表头 `aria-sort`、表单错误 `aria-describedby`、弹窗焦点陷阱。
**实测（真实浏览器）后只有第二项成立**：

- **`aria-sort` 不是缺陷**：Element Plus / Ant Design Vue 在排序后都会给 `th` 设
  `aria-sort="ascending"`。我最初误判过一次 —— 点的是 `th` 而不是排序小三角，
  根本没触发排序，读到的 `aria-sort=""` 是假象。已把这条写成用例钉住（点击小三角后断言）。
- **焦点陷阱**：三端弹窗底层（ElDialog / a-modal / el-dialog）自带焦点管理，未见缺口。

## 真缺陷：错误文案只有视觉用户可见

真实浏览器校验失败后的实际读数：

```
input:    { ariaDescribedby: null, ariaInvalid: null }
错误元素: [ { id: '', role: null, txt: '请输入姓名' } ]
```

**读屏用户听到「姓名，编辑框」，永远听不到错误文案** —— 视觉用户看到红字，
键盘/读屏用户毫无感知。EP / ADV 只给表单项加 `is-error` / `ant-form-item-has-error` 类，
既不建 `aria-describedby`，错误 div 也没有 id。

## 修法：core 里的无框架 DOM 后处理

新增 `packages/core/src/a11y.ts` 的 `wireFormItemA11y(root, selectors)`：

- 给错误节点补 id（**模块级自增**，保证全页唯一）；
- 给控件设 `aria-invalid="true"` 并把错误 id 追加进 `aria-describedby`
  （**保留宿主已有的值**，不覆盖）；
- 校验通过后**精确回收**：只移除我们自己加的那个 id 与 `aria-invalid`，
  宿主的 `aria-describedby` 原样保留；
- 幂等，可反复调用。

三端在 `es-form` 里接线（选择器各自不同：`.el-form-item` / `.ant-form-item`）：

- 暴露方法 `validate` / `validateField` / `resetFields` / `clearValidate` 都包一层；
- **MutationObserver** 盯表单项的 class 变化 —— 覆盖**库自己触发**的校验
  （`rules` 带 `trigger: 'blur'`、`reactions` 派生的必填规则），这类不走暴露方法；
- 新增暴露方法 `syncA11y()`，供宿主自行渲染错误节点时手动触发。

## 三个被自己踩到的坑（都留了注释/用例）

1. **id 撞车**：最初用「每次调用的局部序号 + `Date.now()`」，而一次校验会触发多次
   `syncA11y`（暴露方法 + observer），每次局部序号都从 0 开始 → 两个错误节点拿到**同一个 id**，
   `aria-describedby` 只指得到第一条错误，第二条被跳过。改成模块级自增。
2. **e2e flaky**：恢复断言原先是立即断言，会在「DOM 已移除错误节点、我们的后处理还没跑」
   的窗口里偶发失败。改成 `expect.poll`（用 `--repeat-each=2` 连续两轮验证稳定）。
3. **vue2 的 e2e 覆盖不了**：它的 e2e 项目跑的是 CRUD fixture（无排序列、无 `__fixtureReady`），
   已显式从 `testIgnore` 排除并写明原因 —— vue2 的接线由 core 单测 + 三端 typecheck 覆盖。

## 连带：新 API 的三端/三站同步

`syncA11y` 是三端同时新增的暴露方法，`check-exposed-api` 的权威快照、主站
`component-doc.data.ts`、es-pc 的 `formMethods`、es-eui 的 `EsFormDocs` 全部同步
（`check-site-api-drift` 守着）。

## 测试

- `packages/core/__tests__/a11y.spec.ts` 7 条（DOM 桩）：配对与 id、**id 互不相同**、
  保留宿主 describedby、精确回收、幂等、无错误态不动、null/非元素安全返回；
- `__tests__/e2e-runtime/tests/a11y.spec.ts` 2 条 × vue3/antdv（真实浏览器）：
  排序后 `aria-sort="ascending"`；校验失败后 `aria-describedby` 指向错误 id 且
  `aria-invalid="true"`，填全必填项后 `aria-invalid` 被回收。

反向验证：把 id 改成常量、去掉 aria-invalid 回收 → core 2 条红
（`两个错误节点拿到同一个 id`）。
