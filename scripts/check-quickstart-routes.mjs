#!/usr/bin/env node
/**
 * P0 守卫：quickstart 的「两条主路 × 四个案例」必须**真实可运行、代码对得上 API**。
 *
 * 背景（审查报告 §4.1.1）：旧版 hero 写「两条主路、四个案例」，实际四例是
 * form/table/dialog/composition（没有整页 CRUD）且组合/表格代码用错 API、组合链接落到
 * 不运行的检视页；旧守卫只查字符串 token，把这些缺口固化了。
 *
 * 现在要求：
 *   1. 4 例 = 2 条主路 × 2 形态：
 *      整页 CRUD（手写配置 / AI 一句话成页）与 自由组合（useComposition 运行时 / 片段拼装）；
 *      每条主路至少有可运行页面链接（整页：/flagship-approval、/ai-generated；组合：运行示例、
 *      /fragment-dashboard），不再链到 /ai-gallery/composition 检视页；
 *   2. 手写配置是合法 StructuredCrudConfig（真 schema + 生成器，零告警）；
 *      表格/组合代码用真实 API（btns.name/type/clickEvent；useComposition 的 nodes 对象 +
 *      artifact/ref + emit；禁 nodes: [] / scene: / resolution 解构）；
 *   3. 三站生成物：routes/linkText 按站解析、%PKG% 按站替换；hero/cases 同源；
 *   4. 页面消费 linkText；路由目标在站点路由中存在；
 *   5. getting-started 保留「两条主路」；llms 镜像同步。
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
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')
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
check(cases.length === 4, `案例数应为 4（实际 ${cases.length}）`)
for (const id of ['crud-manual', 'crud-ai', 'composition', 'fragments']) {
  check(!!byId[id], `缺少案例 ${id}（应为 crud-manual / crud-ai / composition / fragments）`)
}
for (const c of cases) {
  for (const k of ['title', 'pain', 'win', 'code', 'linkText', 'titleEn', 'painEn', 'winEn', 'linkTextEn']) {
    check(typeof c[k] === 'string' && c[k].trim().length > 0, `案例 ${c.id} 缺少 ${k}`)
  }
  for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
    check(typeof c.routes?.[site] === 'string' && c.routes[site].startsWith('/'), `案例 ${c.id} 缺少 ${site} 路由`)
    check(c.routes?.[site] !== '/ai-gallery/composition', `案例 ${c.id} 不应链到不运行的 /ai-gallery/composition 检视页（${site}）`)
  }
}
const manual = byId['crud-manual']
const ai = byId['crud-ai']
const comp = byId['composition']
const frag = byId['fragments']
check(manual?.title.includes('整页 CRUD') && manual?.title.includes('手写'), 'crud-manual 应为「整页 CRUD · 手写配置」')
check(ai?.title.includes('整页 CRUD') && /AI/.test(ai?.title || ''), 'crud-ai 应为「整页 CRUD · AI 一句话成页」')
check(comp?.title.includes('自由组合') && comp?.title.includes('useComposition'), 'composition 应为「自由组合 · useComposition 运行时」')
check(frag?.title.includes('自由组合') && frag?.title.includes('片段拼装'), 'fragments 应为「自由组合 · 片段拼装」')
check(manual?.routes?.['es-plus-docs'] === '/flagship-approval' && manual?.routes?.['es-pc'] === '/flagship-approval' && manual?.routes?.['es-eui'] === '/flagship-approval', `手写整页 CRUD 三站应链 /flagship-approval（实际 ${JSON.stringify(manual?.routes)}）`)
check(ai?.routes?.['es-plus-docs'] === '/ai-generated' && ai?.routes?.['es-pc'] === '/ai-generated' && ai?.routes?.['es-eui'] === '/ai-generated', `AI 整页 CRUD 三站应链 /ai-generated（实际 ${JSON.stringify(ai?.routes)}）`)
check(comp?.routes?.['es-plus-docs'] === '/advanced/linkage#demo-use-composition', `组合运行示例主站应链 /advanced/linkage#demo-use-composition（实际 ${comp?.routes?.['es-plus-docs']}）`)
check(comp?.routes?.['es-pc'] === '/advanced' && comp?.routes?.['es-eui'] === '/component/combination', `组合案例子站应链本端相关示例（实际 ${comp?.routes?.['es-pc']} / ${comp?.routes?.['es-eui']}）`)
check(frag?.routes?.['es-plus-docs'] === '/fragment-dashboard' && frag?.routes?.['es-pc'] === '/fragment-dashboard' && frag?.routes?.['es-eui'] === '/fragment-dashboard', '片段拼装三站应链 /fragment-dashboard')
check(manual?.linkText.includes('旗舰'), '手写整页 CRUD 的 linkText 应指向旗舰案例')
check(ai?.linkText.includes('AI'), 'AI 整页 CRUD 的 linkText 应指向 AI 生成页')
check(comp?.linkText.includes('自由组合'), '组合案例 linkText 应说明是自由组合运行示例')
check(frag?.linkText.includes('片段拼装'), '片段拼装 linkText 应说明是片段拼装看板')

// ── 3) 代码语义：手写配置过真生成器；组合 API 真实；工具调用标注清楚 ───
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
  const cfg = JSON.parse(manual.code)
  const r = generateFromConfig({ ...cfg, mode: 'schema' })
  check(!r.isError, `quickstart 手写配置生成失败：${String(r.error || '').slice(0, 120)}`)
  const warns = r.warnings ?? []
  check(warns.length === 0, `quickstart 手写配置有生成告警（应可直接抄）：${JSON.stringify(warns).slice(0, 200)}`)
} catch (err) {
  report.fail(`quickstart 手写配置不是合法 StructuredCrudConfig/JSON：${String(err.message).split('\n').slice(0, 3).join(' ')}`)
}
check(ai.code.includes('generate_scene(') && /scene:\s*'crud'/.test(ai.code) && ai.code.includes('MCP 工具调用'), 'AI 案例应明确展示 MCP generate_scene 调用（不是伪 JS import）')
check(!ai.code.includes('useComposition('), 'AI 整页案例不应写 useComposition')
check(comp.code.includes('useComposition(') && comp.code.includes('nodes: {') && comp.code.includes("artifact: 'form'") && comp.code.includes('ref:') && comp.code.includes('emit:'), '组合案例应使用真实 useComposition API（nodes 对象 + artifact/ref + emit）')
check(!/nodes:\s*\[/.test(comp.code), '组合案例 nodes 不能是数组（会被 Object.entries 当 0/1/2 并缺 artifact）')
check(!/\bscene:/.test(comp.code), '组合案例不应传生成器入参 scene')
check(!/resolution/.test(comp.code), '组合案例不应解构 resolution（仅 debug:true 的 debug.resolution）')
check(comp.code.includes('%PKG%'), '组合案例 import 应使用 %PKG% 让三站替换包名')
check(frag.code.includes('generate_form(') && frag.code.includes('generate_table(') && frag.code.includes('generate_dialog('), '片段拼装案例应展示三个片段工具调用')
check(/MCP 工具调用/.test(frag.code), '片段拼装案例应标明工具调用（非 JS import）')

// ── 4) 三站生成物 + 页面消费 + 路由存在 ────────────────────────────────
const expectedRoutes = {
  'es-plus-docs': {
    'crud-manual': '/flagship-approval',
    'crud-ai': '/ai-generated',
    composition: '/advanced/linkage#demo-use-composition',
    fragments: '/fragment-dashboard',
  },
  'es-pc': {
    'crud-manual': '/flagship-approval',
    'crud-ai': '/ai-generated',
    composition: '/advanced',
    fragments: '/fragment-dashboard',
  },
  'es-eui': {
    'crud-manual': '/flagship-approval',
    'crud-ai': '/ai-generated',
    composition: '/component/combination',
    fragments: '/fragment-dashboard',
  },
}
for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
  const genRel = `${site}/src/data/generated/quickstart-cases.js`
  check(existsSync(join(ROOT, genRel)), `${genRel} 不存在（运行 npm run site-data:gen）`)
  if (!existsSync(join(ROOT, genRel))) continue
  const g = read(genRel)
  check((g.match(/"id":/g) ?? []).length === 4, `${site} 生成物应有 4 个案例（实际 ${(g.match(/"id":/g) ?? []).length}）`)
  check(g.includes('两条主路'), `${site} 生成物 hero 未更新（运行 npm run site-data:gen）`)
  for (const id of ['crud-manual', 'crud-ai', 'composition', 'fragments']) {
    check(g.includes(`"id": "${id}"`), `${site} 生成物缺少案例 ${id}`)
    check(g.includes(`"route": "${expectedRoutes[site][id]}"`), `${site} 生成物中 ${id} 的 route 应为 ${expectedRoutes[site][id]}`)
  }
  check(!g.includes('/ai-gallery/composition'), `${site} 生成物不应把组合案例链到检视页`)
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

// 目标路由存在（防死链）
check(has('es-plus-docs/src/router/index.ts', '/flagship-approval') && has('es-plus-docs/src/router/index.ts', '/ai-generated') && has('es-plus-docs/src/router/index.ts', '/fragment-dashboard') && has('es-plus-docs/src/router/index.ts', 'advanced/:name'), '主站路由缺少 quickstart 目标之一（flagship/ai-generated/fragment-dashboard/advanced/:name）')
check(has('es-pc/src/router/index.js', 'flagship-approval') && has('es-pc/src/router/index.js', 'ai-generated') && has('es-pc/src/router/index.js', 'fragment-dashboard') && has('es-pc/src/router/index.js', "path: 'advanced'"), 'es-pc 路由缺少 quickstart 目标之一')
check(has('es-eui/src/router/index.js', '/flagship-approval') && has('es-eui/src/router/index.js', '/ai-generated') && has('es-eui/src/router/index.js', '/fragment-dashboard') && has('es-eui/src/router/index.js', "path: 'combination'"), 'es-eui 路由缺少 quickstart 目标之一')

// ── 5) getting-started：两条主路 + llms 镜像 ────────────────────────────
const gs = read('es-plus-docs/src/docs/getting-started.md')
check(gs.includes('## 两条主路'), 'getting-started.md 缺少「两条主路」小节')
check(gs.includes('整页 CRUD') && gs.includes('自由组合'), 'getting-started.md 两条主路应同时覆盖整页 CRUD 与自由组合')
check(gs.includes('generate_scene') && gs.includes('generateFromConfig') && gs.includes('useComposition'), 'getting-started.md 两条主路应给出 generate_scene/generateFromConfig 与 useComposition 入口')
check(has('es-plus-docs/public/md/guide/getting-started.md', '## 两条主路'), 'getting-started llms 镜像未更新（运行 npm run llms:gen）')

report.finish(`✅ check:quickstart-routes：${passed} 项通过（两条主路 × 4 案例 · 真实 API/生成器校验 · 三站同源/可运行链接 · 页面消费 · 路由存在 · getting-started）`)
