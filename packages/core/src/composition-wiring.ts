/**
 * 组合接线核心（`es-plus.composition@3` 的纯函数部分）。
 *
 * 两处消费者共用这一份实现：
 *
 *   - 生成器：`@es-plus/shared` 的 `planComposition`（把场景计划压成节点描述后调用）；
 *   - 运行时：`useComposition`（手写页 / 生成页在 setup 期按同一套规则校验与派生）。
 *
 * 因此「非法通道」等错误文案只有一个来源 —— 手写页在 setup 期抛出的错误与
 * `planComposition` 完全一致，不会出现「生成时报错、手写时不报」的双标。
 *
 * 通道词表直接读 `ARTIFACT_RUNTIME`（见 ./artifact-runtime.ts），不另抄一份。
 */

import {
  ARTIFACT_RUNTIME,
  RUNTIME_ARTIFACT_KINDS,
  type RuntimeArtifactKind,
} from './artifact-runtime.js'
import { validateExpr } from './expr.js'

/** 页面行为档位（与生成器一致）。 */
export const COMPOSITION_BEHAVIORS = ['data-wiring', 'ui-only'] as const
export type CompositionBehavior = (typeof COMPOSITION_BEHAVIORS)[number]

/** 组合节点 id / role 的字符集（kebab-case）：同时是文件名、ref 名与轮询键。 */
export const COMPOSITION_NODE_ID_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
export const COMPOSITION_ROLE_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

/** 一条接线。`to.page` 表示升级为页面事件（向上交给宿主）。 */
export interface CompositionWire {
  from: { node: string; channel: string }
  to:
    | {
        node: string
        channel: string
        /**
         * 行 → 目标参数的显式映射（仅 `from.channel === 'row-action'` 且目标通道为
         * `reload` 时允许）。键是目标 `reload(model)` 的查询参数名，值是行字段路径，
         * 必须写成 `$row.<field>`（单层，如 `{ departmentId: '$row.departmentId' }`）。
         * 省略时保持整行透传（`reload(row)`）。
         */
        model?: Readonly<Record<string, string>>
      }
    | { page: 'emit'; event: string }
  /** 仅行动作：只有该 key 走这条线。 */
  when?: { rowAction: string }
  /**
   * P1-4b：JSONLogic 子集条件（与 `isHidden` 同一套 `EXPR_OPS`，由 `validateExpr` 校验）。
   * 求值上下文：`{ action, node, row, payload }` —— row-action 时 row = payload.row；弹窗 onSuccess 时
   * row = data；表单 query/submit 时 payload = model、row 缺省。**不满足时该条接线不执行**。
   */
  guard?: unknown
}

/** 组合页对外的两个面（与片段的 `ARTIFACT_RUNTIME` 同构）。 */
export interface CompositionFaces {
  expose: readonly string[]
  emit: readonly string[]
}

/**
 * 去计划化后的节点描述：生成器从 `CompositionNode.plan` 投影，运行时从
 * `useComposition({ nodes })` 投影。派生/校验只需要这几项。
 */
/** P1-4b-2：组合节点种类 —— 片段四类 artifact 之外，新增不透明 `component`（只声明 manifest 通道，无内省/无逻辑生成）。 */
export type CompositionNodeArtifact = RuntimeArtifactKind | 'component'

/** 不透明组件的通道声明（与 `composition-v4` 的 component manifest 同形）。 */
export interface CompositionComponentManifest {
  /** 宿主通过组件 ref 可调用的方法（接线 `to.node` 的通道词表）。 */
  exposes?: readonly string[]
  /** 组件向页面派发的事件（接线 `from.node` 的通道词表；未显式接线的自动升级为页面事件）。 */
  emits?: readonly string[]
}

export interface CompositionNodeDescriptor {
  id: string
  artifact: CompositionNodeArtifact
  role?: string
  /** 表格行按钮 key（`key ?? name`）；用于「行按钮分支必须真有触发源」校验与派生。 */
  rowActions?: readonly string[]
  /** 仅 `artifact:'component'`：组件 manifest（exposes / emits）。 */
  manifest?: CompositionComponentManifest
}

export interface CompositionWiringInput {
  behavior?: CompositionBehavior
  nodes: readonly CompositionNodeDescriptor[]
  /** 显式接线（覆盖同 from 的派生接线）。 */
  wires?: readonly CompositionWire[]
  /**
   * 是否校验节点基本约束（id / role / form 数量）。生成器侧已在 `planComposition`
   * 里完成同一套校验，故默认 `true`；生成器传 `false` 避免重复抛错顺序变化。
   */
  validateNodes?: boolean
}

