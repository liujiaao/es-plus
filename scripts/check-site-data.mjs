#!/usr/bin/env node
/**
 * 守卫：三站页面数据是否与单源 JSON 一致（阶段 4 / WP-S3 / S21）。
 *
 * ## 守的是什么
 *
 * 「快速上手」的三个案例（标题 / 痛点 / 收益 / 示例代码 / 跳转）此前三站各写一遍，
 * 实测三端共享行占并集 26%。目前内容还没漂移，但**这类数据的漂移不会报错**：
 * 一站把「8 字段 70 行」改成「60 行」，另两站照旧，宣传口径就分叉了 ——
 * 而这正是 `check-site-claims` 要守住的东西。
 *
 * 现在 `docs/product/quickstart-cases.json` 是唯一真源，本守卫做三件事：
 *
 *   A. **新鲜度**：重新生成每站的数据模块，与磁盘逐字节比对；
 *   B. **被使用**：每站必须真的有页面 import 生成的模块（防「生成了没人用的死文件」，
 *      也防「页面又抄回内联数据」）；
 *   C. **无残留占位符**：`%PKG%` 必须全部替换成该站包名 —— 漏一个就会在页面上
 *      原样显示 `%PKG%`，读者看到的就是坏文档。
 *
 * ## 绝不 import 生成器脚本
 *
 * 上一轮在子站文档上踩过：守卫 import 了可执行生成器 → import 即执行 → 守卫先把
 * 被检查对象重写一遍再比对 → **永远绿**。这里只 import 纯模块 `lib/site-data.mjs`。
 *
 * 退出码：0 = 一致且被使用；1 = 有缺口。
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  SITE_DATA_FILES,
  SITE_DATA_SOURCES,
  SITE_OF,
  PKG_OF,
  moduleFor,
  targetOfSiteData,
} from './lib/site-data.mjs'
import { stripCommentsFor, selfProofSourceText } from './lib/source-text.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}

// 0) 依赖的剥注释工具自证
{
  const bad = selfProofSourceText()
  if (bad) {
    console.error(`❌ 剥注释工具自证失败：${bad}`)
    process.exit(1)
  }
}

/** 递归列出某目录下的 .vue/.js/.ts 文件 */
function walk(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name)
    if (entry.isDirectory()) walk(abs, out)
    else if (/\.(vue|js|ts)$/.test(entry.name)) out.push(abs)
  }
  return out
}

for (const key of SITE_DATA_FILES) {
  for (const site of SITE_OF[key]) {
    const rel = `${site}/src/data/generated/${key}.js`
    const abs = targetOfSiteData(site, key)

    // A. 新鲜度
    const expected = moduleFor(site, key)
    if (!existsSync(abs)) {
      fail(`${rel} 不存在（运行 npm run site-data:gen）`)
      continue
    }
    const actual = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
    if (actual !== expected) {
      fail(`${rel} 与单源 JSON 不一致（改了 docs/product 没重跑生成器？运行 npm run site-data:gen）`)
    }

    // C. 无残留占位符
    if (actual.includes('%PKG%')) {
      fail(`${rel} 里还有未替换的 %PKG% —— 页面上会原样显示占位符`)
    }

    // B. 被使用：某站里有页面 import 它
    const siteSrc = join(ROOT, site, 'src')
    let used = false
    for (const file of walk(siteSrc)) {
      // 生成物自身当然含自己的名字，排除掉
      if (file === abs) continue
      const text = stripCommentsFor(readFileSync(file, 'utf8'), file)
      if (text.includes(`data/generated/${key}`)) {
        used = true
        break
      }
    }
    if (!used) {
      fail(`${site}：没有页面 import 生成物 ${rel} —— 要么页面又抄回了内联数据，要么数据成了死文件`)
    }
  }
}

