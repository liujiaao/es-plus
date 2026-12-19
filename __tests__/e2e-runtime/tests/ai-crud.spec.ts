import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, type Page } from '@playwright/test'

/**
 * AI CRUD 工作台（`/#/ai-crud`，主站）—— 两条路径都要在真实浏览器里成立。
 *
 * ## 为什么这一条必须存在
 *
 * 主站的这句承诺是**双路径**的：「没配模型走本地规则引擎（与 CLI 同一实现），配了模型
 * 走 es-plus AI 原生全场景（整页 CRUD + 独立表格/表单/弹窗片段）」。此前这句话只有
 * 单测与静态守卫背书，而它们都看不见三件事：
 *
 *   1. **离线兜底真的出东西**：不填 Key 点预设，预览区要出现 es-crud-page 与产物驱动的
 *      表格，而不是空白/报错；
 *   2. **AI 路径的产物真的到得了预览**：整页配置里的 dialogs 必须在预览里点得开，
 *      片段信封必须渲染成 es-table 而不是被塞进整页 —— 这正是「字段白名单」年代
 *      静默丢掉的能力（见 `scripts/check-preview-parity.mjs` 的选择器侧对照）；
 *   3. **失败不冒充成功**：上游 500 时标签必须变成「规则引擎（AI 回退）」并提示，
 *      不能继续亮着「AI 引擎」。
 *
 * 模型调用一律用 `page.route` 打桩（确定、零成本、不碰真 key）；打桩只替换**上游响应**，
 * 解析 / 校验 / 信封路由 / 生成器 / 预览全部是站点的真代码。
 */

const AI_BASE = 'https://fake-gateway.test/v1'
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
}

/**
 * 可回放案例数直接从 manifest 读（单一真源）：「回放」能选到的条目必须正好是
 * `origin === 'ai'` 且 `replay.kind === 'frozen-config'` 且有冻结配置的那些 ——
 * 只回放模型生成并冻结的配置；origin=config 的手写配置不得混进来（审查报告 §4.1.4）。
 * 写死数字的话，manifest 一更新这里就假红或假绿。
 */
const MANIFEST = JSON.parse(
  readFileSync(join(__dirname, '../../..', 'docs/cases/ai-cases.json'), 'utf8'),
) as { cases: Array<{ origin: string; replay: { kind: string }; artifacts?: { config?: string } }> }
const REPLAYABLE = MANIFEST.cases.filter(
  (c) => c.origin === 'ai' && c.replay.kind === 'frozen-config' && c.artifacts?.config,
).length

// 主站是源码模式（VITE_USE_PROD_PACKAGE=false）下的 vite dev：首屏要现编译
// element-plus / vxe 等重依赖，冷启动一次常超过默认 30s。等待交给断言（会自动重试），
// 这里只把导航的等待条件降到 domcontentloaded，避免把「编译慢」误报成「页面挂了」。
test.setTimeout(120_000)
const gotoCrud = (page: Page) => page.goto('/#/ai-crud', { waitUntil: 'domcontentloaded' })

/** 把上游 chat/completions 换成固定响应（可给 HTTP 状态码来模拟故障）。 */
async function stubModel(page: Page, payload: unknown, status = 200) {
  await page.route('**/v1/chat/completions', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    return route.fulfill({
      status,
      headers: { ...CORS, 'content-type': 'application/json' },
      body: JSON.stringify(
        status === 200
          ? { choices: [{ message: { role: 'assistant', content: JSON.stringify(payload) } }] }
          : { error: { message: 'upstream boom' } },
      ),
    })
  })
}

/** 在设置弹窗里填好网关与 key（key 只留在内存，不落盘）。 */
async function configureAi(page: Page) {
  // P0-1：保存设置前站点会 `GET {base}/models` 探活（防「少写 /v1 → 回退规则引擎」）。
  // 这里必须一并打桩，否则探活打到真实 fake 域名会失败、保存被拦、弹窗不关。
  await page.route('**/v1/models', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: CORS })
    }
    return route.fulfill({
      status: 200,
      headers: { ...CORS, 'content-type': 'application/json' },
      body: JSON.stringify({ object: 'list', data: [] }),
    })
  })
  await page.getByRole('button', { name: 'AI 设置' }).click()
  const dlg = page.locator('.el-dialog:visible')
  await expect(dlg).toBeVisible()
  await dlg.locator('.el-form-item').filter({ hasText: 'API Key' }).locator('input').fill('sk-test')
  await dlg.locator('.el-form-item').filter({ hasText: 'Base URL' }).locator('input').fill(AI_BASE)
  await dlg.getByRole('button', { name: '保存' }).click()
  await expect(dlg).toBeHidden()
}