export interface CompositionWiringResult {
  wires: CompositionWire[]
  faces: CompositionFaces
  defaultTableId?: string
}

export function pascalOf(id: string): string {
  return id
    .split('-')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('')
}

export function camelOf(pascal: string): string {
  return `${pascal.charAt(0).toLowerCase()}${pascal.slice(1)}`
}

function wireKey(wire: CompositionWire): string {
  return `${wire.from.node}.${wire.from.channel}${wire.when?.rowAction ? `#${wire.when.rowAction}` : ''}`
}

function sceneOf(artifact: CompositionNodeArtifact): 'table' | 'form' | 'dialog' | 'crud' | 'component' {
  if (artifact === 'table') return 'table'
  if (artifact === 'form') return 'form'
  if (artifact === 'dialog-composable' || artifact === 'dialog-component') return 'dialog'
  if (artifact === 'component') return 'component'
  return 'crud'
}

/** 节点可触发通道（from）/ 可调用通道（to）/ 暴露面；component 读 manifest，片段读 ARTIFACT_RUNTIME。 */
function channelsOf(node: CompositionNodeDescriptor): { from: string[]; to: string[]; expose: string[] } {
  if (node.artifact === 'component') {
    const m = node.manifest ?? {}
    return { from: [...(m.emits ?? [])], to: [...(m.exposes ?? [])], expose: [...(m.exposes ?? [])] }
  }
  const rt = ARTIFACT_RUNTIME[node.artifact]
  return {
    from: [...rt.emits, ...(rt.success.name ? [rt.success.name] : [])],
    to: [...rt.invokable],
    expose: [...rt.expose],
  }
}

const CHANNEL_NAME_RE = /^[A-Za-z_$][\w$-]*$/

function validateManifest(manifest: unknown, id: string): void {
  if (manifest === undefined) return
  if (typeof manifest !== 'object' || manifest === null || Array.isArray(manifest)) {
    throw new Error(`组合组件节点 "${id}" 的 manifest 必须是 { exposes?, emits? } 对象。`)
  }
  const obj = manifest as Record<string, unknown>
  for (const key of Object.keys(obj)) {
    if (key !== 'exposes' && key !== 'emits') {
      throw new Error(`组合组件节点 "${id}" 的 manifest 含未知键 "${key}" —— 只接受 exposes / emits。`)
    }
  }
  for (const field of ['exposes', 'emits'] as const) {
    const list = obj[field]
    if (list === undefined) continue
    if (!Array.isArray(list)) throw new Error(`组合组件节点 "${id}" 的 manifest.${field} 必须是字符串数组。`)
    const seen = new Set<string>()
    for (const ch of list) {
      if (typeof ch !== 'string' || !CHANNEL_NAME_RE.test(ch)) {
        throw new Error(`组合组件节点 "${id}" 的 manifest.${field} 含非法通道名 ${JSON.stringify(ch)}（需为标识符 / kebab 名，如 refresh / point-click）。`)
      }
      if (seen.has(ch)) throw new Error(`组合组件节点 "${id}" 的 manifest.${field} 含重复通道 "${ch}"。`)
      seen.add(ch)
    }
  }
}

