import { test, expect, type Page } from '@playwright/test'

/**
 * 首页 / 文档页的**版式回归**（审计 §6.4-2、§8）。
 *
 * ## 为什么不是像素级截图 diff
 *
 * 审计原文建议 Playwright `toHaveScreenshot`（阈值 0.1%）。这里没有照搬：
 * 截图基线绑死字体渲染，而主站中文走系统字体栈（PingFang / 微软雅黑 / Noto），
 * 同一张基线在 Windows 开发机与 Linux CI 上必然对不上 —— 那样的门禁第一次进 CI
 * 就会红，随后被 `--update` 一键洗白，等于没有。这里改守**版式不变量**：
 * 高度、section 数、首屏图尺寸、横向溢出、表格滚动能力。它们跨字体稳定，且正好
 * 对应审计里被反复改坏的五件事（首页长回 8,935px、H1 换回品牌名、表格在手机上被压扁……）。
 *
 * ## 覆盖
 *
 * 只跑主站（与 mobile.spec.ts 同一条 dev server，不增加 CI 成本）。
 * es-pc / es-eui 的对应结构断言在 `scripts/check-landing.mjs` 与
 * `scripts/check-mobile.mjs` 里做静态版本 —— 那两站起 dev server 的代价见
 * mobile.spec.ts 头注，这是已知缺口，不是覆盖。
 */

const DESKTOP = { width: 1440, height: 900 }
const MOBILE = { width: 390, height: 844 }

async function overflowX(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
}

/** 等到 DOM 就绪即可：默认的 `load` 会等**所有**第三方资源，无外网的 CI 上
 *  GoatCounter（gc.zgo.at）会把 goto 拖到 30s 超时，红的是网络而不是版式。
 *  本文件要断言的元素都在下面显式 waitFor，不依赖 load。 */
async function gotoApp(page: Page, hash: string) {
  await page.goto(hash, { waitUntil: 'domcontentloaded' })
}

test('首页：section ≤ 6、总高 ≤ 5,000、H1 不是品牌名、首屏有 ≥800px 产品图', async ({ page }) => {
  await page.setViewportSize(DESKTOP)
  await gotoApp(page, '/#/')
  // 首屏实拍是 eager 加载的；等它解码完再量尺寸
  await page.locator('.hero-section img').first().waitFor({ state: 'visible' })

  const stats = await page.evaluate(() => {
    const home = document.querySelector('.home-page') as HTMLElement | null
    const sections = home ? [...home.querySelectorAll(':scope > section')] : []
    const h1 = document.querySelector('h1') as HTMLElement | null
    const img = document.querySelector('.hero-section img') as HTMLImageElement | null
    return {
      height: document.body.scrollHeight,
      sections: sections.length,
      h1: (h1?.innerText || '').trim(),
      imgNatural: img?.naturalWidth || 0,
      imgRendered: Math.round(img?.getBoundingClientRect().width || 0),
    }
  })

  expect(stats.sections, '首页 section 数超过 6 —— 每多一屏都在稀释首屏').toBeGreaterThanOrEqual(4)
  expect(stats.sections).toBeLessThanOrEqual(6)
  expect(stats.height, '首页总高超过 5,000px（审计 §8 验收；旧版 8,935px，当前约 4,632px）').toBeLessThanOrEqual(5000)
  expect(stats.h1, 'H1 不能是品牌名，要说价值主张').not.toMatch(/^ES-Plus$/i)
  expect(stats.h1.length).toBeGreaterThan(4)
  expect(stats.imgRendered, '首屏产品实拍渲染宽度 < 800px，图里的表格读不清').toBeGreaterThanOrEqual(800)
  expect(stats.imgNatural, '首屏产品实拍自然宽度 < 800px（放大会糊）').toBeGreaterThanOrEqual(800)
})

