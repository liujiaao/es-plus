#!/usr/bin/env node
/**
 * 守卫：两个子站的 `llms.txt`（阶段 4 / WP-S2 · S17）。
 *
 * ## 缺陷
 *
 * 机器可读入口此前**只在主站**。AI 工具访问子站时，既拿不到索引，
 * 也不知道「同一份配置在这站对应哪个包」—— 而装错渲染端正是最常见的第一次失败。
 *
 * ## 子站只出索引、不复制 `.md` 镜像（刻意的口径）
 *
 * 主站的镜像是「源 markdown 原文」（唯一真源）。子站页面是**手写 Vue 组件**，
 * 没有 markdown 原文；硬生成镜像 = 第二真源，正文一改就漂。
 * 所以子站索引必须**明确指向主站镜像**，而不是自己造一份。
 *
 * ## 判据
 *
 * A. 文件存在且**不是空壳**（有 H1、引用块摘要、安装命令）；
 * B. 安装命令用的是**本站**包名与**本站** UI 库包名（不能出现另两端的包）；
 * C. 每条站点页链接都指向**本站** origin（不能串到别站），且路径在该站路由表里；
 * D. 必须给出「内容级文档指向主站镜像」的入口（至少一条 `main.esplus-ai.com/md/`）；
 * E. 三站互链完整（本站索引里列出另外两站的 llms.txt）。
 *
 * 退出码：0 = 全绿；1 = 有缺口。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}

const SITES = [
  {
    site: 'es-pc',
    router: 'es-pc/src/router/index.js',
    origin: 'https://antdv.esplus-ai.com',
    pkg: '@es-plus/adapter-antdv',
    uiPkg: 'ant-design-vue',
    others: ['@es-plus/vue3', '@es-plus/vue2', 'element-plus', 'element-ui'],
  },
  {
    site: 'es-eui',
    router: 'es-eui/src/router/index.js',
    origin: 'https://esui.esplus-ai.com',
    pkg: '@es-plus/vue2',
    uiPkg: 'element-ui',
    others: ['@es-plus/vue3', '@es-plus/adapter-antdv', 'element-plus', 'ant-design-vue'],
  },
]

/** 解析路由 → 静态页路径集合（与外壳生成器同一套解析） */
function staticPaths(routerRel) {
  const src = readFileSync(join(ROOT, routerRel), 'utf8').replace(/\r\n/g, '\n')
  const out = new Set()
  const events = []
  let depth = 0
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') depth--
    else if (src[i] === 'p' && src.startsWith('path:', i)) events.push({ depth, index: i })
  }
  const stack = []
  for (const ev of events) {
    const pm = /^path:\s*['"`]([^'"`]*)['"`]/.exec(src.slice(ev.index, ev.index + 200))
    if (!pm) continue
    const value = pm[1]
    while (stack.length && stack[stack.length - 1].depth >= ev.depth) stack.pop()
    const parent = stack.length ? stack[stack.length - 1].path : ''
    let full
    if (value.startsWith('/')) full = value
    else if (value === '') full = parent || '/'
    else full = `${parent === '/' ? '' : parent}/${value}`
    if (!full.startsWith('/')) full = '/' + full
    full = full.replace(/\/$/, '') || '/'
    stack.push({ depth: ev.depth, path: full })
    if (full !== '/' && !full.includes(':') && !full.includes('*')) out.add(full)
  }
  return out
}

for (const site of SITES) {
  const rel = `${site.site}/public/llms.txt`
  const abs = join(ROOT, rel)
  if (!existsSync(abs)) {
    fail(`${rel} 不存在（运行 npm run llms:subsites）—— 子站没有机器可读入口`)
    continue
  }
  const text = readFileSync(abs, 'utf8')

  // A. 不是空壳
  if (!/^# \S/m.test(text)) fail(`${rel}: 缺少 H1（llmstxt.org 要求）`)
  if (!/^> /m.test(text)) fail(`${rel}: 缺少引用块摘要（\`> 一句话说明\`）`)
  if (!/npm i /.test(text)) fail(`${rel}: 没有一行安装命令 —— 读者不知道装哪个包`)

  // B. 安装命令必须是本站包 + 本站 UI 库
  const installLines = text.split('\n').filter((l) => /npm i /.test(l))
  for (const line of installLines) {
    if (!line.includes(site.pkg)) {
      fail(`${rel}: 安装命令里没有本站包名 ${site.pkg}（${line.trim()}）`)
    }
    if (!line.includes(site.uiPkg)) {
      fail(`${rel}: 安装命令里没有本站 UI 库 ${site.uiPkg}（${line.trim()}）`)
    }
    for (const other of site.others) {
      if (line.includes(other)) {
        fail(`${rel}: 安装命令里出现**别的端**的包 ${other} —— 装错渲染端是新人最常见的失败`)
      }
    }
  }

  // C. 站点页链接指向本站 origin，且 hash 路由在路由表里（2026-12-19 与主站契约统一）
  const paths = staticPaths(site.router)
  const siteLinks = [...text.matchAll(new RegExp(`\\]\\((${site.origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^)]*)\\)`, 'g'))].map(
    (m) => m[1],
  )
  if (siteLinks.length < 3) {
    fail(`${rel}: 只列出 ${siteLinks.length} 个本站页面 —— 索引太薄，AI 工具看不出站点结构`)
  }
  for (const url of siteLinks) {
    const raw = url.replace(site.origin, '').replace(/\/$/, '') || '/'
    // 资源文件（llms.txt 自身、图片、schema）不是页面，不该出现在路由表里
    if (/.[a-z0-9]+$/i.test(raw)) continue
    if (raw === '/') continue
    if (raw.startsWith('/#')) {
      const route = raw.slice(2) // '/#/quickstart' → '/quickstart'
      if (!paths.has(route)) fail(`${rel}: hash 链接 ${url} 指向路由表里没有的路径（点开是 404）`)
      continue
    }
    // 路径式非资源链接只可能是文章；子站没有预渲染，因此一律应为 hash。
    fail(`${rel}: 站点页 ${url} 应使用 #/route（壳页只是 noindex 跳转落地页，不是正文页）`)
  }
  // 反向：站内链接不该串到别站 origin（除了明确的三站互链与主站镜像）
  const otherOriginLinks = [...text.matchAll(/\]\((https:\/\/(?!main\.esplus-ai\.com)[a-z0-9.-]+esplus-ai\.com[^)]*)\)/g)]
    .map((m) => m[1])
    .filter((u) => !u.startsWith(site.origin))
  if (otherOriginLinks.length > 2) {
    fail(`${rel}: 有 ${otherOriginLinks.length} 条链接指向别的站（除三站互链外不该有）`)
  }

  // D. 内容级文档指向主站镜像
  if (!text.includes('main.esplus-ai.com/md/')) {
    fail(`${rel}: 没有指向主站 markdown 镜像的入口 —— 子站不复制正文，必须告诉 AI 去哪读`)
  }

  // E. 三站互链
  for (const peer of ['main.esplus-ai.com/llms.txt', 'antdv.esplus-ai.com/llms.txt', 'esui.esplus-ai.com/llms.txt']) {
    if (!text.includes(peer)) fail(`${rel}: 三站互链里缺少 ${peer}`)
  }
}

if (failures.length) {
  console.error(`\n子站 llms.txt 守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log('✅ 子站 llms.txt：两站都有索引（H1 + 摘要 + 本站安装命令 + 页面列表 + 主站镜像入口 + 三站互链），链接全部有落点')
