/**
 * `useComposition` —— 组合页运行时 SDK（P0-3）。
 *
 * 生成器（`emitComposition`）与手写页共用这一条运行时实现：给定若干节点句柄与
 * `wires`（或让运行时按 `ARTIFACT_RUNTIME` 派生），它返回模板要绑的处理函数：
 *
 * ```ts
 * const page = useComposition({
 *   nodes: {
 *     filter: { artifact: 'form', ref: filterRef },
 *     users:  { artifact: 'table', ref: usersRef, role: 'master', rowActions: ['edit', 'remove'] },
 *     edit:   { artifact: 'dialog-component', ref: editRef, title: '编辑' },
 *   },
 *   wires: [
 *     { from: 'filter:query', to: 'users:reload' },
 *     { from: 'users:row-action', when: { key: 'edit' }, to: 'edit:open' },
 *     { from: 'users:row-action', when: { key: 'remove' }, to: 'page:emit:remove' },
 *   ],
 *   emit, // defineEmits 返回的 emit；有 page emit 接线时必须提供
 * })
 * ```
 *
 * - **通道词表与校验单源**：`from`/`to` 的通道名来自 `ARTIFACT_RUNTIME`，校验/派生复用
 *   `deriveCompositionWiring`（与生成器 `planComposition` 同一份实现）—— 非法通道在
 *   setup 期抛出的错误与 `planComposition` 逐字一致。
 * - **不传 wires 时按生成器规则派生**：`behavior` 缺省 `data-wiring`；表单 query/reset →
 *   默认表格 reload；弹窗 onSuccess → 默认表格 refresh；表格行按钮 key 命中弹窗 id →
 *   open，否则升级为页面事件 `row-action`。默认表格 = `role: 'master'` 或唯一表。
 * - **两个面**：返回值里的 `expose` 就是页面应 `defineExpose` 的名字（与生成器 faces 同源）；
 *   页面事件通过传入的 `emit` 派发（不传且会产生页面事件时 setup 期报错）。
 * - **无 Vue 依赖**：refs 由调用方传入（模板 ref 或普通句柄）。运行时默认按 `__v_isRef`
 *   解包（Vue 3 / Vue 2.7 原生 ref）；Vue 2.6 + `@vue/composition-api` 的 RefImpl 是
 *   `Object.seal` 的 `value` 容器、没有 `__v_isRef`，此时由宿主传 `isRef` 选项（见
 *   `UseCompositionOptions.isRef`），或直接传 plain handle（`{ refresh() {} }`）。core /
 *   vue3 / vue2 / antdv 可共用。
 */

import { ARTIFACT_RUNTIME, type RuntimeArtifactKind } from './artifact-runtime.js'
import { evalExpr } from './expr.js'
import {
  COMPOSITION_BEHAVIORS,
  camelOf,
  deriveCompositionWiring,
  pascalOf,
  validateCompositionDescriptors,
  type CompositionBehavior,
  type CompositionFaces,
  type CompositionNodeDescriptor,
  type CompositionWire,
} from './composition-wiring.js'

/**
 * 模板 ref 的最小形状。
 *
 * Vue 3 / Vue 2.7 的原生 ref 带 `__v_isRef`；`@vue/composition-api`（Vue 2.6）的 RefImpl
 * 是 sealed 对象（只有 `value`，没有 `__v_isRef`）—— 由 `UseCompositionOptions.isRef` 识别。
 */
export type CompositionRefLike = { value: unknown; __v_isRef?: boolean }

export interface CompositionTableNode {
  artifact: 'table'
  ref: unknown
  role?: string
  /** 行按钮 key（`key ?? name`）；声明后启用「未声明 key」校验与行接线派生。 */
  rowActions?: readonly string[]
}
export interface CompositionFormNode {
  artifact: 'form'
  ref: unknown
  role?: string
}
export interface CompositionDialogComponentNode {
  artifact: 'dialog-component'
  ref: unknown
  role?: string
  /** 缺省弹窗标题（生成页写 intent.defaultTitle ?? dialogTitleFor(id)）；缺省回落节点 id。 */
  title?: string
}
export interface CompositionComponentNode {
  artifact: 'component'
  ref: unknown
  role?: string
  /** 组件通道声明（exposes 为接线目标；emits 为事件源，未接线的自动升级为页面事件）。 */
  manifest?: { exposes?: readonly string[]; emits?: readonly string[] }
}
export interface CompositionDialogComposableNode {
  artifact: 'dialog-composable'
  /** 由 `useXxxDialog()` 解构得到的 open(title?, row?, onSuccess?)。 */
  open: (title?: string, row?: unknown, onSuccess?: (data?: unknown) => void) => unknown
  role?: string
  title?: string
}
export type CompositionRuntimeNode =
  | CompositionTableNode
  | CompositionFormNode
  | CompositionDialogComponentNode
  | CompositionDialogComposableNode
  | CompositionComponentNode

