import { test, expect, type Page } from '@playwright/test'

/**
 * 自由组合工作台 e2e（ai-gallery-docs project）：
 *   /demos/composition        —— 真实生成的 composition@4 页面 + 手写 useComposition 等价页 + 意图/生成物/改与接管/边界
 *   /advanced/use-composition —— 手写组合页独立入口（同一组件，专注 useComposition + debug 三视图）
 *
 * 断言全部落在「真实浏览器里发生了才成立」的行为上：
 *   生成页挂载、tabs、查询 → 表格刷新、重置、编辑 → 弹窗 → 保存 → 刷新、guard 拦截非待处理行、
 *   图表 emit → 页面事件、行按钮「刷新图表」→ chart.refresh()、slot 页头、debug 三视图、
 *   手写页运行时 internal dispatches（含 blocked: guard）、代码 tabs / 复制 / 下载、真实生成物与改一次结果。
 *
 * 数据与期望值来自真实构建产物（mock 订单种子见 es-plus-docs/src/components/composition/mock-ops.ts）。
 */
test.setTimeout(180_000)

const LAB = '[data-testid="comp-demo-page"]'
const GEN = '[data-testid="comp-generated-page"]'
const HAND = '[data-testid="comp-handwritten-page"]'

async function openDemo(page: Page) {
  await page.goto('/#/demos/composition', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(LAB)).toBeVisible({ timeout: 90_000 })
  await expect(page.locator('[data-testid="comp-run"]')).toBeVisible()
}

async function openLab(page: Page) {
  await openDemo(page)
  const gen = page.locator(GEN)
  await expect(gen).toBeVisible()
  await expect(gen.locator('.el-table__row').first()).toBeVisible({ timeout: 30_000 })
  await expect(gen.locator('.el-table__row')).toHaveCount(6)
}

const rowOf = (scope: string, orderNo: string) => `${scope} .el-table__row:has-text("${orderNo}")`

async function queryInGenerated(page: Page, keyword: string) {
  const gen = page.locator(GEN)
  const input = gen.locator('.el-form-item').filter({ hasText: '关键词' }).locator('input').first()
  await input.fill(keyword)
  await gen.getByRole('button', { name: '查询', exact: true }).click()
}

async function fillCustomerAndSave(page: Page, value: string) {
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible({ timeout: 10_000 })
  // 弹窗表单字段顺序：orderNo / customer / amount / status / owner（第 2 个 input 是客户）
  await dialog.locator('input').nth(1).fill(value)
  await dialog.getByRole('button', { name: '确定', exact: true }).click()
  await expect(dialog).toBeHidden({ timeout: 10_000 })
}

