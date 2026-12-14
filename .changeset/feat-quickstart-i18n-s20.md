---
"@es-plus/core": patch
---

S20：子站快速开始英文化（中英切换 + 单源 `*En` 字段）。

## 范围决定：只做快速开始，安装页不做

计划原文是「子站至少英文化快速开始与安装页」。核实后两半差别很大：

| 页面 | 规模 | 有单源吗 |
| --- | --- | --- |
| 快速开始 | es-pc 125 行、es-eui 142 行；正文全在 `docs/product/quickstart-cases.json` | **有** |
| 安装页 | es-pc `Guide.vue` 298 行、es-eui `guide/installation.vue` 950 行 | **没有**（各站手写一份） |

安装页硬翻成英文 = 再产生两份需要长期同步的英文副本，与「数据单源」方向相反。
正确顺序是先把安装页内容收敛成单源（S21 那类工作），再谈翻译 —— 已记入未完成项。

## 交付

### 单源 `docs/product/quickstart-cases.json`
hero 与每个 case 各加 `*En` 字段（`titleEn` / `leadEn` / `subEn` / `painEn` / `winEn`）。
`gen-site-data` 原样透传整个 JSON，所以生成器**无需改动**，三站自动拿到英文字段。

### 两子站 QuickStart 页（各 1 个文件）
- 页面级语言选择（中文 / English），存 `localStorage['es-plus-lang']`，刷新后保持；
- `pick(zh, en)` 按 lang 取值，**英文缺失回落中文**（不渲染空串）；
- es-pc 用 `<script setup>` + `ref`；es-eui 是 Vue 2 Options API，用 `data/methods`。

为什么不用 vue-i18n：两子站**都没有 i18n 基建**（无依赖、无 locale 目录），
而需要英文的只有快速开始页 —— 为两个页面引入整套 i18n 与语言切换 UI 不成比例。

## 守卫（并入 `check-site-data`）

- 单源 hero 的 `titleEn`/`leadEn`/`subEn` 与**每个** case 的 `titleEn`/`painEn`/`winEn` 非空；
- 两个子站页面都必须使用 `*En` 字段、都用 `localStorage` 持久化、且 **pick 必须有回落**；
- 卸掉任何一条 → 判红。

反向验证三方向：删 `case[1].winEn` → exit 1；页面不用 `*En` → exit 1；
去掉回落 → exit 1；还原 → exit 0。

## 真实浏览器验证（两站各一次）

es-pc 与 es-eui 的 `/#/quickstart`：
初始标题「三个案例看懂「配置驱动」」→ 点 English 后变成
「Three examples that show what "config-driven" means」、
首个 case 变「① Config-driven form」、标签变「Pain:」、
**刷新后仍是英文**（localStorage 生效）、`pageerror` 为 0。

## 途中被守卫抓到的一处

我给切换按钮写样式时用了字面量 `12px / 13px / 6px / 4px / 2px 8px` →
`check:design-tokens` 立刻报「es-eui quickstart.vue：18 → 22 新增字面量」。
已全部换成既有令牌（`--es-text-xs` / `--es-text-sm` / `--es-space-1` / `--es-radius-sm`），
无回归通过。这是「样式必须走令牌」这条规矩第一次咬到我自己新写的代码。
