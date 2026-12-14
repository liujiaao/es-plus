import { test, expect } from '@playwright/test'

/**
 * 阶段 4 · 站点内容可达性（WP-S4 / S26「上线检查清单」）。
 *
 * ## 为什么这条用例必须存在
 *
 * 新增一页文档的失败方式不是「报错」，而是**做了但没人能到达**：
 *   · 路由能打开，但侧栏没入口 → 只有存着 URL 的人进得来；
 *   · 侧栏有入口，但正文没渲染（注册表漏登记） → 点进去是空壳；
 *   · 中英文案只补了一份 → 另一种语言下侧栏显示裸 key。
 *
 * 这三件事在构建期都不报错，只能从浏览器侧验。
 *
 * ## 两个已经踩过的坑（写在这里避免下次再踩）
 *
 * 1. **主文档站是 hash 路由**：正确地址是 `/#/guide/go-live-checklist`，
 *    写成 `/guide/go-live-checklist` 会落到别的页面，h1 一直等不到（整条用例超时）。
 * 2. **预渲染产物不经过 dev server**：dev server 只服务 SPA，看不到 `dist/**\/index.html`。
 *    预渲染的新鲜度由构建期守卫负责（`npm run prerender:gen` + 一致性链），
 *    不放在浏览器用例里假装验证。
 */
test.describe('阶段 4 · 站点内容可达性', () => {
  test('上线检查清单页可通过路由打开，正文与侧栏入口都在', async ({ page }) => {
    await page.goto('/#/guide/go-live-checklist', { waitUntil: 'domcontentloaded' })

    // ① 标题渲染
    await expect(page.locator('h1').first()).toContainText('上线检查清单', { timeout: 20000 })

    // ② 正文真的渲染出来了（不是空壳）—— 抽两个只有这一页才有的 API 名
    const body = page.locator('.doc-body, article, main').first()
    await expect(body).toContainText('httpRequest')
    await expect(body).toContainText('configTableOut')

    // ③ 侧栏有入口（读者能找到它，而不是只能靠 URL）
    const navLink = page.locator('a[href="/#/guide/go-live-checklist"], a[href="#/guide/go-live-checklist"]').first()
    await expect(navLink).toBeVisible()

    // ④ 侧栏文案不是裸 i18n key
    const navText = (await navLink.innerText()).trim()
    expect(navText, `侧栏显示的是裸 key「${navText}」—— 某份语言字典漏了这个键`).not.toContain('sidebar.')
    expect(navText.length).toBeGreaterThan(0)
  })

  test('组件总览页列出全部组件，且每张卡片能点进对应文档', async ({ page }) => {
    await page.goto('/#/components', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('h1').first()).toContainText('组件总览', { timeout: 20000 })

    // 六个核心组件都要出现（名字来自单源 docs/product/components.json）
    for (const name of ['EsForm', 'EsTable', 'EsCrudPage', 'EsDialog', 'EsErrorBoundary', 'SvgIcon']) {
      await expect(page.locator('.ci-name', { hasText: name }).first(), `缺少组件卡片：${name}`).toBeVisible()
    }

    // 每张卡片都要有「解决什么问题」—— 这正是总览页存在的理由
    const problems = await page.locator('.ci-problem').allInnerTexts()
    expect(problems.length).toBeGreaterThanOrEqual(6)
    expect(problems.every((t) => t.replace('解决', '').trim().length > 6)).toBeTruthy()

    // 卡片链接必须指向本站真实文档路径
    const hrefs = await page.locator('a.ci-card').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
    expect(hrefs.length).toBeGreaterThanOrEqual(6)
    for (const h of hrefs) expect(h).toMatch(/^#\/components\//)

    // 侧栏/导航里有入口（不是只能靠 URL 进入）
    await expect(page.locator('a[href="/#/components"], a[href="#/components"]').first()).toBeVisible()
  })

  test('组件页有「能力边界」小节，且条目来自契约登记（不是空壳）', async ({ page }) => {
    // 能力边界默认折叠（组件文档页 11,000px 布局预算），所以先确认标题在、再展开看条目
    await page.goto('/#/components/es-form', { waitUntil: 'domcontentloaded' })
    const section = page.locator('#boundaries')
    await expect(section, 'es-form 页缺少「能力边界」小节').toBeVisible({ timeout: 20000 })
    await expect(section).toContainText('能力边界')

    // 折叠态：点开折叠面板
    const toggle = page.locator('.boundaries-collapse .el-collapse-item__header')
    await expect(toggle).toBeVisible()
    await toggle.click()

    const rows = page.locator('.boundaries-collapse .el-table tbody tr')
    await expect.poll(async () => rows.count(), { timeout: 15000 }).toBeGreaterThan(0)
    const firstRow = await rows.first().innerText()
    expect(firstRow.length, '能力边界表的第一行是空的').toBeGreaterThan(10)

    // 表格组件的条目更多（10 条），抽查一个真实差异点（渲染端名）
    await page.goto('/#/components/es-table', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('#boundaries')).toBeVisible({ timeout: 20000 })
    await page.locator('.boundaries-collapse .el-collapse-item__header').click()
    await expect
      .poll(async () => page.locator('.boundaries-collapse .el-table tbody tr').count(), { timeout: 15000 })
      .toBeGreaterThanOrEqual(5)
    const tableText = await page.locator('.boundaries-collapse').innerText()
    expect(tableText).toMatch(/antdv|vue2|vue3/)
  })

  test('版本支持策略页展示真实 peer 依赖矩阵（来自 package.json，非手写）', async ({ page }) => {
    await page.goto('/#/version-matrix', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('h1').first()).toContainText('版本支持策略', { timeout: 20000 })

    // 矩阵表必须有行、有包名
    const rows = page.locator('.vm-table tbody tr')
    await expect.poll(async () => rows.count(), { timeout: 15000 }).toBeGreaterThanOrEqual(7)
    const tableText = await page.locator('.vm-table').innerText()
    for (const pkg of ['@es-plus/core', '@es-plus/vue3', '@es-plus/vue2', '@es-plus/adapter-antdv']) {
      expect(tableText, `矩阵里缺少 ${pkg}`).toContain(pkg)
    }

    // 真实 peer 范围要出现（证明不是空表占位）
    expect(tableText).toMatch(/\^?2\.\d+\.\d+/) // element-ui / element-plus 一类
    expect(tableText).toMatch(/\^3\.\d+\.\d+/) // vue3

    // 弃用策略与 Vue 2 EOL 的链接要在
    const policy = await page.locator('.vm-policy').innerText()
    expect(policy).toContain('弃用周期')
    expect(policy).toContain('兼容别名')

    // 侧栏/导航有入口
    await expect(page.locator('a[href="/#/version-matrix"], a[href="#/version-matrix"]').first()).toBeVisible()
  })
})