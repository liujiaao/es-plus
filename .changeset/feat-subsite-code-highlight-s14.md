---
"@es-plus/core": patch
---

阶段 4 / S13–S14：子站代码高亮接上（S13 全文搜索经核实已存在，不动）。

## 先核实，避免做无用功

- **S13（全文搜索）**：三站都已有 `components/doc/DocSearch.vue`，且 `check-header-parity`
  一直守着「词表从路由表取、三站都有入口」—— **已成立，本轮不动**。
- **S14（代码高亮）**：真缺口。子站 `utils/code-block.js` **支持**高亮
  （`renderCodeBlockHtml({ highlighted })`），但两子站里**没有高亮器**，四个调用点
  也**没传 `highlighted`** —— 于是主站代码块有颜色、子站是纯文本。
  「三端一致」的卖点在读代码第一眼就被打破，而**没有任何构建会报错**。

## 交付

1. **主站抽出单源**：`highlightCode()` 从 `doc-markdown.mjs` 移到 `utils/highlight.mjs`
   （那里已经是「只注册文档用到的 11 种语言」的单源），`doc-markdown` 改为引入并重导出。
2. **`scripts/sync-highlight.mjs`**：把主站的高亮配置 **与** 主题样式
   （新增 `docs/theme/hljs-theme.scss`，从主站 `index.scss` 抽出）分发到两子站，
   并给两子站补 `highlight.js` 依赖（^11.6.0）。
3. **四个调用点接上**：es-pc 的 `CodeDemo.vue` / `AiTools.vue`、es-eui 的
   `CodePlayground.vue` / `ai-tools.vue` 都在 `renderCodeBlockHtml` 里传
   `highlighted: highlightCode(raw, lang)`。
4. **新守卫 `check:code-highlight`（第 172 步）**：配置同源（且注册语言数在 1–40，
   防回退到全集入口）、主题同源**且被 main.js import**（只有类名没颜色比不高亮更难排查）、
   每个调用点都传了 `highlighted`、两子站都声明依赖。

## 一次冲突判断的记录

子站 `CodeDemo.vue` 原注释写着「不给两端各装一份 120 KB 的高亮库是刻意的取舍」。
本轮按计划 S14 改了这条决定，理由是：那 120 KB 指 **highlight.js 全集入口**；
本库用的是 `lib/core` + 11 种按需语言（主站实测这套远小于全集），
而代价换来的是「三端代码块视觉一致」—— 这是文档站的核心体验之一。
这个取舍变化记录在此，便于日后回看时知道它是有意改的，不是漏掉了原注释。

## 真实浏览器验证（不是只看构建产物）

用 `vite preview` + Playwright 打开 es-pc 的组件页并展开代码：

- 修后：代码块内 **161 个 token span**，类名含 `hljs-tag` / `hljs-keyword` / `hljs-string`，
  实际计算色 `rgb(34,134,58)` —— CSS 也生效了；
- **反向验证**：移除 `highlighted` 一行后重建 → `spans: 0`、`color: null`；还原后恢复 161。

## 途中修掉的三个自身错误

1. `@use` 被插到 `index.scss` 中部 —— Sass 要求 `@use` 在其他规则之前（构建报错）。
2. 我用正则把 `export { highlightCode }` 插进了函数体 →
   `'import' and 'export' may only appear at the top level`；修复时又**误删**
   `const md = createDocMarkdown()`，构建报 `ReferenceError: md is not defined`，已补回。
3. 守卫第一版把「定义处」`export function renderCodeBlockHtml(...)` 当成调用点，
   把工具模块自己报成漏传 —— 加了 `isDefinitionFile` 排除。

## 另需登记（不是缺陷）

派生的 `hljs-theme.scss` 含固定的 GitHub/One Dark token 色，被设计令牌守卫判为「新增字面量」。
在 `check-design-tokens` 的 `SKIP` 里登记并写明理由：**语法配色是公认配色，
不该替换成品牌令牌**；主站那份已计入基线，这两份是它的派生副本。
