#!/usr/bin/env node
/**
 * es-eui（Vue 2.6）「映射版组合工作台」的**构建期生成器 + 新鲜度守卫**。
 *
 * ## 它做什么
 *
 * 用**真实的 MCP 工具 handler**（与 `mcp-server` 注册的同一份实现，esbuild 现打包 `src`，
 * 不读 `build/`）把主站 / es-pc / es-eui 共用的 OrderOps 意图（`docs/demos/composition/intent.json`）
 * 生成成 **es-eui 可运行的 Vue 2.6 映射产物**：
 *
 *   intent（只改 target/typescript）
 *     → generate_composition({ target:'vue2', 所有 fragment intent 显式 target:'vue2' + typescript:false })
 *     → 断言：@4 信封 / Page.vue 由生成器产出 `components: { Filters, Orders, Edit, HostChart }` /
 *             所有产物无 `<script lang="ts">` / 文本片段与信封逐字节一致 / HostChart 路径为
 *             `@/components/composition/HostChart.vue`
 *     → verify_artifact({ target:'vue2', mode:'composition' })（结构校验，不编译不运行）
 *     → read_page(Page.vue) → 原样回放 generate_composition → 指纹与 Page.vue 逐字节一致
 *     → 用 es-eui 自己的 vue-template-compiler@2.6 编译 4 个 SFC 模板（编译见证）
 *     → 记录宿主观测事实（vue 2.6.14 / composition-api 1.7.2 / vue.config.js 是否已切
 *       `vue$ → @es-plus/vue2/vue26` / 该子路径产物是否已构建）
 *
 * 落盘（`es-eui/src/components/composition/generated-vue2/`，**页面不手抄生成物**）：
 *   - `Page.vue` + `filters.vue` + `orders.vue` + `edit.vue`：generate_composition 原字节；
 *   - `manifest.json`：意图、信封摘要、verify、回放、运行时同源快照、MCP 调用摘要、源码全文
 *     （es-eui 没有 Vite 的 `?raw` / raw-loader，源码 tabs 从 manifest.sources 读，内容与
 *     落盘文件逐字节一致，由 `--check` 重放校验）、宿主映射事实与边界声明。
 *
 * 为什么需要映射：生成器的 Vue 2 产物按 **Vue 2.7 形状**发出（片段 `import { defineComponent, ref }
 * from 'vue'`），es-eui 保持 Vue 2.6.14。宿主 `es-eui/vue.config.js` 在构建期把 `vue$` 映射到
 * `@es-plus/vue2/vue26`（默认导出真实 Vue 2.6；`defineComponent/ref/...` 取自 `@vue/composition-api`），
 * 同时把 `vue/dist/vue.runtime.esm.js$` pin 到 es-eui 的 Vue 2.6.14，避免 shim 解析到
 * `packages/vue2/node_modules/vue`（2.7）。本脚本的 `--check` 会同时要求该映射已落地且子路径产物已构建。
 *
 * ## 用法
 *   node scripts/gen-eui-composition-demo.mjs           # 生成 / 重写（依赖 P0：Page 自动注册 components）
 *   node scripts/gen-eui-composition-demo.mjs --check   # 重算并与磁盘逐字节比对（CI；同时校验映射已切正式子路径）
 *
 * 退出码：0 = 成功 / 一致；1 = 生成失败、P0 未落地、映射未切或产物漂移。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const CHECK = process.argv.includes('--check')
const DOC_INTENT = join(ROOT, 'docs', 'demos', 'composition', 'intent.json')
const OUT_DIR = join(ROOT, 'es-eui', 'src', 'components', 'composition', 'generated-vue2')
const MANIFEST_FILE = 'manifest.json'
const HOST_CHART_REL = 'es-eui/src/components/composition/HostChart.vue'
const EXPECTED_CHART_IMPORT = '@/components/composition/HostChart.vue'
const VUE_CONFIG = join(ROOT, 'es-eui', 'vue.config.js')
const SHIM_DIST = join(ROOT, 'packages', 'vue2', 'dist', 'vue26.js')
const HOST_SITE = 'es-eui'

const failBuild = (message) => {
  console.error(`❌ ${message}`)
  process.exitCode = 1
}

// ───────────────────────────── 意图（唯一手写输入：与主站/es-pc 同一份）─────────────────────────────

/**
 * 读取仓库里那份**共用意图**，只做两处 es-eui 必需改动：
 *   1. 页面 target → vue2；
 *   2. 每个 fragment intent 显式 `target:'vue2'`（即使 P0 已让页面 target 向下继承，也显式写死，
 *      让「一页不能混装两个框架」的契约在输入上自证）并 `typescript:false`（es-eui 无 TS loader）。
 *
 * 其余（节点、字段、rowButtons、layout、3 条显式 wire 与 guard）逐字沿用主站意图 —— 不另抄一份。
 */
