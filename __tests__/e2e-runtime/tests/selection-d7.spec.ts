import { test, expect, type Page } from '@playwright/test'

/**
 * D7 真实浏览器判据：跨页选择的**回收**与**失效行剔除**。
 *
 * 修前只有 `clearAllSelection()` 一个出口（清空全部）。于是：
 *   · 宿主删掉一行之后，那行仍留在 `getSelectionRows()` 里 —— 拿它去批量删就打到 404；
 *   · `selectionsByPage` 只增不减：翻 N 页并在每页勾选，N 页的**完整行对象**常驻内存；
 *   · `options.rowkey` / `cachePageSelection` 在 setup 期被快照：`options` 异步到达时
 *     跨页选择静默退化成单页（三端里只有 antdv 传 getter 是对的）。
 *
 * 这三条都是纯单元测试难以覆盖的（涉及真实表格选中态与真实组件生命周期），
 * 所以放在 Tier 2。断言只落在**行为**上：`getSelectionRows()` 还回不返回那一行。
 */
const openFixture = async (page: Page, query = '') => {
  await page.goto(`/${query}`)
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
}

const selectionIds = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as Record<string, any>).__fixture.selection() as Array<{ id: number }>).map((r) => r.id),
  )

/**
 * 勾选当前页前 N 行。
 *
 * 必须点**标签**而不是 `<input type="checkbox">`：Element Plus / Ant Design Vue 都把
 * 原生 input 设成 `opacity: 0` 的覆盖层（视觉是自绘的方框），Playwright 的 `.check()`
 * 会一直等「可见」然后超时。三端共用的既有用例（table-vue3.spec.ts:45）也是点标签。
 */
const rowLabels = (page: Page) =>
  page.locator('#main-table tbody .el-checkbox, #main-table tbody .ant-checkbox-wrapper')

/** 勾选前 n 行（这些行必须是**未选中**状态 —— 点已勾选的会取消勾选）。 */
const checkFirstRows = async (page: Page, n: number) => {
  for (let i = 0; i < n; i++) await rowLabels(page).nth(i).click()
}

/** 只点指定下标的行（用于「在已有选择之上再勾几行」）。 */
const checkRowsAt = async (page: Page, indexes: number[]) => {
  for (const i of indexes) await rowLabels(page).nth(i).click()
}

test.describe('D7 跨页选择的回收与失效行剔除', () => {
  test('removeSelection(keys) 精确剔除被删的行，且不会在下一次选择变化后复活', async ({ page }) => {
    await openFixture(page)
    await checkFirstRows(page, 3)
    expect((await selectionIds(page)).sort()).toEqual([1, 2, 3])

    // 删掉 id=2 这一行（模拟删除接口成功后宿主主动剔除）
    const removed = await page.evaluate(() => (window as unknown as Record<string, any>).__fixture.removeSelection([2]))
    expect(removed).toBe(1)
    expect((await selectionIds(page)).sort()).toEqual([1, 3])

    // 关键：再勾几行（下标 3、4 = id 4、5）触发 selection-change → 重算全集。
    // 被删的行不得复活；先前选中的 1、3 也不能丢。
    await checkRowsAt(page, [3, 4])
    const after = (await selectionIds(page)).sort()
    expect(after).not.toContain(2)
    expect(after).toContain(1)
    expect(after).toContain(3)
  })

  test('数据刷新后，本页已不存在的行被自动剔除（不残留脏行）', async ({ page }) => {
    await openFixture(page)
    await checkFirstRows(page, 3)
    expect((await selectionIds(page)).sort()).toEqual([1, 2, 3])

    // 宿主把第 2 行从数据源里删掉（模拟重新取数），但不主动清选择。
    // 期望：组件在 dataSource 变化时自动剔除它 —— 否则用户点「批量删除」会打到已删的行。
    await page.evaluate(() => {
      const fx = (window as unknown as Record<string, any>).__fixture
      // 只改数据源，不调 removeSelection：验证的是**组件自己**的回收集成
      fx.removeRows([])
      fx.dropFromSource([2])
    })

    await expect
      .poll(async () => (await selectionIds(page)).sort(), { timeout: 5000 })
      .toEqual([1, 3])
  })

  test('rowkey 运行期变化生效（不是 setup 期快照）', async ({ page }) => {
    // 这条钉的是「传 getter 而不是取值快照」。fixture 用 ?rowkey=name 让 options.rowkey
    // 在 mounted 之后才切到另一列 —— 快照实现会继续按 'id' 去重/回显。
    await openFixture(page, '?lateRowkey=1')
    await checkFirstRows(page, 2)
    const ids = await selectionIds(page)
    expect(ids.length).toBe(2)
    // 组件确实读到了新的 rowkey：暴露的读数仍能返回行（键集合变了但行数不变）
    const rk = await page.evaluate(() => (window as unknown as Record<string, any>).__fixture.currentRowkey?.())
    expect(rk).toBe('name')
  })
})
