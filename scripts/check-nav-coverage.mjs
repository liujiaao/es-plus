#!/usr/bin/env node
/**
 * 主站「页面 ↔ 导航」双向覆盖检查。
 *
 * 背景：这不是理论问题，而是已经发生过的两件事 ——
 *   1. `/ai-gallery`、`/ai-gallery/composition`、`/ai-gallery/workflows`、
 *      `/fragment-dashboard`、`/native-vs-ai` 五页做过、能打开、也被 sitemap 收录，
 *      但侧栏与顶栏**一条入口都没有**。只有手里已经存着 URL 的人才进得来，
 *      读者与搜索引擎都当它不存在 —— 做了等于没做。
 *   2. 反过来也成立：导航里写一个 `/advanced/xxx`，而 advanced-doc 里没有这个 slug，
 *      点进去是「页面不存在」。这类死链在构建期不报错，只有人点到才发现。
 *
 * 两件事的共同点：**路由表、注册表、导航清单是四份独立的数据**，靠人肉同步。
 * 所以这里做双向闭包：
 *   1. 路由表里的每个静态页（不含参数、通配）都必须能在顶栏或侧栏找到入口；
 *   2. 导航里的每个链接都必须落到真实路由；落进参数路由（`/guide/:name` 等）的，
 *      slug 必须真实存在于对应注册表 —— 否则就是死链；
 *   3. 导航引用的每个 i18n key 在 zh-CN / en-US **两份**字典里都要在 ——
 *      漏一份，另一种语言下就是裸 key 或空白；
 *   4. 侧栏内同一路径不得出现两次（复制粘贴加错组时很容易发生）。
 *
 * 不改路由、不改注册表，只做对账。新增页面后如果忘了加入口，这里会红。
 *
 * ## 子站（2026-12 审计 G9）
 *
 * 此前本守卫只锁主站（`SITE` 是常量），于是 es-pc 的 `/quickstart` 长期是孤儿页、
 * 两站的 5 个 AI 证据页只能从 `/cases` 卡片绕进去 —— 「做了没人找得到」在主站被守住、
 * 在子站无人看管。现在三站都做同一件事，只放宽两处：
 *   · 子站没有参数路由与 i18n 字典，第 2/3 条只对主站跑；
 *   · 子站导航结构不同（es-pc 在 DocLayout、es-eui 在 App.vue），各自解析。
 *
 * 用法：node scripts/check-nav-coverage.mjs
 * 退出码：0 = 双向覆盖完整；1 = 有孤儿页 / 死链 / 缺翻译。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { readText } from './lib/text-sync.mjs'
import { objectKeys } from './gen-sitemap.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const SITE = 'es-plus-docs'

const ROUTER = `${SITE}/src/router/index.ts`
const HEADER = `${SITE}/src/components/layout/AppHeader.vue`
const SIDEBAR = `${SITE}/src/components/layout/AppSidebar.vue`
const LOCALES = [`${SITE}/src/locales/zh-CN.json`, `${SITE}/src/locales/en-US.json`]

let failed = false
const fail = (msg) => {
  failed = true
  console.error(`❌ ${msg}`)
}
const toLF = (s) => s.replace(/\r\n?/g, '\n')
const read = (p) => {
  const abs = join(ROOT, p)
  if (!existsSync(abs)) {
    fail(`文件缺失：${p}`)
    return ''
  }
  return toLF(readFileSync(abs, 'utf8'))
}

/**
 * 路由表 → [{ path, name }]，**支持一层嵌套**（es-pc / es-eui 都在用）。
 *
 * 子级 `path: ''` 表示「就是父级本身」（`/guide` + `''` → `/guide`），
 * 其余相对段拼在父级后面；以 `/` 开头的子级是绝对路径，原样使用。
 * 只处理一层：三站的实际结构就是一层，多一层时应当显式扩展而不是猜。
 */
