# 三端站点同构骨架（site-structure）

> **本文档是三站结构的单一真源。** 三站导航与页面据它对齐，避免「导航逻辑、案例编号、
> AI 内容深度」跨站割裂。
>
> **它不会悄悄过期**：下面的「机器可读事实块」由 `check:nav-coverage` 逐项核对 ——
> 三站的静态页数、主站导航目标数与 i18n key 数一旦变化而本文档没同步，守卫立即判红。

## 一、同构的是**骨架**，不是 DOM 结构

三站必须覆盖同一套 7 个骨架节点（内容层面同构）：

| # | 节点 | 内容 | 三站现状 |
| --- | --- | --- | --- |
| 1 | 首页 | 品牌故事 + 渲染端身份 + 三承诺 + L2 头号案例 | ✅ 三站 |
| 2 | 快速开始 | 安装 / 注册 / 第一个 CRUD（中英可切） | ✅ 三站 |
| 3 | 核心案例 | L1–L5 场景化梯度（含 Playground、AI 证据页） | ✅ 三站 |
| 4 | 组件 API | EsForm / EsTable / EsDialog / EsCrudPage / useDialog / 组件总览 | ✅ 三站 |
| 5 | 引擎 | vxe / virtual | ✅ 三站 |
| 6 | AI 工具链 | MCP / CLI / AiCrud / Playground | ✅ 三站 |
| 7 | 生态 | 迁移指南 / 竞品对比 / FAQ / 基准 / 路线图 / Vue2-EOL | ✅ 三站（2026-12 补齐） |

**同构 ≠ 同一份 DOM**。三站的导航模型、布局能力、渲染端限制都不同，强行统一 DOM
会让每站都写不出最合适的结构。所以规范的是「**骨架节点齐全**」，实现方式允许不同 —— 见第三节。

## 二、三站实际结构（2026-12-12 核对）

### 主站 `es-plus-docs`（Vue 3 + Element Plus）

- **路由**：hash 路由（`/#/…`），强调「无需服务端重写」
- **导航**：顶栏（`AppHeader`：搜索 / 主题 / 语言）+ 侧栏（`AppSidebar`：8 个分组，共 36 项）
- **侧栏分组**：起步(6) / 核心案例(5) / 组件(7) / 引擎(1) / AI 编码(3) / AI 证据(5) / 生态(6) / 关于(8)
- **H1 口径**：**能力句** —— 「一份 JSON 配置 生成整页 CRUD」（`home.heroTitleLine1/2`，i18n 单源）
- **渲染端身份**：H1 下方 `hero-identity` 行写明 `@es-plus/vue3`

### `es-pc`（Vue 3 + Ant Design Vue）

- **路由**：hash 路由
- **导航**：**纯侧栏**（`DocLayout`；顶部只有搜索/主题，不做主导航）—— 因为 Ant Design Vue 的
  信息密度更依赖侧栏分组，顶栏主导航会与之打架
- **侧栏分组**：首页 / 核心案例 / 案例与证据 / 组件总览 / 快速上手 / 上线检查清单 /
  生态与对比（FAQ·对比·基准·路线图·Vue2-EOL）/ 组件 / 高级 / 高级联动
- **H1 口径**：**品牌定位句** —— 「中后台 CRUD 的配置层」（`brand.positioning`，`docs/brand/slogan.json` 单源）
- **渲染端身份**：H1 下方 `hero-identity` 行写明 `@es-plus/adapter-antdv` + 一行安装命令

### `es-eui`（Vue 2 + Element UI）

- **路由**：hash 路由
- **导航**：**顶栏 7 项 + 页内目录**（`App.vue` 顶栏；`DocShell` 依据 `utils/doc-nav.js` 的
  DOC_NAV 27 条生成子页侧栏）—— 因为 Element UI 2.x 的侧栏在窄屏表现差，且 Vue 2 站的
  页面层级更深（`/guide/*`、`/component/*`）
- **H1 口径**：同 `es-pc`（`brand.positioning` 单源）
- **渲染端身份**：`hero-identity` 行写明 `@es-plus/vue2` + `element-ui`

## 三、有意差异（不是不一致，是设计决定）