// 附加：**含 %PKG% 占位符的数据**，替换后必须出现本站真实包名
// （改错包名会生成能跑但 import 错库的示例代码）。
//
// 只在源里真的有占位符时才要求 —— 像 fit-guide（纯文案，不含代码示例）本来就不该
// 出现包名，否则这条判据会逼着作者往文案里塞一个没意义的包名。
for (const key of SITE_DATA_FILES) {
  const sourceText = readFileSync(join(ROOT, SITE_DATA_SOURCES[key]), 'utf8')
  if (!sourceText.includes('%PKG%')) continue
  for (const [site, pkg] of Object.entries(PKG_OF)) {
    if (!SITE_OF[key].includes(site)) continue
    const abs = targetOfSiteData(site, key)
    if (!existsSync(abs)) continue
    const text = readFileSync(abs, 'utf8')
    if (!text.includes(pkg)) {
      fail(`${site} 的数据模块里没有出现本站包名 ${pkg} —— 示例代码会 import 错库`)
    }
  }
}

// ── S16：AI 工具链单源的 {target} 占位必须在三站被消费 ───────────────
// 子站「AI 生成器」链接带 ?target=<本站渲染端>，点过去就落在本站渲染端上
// （选错端是新手最常见的首次失败）。钉三件事：
//   ① 单源里有 {target} 占位；② 三个 AI 页都替换它；
//   ③ 主站生成器页必须从 route.query 读（hash 路由下 location.search 永远是空串）。
{
  const aiSource = join(ROOT, 'docs/ai/ai-tools.json')
  if (!existsSync(aiSource)) {
    fail('docs/ai/ai-tools.json 不存在')
  } else {
    let ai = null
    try {
      ai = JSON.parse(readFileSync(aiSource, 'utf8'))
    } catch (e) {
      fail('docs/ai/ai-tools.json 不是合法 JSON：' + e.message)
    }
    if (ai) {
      if (!String(ai.subtitle ?? '').includes('三端通用')) {
        fail('docs/ai/ai-tools.json 的 subtitle 没写「三端通用」—— S16 要求的核心表述缺失')
      }
      const demo = (ai.sections ?? []).find((x) => x && x.id === 'demo')
      if (!demo) {
        fail('docs/ai/ai-tools.json 缺 demo 区（生成器入口）')
      } else {
        const gen = (demo.links ?? []).find((l) => l && String(l.href ?? '').includes('/ai-crud'))
        if (!gen) {
          fail('docs/ai/ai-tools.json 的 demo 区没有指向 /ai-crud 生成器的链接')
        } else if (!String(gen.href).includes('?target={target}')) {
          // 只查「文件里有没有 {target}」不够：intro 文案里也有占位，
          // 链接丢了照样能过 —— 实测 R1 反向验证确实漏过，所以这里精确到链接。
          fail('生成器链接没带 ?target={target} —— 子站点过去不会预设本站渲染端：' + gen.href)
        }
      }
    }
  }

  const AI_PAGES = [
    ['es-pc/src/views/AiTools.vue', 'antdv'],
    ['es-eui/src/views/ai-tools.vue', 'vue2'],
  ]
  for (const [rel, target] of AI_PAGES) {
    if (!existsSync(join(ROOT, rel))) {
      fail(rel + ' 不存在（结构变了？同步本守卫）')
      continue
    }
    const code = stripCommentsFor(readFileSync(join(ROOT, rel), 'utf8'), rel)
    if (!code.includes("{target}'")) {
      fail(rel + ': 没有替换 {target} 占位 —— 生成器链接会把 {target} 原样带给读者')
    }
    if (!code.includes("'" + target + "'")) {
      fail(rel + ': 没看到本站渲染端 key ' + target + ' —— 占位替换成了什么？')
    }
    // 链接的 href 必须也过 rendererize：只替换文案时页面上看不出问题，
    // 只有点进去才会看到 URL 里的 {target}（实测就是这么漏的）。
    //
    // 用**正向**断言（必须出现 `:href="rendererize(link.href)"`），而不是反向找
    // `=link.href`：反向写法的正则漏掉了引号（`:href="link.href"` 里 = 与 link 之间
    // 还有个 `"`），实测反向验证直接漏过。
    if (!/:\s*href="rendererize\(link\.href\)"/.test(code)) {
      fail(rel + ': 链接 href 没有过 rendererize —— URL 里会留下裸 {target}')
    }
  }

  const mainPage = 'es-plus-docs/src/views/AiCrud.vue'
  if (!existsSync(join(ROOT, mainPage))) {
    fail(mainPage + ' 不存在（结构变了？同步本守卫）')
  } else {
    const code = stripCommentsFor(readFileSync(join(ROOT, mainPage), 'utf8'), mainPage)
    if (!/route\.query\.target/.test(code)) {
      fail(mainPage + ': 没有从 route.query 读 target —— 子站链接的 ?target= 不会生效')
    }
    if (/window\.location\.search/.test(code)) {
      fail(mainPage + ': 仍在读 window.location.search —— hash 路由下拿不到 ?target=')
    }
  }
}

