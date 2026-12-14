import { test, expect } from '@playwright/test'

/**
 * D2 / D11 的真实浏览器判据。
 *
 * 这两条在审计里分别是「严重」与「推断」：
 *   · D2：vue3 / antdv 的 Upload **不给默认触发器**，于是 `formtype: 'Upload'`
 *     渲染成一个看不见、点不到的控件（vue2 一直有默认「选择文件」，三端因此不一致）。
 *   · D11：数组路径 `a[0].b` 的校验在 vue3/vue2 静默失效（审计标注为【推断】）。
 *
 * 为什么必须在这一层：happy-dom 里 EP 的表单字段注册不可靠 —— 我先后两次用单测探测，
 * 一次因 `wrapper.vm.validate` 不存在把 TypeError 当成「拦住了」（假阳性），一次连
 * 扁平字段都不校验（假阴性）。这类「探针本身坏了」的情况正是 Tier 2 存在的理由。
 *
 * **D11 的结论（实测）：两端都不成立。** 断言校验必须用**用户可见的东西**（错误文案），
 * 而不是 reject 载荷的键名 —— EP 的 reject 载荷是 `{errorFields,outOfDate,values}`，
 * ADV 是另一个形状，拿键名当判据只会测到实现细节。
 */
const libOf = (projectName: string) =>
  projectName.startsWith('antdv') ? 'antdv' : projectName.startsWith('vue2') ? 'vue2' : 'vue3'

test.describe('D2 / D11 真实浏览器判据', () => {
  test("D2: formtype:'Upload' 不给 triggerRender 时仍有可点击的默认触发器", async ({ page }, testInfo) => {
    const lib = libOf(testInfo.project.name)
    await page.goto(`/?app=form&lib=${lib}`)

    const uploadForm = page.locator('#upload-form')
    await expect(uploadForm).toBeVisible()

    // 触发区必须是一个**可见且可点击**的元素，通常就是默认按钮
    const trigger = uploadForm.locator('button, .el-upload, .ant-upload')
    await expect(trigger.first()).toBeVisible()
    // 并且它真的能点（disabled / 0×0 覆盖层都会让 click 失败）
    await expect(trigger.first()).toBeEnabled()
  })

  test('D11: 点路径与数组路径的必填校验都生效', async ({ page }, testInfo) => {
    const lib = libOf(testInfo.project.name)
    await page.goto(`/?app=form&lib=${lib}`)

    await page.locator('#btn-validate-path').click()
    const result = page.getByTestId('path-validate-result')

    // 1) validate() 必须 reject（而不是按「校验通过」返回）
    await expect(result).toContainText('REJECTED')

    // 2) 两条错误文案必须真的出现在页面上 —— 这是用户能看见的证据，
    //    也是「字段能输入但校验永远通过」这个失效模式唯一可靠的判据。
    const pathForm = page.locator('#path-form')
    await expect(pathForm).toContainText('请输入姓名')
    await expect(pathForm).toContainText('请输入编码')
  })
})