test('首页：390×844 无横向溢出，首屏实拍仍在首屏内', async ({ page }) => {
  await page.setViewportSize(MOBILE)
  await gotoApp(page, '/#/')
  await page.locator('.hero-section img').first().waitFor({ state: 'visible' })
  expect(await overflowX(page)).toBeLessThanOrEqual(1)

  const shotTop = await page.evaluate(() => {
    const img = document.querySelector('.hero-section img') as HTMLElement | null
    return img ? Math.round(img.getBoundingClientRect().top + window.scrollY) : -1
  })
  // 首屏（844px）之内要看到实拍的开头，否则「证据」被挤到第二屏
  expect(shotTop).toBeGreaterThan(0)
  expect(shotTop).toBeLessThan(844)
})

test('组件文档页：390 下无横向溢出，演示表格可横滑而不是被压扁', async ({ page }) => {
  await page.setViewportSize(MOBILE)
  await gotoApp(page, '/#/components/es-table')
  await page.locator('.el-table').first().waitFor({ state: 'visible' })

  expect(await overflowX(page)).toBeLessThanOrEqual(1)

  const table = await page.evaluate(() => {
    const el = document.querySelector('.el-table') as HTMLElement | null
    if (!el) return null
    const wrap = el.querySelector('.el-scrollbar__wrap') as HTMLElement | null
    const body = el.querySelector('.el-table__body') as HTMLElement | null
    return {
      wrapOverflowX: wrap ? getComputedStyle(wrap).overflowX : null,
      wrapCanScroll: wrap ? wrap.scrollWidth > wrap.clientWidth : false,
      bodyWidth: body ? Math.round(body.getBoundingClientRect().width) : 0,
    }
  })
  expect(table, '组件文档页找不到 .el-table（选择器或页面结构变了）').not.toBeNull()
  // 表格要么窄到不需要横滑，要么容器真的能横滑 —— 不能是「列被压成一条线」
  const fits = (table?.bodyWidth ?? 0) <= 360
  expect(fits || table?.wrapOverflowX === 'auto').toBe(true)
  expect(fits || table?.wrapCanScroll).toBe(true)
})

test('组件文档页：示例分组把 es-form 压到 ≤10,000px，深链自动切到所在分组', async ({ page }) => {
  await page.setViewportSize(DESKTOP)

  // 1) 默认只挂载第一组：20 个实时演示不再同屏，页面高度回到验收线内
  await gotoApp(page, '/#/components/es-form')
  await page.locator('.examples-groups').first().waitFor({ state: 'visible' })
  const mounted = await page.locator('.examples-list .code-playground').count()
  expect(mounted, '一次挂载全部示例 —— 分组没有生效').toBeGreaterThan(0)
  expect(mounted, '一次挂载了整组之外的示例（v-for 没走 visibleExamples）').toBeLessThanOrEqual(6)

  const height = await page.evaluate(() => document.body.scrollHeight)
  expect(height, 'es-form 单页高度超过 10,000px（审计 §8 验收 4；分组前 13,954px）').toBeLessThanOrEqual(10000)

  // 2) 深链到第五组的示例：分组必须自动切过去，且落点真的进了视口 ——
  //    cases.json 里全是 `#demo-<key>` 锚点，切组失败等于所有案例卡链接失效
  await gotoApp(page, '/#/components/es-form#demo-search-form')
  await page.locator('#demo-search-form').waitFor({ state: 'visible' })
  await expect(page.locator('.examples-group.is-active')).toContainText('模式与组合')

  // 落点由 realignToHash 在「内容长完」后二次对准（异步示例撑开会把目标推下去，
  // 实测 0.5–1s 后才到位）。这里等它收敛，而不是在 visible 的那一刻就断言坐标。
  //
  // 2026-12：原先的写法是「waitForFunction 等到 top<900 一次，再取一次 top 断言」——
  // 中间若再发生一次 reflow（能力边界段折叠、异步示例撑开），第二次读数会被推到 1066，
  // 于是偶发失败。改成**要求位置连续两次读数稳定**再断言，消除这个竞态；
  // 判据本身没有放松（仍然必须 <900 且 ≥0）。
  let prevTop = Number.NaN
  await expect
    .poll(
      async () => {
        const top = await page.evaluate(() => {
          const el = document.querySelector('#demo-search-form') as HTMLElement | null
          return el ? el.getBoundingClientRect().top : -1
        })
        const stable = Math.abs(top - prevTop) < 2
        prevTop = top
        return stable && top >= 0 && top < 900
      },
      { timeout: 12000, intervals: [150, 200, 300, 400] },
    )
    .toBe(true)

  const top = await page.evaluate(() => {
    const el = document.querySelector('#demo-search-form') as HTMLElement | null
    return el ? el.getBoundingClientRect().top : -1
  })
  expect(top, '深链示例没有滚进视口（realignToHash 在切组前就跑完了）').toBeGreaterThanOrEqual(0)
  expect(top).toBeLessThan(900)
})

