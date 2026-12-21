# SSG / `/en/` + hreflang spike（2026-12-21，3.0 前置）

## 结论

**可行，但本轮不接生产。** 21 篇英文指南可以一一映射为 `/en/guide/<slug>/`，canonical / hreflang（en / zh-CN / x-default → 中文）/ sitemap alternates 自检 105 项全过；但现有站点的「文章路径预渲染 + 其余 hash」契约、内部链接改写、sitemap/llms、两套宿主（Pages + EdgeOne）与 `changelog` 摘要语义需要在一次独立批次里一起改，不能零散上线。

- 原型脚本（未接构建/部署）：`scripts/spike-en-paths.mjs`
- 输出：`.tmp-eval/spike-en/`（`en/guide/<slug>/index.html`、`en/guide/index.html`、`sitemap-en.xml`、`REPORT.md`、`report.json`；`.tmp-eval` 不入库）
- 重放：`node scripts/spike-en-paths.mjs`（自检失败退出 1）
- 关联决策：`docs-platform-ssg-decision-2026-12-19.md`（不迁框架/不切 history；`/en/` 只在 spike 中验证）、`english-routing-decision-2026-12-19.md`（21/21 英文页；`changelog` 为摘要）

## 原型结果（2026-12-21）

| 指标 | 结果 |
|---|---|
| 中文指南路径 | 21（`route-contract.articlePaths` 中的 `/guide/*`） |
| 英文页生成 | **21/21**（`doc-meta.enFile` 全覆盖；`migration` 用 `migrate-v1.4.md` 别名源） |
| 缺失 meta / 源文件 / 中文路径 | 0 / 0 / 0 |
| hreflang | **63 条**（每页 en / zh-CN / x-default；x-default 指向中文路径） |
| sitemap 片段 | 21 个 en URL，每个带 3 条 `xhtml:link` alternates |
| 正文合计 | 394,131 字符（用现有 `renderDocMarkdown` 渲染） |
| 正文内 `#/` 链接 | **119 条**（现有渲染器把站内链接统一改写成 hash —— 生产化必须改成 locale-aware 路径） |
| 自检断言 | 105 项，失败 0 |

样例：`.tmp-eval/spike-en/en/guide/getting-started/index.html` head：

```html
<link rel="canonical" href="https://main.esplus-ai.com/en/guide/getting-started/">
<link rel="alternate" hreflang="en" href="https://main.esplus-ai.com/en/guide/getting-started/">
<link rel="alternate" hreflang="zh-CN" href="https://main.esplus-ai.com/guide/getting-started/">
<link rel="alternate" hreflang="x-default" href="https://main.esplus-ai.com/guide/getting-started/">
```

## 生产化前必须解决的 6 件事（spike 发现）

1. **内部链接 locale-aware**：`renderDocMarkdown` 把所有 `.md` 站内绝对链接改写为 `#/...`（119 处）。`/en/` 静态页若保留 hash 链接，会把用户带回 hash 路由/locale 状态；需按输出语言改写为 `/en/guide/...`（或 `/guide/...`），并保留锚点；同时改 `rewriteInternalDocLinks` 或加输出选项。守卫要断言英文正文无 `#/guide/`。
2. **`changelog` 是摘要**：`changelog.en` 明确是摘要，完整记录仍中文。若为它生成 `/en/guide/changelog/`，hreflang 的「等价翻译」语义不严谨；建议：要么先不把它纳入 `/en/` 路径（保留当前 locale 切换摘要），要么在页面显式标注 summary 且 hreflang 仍指向中文完整页；不能伪装全文等价。
3. **sitemap / llms / robots**：现有 `sitemap.xml` 62 条（30 篇文章路径 + 32 静态 hash）；加 21 个 en URL 时，中文文章也要补 `xhtml:link` alternates（双向），`check:sitemap` 需同步扩展；`llms.txt` 现用 20 个 `.en.md` 内容镜像（不是 `/en/` 链接），需决定 en 页面链接写 `/en/guide/...` 还是继续 `/md` 镜像；`llms` 条目数 76/51 会变化。
4. **两套宿主 + 404/壳**：`/en/guide/<slug>/` 必须在 Pages（base `/es-plus/`）与 EdgeOne（base `/`）都真实预渲染；非文章页仍 hash；未知 `/en/*` 的 404 与旧 hash 链接重定向要有明确策略；**当前 EdgeOne 停更（见 RELEASE §11 / issue #10）未解决前不能上 `/en/`**（否则规范域会多出一批 404）。
5. **语言切换与 canonical**：`/guide/foo/` ↔ `/en/guide/foo/` 需要可发现切换（文章页内显示语言链接，而不是只靠 localStorage + hash）；切换不丢锚点/滚动；`<html lang>`、`og:locale`、JSON-LD `inLanguage` 同步；旧 hash `#/guide/foo` 仍需落到中文/当前 locale。
6. **只覆盖 21 篇指南**：组件 6 + 高级 3 的英文目前是 Tier 1 overlay（页面标题/导语；见 `components-advanced-english-strategy-2026-12-21.md`），不是全文英文；`/en/` 不能为它们生成空壳或伪翻译页。搜索索引若按语言分片，也需单独设计。

## 生产化批次建议（独立分支/批次，估计 1–2 天 + 20 分钟 CI/部署）

1. `route-contract`：为文章路径增加语言维度（或 `enPaths` 映射）与 `hreflang` 策略；`/en/` 仅 21 篇指南（`changelog` 暂缓，视摘要策略决定）。
2. `gen-prerender`：渲染 `/en/guide/<slug>/index.html`（复用 `renderDocMarkdown`，但启用 locale-aware 链接改写）；生成 `/en/guide/index.html`；中文文章 head 补 alternates；x-default 指向中文。
3. `gen-sitemap` / `gen-llms` / `check:*`：sitemap 双向 alternates、llms 语言链接、robots；扩展 live gate `paths`（en 页 200 + canonical/hreflang + 正文无 hash 站内链接 + sitemap）。
4. 壳/404/切换：文章页内语言切换与 `hreflang`、`<html lang>`；旧 hash 重定向；未知 `/en/*` 404 策略（Pages 404 / EdgeOne 控制台）；Search 索引按语言分片（若做）。
5. 两套宿主验收 + EdgeOne 重建能力确认；`check:consistency`、e2e、budget（en 文章页不应加载 SPA bundle）、live gate。
6. 组件/高级页只在 Tier 2 完成后考虑 `/en/`；`changelog` 摘要不伪造全文。

**停止条件**：EdgeOne 控制台仍无法重建（当前 issue #10）、或 404/旧链接策略未定、或 119 处 hash 链接未改完 —— 任一不满足不合并 `/en/`。

## 本次不做什么

- 不改 `route-contract` / `gen-prerender` / `gen-sitemap` / `gen-llms` / 部署；不生成/提交任何 `/en/` 生产文件；不切 history；不迁框架。
- 不把 spike 输出当交付物；`.tmp-eval/spike-en` 仅本地证据。
- 不改变当前「21 篇英文通过 locale 切换」的线上形态（`/en/` 仍未上线，`hreflang` 仍无）。
