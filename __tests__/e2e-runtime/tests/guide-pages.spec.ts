import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, type Page } from '@playwright/test'

/**
 * 四条主线/能力/指南页的运行时断言：`/two-routes`、`/capabilities`、
 * `/guide/composition`、`/guide/ai-delivery`。
 *
 * 这些页面是本轮新增的「产品说明层」：内容来自单源 JSON 与源码事实，链接只指向
 * 已存在或同批上线的路由。静态守卫能查字面量，查不到「页面真的渲染、行数与 JSON
 * 对齐、筛选真的生效、链接不是死链、控制台没有报错」—— 这条 spec 补的就是这一段。
 *
 * 链接存在性用「路由表 + 文档清单 + 组件清单 + 案例清单」的并集判定：新增页面后
 * 若 href 指向未注册路径，这条断言会先红，而不是等读者点出 404。
 */

const ROOT = join(__dirname, '../../..')
const DOCS_ROOT = join(ROOT, 'es-plus-docs')

test.setTimeout(120_000)

const TWO_ROUTES = JSON.parse(readFileSync(join(ROOT, 'docs/product/two-routes.json'), 'utf8')) as {
  hero: { title: string }
  decision: { rows: Array<{ route: string }> }
  tracks: Array<{ id: string; ctas: Array<{ to: string }> }>
  code: { crud: { code: string[] }; composition: { code: string[] } }
}

const CAPABILITY_MAP = JSON.parse(readFileSync(join(ROOT, 'docs/product/capability-map.json'), 'utf8')) as {
  rows: Array<{
    id: string
    domain: string
    status: string
    capability: string
    boundary: string
    evidence: string[]
    summary: string
  }>
}

/**
 * 发布事实单源（P0-4）：版本 / 工具面 / eval 日期与基线从 `docs/product/facts.json` 读，
 * 不在这里写死 —— 否则每次发版都要改 e2e，而「改了没改对」没有守卫能发现。
 */
const FACTS = JSON.parse(readFileSync(join(ROOT, 'docs/product/facts.json'), 'utf8')) as {
  release: { version: string; date: string; versions: Record<string, string> }
  tools: { full: number; frontDoor: number }
  eval: { measuredAt: string; measuredDate: string; baseline: string; corpusHash: string; commit: string }
}

// ── 站内链接存在性：路由 + 动态文档 / 组件 / 案例清单 ──────────────────
const routerSrc = readFileSync(join(DOCS_ROOT, 'src/router/index.ts'), 'utf8')
const STATIC_ROUTES = new Set(
  [...routerSrc.matchAll(/path:\s*'([^']+)'/g)].map((m) => m[1]).filter((p) => !p.includes(':')),
)
const GUIDE_DOCS = new Set(
  readdirSync(join(DOCS_ROOT, 'src/docs'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => name.replace(/\.md$/, '')),
)
const COMPONENT_IDS = new Set(
  (
    JSON.parse(readFileSync(join(ROOT, 'docs/product/components.json'), 'utf8')) as {
      components: Array<{ id: string }>
    }
  ).components.map((c) => c.id),
)
const ADVANCED_PAGES = new Set(['linkage', 'use-dialog', 'vxe-table', 'use-composition'])
const AI_CASE_IDS = new Set(
  (
    JSON.parse(readFileSync(join(ROOT, 'docs/cases/ai-cases.json'), 'utf8')) as {
      cases: Array<{ id: string }>
    }
  ).cases.map((c) => c.id),
)

function isKnownHref(raw: string): boolean {
  const hash = raw.startsWith('#') ? raw.slice(1) : raw
  const path = hash.split('?')[0].split('#')[0]
  if (path === '/' || STATIC_ROUTES.has(path)) return true
  if (path.startsWith('/guide/')) return GUIDE_DOCS.has(path.slice('/guide/'.length))
  if (path.startsWith('/components/')) return COMPONENT_IDS.has(path.slice('/components/'.length))
  if (path.startsWith('/advanced/')) return ADVANCED_PAGES.has(path.slice('/advanced/'.length))
  if (path.startsWith('/ai-gallery/')) {
    const id = path.slice('/ai-gallery/'.length)
    return AI_CASE_IDS.has(id) || id === 'composition' || id === 'workflows'
  }
  return false
}

async function collectInternalHrefs(page: Page, rootSelector: string): Promise<string[]> {
  const hrefs = await page
    .locator(`${rootSelector} a[href^="#/"]`)
    .evaluateAll((els) => els.map((el) => el.getAttribute('href') || ''))
  return [...new Set(hrefs)]
}

async function assertLinksExist(page: Page, rootSelector: string, label: string): Promise<string[]> {
  const hrefs = await collectInternalHrefs(page, rootSelector)
  expect(hrefs.length, `${label}: 页面内没有任何站内链接`).toBeGreaterThan(0)
  const unknown = hrefs.filter((href) => !isKnownHref(href))
  expect(unknown, `${label}: 以下链接指向不存在的路由 / 文档 / 案例：${unknown.join(', ')}`).toEqual([])
  return hrefs
}

async function gotoApp(page: Page, hash: string): Promise<void> {
  await page.goto(hash, { waitUntil: 'domcontentloaded' })
  await page.locator('h1').first().waitFor({ state: 'visible' })
}

/**
 * 控制台错误收集：pageerror 一律算；console.error 排除外部 GoatCounter
 * （`//gc.zgo.at/count.js` 在无外网环境会报网络错误，且不属于本页行为）。
 * 测试里同时把该外部脚本 stub 掉，避免 CI 无外网时依赖网络状态。
 */
function trackErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (/gc\.zgo\.at|goatcounter/i.test(text)) return
    errors.push(`console.error: ${text}`)
  })
  return errors
}

