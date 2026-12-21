# 英文路由与文档平台路径决策（2026-12-19，P1-5 / P2 收敛）

## 状态
已接受；**本轮不引入 `/en/` 路径路由、`hreflang` 或文档框架迁移**；先扩英文覆盖（首批 4 篇），路径化留给 SSG/3.0。

## 现状（2026-12-19）
- 文档站是 **hash 路由**（`/#/guide/<slug>`）；文章预渲染/路径 canonical 只覆盖 30 篇**中文**文章（`route-contract`），英文正文不是独立路由，是同一 slug 的第二语言内容（`doc-meta.enFile` + `doc-registry.contentEn`）。
- 现有英文：`getting-started` / `why-es-plus` / `vue2`（含 C 映射小节）/ `mcp-server` / `comparison` / `roadmap` / `migration`（`migrate-v1.4.md` 别名）+ 首批 `installation` / `faq` / `vue2-eol` / `go-live-checklist` + 第二批 `adapter-antdv` / `schema-setup` + 第三批 `permission-i18n` / `recipes` / `benchmark` + 第四批 `cli` / `usage` / `contributing` + 第五批 `crud-page` + 第六批 `changelog`（英文摘要）→ **21/21 篇指南有英文页**（见 `facts.articles.en`）；其中 `changelog` 仅为摘要（完整生成记录仍中文）；组件 6 篇、高级用法 3 篇仍以中文为准。
- `llms.txt` 对已有英文正文会同时输出 `md/guide/<slug>.en.md` 镜像；`robots`/`sitemap` 只列文章路径（中文）；`hreflang` 目前没有。
- 站点语言切换是运行时 locale（`zh-CN`/`en-US`），不改 URL；`html lang` 与正文语言一致由现有实现处理。

## 为什么现在不做 `/en/`
1. **路径路由依赖 SSG/宿主重写**：30 篇中文文章已用 `guide/<slug>/index.html` 路径；再加 `/en/guide/<slug>/` 是第二套预渲染路线，需要扩展 route-contract、sitemap、shells、llms、404、Pages/EdgeOne 重写与 base 逻辑 —— 属于文档平台改造（P2/3.0），不是「翻译几篇」能顺带做完的。
2. **半套 hreflang 比没有更糟**：只有部分页面有 `/en/` 时，缺失页的 `hreflang`、canonical、x-default 会互相矛盾；全量路径化前不发布不完整 hreflang。
3. **hash 路由下 `#` 后的语言不进 HTTP 缓存/索引**；在 SSG 决策（`/en/` 与 history 路由同一批）里一起设计才自洽。

## 决策
1. **页面语言仍由 locale 切换**；英文内容与中文共用 slug/URL（与现有 8 篇一致），不复制路由。
2. **英文覆盖按价值排序**：
   - 已落地：getting-started、why、vue2（含 C 映射小节）、mcp-server、comparison、roadmap、migration、installation、faq、vue2-eol、go-live-checklist、adapter-antdv、schema-setup、permission-i18n、recipes、benchmark、cli、usage、contributing、crud-page、changelog（摘要）（21 篇）；
   - 组件 6 篇 / 高级 3 篇：**Tier 1 英文 overlay 已落地**（页面 title + description；英文界面顶部显式提示其余仍中文；策略见 `components-advanced-english-strategy-2026-12-21.md`）；不计入指南 21/21，Tier 2（特性卡 + 示例分组）为下一批；API 表保持中文源。
   - `changelog.en` 的**当前版本表与最新发布索引已自动生成**（`changelog:gen` 写 AUTO 块；`check:changelog` 校验），叙述性要点仍人工维护；`usage` H1/meta/FAQ 已统一为「全局配置 / Global Config」，`crud-page` 统一为「整页 CRUD 指南 / Full-page CRUD Guide」。
   - `/en/` + hreflang：已完成 **spike**（`scripts/spike-en-paths.mjs`；21/21、63 hreflang、105 断言；见 `ssg-en-hreflang-spike-2026-12-21.md`）；未接生产，生产化需 locale-aware 链接改写（119 处 hash）、sitemap/llms、两套宿主与 404、changelog 摘要语义、EdgeOne 恢复。
   - 组件/高级 API 页跟随中文源更新节奏，不先翻「会立刻过期」的长表。
3. **`/en/` 路径 + `hreflang` 的进入条件**（与 3.0 SSG 决策绑定，满足其一再开）：
   - 文档站迁移到预渲染/路径路由（SSG 或可生成 `/en/` 页面），且核心英文页覆盖 ≥ 80% 导航首屏；
   - 或业务需要英文 SEO/独立 URL（例如对外推广英文站）。
   届时扩展 route-contract（`articlePaths` 含语言维度）、`sitemap`（`xhtml:link`）、`llms`、`site-seo`、`shells`/`404`，并加 `hreflang` 双向 + `x-default`；不在 hash 路由上硬加。
4. **canonical/robots 仍以中文路径页为唯一 canonical**；英文 locale 页不单独声称 canonical，直到路径化。
5. **事实与计数单源**：英文篇数以 `docs/product/facts.json` 的 `articles.en` 为准（由 doc registry 生成），不手写；`ls`/claims 守卫会校验。

## 与 P2 文档平台（SSG/history）的关系
- 维持「文章预渲染 + 非文章 hash 壳」的现状（P0-2 已统一契约），不迁框架；history 路由只做 404/重定向兼容。
- SSG/路径化 spike 的验收：30+ 篇中文文章、英文核心页、`/en/`、history 旧链接、Pages/EdgeOne 两套 base 均可生成且守卫可复跑；未达到前不动路由。
- 不建议引入 VitePress/Docusaurus 之类的整套框架；更可能是「现有 Vite 构建 + 路由清单预渲染」扩展语言/history 维度。

## 验证
- `check:bundle-sources`（enFile/CONTENT_EN/磁盘三者一致）；`check:llms`；`check:guide-pages`；`check:site-claims`；`check:doc-numbers`；`check:release-state`（facts 新鲜度）。
- 本轮首批 4 篇：见 `facts.articles.en` 与 `llms.txt` 的 `md/guide/*.en.md` 条目。

## 后续
- 下一批英文：adapter-antdv / schema-setup / permission-i18n / benchmark（等 benchmark 数字稳定）；组件/高级页按需。
- SSG/`/en/`/hreflang：单独批次（P2/3.0），先出可复跑 spike 再改 route-contract。
