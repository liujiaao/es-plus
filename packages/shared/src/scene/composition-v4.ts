/**
 * 组合契约 v4 的**计划层**（P1-4a）：节点种类（fragment / component / slot）、`layout` 与 wire `guard` 的
 * 类型、归一与校验。发射器 / 运行时 / eval 接线在 P1-4b / P1-4c（本模块是它们共用的唯一校验入口）。
 *
 * ## 为什么单独一层
 *
 * @3 的组合只有「片段节点」一种：每个节点都必须带 `{ id, plan: { scene, intent } }`，页面顺序由数组顺序
 * 决定，接线没有条件。@4 要装进三类新东西：
 *
 *   - `kind:'fragment'` —— 与 @3 相同的片段节点（旧 `{ id, plan }` 形状继续接受并归一，不破坏存量计划）；
 *   - `kind:'component'` —— 宿主不透明组件：只声明 `component` / `importFrom` / `manifest{exposes,emits}`，
 *     **无意图、无内省、不生成逻辑**；它的通道就是 manifest 里声明的那些；
 *   - `kind:'slot'` —— 宿主插槽节点：只声明 `slot` 名，渲染成 `<slot name="…" />`（`default` → `<slot />`），
 *     没有任何通道；
 *
 * 以及两类新能力：
 *
 *   - `layout` —— `stack` / `grid` / `tabs` + `regions[{ id, children }]`；`children` 是节点 id 或 `@slot`
 *     （默认插槽占位，全页至多一次）；每个节点必须恰好放置一次（`layout` 缺省时按声明顺序生成默认 stack）；
 *   - wire `guard` —— JSONLogic 子集条件（与 `isHidden` 同一套 `EXPR_OPS`，由 core 的 `validateExpr` 校验），
 *     不满足时该条接线不执行（运行时按 `{ row, action, … }` 求值，接线在 P1-4b）。
 *
 * 本模块只做**纯函数校验与归一**，不生成代码；因此可以在生成前就把非法布局 / 未知通道 / 坏 guard 拒掉，
 * 而不是产出一张编不过或接不上的页面。
 */
import {
  ARTIFACT_RUNTIME,
  COMPOSITION_BEHAVIORS,
  COMPOSITION_NODE_ID_RE,
  COMPOSITION_ROLE_RE,
  ExprEvalError,
  validateExpr,
  type CompositionBehavior,
  type CompositionWire as BaseCompositionWire,
  type RuntimeArtifactKind,
} from '@es-plus/core'
import type { TargetFramework } from '../target.js'

/** P1-4 目标协议版本（发射器在 P1-4b 切换为该版本）。 */
export const COMPOSITION_V4_CONTRACT = 'es-plus.composition@4' as const

export type CompositionNodeKind = 'fragment' | 'component' | 'slot'
export type ComposableFragmentScene = 'table' | 'form' | 'dialog'

export interface CompositionComponentManifest {
  /** 宿主通过组件 ref 可调用的方法（接线 `to.node` 的通道词表）。 */
  exposes?: readonly string[]
  /** 组件向页面派发的事件（接线 `from.node` 的通道词表）。 */
  emits?: readonly string[]
}

export interface CompositionFragmentNodeV4 {
  id: string
  kind: 'fragment'
  scene: ComposableFragmentScene
  intent: Record<string, unknown>
  role?: string
}

export interface CompositionComponentNodeV4 {
  id: string
  kind: 'component'
  /** 组件标识符（可写成 `<HostChart>` 或 `HostChart`，归一后是不带尖括号的标识符）。 */
  component: string
  /** 导入来源（`@/components/chart` / `./Chart.vue` 等；拒绝 http(s): / 盘符 / `javascript:`）。 */
  importFrom: string
  manifest?: CompositionComponentManifest
  role?: string
}

export interface CompositionSlotNodeV4 {
  id: string
  kind: 'slot'
  /** 插槽名；`default` 表示默认插槽（渲染成 `<slot />`）。 */
  slot: string
  role?: string
}

export type CompositionNodeV4 = CompositionFragmentNodeV4 | CompositionComponentNodeV4 | CompositionSlotNodeV4