test.beforeEach(async ({ page }) => {
  await page.route('**/gc.zgo.at/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stub */' }),
  )
})

// ── 1. /two-routes ─────────────────────────────────────────────────────
test('两条主线：决策表、两张主卡、共享底座、最小代码对照与边界都渲染', async ({ page }) => {
  const errors = trackErrors(page)
  await gotoApp(page, '/#/two-routes')

  await expect(page).toHaveTitle(/两条主线/)
  await expect(page.locator('[data-testid="two-routes-title"]')).toHaveText('两条主路：整页 CRUD 与自由组合')

  // 决策表：5 行，含「不适用」分流
  const decision = page.locator('[data-testid="decision"]')
  await expect(decision).toContainText('先判断你要建什么')
  await expect(decision.locator('tbody tr')).toHaveCount(5)
  await expect(decision).toContainText('整页 CRUD')
  await expect(decision).toContainText('自由组合（生成式）')
  await expect(decision).toContainText('片段拼装')
  await expect(decision).toContainText('不适用')

  // 两张主卡：各 3 个要点 + CTA
  for (const id of ['crud', 'composition']) {
    const track = page.locator(`[data-testid="track-${id}"]`)
    await expect(track).toBeVisible()
    await expect(track.locator('.tr-points li')).toHaveCount(3)
  }
  const crud = page.locator('[data-testid="track-crud"]')
  await expect(crud.locator('img')).toHaveAttribute('src', '/product/docs-flagship-approval-light.png')
  for (const to of ['/demos/crud', '/guide/crud-page', '/flagship-approval', '/guide/recipes']) {
    await expect(crud.locator(`a[href="#${to}"]`)).toHaveCount(1)
  }
  const composition = page.locator('[data-testid="track-composition"]')
  for (const to of ['/demos/composition', '/guide/composition', '/advanced/use-composition', '/fragment-dashboard']) {
    await expect(composition.locator(`a[href="#${to}"]`)).toHaveCount(1)
  }

  // 共享底座：4 项（片段/三端、契约、AI 工具链与 eval、单源文档与守卫）
  const foundation = page.locator('[data-testid="foundation"]')
  await expect(foundation.locator('.tr-foundation-card')).toHaveCount(4)
  await expect(foundation).toContainText('artifact@3')
  await expect(foundation).toContainText('patch@1')
  await expect(foundation).toContainText('host-protocol@1')
  await expect(foundation).toContainText('verify_artifact')
  await expect(foundation).toContainText('单源')

  // 最小代码对照：真实 surfaces 意图 + 真实 useComposition refs / emit
  const crudCode = page.locator('[data-testid="code-crud"] pre')
  await expect(crudCode).toContainText('"surfaces"')
  await expect(crudCode).toContainText('"dialog"')
  await expect(crudCode).toContainText('"dataOptions"')
  await expect(page.locator('[data-testid="code-crud"]')).toContainText('generate_scene')
  const compCode = page.locator('[data-testid="code-composition"] pre')
  await expect(compCode).toContainText("import { useComposition } from '@es-plus/vue3'")
  await expect(compCode).toContainText("artifact: 'table'")
  await expect(compCode).toContainText('const emit = defineEmits')
  await expect(compCode).toContainText("rowActions: ['edit', 'cancel']")
  // 不能出现假形状：nodes: [] / scene: 不是运行时选项
  await expect(compCode).not.toContainText('nodes: []')
  await expect(compCode).not.toContainText('scene:')

  // 对照表 + 路径 + 边界
  const compare = page.locator('[data-testid="comparison"]')
  await expect(compare.locator('tbody tr')).toHaveCount(7)
  await expect(compare).toContainText('compositionPlan')
  await expect(compare).toContainText('CrudPageIR')
  await expect(page.locator('[data-testid="paths"] .tr-path-card')).toHaveCount(5)
  const boundaries = page.locator('[data-testid="boundaries"]')
  await expect(boundaries).toContainText('不做自由画布')
  await expect(boundaries).toContainText('不生成后台外壳')
  await expect(boundaries).toContainText('不是业务正确率或可用率保证')
  await expect(boundaries.locator('a[href="#/capabilities"]')).not.toHaveCount(0)
  await expect(boundaries.locator('a[href="#/guide/comparison"]')).not.toHaveCount(0)

  // 单源数据与决策表里所有入口都必须存在
  const hrefs = await assertLinksExist(page, '[data-testid="two-routes-page"]', 'two-routes')
  for (const row of TWO_ROUTES.decision.rows) {
    expect(hrefs, `决策表入口未渲染为链接：${row.route}`).toContain(`#${row.route}`)
  }
  for (const track of TWO_ROUTES.tracks) {
    for (const cta of track.ctas) expect(hrefs).toContain(`#${cta.to}`)
  }
  // 代码块来自 JSON，页面上确为同一份
  expect(await crudCode.innerText()).toBe(TWO_ROUTES.code.crud.code.join('\n'))
  expect(await compCode.innerText()).toBe(TWO_ROUTES.code.composition.code.join('\n'))

  expect(errors).toEqual([])
})

