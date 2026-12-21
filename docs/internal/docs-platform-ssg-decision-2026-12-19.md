# 文档平台路径化 / SSG / history 路由决策（2026-12-19，P2 / 3.0 前置）

## 状态
已接受；**本轮不迁框架、不上 SSG、不引入 history 路由**；保持 P0-2 已落地的「文章路径预渲染 + 非文章 hash 壳」契约。路径化（`/en/`、history）作为 3.0 独立 spike。

> 2026-12-21：`/en/` + hreflang 原型已完成，结果见 `ssg-en-hreflang-spike-2026-12-21.md`（21/21、63 hreflang、105 断言；未接生产；119 处 hash 链接与 sitemap/llms/404/EdgeOne 是生产化前置）。

## 当前契约（P0-2 / 2026-12-19 实网核对）
- **30 篇中文文章**（`docs/product/route-contract.json`）：路径式预渲染 HTML（`/<section>/<slug>/index.html`，canonical 为路径）；`gen-prerender` 生成真实正文。
- **其余静态页/应用页**：hash 路由（`/#/...`）；构建钩子生成 `noindex,follow` 跳转壳（hash canonical；子站 duplicate 指回主站）；`/guide/composition`、`/guide/ai-delivery`、`/advanced/use-composition` 这类静态 Vue 页也是 hash 壳，不冒充路径文章。
- `sitemap.xml`：62 条（文章路径 + 静态 hash）；`llms.txt`：76 条 / 51 个 `.md` 镜像（21 篇英文，changelog 为摘要）；`404.html` 兜底；API/结构化数据由 `site-seo`/`json-ld` 统一。
- 两套宿主：规范域（EdgeOne，base `/`）与 Pages 镜像（base `/es-plus/`）；壳/文章对两套 base 一致。
- 已知外部缺口：EdgeOne 未知路径软 404（200 首页，需控制台配 404）；非硬警告（base 指纹差异）保留。

## 为什么现在不迁 SSG / 不切 history
1. **契约已闭合**：文章有真实预渲染正文、壳有 noindex/hash canonical、llms/sitemap/SEO 同源；剩余 SEO 诉求（`/en/` 路径、hreflang、history 旧链接）是增量，不是现有契约失效。
2. **迁框架成本/风险**：VitePress/Docusaurus 需要重写主题/三站差异化/示例沙箱/搜索/深色模式/三端共用组件与大量守卫；当前站点是「Vue 应用 + 26 个静态壳 + 30 篇文章」的混合体，迁框架会同时动路由、构建、部署、样式与 e2e，收益不足以覆盖成本。
3. **history 路由的部署前提**：history 需要两套宿主（Pages 子路径 + EdgeOne）+ 404/rewrite 配合；当前 Pages 对未知路径给 404、EdgeOne 软 404 未配，直接上 history 会制造「深链 404/首页」与其自身 SEO 问题。
4. **`/en/` 与 hreflang 依赖路径化**（见 `english-routing-decision-2026-12-19.md`）；单独为英文开 history 会把两件事耦合在一起。

## 决策
1. **继续用现有 Vite 构建 + 路由清单预渲染**；`route-contract` 是唯一真源；文章/壳/llms/sitemap/404/SEO 继续由它派生。
2. **不迁 VitePress / Docusaurus / Astro**；如未来需要 SSG，优先在现有 Vite 上扩展（生成语言/history 维度），保留现有组件与主题。
3. **history 路由策略**：
   - 不提供任意路径的客户端回退（避免与真实 404 混淆、避免 SEO 软 404 扩散）；
   - 已知旧链接只允许**显式别名表**（`route-contract` 增 `aliases`，生成静态跳转页/redirect，并列入 404 检查）；当前只有 `/guide/composition`、`/guide/ai-delivery`、`/advanced/use-composition` 三个静态页壳，旧 hash 链接继续可用；
   - 新文章继续只用路径；非文章继续用 hash；直到 SSG spike 通过。
4. **`/en/` + hreflang**：只在 SSG/路径化 spike 中实现（`articlePaths` 增加语言维度、`sitemap` 增 `xhtml:link`、`llms` 增英文路径、canonical/hreflang 双向 + x-default、壳/404/页面语言属性）；进入条件见英文 ADR（核心英文 ≥80% 或英文 SEO 需求）。
5. **EdgeOne 软 404**：作为外部控制台项保留（`paths.soft404` 警告）；Pages 未知路径保持 404；不通过「把未知路径重写到首页」来掩盖。

## SSG / 路径化 spike 验收（未来批次）
- **必须**：在 Pages（base `/es-plus/`）与 EdgeOne（base `/`）两套宿主都可访问：
  - 30 篇中文文章 + 核心英文文章（若有）路径页；文章页真实正文、canonical、JSON-LD、`hreflang`/`x-default` 正确；
  - 所有非文章静态页仍为 hash 或显式别名跳转（无死链/循环）；
  - `sitemap.xml`、`llms.txt`（含 `.en.md`）、`404.html`、robots 一致；`check:site-shells`/`check:llms`/`check:sitemap`/`check:site-seo` 通过；
  - 旧 hash 链接与三个旧路径别名仍可用；未知路径在 Pages 404、EdgeOne 配置 404；
  - 首屏体积不破回归线（主站 ≤500KB），文章页无应用 bundle；构建时间可接受（≤3min/站）。
- **不要求**：全文搜索服务端化；评论/版本化文档；自动翻译。

## 影响/后续
- 不改当前 `route-contract`/生成器；P1-5 英文以 locale 内容存在（同 slug），不生成 `/en/`。
- 若启动 spike：先写原型（独立分支/脚本），验证两套宿主的 rewrite/404 与 base，再改 `route-contract`/生成器/守卫；不与功能批次混做。
- 关联：`english-routing-decision-2026-12-19.md`、`RELEASE.md` §1.4/§6（两套 base）、`release-live-gate` `paths.*` 组。
