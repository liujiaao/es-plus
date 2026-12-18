/**
 * 组合契约 v4 的**发射器**（P1-4b-2b）：`emitCompositionV4(plan)` —— 在 @3 片段组合之上加入
 *
 *   - **component 节点**：不透明宿主组件（manifest 声明 exposes/emits；页面 import + ref +
 *     `@emit="page.componentHandlers[...]"`；接线/自动升级/guard 由 core 的 `useComposition` 统一处理）；
 *   - **slot 节点** 与 `@slot` 占位：渲染 `<slot name="…" />` / `<slot />`；
 *   - **layout**：`stack` / `grid` / `tabs`（tabs 用 `activeTab` 切换，region 即标签）；
 *   - wire **guard**：沿用 P1-4b-1 的 JSONLogic 子集（运行时由 `useComposition` 门控）。
 *
 * ## 边界（本批）
 *
 * - **vue3 / antdv**：运行时组合页（`useComposition`）；**vue2**：Options API 内联页面（`$refs` + 内联
 *   `__dispatch`，guard 用 `evalExpr` 现场求值；`components` 显式注册全部片段与宿主组件），三端均可
 *   生成与编译。片段 `pascalOf(id)` 与宿主组件 `component` 的 PascalCase 注册名必须唯一，重名在
 *   `planV4` 结构化拒绝（否则 vue2 的 `components` / vue3 的默认 import 会撞名）。
 * - 旧 @3 计划仍走 `emitComposition`（`es-plus.composition@3`，逐字节不变）；本函数是新增的 @4 入口，
 *   也接受旧 `{ id, plan }` 片段节点（归一为 fragment + warning）。
 * - 片段文件字节与单独 `emitSceneArtifact` 相同（只重命名 `<id>.<ext>`）；片段/组件不带任何业务逻辑生成。
 */
import { DEFAULT_TARGET, type TargetFramework } from '../target.js'
import { buildCompositionSource, compositionSourceLine } from '../page-source.js'
import { fingerprintPayload, type ArtifactEnvelope, type ArtifactFile } from './artifact.js'
import { emitSceneArtifact, type ScenePlan } from './emit.js'
import { dialogTitleFor } from './registry.js'
import {
  camelOf,
  deriveCompositionWiring,
  pascalOf,
  type CompositionBehavior,
  type CompositionFaces,
  type CompositionNodeDescriptor,
  type CompositionWire,
} from '@es-plus/core'
import {
  COMPOSITION_V4_CONTRACT,
  normalizeCompositionPlanV4,
  type CompositionComponentNodeV4,
  type CompositionFragmentNodeV4,
  type CompositionLayoutV4,
  type CompositionPlanV4,
  type CompositionSlotNodeV4,
  type CompositionWireV4,
  type NormalizedCompositionV4,
} from './composition-v4.js'

export interface CompositionV4Envelope {
  contract: typeof COMPOSITION_V4_CONTRACT
  name: string
  target: TargetFramework
  behavior: CompositionBehavior
  /** 片段节点的完整产物信封（component / slot 没有产物信封）。 */
  nodes: readonly ArtifactEnvelope[]
  components: readonly CompositionComponentNodeV4[]
  slots: readonly CompositionSlotNodeV4[]
  layout: CompositionLayoutV4
  roles: Readonly<Record<string, string>>
  wires: readonly CompositionWire[]
  faces: CompositionFaces
  page: ArtifactFile
  warnings: readonly string[]
  fingerprint: string
}

export interface CompositionV4Result {
  text: string
  isError?: true
  files?: readonly ArtifactFile[]
  page?: ArtifactFile
  wires?: readonly CompositionWire[]
  faces?: CompositionFaces
  warnings?: readonly string[]
  envelope?: CompositionV4Envelope
}

const EXT: Record<string, string> = { vue: 'vue', typescript: 'ts', javascript: 'js' }
const q = (text: string): string => JSON.stringify(text)
/** 模板属性内的 JS 单引号字面量（避免双引号提前结束 HTML 属性）。 */
const sq = (text: string): string => "'" + text.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"

/**
 * `target: 'vue2'` 的兼容契约说明（P0）—— 只挂在 vue2 产物的 warnings 上，随文本 /
 * 信封 / 指纹一起产出（vue3 / antdv 不受影响）。
 *
 * 为什么是 warning 而不是错误：Vue2 产物本身是合法可运行的 Vue 2.7 形状（`defineComponent` /
 * `ref` 等从 `'vue'` 导入）；2.6 宿主通过构建期 `vue$` → `@es-plus/vue2/vue26` 映射也能运行。
 * 但这两条都不是「复制走就能跑」的默认前提，所以必须在生成结果里明说。
 */