// ── 2. /capabilities ───────────────────────────────────────────────────
test('能力地图：37 行与单源 JSON 对齐，状态徽章、证据与链接齐全', async ({ page }) => {
  const errors = trackErrors(page)
  await gotoApp(page, '/#/capabilities')

  await expect(page).toHaveTitle(/能力地图/)
  // M-05：默认就是「全部」—— 首屏直接展示 37 行，不再按首个域预筛、也不显示「重置筛选」。
  await expect(page.locator('[data-testid="cap-domain-all"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-testid="cap-reset"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="capabilities-title"]')).toHaveText('能力地图')

  const rowLocator = page.locator('[data-testid="cap-row"]')
  await expect(rowLocator).toHaveCount(CAPABILITY_MAP.rows.length)
  await expect(page.locator('[data-testid="cap-total"]')).toHaveText(String(CAPABILITY_MAP.rows.length))
  await expect(page.locator('[data-testid="cap-count"]')).toContainText(
    `显示 ${CAPABILITY_MAP.rows.length} / ${CAPABILITY_MAP.rows.length} 项`,
  )

  // 域名分区与每行字段一致
  const domains = [...new Set(CAPABILITY_MAP.rows.map((r) => r.domain))]
  for (const domain of domains) {
    const expected = CAPABILITY_MAP.rows.filter((r) => r.domain === domain).length
    await expect(page.locator(`[data-testid="cap-domain-section-${domain}"] [data-testid="cap-row"]`)).toHaveCount(expected)
  }
  const rendered = await rowLocator.evaluateAll((els) =>
    els.map((el) => ({
      id: el.getAttribute('data-id'),
      domain: el.getAttribute('data-domain'),
      status: el.getAttribute('data-status'),
      text: el.textContent || '',
      hrefs: [...el.querySelectorAll('a[href^="#/"]')].map((a) => a.getAttribute('href') || ''),
    })),
  )
  expect(rendered.map((r) => r.id).sort()).toEqual(CAPABILITY_MAP.rows.map((r) => r.id).sort())
  for (const row of CAPABILITY_MAP.rows) {
    const found = rendered.find((r) => r.id === row.id)!
    expect(found.domain, `${row.id} 域不一致`).toBe(row.domain)
    expect(found.status, `${row.id} 状态不一致`).toBe(row.status)
    expect(found.text, `${row.id} 缺少能力名`).toContain(row.capability)
    expect(found.text, `${row.id} 缺少边界`).toContain('边界')
    expect(found.text, `${row.id} 缺少证据`).toContain('证据')
    for (const evidence of row.evidence) {
      expect(found.text, `${row.id} 缺少证据 ${evidence}`).toContain(evidence.split(':').slice(1).join(':').trim())
    }
    // 每行至少一个「看示例 / 看文档」链接，且与 JSON 一致
    const expectedHrefs = [row.demo, row.docs].filter(Boolean).map((p) => `#${p}`)
    expect(expectedHrefs.length, `${row.id} 既无示例也无文档`).toBeGreaterThan(0)
    for (const href of expectedHrefs) expect(found.hrefs, `${row.id} 缺少链接 ${href}`).toContain(href)
  }

  // 待补 / 规划如实披露：partial + roadmap 全部列出
  const pending = CAPABILITY_MAP.rows.filter((r) => r.status === 'partial' || r.status === 'roadmap')
  const pendingBox = page.locator('[data-testid="cap-pending"]')
  await expect(pendingBox.locator('li')).toHaveCount(pending.length)
  for (const row of pending) await expect(pendingBox).toContainText(row.capability)

  // 三端组合页：es-pc 已运行；es-eui（Vue 2.6）实测 not-runnable-as-is —— 必须如实写进能力行
  const compThree = rendered.find((r) => r.id === 'composition-three-end')!
  expect(compThree.text).toContain('es-pc')
  expect(compThree.text).toContain('Vue 2.6.14')
  expect(compThree.text).toContain('not-runnable-as-is')

  // 状态统计
  const summary = page.locator('[data-testid="cap-summary"]')
  for (const status of ['verified', 'partial', 'roadmap', 'not-supported']) {
    const count = CAPABILITY_MAP.rows.filter((r) => r.status === status).length
    expect(count, `JSON 中 ${status} 行数为 0`).toBeGreaterThan(0)
    const label = { verified: '已验证', partial: '部分 / 待补', roadmap: '规划 / 未测', 'not-supported': '明确不支持' }[status]
    await expect(summary).toContainText(`${count} ${label}`)
  }

  await assertLinksExist(page, '[data-testid="capabilities-page"]', 'capabilities')
  expect(errors).toEqual([])
})