// ── S20：快速开始的中英两份文案 ────────────────────────────────────────
// 子站没有 i18n 基建，只有快速开始页需要英文 → 页面级语言选择 + 单源里的 *En 字段。
// 钉三件事：① 单源 hero 与**每个** case 都有非空 En 字段（漏一条就会显示中文/空白）；
// ② 两个子站页面都实现了 pick（按 lang 取文案）与 localStorage 持久化；
// ③ 英文缺失时必须回落中文，而不是渲染空串。
{
  const qsSource = join(ROOT, 'docs/product/quickstart-cases.json')
  if (!existsSync(qsSource)) {
    fail('docs/product/quickstart-cases.json 不存在')
  } else {
    let qs = null
    try {
      qs = JSON.parse(readFileSync(qsSource, 'utf8'))
    } catch (e) {
      fail('quickstart 单源不是合法 JSON：' + e.message)
    }
    if (qs) {
      for (const key of ['titleEn', 'leadEn', 'subEn']) {
        if (!String(qs.hero?.[key] ?? '').trim()) {
          fail('quickstart 单源的 hero.' + key + ' 为空 —— 英文模式下会显示中文或空白')
        }
      }
      for (const c of qs.cases ?? []) {
        for (const key of ['titleEn', 'painEn', 'winEn']) {
          if (!String(c[key] ?? '').trim()) {
            fail('quickstart 单源的 case[' + c.id + '].' + key + ' 为空 —— 该案例英文模式会缺文案')
          }
        }
      }
    }
  }

  const QS_PAGES = [
    'es-pc/src/views/QuickStart.vue',
    'es-eui/src/views/quickstart.vue',
  ]
  for (const rel of QS_PAGES) {
    if (!existsSync(join(ROOT, rel))) {
      fail(rel + ' 不存在（结构变了？同步本守卫）')
      continue
    }
    const code = stripCommentsFor(readFileSync(join(ROOT, rel), 'utf8'), rel)
    if (!/titleEn/.test(code)) {
      fail(rel + ': 没有使用 *En 字段 —— 英文模式拿不到文案')
    }
    if (!/es-plus-lang/.test(code)) {
      fail(rel + ': 没有 localStorage 持久化的语言选择 —— 刷新后语言会丢')
    }
    // 回落保护：pick 实现里必须有 `en || zh` 或 `en ?? zh` 形状
    if (!/\b(en\s*(\|\||\?\?)\s*zh)\b/.test(code)) {
      fail(rel + ': pick 实现没有「英文缺失回落中文」—— 会渲染空串')
    }
  }
}

if (failures.length) {
  console.error(`\n三站页面数据守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(
  `✅ 三站页面数据单源：${SITE_DATA_FILES.length} 份数据 × ${Object.keys(PKG_OF).length} 站最新、被页面 import、包名正确、无残留占位符`,
)
