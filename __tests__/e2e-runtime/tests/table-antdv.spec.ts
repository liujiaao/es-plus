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
    return {
      containerBorders: [
        cs.borderTopWidth,
        cs.borderRightWidth,
        cs.borderBottomWidth,
        cs.borderLeftWidth,
      ],
      rootPosition: root.position,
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
  expect(frame!.overlay.width).toBe(`${frame!.rootWidth}px`)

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

/**
 * 固定高度滚动的滚动条外观（2026-12-09 多轮反馈收口）：
 * 原生滚动条会占 body 内部 gutter，把行底边线截断在外框之前；把外框向内缩又会让
 * 滚动条「外挂」在表格外、表头行线溢出。最终方案是对齐 Element Plus：
 * 隐藏原生滚动条（不占布局），框内自绘 overlay thumb —— 行线到外框闭合、滚动条属于表格。
 */
test('固定高度滚动：框内 overlay 滚动条（原生隐藏、行线到外框、thumb 跟随滚动）', async ({ page }) => {
  await page.goto('/?lib=antdv&scroll=1')
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
  await expect(page.locator('#scroll-table .ant-table')).toBeVisible()

  const layout = await page.evaluate(() => {
    const tc = document.querySelector('#scroll-table .table_component')
    if (!tc) return null
    const root = tc.querySelector('.ant-table')
    const body = tc.querySelector('.ant-table-body')
    if (!root || !body) return null
    const firstRow = body.querySelector('tbody tr')
    const lastTd = firstRow ? [...firstRow.children].at(-1) : null
    const cs = getComputedStyle(body)
    const thumb = tc.querySelector('.es-table-scrollbar--vertical .es-table-scrollbar__thumb')
    const rect = (el: Element | null) => (el ? el.getBoundingClientRect() : null)
    const thumbRect = rect(thumb)
    return {
      scrollable: body.scrollHeight > body.clientHeight,
      nativeHidden:
        cs.getPropertyValue('scrollbar-width').trim() === 'none' || (cs as unknown as { scrollbarWidth?: string }).scrollbarWidth === 'none',
      rowRight: lastTd ? +lastTd.getBoundingClientRect().right.toFixed(1) : null,
      frameRight: +root.getBoundingClientRect().right.toFixed(1),
      overlayWidth: getComputedStyle(root, '::after').width,
      rootWidth: +root.getBoundingClientRect().width.toFixed(1),
      hasThumb: !!thumb,
      thumbRight: thumbRect ? +thumbRect.right.toFixed(1) : null,
      thumbStyle: thumb ? thumb.getAttribute('style') : null,
    }
  })
  expect(layout).not.toBeNull()
  expect(layout!.scrollable).toBe(true)
  // 原生滚动条已隐藏：没有 gutter，行底边线能铺到外框
  expect(layout!.nativeHidden).toBe(true)
  expect(layout!.rowRight).toBe(layout!.frameRight)
  expect(layout!.overlayWidth).toBe(`${layout!.rootWidth}px`)
  // overlay thumb 在框内（不越出外框右边线）
  expect(layout!.hasThumb).toBe(true)
  expect(layout!.thumbRight!).toBeLessThanOrEqual(layout!.frameRight)

  // 滚轮滚动 → thumb 跟随（transform 变化）
  const bodyLocator = page.locator('#scroll-table .ant-table-body')
  await bodyLocator.scrollIntoViewIfNeeded()
  const bodyBox = await bodyLocator.boundingBox()
  await page.mouse.move(bodyBox!.x + bodyBox!.width / 2, bodyBox!.y + bodyBox!.height / 2)
  await page.mouse.wheel(0, 400)
  await page.waitForTimeout(400)
  const after = await page.evaluate(() => {
    const tc = document.querySelector('#scroll-table .table_component')
    const body = tc.querySelector('.ant-table-body')
    const thumb = tc.querySelector('.es-table-scrollbar--vertical .es-table-scrollbar__thumb')
    return {
      scrollTop: body.scrollTop,
      thumbStyle: thumb ? thumb.getAttribute('style') : null,
    }
  })
  expect(after.scrollTop).toBeGreaterThan(0)
  expect(after.thumbStyle).not.toBe(layout!.thumbStyle)

  // 拖拽 thumb → body.scrollTop 增大（用户反馈「纵向滚动条无法拖动」的回归）
  await page.evaluate(() => {
    const body = document.querySelector('#scroll-table .ant-table-body')
    if (body) body.scrollTop = 0
  })
  const thumb = page.locator('#scroll-table .es-table-scrollbar--vertical .es-table-scrollbar__thumb')
  const thumbBox = await thumb.boundingBox()
  expect(thumbBox).not.toBeNull()
  await page.mouse.move(thumbBox!.x + thumbBox!.width / 2, thumbBox!.y + thumbBox!.height / 2)
  await page.mouse.down()
  await page.mouse.move(thumbBox!.x + thumbBox!.width / 2, thumbBox!.y + thumbBox!.height / 2 + 60, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  const dragged = await page.evaluate(() => {
    const tc = document.querySelector('#scroll-table .table_component')
    const body = tc.querySelector('.ant-table-body')
    return { scrollTop: body.scrollTop }
  })
  expect(dragged.scrollTop).toBeGreaterThan(0)

  // 窗体尺寸变化 → overlay 滚动条位置/尺寸必须跟着重算（2026-12-09 反馈）
  const beforeResize = await page.evaluate(() => {
    const tc = document.querySelector('#scroll-table .table_component')
    const body = tc.querySelector('.ant-table-body')
    const track = tc.querySelector('.es-table-scrollbar--vertical')
    const r = (el: Element | null) => (el ? el.getBoundingClientRect() : null)
    const tr = r(track)
    return { bodyRight: +body.getBoundingClientRect().right.toFixed(1), trackRight: tr ? +tr.right.toFixed(1) : null }
  })
  await page.setViewportSize({ width: 1100, height: 900 })
  await page.waitForTimeout(600)
  const afterResize = await page.evaluate(() => {
    const tc = document.querySelector('#scroll-table .table_component')
    const body = tc.querySelector('.ant-table-body')
    const track = tc.querySelector('.es-table-scrollbar--vertical')
    const r = (el: Element | null) => (el ? el.getBoundingClientRect() : null)
    const tr = r(track)
    const br = body.getBoundingClientRect()
    return {
      bodyRight: +br.right.toFixed(1),
      trackRight: tr ? +tr.right.toFixed(1) : null,
      trackHeight: tr ? +tr.height.toFixed(1) : null,
      bodyClientHeight: body.clientHeight,
    }
  })
  expect(afterResize.trackRight).not.toBeNull()
  // 滚动条轨道右缘贴住 body 右缘（resize 后仍在正确位置）
  expect(Math.abs(afterResize.trackRight! - afterResize.bodyRight)).toBeLessThanOrEqual(2)
  expect(Math.abs(afterResize.trackHeight! - afterResize.bodyClientHeight)).toBeLessThanOrEqual(2)
  expect(afterResize.bodyRight).not.toBe(beforeResize.bodyRight)
})

/**
 * 横向滚动条同样走框内 overlay（旗舰案例 scroll.x / 固定列的滚动宿主是
 * `.ant-table-content` 而非 `.ant-table-body`，2026-12-09 补齐）：
 * 原生横向滚动条隐藏、thumb 在框内、可拖动。
 */
test('横向滚动：.ant-table-content 的 overlay 滚动条可拖动（原生隐藏）', async ({ page }) => {
  await page.goto('/?lib=antdv&hscroll=1')
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
  await expect(page.locator('#hscroll-table .ant-table')).toBeVisible()

  const layout = await page.evaluate(() => {
    const tc = document.querySelector('#hscroll-table .table_component')
    if (!tc) return null
    const root = tc.querySelector('.ant-table')
    const host = tc.querySelector('.ant-table-content')
    if (!root || !host) return null
    const cs = getComputedStyle(host)
    const thumb = tc.querySelector('.es-table-scrollbar--horizontal .es-table-scrollbar__thumb')
    const rect = (el: Element | null) => (el ? el.getBoundingClientRect() : null)
    const hr = rect(host)
    const tr = rect(thumb)
    return {
      scrollable: host.scrollWidth > host.clientWidth,
      nativeHidden:
        cs.getPropertyValue('scrollbar-width').trim() === 'none' ||
        (cs as unknown as { scrollbarWidth?: string }).scrollbarWidth === 'none',
      hasThumb: !!thumb,
      thumbRight: tr ? +tr.right.toFixed(1) : null,
      thumbBottom: tr ? +tr.bottom.toFixed(1) : null,
      frameRight: +root.getBoundingClientRect().right.toFixed(1),
      frameBottom: +root.getBoundingClientRect().bottom.toFixed(1),
      hostBottom: hr ? +hr.bottom.toFixed(1) : null,
    }
  })
  expect(layout).not.toBeNull()
  expect(layout!.scrollable).toBe(true)
  expect(layout!.nativeHidden).toBe(true)
  expect(layout!.hasThumb).toBe(true)
  // thumb 在框内（不越出外框右/下边线）
  expect(layout!.thumbRight!).toBeLessThanOrEqual(layout!.frameRight)
  expect(layout!.thumbBottom!).toBeLessThanOrEqual(layout!.frameBottom)

  // 拖拽横向 thumb → scrollLeft 增大
  const thumb = page.locator('#hscroll-table .es-table-scrollbar--horizontal .es-table-scrollbar__thumb')
  await thumb.scrollIntoViewIfNeeded()
  const box = await thumb.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.mouse.down()
  await page.mouse.move(box!.x + box!.width / 2 + 120, box!.y + box!.height / 2, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  const scrollLeft = await page.evaluate(() => {
    const host = document.querySelector('#hscroll-table .ant-table-content')
    return host ? host.scrollLeft : 0
  })
  expect(scrollLeft).toBeGreaterThan(0)
})

// 2026-12-11 报障回归：/advanced「主表点选 → 从表重查」的两张表没有 fixed 列，
// 列宽和 > 容器，antd 默认把列按比例压扁（订单号/客户竖排单字）且没有横向滚动条。
// 适配器必须按「列宽和 > 容器宽 → scroll.x」自动横滚，并保持声明宽度。
test('无固定列 + 列宽和 > 容器：自动横向滚动、列不被压扁', async ({ page }) => {
  await page.goto('/?lib=antdv&overflow=1')
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)

  const table = page.locator('#overflow-table')
  await expect(table.locator('.ant-table-thead th').first()).toBeVisible()

  const host = await table.evaluate((el) => {
    const h = el.querySelector('.ant-table-content') || el.querySelector('.ant-table-body')
    return h ? { clientWidth: h.clientWidth, scrollWidth: h.scrollWidth } : null
  })
  expect(host).not.toBeNull()
  expect(host!.scrollWidth).toBeGreaterThan(host!.clientWidth + 1)

  const widths = await table
    .locator('.ant-table-thead th')
    .evaluateAll((ths) => ths.map((th) => Math.round(th.getBoundingClientRect().width)))
  // 每列都保持可读宽度（不是被压成 <40px 的竖排单字），总宽 ≥ 声明列宽和
  expect(widths.every((w) => w >= 60)).toBe(true)
  expect(widths.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(560)

  // overlay 横向滚动条出现，且拖动真的改变 scrollLeft
  const thumb = page.locator('#overflow-table .es-table-scrollbar--horizontal .es-table-scrollbar__thumb')
  await expect(thumb).toBeVisible()
  // 页面里还有主表等更高内容：先把 thumb 滚进视口，否则 mouse 坐标落在视口外拖不到
  await thumb.scrollIntoViewIfNeeded()
  const box = await thumb.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.mouse.down()
  await page.mouse.move(box!.x + box!.width / 2 + 100, box!.y + box!.height / 2, { steps: 6 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  const scrollLeft = await table.evaluate((el) => {
    const h = el.querySelector('.ant-table-content') || el.querySelector('.ant-table-body')
    return h ? h.scrollLeft : 0
  })
  expect(scrollLeft).toBeGreaterThan(0)
})

// 2026-12-11 报障回归：antd 站 /es-dialog「全屏弹窗」在 headful Windows（经典滚动条）下
// 贴到视口底部。根因：100vw/100vh + wrap overflow:auto + antd centered 基线布局。
// 全屏必须绝对定位铺满 wrap（100%），wrap 自身不得出现任何滚动条。
test('全屏弹窗：铺满 wrap 且 wrap 无内部滚动条（不贴底部）', async ({ page }) => {
  await page.goto('/?lib=antdv&dialog=1')
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
  await page.locator('#open-fullscreen-dialog').click()

  const wrapSel = '.ant-modal-wrap.es-dialog-fullscreen'
  await expect(page.locator(wrapSel)).toBeVisible()
  // antd 打开动画是 zoom（transform:scale，origin 在底部附近），动画期间 rect 会短暂偏移/缩放；
  // 等动画结束再量几何（真实用户看到的是稳定态）。
  await page.waitForTimeout(600)

  const geo = await page.evaluate(() => {
    const wrap = document.querySelector('.ant-modal-wrap.es-dialog-fullscreen') as HTMLElement
    const modal = wrap.querySelector('.ant-modal') as HTMLElement
    const content = wrap.querySelector('.ant-modal-content') as HTMLElement
    const r = modal.getBoundingClientRect()
    return {
      wrap: { clientW: wrap.clientWidth, clientH: wrap.clientHeight, scrollW: wrap.scrollWidth, scrollH: wrap.scrollHeight },
      modal: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      contentH: Math.round(content.getBoundingClientRect().height),
      modalPos: getComputedStyle(modal).position,
    }
  })
  // 全屏 = 绝对定位铺满 wrap 内容盒，而不是 100vh 基线溢出到容器底部
  expect(geo.modalPos).toBe('absolute')
  expect(Math.abs(geo.modal.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(geo.modal.h - geo.wrap.clientH)).toBeLessThanOrEqual(1)
  expect(Math.abs(geo.modal.w - geo.wrap.clientW)).toBeLessThanOrEqual(1)
  expect(Math.abs(geo.contentH - geo.wrap.clientH)).toBeLessThanOrEqual(1)
  // wrap 自身不能出滚动条（经典滚动条下会吃掉 6px 把弹窗挤到底部）
  expect(geo.wrap.scrollH).toBeLessThanOrEqual(geo.wrap.clientH + 1)
  expect(geo.wrap.scrollW).toBeLessThanOrEqual(geo.wrap.clientW + 1)

  // 退出全屏 → 回到窗口态并居中；再进全屏 → 仍铺满
  await page.locator('.ant-modal .es-dialog-header-actions button[aria-label="退出全屏"]').click()
  await expect(page.locator('.ant-modal-wrap.es-dialog-fullscreen')).toHaveCount(0)
  const windowed = await page.evaluate(() => {
    const m = document.querySelector('.ant-modal') as HTMLElement
    const r = m.getBoundingClientRect()
    return { y: Math.round(r.y), h: Math.round(r.height) }
  })
  expect(windowed.y).toBeGreaterThan(0)
  await page.locator('.ant-modal .es-dialog-header-actions button[aria-label="全屏"]').click()
  await expect(page.locator('.ant-modal-wrap.es-dialog-fullscreen')).toBeVisible()
  await page.locator('.ant-modal .es-dialog-header-actions button[aria-label="关闭"]').click()
  await expect(page.locator('.ant-modal-wrap.es-dialog-fullscreen')).toHaveCount(0)
})

// 2026-12-14 报障回归：/advanced「完整后台管理页」查询表单与表格之间出现大块空白。
// 根因：高度算式依赖表头实测高，首帧量到 antd 的中间态（表头 61→39）多扣一行，
// 多出的空间被 `.table_containers` 的 space-between 塞到插槽与表头之间。
// 断言：表格紧贴查询插槽，且 body 高度 = 容器 − 插槽 − 分页 − 表头（误差 ≤2px）。
test('查询插槽 + 固定高度：表格紧贴插槽且高度按实测表头扣减（无异常留白）', async ({ page }) => {
  await page.goto('/?lib=antdv&slot=1')
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
  await expect(page.locator('#slot-table .ant-table-tbody tr.ant-table-row').first()).toBeVisible()

  const layout = await page.evaluate(() => {
    const root = document.querySelector('#slot-table .table_component') as HTMLElement
    const rect = (el: Element | null) => (el ? el.getBoundingClientRect() : null)
    const slot = rect(root.querySelector('.headerBar'))
    const wrapper = rect(root.querySelector('.ant-table-wrapper'))
    const header = rect(root.querySelector('.ant-table-header') || root.querySelector('.ant-table-thead'))
    const body = root.querySelector('.ant-table-body') as HTMLElement | null
    const pagination = rect(root.querySelector('.pagination_page'))
    const component = rect(root)
    if (!slot || !wrapper || !header || !pagination || !component || !body) return null
    return {
      gap: +(wrapper.top - slot.bottom).toFixed(1),
      slotH: Math.round(slot.height),
      paginationH: Math.round(pagination.height),
      headerH: Math.round(header.height),
      bodyH: body.clientHeight,
      componentH: Math.round(component.height),
    }
  })
  expect(layout).not.toBeNull()
  // 紧贴查询插槽（旧实现这里是 20~80px 空白）
  expect(layout!.gap).toBeLessThan(3)
  // body 高度 = 容器 − 插槽 − 分页 − 表头（首帧中间态会多扣一行 ≈22px）
  const expectedBody = layout!.componentH - layout!.slotH - layout!.paginationH - layout!.headerH
  expect(Math.abs(layout!.bodyH - expectedBody)).toBeLessThanOrEqual(2)
  // 表格铺满：插槽 + 表格 wrapper（表头 + body）+ 分页 ≈ 容器高
  expect(layout!.slotH + layout!.gap + layout!.headerH + layout!.bodyH + layout!.paginationH).toBeGreaterThanOrEqual(
    layout!.componentH - 2,
  )
})

/**
 * empty 插槽（P0-2b-3）：a-table 分支原先 #emptyText 硬编码，宿主无法替换；现在 #empty 覆盖内建空态。
 */
test('empty 插槽：宿主提供 #empty 时替换内建空态', async ({ page }) => {
  await page.goto('/?lib=antdv&empty=1&emptySlot=1')
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
  await expect(page.locator('#empty-slot-table .fixture-empty-custom')).toBeVisible()
  await expect(page.locator('#empty-slot-table .fixture-empty-custom')).toHaveText('自定义空态内容')
  await expect(page.locator('#empty-slot-table .es-table__empty')).toHaveCount(0)
  await expect(page.locator('#empty-slot-table .es-empty')).toHaveCount(0)
})
