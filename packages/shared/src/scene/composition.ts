/**
 * 组合契约 —— `es-plus.composition@3`（P6b @1 → P7 @2 → P11 @3）。
 *
 * ## 为什么需要它
 *
 * P4 把四类接线写进了 `ARTIFACT_RUNTIME` 的注释：
 *
 *   1. table `row-action` → 宿主 `dialog.open(title, row)`
 *   2. form `submit`（校验通过才发）→ 宿主保存
 *   3. form `query` → 宿主 `table.reload(model)`（新搜索回第 1 页）
 *   4. dialog `onSuccess` → 宿主 `table.refresh()`
 *
 * 但「宿主」此前只有人。片段是自包含 SFC，一张同时要表格 + 查询表单 + 弹窗的页面
 * 必须自己写胶水代码；写错一处（漏了 `onSuccess` 回调、按名字而不是 key 分派行动作）
 * 产物仍然能编译、页面仍然能打开，只是行为悄悄不对。本文件把这层胶水变成
 * **确定性产物**：给定若干场景节点，输出每份片段 + 一个 `Page.vue`。
 *
 * ## 接线的来源不是猜测
 *
 * `planComposition` 只读 `ARTIFACT_RUNTIME` 声明的通道名，按固定规则派生；@3 起
 * 宿主还可以**显式声明接线**（`plan.wires`）—— 显式接线与派生接线同源校验（两端必须
 * 是该 artifact 的 emits / expose 通道），同一 `from`（含 `when.rowAction`）上显式
 * 覆盖派生，**不允许静默冲突**。
 *
 *   - 表格的每个行按钮 key：若存在 id 相同的 dialog 节点 → 接 `dialog.open` 并用
 *     `intent.defaultTitle ?? dialogTitleFor(key)` 作标题；否则升级为页面事件
 *     `row-action`（不是丢弃）；
 *   - form `query`：有默认表格 → `table.reload(model)`；否则页面事件 `query`；
 *   - form `reset`：片段点「重置」先 `resetFields()` 再发 `reset`；有默认表格 →
 *     `table.reload()`；否则页面事件 `reset`；
 *   - form `submit`：永远是页面事件 `save`（片段不负责请求，「保存到哪」只有宿主知道）；
 *   - dialog `onSuccess`：有默认表格 → `table.refresh()`；否则页面事件 `success`。
 *
 * **默认表格**的判定顺序：`role: 'master'` 的 table 节点 → 页面里唯一的 table 节点。
 * 多表页面（master-detail）里「哪张表是主表」是业务事实，不猜：没有 master 角色也没有
 * 唯一表时，数据类接线一律升级为页面事件，由宿主显式接线（或声明 role）决定。
 *
 * ## @3 新增的三件事
 *
 * 1. **显式接线**（`wires`）：宿主可以说「主表 key=view → 明细表 reload」，实现
 *    master-detail。默认把整行作为 model 传给目标（es-table 的 `reload(model?)` 签名
 *    本身就吃 model）；主从接口只接受外键时用 `to.model` 显式映射
 *    （`{ departmentId: '$row.departmentId' }` → `reload({ departmentId: row.departmentId })`），
 *    不把 id/name/status 整行倒进查询参数。
 * 2. **多弹窗**：一个页面可以有多个 dialog 节点；行按钮仍按 key === 节点 id 分派，
 *    页面 `open(id, …)` 逐个匹配。@2 的单弹窗限制是能力缺口，不是安全约束。
 * 3. **`behavior`**：`'data-wiring'`（默认）派生数据接线（query/reset → 表格取数、
 *    onSuccess → 表格刷新）；`'ui-only'` 只装配 UI 接线（row-action → open），数据类
 *    通道全部升级为页面事件（`query` / `reset` / `success`），由宿主自己发请求。
 *    显式接线在两档下都生效 —— 宿主写下的接线永远不因档位被忽略。
 *
 * **为什么不叫 `crud-requests`**（P11 复核改名）：组合层的节点意图里没有 `apiUrl` /
 * `actions`，它只生成表格取数与刷新；叫 crud-requests 会让人以为内建了
 * POST/PUT/DELETE/GET。要生成这些请求就得把片段意图升级成 StructuredCrudConfig，
 * 等于在组合层复制一份 CRUD 动作语义 —— 与「不另写第二份」的反目标冲突。内建请求
 * 的职责留在 `scene='crud'`；组合层如实叫 `data-wiring`。
 *
 * 组合页因此有两个朝向外的面：**exposes**（表格 refresh/reload、按 id 开弹窗）与
 * **emits**（保存 / 未匹配的行动作 / 无默认表格时的查询、重置与成功）。任何通道要么被
 * 接上，要么升级为页面事件，**没有静默丢弃**（`check-composition-contract` 逐通道断言）。
 *
 * ## P11 复核：显式接线只承诺页面真的调得动的东西
 *
 * @3 的显式接线把「接线目标」从派生规则里解放出来，但也带来三类「编译得过、行为悄悄
 * 错」的缺口，逐条回源码核对后修掉（不升协议版本：字段形状不变，变的是校验与发射）：
 *
 * 1. **幽灵页面事件**：`faces.emit` 原来是「派生时顺手 push」，显式接线覆盖派生后
 *    （如 `form.submit → page "saved"`）仍会把派生的 `"save"` 留在声明里 —— 页面
 *    `defineEmits` 声明了一个永远没人派发的事件。现在 `faces.emit` **只从最终
 *    wires 投影**（显式在前），声明与派发同源。
 * 2. **目标必须真的可调用**：派生接线只会碰表格 ref，显式接线却可以指向任意
 *    `expose`。核对生成产物后修三处：①表单节点现在也生成模板 ref（vue2
 *    `ref="…"`、vue3 `const … = ref(null)`），`validate` / `resetFields` 才真的
 *    调得到；②`expose` 里的 `model` 是数据不是方法，接线只认
 *    `ARTIFACT_RUNTIME.invokable`（否则生成 `filterRef.value?.model?.()`）；
 *    ③composable 弹窗没有模板 ref，页面只经行按钮分派（带标题/行）调用它的
 *    `open`，其它来源显式接线一律拒绝；`open` 同理只接受 row-action 源（页面
 *    `open(id, options)` 才是宿主入口）。
 * 3. **死分支**：`when.rowAction` 原来只校验「非空字符串」，指向该表没声明的按钮
 *    key 会生成一个永远不触发的 `if`。现在按源表 `rowButtons`（`key ?? name`）校验
 *    成员资格。`to` 的两种形状也改为严格互斥（同时给 `node` 与 `page` 拒绝），
 *    `page` 必须是字面量 `'emit'`。
 *
 * 顺带修正：行按钮接向弹窗的 `close` 通道时，旧实现无条件生成 `open(...)`（静默
 * 改写目标通道）；现在按 `wire.to.channel` 分派。
 *
 * ## 对外 API（`es-plus.composition@3`）
 *
 * - `open(id, options?)`：`options = { title?, row?, onSuccess? }`，返回是否命中。
 *   片段自己的契约是 `open(title, row?, onSuccess?)`；组合页在**第一位**插入 id，
 *   因此第二个参数必须是与位置无关的对象 —— 否则 `open('edit', row)` 会把整行
 *   当成标题（@1 的真实缺陷）。未知 id 返回 `false`，不再静默吞掉。
 * - 标题真源是节点 intent 的 `defaultTitle`（与单独发射同一字段），缺省才回落
 *   `dialogTitleFor(id)`。@1 无视 `defaultTitle`，把声明式标题静默换成了 id。
 * - 有默认表格时 `onSuccess` 仍由页面刷新表格，但宿主回调会**在其后**执行（@1 没有
 *   宿主回调通道，宿主无法在保存成功后做自己的事）。
 * - 表格的模板 ref 名由节点 id 派生（`${camel(id)}Ref`）。@1 写死 `tableRef`，
 *   与 id 为 `table` 的弹窗节点生成的 `tableRef` 撞成重复声明。
 *
 * ## 边界
 *
 * - 节点只能是 `table` / `form` / `dialog`：`crud` 已经是整页，不能再被组合。
 * - **form 场景最多一个节点**：多张表单的 `submit`（保存到哪份）没有确定性语义，
 *   是产品决策而不是组合规则。table / dialog 可以多个（@3）。
 * - vue2 的弹窗只支持 `mode: 'component'`：composable 是 JSX 模块，Options API 页面
 *   里没有 setup 可以调用它。与其生成一份跑不起来的页面，不如明确拒绝。
 * - 不改任何片段字节：节点产物由 `emitSceneArtifact` 原样产出，组合只重命名文件
 *   （`${id}.${ext}`）并新增 `Page.vue`。
 */

