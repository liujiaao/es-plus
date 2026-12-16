import { test, expect, type Page } from '@playwright/test'

/**
 * P1-2d-2b：行按钮条件显隐（visibleWhen / hidden）—— 三端真实浏览器回归。
 *
 * 同一份 fixture（`?app=parity` 的 `#case-visible-when`）在三条腿各跑一遍：
 *   - vue3-table   → `/?app=parity&lib=vue3`（真实 Element Plus + @es-plus/vue3 dist）
 *   - antdv-table  → `/?app=parity&lib=antdv`（真实 Ant Design Vue + adapter-antdv dist）
 *   - vue2         → `/?app=parity`（真实 Vue 2.7 + Element UI + @es-plus/vue2 dist）
 *
 * 行数据：待审行(pending) / 已批行(approved) / 已关行(closed)
 *   审批：visibleWhen { '==': [{var:'row.status'},'pending'] }  → 仅待审行
 *   查看：visibleWhen { '!=': [{var:'status'},'closed'] }        → 待审 + 已批（证明 { ...row, row } 模型）
 *   编辑：hidden: (row) => row.status === 'closed'               → 待审 + 已批（旧函数契约）
 *   删除：hidden: true                                           → 永不渲染（旧布尔契约）
 *
 * 断言只落在真实 DOM（行内有没有这个按钮），不绑实现细节。
 */
const CASE = '#case-visible-when'

async function openParity(page: Page, lib: string | null): Promise<void> {
  await page.goto(lib ? `/?app=parity&lib=${lib}` : '/?app=parity')
  await expect(page.locator(`${CASE} tbody tr`).first()).toBeVisible()
}

function row(page: Page, name: string) {
  return page.locator(`${CASE} tbody tr`, { hasText: name })
}

async function countIn(page: Page, name: string, label: string): Promise<number> {
  return row(page, name).locator('button', { hasText: label }).count()
}

test('visibleWhen / hidden 行按钮按行显隐（真实浏览器）', async ({ page }, testInfo) => {
  const project = testInfo.project.name
  const lib = project === 'vue2' ? null : project.startsWith('antdv') ? 'antdv' : 'vue3'
  await openParity(page, lib)

  // 待审行：审批可见（visibleWhen row.status）、查看可见（visibleWhen status）、编辑可见（hidden 函数返回 false）、删除不可见（hidden: true）
  await expect(row(page, '待审行')).toBeVisible()
  expect(await countIn(page, '待审行', '审批')).toBe(1)
  expect(await countIn(page, '待审行', '查看')).toBe(1)
  expect(await countIn(page, '待审行', '编辑')).toBe(1)
  expect(await countIn(page, '待审行', '删除')).toBe(0)

  // 已批行：审批隐藏；查看 / 编辑可见；删除不可见
  expect(await countIn(page, '已批行', '审批')).toBe(0)
  expect(await countIn(page, '已批行', '查看')).toBe(1)
  expect(await countIn(page, '已批行', '编辑')).toBe(1)
  expect(await countIn(page, '已批行', '删除')).toBe(0)

  // 已关行：审批 / 查看 / 编辑 / 删除全部隐藏
  expect(await countIn(page, '已关行', '审批')).toBe(0)
  expect(await countIn(page, '已关行', '查看')).toBe(0)
  expect(await countIn(page, '已关行', '编辑')).toBe(0)
  expect(await countIn(page, '已关行', '删除')).toBe(0)
})
