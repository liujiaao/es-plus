#!/usr/bin/env node
/**
 * 自由组合工作台（composition@4）的**构建期生成器 + 新鲜度守卫**。
 *
 * ## 它做什么
 *
 * 用**真实的 MCP 工具 handler**（与 `mcp-server` 注册的同一份实现，esbuild 现打包 `src`，
 * 不读 `build/`）跑一遍「运营工作台 · OrderOps」场景：
 *
 *   generate_composition（@4：fragment / component / slot / layout / guard）
 *     → read_page（回读 compositionPlan）
 *     → verify_artifact（真实校验；只判不改）
 *     → esplus_claim / esplus_eject（真实结果：组合页没有 handoff@1 元数据 → no-handoff-meta）
 *     → 改一次：guard 从「仅 pending」改成「pending 或 processing」→ 重生成并对比指纹/diff
 *     → 回放：read_page 取回的 plan 原样再 generate_composition → 逐字节相同
 *     → 同 plan 换 target（antdv / vue2）→ 各端产物 + SFC 编译见证
 *
 * 落盘两份（同一份真源，逐字节相同）：
 *   - `docs/demos/composition/`：面向人/守卫的完整产物（intent、read-page、envelope、host、
 *     verify、handoff、change、mcp-calls、runtime-debug、compat、generated/*.vue）；
 *   - `es-plus-docs/src/components/composition/generated/`：站点消费的生成资产
 *     （Page.vue + 三个片段 + artifacts.json），页面 import 它们，**不手抄生成代码**。
 *
 * ## 用法
 *   node scripts/gen-composition-demo.mjs           # 生成 / 重写
 *   node scripts/gen-composition-demo.mjs --check   # 重算并与磁盘逐字节比对（CI）
 *
 * 退出码：0 = 成功 / 一致；1 = 生成失败或漂移。
 */
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const CHECK = process.argv.includes('--check')
const DOCS_DIR = join(ROOT, 'docs', 'demos', 'composition')
const SITE_DIR = join(ROOT, 'es-plus-docs', 'src', 'components', 'composition', 'generated')
const SITE_PC_DIR = join(ROOT, 'es-pc', 'src', 'components', 'composition', 'generated')

const failBuild = (message) => {
  console.error(`❌ ${message}`)
  process.exitCode = 1
}

// ───────────────────────────── 场景意图（唯一手写输入）─────────────────────────────

const STATUS_OPTIONS = [
  { label: '待处理', value: 'pending', tagType: 'warning' },
  { label: '处理中', value: 'processing', tagType: 'info' },
  { label: '已完成', value: 'done', tagType: 'success' },
]

const field = (prop, label, formtype = 'Input', extra = {}) => ({ prop, label, formtype, ...extra })