const previewTab = (page: Page) => page.getByRole('tab', { name: '实时预览' })

test('离线兜底：不配模型也能出整页预览，并如实标注能力边界', async ({ page }) => {
  await gotoCrud(page)

  // 六个离线预设全在（AI-only 的三个此时不该出现 —— 没配模型，点了一定没有产物）
  await expect(page.locator('[data-testid="preset-product-virtual"]')).toBeVisible()
  await expect(page.locator('[data-testid="preset-scene-table"]')).toHaveCount(0)

  await page.locator('[data-testid="preset-product-virtual"]').click()

  // 引擎标签跟**实际走通的路径**：没填 key 就是规则引擎，不是「AI 引擎」
  await expect(page.locator('[data-testid="engine-tag"]')).toHaveText('规则引擎')

  // M-06：生成/预设成功后自动落到预览 —— 用户点一下预设就能看到成品，不必再手动切标签。
  await expect(page.locator('[data-testid="preview-area"]')).toBeVisible()
  await expect(page.locator('[data-testid="preview-area"]')).toContainText('只生成 CRUD 整页')

  // 已知边界来自 shared 的 describeUnrenderedFeatures：virtual + cachePageSelection 两条
  await expect(page.locator('[data-testid="preview-area"]')).toContainText('虚拟滚动')
  await expect(page.locator('[data-testid="preview-area"]')).toContainText('cachePageSelection')

  // 产物驱动预览：es-crud-page 挂的是 mock 接口，5 行假数据要真的渲染出来。
  // 注意 virtual:true 时 el-table 走虚拟滚动的 DOM（不是 el-table__body-wrapper），
  // 所以断言落在**单元格内容**上 —— 这几行的值只有 mock 接口能产生。
  const area = page.locator('[data-testid="preview-area"]')
  await expect(area.getByText('商品名_1', { exact: true })).toBeVisible()
  await expect(area.getByText('商品名_5', { exact: true })).toBeVisible()

  // 仍可切回 Trace；Trace 顶部保留「查看实时预览」主入口（M-06），点一下即可回到成品。
  await page.getByRole('tab', { name: 'Trace' }).click()
  await expect(page.locator('[data-testid="trace-ready"]')).toBeVisible()
  await page.locator('[data-testid="trace-view-preview"]').click()
  await expect(page.locator('[data-testid="preview-area"]')).toBeVisible()

  // 生成代码同样是两文件：离线 wrapper SFC（含模板）+ schema.ts 数据。
  await page.getByRole('tab', { name: '生成代码' }).click()
  const codePanel = page.getByRole('tabpanel', { name: '生成代码' })
  await expect(codePanel.locator('[data-testid="code-file-switcher"] .el-radio-button')).toHaveCount(2)
  await expect(codePanel.locator('.code-panel__pre')).toContainText('<template>')
  // M-06：生成的代码可复制、可下载（复用 CodePanel，不再只能看不能带走）。
  await expect(codePanel.locator('[data-testid="ai-code-copy"]')).toHaveText('复制')
  await expect(codePanel.locator('[data-testid="ai-code-download"]')).toHaveText('下载')
  // 按当前文件名下载（默认第一份是 App.vue）
  const [codeDl] = await Promise.all([
    page.waitForEvent('download'),
    codePanel.locator('[data-testid="ai-code-download"]').click(),
  ])
  expect(codeDl.suggestedFilename()).toBe('App.vue')
})