export interface CompositionOpenOptions {
  title?: string
  row?: unknown
  onSuccess?: (data?: unknown) => void
}

export interface CompositionRowActionPayload {
  key: string
  row?: Record<string, unknown>
  [key: string]: unknown
}

/** 显式接线：完整 `CompositionWire` 对象，或手写简写（字符串 / `when.key`）。 */
export type CompositionRuntimeWireInput =
  | CompositionWire
  | {
      from: string | { node: string; channel: string }
      to:
        | string
        | { node: string; channel: string; model?: Readonly<Record<string, string>> }
        | { page: 'emit'; event: string }
      when?: { rowAction?: string; key?: string }
      guard?: unknown
    }

/** 调试派发记录（③ 请求/派发视图）：每次接线实际派发、被 guard 拦下、或页面级 open/expose 调用。 */
export interface CompositionDebugDispatch {
  kind: 'row-action' | 'component-emit' | 'form' | 'dialog-success' | 'open' | 'expose'
  from: string
  to: string
  /** guard 求值为假 → 记 blocked（此时目标**没有**被调用/事件没有派发）。 */
  blocked?: 'guard'
}

export interface CompositionDebugRoute {
  from: string
  to: string
  when?: string
  guard?: unknown
}

/** `useComposition({ debug: true })` 返回的调试快照（P2-3 三视图）：解析结果 / 接线 / 请求派发。 */
export interface CompositionDebugSnapshot {
  /** ① 组合解析结果：behavior / 节点 / 默认表 / faces。 */
  resolution: {
    behavior: CompositionBehavior
    nodes: Array<{ id: string; artifact: string; role?: string }>
    defaultTableId?: string
    faces: CompositionFaces
  }
  /** ② 接线：最终 wires + 按来源分组的路由表 + 页面事件清单。 */
  wiring: {
    wires: readonly CompositionWire[]
    rowRoutes: CompositionDebugRoute[]
    componentRoutes: CompositionDebugRoute[]
    formRoutes: CompositionDebugRoute[]
    dialogSuccessRoutes: CompositionDebugRoute[]
    pageEvents: string[]
  }
  /** ③ 请求/派发：运行时日志（只保留最近 200 条；debug 关时零开销）。 */
  dispatches: CompositionDebugDispatch[]
  /** 清空派发记录（不动解析/接线）。 */
  clear: () => void
}

export interface UseCompositionOptions {
  /**
   * 节点表：`{ [id]: { artifact, ref | open, role?, rowActions?, title? } }`。
   *
   * 也接受「纯句柄 + `artifacts` 映射」的简写：`nodes: { filter: formRef }` +
   * `artifacts: { filter: 'form' }`（composable 弹窗的纯值可以是 open 函数）。
   */
  nodes: Readonly<Record<string, CompositionRuntimeNode | unknown>>
  artifacts?: Readonly<Record<string, RuntimeArtifactKind | 'component'>>
  wires?: readonly CompositionRuntimeWireInput[]
  behavior?: CompositionBehavior
  /** 页面事件派发器（`defineEmits` 返回的 emit）。接线产生 page emit 时必须提供。 */
  emit?: (event: string, ...args: unknown[]) => void
  /**
   * 可选：宿主提供的 ref 判定（Vue 2.6 + `@vue/composition-api` 的 `isRef`）。
   *
   * 默认只认 `__v_isRef === true`（Vue 3 / Vue 2.7 原生 ref）；Vue 2.6 的 composition-api
   * ref 是 `Object.seal` 的 RefImpl（没有 `__v_isRef`），只传 `ref` 时不会被解包。2.6 手写页
   * 两种写法任选其一：
   *
   * ```ts
   * import { isRef } from '@vue/composition-api'
   * const page = useComposition({ isRef, nodes: { orders: { artifact: 'table', ref: ordersRef } } })
   * // 或者不包 ref，直接传 plain handle：{ artifact: 'table', ref: { refresh, reload } }
   * ```
   *
   * 规则：`__v_isRef === true` **始终**被识别（可与原生 ref 混用）；自定义 `isRef` 返回 true
   * 的对象也按其 `value` 解包。plain handle（普通对象 / 实例）原样作为句柄使用，不受影响。
   * 不要用结构猜测（`'value' in v`）替代它 —— plain handle 也可能有 `value` 字段。
   */
  isRef?: (v: unknown) => boolean
  /**
   * P2-3 调试开关（默认 false）：开启后在返回值上多一个 `debug` 快照（解析结果/接线/请求派发三视图）。
   * 关闭时行为与返回形状**完全不变**（零回归）。
   */
  debug?: boolean
}

