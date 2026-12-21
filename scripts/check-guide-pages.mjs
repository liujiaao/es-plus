#!/usr/bin/env node
/**
 * P1 守卫：/two-routes、/capabilities、/guide/composition、/guide/ai-delivery 的单源与可点性。
 *
 * 这些页是「两条主线 + 能力地图 + 可验证交付」的说明层：
 *   · 数据来自 docs/product/two-routes.json / capability-map.json（经 gen-site-data 生成）；
 *   · 页面必须消费生成物（不手抄 37 行/两张主卡）；
 *   · 所有站内链接（JSON + 模板 href/to）必须落到真实路由/注册表（不链不存在的页）；
 *   · 能力地图范围 28–37 行、4 种状态、每行有证据与边界；verified 行至少有入口；
 *   · 能力地图 `meta.updatedAt` 格式合法且距发布核对日（facts / release-state）≤ 90 天（P0-4 去
 *     「限定 2026-12」硬编码）；`/guide/ai-delivery` 的 definition95 读数从 `last-accuracy.json`
 *     的 `definition95.rate` 计算（`(rate*100).toFixed(2)`），页面必须同值（不手抄）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'

const report = createReporter({ label: 'guide-pages 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')
const has = (rel, s) => existsSync(join(ROOT, rel)) && read(rel).includes(s)
const normPath = (p) => p.replace(/[?#].*$/, '').replace(/\/$/, '') || '/'
const DAY_MS = 86_400_000

// ── 1) 能力地图单源 ────────────────────────────────────────────────────
const cap = JSON.parse(read('docs/product/capability-map.json'))
const rows = cap.rows || []
const releaseState = JSON.parse(read('docs/product/release-state.json'))
const facts = existsSync(join(ROOT, 'docs/product/facts.json'))
  ? JSON.parse(read('docs/product/facts.json'))
  : null
const referenceDate = facts?.release?.checkedAt || releaseState.checkedAt
check(rows.length >= 28 && rows.length <= 37, `能力地图应为 28–37 行（实际 ${rows.length}）`)
check((cap.domains || []).length >= 6, `能力地图应至少 6 个域（实际 ${(cap.domains || []).length}）`)
const statusIds = new Set((cap.statuses || []).map((s) => s.id))
check(['verified', 'partial', 'roadmap', 'not-supported'].every((s) => statusIds.has(s)), '能力地图状态定义缺 verified/partial/roadmap/not-supported')
const ids = new Set()
for (const r of rows) {
  check(!ids.has(r.id), `能力地图 id 重复：${r.id}`)
  ids.add(r.id)
  for (const k of ['id', 'domain', 'capability', 'status', 'summary', 'evidence', 'boundary']) {
    check(r[k] !== undefined && r[k] !== null && String(r[k]).trim().length > 0, `能力行 ${r.id} 缺 ${k}`)
  }
  check(statusIds.has(r.status), `能力行 ${r.id} 状态非法：${r.status}`)
  check(Array.isArray(r.evidence) && r.evidence.length > 0, `能力行 ${r.id} 缺 evidence`)
  check((cap.domains || []).some((d) => d.id === r.domain), `能力行 ${r.id} 的 domain「${r.domain}」不在 domains 里`)
  if (r.status === 'verified') {
    check(r.demo || r.docs, `verified 能力行 ${r.id} 没有 demo/docs 入口（已支持但无入口）`)
  }
}
const usedStatuses = new Set(rows.map((r) => r.status))
for (const s of statusIds) check(usedStatuses.has(s), `能力地图没有使用状态 ${s}（状态图例与实际不一致）`)
check(rows.some((r) => r.status === 'not-supported'), '能力地图缺 not-supported 行（不说「不做」的边界不完整）')
check(JSON.stringify(rows).includes('composition@4') && JSON.stringify(rows).includes('patch@1'), '能力地图应覆盖 composition@4 / patch@1（两条主线与可验证交付）')
// 能力地图的日期不再限定 2026-12：格式合法 + 距最近一次发布核对（facts / release-state）不超过 90 天；
// 允许发布后 7 天内的文档更新（能力地图常晚于 release-state 的核对日补一句话）。
{
  const raw = cap.meta?.updatedAt
  const validFormat = typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) && Number.isFinite(Date.parse(`${raw}T00:00:00.000Z`))
  const refMs = Date.parse(`${referenceDate}T00:00:00.000Z`)
  const capMs = validFormat ? Date.parse(`${raw}T00:00:00.000Z`) : NaN
  const ageDays = validFormat && Number.isFinite(refMs) ? (refMs - capMs) / DAY_MS : NaN
  check(
    validFormat && Number.isFinite(ageDays) && ageDays <= 90 && ageDays >= -7,
    `能力地图 meta.updatedAt 应为合法 YYYY-MM-DD 且距发布核对日（${referenceDate}）不超过 90 天（允许发布后 7 天内更新；实际 ${JSON.stringify(raw)}）`
  )
}

// ── 2) 两条主线单源 ────────────────────────────────────────────────────
const tr = JSON.parse(read('docs/product/two-routes.json'))
check(typeof tr.hero?.title === 'string' && tr.hero.title.includes('两条主路'), 'two-routes.hero.title 应讲「两条主路」')
const decisionRows = Array.isArray(tr.decision) ? tr.decision : tr.decision?.rows || []
check(decisionRows.length >= 4, `two-routes.decision 应至少 4 行（实际 ${decisionRows.length}）`)
check(Array.isArray(tr.tracks) && tr.tracks.length === 2, `two-routes.tracks 应为 2 条主线（实际 ${tr.tracks?.length}）`)
const trackIds = (tr.tracks || []).map((t) => t.id)
check(trackIds.includes('crud') && trackIds.includes('composition'), `two-routes.tracks 应含 crud 与 composition（实际 ${trackIds.join(',')}）`)
const trText = JSON.stringify(tr)
check(trText.includes('/demos/crud') && trText.includes('/demos/composition'), 'two-routes 应链 /demos/crud 与 /demos/composition')
check(trText.includes('/guide/composition') && trText.includes('/advanced/use-composition'), 'two-routes 应链组合指南与 useComposition')
check(trText.includes('/capabilities') && trText.includes('/guide/comparison'), 'two-routes 应链能力地图与对比')
check(trText.includes('useComposition') && trText.includes('generate_composition'), 'two-routes 的代码/说明应含 generate_composition 与 useComposition')
check(tr.boundaries && (Array.isArray(tr.boundaries) ? tr.boundaries.length > 0 : Object.keys(tr.boundaries).length > 0), 'two-routes 缺 boundaries')
check((tr.paths?.items || tr.paths || []).length > 0 && (tr.hero?.actions?.length > 0 || tr.hero?.cta || tr.paths?.items?.length > 0), 'two-routes 缺选择路径/CTA')

// ── 3) 页面消费生成物 + 关键文案 ───────────────────────────────────────
check(has('es-plus-docs/src/views/TwoRoutes.vue', "from '@/data/generated/two-routes.js'"), 'TwoRoutes.vue 未消费生成的两条主线数据')
check(has('es-plus-docs/src/views/Capabilities.vue', "from '@/data/generated/capability-map.js'"), 'Capabilities.vue 未消费生成的能力地图数据')
check(has('es-plus-docs/src/views/GuideComposition.vue', 'generate_composition') && has('es-plus-docs/src/views/GuideComposition.vue', 'useComposition'), 'GuideComposition.vue 未覆盖 generate_composition / useComposition')
check(has('es-plus-docs/src/views/GuideAiDelivery.vue', 'artifact@3') && has('es-plus-docs/src/views/GuideAiDelivery.vue', 'patch@1') && has('es-plus-docs/src/views/GuideAiDelivery.vue', 'verify'), 'GuideAiDelivery.vue 未覆盖 artifact@3 / patch@1 / verify')
// P0-4：公开的 definition95 读数必须与 last-accuracy.json 同值（(rate*100).toFixed(2)），不是手抄常量。
const accuracy = JSON.parse(read('__tests__/golden/last-accuracy.json'))
const accuracyRate = accuracy?.definition95?.rate
const expectedRatePct = typeof accuracyRate === 'number' ? `${(accuracyRate * 100).toFixed(2)}%` : null
check(
  expectedRatePct && has('es-plus-docs/src/views/GuideAiDelivery.vue', expectedRatePct) && has('es-plus-docs/src/views/GuideAiDelivery.vue', 'corpusHash'),
  `GuideAiDelivery.vue 的 definition95 读数应与 __tests__/golden/last-accuracy.json 同值（期望 ${expectedRatePct ?? '(rate 缺失)'}）并带 corpusHash`
)
check(
  accuracy?.corpusHash && has('es-plus-docs/src/views/GuideAiDelivery.vue', accuracy.corpusHash),
  `GuideAiDelivery.vue 的 corpusHash 应与 last-accuracy.json 一致（期望 ${accuracy?.corpusHash}）`
)
// 案例数同样不写死：AI 画廊现有几例 → 两处文案必须同值（10→11 的漂移曾留在公开页上）。
if (typeof facts?.cases?.total === 'number') {
  const n = facts.cases.total
  check(has('es-plus-docs/src/views/GuideAiDelivery.vue', `${n} 个案例逐条标注来源与证据等级`), `GuideAiDelivery.vue 的案例数应与 docs/cases/ai-cases.json 一致（期望 ${n} 个案例）`)
  check(has('es-plus-docs/src/views/GuideAiDelivery.vue', `${n} 个案例：origin`), `GuideAiDelivery.vue 的案例入口文案应与 docs/cases/ai-cases.json 一致（期望 ${n} 个案例）`)
  check(has('es-plus-docs/src/views/Cases.vue', `${n} 例中只有 origin=ai`), `Cases.vue 的案例数应与 docs/cases/ai-cases.json 一致（期望 ${n} 例）`)
}
const releaseStatus = releaseState.status
if (releaseStatus === 'released') {
  check(has('es-plus-docs/src/views/GuideAiDelivery.vue', '已发布') && !has('es-plus-docs/src/views/GuideAiDelivery.vue', '尚未随 npm 发布'), 'GuideAiDelivery.vue 已发布态应显示「已发布」且不再含「尚未随 npm 发布」')
} else {
  check(has('es-plus-docs/src/views/GuideAiDelivery.vue', 'main 未发布') || has('es-plus-docs/src/views/GuideAiDelivery.vue', '尚未随 npm 发布'), 'GuideAiDelivery.vue 缺发布态提示')
}
check(!/保证[^。；]{0,12}(可用率|业务正确)/.test(read('es-plus-docs/src/views/GuideAiDelivery.vue').replace(/不是[^。；]{0,20}(可用率|业务正确)[^。；]*/g, '')), 'GuideAiDelivery.vue 不应承诺「可用率/业务正确保证」')
for (const file of ['TwoRoutes.vue', 'Capabilities.vue', 'GuideComposition.vue', 'GuideAiDelivery.vue']) {
  check(has(`es-plus-docs/src/views/${file}`, 'usePageMeta'), `${file} 未调用 usePageMeta`)
}
check(existsSync(join(ROOT, '__tests__/e2e-runtime/tests/guide-pages.spec.ts')), 'guide-pages e2e 不存在')
check(has('scripts/lib/site-data.mjs', "'two-routes': 'docs/product/two-routes.json'") && has('scripts/lib/site-data.mjs', "'capability-map': 'docs/product/capability-map.json'"), 'site-data 未登记 two-routes / capability-map 单源')
for (const gen of ['two-routes', 'capability-map']) {
  check(existsSync(join(ROOT, `es-plus-docs/src/data/generated/${gen}.js`)), `${gen}.js 未生成（运行 npm run site-data:gen）`)
}

