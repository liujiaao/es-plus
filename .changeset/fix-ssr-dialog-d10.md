---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

修复：SSR 下弹窗的两个问题（D10 / WP-C4）。

## 一、vue3 在**渲染期**读 `window.innerHeight`

`initDialogHeight` 是 computed，内部调 `getMaxContentHeight()` → `window.innerHeight`。
computed 在渲染期求值，服务端没有 `window` —— 一个纯展示属性就能把整页 SSR 打挂。

值得记一笔的对比：**vue2 / antdv 两端早就有** `typeof window !== 'undefined' ? window.innerHeight : 800`
的守卫，只有 vue3 漏了 —— 典型的三端漂移。

修法：视口高度改成 `ref`，SSR 用确定默认值（800），客户端 `onMounted` 后立即改正并监听
`resize`。用 ref 而不是「在函数里判断 `typeof window`」，是因为后者在 computed 里**不可观察** ——
值不会在客户端 hydrate 后自动重算。

## 二、`useDialog()` 在服务端只会得到裸 `ReferenceError`

命令式弹窗要 `document.createElement` 造容器、挂 `document.body`、解析 `appendTo` 选择器。
SSR 期调用得到的是 `document is not defined`，堆栈指不到本库 API，用户分不清
「是我在 setup 里调了它」还是「库坏了」。

core 新增 `assertClientSide(apiName, hint?)`，三端 `useDialog` 入口统一调用，抛**可操作**的错误：

```
[@es-plus] `useDialog()` 只能在浏览器端调用：服务端渲染（SSR）时没有 document。
  · 把它放进 `onMounted()`、生命周期钩子之外的用户事件（click 等），或者只在客户端组件里调用；
  · SSR 页面可以正常渲染 EsForm / EsTable（纯声明式），但**弹窗是客户端能力**；
  · 若只想在 SSR 期跳过，用 `import.meta.env.SSR` / `process.server` 判断。
```

判据用 `typeof document` 而不是 `typeof window`：有些运行时给了 window 但没有 document，
而本库要的正是 document。

## 三、README 写清支持范围

三端 README + 根 README 新增「SSR 支持范围」：**声明式组件 ✅ / 命令式 API ❌**，
附正确写法（放进 `onMounted`）与「为什么这条边界是刻意的」。

## 测试

- `packages/core/__tests__/d10-assert-client.spec.ts` 5 条：有 document 不抛、
  无 document 抛且信息含 API 名/SSR/document、给出正确做法、自定义 hint、
  **判据是 document 而非 window**；
- `packages/vue3/__tests__/d10-ssr-dialog.spec.ts` 4 条：用真正的
  `@vue/server-renderer` 渲染（无 window 环境）。

## 两次「测试没有牙齿」，都记在注释里

1. **`visible: false` 时 computed 根本不被求值** —— 有 bug 也是绿的。必须是 `visible: true`。
2. **`delete globalThis.window` 在 happy-dom 下删不掉**（属性不可配置），
   「没有 window」的条件压根没建立。改成 `globalThis.window = undefined`。
3. 另外 core 的 node 环境**本来就没有 document**，第一版测试写
   `expect(typeof document).not.toBe('undefined')` 直接依赖环境；改为**显式构造**两端。

反向验证：把 `assertClientSide` 改成空实现 → 4 条红
（`SSR 下调用 useDialog 竟没有报错 —— 会在别处以裸 ReferenceError 炸掉`）。
中途还发现测试导入的是构建产物，破坏源码不会变红 → 改为从 `../src` 导入。

## 如实说明一处「审计说法未能在组件级复现」

`ElDialog` 走 Teleport，纯 SSR 下插槽内容不渲染，因此**通过 `<EsDialog>` 声明式使用**时
那个 computed 不会被求值 —— 审计描述的「SSR 报错」未必经此路径发生。
但「渲染期读 window」这个不安全的形态确实存在（也确实是三端里唯一漏掉守卫的一端），
已消除；判据从「组件级崩溃复现」退到「函数级 SSR 分支 + 真 SSR 渲染冒烟」，
这个降级在此说明，不假装达到了更强的证明。
