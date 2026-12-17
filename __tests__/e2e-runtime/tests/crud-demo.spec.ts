import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, type Page } from '@playwright/test'

/**
 * `/demos/crud` —— 整页 CRUD 完整故事页的真实运行时断言。
 *
 * 这一页的价值是「一份配置 → 能跑、能审、能改、能验」的完整证据链，所以 e2e 不只验
 * 「页面打得开」：
 *
 *   1. **运行区是真的**：<es-crud-page> 由生成器产出的 pageSchema 驱动，列表来自本地
 *      mock（8 条/页、共 14 条），查询 / 新增 / 校验 / 落库 / 删除都真的改内存数据；
 *   2. **代码与数据同源**：页面展示的配置 / 生成物 / patch diff / verify 结果，与
 *      `docs/demos/crud/` 下冻结的产物逐项对上（测试直接读那些产物做断言，不写死常量）；
 *   3. **交互入口可用**：tabs 可切、长代码默认折叠可按需展开、复制写入剪贴板、下载拿到
 *      真实文件名、锚点滚动到位、深链可直达；
 *   4. **链路不断**：AI 来路、三端入口、成本口径都在页面上且链接指向真实站点；
 *   5. **无 console error / pageerror**：站内脚本的错误一律算失败（外部统计脚本的
 *      网络超时不计入，见 trackErrors 的过滤）。
 *
 * 选择器只用公共语义（role=tab / button、Element Plus 的 DOM 约定、页面自己的
 * data-testid）；不断言内部实现细节。
 */

const ROOT = join(__dirname, '../../..')
const readJson = (rel: string) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'))

const provenance = readJson('docs/demos/crud/provenance.json')
const artifactSummary = readJson('docs/demos/crud/generated/artifact-summary.json')
const minimalCheck = readJson('docs/demos/crud/generated/minimal-check.json')
const fieldMatrix = readJson('docs/demos/crud/generated/field-matrix.json')
const hostStates = readJson('docs/demos/crud/generated/host-states.json')
const patch1 = readJson('docs/demos/crud/patch/step1-add-id.json')
const patch2 = readJson('docs/demos/crud/patch/step2-rename.json')
const patchStale = readJson('docs/demos/crud/patch/stale-base.json')
const patchNoChange = readJson('docs/demos/crud/patch/no-change.json')
const verifyPass = readJson('docs/demos/crud/verify/pass.json')
const verifyFail = readJson('docs/demos/crud/verify/fail.json')
const verifyAfter = readJson('docs/demos/crud/verify/after-patch.json')
const aiProvenance = readJson('docs/demos/crud/configs/ai-origin.provenance.json')
const oneConfigDiff = readJson('docs/brand/one-config-diff.json')
const casesMetrics = readJson('docs/cases/cases-metrics.json')

test.setTimeout(120_000)
const gotoApp = (page: Page, hash = '/#/demos/crud') => page.goto(hash, { waitUntil: 'domcontentloaded' })

const rows = (page: Page) =>
  page.locator('.el-table__body-wrapper').first().locator('tbody tr.el-table__row')
const dialog = (page: Page) => page.locator('.el-dialog').filter({ has: page.locator('.el-form') })
const paginationTotal = (page: Page) => page.locator('.el-pagination__total').first()

/**
 * 站内 console error / pageerror 收集。
 *
 * 只忽略两类与页面代码无关的噪音：外部统计脚本（gc.zgo.at）与浏览器资源加载失败
 * （`net::ERR_*` / `Failed to load resource`，通常是外网脚本超时）。站内脚本抛的错
 * （location 指向 localhost:51731 的 console error 或 pageerror）一律收集为失败。
 */
function trackErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const location = msg.location()
    const text = msg.text()
    if (location.url && !location.url.startsWith('http://localhost:51731')) return
    if (/net::ERR_|Failed to load resource/i.test(text)) return
    errors.push(`console: ${text} @ ${location.url || '(unknown)'}`)
  })
  return errors
}