function vue26IntentFromDocs() {
  if (!existsSync(DOC_INTENT)) throw new Error(`缺少共用意图：${relative(ROOT, DOC_INTENT)}`)
  const raw = JSON.parse(readFileSync(DOC_INTENT, 'utf8'))
  const plan = JSON.parse(JSON.stringify(raw))
  plan.target = 'vue2'
  let fragments = 0
  for (const node of plan.nodes) {
    if (node.kind === 'fragment') {
      node.intent = { ...node.intent, target: 'vue2', typescript: false }
      fragments += 1
    }
  }
  if (fragments !== 3) throw new Error(`期望 3 个 fragment 节点（filters/orders/edit），实际 ${fragments}`)
  const chart = plan.nodes.find((n) => n.kind === 'component')
  if (!chart || chart.importFrom !== EXPECTED_CHART_IMPORT) {
    throw new Error(`意图里的组件节点应为 HostChart（importFrom=${EXPECTED_CHART_IMPORT}），实际 ${JSON.stringify(chart)}`)
  }
  if (!existsSync(join(ROOT, HOST_CHART_REL))) throw new Error(`缺少宿主组件：${HOST_CHART_REL}`)
  return plan
}

// ───────────────────────────── 工具调用 bundle（与 gen-composition-demo.mjs 同一条路）─────────────────────────────

/**
 * 打包 mcp-server 的真实工具注册函数 + 需要的库函数。
 * 假 server 捕获 `server.tool`，入参先过工具自己的 zod shape（与客户端同一道校验），再调 handler。
 * `@es-plus/shared` / `@es-plus/core` 显式指向 `src`，避免陈旧 build 让生成物展示旧行为。
 */