test('AI 整页：配置里的弹窗真的出现在预览里，点开用的是产物里的标题', async ({ page }) => {
  // 这份配置刻意带上 dialogs / actions / multiSelect —— 都是「字段白名单」年代被吞掉的能力
  await stubModel(page, {
    name: 'product',
    apiUrl: '/api/product',
    fields: [
      { prop: 'name', label: '商品名', formtype: 'Input' },
      { prop: 'stock', label: '库存', formtype: 'InputNumber' },
      { prop: 'status', label: '状态', formtype: 'Select' },
    ],
    actions: ['add', 'edit'],
    dialogs: {
      add: {
        title: '新增商品',
        // formItems 是 DialogConfig 的字段表，formtype 必填（与 fields 同一枚举）
        formItems: [
          { prop: 'name', label: '商品名', formtype: 'Input', required: true },
          { prop: 'stock', label: '库存', formtype: 'InputNumber' },
        ],
      },
    },
    tableOptions: { multiSelect: true, rowkey: 'id' },
  })

  await gotoCrud(page)
  await configureAi(page)
  await page.locator('[data-testid="preset-user-mgmt"]').click()

  await expect(page.locator('[data-testid="engine-tag"]')).toHaveText('AI 引擎')

  // 生成代码必须给出**两个文件**：App.vue（含 `<template>`，即组件模板）+ schema.ts。
  // 只展示 schema.ts 会让人误以为「没有生成组件模板」（2026-12-08 反馈）。
  await page.getByRole('tab', { name: '生成代码' }).click()
  const codePanel = page.getByRole('tabpanel', { name: '生成代码' })
  const codeSwitcher = codePanel.locator('[data-testid="code-file-switcher"]')
  await expect(codeSwitcher).toBeVisible()
  await expect(codeSwitcher.locator('.el-radio-button')).toHaveCount(2)
  await expect(codePanel.locator('.code-panel__pre')).toContainText('<template>')
  await codeSwitcher.locator('.el-radio-button').filter({ hasText: 'schema.ts' }).click()
  await expect(codePanel.locator('.code-panel__pre')).toContainText('pageSchema')

  await previewTab(page).click()
  const area = page.locator('[data-testid="preview-area"]')
  await expect(area.locator('.el-table')).toBeVisible()

  // dialogs.add 来自上游配置 → es-crud-page 渲染出「新增」按钮，点开是「新增商品」
  await area.getByRole('button', { name: '新增', exact: true }).click()
  const dlg = page.locator('.el-dialog:visible').filter({ has: page.locator('.el-form') })
  await expect(dlg).toBeVisible()
  await expect(dlg.locator('.el-dialog__header')).toContainText('新增商品')
  await expect(dlg.locator('.el-form-item').filter({ hasText: '商品名' })).toHaveCount(1)

  // 弹窗是模态的：先关掉（否则遮罩会拦住后面的标签页点击）。
  // 弹窗按钮区同样来自产物（configBtn），这里只用它的「取消」。
  await dlg.getByRole('button', { name: '取消' }).click()
  await expect(dlg).toBeHidden()

  // 预览的 JSON 标签同样是产物本身（宿主拿到的就是这一份）
  await page.getByRole('tab', { name: 'JSON 配置' }).click()
  const jsonPanel = page.getByRole('tabpanel', { name: 'JSON 配置' })
  await expect(jsonPanel.locator('pre')).toContainText('"dialogs"')
  // M-06：JSON 同样可复制/下载（复用 CodePanel）。
  await expect(jsonPanel.locator('[data-testid="ai-json-copy"]')).toBeVisible()
  const [jsonDl] = await Promise.all([
    page.waitForEvent('download'),
    jsonPanel.locator('[data-testid="ai-json-download"]').click(),
  ])
  expect(jsonDl.suggestedFilename()).toBe('config.json')
})

test('AI 片段：表格信封渲染成独立表格，而不是塞进整页 CRUD 预览', async ({ page }) => {
  await stubModel(page, {
    tool: 'generate_table',
    args: {
      apiUrl: '/api/orders',
      fields: [
        { prop: 'orderNo', label: '订单号' },
        { prop: 'customer', label: '客户' },
        { prop: 'amount', label: '金额', formtype: 'InputNumber' },
        { prop: 'status', label: '状态', formtype: 'Select' },
      ],
      tableOptions: { border: true },
    },
  })

  await gotoCrud(page)
  await configureAi(page)

  // 配好模型后 AI-only 片段预设才出现（离线点它只会得到一段无关的 CRUD 整页）
  await page.locator('[data-testid="preset-scene-table"]').click()

  await expect(page.locator('[data-testid="engine-tag"]')).toHaveText('AI 引擎')
  await previewTab(page).click()

  const table = page.locator('[data-testid="fragment-preview-table"]')
  await expect(table).toBeVisible()
  await expect(table.locator('.el-table')).toHaveCount(1)
  // 片段自己的取数链路（es-table 的 httpRequest）→ 假数据真的出来了
  await expect.poll(async () => table.locator('.el-table__row').count()).toBeGreaterThan(0)
  await expect(table).toContainText('订单号')

  // 互斥：片段轮次不能再冒出整页预览（那会让用户以为生成错了）
  await expect(page.locator('[data-testid="preview-area"] .el-crud-page')).toHaveCount(0)

  // 代码标签里就是片段工具产物本身
  await page.getByRole('tab', { name: '生成代码' }).click()
  await expect(page.getByRole('tabpanel', { name: '生成代码' }).locator('pre')).toContainText('<es-table')
})