test('加载：Hero / 本地 mock 边界 / 运行区真的渲染 8 行与 14 条总数', async ({ page }) => {
  const errors = trackErrors(page)
  await gotoApp(page)

  await expect(page.locator('h1')).toContainText('整页 CRUD')
  // 边界必须写明：这是本地 mock，不是连了真实后端
  await expect(page.getByTestId('mock-banner')).toContainText('本地 mock，不连真实后端')
  await expect(page.getByTestId('mock-banner')).toContainText('刷新页面恢复 14 条初始数据')

  // 运行区是真实 <es-crud-page>：mock 14 条、pageSize 8（来自产物）
  await expect(rows(page)).toHaveCount(fieldMatrix.stats.pageSize)
  await expect(paginationTotal(page)).toContainText(String(fieldMatrix.stats.mockRows))
  await expect(rows(page).first()).toContainText('林晓')

  // dataOptions + tagType：在职/离职是彩色标签（success / danger），不是纯文本
  const tags = page.locator('.el-table__body-wrapper .el-tag')
  await expect(tags.filter({ hasText: '在职' }).first()).toBeVisible()
  await expect(tags.filter({ hasText: '离职' }).first()).toHaveClass(/el-tag--danger/)

  // 8 个章节 + 页内导航 8 项
  await expect(page.locator('section.demo-section')).toHaveCount(8)
  await expect(page.getByTestId('section-nav').getByRole('link')).toHaveCount(8)
  expect(errors).toEqual([])
})

test('运行区交互：查询走 mock 请求、重置恢复；新增有必填校验并真的落库；删除二次确认', async ({ page }) => {
  const errors = trackErrors(page)
  await gotoApp(page)
  await expect(rows(page)).toHaveCount(fieldMatrix.stats.pageSize)

  // ── 查询：姓名 = 林 → mock 过滤后只剩 1 行 ──
  const nameInput = page.locator('.el-form-item').filter({ hasText: '姓名' }).locator('input').first()
  await nameInput.fill('林')
  await page.getByRole('button', { name: '查询', exact: true }).click()
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page).first()).toContainText('林晓')

  // 重置：回到 8 行 / 14 条
  await page.getByRole('button', { name: '重置', exact: true }).click()
  await expect(rows(page)).toHaveCount(fieldMatrix.stats.pageSize)

  // ── 新增：空表单被必填校验拦住（name / dept 在配置里 required: true）──
  await page.getByRole('button', { name: '新增', exact: true }).click()
  const addDialog = dialog(page)
  await expect(addDialog).toBeVisible()
  await addDialog.getByRole('button', { name: '确定' }).click()
  await expect(addDialog.locator('.el-form-item__error').first()).toBeVisible()

  const items = addDialog.locator('.el-form-item')
  await items.filter({ hasText: '姓名' }).locator('input').fill('测试用户')
  await items.filter({ hasText: '部门' }).locator('.el-select').click()
  // 查询区与弹窗各有一个「部门」下拉（Element Plus 各渲染一份 popper）：只点当前可见的那个
  await page.locator('.el-select-dropdown:visible').getByRole('option', { name: '研发中心' }).click()
  await items.filter({ hasText: '手机号' }).locator('input').fill('13900000000')
  await addDialog.getByRole('button', { name: '确定' }).click()

  // 提示文案来自 mock.handleDialogConfirm；刷新后新行在第一页第一行，总数 +1
  await expect(page.getByText('已新增：测试用户（研发中心）')).toBeVisible()
  await expect(rows(page).first()).toContainText('测试用户')
  await expect(paginationTotal(page)).toContainText(String(fieldMatrix.stats.mockRows + 1))

  // ── 删除：先走 ElMessageBox 二次确认，确认后真的删并刷新 ──
  await rows(page).first().getByRole('button', { name: '删除' }).click()
  const box = page.locator('.el-message-box')
  await expect(box).toBeVisible()
  await box.getByRole('button', { name: /^(确定|OK)$/ }).click()
  await expect(page.getByText('已删除：测试用户（研发中心）')).toBeVisible()
  await expect(paginationTotal(page)).toContainText(String(fieldMatrix.stats.mockRows))
  await expect(rows(page).first()).toContainText('林晓')
  expect(errors).toEqual([])
})

