import { test, expect, type Page } from '@playwright/test'

/**
 * 旗舰案例「合同审批」：多弹窗切换不得张冠李戴（2026-12-09 回归）。
 *
 * 线上症状：反复在「查看」与「驳回」之间切换，点「驳回」却弹出「查看」详情。
 * 根因（组件层，不是 schema）：操作列按钮的点击继续冒泡 → el-table 派发 row-click
 * → 宿主在 `@row-click` 里打开「详情」，把刚打开的「驳回」顶掉。
 *
 * 这条用例把「快速切换 + 点按钮不触发宿主行点击 + 普通单元格仍触发行点击」钉在真实浏览器里，
 * 三端组件（vue3 / vue2 / antdv）共享 core 的 `isInteractiveEventTarget` 判据。
 */

const gotoFlagship = async (page: Page) => {
  await page.goto('/#/flagship-approval', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.el-table__body tr').first()).toBeVisible({ timeout: 60_000 })
}

/** 弹窗标题（自定义 header：.dialog-title；兼容默认 header） */
const visibleTitles = (page: Page) =>
  page.locator('.el-dialog:visible .dialog-title, .el-dialog:visible .el-dialog__title')

const closeDialog = async (page: Page) => {
  await page.locator('.el-dialog:visible .btns i[aria-label="关闭"]').last().click()
}

const rowButton = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).first()

test('多弹窗快速切换：点「驳回」必须是驳回合同，点「查看」必须是审批详情', async ({ page }) => {
  await gotoFlagship(page)
  for (let i = 0; i < 4; i++) {
    // 查看 → 关闭（不等动画）→ 驳回
    await rowButton(page, '查看').click()
    await expect(visibleTitles(page)).toHaveText(['合同审批详情'])
    await closeDialog(page)
    await rowButton(page, '驳回').click()
    await expect(visibleTitles(page)).toHaveText(['驳回合同'])
    // 只能有一个弹窗可见（不能被「详情」顶开第二个）
    await expect(page.locator('.el-dialog:visible')).toHaveCount(1)

    // 驳回 → 关闭（不等动画）→ 查看
    await closeDialog(page)
    await rowButton(page, '查看').click()
    await expect(visibleTitles(page)).toHaveText(['合同审批详情'])
    await expect(page.locator('.el-dialog:visible')).toHaveCount(1)
    await closeDialog(page)
    await expect(page.locator('.el-dialog:visible')).toHaveCount(0)
  }
})

test('行内「通过」按钮只弹确认框，不被详情弹窗顶掉', async ({ page }) => {
  await gotoFlagship(page)
  await rowButton(page, '通过').click()
  // schema 里的 confirm 文案
  await expect(page.locator('.el-message-box:visible')).toContainText('确认通过该合同')
  // 不能让宿主 @row-click 再打开详情
  await expect(page.locator('.el-dialog:visible')).toHaveCount(0)
  // 清理：Esc 关闭确认框（Element Plus MessageBox 支持 ESC），避免依赖按钮文案
  await page.keyboard.press('Escape')
  await expect(page.locator('.el-message-box:visible')).toHaveCount(0)
})

test('普通单元格点击仍然触发行点击（打开审批详情）', async ({ page }) => {
  await gotoFlagship(page)
  // 第一行金额 ≥ 100 万 → 行点击应打开详情
  await page.locator('.el-table__body tr').first().locator('td').filter({ hasText: '1,280,000' }).click()
  await expect(visibleTitles(page)).toHaveText(['合同审批详情'])
  await closeDialog(page)
})
