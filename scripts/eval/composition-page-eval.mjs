#!/usr/bin/env node
/**
 * 组合页 AI eval 腿（P1-4c，无需 API key，进 CI 的 `check:composition-eval`）。
 *
 * ## 它是什么
 *
 * 对 24 条**冻结组合计划**（`composition-page-cases.mjs`：8 逻辑 × vue3/vue2/antdv）逐条跑：
 * 结构归一 → `emitCompositionV4` → 全 SFC 编译 → 静态接线审计 → `useComposition` 运行时可达性 → 来源/指纹。
 * 计分口径 = 报告 P1-4 验收口径：
 *
 *   1. **结构合法**：`normalizeCompositionPlanV4` 通过；@4 信封 contract/layout/components/slots/wires/faces 自洽；
 *      layout 每个节点恰好放置一次、`@slot` 至多一次；files 路径唯一；
 *   2. **接线零死分支**：每条 wire 的 from 通道真的可触发（component ∈ manifest.emits；table row-action 的
 *      `when.rowAction` ∈ 声明的 rowButtons；dialog onSuccess 恒可触发），to 通道真的可调用（片段 invokable /
 *      component expose）；每个声明的 rowButton key 都有接线；每个 component emit 要么显式接线要么自动升级为
 *      `<node>:<emit>` 页面事件；每个弹窗真的可达（row-action 开窗或 `faces.expose` 有 `open`）；
 *   3. **编译 100%**：结果的**每个** `.vue`（片段 + Page.vue）过对应端编译器（vue3/antdv：@vue/compiler-sfc
 *      parse + compileScript + compileTemplate；vue2：vue@2.7 compiler-sfc parse + compileTemplate）；
 *   4. **运行时可达**：把生成的 wires 原样喂给 `useComposition`（与生成页同一运行时），对每个 rowButton /
 *      component emit / dialog onSuccess 真派发一次，必须产生效果（目标调用或页面事件）；有 guard 的源在
 *      「不满足」的输入上必须无效果（fail-closed）；
 *   5. **来源/指纹**：页面带 `__esPlusCompositionSource` 且可回读；同一计划两次指纹一致；页面含 layout/region、
 *      component import 与事件绑定（vue3/antdv `page.componentHandlers[...]`；vue2 `onComponentEmit(...)`）、slot。
 *
 * 为什么是「冻结语料」而不是再调 LLM：`generate_scene` 的 PRD prompt 指纹 / 已发布 CRUD 评测受
 * `check:eval-freshness` 约束（本批不改已测量输入）；组合页 eval 是**确定性的产物口径评测**
 * （与 `check:composition` 同一条路线），可离线重放，新增语料不污染 CRUD 语料指纹。
 *
 * 用法：`node scripts/eval/composition-page-eval.mjs`；退出码 0 = 24/24 全口径通过。
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { compositionPageCases } from './composition-page-cases.mjs'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const ROOT = join(__dirname, '..', '..')
const TARGETS = ['vue3', 'vue2', 'antdv']
const FINGERPRINT_RE = /^[0-9a-f]{16}$/
const ROW_REACHABLE = { table: ['row-action'], 'dialog-component': ['onSuccess'] }
const TARGET_CHANNELS = {
  table: ['refresh', 'reload'],
  'dialog-component': ['open', 'close'],
}

let vue3Compiler
let vue2Compiler
const requireVue2 = createRequire(join(ROOT, 'packages', 'vue2', 'package.json'))

async function loadShared() {
  const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-comp-eval-'))
  const entry = join(tmp, 'entry.ts')
  writeFileSync(
    entry,
    [
      "export { emitCompositionV4 } from '../../packages/shared/src/scene/composition-v4-emit.ts'",
      "export { COMPOSITION_V4_CONTRACT, normalizeCompositionPlanV4 } from '../../packages/shared/src/scene/composition-v4.ts'",
      "export { readCompositionSource } from '../../packages/shared/src/page-source.ts'",
      "export { useComposition } from '../../packages/core/src/composition-runtime.ts'",
      "export { ARTIFACT_RUNTIME } from '../../packages/core/src/artifact-runtime.ts'",
    ].join('\n'),
    'utf8',
  )
  const outfile = join(tmp, 'eval.mjs')
  try {
    const result = await build({
      entryPoints: [entry],
      bundle: true,
      format: 'esm',
      outfile,
      platform: 'node',
      logLevel: 'silent',
      metafile: true,
      alias: {
        '@es-plus/shared': join(ROOT, 'packages', 'shared', 'src', 'index.ts'),
        '@es-plus/core': join(ROOT, 'packages', 'core', 'src', 'index.ts'),
      },
      banner: {
        js: "import { createRequire as __createRequire } from 'node:module';const require = __createRequire(import.meta.url);",
      },
    })
    const inputs = Object.keys(result.metafile.inputs)
    const fromBuild = inputs.filter((p) => /(?:shared|core)[\\/]build[\\/]/.test(p))
    if (fromBuild.length) throw new Error(`eval 读取了构建产物而不是源码：${fromBuild.join(', ')}`)
    return { mod: await import(pathToFileURL(outfile).href), cleanup: () => rmSync(tmp, { recursive: true, force: true }) }
  } catch (err) {
    rmSync(tmp, { recursive: true, force: true })
    throw err
  }
}

async function compileSfc(target, file) {
  const code = file.code
  if (target === 'vue2') {
    if (!vue2Compiler) vue2Compiler = requireVue2('vue/compiler-sfc')
    const descriptor = vue2Compiler.parse({ source: code, filename: file.path })
    if (descriptor.template) {
      const compiled = vue2Compiler.compileTemplate({ source: descriptor.template.content, filename: file.path })
      if (compiled.errors.length) return compiled.errors.map(String).join('; ')
    }
    return null
  }
  if (!vue3Compiler) vue3Compiler = await import('@vue/compiler-sfc')
  const { descriptor, errors } = vue3Compiler.parse(code, { filename: file.path })
  if (errors.length) return errors.map(String).join('; ')
  if (descriptor.scriptSetup || descriptor.script) {
    try {
      vue3Compiler.compileScript(descriptor, { id: `eval-${file.path.replace(/\W/g, '-')}` })
    } catch (err) {
      return `script: ${err.message}`
    }
  }
  if (descriptor.template) {
    const compiled = vue3Compiler.compileTemplate({
      source: descriptor.template.content,
      filename: file.path,
      id: `eval-${file.path.replace(/\W/g, '-')}`,
      compilerOptions: { bindingMetadata: descriptor.scriptSetup || descriptor.script ? vue3Compiler.compileScript(descriptor, { id: 'b' }).bindings : undefined },
    })
    if (compiled.errors.length) return compiled.errors.map(String).join('; ')
  }
  return null
}

/** 静态接线审计（零死分支）：返回问题列表（空 = 通过）。 */
function auditWiring(plan, res, mod) {
  const problems = []
  const { ARTIFACT_RUNTIME } = mod
  const declared = new Map(plan.nodes.map((n) => [n.id, n]))
  const wires = res.wires
  const rowButtonsOf = (id) => {
    const n = declared.get(id)
    return n?.kind === 'fragment' && n.scene === 'table'
      ? ((n.intent.rowButtons ?? []).map((b) => String(b.key ?? b.name)))
      : []
  }
  const componentEmitsOf = (id) => declared.get(id)?.manifest?.emits ?? []
  const componentExposesOf = (id) => declared.get(id)?.manifest?.exposes ?? []
  for (const w of wires) {
    const from = declared.get(w.from.node)
    if (!from) {
      problems.push(`wire from 未知节点 ${w.from.node}`)
      continue
    }
    if (from.kind === 'slot') problems.push(`slot ${from.id} 不得作为 wire 端点`)
    else if (from.kind === 'component') {
      if (!componentEmitsOf(from.id).includes(w.from.channel)) problems.push(`component ${from.id}.${w.from.channel} 不在 manifest.emits`)
    } else if (from.scene === 'table') {
      if (w.from.channel !== 'row-action') problems.push(`table ${from.id} 只能发出 row-action（实际 ${w.from.channel}）`)
      else if (!w.when?.rowAction) problems.push(`row-action ${from.id} 缺 when.rowAction`)
      else if (!rowButtonsOf(from.id).includes(w.when.rowAction)) problems.push(`row-action ${from.id}#${w.when.rowAction} 不在声明的 rowButtons`)
    } else if (from.scene === 'dialog') {
      if (w.from.channel !== 'onSuccess') problems.push(`dialog ${from.id} 只能发出 onSuccess（实际 ${w.from.channel}）`)
    }
    if ('page' in w.to) {
      if (typeof w.to.event !== 'string' || !w.to.event) problems.push(`wire ${w.from.node}.${w.from.channel} 的页面事件为空`)
      continue
    }
    const target = declared.get(w.to.node)
    if (!target) {
      problems.push(`wire to 未知节点 ${w.to.node}`)
      continue
    }
    if (target.kind === 'slot') {
      problems.push(`slot ${target.id} 不得作为 wire 目标`)
    } else if (target.kind === 'component') {
      if (!componentExposesOf(target.id).includes(w.to.channel)) problems.push(`component ${target.id}.${w.to.channel} 不在 manifest.exposes`)
    } else {
      const rt = ARTIFACT_RUNTIME[target.scene === 'dialog' ? 'dialog-component' : target.scene]
      if (!rt || !rt.invokable.includes(w.to.channel)) problems.push(`片段 ${target.id}.${w.to.channel} 不可调用`)
      if (w.to.channel === 'open' && w.from.channel !== 'row-action') problems.push(`弹窗 open 只能由 row-action 触发（${w.from.node}.${w.from.channel}）`)
    }
    if (w.to.model) {
      for (const [k, v] of Object.entries(w.to.model)) {
        if (typeof v !== 'string' || !/^\$row\.[A-Za-z_$][\w$]*$/.test(v)) problems.push(`to.model.${k}=${JSON.stringify(v)} 非法`)
      }
      if (w.from.channel !== 'row-action') problems.push(`to.model 只能用于 row-action（${w.from.node}.${w.from.channel}）`)
    }
  }
  // 每个声明的 rowButton key 都必须有接线（死按钮 = 死分支）
  for (const node of plan.nodes) {
    if (node.kind !== 'fragment' || node.scene !== 'table') continue
    for (const key of rowButtonsOf(node.id)) {
      if (!wires.some((w) => w.from.node === node.id && w.from.channel === 'row-action' && w.when?.rowAction === key)) {
        problems.push(`rowButton ${node.id}#${key} 没有任何接线（死按钮）`)
      }
    }
  }
  // 每个 component emit 都必须有接线（显式或自动升级）；每个弹窗都必须可达
  for (const node of plan.nodes) {
    if (node.kind === 'component') {
      for (const ch of componentEmitsOf(node.id)) {
        if (!wires.some((w) => w.from.node === node.id && w.from.channel === ch)) {
          problems.push(`component ${node.id}.${ch} 既未接线也未升级为页面事件`)
        }
      }
    }
    if (node.kind === 'fragment' && node.scene === 'dialog') {
      const openable = wires.some((w) => 'node' in w.to && w.to.node === node.id && w.to.channel === 'open' && w.from.channel === 'row-action')
      if (!openable && !res.faces.expose.includes('open')) problems.push(`dialog ${node.id} 不可达（无 row-action 开窗，也无页面 open）`)
    }
  }
  // faces.emit 必须覆盖所有页面事件（含自动升级的 <node>:<emit>）
  for (const w of wires) {
    if ('page' in w.to && !res.faces.emit.includes(w.to.event)) problems.push(`faces.emit 缺少事件 ${w.to.event}`)
  }
  for (const node of plan.nodes) {
    if (node.kind !== 'component') continue
    for (const ch of componentEmitsOf(node.id)) {
      if (!wires.some((w) => w.from.node === node.id && w.from.channel === ch)) continue
      const auto = wires.find((w) => w.from.node === node.id && w.from.channel === ch && 'page' in w.to)
      if (auto && auto.to.event === `${node.id}:${ch}` && !res.faces.emit.includes(auto.to.event)) {
        problems.push(`faces.emit 缺少自动升级事件 ${node.id}:${ch}`)
      }
    }
  }
  return problems
}

