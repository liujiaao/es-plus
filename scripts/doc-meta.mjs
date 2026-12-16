/**
 * 文档「最后更新」数据源：每个文档页的源文件 → 该文件最后一次提交的日期。
 *
 * 为什么不用手写日期表：手写的那份一定过期（审计 §文案：更新日志停在 1.1.x、
 * Vue2 站版本停在 v1.0.2）。为什么不在源码里 import 一份生成的 JSON：那样每提交
 * 一次文档就会产生一次「产物比提交早一天」的漂移，仓库里长期挂着一个脏文件。
 * 这里改成**构建期注入**：三站的 vite/vue-cli 配置调用 docMeta()，把结果作为
 * 编译常量 `__ES_DOC_META__` 注进去，磁盘上不落任何文件。
 *
 * 取数方式：一次 `git log --name-only` 扫全历史（倒序，某路径首次出现即最新提交），
 * 而不是对每个文件各起一个 git 进程 —— 后者在 Windows 上要几十次进程启动。
 * 没有 git（源码包分发、无历史的浅克隆）时退回文件 mtime，保证构建不失败。
 *
 * 用法：
 *   node scripts/doc-meta.mjs            # 打印三站映射，人工核对键名
 */

import { execFileSync } from 'node:child_process'
import { statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
export const ROOT = join(__dirname, '..')

/**
 * 每站「文档页键 → 源文件」清单。
 *
 * 键 = 页面在站内代码里查找用的 key（与路由/注册表同名），值 = 仓库相对路径。
 * 只有**真正的文档页**才登记：首页、案例、画廊、404 这类页面不显示「最后更新」
 * （它们不是文档，日期没有读者价值）。
 *
 * 组件/高级文档页的正文写在 component-doc.data.ts / advanced-doc.data.ts 里
 * （示例代码另有来源），所以日期取这两个数据文件 —— 页面上读到的字最后改于哪天。
 */
export const DOC_SOURCES = {
  'es-plus-docs': {
    'guide/why-es-plus': 'es-plus-docs/src/docs/why-es-plus.md',
    'guide/getting-started': 'es-plus-docs/src/docs/getting-started.md',
    'guide/installation': 'es-plus-docs/src/docs/installation.md',
    'guide/usage': 'es-plus-docs/src/docs/usage.md',
    'guide/crud-page': 'es-plus-docs/src/docs/crud-page.md',
    'guide/recipes': 'es-plus-docs/src/docs/recipes.md',
    'guide/vue2': 'es-plus-docs/src/docs/vue2.md',
    'guide/adapter-antdv': 'es-plus-docs/src/docs/adapter-antdv.md',
    'guide/mcp-server': 'es-plus-docs/src/docs/mcp-server.md',
    'guide/cli': 'es-plus-docs/src/docs/cli.md',
    'guide/permission-i18n': 'es-plus-docs/src/docs/permission-i18n.md',
    'guide/schema-setup': 'es-plus-docs/src/docs/schema-setup.md',
    'guide/migration': 'es-plus-docs/src/docs/migration.md',
    'guide/changelog': 'es-plus-docs/src/docs/changelog.md',
    'components': 'es-plus-docs/src/views/component-doc.data.ts',
    'advanced': 'es-plus-docs/src/views/advanced-doc.data.ts',
  },
  'es-pc': {
    guide: 'es-pc/src/views/Guide.vue',
    // 组件总览（S9）：DOC_NAV 的 key 是 'components'，这里必须同名
    components: 'es-pc/src/views/ComponentsIndex.vue',
    // 上线检查清单：正文由主站 markdown 单源生成（gen-subsite-docs.mjs），
    // 「最后更新」取页面源文件（模板）即可 —— 内容的真源时间由主站那篇 md 决定。
    'go-live-checklist': 'es-pc/src/views/GuideChecklist.vue',
    // 实战配方（P2-3b）：正文来自主站 markdown 单源
    'recipes': 'es-pc/src/views/GuideRecipes.vue',
    // S23 生态与对比：正文来自主站 markdown 单源，日期取页面模板源文件
    'faq': 'es-pc/src/views/GuideFaq.vue',
    'comparison': 'es-pc/src/views/GuideComparison.vue',
    'benchmark': 'es-pc/src/views/GuideBenchmark.vue',
    'roadmap': 'es-pc/src/views/GuideRoadmap.vue',
    'vue2-eol': 'es-pc/src/views/GuideVue2Eol.vue',
    'es-form': 'es-pc/src/views/EsForm.vue',
    'es-table': 'es-pc/src/views/EsTable.vue',
    'es-dialog': 'es-pc/src/views/EsDialog.vue',
    'es-crud-page': 'es-pc/src/views/EsCrudPage.vue',
    'es-error-boundary': 'es-pc/src/views/EsErrorBoundary.vue',
    'svg-icon': 'es-pc/src/views/SvgIcon.vue',
    advanced: 'es-pc/src/views/Advanced.vue',
    'es-vxe-table': 'es-pc/src/views/EsVxeTable.vue',
    'ai-tools': 'es-pc/src/views/AiTools.vue',
  },
  'es-eui': {
    '/guide': 'es-eui/src/views/guide/introduction.vue',
    '/components': 'es-eui/src/views/components-index.vue',
    '/guide/go-live-checklist': 'es-eui/src/views/guide/go-live-checklist.vue',
    '/guide/recipes': 'es-eui/src/views/guide/recipes.vue',
    // S23 生态与对比：正文来自主站 markdown 单源，日期取页面模板源文件
    '/guide/faq': 'es-eui/src/views/guide/faq.vue',
    '/guide/comparison': 'es-eui/src/views/guide/comparison.vue',
    '/guide/benchmark': 'es-eui/src/views/guide/benchmark.vue',
    '/guide/roadmap': 'es-eui/src/views/guide/roadmap.vue',
    '/guide/vue2-eol': 'es-eui/src/views/guide/vue2-eol.vue',
    '/guide/installation': 'es-eui/src/views/guide/installation.vue',
    '/guide/quickstart': 'es-eui/src/views/guide/quickstart.vue',
    '/guide/configuration': 'es-eui/src/views/guide/configuration.vue',
    '/guide/theme': 'es-eui/src/views/guide/theme.vue',
    '/guide/i18n': 'es-eui/src/views/guide/i18n.vue',
    '/guide/developer-guide': 'es-eui/src/views/docs/EsEuiDeveloperGuide.vue',
    '/component/installation': 'es-eui/src/views/component/installation.vue',
    // 组件站的「快速开始」复用指南页的组件（路由就是这么接的），日期也就同源
    '/component/quickstart': 'es-eui/src/views/guide/quickstart.vue',
    '/component/estable': 'es-eui/src/views/docs/EsTableDocs.vue',
    // 示例子页共用一份组件，日期同源（审计 P0-4 拆页）
    '/component/estable-columns': 'es-eui/src/views/docs/EsTableSubDocs.vue',
    '/component/estable-editing': 'es-eui/src/views/docs/EsTableSubDocs.vue',
    '/component/estable-business': 'es-eui/src/views/docs/EsTableSubDocs.vue',
    '/component/vxetable': 'es-eui/src/views/docs/VxeTableDocs.vue',
    '/component/esform': 'es-eui/src/views/docs/EsFormDocs.vue',
    '/component/esdialog': 'es-eui/src/views/docs/EsDialogDocs.vue',
    '/component/escrudpage': 'es-eui/src/views/docs/EsCrudPageDocs.vue',
    '/component/eserrorboundary': 'es-eui/src/views/docs/EsErrorBoundaryDocs.vue',
    '/component/svgicon': 'es-eui/src/views/docs/SvgIconDocs.vue',
    '/component/combination': 'es-eui/src/views/docs/CombinationDocs.vue',
  },
}

let dateCache = null

/** 仓库内每个路径的最新提交日期（一次 git log，倒序扫描）。 */
function gitDateMap() {
  if (dateCache) return dateCache
  const map = new Map()
  try {
    const raw = execFileSync(
      'git',
      ['log', '--format=%x01%cs', '--name-only', '--no-renames', '--no-color'],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 }
    )
    for (const record of raw.split('\u0001')) {
      const lines = record.split('\n')
      const date = (lines.shift() || '').trim()
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
      for (const line of lines) {
        const path = line.trim()
        if (path && !map.has(path)) map.set(path, date)
      }
    }
  } catch {
    // 没有 git / 没有历史：保持空表，由调用方退回 mtime
  }
  dateCache = map
  return map
}