export const VUE2_TARGET_WARNING =
  "Vue2 产物是 Vue 2.7 形状：片段从 'vue' 导入 defineComponent/ref 等 Composition API，且默认 <script lang=\"ts\">。" +
  'Vue 2.7 宿主不需要 vue$ 映射，但仍需处理 TS（生成时在片段 intent 设 typescript:false，或配 TS loader）；' +
  'Vue 2.6 宿主还需在构建期把 vue$ 映射到 @es-plus/vue2/vue26（@vue/composition-api），并设 typescript:false 或配 TS loader。'

interface EmittedFragment {
  node: CompositionFragmentNodeV4
  artifact: CompositionNodeDescriptor['artifact']
  componentName: string
  file: ArtifactFile
  renamed: ArtifactFile
  envelope: ArtifactEnvelope
  composableName?: string
  titleDefault?: string
  rowActions?: readonly string[]
}

function refVarById(id: string): string {
  return `${camelOf(pascalOf(id))}Ref`
}

function openVarById(id: string): string {
  return `open${pascalOf(id)}`
}

function artifactOf(node: CompositionFragmentNodeV4): CompositionNodeDescriptor['artifact'] {
  if (node.scene === 'dialog') return node.intent.mode === 'component' ? 'dialog-component' : 'dialog-composable'
  return node.scene
}

function emitFragments(v4: NormalizedCompositionV4): EmittedFragment[] {
  return v4.fragments.map((node) => {
    const intent = { ...node.intent, target: v4.target }
    const result = emitSceneArtifact({ scene: node.scene, intent } as ScenePlan)
    if (result.isError || !result.envelope) {
      throw new Error(`节点 "${node.id}" 的片段生成失败：${result.text}`)
    }
    if (result.envelope.files.length !== 1) {
      throw new Error(`节点 "${node.id}" 产出 ${result.envelope.files.length} 份文件 —— 组合只接受单文件片段（table / form / dialog）。`)
    }
    const file = result.envelope.files[0]
    const defaultTitle = (intent as { defaultTitle?: unknown }).defaultTitle
    const componentName = pascalOf(node.id)
    return {
      node,
      artifact: artifactOf(node),
      componentName,
      file,
      renamed: { path: `${node.id}.${EXT[file.language] ?? 'vue'}`, code: file.code, language: file.language },
      envelope: result.envelope,
      composableName:
        artifactOf(node) === 'dialog-composable'
          ? String((intent as { composableName?: string }).composableName || 'useFormDialog')
          : undefined,
      titleDefault: node.scene === 'dialog' && typeof defaultTitle === 'string' ? defaultTitle : undefined,
      rowActions:
        node.scene === 'table'
          ? ((intent as { rowButtons?: { key?: string; name?: string }[] }).rowButtons ?? []).map((b) => String(b.key ?? b.name))
          : undefined,
    }
  })
}

interface V4Plan {
  v4: NormalizedCompositionV4
  emitted: EmittedFragment[]
  descriptors: CompositionNodeDescriptor[]
  roles: Record<string, string>
  wires: CompositionWire[]
  faces: CompositionFaces
  warnings: string[]
  defaultTableId?: string
}

/**
 * vue2 内联页在模块顶层声明的常量名 —— 片段/组件的 PascalCase 注册名（也就是默认 import
 * 的本地名）若与它们同名，会在 `<script>` 顶层重复声明（SyntaxError）。典型的 `REFS` /
 * `WIRES` 只能来自 component 名或 `r-e-f-s` 这类片段 id；这里显式拒绝而不是产出坏页面。
 */
const VUE2_PAGE_LOCAL_NAMES = new Set(['REFS', 'DIALOG_TITLES', 'COMPONENT_IDS', 'MULTI_TABLE', 'WIRES'])

/**
 * 页面里「按 PascalCase 组件名绑定」的登记项（片段 `pascalOf(id)` + component 的 `component`）。
 * vue2 的 `components: { ... }`、vue3 的默认 `import` 都按它绑定；重名会生成重复
 * `import` / 重复 `components` 键，必须结构化拒绝而不是产出半坏页面。
 */