function parseNestedRoutes(src) {
  // 先剥注释：注释里出现的 `path: '…'` / `children: [` 会把配对算法带偏，
  // 而错位的后果是「孤儿页检查静默通过」—— 本仓最忌讳的形态（宁可解析失败也要红）。
  const code = stripComments(src)
  const out = []
  // 括号配对找出所有 `children: [` 的范围（[start, end)）。
  const ranges = []
  for (let i = code.indexOf('children: ['); i !== -1; i = code.indexOf('children: [', i + 1)) {
    let depth = 0
    let j = i + 'children: ['.length - 1
    for (; j < code.length; j++) {
      if (code[j] === '[') depth += 1
      else if (code[j] === ']') {
        depth -= 1
        if (depth === 0) break
      }
    }
    ranges.push([i, j])
  }

  // 逐个 `path:` 判定：落在某个 children 范围内 ⇒ 子路由（与最近的父 path 拼接）。
  const pathRe = /\bpath: '([^']*)'/g
  const nameRe = /\bname: '([^']+)'/g
  const all = []
  let m
  while ((m = pathRe.exec(code))) {
    // 取该 path 之后最近的一个 name（路由对象里 name 紧跟 path 或在其后不远）
    nameRe.lastIndex = m.index
    const nm = nameRe.exec(code)?.[1]
    all.push({ index: m.index, path: m[1], name: nm ?? '' })
  }

  // name 必须属于**同一个路由对象**：只接受「下一个 path 之前」的那个 name。
  // 否则重定向这类没有 name 的路由会借用后面路由的 name（`/theme` 曾被记成 AiTools）。
  const nextPathIndex = (idx) => all.find((x) => x.index > idx)?.index ?? code.length
  for (const entry of all) {
    const limit = nextPathIndex(entry.index)
    nameRe.lastIndex = entry.index
    const nm = nameRe.exec(code)
    entry.name = nm && nm.index < limit ? nm[1] : ''
  }

  for (const entry of all) {
    const owner = ranges.find(([s, e]) => entry.index > s && entry.index < e)
    if (!owner) {
      out.push({ path: entry.path, name: entry.name })
      continue
    }
    // 父级：owner 之前最近的一条 path
    const parent = [...all].reverse().find((x) => x.index < owner[0])
    const base = (parent?.path ?? '').replace(/\/+$/, '')
    const joined = entry.path.startsWith('/')
      ? entry.path
      : `${base}/${entry.path}`.replace(/\/{2,}/g, '/')
    out.push({ path: joined || '/', name: entry.name })
  }
  return out
}

/** 去掉 `//` 行注释与 `/* *\/` 块注释（**不碰字符串**，URL 里的 `//` 要保留）。 */
function stripComments(src) {
  let out = ''
  let inStr = null
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    const next = src[i + 1]
    if (inStr) {
      out += ch
      if (ch === inStr && src[i - 1] !== '\\') inStr = null
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inStr = ch
      out += ch
      continue
    }
    if (ch === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i++
      out += '\n'
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++
      i += 1
      continue
    }
    out += ch
  }
  return out
}

/** 路由表 → [{ path, name }]，按 `\n  {\n` 切块，避免跨对象误匹配 */
function parseRoutes(src) {
  const routes = []
  for (const block of src.split(/\n {2}\{\n/).slice(1)) {
    const path = block.match(/^\s*path: '([^']+)'/m)?.[1]
    const name = block.match(/^\s*name: '([^']+)'/m)?.[1]
    if (path && name) routes.push({ path, name })
  }
  return routes
}

/**
 * 参数路由 → 单段匹配的正则；通配路由不参与「nav 必须落到真实页」的判定。
 * 只认「末段是一个参数」的形式（`/guide/:name`）—— 静态段在前的写法才能推出
 * 该 slug 属于哪张注册表；多参数路由（将来若有）请在此扩展，否则会静默跳过。
 */
function paramPattern(path) {
  if (path.includes('*')) return null
  const segs = path.split('/').filter(Boolean)
  if (!segs.length || !segs[segs.length - 1].startsWith(':')) return null
  if (segs.slice(0, -1).some((s) => s.startsWith(':'))) return null
  const prefix = `/${segs.slice(0, -1).join('/')}`
  return { prefix, re: new RegExp(`^${prefix}/([^/]+)$`) }
}

