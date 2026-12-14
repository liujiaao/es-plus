---
"@es-plus/core": patch
---

守卫修复：`check:renderer-parity` 的分支窗口用括号配对定界（排版一变就假红 / 失明）。

`mapEndIndex` 原先用 `search(/\n\s*\]\s*\)/)` —— 「第一行长得像 `])` 就算 map 结束」。
于是**任何在 formtype 分支内部出现的多行数组 / 多行函数调用**都会提前命中：

```js
: h('el-button', { props: { … } }, [
    resolveBuiltinText('selectFile'),   // ← 这一行的 `])` 让窗口在这里截断
  ])
```

后果有两个方向，都坏：
- **假红**：截断点之后的 `'el-upload'` / `setNestedValue` 不在窗口里 → 报「分支未绑定契约组件」，
  而实现完全正确（本次改 Upload 默认触发器时亲身踩到）；
- **失明**：真要有人把控件换掉，只要在分支里包一层多行调用，窗口同样被截断，
  断言就永远咬不住 —— 比假红更危险。

现在按 `[` / `]` 配对（跳过字符串内的括号）找 `new Map([ … ])` 的收尾。

反向验证：把 vue2 Upload 分支里的 `'el-upload'` 换成 `'el-input'` → 仍精确报
「分支未绑定契约组件（期望其一：el-upload）」；恢复多行排版 + 注释后守卫保持绿。