/** 运行时可达性：用生成页同一份 wires 驱动 useComposition，逐个源派发。 */
function runRuntime(caseData, res, mod) {
  const { useComposition } = mod
  const benefits = []
  const problems = []
  const effects = []
  const successById = {}
  const effectsOf = () => effects.length
  const goodRow = { status: 'open', ok: true, kind: 'row', id: 1, name: 'row' }
  const goodData = { status: 'open', ok: true, kind: 'row', id: 2, name: 'ok' }
  const badRow = { status: 'closed', ok: false, kind: 'bad', id: 9, name: 'bad' }
  const nodes = {}
  for (const node of caseData.plan.nodes) {
    if (node.kind === 'slot') continue
    const id = node.id
    if (node.kind === 'component') {
      const handle = {}
      for (const ch of node.manifest?.exposes ?? []) {
        handle[ch] = (arg) => effects.push({ node: id, channel: ch, arg, kind: 'call' })
      }
      nodes[id] = { artifact: 'component', ref: { __v_isRef: true, value: handle }, manifest: node.manifest }
      continue
    }
    if (node.scene === 'table') {
      const handle = {
        refresh: (arg) => effects.push({ node: id, channel: 'refresh', arg, kind: 'call' }),
        reload: (arg) => effects.push({ node: id, channel: 'reload', arg, kind: 'call' }),
      }
      nodes[id] = {
        artifact: 'table',
        ref: { __v_isRef: true, value: handle },
        rowActions: (node.intent.rowButtons ?? []).map((b) => String(b.key ?? b.name)),
      }
      continue
    }
    if (node.scene === 'dialog') {
      const handle = {
        open: (title, row, onSuccess) => {
          effects.push({ node: id, channel: 'open', title, row, kind: 'call' })
          if (typeof onSuccess === 'function') successById[id] = onSuccess
        },
        close: () => effects.push({ node: id, channel: 'close', kind: 'call' }),
      }
      nodes[id] = {
        artifact: 'dialog-component',
        ref: { __v_isRef: true, value: handle },
        title: node.intent.defaultTitle,
      }
    }
  }
  const page = useComposition({
    nodes,
    wires: res.wires,
    emit: (event, ...args) => effects.push({ kind: 'emit', event, args }),
  })
  const expectEffect = (label, fn) => {
    const before = effectsOf()
    fn()
    if (effectsOf() <= before) problems.push(`运行时死分支：${label} 派发后无任何效果`)
    else benefits.push(label)
  }
  // ① 每个 rowButton key 都必须有效果
  for (const node of caseData.plan.nodes) {
    if (node.kind !== 'fragment' || node.scene !== 'table') continue
    for (const b of node.intent.rowButtons ?? []) {
      const key = String(b.key ?? b.name)
      expectEffect(`row-action ${node.id}#${key}`, () => {
        page.rowActionHandlers[node.id]?.({ key, row: goodRow, payload: { key, row: goodRow } })
      })
    }
  }
  // ② 每个 component emit 都必须有效果（显式接线或自动升级）
  for (const node of caseData.plan.nodes) {
    if (node.kind !== 'component') continue
    for (const ch of node.manifest?.emits ?? []) {
      expectEffect(`component emit ${node.id}.${ch}`, () => {
        page.componentHandlers[node.id]?.[ch]?.(goodRow)
      })
    }
  }
  // ③ 每个弹窗都必须可达，且 onSuccess 有效果（默认表刷新或页面事件）
  for (const node of caseData.plan.nodes) {
    if (node.kind !== 'fragment' || node.scene !== 'dialog') continue
    if (typeof successById[node.id] !== 'function' && typeof page.open === 'function') {
      page.open(node.id, { row: goodRow })
    }
    if (typeof successById[node.id] !== 'function') {
      problems.push(`运行时：弹窗 ${node.id} 无法打开（不可达）`)
      continue
    }
    expectEffect(`dialog onSuccess ${node.id}`, () => successById[node.id](goodData))
  }
  // ④ guard 探测：坏输入必须无效果（fail-closed）
  for (const g of caseData.guardSources ?? []) {
    const before = effectsOf()
    if (g.channel === 'row-action') {
      const node = caseData.plan.nodes.find((n) => n.id === g.node)
      const key = g.key ?? String((node?.intent?.rowButtons ?? [])[0]?.key ?? '')
      page.rowActionHandlers[g.node]?.({ key, row: badRow, payload: { key, row: badRow } })
    } else {
      page.componentHandlers[g.node]?.[g.channel]?.(badRow)
    }
    if (effectsOf() > before) problems.push(`运行时：guard 源 ${g.node}.${g.channel} 在坏输入下仍产生效果（未门控）`)
    else benefits.push(`guard ${g.node}.${g.channel}`)
  }
  return { problems, benefits }
}

