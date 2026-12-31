# 三端站点同构骨架（site-structure）

> **本文档是三站结构的单一真源。** 三站导航与页面据它对齐，避免「导航逻辑、案例编号、
> AI 内容深度」跨站割裂。
>
> **它不会悄悄过期**：下面的「机器可读事实块」由 `check:nav-coverage` 逐项核对 ——
> 三站的静态页数、主站导航目标数与 i18n key 数一旦变化而本文档没同步，守卫立即判红。

## 一、同构的骨架（P1，2026-12-17）

三站覆盖同一套 **7 组导航骨架 + 两条主线 + 证据/边界**（内容层面同构）：

| # | 骨架 | 内容 | 三站现状 |
| --- | --- | --- | --- |
| 1 | 首页 | 双主线定位（一份配置，两条主路）+ 首屏证据 + 渲染端身份 + 4 承诺卡（整页 CRUD / 自由组合 / 三端按端适配 / AI 可验证交付） | ✅ 三站（子站 H1 保留品牌定位句） |
| 2 | 两条主线 | `/two-routes` 决策表；`/demos/crud` 整页 CRUD 完整故事；`/demos/composition` 自由组合工作台；`/guide/composition`、`/advanced/use-composition` | ✅ 主站；es-pc 组合工作台链主站/本端示例；es-eui 本地 `/demos/composition` 为 Vue 2.6 映射运行实例（`@es-plus/vue2/vue26` + `typescript:false`）；as-is 不可运行仍如实标注 |
| 3 | 整页 CRUD | 完整指南 / 完整示例 / 旗舰案例 / AI 一句话成页；es-pc 完整示例 = EsCrudPage、es-eui = EsCrudPage | ✅ 三站 |
| 4 | 自由组合 | 组合指南 / 组合工作台 / useComposition / 片段拼装 / 组合画廊（18 例仅事实检视） | ✅ 主站；es-pc 链主站；es-eui 本地映射运行实例（/demos/composition）+ 片段/画廊 |
| 5 | AI 原生 | AI 工坊 / 可验证交付 / MCP / CLI / 案例画廊（origin·本端 claim）/ 工具工作流 / 评测 / 三栏对照 | ✅ 三站（主站最全；子站链主站 canonical） |
| 6 | 组件 | 组件总览 / EsForm / EsTable / EsDialog / useDialog 弹窗 / 自由组合 / EsCrudPage / 高级联动 / vxe / Playground | ✅ 三站 |
| 7 | 迁移与上线 / 对比与关于 | Vue2 指南 / AntDV 适配 / 迁移 / 权限 i18n / Schema 接入 / Vue2 EOL / 上线检查 / 版本矩阵；对比（含护城河）/ 路线图 / FAQ / 变更 / 贡献 | ✅ 主站；子站按端裁剪并链主站 |

**同构 ≠ 同一份 DOM**。三站导航模型、布局能力、渲染端限制不同；规范的是「**7 组同名同序 + 两条主线入口 + 证据可查 + 边界如实**」，实现方式允许不同。

## 二、三站实际结构（2026-12-17 核对）

### 主站 `es-plus-docs`（Vue 3 + Element Plus）

- **路由**：hash 路由（`/#/…`）；21 个静态页（含 `/two-routes`、`/capabilities`、`/demos/crud`、`/demos/composition`、`/guide/composition`、`/guide/ai-delivery`、`/advanced/use-composition`）
- **导航单源**：`docs/product/navigation.json` → `src/data/generated/navigation.js`；顶栏 7 项 + 侧栏 **7 组 / 47 项**
- **侧栏分组**：开始(7) / 整页 CRUD(4) / 自由组合(5) / AI 原生(8) / 组件(10) / 迁移与上线(8) / 对比与关于(5)
- **H1 口径**：能力句 —— 「一份配置，两条主路 / 整页 CRUD 与自由组合」（`home.heroTitleLine1/2`，i18n 单源）
- **发布态**：无顶部 ReleaseBanner（2026-12-29 移除）；发布态信息在 `/guide/ai-delivery`、`/capabilities` 与 README 中由 `docs/product/release-state.json` 单源驱动
- **渲染端身份**：H1 下方 `hero-identity` 行写明 `@es-plus/vue3`

### `es-pc`（Vue 3 + Ant Design Vue）

