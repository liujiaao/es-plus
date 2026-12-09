import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'

/**
 * Tier 2 运行时 E2E（antdv 表格交互，真实 Chromium + 真实 Ant Design Vue + 真实
 * `@es-plus/adapter-antdv` dist）
 * ────────────────────────────────────────────────────────────────────────
 * 与 table-vue3.spec.ts 同一套五条交互，断言上的**唯一刻意差异**：
 * a-table 的 `sorter: true` 是服务端语义 —— 点表头只切指示器 + 抛 `change-table-sort`，
 * 不本地重排。所以排序腿断言「事件 + 指示器」，不断言行序（那会被误当成缺陷）。
 *
 * fixture：`__tests__/e2e-runtime/table?lib=antdv`（默认 60 行 + 内建分页 pageSize=20）。
 */

const rows = (page: Page) => page.locator('#main-table .ant-table-tbody tr.ant-table-row')
const mainTable = (page: Page) => page.locator('#main-table')

async function openFixture(page: Page, query = ''): Promise<void> {
  await page.goto(`/?lib=antdv${query ? `&${query}` : ''}`)
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
  await expect(rows(page).first()).toBeVisible()
}

test('排序：点「金额」表头 → 抛 change-table-sort（a-table 只切指示器，不本地重排）', async ({ page }) => {
  await openFixture(page)
  await expect(rows(page).first()).toContainText('用户1')

  const header = mainTable(page).locator('.ant-table-thead th').filter({ hasText: '金额' })
  await header.locator('.ant-table-column-sorters').click()

  const events = await page.evaluate(() => (window as unknown as Record<string, any>).__fixture.sortEvents)
  expect(events.at(-1)).toEqual({ prop: 'amount', order: 'ascending' })
  // 指示器真的亮了，但行序不动（服务端排序语义）
  await expect(header.locator('.ant-table-column-sorter-up.active')).toHaveCount(1)
  await expect(rows(page).first()).toContainText('用户1')
})

test('选择：点表头全选 → getSelectionRows() 返回当前页 20 行', async ({ page }) => {
  await openFixture(page)
  await mainTable(page).locator('.ant-table-thead .ant-checkbox-wrapper').first().click()

  await expect
    .poll(() => page.evaluate(() => (window as unknown as Record<string, any>).__fixture.selection().length))
    .toBe(20)
  const ids = await page.evaluate(() =>
    (window as unknown as Record<string, any>).__fixture.selection().map((r: any) => r.id),
  )
  expect(ids).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
})

test('分页：点第 2 页 → 渲染第 21–40 行（内建客户端分页切片）', async ({ page }) => {
  await openFixture(page)
  await expect(rows(page)).toHaveCount(20)

  await mainTable(page).locator('.ant-pagination-item-2').click()

  await expect(rows(page).first()).toContainText('用户21')
  await expect(rows(page)).toHaveCount(20)
})

test('导出：exportData() 走 core 的 CSV 兜底，真的产生可打开的 fixture-rows.csv', async ({ page }) => {
  await openFixture(page)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#btn-export').click(),
  ])
  expect(download.suggestedFilename()).toBe('fixture-rows.csv')

  const path = await download.path()
  const content = readFileSync(path, 'utf8')
  // 导出的 CSV 带 UTF-8 BOM（Excel 中文），先剥掉首字符再按行切
  const text = content.charCodeAt(0) === 0xfeff ? content.slice(1) : content
  const lines = text.trim().split('\r\n')
  expect(lines[0]).toBe('ID,姓名,金额,状态')
  expect(lines).toHaveLength(21)
  // dataOptions 码值 → label（'on' 导出成「启用」），与 vue3 腿逐字相同
  expect(lines[1]).toBe('1,用户1,60,启用')
  expect(await page.locator('#export-result').innerText()).toBe('true')
})

