import { test, expect, type Page } from '@playwright/test'

/**
 * S28：两个子站的浏览器级覆盖。
 *
 * ## 为什么需要这个文件
 *
 * 台账里 S28 是**已确认的最大测试缺口**：es-pc / es-eui 此前**没有任何 Playwright 项目**。
 * 三站的导航、页面结构、iframe 嵌入、i18n 切换只有静态守卫（grep 源码）兜着 ——
 * 而「源码写着、页面里没生效」正是本仓反复遇到的失效形态：
 *
 *   · 组件未按需注册 → 静态守卫查得到标签，运行时是未知标签；
 *   · `href` 没走占位替换 → 文案对、链接里是 `{target}`；
 *   · 懒加载写错 → 构建绿、点开空白。
 *
 * ## 打的是构建产物，不是 dev server
 *
 * 子站上线的是 `dist`。dev server 与产物是两条路径（静态外壳、prerender 只在产物里），
 * 所以 es-pc 用 `vite preview`、es-eui 用仓库内静态服务。
 *
 * ## 断言的选取原则
 *
 * 只断言「跨站点稳定、与实现细节无关」的东西：页面能渲染、导航有入口、
 * 快速开始能切中英、Playground iframe 指向正确 target。
 * 不断言具体文案（文案随内容迭代），不断言 CSS 排版。
 */

/** 两站的渲染端 key：Playground iframe 必须带对 */
const RENDERER: Record<string, string> = { 'es-pc': 'antdv', 'es-eui': 'vue2' }