import { DEFAULT_TARGET, type TargetFramework } from '../target.js'
import { buildCompositionSource, compositionSourceLine } from '../page-source.js'
import { fingerprintPayload, type ArtifactEnvelope, type ArtifactFile } from './artifact.js'
import { emitSceneArtifact, type ScenePlan } from './emit.js'
import { dialogTitleFor } from './registry.js'
import {
  COMPOSITION_BEHAVIORS,
  COMPOSITION_NODE_ID_RE,
  COMPOSITION_ROLE_RE,
  camelOf,
  deriveCompositionWiring,
  pascalOf,
  type CompositionBehavior,
  type CompositionFaces,
  type CompositionNodeDescriptor,
  type CompositionWire,
} from '@es-plus/core'
import type { ArtifactKind } from './registry.js'

// P0-3：这些类型/常量与运行时 useComposition 单源（core）；此处再导出保持公开 API 不变。
export type { CompositionBehavior, CompositionFaces, CompositionWire }
export { COMPOSITION_BEHAVIORS }

/** 协议版本。任何破坏兼容的字段改动都必须换版本号（@2：open 选项对象 / reset 接线 / 派生 ref 名；@3：显式接线 / 多表 / 多弹窗 / behavior）。 */
export const COMPOSITION_CONTRACT_VERSION = 'es-plus.composition@3' as const

/** 可组合的场景。`crud` 不在其中：它已经是整页产物。 */
export type ComposableScene = 'table' | 'form' | 'dialog'

/**
 * 片段表单**真的会发**的事件，由 `buttons` 决定（`generateFormBlock` 只在按钮的
 * click 里 `emit`；`buttons:'none'` 时片段整块按钮区都不渲染，绑定在页面上的
 * `@query/@submit/@reset` 永远等不到）。
 *
 * 与 `ARTIFACT_RUNTIME` 的 `emits` 不是一回事：契约表声明的是**组件 API**（宿主可以
 * 自己接），这里回答的是「这份**具体产物**在 UI 上能否触发」—— 组合页正是按后者
 * 接线，所以两者都要，但不可互相替代。
 */
const FORM_CHANNELS_BY_BUTTONS: Record<string, readonly string[]> = {
  none: [],
  query: ['query', 'reset'],
  submit: ['submit', 'reset'],
}

/**
 * 页面行为档位。
 *
 * - `data-wiring`（缺省）：派生数据接线 —— 查询/重置让默认表格回第 1 页取数，
 *   弹窗成功刷新默认表格。与 @2 的派生结果一致。**不生成 HTTP 请求**：片段意图里
 *   没有地址与动作，这里只调表格的 `reload` / `refresh`。
 * - `ui-only`：只装配 UI 接线（行按钮 → 打开弹窗）；查询/重置/成功全部升级为页面
 *   事件，由宿主自己发请求。显式接线在两档下都生效。
 */
/** 组合计划里的一个节点。 */
export interface CompositionNode {
  /**
   * 节点 id：决定产物文件名（`${id}.${ext}`）、模板 ref 名与行动作绑定
   * （dialog 节点按 id 匹配 key）。
   */
  id: string
  /**
   * 角色标签（`master` / `detail` / `filter` / `editor` …）。同一场景内唯一。
   *
   * 目前只有一个角色参与派生：table 的 `master` —— 多表页面里数据接线（form 查询/
   * 重置、dialog onSuccess）的默认目标。更细的语义（哪一行按钮加载明细）用显式
   * `wires` 表达，因为那是业务决策，不是能从意图推导的事实。
   */
  role?: string
  /**
   * 节点的场景计划。弹窗标题真源是 `intent.defaultTitle`（缺省回落
   * `dialogTitleFor(id)`）—— 与单独发射同一个字段，不另开覆盖通道。
   */
  plan: Extract<ScenePlan, { scene: ComposableScene }>
}

export interface CompositionPlan {
  /** 页面显示名（摘要用）。组件名固定 `ComposedPage`，避免非法标识符。 */
  name?: string
  /** 页面目标端。缺省取第一个节点显式声明的 target，再缺省 `vue3`。 */
  target?: TargetFramework
  /** 页面行为档位，缺省 `data-wiring`。 */
  behavior?: CompositionBehavior
  nodes: readonly CompositionNode[]
  /**
   * 显式接线。与派生接线同源校验（两端必须是 `ARTIFACT_RUNTIME` 通道）；同一
   * `from`（含 `when.rowAction`）上显式覆盖派生。行的整行数据以参数传给目标通道
   * （`table.reload(row)`）—— master-detail 的接线方式；需要只要外键时用
   * `to.model`（见 `CompositionWire`）。
   */
  wires?: readonly CompositionWire[]
}

export interface CompositionEnvelope {
  contract: typeof COMPOSITION_CONTRACT_VERSION
  name: string
  target: TargetFramework
  behavior: CompositionBehavior
  /** 每个节点的完整产物信封（自带版本与指纹），组合不重编它们的身份。 */
  nodes: readonly ArtifactEnvelope[]
  /** id → role（只含显式声明了 role 的节点）。 */
  roles: Readonly<Record<string, string>>
  wires: readonly CompositionWire[]
  faces: CompositionFaces
  page: ArtifactFile
  warnings: readonly string[]
  fingerprint: string
}

/** 组合结果：失败分支没有文件 / 信封（同 `emitSceneArtifact` 的纪律）。 */
export interface CompositionResult {
  text: string
  isError?: true
  files?: readonly ArtifactFile[]
  page?: ArtifactFile
  wires?: readonly CompositionWire[]
  faces?: CompositionFaces
  warnings?: readonly string[]
  envelope?: CompositionEnvelope
}