/** 传给 `generate_composition` 的完整入参（也是「意图表」页展示的那份）。 */
const SOURCE_PLAN = {
  name: 'OrderOps',
  target: 'vue3',
  behavior: 'data-wiring',
  nodes: [
    {
      id: 'filters',
      kind: 'fragment',
      scene: 'form',
      intent: {
        fields: [field('keyword', '关键词'), field('status', '状态', 'Select', { dataOptions: STATUS_OPTIONS })],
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

/** 「改一次」：guard 放宽到 pending / processing（JSONLogic `in`）。 */
const modifiedPlanOf = (plan) => {
  const next = JSON.parse(JSON.stringify(plan))
  next.wires[0].guard = { in: [{ var: 'row.status' }, ['pending', 'processing']] }
  return next
}

// ───────────────────────────── 工具调用 bundle ─────────────────────────────

/**
 * 打包 mcp-server 的真实工具注册函数 + 需要的库函数。
 *
 * 与 `scripts/lib/mcp-tools.mjs` 同一条路：假 server 捕获 `server.tool`，入参先过工具自己的
 * zod shape（与客户端同一道校验），再调 handler。`@es-plus/shared` / `@es-plus/core` 显式
 * 指向 `src`，避免陈旧 build 让生成物展示旧行为。
 */
async function loadBundle() {
  const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-comp-demo-'))
  const entry = join(tmp, 'entry.ts')
  const q = (p) => JSON.stringify(join(ROOT, p).replace(/\\/g, '/'))
  writeFileSync(
    entry,
    [
      "import { z } from 'zod'",
      `import { registerGenerateComposition } from ${q('packages/mcp-server/src/tools/generate-composition.ts')}`,
      `import { registerReadPage } from ${q('packages/mcp-server/src/tools/read-page.ts')}`,
      `import { registerVerifyArtifact } from ${q('packages/mcp-server/src/tools/verify-artifact.ts')}`,
      `import { registerEsplusClaim, registerEsplusEject } from ${q('packages/mcp-server/src/tools/esplus-handoff.ts')}`,
      `export { useComposition } from ${q('packages/core/src/composition-runtime.ts')}`,
      `export { readCompositionSource } from ${q('packages/shared/src/page-source.ts')}`,
      'function collect() {',
      '  const tools = {}',
      '  const fake = { tool: (...args) => {',
      '    if (typeof args[0] === "string") { const [name, desc, shape, handler] = args; tools[name] = { desc, shape, handler } }',
      '    else { const [name, opts] = args; tools[name] = { desc: opts.description, shape: opts.inputSchema ?? {}, handler: opts.callback ?? opts.handler } }',
      '  } }',
      "  registerGenerateComposition(fake, 'full')",
      "  registerReadPage(fake, 'full')",
      '  registerVerifyArtifact(fake)',
      '  registerEsplusClaim(fake)',
      '  registerEsplusEject(fake)',
      '  return tools',
      '}',
      'export function toolNames() { return Object.keys(collect()).sort() }',
      'export async function callTool(name, args) {',
      '  const tools = collect()',
      '  const t = tools[name]',
      '  if (!t) throw new Error(`unknown tool ${name}`)',
      '  const parsed = t.shape && Object.keys(t.shape).length ? z.object(t.shape).parse(args ?? {}) : (args ?? {})',
      '  const res = await t.handler(parsed)',
      '  return { ok: !res.isError, text: res.content.map((c) => c.text).join("\\n"), structuredContent: res.structuredContent }',
      '}',
    ].join('\n'),
    'utf8',
  )
  const outfile = join(tmp, 'bundle.mjs')
  try {
    const result = await build({
      entryPoints: [entry],
      bundle: true,
      format: 'esm',
      outfile,
      platform: 'node',
      logLevel: 'silent',
      alias: {
        '@es-plus/shared': join(ROOT, 'packages', 'shared', 'src', 'index.ts'),
        '@es-plus/core': join(ROOT, 'packages', 'core', 'src', 'index.ts'),
      },
      banner: { js: "import { createRequire as __cr } from 'node:module';const require = __cr(import.meta.url);" },
      metafile: true,
    })
    const inputs = Object.keys(result.metafile.inputs).map((p) => p.replace(/\\/g, '/'))
    const fromBuild = inputs.filter((p) => /packages\/(shared|core|mcp-server)\/(build|dist)\//.test(p))
    if (fromBuild.length) throw new Error(`打包命中了构建产物：${fromBuild.slice(0, 3).join(', ')}`)
    const mod = await import(pathToFileURL(outfile).href)
    return { mod, cleanup: () => rmSync(tmp, { recursive: true, force: true }) }
  } catch (err) {
    rmSync(tmp, { recursive: true, force: true })
    throw err
  }
}

// ───────────────────────────── 文本产物解析 ─────────────────────────────

/** 从 `generate_composition` 的文本出参里取出 `## <file>` + 围栏代码（与宿主/模型看到的同一份）。 */
function filesFromText(text) {
  const lines = String(text).split('\n')
  const files = []
  let i = 0
  while (i < lines.length) {
    const m = /^## (.+?)\s*$/.exec(lines[i])
    if (!m) {
      i++
      continue
    }
    let j = i + 1
    while (j < lines.length && !lines[j].startsWith('```')) j++
    if (j >= lines.length) break
    const lang = lines[j].slice(3).trim()
    let k = j + 1
    while (k < lines.length && !lines[k].startsWith('```')) k++
    if (k >= lines.length) break
    files.push({ path: m[1], language: lang || 'vue', code: lines.slice(j + 1, k).join('\n') })
    i = k + 1
  }
  return files
}

/** 把 `read_page` 的文本出参里的 json 围栏解析回 plan。 */
function planFromReadText(text) {
  const start = text.indexOf('```json')
  const end = text.lastIndexOf('```')
  if (start < 0 || end <= start) throw new Error('read_page 输出里没有找到 compositionPlan 的 json 围栏')
  return JSON.parse(text.slice(start + 7, end))
}

/** 极简 LCS 行 diff：返回带上下文的变更 hunk（供页面展示「改一次」的真实差异）。 */
function diffLines(beforeText, afterText, context = 2) {
  const a = beforeText.split('\n')
  const b = afterText.split('\n')
  const n = a.length
  const m = b.length
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const ops = []
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      ops.push({ type: 'equal', a: i + 1, b: j + 1, text: a[i] })
      i++
      j++
    } else if (j < m && (i === n || dp[i][j + 1] >= dp[i + 1][j])) {
      ops.push({ type: 'add', b: j + 1, text: b[j] })
      j++
    } else {
      ops.push({ type: 'del', a: i + 1, text: a[i] })
      i++
    }
  }
  // 只保留变更点 ± context；来源注释整行是 plan 的 JSON，折叠掉（它在意图表里已完整展示）。
  const SOURCE_PREFIX = '// __esPlusCompositionSource:'
  const changed = ops.map((op, idx) => ({ op, idx })).filter(({ op }) => op.type !== 'equal')
  const interesting = changed.filter(({ op }) => !op.text.startsWith(SOURCE_PREFIX))
  const foldedSource = changed.some(({ op }) => op.text.startsWith(SOURCE_PREFIX))
  const keep = new Set()
  for (const { idx } of interesting) {
    for (let d = -context; d <= context; d++) {
      const at = idx + d
      if (at >= 0 && at < ops.length) keep.add(at)
    }
  }
  const hunks = []
  let current = null
  for (let idx = 0; idx < ops.length; idx++) {
    if (!keep.has(idx)) {
      if (current) {
        hunks.push(current)
        current = null
      }
      continue
    }
    if (!current) current = []
    current.push(ops[idx])
  }
  if (current) hunks.push(current)
  return {
    changedLines: ops.filter((o) => o.type !== 'equal').length,
    hunks,
    foldedSource,
  }
}

// ───────────────────────────── 源码编译见证 ─────────────────────────────

async function compileVue3OrAntdv(files, label) {
  const { parse, compileScript, compileTemplate } = await import('@vue/compiler-sfc')
  for (const f of files) {
    if (!f.path.endsWith('.vue')) continue
    const { descriptor, errors } = parse(f.code, { filename: f.path })
    if (errors.length) throw new Error(`${label}/${f.path}: SFC 解析失败 — ${errors.map(String).join('; ')}`)
    const id = `comp-${f.path.replace(/[^a-z0-9]/gi, '-')}`
    if (descriptor.script || descriptor.scriptSetup) compileScript(descriptor, { id })
    if (descriptor.template) {
      const tpl = compileTemplate({
        source: descriptor.template.content,
        filename: f.path,
        id,
        compilerOptions: { bindingMetadata: (descriptor.scriptSetup || descriptor.script) ? compileScript(descriptor, { id }).bindings : undefined },
      })
      if (tpl.errors.length) throw new Error(`${label}/${f.path}: 模板编译失败 — ${tpl.errors.map(String).join('; ')}`)
    }
  }
}

function compileVue2(files, label) {
  const req = createRequire(join(ROOT, 'packages', 'vue2', 'package.json'))
  const sfc = req('vue/compiler-sfc')
  for (const f of files) {
    if (!f.path.endsWith('.vue')) continue
    const descriptor = sfc.parse({ source: f.code, filename: f.path })
    if (descriptor.template) {
      const tpl = sfc.compileTemplate({ source: descriptor.template.content, filename: f.path })
      if (tpl.errors.length) throw new Error(`${label}/${f.path}: vue2 模板编译失败 — ${tpl.errors.map(String).join('; ')}`)
    }
  }
}

// ───────────────────────────── es-eui / Vue 2.6 兼容性实测 ─────────────────────────────

/**
 * 两份**实测**证据（不是读文档猜）：
 *   1. Vue 2.6.14 的 `vue` 包没有 `defineComponent` / `ref`；`@vue/composition-api` 的 ref
 *      没有 `__v_isRef`（`useComposition` 用它判断「这是不是一个 Vue ref」）。
 *   2. 把这两种 ref 交给真实的 `useComposition`：没有 `__v_isRef` 时，`refresh()` 不会被调用
 *      （句柄没被解包）；带 `__v_isRef`（Vue 2.7 / Vue 3 的 ref）时会被调用。
 */
function probeEsEui(useComposition, vue2Files) {
  const euiReq = createRequire(join(ROOT, 'es-eui', 'package.json'))
  const vue = euiReq('vue')
  const caPkg = euiReq('@vue/composition-api/package.json')
  const caMod = euiReq('@vue/composition-api')
  const caInstaller = caMod.default ?? caMod
  const ca = typeof caMod.ref === 'function' ? caMod : caMod.default ?? caMod
  let refProbe = { ok: false }
  let compApiIsRef = false
  try {
    if (typeof vue.use === 'function' && !vue.__esCompatRegistered) {
      vue.use(caInstaller)
      vue.__esCompatRegistered = true
    }
    const r = ca.ref(null)
    refProbe = { ok: true, hasValue: 'value' in r, hasVIsRef: r.__v_isRef === true }
    compApiIsRef = typeof ca.isRef === 'function' ? ca.isRef(r) === true : false
  } catch (err) {
    refProbe = { ok: false, error: err instanceof Error ? err.message : String(err) }
  }

  // 真实 ref / plain handle / isRef 三组对照（audit：此前用 {value,__v_isRef} 假对象模拟，不能作假证据）
  const callProbe = (kind) => {
    let called = 0
    const refresh = () => { called++ }
    const realRef = ca.ref({ refresh })
    let node
    let isRef
    if (kind === 'compapi-ref') {
      node = { artifact: 'table', ref: realRef, role: 'master' }
    } else if (kind === 'compapi-ref+isRef') {
      node = { artifact: 'table', ref: realRef, role: 'master' }
      if (typeof ca.isRef === 'function') isRef = ca.isRef
    } else if (kind === 'plain-handle') {
      node = { artifact: 'table', ref: { refresh }, role: 'master' }
    } else {
      // Vue 2.7 原生 ref 形状（__v_isRef=true）——仅作形状对照，不作为 2.6 真实 ref 证据
      node = { artifact: 'table', ref: { value: { refresh }, __v_isRef: true }, role: 'master' }
    }
    try {
      const page = useComposition({
        nodes: { orders: node },
        emit: () => {},
        debug: true,
        ...(isRef ? { isRef } : {}),
      })
      page.refresh?.()
    } catch (err) {
      return { refreshCalls: called, error: err instanceof Error ? err.message : String(err) }
    }
    return { refreshCalls: called }
  }
  const compApiRef = callProbe('compapi-ref')
  const compApiRefWithIsRef = callProbe('compapi-ref+isRef')
  const plainHandle = callProbe('plain-handle')
  const v27LikeRef = callProbe('v27-like')

  const vue2FragmentImports = [...new Set(
    vue2Files
      .filter((f) => f.path.endsWith('.vue') && f.code.includes('<script'))
      .flatMap((f) => {
        const m = /import\s*\{([^}]+)\}\s*from\s*'vue'/.exec(f.code)
        return m ? m[1].split(',').map((s) => s.trim()).filter(Boolean) : []
      }),
  )]
  const pageFile = vue2Files.find((f) => f.path === 'Page.vue')
  const generatedVue2PageUsesCompositionRuntime = Boolean(pageFile && pageFile.code.includes('useComposition'))
  const generatedVue2HasTs = vue2Files.some((f) => f.code.includes('<script lang="ts"'))
  // Page.vue 的组件注册：所有 import 的本地 .vue 组件都必须在 components 里（P0 修复前 @4 缺失 → 子组件退化为未知标签）
  const importedComponents = []
  if (pageFile) {
    for (const m of pageFile.code.matchAll(/^import\s+([A-Z][A-Za-z0-9_]*)\s+from\s+['"]([^'"]+\.vue)['"]/gm)) importedComponents.push({ name: m[1], from: m[2] })
    if (pageFile.code.includes('import HostChart')) importedComponents.push({ name: 'HostChart', from: '@/components/composition/HostChart.vue' })
  }
  const uniqImports = [...new Map(importedComponents.map((c) => [c.name, c])).values()]
  const componentsBlock = pageFile ? (/components:\s*\{([^}]*)\}/.exec(pageFile.code)?.[1] ?? '') : ''
  const unregisteredComponents = uniqImports.filter((c) => !new RegExp(`\\b${c.name}\\b`).test(componentsBlock)).map((c) => c.name)
  const generatedVue2PageRegistersComponents = Boolean(pageFile && /components:\s*\{/.test(pageFile.code) && unregisteredComponents.length === 0)

  // 生成页 as-is 阻塞（2.6 未映射）：TS 默认 + 2.6 的 vue 不导出 Composition API（components 由 P0 修复后不再阻塞）。
  // 手写 useComposition 是另一条独立问题（composition-api ref 不解包 → 需 isRef/plain handle），不阻塞生成页。
  const pageBlockers = []
  if (generatedVue2HasTs) pageBlockers.push('typescript-default')
  if (vue2FragmentImports.length) pageBlockers.push('vue-imports')
  if (uniqImports.length && !generatedVue2PageRegistersComponents) pageBlockers.push('missing-components')
  const handwrittenBlockers = compApiRef.refreshCalls === 0 ? ['ref-unwrap'] : []
  const blockers = [...pageBlockers, ...handwrittenBlockers]

  // C 方案实测证据（es-eui /demos/composition，由独立 e2e 实跑；文件由构建期证据生成，缺失时诚实为 null）
  let withMapping = null
  const evidencePath = join(ROOT, 'docs', 'demos', 'composition', 'es-eui-with-mapping.json')
  if (existsSync(evidencePath)) {
    try { withMapping = JSON.parse(readFileSync(evidencePath, 'utf8')) } catch { withMapping = null }
  }

  return {
    site: 'es-eui',
    vue: vue.version,
    compositionApi: caPkg.version,
    vueExports: {
      defineComponent: typeof vue.defineComponent,
      ref: typeof vue.ref,
      reactive: typeof vue.reactive,
    },
    compositionApiRef: { ...refProbe, isRef: compApiIsRef },
    useCompositionRefProbe: {
      // 真实 composition-api ref：默认不解包；传 isRef 后可解包；plain handle 始终可用
      compApiRef,
      compApiRefWithIsRef,
      plainHandle,
      v27LikeRef,
    },
    generatedVue2FragmentImports: vue2FragmentImports,
    generatedVue2PageUsesCompositionRuntime,
    generatedVue2HasTs,
    generatedVue2PageRegistersComponents,
    generatedVue2PageComponents: uniqImports.map((c) => c.name),
    generatedVue2UnregisteredComponents: unregisteredComponents,
    blockers,
    pageBlockers,
    handwrittenBlockers,
    verdict: 'not-runnable-as-is',
    summary:
      'es-eui 是 Vue 2.6.14 + @vue/composition-api 1.7.2：生成页为 Vue 2.7 形状 + 片段默认 TS，as-is 阻塞为 ' +
      (pageBlockers.length ? pageBlockers.join(' / ') : '无') +
      '；P0 已修 @4 Page 缺 components，并补 target 继承与 warning。C 方案（构建期 vue$→@es-plus/vue2/vue26 映射 + typescript:false）已在 es-eui /demos/composition 真实运行；手写 useComposition 在 2.6 需传 isRef 或 plain handle（' +
      (handwrittenBlockers.join(' / ') || '已可解包') +
      '）。',
    requirements: [
      'C（推荐且已实测）：Vue 2.6 宿主保持 2.6，构建期把 vue$ 映射到 @es-plus/vue2/vue26（默认导出真 Vue + 命名导出取自 @vue/composition-api），生成时 typescript:false；es-eui /demos/composition 即此路径的真实运行实例。',
      'Vue 2.7：原生 Composition API；生成物同样需 typescript:false 或 TS loader，并注册 components（P0 已修）。',
      'as-is 不可运行：es-eui（2.6）未启用映射时，TS 默认先挂、2.6 的 vue 不导出 defineComponent/ref；手写 useComposition 需 isRef 或 plain handle（comp-api ref 被 Object.seal，补不了 __v_isRef）。',
      '生成页本身是 Options API 内联接线（不用 useComposition；guard 用 @es-plus/vue2 的 evalExpr）；片段是 composition-api（from vue），因此 2.6 需要 host 映射。',
    ],
    withMapping,
  }
}

// ───────────────────────────── 主流程 ─────────────────────────────

async function buildArtifacts() {
  const { mod, cleanup } = await loadBundle()
  try {
    const call = mod.callTool

    // 1) 真实 generate_composition（@4）
    const gen = await call('generate_composition', SOURCE_PLAN)
    if (!gen.ok) throw new Error(`generate_composition 失败：${gen.text}`)
    const structured = gen.structuredContent
    const host = structured.host
    const envelope = { ...structured }
    delete envelope.host
    if (envelope.contract !== 'es-plus.composition@4') throw new Error(`期望 @4 信封，实际 ${envelope.contract}`)

    const textFiles = filesFromText(gen.text)
    const pageFile = textFiles.find((f) => f.path === 'Page.vue')
    if (!pageFile) throw new Error('generate_composition 文本里缺少 Page.vue')
    if (pageFile.code !== envelope.page.code) throw new Error('文本里的 Page.vue 与信封 page.code 不一致（提取逻辑有问题）')
    // 每个片段：文本（组合页实际 import 的 <node>.vue）与节点信封原始文件代码必须逐字节相同。
    const fragmentFiles = []
    envelope.nodes.forEach((nodeEnv, idx) => {
      const node = envelope.wires && SOURCE_PLAN.nodes.filter((n) => n.kind === 'fragment')[idx]
      if (!node) throw new Error(`找不到对应的 fragment 节点（index=${idx}）`)
      const expectedPath = `${node.id}.vue`
      const got = textFiles.find((f) => f.path === expectedPath)
      const original = nodeEnv.files?.[0]
      if (!got || !original) throw new Error(`节点 ${node.id} 的片段文件提取失败（期望 ${expectedPath}）`)
      if (got.code !== original.code) throw new Error(`节点 ${node.id} 的文本片段与节点信封代码不一致`)
      fragmentFiles.push({ id: node.id, path: expectedPath, code: got.code, artifact: nodeEnv.artifact, fingerprint: nodeEnv.fingerprint, originalPath: original.path })
    })
    const actualFiles = [...fragmentFiles.map((f) => ({ path: f.path, code: f.code })), { path: 'Page.vue', code: pageFile.code }]

    // 2) read_page：回读 compositionPlan
    const read = await call('read_page', { code: pageFile.code, label: 'Page.vue' })
    if (!read.ok) throw new Error(`read_page 失败：${read.text}`)
    const readPlan = planFromReadText(read.text)

    // 3) verify_artifact：用实际落盘文件名（<node>.vue + Page.vue）调用真实校验器
    const verify = await call('verify_artifact', { files: actualFiles, target: 'vue3', mode: 'composition' })
    if (!verify.ok || verify.structuredContent?.passed !== true) throw new Error(`verify_artifact 未通过：${verify.text}`)

    // 4) handoff：claim / eject 在组合页上的真实结果（当前不支持 → no-handoff-meta）
    const claim = await call('esplus_claim', { pageRef: pageFile.code, regionId: 'header' })
    const eject = await call('esplus_eject', { pageRef: pageFile.code })
    const handoff = {
      note: 'handoff@1 目前只覆盖整页 CRUD（generate_scene handoff:true）。组合页没有 host 区 / eject 元数据，esplus_claim / esplus_eject 明确报 no-handoff-meta；以下为真实工具结果，不是成功演示。',
      claim: { ok: claim.ok, text: claim.text },
      eject: { ok: eject.ok, text: eject.text },
    }

    // 5) 回放：read_page 取回的 plan 原样再生成 → 逐字节相同
    const replay = await call('generate_composition', readPlan)
    if (!replay.ok) throw new Error(`回放 generate_composition 失败：${replay.text}`)
    const replayPage = replay.structuredContent?.page
    const replayOk = {
      ok: true,
      fingerprintBefore: envelope.fingerprint,
      fingerprintAfter: replay.structuredContent?.fingerprint,
      fingerprintEqual: replay.structuredContent?.fingerprint === envelope.fingerprint,
      pageIdentical: replayPage?.code === pageFile.code,
    }
    if (!replayOk.fingerprintEqual || !replayOk.pageIdentical) throw new Error('read_page → generate_composition 回放不一致')

    // 6) 改一次：guard 放宽，重生成并对比
    const modifiedPlan = modifiedPlanOf(readPlan)
    const modified = await call('generate_composition', modifiedPlan)
    if (!modified.ok) throw new Error(`改后 generate_composition 失败：${modified.text}`)
    const modifiedFiles = filesFromText(modified.text)
    const modifiedPage = modifiedFiles.find((f) => f.path === 'Page.vue')
    const diff = diffLines(pageFile.code, modifiedPage.code)
    const verifyAfter = await call('verify_artifact', {
      files: modifiedFiles.map((f) => ({ path: f.path, code: f.code })),
      target: 'vue3',
      mode: 'composition',
    })
    const change = {
      description: '把「编辑」行按钮的 guard 从「仅待处理（pending）」放宽为「待处理或处理中（pending / processing）」；其余节点、layout、wires 不变。',
      guard: { before: readPlan.wires?.[0]?.guard, after: modifiedPlan.wires?.[0]?.guard },
      modifiedIntent: modifiedPlan,
      before: { fingerprint: envelope.fingerprint, pageLines: pageFile.code.split('\n').length },
      after: {
        fingerprint: modified.structuredContent?.fingerprint,
        pageLines: modifiedPage.code.split('\n').length,
        files: modifiedFiles.map((f) => f.path),
      },
      fingerprintChanged: modified.structuredContent?.fingerprint !== envelope.fingerprint,
      diff: { changedLines: diff.changedLines, hunks: diff.hunks, foldedSource: diff.foldedSource },
      verifyAfter: verifyAfter.structuredContent,
      note: '只展示对比结果，不写盘；生成的 Page.vue 仍是原始（仅 pending 可编辑）版本。',
    }
    if (!change.fingerprintChanged) throw new Error('改 guard 后指纹未变化')
    if (verifyAfter.structuredContent?.passed !== true) throw new Error('改后的产物未通过 verify_artifact')

    // 7) 运行时调试快照（真实 useComposition({debug:true})；生成的 Page.vue 本身没开 debug）
    const runtimeNodes = {}
    for (const node of readPlan.nodes ?? []) {
      if (node.kind === 'fragment') {
        if (node.scene === 'form') runtimeNodes[node.id] = { artifact: 'form', ref: { value: null } }
        else if (node.scene === 'table') {
          runtimeNodes[node.id] = {
            artifact: 'table',
            ref: { value: null },
            ...(node.role ? { role: node.role } : {}),
            rowActions: (node.intent.rowButtons ?? []).map((b) => String(b.key ?? b.name)),
          }
        } else if (node.scene === 'dialog') {
          runtimeNodes[node.id] = {
            artifact: node.intent.mode === 'component' ? 'dialog-component' : 'dialog-composable',
            ...(node.intent.mode === 'component' ? { ref: { value: null } } : { open: () => {} }),
            ...(node.role ? { role: node.role } : {}),
            title: node.intent.defaultTitle ?? node.id,
          }
        }
      } else if (node.kind === 'component') {
        runtimeNodes[node.id] = {
          artifact: 'component',
          ref: { value: null },
          ...(node.role ? { role: node.role } : {}),
          manifest: node.manifest ?? { exposes: [], emits: [] },
        }
      }
    }
    const runtimeProbe = mod.useComposition({
      behavior: readPlan.behavior ?? 'data-wiring',
      nodes: runtimeNodes,
      wires: envelope.wires,
      emit: () => {},
      debug: true,
    })
    const runtimeDebug = {
      resolution: runtimeProbe.debug.resolution,
      wiring: runtimeProbe.debug.wiring,
      note: '由真实 useComposition({debug:true}) 在同源 wires 上计算（Node 侧、无 DOM）。生成页内嵌的 wires 与 envelope.wires 逐字相同；页面运行时未开 debug（见页面「边界」）。',
    }

    // 8) 三端：同 plan 换 target 生成 + SFC 编译见证（不声称三端已运行）
    let vue3Compiled = false
    try {
      await compileVue3OrAntdv(actualFiles, 'vue3')
      vue3Compiled = true
    } catch (err) {
      failBuild(`vue3 编译见证失败：${err instanceof Error ? err.message : String(err)}`)
    }
    const targets = [
      { target: 'vue3', files: actualFiles.map((f) => f.path), pageLines: pageFile.code.split('\n').length, fingerprint: envelope.fingerprint, compiled: vue3Compiled, note: '主站实际运行（Element Plus）；verify_artifact 通过 + SFC 编译见证' },
    ]
    // 节点 intent 也带 target：generate_composition 按场景 schema 解析 intent 时会补默认 target=vue3，
    // 页面 target 与节点 target 必须一致（否则 emitter 拒绝混装）。这是工具 shape 的真实语义。
    const planForTarget = (target) => {
      const plan = JSON.parse(JSON.stringify(SOURCE_PLAN))
      plan.target = target
      for (const node of plan.nodes) if (node.kind === 'fragment') node.intent = { ...node.intent, target }
      return plan
    }
    let antdv = null
    for (const target of ['antdv', 'vue2']) {
      const res = await call('generate_composition', planForTarget(target))
      if (!res.ok) throw new Error(`${target} 生成失败：${res.text}`)
      const files = filesFromText(res.text)
      // antdv：额外跑 verify_artifact（target=antdv）并保留真实产物给 es-pc 站点与 docs。
      if (target === 'antdv') {
        const envelopeA = { ...res.structuredContent }
        const hostA = envelopeA.host
        delete envelopeA.host
        const verifyA = await call('verify_artifact', {
          files: files.map((f) => ({ path: f.path, code: f.code })),
          target: 'antdv',
          mode: 'composition',
        })
        if (!verifyA.ok || verifyA.structuredContent?.passed !== true) {
          throw new Error(`antdv 产物 verify_artifact 未通过：${verifyA.text}`)
        }
        if (JSON.stringify(envelopeA.wires) !== JSON.stringify(envelope.wires)) {
          throw new Error('antdv 的 wires 与 vue3 不一致（同一 plan 应得到同一份接线）')
        }
        antdv = { envelope: envelopeA, host: hostA, verify: verifyA.structuredContent, files }
      }
      try {
        if (target === 'vue2') compileVue2(files, target)
        else await compileVue3OrAntdv(files, target)
        targets.push({
          target,
          files: files.map((f) => f.path),
          pageLines: files.find((f) => f.path === 'Page.vue')?.code.split('\n').length ?? 0,
          fingerprint: res.structuredContent?.fingerprint,
          compiled: true,
          note: target === 'antdv' ? 'Ant Design Vue 适配器；同 plan 生成、SFC 编译通过，并已在 es-pc /demos/composition 真实运行' : 'Vue 2.7 形状的 Options API 内联页 + 片段；P0 后已注册 components；2.7 原生（需 TS 设置/loader）、2.6 经 vue26 映射（es-eui /demos/composition 实测，见 compat）',
        })
      } catch (err) {
        failBuild(`${target} 编译见证失败：${err instanceof Error ? err.message : String(err)}`)
        targets.push({ target, files: files.map((f) => f.path), compiled: false, error: String(err?.message ?? err) })
      }
    }
    const vue2Res = await call('generate_composition', planForTarget('vue2'))
    const vue2Files = vue2Res.ok ? filesFromText(vue2Res.text) : []
    const esEui = probeEsEui(mod.useComposition, vue2Files)

    // 9) 工具调用记录（完整文本供 docs；站点只带摘要）
    const mcpCalls = [
      { tool: 'generate_composition', ok: gen.ok, args: SOURCE_PLAN, text: gen.text, summary: { contract: envelope.contract, fingerprint: envelope.fingerprint, files: actualFiles.map((f) => f.path), warnings: envelope.warnings.length } },
      { tool: 'read_page', ok: read.ok, args: { label: 'Page.vue', code: '（Page.vue 全文，见 generated/Page.vue）' }, text: read.text, summary: { kind: 'composition', contract: read.text.match(/es-plus\.composition-source@\d+/)?.[0] ?? 'composition-source', planKeys: Object.keys(readPlan) } },
      { tool: 'verify_artifact', ok: verify.ok, args: { target: 'vue3', mode: 'composition', files: actualFiles.map((f) => f.path) }, text: verify.text, summary: { passed: verify.structuredContent?.passed, checks: verify.structuredContent?.checks?.length } },
      { tool: 'esplus_claim', ok: claim.ok, args: { pageRef: '（Page.vue 全文）', regionId: 'header' }, text: claim.text, summary: { error: claim.text.split('\n')[0] } },
      { tool: 'esplus_eject', ok: eject.ok, args: { pageRef: '（Page.vue 全文）' }, text: eject.text, summary: { error: eject.text.split('\n')[0] } },
      { tool: 'generate_composition', ok: modified.ok, args: modifiedPlan, text: modified.text, summary: { fingerprint: modified.structuredContent?.fingerprint, changed: change.fingerprintChanged } },
      { tool: 'generate_composition', ok: replay.ok, args: readPlan, text: replay.text, summary: { fingerprint: replay.structuredContent?.fingerprint, replay: true, pageIdentical: replayOk.pageIdentical } },
    ]

    const fileMeta = actualFiles.map((f) => ({
      path: f.path,
      lines: f.code.split('\n').length,
      bytes: Buffer.byteLength(f.code, 'utf8'),
    }))

    const sourceIntent = JSON.parse(JSON.stringify(SOURCE_PLAN))
    const mcpSummary = {
      note: '以下调用由构建脚本直接驱动 mcp-server 的真实工具 handler（入参过工具自己的 zod shape）；本页产物没有调用 LLM。完整文本见 docs/demos/composition/mcp-calls.json。',
      calls: mcpCalls.map((c) => ({
        tool: c.tool,
        ok: c.ok,
        args: c.args,
        summary: c.summary,
        textPreview: c.text.split('\n').slice(0, 5).join('\n'),
      })),
    }

    // 10) 站点数据（artifacts.json）与 docs 产物
    const artifacts = {
      meta: {
        name: SOURCE_PLAN.name,
        target: 'vue3',
        behavior: SOURCE_PLAN.behavior,
        contract: envelope.contract,
        generatedBy: 'scripts/gen-composition-demo.mjs',
        note: '本文件由构建期脚本从真实 MCP 工具输出生成；页面不手抄生成物。',
      },
      intent: sourceIntent,
      readPage: { ok: true, kind: 'composition', contract: 'es-plus.composition-source@1', compositionPlan: readPlan },
      envelope,
      host,
      verify: verify.structuredContent,
      handoff,
      change,
      replay: replayOk,
      runtimeDebug,
      mcp: mcpSummary,
      compat: { targets, esEui, esPc: { status: 'running', note: 'es-pc /demos/composition 真实运行同 plan 的 antdv 生成页（宿主注入 mock、slot header、页面事件）；主站运行 vue3。' } },
      files: fileMeta,
      warnings: envelope.warnings,
      claims: {
        generated: 'Page.vue 与三个片段来自真实 generate_composition（@4）→ 构建期落盘；主站按原字节 import 运行。',
        handwritten: '手写等价使用同一批片段 + HostChart + useComposition({debug:true})；布局/接线手写。',
        verify: 'verify_artifact 真实通过（用实际落盘文件名：<node>.vue + Page.vue）。',
        handoff: 'claim/eject 真实报 no-handoff-meta（组合页暂无 handoff@1）；未伪造成功。',
      },
    }

    const docsReadPage = {
      kind: 'composition',
      contract: 'es-plus.composition-source@1',
      compositionPlan: readPlan,
    }
    const docsChange = {
      description: change.description,
      guard: change.guard,
      modifiedIntent: change.modifiedIntent,
      before: change.before,
      after: change.after,
      fingerprintChanged: change.fingerprintChanged,
      diff: change.diff,
      verifyAfter: change.verifyAfter,
      replay: replayOk,
      note: change.note,
    }
    const docsCompat = { targets, esEui, esPc: artifacts.compat.esPc }
    const docsRuntimeDebug = runtimeDebug

    // es-pc（Ant Design Vue）站点消费的生成资产：同一 plan 的 antdv 产物 + 运行调试数据。
    const esPcArtifacts = antdv
      ? {
          meta: {
            name: SOURCE_PLAN.name,
            target: 'antdv',
            behavior: SOURCE_PLAN.behavior,
            contract: antdv.envelope.contract,
            generatedBy: 'scripts/gen-composition-demo.mjs',
            note: '本文件由构建期脚本从真实 generate_composition（target=antdv）输出生成；es-pc 页面不手抄生成物。',
          },
          intent: sourceIntent,
          envelope: antdv.envelope,
          host: antdv.host,
          verify: antdv.verify,
          runtimeDebug,
          compat: { targets, esEui, esPc: artifacts.compat.esPc },
          files: antdv.files.map((f) => ({ path: f.path, lines: f.code.split('\n').length, bytes: Buffer.byteLength(f.code, 'utf8') })),
          warnings: antdv.envelope.warnings,
          mainSite: { route: '/demos/composition', fingerprint: envelope.fingerprint },
          claims: {
            generated: 'Page.vue 与三个片段来自真实 generate_composition（composition@4, target=antdv）→ 构建期落盘；es-pc 按原字节 import 运行。',
            verify: 'verify_artifact 以 target=antdv 真实通过（实际落盘文件名：<node>.vue + Page.vue）。',
            sameIntent: '与主站 /demos/composition 使用同一份意图表（5 节点 / tabs / 3 显式 wire / 同一 guard），wires 逐字相同；产物包名与 UI 组件按 antdv 适配。',
          },
        }
      : null
    const esPcSiteFiles = antdv
      ? {
          'Page.vue': antdv.files.find((f) => f.path === 'Page.vue').code,
          ...Object.fromEntries(antdv.files.filter((f) => f.path !== 'Page.vue').map((f) => [f.path, f.code])),
          'artifacts.json': JSON.stringify(esPcArtifacts, null, 2) + '\n',
        }
      : {}

    const docsFiles = {
      'intent.json': JSON.stringify(sourceIntent, null, 2) + '\n',
      'read-page.json': JSON.stringify(docsReadPage, null, 2) + '\n',
      'envelope.json': JSON.stringify(envelope, null, 2) + '\n',
      'host.json': JSON.stringify(host, null, 2) + '\n',
      'verify.json': JSON.stringify(verify.structuredContent, null, 2) + '\n',
      'handoff.json': JSON.stringify(handoff, null, 2) + '\n',
      'change.json': JSON.stringify(docsChange, null, 2) + '\n',
      'runtime-debug.json': JSON.stringify(docsRuntimeDebug, null, 2) + '\n',
      'compat.json': JSON.stringify(docsCompat, null, 2) + '\n',
      'mcp-calls.json': JSON.stringify(
        {
          note: mcpSummary.note,
          calls: mcpCalls.map((c) => ({
            tool: c.tool,
            ok: c.ok,
            args: c.args,
            summary: c.summary,
            text: c.tool === 'generate_composition' && c.summary?.replay ? `（回放：逐字节相同的 Page.vue；完整文本略，见 replay 摘要）` : c.text,
          })),
        },
        null,
        2,
      ) + '\n',
      'generated/Page.vue': pageFile.code,
      ...Object.fromEntries(fragmentFiles.map((f) => [`generated/${f.path}`, f.code])),
      ...(antdv
        ? {
            'generated-antdv/Page.vue': antdv.files.find((f) => f.path === 'Page.vue').code,
            ...Object.fromEntries(antdv.files.filter((f) => f.path !== 'Page.vue').map((f) => [`generated-antdv/${f.path}`, f.code])),
            'targets/antdv/envelope.json': JSON.stringify(antdv.envelope, null, 2) + '\n',
            'targets/antdv/host.json': JSON.stringify(antdv.host, null, 2) + '\n',
            'targets/antdv/verify.json': JSON.stringify(antdv.verify, null, 2) + '\n',
          }
        : {}),
    }

    const siteFiles = {
      'Page.vue': pageFile.code,
      ...Object.fromEntries(fragmentFiles.map((f) => [f.path, f.code])),
      'artifacts.json': JSON.stringify(artifacts, null, 2) + '\n',
    }

    return { docsFiles, siteFiles, esPcSiteFiles, summary: { envelope, actualFiles, targets, esEui, change, replayOk, verify: verify.structuredContent, antdv } }
  } finally {
    cleanup()
  }
}

// ───────────────────────────── 落盘 / 校验 ─────────────────────────────

function rel(abs) {
  return relative(ROOT, abs).replace(/\\/g, '/')
}

function stripVolatile(text) {
  // 目前所有产物都要求逐字节确定；保留钩子以便将来出现时间戳时局部剔除。
  // Windows 工作区可能以 CRLF 检出；比较时按 LF 归一，避免把 EOL 当成内容漂移。
  return text.replace(/\r\n/g, '\n')
}

async function main() {
  const built = await buildArtifacts()
  const outputs = new Map()
  for (const [name, text] of Object.entries(built.docsFiles)) outputs.set(join(DOCS_DIR, name), text)
  for (const [name, text] of Object.entries(built.siteFiles)) outputs.set(join(SITE_DIR, name), text)
  for (const [name, text] of Object.entries(built.esPcSiteFiles)) outputs.set(join(SITE_PC_DIR, name), text)

  if (CHECK) {
    let drift = 0
    for (const [abs, text] of outputs) {
      const existing = existsSync(abs) ? readFileSync(abs, 'utf8') : null
      if (existing === null) {
        failBuild(`缺少生成物：${rel(abs)}`)
        drift++
      } else if (stripVolatile(existing) !== stripVolatile(text)) {
        failBuild(`生成物漂移：${rel(abs)}（重跑 node scripts/gen-composition-demo.mjs）`)
        drift++
      }
    }
    if (drift === 0) console.log(`✅ 组合工作台生成物一致：${outputs.size} 份（docs/demos/composition + es-plus-docs/src/components/composition/generated + es-pc/src/components/composition/generated）`)
    return
  }

  for (const [abs, text] of outputs) {
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, text, 'utf8')
  }
  const s = built.summary
  console.log(`✅ 组合工作台已生成：${outputs.size} 份文件`)
  console.log(`   contract: ${s.envelope.contract} · fingerprint: ${s.envelope.fingerprint}`)
  console.log(`   files: ${s.actualFiles.map((f) => f.path).join(', ')}`)
  console.log(`   host.runtime.files: ${(s.envelope && JSON.parse(readFileSync(join(DOCS_DIR, 'host.json'), 'utf8')).runtime?.files)?.join(', ')}`)
  console.log(`   verify: ${s.verify?.passed ? 'passed' : 'FAILED'} (${s.verify?.checks?.length ?? 0} checks)`)
  console.log(`   read_page → replay: pageIdentical=${s.replayOk.pageIdentical} fingerprintEqual=${s.replayOk.fingerprintEqual}`)
  console.log(`   modified: ${s.change.before.fingerprint} → ${s.change.after.fingerprint} (changed=${s.change.fingerprintChanged}, diff lines=${s.change.diff.changedLines})`)
  console.log(`   claim/eject: ${built.summary ? 'real no-handoff-meta' : ''}`)
  console.log(`   targets: ${s.targets.map((t) => `${t.target}:${t.compiled ? 'compiled' : 'FAILED'}`).join(' · ')}`)
  console.log(`   es-pc: ${s.antdv ? `antdv 产物已落盘（${s.antdv.files.map((f) => f.path).join(', ')}；fingerprint ${s.antdv.envelope.fingerprint}；verify passed=${s.antdv.verify.passed}）` : '未生成'}`)
  console.log(`   es-eui: vue ${s.esEui.vue} · ref.__v_isRef=${s.esEui.compositionApiRef.hasVIsRef} · useComposition: compApi=${s.esEui.useCompositionRefProbe.compApiRef.refreshCalls} / +isRef=${s.esEui.useCompositionRefProbe.compApiRefWithIsRef.refreshCalls} / plain=${s.esEui.useCompositionRefProbe.plainHandle.refreshCalls} · blockers=${s.esEui.blockers.join(',')} · withMapping=${s.esEui.withMapping?.status ?? 'none'}`)
}

main().catch((err) => {
  console.error(err?.stack ?? err)
  process.exitCode = 1
})