function assertUniqueRegistrationNames(emitted: EmittedFragment[], v4: NormalizedCompositionV4): void {
  const sources = new Map<string, string[]>()
  const add = (name: string, source: string): void => {
    const list = sources.get(name)
    if (list) list.push(source)
    else sources.set(name, [source])
  }
  for (const e of emitted) {
    // composable 弹窗按具名导入 `useXxxDialog`，不占 PascalCase 组件登记位。
    if (!e.composableName) add(e.componentName, `片段 "${e.node.id}"`)
  }
  for (const c of v4.components) add(c.component, `组件 "${c.id}"`)
  for (const [name, list] of sources) {
    if (v4.target === 'vue2' && VUE2_PAGE_LOCAL_NAMES.has(name)) {
      throw new Error(
        `组合注册名冲突：${name}（${list.join('、')}）与 vue2 页面内联常量同名 —— Options API 页在顶层声明了 ${name}，` +
          '同名 import / components 会造成重复声明。请改节点 id 或 component 名。',
      )
    }
    if (list.length < 2) continue
    throw new Error(
      `组合注册名冲突：${name} 同时来自 ${list.join(' 与 ')} —— 片段组件名（节点 id 的 PascalCase）与 component 名必须唯一；` +
        `vue2 的 components 注册与 vue3/antdv 的默认 import 都按它绑定。请改节点 id 或 component 名。`,
    )
  }
}

function planV4(plan: CompositionPlanV4): V4Plan {
  const v4 = normalizeCompositionPlanV4(plan)
  const emitted = emitFragments(v4)
  assertUniqueRegistrationNames(emitted, v4)
  const roles: Record<string, string> = {}
  for (const n of v4.nodes) if (n.role) roles[n.id] = n.role
  const descriptors: CompositionNodeDescriptor[] = [
    ...emitted.map((e) => ({
      id: e.node.id,
      artifact: e.artifact,
      role: e.node.role,
      rowActions: e.rowActions,
    })),
    ...v4.components.map((c) => ({
      id: c.id,
      artifact: 'component' as const,
      role: c.role,
      manifest: c.manifest,
    })),
  ]
  const wiring = deriveCompositionWiring({
    behavior: v4.behavior,
    nodes: descriptors,
    wires: v4.wires as CompositionWire[],
    validateNodes: false,
  })
  const warnings: string[] = [...v4.warnings]
  // P0：Vue2 产物是 2.7 形状 + 片段默认 TS；2.6 宿主需构建期映射。契约说明随 warnings 进文本/信封/指纹。
  if (v4.target === 'vue2') warnings.push(VUE2_TARGET_WARNING)
  for (const e of emitted) for (const w of e.envelope.warnings) warnings.push(`[${e.node.id}] ${w}`)
  // 多表无 master：与 @3 同一条告警（派生接线升级为页面事件）
  const tables = emitted.filter((e) => e.node.scene === 'table')
  if (v4.behavior === 'data-wiring' && tables.length > 1 && !tables.some((t) => roles[t.node.id] === 'master')) {
    const refreshNames = tables.map((t) => `${camelOf(t.componentName)}Refresh / ${camelOf(t.componentName)}Reload`).join('、')
    warnings.push(
      `多表页面没有声明 role: 'master'（${tables.map((t) => t.node.id).join(', ')}）：没有唯一默认表，` +
        `查询/重置/弹窗成功的派生接线已升级为页面事件。刷新请调用页面暴露的 ${refreshNames}，` +
        `或给主表节点声明 role: 'master' 以恢复派生接线。`,
    )
  }
  // 表单 buttons 与接线可达性：与 @3 同一条告警
  const form = emitted.find((e) => e.node.scene === 'form')
  if (form) {
    const rawButtons = (form.node.intent as { buttons?: unknown }).buttons
    const buttons = typeof rawButtons === 'string' ? rawButtons : 'none'
    const reachable: readonly string[] =
      buttons === 'query' ? ['query', 'reset'] : buttons === 'submit' ? ['submit', 'reset'] : []
    const dead = [...new Set(wiring.wires.filter((w) => w.from.node === form.node.id && !reachable.includes(String(w.from.channel))).map((w) => String(w.from.channel)))]
    if (dead.length) {
      const modeText = buttons === 'none' ? "buttons:'none'（缺省）" : `buttons:'${buttons}'`
      warnings.push(
        `表单节点 "${form.node.id}" 是 ${modeText}：片段${reachable.length ? `只渲染 ${reachable.join('/')} 按钮` : '不渲染任何按钮'}，` +
          `因此 ${dead.join(' / ')} 的接线永远不会被触发（页面会照常声明事件/调用，只是等不到）。` +
          `要让它生效，给该节点 intent 设 buttons:'query' 或 buttons:'submit'。`,
      )
    }
  }
  return { v4, emitted, descriptors, roles, wires: wiring.wires, faces: wiring.faces, warnings, defaultTableId: wiring.defaultTableId }
}