- **路由**：hash 路由；29 个静态页
- **导航**：**纯侧栏 7 组**（`DocLayout`）；顶栏仅搜索/主题，landing **保留侧栏**（P1 修：此前 landing 隐藏侧栏且无顶栏主导航 → 桌面无导航）
- **侧栏分组**：开始 / 整页 CRUD / 自由组合 / AI 原生 / 组件 / 迁移与上线 / 对比与关于（与主站同名同序；本端没有的页链主站 canonical）
- **H1 口径**：品牌定位句「中后台 CRUD 的配置层」
- **发布态**：无顶部横幅；由正文中的发布态区块承载
- **渲染端身份**：H1 下方 `hero-identity` 行写明 `@es-plus/adapter-antdv` + 一行安装命令

### `es-eui`（Vue 2 + Element UI）

- **路由**：hash 路由；39 个静态页（`/component/installation`、`/component/quickstart` 改为重定向，不再作为页面）；`/demos/composition` 为 Vue 2.6 映射运行实例（`duplicate:true`，canonical 指回主站）
- **导航**：顶栏 7 项（首页 / 两条主线(主站) / 快速开始 / 组件 / AI 原生 / 对比 / Playground）+ 左栏 **7 组**（`utils/nav-groups.js`，与主站同名同序）+ 右栏 TOC
- **左栏分组**：开始 / 整页 CRUD / 自由组合 / AI 原生 / 组件 / 迁移与上线 / 对比与关于
- **H1 口径**：品牌定位句（`brand.positioning` 单源）
- **发布态**：无顶部横幅；由正文中的发布态区块承载
- **渲染端身份**：`hero-identity` 行写明 `@es-plus/vue2` + `element-ui`

## 三、有意差异（不是不一致，是设计决定）

| # | 差异 | 主站 | es-pc | es-eui | 为什么允许 |
| --- | --- | --- | --- | --- | --- |
| 1 | 导航模型 | 顶栏 7 + 侧栏 7 组/47 项 | 纯侧栏 7 组 | 顶栏 7 + 左栏 7 组 + 右栏 TOC | 三站信息量与 UI 库布局能力不同；7 组同名同序保证可迁移 |
| 2 | H1 口径 | 能力句（两条主路） | 品牌定位句 | 品牌定位句 | 主站是入口、先讲价值；子站先回答「我是哪一端」 |
| 3 | 内容深度 | 完整两条主线 demo + 全部指南 | 本端完整页 + 主站 canonical 组合/交付 | Vue2 本端页 + 主站 canonical 组合/交付 | 子站不重复全量内容，差异强制列出；主站是 canonical |
| 4 | 代码示例语法 | Vue 3 + Element Plus | Vue 3 + AntDV | Vue 2 + Element UI | 示例必须能直接抄进本站渲染端 |
| 5 | 主题 | 浅色 + 深色 | 浅色 + 深色 | **仅浅色** | Element UI 2.x 无官方深色方案（页脚已声明） |
| 6 | 中英双语 | 全站 i18n | 关键页中英切换 | 同 es-pc | 未翻译页不假装支持 |
| 7 | 发布态呈现 | 无顶部横幅；`/guide/ai-delivery` 与 README 承载 | 同左 | 同左 | 2026-12-29 按要求移除顶部 ReleaseBanner；发布态仍由 `release-state.json` 单源驱动 |

> 差异 1/2 是设计决定（S8/S24），不是待修缺陷；P1 把它们统一到 **7 组同名同序**，同时保留各端导航模型。

## 四、机器可读事实块（由 `check:nav-coverage` 核对）

```
<!-- structure-facts:start -->
main.staticPages = 21
main.navTargets = 48
main.i18nKeys = 1
es-pc.staticPages = 30
es-eui.staticPages = 39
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

**静态层契约（2026-12-19）**：`scripts/lib/route-contract.mjs` 从注册表派生 31 篇预渲染文章页 —— 它们才是**路径 canonical**（`gen-prerender` 生成真实正文）；其余静态路由（含 `/guide/composition` 等静态 Vue 页）是 **hash canonical**，构建钩子（Vite `closeBundle` / es-eui build 末尾）生成 `noindex,follow` 的跳转壳；`llms.txt` 的站点页链接用 hash、内容走 `/md/` 镜像；`sitemap`/`site-seo`/`json-ld`/`shells`/`llms` 共用同一契约。`deploy-docs` 在部署前生成并校验 shells，避免“CI 单独验壳、部署却没有壳”。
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