export interface CompositionRuntimeResult {
  /** 每个有行按钮接线的表节点 → 处理器（模板 `@row-action` 绑它）。 */
  rowActionHandlers: Record<string, (payload: CompositionRowActionPayload) => void>
  /**
   * P1-4b-2：每个不透明组件节点 → { [emit 通道]: 处理器 }（模板 `@point-click="page.componentHandlers['chart']['point-click']"`）。
   * 未显式接线的 emit 自动升级为页面事件 `<node>:<emit>`，payload 形如 `{ id, data }`。
   */
  componentHandlers: Record<string, Record<string, (payload?: unknown) => void>>
  /** 单表页面的快捷别名（== `rowActionHandlers[tableId]`）。 */
  onRowAction?: (payload: CompositionRowActionPayload) => void
  onQuery?: (model: Record<string, unknown>) => void
  onSubmit?: (model: Record<string, unknown>) => void
  onReset?: () => void
  /** 页面 `open(id, options)` 派发器（有弹窗节点时提供）。 */
  open?: (id: string, options?: CompositionOpenOptions) => boolean
  /** 默认表格的 refresh / reload（faces.expose 包含时才有）。 */
  refresh?: (model?: Record<string, unknown>) => unknown
  reload?: (model?: Record<string, unknown>) => unknown
  /** 与生成器 faces.expose 同源：页面 `defineExpose` 直接用它（或逐个绑定）。 */
  expose: Record<string, (...args: any[]) => unknown>
  /** 最终接线与对外面（与 `planComposition` 同形，供调试 / 测试断言）。 */
  faces: CompositionFaces
  wires: readonly CompositionWire[]
  defaultTableId?: string
  /** P2-3：仅 `debug: true` 时存在（三视图快照）。 */
  debug?: CompositionDebugSnapshot
  [name: string]: unknown
}

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

function isRefLike(v: unknown, customIsRef?: (v: unknown) => boolean): v is CompositionRefLike {
  if (!v || typeof v !== 'object') return false
  // 原生 marker 始终认（Vue 3 / Vue 2.7），即使宿主另传了 isRef —— 允许原生 ref 与
  // composition-api ref 混用。
  if ((v as { __v_isRef?: unknown }).__v_isRef === true) return true
  if (!customIsRef) return false
  try {
    return customIsRef(v) === true
  } catch {
    // 宿主判定函数抛错时按「不是 ref」处理：退回 plain handle 路径，不让 setup 崩溃。
    return false
  }
}

function unwrapRef<T = unknown>(v: unknown, customIsRef?: (v: unknown) => boolean): T {
  return (isRefLike(v, customIsRef) ? (v as CompositionRefLike).value : v) as T
}

function parseFrom(raw: unknown): { node: string; channel: string } {
  if (typeof raw === 'string') {
    const parts = raw.split(':')
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new Error(
        `useComposition: from=${JSON.stringify(raw)} 无法解析 —— 期望 "节点:通道"（如 "filter:query"）或 { node, channel }。`,
      )
    }
    return { node: parts[0], channel: parts[1] }
  }
  if (isObj(raw)) return raw as unknown as { node: string; channel: string }
  throw new Error('useComposition: 每条接线的 from 必须是字符串或 { node, channel }。')
}

function parseTo(raw: unknown): CompositionWire['to'] {
  if (typeof raw === 'string') {
    if (raw.startsWith('page:emit:')) {
      const event = raw.slice('page:emit:'.length)
      if (!event) throw new Error('useComposition: to="page:emit:<event>" 的 event 不能为空。')
      return { page: 'emit', event }
    }
    const parts = raw.split(':')
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new Error(
        `useComposition: to=${JSON.stringify(raw)} 无法解析 —— 期望 "节点:通道"（如 "users:reload"）或 "page:emit:事件"。`,
      )
    }
    return { node: parts[0], channel: parts[1] }
  }
  if (isObj(raw)) return raw as unknown as CompositionWire['to']
  throw new Error(
    'useComposition: 每条接线的 to 必须是字符串（"节点:通道" / "page:emit:事件"）或 { node, channel, model? } / { page: "emit", event }。',
  )
}

