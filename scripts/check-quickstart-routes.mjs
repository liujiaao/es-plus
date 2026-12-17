#!/usr/bin/env node
/**
 * P1 守卫：quickstart 的「两条主路 × 四个案例」必须真实、可运行、代码对得上 API。
 *
 * 设计（审查 §5.3.1）：
 *   1. 整页 CRUD：最小配置（可过真生成器零告警）+ AI 一句话成页；
 *   2. 自由组合：生成式 composition@4（generate_composition：nodes + layout + component/slot +
 *      wires/guard）+ 手写 useComposition（refs + emit + debug）；
 *   3. 路由指向可运行 demo（/demos/crud、/demos/composition、/advanced/use-composition 或
 *      子站对应页面），不链到不运行的 /ai-gallery/composition 检视页；
 *   4. 表格 btns 用真实键名（name/type/clickEvent），useComposition 禁 nodes 数组/scene/解构 resolution；
 *   5. 三站生成物 routes/linkText 按站解析、%PKG% 替换；页面消费单源；路由目标存在；
 *   6. getting-started 保留「两条主路」；llms 镜像同步。
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'

const report = createReporter({ label: 'quickstart-routes 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')
const has = (rel, needle) => existsSync(join(ROOT, rel)) && read(rel).includes(needle)

const srcRel = 'docs/product/quickstart-cases.json'
check(existsSync(join(ROOT, srcRel)), `${srcRel} 不存在`)
const data = JSON.parse(read(srcRel))
const hero = data.hero || {}
const cases = Array.isArray(data.cases) ? data.cases : []
const byId = Object.fromEntries(cases.map((c) => [c.id, c]))

// ── 1) hero：两条主路 + 四个案例，中英齐全 ─────────────────────────────
check(hero.title?.includes('两条主路') && hero.title?.includes('四个案例'), `hero.title 应同时讲「两条主路」与「四个案例」（实际 ${hero.title}）`)
check(hero.lead?.includes('整页 CRUD') && hero.lead?.includes('自由组合'), 'hero.lead 应同时讲「整页 CRUD」与「自由组合」')
check(/full CRUD page/i.test(hero.leadEn || '') && /free composition/i.test(hero.leadEn || ''), 'hero.leadEn 应同时讲 full CRUD page 与 free composition')
check(/Two routes/i.test(hero.titleEn || '') && /four examples/i.test(hero.titleEn || ''), 'hero.titleEn 应同时讲 Two routes 与 four examples')
check(/linked below/i.test(hero.subEn || ''), 'hero.subEn 应说明链接可看完整实现/运行示例')

// ── 2) 四条案例 = 2 条主路 × 2 形态 ────────────────────────────────────
const IDS = ['crud-min', 'crud-ai', 'composition-generated', 'composition-handwritten']
check(cases.length === 4, `案例数应为 4（实际 ${cases.length}）`)
for (const id of IDS) check(!!byId[id], `缺少案例 ${id}（应为 ${IDS.join(' / ')}）`)
for (const c of cases) {
  for (const k of ['title', 'pain', 'win', 'code', 'linkText', 'titleEn', 'painEn', 'winEn', 'linkTextEn']) {
    check(typeof c[k] === 'string' && c[k].trim().length > 0, `案例 ${c.id} 缺少 ${k}`)
  }
  for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
    check(typeof c.routes?.[site] === 'string' && c.routes[site].startsWith('/'), `案例 ${c.id} 缺少 ${site} 路由`)
    check(c.routes?.[site] !== '/ai-gallery/composition', `案例 ${c.id} 不应链到不运行的 /ai-gallery/composition 检视页（${site}）`)
  }
  check(!c.routes?.['es-plus-docs'].startsWith('/ai-gallery/'), `案例 ${c.id} 主站路由不应是 AI 画廊检视页`)
}
const cMin = byId['crud-min']
const cAi = byId['crud-ai']
const cGen = byId['composition-generated']
const cHand = byId['composition-handwritten']
check(cMin?.title.includes('整页 CRUD') && cMin?.title.includes('最小配置'), 'crud-min 应为「整页 CRUD · 最小配置」')
check(cAi?.title.includes('整页 CRUD') && /AI/.test(cAi?.title || ''), 'crud-ai 应为「整页 CRUD · AI 一句话成页」')
check(cGen?.title.includes('自由组合') && cGen?.title.includes('生成式'), 'composition-generated 应为「自由组合 · 生成式」')
check(cHand?.title.includes('自由组合') && cHand?.title.includes('useComposition'), 'composition-handwritten 应为「自由组合 · 手写运行时（useComposition）」')

const EXPECT_ROUTES = {
  'es-plus-docs': {
    'crud-min': '/demos/crud',
    'crud-ai': '/ai-generated',
    'composition-generated': '/demos/composition',
    'composition-handwritten': '/advanced/use-composition',
  },
  'es-pc': {
    'crud-min': '/es-crud-page',
    'crud-ai': '/ai-generated',
    'composition-generated': '/demos/composition',
    'composition-handwritten': '/demos/composition',
  },
  'es-eui': {
    'crud-min': '/component/escrudpage',
    'crud-ai': '/ai-generated',
    'composition-generated': '/component/combination',
    'composition-handwritten': '/component/combination',
  },
}
for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
  for (const id of IDS) {
    check(byId[id]?.routes?.[site] === EXPECT_ROUTES[site][id], `案例 ${id} 在 ${site} 应链 ${EXPECT_ROUTES[site][id]}（实际 ${byId[id]?.routes?.[site]}）`)
  }
}
check(cMin?.linkText.includes('整页 CRUD'), 'crud-min linkText 应指向整页 CRUD 完整示例')
check(cAi?.linkText.includes('AI'), 'crud-ai linkText 应指向 AI 生成页')
check(cGen?.linkText.includes('组合'), 'composition-generated linkText 应指向组合工作台')
check(cHand?.linkText.includes('自由组合'), 'composition-handwritten linkText 应说明是自由组合示例')

// ── 3) 代码语义：最小配置过真生成器；组合 API 真实；不写伪代码 ─────────
const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-quickstart-guard-'))
let generateFromConfig
try {
  const entry = join(tmp, 'entry.ts')
  writeFileSync(entry, "export { generateFromConfig } from '../../packages/shared/src/structured-generator.ts'", 'utf8')
  const outfile = join(tmp, 'shared.mjs')
  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    outfile,
    platform: 'node',
    logLevel: 'silent',
    alias: {
      '@es-plus/shared': join(ROOT, 'packages', 'shared', 'src', 'index.ts'),
      '@es-plus/core': join(ROOT, 'packages', 'core', 'src', 'index.ts'),
    },
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module';const require = __createRequire(import.meta.url);",
    },
  })
  ;({ generateFromConfig } = await import(pathToFileURL(outfile).href))
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
try {
  const cfg = JSON.parse(cMin.code)
  const r = generateFromConfig({ ...cfg, mode: 'schema' })
  check(!r.isError, `quickstart 最小配置生成失败：${String(r.error || '').slice(0, 120)}`)
  const warns = r.warnings ?? []
  check(warns.length === 0, `quickstart 最小配置有生成告警（应可直接抄）：${JSON.stringify(warns).slice(0, 200)}`)
} catch (err) {
  report.fail(`quickstart 最小配置不是合法 StructuredCrudConfig/JSON：${String(err.message).split('\n').slice(0, 3).join(' ')}`)
}
check(cAi.code.includes('generate_scene(') && /scene:\s*'crud'/.test(cAi.code) && cAi.code.includes('MCP 工具调用'), 'AI 案例应明确展示 MCP generate_scene 调用（不是伪 JS import）')
check(!cAi.code.includes('useComposition('), 'AI 整页案例不应写 useComposition')
check(cGen.code.includes('generate_composition(') && cGen.code.includes("kind: 'component'") && cGen.code.includes("kind: 'slot'") && /layout:\s*\{\s*type:\s*'tabs'/.test(cGen.code) && cGen.code.includes('wires:') && cGen.code.includes('guard:'), '生成式组合案例应展示真实 generate_composition（nodes + layout tabs + component/slot + wires/guard）')
check(!cGen.code.includes('useComposition('), '生成式组合案例不应写 useComposition 调用')
check(cHand.code.includes('useComposition(') && cHand.code.includes('nodes: {') && cHand.code.includes("artifact: 'form'") && cHand.code.includes('ref:') && cHand.code.includes('emit:'), '手写组合案例应使用真实 useComposition API（nodes 对象 + artifact/ref + emit）')
check(cHand.code.includes('debug: true'), '手写组合案例应展示 debug:true（三视图）')
check(!/nodes:\s*\[/.test(cHand.code), '手写组合案例 nodes 不能是数组（会被 Object.entries 当 0/1/2 并缺 artifact）')
check(!/\bscene:/.test(cHand.code), '手写组合案例不应传生成器入参 scene')
check(!/resolution/.test(cHand.code), '手写组合案例不应解构 resolution（仅 debug:true 的 debug.resolution）')
check(cHand.code.includes('%PKG%'), '手写组合案例 import 应使用 %PKG% 让三站替换包名')

// ── 4) 三站生成物 + 页面消费 + 路由存在 ────────────────────────────────
for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
  const genRel = `${site}/src/data/generated/quickstart-cases.js`
  check(existsSync(join(ROOT, genRel)), `${genRel} 不存在（运行 npm run site-data:gen）`)
  if (!existsSync(join(ROOT, genRel))) continue
  const g = read(genRel)
  check((g.match(/"id":/g) ?? []).length === 4, `${site} 生成物应有 4 个案例（实际 ${(g.match(/"id":/g) ?? []).length}）`)
  check(g.includes('两条主路'), `${site} 生成物 hero 未更新（运行 npm run site-data:gen）`)
  for (const id of IDS) {
    check(g.includes(`"id": "${id}"`), `${site} 生成物缺少案例 ${id}`)
    check(g.includes(`"route": "${EXPECT_ROUTES[site][id]}"`), `${site} 生成物中 ${id} 的 route 应为 ${EXPECT_ROUTES[site][id]}`)
  }
  check(!g.includes('/ai-gallery/composition'), `${site} 生成物不应把主线案例链到检视页`)
  check(!g.includes('%PKG%'), `${site} 生成物仍有未替换的 %PKG%`)
  check(!g.includes('OrderWorkbench'), `${site} 生成物仍有旧 useComposition 伪代码（OrderWorkbench/name/nodes 数组）`)
  check(g.includes('"linkText"'), `${site} 生成物缺少 linkText`)
}
const mainQuick = read('es-plus-docs/src/views/QuickStart.vue')
check(mainQuick.includes('hero.title') && mainQuick.includes('hero.lead') && mainQuick.includes('hero.sub'), '主站 QuickStart 未消费单源 hero')
check(mainQuick.includes('c.linkText') && mainQuick.includes('c.route') && mainQuick.includes('v-for="c in cases"'), '主站 QuickStart 未按单源 cases 渲染/跳转（含 linkText）')
check(!mainQuick.includes('三个案例'), '主站 QuickStart 仍硬编码「三个案例」')
check(has('es-pc/src/views/QuickStart.vue', 'linkText') && has('es-eui/src/views/quickstart.vue', 'linkText'), '子站 QuickStart 未消费 linkText')
check(has('es-pc/src/views/QuickStart.vue', 'QUICKSTART.hero') && has('es-pc/src/views/QuickStart.vue', 'const { cases } = QUICKSTART'), 'es-pc QuickStart 未消费单源 hero/cases')
check(has('es-eui/src/views/quickstart.vue', 'hero.title') && has('es-eui/src/views/quickstart.vue', 'cases'), 'es-eui quickstart 未消费单源 hero/cases')

// 目标路由存在
const mainRouter = read('es-plus-docs/src/router/index.ts')
for (const p of ['/demos/crud', '/demos/composition', '/advanced/use-composition', '/ai-generated', '/two-routes', '/capabilities']) {
  check(mainRouter.includes(`'${p}'`), `主站路由缺少 ${p}（quickstart/两条主线目标）`)
}
const pcRouter = read('es-pc/src/router/index.js')
for (const p of ['es-crud-page', 'ai-generated', 'demos/composition']) check(pcRouter.includes(p), `es-pc 路由缺少 ${p}（quickstart 目标）`)
const euiRouter = read('es-eui/src/router/index.js')
for (const p of ['escrudpage', 'ai-generated', 'combination']) check(euiRouter.includes(p), `es-eui 路由缺少 ${p}（quickstart 目标）`)

// ── 5) getting-started：两条主路 + llms 镜像 ────────────────────────────
const gs = read('es-plus-docs/src/docs/getting-started.md')
check(gs.includes('## 两条主路'), 'getting-started.md 缺少「两条主路」小节')
check(gs.includes('整页 CRUD') && gs.includes('自由组合'), 'getting-started.md 两条主路应同时覆盖整页 CRUD 与自由组合')
check(gs.includes('generate_scene') && gs.includes('generateFromConfig') && gs.includes('useComposition'), 'getting-started.md 两条主路应给出 generate_scene/generateFromConfig 与 useComposition 入口')
check(has('es-plus-docs/public/md/guide/getting-started.md', '## 两条主路'), 'getting-started llms 镜像未更新（运行 npm run llms:gen）')

report.finish(`✅ check:quickstart-routes：${passed} 项通过（两条主路 × 4 案例 · 真实 API/生成器 · 可运行 demo 链接 · 三站同源 · getting-started）`)
