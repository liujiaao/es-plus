import { test, expect } from '@playwright/test'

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
    const canonical = await page.evaluate(() => document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '')
    expect(canonical, 'es-eui 无预渲染，文章页 canonical 应是 hash 地址').toContain('#/guide/installation')

    await page.goto('/#/quickstart', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.qs-vue2-note')).toBeVisible({ timeout: 20_000 })
    const compLink = page.locator('.case-link[href*="main.esplus-ai.com"]').first()
    await expect(compLink).toHaveAttribute('href', /main\.esplus-ai\.com\/#\/demos\/composition/)
  })

  // audit-sub P1 回归：es-pc 横幅安装链 404、片段「查看」无反应、/demos/composition 菜单高亮。
  test('es-pc：横幅安装链接、片段看板「查看」弹窗、组合工作台菜单高亮', async ({ page }, testInfo) => {
    const site = String((testInfo.project.use as Record<string, unknown>)._site ?? 'es-pc')
    test.skip(site !== 'es-pc', '仅 es-pc 回归')

    await page.goto('/#/ai-generated', { waitUntil: 'domcontentloaded' })
    const banner = page.locator('a.release-banner-link').first()
    await expect(banner).toBeVisible({ timeout: 20_000 })
    expect(await banner.getAttribute('href'), '横幅安装说明应指本站 /guide，不是 404 的 /guide/installation').not.toContain('/guide/installation')
    await banner.click()
    await expect(page).toHaveURL(/#\/guide$/)

    await page.goto('/#/fragment-dashboard', { waitUntil: 'domcontentloaded' })
    await page.locator('button:has-text("查看"), .ant-btn:has-text("查看")').first().click()
    await expect(page.locator('.ant-modal-wrap, .ant-modal').first()).toBeVisible({ timeout: 10_000 })

    await page.goto('/#/demos/composition', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.ant-menu-item-selected').first()).toContainText('组合工作台', { timeout: 20_000 })
  })
})
