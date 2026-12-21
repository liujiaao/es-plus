/**
 * 指南的**元数据**：可访问的 slug、中英标题、英文正文的文件名。
 *
 * 为什么不和正文放在一起：正文是 24 份 markdown（343 KB 原文 / 120 KB gz），以前它们
 * 静态 import 在 `doc-registry.ts` 里，而注册表又被搜索索引静态引用 —— 于是**每一页**的
 * 首屏都背着全部指南正文（`index` 那个块 219.8 KB gz 里的大头）。
 *
 * 现在分两条腿：
 *   · 浏览器：本文件（几百字节）给标题与 slug；正文由 `doc-content.ts` 用惰性 glob
 *     按 slug 单独取（一次一篇）。
 *   · 构建侧：`doc-registry.ts` 仍然静态 import 全部正文 —— prerender / llms / sitemap
 *     这些脚本在 Node 里跑，没有 `import.meta.glob`，也不在乎首屏。
 *
 * 两条腿必须叠在同一个 slug 清单上，否则「侧栏有、页面没有」这类漂移会静默发生：
 * `npm run check:bundle-sources` 会对账本文件、`doc-registry.ts`、磁盘上的 .md 三处。
 *
 * `enFile` 是**不带 .md 的文件名**：英文正文一律叫 `<slug>.en.md`，迁移指南是唯一历史例外
 * （英文正文是 `migrate-v1.4.md`，单源在根 docs/）。这里每个英文条目都显式写 `enFile`；
 * 带了 `titleEn` 却没有英文正文的就是「只有标题译了，正文仍是中文」。
 */
export type DocMeta = { title: string; titleEn?: string; enFile?: string }

export const DOC_META: Record<string, DocMeta> = {
  'why-es-plus': { title: '为什么是 ES-Plus', titleEn: 'Why ES-Plus', enFile: 'why-es-plus.en' },
  'getting-started': { title: '快速开始', titleEn: 'Getting Started', enFile: 'getting-started.en' },
  'installation': { title: '安装', titleEn: 'Installation', enFile: 'installation.en' },
  'usage': { title: '使用', titleEn: 'Global Config', enFile: 'usage.en' },
  // 整页 CRUD 的完整指南：与 /components/es-crud-page（API 页）分工不同 ——
  // 那页是「有哪些键」，这页是「按什么顺序把整页配出来」。
  'crud-page': { title: '整页 CRUD（EsCrudPage）', titleEn: 'Full-page CRUD Guide', enFile: 'crud-page.en' },
  'vue2': { title: 'Vue 2 指南', titleEn: 'Vue 2 Guide', enFile: 'vue2.en' },
  'adapter-antdv': { title: 'Ant Design Vue 适配器', titleEn: 'Ant Design Vue Adapter', enFile: 'adapter-antdv.en' },
  'mcp-server': { title: 'MCP Server', titleEn: 'MCP Server', enFile: 'mcp-server.en' },
  'cli': { title: 'CLI 工具', titleEn: 'CLI', enFile: 'cli.en' },
  'permission-i18n': { title: '权限与国际化', titleEn: 'Permissions & i18n', enFile: 'permission-i18n.en' },
  'schema-setup': { title: 'IDE 配置自动补全', titleEn: 'IDE Schema Setup', enFile: 'schema-setup.en' },
  'migration': { title: '迁移指南', titleEn: 'Migration Guide', enFile: 'migrate-v1.4' },
  'changelog': { title: '更新日志', titleEn: 'Changelog', enFile: 'changelog.en' },
  // 生态与关于（路线图 3.7）：顺序与侧栏一致 —— 先决策材料，再路线图，最后参与方式
  'faq': { title: '常见问题', titleEn: 'FAQ', enFile: 'faq.en' },
  'comparison': { title: '与其它方案对比', titleEn: 'Compare & Moat', enFile: 'comparison.en' },
  'benchmark': { title: '性能与准确率基准', titleEn: 'Benchmark', enFile: 'benchmark.en' },
  'roadmap': { title: '路线图与版本策略', titleEn: 'Roadmap & Versioning', enFile: 'roadmap.en' },
  'vue2-eol': { title: 'Vue 2 支持周期', titleEn: 'Vue 2 Support Window', enFile: 'vue2-eol.en' },
  'contributing': { title: '贡献指南', titleEn: 'Contributing', enFile: 'contributing.en' },
  // 实战配方（P2-3b）：10 个可抄配方，三站同源（正文由主站 markdown 单源生成）
  'recipes': { title: '实战配方', titleEn: 'Recipes', enFile: 'recipes.en' },
  // 上线前的自检清单：直接回答「用完了、要上线，还差点什么」（审计 WP-S4 / S26）
  'go-live-checklist': { title: '上线检查清单', titleEn: 'Go-Live Checklist', enFile: 'go-live-checklist.en' },
}

/** 可访问的 /guide/:name 集合（侧栏、搜索、Doc.vue 渲染与构建期脚本共用） */
export const GUIDE_SLUGS = Object.keys(DOC_META)
