import { test, expect, type Page } from '@playwright/test'

/**
 * 三端行为矩阵（WP-C1）· vue2 腿。
 *
 * 与 `parity-table.spec.ts`（vue3 / antdv）**同一份断言逻辑**，只换 fixture：
 * Vue 2 需要独立的运行时，没法与 vue3/antdv 共用一个 dev server，所以 spec 分两段；
 * 但断言的语义必须一致 —— 否则「三端一致」就退化成「两端一致 + 一段特例」。
 *
 * 守卫的是 D1：`prop: 'action'`（AI 契约）与 `prop: 'operate'`（生成器）必须等价。
 */

const CASE_OPERATE = '#case-operate'
const CASE_ACTION = '#case-action'
const CASE_PLAIN = '#case-plain-action'

async function openParity(page: Page): Promise<void> {
  await page.goto('/?app=parity')
  await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
  await expect(page.locator(`${CASE_OPERATE} tbody tr`).first()).toBeVisible()
}

async function countRowButtons(page: Page, sel: string, label: string): Promise<number> {
  return page.locator(`${sel} tbody button`, { hasText: label }).count()
}

for (const prop of ['operate', 'action'] as const) {
  test(`[vue2] 操作列 prop:'${prop}' + btns ⇒ 每行都渲染出行内按钮（D1）`, async ({ page }) => {
    await openParity(page)
    const sel = prop === 'operate' ? CASE_OPERATE : CASE_ACTION
    expect(await countRowButtons(page, sel, '处理')).toBe(3)
    expect(await countRowButtons(page, sel, '删除')).toBe(3)
    await expect(page.locator(`${sel} tbody button`).first()).toBeVisible()
  })
}

test("[vue2] prop:'action' 没有 btns ⇒ 仍是普通数据列，业务值照常显示", async ({ page }) => {
  await openParity(page)
  const table = page.locator(`${CASE_PLAIN} table`)
  await expect(table.locator('thead')).toContainText('操作类型')
  // 业务值必须渲染出来（fixture 里是「登录 / 新增 / 删除」）
  await expect(page.locator(`${CASE_PLAIN} tbody`)).toContainText('登录')
  expect(await page.locator(`${CASE_PLAIN} tbody button`).count()).toBe(0)
})

test('[vue2] 三种写法各自独立渲染，互不影响', async ({ page }) => {
  await openParity(page)
  for (const sel of [CASE_OPERATE, CASE_ACTION, CASE_PLAIN]) {
    await expect(page.locator(`${sel} tbody tr`)).toHaveCount(3)
  }
})