test.describe('子站可达性（构建产物）', () => {
  test('首页渲染出首屏身份行与适用卡片', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    await page.goto('/#/', { waitUntil: 'domcontentloaded' })

    const identity = page.locator('.hero-identity').first()
    await expect(identity, '首屏缺少「本站渲染端 + 包名」身份行').toBeVisible({ timeout: 20_000 })

    // 不能出现另两端的包名（错装是最常见的首次失败）
    const text = await identity.innerText()
    expect(text).not.toContain('@es-plus/vue3')
    expect(text).toContain(site === 'es-pc' ? '@es-plus/adapter-antdv' : '@es-plus/vue2')

    // 两站的卡片类名不同（es-pc 用 a-card → .fit-card；es-eui 用 .fit-col），
    // 断言时同时接受 —— 我们关心的是「有没有适用/不适用两组」，不是某个类名。
    await expect(
      page.locator('.fit-col, .fit-card').first(),
      '首页缺适用/不适用卡片',
    ).toBeVisible()
  })

  test('快速开始：四个案例有真实内容，中英切换生效且刷新后保持', async ({ page }) => {
    await page.goto('/#/quickstart', { waitUntil: 'domcontentloaded' })

    const cases = page.locator('.case')
    await expect.poll(async () => cases.count(), { timeout: 20_000 }).toBeGreaterThanOrEqual(4)

    // 每个案例都要有代码块（不是空壳卡片）
    const codeBlocks = await page.locator('.case pre code').count()
    expect(codeBlocks, '案例里没有代码块').toBeGreaterThanOrEqual(3)

    // 中英切换（S20）：点 English 后标题必须变化，且刷新后仍是英文
    const zhTitle = await page.locator('.qs-hero h1').innerText()
    await page.locator('.qs-lang-btn', { hasText: 'English' }).click()
    await expect(page.locator('.qs-hero h1')).not.toHaveText(zhTitle)
    const enTitle = await page.locator('.qs-hero h1').innerText()
    expect(enTitle.length).toBeGreaterThan(5)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('.qs-hero h1')).toHaveText(enTitle)
  })

  test('Playground：iframe 指向主站且带本站 renderer', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    await page.goto('/#/playground', { waitUntil: 'domcontentloaded' })

    const frame = page.locator('iframe.embed-frame')
    await expect(frame, 'S15：子站应当嵌主站 Playground').toBeVisible({ timeout: 20_000 })

    const src = await frame.getAttribute('src')
    expect(src, 'iframe 必须指向主站 playground').toContain('main.esplus-ai.com')
    expect(src, 'iframe 必须带本站 renderer（否则主站无法提示来源端）').toContain(
      `renderer=${RENDERER[site]}`,
    )

    // 「配置三端通用」必须写在页面上 —— 否则读者会以为本站教程只适用一端
    await expect(page.locator('body')).toContainText('三端通用')
  })

  test('导航覆盖：组件总览与 Playground 有入口', async ({ page }) => {
    await page.goto('/#/', { waitUntil: 'domcontentloaded' })
    const links = await page
      .locator('a[href]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''))
    const has = (path: string) => links.some((h) => h.includes(path))
    expect(has('/#/components') || has('/components'), '导航缺组件总览入口').toBe(true)
    expect(has('/#/playground') || has('/playground'), '导航缺 Playground 入口').toBe(true)
  })

  // audit-sub P0-1 回归：es-eui 390 移动端此前被布局视口撑到 1120px（首页/28 路由溢出、菜单点不到）。
  test('移动端 390：es-eui 首页与文档页不横向溢出、可打开菜单、quickstart 如实标注', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    test.skip(site !== 'es-eui', '仅 es-eui 移动端回归')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.nav-toggle')).toBeVisible({ timeout: 20_000 })
    const home = await page.evaluate(() => ({ inner: innerWidth, doc: document.documentElement.scrollWidth }))
    expect(home.inner, 'es-eui 首页布局视口应保持 390').toBeLessThanOrEqual(395)
    expect(home.doc, 'es-eui 首页不得横向溢出').toBeLessThanOrEqual(395)
    await page.locator('.nav-toggle').click()
    await expect(page.locator('.nav.mobile-open')).toBeVisible()
    await page.locator('.nav-toggle').click()

    for (const route of ['/#/guide/i18n', '/#/guide/recipes', '/#/component/estable-columns']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await page.waitForTimeout(400)
      const w = await page.evaluate(() => ({ inner: innerWidth, doc: document.documentElement.scrollWidth }))
      expect(w.inner, route + ' 布局视口').toBeLessThanOrEqual(395)
      expect(w.doc, route + ' 不得横向溢出').toBeLessThanOrEqual(395)
    }

    await page.goto('/#/guide/installation', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(500)
    const activeGuide = await page.evaluate(() => [...document.querySelectorAll('.side-nav .nav-item.router-link-active, .side-nav .nav-item.active')].map((e) => (e as HTMLElement).innerText.trim()))
    expect(activeGuide, '左栏只应有当前项（介绍不再跟着 /guide/* 高亮）').not.toContain('介绍')
    // P1-6：侧栏有可访问名；当前页链接带 aria-current="page"（Vue Router 3 不会自动加，需显式绑定）。
    await expect(page.locator('#es-side-nav')).toHaveAttribute('aria-label', '文档目录')
    await expect(page.locator('.side-nav a[aria-current="page"]')).toHaveCount(1)
    // 发布横幅 / 渲染端说明条的关闭按钮 ≥24×24（a11y target-size）。
    for (const sel of ['.release-banner-close', '.banner-close']) {
      const box = await page.locator(sel).first().boundingBox()
      expect(box?.width ?? 0, `${sel} 宽度应 ≥24`).toBeGreaterThanOrEqual(24)
      expect(box?.height ?? 0, `${sel} 高度应 ≥24`).toBeGreaterThanOrEqual(24)
    }
    const canonical = await page.evaluate(() => document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '')
    expect(canonical, 'es-eui 无预渲染，文章页 canonical 应是 hash 地址').toContain('#/guide/installation')

    await page.goto('/#/quickstart', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.qs-vue2-note')).toBeVisible({ timeout: 20_000 })
    // ③ 生成式组合 → 本站映射页；④ 手写 useComposition → 主站（2.6 需 isRef/plain handle）
    await expect(page.locator('.case-link[href="#/demos/composition"]')).toHaveCount(1)
    const handLink = page.locator('.case-link[href*="main.esplus-ai.com"]').first()
    await expect(handLink).toHaveAttribute('href', /main\.esplus-ai\.com\/#\/advanced\/use-composition/)
  })

  // audit-sub P1 回归：es-pc 横幅安装链 404、片段「查看」无反应、/demos/composition 菜单高亮。
  test('es-pc：横幅安装链接、片段看板「查看」弹窗、组合工作台菜单高亮', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    test.skip(site !== 'es-pc', '仅 es-pc 回归')

    await page.goto('/#/ai-generated', { waitUntil: 'domcontentloaded' })
    const banner = page.locator('a.release-banner-link').first()
    await expect(banner).toBeVisible({ timeout: 20_000 })
    expect(await banner.getAttribute('href'), '横幅安装说明应指本站 /guide，不是 404 的 /guide/installation').not.toContain('/guide/installation')
    // P1-6：发布横幅关闭按钮 ≥24×24（原 16×16）。
    const closeBox = await page.locator('.release-banner-close').first().boundingBox()
    expect(closeBox?.width ?? 0, '发布横幅关闭按钮宽度应 ≥24').toBeGreaterThanOrEqual(24)
    expect(closeBox?.height ?? 0, '发布横幅关闭按钮高度应 ≥24').toBeGreaterThanOrEqual(24)
    await banner.click()
    await expect(page).toHaveURL(/#\/guide$/)

    await page.goto('/#/fragment-dashboard', { waitUntil: 'domcontentloaded' })
    await page.locator('button:has-text("查看"), .ant-btn:has-text("查看")').first().click()
    await expect(page.locator('.ant-modal-wrap, .ant-modal').first()).toBeVisible({ timeout: 10_000 })

    await page.goto('/#/demos/composition', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.ant-menu-item-selected').first()).toContainText('组合工作台', { timeout: 20_000 })
    // P1-6：当前页菜单链接带 aria-current="page"；激活项颜色走可读版品牌色（--es-brand-strong = #2563eb），
    // 不是 AntDV 默认主色（白底 4.10:1，低于 AA 4.5）。
    const selectedLink = page.locator('.ant-menu-item-selected a.menu-link').first()
    await expect(selectedLink).toHaveAttribute('aria-current', 'page')
    // 用 toHaveCSS 自动等到颜色过渡结束（AntDV 菜单颜色有 transition，瞬时读会读到旧值）。
    await expect(selectedLink, 'es-pc 激活导航文字应使用 --es-brand-strong（#2563eb）').toHaveCSS(
      'color',
      'rgb(37, 99, 235)',
    )
  })
})

// ── C 方案（Vue 2.6 映射版组合工作台）：es-eui /demos/composition ──────────────
//
// 页面：真实 generate_composition({target:'vue2', typescript:false}) 生成的 Page.vue + 3 片段，
// 在 es-eui（Vue 2.6.14）里经构建期 vue$ → @es-plus/vue2/vue26 映射真实运行（保持 2.6，不升级 2.7）。
// 生成物契约（Page 含 components / 无 TS / verify 通过 / 回放一致）由
// scripts/gen-eui-composition-demo.mjs --check 在构建前静态断言；这里只证明「真实浏览器里发生了」。
// 运行：npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=subsite-eui subsites.spec.ts

const EUI_COMP = '[data-testid="demos-composition-eui"]'
const EUI_STAGE = '[data-testid="eui-comp-generated-page"]'
/** 主体行（只含业务列）；Element UI 的 fixed-right 副本另算。 */
const euiRows = (page: Page) => page.locator(`${EUI_STAGE} .el-table__body-wrapper tbody tr.el-table__row`)
/** 操作列默认 fixed:'right'，按钮只在固定层可见；行序与主体层一致（主体行 i ↔ 固定行 i）。 */
const euiFixedRows = (page: Page) => page.locator(`${EUI_STAGE} .el-table__fixed-right tbody tr.el-table__row`)
const euiDialog = (page: Page) => page.getByRole('dialog')
const euiObservedRows = (page: Page) => page.locator('[data-testid="eui-comp-observed-row"]')

function collectEuiErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    // 外部统计 / 长连接超时不是页面缺陷（与 pc-composition.spec.ts 同口径）。
    if (m.type() === 'error' && !/ERR_|zgo\.at|GoatCounter|Failed to load resource/i.test(m.text())) errors.push(m.text())
  })
  return errors
}

