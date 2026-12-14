#!/usr/bin/env node
/**
 * 守卫：子站文档片段是否与主站 markdown 一致（阶段 4 / WP-S3 数据单源）。
 *
 * ## 守的是什么
 *
 * 「上线检查清单」这类页面的正文只有**一处真源**：`es-plus-docs/src/docs/<slug>.md`。
 * 两个子站的 `src/docs/generated/<slug>.js` 是派生文件（`gen-subsite-docs.mjs` 生成）。
 *
 * 派生文件的经典失败模式是**静默过期**：改了 markdown、忘了重跑生成器，
 * 主站显示新内容、子站还是旧的 —— 没人会报错，只有读者发现「两站说法不一样」。
 *
 * 所以这里重新渲染一遍，与磁盘逐字节比对；不一致就红，并给出修复命令。
 *
 * ## 另外两条断言（防止「生成物在但没有页面用」）
 *
 * · 每个片段必须被对应子站的页面 import —— 生成了一堆没人用的文件也是假绿；
 * · 子站路由与文档导航表里必须有该页入口 —— 否则页面存在但读者到不了
 *   （这正是 `check:nav-coverage` 在主站守的同一件事，子站由这里兜住）。
 *
 * 退出码：0 = 一致且被使用；1 = 有缺口。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { selfProofSourceText, stripCommentsFor } from './lib/source-text.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * 清单与渲染函数都从**纯模块**取 —— 绝不 import 生成器脚本。
 *
 * 踩过的坑（本轮最值得记的一次）：第一版 import 了 `gen-subsite-docs.mjs` 里的
 * `moduleOf`，而那个文件是**可执行脚本**，import 即执行 —— 守卫一跑就先把生成物
 * 重写一遍，再拿去比对，于是**永远绿**。反向验证（改 md 不重生成）本该红，却绿了，
 * 才把这个「守卫自己修复被检查对象」的缺陷暴露出来。
 */
const { PAGES, SUBSITES, ROUTE_MARKERS, moduleOf, targetOf } = await import('./lib/subsite-docs.mjs')

const failures = []
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}

// 0) 依赖的剥注释工具自证（G4 同款纪律：工具坏了，本守卫的判断也不可信）
{
  const bad = selfProofSourceText()
  if (bad) {
    console.error(`❌ 剥注释工具自证失败：${bad}`)
    process.exit(1)
  }
}

// 1) 新鲜度：重新渲染，与磁盘逐字节比对（片段按站渲染，链接按该站路由改写）
for (const slug of PAGES) {
  for (const site of SUBSITES) {
    const expected = moduleOf(slug, site)
    const rel = `${site}/src/docs/generated/${slug}.js`
    const abs = targetOf(site, slug)
    if (!existsSync(abs)) {
      fail(`${rel} 不存在（运行 npm run subsite-docs:gen）`)
      continue
    }
    const actual = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
    if (actual !== expected) {
      fail(`${rel} 与主站 markdown 不一致（改了 md 没重跑生成器？运行 npm run subsite-docs:gen）`)
    }
  }
}

// 2) 被使用：子站里必须有页面 import 这个生成物
for (const slug of PAGES) {
  for (const site of SUBSITES) {
    const siteSrc = join(ROOT, site, 'src')
    let found = false
    const walk = (dir) => {
      if (found || !existsSync(dir)) return
      for (const entry of readDir(dir)) {
        if (found) return
        const abs = join(dir, entry)
        if (isDir(abs)) walk(abs)
        else if (/\.(vue|js|ts)$/.test(entry)) {
          const text = stripCommentsFor(readFileSync(abs, 'utf8'), rel(abs))
          if (text.includes(`docs/generated/${slug}`)) found = true
        }
      }
    }
    walk(siteSrc)
    if (!found) fail(`${site}：没有任何页面 import 生成物 docs/generated/${slug} —— 生成物成了死文件`)
  }
}

// 3) 有入口：路由表与文档导航表里都要能到达
//
// 第一版这里从文件名推 slug（`index.js` → `index`），于是永远查不到标记、
// 四条断言全红 —— 而页面其实都在。**守卫自己的取键逻辑也要能被现实打脸一次**，
// 所以现在直接遍历清单：每个 slug 都要在每份表里出现。
const NAV = {
  'es-pc': ['es-pc/src/router/index.js', 'es-pc/src/utils/doc-nav.js'],
  'es-eui': ['es-eui/src/router/index.js', 'es-eui/src/utils/doc-nav.js'],
}
for (const slug of PAGES) {
  const marker = ROUTE_MARKERS[slug]
  if (!marker) {
    fail(`ROUTE_MARKERS 缺少 ${slug} 的路由标记 —— 新增一页必须登记它在两个子站里的路径`)
    continue
  }
  for (const [site, files] of Object.entries(NAV)) {
    for (const rel of files) {
      const abs = join(ROOT, rel)
      if (!existsSync(abs)) {
        fail(`${rel} 不存在（站点结构变了？同步本守卫）`)
        continue
      }
      const text = stripCommentsFor(readFileSync(abs, 'utf8'), rel)
      if (!text.includes(marker)) {
        fail(`${rel}：没有 ${marker} 的入口（读者到不了这一页）`)
      }
    }
  }
}