/** 运行时节点基本校验（与 `planComposition` 的节点校验同一套规则与文案）。 */
export function validateCompositionDescriptors(
  nodes: readonly CompositionNodeDescriptor[],
  options: { allowCrud?: boolean } = {},
): void {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new Error('组合计划至少需要一个节点（table / form / dialog）。')
  }
  const seenIds = new Set<string>()
  const roleByScene = new Map<string, string>()
  for (const node of nodes) {
    const id = String(node?.id ?? '')
    if (!COMPOSITION_NODE_ID_RE.test(id)) {
      throw new Error(
        `组合节点 id "${id}" 非法：只允许 kebab-case（小写字母开头，如 add / edit / users-table）—— 它同时是文件名与弹窗动作绑定键。`,
      )
    }
    if (id === 'page') throw new Error(`组合节点 id "page" 与组合页文件 Page.vue 冲突，请换一个 id。`)
    if (seenIds.has(id)) throw new Error(`组合节点 id "${id}" 重复。`)
    seenIds.add(id)
    if (node.artifact === 'component') {
      validateManifest(node.manifest, id)
    } else if (!(RUNTIME_ARTIFACT_KINDS as readonly string[]).includes(node.artifact)) {
      throw new Error(
        `组合节点 "${id}" 的 artifact=${JSON.stringify(node.artifact)} 非法：只支持 ${RUNTIME_ARTIFACT_KINDS.join(' / ')} / component。`,
      )
    }
    const scene = sceneOf(node.artifact)
    if (scene === 'crud' && !options.allowCrud) {
      throw new Error(
        'crud 节点不能参与组合：它是整页产物（含自己的表格/表单/弹窗与运行时），不能当片段二次装配。',
      )
    }
    const rawRole = node.role
    if (rawRole !== undefined) {
      if (typeof rawRole !== 'string' || !COMPOSITION_ROLE_RE.test(rawRole)) {
        throw new Error(
          `组合节点 "${id}" 的 role=${JSON.stringify(rawRole)} 非法：只允许小写 kebab-case（如 master / detail / filter）。`,
        )
      }
      const sceneRoleKey = `${scene}:${rawRole}`
      if (roleByScene.has(sceneRoleKey)) {
        throw new Error(
          `组合里 ${scene} 场景的两个节点都声明了 role="${rawRole}"（${roleByScene.get(sceneRoleKey)} 与 ${id}）—— 同一场景内 role 必须唯一，否则默认接线没有确定性目标。`,
        )
      }
      roleByScene.set(sceneRoleKey, id)
    }
  }
}


/**
 * 派生 + 校验 + faces。**纯函数**；生成器与运行时是它的两个入口。
 *
 * 校验失败时抛出的错误文案与旧的 `planComposition` 完全一致（逐字保留），
 * 这是 P0-3 验收里「非法通道错误文案与 planComposition 一致」的根据。
 */
