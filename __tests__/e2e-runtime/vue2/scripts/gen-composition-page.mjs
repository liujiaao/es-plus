#!/usr/bin/env node
/**
 * Vue 2.7 生成组合页 e2e fixture 的生成步骤（OrderOps / composition@4 / target=vue2）。
 *
 * ## 它做什么
 *
 * 用**真实的 `generate_composition` handler**（`scripts/lib/front-door.mjs` 的
 * `callComposition`：esbuild 现打包 `packages/mcp-server/src` 的工具实现，入参先过工具
 * 自己的 zod shape，与 MCP 客户端同一道校验；`@es-plus/shared` / `@es-plus/core` 别名到
 * `src`，不会命中陈旧 build）跑一遍 OrderOps 组合页：
 *
 *   { target: 'vue2', 所有 fragment intent 显式 target: 'vue2' + typescript: false }
 *     → Page.vue + filters.vue + orders.vue + edit.vue
 *     → 落盘到 `__tests__/e2e-runtime/vue2/src/generated-composition/`（gitignore；dev server
 *       启动前由 playwright.config.ts 的 webServer 命令调用，与 gen-fragments.mjs 同模式）
 *     → 同时写 `manifest.json`（指纹 / warnings / 组件注册 / 文件哈希 / 冻结 intent）。
 *
 * **不手抄**：落盘的每个 .vue 逐字节来自 handler 的文本出参；`--check` 重算并逐字节比对。
 *
 * ## 为什么是 JS（typescript:false）
 *
 * Vue 2.7 实测通过条件是「(a) JS 输出或夹具 TS、(b) 导入映射（2.6 才需要）、(c) components
 * 注册」。本 fixture 走 `typescript:false`，与 2.6 映射路径共用同一份 JS 产物形状，也直接
 * 验证 P0 的 components 修复对 JS 变体生效（Page 无 `<script lang="ts">`）。
 *
 * ## 断言（生成即守卫）
 *
 *   1. handler 成功且信封为 `es-plus.composition@4`、target=vue2；
 *   2. 文本产物 = 信封产物（`assertCompositionEnvelope`），文件集为 Page + 3 片段；
 *   3. Page.vue 的 `components:` 注册覆盖**所有** import 的片段/宿主组件
 *      （`Filters, Orders, Edit, HostChart`）—— 没有它 Vue 2 会把它们当未知标签；
 *   4. 所有 .vue 均为 JS（无 `lang="ts"`），片段从 `'vue'` 导入 Composition API（2.7 形状）；
 *   5. Page 内嵌的 composition source 里每个 fragment intent 都是 `target:'vue2'` +
 *      `typescript:false`（与入参一致，证明不是手改的产物）；
 *   6. vue2 target 的契约 warning 在信封里（P0 的 Vue 2.7 形状说明）。
 *
 * ## 用法
 *   node __tests__/e2e-runtime/vue2/scripts/gen-composition-page.mjs           # 生成/重写
 *   node __tests__/e2e-runtime/vue2/scripts/gen-composition-page.mjs --check   # 逐字节校验
 *
 * 退出码：0 = 成功/一致；1 = 生成失败、断言不过或漂移。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { captureFrontDoor } from '../../../../scripts/lib/front-door.mjs'
import { assertCompositionEnvelope, compositionFilesFromText } from '../../../../scripts/lib/ai-cases.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FIXTURE_DIR = resolve(__dirname, '..')
const OUT_DIR = join(FIXTURE_DIR, 'src', 'generated-composition')
const HOST_CHART = join(FIXTURE_DIR, 'src', 'components', 'composition', 'HostChart.vue')
const CHECK = process.argv.includes('--check')

const fail = (message) => {
  console.error(`[gen-composition-page] ❌ ${message}`)
  process.exitCode = 1
}

const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex')
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`

// ───────────────────────────── 唯一手写输入：OrderOps intent ─────────────────────────────
//
// 与 scripts/gen-composition-demo.mjs 的 SOURCE_PLAN 同一个 OrderOps 场景（同一份节点 /
// layout / wires），只做两处 vue2 夹具所需的覆盖：页面 target='vue2'、所有 fragment intent
// 显式 target='vue2' + typescript:false。这两个覆盖正是 Vue 2.7 实测通过条件 (a) 与「节点
// target 必须与页面一致」的显式写法。

const STATUS_OPTIONS = [
  { label: '待处理', value: 'pending', tagType: 'warning' },
  { label: '处理中', value: 'processing', tagType: 'info' },
  { label: '已完成', value: 'done', tagType: 'success' },
]

const field = (prop, label, formtype = 'Input', extra = {}) => ({ prop, label, formtype, ...extra })

const ORDER_OPS_PLAN = {
  name: 'OrderOps',
  target: 'vue2',
  behavior: 'data-wiring',
  nodes: [
    {
      id: 'filters',
      kind: 'fragment',
      scene: 'form',
      intent: {
        fields: [field('keyword', '关键词'), field('status', '状态', 'Select', { dataOptions: STATUS_OPTIONS })],
        target: 'vue2',
        typescript: false,
        context: 'query',
        buttons: 'query',
        formLayout: { labelWidth: '80px' },
      },
    },
    {
      id: 'orders',
      kind: 'fragment',
      scene: 'table',
      role: 'master',
      intent: {
        fields: [
          field('orderNo', '订单号'),
          field('customer', '客户'),
          field('amount', '金额', 'InputNumber', { align: 'right' }),
          field('status', '状态', 'Select', { dataOptions: STATUS_OPTIONS }),
          field('owner', '负责人'),
        ],
        apiUrl: '/api/demo/ops-orders',
        target: 'vue2',
        typescript: false,
        rowkey: 'id',
        rowButtons: [
          { key: 'edit', name: '编辑', type: 'primary' },
          { key: 'sync-chart', name: '刷新图表' },
        ],
        tableOptions: {
          border: true,
          stripe: true,
          rowkey: 'id',
          configTableOut: { tableData: 'data', total: 'total', current: 'pageIndex', pageSize: 'pageSize' },
        },
      },
    },
    {
      id: 'edit',
      kind: 'fragment',
      scene: 'dialog',
      intent: {
        fields: [
          field('orderNo', '订单号'),
          field('customer', '客户'),
          field('amount', '金额', 'InputNumber'),
          field('status', '状态', 'Select', { dataOptions: STATUS_OPTIONS }),
          field('owner', '负责人'),
        ],
        apiUrl: '/api/demo/ops-orders',
        target: 'vue2',
        typescript: false,
        rowkey: 'id',
        mode: 'component',
        defaultTitle: '编辑订单',
        options: { width: 520 },
      },
    },
    {
      id: 'chart',
      kind: 'component',
      component: 'HostChart',
      importFrom: '@/components/composition/HostChart.vue',
      manifest: { exposes: ['refresh'], emits: ['point-click'] },
    },
    { id: 'header', kind: 'slot', slot: 'header' },
  ],
  layout: {
    type: 'tabs',
    regions: [
      { id: 'orders', children: ['header', 'filters', 'orders', 'edit'] },
      { id: 'insight', children: ['chart'] },
    ],
  },
  wires: [
    {
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'edit', channel: 'open' },
      when: { rowAction: 'edit' },
      guard: { '==': [{ var: 'row.status' }, 'pending'] },
    },
    {
      from: { node: 'orders', channel: 'row-action' },
      to: { node: 'chart', channel: 'refresh' },
      when: { rowAction: 'sync-chart' },
    },
    {
      from: { node: 'chart', channel: 'point-click' },
      to: { page: 'emit', event: 'chart-point-click' },
    },
  ],
}

const EXPECTED_COMPONENTS = ['Filters', 'Orders', 'Edit', 'HostChart']
const EXPECTED_FILES = ['Page.vue', 'edit.vue', 'filters.vue', 'orders.vue']

// ───────────────────────────── 生成 ─────────────────────────────

async function generate() {
  const { mod, cleanup } = await captureFrontDoor()
  let res
  try {
    res = await mod.callComposition(ORDER_OPS_PLAN)
  } finally {
    cleanup()
  }
  if (!res || res.isError) {
    const text = (res?.content ?? []).map((c) => c.text).join('\n')
    throw new Error(`generate_composition 失败：\n${text || '（无错误文本）'}`)
  }
  const text = (res.content ?? []).map((c) => c.text).join('\n')
  const envelope = res.structuredContent
  if (!envelope || envelope.contract !== 'es-plus.composition@4') {
    throw new Error(`期望 es-plus.composition@4 信封，实际 ${String(envelope?.contract)}`)
  }
  const files = compositionFilesFromText(text)
  return { envelope, files }
}

function buildOutputs({ envelope, files }) {
  const problems = []
  const byPath = new Map(files.map((f) => [f.path, f.code]))

  // 1) 文件集：Page + 3 片段，不多不少。
  const paths = files.map((f) => f.path).sort()
  if (JSON.stringify(paths) !== JSON.stringify(EXPECTED_FILES)) {
    problems.push(`产物文件集不符：期望 ${EXPECTED_FILES.join(', ')}，实际 ${paths.join(', ')}`)
  }

  // 2) 文本产物 = 信封产物（抽取逻辑 / 生成器输出一致性）。
  try {
    assertCompositionEnvelope(files, envelope, 'vue2-order-ops')
  } catch (err) {
    problems.push(err instanceof Error ? err.message : String(err))
  }

  const page = byPath.get('Page.vue') ?? ''

  // 3) Page 内嵌 composition source：节点 intent 必须是我们显式给的 target/TS 值。
  const sourceLine = page.split('\n').find((l) => l.startsWith('// __esPlusCompositionSource: '))
  if (!sourceLine) {
    problems.push('Page.vue 缺少 // __esPlusCompositionSource 溯源行（生成物不是由组合发射器产出？）')
  } else {
    try {
      const source = JSON.parse(sourceLine.slice('// __esPlusCompositionSource: '.length))
      const plan = source?.plan ?? {}
      if (source.contract !== 'es-plus.composition-source@1') problems.push(`source.contract 异常：${String(source.contract)}`)
      if (plan.target !== 'vue2') problems.push(`内嵌 plan.target 应为 vue2，实际 ${String(plan.target)}`)
      const fragments = (plan.nodes ?? []).filter((n) => n.kind === 'fragment')
      if (fragments.length !== 3) problems.push(`内嵌 plan 的 fragment 节点应为 3 个，实际 ${fragments.length}`)
      for (const n of fragments) {
        if (n.intent?.target !== 'vue2') problems.push(`节点 ${n.id} 的 intent.target 应为 vue2，实际 ${String(n.intent?.target)}`)
        if (n.intent?.typescript !== false) problems.push(`节点 ${n.id} 的 intent.typescript 应为 false，实际 ${JSON.stringify(n.intent?.typescript)}`)
      }
      // 内嵌 wires 必须包含 guard 与 chart 事件两条关键接线（防生成器把 wire 丢了还「通过」）。
      const wires = plan.wires ?? []
      const guardWire = wires.find(
        (w) => w.from?.node === 'orders' && w.from?.channel === 'row-action' && w.to?.node === 'edit' && w.to?.channel === 'open',
      )
      if (!guardWire || JSON.stringify(guardWire.guard) !== JSON.stringify({ '==': [{ var: 'row.status' }, 'pending'] })) {
        problems.push('内嵌 wires 缺少「编辑仅 pending」guard（row.status == pending）')
      }
      if (!wires.some((w) => w.from?.node === 'chart' && w.from?.channel === 'point-click' && w.to?.event === 'chart-point-click')) {
        problems.push('内嵌 wires 缺少 chart point-click → page emit chart-point-click')
      }
    } catch (err) {
      problems.push(`解析 Page.vue 的 composition source 失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  // 4) 组件注册：Page 的 `components:` 必须覆盖所有 .vue import（vue2 Options API 不自动注册）。
  const imports = []
  for (const m of page.matchAll(/^import\s+([A-Za-z_$][\w$]*)\s+from\s+['"]([^'"]+\.vue)['"]\s*$/gm)) {
    imports.push({ local: m[1], from: m[2] })
  }
  const compLine = /^\s*components:\s*\{([^}]*)\},?\s*$/m.exec(page)
  const registered = compLine ? compLine[1].split(',').map((s) => s.trim()).filter(Boolean) : []
  if (registered.length === 0) {
    problems.push('Page.vue 缺少 components: { ... } 注册（P0 修复未生效？Vue 2 会把片段/宿主组件当未知标签）')
  } else {
    const missing = imports.filter((i) => !registered.includes(i.local)).map((i) => i.local)
    const extra = registered.filter((name) => !imports.some((i) => i.local === name))
    if (missing.length) problems.push(`Page.vue 的 components 未注册这些 import：${missing.join(', ')}`)
    if (extra.length) problems.push(`Page.vue 的 components 多出未 import 的名字：${extra.join(', ')}`)
    for (const expected of EXPECTED_COMPONENTS) {
      if (!registered.includes(expected)) problems.push(`Page.vue 的 components 缺少 ${expected}`)
    }
  }
  if (!imports.some((i) => i.local === 'HostChart' && i.from === '@/components/composition/HostChart.vue')) {
    problems.push('Page.vue 未从 @/components/composition/HostChart.vue 导入 HostChart')
  }

  // 5) JS 变体：无 lang="ts"；片段从 'vue' 导入 Composition API（Vue 2.7 形状）。
  for (const code of byPath.values()) {
    if (/<script[^>]*\blang=["']ts["']/.test(code)) problems.push('产物含 <script lang="ts">，与 typescript:false（JS 变体）不符')
  }
  for (const name of ['filters.vue', 'orders.vue', 'edit.vue']) {
    const code = byPath.get(name) ?? ''
    if (!/from\s+['"]vue['"]/.test(code) || !/\bdefineComponent\b/.test(code)) {
      problems.push(`${name} 不是 Vue 2.7 形状（应从 'vue' 导入 defineComponent 等 Composition API）`)
    }
    if (!/<script>/.test(code)) problems.push(`${name} 应为普通 <script>（JS）`)
  }

  // 6) P0 契约：vue2 target 的 warning 必须随信封产出（Vue 2.7 形状 + TS/映射说明）。
  const warnings = envelope.warnings ?? []
  if (!warnings.some((w) => /Vue ?2\.7/.test(String(w)))) {
    problems.push('vue2 target 缺少「Vue 2.7 形状」契约 warning（P0 的 TS/目标说明未生效）')
  }

  // 7) HostChart 必须真实存在（Page 的 importFrom 是真实路径）。
  if (!existsSync(HOST_CHART)) problems.push(`缺少宿主组件 ${HOST_CHART}`)

  const manifest = {
    generatedBy: '__tests__/e2e-runtime/vue2/scripts/gen-composition-page.mjs',
    tool: 'generate_composition',
    handler: 'packages/mcp-server/src/tools/generate-composition.ts（经 scripts/lib/front-door.mjs 从 src 现打包）',
    contract: envelope.contract,
    target: 'vue2',
    typescript: false,
    fingerprint: envelope.fingerprint,
    warnings,
    components: registered,
    files: files
      .slice()
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((f) => ({
        path: f.path,
        lines: f.code.split('\n').length,
        bytes: Buffer.byteLength(f.code, 'utf8'),
        sha256: sha256(f.code),
      })),
    intent: ORDER_OPS_PLAN,
    note:
      '本目录由脚本从真实 generate_composition 输出落盘，不手抄；Page.vue 必须含 components 注册（覆盖 Filters/Orders/Edit/HostChart），' +
      '否则 Vue 2 会把片段/宿主组件当未知标签。运行入口：order-ops.html（Vue 2.7.16 + Element UI + @es-plus/vue2 dist）。',
  }

  return { problems, manifest, byPath }
}

// ───────────────────────────── 落盘 / 校验 ─────────────────────────────

async function main() {
  const { envelope, files } = await generate()
  const { problems, manifest, byPath } = buildOutputs({ envelope, files })

  if (problems.length) {
    for (const p of problems) fail(p)
    console.error(`[gen-composition-page] ${problems.length} 项断言失败，未写盘。`)
    process.exit(1)
  }

  const expected = new Map()
  for (const f of files) expected.set(f.path, f.code)
  expected.set('manifest.json', jsonText(manifest))

  if (CHECK) {
    if (!existsSync(OUT_DIR)) {
      fail(`--check：生成目录不存在（${OUT_DIR}）；先不带 --check 跑一次生成。`)
      process.exit(1)
    }
    const drift = []
    for (const [name, content] of expected) {
      const abs = join(OUT_DIR, name)
      if (!existsSync(abs)) {
        drift.push(`缺少 ${name}`)
        continue
      }
      const actual = readFileSync(abs, 'utf8')
      if (actual !== content) drift.push(`${name} 与重新生成的结果不一致（${sha256(actual).slice(0, 12)} ≠ ${sha256(content).slice(0, 12)}）`)
    }
    const existing = readdirSync(OUT_DIR).filter((f) => /\.(vue|json)$/.test(f))
    for (const name of existing) if (!expected.has(name)) drift.push(`多出未预期文件 ${name}`)
    if (drift.length) {
      for (const d of drift) fail(d)
      console.error(`[gen-composition-page] --check 失败：${drift.length} 处漂移。`)
      process.exit(1)
    }
    console.log(`[gen-composition-page] --check ✓ 与重新生成逐字节一致（fingerprint=${manifest.fingerprint}）`)
    return
  }

  mkdirSync(OUT_DIR, { recursive: true })
  for (const name of readdirSync(OUT_DIR)) {
    if (/\.(vue|json)$/.test(name)) unlinkSync(join(OUT_DIR, name))
  }
  for (const [name, content] of expected) writeFileSync(join(OUT_DIR, name), content)

  const pageLines = byPath.get('Page.vue').split('\n').length
  console.log(
    `[gen-composition-page] ✓ 真实 generate_composition → ${OUT_DIR}\n` +
      `  contract=${envelope.contract} target=vue2 typescript=false fingerprint=${manifest.fingerprint}\n` +
      `  Page.vue ${pageLines} 行；components: { ${manifest.components.join(', ')} }；文件 ${expected.size - 1} 个 + manifest.json`,
  )
}

main().catch((err) => {
  fail(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