function normalizeWhen(raw: unknown, label = ''): { rowAction: string } | undefined {
  if (raw === undefined) return undefined
  if (!isObj(raw)) throw new Error('组合接线的 when 必须是对象（{ rowAction }）。')
  const unknownKeys = Object.keys(raw).filter((k) => k !== 'rowAction' && k !== 'key')
  if (unknownKeys.length) {
    throw new Error(
      `组合接线 ${label} 的 when 含未知键 "${unknownKeys[0]}" —— 只接受 rowAction / key（key 是 rowAction 的手写简写）。`,
    )
  }
  const rowAction = raw.rowAction ?? raw.key
  if (typeof rowAction !== 'string' || !rowAction) throw new Error('组合接线 when.rowAction 必须是非空字符串。')
  return { rowAction }
}

function normalizeWire(raw: unknown, index: number): CompositionWire {
  if (!isObj(raw)) throw new Error(`useComposition: wires[${index}] 必须是对象（{ from, to, when? }）。`)
  // 接线 label：与 planComposition 的 `from.node.from.channel#rowAction` 同形（错误文案要对齐）
  const rawFrom: unknown = raw.from
  const fn = typeof rawFrom === 'string' ? rawFrom.split(':')[0] : isObj(rawFrom) ? rawFrom.node : undefined
  const fc = typeof rawFrom === 'string' ? rawFrom.split(':')[1] : isObj(rawFrom) ? rawFrom.channel : undefined
  const rawWhen: unknown = raw.when
  const wKey = isObj(rawWhen) ? rawWhen.rowAction ?? rawWhen.key : undefined
  const label = `${String(fn)}.${String(fc)}${wKey ? `#${String(wKey)}` : ''}`
  const unknownKeys = Object.keys(raw).filter((k) => k !== 'from' && k !== 'to' && k !== 'when' && k !== 'guard')
  if (unknownKeys.length) {
    throw new Error(
      `组合接线 ${label} 含未知键 "${unknownKeys[0]}" —— 只接受 from / to / when / guard（未知键不静默忽略）。`,
    )
  }
  const wire: CompositionWire = {
    from: parseFrom(raw.from),
    to: parseTo(raw.to),
  }
  const when = normalizeWhen(raw.when, label)
  if (when) wire.when = when
  if (raw.guard !== undefined) {
    // 校验延迟到 deriveCompositionWiring（与 planComposition 共用同一份判据与文案）
    wire.guard = raw.guard
  }
  return wire
}

/** P1-4b：执行一条 wire 前求值 guard（JSONLogic 子集，缺省 = 通过）。上下文 { action, node, row, payload }。 */
function guardPasses(wire: CompositionWire, context: Record<string, unknown>): boolean {
  if (wire.guard === undefined) return true
  try {
    return !!evalExpr(wire.guard, context)
  } catch {
    return false
  }
}

function normalizeNode(
  id: string,
  raw: unknown,
  artifacts: Readonly<Record<string, RuntimeArtifactKind | 'component'>> | undefined,
): CompositionRuntimeNode {
  if (isObj(raw) && typeof raw.artifact === 'string') return raw as unknown as CompositionRuntimeNode
  const hinted = artifacts?.[id]
  if (!hinted) {
    throw new Error(
      `useComposition: 节点 "${id}" 缺少 artifact —— 请写成 { artifact: 'table' | 'form' | 'dialog-component' | 'dialog-composable' | 'component', ref | open }，或传 artifacts: { ${id}: '...' }。`,
    )
  }
  if (hinted === 'component') {
    if (isObj(raw) && raw.artifact === 'component') return raw as unknown as CompositionComponentNode
    return { artifact: 'component', ref: raw } as CompositionComponentNode
  }
  if (hinted === 'dialog-composable') {
    if (typeof raw === 'function') return { artifact: hinted, open: raw as CompositionDialogComposableNode['open'] }
    if (isObj(raw) && typeof raw.open === 'function') {
      return { artifact: hinted, open: raw.open as CompositionDialogComposableNode['open'] }
    }
    return { artifact: hinted, open: raw as CompositionDialogComposableNode['open'] }
  }
  return { artifact: hinted, ref: raw } as CompositionRuntimeNode
}