/** @3 的片段节点形状（`{ id, role?, plan: { scene, intent } }`）—— 继续接受，归一为 `kind:'fragment'`。 */
export interface LegacyCompositionNode {
  id: string
  role?: string
  plan: { scene: string; intent: Record<string, unknown> }
}

export type CompositionLayoutType = 'stack' | 'grid' | 'tabs'

export interface CompositionLayoutRegion {
  id: string
  /** 节点 id 或 `@slot`（默认插槽占位；全页至多一次）。 */
  children: readonly string[]
}

export interface CompositionLayoutV4 {
  type: CompositionLayoutType
  regions: readonly CompositionLayoutRegion[]
}

export interface CompositionWireV4 extends BaseCompositionWire {
  /** JSONLogic 子集条件（与 isHidden 同一套算子）；缺省 = 总是执行。 */
  guard?: unknown
}

export interface CompositionPlanV4 {
  name?: string
  target?: TargetFramework
  behavior?: CompositionBehavior
  nodes: readonly (CompositionNodeV4 | LegacyCompositionNode)[]
  /** 省略时按节点声明顺序生成默认 `stack` 布局。 */
  layout?: CompositionLayoutV4
  wires?: readonly CompositionWireV4[]
}

export interface NormalizedCompositionV4 {
  contract: typeof COMPOSITION_V4_CONTRACT
  name: string
  target: TargetFramework
  behavior: CompositionBehavior
  typescript: boolean
  nodes: readonly CompositionNodeV4[]
  fragments: readonly CompositionFragmentNodeV4[]
  components: readonly CompositionComponentNodeV4[]
  slots: readonly CompositionSlotNodeV4[]
  layout: CompositionLayoutV4
  /** true = 调用方显式给了 layout；false = 自动生成的默认 stack。 */
  layoutExplicit: boolean
  wires: readonly CompositionWireV4[]
  warnings: readonly string[]
}

export const COMPOSITION_LAYOUT_TYPES: readonly CompositionLayoutType[] = ['stack', 'grid', 'tabs']
export const COMPOSITION_DEFAULT_SLOT = '@slot' as const

const COMPONENT_NAME_RE = /^[A-Z][A-Za-z0-9]*$/
const CHANNEL_RE = /^[A-Za-z_$][\w$-]*$/
const SLOT_NAME_RE = /^[A-Za-z][\w-]*$/
const REGION_ID_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const ROW_MODEL_RE = /^\$row\.[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/
const TARGETS: readonly TargetFramework[] = ['vue3', 'vue2', 'antdv']

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function fail(message: string): never {
  throw new Error(message)
}

function assertKnownKeys(obj: Record<string, unknown>, allowed: readonly string[], label: string): void {
  const unknown = Object.keys(obj).filter((k) => !allowed.includes(k))
  if (unknown.length) {
    fail(`${label} 含未知键 "${unknown[0]}" —— 只接受 ${allowed.join(' / ')}（未知键不静默忽略）。`)
  }
}

function normaliseComponentName(raw: unknown, id: string): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    fail(`组合节点 "${id}"（component）缺少 component 名称（如 "HostChart" 或 "<HostChart>"）。`)
  }
  const name = raw.trim().replace(/^<([^>]+)>$/, '$1')
  if (!COMPONENT_NAME_RE.test(name)) {
    fail(
      `组合节点 "${id}" 的 component=${JSON.stringify(raw)} 非法：必须是 PascalCase 组件标识符（如 HostChart / <HostChart>）。`,
    )
  }
  return name
}

function normaliseImportFrom(raw: unknown, id: string): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    fail(`组合节点 "${id}"（component）缺少 importFrom（如 "@/components/chart"）。`)
  }
  const path = raw.trim()
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || /^[A-Za-z]:[\\/]/.test(path) || path.startsWith('\\') || path.includes('..')) {
    fail(
      `组合节点 "${id}" 的 importFrom=${JSON.stringify(raw)} 非法：只接受项目内导入路径（@/... 或 ./...），拒绝 URL / 盘符 / 上跳路径。`,
    )
  }
  if (!/^(@\/|\.{1,2}\/|[A-Za-z0-9_@-])[\w@./-]*$/.test(path)) {
    fail(`组合节点 "${id}" 的 importFrom=${JSON.stringify(raw)} 不是合法的导入路径。`)
  }
  return path
}