function auditEnvelope(plan, res, mod) {
  const problems = []
  const env = res.envelope
  if (!env) return ['缺少信封']
  const { COMPOSITION_V4_CONTRACT } = mod
  if (env.contract !== COMPOSITION_V4_CONTRACT) problems.push(`contract=${env.contract}`)
  if (env.target !== plan.target) problems.push(`target=${env.target}`)
  const children = env.layout.regions.flatMap((r) => r.children)
  if (children.filter((c) => c === '@slot').length > 1) problems.push('@slot 多于一次')
  for (const n of plan.nodes) {
    const n2 = children.filter((c) => c === n.id).length
    if (n2 !== 1) problems.push(`layout 中节点 ${n.id} 出现 ${n2} 次`)
  }
  const paths = res.files.map((f) => f.path)
  if (new Set(paths).size !== paths.length) problems.push(`files 路径重复：${paths.join(',')}`)
  if (!paths.includes('Page.vue')) problems.push('缺少 Page.vue')
  if (!FINGERPRINT_RE.test(env.fingerprint)) problems.push(`fingerprint=${env.fingerprint}`)
  const again = mod.emitCompositionV4(plan)
  if (again.envelope?.fingerprint !== env.fingerprint) problems.push('两次指纹不一致')
  // 组件/插槽/角色与计划一致
  if (env.components.length !== plan.nodes.filter((n) => n.kind === 'component').length) problems.push('components 计数不符')
  if (env.slots.length !== plan.nodes.filter((n) => n.kind === 'slot').length) problems.push('slots 计数不符')
  const declaredRoles = {}
  for (const n of plan.nodes) if (n.role !== undefined) declaredRoles[n.id] = n.role
  if (JSON.stringify(env.roles) !== JSON.stringify(declaredRoles)) problems.push('roles 不符')
  for (const r of env.layout.regions) {
    if (!env.page.code.includes(`data-region="${r.id}"`)) problems.push(`页面缺 data-region="${r.id}"`)
  }
  if (!env.page.code.includes(`data-layout="${env.layout.type}"`)) problems.push('页面缺 data-layout')
  return problems
}