const norm = (p) => p.replace(/[?#].*$/, '').replace(/\/$/, '') || '/'

/** 从组件里取导航目标：顶栏读 router-link 的 to，侧栏读 items 的 path */
function parseHeaderLinks(src) {
  return [...src.matchAll(/<router-link\s+to="([^"]+)"/g)].map((m) => m[1])
}
function parseSidebarLinks(src) {
  return [...src.matchAll(/\bpath: '([^']+)'/g)].map((m) => m[1])
}

/** 组件里引用的 i18n key：顶栏 t('…')，侧栏 titleKey / labelKey */
function parseI18nKeys(src) {
  const keys = new Set()
  for (const m of src.matchAll(/\bt\('([^']+)'\)/g)) keys.add(m[1])
  for (const m of src.matchAll(/\b(?:titleKey|labelKey): '([^']+)'/g)) keys.add(m[1])
  return [...keys]
}

/** 递归收集某目录下所有 .vue/.js 源码，用于「哪些页面被别处链到」的判定。 */
function collectLinkTargets(roots) {
  const out = []
  const walk = (rel) => {
    const abs = join(ROOT, rel)
    if (!existsSync(abs)) return
    for (const name of readdirSync(abs)) {
      if (name === 'node_modules' || name === 'dist') continue
      const childRel = `${rel}/${name}`
      const childAbs = join(ROOT, childRel)
      const st = statSync(childAbs)
      if (st.isDirectory()) walk(childRel)
      else if (/\.(vue|js|ts)$/.test(name)) out.push(readFileSync(childAbs, 'utf8'))
    }
  }
  for (const r of roots) walk(r)
  return out.join('\n')
}

/** 嵌套 key 是否存在于字典（点号分段） */
function hasKey(dict, dotted) {
  let cur = dict
  for (const seg of dotted.split('.')) {
    if (cur === null || typeof cur !== 'object' || !(seg in cur)) return false
    cur = cur[seg]
  }
  return typeof cur === 'string' && cur.trim().length > 0
}

function main() {
  const routerSrc = read(ROUTER)
  const headerSrc = read(HEADER)
  const sidebarSrc = read(SIDEBAR)

  const routes = parseRoutes(routerSrc)
  if (routes.length < 10) {
    fail(`只从 ${ROUTER} 解析出 ${routes.length} 条路由 —— 解析规则与源码结构脱节（改了写法请同步本脚本）`)
    return 1
  }

  // 注册表：参数路由的 slug 从这些数据文件来，不手抄
  const registries = {
    '/guide': objectKeys(read(`${SITE}/src/docs/doc-meta.ts`), 'DOC_META'),
    '/components': objectKeys(read(`${SITE}/src/views/component-doc.data.ts`), 'docsData'),
    '/advanced': objectKeys(read(`${SITE}/src/views/advanced-doc.data.ts`), 'docsData'),
    '/ai-gallery': objectKeys(read(`${SITE}/src/cases/generated/registry.js`), 'AI_CASES'),
  }
  for (const [prefix, slugs] of Object.entries(registries)) {
    if (!slugs.length) fail(`${prefix} 对应的注册表里一个 slug 都没解析到 —— 死链检查会静默失效`)
  }
  const slugSet = (prefix) => new Set(registries[prefix] || [])

  // P1：主站导航单源 docs/product/navigation.json（7 组 45 项 + 顶栏 7 项）→
  // generated navigation.js → AppSidebar/AppHeader。导航面不再手写在 Vue 里，
  // 守卫改读单源；组名/顺序/重复/孤儿/落点/三站同名同序由本守卫与 check:navigation 校验。
  const NAV = JSON.parse(read('docs/product/navigation.json'))
  const navLinks = NAV.sections.flatMap((x) => x.items.map((i) => norm(i.path)))
  const headerLinks = NAV.top.map((t) => norm(t.path))
  const sidebarLinks = navLinks
  const allLinks = new Set([...headerLinks, ...sidebarLinks])

  const staticRoutes = routes.filter((r) => !r.path.includes(':') && !r.path.includes('*'))
  const paramRoutes = routes.map((r) => paramPattern(r.path)).filter(Boolean)
  const byPath = new Map(routes.map((r) => [norm(r.path), r]))

  // ── 0. 导航单源结构（7 组 / 组名与顺序 / 无重复）──
  const GROUPS = ['开始', '整页 CRUD', '自由组合', 'AI 原生', '组件与引擎', '迁移与上线', '对比与关于']
  if (NAV.sections.length !== 7) fail(`navigation.json 应为 7 组（实际 ${NAV.sections.length}）`)
  NAV.sections.forEach((sec, i) => {
    if (sec.title !== GROUPS[i]) fail(`navigation.json 第 ${i + 1} 组应为「${GROUPS[i]}」（实际 ${sec.title}）`)
    if (!sec.titleEn || !Array.isArray(sec.items) || sec.items.length === 0) fail(`navigation.json 组「${sec.title}」缺 titleEn/items`)
  })
  const dupNav = sidebarLinks.filter((p, i) => sidebarLinks.indexOf(p) !== i)
  if (dupNav.length) fail(`navigation.json 侧栏路径重复：${[...new Set(dupNav)].join(', ')}`)

  // ── 1. 每个静态页都要有入口 ──
  const orphans = staticRoutes.filter((r) => !allLinks.has(norm(r.path))).map((r) => `${r.path}（${r.name}）`)
  if (orphans.length) {
    fail(
      `以下静态页在顶栏与侧栏都没有入口（做了没人找得到）：\n     ${orphans.join('\n     ')}\n` +
        '   请在 AppHeader.vue 或 AppSidebar.vue 里补一条，不要只靠 sitemap。',
    )
  }

  // ── 2. 每个导航目标都要落到真实路由（参数路由还要落到真实 slug）──
  for (const link of allLinks) {
    if (byPath.has(link)) continue
    const hit = paramRoutes.find((p) => p.re.test(link))
    if (!hit) {
      fail(`导航链接没有对应路由：${link}（点了就是 404）`)
      continue
    }
    const slug = link.match(hit.re)[1]
    const set = slugSet(hit.prefix)
    if (set.size && !set.has(slug)) {
      fail(`导航链接 ${link} 的 slug「${slug}」不在注册表里（点了是「页面不存在」）`)
    }
  }

  // ── 3. 导航引用的 i18n key 两份字典都要有 ──
  const dicts = LOCALES.map((p) => {
    const raw = read(p)
    if (!raw) return { path: p, dict: null }
    try {
      return { path: p, dict: JSON.parse(raw) }
    } catch (e) {
      fail(`${p} 不是合法 JSON：${e.message}`)
      return { path: p, dict: null }
    }
  })
  const keys = [...new Set([...parseI18nKeys(headerSrc), ...parseI18nKeys(sidebarSrc)])]
  if (!keys.length) fail('导航组件里没解析到任何 i18n key —— 解析规则与源码结构脱节')
  for (const { path, dict } of dicts) {
    if (!dict) continue
    const missing = keys.filter((k) => !hasKey(dict, k))
    if (missing.length) fail(`${path} 缺少导航用到的 key：${missing.join(', ')}`)
  }

  // ── 4. 侧栏内同一路径不得重复 ──
  const seen = new Map()
  for (const link of sidebarLinks) seen.set(link, (seen.get(link) || 0) + 1)
  const dupes = [...seen].filter(([, n]) => n > 1).map(([p, n]) => `${p} ×${n}`)
  if (dupes.length) fail(`侧栏里同一路径出现了多次：${dupes.join(', ')}`)

  // ── 5. 子站：每个静态页也要有入口（G9）──
  //
  // 只做「孤儿页」这一半（第 1 条规则）：子站没有参数路由表与 i18n 字典，另两条不适用。
  // 解析面逐个站点写死，因为三站的导航结构本来就不是一回事（这是既定结构，不重写）。
  const SUB_SITES = [
    {
      site: 'es-pc',
      router: 'es-pc/src/router/index.js',
      // 只认**导航面**：侧栏 DocLayout。这里故意不把整站源码算进来 ——
      // 「某个页面里链到了它」不等于「导航里有入口」，那正是本守卫要咬的缺陷
      // （es-pc 的 /quickstart 曾长期只被首页链到、侧栏没有）。
      navs: ['es-pc/src/layouts/DocLayout.vue'],
    },
    {
      site: 'es-eui',
      router: 'es-eui/src/router/index.js',
      // 顶栏 + 目录表：es-eui 的侧栏由 utils/doc-nav.js 的 `key:` 表驱动（DocShell），
      // 那张表就是它的导航面，不是「随便一个页面里链到」。
      navs: ['es-eui/src/App.vue', 'es-eui/src/utils/doc-nav.js', 'es-eui/src/utils/nav-groups.js'],
    },
  ]
  /** 子站静态页数（S12 的文档事实块要用；在下面循环里现场算出） */
  const subStaticCounts = {}
  for (const sub of SUB_SITES) {
    // 子站用**嵌套路由**（`path: 'installation'` 相对父级 `/guide`），主站是扁平的。
    // 直接套 parseRoutes 会把子路由读成 `/installation`（不存在）—— 先做一遍路径拼接。
    const subRoutes = parseNestedRoutes(read(sub.router))
    if (process.env.NAV_COVERAGE_DEBUG) {
      console.log(`   [debug] ${sub.site} 解析到 ${subRoutes.length} 条：`)
      for (const r of subRoutes) console.log(`     ${r.path} (${r.name})`)
    }
    if (subRoutes.length < 5) {
      fail(
        `只从 ${sub.router} 解析出 ${subRoutes.length} 条路由 —— 解析规则与源码结构脱节` +
          `（改了写法请同步本脚本）`,
      )
      continue
    }
    // 「有没有入口」按**站点内可达**判定：导航组件里有，或者别的页面里链到它。
    // 只看导航组件会把 es-eui 这类「顶栏 7 项 + 各页自带目录」的结构误判成几十个孤儿；
    // 只看单页又会漏掉真正没人链的页。/  所以把两者合并成一个可达集。
    const navSrc = sub.navs.map(read).join('\n')
    // 两站都用 `to="/xxx"` / `path: '/xxx'` 两种写法之一，一次收齐。
    const subLinks = new Set(
      [
        ...navSrc.matchAll(/<router-link\s+to="([^"]+)"/g),
        ...navSrc.matchAll(/\bto: '([^']+)'/g),
        ...navSrc.matchAll(/\bpath: '([^']+)'/g),
        ...navSrc.matchAll(/\$router\.push\('([^']+)'\)/g),
        ...navSrc.matchAll(/:to="'([^']+)'"/g),
        // es-eui 的目录表用 `key: '/component/xxx'` 声明目标（DocShell 据它生成侧栏）
        ...navSrc.matchAll(/\bkey: '([^']+)'/g),
      ].map((m) => norm(m[1])),
    )
    if (!subLinks.size) {
      fail(`${sub.site} 的导航里没解析到任何链接（${sub.navs.join(' / ')}）—— 本守卫正在空转`)
      continue
    }
    // 只认「真的渲染一页」的路由：参数/通配路由不算，**重定向**（没有 name）也不算 ——
    // 重定向不是页面，它本来就不该在导航里有独立入口（`/theme` 是 `/guide/theme` 的旧地址）。
    const subStatic = subRoutes.filter(
      (r) => r.name && !r.path.includes(':') && !r.path.includes('*'),
    )
    subStaticCounts[sub.site] = subStatic.length
    /**
     * 子站的「故意不留入口」白名单。
     *
     * 只允许一种情况：**这条路由与另一条已在导航里的路由是同一个页面**（父级布局路由 +
     * 默认子路由的组合）。真正「做了没人找得到」的页面不许进这里 —— 那种要么补入口，要么下架。
     */
    const SUB_ALIASES = {
      'es-eui': {},
    }
    const aliases = SUB_ALIASES[sub.site] ?? {}
    for (const [aliasPath, reason] of Object.entries(aliases)) {
      if (!subLinks.has(norm(reason.split('（')[0]))) {
        fail(
          `${sub.site} 的白名单项 ${aliasPath} 指向的 ${reason.split('（')[0]} 并不在导航里 —— ` +
            '白名单的前提失效了，请重新判断这条路由是否还有入口。',
        )
      }
    }
    const subOrphans = subStatic
      .filter((r) => !aliases[norm(r.path)])
      .filter((r) => !subLinks.has(norm(r.path)))
      .map((r) => `${r.path}（${r.name}）`)
    if (subOrphans.length) {
      fail(
        `${sub.site}：以下静态页在导航里没有入口（做了没人找得到）：\n     ` +
          `${subOrphans.join('\n     ')}\n` +
          `   请在 ${sub.navs.join(' 或 ')} 里补一条，或确认它应当下架。`,
      )
    } else {
      console.log(`   · ${sub.site}：${subStatic.length} 个静态页均有导航入口`)
    }
  }

  // ── S12：docs/internal/site-structure.md 的事实块必须与实际一致 ──
  //
  // 这份文档过去是「手写 + 人工守护」，于是它过期了也没人知道（审计 S12：
  // site-structure.md 过期会误导判断）。现在把它的事实数字变成可核对断言：
  // 页面增删 / 导航项变化 / i18n key 增删 → 文档没同步就判红。
  {
    const DOC = join(ROOT, 'docs/internal/site-structure.md')
    if (!existsSync(DOC)) {
      fail('docs/internal/site-structure.md 不存在 —— 三站结构的单一真源丢了')
    } else {
      const doc = readFileSync(DOC, 'utf8')
      const facts = {}
      const m = /<!-- structure-facts:start -->([\s\S]*?)<!-- structure-facts:end -->/.exec(doc)
      if (!m) {
        fail(
          'docs/internal/site-structure.md 缺 structure-facts 事实块 —— ' +
            '没有它，本文档会重新变成「手写记忆」（S12）',
        )
      } else {
        for (const line of m[1].split('\n')) {
          // 键名允许含数字（如 i18nKeys）—— 只写 [A-Za-z]+ 会把 i18nKeys 漏掉，
          // 表现为「文档里明明有这一行，守卫却说缺」。
          const kv = /^\s*([a-z0-9-]+)\.([A-Za-z0-9]+)\s*=\s*(\d+)\s*$/.exec(line)
          if (kv) facts[`${kv[1]}.${kv[2]}`] = Number(kv[3])
        }
        /** 实际值（本函数已经算好的那些） */
        const actual = {
          'main.staticPages': staticRoutes.length,
          'main.navTargets': allLinks.size,
          'main.i18nKeys': keys.length,
        }
        for (const [site, count] of Object.entries(subStaticCounts)) {
          actual[`${site}.staticPages`] = count
        }
        for (const [k, v] of Object.entries(actual)) {
          if (facts[k] === undefined) {
            fail(`site-structure.md 事实块缺 ${k}（实际 ${v}）—— 补上这一行`)
          } else if (facts[k] !== v) {
            fail(
              `site-structure.md 事实块过期：${k} 写的是 ${facts[k]}，实际是 ${v}` +
                '（改了页面/导航就同步这份文档，S12）',
            )
          }
        }
      }
    }
  }

  if (failed) {
    console.error('\n导航与路由/注册表/字典不一致。')
    return 1
  }

  console.log(
    `✅ 导航双向覆盖：主站 ${staticRoutes.length} 个静态页全部有入口，` +
      `${allLinks.size} 个导航目标全部有落点，${keys.length} 个 i18n key 中英齐全；子站孤儿页检查通过`,
  )
  return 0
}

process.exit(main())
