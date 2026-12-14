---
"@es-plus/core": patch
---

S23：两个子站补齐 5 类内容页（FAQ / 对比 / 基准 / 路线图 / Vue2-EOL），复用既有单源生成链。

## 缺陷（已确认）

主站五篇都在（`es-plus-docs/src/docs/{faq,comparison,benchmark,roadmap,vue2-eol}.md`），
**两个子站的 router 一个都没有** —— 子站读者要查 FAQ / 迁移对比 / 基准 / 路线图，
只能回主站或干脆不知道有这些页。

## 修法（复用 S26 的 go-live-checklist 同一条链，不手写两份）

`es-plus-docs/src/docs/*.md`（单源）→ `scripts/lib/md-fragment.mjs`（渲染）
→ `scripts/lib/subsite-docs.mjs` 的 `PAGES` 清单 → `scripts/gen-subsite-docs.mjs`
→ 每站 `src/docs/generated/<slug>.js` → 薄模板 `v-html`。

新增薄模板 10 个（es-pc `views/Guide*.vue`、es-eui `views/guide/*.vue`），
两站各补 5 条路由 + DOC_NAV 条目 + 侧栏/顶栏入口；重生成 site shells / 子站 llms /
sitemap / feature-coverage 台账。

内容适配沿用既有约定（doc 链没有 `{renderer}` 占位）：**渲染端措辞写在薄模板导语**
（es-pc 写 `@es-plus/adapter-antdv`，es-eui 写 `@es-plus/vue2` / Element UI）。

## 验证

- 两站构建 exit 0（es-pc 4342 modules / es-eui Build complete）；
- `check-subsite-docs`（6 页 × 2 站）、`check-nav-coverage`、`check-site-pages`、
  `check-site-shells`（81 外壳）、`check-subsites-llms`、`gen-site-seo --check` 全绿。

## 顺带补的两个守卫缺口（S23 反向探针发现的）

1. **薄模板的渲染端措辞无守卫**：把 es-pc 某页导语改成 `element-ui`，8 个相邻守卫全绿。
   → `check-subsite-docs` 增加按站断言：薄模板必须出现本站渲染端措辞，且
   **安装命令 / import 行**不得出现另一端的包名（正文里讲另一端是正当的，
   Vue2-EOL 页就要讲 Vue 2 —— 第一版全篇禁词误伤了它，已收窄到可执行行）。
2. **反向验证**：给 es-pc 薄模板插一条 `import ... from '@es-plus/vue2'` → exit 1；还原 exit 0。