// ── 4) 站内链接可点（JSON + 模板 href/to）───────────────────────────────
const router = read('es-plus-docs/src/router/index.ts')
const staticPaths = new Set([...router.matchAll(/\bpath: '([^']+)'/g)].map((m) => m[1]).filter((p) => p.startsWith('/') && !p.includes(':') && !p.includes('*')))
const slugSets = {
  '/guide': new Set([...read('es-plus-docs/src/docs/doc-meta.ts').matchAll(/^\s*'?([a-z0-9-]+)'?:\s*\{/gm)].map((m) => m[1])),
  '/components': new Set([...read('es-plus-docs/src/views/component-doc.data.ts').matchAll(/key:\s*'([a-z0-9-]+)'/g)].map((m) => m[1])),
  '/advanced': new Set([...read('es-plus-docs/src/views/advanced-doc.data.ts').matchAll(/key:\s*'([a-z0-9-]+)'/g)].map((m) => m[1])),
  '/ai-gallery': new Set([...read('es-plus-docs/src/cases/generated/registry.js').matchAll(/^\s{2}"([a-z0-9-]+)":\s*\{/gm)].map((m) => m[1])),
}
const resolvePath = (p) => {
  const x = normPath(p)
  // /advanced/linkage、/advanced/vxe-table 由 AdvancedDoc 的数据表渲染（静态路由 + 文档键）
  if (['/advanced/linkage', '/advanced/vxe-table', '/advanced/use-dialog'].includes(x)) return true
  if (staticPaths.has(x)) return true
  const segs = x.split('/').filter(Boolean)
  if (segs.length === 2 && slugSets['/' + segs[0]]) return slugSets['/' + segs[0]].has(segs[1])
  return false
}
const linkValues = []
const collect = (obj, file, keyPath = '') => {
  if (!obj) return
  if (Array.isArray(obj)) { obj.forEach((v, i) => collect(v, file, `${keyPath}[${i}]`)); return }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string' && /^\/[a-z0-9-]/.test(v) && ['href', 'to', 'path', 'demo', 'docs', 'entry', 'link'].includes(k)) {
        linkValues.push({ file, where: `${keyPath}.${k}`, path: v })
      } else collect(v, file, `${keyPath}.${k}`)
    }
  }
}
collect(tr, 'two-routes.json')
collect(cap, 'capability-map.json')
for (const file of ['TwoRoutes.vue', 'Capabilities.vue', 'GuideComposition.vue', 'GuideAiDelivery.vue']) {
  const src = read(`es-plus-docs/src/views/${file}`)
  for (const m of src.matchAll(/(?:to|href)="(\/[^"]+)"/g)) linkValues.push({ file, where: 'template', path: m[1] })
}
const badLinks = linkValues.filter((l) => !resolvePath(l.path))
check(badLinks.length === 0, `站内链接落到不存在的路由：${badLinks.slice(0, 6).map((l) => `${l.file}${l.where} → ${l.path}`).join(' ; ')}`)
check(linkValues.length >= 20, `站内链接收集过少（${linkValues.length}）—— 守卫可能空转`)
// 明确不能链的「不运行/不存在」页
check(!linkValues.some((l) => l.path === '/ai-evaluation'), '不应链到尚未上线的 /ai-evaluation（评估集中页用 /guide/ai-delivery）')