test('能力地图：域 / 状态筛选与搜索真的生效，且与 JSON 计算一致', async ({ page }) => {
  const errors = trackErrors(page)
  await gotoApp(page, '/#/capabilities')

  const rows = page.locator('[data-testid="cap-row"]')
  const count = page.locator('[data-testid="cap-count"]')

  // 域筛选：自由组合
  await page.locator('[data-testid="cap-domain-composition"]').click()
  const compRows = CAPABILITY_MAP.rows.filter((r) => r.domain === 'composition')
  await expect(rows).toHaveCount(compRows.length)
  await expect(count).toContainText(`显示 ${compRows.length} / ${CAPABILITY_MAP.rows.length} 项`)
  const domains = await rows.evaluateAll((els) => els.map((el) => el.getAttribute('data-domain')))
  expect(new Set(domains)).toEqual(new Set(['composition']))

  // 搜索：在域筛选内再按「debug」过滤，结果与 JSON 同口径
  await page.locator('[data-testid="cap-search"]').fill('debug')
  const expectedSearch = compRows.filter((r) => JSON.stringify(r).toLowerCase().includes('debug'))
  expect(expectedSearch.length).toBeGreaterThan(0)
  await expect(rows).toHaveCount(expectedSearch.length)
  const ids = await rows.evaluateAll((els) => els.map((el) => el.getAttribute('data-id')).sort())
  expect(ids).toEqual(expectedSearch.map((r) => r.id).sort())

  // 重置：回到全量（默认「全部」不算筛选，重置按钮随之隐藏）
  await expect(page.locator('[data-testid="cap-reset"]')).toBeVisible()
  await page.locator('[data-testid="cap-reset"]').click()
  await expect(rows).toHaveCount(CAPABILITY_MAP.rows.length)
  await expect(page.locator('[data-testid="cap-search"]')).toHaveValue('')
  await expect(page.locator('[data-testid="cap-reset"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="cap-domain-all"]')).toHaveAttribute('aria-pressed', 'true')

  // 状态筛选：明确不支持
  await page.locator('[data-testid="cap-status-not-supported"]').click()
  const nsRows = CAPABILITY_MAP.rows.filter((r) => r.status === 'not-supported')
  await expect(rows).toHaveCount(nsRows.length)
  const statuses = await rows.evaluateAll((els) => els.map((el) => el.getAttribute('data-status')))
  expect(new Set(statuses)).toEqual(new Set(['not-supported']))
  await expect(page.locator('[data-testid="cap-count"]')).toContainText(
    `显示 ${nsRows.length} / ${CAPABILITY_MAP.rows.length} 项`,
  )

  // 空结果：不显示任何行，给出空态与重置按钮
  await page.locator('[data-testid="cap-search"]').fill('zzz-no-such-capability')
  await expect(rows).toHaveCount(0)
  await expect(page.locator('[data-testid="cap-empty"]')).toBeVisible()
  await page.locator('[data-testid="cap-empty"] button').click()
  await expect(rows).toHaveCount(CAPABILITY_MAP.rows.length)

  expect(errors).toEqual([])
})

