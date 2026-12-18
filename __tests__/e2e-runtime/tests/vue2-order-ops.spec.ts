import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, type Page } from '@playwright/test'

/**
 * Tier 2 运行时 E2E —— **Vue 2.7 生成组合页（composition@4 / OrderOps）真挂载**
 * ─────────────────────────────────────────────────────────────────────────────
 * 对象：`__tests__/e2e-runtime/vue2`（真实 Vue 2.7.16 + 真实 Element UI + 真实
 * `@es-plus/vue2` dist）里挂载的**真实生成产物**：
 *
 *   真实 generate_composition({ target:'vue2', 所有 fragment intent target:'vue2',
 *   typescript:false })
 *     → Page.vue + filters.vue + orders.vue + edit.vue
 *     → scripts/gen-composition-page.mjs 落盘（webServer 启动前；不手抄）
 *     → order-ops.html 挂载（OrderOpsApp → OrderOpsHost → Page.vue）
 *
 * 为什么这条 spec 必须存在：
 *   - 生成器曾经产出「无 components 注册」的 vue2 Options API 页面 → Vue 2 把
 *     `<filters>/<orders>/<edit>/<hostchart>` 当未知标签，页面只剩空壳（生产构建不报错）。
 *     本 spec 用**真实 DOM**断言 6 行表格/查询表单/弹窗/宿主图表都渲染出来，并静态断言
 *     Page.vue 的 `components:` 注册覆盖全部 import 的组件。
 *   - Vue 2.7 实测通过条件：JS 输出（或夹具 TS）+ components 修复；2.7 原生 ref 不需要
 *     `@vue/composition-api` shim。这里走 `typescript:false`（JS 变体），与 2.6 映射路径
 *     共用同一份产物形状。
 *   - 断言交互：初始 6 行 GET、查询「云启」→ 2 行、重置 → 6 行、pending 行编辑
 *     guard 放行 → 弹窗 → 改客户 → PUT + 关闭 + 表格 refresh、processing 行编辑 guard
 *     拦截、刷新图表 → HostChart.refresh 计数 +1、图表 emit → 页面事件
 *     `chart-point-click`、卸载后全局 httpRequest 请求栈恢复。
 *
 * 运行：
 *   npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=vue2 vue2-order-ops.spec.ts
 *
 * 命名说明：`vue2-order-ops.spec.ts` 不含 `vue2` project `testIgnore` 里的 `composition`
 * 等子串，因此无需放宽/改动 ignore 规则。
 */

const ROOT = join(__dirname, '../../..')
const GEN_DIR = join(ROOT, '__tests__/e2e-runtime/vue2/src/generated-composition')

const rows = (page: Page) => page.locator('[data-region="orders"] .el-table__body-wrapper tbody tr.el-table__row')
const fixedRow = (page: Page, orderNo: string) =>
  page.locator('.el-table__fixed-right tbody tr.el-table__row').filter({ hasText: orderNo })
const visibleDialog = (page: Page) => page.locator('.el-dialog:visible')
const probeResult = (page: Page) => page.locator('[data-testid="probe-result"]')

interface OpsRequestEntry {
  method: string
  url: string
  query: string
  data?: Record<string, unknown>
}
interface OpsState {
  stackDepth: number
  fallbackCalls: number
  listCalls: number
  updateCalls: number
  requests: OpsRequestEntry[]
}
/** 读 fixture 挂在 window 上的请求栈状态（真实对象引用，随请求更新）。 */
const hostState = (page: Page): Promise<OpsState> =>
  page.evaluate(() => JSON.parse(JSON.stringify((window as any).__orderOpsHost.state)))
const hostVueVersion = (page: Page): Promise<string> =>
  page.evaluate(() => String((window as any).__orderOpsHost?.vueVersion ?? ''))

let errors: string[] = []

/**
 * 收集页面错误：pageerror 一律算；console.error 排除外部统计（本 fixture 不引外部脚本，
 * 过滤条件沿用仓库其它 e2e 的约定，避免未来引入统计脚本时误伤）。
 */
test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = msg.text()
    if (/ERR_|GoatCounter|zgo\.at/i.test(text)) return
    errors.push(`console.error: ${text}`)
  })

  await page.goto('/order-ops.html', { waitUntil: 'domcontentloaded' })
  // 生成页挂载 + 首屏自动 GET 完成：后续用例的请求计数才有稳定基线。
  await expect(page.locator('.es-composed-page')).toBeVisible()
  await expect(page.locator('[data-testid="generated-page-host"]')).toBeVisible()
  await expect(rows(page)).toHaveCount(6)
})

