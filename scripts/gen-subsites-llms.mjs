#!/usr/bin/env node
/**
 * 两个子站的 `llms.txt`（阶段 4 / WP-S2 · S17）。
 *
 * ## 缺陷
 *
 * 机器可读入口此前**只在主站**：`es-pc/public/llms.txt` 与 `es-eui/public/llms.txt`
 * 都不存在。而 llmstxt.org 的口径是「站点根放一份 llms.txt」—— AI 工具访问子站
 * 时既拿不到索引，也不知道**同一份配置在这站对应哪个包**。
 *
 * ## 为什么子站只出索引、不出 `.md` 镜像
 *
 * 主站的镜像来自「源 markdown 原文」（那才是唯一真源，镜像不改一个字节）。
 * 两个子站的页面是**手写 Vue 组件**，没有对应的 markdown 原文 —— 若现在生成镜像，
 * 只能是「把渲染结果再转成 markdown」，那是**第二真源**，正文一改就会漂。
 *
 * 所以子站做两件事，都是能长期守住的：
 *   1. 一份**索引**：告诉 AI 工具「本站是哪个渲染端、装哪个包、有哪些页面」；
 *   2. 明确指向主站的 `.md` 镜像 —— 内容级文档**只有一份**，不复制。
 *
 * 用法：node scripts/gen-subsites-llms.mjs [--check]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const isCheck = process.argv.includes('--check')

/** 每站：来源（构建产物里的标题/描述）+ 路由 + 站点信息 */
const SITES = [
  {
    site: 'es-pc',
    dist: 'es-pc/dist',
    router: 'es-pc/src/router/index.js',
    origin: 'https://antdv.esplus-ai.com',
    pkg: '@es-plus/adapter-antdv',
    uiLib: 'Ant Design Vue 4.x',
    uiPkg: 'ant-design-vue',
    renderer: 'Ant Design Vue',
  },
  {
    site: 'es-eui',
    dist: 'es-eui/dist',
    router: 'es-eui/src/router/index.js',
    origin: 'https://esui.esplus-ai.com',
    pkg: '@es-plus/vue2',
    uiLib: 'Element UI 2.x',
    uiPkg: 'element-ui',
    renderer: 'Vue 2 + Element UI',
  },
]

/** 解析 router → [{path, title}]（与 gen-site-shells 同一套一层嵌套解析） */
function routesOf(routerRel) {
  const src = readFileSync(join(ROOT, routerRel), 'utf8').replace(/\r\n/g, '\n')
  const out = []
  const events = []
  let depth = 0
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') depth--
    else if (src[i] === 'p' && src.startsWith('path:', i)) events.push({ depth, index: i })
  }
  const stack = []
  for (const ev of events) {
    const rest = src.slice(ev.index, ev.index + 400)
    const pm = /^path:\s*['"`]([^'"`]*)['"`]/.exec(rest)
    if (!pm) continue
    const value = pm[1]
    const tm = /meta:\s*\{[^}]*title:\s*['"`]([^'"`]+)['"`]/.exec(rest)
    while (stack.length && stack[stack.length - 1].depth >= ev.depth) stack.pop()
    const parent = stack.length ? stack[stack.length - 1].path : ''
    let full
    if (value.startsWith('/')) full = value
    else if (value === '') full = parent || '/'
    else full = `${parent === '/' ? '' : parent}/${value}`
    if (!full.startsWith('/')) full = '/' + full
    full = full.replace(/\/$/, '') || '/'
    stack.push({ depth: ev.depth, path: full })
    if (full === '/' || full.includes(':') || full.includes('*')) continue
    out.push({ path: full, title: tm ? tm[1] : '' })
  }
  return out
}

/** 从构建产物取站点标题与描述（构建产物是这两项的既成事实） */
function siteMetaOf(distRel) {
  const file = join(ROOT, distRel, 'index.html')
  if (!existsSync(file)) return null
  const html = readFileSync(file, 'utf8')
  return {
    title: /<title>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? '',
    description:
      /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html)?.[1]?.trim() ?? '',
  }
}