function mtimeDate(relPath) {
  try {
    return statSync(join(ROOT, relPath)).mtime.toISOString().slice(0, 10)
  } catch {
    return ''
  }
}

/**
 * @param {keyof typeof DOC_SOURCES} site
 * @returns {Record<string, string>} 页面键 → YYYY-MM-DD
 */
export function docMeta(site) {
  const sources = DOC_SOURCES[site]
  if (!sources) throw new Error(`doc-meta: 未知站点 ${site}`)
  const dates = gitDateMap()
  const meta = {}
  for (const [key, rel] of Object.entries(sources)) {
    const date = dates.get(rel) || mtimeDate(rel)
    if (date) meta[key] = date
    else console.warn(`doc-meta: 找不到 ${rel} 的日期（${site}/${key}）`)
  }
  return meta
}

// ---------------------------------------------------------------------------
// CLI
//
// `node scripts/doc-meta.mjs`            打印三站映射，便于核对键名是否与路由一致
// `node scripts/doc-meta.mjs --json <站>` 输出单站的 JSON，供 **CJS** 构建配置取数
//
// 为什么要留一个 JSON 出口：es-eui 是 vue-cli（webpack）工程，构建配置必须是 CJS，
// 而本模块是 ESM（es-plus-docs / es-pc 的 vite 配置直接 import 它）。Node 20 的
// require() 读不了 ESM，与其把映射表抄成第二份 .cjs，不如开一个子进程按需取。
// ---------------------------------------------------------------------------
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/doc-meta.mjs')) {
  const jsonFlag = process.argv.indexOf('--json')
  if (jsonFlag !== -1) {
    const site = process.argv[jsonFlag + 1]
    if (!DOC_SOURCES[site]) {
      console.error(`doc-meta: --json 需要站点名，可选：${Object.keys(DOC_SOURCES).join(' / ')}`)
      process.exit(1)
    }
    process.stdout.write(JSON.stringify(docMeta(site)))
  } else {
    for (const site of Object.keys(DOC_SOURCES)) {
      console.log(`\n== ${site}`)
      const meta = docMeta(site)
      for (const [key, date] of Object.entries(meta)) console.log(`  ${date}  ${key}`)
    }
  }
}