function normaliseChannelList(raw: unknown, label: string): string[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) fail(`${label} 必须是字符串数组。`)
  const out: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string' || !CHANNEL_RE.test(item)) {
      fail(`${label} 含非法通道名 ${JSON.stringify(item)}（需为标识符/ kebab 名，如 refresh / point-click）。`)
    }
    if (out.includes(item)) fail(`${label} 含重复通道 "${item}"。`)
    out.push(item)
  }
  return out
}

function normaliseManifest(raw: unknown, id: string): Required<CompositionComponentManifest> {
  if (raw === undefined) return { exposes: [], emits: [] }
  if (!isObj(raw)) fail(`组合节点 "${id}" 的 manifest 必须是 { exposes?, emits? } 对象。`)
  assertKnownKeys(raw, ['exposes', 'emits'], `组合节点 "${id}" 的 manifest`)
  return {
    exposes: normaliseChannelList(raw.exposes, `组合节点 "${id}" 的 manifest.exposes`),
    emits: normaliseChannelList(raw.emits, `组合节点 "${id}" 的 manifest.emits`),
  }
}

function normaliseRole(raw: unknown, id: string, scope: string, rolesByScope: Map<string, string>): string | undefined {
  if (raw === undefined) return undefined
  if (typeof raw !== 'string' || !COMPOSITION_ROLE_RE.test(raw)) {
    fail(`组合节点 "${id}" 的 role=${JSON.stringify(raw)} 非法：只允许小写 kebab-case（如 master / detail / filter）。`)
  }
  const key = `${scope}:${raw}`
  const prev = rolesByScope.get(key)
  if (prev) {
    fail(`组合里 ${scope} 节点都声明了 role="${raw}"（${prev} 与 ${id}）—— 同一作用域内 role 必须唯一，否则默认接线没有确定性目标。`)
  }
  rolesByScope.set(key, id)
  return raw
}

const FRAGMENT_ARTIFACT = (scene: ComposableFragmentScene, intent: Record<string, unknown>): RuntimeArtifactKind =>
  scene === 'dialog' ? (intent.mode === 'component' ? 'dialog-component' : 'dialog-composable') : scene

function normaliseNode(raw: unknown, index: number): CompositionNodeV4 {
  if (!isObj(raw)) fail(`组合节点 nodes[${index}] 必须是对象。`)
  const id = String(raw.id ?? '')
  if (!COMPOSITION_NODE_ID_RE.test(id)) {
    fail(
      `组合节点 id "${id}" 非法：只允许 kebab-case（小写字母开头，如 add / edit / users-table）—— 它同时是文件名、模板 ref 与 action 绑定键。`,
    )
  }
  if (id === 'page') fail(`组合节点 id "page" 与组合页文件 Page.vue 冲突，请换一个 id。`)

  const kind = raw.kind
  if (kind === undefined) {
    // 旧 @3 形状：{ id, role?, plan: { scene, intent } }
    assertKnownKeys(raw, ['id', 'role', 'plan', 'kind'], `组合节点 "${id}"`)
    const plan = raw.plan
    if (!isObj(plan)) fail(`组合节点 "${id}" 缺少 plan（{ scene, intent }）—— 旧形状必须是场景计划，或改用 kind:"fragment"。`)
    const scene = plan.scene
    if (scene === 'crud') {
      fail('crud 节点不能参与组合：它是整页产物（含自己的表格/表单/弹窗与运行时），不能当片段二次装配。')
    }
    if (scene !== 'table' && scene !== 'form' && scene !== 'dialog') {
      fail(`组合节点 "${id}" 的场景非法：${String(scene)}`)
    }
    if (!isObj(plan.intent)) fail(`组合节点 "${id}" 缺少 intent 对象（该场景的意图表）。`)
    return { id, kind: 'fragment', scene, intent: { ...plan.intent }, ...(raw.role !== undefined ? { role: raw.role as string } : {}) }
  }

  if (kind === 'fragment') {
    assertKnownKeys(raw, ['id', 'kind', 'scene', 'intent', 'role'], `组合节点 "${id}"`)
    const scene = raw.scene
    if (scene === 'crud') {
      fail('crud 节点不能参与组合：它是整页产物（含自己的表格/表单/弹窗与运行时），不能当片段二次装配。')
    }
    if (scene !== 'table' && scene !== 'form' && scene !== 'dialog') {
      fail(`组合节点 "${id}" 的 scene 非法：${JSON.stringify(raw.scene)}（只支持 table / form / dialog）。`)
    }
    if (!isObj(raw.intent)) fail(`组合节点 "${id}" 缺少 intent 对象（该场景的意图表）。`)
    return { id, kind: 'fragment', scene, intent: { ...raw.intent }, ...(raw.role !== undefined ? { role: raw.role as string } : {}) }
  }

  if (kind === 'component') {
    assertKnownKeys(raw, ['id', 'kind', 'component', 'importFrom', 'manifest', 'role'], `组合节点 "${id}"`)
    return {
      id,
      kind: 'component',
      component: normaliseComponentName(raw.component, id),
      importFrom: normaliseImportFrom(raw.importFrom, id),
      manifest: normaliseManifest(raw.manifest, id),
      ...(raw.role !== undefined ? { role: raw.role as string } : {}),
    }
  }

  if (kind === 'slot') {
    assertKnownKeys(raw, ['id', 'kind', 'slot', 'role'], `组合节点 "${id}"`)
    if (typeof raw.slot !== 'string' || !SLOT_NAME_RE.test(raw.slot)) {
      fail(`组合节点 "${id}" 的 slot 名 ${JSON.stringify(raw.slot)} 非法：需为标识符/kebab 名（如 toolbar；default 表示默认插槽）。`)
    }
    return { id, kind: 'slot', slot: raw.slot, ...(raw.role !== undefined ? { role: raw.role as string } : {}) }
  }

  fail(`组合节点 "${id}" 的 kind=${JSON.stringify(kind)} 非法：只支持 fragment / component / slot。`)
}