// ── 渲染端措辞：薄模板导语必须写**本站**的渲染端与包名 ─────────────────
//
// S23 的反向探针发现的缺口：把 es-pc 的 GuideFaq 导语改成 element-ui（Element UI 2.x）后，
// 8 个相邻守卫**全绿** —— 即「内容对了，但措辞把读者带到另一端的库」没人能发现。
// 这类错误对读者代价很高（照着装错包、抄错语法），所以在这里补一条按站断言。
{
  /** 每站允许出现的渲染端措辞（至少命中一个）+ 绝不允许出现的另一端措辞 */
  const RENDERER_WORDING = {
    'es-pc': {
      must: [/Ant Design Vue|ant-design-vue|@es-plus\/adapter-antdv/],
      mustNot: [/Element UI|element-ui|@es-plus\/vue2\b/],
    },
    'es-eui': {
      must: [/Element UI|element-ui|@es-plus\/vue2/],
      mustNot: [/Ant Design Vue|ant-design-vue|@es-plus\/adapter-antdv/],
    },
  }
  /** 薄模板目录（生成 slug → 页面文件由 import 关系决定，这里按目录全量扫） */
  const VIEW_GLOBS = {
    'es-pc': ['es-pc/src/views'],
    'es-eui': ['es-eui/src/views'],
  }
  for (const [site, dirs] of Object.entries(VIEW_GLOBS)) {
    const rule = RENDERER_WORDING[site]
    // 只检查**承载生成片段的薄模板**：文件里 import 了 docs/generated/ 的那些
    const thin = []
    const walk = (dir) => {
      if (!existsSync(dir)) return
      for (const entry of readdirSync(dir)) {
        const abs = join(dir, entry)
        if (statSync(abs).isDirectory()) walk(abs)
        else if (/\.vue$/.test(entry)) {
          const text = readFileSync(abs, 'utf8')
          if (/docs\/generated\/[a-z-]+/.test(text)) thin.push({ abs, text })
        }
      }
    }
    dirs.forEach((d) => walk(join(ROOT, d)))
    if (!thin.length) {
      fail(`${site}：没有找到任何承载生成片段的薄模板 —— 本断言正在空转（页面结构变了？）`)
      continue
    }
    for (const { abs, text } of thin) {
      const r = rel(abs)
      if (!rule.must.some((re) => re.test(text))) {
        fail(`${r}：导语/正文没有出现本站渲染端措辞（${rule.must.map(String).join(' 或 ')}）`)
      }
      // mustNot 只查**安装命令 / import 行**，不查正文：
      // Vue2-EOL 这类页面本来就要讲另一端的库（es-pc 上提到 Element UI 是正当的），
      // 全篇禁词会误伤。真正的危害是「照着抄装错包 / 抄错语法」，那发生在这些行里。
      for (const line of text.split('\n')) {
        // **只认真正可执行的两种行**：① 安装命令 npm i / npm install；
        // ② import 语句。正文里提到包名（含 <code>@es-plus/vue2</code> 这种）是允许的 ——
        // Vue2-EOL 页本来就要讲 Vue 2 与 @es-plus/vue2（第一版按「行内含包名」判，误伤了它）。
        const actionable =
          /npm\s+(i|install)\b/.test(line) ||
          (/^\s*import\b/.test(line) && /from\s+['"]@es-plus\//.test(line))
        if (!actionable) continue
        for (const re of rule.mustNot) {
          if (re.test(line)) {
            fail(
              `${r}：安装/导入行里出现了**另一端的**渲染端 ${re} —— ` +
                `从别站复制过来忘了改（S23 探针 3）：${line.trim().slice(0, 90)}`,
            )
          }
        }
      }
    }
  }
}

if (failures.length) {
  console.error(`\n子站文档守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(
  `✅ 子站文档单源：${PAGES.length} 页 × ${SUBSITES.length} 站片段最新、被页面 import、路由与导航都有入口`,
)

// ── 小工具 ─────────────────────────────────────────────────────────────
function readDir(dir) {
  return readdirSync(dir)
}
function isDir(abs) {
  return statSync(abs).isDirectory()
}
function rel(abs) {
  return abs.replace(ROOT + '\\', '').replace(ROOT + '/', '').replace(/\\/g, '/')
}