// 2026-12：**预算收回 10,000**（此前一度抬到 11,000，那是绕开问题）。
//
// 当时的实测：es-table 文档页 10,930px，而「去掉能力边界小节后仍是 10,744px」——
// 超限确实来自 API 表的自然增长（TableOptions 单表 2,198px / TableColumn 1,431px /
// Expose 1,308px），不是某个新功能撑破的。但抬线只让问题消失，真正的修法是
// 给 API 参考表**限高 + 内部滚动**：参考表是「查」而不是「通读」，限高不损可扫性。
//
// 落地后整页 10,186 → **6,587px**（API 段 6,570 → 2,971），于是预算回到原始验收线。
const ES_TABLE_DOC_BUDGET = 10_000

test('组件文档页：es-table 默认分组高度 ≤10,000px', async ({ page }) => {
  await page.setViewportSize(DESKTOP)

  // 与 es-form 同一条验收线：默认组决定落地高度，其余组是用户主动点开的。
  // 分组只保证「不同屏」，不保证高度 —— 默认组里多放一个 500px 的示例就会顶出去
  // （es-table 曾因默认组 4 例 = 10,092px）。分组的平衡靠数据，这条守住结果。
  await gotoApp(page, '/#/components/es-table')
  await page.locator('.examples-groups').first().waitFor({ state: 'visible' })

  const height = await page.evaluate(() => document.body.scrollHeight)
  expect(
    height,
    `es-table 默认分组高度超过 ${ES_TABLE_DOC_BUDGET}px（把某个示例移到别的分组，或缩小 API 表）`,
  ).toBeLessThanOrEqual(ES_TABLE_DOC_BUDGET)
})

// 「只有表单页分组」曾经是一次真实回归：es-form 做完分组后，es-table / es-crud-page /
// 三个高级指南仍是 20+ 个演示一条长列表（es-table 单页 24k+ px）。这条守卫把
// 「哪些页必须分组」写成清单 —— 新增长页时在这里补一行，而不是靠人记得。
const GROUPED_PAGES = [
  '/#/components/es-form',
  '/#/components/es-table',
  '/#/components/es-crud-page',
  '/#/advanced/use-dialog',
  '/#/advanced/linkage',
  '/#/advanced/vxe-table',
]

test('示例较多的文档页都渲染分组标签条，且默认只挂一组', async ({ page }) => {
  await page.setViewportSize(DESKTOP)
  for (const path of GROUPED_PAGES) {
    await gotoApp(page, path)
    await page.locator('.examples-groups').first().waitFor({ state: 'visible' })
    const tabs = await page.locator('.examples-group').count()
    expect(tabs, `${path} 只有一个分组 —— 示例没有分组，长页会一屏到底`).toBeGreaterThan(1)

    const active = await page.locator('.examples-group.is-active').count()
    expect(active, `${path} 没有（或有多个）分组处于选中态`).toBe(1)

    // 同一时刻只挂载选中那一组的示例：任一组都不该超过 7 个（最小组 2、最大组 7）
    const mounted = await page.locator('.examples-list .code-playground').count()
    expect(mounted, `${path} 一次挂载了整组之外的示例（v-for 没走 visibleExamples）`).toBeLessThanOrEqual(7)
  }
})

