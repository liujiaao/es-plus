---
"@es-plus/core": patch
---

阶段 4 / S9：三站新增组件总览页（`/components`）。

## 缺陷（审计 WP-S1）

三站此前**都没有**组件总览：主站只有 `/components/:name` 单篇文档，子站是侧栏一列条目。
新读者要先知道「有哪些组件」，才能去查某一篇 —— 这一步原先只能靠侧栏自己数。
而用户原始诉求里最直接的正是「让开发者快速理解核心能力」。

## 数据：目录单源 + 机械检测

`docs/product/components.json` 成为组件清单单源（名字 / 一句话价值 / 解决什么问题 /
各站文档路径），`gen-component-catalog.mjs` 为三站生成数据模块。

**`renderers`（三端是否支持）不写进 JSON**，而是按三端包的 `src/components/<id>/`
**目录机械检测**。手写「支持/不支持」会过期，页面就会对用户撒谎 —— 这是本项最重要的取舍。

## 三站页面

- 主站 `/components` + 侧栏「组件组」首项；
- es-pc `/components` + 侧栏入口 + `DOC_NAV` 条目；
- es-eui `/components` + 顶栏入口 + `DOC_NAV` 条目（Vue 2 不复用 Vue 3 组件，模板手写、数据共享）。

三站卡片都显示：组件名、一句话价值、**解决什么问题**、三端一致性徽章、文档链接。

## 新守卫 `check:component-catalog`（第 167 步）

五条判据：

1. **新鲜度**：三站生成物与单源重新生成结果逐字节一致；
2. **`renderers` 不许是手写声明**：每个标志必须等于「该端包目录是否存在」；
3. **`docsPath` 真实可达**：必须落在该站路由表里（主站是 `/components/:name` 参数路由，单独判）；
4. **被页面 import + 路由可达**：防「数据生成了没人用」「页面做了没入口」；
5. **单源 id 有效**：必须在三端包目录里都真实存在（拼错会得到「三端都没有」）。

守卫只 import 纯模块，绝不 import 可执行生成器（沿用上一轮的教训）。

## 接线时被 7 个既有守卫依次拦下（都算"新页面要接入既有体系"）

| 守卫 | 抓到的问题 |
| --- | --- |
| `check-motion` | `transition` 写了字面量时长 `180ms` |
| `check-design-tokens` | 三页共 38 处硬编码 px / 颜色 |
| `check-page-meta` | 主站新页没有 `usePageMeta` 条目 |
| `check-search-index` | 新页不在搜索索引（做了搜不到） |
| `gen-site-seo` | 两子站 `/components` 与主站同路径，需 `meta.duplicate: true` |
| `check-doc-nav` | 两子站 `DOC_SOURCES` 缺这一页（不会有「最后更新」） |
| `check-nav-coverage` | es-pc 侧栏没有入口（页面做了读者到不了） |

### 两个自己制造又自己抓到的错

1. **令牌名写了不存在的**：我先用了 `--es-radius-pill` / `--es-shadow-card` /
   `--es-border-width` / `--es-success-bg` —— 设计令牌守卫只查「有没有字面量」，
   **查不出引用了不存在的变量**。自己补了一段复查脚本，才发现 4 个令牌名对不上真实定义，
   改成 `--es-radius-lg` / `--es-shadow-md` / `--es-border-light` + `color-mix` 派生。
   （这提示：设计令牌守卫应再加一条「引用必须已定义」的判据 —— 记为后续项。）
2. **PAGE_META 条目形状**：`parsePageMeta` 只认「两空格缩进 + title 紧跟 description」，
   我在中间插了 `titleEn`，还顺手把它后面 `quickstart` 的缩进挤成 4 空格 ——
   于是 `/quickstart` 也一起失配报红。**一个条目的形状错误能连累相邻条目**，
   这是那类「手工往正则解析的表里插行」的固有风险。

## 验证

- `check:consistency` **167/167**；
- 反向验证：把某组件 `renderers.antdv` 改成 `false` → 新鲜度 + 机械检测**两条同时红**；
  把单源里 es-pc 的文档路径改成不存在的 `/es-form-typo` → 「卡片点进去会 404」；
- e2e（真实浏览器，主站）：`/#/components` → h1 → 六个组件卡片齐全 →
  每张卡都有「解决什么问题」→ 链接都指向 `/components/*` → 导航里有入口。
