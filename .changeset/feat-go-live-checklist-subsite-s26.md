---
"@es-plus/core": patch
---

阶段 4：上线检查清单同步到两个子站（markdown 单源 + 薄模板 + 新鲜度守卫）。

## 做法：一处写、三站用

主站是 markdown 驱动，两个子站（es-pc / es-eui）是**手写 Vue 页面**。
要三站都有同一页，只有两条路：三处各写一遍（必然分叉，审计 S21 记的就是这个），
或**一处 markdown、生成另两站能直接 import 的片段**。走后者：

```
es-plus-docs/src/docs/go-live-checklist.md        ← 唯一真源
      ↓ node scripts/gen-subsite-docs.mjs
es-pc/src/docs/generated/go-live-checklist.js     ← 派生（不要手改）
es-eui/src/docs/generated/go-live-checklist.js    ← 派生（不要手改）
      ↓ 薄模板 v-html
```

## 三个必须解释清楚的取舍

1. **产出 `.js` 而不是 `.html`**：两站打包器不同 —— es-pc 是 Vite（支持 `?raw`），
   es-eui 是 **webpack**（不支持）。第一版产出 `.html` + `?raw`，es-eui 构建当场失败。
   改成「导出字符串的 JS 模块」后两边都只是普通 import，差异消失。
2. **用 `JSON.stringify` 包字符串**：正文里有反引号与 `${…}`（代码示例），
   模板字符串要逐个转义、漏一个就是构建期语法错误。
3. **子站片段不做高亮/复制按钮**：那些是主站 chrome，子站有自己的 `code-block.js`。

## 抓到的一次「守卫自己修复被检查对象」

`check-subsite-docs` 第一版 `import { moduleOf } from './gen-subsite-docs.mjs'` ——
而生成器是**可执行脚本，import 即执行**。于是守卫一跑就先把生成物重写一遍再比对，
**永远绿**。反向验证（改 md 不重生成）本该红却绿了，才暴露出来。

修法：把清单与渲染逻辑抽到**纯模块** `scripts/lib/subsite-docs.mjs`，
生成器与守卫都只 import 它；守卫**绝不** import 生成器脚本。
备注已写进守卫头注，因为这类缺陷（守卫顺手修好被检查对象）极容易复发。

## 接线过程中被各守卫依次教训的四件事

| 守卫 | 抓到的问题 | 修法 |
| --- | --- | --- |
| `check-nav-coverage` | es-pc 侧栏（`DocLayout.vue`）没有入口 —— 页面做了但读者到不了 | 补 `router-link` + 图标导入 |
| `check-doc-nav` | `DOC_SOURCES` 键名用了 `guide-checklist`，应为 URL 段的 `go-live-checklist` | 改键 |
| `check-eol-hygiene` | `es-pc/src/router/index.js` 出现 `\r\r\n`（我的补丁二次转换行尾） | 统一行尾 |
| `check-design-tokens` | 两页里写了硬编码 `#666` / `#606266` / `28px` | 改用 `var(--es-text-secondary)` 等令牌 |

另外两子站 sitemap 需重新生成（`npm run site-seo:gen`），否则路由与 sitemap 不一致。

## 一致性链

新增第 **164** 步 `check:subsite-docs`：片段新鲜度（逐字节比对）+ **被页面 import**
（防「生成了没人用的死文件」）+ **路由与导航都有入口**（防「有页无入口」）。

反向验证：改 md 不重生成 → 两站各报一条「与主站 markdown 不一致」；重跑生成器后绿。