| # | 差异 | 主站 | es-pc | es-eui | 为什么允许 |
| --- | --- | --- | --- | --- | --- |
| 1 | 导航模型 | 顶栏 + 侧栏 | 纯侧栏 | 顶栏 + 页内目录 | 三站信息量与 UI 库布局能力不同；统一 DOM 会牺牲每站可用性（S8） |
| 2 | H1 口径 | 能力句（做什么） | 品牌定位句（是什么） | 品牌定位句 | 主站是入口、需要立刻说清价值；子站先回答「我是哪一端」（S24，本节即该约定的落点） |
| 3 | 组件文档深度 | 全量 API 表 + 能力边界 | 渲染端差异 + 能力边界 | 渲染端差异 + 能力边界 | 子站不重复主站全量 API（避免索引稀释），差异在子站强制列出 |
| 4 | 代码示例语法 | Vue 3 + Element Plus | Vue 3 + AntDV | Vue 2 + Element UI | 示例必须能直接抄进本站渲染端 |
| 5 | 主题 | 浅色 + 深色 | 浅色 + 深色 | **仅浅色** | Element UI 2.x 无官方深色方案，硬做会「半深半浅」（已在页脚声明） |
| 7 | 按钮主色 | 品牌色 `#3b82f6` | 品牌色 + AntDV 默认主色 | 品牌色 + Element UI 默认主色 | `--es-brand-primary` **三站同源**（`sync-tokens` 分发）；但组件库按钮沿用各库主色 —— 保留平台原生观感，硬改会与库的 hover/disabled 态错配（D35） |
| 6 | 中英双语 | 全站 i18n | 关键页（快速开始等）中英切换 | 同 es-pc | 翻译量 vs 收益；未翻译页不假装支持 |

> 差异 1/2 曾被审计列为「不一致」（S8/S24）。**处理方式是把它写进规范**（本节），
> 而不是强行统一 —— 统一 DOM 的代价大于收益，而无记录的差异会让下一个人反复"修"它。

## 四、机器可读事实块（由 `check:nav-coverage` 核对）

```
<!-- structure-facts:start -->
main.staticPages = 14
main.navTargets = 43
main.i18nKeys = 57
es-pc.staticPages = 29
es-eui.staticPages = 40
<!-- structure-facts:end -->
```

- 这些数字来自**源码现场解析**（router 静态路由 / 导航组件里的链接 / 两份 i18n 字典），
  不是手写记忆；
- 页面增删后若没更新本块，`check:nav-coverage` 会判红并打印「文档写 X，实际 Y」——
  这就是 S12「site-structure.md 过期会误导判断」的修法：**让文档被守卫钉住**。

## 五、一致性守护

| 守护 | 管什么 |
| --- | --- |
| `check:nav-coverage` | 每站静态页都有导航入口；导航目标都落到真实路由；i18n key 中英齐全；**本文档事实块与实际一致** |
| `check:site-pages` | 8 个页面族 × 3 站：存在 / 路由可达 / 模板非空壳 / 共享数据被 import |
| `check:home-identity` | 三站首屏写明本站渲染端与包名，且不出现另两端的包名 |
| `check:site-shells` / `check:subsites-llms` / `check:subsite-docs` | 静态外壳、子站 llms.txt、子站内容页均与单源同步 |
| `check:feature-coverage` | 三站案例台账与磁盘一致 |

> 骨架变更以本文档为单一真源：**先改骨架 → 再改三站 → 最后更新本文档的事实块**，
> 顺序反了会被守卫挡住（这正是它存在的意义）。

## 六、历史待办（已清空）

2026-08 版本列过四项待办（es-pc 补核心案例组、es-eui 顶栏收敛为侧栏、三站补生态组、
L1–L5 显式分组）。截至 2026-12：

- 生态组：**三站均已补齐**（S23）。
- 核心案例：三站均有「核心案例 / 案例与证据」与 Playground（S9/S15）。
- es-eui 顶栏：**有意保持**「顶栏 + 页内目录」（见第三节差异 1），不再作为待办。
- L1–L5 显式分组：改为「案例族 + Playground + AI 证据页」组织（`check:site-pages` 守 8 族）。
