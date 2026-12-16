import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, type Page } from '@playwright/test'

/**
 * P2-3b 组合 e2e（≥10 条）：组合画廊 `/ai-gallery/composition` 的真实浏览器断言。
 *
 * 数据来自单源 `es-plus-docs/src/cases/generated/composition-gallery.js`（18 例 = 6 base × 3 端），
 * 断言不写死行数/文案：期望值从生成模型里读，页面改版或数据漂移会先在这里红。
 *
 * 覆盖：默认控制项、形状切换、案例切换、渲染端切换、组合事实（checks/verdict）、成员关系矩阵、
 * 生成 pageSchema、展开/收起源码、下载产物、片段形状（fragments + 宿主装配块）、18 例全量 verdict。
 */
const ROOT = join(__dirname, '../../..')
const raw = readFileSync(join(ROOT, 'es-plus-docs/src/cases/generated/composition-gallery.js'), 'utf8')
const MODEL = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) as {
  shapes: string[]
  targets: string[]
  bases: Array<{ baseId: string; shape: string; name: string; apiUrl: string; kind: string; note?: string }>
  cases: Array<{
    id: string
    baseId: string
    shape: string
    target: string
    name: string
    apiUrl: string
    surfaces: Record<string, unknown[]>
    facts: { membership?: Record<string, string[]> }
    checks: Array<{ key: string; pass: boolean; want: unknown; got: unknown }>
    factsMatchExpect: boolean
    product: { kind: string; pageSchema?: unknown; fragments?: Array<{ name: string; code: string }>; hostEntry?: { code: string } }
  }>
}
const basesOf = (shape: string) => MODEL.bases.filter((b) => b.shape === shape)
const defaultBase = basesOf('full')[0]
const caseOf = (baseId: string, target: string) => MODEL.cases.find((c) => c.baseId === baseId && c.target === target)!

test.setTimeout(180_000)
const gotoApp = async (page: Page) => {
  await page.goto('/#/ai-gallery/composition', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid="composition-page"]')).toBeVisible({ timeout: 90_000 })
}
const selectors = (page: Page) => ({
  shape: page.locator('[data-testid="composition-shape"]'),
  base: page.locator('[data-testid="composition-base"]'),
  target: page.locator('[data-testid="composition-target"]'),
  verdict: page.locator('[data-testid="composition-verdict"]'),
  checks: page.locator('[data-testid^="composition-check-"]'),
})

test('① 页面渲染：hero/标题/默认控制项（full / 第一个 base / vue3）', async ({ page }) => {
  await gotoApp(page)
  await expect(page.locator('.cg-hero h1')).toContainText('同一份意图表，三端一份配置')
  const s = selectors(page)
  await expect(s.shape).toHaveValue('full')
  await expect(s.target).toHaveValue('vue3')
  await expect(s.base).toHaveValue(defaultBase.baseId)
  await expect(s.verdict).toHaveText('全部命中')
})

test('② 形状下拉 = 模型 shapes；切换后 base 只含该形状（并重置到第一个 base）', async ({ page }) => {
  await gotoApp(page)
  const s = selectors(page)
  await expect(s.shape.locator('option')).toHaveCount(MODEL.shapes.length)
  for (const shape of MODEL.shapes) {
    await s.shape.selectOption(shape)
    const bases = basesOf(shape)
    await expect(s.base.locator('option')).toHaveCount(bases.length)
    await expect(s.base).toHaveValue(bases[0].baseId)
    await expect(s.verdict).toHaveText('全部命中')
  }
})

test('③ 案例切换：名称 / apiUrl 来自所选 base 的 case', async ({ page }) => {
  await gotoApp(page)
  const s = selectors(page)
  const fullBases = basesOf('full')
  for (const b of fullBases) {
    await s.base.selectOption(b.baseId)
    const c = caseOf(b.baseId, 'vue3')
    await expect(page.locator('.cg-panel').first()).toContainText(c.name)
    await expect(page.locator('.cg-panel').first()).toContainText(c.apiUrl)
    await expect(s.verdict).toHaveText('全部命中')
  }
})

test('④ 渲染端切换：三端对照 3 行、第三列与数据一致、note 来自 base；checks 全 ✓', async ({ page }) => {
  await gotoApp(page)
  const s = selectors(page)
  await expect(s.target.locator('option')).toHaveCount(MODEL.targets.length)
  for (const target of MODEL.targets) {
    await s.target.selectOption(target)
    const c = caseOf(defaultBase.baseId, target)
    const panel = page.locator('.cg-panel').filter({ hasText: '三端对照' })
    await expect(panel.locator('tbody tr')).toHaveCount(MODEL.targets.length)
    // 第三列 = 组合产物：三端一致（忽略端包名后逐字节相同）或「有差异」（按数据声明）
    const expectTwin = defaultBase.generatedEqualIgnoringTargetImports ? '三端一致' : '有差异'
    const col = panel.locator('tbody tr td:nth-child(3)')
    await expect(col).toHaveCount(MODEL.targets.length)
    for (const cell of await col.all()) await expect(cell).toHaveText(expectTwin)
    await expect(page.locator('[data-testid="composition-target-note"]')).toContainText(defaultBase.note ?? '')
    await expect(s.verdict).toHaveText('全部命中')
    await expect(s.checks).toHaveCount(c.checks.length)
    for (const row of await s.checks.all()) await expect(row.locator('td').last()).toHaveText('✓')
  }
})