/** 渲染 layout 的模板主体（vue3/antdv script setup 语法；全部由校验过的 kebab id 组成）。 */
function layoutTemplate(v4: NormalizedCompositionV4, emitted: EmittedFragment[], wires: readonly CompositionWire[], vue2 = false): string[] {
  const emittedById = new Map(emitted.map((e) => [e.node.id, e]))
  const nodeById = new Map(v4.nodes.map((n) => [n.id, n]))
  const rowsOf = (id: string): CompositionWire[] => wires.filter((w) => w.from.node === id && w.from.channel === 'row-action')
  const renderChild = (child: string, indent: string): string[] => {
    if (child === '@slot') return [`${indent}<slot />`]
    const node = nodeById.get(child)
    if (!node) throw new Error(`组合 layout 引用了不存在的节点 "${child}"。`)
    if (node.kind === 'slot') {
      return [`${indent}<slot${node.slot === 'default' ? '' : ` name="${node.slot}"`} />`]
    }
    if (node.kind === 'component') {
      const bindings = (node.manifest?.emits ?? [])
        .map((ch) =>
          vue2
            ? ` @${ch}="onComponentEmit(${sq(node.id)}, ${sq(ch)}, $event)"`
            : ` @${ch}="page.componentHandlers[${sq(node.id)}][${sq(ch)}]"`,
        )
        .join('')
      return [`${indent}<${node.component} ref="${refVarById(node.id)}"${bindings} />`]
    }
    const e = emittedById.get(node.id)
    if (!e) throw new Error(`组合 layout 引用了不存在的片段节点 "${node.id}"。`)
    if (e.composableName) return [] // composable 弹窗是 JSX 模块，没有模板标签
    if (e.node.scene === 'table') {
      const hasRow = rowsOf(node.id).length > 0
      const rowBinding = hasRow
        ? vue2
          ? ` @row-action="onRowAction(${sq(node.id)}, $event)"`
          : ` @row-action="page.rowActionHandlers[${sq(node.id)}]"`
        : ''
      return [`${indent}<${e.componentName} ref="${refVarById(node.id)}"${rowBinding} />`]
    }
    if (e.node.scene === 'form') {
      const formBindings = vue2
        ? ` @query="onQuery(${sq(node.id)}, $event)" @submit="onSubmit(${sq(node.id)}, $event)" @reset="onReset(${sq(node.id)})"`
        : ' @query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset"'
      return [`${indent}<${e.componentName} ref="${refVarById(node.id)}"${formBindings} />`]
    }
    return [`${indent}<${e.componentName} ref="${refVarById(node.id)}" />`]
  }
  const lines: string[] = []
  const layout = v4.layout
  if (layout.type === 'tabs') {
    lines.push('    <div class="es-tabs-nav" role="tablist">')
    for (const region of layout.regions) {
      lines.push(
        `      <button type="button" role="tab" :class="{ 'is-active': activeTab === ${sq(region.id)} }" @click="activeTab = ${sq(region.id)}">${region.id}</button>`,
      )
    }
    lines.push('    </div>')
    for (const region of layout.regions) {
      lines.push(
        `    <div v-show="activeTab === ${sq(region.id)}" class="es-region es-tab-panel" data-region="${region.id}" role="tabpanel">`,
      )
      for (const child of region.children) lines.push(...renderChild(child, '      '))
      lines.push('    </div>')
    }
    return lines
  }
  for (const region of layout.regions) {
    const cls = layout.type === 'grid' ? 'es-region es-grid-region' : 'es-region'
    lines.push(`    <div class="${cls}" data-region="${region.id}">`)
    for (const child of region.children) lines.push(...renderChild(child, '      '))
    lines.push('    </div>')
  }
  return lines
}