function validateNodeHandles(nodes: Readonly<Record<string, CompositionRuntimeNode>>): void {
  for (const [id, node] of Object.entries(nodes)) {
    const artifact = (node as { artifact?: unknown })?.artifact
    if (artifact === 'dialog-composable') {
      if (typeof (node as CompositionDialogComposableNode).open !== 'function') {
        throw new Error(
          `useComposition: 节点 "${id}"（dialog-composable）需要 open 函数 —— 请传 open: openXxxDialog（useXxxDialog() 的返回值）。`,
        )
      }
    } else if (!isObj(node) || !('ref' in node)) {
      throw new Error(
        `useComposition: 节点 "${id}"（${String(artifact)}）缺少 ref —— 请传入模板 ref（如 const users = ref(null)）。`,
      )
    }
    if (artifact === 'table' && (node as CompositionTableNode).rowActions !== undefined) {
      const ra = (node as CompositionTableNode).rowActions
      if (!Array.isArray(ra) || ra.some((x) => typeof x !== 'string' || !x)) {
        throw new Error(`useComposition: 节点 "${id}" 的 rowActions 必须是非空字符串数组。`)
      }
    }
  }
}

/**
 * 创建组合页运行时。
 *
 * 错误策略：**能静态判定的问题一律 setup 期抛错**（未知节点 / 非法通道 / 非 invokable
 * 目标 / 缺失 emit / 缺失节点句柄）；只有「模板 ref 尚未挂载」保留生成页一致的
 * 可选链静默（调用时 no-op）。
 */