// 2026-12-21：组件 6 篇 / 高级 3 篇英文 overlay（Tier 1：页面标题+导语）覆盖守卫。
// 策略：docs/internal/components-advanced-english-strategy-2026-12-21.md
{
  const compData = read('es-plus-docs/src/views/component-doc.data.ts')
  const compEn = read('es-plus-docs/src/views/component-doc.en.ts')
  const compView = read('es-plus-docs/src/views/ComponentDoc.vue')
  const advData = read('es-plus-docs/src/views/advanced-doc.data.ts')
  const advEn = read('es-plus-docs/src/views/advanced-doc.en.ts')
  const advView = read('es-plus-docs/src/views/AdvancedDoc.vue')
  const slugsOf = (src) => [...src.matchAll(/^ {2}'([a-z0-9-]+)': \{/gm)].map((m) => m[1])
  const compSlugs = slugsOf(compData)
  const advSlugs = slugsOf(advData)
  check(compSlugs.length === 6, `组件页应为 6 篇（实际 ${compSlugs.length}）`)
  check(advSlugs.length === 3, `高级页应为 3 篇（实际 ${advSlugs.length}）`)
  const missingComp = compSlugs.filter((s) => !new RegExp(`['"]?${s}['"]?: \\{[\\s\\S]*?title:\\s*'[^']+'[\\s\\S]*?description:\\s*'[^']+'`).test(compEn))
  const missingAdv = advSlugs.filter((s) => !new RegExp(`['"]?${s}['"]?: \\{[\\s\\S]*?title:\\s*'[^']+'[\\s\\S]*?description:\\s*'[^']+'`).test(advEn))
  check(missingComp.length === 0, `component-doc.en.ts 缺英文 overlay（title+description）：${missingComp.join(', ')}`)
  check(missingAdv.length === 0, `advanced-doc.en.ts 缺英文 overlay（title+description）：${missingAdv.join(', ')}`)
  check(compView.includes("from './component-doc.en'") && compView.includes('englishOverview'), 'ComponentDoc.vue 未接入英文 overlay / 提示')
  check(advView.includes("from './advanced-doc.en'") && advView.includes('englishOverview'), 'AdvancedDoc.vue 未接入英文 overlay / 提示')
}

report.finish(`✅ check:guide-pages：${passed} 项通过（能力地图 ${rows.length} 行/4 状态 · 两条主线单源 · 4 页消费/文案 · eval 读数 ${expectedRatePct ?? '?'} 与 last-accuracy 同值 · ${linkValues.length} 个站内链接全部可落点）`)
