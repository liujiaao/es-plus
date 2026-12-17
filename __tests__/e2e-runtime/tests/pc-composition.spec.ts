import { test, expect } from '@playwright/test'

/**
 * es-pc 组合工作台（AntDV 端）真实运行 smoke。
 *
 * 主站 composition-demo.spec.ts 已覆盖同一 intent 的完整交互；本文件只证明
 * es-pc 的 antdv 产物是真挂载、真渲染、真能切 tab / 看 debug / verify，而不是截图或占位。
 * 运行：npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=subsite-pc pc-composition.spec.ts
 */
test.setTimeout(120_000)

test('es-pc /demos/composition：antdv 生成页真实挂载 + debug + verify + 代码 tabs', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_|zgo\.at|GoatCounter/i.test(m.text())) errors.push(m.text())
  })

  await page.goto('/#/demos/composition', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid="demos-composition-pc"]')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('在 Ant Design Vue 端真实运行')

  // 生成 page 挂载并渲染 6 条 mock 订单
  const gen = page.locator('[data-testid="comp-generated-page"]')
  await expect(gen).toBeVisible()
  await expect(gen.locator('.ant-table-tbody tr.ant-table-row')).toHaveCount(6)

  // 意图 / 生成物 / 真实结果：切到 verify、debug 面板
  await page.locator('[data-testid="comp-artifact-tab-verify"]').click()
  await expect(page.locator('[data-testid="comp-verify-passed"]')).toBeVisible()
  await page.locator('[data-testid="comp-debug"]').scrollIntoViewIfNeeded()
  await expect(page.locator('[data-testid="comp-debug-tab-resolution"]')).toBeVisible()
  await page.locator('[data-testid="comp-debug-tab-dispatches"]').click()
  await expect(page.locator('[data-testid="comp-debug-dispatches"]')).toBeVisible()

  // 锚点/三端状态：antdv 端声明不冒充三端一致界面；主站运行实例链接存在
  await expect(page.getByText('不冒称「三端一致界面」').or(page.getByText('不是「三端一致界面」')).first()).toBeVisible()
  await expect(page.locator('a[href="https://main.esplus-ai.com/#/demos/composition"]').first()).toBeVisible()

  expect(errors, errors.slice(0, 3).join(' | ')).toEqual([])
})