export function useComposition(options: UseCompositionOptions): CompositionRuntimeResult {
  if (!options || typeof options !== 'object' || !options.nodes || typeof options.nodes !== 'object') {
    throw new Error('useComposition: 缺少 nodes（{ [id]: { artifact, ref | open } }）。')
  }
  const entries = Object.entries(options.nodes)
  if (entries.length === 0) throw new Error('组合计划至少需要一个节点（table / form / dialog）。')

  const nodes: Record<string, CompositionRuntimeNode> = {}
  const descriptors: CompositionNodeDescriptor[] = []
  for (const [id, raw] of entries) {
    const node = normalizeNode(id, raw, options.artifacts)
    nodes[id] = node
    const artifact = (node as { artifact?: RuntimeArtifactKind | 'component' }).artifact
    descriptors.push({
      id,
      artifact: artifact as CompositionNodeDescriptor['artifact'],
      role: typeof (node as { role?: unknown }).role === 'string' ? (node as { role: string }).role : undefined,
      rowActions:
        artifact === 'table' && (node as CompositionTableNode).rowActions !== undefined
          ? (node as CompositionTableNode).rowActions
          : undefined,
      manifest:
        artifact === 'component' ? (node as CompositionComponentNode).manifest : undefined,
    })
  }
  // 节点基本约束（id / role 唯一 / artifact / crud 不可组合）——与 planComposition 同一套文案
  validateCompositionDescriptors(descriptors)
  validateNodeHandles(nodes)

  const rawWires = options.wires ?? []
  if (!Array.isArray(rawWires)) throw new Error('组合 wires 必须是数组。')
  const explicitWires = rawWires.map((w, i) => normalizeWire(w, i))
  // 校验 + 派生 + faces：与生成器共用 deriveCompositionWiring（错误文案逐字一致）
  const wiring = deriveCompositionWiring({
    behavior: options.behavior,
    nodes: descriptors,
    wires: explicitWires,
    validateNodes: false,
  })
  const { wires, faces, defaultTableId } = wiring
  const behavior = options.behavior ?? 'data-wiring'
  if (!(COMPOSITION_BEHAVIORS as readonly string[]).includes(behavior)) {
    // 理论上 deriveCompositionWiring 已拦截；保留防御（别让非法档位静默按 data-wiring 跑）
    throw new Error(`组合 behavior=${JSON.stringify(behavior)} 非法。`)
  }

  const emitFn = options.emit
  if (faces.emit.length > 0 && typeof emitFn !== 'function') {
    throw new Error(
      `useComposition: 接线会产生页面事件 [${faces.emit.join(', ')}]，但没有提供 emit() —— ` +
        `请传入 defineEmits 返回的 emit（如 const emit = defineEmits([...])），或把这些接线改成组件目标。`,
    )
  }
  const pageEmit = (event: string, arg?: unknown): void => {
    const emit = emitFn as (event: string, ...args: unknown[]) => void
    if (arg === undefined) emit(event)
    else emit(event, arg)
  }

  const nodeById = new Map(descriptors.map((d) => [d.id, d]))
  const debugOn = options.debug === true
  const debugDispatches: CompositionDebugDispatch[] = []
  const debugDispatch = (entry: CompositionDebugDispatch): void => {
    if (!debugOn) return
    if (debugDispatches.length >= 200) debugDispatches.shift()
    debugDispatches.push(entry)
  }
  const toLabel = (to: CompositionWire['to']): string =>
    'page' in to ? `page:emit:${to.event}` : `${to.node}:${to.channel}`
  const tables = descriptors.filter((d) => d.artifact === 'table')
  const forms = descriptors.filter((d) => d.artifact === 'form')
  const dialogs = descriptors.filter(
    (d) => d.artifact === 'dialog-component' || d.artifact === 'dialog-composable',
  )
  const form = forms[0]
  const multiTable = tables.length > 1
  // Vue 2.6 宿主可传 `@vue/composition-api` 的 `isRef`；默认不传，只认 `__v_isRef`。
  const customIsRef = typeof options.isRef === 'function' ? options.isRef : undefined

  const handleOf = (id: string): unknown => {
    const node = nodes[id]
    if (!node || node.artifact === 'dialog-composable') return undefined
    return unwrapRef((node as { ref?: unknown }).ref, customIsRef)
  }

  /** 调用节点暴露的方法；未挂载 / 方法不存在时按生成页口径静默（可选链）。 */
  const callNode = (id: string, channel: string, arg?: unknown): unknown => {
    const handle = handleOf(id) as Record<string, unknown> | null | undefined
    if (!handle) return undefined
    const fn = handle[channel]
    if (typeof fn !== 'function') return undefined
    return arg === undefined ? fn.call(handle) : fn.call(handle, arg)
  }

  const wireFrom = (nodeId: string, channel: string): CompositionWire | undefined =>
    wires.find((w) => w.from.node === nodeId && w.from.channel === channel && !w.when)

  /** 弹窗成功的默认动作 + 宿主回调（回调在默认动作之后，与生成页一致）。 */
  const successFor = (
    dialogId: string,
    hostCallback: boolean,
    onSuccess?: (data?: unknown) => void,
  ): ((data?: unknown) => void) | undefined => {
    const wire = wireFrom(dialogId, 'onSuccess')
    if (!wire) return undefined
    return (data?: unknown) => {
      const passes = guardPasses(wire, {
        action: 'onSuccess',
        node: dialogId,
        row: data,
        payload: data,
      })
      if (!passes) {
        debugDispatch({ kind: 'dialog-success', from: `${dialogId}:onSuccess`, to: toLabel(wire.to), blocked: 'guard' })
      } else {
        debugDispatch({ kind: 'dialog-success', from: `${dialogId}:onSuccess`, to: toLabel(wire.to) })
        if ('page' in wire.to) pageEmit(wire.to.event, { id: dialogId, data })
        else callNode(wire.to.node, wire.to.channel)
      }
      if (hostCallback) onSuccess?.(data)
    }
  }

  const openDialog = (
    id: string,
    opts: { title?: string; row?: unknown; hostCallback?: boolean; onSuccess?: (data?: unknown) => void },
  ): boolean => {
    const node = nodes[id] as (CompositionDialogComponentNode | CompositionDialogComposableNode) & { title?: string }
    const fallback = typeof node.title === 'string' && node.title ? node.title : id
    const title = opts.title || fallback
    const success = successFor(id, !!opts.hostCallback, opts.onSuccess)
    if (node.artifact === 'dialog-composable') {
      if (success) node.open(title, opts.row, success)
      else node.open(title, opts.row)
    } else {
      const handle = unwrapRef<Record<string, unknown> | null | undefined>(node.ref, customIsRef)
      const openFn = handle?.open
      if (typeof openFn === 'function') {
        if (success) openFn.call(handle, title, opts.row, success)
        else openFn.call(handle, title, opts.row)
      }
    }
    return true
  }

  /* ── 行按钮分派 ───────────────────────────────────────────── */
  const rowActionHandlers: Record<string, (payload: CompositionRowActionPayload) => void> = {}
  for (const table of tables) {
    const rows = wires.filter((w) => w.from.node === table.id && w.from.channel === 'row-action')
    if (rows.length === 0) continue
    rowActionHandlers[table.id] = (payload: CompositionRowActionPayload) => {
      const forwarded = (): unknown => (multiTable ? { table: table.id, ...payload } : payload)
      for (const wire of rows) {
        if (!wire.when?.rowAction) continue
        if (payload?.key !== wire.when.rowAction) continue
        const rowFrom = `${table.id}:row-action#${String(payload?.key ?? '')}`
        if (
          !guardPasses(wire, {
            action: 'row-action',
            node: table.id,
            row: payload?.row,
            payload,
          })
        ) {
          debugDispatch({ kind: 'row-action', from: rowFrom, to: toLabel(wire.to), blocked: 'guard' })
          continue
        }
        debugDispatch({ kind: 'row-action', from: rowFrom, to: toLabel(wire.to) })
        if ('page' in wire.to) {
          pageEmit(wire.to.event, forwarded())
        } else {
          const target = nodeById.get(wire.to.node)!
          if (target.artifact === 'dialog-component' || target.artifact === 'dialog-composable') {
            if (wire.to.channel === 'open') openDialog(target.id, { row: payload.row, hostCallback: false })
            else callNode(target.id, wire.to.channel)
          } else {
            let arg: unknown = payload.row
            if (wire.to.model) {
              const row = (payload.row ?? {}) as Record<string, unknown>
              const mapped: Record<string, unknown> = {}
              for (const [param, path] of Object.entries(wire.to.model)) {
                mapped[param] = row[path.slice('$row.'.length)]
              }
              arg = mapped
            }
            callNode(target.id, wire.to.channel, arg)
          }
        }
        return
      }
      // 没有显式/派生命中时：只有确实「升级为页面事件 row-action」才兜底转发
      if (rows.some((w) => 'page' in w.to && w.to.event === 'row-action')) {
        debugDispatch({ kind: 'row-action', from: `${table.id}:row-action#${String(payload?.key ?? '')}`, to: 'page:emit:row-action' })
        pageEmit('row-action', forwarded())
      }
    }
  }
  const onRowAction = tables.length === 1 ? rowActionHandlers[tables[0].id] : undefined

  /* ── 不透明组件（P1-4b-2）───────────────────────────────────── */
  const componentHandlers: Record<string, Record<string, (payload?: unknown) => void>> = {}
  for (const node of descriptors) {
    if (node.artifact !== 'component') continue
    const emitChannels = [...new Set(node.manifest?.emits ?? [])]
    if (emitChannels.length === 0) continue
    const handlers: Record<string, (payload?: unknown) => void> = {}
    for (const channel of emitChannels) {
      handlers[channel] = (payload?: unknown) => {
        for (const wire of wires) {
          if (wire.from.node !== node.id || wire.from.channel !== channel) continue
          const emitFrom = `${node.id}:${channel}`
          if (!guardPasses(wire, { action: channel, node: node.id, row: undefined, payload })) {
            debugDispatch({ kind: 'component-emit', from: emitFrom, to: toLabel(wire.to), blocked: 'guard' })
            continue
          }
          debugDispatch({ kind: 'component-emit', from: emitFrom, to: toLabel(wire.to) })
          if ('page' in wire.to) {
            pageEmit(wire.to.event, { id: node.id, data: payload })
          } else {
            const target = nodeById.get(wire.to.node)!
            if (target.artifact === 'dialog-component' || target.artifact === 'dialog-composable') {
              if (wire.to.channel === 'open') openDialog(target.id, { row: payload, hostCallback: false })
              else callNode(target.id, wire.to.channel, payload)
            } else {
              callNode(target.id, wire.to.channel, payload)
            }
          }
        }
      }
    }
    componentHandlers[node.id] = handlers
  }

  /* ── 表单通道 ─────────────────────────────────────────────── */
  let onQuery: ((model: Record<string, unknown>) => void) | undefined
  let onSubmit: ((model: Record<string, unknown>) => void) | undefined
  let onReset: (() => void) | undefined
  if (form) {
    const dispatchForm = (channel: 'query' | 'submit' | 'reset', model?: Record<string, unknown>): void => {
      const wire = wireFrom(form.id, channel)
      if (!wire) return
      const formFrom = `${form.id}:${channel}`
      if (!guardPasses(wire, { action: channel, node: form.id, row: undefined, payload: model })) {
        debugDispatch({ kind: 'form', from: formFrom, to: toLabel(wire.to), blocked: 'guard' })
        return
      }
      debugDispatch({ kind: 'form', from: formFrom, to: toLabel(wire.to) })
      if ('page' in wire.to) {
        // reset 的页面事件不带参数（与生成页 emitExpr(event, undefined) 一致）
        if (channel === 'reset') pageEmit(wire.to.event)
        else pageEmit(wire.to.event, model)
      } else {
        // 生成页对 reset 传空字符串（formCall('')），其它通道传 model
        callNode(wire.to.node, wire.to.channel, channel === 'reset' ? '' : model)
      }
    }
    onQuery = (model) => dispatchForm('query', model)
    onSubmit = (model) => dispatchForm('submit', model)
    onReset = () => dispatchForm('reset')
  }

  /* ── open / expose ────────────────────────────────────────── */
  let open: ((id: string, options?: CompositionOpenOptions) => boolean) | undefined
  if (dialogs.length > 0) {
    open = (id: string, options: CompositionOpenOptions = {}) => {
      const node = nodeById.get(id)
      if (!node || (node.artifact !== 'dialog-component' && node.artifact !== 'dialog-composable')) return false
      debugDispatch({ kind: 'open', from: 'page', to: `${id}:open` })
      return openDialog(id, {
        title: options.title,
        row: options.row ?? {},
        hostCallback: true,
        onSuccess: options.onSuccess,
      })
    }
  }

  const expose: Record<string, (...args: any[]) => unknown> = {}
  const exposeCall = (tableId: string, channel: 'refresh' | 'reload', model?: Record<string, unknown>): unknown => {
    debugDispatch({ kind: 'expose', from: 'page', to: `${tableId}:${channel}` })
    return callNode(tableId, channel, model)
  }
  if (defaultTableId && faces.expose.includes('refresh')) {
    expose.refresh = (model?: Record<string, unknown>) => exposeCall(defaultTableId, 'refresh', model)
  }
  if (defaultTableId && faces.expose.includes('reload')) {
    expose.reload = (model?: Record<string, unknown>) => exposeCall(defaultTableId, 'reload', model)
  }
  if (multiTable) {
    for (const table of tables) {
      const camel = camelOf(pascalOf(table.id))
      if (faces.expose.includes(`${camel}Refresh`)) {
        expose[`${camel}Refresh`] = (model?: Record<string, unknown>) => exposeCall(table.id, 'refresh', model)
      }
      if (faces.expose.includes(`${camel}Reload`)) {
        expose[`${camel}Reload`] = (model?: Record<string, unknown>) => exposeCall(table.id, 'reload', model)
      }
    }
  }
  if (open) expose.open = open

  const debugSnapshot: CompositionDebugSnapshot | undefined = debugOn
    ? {
        resolution: {
          behavior,
          nodes: descriptors.map((d) => ({
            id: d.id,
            artifact: d.artifact,
            ...(d.role ? { role: d.role } : {}),
          })),
          ...(defaultTableId ? { defaultTableId } : {}),
          faces,
        },
        wiring: {
          wires,
          rowRoutes: wires
            .filter((w) => w.from.channel === 'row-action')
            .map((w) => ({
              from: `${w.from.node}:${w.from.channel}`,
              to: toLabel(w.to),
              ...(w.when?.rowAction ? { when: w.when.rowAction } : {}),
              ...(w.guard !== undefined ? { guard: w.guard } : {}),
            })),
          componentRoutes: wires
            .filter((w) => nodeById.get(w.from.node)?.artifact === 'component')
            .map((w) => ({
              from: `${w.from.node}:${w.from.channel}`,
              to: toLabel(w.to),
              ...(w.guard !== undefined ? { guard: w.guard } : {}),
            })),
          formRoutes: wires
            .filter((w) => nodeById.get(w.from.node)?.artifact === 'form')
            .map((w) => ({
              from: `${w.from.node}:${w.from.channel}`,
              to: toLabel(w.to),
              ...(w.guard !== undefined ? { guard: w.guard } : {}),
            })),
          dialogSuccessRoutes: wires
            .filter((w) => {
              const artifact = nodeById.get(w.from.node)?.artifact
              return (artifact === 'dialog-component' || artifact === 'dialog-composable') && w.from.channel === 'onSuccess'
            })
            .map((w) => ({
              from: `${w.from.node}:${w.from.channel}`,
              to: toLabel(w.to),
              ...(w.guard !== undefined ? { guard: w.guard } : {}),
            })),
          pageEvents: [...faces.emit],
        },
        dispatches: debugDispatches,
        clear: () => {
          debugDispatches.length = 0
        },
      }
    : undefined
  const result: CompositionRuntimeResult = {
    rowActionHandlers,
    componentHandlers,
    onRowAction,
    onQuery,
    onSubmit,
    onReset,
    open,
    expose,
    faces,
    wires,
    defaultTableId,
    ...(debugSnapshot ? { debug: debugSnapshot } : {}),
  }
  // 便捷：把 expose 的名字直接挂到返回值上（refresh / reload / 多表 <camel>Refresh…）
  for (const [name, fn] of Object.entries(expose)) {
    ;(result as Record<string, unknown>)[name] = fn
  }
  return result
}

/** 供调试/测试：列出某节点可用的通道（与生成器校验同一份 `ARTIFACT_RUNTIME`）。 */
export function compositionChannelsOf(artifact: RuntimeArtifactKind): {
  from: readonly string[]
  to: readonly string[]
} {
  const runtime = ARTIFACT_RUNTIME[artifact]
  return {
    from: [...runtime.emits, ...(runtime.success.name ? [runtime.success.name] : [])],
    to: runtime.invokable,
  }
}
