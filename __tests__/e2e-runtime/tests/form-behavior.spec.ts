import { test, expect } from '@playwright/test'

/**
 * 表单控件行为断言（Wave 3·C3）。
 *
 * 静态契约（`check-renderer-parity`）只能断言「键绑到了哪个组件」；
 * 这些用例断言「属性真的到达了 DOM 并生效」—— 正是 antdv `clearable → allowClear`、
 * `filterable → showSearch` 这类映射失效时唯一能抓住的层。
 *
 * 共用表格 fixture 的 dev server：`/?app=form&lib=vue3|antdv`。
 */
const libOf = (projectName: string) =>
  projectName.startsWith('antdv') ? 'antdv' : projectName.startsWith('vue2') ? 'vue2' : 'vue3'

test.describe('form control behavior', () => {
  test('clearable: 清除图标出现且能清空 model', async ({ page }, testInfo) => {
    const lib = libOf(testInfo.project.name)
    await page.goto(`/?app=form&lib=${lib}`)
    await expect(page.getByTestId('form-lib')).toHaveText(lib)

    const input = page.locator('input[placeholder="请输入姓名"]')
    await expect(input).toHaveAttribute('placeholder', '请输入姓名')
    await input.fill('张三')

    const clear = lib === 'antdv'
      ? page.locator('.ant-input-clear-icon')
      : page.locator('.el-input__clear')
    await input.hover()
    await expect(clear.first()).toBeVisible()
    await clear.first().click()

    await expect(input).toHaveValue('')
    await expect(page.getByTestId('form-model')).toContainText('"name":""')
  })

  test('filterable: 输入关键字后选项被过滤', async ({ page }, testInfo) => {
    const lib = libOf(testInfo.project.name)
    await page.goto(`/?app=form&lib=${lib}`)

    const select = lib === 'antdv' ? page.locator('.ant-select').first() : page.locator('.el-select').first()
    await select.click()

    const option = lib === 'antdv' ? '.ant-select-item-option' : '.el-select-dropdown__item'
    await expect(page.locator(option).first()).toBeVisible()
    await expect(page.locator(`${option}:visible`)).toHaveCount(3)

    // 关键字必须输入到 select 的搜索框里（select 有覆盖层，click 会被拦截；
    // focus + 逐字输入对 EP / ADV 都稳定，也最接近真实用户操作）。
    const search = lib === 'antdv'
      ? page.locator('.ant-select-selection-search-input').first()
      : page.locator('.el-select input').first()
    await search.focus()
    await search.pressSequentially('北')

    await expect(page.locator(`${option}:visible`)).toHaveCount(1)
    await expect(page.locator(`${option}:visible`).first()).toHaveText('北京')
  })

  test('disabled: 只读控件不可编辑', async ({ page }, testInfo) => {
    const lib = libOf(testInfo.project.name)
    await page.goto(`/?app=form&lib=${lib}`)

    const code = page.locator('input[placeholder="只读编码"]')
    await expect(code).toBeDisabled()
    await expect(page.getByTestId('form-model')).toContainText('"code":""')
  })
})

test.describe('submit 管道（configBtn key=submit，P0-2b-2）', () => {
  test('必填未填只发 invalid；填好后发 submit（真实校验，三端）', async ({ page }, testInfo) => {
    const lib = libOf(testInfo.project.name)
    await page.goto(`/?app=form&lib=${lib}`)

    const form = page.locator('#submit-form')
    // 注意：Ant Design Vue 会在两个中文字之间自动插空格（提交 → 提 交），
    // 三端用正则匹配，别写死连续字符串。
    const btn = form.locator('button', { hasText: /提\s*交/ })
    const events = page.getByTestId('submit-events')

    // 1) 必填未填：真实表单校验失败 → invalid，且**不发** submit
    await btn.click()
    await expect(events).toContainText('"invalid"')
    await expect(events).not.toContainText('"submit:')

    // 2) 填好后再点：校验通过 → submit（含当前 model）
    await form.locator('input[placeholder="请输入标题"]').fill('测试标题')
    await btn.click()
    await expect(events).toContainText('"submit:')
    await expect(events).toContainText('测试标题')
  })
})