test('配置 tabs：最小 / 完整 / AI 来路切换真实内容；字段矩阵与键盘左右键可用', async ({ page }) => {
  await gotoApp(page)

  // 默认完整配置：就是实跑区挂的那份，生成物里含完整字段
  await expect(page.getByRole('tab', { name: '完整配置' })).toHaveAttribute('aria-selected', 'true')
  const configCode = page.getByTestId('config-code')
  await expect(configCode).toContainText('"name": "UserManageDemo"')
  await expect(configCode).toContainText('"/api/demo/users"')
  await expect(configCode).toContainText('"fields"')

  // 长代码默认折叠：先只展示 PREVIEW 行；点「展开全部」后才出现全文（含分页 / 弹窗）
  const configLines = page.locator('[data-testid="config-code"] .code-line')
  await expect(configLines).toHaveCount(34)
  await page.getByTestId('config-viewer').getByRole('button', { name: /展开全部/ }).click()
  expect(await configLines.count()).toBeGreaterThan(34)
  await expect(configCode).toContainText('"pagination"')
  await expect(configCode).toContainText('"pageSize": 8')
  await expect(configCode).toContainText('"dialogs"')
  await page.getByTestId('config-viewer').getByRole('button', { name: '收起' }).click()
  await expect(configLines).toHaveCount(34)

  // 最小配置：真实 StructuredCrudConfig + 零告警 / 零自动修复的验证结果
  await page.getByRole('tab', { name: '最小配置' }).click()
  await expect(page.getByTestId('config-code')).toContainText('"name": "UserManageMini"')
  const configPanel = page.getByTestId('config-panel')
  await expect(configPanel).toContainText('valid = true')
  await expect(configPanel).toContainText('自动修复 changes = 0')
  await expect(configPanel).toContainText('warnings = 0')
  await expect(configPanel).toContainText(minimalCheck.configHash)
  // 产物里的真实计数（不是测试常量）
  await expect(configPanel).toContainText(`${minimalCheck.generateFromConfig.schema.columns} 列`)

  // AI 来路：独立 AI 案例的冻结配置 + 真实来路字段
  await page.getByRole('tab', { name: 'AI 来路' }).click()
  await expect(page.getByTestId('config-code')).toContainText('"name": "EmployeeRosterManage"')
  await expect(configPanel).toContainText('AI 生成')
  await expect(configPanel).toContainText(aiProvenance.provenance.model)
  await expect(configPanel).toContainText(aiProvenance.provenance.generatedAt)
  await expect(configPanel).toContainText('可机械重放（冻结配置）')
  await expect(page.getByTestId('config-code')).toContainText('"employeeNo"')

  // 字段矩阵：5 行字段，弹窗列直接来自 config.dialogs[*].formItems
  await expect(page.getByTestId('field-matrix').locator('tbody tr')).toHaveCount(fieldMatrix.fields.length)
  await expect(page.getByTestId('field-matrix')).toContainText('createTime')
  await expect(page.getByTestId('field-matrix')).toContainText('add / edit')

  // 键盘：← → Home End 在 tablist 里移动并选中
  await page.getByRole('tab', { name: '最小配置' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: '完整配置' })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('End')
  await expect(page.getByRole('tab', { name: 'AI 来路' })).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Home')
  await expect(page.getByRole('tab', { name: '最小配置' })).toHaveAttribute('aria-selected', 'true')
})