/** 静态分析结果（不生成代码；守卫 / 测试与发射器共用同一把尺子）。 */
export interface CompositionAnalysis {
  target: TargetFramework
  typescript: boolean
  behavior: CompositionBehavior
  /** id → role（只含显式声明了 role 的节点）。 */
  roles: Readonly<Record<string, string>>
  wires: readonly CompositionWire[]
  faces: CompositionFaces
  nodes: readonly {
    id: string
    scene: ComposableScene
    artifact: ArtifactKind
    componentName: string
    /** 页面里调用 `open(id, …)` 的 id（即节点 id）。 */
    openId: string
  }[]
}

function kebabOf(pascal: string): string {
  return pascal.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

function extOf(language: ArtifactFile['language']): string {
  if (language === 'vue') return 'vue'
  if (language === 'typescript') return 'ts'
  if (language === 'javascript') return 'js'
  return language
}

function q(text: string): string {
  return "'" + text.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"
}

/**
 * 静态分析：派生接线与页面面。
 *
 * 纯函数、不生成代码。生成器只能消费这里的结论，不能自己再判一遍「哪些通道接哪」。
 */
export function planComposition(plan: CompositionPlan): CompositionAnalysis {
  const nodes = plan.nodes ?? []
  if (!Array.isArray(nodes) || nodes.length === 0) {
    throw new Error('组合计划至少需要一个节点（table / form / dialog）。')
  }

  const behavior = plan.behavior ?? 'data-wiring'
  if (!(COMPOSITION_BEHAVIORS as readonly string[]).includes(behavior)) {
    throw new Error(
      `组合 behavior=${JSON.stringify(behavior)} 非法：只支持 ${COMPOSITION_BEHAVIORS.join(' / ')}（data-wiring = 派生数据接线；ui-only = 数据通道全部升级为页面事件）。`,
    )
  }

  const declaredTarget = nodes
    .map((n) => (n?.plan?.intent as { target?: TargetFramework } | undefined)?.target)
    .find((t): t is TargetFramework => !!t)
  const target = plan.target ?? declaredTarget ?? DEFAULT_TARGET

  const seenIds = new Set<string>()
  const seenComponents = new Set<string>()
  const infos: CompositionAnalysis['nodes'][number][] = []
  const roles: Record<string, string> = {}
  const roleByScene = new Map<string, string>()
  let typescript = true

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

    if (!node || typeof node.plan !== 'object' || node.plan === null) {
      throw new Error(`组合节点 "${id}" 缺少 plan（{ scene, intent }）—— 节点必须是场景计划而不是裸意图。`)
    }
    if (typeof node.plan.intent !== 'object' || node.plan.intent === null) {
      throw new Error(`组合节点 "${id}" 缺少 intent 对象（该场景的意图表）。`)
    }
    const scene = node.plan.scene
    if ((scene as string) === 'crud') {
      throw new Error(
        'crud 节点不能参与组合：它是整页产物（含自己的表格/表单/弹窗与运行时），不能当片段二次装配。',
      )
    }
    if (scene !== 'table' && scene !== 'form' && scene !== 'dialog') {
      throw new Error(`组合节点 "${id}" 的场景非法：${String(scene)}`)
    }

    const intent = node.plan.intent as { target?: TargetFramework; typescript?: boolean; mode?: string }
    if (intent.target && intent.target !== target) {
      throw new Error(
        `组合节点 "${id}" 的 target=${intent.target} 与页面 target=${target} 不一致 —— 一张页面不能混装两个框架的组件。`,
      )
    }
    if (scene === 'dialog' && target === 'vue2' && (intent.mode ?? 'composable') !== 'component') {
      throw new Error(
        `组合节点 "${id}"：vue2 页面只支持 mode: 'component' 的弹窗（composable 是 JSX 模块，Options API 页面里没有 setup 可调用）。请改成 mode: 'component' 或改用 vue3 / antdv。`,
      )
    }
    if (intent.typescript === false) typescript = false

    const componentName = pascalOf(id)
    if (seenComponents.has(componentName)) {
      throw new Error(`组合节点 "${id}" 与另一个节点推导出同一个组件名 ${componentName}，请换一个 id。`)
    }
    seenComponents.add(componentName)

    const rawRole = (node as { role?: unknown }).role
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
      roles[id] = rawRole
    }

    const artifact: ArtifactKind =
      scene === 'dialog' ? (intent.mode === 'component' ? 'dialog-component' : 'dialog-composable') : scene
    infos.push({ id, scene, artifact, componentName, openId: id })
  }

  // 行按钮 key（与派生接线同一口径：key ?? name）——交给 core 做「分支必须真有触发源」校验
  const rowActionsByNode: Record<string, string[]> = {}
  for (const node of nodes) {
    const buttons =
      (node.plan.intent as { rowButtons?: { key?: string; name?: string }[] } | undefined)?.rowButtons ?? []
    rowActionsByNode[String(node.id)] = buttons.map((b) => String(b.key ?? b.name))
  }
  const descriptors: CompositionNodeDescriptor[] = infos.map((info) => ({
    id: info.id,
    artifact: info.artifact,
    role: roles[info.id],
    rowActions: info.artifact === 'table' ? rowActionsByNode[info.id] ?? [] : undefined,
  }))

  // 校验 + 派生 + faces：与运行时 useComposition 共用同一份实现（@es-plus/core）。
  // 节点级校验已在上面的循环里完成，故 validateNodes: false（避免重复抛错顺序变化）。
  const { wires, faces } = deriveCompositionWiring({
    behavior,
    nodes: descriptors,
    wires: plan.wires,
    validateNodes: false,
  })

  // P1-4b：vue3/antdv 运行时页走 useComposition（已按 guard 门控）；vue2 是内联页面，guard 接线在
  // P1-4b-2 —— 这里显式拒绝，避免「写了 guard 但 vue2 静默不生效」。
  if (target === 'vue2' && wires.some((w) => w.guard !== undefined)) {
    throw new Error(
      '组合 wire guard 目前只支持 vue3 / antdv 运行时页面（vue2 内联页面尚未接线，P1-4b-2）；请改用 vue3/antdv，或先移除 guard。',
    )
  }

  return { target, typescript, behavior, roles, wires, faces, nodes: infos }
}

interface EmittedNode {
  id: string
  scene: ComposableScene
  artifact: ArtifactKind
  componentName: string
  file: ArtifactFile
  /** 按组合规则重命名后的文件。 */
  renamed: ArtifactFile
  envelope: ArtifactEnvelope
  /** dialog composable 形态才有。 */
  composableName?: string
  /**
   * 弹窗的声明式标题（`intent.defaultTitle`）。页面 `open()` 的缺省值取它，
   * 与片段自己 `open()` 的默认参数同一个真源；未声明时才回落 `dialogTitleFor(id)`。
   */
  titleDefault?: string
  /**
   * 行按钮 key（`key ?? name`，来自节点 intent.rowButtons）。
   * 运行时组合页把它写进节点描述符：useComposition 用与 planComposition 同一套规则校验
   * row-action 分支真的指向已声明按钮（不能只信内嵌 wires 里自说自话的 key）。
   */
  rowActions?: readonly string[]
}

