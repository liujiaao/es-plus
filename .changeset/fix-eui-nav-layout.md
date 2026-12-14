---
"@es-plus/core": patch
---

es-eui（Vue 2 + Element UI 子站）导航与排版修复：顶栏瘦身 + 全局左栏 + 内页样式补齐。

## 用户报的问题（截图：localhost:8080）

1. **顶部导航彻底乱了**：11 个入口全部平铺在顶栏，1350px 容器装不下。
2. 案例、证据、指南等二级导航不该放在顶栏。
3. 首页与其它页面「样式凌乱、布局差、美观度差」。

## 根因（逐条实测，不是猜测）

**① 顶栏换行溢出**：`.header .nav` 是 flex 但入口默认 `flex-shrink:1`，11 项一挤 →
每个 `<a>` 被压到比中文标题还窄 → 文字换行成两行；而 `line-height:60px` 让每行 60px
→ `<a>` 高度 **120px**，在 60px 高的顶栏里上下各溢出 30px，直接叠到说明条上。
实测：`nav link height = 120, top = -30`。

**② 内页类名根本没有样式**：`.modern-hero` / `.section-header` / `.section-icon` /
`.section-title` 在全局 CSS 里**一个定义都没有**（grep 零命中）—— 所以组件页的
「核心组件」徽章、标题、图标各自独占一行、没有层距，看起来就是「没排版」。

**③ 右栏目录被推出屏幕**：`.docs-container` 写死 `max-width:1400px + padding:20`，
与 260px 左栏相加后，`.main` 作为 flex 项默认 `min-width:auto` 无法收缩
→ 实测 `document.scrollWidth = 1900`（视口 1680），右栏「本页目录」被裁掉 220px。

**④ 区块标题继承了文档正文 h2 的下划线**：`docs-content.css` 的
`.es-doc-content h2` 带 `border-bottom` + 品牌渐变短线（给 markdown 正文用的），
但演示页的 `.section-title` / 能力边界标题也在 `.es-doc-content` 内 → 每块标题下都有
一道蓝线。

**⑤ 首页同一屏说三遍渲染端**：身份行 + 段落「本站是 Vue 2 + Element UI 渲染端」+
徽章「本站渲染器：Vue 2 + Element UI」。

## 修法

### 顶栏瘦身（一级入口 11 → 5）
首页 / 快速开始 / 组件 / AI 工具链 / Playground（+ GitHub、搜索、站点切换）。
`.nav` 加 `flex-wrap: nowrap` + 入口 `flex: 0 0 auto; white-space: nowrap`，
从根上杜绝「压缩 → 换行 → 溢出」。
折叠断点从 768 提到 **1024**（900px 小笔记本同样装不下 6 项，实测 logo 换行、站点名断行）。

### 全局左栏（新）
`utils/nav-groups.js` 新增 `NAV_GROUPS`：快速上手 / 核心案例 / 案例与证据 / 开发指南 /
进阶 / 组件 / AI 工具链，共 7 组。左栏在**所有非首页路由**渲染（此前只有 guide/component
两个文档壳有侧栏，案例与证据页没有任何二级导航）。
- 同一个页面只出现一次（第一版把「快速开始/安装/上线检查清单」同时放进两个组 → 重复条目）；
- 不在 DOC_NAV 的页面（如 `/quickstart`）标题显式给（第一版回退成了路径 `/quickstart`）；
- 文档页标题统一从 `DOC_NAV` 取，保证一页一个名字；
- 窄屏（≤1024）收成抽屉，顶部「文档目录」按钮开关，遮罩点击即关。

**为什么单独一个 `nav-groups.js`**：`check:doc-nav` 用「源码里 `key:` 出现次数」比对
DOC_NAV 条目数，把左栏条目写进 `doc-nav.js` 会直接判红（实测 37 vs 27）。

### 样式补齐
- `.modern-hero` / `.hero-badge` / `.hero-title` / `.hero-desc` / `.section-header` /
  `.section-icon` / `.section-title` 新增全局定义（全部走设计令牌）；
- `.main .docs-container` 去掉写死的 `max-width:1400 + padding:20`；
- `.main { min-width: 0 }` 修 flex 溢出（scrollWidth 1900 → **1680**）；
- 区块标题取消「文档正文 h2」的下划线与渐变短线（`.capability-boundaries h2` 同处理）；
- 首页 hero 两栏比例 0.95:1.05 → **1:1**（原比例下文案列仅 ~490px，中文断在「渲染出 | 一致界面」）；
- 首页删除重复渲染端徽章、缩短段落、身份行加 chip 样式与窄屏居中。

## 验证（浏览器实测，非目测）

| 项 | 结果 |
| --- | --- |
| 顶栏 | 6 项、高度全部 60px、无换行溢出（此前 120px / top -30） |
| 左栏 | 260px，非首页全部渲染；当前页高亮（`router-link-active`） |
| 溢出 | `scrollWidth = 1680 = innerWidth`（此前 1900） |
| 右栏目录 | 完整可见（right=1640 < 1680） |
| 1024/900/768 | 顶栏收下拉；「文档目录」抽屉可开（left 0 / width 280 / is-open） |
| 页面错误 | **0** |
| 守卫 | `check:nav-coverage` / `check:doc-nav` / `check:subpage-title` / `check:site-pages` / `check:a11y` / `check:design-tokens` / `check:subsite-docs` / `check:subsites-llms` 全绿；`check:consistency` **181/181** |
| e2e | `subsite-eui` **4 条全绿**（含导航入口断言） |

## 顺带修掉的守卫配置

`check-nav-coverage` 把 `es-eui/src/utils/nav-groups.js` 登记为 es-eui 的导航面
（它现在确实是导航来源之一，不登记的话案例/证据页会被误判为孤儿页）。