test('生成物 tabs：Page.vue / CrudPageSchema / CrudPageIR / artifact@3 / host 都是真实产物', async ({ page }) => {
  await gotoApp(page)
  const artifactCode = page.getByTestId('artifact-code')

  // Page.vue：生成 SFC（包装层），来自 artifact.files；默认折叠，展开后可见动作请求表
  await expect(page.getByRole('tab', { name: 'Page.vue' })).toHaveAttribute('aria-selected', 'true')
  await expect(artifactCode).toContainText('<es-crud-page')
  await expect(artifactCode).toContainText('fetchData')
  await page.getByTestId('artifact-viewer').getByRole('button', { name: /展开全部/ }).click()
  await expect(artifactCode).toContainText('ACTION_REQUESTS')
  await expect(artifactCode).toContainText('handleDialogConfirm')

  // CrudPageSchema：长 JSON 默认只展示 34 行，可展开；columns / __esPlusSource 只在全文里
  await page.getByRole('tab', { name: 'CrudPageSchema' }).click()
  await expect(artifactCode).toContainText('"formItems"')
  const artifactLines = page.locator('[data-testid="artifact-code"] .code-line')
  await expect(artifactLines).toHaveCount(34)
  await page.getByTestId('artifact-viewer').getByRole('button', { name: /展开全部/ }).click()
  expect(await artifactLines.count()).toBeGreaterThan(100)
  await expect(artifactCode).toContainText('"columns"')
  await expect(artifactCode).toContainText('"__esPlusSource"')

  // CrudPageIR：read_page 回读的投影（data.list / data.write + 字段 + 弹窗）
  await page.getByRole('tab', { name: 'CrudPageIR' }).click()
  await expect(artifactCode).toContainText('"contract": "es-plus.crud@4"')
  await expect(artifactCode).toContainText('"data"')
  await expect(artifactCode).toContainText('"/api/demo/users"')
  await expect(page.getByTestId('artifact-panel')).toContainText('lossy 0')
  await expect(page.getByTestId('artifact-panel')).toContainText('IR 投影损失')
  await expect(page.getByTestId('artifact-panel')).toContainText('__esPlusSource')

  // artifact@3：展示摘要，指纹来自真实信封；下载按钮给的是完整信封
  await page.getByRole('tab', { name: 'artifact@3' }).click()
  await expect(artifactCode).toContainText(artifactSummary.fingerprint)
  await expect(artifactCode).toContainText('"contract": "es-plus.artifact@3"')
  await page.getByTestId('artifact-viewer').getByRole('button', { name: /展开全部/ }).click()
  await expect(artifactCode).toContainText('"files"')
  await expect(artifactCode).toContainText(artifactSummary.files[0].sha256)
  await expect(artifactCode).toContainText('"capability"')
  await expect(artifactCode).toContainText('"ok": true')

  // host：归属 / next / verify / budget
  await page.getByRole('tab', { name: 'host' }).click()
  await expect(artifactCode).toContainText('"contract": "esplus.host@1"')
  await expect(artifactCode).toContainText('"patch_config"')
  await page.getByTestId('artifact-viewer').getByRole('button', { name: /展开全部/ }).click()
  await expect(artifactCode).toContainText('"next"')
  await expect(artifactCode).toContainText('"read_page"')
  await expect(artifactCode).toContainText('"verify_artifact"')
  await expect(artifactCode).toContainText('"budget"')
  await expect(page.getByTestId('artifact-panel')).toContainText('read_page → verify_artifact')
})