function emitNodes(analysis: CompositionAnalysis, plan: CompositionPlan): EmittedNode[] {
  const out: EmittedNode[] = []
  for (const info of analysis.nodes) {
    const source = plan.nodes.find((n) => n.id === info.id)!
    const intent = {
      ...(source.plan.intent as unknown as Record<string, unknown>),
      // 目标端以组合页为准：节点没显式写 target 时补上，避免生成器落到 vue3 缺省。
      target: analysis.target,
    }
    const result = emitSceneArtifact({ scene: info.scene, intent } as ScenePlan)
    if (result.isError || !result.envelope) {
      throw new Error(`节点 "${info.id}" 的片段生成失败：${result.text}`)
    }
    if (result.envelope.files.length !== 1) {
      throw new Error(
        `节点 "${info.id}" 产出 ${result.envelope.files.length} 份文件 —— 组合只接受单文件片段（table / form / dialog）。`,
      )
    }
    const file = result.envelope.files[0]
    const defaultTitle = (intent as { defaultTitle?: unknown }).defaultTitle
    out.push({
      id: info.id,
      scene: info.scene,
      artifact: info.artifact,
      componentName: info.componentName,
      file,
      renamed: { path: `${info.id}.${extOf(file.language)}`, code: file.code, language: file.language },
      envelope: result.envelope,
      composableName:
        info.artifact === 'dialog-composable'
          ? String((intent as { composableName?: string }).composableName || 'useFormDialog')
          : undefined,
      titleDefault: info.scene === 'dialog' && typeof defaultTitle === 'string' ? defaultTitle : undefined,
      rowActions:
        info.scene === 'table'
          ? ((intent as { rowButtons?: { key?: string; name?: string }[] }).rowButtons ?? []).map((b) =>
              String(b.key ?? b.name),
            )
          : undefined,
    })
  }
  return out
}

/**
 * 页面模板 ref 的变量名。
 *
 * 由**节点 id 派生**（不是写死 `tableRef` / `editRef`）：表格与弹窗共用分配规则，
 * 由 `planComposition` 的「组件名唯一」检查保证不会撞名（camel∘pascal 冲突必然是
 * pascal 冲突）。@1 写死表格 ref 为 `tableRef`，弹窗节点 id 叫 `table` 时会生成
 * 两条 `const tableRef`，产物直接编不过。
 */
function refVar(node: EmittedNode): string {
  return `${node.componentName.charAt(0).toLowerCase()}${node.componentName.slice(1)}Ref`
}

/** composable dialog 解构出来的 open 变量名。 */
function composableOpenVar(node: EmittedNode): string {
  return `open${node.componentName}`
}

/** 弹窗成功后页面要做什么：刷新某张表（@3 可区分多表）/ 派发页面事件 / 无。 */
type SuccessPlan =
  | { kind: 'invoke'; refName: string; channel: string }
  | { kind: 'emit'; id: string; event: string }
  | { kind: 'none' }

/**
 * 成功回调的代码形态。`hostCallback` 只用于页面 `open()`：在页面动作之后**再**调用
 * 宿主传入的 `options.onSuccess`（没有表格时宿主唯一能观察成功的地方）。
 */
function successClosure(plan: SuccessPlan, opts: { vue2: boolean; hostCallback?: boolean }): string | undefined {
  if (plan.kind === 'invoke') {
    const call = opts.vue2
      ? `this.$refs.${plan.refName}.${plan.channel}()`
      : `${plan.refName}.value?.${plan.channel}?.()`
    if (!opts.hostCallback) return `(data) => { ${call} }`
    return opts.vue2
      ? `(data) => { ${call}; if (options.onSuccess) options.onSuccess(data) }`
      : `(data) => { ${call}; options.onSuccess?.(data) }`
  }
  if (plan.kind === 'emit') {
    const emitCall = opts.vue2
      ? `this.$emit(${q(plan.event)}, { id: ${q(plan.id)}, data })`
      : `emit(${q(plan.event)}, { id: ${q(plan.id)}, data })`
    if (!opts.hostCallback) return `(data) => { ${emitCall} }`
    return opts.vue2
      ? `(data) => { ${emitCall}; if (options.onSuccess) options.onSuccess(data) }`
      : `(data) => { ${emitCall}; options.onSuccess?.(data) }`
  }
  return undefined
}

/**
 * 打开一句弹窗调用。三处调用点（行动作 / open 派发 / 页面暴露）共用，
 * 避免三份模板各写一遍标题回落与成功回调的接法。
 *
 * 标题：`intent.defaultTitle` 优先（与片段自身 `open()` 的默认参数同源），
 * 缺省回落 `dialogTitleFor(id)`；调用方（页面 `open()`）传了 `titleExpr` 时
 * 以调用方为准，再回落同一个默认值。
 */
function openCall(
  node: EmittedNode,
  opts: {
    vue2: boolean
    rowExpr: string
    titleExpr?: string
    success: SuccessPlan
    hostCallback?: boolean
  },
): string {
  let callee: string
  if (opts.vue2) {
    // vue2 只允许 component 形态的弹窗（planComposition 已拒绝 composable），
    // 组件方法经 setup 的 return 暴露在实例上。
    callee = node.composableName
      ? `this.${composableOpenVar(node)}`
      : `this.$refs.${refVar(node)}.open`
  } else if (node.composableName) {
    callee = composableOpenVar(node)
  } else {
    callee = `${refVar(node)}.value?.open`
  }
  const fallback = q(node.titleDefault ?? dialogTitleFor(node.id))
  const titleArg = opts.titleExpr ? `${opts.titleExpr} || ${fallback}` : fallback
  const success = successClosure(opts.success, { vue2: opts.vue2, hostCallback: opts.hostCallback })
  return `${callee}(${titleArg}, ${opts.rowExpr}${success ? `, ${success}` : ''})`
}

/**
 * 运行时组合页（vue3 / antdv，P0-3b）。
 *
 * 与旧内联页的差别：页面不再内联 `ref.value?.reload` / `onSuccess` 闭包 / `to.model` 映射，
 * 而是把**分析后的 nodes 描述符 + wires** 原样交给 `useComposition`（与手写页同一条实现）：
 *
 *   - 生成的 `Page.vue` 只负责：import 节点组件、声明 refs、`defineEmits` / `defineExpose`、
 *     把 `@row-action` / `@query` / `@submit` / `@reset` 绑到运行时返回的处理器；
 *   - 接线（含派生与显式覆盖）仍由 `planComposition` 算出并**内嵌进页面**，运行时用同一份
 *     `ARTIFACT_RUNTIME` 再校验一遍（非法通道在页面 setup 期就会炸，而不是静默失效）；
 *   - 弹窗标题 `intent.defaultTitle ?? dialogTitleFor(id)` 写进节点 `title`，与节点片段
 *     自己的默认标题同源。
 *
 * vue2 目标不走这里：生成页是 Options API（`$refs`），没有 composable；手写 Vue 2.7 仍可
 * 在 `setup()` 里使用 `useComposition`。
 */