function v4PageCode(p: V4Plan): string {
  const { v4, emitted, wires, roles } = p
  const ts = v4.typescript
  const runtimePackage = v4.target === 'antdv' ? '@es-plus/adapter-antdv' : '@es-plus/vue3'
  const fragmentComponents = emitted.filter((e) => !e.composableName)
  const dialogs = emitted.filter((e) => e.node.scene === 'dialog')
  const needRef = fragmentComponents.length > 0 || v4.components.length > 0 || v4.layout.type === 'tabs'
  const lines: string[] = []
  lines.push(ts ? '<script setup lang="ts">' : '<script setup>')
  const sourcePlan = { name: v4.name, target: v4.target, behavior: v4.behavior, nodes: v4.nodes, layout: v4.layout, wires: v4.wires }
  lines.push(compositionSourceLine(buildCompositionSource(sourcePlan)))
  if (needRef) lines.push("import { ref } from 'vue'")
  lines.push(`import { useComposition } from '${runtimePackage}'`)
  for (const e of emitted) {
    if (e.composableName) lines.push(`import { ${e.composableName} } from './${e.renamed.path}'`)
    else lines.push(`import ${e.componentName} from './${e.renamed.path}'`)
  }
  for (const c of v4.components) lines.push(`import ${c.component} from '${c.importFrom}'`)
  lines.push('')
  if (p.faces.emit.length > 0) {
    lines.push(`const emit = defineEmits([${p.faces.emit.map((e) => q(e)).join(', ')}])`)
    lines.push('')
  }
  for (const c of v4.components) lines.push(`const ${refVarById(c.id)} = ref(null)`)
  for (const e of fragmentComponents) lines.push(`const ${refVarById(e.node.id)} = ref(null)`)
  for (const dialog of dialogs) {
    if (dialog.composableName) lines.push(`const { open: ${openVarById(dialog.node.id)} } = ${dialog.composableName}()`)
  }
  if (v4.layout.type === 'tabs') lines.push(`const activeTab = ref(${q(v4.layout.regions[0].id)})`)
  if (v4.components.length > 0 || fragmentComponents.length > 0 || dialogs.length > 0 || v4.layout.type === 'tabs') lines.push('')

  lines.push('const page = useComposition({')
  lines.push(`  behavior: ${q(v4.behavior)},`)
  lines.push('  nodes: {')
  for (const e of emitted) {
    const fields: string[] = [`artifact: ${q(e.artifact)}`]
    if (e.composableName) fields.push(`open: ${openVarById(e.node.id)}`)
    else fields.push(`ref: ${refVarById(e.node.id)}`)
    if (roles[e.node.id]) fields.push(`role: ${q(roles[e.node.id])}`)
    if (e.node.scene === 'table') fields.push(`rowActions: ${JSON.stringify(e.rowActions ?? [])}`)
    if (e.node.scene === 'dialog') fields.push(`title: ${q(e.titleDefault ?? dialogTitleFor(e.node.id))}`)
    lines.push(`    ${q(e.node.id)}: { ${fields.join(', ')} },`)
  }
  for (const c of v4.components) {
    const fields: string[] = ["artifact: 'component'", `ref: ${refVarById(c.id)}`]
    if (c.role) fields.push(`role: ${q(c.role)}`)
    fields.push(`manifest: { exposes: ${JSON.stringify(c.manifest?.exposes ?? [])}, emits: ${JSON.stringify(c.manifest?.emits ?? [])} }`)
    lines.push(`    ${q(c.id)}: { ${fields.join(', ')} },`)
  }
  lines.push('  },')
  const wiresJson = JSON.stringify(wires, null, 2).split('\n')
  wiresJson.forEach((line, idx) => lines.push(idx === 0 ? `  wires: ${line}` : `  ${line}`))
  lines[lines.length - 1] = `${lines[lines.length - 1]},`
  if (p.faces.emit.length > 0) lines.push('  emit,')
  lines.push('})')
  if (p.faces.expose.length > 0) {
    lines.push('')
    lines.push(`defineExpose({ ${p.faces.expose.map((name) => `${name}: page.expose.${name}`).join(', ')} })`)
  }
  lines.push('</script>')
  lines.push('')
  lines.push('<template>')
  lines.push(`  <div class="es-composed-page" data-layout="${v4.layout.type}">`)
  lines.push(...layoutTemplate(v4, emitted, wires))
  lines.push('  </div>')
  lines.push('</template>')
  return lines.join('\n')
}