test('AI 故障：标签变成「规则引擎（AI 回退）」，不冒充 AI 产物', async ({ page }) => {
  await stubModel(page, null, 500)

  await gotoCrud(page)
  await configureAi(page)
  await page.locator('[data-testid="preset-user-mgmt"]').click()

  await expect(page.locator('[data-testid="engine-tag"]')).toHaveText('规则引擎（AI 回退）')
  // 回退不是静默的：常驻横幅必须说明「这一次不是 AI 生成的」+ 具体原因（P0-3）。
  const banner = page.locator('[data-testid="fallback-banner"]')
  await expect(banner).toBeVisible()
  await expect(banner).toContainText('OpenAI 500')
  // 原因也挂在引擎标签的 tooltip 上。这条同时守住 ElTooltip 的按需注册 ——
  // 站点是逐组件注册 Element Plus 的，漏一个 `<el-tooltip>` 会静默变成不渲染的未知标签。
  await page.locator('[data-testid="engine-tag"]').hover()
  await expect(page.locator('.el-popper:visible').filter({ hasText: 'OpenAI 500' })).toBeVisible()

  await previewTab(page).click()
  // 回退产物仍是可用的整页（离线兜底的意义就在这里）
  await expect(page.locator('[data-testid="preview-area"] .el-table')).toBeVisible()
})

/**
 * P0-1：Base URL 配错（网关根地址返回 HTML 而非 JSON API）时，保存必须被拦住 ——
 * 否则一次配置错误会在后面表现成「AI 没理解意图」，2026-12-08 线上即此形态。
 */
test('AI 设置：Base URL 探活失败时禁止保存，并给出 /v1 提示', async ({ page }) => {
  await page.route('**/v1/models', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    return route.fulfill({
      status: 200,
      headers: { ...CORS, 'content-type': 'text/html' },
      body: '<!doctype html><html><body>gateway home</body></html>',
    })
  })
  await gotoCrud(page)
  await page.getByRole('button', { name: 'AI 设置' }).click()
  const dlg = page.locator('.el-dialog:visible')
  await expect(dlg).toBeVisible()
  await dlg.locator('.el-form-item').filter({ hasText: 'API Key' }).locator('input').fill('sk-test')
  await dlg.locator('.el-form-item').filter({ hasText: 'Base URL' }).locator('input').fill(AI_BASE)
  await dlg.getByRole('button', { name: '保存' }).click()

  // 弹窗不关：让用户就地修；错误信息必须指向 /v1
  await expect(dlg).toBeVisible()
  await expect(page.locator('.el-message--error').last()).toContainText('/v1')
})

/**
 * vxe 引擎（AI 产物里真实存在的一条能力）—— 预览必须按产物渲染。
 *
 * `/ai-crud` 刻意不在 vxe 首屏门里（`utils/vxe-loader`：vxe 全量注册是 344 KB gz），
 * 于是 AI 恰好生成 `tableOptions.engine:'vxe'` 时，必须在挂预览前按需加载；
 * 否则 EsTable 会按「未安装 vxe」降级，用户看到的是「生成器丢了引擎」。
 */
test('AI vxe：engine:vxe 的产物在预览里真的用 vxe 渲染', async ({ page }) => {
  await stubModel(page, {
    name: 'deviceLog',
    apiUrl: '/api/device-log',
    fields: [
      { prop: 'code', label: '编码', formtype: 'Input' },
      { prop: 'status', label: '状态', formtype: 'Select' },
    ],
    actions: ['add', 'edit'],
    tableOptions: { engine: 'vxe' },
  })

  await gotoCrud(page)
  await configureAi(page)
  await page.locator('[data-testid="preset-user-mgmt"]').click()

  await expect(page.locator('[data-testid="engine-tag"]')).toHaveText('AI 引擎')

  const area = page.locator('[data-testid="preview-area"]')
  // 生成成功后自动落到预览（M-06）；vxe 在提交前按需加载完，所以预览挂载时就是 vxe 表格。
  await expect(area.locator('.vxe-table')).toBeVisible({ timeout: 20_000 })

  // vxe 真的注册并接手渲染了 —— 不是 EsTable 的「未安装 vxe」降级（那会退回 el-table）
  await expect(area.locator('.el-table')).toHaveCount(0)
})

