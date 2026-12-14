---
"@es-plus/core": patch
---

S28：给两个子站补上浏览器级覆盖 —— 并且它**立刻抓到一个真实运行时 bug**。

## 缺陷（台账里确认的最大测试缺口）

`playwright.config.ts` 里没有 es-pc / es-eui 的 project：**两个子站完全没有 Playwright 覆盖**。
三站的导航、页面结构、iframe 嵌入、i18n 切换只有**静态守卫（grep 源码）**兜着，真实浏览器里
坏没坏没人知道。而「源码写着、页面里没生效」正是本仓反复遇到的失效形态。

## 交付

### 1. 零依赖静态服务 `scripts/serve-static.mjs`
es-eui 是 webpack 产物（没有 `vite preview`），e2e 必须打**构建产物**而不是 dev server。
不用 `http-server` 之类第三方包：CI 多一个下载步骤就会多一处「本地绿、CI 红」的来源。
60 行足够：静态文件 + SPA 回退 + mime + 目录穿越防护。

### 2. 两个 project + 两条 webServer
- `subsite-pc`：`vite preview` 打 es-pc 的 dist；
- `subsite-eui`：静态服务打 es-eui 的 dist。

### 3. `tests/subsites.spec.ts`（4 条 × 2 站 = 8 条）
每站断言：首屏身份行（含本站包名、**不含另两端包名**）、快速开始 3 个案例有真实代码块、
中英切换生效且刷新后保持、Playground iframe 指向主站并带**本站** renderer、导航有组件总览与 Playground 入口。

### 4. CI 接线 + 前置检查
`e2e.yml` 的 runtime-e2e job 增加「安装两站依赖 + 构建两站 dist」；
新增 `npm run e2e:build-sites`（`scripts/check-e2e-site-dist.mjs`）在 dist 缺失时**直接给出构建命令**，
而不是让 Playwright 报一个「webServer 启动超时」——那和「页面坏了」在日志里长得一样。

## 它抓到的真实 bug（本轮最重要的一件事）

`es-eui` 首页在浏览器里报：

```
Vue Error: ReferenceError: fitGuide is not defined
```

根因：我在阶段 4（S22–S25）给三站首页加「适用/不适用卡片」时，用一个「在首个 `import` 之后插入」
的脚本处理 es-eui 的 `home/index.vue` —— 而该页 `<script>` 在模板**之后**，第一处 `import`
出现在**正文文案**里（「同一份配置只需把 import 换成…」），于是 import 语句被插进了
`<p>` 中间：模板里 `fitGuide` 一直被引用，但 import 从未执行。

**构建完全正常**（webpack 只是少了绑定）、静态守卫也看不出（grep 得到 `fitGuide`
字符串）、`check:site-pages` 只查文件/路由/模板非空。只有真实浏览器 + `console` 监听能发现。
已修（模板正文恢复 + import 移进 `<script>`），es-eui 重建后 4 条全绿。

## 验证

- 全量运行时 e2e：**144 条全绿**（原 136 + 新增 8）；
- `check:consistency` **180/180**；
- CI 新增步骤与 `e2e:build-sites` 前置检查已接线。

## 说明（诚实边界）

`subsites.spec.ts` 只断言「跨站点稳定、与实现细节无关」的东西（页面能渲染、导航有入口、
切换生效、iframe target 正确），**不断言具体文案**（文案随内容迭代会频繁红）也不断言 CSS 排版。