function auditSource(plan, res, mod) {
  const problems = []
  const page = res.files.find((f) => f.path === 'Page.vue')
  if (!page) return ['缺少 Page.vue']
  const src = mod.readCompositionSource(page.code)
  if (src.kind !== 'ok') problems.push(`来源不可回读：${src.error ?? src.kind}`)
  for (const node of plan.nodes) {
    if (node.kind === 'component') {
      const name = String(node.component).replace(/^<([^>]+)>$/, '$1')
      if (!page.code.includes(`import ${name} from '${node.importFrom}'`)) problems.push(`缺组件 import ${name}`)
      for (const ch of node.manifest?.emits ?? []) {
        const binding = plan.target === 'vue2' ? `onComponentEmit('${node.id}', '${ch}', $event)` : `page.componentHandlers['${node.id}']['${ch}']`
        if (!page.code.includes(binding)) problems.push(`缺事件绑定 ${node.id}.${ch}`)
      }
    }
    if (node.kind === 'slot') {
      const expected = node.slot === 'default' ? '<slot />' : `<slot name="${node.slot}" />`
      if (!page.code.includes(expected)) problems.push(`缺 ${expected}`)
    }
  }
  const hasGuard = res.wires.some((w) => w.guard !== undefined)
  if (hasGuard && !page.code.includes('"guard"')) problems.push('页面 wires 缺 guard')
  if (plan.target === 'vue2') {
    if (!page.code.includes('<script>') || page.code.includes('<script setup')) problems.push('vue2 页面应为 Options API <script>')
    if (!page.code.includes('onComponentEmit')) problems.push('vue2 页面缺内联事件处理')
  }
  return problems
}