function normaliseLayout(
  raw: unknown,
  nodes: readonly CompositionNodeV4[],
  warnings: string[],
): { layout: CompositionLayoutV4; layoutExplicit: boolean } {
  if (raw === undefined) {
    warnings.push('未提供 layout：按节点声明顺序生成默认 stack 布局（每节点一个 region）。')
    return {
      layout: {
        type: 'stack',
        regions: nodes.map((n) => ({ id: n.id, children: [n.id] })),
      },
      layoutExplicit: false,
    }
  }
  if (!isObj(raw)) fail('组合 layout 必须是 { type, regions } 对象。')
  assertKnownKeys(raw, ['type', 'regions'], '组合 layout')
  if (!COMPOSITION_LAYOUT_TYPES.includes(raw.type as CompositionLayoutType)) {
    fail(`组合 layout.type=${JSON.stringify(raw.type)} 非法：只支持 ${COMPOSITION_LAYOUT_TYPES.join(' / ')}。`)
  }
  if (!Array.isArray(raw.regions) || raw.regions.length === 0) {
    fail('组合 layout.regions 必须是非空数组（每个 region 至少放一个节点或 @slot）。')
  }
  const nodeById = new Map(nodes.map((n) => [n.id, n]))
  const seenRegions = new Set<string>()
  const placed = new Set<string>()
  let slotPlaceholder = 0
  const regions: CompositionLayoutRegion[] = raw.regions.map((r, i) => {
    if (!isObj(r)) fail(`组合 layout.regions[${i}] 必须是 { id, children } 对象。`)
    assertKnownKeys(r, ['id', 'children'], `组合 layout.regions[${i}]`)
    const rid = String(r.id ?? '')
    if (!REGION_ID_RE.test(rid)) fail(`组合 layout region id "${rid}" 非法：只允许 kebab-case（如 main / sidebar）。`)
    if (seenRegions.has(rid)) fail(`组合 layout region id "${rid}" 重复。`)
    seenRegions.add(rid)
    if (!Array.isArray(r.children) || r.children.length === 0) {
      fail(`组合 layout region "${rid}" 的 children 必须是非空数组（节点 id 或 "@slot"）。`)
    }
    const children = r.children.map((c) => String(c))
    for (const c of children) {
      if (c === COMPOSITION_DEFAULT_SLOT) {
        slotPlaceholder++
        if (slotPlaceholder > 1) fail('组合 layout 里 "@slot"（默认插槽占位）全页至多出现一次。')
        continue
      }
      if (!nodeById.has(c)) {
        fail(`组合 layout region "${rid}" 引用了不存在的节点 "${c}"（children 只能是节点 id 或 "@slot"）。`)
      }
      if (placed.has(c)) fail(`组合节点 "${c}" 在 layout 里被放置了多次（每个节点必须恰好放置一次）。`)
      placed.add(c)
    }
    return { id: rid, children }
  })
  const missing = nodes.map((n) => n.id).filter((id) => !placed.has(id))
  if (missing.length) {
    fail(`组合 layout 漏放节点：${missing.join(', ')}（每个节点必须恰好放置一次；用不到就删掉该节点）。`)
  }
  return { layout: { type: raw.type as CompositionLayoutType, regions }, layoutExplicit: true }
}