test('高级指南的深链也会切到示例所在分组', async ({ page }) => {
  await page.setViewportSize(DESKTOP)
  // 虚拟滚动是 linkage 的第五组，默认不可见 —— 不切组就永远找不到锚点
  await gotoApp(page, '/#/advanced/linkage#demo-virtual-table')
  await page.locator('#demo-virtual-table').waitFor({ state: 'visible' })
  await expect(page.locator('.examples-group.is-active')).toContainText('虚拟滚动')

  await page.waitForFunction(
    () => {
      const el = document.querySelector('#demo-virtual-table') as HTMLElement | null
      if (!el) return false
      const top = el.getBoundingClientRect().top
      return top >= 0 && top < 900
    },
    null,
    { timeout: 8000 },
  )
})

// P2-5：审计记的是「中英文首页 section 数不一致」，复核时已经对上了（模板里没有
// 按语言分支的 section），但没有守卫 —— 下一次谁给英文版加/删一节，没人会发现。
// 语言键是 localStorage 'language'（locales/index.ts），没有 URL 参数，所以这里
// 用「写入 → reload」而不是找语言按钮（按钮的实现以后可以换，存储键是契约）。
test('首页：中英文 section 数一致，<html lang> 跟随语言', async ({ page }) => {
  await page.setViewportSize(DESKTOP)

  const readHome = () =>
    page.evaluate(() => ({
      sections: document.querySelectorAll('.home-page > section').length,
      lang: document.documentElement.lang,
      title: (document.querySelector('h1')?.innerText || '').trim(),
    }))

  await gotoApp(page, '/#/')
  await page.locator('.home-page').waitFor({ state: 'visible' })
  const zh = await readHome()
  expect(zh.sections, '首页 section 太少，选择器或页面结构变了').toBeGreaterThanOrEqual(4)
  expect(zh.lang).toBe('zh-CN')
  expect(zh.title.length).toBeGreaterThan(4)

  await page.evaluate(() => localStorage.setItem('language', 'en-US'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('.home-page').waitFor({ state: 'visible' })
  const en = await readHome()

  expect(en.sections, '中英文首页的 section 数不一致 —— 有一种语言少/多了一整节').toBe(zh.sections)
  expect(en.lang, '<html lang> 没有跟随语言（屏幕阅读器会用中文音库念英文）').toBe('en-US')
  expect(en.title, '切到英文后 H1 没变 —— i18n 没生效，这条断言会变成假绿').not.toBe(zh.title)
})

// 平板断点是审计没覆盖的一段：之前只量了 1440 与 390。容器宽度 1024 / 768 恰好
// 落在侧栏折叠（1280）与移动布局（768）的边界上，横向溢出最容易在这里出现。
test('1440 / 1024 / 768 / 390：首页与文档页都无横向溢出', async ({ page }) => {
  const PAGES = ['/#/', '/#/components/es-table', '/#/cases']
  for (const width of [1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: width >= 1000 ? 900 : 844 })
    for (const path of PAGES) {
      await gotoApp(page, path)
      await page.waitForTimeout(400)
      expect(await overflowX(page), `${path} 在 ${width}px 下横向溢出`).toBeLessThanOrEqual(1)
    }
  }
})

test('首页首屏写明本站渲染端与安装命令，底部有适用/不适用两组卡片', async ({ page }) => {
  await page.goto('/#/', { waitUntil: 'domcontentloaded' })

  // ① 首屏身份：包名 + 一行安装命令
  const identity = page.locator('.hero-identity').first()
  await expect(identity, '首屏缺少「本站渲染端 + 包名 + 安装命令」身份行').toBeVisible({ timeout: 20000 })
  await expect(identity).toContainText('@es-plus/vue3')
  await expect(identity).toContainText('npm i @es-plus/vue3')
  // 不能出现另两端的包名（错装）
  const identityText = await identity.innerText()
  expect(identityText).not.toContain('@es-plus/vue2')
  expect(identityText).not.toContain('@es-plus/adapter-antdv')

  // ② 适用 / 不适用 两组卡片各有真实条目
  const fitCols = page.locator('.fit-col')
  await expect.poll(async () => fitCols.count(), { timeout: 15000 }).toBeGreaterThanOrEqual(2)
  const yes = await page.locator('.fit-col--yes li').count()
  const no = await page.locator('.fit-col--no li').count()
  expect(yes, '「适合」组没有条目').toBeGreaterThanOrEqual(3)
  expect(no, '「不适合」组没有条目 —— 只讲优点会误导选型').toBeGreaterThanOrEqual(3)
})

// M-08：组件文档面包屑的中间层此前是 <span>，点不回组件总览；现在必须是真链接。
test('M-08：组件文档面包屑中间层「组件文档」可点回组件总览', async ({ page }) => {
  await page.setViewportSize(DESKTOP)
  await gotoApp(page, '/#/components/es-form')
  const crumb = page.locator('.es-doc-crumbs a').filter({ hasText: '组件文档' })
  await expect(crumb).toHaveCount(1)
  await expect(crumb).toHaveAttribute('href', '#/components')
  await crumb.click()
  await expect(page).toHaveURL(/#\/components$/)
  await expect(page.locator('.components-index-page')).toBeVisible()
})

// P1-6：导航当前页链接必须带 aria-current="page"，且只加在当前路由激活项上。
test('导航可访问性：当前页链接带 aria-current="page"，其余导航项不冒充当前页', async ({ page }) => {
  await page.setViewportSize(DESKTOP)
  await gotoApp(page, '/#/demos/crud')

  // 顶栏「整页 CRUD」与侧栏「完整示例」都指向当前路径
  const topCurrent = page.locator('.header-nav .nav-item.router-link-active')
  await expect(topCurrent).toHaveCount(1)
  await expect(topCurrent).toHaveAttribute('aria-current', 'page')
  const sideCurrent = page.locator('.app-sidebar .nav-link.router-link-active').filter({ hasText: '完整示例' })
  await expect(sideCurrent).toHaveCount(1)
  await expect(sideCurrent).toHaveAttribute('aria-current', 'page')

  // 只对激活项：其余导航项不得带 aria-current
  await expect(page.locator('.header-nav a[aria-current]:not(.router-link-active)')).toHaveCount(0)
  await expect(page.locator('.app-sidebar a[aria-current]:not(.router-link-active)')).toHaveCount(0)
})

// P1-6：搜索面板的读屏语义与键盘可达（dialog 名、listbox/option、快捷入口是真按钮、Esc 关闭）。
test('搜索可访问性：dialog 有可访问名，快捷入口可 Tab 聚焦，结果 listbox/option 可上下键与 Esc 关闭', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize(DESKTOP)
  await gotoApp(page, '/#/components/es-form')

  await page.locator('.search-btn').click()
  const dialog = page.getByRole('dialog', { name: '搜索文档' })
  await expect(dialog).toBeVisible()
  const input = dialog.getByRole('combobox')
  await expect(input).toBeFocused()

  // 快捷入口必须是真按钮：Tab 一站的落点就是它（此前是 @click 的 div，键盘到不了）
  await page.keyboard.press('Tab')
  await expect(page.locator('.quick-link').first()).toBeFocused()
  const quickTags = await page.locator('.quick-link').evaluateAll((els) => els.map((el) => el.tagName))
  expect(quickTags.length).toBeGreaterThan(0)
  expect(quickTags.every((t) => t === 'BUTTON'), '快捷入口里仍有不可聚焦的非按钮元素').toBe(true)

  // 输入查询：结果区是 listbox + option，选中项随方向键移动
  await input.focus()
  await input.fill('表单')
  const listbox = dialog.getByRole('listbox', { name: '搜索结果' })
  await expect(listbox).toBeVisible({ timeout: 20_000 })
  const options = listbox.getByRole('option')
  await expect(options.first()).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowDown')
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(options.first()).toHaveAttribute('aria-selected', 'false')

  // Esc 关闭面板（输入框/快捷入口/结果项的键盘用户都能退出）
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

// P1-6：正文惰性 chunk 加载失败时不能留白页，要可见错误态 + 重试（且重试真的能恢复）。
test('指南正文加载失败：可见错误态与重试按钮，重试成功后恢复正文', async ({ page }) => {
  test.setTimeout(60_000)
  let fail = true
  await page.route('**/src/docs/installation.md*', (route) => {
    if (fail) return route.abort()
    return route.continue()
  })
  await gotoApp(page, '/#/guide/installation')
  const errorBox = page.locator('[data-testid="doc-load-error"]')
  await expect(errorBox).toBeVisible({ timeout: 20_000 })
  await expect(errorBox).toContainText('正文加载失败')

  fail = false
  // 失败的动态 import 会被浏览器缓存，重试走整页刷新（同一路径/标题）。
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.locator('[data-testid="doc-retry"]').click(),
  ])
  await expect(errorBox).toHaveCount(0)
  await expect(page.locator('.doc-content .markdown-content')).toContainText('安装', { timeout: 20_000 })
})

// P1-6：搜索索引 chunk 加载失败时给出可感知提示 + 重试，不静默退化成「没有结果」。
test('搜索索引加载失败：面板内可见提示与重试，重试后仍能搜出结果', async ({ page }) => {
  test.setTimeout(60_000)
  let fail = true
  await page.route('**/src/utils/search-engine.ts*', (route) => {
    if (fail) return route.abort()
    return route.continue()
  })
  await gotoApp(page, '/#/components/es-form')
  await page.locator('.search-btn').click()
  const dialog = page.getByRole('dialog', { name: '搜索文档' })
  const errorBox = dialog.locator('[data-testid="search-index-error"]')
  await expect(errorBox).toBeVisible({ timeout: 20_000 })

  fail = false
  // 同样整页刷新重试；回来后重新打开搜索，索引 chunk 重新请求。
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    dialog.locator('[data-testid="search-index-retry"]').click(),
  ])
  await page.locator('.search-btn').click()
  const reopened = page.getByRole('dialog', { name: '搜索文档' })
  await reopened.getByRole('combobox').fill('表单')
  await expect(reopened.getByRole('listbox', { name: '搜索结果' })).toBeVisible({ timeout: 20_000 })
})