/**
 * 计分器咬得住：对已知合格计划做外科扰动，必须被判红 / 自动升级 —— 否则「24/24 全绿」是假绿。
 * A. 去掉 guard → 运行时 guard 探测必须红；B. layout 漏放节点 → 必须拒绝；
 * C. row-action 指向未声明按钮 → 必须拒绝或静态审计判红；D. component 新增未接线 emit → 必须自动升级为页面事件。
 */
function checkBites(mod) {
  const base = compositionPageCases().find((c) => c.id === 'opaque-component-guard@vue3')
  const clone = (x) => JSON.parse(JSON.stringify(x))
  const problems = []
  {
    const plan = clone(base.plan)
    delete plan.wires[0].guard
    const res = mod.emitCompositionV4(plan)
    if (res.isError) problems.push('A: 去掉 guard 后 emit 失败（预期仍可生成）')
    else {
      const rt = runRuntime({ ...base, plan }, res, mod)
      if (!rt.problems.some((p) => p.includes('guard'))) problems.push('A: 去掉 guard 后运行时探测未报错（计分器不咬）')
    }
  }
  {
    const plan = clone(base.plan)
    plan.layout.regions[1].children = ['chart', 'orders']
    if (!mod.emitCompositionV4(plan).isError) problems.push('B: layout 漏放节点未被拒绝（计分器不咬）')
  }
  {
    const plan = clone(base.plan)
    plan.nodes[0].intent.rowButtons = plan.nodes[0].intent.rowButtons.filter((b) => b.key !== 'view')
    const res = mod.emitCompositionV4(plan)
    if (!res.isError && auditWiring(plan, res, mod).length === 0) problems.push('C: 指向未声明 rowButton 的接线未判红（计分器不咬）')
  }
  {
    const plan = clone(base.plan)
    plan.nodes[2].manifest.emits.push('probe')
    const res = mod.emitCompositionV4(plan)
    const wires = res.wires ?? res.envelope?.wires ?? []
    if (res.isError) problems.push('D: 新增未接线 emit 后 emit 失败（预期自动升级）')
    else if (!wires.some((w) => w.from.node === 'chart' && w.from.channel === 'probe' && 'page' in w.to && w.to.event === 'chart:probe')) {
      problems.push('D: 新 emit 未自动升级为页面事件')
    }
  }
  return problems
}