function v4Vue2PageCode(p: V4Plan): string {
  const { v4, emitted, wires, roles } = p
  const sourcePlan = { name: v4.name, target: v4.target, behavior: v4.behavior, nodes: v4.nodes, layout: v4.layout, wires: v4.wires }
  const lines: string[] = []
  lines.push('<script>')
  lines.push(compositionSourceLine(buildCompositionSource(sourcePlan)))
  for (const e of emitted) {
    if (e.composableName) continue
    lines.push(`import ${e.componentName} from './${e.renamed.path}'`)
  }
  for (const c of v4.components) lines.push(`import ${c.component} from '${c.importFrom}'`)
  lines.push("import { evalExpr } from '@es-plus/vue2'")
  lines.push('')
  const refs: Record<string, string> = {}
  for (const e of emitted) if (!e.composableName) refs[e.node.id] = refVarById(e.node.id)
  for (const c of v4.components) refs[c.id] = refVarById(c.id)
  const dialogTitles: Record<string, string> = {}
  for (const e of emitted) {
    if (e.node.scene === 'dialog') dialogTitles[e.node.id] = e.titleDefault ?? dialogTitleFor(e.node.id)
  }
  const componentIds = v4.components.map((c) => c.id)
  const tables = emitted.filter((e) => e.node.scene === 'table')
  const multi = tables.length > 1
  // Options API 不会自动注册子组件：模板里的片段 / 宿主组件必须逐个进 `components`，
  // 否则 Vue 2 把 `<filters>` / `<hostchart>` 当未知标签（生产构建静默无警告，整页只剩壳）。
  // 注册名必须与 import 本地名一致（片段 pascalOf(id)、组件 component 名；重名由 planV4 拒绝）。
  const registrationNames: string[] = []
  for (const e of emitted) if (!e.composableName) registrationNames.push(e.componentName)
  for (const c of v4.components) registrationNames.push(c.component)
  lines.push(`const REFS = ${JSON.stringify(refs)}`)
  lines.push(`const DIALOG_TITLES = ${JSON.stringify(dialogTitles)}`)
  lines.push(`const COMPONENT_IDS = ${JSON.stringify(componentIds)}`)
  lines.push(`const MULTI_TABLE = ${multi}`)
  lines.push(`const WIRES = ${JSON.stringify(wires, null, 2)}`)
  lines.push('')
  lines.push('export default {')
  lines.push("  name: 'ComposedPage',")
  if (registrationNames.length > 0) lines.push(`  components: { ${registrationNames.join(', ')} },`)
  if (v4.layout.type === 'tabs') {
    lines.push('  data() {')
    lines.push(`    return { activeTab: ${q(v4.layout.regions[0].id)} }`)
    lines.push('  },')
  }
  lines.push('  methods: {')
  lines.push('    __guard(wire, ctx) {')
  lines.push('      if (wire.guard === undefined) return true')
  lines.push('      try { return !!evalExpr(wire.guard, ctx) } catch (e) { return false }')
  lines.push('    },')
  lines.push('    __dispatch(node, channel, ctx) {')
  lines.push('      for (let i = 0; i < WIRES.length; i++) {')
  lines.push('        const w = WIRES[i]')
  lines.push('        if (w.from.node !== node || w.from.channel !== channel) continue')
  lines.push("        if (channel === 'row-action') { if (!w.when || w.when.rowAction !== ctx.key) continue } else if (w.when) continue")
  lines.push('        if (!this.__guard(w, { action: channel, node: node, row: ctx.row, payload: ctx.payload })) continue')
  lines.push('        if (w.to.page) {')
  lines.push("          if (channel === 'row-action') this.$emit(w.to.event, MULTI_TABLE ? Object.assign({ table: node }, ctx.payload) : ctx.payload)")
  lines.push("          else if (channel === 'onSuccess') this.$emit(w.to.event, { id: node, data: ctx.payload })")
  lines.push('          else if (COMPONENT_IDS.indexOf(node) >= 0) this.$emit(w.to.event, { id: node, data: ctx.payload })')
  lines.push("          else if (channel === 'reset') this.$emit(w.to.event)")
  lines.push('          else this.$emit(w.to.event, ctx.payload)')
  lines.push('          return')
  lines.push('        }')
  lines.push('        const handle = this.$refs[REFS[w.to.node]]')
  lines.push("        if (Object.prototype.hasOwnProperty.call(DIALOG_TITLES, w.to.node) && w.to.channel === 'open') {")
  lines.push("          if (handle && typeof handle.open === 'function') {")
  lines.push('            const row = ctx.row !== undefined ? ctx.row : ctx.payload')
  lines.push("            handle.open(DIALOG_TITLES[w.to.node], row, (data) => this.__dispatch(w.to.node, 'onSuccess', { row: data, payload: data }))")
  lines.push('          }')
  lines.push('          return')
  lines.push('        }')
  lines.push('        let arg')
  lines.push("        if (channel === 'row-action') {")
  lines.push('          if (w.to.model) {')
  lines.push('            const row = ctx.row || {}')
  lines.push('            arg = {}')
  lines.push('            const keys = Object.keys(w.to.model)')
  lines.push('            for (let k = 0; k < keys.length; k++) arg[keys[k]] = row[w.to.model[keys[k]].slice(5)]')
  lines.push('          } else arg = ctx.row')
  lines.push("        } else if (channel === 'onSuccess') arg = undefined")
  lines.push("        else if (channel === 'reset') arg = ''")
  lines.push('        else arg = ctx.payload')
  lines.push("        if (!handle || typeof handle[w.to.channel] !== 'function') return")
  lines.push('        if (arg === undefined) handle[w.to.channel]()')
  lines.push('        else handle[w.to.channel](arg)')
  lines.push('        return')
  lines.push('      }')
  lines.push('    },')
  lines.push("    onRowAction(id, payload) { this.__dispatch(id, 'row-action', { key: payload && payload.key, row: payload && payload.row, payload: payload }) },")
  lines.push("    onQuery(id, model) { this.__dispatch(id, 'query', { payload: model }) },")
  lines.push("    onSubmit(id, model) { this.__dispatch(id, 'submit', { payload: model }) },")
  lines.push("    onReset(id) { this.__dispatch(id, 'reset', { payload: undefined }) },")
  lines.push('    onComponentEmit(id, channel, payload) { this.__dispatch(id, channel, { payload: payload }) },')
  const exposeSet = new Set(p.faces.expose)
  const defaultTable = tables.find((t) => roles[t.node.id] === 'master') ?? (tables.length === 1 ? tables[0] : undefined)
  if (defaultTable && exposeSet.has('refresh')) {
    lines.push(
      `    refresh(model) { const h = this.$refs[REFS[${q(defaultTable.node.id)}]]; return h && typeof h.refresh === 'function' ? h.refresh(model) : undefined },`,
    )
  }
  if (defaultTable && exposeSet.has('reload')) {
    lines.push(
      `    reload(model) { const h = this.$refs[REFS[${q(defaultTable.node.id)}]]; return h && typeof h.reload === 'function' ? h.reload(model) : undefined },`,
    )
  }
  for (const t of tables) {
    const camel = camelOf(pascalOf(t.node.id))
    if (exposeSet.has(`${camel}Refresh`)) {
      lines.push(
        `    ${camel}Refresh(model) { const h = this.$refs[REFS[${q(t.node.id)}]]; return h && typeof h.refresh === 'function' ? h.refresh(model) : undefined },`,
      )
    }
    if (exposeSet.has(`${camel}Reload`)) {
      lines.push(
        `    ${camel}Reload(model) { const h = this.$refs[REFS[${q(t.node.id)}]]; return h && typeof h.reload === 'function' ? h.reload(model) : undefined },`,
      )
    }
  }
  if (exposeSet.has('open')) {
    lines.push('    open(id, options) {')
    lines.push('      const opts = options || {}')
    lines.push('      const handle = this.$refs[REFS[id]]')
    lines.push('      if (!handle || !Object.prototype.hasOwnProperty.call(DIALOG_TITLES, id)) return false')
    lines.push('      const onSuccess = (data) => {')
    lines.push("        this.__dispatch(id, 'onSuccess', { row: data, payload: data })")
    lines.push('        if (opts.onSuccess) opts.onSuccess(data)')
    lines.push('      }')
    lines.push("      if (typeof handle.open === 'function') handle.open(opts.title || DIALOG_TITLES[id], opts.row || {}, onSuccess)")
    lines.push('      return true')
    lines.push('    },')
  }
  lines.push('  }')
  lines.push('}')
  lines.push('</script>')
  lines.push('')
  lines.push('<template>')
  lines.push(`  <div class="es-composed-page" data-layout="${v4.layout.type}">`)
  lines.push(...layoutTemplate(v4, emitted, wires, true))
  lines.push('  </div>')
  lines.push('</template>')
  return lines.join('\n')
}