test('① 两个路由加载：工作台（真实生成页挂载、6 行、slot 页头、锚点）与独立手写入口', async ({ page }) => {
  await openLab(page)

  // Hero + 真实生成页标识
  await expect(page.locator('.dc-hero h1')).toContainText('运营工作台 · OrderOps')
  await expect(page.locator('.dc-hero')).toContainText('真实生成 Page.vue')
  await expect(page.locator(GEN)).toBeVisible()
  await expect(page.locator(GEN).locator('[data-layout="tabs"]')).toHaveCount(1)
  await expect(page.locator(GEN).locator('[data-region="orders"]')).toBeVisible()

  // slot 页头：由宿主通过 #header 注入，位于生成页 orders region 内
  const slotHeader = page.locator(`${GEN} [data-region="orders"] [data-testid="comp-slot-header"]`)
  await expect(slotHeader).toBeVisible()
  await expect(slotHeader).toContainText('运营工作台 · OrderOps')
  await expect(slotHeader).toContainText('slot · header')

  // 锚点齐全（CTA 可落到运行区 / 生成物 / 手写等价）
  for (const id of ['run', 'intent', 'artifacts', 'handwritten', 'change', 'boundaries', 'next']) {
    await expect(page.locator(`#${id}`)).toHaveCount(1)
  }
  await expect(page.locator('.dc-cta a', { hasText: '运行工作台' })).toHaveAttribute('href', /#\/demos\/composition#run$/)

  // 手写入口独立页：只有手写页（没有生成页），真实挂载 + 调试面板
  await page.goto('/#/advanced/use-composition', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid="use-composition-page"]')).toBeVisible({ timeout: 60_000 })
  const hand = page.locator(HAND)
  await expect(hand).toBeVisible()
  await expect(hand.locator('.el-table__row').first()).toBeVisible({ timeout: 30_000 })
  await expect(hand.locator('.el-table__row')).toHaveCount(6)
  await expect(page.locator(GEN)).toHaveCount(0)
  await expect(page.locator('[data-testid="comp-debug"]')).toBeVisible()
  await expect(page.locator('[data-testid="comp-slot-header"]')).toBeVisible()
  // 独立页链接回完整工作台 / 指南
  await expect(page.locator('a[href="#/demos/composition"]').first()).toBeVisible()
  await expect(page.locator('a[href="#/guide/composition"]').first()).toBeVisible()
})

test('② 生成页：tabs 切换、查询 → 表格刷新、重置、slot 随 orders region 可见', async ({ page }) => {
  await openLab(page)
  const gen = page.locator(GEN)

  // tabs：默认 orders；切 insight 显示图表；切回 orders 表格可见
  // 注：生成器模板的 tab 只有 role="tab" + is-active 类，没写 aria-selected（手写页补了）；这里只断言真实存在的类。
  await expect(gen.getByRole('tab', { name: 'orders', exact: true })).toHaveClass(/is-active/)
  await gen.getByRole('tab', { name: 'insight', exact: true }).click()
  await expect(gen.locator('[data-region="insight"]')).toBeVisible()
  await expect(page.locator('[data-testid="host-chart"]')).toBeVisible()
  await expect(gen.locator('[data-region="orders"]')).toBeHidden()
  await gen.getByRole('tab', { name: 'orders', exact: true }).click()
  await expect(gen.locator('[data-region="orders"]')).toBeVisible()
  await expect(gen.locator('[data-testid="comp-slot-header"]')).toBeVisible()

  // 查询「云启」→ 2 行（1001 / 1004）
  await queryInGenerated(page, '云启')
  await expect(gen.locator('.el-table__row')).toHaveCount(2)
  await expect(gen.locator('.el-table__row').filter({ hasText: 'SO-2026-1001' })).toBeVisible()
  await expect(gen.locator('.el-table__row').filter({ hasText: 'SO-2026-1004' })).toBeVisible()
  await expect(gen.locator('.el-table__row').filter({ hasText: 'SO-2026-1002' })).toHaveCount(0)

  // 重置 → 回 6 行
  await gen.getByRole('button', { name: '重置', exact: true }).click()
  await expect(gen.locator('.el-table__row')).toHaveCount(6)

  // 查询请求确实经宿主 mock 后端（宿主观测面板可见 keyword=云启）
  await page.locator('[data-testid="comp-debug-tab-dispatches"]').click()
  const observed = page.locator('[data-testid="comp-debug-dispatches"]')
  await expect(observed).toContainText('keyword=')
})

test('③ 生成页：guard 拦截非待处理行；编辑 → 弹窗 → 保存 → 刷新；图表 emit → 页面事件；刷新图表 → chart.refresh', async ({ page }) => {
  await openLab(page)
  const gen = page.locator(GEN)
  const dialog = page.getByRole('dialog')

  // 先看宿主观测（生成页未内置 debug）
  await page.locator('[data-testid="comp-debug-tab-dispatches"]').click()
  const observed = page.locator('[data-testid="comp-debug-dispatches"]')
  await expect(observed).toContainText('GET /api/demo/ops-orders?pageIndex=1&pageSize=10')

  // 非待处理行（1002 processing）：编辑被 guard 拦截 —— 不弹窗、无 PUT
  await page.locator(rowOf(GEN, 'SO-2026-1002')).getByRole('button', { name: '编辑', exact: true }).click()
  await page.waitForTimeout(500)
  await expect(dialog).toHaveCount(0)
  await expect(observed).not.toContainText('PUT /api/demo/ops-orders/1')
  await expect(observed).not.toContainText('PUT ')

  // 待处理行（1001 pending）：编辑 → 弹窗（带当前行）→ 改客户 → 保存 → 表格刷新显示新值
  await page.locator(rowOf(GEN, 'SO-2026-1001')).getByRole('button', { name: '编辑', exact: true }).click()
  await expect(dialog).toBeVisible({ timeout: 10_000 })
  await expect(dialog).toContainText('编辑订单')
  await expect(dialog.locator('input').nth(0)).toHaveValue('SO-2026-1001')
  await expect(dialog.locator('input').nth(1)).toHaveValue('杭州云启科技')
  await fillCustomerAndSave(page, '杭州云启科技（e2e 已改）')
  await expect(page.locator(rowOf(GEN, 'SO-2026-1001'))).toContainText('杭州云启科技（e2e 已改）')

  // 宿主观测：PUT 成功 + 弹窗成功后表格 refresh 的 GET
  await expect(observed).toContainText('PUT /api/demo/ops-orders/1')
  await expect(observed).toContainText('杭州云启科技（e2e 已改）')

  // 图表：切 insight 点柱子 → 页面事件 chart-point-click（payload 带 status/amount）
  await gen.getByRole('tab', { name: 'insight', exact: true }).click()
  const chart = page.locator('[data-testid="host-chart"]')
  await expect(chart).toBeVisible()
  const initialRefresh = await chart.locator('[data-testid="host-chart-refresh-count"]').innerText()
  expect(initialRefresh).toContain('已刷新 1 次')
  await chart.locator('[data-testid="host-chart-bar-pending"]').click()
  await expect(page.locator('[data-testid="comp-last-event"]')).toContainText('chart-point-click')
  await expect(page.locator('[data-testid="comp-last-event"]')).toContainText('"status":"pending"')
  await expect(observed).toContainText('event')
  await expect(observed).toContainText('chart-point-click')

  // 行按钮「刷新图表」→ wire → chart.refresh()（manifest.exposes）→ 刷新次数 +1
  await gen.getByRole('tab', { name: 'orders', exact: true }).click()
  await page.locator(rowOf(GEN, 'SO-2026-1001')).getByRole('button', { name: '刷新图表', exact: true }).click()
  await expect(chart.locator('[data-testid="host-chart-refresh-count"]')).toContainText('已刷新 2 次', { timeout: 10_000 })
})

test('④ 手写 useComposition：真实运行 + debug 三视图；guard blocked；编辑保存；图表 emit → 页面事件', async ({ page }) => {
  await openDemo(page)
  await page.locator('[data-testid="comp-mode-handwritten"]').click()
  const hand = page.locator(HAND)
  await expect(hand).toBeVisible({ timeout: 30_000 })
  await expect(hand.locator('.el-table__row').first()).toBeVisible({ timeout: 30_000 })
  await expect(hand.locator('.el-table__row')).toHaveCount(6)
  await expect(page.locator(GEN)).toHaveCount(0)
  await expect(hand.locator('[data-testid="comp-slot-header"]')).toBeVisible()

  // ① resolution：来自真实运行时 debug 快照
  await page.locator('[data-testid="comp-debug-tab-resolution"]').click()
  const resolution = page.locator('[data-testid="comp-debug-resolution"]')
  await expect(resolution).toContainText('data-wiring')
  await expect(resolution).toContainText('orders')
  await expect(resolution).toContainText('chart-point-click')
  await expect(resolution).toContainText('dialog-component')
  // ② wiring：7 条最终 wires（3 显式 + 4 派生）
  await page.locator('[data-testid="comp-debug-tab-wiring"]').click()
  const wiring = page.locator('[data-testid="comp-debug-wiring"]')
  await expect(wiring.locator('tbody tr')).toHaveCount(7)
  await expect(wiring).toContainText('chart-point-click')
  await expect(wiring).toContainText('orders:row-action#edit')

  // ③ dispatches：先做一次查询（派生 query → orders.reload），再点非待处理行编辑 → blocked: guard
  await page.locator('[data-testid="comp-debug-tab-dispatches"]').click()
  const dispatches = page.locator('[data-testid="comp-debug-dispatches"]')
  await expect(dispatches).toContainText('还没有派发记录')
  const kw = hand.locator('.el-form-item').filter({ hasText: '关键词' }).locator('input').first()
  await kw.fill('云启')
  await hand.getByRole('button', { name: '查询', exact: true }).click()
  await expect(hand.locator('.el-table__row')).toHaveCount(2)
  await expect(dispatches).toContainText('filters:query')
  await expect(dispatches).toContainText('orders:reload')
  await hand.getByRole('button', { name: '重置', exact: true }).click()
  await expect(hand.locator('.el-table__row')).toHaveCount(6)

  // guard 拦截：非待处理行 → blocked（目标未被调用），无弹窗
  await page.locator(rowOf(HAND, 'SO-2026-1002')).getByRole('button', { name: '编辑', exact: true }).click()
  await expect(page.locator('[data-testid="comp-debug-blocked"]')).toHaveCount(1, { timeout: 10_000 })
  await expect(page.locator('[data-testid="comp-debug-blocked"]')).toContainText('blocked: guard')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // 待处理行 → 正常打开弹窗；保存后 debug 记录 dialog-success → orders:refresh；表格刷新
  await page.locator(rowOf(HAND, 'SO-2026-1001')).getByRole('button', { name: '编辑', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible({ timeout: 10_000 })
  await fillCustomerAndSave(page, '杭州云启科技（手写改）')
  await expect(page.locator(rowOf(HAND, 'SO-2026-1001'))).toContainText('杭州云启科技（手写改）')
  await expect(dispatches).toContainText('dialog-success', { timeout: 10_000 })
  await expect(dispatches).toContainText('edit:onSuccess')
  await expect(dispatches).toContainText('orders:refresh')

  // 图表：组件 emit → 页面事件（手写页真实 componentHandlers 绑定）
  await hand.locator('[data-testid="hand-tab-insight"]').click()
  const chart = page.locator('[data-testid="host-chart"]')
  await expect(chart).toBeVisible()
  await chart.locator('[data-testid="host-chart-bar-done"]').click()
  await expect(page.locator('[data-testid="comp-last-event"]')).toContainText('chart-point-click')
  await expect(page.locator('[data-testid="comp-last-event"]')).toContainText('"status":"done"')
  await expect(dispatches).toContainText('component-emit', { timeout: 10_000 })
  await expect(dispatches).toContainText('chart:point-click')
  await expect(dispatches).toContainText('page:emit:chart-point-click')

  // 行按钮「刷新图表」→ chart.refresh()（component expose wire）
  await hand.locator('[data-testid="hand-tab-orders"]').click()
  await page.locator(rowOf(HAND, 'SO-2026-1001')).getByRole('button', { name: '刷新图表', exact: true }).click()
  await expect(chart.locator('[data-testid="host-chart-refresh-count"]')).toContainText('已刷新 2 次', { timeout: 10_000 })
})

test('⑤ 意图 / 生成物 / 手写代码 tabs：真实内容、复制、下载；改与接管、边界与关键链接', async ({ page }) => {
  await openLab(page)
  const gen = page.locator(GEN)

  // ── 意图表 ──
  await expect(page.locator('[data-testid="comp-node-table"] tbody tr')).toHaveCount(5)
  await expect(page.locator('[data-testid="comp-wire-table"] tbody tr')).toHaveCount(7)
  await expect(page.locator('[data-testid="comp-intent-code"]')).toContainText('"OrderOps"')
  await expect(page.locator('[data-testid="comp-intent-code"]')).toContainText('"layout"')
  await expect(page.locator('[data-testid="comp-intent-code"]')).toContainText('"guard"')

  // ── 生成物 tabs：都是真实内容 ──
  await expect(page.locator('[data-testid="comp-page-code"]')).toContainText('useComposition')
  await expect(page.locator('[data-testid="comp-page-code"]')).toContainText('es-composed-page')
  // 复制（按钮文案从「复制」变「已复制」）与下载（真实 download 事件）
  await page.locator('[data-testid="comp-page-copy"]').click()
  await expect(page.locator('[data-testid="comp-page-copy"]')).toHaveText('已复制', { timeout: 5000 })
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 10_000 }),
    page.locator('[data-testid="comp-page-download"]').click(),
  ])
  expect(download.suggestedFilename()).toBe('Page.vue')

  await page.locator('[data-testid="comp-artifact-tab-fragments"]').click()
  await expect(page.locator('[data-testid="comp-frag-code"]')).toContainText('defineExpose({ model, validate, resetFields })')
  await page.locator('[data-testid="comp-frag-tab-orders"]').click()
  await expect(page.locator('[data-testid="comp-frag-code"]')).toContainText('defineExpose({ refresh, reload })')
  await page.locator('[data-testid="comp-frag-tab-edit"]').click()
  await expect(page.locator('[data-testid="comp-frag-code"]')).toContainText('handleConfirm')

  await page.locator('[data-testid="comp-artifact-tab-plan"]').click()
  await expect(page.locator('[data-testid="comp-plan-code"]')).toContainText('"nodes"')
  await expect(page.locator('[data-testid="comp-plan-code"]')).toContainText('"layout"')

  await page.locator('[data-testid="comp-artifact-tab-envelope"]').click()
  await expect(page.locator('[data-testid="comp-envelope-code"]')).toContainText('es-plus.composition@4')
  await expect(page.locator('[data-testid="comp-envelope-code"]')).toContainText('es-plus.artifact@3')

  await page.locator('[data-testid="comp-artifact-tab-host"]').click()
  await expect(page.locator('[data-testid="comp-host-code"]')).toContainText('esplus.host@1')
  await expect(page.locator('[data-testid="comp-host-code"]')).toContainText('verify_artifact')

  await page.locator('[data-testid="comp-artifact-tab-verify"]').click()
  await expect(page.locator('[data-testid="comp-verify-passed"]')).toContainText('passed: true')
  await expect(page.locator('[data-testid="comp-verify-code"]')).toContainText('esplus.verify@1')

  await page.locator('[data-testid="comp-artifact-tab-handoff"]').click()
  await expect(page.locator('[data-testid="comp-claim-result"]')).toContainText('no-handoff-meta')
  await expect(page.locator('[data-testid="comp-eject-result"]')).toContainText('no-handoff-meta')

  await page.locator('[data-testid="comp-artifact-tab-warnings"]').click()
  await expect(page.locator('[data-testid="comp-warnings"]')).toContainText('buttons:\'query\'')
  await expect(page.locator('[data-testid="comp-warnings"]')).toContainText('submit')

  // ── 手写等价源码 tabs（真实文件 ?raw）──
  await expect(page.locator('[data-testid="comp-hand-page-code"]')).toContainText('useComposition')
  await expect(page.locator('[data-testid="comp-hand-page-code"]')).toContainText('debug: true')
  await expect(page.locator('[data-testid="comp-hand-template"]')).toContainText('ref="filtersRef"')
  await expect(page.locator('[data-testid="comp-hand-template"]')).toContainText('@row-action="onRowAction"')
  await expect(page.locator('[data-testid="comp-hand-template"]')).toContainText('@point-click="onChartPointClick"')
  await page.locator('[data-testid="comp-hand-tab-chart"]').click()
  await expect(page.locator('[data-testid="comp-hand-chart-code"]')).toContainText('defineExpose({ refresh: load })')
  await page.locator('[data-testid="comp-hand-tab-mock"]').click()
  await expect(page.locator('[data-testid="comp-hand-mock-code"]')).toContainText('createOpsBackend')

  // ── 改与接管：真实 read_page → 改 guard → 重生成结果 ──
  const change = page.locator('[data-testid="comp-change"]')
  await expect(change).toContainText('pending')
  await expect(change).toContainText('processing')
  await expect(page.locator('[data-testid="comp-change-flow"]')).toContainText('read_page')
  await expect(page.locator('[data-testid="comp-change-flow"]')).toContainText('passed: true')
  await expect(page.locator('[data-testid="comp-change-flow"]')).toContainText('no-handoff-meta')
  const diff = page.locator('[data-testid="comp-change-diff-code"]')
  await expect(diff).toContainText('+')
  await expect(diff).toContainText('processing')

  // ── 边界 / 三端 / Vue2 实测 ──
  const boundaries = page.locator('[data-testid="comp-boundaries"]')
  await expect(boundaries).toContainText('不是画布')
  await expect(boundaries).toContainText('不生成页面壳')
  await expect(boundaries).toContainText('生成页无内置 debug')
  const compat = page.locator('[data-testid="comp-compat"]')
  await expect(compat).toContainText('es-eui')
  await expect(compat).toContainText('Vue 2.6')
  await expect(compat).toContainText('not-runnable-as-is')
  await expect(compat).toContainText('antdv')
  await expect(compat).toContainText('vue2')
  await expect(page.locator('[data-testid="comp-mount-snippet"]')).toContainText('OrderOpsPage')

  // ── 关键链接（存在且指向正确路由）──
  for (const href of [
    '#/guide/composition',
    '#/advanced/use-composition',
    '#/fragment-dashboard',
    '#/ai-gallery/composition',
    '#/guide/recipes',
    '#/guide/ai-delivery',
    '#/demos/crud',
  ]) {
    await expect(page.locator(`a[href="${href}"]`).first()).toBeVisible()
  }

  // 生成页仍然真实可用（标签页操作不破坏运行区）
  await expect(gen.locator('.el-table__row')).toHaveCount(6)
})