test('⑤ 组合事实：checks 行与模型一致（key/数/全 pass）', async ({ page }) => {
  await gotoApp(page)
  const s = selectors(page)
  const c = caseOf(defaultBase.baseId, 'vue3')
  expect(c.factsMatchExpect).toBe(true)
  await expect(s.checks).toHaveCount(c.checks.length)
  for (const chk of c.checks) {
    const row = page.locator(`[data-testid="composition-check-${chk.key}"]`)
    await expect(row).toHaveCount(1)
    await expect(row.locator('td').last()).toHaveText(chk.pass ? '✓' : '✗')
  }
  await expect(s.verdict).toHaveText('全部命中')
})

test('⑥ 成员关系矩阵：行数/字段/三面勾选与模型一致', async ({ page }) => {
  await gotoApp(page)
  const c = caseOf(defaultBase.baseId, 'vue3')
  const membership = c.facts.membership ?? {}
  const panel = page.locator('.cg-panel').filter({ hasText: '成员关系：同一个字段在几个面出现' })
  // 该面板里有两张表：组合事实 checks + 成员关系；成员关系是最后一张
  const rows = panel.locator('table').last().locator('tbody tr')
  await expect(rows).toHaveCount(Object.keys(membership).length)
  for (const [prop, faces] of Object.entries(membership)) {
    const row = rows.filter({ hasText: prop }).first()
    const cells = row.locator('td')
    await expect(cells.nth(1)).toHaveText(faces.includes('query') ? '✓' : '·')
    await expect(cells.nth(2)).toHaveText(faces.includes('table') ? '✓' : '·')
    await expect(cells.nth(3)).toHaveText(faces.includes('form') ? '✓' : '·')
  }
  // 意图表字段点：每个面各渲染一条（data-testid 按 prop；同一字段在几个面就出现几次）
  const totalFields = ['query', 'table', 'form', 'dialog'].reduce(
    (n, face) => n + (c.surfaces[face]?.length ?? 0),
    0,
  )
  await expect(page.locator('[data-testid^="composition-field-"]')).toHaveCount(totalFields)
})

test('⑦ 生成产物：page 形状展示 pageSchema 且 JSON 等于模型', async ({ page }) => {
  await gotoApp(page)
  const s = selectors(page)
  for (const b of basesOf('full')) {
    await s.base.selectOption(b.baseId)
    const c = caseOf(b.baseId, 'vue3')
    const pre = page.locator('[data-testid="composition-page-schema"]')
    await expect(pre).toBeVisible()
    const text = await pre.innerText()
    expect(JSON.parse(text)).toEqual(c.product.pageSchema)
  }
})

test('⑧ 展开/收起源码（page）：点击后出现生成源码，再点收起', async ({ page }) => {
  await gotoApp(page)
  const c = caseOf(defaultBase.baseId, 'vue3')
  const toggle = page.getByRole('button', { name: '展开源码' })
  await expect(page.getByRole('heading', { name: '生成源码' })).toHaveCount(0)
  await toggle.click()
  await expect(page.getByRole('heading', { name: '生成源码' })).toBeVisible()
  // 生成的源码里带 __esPlusSource 出处与页面名
  await expect(page.locator('.cg-panel').filter({ hasText: '生成产物' })).toContainText(c.name)
  await page.getByRole('button', { name: '收起源码' }).click()
  await expect(page.getByRole('heading', { name: '生成源码' })).toHaveCount(0)
})

test('⑨ 下载产物（page）：文件名 <id>.pageSchema.json，内容与模型一致', async ({ page }) => {
  await gotoApp(page)
  const c = caseOf(defaultBase.baseId, 'vue3')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '下载产物' }).click(),
  ])
  expect(download.suggestedFilename()).toBe(`${c.id}.pageSchema.json`)
  const stream = await download.createReadStream()
  let body = ''
  for await (const chunk of stream) body += String(chunk)
  expect(JSON.parse(body)).toEqual(c.product.pageSchema)
})

test('⑩ 片段形状（form+dialog）：fragments 列表 + 展开源码显示宿主装配块 + 下载 .fragments.txt', async ({ page }) => {
  await gotoApp(page)
  const s = selectors(page)
  await s.shape.selectOption('form+dialog')
  const b = basesOf('form+dialog')[0]
  const c = caseOf(b.baseId, 'vue3')
  await expect(page.locator('[data-testid="composition-page-schema"]')).toHaveCount(0)
  const productPanel = page.locator('.cg-panel').filter({ hasText: '生成产物' })
  for (const frag of c.product.fragments ?? []) await expect(productPanel).toContainText(frag.name)
  await page.getByRole('button', { name: '展开源码' }).click()
  if (c.product.hostEntry) await expect(productPanel.getByRole('heading', { name: '宿主装配块（前门预检，按端不同）' })).toBeVisible()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '下载产物' }).click(),
  ])
  expect(download.suggestedFilename()).toBe(`${c.id}.fragments.txt`)
})

test('⑪ 全量 18 例（6 base × 3 端）：每例 verdict 全部命中、checks 全 ✓、字段数自洽', async ({ page }) => {
  await gotoApp(page)
  const s = selectors(page)
  let seen = 0
  for (const shape of MODEL.shapes) {
    await s.shape.selectOption(shape)
    for (const b of basesOf(shape)) {
      await s.base.selectOption(b.baseId)
      for (const target of MODEL.targets) {
        await s.target.selectOption(target)
        const c = caseOf(b.baseId, target)
        await expect(s.verdict).toHaveText('全部命中')
        await expect(s.checks).toHaveCount(c.checks.length)
        for (const row of await s.checks.all()) await expect(row.locator('td').last()).toHaveText('✓')
        seen++
      }
    }
  }
  expect(seen).toBe(MODEL.cases.length)
  expect(seen).toBe(18)
})
