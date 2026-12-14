---
"@es-plus/core": patch
---

守卫加固：字符串存在性判据统一**先剥注释**（G4 / WP-G1）。

## 缺陷

大量守卫靠「在源码里找某个字符串」断言结构存在或不存在。注释里也能出现同样的字符串：

- 「必须有」型的判据能被注释喂饱 —— 把实现挪进注释、或注释掉旧实现，**判据仍然绿**（假通过）；
- 「禁止有」型的判据会被一句说明文字触发 —— 注释里写 `// 别用 transition: all` 就**假失败**，
  逼人删掉有价值的说明。

两种都会把 reviewer 带偏。

## 交付

### 1. `scripts/lib/source-text.mjs` —— 共享的剥注释工具

按语言分开（这是关键：混用一个正则必然出错）：
- `stripJsComments`：处理 `//`、`/* */`、字符串字面量、**模板字符串 `${}` 嵌套**、
  **正则字面量**（用「前一个非空白字符」判断 `/` 是除号还是正则开头）；
- `stripCssComments`：`/* */` + SCSS 的 `//`，但**不误伤 `url(http://…)`**；
- `stripHtmlComments`：`<!-- -->`；
- `stripVueComments`：按 `<template>` / `<style>` / `<script>` 分块选规则，
  **并且块外文本也先剥 HTML 注释**（踩过：SFC 顶层注释不在任何块里，
  只按 JS 规则剥会漏，于是注释里写着 `class="search-btn"` 仍被当成实现存在）；
- 所有剥法**保留换行**，这样报错行号仍指向原文件。

### 2. 三个守卫改为在剥注释文本上判定

`check-header-parity` / `check-motion` / `check-eui-column-prop`，各自内嵌
`selfProofSourceText()` 自证（工具坏了就立刻红，而不是静默全绿）。

### 3. 新守卫 `check-source-text`（第 163 步）

把这套工具的 11 条非空证明提升为独立门禁步骤。理由：它被多个守卫共用，
**它坏掉后那些守卫会「看起来仍然全绿」**——比单个守卫写错更危险。
另加 2 个真实文件现场抽检（不是只对合成用例有效），抽检全跳过也算失败（防新的空转口子）。

## 顺手抓到的两个真问题

1. **`check-header-parity` 的 `meta.title` 判据此前是靠注释通过的**。
   真实代码是 `(r.meta as Record<string, unknown> | undefined)?.title`，
   从 `meta` 到 `title` 约 44 字符，而旧正则窗口只有 40 —— 匹配不到，绿的是文档注释里那句
   `meta.title`。剥注释后立刻暴露，窗口放宽到 80 才真正匹配实现。
   **这正是 G4 要消灭的形态，而它就在计划点名要改的守卫里。**
2. e2e/单测无变化（本次只改守卫与工具，不动运行时）。

## 验证（注入式，逐个方向）

- `check-header-parity`：把模板里的 `class="search-btn"` 挪进 HTML 注释 → 守卫判红
  （旧判据此时仍绿，证明它原本假通过）；还原后绿。
- `check-motion`：注入「一句含 `transition: all` 的注释 + 一条真实违规声明」→
  只报真实那条，且**行号准确**（第 3 行）；注释不报；还原后绿。
- `check-eui-column-prop`：注入「注释掉的旧列定义」→ 绿；同样内容去掉注释符号写成真实代码
  → 红并准确指出 `__probe_real.vue:38`；还原后绿。
- 工具自证：去掉 JS 行注释剥离 → `check-source-text` 与依赖它的 `check-header-parity`
  **同时**报「自证失败」；还原后都绿。
