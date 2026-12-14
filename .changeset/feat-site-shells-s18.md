---
"@es-plus/core": patch
---

阶段 4 / S18：三站静态外壳页 + `llms.txt` 链接改为路径式。

## 缺陷（两件叠加）

三站都是 hash 路由，站点页（`/quickstart`、`/cases`、`/components` …）在静态托管上
**没有对应文件**。此前只有主站的内容页（guide/components/advanced）做了预渲染：

| 站点 | 静态页数 | 有独立 HTML 的页 |
| --- | --- | --- |
| 主站 | 13 | 内容页有，站点页**没有** |
| es-pc | 21 | **0** |
| es-eui | 35 | **0** |

而 `llms.txt` 里的站点页链接还写成 `https://main.esplus-ai.com/#/quickstart` ——
fragment 对不执行 JS 的抓取器/AI 工具**完全没有意义**。两件事叠加的后果是：
「机器可读资源」里全是打不开的地址，抓取器看到的"整站"只有一个首页。

## 交付

### `scripts/gen-site-shells.mjs`
以各站构建出的 `dist/index.html` 为模板，按路由表为每个**静态页**写
`<path>/index.html`，替换 `title` / `description` / `canonical` / `og:url`，
并给 `#app` 打 `data-shell-hint` 标记（外壳是抓取落地页，交互仍由 SPA 承担）。

产物：**69 个外壳页**（主站 13 / es-pc 21 / es-eui 35）。

标题来源分别是「路由 meta」或「主站 PAGE_META」—— 后者是必须的：主站标题不在 router 里，
第一版没接上，13 个外壳的 `<title>` 全是站点默认值（等于 13 份重复页）。

### `llms.txt` 链接
`pageUrl` 从 `/#route` 改为 `/${route}/`（与 sitemap 的 `articleUrl` 同口径）。
生成后 `#/` 残留 **0** 条。

### 接入构建流水线
外壳是构建后产物，挂在 `prerender:gen` 上（两者都是"构建后静态 HTML"），
否则重建 dist 后外壳就没了 —— 而这类"产物被下次构建冲掉"的问题不会有报错。

## 新守卫 `check:site-shells`（第 174 步）

A. **外壳齐全**：路由表中每个静态页都要有 `<path>/index.html`；
B. **canonical 各自正确**：必须等于本站 origin + 路径（都指首页等于自我稀释）；
C. **标题不重复**：同站 N 个外壳的 `<title>` 不能全部相同；
D. **llms 无 fragment**：不许出现 `#/`；
E. **llms 链接有落点**：`https://main.esplus-ai.com/<path>/` 必须能找到 `dist/<path>/index.html`。

（E 的过滤条件踩了一次：第一版把 `/schemas/*.json` 这种**资源**也当成页面，报了 5 条假红 ——
判据补上"带扩展名的是资源"。）

## 连带更新 `check-llms`

它原来的口径是「条目地址要么是镜像文件、要么是 `#/` 路由」—— 链接改路径式后全部判红。
已更新为「路径式 + 必须在路由表里」（并**明令禁止**再出现 `#/`，把这次的修复变成长期约束）。

## 反向验证

- 删掉一个外壳页 → 报「缺少静态外壳 es-pc/dist/es-form/index.html」；
- 把 llms 一条链接改回 `#/` → **同时**报「仍用 `#/` 形式（fragment 对抓取器无意义）」与
  「链接 /#/quickstart 没有对应静态页」。