/**
 * 回放（B6）—— 零 key、零成本的「AI 路径」演示。
 *
 * 线上零 key 的访客原本只能看到规则引擎（只产 CRUD 整页）：片段、多 tab 弹窗、
 * 树表这些「AI 才做得到」的东西根本无法演示。回放把**模型生成的冻结配置（origin=ai）**
 * 喂进同一条 mcpFlow（校验 → 信封路由 → 生成 → 预览），于是：
 *
 *   · 标签必须写「回放（AI 冻结配置）」，不能冒充「AI 引擎」——它不是这一次的模型回答；
 *   · 产物必须过完整管线：预览里能看到录制配置里的弹窗/多选等能力，而不是一张平表；
 *   · 全程不发任何模型请求（这一条由「不填 key 也能跑通」本身证明）。
 */
test('回放：零 key 重放 AI 生成的冻结配置，标签如实标注', async ({ page }) => {
  // 任何模型请求都会让这条测试失败：回放不该碰网络
  let modelCalls = 0
  await page.route('**/chat/completions', async (route) => {
    modelCalls += 1
    return route.abort()
  })

  await gotoCrud(page)
  await page.locator('[data-testid="replay-open"]').click()

  const dlg = page.locator('.el-dialog:visible')
  await expect(dlg).toBeVisible()
  await expect(dlg).toContainText('不需要 API Key')
  // 条目来自 manifest 生成的 registry（仅 origin=ai 且 frozen-config 的冻结配置），不是页面里另写的清单
  const select = dlg.locator('[data-testid="replay-select"]')
  await expect(select).toBeVisible()
  // 录制元数据必须显示（录制日期 / 模型），否则「回放」和「实时」在界面上分不开。
  // 不钉具体模型名：清单顺序或某个案例换模型时，这条不该假红。
  // 它同时证明动态 import 的 registry 已经加载完 —— 等它再数选项，才不会数到空列表。
  await expect(dlg.locator('[data-testid="replay-meta"]')).toContainText('生成于')
  await expect(dlg.locator('[data-testid="replay-meta"]')).toContainText('模型')

  // 可选项数 === manifest 里「AI 生成 + 可机械重放」的案例数
  await select.click()
  await expect(page.locator('.el-select-dropdown__item')).toHaveCount(REPLAYABLE)
  await page.keyboard.press('Enter')

  await dlg.locator('[data-testid="replay-run"]').click()

  await expect(page.locator('[data-testid="engine-tag"]')).toHaveText('回放（AI 冻结配置）')
  // 重放后直接落到预览标签
  await expect(page.locator('[data-testid="preview-area"]')).toBeVisible()

  const area = page.locator('[data-testid="preview-area"]')
  await expect(area.locator('.el-table')).toBeVisible()
  // 录制配置（employee-roster）里有 add/edit/view 三个弹窗 → 按钮必须真的出现
  await expect(area.getByRole('button', { name: '新增', exact: true })).toBeVisible()

  expect(modelCalls).toBe(0)
})

/**
 * 画廊「回放」深链（M-07）：`/ai-crud?replay=<id>` 直接预选并回放该冻结配置。
 * 两种 origin 都要能回放，但标签必须如实：
 *   · employee-roster（origin=ai）→ 回放（AI 冻结配置）
 *   · order-batch（origin=config，手写冻结配置）→ 回放（冻结配置 · 非模型）
 * 全程不碰网络（回放不请求模型）。
 */
test('画廊深链：/ai-crud?replay=<id> 直接回放冻结配置，并按 origin 如实标注', async ({ page }) => {
  let modelCalls = 0
  await page.route('**/chat/completions', async (route) => {
    modelCalls += 1
    return route.abort()
  })

  await page.goto('/#/ai-crud?replay=employee-roster', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid="engine-tag"]')).toHaveText('回放（AI 冻结配置）')
  const area = page.locator('[data-testid="preview-area"]')
  await expect(area).toBeVisible()
  await expect(area.locator('.el-table')).toBeVisible()

  // origin=config：画廊同样标「可机械重放」，深链可回放，但不能说成 AI 冻结配置。
  await page.goto('/#/ai-crud?replay=order-batch', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-testid="engine-tag"]')).toHaveText('回放（冻结配置 · 非模型）')
  await expect(area).toBeVisible()
  await expect(area.locator('.el-table')).toBeVisible()
  // Trace 里写的是「冻结配置」而不是「录制于」—— 不把非模型配置说成模型录制。
  await page.getByRole('tab', { name: 'Trace' }).click()
  const tracePanel = page.getByRole('tabpanel', { name: 'Trace' })
  await expect(tracePanel).toContainText('冻结配置')
  await expect(tracePanel).not.toContainText('录制于')

  expect(modelCalls).toBe(0)
})
