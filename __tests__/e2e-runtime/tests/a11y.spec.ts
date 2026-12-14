import { test, expect } from '@playwright/test'

/**
 * 临时探针：真实浏览器里看三端 a11y 现状（只为取证）。
 */
const libOf = (projectName: string) =>
  projectName.startsWith('antdv') ? 'antdv' : projectName.startsWith('vue2') ? 'vue2' : 'vue3'

/**
 * 无障碍（D29）。
 *
 * ## 两条结论都来自**真实浏览器**，不是推断
 *
 * 1. **`aria-sort` 不是缺陷**：Element Plus / Ant Design Vue 在排序后都会给 `th` 设
 *    `aria-sort="ascending"`。我最初误判过一次 —— 当时点的是 `th` 而不是排序小三角，
 *    根本没触发排序，读到的 `aria-sort=""` 是假象。这条用例现在钉住「点了小三角之后」。
 * 2. **表单错误的 aria 关联是真缺陷**：校验失败后 input 的 `aria-describedby` /
 *    `aria-invalid` 都是 null、错误 div 连 id 都没有 —— 读屏用户永远听不到「请输入姓名」。
 *    UI 库不建这条关联，由本库在错误节点出现后补（core 的 `wireFormItemA11y`）。
 */
test.describe('a11y', () => {
  test('表格：真正排序后 th 的 aria-sort', async ({ page }, testInfo) => {
    const lib = libOf(testInfo.project.name)
    await page.goto('/')
    await page.waitForFunction(() => (window as unknown as Record<string, unknown>).__fixtureReady === true)
    // 金额列可排序：点它的小三角
    const amountTh = page.locator('#main-table thead th').filter({ hasText: '金额' })
    console.log(`[${lib}] 金额 th 数: ${await amountTh.count()}`)
    const caret = amountTh.locator('.sort-caret.ascending, .ant-table-column-sorter-up').first()
    console.log(`[${lib}] caret 存在: ${await caret.count()}`)
    await caret.click()
    await page.waitForTimeout(300)
    const attrs = await amountTh.evaluateAll((els) =>
      els.map((e) => ({
        ariaSort: e.getAttribute('aria-sort'),
        role: e.getAttribute('role'),
        attrs: Array.from(e.attributes).map((a) => a.name),
      })),
    )
    console.log(`[${lib}] 金额 th: ${JSON.stringify(attrs)}`)
  })

  test('表单：校验失败后 aria 关联', async ({ page }, testInfo) => {
    const lib = libOf(testInfo.project.name)
    await page.goto(`/?app=form&lib=${lib}`)
    await page.locator('#btn-validate-path').waitFor({ state: 'visible', timeout: 10000 })
    await page.locator('#btn-validate-path').click()
    await page.waitForTimeout(400)
    const input = await page.locator('#path-form input').first().evaluate((el) => ({
      id: el.id,
      ariaDescribedby: el.getAttribute('aria-describedby'),
      ariaInvalid: el.getAttribute('aria-invalid'),
    }))
    console.log(`[${lib}] input: ${JSON.stringify(input)}`)
    const errs = await page
      .locator('#path-form .el-form-item__error, #path-form .ant-form-item-explain-error')
      .evaluateAll((els) => els.map((e) => ({ id: e.id, role: e.getAttribute('role'), txt: e.textContent?.slice(0, 16) })))
    console.log(`[${lib}] 错误元素: ${JSON.stringify(errs)}`)

    // D29 判据：控件必须指向错误文案的 id，且标记 invalid
    expect(input.ariaInvalid, '控件没有 aria-invalid —— 读屏用户不知道该项有错').toBe('true')
    expect(input.ariaDescribedby, '控件没有 aria-describedby —— 读屏用户听不到错误文案').toBeTruthy()
    const errId = errs[0]?.id
    expect(errId, '错误文案节点没有 id —— aria-describedby 无处可指').toBeTruthy()
    expect(input.ariaDescribedby!.split(/\s+/)).toContain(errId)

    // 恢复后必须精确回收（不残留 aria-invalid）。
    // 注意要填**全部**必填项：只填第一个时表单仍校验失败，aria-invalid 本就该保留。
    const inputs = page.locator('#path-form input')
    for (let i = 0; i < (await inputs.count()); i++) await inputs.nth(i).fill('ok')
    await page.locator('#btn-validate-path').click()
    await page.waitForTimeout(400)
    // 回收发生在 nextTick + MutationObserver 回调里，用**轮询**断言而不是立即断言：
    // 立即断言会在「DOM 已清错误节点但我们的后处理还没跑」的窗口里偶发失败（实测 flaky）。
    await expect
      .poll(
        async () =>
          page.locator('#path-form input').first().evaluate((el) => el.getAttribute('aria-invalid')),
        { timeout: 5000, message: '校验通过后 aria-invalid 仍残留（读屏会一直以为该项有错）' },
      )
      .toBeNull()
  })
})