function composeV4Text(p: V4Plan, files: readonly ArtifactFile[], page: ArtifactFile): string {
  const { v4, emitted, wires, roles, warnings } = p
  const out: string[] = []
  out.push(
    `Composed page "${v4.name}" (${COMPOSITION_V4_CONTRACT}; target=${v4.target}, layout=${v4.layout.type}, ${emitted.length} fragment(s), ${v4.components.length} component(s), ${v4.slots.length} slot(s)):`,
  )
  for (const e of emitted) {
    const kind = e.composableName ? 'dialog (composable)' : e.node.scene
    out.push(`- ${kind} "${e.node.id}"${roles[e.node.id] ? ` [role=${roles[e.node.id]}]` : ''} → ${e.renamed.path}`)
  }
  for (const c of v4.components) {
    out.push(
      `- component "${c.id}" (\`${c.component}\` from ${c.importFrom})${c.role ? ` [role=${c.role}]` : ''} — exposes: ${(c.manifest?.exposes ?? []).join('/') || '(none)'} · emits: ${(c.manifest?.emits ?? []).join('/') || '(none)'}`,
    )
  }
  for (const s of v4.slots) out.push(`- slot "${s.id}" → <slot${s.slot === 'default' ? '' : ` name="${s.slot}"`} />`)
  out.push('', `Behavior: ${v4.behavior}（${v4.behavior === 'ui-only' ? '数据通道升级为页面事件' : '派生表格取数/刷新接线（不生成 HTTP 请求）'}）`)
  out.push('', 'Layout:')
  for (const region of v4.layout.regions) out.push(`- region "${region.id}": ${region.children.join(', ')}`)
  out.push('', 'Wiring (derived from ARTIFACT_RUNTIME / component manifest — not guessed; explicit wires included):')
  for (const w of wires) {
    const when = w.when ? ` (key=${w.when.rowAction})` : ''
    const guard = w.guard !== undefined ? ' [guard]' : ''
    const to = 'page' in w.to ? `page emit "${w.to.event}"` : `${w.to.node}.${w.to.channel}`
    out.push(`- ${w.from.node}.${w.from.channel}${when}${guard} → ${to}`)
  }
  out.push('', `Page: exposes ${p.faces.expose.join('/') || '(none)'} · emits ${p.faces.emit.map((e) => `"${e}"`).join('/') || '(none)'}`)
  if (v4.components.length > 0) {
    out.push(
      '',
      `Components: ${v4.components.map((c) => `${c.id} → ${c.component} (${c.importFrom})`).join('; ')}`,
    )
  }
  if (warnings.length > 0) {
    out.push('', '⚠️ Warnings:')
    for (const w of warnings) out.push(`  - ${w}`)
  }
  out.push('', '---', '')
  for (const f of files) {
    if (f.path === page.path) continue
    out.push(`## ${f.path}`, '', '```' + f.language, f.code, '```', '', '---', '')
  }
  out.push(`## ${page.path}`, '', '```vue', page.code, '```')
  return out.join('\n')
}