async function openEuiComposition(page: Page) {
  await page.goto('/#/demos/composition', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(EUI_COMP)).toBeVisible({ timeout: 30_000 })
  await expect(euiRows(page).first()).toBeVisible({ timeout: 30_000 })
  await expect(euiRows(page)).toHaveCount(6)
}

test.describe('es-eui 组合工作台（Vue 2.6 映射实例）', () => {
  test('生成页真实挂载：6 行、slot 页头、canonical/导航、边界文案', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    test.skip(site !== 'es-eui', '仅 es-eui 的组合工作台')
    const errors = collectEuiErrors(page)
    await openEuiComposition(page)

    // 路由 meta.title → document.title（标题不含小数：check:subpage-title 禁止统计口径数字；
    // 左栏入口与页面正文仍写明 Vue 2.6 映射）
    await expect(page).toHaveTitle(/组合工作台 · Vue 2 映射/)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Vue 2.6')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('真实运行')

    // 真实生成页 → EsTable → 全局 httpRequest → 宿主 mock：6 条种子订单
    await expect(euiRows(page).filter({ hasText: 'SO-2026-1001' })).toContainText('杭州云启科技')
    await expect(euiRows(page).filter({ hasText: 'SO-2026-1002' })).toContainText('处理中')
    await expect(euiRows(page).filter({ hasText: 'SO-2026-1003' })).toContainText('已完成')

    // #header slot 由宿主注入生成页的 slot 节点
    const slotHeader = page.locator('[data-testid="eui-comp-slot-header"]')
    await expect(slotHeader).toBeVisible()
    await expect(slotHeader).toContainText('运营工作台 · OrderOps')
    await expect(slotHeader).toContainText('slot · header')

    // 宿主观测：初始请求确实走宿主 mock（表格取数 + HostChart 取数）
    const observed = page.locator('[data-testid="eui-comp-observed"]')
    await expect(observed).toContainText('GET /api/demo/ops-orders?pageIndex=1&pageSize=10')
    await expect(observed).toContainText('GET /api/demo/ops-orders?pageIndex=1&pageSize=100')

    // canonical 指回主站（同路径同一份意图 → duplicate: true；与 check:site-seo 口径一致）
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://main.esplus-ai.com/#/demos/composition')

    // 左栏「自由组合」组有本地入口，且当前页高亮
    const navItem = page.locator('.side-nav a', { hasText: '组合工作台 · Vue 2.6 映射' })
    await expect(navItem).toBeVisible()
    await expect(navItem).toHaveClass(/router-link-active/)

    // 边界文案：as-is 不可运行 / 映射后运行 / 2.7 无需 shim / 三条件
    const asIs = page.locator('[data-testid="eui-comp-boundary-as-is"]')
    await expect(asIs).toContainText('as-is 不可运行')
    await expect(asIs).toContainText('Vue 2.7 形状')
    const mapped = page.locator('[data-testid="eui-comp-boundary-mapped"]')
    await expect(mapped).toContainText('映射后运行')
    await expect(mapped).toContainText('Vue 2.7 无需 shim')
    await expect(mapped).toContainText('typescript: false')
    await expect(page.locator('a[href="https://main.esplus-ai.com/#/demos/composition"]').first()).toBeVisible()
    await expect(page.locator('a[href="https://antdv.esplus-ai.com/#/demos/composition"]').first()).toBeVisible()

    expect(errors, errors.slice(0, 3).join(' | ')).toEqual([])
  })

  test('查询 → reload、重置回 6 行；请求经宿主 mock', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    test.skip(site !== 'es-eui', '仅 es-eui 的组合工作台')
    const errors = collectEuiErrors(page)
    await openEuiComposition(page)
    const stage = page.locator(EUI_STAGE)

    // 查询「云启」→ 2 行（1001 / 1004）
    await stage.locator('.el-form-item').filter({ hasText: '关键词' }).locator('input').first().fill('云启')
    await stage.getByRole('button', { name: '查询', exact: true }).click()
    await expect(euiRows(page)).toHaveCount(2)
    await expect(euiRows(page).filter({ hasText: 'SO-2026-1001' })).toBeVisible()
    await expect(euiRows(page).filter({ hasText: 'SO-2026-1004' })).toBeVisible()
    await expect(euiRows(page).filter({ hasText: 'SO-2026-1002' })).toHaveCount(0)

    // 查询确实经宿主 mock（宿主观测里出现 keyword=云启）
    await expect(page.locator('[data-testid="eui-comp-observed"]')).toContainText('keyword=云启')

    // 重置 → 回 6 行
    await stage.getByRole('button', { name: '重置', exact: true }).click()
    await expect(euiRows(page)).toHaveCount(6)
    expect(errors, errors.slice(0, 3).join(' | ')).toEqual([])
  })

  test('guard 拦截 processing 行；pending 行编辑 → 弹窗 → 确定 → PUT 后刷新', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    test.skip(site !== 'es-eui', '仅 es-eui 的组合工作台')
    const errors = collectEuiErrors(page)
    await openEuiComposition(page)
    const observed = page.locator('[data-testid="eui-comp-observed"]')
    const dialog = euiDialog(page)

    // 非待处理行（SO-2026-1002 processing）：guard 拦截 → 不弹窗、无 PUT
    await euiFixedRows(page).nth(1).getByRole('button', { name: '编辑', exact: true }).click()
    await page.waitForTimeout(600)
    await expect(dialog, 'guard 应拦截 processing 行：弹窗不得打开').toHaveCount(0)
    await expect(observed).not.toContainText('PUT ')

    // 待处理行（SO-2026-1001 pending）：guard 放行 → 弹窗带当前行 → 改客户 → 确定
    await euiFixedRows(page).nth(0).getByRole('button', { name: '编辑', exact: true }).click()
    await expect(dialog).toBeVisible({ timeout: 10_000 })
    await expect(dialog).toContainText('编辑订单')
    await expect(dialog.locator('input').nth(0)).toHaveValue('SO-2026-1001')
    await expect(dialog.locator('input').nth(1)).toHaveValue('杭州云启科技')
    await dialog.locator('input').nth(1).fill('杭州云启科技（e2e 已改）')
    await dialog.getByRole('button', { name: '确定', exact: true }).click()

    // PUT → 关闭 → onSuccess → orders.refresh（GET）→ 行显示新值
    await expect(dialog, '保存后弹窗应关闭').toHaveCount(0, { timeout: 10_000 })
    await expect(euiRows(page).filter({ hasText: 'SO-2026-1001' })).toContainText('杭州云启科技（e2e 已改）')
    await expect(observed).toContainText('PUT /api/demo/ops-orders/1')
    await expect(observed).toContainText('杭州云启科技（e2e 已改）')

    // 保存后确实又 GET 了一次列表（onSuccess → refresh），且顺序在 PUT 之后
    await expect
      .poll(
        async () =>
          (await euiObservedRows(page).allInnerTexts()).filter((t) => t.includes('GET /api/demo/ops-orders?pageIndex=1&pageSize=10')).length,
        { timeout: 10_000 },
      )
      .toBeGreaterThanOrEqual(2)
    const texts = await euiObservedRows(page).allInnerTexts()
    const putAt = texts.findIndex((t) => t.includes('PUT /api/demo/ops-orders/1'))
    expect(putAt, '宿主观测里应有 PUT /api/demo/ops-orders/1').toBeGreaterThanOrEqual(0)
    expect(
      texts.slice(putAt + 1).some((t) => t.includes('GET /api/demo/ops-orders?pageIndex=1&pageSize=10')),
      'PUT 之后应有一次列表 GET（弹窗 onSuccess → orders.refresh）',
    ).toBe(true)
    expect(errors, errors.slice(0, 3).join(' | ')).toEqual([])
  })

  test('行「刷新图表」→ chart.refresh 计数 +1；图表 emit → 页面事件 chart-point-click', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    test.skip(site !== 'es-eui', '仅 es-eui 的组合工作台')
    const errors = collectEuiErrors(page)
    await openEuiComposition(page)
    const stage = page.locator(EUI_STAGE)
    const count = page.locator('[data-testid="chart-refresh-count"]')
    await expect(count).toHaveText('refresh 计数：0')

    // 行按钮 sync-chart → wire → HostChart.refresh()（manifest.exposes）→ 计数 +1
    await euiFixedRows(page).nth(0).getByRole('button', { name: '刷新图表', exact: true }).click()
    await expect(count).toHaveText('refresh 计数：1', { timeout: 10_000 })

    // 切 insight → 点 emit 按钮 → HostChart emits point-click → 生成页 emit chart-point-click
    await stage.getByRole('tab', { name: 'insight', exact: true }).click()
    await expect(page.locator('[data-testid="host-chart"]')).toBeVisible()
    await page.locator('[data-testid="chart-emit"]').click()
    const lastEvent = page.locator('[data-testid="eui-comp-last-event"]')
    await expect(lastEvent).toContainText('chart-point-click')
    await expect(lastEvent).toContainText('"status":"pending"')
    await expect(page.locator('[data-testid="eui-comp-observed"]')).toContainText('chart-point-click')

    // 切回 orders 再点一次行按钮 → 计数继续 +1（不是首次挂载的伪计数）
    await stage.getByRole('tab', { name: 'orders', exact: true }).click()
    await euiFixedRows(page).nth(0).getByRole('button', { name: '刷新图表', exact: true }).click()
    await expect(count).toHaveText('refresh 计数：2', { timeout: 10_000 })
    expect(errors, errors.slice(0, 3).join(' | ')).toEqual([])
  })

  test('代码 tabs / verify / 映射证据；离开页面恢复全局 httpRequest', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    test.skip(site !== 'es-eui', '仅 es-eui 的组合工作台')
    const errors = collectEuiErrors(page)
    await openEuiComposition(page)

    // Page.vue：components 由生成器产出（不是手改生成物补齐）
    const pageSource = page.locator('[data-testid="eui-comp-page-source"]')
    await expect(pageSource).toBeVisible()
    await expect(pageSource).toContainText('components: { Filters, Orders, Edit, HostChart }')
    await expect(pageSource).toContainText("import HostChart from '@/components/composition/HostChart.vue'")

    // 片段：JS（无 lang="ts"），但仍 `from 'vue'` 的 2.7 形状 —— 映射正是为它而设
    await page.locator('[data-testid="eui-comp-tab-fragments"]').click()
    const fragSource = page.locator('[data-testid="eui-comp-frag-source"]')
    await expect(fragSource).toContainText("from 'vue'")
    await expect(fragSource).not.toContainText('lang="ts"')
    await page.locator('[data-testid="eui-comp-frag-tab-orders"]').click()
    await expect(fragSource).toContainText("import { defineComponent, ref } from 'vue'")
    await page.locator('[data-testid="eui-comp-frag-tab-edit"]').click()
    await expect(fragSource).toContainText("import { httpRequest } from '@es-plus/vue2'")

    // 意图：显式 target=vue2 + typescript:false
    await page.locator('[data-testid="eui-comp-tab-intent"]').click()
    const intent = page.locator('[data-testid="eui-comp-intent"]')
    await expect(intent).toContainText('"target": "vue2"')
    await expect(intent).toContainText('"typescript": false')

    // verify：真实通过（只判结构，不代表可运行；运行证据在本文件）
    await page.locator('[data-testid="eui-comp-tab-verify"]').click()
    await expect(page.locator('[data-testid="eui-comp-verify-passed"]')).toHaveText('passed: true')
    await expect(page.locator('[data-testid="eui-comp-verify"]')).toContainText('"passed": true')

    // 映射与证据：正式 @es-plus/vue2/vue26 子路径 + 真实 Vue 2.6.14 + components + 回放一致 + 同源快照
    await page.locator('[data-testid="eui-comp-tab-mapping"]').click()
    const evidence = page.locator('[data-testid="eui-comp-mapping-evidence"]')
    await expect(evidence).toContainText('2.6.14')
    await expect(evidence).toContainText('@es-plus/vue2/vue26')
    await expect(evidence).toContainText('Filters / Orders / Edit / HostChart')
    await expect(evidence).toContainText('mappingConfigured')
    await expect(evidence).toContainText('shimBuilt')
    await expect(page.locator('[data-testid="eui-comp-runtime-debug"]')).toContainText('chart-point-click')

    // 离开路由：mock 请求栈恢复站点基线 —— 其它页仍走入口配置的 demoHttpRequest（不是 OrderOps mock）。
    // /component/combination 的「全局请求」示例与入口同一个 demo-http 函数：它拿到 GET /api/demo/orders
    // 并更新 demoRequestLog（返回 8 行 / 共 37 行）。若 mock 泄漏，这里会是 0 次 / 报 OrderOps mock 错。
    await page.goto('/#/component/combination', { waitUntil: 'domcontentloaded' })
    await expect(page.locator(EUI_COMP)).toHaveCount(0)
    const requestLog = page.locator('.request-log').first()
    await expect(requestLog).toContainText('全局函数已接管', { timeout: 20_000 })
    await expect(requestLog).toContainText('GET /api/demo/orders')
    await expect(requestLog).toContainText('返回 8 行 / 共 37 行')
    await expect(page.locator('.global-request-demo')).toContainText('杭州云启科技')
    await expect(page.locator('body')).not.toContainText('OrderOps mock')

    // 再回来仍能挂载（重新装 mock，而不是依赖泄漏的旧状态）
    await openEuiComposition(page)
    expect(errors, errors.slice(0, 3).join(' | ')).toEqual([])
  })
})