test('行内编辑：vxe 表格点单元格进编辑器，回车后 getUpdateRecords() 拿到改动', async ({ page }) => {
  await openFixture(page, 'vxe=1')

  const vxeRows = page.locator('#vxe-table .vxe-body--row')
  await expect(vxeRows.first()).toBeVisible()

  await vxeRows.first().locator('.vxe-body--column').nth(1).click()

  const editor = page.locator('#vxe-table .vxe-input--inner').first()
  await expect(editor).toBeVisible()
  await editor.fill('编辑后的姓名')
  await editor.press('Enter')

  await expect
    .poll(() => page.evaluate(() => (window as unknown as Record<string, any>).__fixture.updateRecords().length))
    .toBe(1)
  const record = await page.evaluate(
    () => (window as unknown as Record<string, any>).__fixture.updateRecords()[0],
  )
  expect(record.id).toBe(1)
  expect(record.name).toBe('编辑后的姓名')
})

/**
 * 边框外观回归（2026-12-09 两轮反馈）：
 * ① 顶部两角不闭合 + 右侧表头竖线加粗 —— antd 把外框拆在 container / 表头 table /
 *    单元格三处画，滚动条占位列又叠一条线；
 * ② 固定高度（有纵向滚动条）时底部没有边框线、外框颜色与单元格不协调 —— 真实 border
 *    会把表格总高撑 2px，被 .table_containers 的 overflow:hidden 裁掉；站点 token
 *    --es-border(#d8dee6) 与 antd 单元格 #f0f0f0 不同色。
 *
 * 现实现：外框是 `.ant-table` 根节点的绝对定位 ::after 覆盖层（不占布局、z-index 高于
 * 固定列），颜色取 antd token colorBorderSecondary；container 真实 border 为 0，
 * 内部重复的顶/右/底线与最后一行/列边线全部清零。
 */
test('边框：根节点覆盖层闭合外框 + antd 同色 + 不占布局', async ({ page }) => {
  await openFixture(page)
  const frame = await page.evaluate(() => {
    const t = document.querySelector('#main-table .ant-table')
    if (!t) return null
    const container = t.querySelector('.ant-table-container')
    if (!container) return null
    const cs = getComputedStyle(container)
    const root = getComputedStyle(t)
    const overlay = getComputedStyle(t, '::after')
    const divs = [
      ...t.querySelectorAll(
        ':scope > .ant-table-container > .ant-table-header, :scope > .ant-table-container > .ant-table-body',
      ),
    ]
    const tables = [
      ...t.querySelectorAll(
        ':scope > .ant-table-container > .ant-table-header > table, :scope > .ant-table-container > .ant-table-body > table, :scope > .ant-table-container > .ant-table-content > table',
      ),
    ]
    const bodyRows = [...t.querySelectorAll('tbody tr')].filter(
      (r) => r.getBoundingClientRect().height > 0,
    )
    const lastRow = bodyRows.at(-1)
    const lastTd = lastRow ? [...lastRow.children].at(-1) : null
    const headerThs = [...t.querySelectorAll('thead th')]
    const sampleTh = headerThs[1] ?? headerThs[0]
    const rootCs = getComputedStyle(t)
    return {
      containerBorders: [
        cs.borderTopWidth,
        cs.borderRightWidth,
        cs.borderBottomWidth,
        cs.borderLeftWidth,
      ],
      rootPosition: root.position,
      scrollbarVars: {
        width: rootCs.getPropertyValue('--es-plus-table-scrollbar-width').trim(),
        height: rootCs.getPropertyValue('--es-plus-table-scrollbar-height').trim(),
      },
      overlay: {
        borderWidth: overlay.borderTopWidth,
        borderStyle: overlay.borderTopStyle,
        borderColor: overlay.borderTopColor,
        zIndex: Number(overlay.zIndex || 0),
        width: overlay.width,
      },
      rootWidth: t.getBoundingClientRect().width,
      cellBorderColor: sampleTh ? getComputedStyle(sampleTh).borderRightColor : null,
      divRight: divs.map((d) => getComputedStyle(d).borderRightWidth),
      divBottom: divs.map((d) => getComputedStyle(d).borderBottomWidth),
      tableTop: tables.map((x) => getComputedStyle(x).borderTopWidth),
      lastTdBottom: lastTd ? getComputedStyle(lastTd).borderBottomWidth : null,
      lastTdRight: lastTd ? getComputedStyle(lastTd).borderRightWidth : null,
      scrollbars: [...t.querySelectorAll('th.ant-table-cell-scrollbar')].map((th) => ({
        right: getComputedStyle(th).borderRightWidth,
        shadow: getComputedStyle(th).boxShadow,
      })),
    }
  })
  expect(frame).not.toBeNull()

  // 外框 = 根节点覆盖层：1px、在布局之上、覆盖整表宽度（四角天然闭合）
  expect(frame!.overlay.borderWidth).toBe('1px')
  expect(frame!.overlay.borderStyle).toBe('solid')
  expect(frame!.overlay.zIndex).toBeGreaterThanOrEqual(10)
  // 经典滚动条（Windows）时外框向内缩 gutter，行底边线才能与外框相交；
  // headless 用 overlay 滚动条 → gutter=0，此时期望值就是整表宽。
  const gutterWidth = parseFloat(frame!.scrollbarVars.width || '0') || 0
  expect(frame!.overlay.width).toBe(`${frame!.rootWidth - gutterWidth}px`)
  expect(gutterWidth).toBeGreaterThanOrEqual(0)

  // 颜色 = antd 单元格边线色（不是站点 --es-border 的深灰）
  expect(frame!.overlay.borderColor).toBe(frame!.cellBorderColor)

  // 不占布局：container 真实 border 全 0（否则固定高度下被裁底框），根节点 relative 承载覆盖层
  expect(frame!.containerBorders).toEqual(['0px', '0px', '0px', '0px'])
  expect(frame!.rootPosition).toBe('relative')

  // 内部重复的顶/右/底线、最后一行/列边线全部清零（否则与外框叠成 2px）
  expect(frame!.divRight.every((w) => w === '0px')).toBe(true)
  expect(frame!.divBottom.every((w) => w === '0px')).toBe(true)
  expect(frame!.tableTop.every((w) => w === '0px')).toBe(true)
  expect(frame!.lastTdBottom).toBe('0px')
  expect(frame!.lastTdRight).toBe('0px')

  // 滚动条占位列不得再画右边线/阴影
  for (const s of frame!.scrollbars) {
    expect(s.right).toBe('0px')
    expect(s.shadow).toBe('none')
  }
})