function normaliseWires(
  raw: unknown,
  nodes: readonly CompositionNodeV4[],
  warnings: string[],
): CompositionWireV4[] {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) fail('组合 wires 必须是数组。')
  const nodeById = new Map(nodes.map((n) => [n.id, n]))
  const out: CompositionWireV4[] = []
  raw.forEach((w, i) => {
    if (!isObj(w)) fail(`组合接线 wires[${i}] 必须是对象（{ from, to, when?, guard? }）。`)
    assertKnownKeys(w, ['from', 'to', 'when', 'guard'], `组合接线 wires[${i}]`)
    const fromRaw = w.from
    if (!isObj(fromRaw)) fail(`组合接线 wires[${i}].from 必须是 { node, channel } 对象。`)
    assertKnownKeys(fromRaw, ['node', 'channel'], `组合接线 wires[${i}].from`)
    const from = { node: String(fromRaw.node ?? ''), channel: String(fromRaw.channel ?? '') }
    if (!from.node || !from.channel) fail(`组合接线 wires[${i}].from 需要非空的 node 与 channel。`)
    const src = nodeById.get(from.node)
    if (!src) fail(`组合接线 wires[${i}].from 指向不存在的节点 "${from.node}"。`)
    if (src.kind === 'slot') fail(`组合接线 wires[${i}]：slot 节点 "${from.node}" 没有任何通道，不能作为 from。`)
    if (src.kind === 'component') {
      const srcEmits = src.manifest?.emits ?? []
      if (!srcEmits.includes(from.channel)) {
        fail(
          `组合接线 wires[${i}].from：组件 "${from.node}" 的 manifest.emits 未声明通道 "${from.channel}"（已声明：${srcEmits.join(', ') || '无'}）。`,
        )
      }
    } else if (src.kind === 'fragment') {
      const rt = ARTIFACT_RUNTIME[FRAGMENT_ARTIFACT(src.scene, src.intent)]
      const allowed = [...rt.emits, ...(rt.success.name ? [rt.success.name] : [])]
      if (!allowed.includes(from.channel)) {
        fail(
          `组合接线 wires[${i}].from：片段 "${from.node}"（${src.scene}）没有通道 "${from.channel}"（可用：${allowed.join(', ') || '无'}）。`,
        )
      }
    }

    const toRaw = w.to
    if (!isObj(toRaw)) fail(`组合接线 wires[${i}].to 必须是 { node, channel, model? } 或 { page: "emit", event }。`)
    let to: CompositionWireV4['to']
    if (toRaw.page !== undefined) {
      assertKnownKeys(toRaw, ['page', 'event'], `组合接线 wires[${i}].to`)
      if (toRaw.page !== 'emit') fail(`组合接线 wires[${i}].to.page 只支持 "emit"。`)
      if (typeof toRaw.event !== 'string' || !toRaw.event.trim()) {
        fail(`组合接线 wires[${i}].to 的 event 必须是非空字符串。`)
      }
      to = { page: 'emit', event: toRaw.event }
    } else {
      assertKnownKeys(toRaw, ['node', 'channel', 'model'], `组合接线 wires[${i}].to`)
      const tn = String(toRaw.node ?? '')
      const tc = String(toRaw.channel ?? '')
      if (!tn || !tc) fail(`组合接线 wires[${i}].to 需要非空的 node 与 channel。`)
      const target = nodeById.get(tn)
      if (!target) fail(`组合接线 wires[${i}].to 指向不存在的节点 "${tn}"。`)
      if (target.kind === 'slot') fail(`组合接线 wires[${i}]：slot 节点 "${tn}" 没有任何通道，不能作为 to。`)
      if (target.kind === 'component') {
        const targetExposes = target.manifest?.exposes ?? []
        if (!targetExposes.includes(tc)) {
          fail(
            `组合接线 wires[${i}].to：组件 "${tn}" 的 manifest.exposes 未声明方法 "${tc}"（已声明：${targetExposes.join(', ') || '无'}）。`,
          )
        }
      } else {
        const rt = ARTIFACT_RUNTIME[FRAGMENT_ARTIFACT(target.scene, target.intent)]
        if (!rt.invokable.includes(tc)) {
          fail(
            `组合接线 wires[${i}].to：片段 "${tn}"（${target.scene}）的通道 "${tc}" 不可调用（可调用：${rt.invokable.join(', ') || '无'}；数据字段如 form.model 不能接线）。`,
          )
        }
      }
      const toObj: { node: string; channel: string; model?: Record<string, string> } = { node: tn, channel: tc }
      if (toRaw.model !== undefined) {
        if (!isObj(toRaw.model)) fail(`组合接线 wires[${i}].to.model 必须是 { 参数名: "$row.字段" } 对象。`)
        const model: Record<string, string> = {}
        for (const [k, v] of Object.entries(toRaw.model)) {
          if (typeof v !== 'string' || !ROW_MODEL_RE.test(v)) {
            fail(`组合接线 wires[${i}].to.model.${k} 必须写成 "$row.<字段>"（单层或多层路径），实际 ${JSON.stringify(v)}。`)
          }
          model[k] = v
        }
        toObj.model = model
      }
      to = toObj as CompositionWireV4['to']
    }

    let when: { rowAction: string } | undefined
    if (w.when !== undefined) {
      if (!isObj(w.when)) fail(`组合接线 wires[${i}].when 必须是 { rowAction } 对象。`)
      assertKnownKeys(w.when, ['rowAction'], `组合接线 wires[${i}].when`)
      if (typeof w.when.rowAction !== 'string' || !w.when.rowAction) {
        fail(`组合接线 wires[${i}].when.rowAction 必须是非空字符串。`)
      }
      when = { rowAction: w.when.rowAction }
      if (from.channel !== 'row-action') {
        fail(`组合接线 wires[${i}].when.rowAction 只能用于 from.channel="row-action" 的接线（当前 ${from.node}.${from.channel}）。`)
      }
      if (src.kind === 'fragment' && src.scene === 'table') {
        const buttons = ((src.intent.rowButtons as { key?: string; name?: string }[] | undefined) ?? []).map((b) =>
          String(b.key ?? b.name),
        )
        if (!buttons.includes(when.rowAction)) {
          fail(
            `组合接线 wires[${i}].when.rowAction="${when.rowAction}" 不在源表 "${from.node}" 声明的 rowButtons 里（已声明：${buttons.join(', ') || '无'}）—— 这是死分支。`,
          )
        }
      }
    }

    let guard: unknown
    if (w.guard !== undefined) {
      try {
        validateExpr(w.guard, `wires[${i}].guard`)
      } catch (err) {
        const msg = err instanceof ExprEvalError ? err.message : String((err as Error)?.message ?? err)
        fail(`组合接线 wires[${i}] 的 guard 非法（JSONLogic 子集，与 isHidden 同一套算子）：${msg}`)
      }
      try {
        JSON.stringify(w.guard)
      } catch {
        fail(`组合接线 wires[${i}] 的 guard 必须是可 JSON 序列化的表达式（不要放函数/循环引用）。`)
      }
      guard = w.guard
    }

    const wire: CompositionWireV4 = { from, to, ...(when ? { when } : {}), ...(guard !== undefined ? { guard } : {}) }
    out.push(wire)
  })
  return out
}