function runtimePageCode(
  analysis: CompositionAnalysis,
  nodes: EmittedNode[],
  wires: readonly CompositionWire[],
  sourceLine = '',
): string {
  const ts = analysis.typescript
  const dialogs = nodes.filter((n) => n.scene === 'dialog')
  const componentNodes = nodes.filter((n) => !n.composableName)
  const rowsOf = (nodeId: string): CompositionWire[] =>
    wires.filter((w) => w.from.node === nodeId && w.from.channel === 'row-action')
  const runtimePackage = analysis.target === 'antdv' ? '@es-plus/adapter-antdv' : '@es-plus/vue3'

  const lines: string[] = []
  lines.push(ts ? '<script setup lang="ts">' : '<script setup>')
  if (sourceLine) lines.push(sourceLine)
  if (componentNodes.length > 0) lines.push("import { ref } from 'vue'")
  lines.push(`import { useComposition } from '${runtimePackage}'`)
  for (const n of nodes) {
    if (n.composableName) lines.push(`import { ${n.composableName} } from './${n.renamed.path}'`)
    else lines.push(`import ${n.componentName} from './${n.renamed.path}'`)
  }
  lines.push('')
  if (analysis.faces.emit.length > 0) {
    lines.push(`const emit = defineEmits([${analysis.faces.emit.map((e) => q(e)).join(', ')}])`)
    lines.push('')
  }
  for (const n of componentNodes) lines.push(`const ${refVar(n)} = ref(null)`)
  for (const dialog of dialogs) {
    if (dialog.composableName) lines.push(`const { open: ${composableOpenVar(dialog)} } = ${dialog.composableName}()`)
  }
  if (componentNodes.length > 0 || dialogs.some((d) => d.composableName)) lines.push('')

  lines.push('const page = useComposition({')
  lines.push(`  behavior: ${q(analysis.behavior)},`)
  lines.push('  nodes: {')
  for (const n of nodes) {
    const fields: string[] = [`artifact: ${q(n.artifact)}`]
    if (n.composableName) fields.push(`open: ${composableOpenVar(n)}`)
    else fields.push(`ref: ${refVar(n)}`)
    const role = analysis.roles[n.id]
    if (role) fields.push(`role: ${q(role)}`)
    if (n.scene === 'table') fields.push(`rowActions: ${JSON.stringify(n.rowActions ?? [])}`)
    if (n.scene === 'dialog') fields.push(`title: ${q(n.titleDefault ?? dialogTitleFor(n.id))}`)
    lines.push(`    ${q(n.id)}: { ${fields.join(', ')} },`)
  }
  lines.push('  },')
  const wiresJson = JSON.stringify(wires, null, 2).split('\n')
  wiresJson.forEach((line, idx) => {
    lines.push(idx === 0 ? `  wires: ${line}` : `  ${line}`)
  })
  lines[lines.length - 1] = `${lines[lines.length - 1]},`
  if (analysis.faces.emit.length > 0) lines.push('  emit,')
  lines.push('})')
  if (analysis.faces.expose.length > 0) {
    lines.push('')
    lines.push(
      `defineExpose({ ${analysis.faces.expose.map((name) => `${name}: page.expose.${name}`).join(', ')} })`,
    )
  }
  lines.push('</script>')
  lines.push('')
  lines.push('<template>')
  lines.push('  <div class="es-composed-page">')
  for (const n of componentNodes) {
    if (n.scene === 'table') {
      const hasRow = rowsOf(n.id).length > 0
      lines.push(
        `    <${n.componentName} ref="${refVar(n)}"${
          hasRow ? ` @row-action="page.rowActionHandlers[${q(n.id)}]"` : ''
        } />`,
      )
    } else if (n.scene === 'form') {
      lines.push(
        `    <${n.componentName} ref="${refVar(n)}" @query="page.onQuery" @submit="page.onSubmit" @reset="page.onReset" />`,
      )
    } else {
      lines.push(`    <${n.componentName} ref="${refVar(n)}" />`)
    }
  }
  lines.push('  </div>')
  lines.push('</template>')
  return lines.join('\n')
}