async function loadBundle() {
  const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-eui-comp-demo-'))
  const entry = join(tmp, 'entry.ts')
  const q = (p) => JSON.stringify(join(ROOT, p).replace(/\\/g, '/'))
  writeFileSync(
    entry,
    [
      "import { z } from 'zod'",
      `import { registerGenerateComposition } from ${q('packages/mcp-server/src/tools/generate-composition.ts')}`,
      `import { registerReadPage } from ${q('packages/mcp-server/src/tools/read-page.ts')}`,
      `import { registerVerifyArtifact } from ${q('packages/mcp-server/src/tools/verify-artifact.ts')}`,
      `export { useComposition } from ${q('packages/core/src/composition-runtime.ts')}`,
      'function collect() {',
      '  const tools = {}',
      '  const fake = { tool: (...args) => {',
      '    if (typeof args[0] === "string") { const [name, desc, shape, handler] = args; tools[name] = { desc, shape, handler } }',
      '    else { const [name, opts] = args; tools[name] = { desc: opts.description, shape: opts.inputSchema ?? {}, handler: opts.callback ?? opts.handler } }',
      '  } }',
      "  registerGenerateComposition(fake, 'full')",
      "  registerReadPage(fake, 'full')",
      '  registerVerifyArtifact(fake)',
      '  return tools',
      '}',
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
    let k = j + 1
    while (k < lines.length && !lines[k].startsWith('```')) k++
    if (k >= lines.length) break
    files.push({ path: m[1], code: lines.slice(j + 1, k).join('\n') })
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

const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex')

// ───────────────────────────── 生成物断言（P0 契约）─────────────────────────────

/**
 * 断言 @4 Page 由**生成器**注册了全部片段 + 宿主组件（P0 修复：`v4Vue2PageCode` 输出
 * `components: { Filters, Orders, Edit, HostChart }`）。绝不手工补 components：缺了就让生成失败，
 * 因为那意味着 P0 未落地、产物在 Vue 2 里会退化成未知标签（生产构建静默空壳）。
 */
function assertPageContract(pageFile, fragmentFiles) {
  const pageCode = pageFile.code
  const imports = [...pageCode.matchAll(/^import\s+([A-Z][A-Za-z0-9_]*)\s+from\s+['"]([^'"]+\.vue)['"]/gm)].map((m) => ({
    name: m[1],
    from: m[2],
  }))
  // HostChart 的 import 在 Page.vue 里是 `import HostChart from '@/components/composition/HostChart.vue'`；
  // 上面的正则要求本地名大写开头，能同时捕获片段与组件。
  const expected = [
    { name: 'Filters', from: './filters.vue' },
    { name: 'Orders', from: './orders.vue' },
    { name: 'Edit', from: './edit.vue' },
    { name: 'HostChart', from: EXPECTED_CHART_IMPORT },
  ]
  for (const e of expected) {
    const got = imports.find((i) => i.name === e.name)
    if (!got) throw new Error(`Page.vue 缺少 import ${e.name} from '${e.from}'（实际 imports: ${JSON.stringify(imports)}）`)
    if (got.from !== e.from) throw new Error(`Page.vue 的 ${e.name} import 路径是 ${got.from}，应为 ${e.from}`)
  }
  const block = /components:\s*\{([^}]*)\}/.exec(pageCode)
  if (!block) {
    throw new Error(
      "Page.vue 缺少 `components: { ... }` —— @4 的 components 注册修复（P0）尚未落地；" +
        '不要手改生成物补，等生成器修复后重跑本脚本。',
    )
  }
  const registered = block[1].split(',').map((s) => s.trim()).filter(Boolean)
  for (const e of expected) {
    if (!registered.includes(e.name)) {
      throw new Error(`Page.vue 的 components 未注册 ${e.name}（实际 components: { ${registered.join(', ')} }）`)
    }
  }

  // 所有产物必须是 JS（无 <script lang="ts">）：es-eui 无 TS loader，typescript:false 是运行前提之一。
  const all = [...fragmentFiles, pageFile]
  for (const f of all) {
    if (/<script[^>]*\blang=["']ts["']/.test(f.code)) {
      throw new Error(`${f.path} 仍含 <script lang="ts"> —— 片段 intent 的 typescript:false 没有生效`)
    }
  }
  for (const f of fragmentFiles) {
    if (!/<script>/.test(f.code)) throw new Error(`${f.path} 不是 JS 片段（缺少 <script>）`)
    if (!/from ['"]vue['"]/.test(f.code)) {
      throw new Error(`${f.path} 没有从 'vue' 导入 —— 与 Vue 2.7 形状前提不符（2.6 映射正是为它而设）`)
    }
  }
  if (!/<script>/.test(pageCode)) throw new Error('Page.vue 不是 Options API JS 页（缺少 <script>）')
  if (!/from ['"]@es-plus\/vue2['"]/.test(pageCode)) throw new Error("Page.vue 未从 '@es-plus/vue2' 导入 evalExpr")

  // 嵌入 Page 的 source plan 必须带显式 target=vue2 与 typescript=false（查询/核对意图）。
  if (!pageCode.includes('"target":"vue2"')) throw new Error('Page.vue 的 __esPlusCompositionSource 未记录 target=vue2')
  if (!pageCode.includes('"typescript":false')) throw new Error('Page.vue 的 __esPlusCompositionSource 未记录 typescript=false')

  return { imported: imports, registered }
}

// ───────────────────────────── Vue 2.6 编译见证 ─────────────────────────────

/**
 * 用 **es-eui 自己的 vue-template-compiler@2.6** 编译 4 个 SFC 的模板（只证明模板语法在 2.6 编译器
 * 下可编译，不证明运行；运行由 subsite-eui e2e 证明）。与主站脚本的 vue@2.7 compiler-sfc 互补。
 */
function compileVue26(files) {
  const req = createRequire(join(ROOT, 'es-eui', 'package.json'))
  const compiler = req('vue-template-compiler')
  const compilerVersion = req('vue-template-compiler/package.json').version
  const vueVersion = req('vue/package.json').version
  const out = { vue: vueVersion, compiler: compilerVersion, files: {}, errors: [] }
  if (!/^2\.6\.\d+$/.test(vueVersion)) {
    throw new Error(`es-eui 的 vue 应为 2.6.x（真实 2.6 映射证据），实际 ${vueVersion} —— 依赖被改了吗？`)
  }
  for (const f of files) {
    if (!f.path.endsWith('.vue')) continue
    const sfc = compiler.parseComponent(f.code)
    if (!sfc.template) {
      out.files[f.path] = { template: false }
      continue
    }
    const res = compiler.compile(sfc.template.content, { outputSourceRange: true })
    const errors = (res.errors || []).map((e) => e.msg || String(e))
    const tips = (res.tips || []).map((t) => t.msg || String(t))
    out.files[f.path] = { template: true, errors, tips }
    for (const e of errors) out.errors.push(`${f.path}: ${e}`)
  }
  return out
}

// ───────────────────────────── 宿主映射事实 ─────────────────────────────

/**
 * 仅记录**可核对的事实**（不凭记忆写版本）：
 *   - es-eui 实际安装的 vue / @vue/composition-api 版本；
 *   - vue.config.js 的 `vue$` 是否指向正式 `vue26` 子路径，并 pin 了 `vue/dist/vue.runtime.esm.js$`；
 *   - `packages/vue2/dist/vue26.js` 是否已构建。
 * `--check` 要求两项映射事实都为 true（最终必须切正式子路径）。
 */
function hostMappingEvidence() {
  const req = createRequire(join(ROOT, 'es-eui', 'package.json'))
  const vueVersion = req('vue/package.json').version
  const compositionApiVersion = req('@vue/composition-api/package.json').version
  const vueConfig = existsSync(VUE_CONFIG) ? readFileSync(VUE_CONFIG, 'utf8') : ''
  const vueAliasLine = (vueConfig.match(/^\s*vue\$:\s*(.+)$/m) || [])[1] || ''
  const runtimePinLine = (vueConfig.match(/^\s*['"]vue\/dist\/vue\.runtime\.esm\.js\$['"]:\s*(.+)$/m) || [])[1] || ''
  return {
    site: HOST_SITE,
    vue: vueVersion,
    compositionApi: compositionApiVersion,
    mapping: 'vue$ → @es-plus/vue2/vue26（构建产物 packages/vue2/dist/vue26.js）',
    mappingConfigured: /vue26/.test(vueAliasLine),
    runtimeBoundToEuiVue: /node_modules\/vue\/dist\/vue\.runtime\.esm\.js/.test(runtimePinLine),
    shimBuilt: existsSync(SHIM_DIST),
    vueAlias: vueAliasLine.trim(),
    runtimePin: runtimePinLine.trim(),
  }
}

// ───────────────────────────── 主流程 ─────────────────────────────

async function buildArtifacts() {
  const plan = vue26IntentFromDocs()
  const { mod, cleanup } = await loadBundle()
  try {
    const call = mod.callTool

    // 1) 真实 generate_composition（@4, target=vue2, typescript=false）
    const gen = await call('generate_composition', plan)
    if (!gen.ok) throw new Error(`generate_composition 失败：${gen.text}`)
    const structured = gen.structuredContent
    const envelopeRaw = { ...structured }
    delete envelopeRaw.host
    if (envelopeRaw.contract !== 'es-plus.composition@4') throw new Error(`期望 @4 信封，实际 ${envelopeRaw.contract}`)
    if (envelopeRaw.target !== 'vue2') throw new Error(`页面 target 应为 vue2，实际 ${envelopeRaw.target}`)

    const textFiles = filesFromText(gen.text)
    const pageFile = textFiles.find((f) => f.path === 'Page.vue')
    if (!pageFile) throw new Error('generate_composition 文本里缺少 Page.vue')
    if (pageFile.code !== envelopeRaw.page.code) throw new Error('文本里的 Page.vue 与信封 page.code 不一致（提取逻辑有问题）')

    // 片段：文本（组合页实际 import 的 <node>.vue）与节点信封原始文件代码必须逐字节相同。
    const fragmentNodes = plan.nodes.filter((n) => n.kind === 'fragment')
    const fragmentFiles = []
    envelopeRaw.nodes.forEach((nodeEnv, idx) => {
      const node = fragmentNodes[idx]
      if (!node) throw new Error(`找不到对应的 fragment 节点（index=${idx}）`)
      const expectedPath = `${node.id}.vue`
      const got = textFiles.find((f) => f.path === expectedPath)
      const original = nodeEnv.files?.[0]
      if (!got || !original) throw new Error(`节点 ${node.id} 的片段文件提取失败（期望 ${expectedPath}）`)
      if (got.code !== original.code) throw new Error(`节点 ${node.id} 的文本片段与节点信封代码不一致`)
      fragmentFiles.push({ id: node.id, path: expectedPath, code: got.code, artifact: nodeEnv.artifact, fingerprint: nodeEnv.fingerprint })
    })
    if (fragmentFiles.length !== 3) throw new Error(`期望 3 个片段（filters/orders/edit），实际 ${fragmentFiles.length}`)
    const actualFiles = [...fragmentFiles.map((f) => ({ path: f.path, code: f.code })), { path: 'Page.vue', code: pageFile.code }]

    // P0 契约：components 由生成器产出（本脚本只断言，不补）
    const pageContract = assertPageContract(pageFile, fragmentFiles)

    // 2) verify_artifact（结构校验：只判形状/路径/结构，不编译不运行）
    const verify = await call('verify_artifact', { files: actualFiles, target: 'vue2', mode: 'composition' })
    if (!verify.ok || verify.structuredContent?.passed !== true) {
      throw new Error(`verify_artifact 未通过：${verify.text}`)
    }

    // 3) read_page 回读 → 原样回放：指纹与 Page.vue 逐字节相同（确定性生成）
    const read = await call('read_page', { code: pageFile.code, label: 'Page.vue' })
    if (!read.ok) throw new Error(`read_page 失败：${read.text}`)
    const readPlan = planFromReadText(read.text)
    const replay = await call('generate_composition', readPlan)
    if (!replay.ok) throw new Error(`回放 generate_composition 失败：${replay.text}`)
    const replayPage = replay.structuredContent?.page
    const replayOk = {
      fingerprintBefore: envelopeRaw.fingerprint,
      fingerprintAfter: replay.structuredContent?.fingerprint,
      fingerprintEqual: replay.structuredContent?.fingerprint === envelopeRaw.fingerprint,
      pageIdentical: replayPage?.code === pageFile.code,
      readTarget: readPlan.target,
    }
    if (!replayOk.fingerprintEqual || !replayOk.pageIdentical) throw new Error('read_page → generate_composition 回放不一致')

    // 4) Vue 2.6 模板编译见证
    const compile = compileVue26(actualFiles)
    if (compile.errors.length) throw new Error(`Vue 2.6 模板编译失败：${compile.errors.join('; ')}`)

    // 5) 构建期同源快照（真实 useComposition({debug:true})；生成页本身没开 debug）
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
      wires: envelopeRaw.wires,
      emit: () => {},
      debug: true,
    })
    const runtimeDebug = {
      resolution: runtimeProbe.debug.resolution,
      wiring: runtimeProbe.debug.wiring,
      note: '由真实 useComposition({debug:true}) 在同源 wires 上于构建期计算（Node 侧、无 DOM）；生成页内嵌 wires 与信封 wires 逐字相同，页面运行时未开 debug（见页面「边界」）。',
    }

    // 6) 信封摘要（源码在 sources / files；这里留结构与接线证据）
    const compactNodes = (envelopeRaw.nodes || []).map((n) => ({
      contract: n.contract,
      scene: n.scene,
      artifact: n.artifact,
      target: n.target,
      ...(n.mode ? { mode: n.mode } : {}),
      ...(n.fingerprint ? { fingerprint: n.fingerprint } : {}),
      ...(n.files ? { files: n.files.map((f) => f.path) } : {}),
      ...(n.warnings && n.warnings.length ? { warnings: n.warnings } : {}),
    }))
    const envelope = {
      contract: envelopeRaw.contract,
      name: envelopeRaw.name,
      target: envelopeRaw.target,
      behavior: envelopeRaw.behavior,
      nodes: compactNodes,
      components: envelopeRaw.components,
      slots: envelopeRaw.slots,
      layout: envelopeRaw.layout,
      roles: envelopeRaw.roles,
      wires: envelopeRaw.wires,
      faces: envelopeRaw.faces,
      page: { path: 'Page.vue', lines: pageFile.code.split('\n').length, bytes: Buffer.byteLength(pageFile.code, 'utf8') },
      warnings: envelopeRaw.warnings,
      fingerprint: envelopeRaw.fingerprint,
    }

    // 7) 产物元信息
    const fileMeta = actualFiles.map((f) => ({
      path: f.path,
      lines: f.code.split('\n').length,
      bytes: Buffer.byteLength(f.code, 'utf8'),
      sha256: sha256(f.code),
    }))

    const host = hostMappingEvidence()

    const manifest = {
      meta: {
        name: plan.name,
        target: 'vue2',
        typescript: false,
        behavior: plan.behavior,
        contract: envelope.contract,
        fingerprint: envelope.fingerprint,
        generatedBy: 'scripts/gen-eui-composition-demo.mjs',
        sourceIntent: 'docs/demos/composition/intent.json',
        hostSite: HOST_SITE,
        note: '本文件与 Page.vue / 三个片段均由构建期脚本从真实 generate_composition({target:"vue2"}) 输出落盘；页面不手抄生成物，源码 tabs 读 manifest.sources（与落盘文件逐字节一致，--check 重放校验）。',
      },
      host,
      components: {
        imported: pageContract.imported,
        registered: pageContract.registered,
        note: 'P0：Page.vue 的 components 由生成器（v4Vue2PageCode）产出，本脚本只断言、不手改。',
      },
      files: fileMeta,
      sources: Object.fromEntries(actualFiles.map((f) => [f.path, f.code])),
      intent: plan,
      verify: verify.structuredContent,
      replay: replayOk,
      readPage: {
        ok: true,
        kind: 'composition',
        target: readPlan.target,
        nodeCount: (readPlan.nodes || []).length,
        wireCount: (readPlan.wires || []).length,
        normalizedIntent: readPlan,
      },
      envelope,
      runtimeDebug,
      compile: {
        vue: compile.vue,
        compiler: compile.compiler,
        files: compile.files,
        note: '用 es-eui 自己的 vue-template-compiler@2.6 编译模板（只证明 2.6 模板语法可编译；运行由 subsite-eui e2e 证明）。',
      },
      mcp: {
        note: '以下调用由构建脚本直接驱动 mcp-server 的真实工具 handler（入参过工具自己的 zod shape）；本页产物没有调用 LLM。',
        calls: [
          {
            tool: 'generate_composition',
            ok: gen.ok,
            args: { target: 'vue2', typescript: false, intent: '见本文件 intent（与 docs/demos/composition/intent.json 同一份，仅改 target/typescript）' },
            summary: { contract: envelope.contract, target: envelope.target, fingerprint: envelope.fingerprint, files: actualFiles.map((f) => f.path), warnings: envelope.warnings.length },
          },
          {
            tool: 'verify_artifact',
            ok: verify.ok,
            args: { target: 'vue2', mode: 'composition', files: actualFiles.map((f) => f.path) },
            summary: { passed: verify.structuredContent?.passed, checks: verify.structuredContent?.checks?.length, failures: verify.structuredContent?.failures?.length },
          },
          {
            tool: 'read_page',
            ok: read.ok,
            args: { label: 'Page.vue' },
            summary: { kind: 'composition', target: readPlan.target, nodeCount: (readPlan.nodes || []).length, wireCount: (readPlan.wires || []).length },
          },
          {
            tool: 'generate_composition',
            ok: replay.ok,
            args: { replayFromReadPage: true },
            summary: { fingerprint: replay.structuredContent?.fingerprint, fingerprintEqual: replayOk.fingerprintEqual, pageIdentical: replayOk.pageIdentical },
          },
        ],
      },
      compat: {
        asIs: 'not-runnable-as-is',
        withMapping: 'runnable-with-mapping',
        note: 'as-is = 未做宿主管映射、未设 typescript:false 的默认 Vue 2 生成物（片段默认 <script lang="ts">，且 defineComponent/ref 从 vue 导入）；它在 Vue 2.6 的 es-eui 上不能原样运行。本页是「映射后运行」实例。',
        conditions: [
          '宿主构建期映射：es-eui/vue.config.js 的 vue$ → @es-plus/vue2/vue26（默认导出真实 Vue 2.6；defineComponent/ref/reactive 等取自 @vue/composition-api），并把 vue/dist/vue.runtime.esm.js$ pin 到 es-eui 的 Vue 2.6.14，防止 shim 解析到 packages/vue2/node_modules/vue（2.7）。',
          '生成时所有片段 intent 设 typescript:false（本页 4 个产物均无 <script lang="ts">）；Vue 2.7 宿主同样需要它或 TS loader。',
          'P0：@4 Page.vue 的 components 注册由生成器产出（Filters / Orders / Edit / HostChart），否则 Vue 2 把片段当未知标签、整页空壳。',
        ],
        vue27: 'Vue 2.7 原生支持 Composition API，不需要 vue$ 映射（也无需 @vue/composition-api 1.7 的 polyfill）；仍需 typescript:false 或 TS loader，以及同样的 components 注册修复。',
        generatedPageDebug: '生成页自身没有 debug 视图；本页展示宿主观测（mock 请求/页面事件）与构建期同源 useComposition({debug:true}) 快照。',
      },
      claims: {
        generated: 'Page.vue 与 filters/orders/edit.vue 来自真实 generate_composition({target:"vue2", 片段 intent 显式 target:"vue2" + typescript:false}) → 构建期原字节落盘；es-eui 按原字节 import 运行。',
        components: 'Page.vue 的 components 由生成器产出（P0 修复），不是手工补的；脚本断言四个名字齐全，缺失即生成失败。',
        verify: 'verify_artifact(target:"vue2", mode:"composition") 真实通过；它只判形状/路径/结构，不证明业务正确，也不编译/运行。',
        run: '运行证据在 subsite-eui 的 Playwright e2e（真实 Chromium + Element UI + Vue 2.6.14 + 映射后的生成页）；本脚本不声称「已验证可运行」。',
        handoff: '组合页不支持 handoff@1（esplus_claim/eject 报 no-handoff-meta）；本页不演示接管。',
      },
    }

    return {
      files: {
        'Page.vue': pageFile.code,
        ...Object.fromEntries(fragmentFiles.map((f) => [f.path, f.code])),
        [MANIFEST_FILE]: JSON.stringify(manifest, null, 2) + '\n',
      },
      summary: {
        manifest,
        actualFiles,
        pageContract,
        replayOk,
        verify: verify.structuredContent,
        compile,
        host,
        runtimeDebug,
      },
    }
  } finally {
    cleanup()
  }
}

// ───────────────────────────── 落盘 / 校验 ─────────────────────────────

const rel = (abs) => relative(ROOT, abs).replace(/\\/g, '/')

async function main() {
  const built = await buildArtifacts()
  const outputs = new Map(Object.entries(built.files).map(([name, text]) => [join(OUT_DIR, name), text]))
  const s = built.summary
  const mappingReady = s.host.mappingConfigured && s.host.shimBuilt

  if (CHECK) {
    let drift = 0
    for (const [abs, text] of outputs) {
      const existing = existsSync(abs) ? readFileSync(abs, 'utf8') : null
      if (existing === null) {
        failBuild(`缺少生成物：${rel(abs)}`)
        drift++
      } else if (existing.replace(/\r\n/g, '\n') !== text.replace(/\r\n/g, '\n')) {
        failBuild(`生成物漂移：${rel(abs)}（重跑 node scripts/gen-eui-composition-demo.mjs）`)
        drift++
      }
    }
    if (drift === 0 && !mappingReady) {
      failBuild(
        `es-eui 尚未切到正式 vue26 映射：mappingConfigured=${s.host.mappingConfigured}（vue$: ${s.host.vueAlias || '缺失'}）· ` +
          `runtimeBoundToEuiVue=${s.host.runtimeBoundToEuiVue} · shimBuilt=${s.host.shimBuilt}（${rel(SHIM_DIST)}）—— ` +
          '先完成 vue.config.js 的 vue$ → @es-plus/vue2/vue26 与 packages/vue2 构建，再重跑本脚本生成 manifest。',
      )
      process.exitCode = 1
    }
    if (drift === 0 && mappingReady) {
      console.log(
        `✅ es-eui 组合工作台生成物一致：${outputs.size} 份（Page.vue + 3 片段 + manifest.json）；` +
          `components: { ${s.pageContract.registered.join(', ')} }；verify passed；回放 pageIdentical=${s.replayOk.pageIdentical}；` +
          `映射：${s.host.vueAlias} · shimBuilt=${s.host.shimBuilt}`,
      )
    }
    return
  }

  for (const [abs, text] of outputs) {
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, text, 'utf8')
  }
  if (!mappingReady) {
    console.warn(
      `⚠️ 已生成但映射尚未就绪：mappingConfigured=${s.host.mappingConfigured} · runtimeBoundToEuiVue=${s.host.runtimeBoundToEuiVue} · shimBuilt=${s.host.shimBuilt}。` +
        '最终交付前必须切到正式 @es-plus/vue2/vue26 并重跑本脚本（--check 会强制校验）。',
    )
  }
  console.log(`✅ es-eui 组合工作台已生成：${outputs.size} 份文件 → ${rel(OUT_DIR)}/`)
  console.log(`   contract: ${s.manifest.meta.contract} · target: ${s.manifest.meta.target} · typescript: ${s.manifest.meta.typescript} · fingerprint: ${s.manifest.meta.fingerprint}`)
  console.log(`   files: ${s.actualFiles.map((f) => f.path).join(', ')}`)
  console.log(`   components (生成器产出): { ${s.pageContract.registered.join(', ')} }`)
  console.log(`   verify: ${s.verify?.passed ? 'passed' : 'FAILED'} (${s.verify?.checks?.length ?? 0} checks)`)
  console.log(`   read_page → replay: pageIdentical=${s.replayOk.pageIdentical} fingerprintEqual=${s.replayOk.fingerprintEqual}`)
  console.log(`   Vue ${s.host.vue} 模板编译（vue-template-compiler@${s.compile.compiler}）: ${Object.keys(s.compile.files).length} 个 SFC 通过`)
  console.log(`   host mapping: vue$: ${s.host.vueAlias || '（未切）'} · pin: ${s.host.runtimePin || '（未 pin）'} · shimBuilt=${s.host.shimBuilt}`)
  console.log(`   warnings (${s.manifest.envelope.warnings.length}): ${s.manifest.envelope.warnings.map((w) => w.split('：')[0]).join(' | ')}`)
}

main().catch((err) => {
  console.error(err?.stack ?? err)
  process.exitCode = 1
})