async function main() {
  const { mod, cleanup } = await loadShared()
  try {
    const cases = compositionPageCases()
    const criteria = { structure: 0, wiring: 0, compile: 0, runtime: 0, source: 0 }
    const failures = []
    for (const c of cases) {
      const checks = { structure: [], wiring: [], compile: [], runtime: [], source: [] }
      let res
      try {
        res = mod.emitCompositionV4(c.plan)
      } catch (err) {
        checks.structure.push(`emit 抛错：${err.message}`)
      }
      if (!res) {
        failures.push({ c, checks })
        continue
      }
      if (res.isError || !res.envelope) {
        checks.structure.push(`emit 失败：${String(res.text).slice(0, 200)}`)
        failures.push({ c, checks })
        continue
      }
      // 1) 结构
      try {
        mod.normalizeCompositionPlanV4(c.plan)
      } catch (err) {
        checks.structure.push(`normalize 失败：${err.message}`)
      }
      checks.structure.push(...auditEnvelope(c.plan, res, mod))
      // 2) 静态接线
      checks.wiring.push(...auditWiring(c.plan, res, mod))
      // 3) 编译全部 .vue
      for (const f of res.files.filter((x) => x.path.endsWith('.vue'))) {
        const err = await compileSfc(c.target, f)
        if (err) checks.compile.push(`${f.path}: ${err}`)
      }
      // 4) 运行时可达
      try {
        const rt = runRuntime(c, res, mod)
        checks.runtime.push(...rt.problems)
      } catch (err) {
        checks.runtime.push(`运行时异常：${err.message}`)
      }
      // 5) 来源/指纹/页面内容
      checks.source.push(...auditSource(c.plan, res, mod))
      for (const k of Object.keys(criteria)) if (checks[k].length === 0) criteria[k]++
      if (Object.values(checks).some((arr) => arr.length)) failures.push({ c, checks })
    }
    console.log(`\n组合页 AI eval 腿：${cases.length} 条冻结计划（${new Set(cases.map((c) => c.logical)).size} 逻辑 × 3 端）`)
    console.log(
      `  口径：结构合法 ${criteria.structure}/${cases.length} · 接线零死分支 ${criteria.wiring}/${cases.length} · 编译 100% ${criteria.compile}/${cases.length} · 运行时可达 ${criteria.runtime}/${cases.length} · 来源/指纹 ${criteria.source}/${cases.length}`,
    )
    const bites = checkBites(mod)
    console.log(`  计分器咬得住：4 处外科扰动${bites.length ? `（✗ ${bites.length} 处未咬住）` : '全部判红/自动升级 ✓'}`)
    if (failures.length || bites.length) {
      if (failures.length) console.error(`\n✗ 组合页 eval 腿有 ${failures.length} 条未全口径通过：`)
      for (const { c, checks } of failures) {
        console.error(`\n  [${c.id}] ${c.category}`)
        for (const [k, list] of Object.entries(checks)) for (const m of list) console.error(`    - ${k}: ${m}`)
      }
      for (const m of bites) console.error(`  - 咬合: ${m}`)
      process.exitCode = 1
    } else {
      console.log(`\n✓ 组合页 eval 腿全绿：${cases.length}/${cases.length} 例 × 5 口径（结构 / 接线零死分支 / 编译 / 运行时 / 来源）`)
    }
  } finally {
    cleanup()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