test('改一次 + verify：$id → rename 的 fieldDiff.renamed、stale-base、no-change、host 轨迹与 verify 结果都来自真实产物', async ({ page }) => {
  await gotoApp(page)

  // ── 第 1 步：补 $id（真实 patch_config 结果）──
  const step1 = page.getByTestId('patch-step1')
  await expect(step1).toContainText('$id')
  await expect(step1).toContainText(patch1.result.baseHash)
  await expect(step1).toContainText(patch1.result.nextHash)
  await expect(page.getByTestId('step1-ops-code')).toContainText('/config/fields/1/$id')
  await expect(page.getByTestId('step1-ops-code')).toContainText('f-dept')
  await expect(page.getByTestId('step1-ops-code')).toContainText('"op": "add"')

  // ── 第 2 步：rename prop；fieldDiff.renamed 必须按 $id 报出 dept → department ──
  const rename = page.getByTestId('patch-rename')
  await expect(rename).toBeVisible()
  await expect(rename).toContainText('fieldDiff.renamed')
  const renameRow = patch2.result.fieldDiff.renamed[0]
  await expect(rename).toContainText(renameRow.$id)
  await expect(rename).toContainText(renameRow.from)
  await expect(rename).toContainText(renameRow.to)
  await expect(rename).toContainText(patch2.result.baseHash)
  await expect(rename).toContainText(patch2.result.nextHash)
  await expect(rename).toContainText('added 0')
  await expect(rename).toContainText('removed 0')
  await expect(page.getByTestId('step2-ops-code')).toContainText('"op": "replace"')
  await expect(page.getByTestId('step2-ops-code')).toContainText('department')

  // ── stale-base：拿旧 baseHash 打补丁 → rejected，且在页面上能看到 error code / 哈希 / 不返回 config ──
  const stale = page.getByTestId('patch-stale')
  await expect(stale).toContainText('stale-base')
  await expect(stale).toContainText(patchStale.result.error.code)
  await expect(stale).toContainText(patchStale.receivedBaseHash)
  await expect(stale).toContainText(patchStale.currentBaseHash)
  await expect(stale).toContainText('baseHash 不匹配')
  await expect(stale).toContainText('hasConfig = false')

  // ── no-change：同一份补丁重放 → nextHash 不变、op 数为 0 ──
  const noChange = page.getByTestId('patch-nochange')
  await expect(noChange).toContainText('no-change')
  await expect(noChange).toContainText(patchNoChange.result.nextHash)
  await expect(noChange).toContainText('nextHash === baseHash')
  await expect(noChange).toContainText('相同')

  // ── 改完重新生成 + verify：列 / 弹窗 / IR 都改名，verify 仍通过 ──
  const regen = page.getByTestId('patch-regenerate')
  await expect(regen).toContainText('department')
  await expect(regen).toContainText('f-dept')
  await expect(regen).toContainText('warnings = 0')
  await expect(regen).toContainText(String(verifyAfter.result.passed))

  // ── host 状态机：draft → validated → generated → read → patched → verified；非法迁移抛错 ──
  const trail = page.getByTestId('host-trail')
  await expect(trail).toContainText('draft')
  await expect(trail).toContainText('validated')
  await expect(trail).toContainText('patched')
  await expect(trail).toContainText(hostStates.final)
  await expect(trail).toContainText('抛错')
  for (const state of hostStates.states) await expect(trail).toContainText(state)

  // ── verify：通过卡片逐项来自 verify/pass.json ──
  const pass = page.getByTestId('verify-pass')
  await expect(pass).toContainText(`passed = ${verifyPass.result.passed}`)
  for (const check of verifyPass.result.checks) await expect(pass).toContainText(check.id)
  await expect(pass).toContainText('未提供 compileLog（跳过编译日志扫描）')
  await expect(pass).toContainText('verify 不运行编译器')

  // ── verify 失败样例：compileLog 命中 TS 错误；这是构造样例，必须写明 ──
  const fail = page.getByTestId('verify-fail')
  await expect(fail).toContainText(`passed = ${verifyFail.result.passed}`)
  await expect(fail).toContainText(verifyFail.compileLog)
  await expect(fail).toContainText('compileLog.clean')
  await expect(fail).toContainText('构造的样例')
  for (const failure of verifyFail.result.failures) await expect(fail).toContainText(failure)

  // 改后 verify 的结果在页面尾部可见，且与文件一致
  await expect(page.getByText(`passed = ${verifyAfter.result.passed}`).last()).toBeVisible()
})

