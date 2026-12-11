/**
 * 站点检查的**单一清单**（Wave 3 · S4）。
 *
 * 三个站点（es-pc / es-eui / es-plus-docs）技术栈分裂是既定结构，不重写；但「加一个页面
 * 要记得改五个门禁」的认知成本必须降下来。这里把散在 package.json 里的站点相关守卫
 * 收成两张有序清单：
 *
 *   · SITE_CHECKS       —— 站点结构 / 文档声明 / 分发（`check:site` 直接跑它）
 *   · DOCS_TOKEN_CHECKS —— 文档镜像 / 品牌 token（`docs:sync` 之后才有意义）
 *
 * 消费方：
 *   · `scripts/check-site.mjs`（`npm run check:site`）—— 人类/部署用的一键入口；
 *   · `scripts/lib/guard-groups.mjs` —— `check:consistency` 按同一份清单**逐项**跑，
 *     保持「一处红不遮其余」的既有语义。
 *
 * 新增站点守卫：只改这里，然后确认 `check:consistency` 的分组清单与
 * `check:consistency:legacy` 仍然逐项相等（runner 会自己拒绝不一致）。
 */
export const SITE_CHECKS = Object.freeze([
  'check:site-nav',
  'check:doc-nav',
  'check:dark-mode',
  'sites:check',
  'check:readme',
  'check:site-claims',
  'check:changelog',
  'check:page-meta',
  'check:subpage-title',
  'check:nav-coverage',
  'check:search-index',
  'check:sitemap',
  'check:llms',
  'check:playground-table',
  'check:ai-endpoint',
  'check:mcp-flow-shape',
  'check:demo-validate-promise',
  'check:ai-gallery-host-guard',
  'check:pc-large-data-guard',
  'check:site-seo',
  'check:bundle-sources',
  'check:distribution',
  'check:deps',
  'check:analytics',
  'check:data-schemas',
  'check:doc-schemas',
  'check:brand-assets',
  'check:theme-bridge',
  'check:scaffold',
])

export const DOCS_TOKEN_CHECKS = Object.freeze([
  'schemas:check',
  'docs:check',
  'check:docs-layout',
  'tokens:check',
  'brand:check',
])
