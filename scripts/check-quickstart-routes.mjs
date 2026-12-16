#!/usr/bin/env node
/**
 * P2-3b 守卫：quickstart 双路线（整页 CRUD / 自由组合）+ 案例 3→4，三站同源。
 *
 * 判据：
 *   1. 单源 `docs/product/quickstart-cases.json`：hero 同时讲「两条主路 / 整页 CRUD / 自由组合」，中英齐全；
 *      4 个案例（form / table / dialog / composition），每个都有 title/pain/win/code + En，routes 三站齐全；
 *      自由组合案例三站都指向 `/ai-gallery/composition`；
 *   2. 三个站点生成的 quickstart-cases.js 都有 4 个案例 + 新 hero（`check:site-data` 守同源）；
 *   3. 三个站点的 QuickStart 页面都消费单源 hero/cases（主站不再硬编码「三个案例」）；
 *   4. 主站 `getting-started.md` 有「两条主路」小节，明确整页 CRUD（`generate_scene`）与自由组合（`useComposition`）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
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
const cases = Array.isArray(data.cases) ? data.cases : []
check(cases.length === 4, `案例数应为 4（3→4；实际 ${cases.length}）`)
check(
  ['form', 'table', 'dialog', 'composition'].every((id) => cases.some((c) => c.id === id)),
  `案例应覆盖 form/table/dialog/composition（实际 ${cases.map((c) => c.id).join(',')}）`,
)
for (const c of cases) {
  for (const k of ['title', 'pain', 'win', 'code', 'titleEn', 'painEn', 'winEn']) {
    check(typeof c[k] === 'string' && c[k].trim().length > 0, `案例 ${c.id} 缺少 ${k}`)
  }
  for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
    check(typeof c.routes?.[site] === 'string' && c.routes[site].startsWith('/'), `案例 ${c.id} 缺少 ${site} 路由`)
  }
}
const comp = cases.find((c) => c.id === 'composition')
check(
  comp?.routes?.['es-plus-docs'] === '/ai-gallery/composition' && comp?.routes?.['es-pc'] === '/ai-gallery/composition' && comp?.routes?.['es-eui'] === '/ai-gallery/composition',
  `自由组合案例三站应指向 /ai-gallery/composition（实际 ${JSON.stringify(comp?.routes)}）`,
)
check(comp?.code?.includes('useComposition') && comp?.code?.includes('nodes'), '自由组合案例 code 应展示 useComposition + nodes')
const hero = data.hero || {}
check(hero.title?.includes('两条主路') && hero.title?.includes('四个案例'), `hero.title 应同时讲「两条主路」与「四个案例」（实际 ${hero.title}）`)
check(hero.lead?.includes('整页 CRUD') && hero.lead?.includes('自由组合'), 'hero.lead 应同时讲「整页 CRUD」与「自由组合」')
check(/Two routes/i.test(hero.titleEn || '') && /four examples/i.test(hero.titleEn || ''), 'hero.titleEn 应同时讲 Two routes 与 four examples')
check(/full CRUD page/i.test(hero.leadEn || '') && /free composition/i.test(hero.leadEn || ''), 'hero.leadEn 应同时讲 full CRUD page 与 free composition')

// 三站生成物 + 页面消费
for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
  const gen = `${site}/src/data/generated/quickstart-cases.js`
  check(existsSync(join(ROOT, gen)), `${gen} 不存在（运行 npm run site-data:gen）`)
  const g = existsSync(join(ROOT, gen)) ? read(gen) : ''
  check((g.match(/"id":/g) ?? []).length === 4, `${site} 生成物应有 4 个案例（实际 ${(g.match(/"id":/g) ?? []).length}）`)
  check(g.includes('"id": "composition"') && g.includes('"route": "/ai-gallery/composition"'), `${site} 生成物缺少自由组合案例/路由`)
  check(g.includes('两条主路'), `${site} 生成物 hero 未更新为两条主路（运行 npm run site-data:gen）`)
}
const mainQuick = read('es-plus-docs/src/views/QuickStart.vue')
check(mainQuick.includes('hero.title') && mainQuick.includes('hero.lead') && mainQuick.includes('hero.sub'), '主站 QuickStart 未消费单源 hero')
check(mainQuick.includes('c.route') && mainQuick.includes('v-for="c in cases"'), '主站 QuickStart 未按单源 cases 渲染/跳转')
check(!mainQuick.includes('三个案例'), '主站 QuickStart 仍硬编码「三个案例」')
check(
  has('es-pc/src/views/QuickStart.vue', 'QUICKSTART.hero') &&
    (has('es-pc/src/views/QuickStart.vue', 'QUICKSTART.cases') || has('es-pc/src/views/QuickStart.vue', 'const { cases } = QUICKSTART')),
  'es-pc QuickStart 未消费单源 hero/cases',
)
check(has('es-eui/src/views/quickstart.vue', 'hero.title') && has('es-eui/src/views/quickstart.vue', 'cases'), 'es-eui quickstart 未消费单源 hero/cases')

// getting-started：两条主路
const gs = read('es-plus-docs/src/docs/getting-started.md')
check(gs.includes('## 两条主路'), 'getting-started.md 缺少「两条主路」小节')
check(gs.includes('整页 CRUD') && gs.includes('自由组合'), 'getting-started.md 两条主路应同时覆盖整页 CRUD 与自由组合')
check(gs.includes('generate_scene') && gs.includes('useComposition'), 'getting-started.md 两条主路应给出 generate_scene 与 useComposition 两条入口')
check(has('es-plus-docs/public/md/guide/getting-started.md', '## 两条主路'), 'getting-started llms 镜像未更新（运行 npm run llms:gen）')

report.finish(`✅ check:quickstart-routes：${passed} 项通过（双路线 hero/4 案例 × 三站同源 × 页面消费 × getting-started）`)