function pageCode(
  analysis: CompositionAnalysis,
  nodes: EmittedNode[],
  wires: readonly CompositionWire[],
  /** 出处注释行（`es-plus.composition-source@1`）。为空串则不发（兼容旧调用）。 */
  sourceLine = '',
): string {
  // P0-3b：vue3 / antdv 页面走运行时组合页（useComposition）；vue2 仍是 Options API 内联页。
  if (analysis.target !== 'vue2') return runtimePageCode(analysis, nodes, wires, sourceLine)
  const vue2 = analysis.target === 'vue2'
  const ts = analysis.typescript
  const tables = nodes.filter((n) => n.scene === 'table')
  const form = nodes.find((n) => n.scene === 'form')
  const dialogs = nodes.filter((n) => n.scene === 'dialog')
  const componentNodes = nodes.filter((n) => !n.composableName)
  const nodeById = new Map(nodes.map((n) => [n.id, n]))
  const multiTable = tables.length > 1

  const wireFrom = (nodeId: string, channel: string): CompositionWire | undefined =>
    wires.find((w) => w.from.node === nodeId && w.from.channel === channel)
  const rowsOf = (nodeId: string): CompositionWire[] =>
    wires.filter((w) => w.from.node === nodeId && w.from.channel === 'row-action')

  const successOf = (dialogId: string): SuccessPlan => {
    const wire = wireFrom(dialogId, 'onSuccess')
    if (!wire) return { kind: 'none' }
    if ('page' in wire.to) return { kind: 'emit', id: dialogId, event: wire.to.event }
    return { kind: 'invoke', refName: refVar(nodeById.get(wire.to.node)!), channel: wire.to.channel }
  }

  /** 行按钮处理器名字：单表沿用 `onRowAction`，多表按节点派生避免串台。 */
  const rowHandler = (table: EmittedNode): string => (multiTable ? `onRowAction${table.componentName}` : 'onRowAction')
  /**
   * 该表是否真有行按钮接线。模板只在处理器确实被发射时才绑定 `@row-action` ——
   * 否则会生成一个指向未定义方法的监听（Vue 运行期告警、点击即 TypeError）。
   */
  const hasRowHandler = (table: EmittedNode): boolean => rowsOf(table.id).length > 0

  /** 页面事件调用表达式（vue2 / vue3 两套语法）。 */
  const emitExpr = (event: string, arg?: string): string =>
    vue2
      ? `this.$emit(${q(event)}${arg ? `, ${arg}` : ''})`
      : `emit(${q(event)}${arg ? `, ${arg}` : ''})`

  /** 行动作转发给页面时带上来源表 id（多表页面不带上就分不清谁发的）。 */
  const forwardedPayload = (table: EmittedNode): string =>
    multiTable ? `{ table: ${q(table.id)}, ...payload }` : 'payload'

  /**
   * 行动作处理器体。每条 wire 是一个 `payload.key` 分支；未匹配的 key 落到
   * 兜底转发（只有该表真的把 `row-action` 升级为页面事件时才发）。
   */
  function rowActionBody(table: EmittedNode, indent: string): string[] {
    const out: string[] = []
    for (const wire of rowsOf(table.id)) {
      if (!wire.when?.rowAction) continue
      out.push(`${indent}if (payload.key === ${q(wire.when.rowAction)}) {`)
      if ('page' in wire.to) {
        out.push(`${indent}  ${emitExpr(wire.to.event, forwardedPayload(table))}`)
      } else {
        const target = nodeById.get(wire.to.node)!
        if (target.scene === 'dialog') {
          // 目标通道不同，产物也不同：`open` 走标题/行/成功回调的完整调用；`close`
          // 只需无参调用（旧实现无条件生成 open(...)，把 close 静默改写成了开窗）。
          if (wire.to.channel === 'open') {
            out.push(
              `${indent}  ${openCall(target, { vue2, rowExpr: 'payload.row', success: successOf(target.id) })}`,
            )
          } else {
            out.push(
              vue2
                ? `${indent}  this.$refs.${refVar(target)}.${wire.to.channel}()`
                : `${indent}  ${refVar(target)}.value?.${wire.to.channel}?.()`,
            )
          }
        } else {
          // 主从默认整行透传（es-table 的 reload(model) 吃整份查询参数）；声明了
          // to.model 就只映射声明的字段，避免把 id/name/status 全倒进明细接口。
          let arg = 'payload.row'
          if (wire.to.model) {
            const rowExpr = vue2 ? '(payload.row || {})' : 'payload.row'
            const pairs = Object.entries(wire.to.model).map(([param, path]) => {
              const field = path.slice('$row.'.length)
              return `${q(param)}: ${vue2 ? `${rowExpr}.${field}` : `${rowExpr}?.${field}`}`
            })
            arg = `{ ${pairs.join(', ')} }`
          }
          out.push(
            vue2
              ? `${indent}  this.$refs.${refVar(target)}.${wire.to.channel}(${arg})`
              : `${indent}  ${refVar(target)}.value?.${wire.to.channel}?.(${arg})`,
          )
        }
      }
      out.push(`${indent}  return`)
      out.push(`${indent}}`)
    }
    if (rowsOf(table.id).some((w) => 'page' in w.to && w.to.event === 'row-action')) {
      out.push(`${indent}${emitExpr('row-action', forwardedPayload(table))}`)
    }
    return out
  }

  /** 表单通道 → 目标调用（`arg` 为空时不传参）。 */
  function formCall(wire: CompositionWire | undefined, arg: string): string | undefined {
    if (!wire) return undefined
    if ('page' in wire.to) return emitExpr(wire.to.event, arg || undefined)
    const target = nodeById.get(wire.to.node)!
    return vue2
      ? `return this.$refs.${refVar(target)}.${wire.to.channel}(${arg})`
      : `return ${refVar(target)}.value?.${wire.to.channel}?.(${arg})`
  }

  if (vue2) {
    const lines: string[] = []
    lines.push('<template>')
    lines.push('  <div class="es-composed-page">')
    for (const n of componentNodes) {
      const attrs =
        n.scene === 'table'
          ? ` ref="${refVar(n)}"${hasRowHandler(n) ? ` @row-action="${rowHandler(n)}"` : ''}`
          : n.scene === 'form'
            ? ` ref="${refVar(n)}" @query="onQuery" @submit="onSubmit" @reset="onReset"`
            : ` ref="${refVar(n)}"`
      lines.push(`    <${kebabOf(n.componentName)}${attrs} />`)
    }
    lines.push('  </div>')
    lines.push('</template>')
    lines.push('')
    lines.push(ts ? '<script lang="ts">' : '<script>')
    // 组合出处：整份 plan 回写进产物。放在 script 内第一行之前、import 之后看不见的
    // 位置都行 —— 这里紧贴 `<script>`，保证任何格式化工具都先看到它。
    if (sourceLine) lines.push(sourceLine)
    for (const n of componentNodes) {
      lines.push(`import ${n.componentName} from './${n.renamed.path}'`)
    }
    lines.push('')
    lines.push('export default {')
    lines.push("  name: 'ComposedPage',")
    lines.push(`  components: { ${componentNodes.map((n) => n.componentName).join(', ')} },`)
    lines.push('  methods: {')
    const exposeSet = new Set(analysis.faces.expose)
    const defaultTable =
      tables.find((t) => analysis.roles[t.id] === 'master') ?? (tables.length === 1 ? tables[0] : undefined)
    if (tables.length === 1 || (multiTable && defaultTable && exposeSet.has('refresh'))) {
      lines.push(`    refresh(model) { return this.$refs.${refVar(defaultTable!)}.refresh(model) },`)
      lines.push(`    reload(model) { return this.$refs.${refVar(defaultTable!)}.reload(model) },`)
    }
    if (multiTable) {
      for (const table of tables) {
        const camel = camelOf(table.componentName)
        if (exposeSet.has(`${camel}Refresh`)) {
          lines.push(`    ${camel}Refresh(model) { return this.$refs.${refVar(table)}.refresh(model) },`)
        }
        if (exposeSet.has(`${camel}Reload`)) {
          lines.push(`    ${camel}Reload(model) { return this.$refs.${refVar(table)}.reload(model) },`)
        }
      }
    }
    for (const table of tables) {
      if (rowsOf(table.id).length === 0) continue
      lines.push(`    ${rowHandler(table)}(payload) {`)
      for (const line of rowActionBody(table, '      ')) lines.push(line)
      lines.push('    },')
    }
    if (form) {
      lines.push('    onQuery(model) {')
      // 新搜索回第 1 页（与库内查询按钮同语义）。
      const queryCall = formCall(wireFrom(form.id, 'query'), 'model')
      if (queryCall) lines.push(`      ${queryCall}`)
      lines.push('    },')
      lines.push('    onSubmit(model) {')
      const submitCall = formCall(wireFrom(form.id, 'submit'), 'model')
      if (submitCall) lines.push(`      ${submitCall}`)
      lines.push('    },')
      lines.push('    onReset() {')
      // 片段已在按钮里 resetFields()；这里让表格用空条件重新取数。
      const resetCall = formCall(wireFrom(form.id, 'reset'), '')
      if (resetCall) lines.push(`      ${resetCall}`)
      lines.push('    },')
    }
    if (dialogs.length > 0) {
      lines.push('    open(id, options = {}) {')
      for (const dialog of dialogs) {
        lines.push(`      if (id === ${q(dialog.id)}) {`)
        lines.push(
          `        ${openCall(dialog, {
            vue2,
            rowExpr: 'options.row || {}',
            titleExpr: 'options.title',
            success: successOf(dialog.id),
            hostCallback: true,
          })}`,
        )
        lines.push('        return true')
        lines.push('      }')
      }
      lines.push('      return false')
      lines.push('    },')
    }
    lines.push('  },')
    lines.push('}')
    lines.push('</script>')
    return lines.join('\n')
  }

  const lines: string[] = []
  lines.push(ts ? '<script setup lang="ts">' : '<script setup>')
  if (sourceLine) lines.push(sourceLine)
  const needRef = componentNodes.length > 0
  if (needRef) lines.push("import { ref } from 'vue'")
  for (const n of nodes) {
    if (n.composableName) lines.push(`import { ${n.composableName} } from './${n.renamed.path}'`)
    else lines.push(`import ${n.componentName} from './${n.renamed.path}'`)
  }
  lines.push('')
  if (analysis.faces.emit.length > 0) {
    lines.push(`const emit = defineEmits([${analysis.faces.emit.map((e) => q(e)).join(', ')}])`)
    lines.push('')
  }
  for (const table of tables) lines.push(`const ${refVar(table)} = ref(null)`)
  // 表单也要模板 ref：显式接线可以指向 validate / resetFields（P11 复核）。此前只有
  // 表格/弹窗有 ref，`form.validate` 虽然写进契约却没有调用路径。
  if (form) lines.push(`const ${refVar(form)} = ref(null)`)
  for (const dialog of dialogs) {
    if (dialog.composableName) lines.push(`const { open: ${composableOpenVar(dialog)} } = ${dialog.composableName}()`)
    else lines.push(`const ${refVar(dialog)} = ref(null)`)
  }
  for (const table of tables) {
    if (rowsOf(table.id).length === 0) continue
    lines.push('')
    lines.push(
      ts
        ? `function ${rowHandler(table)}(payload: { key: string; row: any }) {`
        : `function ${rowHandler(table)}(payload) {`,
    )
    for (const line of rowActionBody(table, '  ')) lines.push(line)
    lines.push('}')
  }
  if (form) {
    lines.push('')
    lines.push(ts ? 'function onQuery(model: Record<string, unknown>) {' : 'function onQuery(model) {')
    // 新搜索回第 1 页（与库内查询按钮同语义：keepPage: false）。
    const queryCall = formCall(wireFrom(form.id, 'query'), 'model')
    if (queryCall) lines.push(`  ${queryCall}`)
    lines.push('}')
    lines.push('')
    lines.push(ts ? 'function onSubmit(model: Record<string, unknown>) {' : 'function onSubmit(model) {')
    const submitCall = formCall(wireFrom(form.id, 'submit'), 'model')
    if (submitCall) lines.push(`  ${submitCall}`)
    lines.push('}')
    lines.push('')
    // 片段点「重置」时已 resetFields()；表格用空条件重新取数，否则列表还是旧过滤结果。
    lines.push('function onReset() {')
    const resetCall = formCall(wireFrom(form.id, 'reset'), '')
    if (resetCall) lines.push(`  ${resetCall}`)
    lines.push('}')
  }
  const exposeSet = new Set(analysis.faces.expose)
  const defaultTable =
    tables.find((t) => analysis.roles[t.id] === 'master') ?? (tables.length === 1 ? tables[0] : undefined)
  if (defaultTable && exposeSet.has('refresh')) {
    lines.push('')
    lines.push(ts ? 'function refresh(model?: Record<string, unknown>) {' : 'function refresh(model) {')
    lines.push(`  return ${refVar(defaultTable)}.value?.refresh?.(model)`)
    lines.push('}')
    lines.push('')
    lines.push(ts ? 'function reload(model?: Record<string, unknown>) {' : 'function reload(model) {')
    lines.push(`  return ${refVar(defaultTable)}.value?.reload?.(model)`)
    lines.push('}')
  }
  if (multiTable) {
    for (const table of tables) {
      const camel = camelOf(table.componentName)
      if (exposeSet.has(`${camel}Refresh`)) {
        lines.push('')
        lines.push(ts ? `function ${camel}Refresh(model?: Record<string, unknown>) {` : `function ${camel}Refresh(model) {`)
        lines.push(`  return ${refVar(table)}.value?.refresh?.(model)`)
        lines.push('}')
      }
      if (exposeSet.has(`${camel}Reload`)) {
        lines.push('')
        lines.push(ts ? `function ${camel}Reload(model?: Record<string, unknown>) {` : `function ${camel}Reload(model) {`)
        lines.push(`  return ${refVar(table)}.value?.reload?.(model)`)
        lines.push('}')
      }
    }
  }
  if (dialogs.length > 0) {
    lines.push('')
    lines.push(
      ts
        ? 'function open(id: string, options: { title?: string; row?: any; onSuccess?: (data: any) => void } = {}): boolean {'
        : 'function open(id, options = {}) {',
    )
    for (const dialog of dialogs) {
      lines.push(`  if (id === ${q(dialog.id)}) {`)
      lines.push(
        `    ${openCall(dialog, {
          vue2,
          rowExpr: 'options.row ?? {}',
          titleExpr: 'options.title',
          success: successOf(dialog.id),
          hostCallback: true,
        })}`,
      )
      lines.push('    return true')
      lines.push('  }')
    }
    lines.push('  return false')
    lines.push('}')
  }
  if (analysis.faces.expose.length > 0) {
    lines.push('')
    lines.push(`defineExpose({ ${analysis.faces.expose.join(', ')} })`)
  }
  lines.push('</script>')
  lines.push('')
  lines.push('<template>')
  lines.push('  <div class="es-composed-page">')
  for (const n of componentNodes) {
    if (n.scene === 'table')
      lines.push(
        hasRowHandler(n)
          ? `    <${n.componentName} ref="${refVar(n)}" @row-action="${rowHandler(n)}" />`
          : `    <${n.componentName} ref="${refVar(n)}" />`,
      )
    else if (n.scene === 'form')
      lines.push(`    <${n.componentName} ref="${refVar(n)}" @query="onQuery" @submit="onSubmit" @reset="onReset" />`)
    else lines.push(`    <${n.componentName} ref="${refVar(n)}" />`)
  }
  lines.push('  </div>')
  lines.push('</template>')
  return lines.join('\n')
}

