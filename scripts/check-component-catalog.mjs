#!/usr/bin/env node
/**
 * 守卫：组件总览目录的一致性（阶段 4 / WP-S1 · S9）。
 *
 * ## 守四件事
 *
 * A. **新鲜度**：三站 `src/data/generated/components.js` 必须与单源
 *    `docs/product/components.json` 重新生成的结果逐字节一致（生成物不许手改）。
 *
 * B. **`renderers` 不许是手写声明**：生成物里每个 `renderers.<端>` 必须等于
 *    「该端包内 `src/components/<id>/` 是否存在」。手写「支持」会过期，
 *    页面就会对用户撒谎 —— 这是本守卫存在的首要理由。
 *
 * C. **每个组件的文档路径真实存在**：`docsPath` 必须落在该站路由表里
 *    （主站是 `/components/:name` 参数路由，单独判）。路径错 = 卡片点进去 404。
 *
 * D. **被页面使用 + 路由可达**：每站必须有页面 import 生成物，且路由表里有总览页。
 *    「数据生成了没人用」「页面做了没入口」都是这类新页面的典型失败方式。
 *
 * 同样遵守纪律：本守卫**只** import 纯模块 `lib/component-catalog.mjs`，
 * 绝不 import 可执行生成器（否则会先把被检查对象重写再比对，永远绿）。
 *
 * 退出码：0 = 全绿；1 = 有缺口。
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CATALOG_SITES,
  RENDERERS,
  targetOfCatalog,
  moduleForSite,
  readCatalog,
  supportsIn,
} from './lib/component-catalog.mjs'
import { stripCommentsFor, selfProofSourceText } from './lib/source-text.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}

{
  const bad = selfProofSourceText()
  if (bad) {
    console.error(`❌ 剥注释工具自证失败：${bad}`)
    process.exit(1)
  }
}

/** 路由表里是否存在某路径（支持一层嵌套的简易解析） */
function routePaths(file) {
  const s = readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n')
  const out = new Set()
  const events = []
  let depth = 0
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '{') depth++
    else if (s[i] === '}') depth--
    else if (s[i] === 'p' && s.startsWith('path:', i)) events.push({ depth, index: i })
  }
  const stack = []
  for (const ev of events) {
    const vm = /^path:\s*['"`]([^'"`]*)['"`]/.exec(s.slice(ev.index))
    if (!vm) continue
    const value = vm[1]
    while (stack.length && stack[stack.length - 1].depth >= ev.depth) stack.pop()
    const parent = stack.length ? stack[stack.length - 1].path : ''
    let full
    if (value.startsWith('/')) full = value
    else if (value === '') full = parent || '/'
    else full = `${parent === '/' ? '' : parent}/${value}`
    if (!full.startsWith('/')) full = '/' + full
    full = full.replace(/\/$/, '') || '/'
    out.add(full)
    stack.push({ depth: ev.depth, path: full })
  }
  return out
}

const ROUTERS = {
  'es-plus-docs': 'es-plus-docs/src/router/index.ts',
  'es-pc': 'es-pc/src/router/index.js',
  'es-eui': 'es-eui/src/router/index.js',
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue
      walk(abs, out)
    } else if (/\.(vue|js|ts)$/.test(entry.name)) out.push(abs)
  }
  return out
}

const catalog = readCatalog()

for (const site of CATALOG_SITES) {
  const rel = `${site}/src/data/generated/components.js`
  const abs = targetOfCatalog(site)

  // A. 新鲜度
  if (!existsSync(abs)) {
    fail(`${rel} 不存在（运行 npm run components:gen）`)
    continue
  }
  const expected = moduleForSite(site)
  const actual = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
  if (actual !== expected) {
    fail(`${rel} 与单源 ${'docs/product/components.json'} 不一致（运行 npm run components:gen）`)
  }

  // B. renderers 必须等于机械检测结果
  const parsed = JSON.parse(actual.slice(actual.indexOf('export default ') + 'export default '.length))
  for (const item of parsed.components) {
    for (const renderer of Object.keys(RENDERERS)) {
      const expectedFlag = supportsIn(item.id, renderer)
      if (item.renderers[renderer] !== expectedFlag) {
        fail(
          `${rel} 的 ${item.id}.renderers.${renderer} = ${item.renderers[renderer]}，` +
            `但该端包内${expectedFlag ? '有' : '没有'}这个组件目录 —— 手写声明过期了`,
        )
      }
    }
  }

  // C. docsPath 必须真实可达
  const paths = routePaths(ROUTERS[site])
  // 主站是参数路由 /components/:name —— 只有路由存在并不够：docsData 里没有该 key 时页面是空壳。
  // （2026-12-14 组合审计 D-03：components.json 指向 /components/es-dialog，但 docsData 无 es-dialog）
  const DOC_DATA_SRC = readFileSync(join(ROOT, 'es-plus-docs/src/views/component-doc.data.ts'), 'utf8').replace(/\r\n/g, '\n')
  const docsBody = DOC_DATA_SRC.slice(DOC_DATA_SRC.indexOf('export const docsData'))
  const docKeys = new Set([...docsBody.matchAll(/^ {2}'([a-z][a-z0-9-]*)': \{$/gm)].map((m) => m[1]))
  if (docKeys.size < 5) {
    fail(`主站 component-doc.data.ts 只解析出 ${docKeys.size} 个组件页（预期 ≥5）—— 解析失败不能当成全通过`)
  }
  for (const item of parsed.components) {
    const p = item.docsPath
    if (!p) {
      fail(`${rel} 的 ${item.id} 缺少 docsPath（该站没有对应文档页？单源里补上）`)
      continue
    }
    if (site === 'es-plus-docs') {
      // 参数路由：/components/<slug>
      const slug = p.replace('/components/', '')
      if (![...paths].some((r) => r === '/components/:name')) {
        fail(`主站路由里没有 /components/:name，组件文档页无法打开`)
      }
      if (!p.startsWith('/components/') || !slug) {
        fail(`主站 ${item.id} 的 docsPath「${p}」应为 /components/<slug> 形态`)
      } else if (!docKeys.has(slug)) {
        fail(
          `主站 ${item.id} 的文档路径「${p}」指向的组件页 '${slug}' 不在 component-doc.data.ts 的 docsData 里 —— 卡片点进去是空壳`,
        )
      }
    } else if (!paths.has(p)) {
      fail(`${site} 路由表里没有 ${item.id} 的文档路径「${p}」—— 卡片点进去会 404`)
    }
  }

  // D1. 被页面 import
  let used = false
  for (const file of walk(join(ROOT, site, 'src'))) {
    if (file === abs) continue
    const text = stripCommentsFor(readFileSync(file, 'utf8'), file)
    if (text.includes('data/generated/components')) {
      used = true
      break
    }
  }
  if (!used) fail(`${site}：没有页面 import 生成物 ${rel} —— 总览页没接上数据`)

  // D2. 总览页路由可达
  if (!paths.has('/components')) {
    fail(`${site} 路由表里没有 /components —— 组件总览页做了但没有入口`)
  }
}

// E. 单源自身完整性：id 必须等于三端包目录名（否则机械检测会得到「三端都没有」）
for (const c of catalog.components) {
  for (const [renderer, base] of Object.entries(RENDERERS)) {
    if (!existsSync(join(ROOT, base, c.id))) {
      fail(`单源里的组件 id「${c.id}」在 ${renderer} 的包目录里不存在（拼错了？）`)
    }
  }
}

if (failures.length) {
  console.error(`\n组件总览守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(
  `✅ 组件总览：${catalog.components.length} 个组件 × ${CATALOG_SITES.length} 站，` +
    `目录数据最新、renderers 与三端包目录一致、文档路径可达、页面已接线`,
)