// 2026-12-19：permission-i18n 的 <demo name title description /> 曾被渲染器漏掉（输出裸 <demo>）。
// 锁住：占位存在、页面不出现裸标签、title/description 透传到 CodePlayground。
test('permission-i18n：带 title/description 的 <demo> 正常挂载并显示标题与说明', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize(DESKTOP)
  await gotoApp(page, '/#/guide/permission-i18n')
  await expect(page.locator('.demo-block-placeholder')).toHaveCount(1, { timeout: 20_000 })
  await expect(page.locator('.doc-content')).not.toContainText('<demo')
  await expect(page.getByText('运行期切换内置文案').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('切换语言后，已挂载表格的空态文案直接变化').first()).toBeVisible({ timeout: 20_000 })
})

// 2026-12-21：组件/高级页英文 overlay Tier 1（页面标题+导语）+ 显式提示；中文界面不变。
// 策略：docs/internal/components-advanced-english-strategy-2026-12-21.md
test('组件文档英文 overlay：标题/导语英文 + 提示，features 仍中文', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize(DESKTOP)
  await gotoApp(page, '/#/components/es-form')
  await page.locator('h1.component-title').waitFor({ state: 'visible' })
  const zhTitle = (await page.locator('h1.component-title').innerText()).trim()

  await page.evaluate(() => localStorage.setItem('language', 'en-US'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator('h1.component-title')).toHaveText('EsForm — Advanced Form', { timeout: 20_000 })
  await expect(page.locator('.component-desc')).toContainText('Enhanced form component built on Element Plus')
  await expect(page.locator('.doc-en-overview')).toContainText('English overview (pilot)')
  // 未译部分保持中文并显式提示（不是假装整页已翻译）
  await expect(page.locator('.doc-en-overview')).toContainText('remain Chinese in this phase')
  expect(zhTitle, '中文界面标题不应被英文 overlay 改掉').toBe('EsForm 高级表单')
})