function composeText(
  plan: CompositionPlan,
  analysis: CompositionAnalysis,
  nodes: EmittedNode[],
  page: ArtifactFile,
  wires: readonly CompositionWire[],
  warnings: readonly string[],
): string {
  const name = plan.name && plan.name.trim() ? plan.name.trim() : 'ComposedPage'
  const out: string[] = []
  out.push(`Composed page "${name}" (target=${analysis.target}, ${nodes.length} node(s)):`)
  for (const n of nodes) {
    const kind = n.composableName ? 'dialog (composable)' : n.scene
    const role = analysis.roles[n.id] ? ` [role=${analysis.roles[n.id]}]` : ''
    out.push(`- ${kind} "${n.id}"${role} → ${n.renamed.path}`)
  }
  out.push('', `Behavior: ${analysis.behavior}（${analysis.behavior === 'ui-only' ? '数据通道升级为页面事件' : '派生表格取数/刷新接线（不生成 HTTP 请求）'}）`)
  out.push('', 'Wiring (derived from ARTIFACT_RUNTIME — not guessed; explicit wires included):')
  for (const w of wires) {
    const when = w.when ? ` (key=${w.when.rowAction})` : ''
    const to = 'page' in w.to ? `page emit "${w.to.event}"` : `${w.to.node}.${w.to.channel}`
    out.push(`- ${w.from.node}.${w.from.channel}${when} → ${to}`)
  }
  out.push(
    '',
    `Page: exposes ${analysis.faces.expose.join('/') || '(none)'} · emits ${
      analysis.faces.emit.map((e) => `"${e}"`).join('/') || '(none)'
    }`,
  )
  if (warnings.length > 0) {
    out.push('', '⚠️ Warnings:')
    for (const w of warnings) out.push(`  - ${w}`)
  }
  out.push('', '---', '')
  for (const n of nodes) {
    out.push(`## ${n.renamed.path}`, '', '```' + n.renamed.language, n.renamed.code, '```', '', '---', '')
  }
  out.push(`## ${page.path}`, '', '```vue', page.code, '```')
  return out.join('\n')
}