/**
 * 空态 + 固定高度布局（2026-12-09 反馈）：antd 的 `.ant-table-body` 只有 max-height，
 * 空数据时收缩到内容高；`.table_containers` 的 `justify-content: space-between` 随即把
 * 表格推到底部（查询插槽与表头之间出现大块空白）。修复后 body 以 scroll.y 为 min-height，
 * 表格紧贴插槽区、从顶部铺满到分页前。
 */
test('空态 + 固定高度：表格从顶部紧贴插槽区并铺满（不被推到底部）', async ({ page }) => {
  await page.goto('/?lib=antdv&empty=1')
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
  await expect(page.locator('#empty-table .ant-table')).toBeVisible()

  const layout = await page.evaluate(() => {
    const root = document.querySelector('#empty-table .table_component')
    if (!root) return null
    const rect = (el: Element | null) => (el ? el.getBoundingClientRect() : null)
    const slot = rect(root.querySelector('.btn-slot'))
    const table = rect(root.querySelector('.ant-table'))
    const holders = rect(root.querySelector('.table_containers'))
    const body = root.querySelector('.ant-table-body')
    if (!slot || !table || !holders) return null
    return {
      gap: +(table.top - slot.bottom).toFixed(1),
      tableHeight: +table.height.toFixed(1),
      tableBottomGap: +(holders.bottom - table.bottom).toFixed(1),
      bodyMinHeight: body ? getComputedStyle(body).minHeight : null,
    }
  })
  expect(layout).not.toBeNull()
  // 紧贴插槽区顶部（旧实现这里会有 40~50px 空白）
  expect(layout!.gap).toBeLessThan(3)
  // 表格铺满：底部贴住 table_containers 底
  expect(layout!.tableHeight).toBeGreaterThan(200)
  expect(layout!.tableBottomGap).toBeLessThan(3)
  // body 以 scroll.y 为 min-height，空数据也撑满
  expect(layout!.bodyMinHeight).not.toBe('0px')
})