// ── 3. /guide/composition ──────────────────────────────────────────────
test('组合指南：概念、两种写法、layout/component/slot/wires/guard、运行时、生成器、debug、接管与边界', async ({ page }) => {
  const errors = trackErrors(page)
  await gotoApp(page, '/#/guide/composition')

  await expect(page).toHaveTitle(/组合指南/)
  await expect(page.locator('[data-testid="guide-composition-title"]')).toContainText('自由组合')
  await expect(page.locator('[data-testid="guide-composition-title"]')).toContainText('slot')

  // 目录：每个按钮都有对应 section
  const tocButtons = page.locator('.gc-toc-btn')
  expect(await tocButtons.count()).toBeGreaterThanOrEqual(10)
  for (const id of ['gc-what', 'gc-concepts', 'gc-layout', 'gc-component-slot', 'gc-wires', 'gc-runtime', 'gc-generate', 'gc-debug', 'gc-change', 'gc-errors', 'gc-boundaries', 'gc-choose']) {
    await expect(page.locator(`#${id}`)).toBeVisible()
  }

  // 先分清三件事
  await expect(page.locator('#gc-what')).toContainText('整页 CRUD')
  await expect(page.locator('#gc-what')).toContainText('片段拼装')
  await expect(page.locator('[data-testid="guide-composition-page"]')).toContainText('不是任意画布')

  // 概念表：核心概念都在
  const concepts = page.locator('#gc-concepts')
  await expect(concepts).toContainText('组合不是')
  await expect(concepts).toContainText('任意画布')
  await expect(concepts).toContainText('不发 HTTP 请求')
  for (const name of ['fragment', 'component', 'slot', 'layout', 'wires', 'guard', 'faces', 'role / master', 'behavior']) {
    await expect(concepts).toContainText(name)
  }
  await expect(concepts).toContainText('一个页面至多一个 form')
  await expect(concepts).toContainText('每个节点必须恰好放置一次')

  // 两种写法：生成式与手写式
  const twoWays = page.locator('#gc-two-ways')
  await expect(twoWays).toContainText('生成式')
  await expect(twoWays).toContainText('手写式')
  await expect(twoWays).toContainText('generate_composition')
  await expect(twoWays).toContainText("import { useComposition } from '@es-plus/vue3'")
  await expect(twoWays).toContainText('const emit = defineEmits')
  await expect(twoWays).toContainText('page.rowActionHandlers.orders')
  await expect(twoWays).toContainText('运行时不接受')
  // 运行时形状与生成器形状不能混
  await expect(twoWays).toContainText('layout')
  await expect(twoWays).toContainText('artifact')

  // layout
  const layout = page.locator('#gc-layout')
  await expect(layout).toContainText('stack')
  await expect(layout).toContainText('grid')
  await expect(layout).toContainText('tabs')
  await expect(layout).toContainText('@slot')
  await expect(layout).toContainText('每个节点必须恰好放置一次')

  // component / slot
  const compSlot = page.locator('#gc-component-slot')
  await expect(compSlot).toContainText('manifest')
  await expect(compSlot).toContainText('importFrom')
  await expect(compSlot).toContainText('<slot name="header" />')
  await expect(compSlot).toContainText('宿主')

  // wires / guard
  const wires = page.locator('#gc-wires')
  await expect(wires).toContainText('row-action')
  await expect(wires).toContainText('refresh / reload')
  await expect(wires).toContainText('when.rowAction')
  await expect(wires).toContainText('to.model')
  await expect(wires).toContainText('guard')
  await expect(wires).toContainText('blocked')
  await expect(wires).toContainText('fail-closed')
  await expect(wires).toContainText('data-wiring')
  await expect(wires).toContainText('ui-only')

  // 运行时 API
  const runtime = page.locator('#gc-runtime')
  for (const key of ['nodes', 'artifacts', 'wires', 'behavior', 'emit', 'debug', 'rowActionHandlers', 'componentHandlers', 'onQuery', 'expose']) {
    await expect(runtime).toContainText(key)
  }

  // generate_composition：完整 intent + 生成物
  const generate = page.locator('#gc-generate')
  await expect(generate).toContainText('OrderOps')
  await expect(generate).toContainText('"kind": "fragment"')
  await expect(generate).toContainText('"kind": "component"')
  await expect(generate).toContainText('"kind": "slot"')
  await expect(generate).toContainText('"type": "tabs"')
  await expect(generate).toContainText('es-plus.composition@4')
  await expect(generate).toContainText('__esPlusCompositionSource')
  await expect(generate).toContainText('Page.vue')
  await expect(generate).toContainText('router') // 挂载示例：壳由宿主负责

  // debug 三视图
  const debug = page.locator('#gc-debug')
  await expect(debug).toContainText('resolution')
  await expect(debug).toContainText('wiring')
  await expect(debug).toContainText('dispatches')
  await expect(debug).toContainText('debug: true')
  await expect(debug).toContainText('200')
  await expect(debug).toContainText('Vue2')

  // 改与接管：read_page → compositionPlan；handoff@1 只支持 CRUD（必须说清）
  const change = page.locator('#gc-change')
  await expect(change).toContainText('compositionPlan')
  await expect(change).toContainText('handoff@1')
  await expect(change).toContainText("scene: 'crud'")
  await expect(change).toContainText('esplus_claim')
  await expect(change).toContainText('esplus_eject')
  await expect(change).toContainText('只支持')
  await expect(change).toContainText('不要对组合页调用')
  await expect(change).toContainText('verify_artifact')
  await expect(change).toContainText('不编译、不执行')

  // 错误表与边界
  const errorsSection = page.locator('#gc-errors')
  await expect(errorsSection.locator('tbody tr').first()).toBeVisible()
  await expect(errorsSection).toContainText('缺 ref / 缺 open / 缺 emit')
  await expect(errorsSection).toContainText('表单 submit 接线等不到触发')
  const boundaries = page.locator('#gc-boundaries')
  await expect(boundaries).toContainText('不是任意画布')
  await expect(boundaries).toContainText('不生成后台外壳')
  await expect(boundaries).toContainText("handoff@1 / claim / eject 只支持 scene: 'crud'")
  await expect(boundaries).toContainText('es-pc（Ant Design Vue）')
  await expect(boundaries).toContainText('Vue 2.6.14')
  await expect(boundaries).toContainText('not-runnable-as-is')
  const choose = page.locator('#gc-choose')
  await expect(choose.locator('tbody tr')).toHaveCount(6)

  // 链接：demos/composition、advanced/use-composition、fragment-dashboard、ai-gallery/composition、recipes
  const hrefs = await assertLinksExist(page, '[data-testid="guide-composition-page"]', 'guide-composition')
  for (const expected of [
    '#/demos/composition',
    '#/advanced/use-composition',
    '#/fragment-dashboard',
    '#/ai-gallery/composition',
    '#/guide/recipes',
    '#/guide/ai-delivery',
  ]) {
    expect(hrefs, `缺少关键链接 ${expected}`).toContain(expected)
  }
  // 18 例事实检视必须明确「不是 composition@4」
  await expect(page.locator('#gc-read')).toContainText('不是')
  await expect(page.locator('#gc-read')).toContainText('composition@4')

  expect(errors).toEqual([])
})

