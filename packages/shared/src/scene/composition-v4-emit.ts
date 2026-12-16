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
 * - 仅 **vue3 / antdv**（运行时组合页）；vue2 的 @4 内联页面在 P1-4b-2c —— 本批显式拒绝，不生成半份页面。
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
}

function planV4(plan: CompositionPlanV4): V4Plan {
  const v4 = normalizeCompositionPlanV4(plan)
  if (v4.target === 'vue2') {
    throw new Error(
      '组合 @4（component / slot / layout）的 vue2 内联页面尚未接线（P1-4b-2c）；请使用 vue3 / antdv，或改用不含这些新能力的 @3 计划。',
    )
  }
  const emitted = emitFragments(v4)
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
  return { v4, emitted, descriptors, roles, wires: wiring.wires, faces: wiring.faces, warnings }
}

/** 渲染 layout 的模板主体（vue3/antdv script setup 语法；全部由校验过的 kebab id 组成）。 */
function layoutTemplate(v4: NormalizedCompositionV4, emitted: EmittedFragment[], wires: readonly CompositionWire[]): string[] {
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
      const bindings = (node.manifest?.emits ?? []).map((ch) => ` @${ch}="page.componentHandlers[${sq(node.id)}][${sq(ch)}]"`).join('')
      return [`${indent}<${node.component} ref="${refVarById(node.id)}"${bindings} />`]
    }
    const e = emittedById.get(node.id)
    if (!e) throw new Error(`组合 layout 引用了不存在的片段节点 "${node.id}"。`)
    if (e.composableName) return [] // composable 弹窗是 JSX 模块，没有模板标签
    if (e.node.scene === 'table') {
      const hasRow = rowsOf(node.id).length > 0
      return [`${indent}<${e.componentName} ref="${refVarById(node.id)}"${hasRow ? ` @row-action="page.rowActionHandlers[${sq(node.id)}]"` : ''} />`]
    }
    if (e.node.scene === 'form') {
      return [`${indent}<${e.componentName} ref="${refVarById(node.id)}" @query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset" />`]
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

/** 组合 @4 发射（vue3 / antdv）：component / slot / layout / guard。失败分支只有错误正文、没有文件 / 信封。 */
export function emitCompositionV4(plan: CompositionPlanV4): CompositionV4Result {
  try {
    const p = planV4(plan)
    const page: ArtifactFile = { path: 'Page.vue', code: v4PageCode(p), language: 'vue' }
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