/** 按路径前缀粗分组（子站路由没有 group 元数据，用前缀就够了） */
function groupOf(path) {
  if (path.startsWith('/component')) return '组件文档'
  if (path.startsWith('/guide')) return '开发指南'
  if (path.startsWith('/ai')) return 'AI 工具链'
  return '页面'
}

const GROUP_ORDER = ['开发指南', '组件文档', 'AI 工具链', '页面']

function buildSite(site) {
  const meta = siteMetaOf(site.dist)
  if (!meta) return { error: `${site.dist}/index.html 不存在 —— 先构建该站` }

  const routes = routesOf(site.router)
  if (routes.length === 0) return { error: `${site.site}: 路由表解析为空` }

  const groups = new Map()
  for (const r of routes) {
    const g = groupOf(r.path)
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g).push(r)
  }

  const lines = []
  lines.push(`# ${meta.title}`)
  lines.push('')
  lines.push(`> ${meta.description}`)
  lines.push('')
  lines.push(`本站是 ES-Plus 的 **${site.renderer}** 渲染端文档。`)
  lines.push('')
  lines.push('## 安装')
  lines.push('')
  lines.push('```bash')
  lines.push(`npm i ${site.pkg} ${site.uiPkg}`)
  lines.push('```')
  lines.push('')
  lines.push(`> 本站 UI 库：${site.uiLib}（大版本需匹配 peerDependencies）。同一份 JSON 配置在三个渲染端通用；换端只需换包名，业务配置不变。`)
  lines.push('')
  lines.push('## 内容级文档（唯一真源）')
  lines.push('')
  lines.push(
    `本站页面是**手写 Vue 组件**，没有对应的 markdown 原文；内容级文档请读主站的机器可读入口（不复制，避免第二真源漂移）：`,
  )
  lines.push('')
  lines.push('- [主站 llms.txt](https://main.esplus-ai.com/llms.txt)')
  lines.push('- [指南 markdown 镜像](https://main.esplus-ai.com/md/guide/getting-started.md)')
  lines.push('')

  for (const g of GROUP_ORDER) {
    const items = groups.get(g)
    if (!items || items.length === 0) continue
    lines.push(`## ${g}`)
    lines.push('')
    for (const it of items) {
      // 与主站/route-contract 同口径：非文章页是 hash 地址；壳页只是 noindex 跳转落地页。
      lines.push(`- [${it.title || it.path}](${site.origin}/#${it.path})`)
    }
    lines.push('')
  }

  lines.push('## 三站')
  lines.push('')
  lines.push('- [主站（Vue 3 + Element Plus）](https://main.esplus-ai.com/llms.txt)')
  lines.push('- [Ant Design Vue 站](https://antdv.esplus-ai.com/llms.txt)')
  lines.push('- [Vue 2 + Element UI 站](https://esui.esplus-ai.com/llms.txt)')
  lines.push('')

  return { text: lines.join('\n') }
}

let changed = 0
const summary = []

for (const site of SITES) {
  const built = buildSite(site)
  if (built.error) {
    console.error(`✗ ${built.error}`)
    changed++
    continue
  }
  const target = join(ROOT, site.site, 'public', 'llms.txt')
  const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null
  summary.push(`${site.site} ${built.text.split('\n').length} 行`)
  if (current === built.text) continue
  changed++
  if (isCheck) {
    console.error(`✗ ${site.site}/public/llms.txt 过期或缺失（运行 npm run llms:subsites）`)
    continue
  }
  writeFileSync(target, built.text)
  console.log(`✎ 已写入 ${site.site}/public/llms.txt`)
}

if (isCheck) {
  if (changed) process.exit(1)
  console.log(`✅ 子站 llms.txt 均为最新（${summary.join(' / ')}）`)
} else {
  console.log(changed ? `✅ 已更新 ${changed} 个子站 llms.txt` : '✅ 已是最新')
}