async function expectClean(page: Page) {
  const unhandled = await page.evaluate(() => ((window as any).__unhandled ?? []) as string[])
  expect(unhandled, '生成页不应制造 unhandled promise rejection').toEqual([])
  expect(errors, errors.slice(0, 3).join(' | ')).toEqual([])
}

test('生成页真实挂载：Page.vue 含 components 注册且片段/宿主组件渲染为真实组件（非未知标签）；初始 6 行来自 GET', async ({
  page,
}) => {
  // ── 1) 产物身份：由真实 generate_composition 落盘、Page 含 components、无手改 ──
  const manifest = JSON.parse(readFileSync(join(GEN_DIR, 'manifest.json'), 'utf8')) as {
    tool: string
    contract: string
    target: string
    typescript: boolean
    fingerprint: string
    components: string[]
    files: Array<{ path: string; sha256: string }>
    intent: { target: string; nodes: Array<{ id: string; kind: string; intent?: { target?: string; typescript?: boolean } }> }
  }
  expect(manifest.tool).toBe('generate_composition')
  expect(manifest.contract).toBe('es-plus.composition@4')
  expect(manifest.target).toBe('vue2')
  expect(manifest.typescript).toBe(false)
  expect(manifest.components).toEqual(['Filters', 'Orders', 'Edit', 'HostChart'])
  // 入参：页面 + 所有 fragment intent 显式 target=vue2 + typescript:false。
  expect(manifest.intent.target).toBe('vue2')
  for (const n of manifest.intent.nodes.filter((x) => x.kind === 'fragment')) {
    expect(n.intent?.target, `节点 ${n.id} 的 intent.target`).toBe('vue2')
    expect(n.intent?.typescript, `节点 ${n.id} 的 intent.typescript`).toBe(false)
  }

  // 落盘文件 = manifest 记录的哈希（证明磁盘上的产物不是手改/手抄的）。
  const pageSource = readFileSync(join(GEN_DIR, 'Page.vue'), 'utf8')
  for (const f of manifest.files) {
    const text = readFileSync(join(GEN_DIR, f.path), 'utf8')
    expect(createHash('sha256').update(text, 'utf8').digest('hex'), `${f.path} 与生成记录不一致`).toBe(f.sha256)
  }
  // Page.vue 的 components 注册覆盖全部 import 的组件 —— 没有它 Vue 2 会把它们当未知标签。
  expect(pageSource).toContain('// __esPlusCompositionSource:')
  expect(pageSource).toMatch(/components:\s*\{\s*Filters,\s*Orders,\s*Edit,\s*HostChart\s*\}/)
  for (const imp of [
    "import Filters from './filters.vue'",
    "import Orders from './orders.vue'",
    "import Edit from './edit.vue'",
    "import HostChart from '@/components/composition/HostChart.vue'",
  ]) {
    expect(pageSource).toContain(imp)
  }
  // JS 变体：全部产物无 `<script lang="ts">`。
  for (const f of manifest.files) {
    expect(readFileSync(join(GEN_DIR, f.path), 'utf8'), `${f.path} 不应是 TS 脚本`).not.toMatch(/<script[^>]*\blang=["']ts["']/)
  }

  // ── 2) 真实渲染：不是未知自定义标签，而是 Element UI 表格/表单/弹窗 + 宿主图表 ──
  // 2.7.16 真宿主（页面运行时从 Vue.version 读）。
  expect(await hostVueVersion(page)).toBe('2.7.16')

  // 未知标签守卫：未注册时 Vue 2 会把 <filters>/<orders>/<edit>/<hostchart> 留在 DOM 里。
  for (const tag of ['filters', 'orders', 'edit', 'hostchart']) {
    await expect(page.locator(tag), `未知标签 <${tag}> 不应出现在 DOM（components 注册失效）`).toHaveCount(0)
  }
  await expect(page.locator('.es-composed-page')).toHaveClass(/es-composed-page/)
  await expect(page.locator('.es-tabs-nav button[role="tab"]')).toHaveCount(2)
  await expect(page.locator('[data-region="orders"]')).toBeVisible()

  // 表格：6 行 + 真实 Element UI 结构 + 行操作按钮；查询表单：2 个字段 + 查询/重置。
  await expect(page.locator('[data-region="orders"] .el-table')).toBeVisible()
  await expect(rows(page)).toHaveCount(6)
  await expect(rows(page).first()).toContainText('SO-2026-1001')
  await expect(rows(page).filter({ hasText: '杭州云启科技' })).toHaveCount(2)
  await expect(page.getByRole('button', { name: '编辑' })).toHaveCount(6)
  await expect(page.getByRole('button', { name: '刷新图表' })).toHaveCount(6)
  for (const label of ['关键词', '状态']) {
    await expect(page.locator('.el-form-item__label', { hasText: label }).first()).toBeVisible()
  }
  await expect(page.getByRole('button', { name: '查询' })).toBeVisible()
  await expect(page.getByRole('button', { name: '重置' })).toBeVisible()

  // 弹窗：已挂载（隐藏态）；宿主图表：已挂载（insight tab 隐藏态）且 refresh 计数为 0。
  await expect(page.locator('.el-dialog')).toHaveCount(1)
  await expect(page.locator('.el-dialog:visible')).toHaveCount(0)
  await expect(page.locator('[data-testid="host-chart"]')).toHaveCount(1)
  await expect(page.locator('[data-testid="chart-refreshes"]')).toHaveText('refreshes: 0')

  // ── 3) 首屏只有一次 GET（来自生成表格），无 PUT ──
  const state = await hostState(page)
  expect(state.listCalls).toBe(1)
  expect(state.updateCalls).toBe(0)
  expect(state.requests).toHaveLength(1)
  expect(state.requests[0]).toMatchObject({ method: 'GET', url: '/api/demo/ops-orders' })
  expect(await page.locator('[data-testid="request-log"] li').allTextContents()).toEqual([
    'GET /api/demo/ops-orders?pageIndex=1&pageSize=10',
  ])
  await expect(page.locator('[data-testid="request-count"]')).toHaveText('1')

  await expectClean(page)
})

test('查询「云启」→ reload 为 2 行；重置 → 回 6 行', async ({ page }) => {
  // 初始 6 行（beforeEach 已断言）；查询参数由 filters 的 query 事件经生成页 wire 传给
  // orders.reload(model) → httpRequest 顶部/ formParams 带 keyword。
  await page.locator('.el-form-item', { hasText: '关键词' }).locator('input').first().fill('云启')
  await page.getByRole('button', { name: '查询' }).click()

  await expect(rows(page)).toHaveCount(2)
  for (const text of await rows(page).allTextContents()) expect(text).toContain('云启')

  let state = await hostState(page)
  expect(state.listCalls).toBe(2)
  expect(state.updateCalls).toBe(0)
  expect(state.requests).toHaveLength(2)
  expect(state.requests[1].method).toBe('GET')
  expect(state.requests[1].url).toBe('/api/demo/ops-orders')
  expect(state.requests[1].query).toContain('keyword=云启')
  // 请求日志也在宿主面板里显示（页面可观测，不只存在 window 上）。
  await expect(page.locator('[data-testid="request-log"] li')).toHaveCount(2)
  await expect(page.locator('[data-testid="request-log"] li').nth(1)).toContainText('keyword=云启')

  // 重置：reload('') → 无 keyword → 回全量 6 行。
  await page.getByRole('button', { name: '重置' }).click()
  await expect(rows(page)).toHaveCount(6)
  await expect(rows(page).filter({ hasText: '上海沐石贸易' })).toHaveCount(1)

  state = await hostState(page)
  expect(state.listCalls).toBe(3)
  expect(state.requests).toHaveLength(3)
  expect(state.requests[2].method).toBe('GET')
  expect(state.requests[2].query).not.toContain('keyword=')
  expect(state.requests[2].query).toContain('pageIndex=1')
  await expect(page.locator('[data-testid="request-count"]')).toHaveText('3')

  await expectClean(page)
})

test('编辑 pending 行：guard 放行 → 弹窗预填 → 改客户 → 确定 → PUT + 关闭 + 表格 refresh', async ({ page }) => {
  // pending 行（SO-2026-1001，客户 杭州云启科技）：点「编辑」→ guard row.status == pending 放行。
  await fixedRow(page, 'SO-2026-1001').getByRole('button', { name: '编辑' }).click()
  const dialog = visibleDialog(page)
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.dialog-title')).toHaveText('编辑订单')

  // open(title, row, onSuccess) 预填：订单号/客户/金额/状态/负责人。
  const customerInput = dialog.locator('.el-form-item', { hasText: '客户' }).locator('input').first()
  await expect(dialog.locator('.el-form-item', { hasText: '订单号' }).locator('input').first()).toHaveValue('SO-2026-1001')
  await expect(customerInput).toHaveValue('杭州云启科技')
  await expect(dialog.locator('.el-form-item', { hasText: '负责人' }).locator('input').first()).toHaveValue('张三')
  await expect(dialog.getByRole('button', { name: '确定' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: '取消' })).toBeVisible()

  // 改客户 → 确定：validate → httpRequest PUT /api/demo/ops-orders/1 → close → onSuccess
  // → 生成页 wire edit.onSuccess → orders.refresh() → GET → 表格刷新出新客户名。
  const NEW_CUSTOMER = '杭州云启科技（已改）'
  await customerInput.fill(NEW_CUSTOMER)
  await dialog.getByRole('button', { name: '确定' }).click()

  await expect(page.locator('.el-dialog:visible')).toHaveCount(0)
  await expect(rows(page).filter({ hasText: NEW_CUSTOMER })).toHaveCount(1)
  await expect(rows(page).first()).toContainText(NEW_CUSTOMER)

  const state = await hostState(page)
  expect(state.updateCalls).toBe(1)
  expect(state.listCalls).toBe(2) // 初始 GET + onSuccess 后的 refresh GET
  expect(state.requests).toHaveLength(3)
  // 次序：GET → PUT → GET（PUT 后必须真的刷新表格，而不是只关窗）。
  expect(state.requests.map((r) => r.method)).toEqual(['GET', 'PUT', 'GET'])
  const put = state.requests[1]
  expect(put.url).toBe('/api/demo/ops-orders/1')
  expect(put.data).toMatchObject({ id: 1, orderNo: 'SO-2026-1001', customer: NEW_CUSTOMER })
  expect(put.data?.customer).toBe(NEW_CUSTOMER)
  expect(state.requests[2].url).toBe('/api/demo/ops-orders')

  // 宿主面板：PUT/GET 都在请求日志里。
  await expect(page.locator('[data-testid="request-count"]')).toHaveText('3')
  await expect(page.locator('[data-testid="request-log"] li')).toHaveCount(3)
  await expect(page.locator('[data-testid="request-log"] li').nth(1)).toContainText('PUT /api/demo/ops-orders/1')

  await expectClean(page)
})

test('编辑 processing 行：guard 拦截，不打开弹窗、不发 PUT（pending 行仍可打开作对照）', async ({ page }) => {
  // processing 行（SO-2026-1002）：guard row.status == pending 不成立 → 不打开弹窗。
  await fixedRow(page, 'SO-2026-1002').getByRole('button', { name: '编辑' }).click()
  await expect(page.locator('.el-dialog:visible')).toHaveCount(0)
  // 等一小段确认不是「延迟打开」：仍无弹窗、无写请求、无新的 GET。
  await page.waitForTimeout(300)
  await expect(page.locator('.el-dialog:visible')).toHaveCount(0)
  await expect(page.locator('.el-dialog')).toHaveCount(1) // 弹窗仍在 DOM，只是隐藏

  let state = await hostState(page)
  expect(state.updateCalls).toBe(0)
  expect(state.listCalls).toBe(1)
  expect(state.requests).toHaveLength(1)

  // 对照：同一张表上 pending 行（SO-2026-1001）点「编辑」→ 弹窗真的打开；取消只关窗。
  // 证明「不打开」来自 guard，而不是按钮/wire 坏了。
  await fixedRow(page, 'SO-2026-1001').getByRole('button', { name: '编辑' }).click()
  const dialog = visibleDialog(page)
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.dialog-title')).toHaveText('编辑订单')
  await expect(dialog.locator('.el-form-item', { hasText: '订单号' }).locator('input').first()).toHaveValue('SO-2026-1001')

  await dialog.getByRole('button', { name: '取消' }).click()
  await expect(page.locator('.el-dialog:visible')).toHaveCount(0)

  state = await hostState(page)
  expect(state.updateCalls).toBe(0)
  expect(state.listCalls).toBe(1)
  expect(state.requests).toHaveLength(1)

  await expectClean(page)
})

test('行按钮「刷新图表」→ HostChart.refresh 计数 +1；图表 emit → 页面事件 chart-point-click', async ({ page }) => {
  // ── 1) 行按钮 sync-chart → wire to chart:refresh → chart.refresh()（不产生 HTTP）──
  await fixedRow(page, 'SO-2026-1001').getByRole('button', { name: '刷新图表' }).click()
  await expect(page.locator('[data-testid="chart-refreshes"]')).toHaveText('refreshes: 1')
  let state = await hostState(page)
  expect(state.listCalls).toBe(1)
  expect(state.updateCalls).toBe(0)
  expect(state.requests).toHaveLength(1)

  // 再点一行（processing 行同样可刷新图表；该 wire 无 guard）→ 计数 +1。
  await fixedRow(page, 'SO-2026-1002').getByRole('button', { name: '刷新图表' }).click()
  await expect(page.locator('[data-testid="chart-refreshes"]')).toHaveText('refreshes: 2')

  // ── 2) 切到 insight tab：HostChart 在 tabs layout 的第二个 region 里真实可见 ──
  await page.getByRole('tab', { name: 'insight' }).click()
  await expect(page.locator('[data-region="insight"]')).toBeVisible()
  await expect(page.locator('[data-region="orders"]')).toBeHidden()
  await expect(page.locator('[data-testid="host-chart"]')).toBeVisible()
  await expect(page.locator('[data-testid="chart-emit"]')).toBeVisible()

  // ── 3) HostChart emit point-click → 生成页派发页面事件 chart-point-click → 宿主计数 ──
  await expect(page.locator('[data-testid="page-events"]')).toHaveText('（无）')
  await expect(page.locator('[data-testid="chart-point-click-count"]')).toHaveText('0')
  await page.locator('[data-testid="chart-emit"]').click()
  await expect(page.locator('[data-testid="chart-point-click-count"]')).toHaveText('1')
  await expect(page.locator('[data-testid="page-events"]')).toContainText('chart-point-click')
  // 页面事件 payload 是生成页统一的 { id, data } 包装；data 是 HostChart 的 payload。
  const payload = await page.locator('[data-testid="last-payload"]').textContent()
  expect(payload).toContain('"id":"chart"')
  expect(payload).toContain('"status":"pending"')

  // 再 emit 一次 → 计数按次累加（不是一次性布尔）。
  await page.locator('[data-testid="chart-emit"]').click()
  await expect(page.locator('[data-testid="chart-point-click-count"]')).toHaveText('2')

  // 图表 emit / refresh 均不产生新的 HTTP 请求。
  state = await hostState(page)
  expect(state.listCalls).toBe(1)
  expect(state.requests).toHaveLength(1)

  await expectClean(page)
})

test('请求栈：卸载生成页 → mock 出栈、全局 httpRequest 回落基线；重新挂载恢复', async ({ page }) => {
  // 初始：mock 在栈顶（stackDepth=1），首屏 GET 走了 mock。
  await expect(page.locator('[data-testid="stack-depth"]')).toHaveText('1')
  let state = await hostState(page)
  expect(state.stackDepth).toBe(1)
  expect(state.fallbackCalls).toBe(0)
  expect(state.listCalls).toBe(1)

  // 卸载：OrderOpsHost destroyed → mock 出栈；生成页从 DOM 移除。
  await page.locator('[data-testid="unmount-page"]').click()
  await expect(page.locator('[data-testid="generated-page-host"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="page-unmounted"]')).toBeVisible()
  await expect(page.locator('[data-testid="stack-depth"]')).toHaveText('0')
  state = await hostState(page)
  expect(state.stackDepth).toBe(0)
  expect(state.fallbackCalls).toBe(0)
  expect(state.listCalls).toBe(1)

  // 探测全局 httpRequest：走真实命名导出 → 分发器 → 栈空 → 基线（明确拒绝并计数）。
  await page.locator('[data-testid="probe-http"]').click()
  await expect(probeResult(page)).toContainText('"via":"baseline"')
  await expect(probeResult(page)).toContainText('"ok":false')
  state = await hostState(page)
  expect(state.fallbackCalls).toBe(1)
  expect(state.listCalls).toBe(1) // 基线被调用，mock 没有被调用
  expect(state.requests).toHaveLength(1)
  // 基线拒绝被 probe 捕获，不应变成 unhandled rejection。
  expect(await page.evaluate(() => ((window as any).__unhandled ?? []) as string[])).toEqual([])

  // 重新挂载：mock 再次入栈，首屏 GET 重新走 mock（listCalls 2）。
  await page.locator('[data-testid="remount-page"]').click()
  await expect(page.locator('[data-testid="generated-page-host"]')).toBeVisible()
  await expect(rows(page)).toHaveCount(6)
  await expect(page.locator('[data-testid="stack-depth"]')).toHaveText('1')
  state = await hostState(page)
  expect(state.stackDepth).toBe(1)
  expect(state.listCalls).toBe(2)
  expect(state.fallbackCalls).toBe(1)

  await expectClean(page)
})