/** 组合 @4 发射（三端：vue3/antdv 运行时页 + vue2 Options API 内联页）：component / slot / layout / guard。失败分支只有错误正文、没有文件 / 信封。 */
export function emitCompositionV4(plan: CompositionPlanV4): CompositionV4Result {
  try {
    const p = planV4(plan)
    const page: ArtifactFile = {
      path: 'Page.vue',
      code: p.v4.target === 'vue2' ? v4Vue2PageCode(p) : v4PageCode(p),
      language: 'vue',
    }
    const files: ArtifactFile[] = [...p.emitted.map((e) => e.renamed), page]
    if (p.emitted.some((e) => e.renamed.path === page.path)) throw new Error(`组合产物里 ${page.path} 与节点文件重名。`)
    const name = p.v4.name
    const envelope: CompositionV4Envelope = Object.freeze({
      contract: COMPOSITION_V4_CONTRACT,
      name,
      target: p.v4.target,
      behavior: p.v4.behavior,
      nodes: Object.freeze(p.emitted.map((e) => e.envelope)),
      components: Object.freeze(p.v4.components.map((c) => Object.freeze({ ...c }))),
      slots: Object.freeze(p.v4.slots.map((s) => Object.freeze({ ...s }))),
      layout: Object.freeze({ type: p.v4.layout.type, regions: Object.freeze(p.v4.layout.regions.map((r) => Object.freeze({ id: r.id, children: Object.freeze([...r.children]) }))) }),
      roles: Object.freeze({ ...p.roles }),
      wires: Object.freeze(p.wires.map((w) => Object.freeze({ ...w }))),
      faces: Object.freeze({ expose: Object.freeze([...p.faces.expose]), emit: Object.freeze([...p.faces.emit]) }),
      page: Object.freeze({ ...page }),
      warnings: Object.freeze([...p.warnings]),
      fingerprint: fingerprintPayload(COMPOSITION_V4_CONTRACT, {
        name,
        target: p.v4.target,
        behavior: p.v4.behavior,
        layout: p.v4.layout,
        components: p.v4.components,
        slots: p.v4.slots,
        roles: p.roles,
        nodeFingerprints: p.emitted.map((e) => e.envelope.fingerprint),
        wires: p.wires,
        faces: p.faces,
        page: { path: page.path, code: page.code, language: page.language },
        warnings: p.warnings,
      }),
    })
    return {
      text: composeV4Text(p, files, page),
      files,
      page,
      wires: envelope.wires,
      faces: envelope.faces,
      warnings: envelope.warnings,
      envelope,
    }
  } catch (err) {
    return { text: `组合生成失败：${err instanceof Error ? err.message : String(err)}`, isError: true }
  }
}