test('复制 / 下载 / 锚点与深链 / 三端与成本链接 / 无站内 console error', async ({ page, context }) => {
  const errors = trackErrors(page)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await gotoApp(page)
  await expect(rows(page)).toHaveCount(fieldMatrix.stats.pageSize)

  // ── 复制：点「复制」写入剪贴板（内容是真实 full config，不是占位）──
  const configViewer = page.getByTestId('config-viewer')
  await configViewer.getByRole('button', { name: '复制', exact: true }).click()
  await expect(configViewer.getByRole('button', { name: '已复制' })).toBeVisible()
  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboard).toContain('"name": "UserManageDemo"')
  expect(clipboard).toContain('"/api/demo/users"')

  // ── 下载：配置、Page.vue、完整 artifact@3 信封都给出真实文件名 ──
  const [configDownload] = await Promise.all([
    page.waitForEvent('download'),
    configViewer.getByRole('button', { name: '下载', exact: true }).click(),
  ])
  expect(configDownload.suggestedFilename()).toBe('full.config.json')

  await page.getByRole('tab', { name: 'Page.vue' }).click()
  const artifactViewer = page.getByTestId('artifact-viewer')
  const [pageDownload] = await Promise.all([
    page.waitForEvent('download'),
    artifactViewer.getByRole('button', { name: '下载', exact: true }).click(),
  ])
  expect(pageDownload.suggestedFilename()).toBe('Page.vue')

  await page.getByRole('tab', { name: 'artifact@3' }).click()
  const [envelopeDownload] = await Promise.all([
    page.waitForEvent('download'),
    artifactViewer.getByRole('button', { name: '下载', exact: true }).click(),
  ])
  expect(envelopeDownload.suggestedFilename()).toBe('crud-page.artifact.json')

  // ── 锚点：Hero CTA 滚到 #run 并更新深链；页内导航滚到 #patch ──
  await page.getByRole('link', { name: '运行页面', exact: true }).click()
  await expect(page.locator('#run')).toBeInViewport()
  expect(page.url()).toContain('#/demos/crud#run')

  await page.getByTestId('section-nav').getByRole('link', { name: '4 改一次 + verify' }).click()
  await expect(page.locator('#patch')).toBeInViewport()
  expect(page.url()).toContain('#/demos/crud#patch')

  // 深链直达：带 hash 进入页面时自动落到目标章节（hash 路由下不能靠默认锚点）
  await gotoApp(page, '/#/demos/crud#ai-origin')
  await expect(page.locator('#ai-origin')).toBeInViewport()

  // ── AI 来路链接 ──
  const aiSection = page.locator('#ai-origin')
  await expect(aiSection.locator('a[href*="/ai-generated"]').first()).toBeVisible()
  await expect(aiSection.locator('a[href*="/ai-gallery"]').first()).toBeVisible()
  await expect(aiSection.locator('a[href*="/ai-crud"]').first()).toBeVisible()
  await expect(aiSection).toContainText('MCP')
  await expect(aiSection).toContainText('detect_project_target')
  await expect(aiSection).toContainText('generate_scene')
  await expect(aiSection).toContainText('read_page')
  await expect(aiSection).toContainText('patch_config')
  await expect(aiSection).toContainText('verify_artifact')
  // AI 来路三张卡：独立案例与「不可重放」必须如实出现
  await expect(aiSection).toContainText('不可重放')
  await expect(aiSection).toContainText('不把员工花名册说成用户管理的 AI 版')

  // ── 三端：实拍 3 张 + 三站入口链接（es-pc / es-eui 的真实路由）──
  const tri = page.locator('#tri')
  await tri.scrollIntoViewIfNeeded()
  await expect(tri.locator('img')).toHaveCount(3)
  // 懒加载图片：滚到可见后等三张都真的解码成功（naturalWidth > 0）
  await expect
    .poll(async () => tri.locator('img').evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).naturalWidth)), {
      timeout: 15_000,
    })
    .toEqual([expect.any(Number), expect.any(Number), expect.any(Number)])
  const imageWidths = await tri.locator('img').evaluateAll((imgs) => imgs.map((img) => (img as HTMLImageElement).naturalWidth))
  for (const width of imageWidths) expect(width).toBeGreaterThan(0)
  await expect(tri).toContainText('一致的是什么')
  await expect(tri).toContainText('不一致的是什么')
  await expect(tri.locator('a[href="https://antdv.esplus-ai.com/#/es-crud-page"]')).toHaveCount(1)
  await expect(tri.locator('a[href="https://esui.esplus-ai.com/#/component/escrudpage"]')).toHaveCount(1)
  await expect(tri.locator('a[href="https://antdv.esplus-ai.com/#/ai-gallery/employee-roster"]')).toHaveCount(1)
  await expect(tri.locator('a[href="https://esui.esplus-ai.com/#/ai-gallery/employee-roster"]')).toHaveCount(1)
  await expect(tri).toContainText('本页的用户管理只在主站运行')

  // ── 成本与边界：数字从单源产物读出（76.5 / 40.4 / +19.4 反例），不是手写 ──
  const cost = page.locator('#cost')
  await expect(cost).toContainText(`−${oneConfigDiff.metrics.markupPlusGlue.reduction}%`)
  await expect(cost).toContainText(`−${oneConfigDiff.metrics.wholeFile.reduction}%`)
  const statusScenario = casesMetrics.scenarios.find((scenario: { id: string }) => scenario.id === 'status-column')
  await expect(page.getByTestId('counterexample')).toContainText('+19.4%')
  await expect(page.getByTestId('counterexample')).toContainText(`${statusScenario.native.lines} → ${statusScenario.es.lines}`)
  await expect(cost).toContainText('不连真实后端')

  // ── 证据卡：冻结产物数与交叉校验数来自 provenance / manifest ──
  const evidence = page.getByTestId('evidence')
  const manifest = readJson('docs/demos/crud/manifest.json')
  await expect(evidence).toContainText(`${manifest.count} 个冻结产物`)
  await expect(evidence).toContainText(`${provenance.crossChecks.length} 项交叉校验`)
  await expect(evidence).toContainText(provenance.commands.check)

  expect(errors).toEqual([])
})
