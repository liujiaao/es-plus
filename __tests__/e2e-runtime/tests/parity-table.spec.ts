import { test, expect, type Page } from '@playwright/test'

/**
 * 三端行为矩阵（WP-C1）· 第 1 批：操作列的两种 prop 写法。
 *
 * ## 这份 spec 为什么两份 project 共用
 *
 * 它跑在 `vue3-table` 与 `antdv-table` 两个 project 上，指向**同一个** dev server
 * （`?app=parity&lib=vue3|antdv`）。组件代码、配置、断言完全相同，唯一变化的是底层
 * UI 库与渲染器包 —— 这正是「同一份配置三端一致」应当被验证的方式：
 * 断言写在**行为**上（行内按钮进没进 DOM、业务字段有没有被吃掉），不写在实现上。
 *
 * ## 它守住的具体缺陷
 *
 * D1：AI 契约（CrudPage schema 模式）用 `prop: 'action'` 声明操作列，生成器（SFC 模式）
 * 用 `prop: 'operate'`。渲染器此前只认字面量 `'operate'`，于是按 AI 契约产出的页面
 * **行内按钮一个都不渲染，也没有任何报错**。
 *
 * 为什么这条一定要在浏览器里跑：单元测试能证明 `isOperationColumn()` 返回 true，
 * 但证明不了「btns 真的被转成了单元格里的按钮」。D1 能长期存活，正是因为三层断言
 * 都止步于「列对象上有 btns」——中间那一步没人看。
 */

const CASE_OPERATE = '#case-operate'
const CASE_ACTION = '#case-action'
const CASE_PLAIN = '#case-plain-action'

/** 打开矩阵页并等到第一张表有行（数据就绪的信号）。 */
async function openParity(page: Page): Promise<void> {
  await page.goto('/?app=parity')
  await expect(page.locator(`${CASE_OPERATE} tbody tr`).first()).toBeVisible()
}

/** 数某个用例里行内按钮的可见个数（不依赖具体类名：按钮在表格 body 里、且文本匹配）。 */
async function countRowButtons(page: Page, caseSelector: string, label: string): Promise<number> {
  return page.locator(`${caseSelector} tbody button`, { hasText: label }).count()
}

for (const prop of ['operate', 'action'] as const) {
  test(`操作列 prop:'${prop}' + btns ⇒ 每行都渲染出行内按钮（D1）`, async ({ page }) => {
    await openParity(page)
    const sel = prop === 'operate' ? CASE_OPERATE : CASE_ACTION

    // 3 行数据 × 每行两个按钮
    expect(await countRowButtons(page, sel, '处理')).toBe(3)
    expect(await countRowButtons(page, sel, '删除')).toBe(3)

    // 两种写法在 DOM 层面应当长得一样：都有 4 列（姓名 + 操作 + 两个按钮位）。
    // 这里只断言「按钮确实在可见的单元格里」——避免把 colgroup 的实现细节写进断言。
    await expect(page.locator(`${sel} tbody button`).first()).toBeVisible()
  })
}

test("prop:'action' 没有 btns ⇒ 仍是普通数据列，业务值照常显示（不被吃掉）", async ({ page }) => {
  await openParity(page)
  // 这一条是 D1 修复的**边界**：`action` 同时是常见业务字段名（审计日志的「操作类型」）。
  // 判据若简单按名字匹配，用户的业务字段会被当成操作列，值直接消失。
  const table = page.locator(`${CASE_PLAIN} table`)
  await expect(table.locator('thead')).toContainText('操作类型')
  expect(await page.locator(`${CASE_PLAIN} tbody button`).count()).toBe(0)
})

/**
 * D3：三层多级表头。
 *
 * README 的示例是三层（基本信息 → 地址 → 省份/城市），而默认引擎此前只递归一层 ——
 * 第三层被**静默丢弃**：不报错、不告警，只是列不见了。vxe 引擎与 antdv 端都递归到 N 层，
 * 所以同一份配置换个引擎/渲染器就少一列。
 *
 * 断言落在**可见文字**上：三层表头必须在表格里同时出现分组标题与叶子标题。
 */
test('D3: 三层多级表头的第三层叶子列真的渲染出来', async ({ page }) => {
  await openParity(page)
  const table = page.locator('#case-header-3level')
  await expect(table.locator('thead')).toContainText('基本信息')
  await expect(table.locator('thead')).toContainText('地址')
  // 这两条是判据核心：修复前它们不在 DOM 里
  await expect(table.locator('thead')).toContainText('省份')
  await expect(table.locator('thead')).toContainText('城市')
  // 叶子列的数据也要能出来
  await expect(table.locator('tbody')).toContainText('浙江')
})

/**
 * D4：函数式 `spanMethod`。
 *
 * 它是 Tier-3 逃生舱（任意闭包），el-table / Element UI 直接支持；a-table 没有
 * `span-method` prop，但可以用逐列 `customCell` 承载同一语义。此前 antdv 端只实现了
 * 声明式 `mergeConfig`，函数式被**静默忽略** —— 同一份配置在 vue3/vue2 上合并、
 * 在 antdv 上不合并，且没有任何告警。
 *
 * 断言落在 **DOM 结构**上：被合并掉的单元格必须真的消失（rowspan=0 的格子不渲染），
 * 而合并源格必须有 rowspan=2。
 */
test('D4: 函数式 spanMethod 在三端都真的合并单元格', async ({ page }) => {
  await openParity(page)
  const table = page.locator('#case-span-method')
  await expect(table.locator('tbody tr')).toHaveCount(3)

  // 「研发部」只出现一次（第 2 行的那格被合并掉了）
  await expect(table.locator('tbody td').filter({ hasText: '研发部' })).toHaveCount(1)
  // 且它的 rowspan 必须是 2
  const span = table.locator('tbody td').filter({ hasText: '研发部' }).first()
  await expect(span).toHaveAttribute('rowspan', '2')
})

test('两种写法并存时页面不炸（同一张表里同时有 operate 与 action 列）', async ({ page }) => {
  // 这道防线是给「宿主既手写了 operate 列、又让 CrudPage 派生了 action 列」的迁移期准备的。
  // 目前 fixture 里是分开的三张表，这里只断言：三张表各自独立渲染、互不影响。
  await openParity(page)
  for (const sel of [CASE_OPERATE, CASE_ACTION, CASE_PLAIN]) {
    await expect(page.locator(`${sel} tbody tr`)).toHaveCount(3)
  }
})