// audit-main M-01 回归：/demos/composition（生成页 + 手写页都装了 mock httpRequest）→ 手写组合页 →
// 片段拼装看板。此前卸载顺序把全局 httpRequest 恢复成已卸载的 OrderOps mock，导致看板 0 行 + pageerror。
// 修法：mock-ops 的请求栈（installMockRequest）按栈顶恢复；这里用真实三步导航锁住。
test('离开组合页后 mock httpRequest 不泄漏：手写页 → 片段拼装看板仍是 37 条/8 行且无 pageerror', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))

  await page.goto('/#/demos/composition', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(LAB)).toBeVisible({ timeout: 90_000 })

  // 经侧栏进入手写组合页，再经侧栏进入片段拼装看板（复现审查路径）
  await page.locator('aside a, .app-sidebar a, .sidebar a').filter({ hasText: 'useComposition 手写组合页' }).first().click()
  await expect(page).toHaveURL(/#\/advanced\/use-composition/)
  await expect(page.locator('h1')).toContainText('不用生成器')

  // 回到组合页再进片段看板：覆盖「生成页与手写页同时挂载后卸载」的泄漏路径
  await page.goto('/#/demos/composition', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(LAB)).toBeVisible({ timeout: 90_000 })
  await page.locator('aside a, .app-sidebar a, .sidebar a').filter({ hasText: '片段拼装看板' }).first().click()
  await expect(page).toHaveURL(/#\/fragment-dashboard/)
  await expect(page.locator('[data-testid="fd-count"]')).toContainText('37 条命中', { timeout: 30_000 })
  await expect(page.locator('.el-table__row').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.el-table__row')).toHaveCount(8)
  expect(errors, '不应再有 OrderOps mock 泄漏导致的 pageerror').toEqual([])
})