// ── 4. /guide/ai-delivery ──────────────────────────────────────────────
test('AI 可验证交付：闭环、契约表、真实结果、四口径、能/不能、护城河与发布态', async ({ page }) => {
  const errors = trackErrors(page)
  await gotoApp(page, '/#/guide/ai-delivery')

  await expect(page).toHaveTitle(/AI 可验证交付/)
  await expect(page.locator('[data-testid="guide-ai-delivery-title"]')).toContainText('AI 可验证交付')
  await expect(page.locator('[data-testid="guide-ai-delivery-title"]')).toContainText('确定性层')

  // 为什么
  const why = page.locator('[data-testid="ad-why"]')
  await expect(why.locator('.ad-card')).toHaveCount(4)
  await expect(why).toContainText('幻觉 API')
  await expect(why).toContainText('风格漂移')
  await expect(why).toContainText('改不动')
  await expect(why).toContainText('无法验证')
  await expect(why).toContainText('不写自由源码')

  // 闭环：9 步 + 两条分支 + 谁负责
  const loop = page.locator('[data-testid="ad-loop"]')
  await expect(loop.locator('.ad-steps li')).toHaveCount(9)
  for (const key of ['MCP', 'validate_intent', 'generate_scene', 'generate_composition', 'artifact@3', 'host', 'read_page', 'patch@1', 'verify_artifact', 'handoff', 'eval']) {
    await expect(loop).toContainText(key)
  }
  await expect(loop).toContainText('模型只在其中一步做推理')
  await expect(loop).toContainText('compositionPlan')
  await expect(loop).toContainText('谁负责什么')

  // 契约表：8 行，逐行覆盖 guaranteed / not / rerun；W1/W3 新增 evidence 与第一公里契约
  const contractRows = page.locator('[data-testid="ad-contract-row"]')
  await expect(contractRows).toHaveCount(8)
  const contractIds = await contractRows.evaluateAll((els) => els.map((el) => el.getAttribute('data-contract')))
  expect(contractIds).toEqual([
    'artifact@3',
    'patch@1',
    'host-protocol@1',
    'verify_artifact',
    'es-plus.evidence@1',
    'es-plus.spec@1 / es-plus.design@1',
    'handoff@1',
    'debug',
  ])
  const contractsText = await page.locator('[data-testid="ad-contracts"]').innerText()
  for (const key of [
    'SHA-256',
    'regionHashes',
    'stale-base',
    'no-change',
    'renamed',
    'esplus.host@1',
    'esplus.verify@1',
    '只判不改',
    'es-plus.evidence@1',
    'es-plus.spec@1',
    'es-plus.design@1',
    'summary.compile',
    'scene: \'crud\'',
    'blocked: \'guard\'',
  ]) {
    expect(contractsText, `契约表缺少 ${key}`).toContain(key)
  }
  // 不保证项必须出现（诚实边界）
  expect(contractsText).toContain('不保证')
  expect(contractsText).toContain('不是防篡改签名')
  expect(contractsText).toContain('不适用于组合页 / 源码')
  expect(contractsText).toContain('不编译、不执行')
  expect(contractsText).toContain('组合页与片段不走 handoff base')

  // 真实结果：活例链接 + 字段形状 + 不硬编码动态哈希
  const evidence = page.locator('[data-testid="ad-evidence"]')
  await expect(evidence).toContainText('本页不硬编码动态哈希')
  for (const to of ['/demos/crud', '/demos/composition', '/ai-gallery/workflows', '/ai-gallery']) {
    await expect(evidence.locator(`a[href="#${to}"]`)).not.toHaveCount(0)
  }
  await expect(evidence).toContainText('"contract": "es-plus.artifact@3"')
  // 产物里的 version 是 GENERATOR_VERSION（= @es-plus/shared 版本），不是发布标签；2.2.0 批次两者同为 2.2.0。
  await expect(evidence).toContainText(`"version": "${FACTS.current['@es-plus/shared']}"`)
  await expect(evidence).toContainText('"contract": "es-plus.patch@1"')
  await expect(evidence).toContainText('"contract": "esplus.host@1"')
  await expect(evidence).toContainText('"contract": "esplus.verify@1"')
  await expect(evidence).toContainText('npm run check:patch-roundtrip')
  await expect(evidence).toContainText('npm run eval:llm')

  // 评测：日期/模型/基线/语料哈希/commit + 四口径 + 工程口径 + 弱维 + 不保证
  const evalSection = page.locator('[data-testid="ad-eval"]')
  await expect(page.locator('[data-testid="ad-eval-meta"]')).toContainText(FACTS.eval.measuredDate)
  await expect(page.locator('[data-testid="ad-eval-meta"]')).toContainText('deepseek-flash')
  await expect(page.locator('[data-testid="ad-eval-meta"]')).toContainText(FACTS.eval.baseline)
  await expect(page.locator('[data-testid="ad-eval-meta"]')).toContainText('239 例（留出 215）')
  await expect(page.locator('[data-testid="ad-eval-meta"]')).toContainText(FACTS.eval.corpusHash)
  await expect(page.locator('[data-testid="ad-eval-meta"]')).toContainText(FACTS.eval.commit)

  await expect(page.locator('[data-testid="ad-metric-definition95"]')).toContainText('95.35%')
  await expect(page.locator('[data-testid="ad-metric-definition95"]')).toContainText('205 / 215')
  await expect(page.locator('[data-testid="ad-metric-definition95"]')).toContainText('84.65%')
  await expect(page.locator('[data-testid="ad-metric-definition95"]')).toContainText('23')
  await expect(page.locator('[data-testid="ad-metric-scoped"]')).toContainText('84.65%')
  await expect(page.locator('[data-testid="ad-metric-core"]')).toContainText('47.44%')
  await expect(page.locator('[data-testid="ad-metric-exactIntentFull"]')).toContainText('32.56%')
  for (const text of ['75.79%', '144 / 190', '100% (453/453)', '99.58% (238/239)', '3 / 3 (100%)']) {
    await expect(evalSection).toContainText(text)
  }
  // 弱维
  for (const [name, rate] of [
    ['permissions', '40%'],
    ['tableBtns', '48%'],
    ['operationColumn', '60%'],
    ['membership', '64.65%'],
    ['dataOptions', '52.94%'],
  ]) {
    const item = evalSection.locator('.ad-weak-item').filter({ hasText: name })
    await expect(item).toHaveCount(1)
    await expect(item).toContainText(rate)
  }
  // 不能把读数说成可用率/准确率保证
  const caveat = page.locator('[data-testid="ad-eval-caveat"]')
  await expect(caveat).toContainText('不要')
  await expect(caveat).toContainText('AI 可用率 / 准确率保证')
  await expect(caveat).toContainText('不是首轮一次答对')
  await expect(caveat).toContainText('单模型')
  await expect(caveat).toContainText('固定语料')

  // 能 / 不能
  const canCannot = page.locator('[data-testid="ad-can-cannot"]')
  await expect(canCannot.locator('.ad-card--can')).toBeVisible()
  await expect(canCannot.locator('.ad-card--cannot')).toBeVisible()
  await expect(canCannot).toContainText('任意自然语言')
  await expect(canCannot).toContainText('业务正确性')
  await expect(canCannot).toContainText('无人工 review')
  await expect(canCannot).toContainText('跨模型泛化')

  // 入口
  const entrances = page.locator('[data-testid="ad-entrances"]')
  for (const to of ['/ai-crud', '/ai-gallery', '/ai-gallery/workflows', '/demos/crud', '/demos/composition', '/guide/mcp-server', '/guide/cli', '/guide/benchmark', '/guide/recipes']) {
    await expect(entrances.locator(`a[href="#${to}"]`)).not.toHaveCount(0)
  }
  await expect(entrances).toContainText('本地规则引擎')
  await expect(entrances).toContainText('不自带模型')

  // 护城河：5 条 + 风险 + 削弱因素 + 不夸大
  const moat = page.locator('[data-testid="ad-moat"]')
  await expect(moat.locator('.ad-moat')).toHaveCount(5)
  await expect(moat.locator('.ad-moat').first()).toContainText('证据')
  await expect(moat.locator('.ad-moat').first()).toContainText('风险')
  await expect(moat).toContainText('什么会削弱护城河')
  await expect(moat).toContainText('我们不说')
  await expect(moat).toContainText('「唯一」')
  await expect(moat).toContainText('替代后台模板')

  // 发布态：真实版本、工具数、已发布项、提示（版本/工具面从 facts.json 读取，不写死）
  const release = page.locator('[data-testid="ad-release"]')
  await expect(release).toContainText('@es-plus/mcp-server')
  await expect(release).toContainText(FACTS.release.versions['@es-plus/mcp-server'])
  await expect(release).toContainText(FACTS.release.versions['@es-plus/vue3'])
  await expect(release).toContainText(FACTS.release.versions['@es-plus/core'])
  await expect(release).toContainText(FACTS.release.versions['@es-plus/vue2'])
  await expect(release).toContainText(`full ${FACTS.tools.full} 个 / front-door ${FACTS.tools.frontDoor} 个`)
  await expect(release).toContainText('已发布')
  await expect(release).toContainText('自由组合')
  await expect(release).toContainText('patch@1')
  await expect(page.locator('[data-testid="ad-release-notice"]')).toContainText('master')
  // 不把内部编号（P0/P1）泄到公开页
  await expect(release).not.toContainText('P0 ')
  await expect(release).not.toContainText('P1 ')

  // 全页链接存在性
  await assertLinksExist(page, '[data-testid="guide-ai-delivery-page"]', 'guide-ai-delivery')

  expect(errors).toEqual([])
})