export function deriveCompositionWiring(input: CompositionWiringInput): CompositionWiringResult {
  const rawNodes = input.nodes ?? []
  if (input.validateNodes !== false) {
    validateCompositionDescriptors(rawNodes)
  }
  const behavior = input.behavior ?? 'data-wiring'
  if (!(COMPOSITION_BEHAVIORS as readonly string[]).includes(behavior)) {
    throw new Error(
      `组合 behavior=${JSON.stringify(behavior)} 非法：只支持 ${COMPOSITION_BEHAVIORS.join(' / ')}（data-wiring = 派生数据接线；ui-only = 数据通道全部升级为页面事件）。`,
    )
  }

  const nodes = [...rawNodes]
  const infoById = new Map(nodes.map((n) => [n.id, n]))
  const tables = nodes.filter((n) => n.artifact === 'table')
  const forms = nodes.filter((n) => n.artifact === 'form')
  const dialogs = nodes.filter((n) => n.artifact === 'dialog-composable' || n.artifact === 'dialog-component')
  const dialogById = new Map(dialogs.map((d) => [d.id, d]))

  if (forms.length > 1) {
    throw new Error(
      `组合里 form 场景出现了 ${forms.length} 个节点（${forms.map((f) => f.id).join(', ')}）：一个页面只能有一个 form 片段（多表单的 submit/save 语义无法确定性区分）。`,
    )
  }

  const defaultTable = tables.find((t) => t.role === 'master') ?? (tables.length === 1 ? tables[0] : undefined)
  const dataWiring = behavior === 'data-wiring' && !!defaultTable

  const wires: CompositionWire[] = []

  // ── 显式接线：先校验，再作为派生接线的覆盖层 ────────────────────────────
  const explicitRaw = input.wires ?? []
  if (!Array.isArray(explicitRaw)) throw new Error('组合 wires 必须是数组。')
  const explicitKeys = new Set<string>()
  const channelOf = (node: CompositionNodeDescriptor): string[] => channelsOf(node).from
  /**
   * 源表声明的行按钮 key（与派生接线同一口径：`key ?? name`）。
   * `undefined` 表示调用方未声明按钮清单（手写页的省略写法）——此时不校验
   * 「key 是否已声明」，也不派生行接线；显式数组则启用与生成器完全一致的校验。
   */
  const rowActionsOf = (nodeId: string): readonly string[] | undefined => infoById.get(nodeId)?.rowActions
  for (const wire of explicitRaw) {
    if (!wire || typeof wire !== 'object' || !wire.from || typeof wire.from !== 'object' || !wire.to || typeof wire.to !== 'object') {
      throw new Error('组合 wires 的每一条都必须有 from / to（对象）。')
    }
    const label = `${String(wire.from.node)}.${String(wire.from.channel)}${
      wire.when?.rowAction ? `#${wire.when.rowAction}` : ''
    }`
    for (const k of Object.keys(wire)) {
      if (k !== 'from' && k !== 'to' && k !== 'when' && k !== 'guard') {
        throw new Error(`组合接线 ${label} 含未知键 "${k}" —— 只接受 from / to / when / guard（未知键不静默忽略）。`)
      }
    }
    if (wire.guard !== undefined) {
      try {
        validateExpr(wire.guard, `组合接线 ${label}.guard`)
      } catch (err) {
        throw new Error(
          `组合接线 ${label} 的 guard 非法（JSONLogic 子集，与 isHidden 同一套算子）：${err instanceof Error ? err.message : String(err)}`,
        )
      }
      try {
        JSON.stringify(wire.guard)
      } catch {
        throw new Error(`组合接线 ${label} 的 guard 必须是可 JSON 序列化的表达式（不要放函数 / 循环引用）。`)
      }
    }
    for (const k of Object.keys(wire.from)) {
      if (k !== 'node' && k !== 'channel') {
        throw new Error(`组合接线 ${label} 的 from 含未知键 "${k}" —— 只接受 node / channel。`)
      }
    }
    if (wire.when !== undefined) {
      if (typeof wire.when !== 'object' || wire.when === null) {
        throw new Error('组合接线的 when 必须是对象（{ rowAction }）。')
      }
      for (const k of Object.keys(wire.when)) {
        if (k !== 'rowAction') {
          throw new Error(`组合接线 ${label} 的 when 含未知键 "${k}" —— 只接受 rowAction。`)
        }
      }
    }
    const from = infoById.get(wire.from.node)
    if (!from) throw new Error(`组合接线引用未知节点 "${wire.from.node}"。`)
    const fromChannels = channelOf(from)
    if (!fromChannels.includes(wire.from.channel)) {
      throw new Error(
        `组合接线引用了不存在的通道 ${from.artifact}.${wire.from.channel}（契约声明：${fromChannels.join('/') || '(空)'}）。`,
      )
    }
    if (wire.when !== undefined) {
      if (wire.from.channel !== 'row-action') {
        throw new Error(`组合接线 ${wire.from.node}.${wire.from.channel} 带了 when —— when 只用于 row-action 的按键分派。`)
      }
      if (typeof wire.when.rowAction !== 'string' || !wire.when.rowAction) {
        throw new Error('组合接线 when.rowAction 必须是非空字符串。')
      }
    }
    if (wire.from.channel === 'row-action' && !wire.when?.rowAction) {
      throw new Error(
        `组合接线 ${wire.from.node}.row-action 必须声明 when.rowAction（按 key 分派；通配会把所有行按钮接向同一目标）。`,
      )
    }
    const to = wire.to as unknown as Record<string, unknown>
    const hasNode = Object.prototype.hasOwnProperty.call(to, 'node')
    const hasPage = Object.prototype.hasOwnProperty.call(to, 'page')
    if (hasNode === hasPage) {
      throw new Error(
        `组合接线 ${label} 的 to 必须且只能是 { node, channel } 或 { page: 'emit', event } 之一（不能同时给 node 与 page，也不能两者都不给）。`,
      )
    }
    if (hasPage) {
      if (to.page !== 'emit') {
        throw new Error(`组合接线的 to.page 必须是字面量 'emit'（实际 ${JSON.stringify(to.page)}）。`)
      }
      for (const k of Object.keys(to)) {
        if (k !== 'page' && k !== 'event') {
          throw new Error(`组合接线 ${label} 的 to 含未知键 "${k}" —— 页面目标只接受 page / event。`)
        }
      }
      const event = to.event
      if (typeof event !== 'string' || !event) {
        throw new Error('组合接线的 to.page.event 必须是非空字符串。')
      }
    } else {
      for (const k of Object.keys(to)) {
        if (k !== 'node' && k !== 'channel' && k !== 'model') {
          throw new Error(`组合接线 ${label} 的 to 含未知键 "${k}" —— 节点目标只接受 node / channel / model。`)
        }
      }
      const target = infoById.get(String(to.node))
      if (!target) throw new Error(`组合接线引用未知节点 "${String(to.node)}"。`)
      const toChannels = channelsOf(target)
      if (!toChannels.expose.includes(String(to.channel))) {
        throw new Error(
          `组合接线引用了不存在的暴露面 ${target.artifact}.${String(to.channel)}（契约声明：${toChannels.expose.join('/') || '(空)'}）。`,
        )
      }
      // expose 里不全是方法（form.model 是数据）：只允许接线调用 invokable 子集。
      if (!toChannels.to.includes(String(to.channel))) {
        throw new Error(
          `组合接线 ${label} 的目标 ${target.artifact}.${String(to.channel)} 不是可调用通道 —— ` +
            `${target.artifact} 暴露的 ${toChannels.expose.join('/')} 里只有 [${toChannels.to.join('/') || '(无)'}] 是方法，其余是数据。`,
        )
      }
      // composable 弹窗没有模板 ref：页面只有「行按钮分派」这一条路径能调用它的 open()。
      if (target.artifact === 'dialog-composable' && !(wire.from.channel === 'row-action' && to.channel === 'open')) {
        throw new Error(
          `组合接线 ${label} 指向 composable 弹窗 —— 它没有模板 ref，只有 row-action 分派能调用 open()；` +
            `请把弹窗改成 mode: 'component'，或升级为页面事件由宿主处理。`,
        )
      }
      // open 需要标题与行数据：弹窗目标的 open 只有 row-action 源携带行（页面自身另有 open(id, options)）。
      // 组件目标的 open 只是普通 expose 方法，不在此限（payload 透传）。
      if (
        to.channel === 'open' &&
        (target.artifact === 'dialog-component' || target.artifact === 'dialog-composable') &&
        wire.from.channel !== 'row-action'
      ) {
        throw new Error(
          `组合接线 ${label} 指向 open，但 open 需要标题与行数据 —— 只有 row-action 源携带行；` +
            `请升级为页面事件，由宿主调用页面暴露的 open(id, options)。`,
        )
      }
      // 行 → 目标参数映射：只有 row-action 携带行，且只有 reload(model) 吃这份参数。
      if (Object.prototype.hasOwnProperty.call(to, 'model')) {
        if (wire.from.channel !== 'row-action') {
          throw new Error(
            `组合接线 ${label} 的 to.model 只能用于 row-action 源 —— 其它通道没有「当前行」可映射。`,
          )
        }
        if (to.channel !== 'reload') {
          throw new Error(
            `组合接线 ${label} 的 to.model 只适用于 reload 通道（实际 ${String(to.channel)}）—— ` +
              `refresh / validate / resetFields 不接受查询参数，映射会生成一个被忽略的参数。`,
          )
        }
        const model = to.model
        if (typeof model !== 'object' || model === null || Array.isArray(model)) {
          throw new Error(`组合接线 ${label} 的 to.model 必须是对象（{ 参数名: '$row.字段' }）。`)
        }
        const entries = Object.entries(model)
        if (entries.length === 0) {
          throw new Error(`组合接线 ${label} 的 to.model 不能为空对象 —— 省略 model 即整行透传。`)
        }
        for (const [param, value] of entries) {
          if (!param) throw new Error(`组合接线 ${label} 的 to.model 含空参数名。`)
          if (typeof value !== 'string' || !/^\$row\.[A-Za-z_$][\w$]*$/.test(value)) {
            throw new Error(
              `组合接线 ${label} 的 to.model.${param}=${JSON.stringify(value)} 非法：` +
                `值必须是 '$row.<字段>'（单层行字段，如 '$row.id'）；不支持常量与多级路径。`,
            )
          }
        }
      }
    }
    const key = wireKey(wire)
    if (explicitKeys.has(key)) {
      throw new Error(`组合接线 ${key} 重复声明 —— 同一触达点只能有一条显式接线。`)
    }
    explicitKeys.add(key)
    // 行按钮分支必须真的有触发源：否则生成一个永远不触发的 if（死分支）。
    if (wire.from.channel === 'row-action') {
      const declared = rowActionsOf(wire.from.node)
      if (declared !== undefined && !declared.includes(wire.when!.rowAction!)) {
        throw new Error(
          `组合接线 ${key} 指向该表未声明的行按钮 key —— ${wire.from.node} 的 rowButtons 只有 [${declared.join('/') || '(空)'}]，分支永远不会触发。`,
        )
      }
    }
  }

  // 派生接线：同一 from（含 when.rowAction）上显式接线优先，不被重复派生。
  const addDerived = (wire: CompositionWire): void => {
    if (explicitKeys.has(wireKey(wire))) return
    wires.push(wire)
  }

  // ① 行动作：key 命中 dialog 节点 id → 开窗；否则升级为页面事件。
  for (const table of tables) {
    const buttons = table.rowActions ?? []
    const seenKeys = new Set<string>()
    for (const buttonKey of buttons) {
      const key = String(buttonKey)
      if (seenKeys.has(key)) continue
      seenKeys.add(key)
      if (dialogById.has(key)) {
        addDerived({
          from: { node: table.id, channel: 'row-action' },
          to: { node: key, channel: 'open' },
          when: { rowAction: key },
        })
      } else {
        addDerived({
          from: { node: table.id, channel: 'row-action' },
          to: { page: 'emit', event: 'row-action' },
          when: { rowAction: key },
        })
      }
    }
  }

  // ②③ 查询 / 提交 / 重置。
  const form = forms[0]
  if (form) {
    if (dataWiring) {
      addDerived({ from: { node: form.id, channel: 'query' }, to: { node: defaultTable!.id, channel: 'reload' } })
    } else {
      addDerived({ from: { node: form.id, channel: 'query' }, to: { page: 'emit', event: 'query' } })
    }
    addDerived({ from: { node: form.id, channel: 'submit' }, to: { page: 'emit', event: 'save' } })
    if (dataWiring) {
      addDerived({ from: { node: form.id, channel: 'reset' }, to: { node: defaultTable!.id, channel: 'reload' } })
    } else {
      addDerived({ from: { node: form.id, channel: 'reset' }, to: { page: 'emit', event: 'reset' } })
    }
  }

  // ④ 成功回调。
  for (const dialog of dialogs) {
    if (dataWiring) {
      addDerived({ from: { node: dialog.id, channel: 'onSuccess' }, to: { node: defaultTable!.id, channel: 'refresh' } })
    } else {
      addDerived({ from: { node: dialog.id, channel: 'onSuccess' }, to: { page: 'emit', event: 'success' } })
    }
  }

  // ⑤ P1-4b-2：不透明组件的每个 emit 通道「接上或升级为页面事件」：没有显式接线的 emit
  // 自动升级为页面事件 `<node>:<emit>`（faces.emit 随最终 wires 投影，事件永远可达）。
  for (const node of nodes) {
    if (node.artifact !== 'component') continue
    for (const channel of new Set(node.manifest?.emits ?? [])) {
      addDerived({
        from: { node: node.id, channel },
        to: { page: 'emit', event: `${node.id}:${channel}` },
      })
    }
  }

  // 显式接线先落地，再由最终 wires 投影 faces.emit。
  wires.unshift(...explicitRaw)
  const pageEmits: string[] = []
  for (const wire of wires) {
    if ('page' in wire.to && !pageEmits.includes(wire.to.event)) pageEmits.push(wire.to.event)
  }

  const expose: string[] = []
  if (tables.length === 1) {
    expose.push('refresh', 'reload')
  } else if (tables.length > 1) {
    if (defaultTable) expose.push('refresh', 'reload')
    for (const table of tables) {
      const camel = camelOf(pascalOf(table.id))
      expose.push(`${camel}Refresh`, `${camel}Reload`)
    }
  }
  if (dialogs.length > 0) expose.push('open')

  // 自检：派生接线的两端也必须真的在契约表里（接上一根不存在的管子比不接更糟）。
  for (const wire of wires) {
    const from = infoById.get(wire.from.node)
    if (!from) throw new Error(`组合接线引用未知节点 "${wire.from.node}"。`)
    const fromChannels = channelOf(from)
    if (!fromChannels.includes(wire.from.channel)) {
      throw new Error(
        `组合接线引用了不存在的通道 ${from.artifact}.${wire.from.channel}（契约声明：${fromChannels.join('/') || '(空)'}）。`,
      )
    }
    if ('node' in wire.to) {
      const to = infoById.get(wire.to.node)
      if (!to) throw new Error(`组合接线引用未知节点 "${wire.to.node}"。`)
      const toExpose = channelsOf(to).expose
      if (!toExpose.includes(wire.to.channel)) {
        throw new Error(
          `组合接线引用了不存在的暴露面 ${to.artifact}.${wire.to.channel}（契约声明：${toExpose.join('/') || '(空)'}）。`,
        )
      }
    }
  }

  return { wires, faces: { expose, emit: pageEmits }, defaultTableId: defaultTable?.id }
}