/**
 * 组合发射：节点片段原样产出 + 一张按契约接好线的 `Page.vue`。
 *
 * 失败分支只返回错误正文（与 `emitScene` 同口径）：没有文件、没有信封 ——
 * 半份页面比没有页面更危险。
 */
export function emitComposition(plan: CompositionPlan): CompositionResult {
  try {
    const analysis = planComposition(plan)
    const nodes = emitNodes(analysis, plan)
    const warnings: string[] = []
    for (const n of nodes) {
      for (const w of n.envelope.warnings) warnings.push(`[${n.id}] ${w}`)
    }
    // 多表且没有 master：数据接线**静默**升级为页面事件（不猜哪张是主表）。宿主若
    // 以为 data-wiring 仍在接表，页面看起来「连上了」却只发事件。这条告警把升级写成
    // 交付面的事实，并给出恢复派生接线的两种做法。
    const tableNodes = analysis.nodes.filter((n) => n.scene === 'table')
    if (
      analysis.behavior === 'data-wiring' &&
      tableNodes.length > 1 &&
      !tableNodes.some((n) => analysis.roles[n.id] === 'master')
    ) {
      // 名字必须是**页面真的暴露的方法**：节点 id 是小写 kebab-case（`order-list`），
      // 暴露面却是 camelCase（`orderListRefresh`）。写 `<id>Refresh` 会让宿主照着拼出
      // `order-listRefresh` —— 一个不存在的方法（与 @row-action 悬空监听同一类缺陷：
      // 告知面承诺了一个调不到的东西）。
      const refreshNames = tableNodes
        .map((n) => `${camelOf(n.componentName)}Refresh / ${camelOf(n.componentName)}Reload`)
        .join('、')
      warnings.push(
        `多表页面没有声明 role: 'master'（${tableNodes.map((n) => n.id).join(', ')}）：没有唯一默认表，` +
          `查询/重置/弹窗成功的派生接线已升级为页面事件。刷新请调用页面暴露的 ${refreshNames}，` +
          `或给主表节点声明 role: 'master' 以恢复派生接线。`,
      )
    }
    // 表单片段能不能发出 query/submit/reset，由它的 `buttons` 决定（见
    // FORM_CHANNELS_BY_BUTTONS）：`buttons:'none'`（缺省）时按钮区整块隐藏，三个事件
    // 都不会发生 —— 而组合页照契约接线，于是这些接线成了**永远不触发的死分支**：页面
    // 看起来「查询/保存都接好了」，界面上却根本没有按钮。组合不代改节点意图（否则节点
    // 产物就与单独 generate_form 不一致），只把这件事写成告警并给出恢复办法。
    const formNode = analysis.nodes.find((n) => n.scene === 'form')
    if (formNode) {
      const source = plan.nodes.find((n) => n.id === formNode.id)
      const rawButtons = (source?.plan.intent as { buttons?: unknown } | undefined)?.buttons
      const buttons = typeof rawButtons === 'string' ? rawButtons : 'none'
      const reachable = FORM_CHANNELS_BY_BUTTONS[buttons] ?? []
      const dead = [
        ...new Set(
          analysis.wires
            .filter((w) => w.from.node === formNode.id && !reachable.includes(String(w.from.channel)))
            .map((w) => String(w.from.channel)),
        ),
      ]
      if (dead.length) {
        const modeText = buttons === 'none' ? "buttons:'none'（缺省）" : `buttons:'${buttons}'`
        warnings.push(
          `表单节点 "${formNode.id}" 是 ${modeText}：片段${
            reachable.length ? `只渲染 ${reachable.join('/')} 按钮` : '不渲染任何按钮'
          }，因此 ${dead.join(' / ')} 的接线永远不会被触发（页面会照常声明事件/调用，只是等不到）。` +
            `要让它生效，给该节点 intent 设 buttons:'query'（查询表单：query + reset）或 buttons:'submit'（保存表单：submit + reset）` +
            `—— 组合不代改节点意图，否则节点产物就与单独 generate_form 不一致。`,
        )
      }
    }
    const page: ArtifactFile = {
      path: 'Page.vue',
      // 出处 = 生成器**收到的** plan（不是 analysis 派生物）：回读后原样重放
      // 才能逐字节复现同一页面，连 role / 派生接线都不用重新推导。
      code: pageCode(analysis, nodes, analysis.wires, compositionSourceLine(buildCompositionSource(plan))),
      language: 'vue',
    }
    if (nodes.some((n) => n.renamed.path === page.path)) {
      throw new Error(`组合产物里 ${page.path} 与节点文件重名。`)
    }
    const name = plan.name && plan.name.trim() ? plan.name.trim() : 'ComposedPage'
    const files: ArtifactFile[] = [...nodes.map((n) => n.renamed), page]
    const envelope: CompositionEnvelope = Object.freeze({
      contract: COMPOSITION_CONTRACT_VERSION,
      name,
      target: analysis.target,
      behavior: analysis.behavior,
      nodes: Object.freeze(nodes.map((n) => n.envelope)),
      roles: Object.freeze({ ...analysis.roles }),
      wires: Object.freeze(analysis.wires.map((w) => Object.freeze({ ...w }))),
      faces: Object.freeze({
        expose: Object.freeze([...analysis.faces.expose]),
        emit: Object.freeze([...analysis.faces.emit]),
      }),
      page: Object.freeze({ ...page }),
      warnings: Object.freeze([...warnings]),
      fingerprint: fingerprintPayload(COMPOSITION_CONTRACT_VERSION, {
        name,
        target: analysis.target,
        behavior: analysis.behavior,
        roles: analysis.roles,
        nodeFingerprints: nodes.map((n) => n.envelope.fingerprint),
        wires: analysis.wires,
        faces: analysis.faces,
        page: { path: page.path, code: page.code, language: page.language },
        warnings,
      }),
    })

    return {
      text: composeText(plan, analysis, nodes, page, analysis.wires, warnings),
      files,
      page,
      wires: envelope.wires,
      faces: envelope.faces,
      warnings: envelope.warnings,
      envelope,
    }
  } catch (error: any) {
    return { text: `Error composing page: ${error?.message ?? String(error)}`, isError: true }
  }
}