// ── 5. 链接目标真的能打开（代表性路由，覆盖文档 / 组件 / 演示）──
test('四条页面的代表性链接目标可以打开（不是 404）', async ({ page }) => {
  const errors = trackErrors(page)
  const targets = [
    ['/#/two-routes', /两条主路/],
    ['/#/capabilities', /能力地图/],
    ['/#/guide/composition', /自由组合/],
    ['/#/guide/ai-delivery', /AI 可验证交付/],
    ['/#/guide/benchmark', /基准|评测|Benchmark/i],
    ['/#/guide/crud-page', /EsCrudPage|整页/i],
    ['/#/guide/recipes', /配方|Recipes/i],
    ['/#/fragment-dashboard', /片段/],
    ['/#/ai-gallery/composition', /意图表|三端/],
    ['/#/flagship-approval', /合同审批|旗舰/],
  ] as const
  for (const [hash, titleRe] of targets) {
    await gotoApp(page, hash)
    await expect(page).not.toHaveURL(/#\/not-found/)
    await expect(page.locator('h1').first()).toBeVisible()
    await expect(page.locator('h1').first()).toContainText(titleRe)
  }
  expect(errors).toEqual([])
})

// ── 6. 390×844：无横向溢出（布局可堆叠，表格与代码块内部横滑）──────
test('四条页面在 390×844 下无横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [hash, root] of [
    ['/#/two-routes', '[data-testid="two-routes-page"]'],
    ['/#/capabilities', '[data-testid="capabilities-page"]'],
    ['/#/guide/composition', '[data-testid="guide-composition-page"]'],
    ['/#/guide/ai-delivery', '[data-testid="guide-ai-delivery-page"]'],
  ] as const) {
    await gotoApp(page, hash)
    await page.locator(root).waitFor({ state: 'visible' })
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow, `${hash} 在 390 宽下横向溢出 ${overflow}px`).toBeLessThanOrEqual(1)
  }
})
