import { test, expect, type Page } from '@playwright/test'

/**
 * 缓存实例弹窗（cacheKey）回归 —— 2026-12-10 线上缺陷：
 * 文档站「useDialog 高级弹窗 → 实例与定制 → 缓存实例（cacheKey）」点关闭后弹窗关不掉
 * （或关闭后重开内容被清空），三站同源。
 *
 * 根因（组件包层）：
 *   1. 程序化 render 的实例没有父级 v-model:visible 回写，组件自发关闭只 emit
 *      update:visible/closed，`props.visible` 恒为 true → 关不掉；
 *   2. cacheKey 实例沿用了工厂默认 destroyOnClose:true → 关闭即销毁内容，缓存状态丢失。
 *
 * 本用例在真实文档站上覆盖四条关闭链路 + 缓存状态保留：
 *   configBtn「关闭」/ ESC / 自定义头部右上角 X，以及重开后的输入内容。
 */
const visibleDialogs = (page: Page) => page.locator('.el-dialog:visible')
const cacheInput = (page: Page) => visibleDialogs(page).locator('.dialog-advanced__input').first()

const openCacheDemo = async (page: Page) => {
  await page.goto('/#/advanced/use-dialog', { waitUntil: 'domcontentloaded' })
  await page.locator('#app').waitFor({ state: 'attached', timeout: 60_000 })
  const group = page.locator('.examples-group', { hasText: '实例与定制' }).first()
  await group.waitFor({ timeout: 60_000 })
  await group.click()
  const cacheBtn = page.getByRole('button', { name: '缓存实例（cacheKey）' }).first()
  await cacheBtn.waitFor({ timeout: 30_000 })
  return cacheBtn
}

test('缓存实例：关闭按钮/ESC/X 都关得掉，重开后内部输入仍在', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  const cacheBtn = await openCacheDemo(page)
  await cacheBtn.click()
  await expect(visibleDialogs(page)).toHaveCount(1)
  await cacheInput(page).fill('persist-me')
  await expect(visibleDialogs(page)).toContainText('当前输入：persist-me')

  // ① configBtn「关闭」
  await visibleDialogs(page).getByRole('button', { name: '关闭', exact: true }).first().click()
  await expect(visibleDialogs(page)).toHaveCount(0)

  // ② 重开：缓存实例保留内部状态（DOM 不销毁 → 输入值还在）
  await cacheBtn.click()
  await expect(visibleDialogs(page)).toHaveCount(1)
  await expect(cacheInput(page)).toHaveValue('persist-me')

  // ③ ESC
  await page.keyboard.press('Escape')
  await expect(visibleDialogs(page)).toHaveCount(0)

  // ④ 重开 → 自定义头部右上角 X
  await cacheBtn.click()
  await expect(visibleDialogs(page)).toHaveCount(1)
  await visibleDialogs(page).locator('.btns i[aria-label="关闭"]').first().click()
  await expect(visibleDialogs(page)).toHaveCount(0)

  // ⑤ 再重开仍保留内容
  await cacheBtn.click()
  await expect(cacheInput(page)).toHaveValue('persist-me')
  await page.keyboard.press('Escape')
  await expect(visibleDialogs(page)).toHaveCount(0)

  expect(errors).toEqual([])
})