/**
 * 归一 + 校验一份 v4 组合计划（也接受 @3 的 `{ id, plan }` 节点与无 guard 的 wire）。
 * 任何非法输入直接抛 `Error`（带节点/字段路径），不产出半成品计划。
 */
export function normalizeCompositionPlanV4(input: CompositionPlanV4): NormalizedCompositionV4 {
  if (!isObj(input)) fail('组合计划必须是对象（{ nodes, layout?, wires?, target?, behavior? }）。')
  assertKnownKeys(input, ['name', 'target', 'behavior', 'nodes', 'layout', 'wires'], '组合计划')
  const rawNodes = input.nodes
  if (!Array.isArray(rawNodes) || rawNodes.length === 0) {
    fail('组合计划至少需要一个节点（fragment / component / slot）。')
  }
  const behavior = input.behavior ?? 'data-wiring'
  if (!(COMPOSITION_BEHAVIORS as readonly string[]).includes(behavior)) {
    fail(
      `组合 behavior=${JSON.stringify(behavior)} 非法：只支持 ${COMPOSITION_BEHAVIORS.join(' / ')}（data-wiring = 派生数据接线；ui-only = 数据通道全部升级为页面事件）。`,
    )
  }
  const warnings: string[] = []

  const nodes: CompositionNodeV4[] = []
  const seenIds = new Set<string>()
  const seenComponents = new Set<string>()
  const rolesByScope = new Map<string, string>()
  rawNodes.forEach((raw, i) => {
    const node = normaliseNode(raw, i)
    if (seenIds.has(node.id)) fail(`组合节点 id "${node.id}" 重复。`)
    seenIds.add(node.id)
    if (node.kind === 'component') {
      if (seenComponents.has(node.component)) fail(`组合节点 "${node.id}" 的组件名 ${node.component} 与另一个节点重复，请换一个 component 或 id。`)
      seenComponents.add(node.component)
    }
    const scope = node.kind === 'fragment' ? `fragment:${node.scene}` : node.kind
    const role = normaliseRole(node.role, node.id, scope, rolesByScope)
    if (role !== undefined) (node as { role?: string }).role = role
    if ((raw as { kind?: unknown }).kind === undefined) {
      warnings.push(`节点 "${node.id}" 使用 @3 的 { id, plan } 形状 —— 已归一为 kind:"fragment"（新计划请写 kind:"fragment" + scene/intent）。`)
    }
    nodes.push(node)
  })

  // 目标端：显式 target 优先；否则取第一个 fragment 的 intent.target；都没有 → vue3。
  const fragmentTarget = nodes
    .filter((n): n is CompositionFragmentNodeV4 => n.kind === 'fragment')
    .map((n) => n.intent.target)
    .find((t): t is TargetFramework => typeof t === 'string' && (TARGETS as readonly string[]).includes(t))
  const target = input.target ?? fragmentTarget ?? 'vue3'
  if (!TARGETS.includes(target)) fail(`组合 target=${JSON.stringify(target)} 非法：只支持 ${TARGETS.join(' / ')}。`)
  let typescript = true
  for (const n of nodes) {
    if (n.kind !== 'fragment') continue
    const intent = n.intent as { target?: TargetFramework; typescript?: boolean; mode?: string }
    if (intent.target && intent.target !== target) {
      fail(`组合节点 "${n.id}" 的 target=${intent.target} 与页面 target=${target} 不一致 —— 一张页面不能混装两个框架的组件。`)
    }
    if (n.scene === 'dialog' && target === 'vue2' && (intent.mode ?? 'composable') !== 'component') {
      fail(
        `组合节点 "${n.id}"：vue2 页面只支持 mode: 'component' 的弹窗（composable 是 JSX 模块，Options API 页面里没有 setup 可调用）。请改成 mode: 'component' 或改用 vue3 / antdv。`,
      )
    }
    if (intent.typescript === false) typescript = false
  }

  const { layout, layoutExplicit } = normaliseLayout(input.layout, nodes, warnings)
  const wires = normaliseWires(input.wires, nodes, warnings)

  return {
    contract: COMPOSITION_V4_CONTRACT,
    name: typeof input.name === 'string' && input.name.trim() ? input.name.trim() : 'ComposedPage',
    target,
    behavior,
    typescript,
    nodes,
    fragments: nodes.filter((n): n is CompositionFragmentNodeV4 => n.kind === 'fragment'),
    components: nodes.filter((n): n is CompositionComponentNodeV4 => n.kind === 'component'),
    slots: nodes.filter((n): n is CompositionSlotNodeV4 => n.kind === 'slot'),
    layout,
    layoutExplicit,
    wires,
    warnings,
  }
}
