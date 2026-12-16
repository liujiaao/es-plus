import { SPECIAL_BTN_KEYS, OPERATION_COLUMN_PROP_SFC, OPERATION_COLUMN_PROP_CRUD_PAGE, CRUD_PAGE_BTN_CLICK_KEYS } from './contract.js'
import type { StructuredCrudConfig, FieldConfig } from './structured-config.schema.js'
import { StructuredCrudConfigSchema } from './structured-config.schema.js'
import { crudIrFromSchema } from './crud-ir-host.js'
import {
  actionDetailAttrs,
  applyActionsDetailToButtons,
  planActionRequests,
  type ActionRequestPlan,
} from './action-requests.js'
import {
  applyHandoff,
  HANDOFF_CONTRACT,
  type HandoffFile,
  type HandoffFileMeta,
} from './handoff.js'
import type { CrudPageIR, CrudProjectionLoss } from '@es-plus/core'
import { repairConfig } from './repair-config.js'
import { collectUnknownKeys, formatUnknownKey, isExtensionKey } from './unknown-keys.js'
import {
  q,
  qBt,
  qAttr,
  qKey,
  qMember,
  numOrStr,
  sanitizeForComment,
  inlineJson,
  findNonJsonValues,
  BARE_IDENTIFIER,
  isStaticSlotNameSafe,
  assertEmittableExpr,
} from './codegen-escape.js'
import {
  type TargetFramework,
  DEFAULT_TARGET,
  getEsPlusPackageName,
  buildElementImport,
  buildDeleteConfirmBlock,
  buildStatusTagTemplate,
  rewriteElementUsage,
} from './target.js'
import { capabilityWarnings, type CapabilityTarget } from './capability.js'
import { buildPreflight, type PreflightInput, type PreflightReport } from './preflight.js'
import { buildPageSource, PAGE_SOURCE_KEY, PAGE_SOURCE_MARK, type EsPlusPageSource } from './page-source.js'
import { buildRenderPlan, type RenderPlan } from './render-plan.js'
import { DIALOG_TITLES } from './scene/registry.js'

export type { StructuredCrudConfig }

/**
 * 从 config 中安全读取 target，兼容旧调用（未传 target 时回落到 'vue3'）
 */
function readTarget(config: StructuredCrudConfig): TargetFramework {
  const t = (config as unknown as { target?: TargetFramework }).target
  return t === 'vue2' || t === 'antdv' ? t : DEFAULT_TARGET
}

/**
 * B9：产物里**属于用户**的源码段（`fields[].render` / `fields[].formatter`）。
 * 生成器的字符串改名（`rewriteElementUsage`）必须跳过它们：用户写的是哪个库的命名
 * （`h(ElTag, …)` 还是 `h(Tag, …)`）、字符串字面量里有什么，都由用户决定，生成器只负责
 * 原样内联 —— 改了就是替用户改代码，而不是适配生成器自己发射的东西。
 * 注释里回显的是 `sanitizeForComment` 形态，一并交出去（schema 模式的 TODO 注释）。
 */
function userSourceSegments(config: StructuredCrudConfig): string[] {
  const out: string[] = []
  for (const f of config.fields) {
    for (const src of [f.render, f.formatter]) {
      if (typeof src !== 'string' || !src) continue
      out.push(src, sanitizeForComment(src))
    }
  }
  return out
}

interface TableOpts {
  border?: boolean
  stripe?: boolean
  rowkey?: string
  heightType?: string
  tabHeight?: number | string
  height?: number | string
  multiSelect?: boolean
  highlightCurrentRow?: boolean
  headerCellStyle?: Record<string, string>
  virtual?: boolean
  /**
   * 引擎选择（`virtual: true` 的等价写法，也是唯一能选 vxe 的途径）。
   *
   * 此前这个键在 Zod 层就被剥掉了（tableOptions 是普通 z.object，没有 passthrough），
   * 且这里也不在发射白名单里 —— 两道都丢，于是 `engine: 'vxe'` 经 NL→config 走一遍
   * 会静默变成默认引擎。两级一起补上。
   */
  engine?: 'default' | 'virtual' | 'vxe'
  rowHeight?: number
  estimatedRowHeight?: number
  overscanCount?: number
  rowClassName?: string
  /**
   * 后端列表响应的字段映射（默认 total←records / tableData←rows）。
   * 组件读 `options.configTableOut`，仅接受平铺键：total / tableData / pageSize / current。
   */
  configTableOut?: { total?: string; tableData?: string; pageSize?: string; current?: string }
  /**
   * vxe 行内编辑开关（AI-09 子项④）。仅 vxe 引擎生效 —— 需同时 `engine: 'vxe'`。
   * 具体哪些列可编辑由列级 `editRender` 决定（`columns[].editRender`）。原样透传。
   */
  editConfig?: Record<string, unknown>
  // ── AI-22：闭合 strip-hazard。以下键此前仅存在于 core `TableOptions`（三端运行时
  //    早已消费），却既不在 AI Zod（被静默剥）也不在本发射白名单（发射时丢）。两级一起补。
  size?: 'large' | 'default' | 'small'
  showHeader?: boolean
  emptyText?: string
  snIndex?: boolean
  leftText?: string
  cachePageSelection?: boolean
  defaultSort?: { prop: string; order: 'ascending' | 'descending' }
  /**
   * 服务端排序契约（三端窄子集）：`true` 或改键 `{ field, order }`。
   * 声明后表头不再本地排序，改为请求层携带排序参数 + 保留当前页重取（core table-sort）。
   */
  sortParam?: boolean | { field?: string; order?: string }
  refetchKeepPage?: boolean
  localPagination?: boolean
  /**
   * AN-08：vxe 树表（JSON 子集）。与顶层 `config.treeConfig`（跨端窄子集）合并到
   * 运行时唯一家 `tableOptions.treeConfig`，顶层覆盖同名字键。
   */
  treeConfig?: {
    transform?: boolean
    rowField?: string
    parentField?: string
    childrenField?: string
    /** @deprecated vxe v4 别名，运行时归一为 childrenField。 */
    children?: string
    mapChildren?: string
    expandAll?: boolean
    lazy?: boolean
  }
  /** AN-08：vxe 行展开开关（JSON 子集）。与顶层 `config.expandConfig` 是不同层。 */
  expandConfig?: {
    expandAll?: boolean
    accordion?: boolean
    lazy?: boolean
  }
  // ── AI-31：vxe 一等公民 JSON 子集（11 键，仅 `engine:'vxe'` 消费；默认 / 虚拟引擎忽略）。
  //    契约源在各端 `TableOptions` + `build-grid-config.ts` 直传；Zod 层见
  //    `structured-config.schema.ts` 的同名键。此处只是发射白名单的类型投影，
  //    函数型成员（footerMethod / seqConfig.seqMethod / exportConfig.download …）
  //    刻意排除 —— 它们是代码不是 JSON。
  showFooter?: boolean
  footerData?: unknown[][]
  exportConfig?: Record<string, unknown>
  toolbarConfig?: boolean | Record<string, unknown>
  columnConfig?: Record<string, unknown>
  keepSource?: boolean
  keyboardConfig?: {
    isArrow?: boolean
    isTab?: boolean
    isEnter?: boolean
    isEdit?: boolean
    isDel?: boolean
    enterToTab?: boolean
  }
  mouseConfig?: { selected?: boolean }
  validConfig?: {
    autoPos?: boolean
    message?: 'default' | 'tooltip' | 'modal' | 'none'
    msgMode?: 'single' | 'full'
  }
  /** vxe 序号列起点。只收 JSON 安全的 `startIndex`；`seqMethod` 是函数，不进配置。 */
  seqConfig?: { startIndex?: number }
  /** vxe 打印开关（`true`）或打印配置对象；`beforePrintMethod` 等函数成员不进 JSON。 */
  printConfig?: boolean | Record<string, unknown>
}

export interface StructuredGenerateResult {
  code: string
  wrapperCode?: string
  summary: string
  warnings: string[]
  /**
   * schema 模式下产出的 `CrudPageSchema` 对象（与 `code` 里的 `pageSchema` 同一份）。
   *
   * 存在的理由：浏览器端的「实时预览」必须渲染**生成物本身**，而不是另写一套
   * 字段白名单再把配置映射一遍 —— 后者正是「配置里有、预览里没有」的来源。
   * sfc 模式不提供该字段（SFC 的模板不是数据）；需要预览时调用方用
   * `mode:'schema'` 再生成一次同一份配置即可（见 docs 的预览适配）。
   */
  schema?: Record<string, unknown>
  /**
   * AN-15：宿主入口的前置清单（httpRequest / permission / t / JSX / UI 库）。
   * 只有 `generateFromConfig` 会挂上它 —— 内部两个 `generateXxx` 是无配置事实的纯发射器。
   */
  preflight?: PreflightReport
  /**
   * P1-1c：schema 模式附带的 `CrudPageIR`（可直接喂 `<es-crud-page :ir>`）。
   *
   * 由已产出的 `pageSchema` 读回（`fromCrudPageSchema`）+ 按 wrapper 约定构造的写请求面，
   * 与 `mode:'schema'` 生成物同源；读不回/逃生舱逐条进 `irLosses`（不静默）。旧版
   * `dialogFormItems` 模式不保证 `:ir` 等价（`irLosses` 会点名该键）。
   */
  ir?: CrudPageIR
  /** schema → IR 读回损失（渲染/表单/按钮/弹窗逃生舱、旧版键、出处键等）。 */
  irLosses?: CrudProjectionLoss[]
  /**
   * P1-3a：`handoff@1` 分区结果（仅当调用方传 `{ handoff: true | { base } }` 时存在）。
   * `files` 是逐文件分区清单（managed / host 区 + 内容哈希），与页面里的 `// __esPlusHandoff` 同源。
   */
  handoff?: {
    contract: typeof HANDOFF_CONTRACT
    files: HandoffFileMeta[]
    /** 从 base 逐字节保留的 host 区 id。 */
    preserved: string[]
    claimed: string[]
  }
}

/** `generateFromConfig` 的可选行为开关（第二参；不传 = 与历史逐字节相同）。 */
export interface GenerateFromConfigOptions {
  /**
   * P1-3a：`handoff@1` 分区与重生成保留。
   *   - `true`：在页面里注入 host 区（`toolbar`）与 handoff 元数据；
   *   - `{ base }`：以宿主手里的上一版为 base 重生成 —— 校验 managed 区（手改 → `region-modified`；
   *     eject → `ejected`；claim 的 managed 区 → `region-claimed`），并逐字节保留 base 的 host 区正文。
   *     base 为页面字符串（SFC 模式）或完整文件数组（schema 模式：schema.ts + Page.vue）。
   */
  handoff?: boolean | { base?: string | readonly HandoffFile[] }
}

/**
 * AN-08：`tableOptions.treeConfig` 的**唯一合并点**。
 *
 * 树表配置有两层来源，运行时却只有一个家（`tableOptions.treeConfig`）：
 *   - 顶层 `config.treeConfig`：跨端窄子集（`childrenField` / `expandAll`），
 *     el-table / a-table / vxe 都认 —— 这是「声明式树表」（AI-09 子项③）；
 *   - `config.tableOptions.treeConfig`：vxe 富子集（`transform` / `rowField` /
 *     `parentField` / `mapChildren` …）。
 *
 * 合并方向：vxe 富键铺底，顶层窄键覆盖。同一键只能有一个真相，而顶层是「跨端承诺」，
 * 必须赢 —— 否则同一份配置在 vxe 与 el-table 上会长出两棵不同的树。
 * 两者都没声明时返回 undefined（不凭空发 `treeConfig`，否则默认引擎会误入树模式）。
 */
/**
 * 树表配置的来源形状（只约束本函数真正读到的两个键，便于片段层复用同一合并点）。
 */
interface TreeOptionSource {
  treeConfig?: {
    childrenField?: string
    expandAll?: boolean
    [key: string]: unknown
  }
}

export function resolveTreeOptions(
  tOpts: TreeOptionSource,
  config: TreeOptionSource
): Record<string, unknown> | undefined {
  const rich = tOpts.treeConfig
  const narrow = config.treeConfig
  if (!rich && !narrow) return undefined
  return {
    ...(rich ?? {}),
    // 用 `!== undefined` 而不是真值判断：顶层显式写 `expandAll: false` 必须能覆盖
    // 富子集里的 `true`（否则「声明式树表」关不掉 vxe 的默认展开）。
    ...(narrow?.childrenField !== undefined ? { childrenField: narrow.childrenField } : {}),
    ...(narrow?.expandAll !== undefined ? { expandAll: narrow.expandAll } : {}),
  }
}

/**
 * AN-08：显式 `columns` 的**契约键白名单**，直接取自 `ColumnSchema` 自身（不另写一份清单）。
 *
 * 为什么需要它：schema 模式此前把 `config.columns` **原样**展开进 `pageSchema`，而 SFC 模式
 * 只发结构化键 —— 于是同一个未知键在两种模式里命运不同：schema 模式**泄漏**进产物、SFC
 * 模式被丢弃。泄漏的不只是拼写错误：列级 `formatter` 是**字符串**，而运行时
 * `use-column-adapter` 直接 `formatter(...)` 调用它 —— 字符串会在渲染时抛
 * `formatter is not a function`。入口告警说「产物中不存在这些键」，这里把这句话变成真的。
 */
let columnContractKeysCache: Set<string> | undefined
function columnContractKeys(): Set<string> {
  if (columnContractKeysCache) return columnContractKeysCache
  const def = (s: unknown) => (s as { _def?: Record<string, unknown> })?._def
  let node: unknown = (StructuredCrudConfigSchema as unknown as { shape?: { columns?: unknown } }).shape?.columns
  // optional → array → lazy → object（只走这四层，遇见别的形状就停）
  for (let i = 0; i < 8 && node; i++) {
    const d = def(node)
    if (!d) break
    if (d.innerType) node = d.innerType
    else if (d.element) node = d.element
    else if (typeof d.getter === 'function') node = (d.getter as () => unknown)()
    else break
  }
  columnContractKeysCache = new Set(Object.keys((def(node)?.shape as Record<string, unknown>) ?? {}))
  return columnContractKeysCache
}

/**
 * 递归列出显式列里**会被剥掉**的键（不在列契约、也不是 `x-*`）。
 *
 * `sanitizeExplicitColumns` 只负责剥；调用方需要决定怎么告警。CRUD 入口由
 * `collectUnknownKeys` 覆盖了同一条信息，片段入口没有那份 Zod 形状 —— 这里给
 * 片段路径一份与列契约同源的判据，避免 `columns[].widht` 这类拼写错误静默消失。
 */
export function strippedColumnKeys(columns: Array<Record<string, unknown>>): string[] {
  const keys = columnContractKeys()
  const out: string[] = []
  const walk = (cols: Array<Record<string, unknown>>, prefix: string): void => {
    cols.forEach((col, index) => {
      if (!col || typeof col !== 'object') return
      for (const k of Object.keys(col)) {
        if (!keys.has(k) && !isExtensionKey(k)) out.push(`${prefix}[${index}].${k}`)
      }
      if (Array.isArray(col.groups)) walk(col.groups as Array<Record<string, unknown>>, `${prefix}[${index}].groups`)
    })
  }
  walk(columns, 'columns')
  return out
}

/**
 * 字段级 `dataOptions` → **列级** `dataOptions` 的投影。
 *
 * 两者契约不同：字段面允许 `disabled` / `children`（Cascader、级联树），列面只有
 * `label` / `value` / `tagType`（`TableColumnDataOption`）。此前生成器把字段数组**原样**
 * 搬到列上，于是 `dataOptions:[{label,value,children}]` 会产出
 * `TS2353: 'children' does not exist in type 'TableColumnDataOption'` —— 生成物开箱不编译。
 *
 * 表格单元格不级联（core `TableColumnDataOption` 的注释写明），所以这里不是「丢功能」，
 * 而是把列面表达不了的部分留在字段面。空数组返回 `undefined`：不发射空键。
 */
export function projectColumnDataOptions(
  options: ReadonlyArray<Record<string, unknown>> | undefined,
): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(options) || options.length === 0) return undefined
  return options.map((o) => {
    const out: Record<string, unknown> = { label: o.label, value: o.value }
    if (o.tagType !== undefined) out.tagType = o.tagType
    return out
  })
}

/** 递归剥掉显式列里**不属于列契约**的键（保留 `x-*`）。`groups` 自指递归。 */
export function sanitizeExplicitColumns(
  columns: Array<Record<string, unknown>>,
): Array<Record<string, unknown>> {
  const keys = columnContractKeys()
  const walk = (col: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(col)) {
      if (!keys.has(k) && !isExtensionKey(k)) continue
      if (k === 'groups' && Array.isArray(v)) out[k] = (v as Array<Record<string, unknown>>).map(walk)
      else if (k === 'dataOptions') {
        const projected = projectColumnDataOptions(v as Array<Record<string, unknown>>)
        if (projected) out[k] = projected
      } else out[k] = v
    }
    return out
  }
  return columns.map(walk)
}

/**
 * 显式 `columns` 里**数据列**的 prop 集合（`groups` 多级表头递归）。
 *
 * `type:'index'|'selection'|'expand'` 是非数据列：它们不消费 `#column-<prop>` 插槽，
 * 也没有「单元格内容」可言。`prop` 缺失的列同理。
 */
function explicitDataColumnProps(columns: Array<Record<string, unknown>>): Set<string> {
  const out = new Set<string>()
  const walk = (cols: Array<Record<string, unknown>>): void => {
    for (const c of cols) {
      if (Array.isArray(c.groups)) walk(c.groups as Array<Record<string, unknown>>)
      else if (!c.type && typeof c.prop === 'string') out.add(c.prop)
    }
  }
  walk(columns)
  return out
}

/**
 * 让显式 `columns` 里**与字段级 render 同 prop** 的数据列声明
 * `scopedSlots.customRender`。
 *
 * 为什么必须做：`es-table`（三端 `column-item.vue` / `component.vue`）只在列上
 * 有 `scopedSlots.customRender` 时才渲染 `#column-<name>` 插槽；派生列由
 * `buildTableColumn` 负责挂这个键，显式列路径此前不挂 —— 于是 wrapper 里为
 * `fields[].render` 发射的扩展点插槽**没有任何消费者**（死模板，单元格仍显示原值，
 * 且用户以为 render 生效了）。显式列是结构化路径，不能承载函数；字段级 `render`
 * 正是文档承诺的扩展点，这里把它接上。
 *
 * 只对「插槽名可静态表达」的 prop 挂：`buildExtensionPointSlotLines` 对含空白/引号的
 * prop 只发 TODO 注释、不发射插槽，此时挂 `scopedSlots` 反而会让单元格渲染成空白。
 */
function attachFieldRenderSlots(
  columns: Array<Record<string, unknown>>,
  renderFields: FieldConfig[],
): Array<Record<string, unknown>> {
  const props = new Set(
    renderFields
      .filter((f) => typeof f.prop === 'string' && isStaticSlotNameSafe(`column-${f.prop}`))
      .map((f) => f.prop)
  )
  if (props.size === 0) return columns
  const walk = (cols: Array<Record<string, unknown>>): Array<Record<string, unknown>> =>
    cols.map((c) => {
      if (Array.isArray(c.groups)) return { ...c, groups: walk(c.groups as Array<Record<string, unknown>>) }
      if (!c.type && typeof c.prop === 'string' && props.has(c.prop)) {
        return { ...c, scopedSlots: { customRender: `column-${c.prop}` } }
      }
      return c
    })
  return walk(columns)
}

/**
 * 显式 `columns` 里与字段同 prop 的数据列，若自身没写 `dataOptions`，继承字段级的那份。
 *
 * 为什么：`columns` 是**结构**覆盖（哪些列、什么顺序、怎么分组），而码值映射是**数据** ——
 * 用户为了多级表头把表格改写成 `columns` 之后，原本在 `fields` 里配好的「状态 → 中文」
 * 不该整列退回 `0/1/2`。列上显式声明的 `dataOptions` 优先（只做缺省继承，不覆盖用户意图）。
 */
function attachFieldDataOptions(
  columns: Array<Record<string, unknown>>,
  fields: FieldConfig[],
): Array<Record<string, unknown>> {
  const byProp = new Map<string, FieldConfig>()
  for (const f of fields) {
    if (f.inTable === false || isNestedContainerField(f)) continue
    if (Array.isArray(f.dataOptions) && f.dataOptions.length > 0) byProp.set(f.prop, f)
  }
  if (byProp.size === 0) return columns
  const walk = (cols: Array<Record<string, unknown>>): Array<Record<string, unknown>> =>
    cols.map((c) => {
      if (Array.isArray(c.groups)) return { ...c, groups: walk(c.groups as Array<Record<string, unknown>>) }
      if (!c.type && typeof c.prop === 'string' && c.dataOptions === undefined) {
        const f = byProp.get(c.prop)
        if (f) {
          const projected = projectColumnDataOptions(f.dataOptions)
          if (projected) return { ...c, dataOptions: projected }
        }
      }
      return c
    })
  return walk(columns)
}

/**
 * 显式 `columns` 是 **override 非 merge**：`fields` 里声明了 `render`、却没有对应数据列
 * 的字段，其扩展点插槽无处可挂（schema 模式过去会发射一个死插槽）。两种 mode 都要点名，
 * 否则用户只看到「render 没生效」。
 */
function renderFieldsExcludedByColumnsWarnings(config: StructuredCrudConfig): string[] {
  const cols = config.columns as Array<Record<string, unknown>> | undefined
  if (!cols || cols.length === 0) return []
  const props = explicitDataColumnProps(cols)
  const excluded = (config.fields || []).filter(
    (f) => f.inTable !== false && !isNestedContainerField(f) && f.render && !props.has(f.prop)
  )
  if (excluded.length === 0) return []
  return [
    `Fields [${excluded.map((f) => f.prop).join(', ')}] declare a \`render\` function but have no matching column in the explicit \`columns\` array (override, not merge) — the render has no cell to attach to and no extension-point slot was emitted. ` +
      `Add a column with that prop, or drop \`columns\` to derive the columns from \`fields\`.`,
  ]
}

/**
 * prop 不是裸标识符时的提示（仅提示，不拒绝）。
 *
 * 生成侧已经把这类 prop 安全地引号化（`qKey`），所以产物是可编译的 —— 但对 `a.b` /
 * `a[0].b` 这类嵌套路径，**SFC 模式的默认值不生效**：`reactive({ 'a.b': '' })` 建的是
 * 扁平键 `"a.b"`，而 core 的 `getNestedValue`/`setNestedValue` 按 `/\.|\[|\]/` 分段去
 * 读嵌套结构 `{ a: { b } }`，两者对不上（字段首次编辑后会落到正确路径，但初始默认值被忽略）。
 * schema 模式没有这个问题（默认值由 EsCrudPage 处理）。
 */
function warnNonIdentifierProps(config: StructuredCrudConfig): string[] {
  const props = (config.fields || []).map((f) => f?.prop).filter((p): p is string => typeof p === 'string')
  const odd = props.filter((p) => p && !BARE_IDENTIFIER.test(p))
  // 需要扩展点插槽（render）的字段里，prop 写不成静态插槽名的那几个：产物里不发射插槽
  // （见 buildExtensionPointSlotLines 的占位分支），必须点名，否则「渲染函数没生效」
  // 看起来像生成器的 bug。
  const unrepresentable = (config.fields || [])
    .filter((f) => f?.render && typeof f.prop === 'string' && !isStaticSlotNameSafe(`column-${f.prop}`))
    .map((f) => f.prop)
  const unrepresentableWarning = unrepresentable.length
    ? [
        `prop 含空白/引号等字符，无法写成静态插槽名：${unrepresentable.join(', ')} —— 这些字段的 \`render\` 不会发射扩展点插槽` +
          `（\`#column-foo bar\` 会被模板解析成插槽 \`column-foo\` + 伪属性 \`bar\`），产物里只留 TODO 注释。请改用合法标识符作 prop。`,
      ]
    : []

  if (!odd.length) return unrepresentableWarning
  const nested = odd.filter((p) => /[.[\]]/.test(p))
  return [
    `prop 不是裸标识符：${odd.join(', ')}。生成侧已按需加引号（产物可编译），` +
      (nested.length
        ? `但嵌套路径（${nested.join(', ')}）在 mode=sfc 下**初始默认值不生效**（reactive 建的是扁平键）——请改用 mode=schema，或自行初始化嵌套结构。`
        : `建议改用标识符以免下游工具（如按 prop 生成的插槽名）难以处理。`),
    ...unrepresentableWarning,
  ]
}

/**
 * 入口校验。
 *
 * 此前 `generateFromConfig` 直接读 `config.mode` / `config.fields.filter(...)` ——
 * `fields` 缺失就地抛 `TypeError`，而 schema 校验只在**部分**调用方生效
 * （`cli/commands/create.ts`、`cli/ai/nl-to-config.ts`、`mcp-server` 的 `configShape`），
 * 测试与 `score-golden.mjs` 走的是未校验对象。于是「契约违规」在这条路径上是
 * 「某些调用方会炸、某些静默产出垃圾」，而不是一处明确的失败。
 *
 * 这里只做**校验**、不用 parse 结果：`StructuredCrudConfigSchema` 带大量 `.default()`，
 * 改用解析结果会顺带改写既有输入语义（例如把省略的 `inQuery` 落成显式 `true`），
 * 属于另一层行为变更。校验失败则抛出带字段级明细的错误，让问题可见。
 */
/**
 * 按 Zod issue code 给出「正确写法」的最小提示（A13）。
 *
 * 只说「Expected string, received undefined」等于让宿主自己猜该填什么。模板按 code 收敛，
 * 保持短：每条都是「这一层该怎么改」，而不是复述错误。
 */
const ISSUE_FIX_HINTS: Record<string, string> = {
  invalid_type: '类型不符 —— 对照该键在 schema 里的声明类型填值（数字别写成字符串，布尔别写 "true"）',
  // Zod 4 把枚举/字面量合并成了 `invalid_value`（Zod 3 的 `invalid_enum_value` /
  // `invalid_literal` 不再出现）。两个旧码保留着无害：万一回退到 Zod 3 仍能命中。
  invalid_value: '取值不在允许集合内 —— 用错误里列出的允许值之一（注意大小写：`Input` ≠ `input`）',
  invalid_enum_value: '取值不在允许集合内 —— 用错误里列出的枚举值之一',
  invalid_union: '形状不匹配任何一个允许的分支 —— 先确定意图（例如字段是单面还是多面），再按对应形状填',
  invalid_literal: '该键只接受固定值 —— 按错误里给出的字面量填',
  invalid_format: '字符串格式不符 —— 按该键声明的格式填（例如 prop 需是合法标识符、URL 需带协议）',
  too_small: '数量/长度不足 —— 数组至少要有 1 项、字符串不能为空串（`required` 类错误的常见原因）',
  too_big: '数量/长度超限',
  unrecognized_keys: '出现了 schema 不认识的键 —— 见上方 did-you-mean 提示',
  invalid_string: '字符串格式不符（例如 URL / 标识符）',
  custom: '自定义校验未通过 —— 按消息里的条件修正',
  invalid_key: '对象的键不合法',
}

function assertValidConfig(config: StructuredCrudConfig): void {
  const parsed = StructuredCrudConfigSchema.safeParse(config)
  if (parsed.success) return

  const issues = parsed.error.issues
  const details = issues
    .slice(0, 20)
    .map((i) => {
      const path = i.path.join('.') || '(root)'
      const hint = ISSUE_FIX_HINTS[i.code]
      return `  - ${path}: ${i.message}${hint ? `\n      改法：${hint}` : ''}`
    })
    .join('\n')
  const more = issues.length > 20 ? `\n  …还有 ${issues.length - 20} 条` : ''

  // A13：未知键单独点名并给 did-you-mean。`safeParse` 上的 `unrecognized_keys` 只报根层，
  // 嵌套层的未知键会被 zod 默认 strip 掉 —— 那才是「配置看着对、产物里没有」的根源。
  const unknown = collectUnknownKeys(StructuredCrudConfigSchema, config)
  const unknownBlock = unknown.length
    ? '\n\n未知键（这些键不会被读取，产物里也不会出现）：\n' +
      unknown
        .slice(0, 10)
        .map((f) => `  - ${formatUnknownKey(f)}`)
        .join('\n') +
      (unknown.length > 10 ? `\n  …还有 ${unknown.length - 10} 个` : '')
    : ''

  throw new Error(
    `generateFromConfig: 配置未通过 StructuredCrudConfigSchema 校验（${issues.length} 处）\n` +
      `${details}${more}${unknownBlock}`,
  )
}

/**
 * AI-35：**声明了却打不开的弹窗** —— 返回「没有任何入口按钮能打开」的 `dialogs` 键。
 *
 * 起因（AI-27 落地时实测）：三端 `es-crud-page` 的两个归一化器对「什么是显式模式」
 * 判断**不一致** —— `normalizedToolbarBtns` 见到 `schema.dialogs` 就整块返回 `[]`
 * （不派生工具栏按钮），而 `normalizedOperationColumn` **不认** `dialogs`、照旧从
 * `actions` 派生操作列。后果：只声明 `dialogs` 而不声明入口按钮的配置，页面上没有任何
 * 「新增」入口 —— 弹窗配好了却点不开，且**零告警**。
 * 修法是让 `dialogs` 退出按钮派生（`dialogs` 定义弹窗、不定义按钮面；见三端
 * `normalizedToolbarBtns` 注释），本函数是把该规则**算出来**的那一半：
 *
 * 本函数逐字镜像三端归一化器的**派生规则**，任何一侧改了规则都必须同改这里
 * （`check-threeway-consistency.mjs` 的轴⑤ 会用「三端门必须只认 `operationColumn`」
 * 的静态断言把它钉死，`crud-runtime.spec.ts` 再用真渲染做行为见证）。
 *
 * 保留的两种残余形态（修 runtime 派生也盖不住的，正是本函数存在的理由）：
 *   1. `dialogs[add]` 但 `actions` 里没有 `add`（没有东西能派生出入口）；
 *   2. 显式声明了 `toolbarBtns` / `operationColumn`（按钮面交给用户），但其中没有
 *      任何 `dialogKey === add` 的按钮。
 * 二者都是**合法但静默失败**的配置 —— 生成器据此发警告（不静默），不抛错。
 */
export function findDialogsWithoutOpener(config: StructuredCrudConfig): string[] {
  const actions: string[] = config.actions?.length ? [...config.actions] : ['add', 'edit', 'delete']

  // ① 有哪些弹窗（镜像 `normalizedDialogs`：显式 dialogs 优先，否则由 legacy
  //    `dialogFormItems` + actions 派生；AI 契约里没有 dialogFormItems，宿主手写配置才有）
  const legacyItems = (config as { dialogFormItems?: unknown[] }).dialogFormItems
  const dialogKeys = config.dialogs
    ? Object.keys(config.dialogs)
    : Array.isArray(legacyItems) && legacyItems.length
      ? ['add', 'edit', 'view'].filter((k) => actions.includes(k))
      : []
  if (!dialogKeys.length) return []

  // ② 哪些 key 有入口（镜像 toolbar / tableBtns / operation column 三处派生）
  const reachable = new Set<string>()
  const oc = config.operationColumn

  if (config.toolbarBtns !== undefined) {
    for (const b of config.toolbarBtns ?? []) if (b.dialogKey) reachable.add(b.dialogKey)
  } else if (oc === undefined) {
    // 只声明 dialogs 不算「显式按钮面」；但显式 operationColumn 会抑制工具栏派生
    if (actions.includes('add')) reachable.add('add')
  }

  for (const b of config.tableBtns ?? []) if (b.dialogKey) reachable.add(b.dialogKey)

  if (oc !== undefined) {
    if (oc !== false) for (const b of oc.btns ?? []) if (b.dialogKey) reachable.add(b.dialogKey)
  } else {
    const hasActionCol = (config.columns ?? []).some(
      (c) => c.prop === 'action' || c.prop === 'operate' || 'btns' in c
    )
    if (!hasActionCol) for (const k of ['view', 'edit']) if (actions.includes(k)) reachable.add(k)
  }

  return dialogKeys.filter((k) => !reachable.has(k))
}

/**
 * AI-35 的**对偶**：按钮指向的弹窗不存在 —— 返回「点了也不会有反应」的按钮描述。
 *
 * 三端 `es-crud-page.openDialog(key)` 在 `normalizedDialogs[key]` 缺席时第一行就
 * `return`：不报错、不 emit `dialog-open`；行内按钮连 `edit`/`view`/`btn-click` 也
 * 不会 emit（工具栏按钮停在 `add` 事件）。于是按钮还在、弹窗没了，界面**静默失效**。
 *
 * 两类真实触发面：
 *   1. 显式 `dialogs` 只覆盖了部分动作。含 `dialogs.add: null` 被 `repairConfig`
 *      当作「未声明」删掉后的形状（`actions` 仍派生「新增」）。
 *   2. 声明了按钮面（`toolbarBtns`/`tableBtns`/`operationColumn`）但没声明 `dialogs`：
 *      生成器据此走**新模式**，不再发射 legacy `dialogFormItems`，运行时一张弹窗都没有，
 *      任何 `dialogKey` 都无处可去。
 *
 * 弹窗键集逐字镜像 `generateSchema`：显式 `dialogs` 优先；否则（仅 legacy 分支）
 * 由 `formFields`（`inForm !== false`）+ `actions` 派生 —— 注意生成器**不**读
 * `config.dialogFormItems`（那是运行时 schema 键，AI 契约里没有），`formFields`
 * 为空时 legacy 也不会发射弹窗。
 *
 * 只报 `dialogKey` 非空的按钮：不带 `dialogKey` 的按钮由宿主的 `click` 自行处理。
 */
export function findDialogButtonsWithoutDialog(config: StructuredCrudConfig): string[] {
  const actions: string[] = config.actions?.length ? [...config.actions] : ['add', 'edit', 'delete']
  const formFields = config.fields.filter((f) => f.inForm !== false)
  const hasDialogAction = actions.some((a) => a === 'add' || a === 'edit' || a === 'view')

  // ① 运行时会有哪些弹窗（镜像 generateSchema 的 useNewDialogMode / legacy 分支）
  //
  // `dialogs: {}` 必须按**缺席**算：`buildRenderPlan` 明确规定空 record 什么都不表达
  // （否则 legacy 的 dialogFormItems 被跳过、按钮却仍由 actions 派生 = 点不开的死按钮）。
  // 这里此前用 `config.dialogs !== undefined`，于是 `{}` 被当成新模式 —— 同一份配置
  // 页面实际走 legacy、可用，这条检查却报「以下按钮点了不会有任何反应」。
  const newMode =
    (config.dialogs !== undefined && Object.keys(config.dialogs).length > 0) ||
    config.toolbarBtns !== undefined ||
    config.tableBtns !== undefined ||
    config.operationColumn !== undefined
  const dialogKeys = newMode
    ? new Set(Object.keys(config.dialogs ?? {}))
    : formFields.length > 0 && hasDialogAction
      ? new Set(['add', 'edit', 'view'].filter((k) => actions.includes(k)))
      : new Set<string>()

  const dead: string[] = []
  const check = (where: string, btn: { name?: unknown; dialogKey?: unknown } | undefined) => {
    const key = btn?.dialogKey
    if (typeof key !== 'string' || !key || dialogKeys.has(key)) return
    const label = typeof btn?.name === 'string' && btn.name ? `"${btn.name}"` : '(unnamed)'
    dead.push(`${where} ${label} (dialogKey: "${key}")`)
  }

  // ② 三处按钮面（镜像 normalizedToolbarBtns / tableBtns / normalizedOperationColumn）
  if (config.toolbarBtns !== undefined) {
    ;(config.toolbarBtns ?? []).forEach((b, i) => check(`toolbarBtns[${i}]`, b))
  } else if (config.operationColumn === undefined && actions.includes('add')) {
    check('toolbar', { name: '新增', dialogKey: 'add' })
  }

  ;(config.tableBtns ?? []).forEach((b, i) => check(`tableBtns[${i}]`, b))

  const oc = config.operationColumn
  if (oc !== undefined) {
    if (oc !== false) (oc.btns ?? []).forEach((b, i) => check(`operationColumn.btns[${i}]`, b))
  } else {
    const hasActionCol = (config.columns ?? []).some(
      (c) => c.prop === 'action' || c.prop === 'operate' || 'btns' in c
    )
    if (!hasActionCol) {
      if (actions.includes('view')) check('row', { name: '查看', dialogKey: 'view' })
      if (actions.includes('edit')) check('row', { name: '编辑', dialogKey: 'edit' })
    }
  }

  return dead
}

export function generateFromConfig(
  rawConfig: StructuredCrudConfig,
  options?: GenerateFromConfigOptions,
): StructuredGenerateResult {
  // AN-08：入口归一。AN-07 的 tableBtns 别名（label/action）与顶层
  // `rowkey → tableOptions.rowkey` 都在 `normalizeConfig` 里（单源），生成器不再各写一份。
  // 归一**只做有据可查的搬迁**；拼写错误不在这里猜（见 normalize-config.ts 头注）。
  //
  // AN-24：在归一之后跑确定性修复环（null / 成员布尔 / 弹窗字段简写）。修复同样只做
  // 有据可查的改动，且以「schema issue 数严格下降」为准入条件（见 repair-config.ts）。
  // 两件事都发生在 `assertValidConfig` 之前 —— 常见格式错误不该让整页不产出。
  const repaired = repairConfig(rawConfig)
  let config = repaired.config as StructuredCrudConfig
  assertValidConfig(config)
  const entryWarnings: string[] = [
    ...repaired.renames.map((r) => `自动归一：${r.from} → ${r.to}（${r.note}）`),
    ...repaired.repairs.map((r) => `自动修复：${r.path}（${r.note}）`),
  ]
  // P1-2d：actionsDetail.confirm / permissionValue → 显式按钮面（按钮自带值优先；SFC 派生按钮另在下方直接消费）。
  const detailMerge = applyActionsDetailToButtons(config)
  config = detailMerge.config
  entryWarnings.push(...detailMerge.warnings)
  // AN-08：未知键在**生成侧是告警**（过渡期），在 `validate_config` 里是 error。
  // 生成不该因为一个拼错的键就整页不产出；但也绝不静默 —— Zod 会把它剥掉，
  // 产物里没有这个键，宿主必须在警告里看到它。
  const unknownKeys = collectUnknownKeys(StructuredCrudConfigSchema, config)
  if (unknownKeys.length) {
    entryWarnings.push(
      `以下键不在配置 schema 里，生成时会被忽略（产物中不存在这些键）：${unknownKeys
        .map((f) => formatUnknownKey(f))
        .join('；')}。拼写错误请改正；确属自定义元数据请使用 \`x-\` 前缀。`,
    )
  }
  const mode = config.mode || 'schema'
  // AN-22：先落「每个顶层键在这个 mode 下怎么处理」的账本，两个发射器都消费它。
  // 账本与 `StructuredCrudConfig` 的键集由 `check:render-plan` 对账（新增键漏登记 → 红）。
  const plan = buildRenderPlan(config, { mode, target: readTarget(config) })
  // W4：出处 = 生效配置 + 三类不一致（丢弃 / 模式不消费 / 归一）。
  // 在发射**之前**算好并交给两个发射器：schema 模式放进 pageSchema，sfc 模式写注释。
  const pageSource = buildPageSource({
    target: readTarget(config),
    mode,
    config,
    unknownKeys,
    renames: repaired.renames,
    repairs: repaired.repairs,
  })
  const result = mode === 'sfc' ? generateSFC(config, plan, pageSource) : generateSchema(config, plan, pageSource)
  // P1-3a：handoff@1 —— 在产物上注入 host 区 + handoff 元数据；带 base 时校验 managed 区并保留 base 的 host 区。
  // 不传 options.handoff 时一个字节都不动（历史生成物 / check:scene-parity 保持）。
  if (options?.handoff) {
    const handoffOpt = options.handoff
    const base = typeof handoffOpt === 'object' && handoffOpt !== null ? handoffOpt.base : undefined
    const schemaPath = `schema.${config.typescript === false ? 'js' : 'ts'}`
    const fresh: HandoffFile[] = result.wrapperCode
      ? [
          { path: schemaPath, code: result.code },
          { path: 'Page.vue', code: result.wrapperCode },
        ]
      : [{ path: 'Page.vue', code: result.code }]
    const baseInput: string | readonly HandoffFile[] | undefined =
      typeof base === 'string' ? base : Array.isArray(base) ? (base as readonly HandoffFile[]) : undefined
    const applied = applyHandoff({
      freshFiles: fresh,
      ...(baseInput !== undefined ? { base: baseInput } : {}),
    })
    if (result.wrapperCode) {
      const nextSchema = applied.files.find((f) => f.path === schemaPath)
      const nextPage = applied.files.find((f) => f.path === 'Page.vue')
      if (!nextSchema || !nextPage) throw new Error('handoff 应用后缺少产物文件（schema/Page.vue）')
      result.code = nextSchema.code
      result.wrapperCode = nextPage.code
    } else {
      const nextPage = applied.files.find((f) => f.path === 'Page.vue')
      if (!nextPage) throw new Error('handoff 应用后缺少 Page.vue')
      result.code = nextPage.code
    }
    result.handoff = {
      contract: HANDOFF_CONTRACT,
      files: applied.meta.files,
      preserved: applied.preserved,
      claimed: applied.meta.claimed,
    }
  }
  // P1-1c：schema 模式附上 IR（与 pageSchema 同源读回 + wrapper 约定的写请求面）；投影失败不改生成物，
  // 但把原因写进 warnings（不静默）。
  if (mode === 'schema' && result.schema) {
    try {
      const projected = crudIrFromSchema(result.schema as Record<string, unknown>, config)
      result.ir = projected.ir
      result.irLosses = projected.losses
    } catch (irErr) {
      result.warnings = [
        ...(result.warnings || []),
        `CrudPageIR 投影失败（生成物不受影响）：${(irErr as Error).message}`,
      ]
    }
  }
  // AN-15：前置清单与本文件是**同一份 config 的两种视图** —— 生成什么由上面的 result 决定，
  // 要让它在宿主里真的工作还需要什么，由 buildPreflight 按同一 config 判定（permission /
  // labelKey / apiParams / JSX 都从生成器实际读取的键推出，不另写一份启发式）。
  const preflight = buildPreflight(config as unknown as PreflightInput, {
    target: readTarget(config),
    mode,
  })
  // 只在这一处汇总跨模式的通用提示，避免两个模式各写一遍而分叉。
  const propWarnings = warnNonIdentifierProps(config)
  // AI-35：只在 schema 模式报 —— sfc 模式整体不消费 `config.dialogs`（已有专门降级告警），
  // 再说一遍「弹窗打不开」是噪音（那时根本没有弹窗）。
  const orphanWarnings =
    mode === 'schema'
      ? (() => {
          const orphans = findDialogsWithoutOpener(config)
          if (!orphans.length) return []
          const keys = orphans.map((k) => `dialogs.${k}`).join(', ')
          return [
            `${keys} has no opener: 生成的页面里没有任何按钮能打开它（无入口 = 点不开，且不会报错）。` +
              `按当前规则，工具栏按钮由 \`actions\` 派生（\`add\` ⇒ 新增）、行内按钮由 \`actions\` 的 \`view\`/\`edit\` 派生；` +
              `若你显式声明了 \`toolbarBtns\`/\`tableBtns\`/\`operationColumn\`，它们**整体接管**按钮面，` +
              `就必须自己给出 \`dialogKey: "${orphans[0]}"\` 的入口按钮（或把对应动作加回 \`actions\`）。`,
          ]
        })()
      : []
  // AI-35 的对偶：按钮还在、弹窗没了 ⇒ openDialog 直接返回，界面静默失效。
  // 同样只在 schema 模式报：sfc 模式不发射 `dialogs`/`toolbarBtns` 面（已有降级告警）。
  const deadButtonWarnings =
    mode === 'schema'
      ? (() => {
          const dead = findDialogButtonsWithoutDialog(config)
          if (!dead.length) return []
          return [
            `以下按钮点了不会有任何反应：${dead.join('；')}。` +
              `运行时 \`openDialog(key)\` 在 \`dialogs\` 里找不到对应键时直接返回 —— 不报错，` +
              `也不 emit \`dialog-open\`（行内按钮连 edit/view/btn-click 都不会发）。` +
              `补上对应的 \`dialogs.<key>\`、从 \`actions\` 去掉该动作，或让按钮不带 \`dialogKey\` 改由宿主 click 处理。`,
          ]
        })()
      : []
  // 三端 `mergedColumns` 在合并列表前直接 `cols.push(操作列)` —— 显式 `columns` 已经
  // 自带一条带 `btns` 的操作列时，页面上会出现**两条**操作列。运行时无法猜用户想要
  // 哪一条（也不会报错），所以只能在这里点名。`operationColumn:false` + 自带列是
  // **受支持**的写法（显式关闭派生、自己管操作列），不在此列。
  const duplicateOpColumnWarnings =
    mode === 'schema' &&
    config.operationColumn &&
    (config.columns ?? []).some(
      (c) => c.prop === 'action' || c.prop === 'operate' || 'btns' in c
    )
      ? [
          `同时声明了 columns 里带 \`btns\` 的列与 \`operationColumn\` —— 运行时会把 ` +
            `\`operationColumn\` 再追加为一列，页面上会出现两个操作列。两者只留一个：` +
            `删掉 columns 里的那一列，或改用 \`operationColumn: false\` 自己管操作列。`,
        ]
      : []
  const extra = [
    ...entryWarnings,
    ...propWarnings,
    ...renderFieldsExcludedByColumnsWarnings(config),
    ...orphanWarnings,
    ...deadButtonWarnings,
    ...duplicateOpColumnWarnings,
    // AN-11③④：两种「配了却不会发生任何事」的静默丢弃，按 mode 判一次（两种模式共用）。
    ...inlineEditWarnings(config),
    // D1：列覆盖率 / `editRender` 没配 editConfig —— 与上面那条互补，不重复报同一问题。
    ...editCoverageWarnings(config),
    ...(mode === 'schema' ? schemaModePermissionWarnings(config) : []),
    // P1-2c：actionsDetail 已驱动 IR 写请求面与生成 wrapper / SFC 的显式请求表；告警为解析器的
    // deprecated 回退 / 预留字段 / 自定义动作无按钮等提示（不静默）。
    ...(config.actionsDetail === undefined ? [] : planActionRequests(config).warnings),
  ]
  if (extra.length) {
    return { ...result, preflight, warnings: [...extra, ...(result.warnings || [])] }
  }
  return { ...result, preflight }
}

/**
 * 行内编辑的「配了却无事发生」判定（AN-11④）。
 *
 * 两条独立的死路，都要显式说出来：
 *   ①`tableOptions.editConfig` 只在 vxe 引擎被读 —— 默认 / virtual 引擎完全不看它；
 *   ②即便引擎是 vxe，**只有列上声明了 `editRender` 的单元格才可编辑**（vxe 自身的契约）。
 * 两种情况运行时都是静默 no-op：页面看起来正常、双击没反应、控制台也不报错。
 */
/**
 * 生成器侧的能力告警：解析出生效引擎后交给能力矩阵判（P0-1）。
 *
 * `editConfig` 的引擎不匹配由更具体的 `inlineEditWarnings` 负责（它还管「vxe 但没有 editRender」），
 * 这里把矩阵对同一个键的通用告警滤掉，避免同一问题出现两条。
 */
function generatorCapabilityWarnings(target: CapabilityTarget, config: StructuredCrudConfig): string[] {
  const tOpts = (config.tableOptions || {}) as Record<string, unknown>
  const engine: 'default' | 'virtual' | 'vxe' =
    tOpts.engine === 'vxe' ? 'vxe'
      : tOpts.virtual === true || tOpts.engine === 'virtual' ? 'virtual'
        : 'default'
  return capabilityWarnings(target, config as unknown as Record<string, unknown>, engine)
    .filter((w) => !w.includes('tableOptions.editConfig 仅在'))
}

export function inlineEditWarnings(config: StructuredCrudConfig): string[] {
  const tOpts = (config.tableOptions || {}) as Record<string, unknown>
  if (tOpts.editConfig === undefined) return []
  if (tOpts.engine !== 'vxe') {
    return [
      `tableOptions.editConfig requires engine: 'vxe' — the current engine is '${(tOpts.engine as string) || 'default'}', so inline editing will be silently ignored at runtime.`,
    ]
  }
  type ColLike = { editRender?: unknown; groups?: ColLike[] }
  const hasEditRender = (list: ColLike[]): boolean =>
    list.some((c) => c.editRender != null || (Array.isArray(c.groups) && hasEditRender(c.groups)))
  if (hasEditRender((config.columns || []) as ColLike[])) return []
  return [
    'tableOptions.editConfig is set on the vxe engine, but no column declares `editRender` — vxe only makes a cell editable when its column carries one, so no cell will be editable. Add `columns[].editRender` (e.g. { "name": "$input" }).',
  ]
}

/**
 * 行内编辑的**覆盖度**告警（D1）：教学面说「只有 NL 点名要改的那一列才写 `editRender`」，
 * 但 `mode:'row'` 的语义是整行可编辑 —— 没挂 `editRender` 的单元格在行模式下**仍然只读**。
 * 两者都是「配了却有一半不生效」，运行时静默。
 *
 * 与 `inlineEditWarnings` 的分工：
 *   - 那个管 `tableOptions.editConfig` 的两条死路（引擎不对 / vxe 但一列都没挂）；
 *   - 这个管**列覆盖率**，以及 `editRender` 存在但**根本没写 editConfig**（前者直接从
 *     `editConfig === undefined` 返回，管不到这一种）。
 *
 * 为什么用告警而不是硬修：「表格支持行内编辑」是否等于「所有列可编辑」取决于业务
 * （主键/标识列通常就是不可编辑的）。硬修会把标识列变成可写，正是教学面担心的那件事。
 */
export function editCoverageWarnings(config: StructuredCrudConfig): string[] {
  const tOpts = (config.tableOptions || {}) as Record<string, unknown>
  const engine: 'default' | 'virtual' | 'vxe' =
    tOpts.engine === 'vxe' ? 'vxe'
      : tOpts.virtual === true || tOpts.engine === 'virtual' ? 'virtual'
        : 'default'

  type ColLike = { prop?: string; type?: string; editRender?: unknown; groups?: ColLike[] }
  // 数据列 = 去掉 index / selection / expand 与分组壳（groups 递归展平到叶子）。
  const flatten = (cols: ColLike[]): ColLike[] =>
    cols.flatMap((c) =>
      Array.isArray(c.groups) && c.groups.length
        ? flatten(c.groups)
        : c.type || !c.prop
          ? []
          : [c]
    )
  const dataCols: ColLike[] = Array.isArray(config.columns) && config.columns.length
    ? flatten(config.columns as ColLike[])
    // 派生列与 buildTableColumn 同口径：inTable !== false 的字段即数据列（嵌套容器不产列）。
    : (config.fields || [])
        .filter((f) => f.inTable !== false && !(f as { children?: unknown }).children)
        .map((f) => ({ prop: f.prop, editRender: undefined }))

  const editable = dataCols.filter((c) => c.editRender != null)
  if (editable.length === 0) return []

  const out: string[] = []
  // editConfig 存在时，引擎不匹配由 inlineEditWarnings 报（专属判据，措辞更具体）。
  if (tOpts.editConfig === undefined && engine !== 'vxe') {
    out.push(
      `Columns declare \`editRender\`, but no \`tableOptions.editConfig\` is set and the engine is '${engine}' — ` +
        `editRender is only consumed by engine:'vxe' (with editConfig), so every cell stays read-only. ` +
        `Add \`tableOptions: { engine: 'vxe', editConfig: { mode: 'cell' } }\`.`
    )
  }
  const rowMode = ((tOpts.editConfig as { mode?: string } | undefined)?.mode) === 'row'
  if (rowMode) {
    const missing = dataCols.filter((c) => c.editRender == null).map((c) => c.prop)
    if (missing.length) {
      out.push(
        `editConfig.mode='row' means the WHOLE row is editable, but ${missing.length} data column(s) declare no \`editRender\`: ` +
          `${missing.join(', ')} — those cells stay read-only in row mode. ` +
          `Either give every editable column an \`editRender\`, or use mode:'cell' if only the named columns should be editable.`
      )
    }
  }
  return out
}

/**
 * `permissions` 在 schema 模式里的归宿（AN-11③）。
 *
 * schema 模式的按钮是**运行时**由 core `resolveCrudActions` 从 `actions` 推导的
 * （`schema.actions = [...config.actions]`），`CrudPageSchema` 里没有「动作 → 权限码」
 * 的落点；而 sfc 模式会把 `permissions.{add,export,import,view,edit,delete}` 写进按钮的
 * `permissionValue`。同一份配置换 mode，权限门就静默消失 —— 故这里显式告警，
 * 并给出两条真正可行的替代（sfc 模式 / 显式写 `operationColumn.btns[].permissionValue`）。
 */
function schemaModePermissionWarnings(config: StructuredCrudConfig): string[] {
  const perms = config.permissions
  if (!perms || Object.keys(perms).length === 0) return []
  return [
    `mode=schema ignores /permissions (${Object.keys(perms).join(', ')}): schema-mode buttons are derived at runtime from /actions and CrudPageSchema has no per-button permission slot. ` +
      `Use mode=sfc to get permissionValue on derived buttons, or declare them explicitly via operationColumn.btns[].permissionValue / toolbarBtns[].permissionValue.`,
  ]
}

function generateSchema(
  config: StructuredCrudConfig,
  plan: RenderPlan,
  pageSource: EsPlusPageSource,
): StructuredGenerateResult {
  const warnings: string[] = []
  const target = readTarget(config)
  const queryFields = config.fields.filter(f => f.inQuery !== false)
  // 嵌套容器不派生表格列（它没有数据绑定）
  const tableFields = config.fields.filter(f => f.inTable !== false && !isNestedContainerField(f))
  const formFields = config.fields.filter(f => f.inForm !== false)
  const hasDelete = config.actions.includes('delete')
  const hasDialog = config.actions.includes('add') || config.actions.includes('edit') || config.actions.includes('view')
  // AN-22：按钮面的四个键任一被声明 → 新模式（由 plan 决定，不再手写 || 链）。
  // `operationColumn:false` 也是声明（它的语义是「隐藏操作列」），必须进新模式。
  const useNewDialogMode = plan.anyRenders(['dialogs', 'toolbarBtns', 'tableBtns', 'operationColumn'])

  // 显式 `columns` 是 override 非 merge：只有**真的发射成数据列**的字段才有插槽可挂。
  // 被 columns 排除的字段不发射插槽（死模板），改由 `renderFieldsExcludedByColumnsWarnings`
  // 在两种 mode 下统一点名。
  const explicitColumnPropSet =
    config.columns && config.columns.length > 0
      ? explicitDataColumnProps(config.columns as Array<Record<string, unknown>>)
      : null
  const allRenderFields = tableFields.filter(f => f.render)
  const renderFields = explicitColumnPropSet
    ? allRenderFields.filter(f => explicitColumnPropSet.has(f.prop))
    : allRenderFields
  if (renderFields.length > 0) {
    warnings.push(`Schema mode cannot inline a render function. Fields [${renderFields.map(f => f.prop).join(', ')}] emit a marked \`TODO(es-plus)\` extension-point slot in the wrapper SFC (a default status-tag stub echoing your requested render) — replace the stub with the real markup. The requirement is preserved as a marker, not dropped.`)
  }

  // WS-5: formatter（列格式化函数）同样无法序列化进 JSON schema —— 不静默丢弃，
  // 发出降级警告，保留原始 formatter 意图供开发者手动补回。
  const formatterFields = tableFields.filter(f => typeof f.formatter === 'string' && f.formatter)
  if (formatterFields.length > 0) {
    const hints = formatterFields.map(f => `"${f.prop}": ${sanitizeForComment(f.formatter!)}`).join('; ')
    warnings.push(`Schema mode cannot inline a formatter function (JSON cannot hold functions). Fields [${formatterFields.map(f => f.prop).join(', ')}] are emitted unformatted — re-add \`formatter\` manually. Original formatters: ${hints}. The requirement is marked, not silently dropped.`)
  }

  // AI-31①：表单面的 render（`buildFormItem` 无 render 分支）此前**静默**丢。这里发
  // 一条与 formatter 同规的降级告警，并在 wrapper SFC 里落 TODO(es-plus) 注释占位。
  const formFaceRenderWarn = formFaceRenderWarning(config, { includeDialogs: true })
  if (formFaceRenderWarn) warnings.push(formFaceRenderWarn)

  // target 级能力差异统一由能力矩阵判定（AN-09）。此前这里是三处手写 if，新增键没人知道
  // 该不该补告警。矩阵只对 `none` 发声：vue2 的 `virtual`/`rowHeight` 一类确实会被运行时
  // 忽略 → 告警；`editConfig` 这种「仅 vxe 引擎生效」与 target 无关，仍由下面的引擎判定处理。
  //
  // **`engine: 'vxe'` 刻意不在矩阵里告警**：vue2 有完整的 vxe 适配器
  // （`packages/vue2/src/components/es-table/engines/vxe-engine.vue`，带单测），
  // 生成物里的 `engine` 也原样透传，运行时确实走 vxe 引擎 —— 告警会变成假信息。
  warnings.push(...generatorCapabilityWarnings(target, config))

  // 行内编辑仅 vxe 引擎生效（AI-09 子项④ / AN-11④）：告警统一在 generateFromConfig 里
  // 按配置判一次（两种 mode 同一条规则），不再每个模式各写一份。

  const schema: Record<string, unknown> = {}

  if (queryFields.length > 0) {
    schema.formItems = queryFields.map(f => buildFormItem(f, 'query', config.i18n))
  }

  // 表格列：显式 `columns` 逃生数组优先（多级表头 / 非字段列 / 精确列序），
  // 否则从 `fields` 派生「一字段一列」。override **非** merge —— 给了 columns 就
  // 不再混入派生列（避免排序 / 同 prop 重复的二义）。操作列不在此处：schema 模式下
  // 它由 es-crud-page 按 operationColumn/actions 在运行时追加（见 SFC 分支注释）。
  // AN-08：显式列先按列契约剥键**再**叠 expandConfig（后者注入的是合法键，不该被剥）。
  // 之前 schema 模式原样展开 `config.columns`，SFC 模式只发结构化键 —— 同一份配置两种
  // 模式产物不同（含 `formatter` 字符串时 schema 产物会在运行时报 not a function）。
  const tOpts: TableOpts = (config.tableOptions || {}) as TableOpts
  schema.columns =
    config.columns && config.columns.length > 0
      ? applyExpandConfig(
          attachFieldRenderSlots(
            attachFieldDataOptions(sanitizeExplicitColumns(config.columns as Array<Record<string, unknown>>), config.fields || []),
            renderFields
          ),
          config,
          warnings
        )
      : // AN-10：`defaultSort` 指向的派生列补 `sortable: true`。三端都只在**列可排序**时
        // 展示默认排序状态（el-table 的 default-sort / a-table 的 defaultSortOrder 无 sortable
        // 时一律静默无效），而 FieldConfig 本身没有 sortable 键 —— 不补的话「默认按 X 倒序」
        // 这条 NL 在三端都不会发生任何事。显式 columns 路径由用户自己写 sortable。
        applyExpandConfig(
          tableFields.map(f => buildTableColumn(f, config.i18n, tOpts.defaultSort?.prop === f.prop)),
          config,
          warnings
        )

  // AN-08：树表的两层来源在此合并一次，schema 模式只发这一份。
  const treeOpts = resolveTreeOptions(tOpts, config)
  schema.tableOptions = {
    border: tOpts.border !== false,
    stripe: tOpts.stripe !== false,
    highlightCurrentRow: tOpts.highlightCurrentRow !== false,
    // 表头底色只在用户给了才发：默认内联样式会压过宿主主题（暗色表头成唯一亮块）。
    ...(tOpts.headerCellStyle ? { headerCellStyle: tOpts.headerCellStyle } : {}),
    apiParams: { url: config.apiUrl },
    rowkey: tOpts.rowkey || 'id',
    ...(tOpts.heightType ? { heightType: tOpts.heightType } : {}),
    ...(tOpts.tabHeight ? { tabHeight: tOpts.tabHeight } : {}),
    ...(tOpts.height ? { height: tOpts.height } : {}),
    ...(tOpts.multiSelect ? { multiSelect: true } : {}),
    ...(tOpts.virtual ? { virtual: true } : {}),
    ...(tOpts.engine ? { engine: tOpts.engine } : {}),
    ...(tOpts.rowHeight ? { rowHeight: tOpts.rowHeight } : {}),
    ...(tOpts.estimatedRowHeight ? { estimatedRowHeight: tOpts.estimatedRowHeight } : {}),
    ...(tOpts.overscanCount ? { overscanCount: tOpts.overscanCount } : {}),
    ...(tOpts.rowClassName ? { rowClassName: tOpts.rowClassName } : {}),
    ...(tOpts.configTableOut ? { configTableOut: tOpts.configTableOut } : {}),
    // vxe 行内编辑开关（AI-09 子项④）→ 运行时唯一家 tableOptions.editConfig，原样透传。
    ...(tOpts.editConfig ? { editConfig: tOpts.editConfig } : {}),
    // AI-22：此前 AI Zod 未声明、故被静默剥掉的 tableOptions 键（三端运行时早已消费）。
    // `false` 是这些布尔键的有效取值（如 showHeader:false 隐藏表头），故用 `!== undefined`。
    ...(tOpts.size ? { size: tOpts.size } : {}),
    ...(tOpts.showHeader !== undefined ? { showHeader: tOpts.showHeader } : {}),
    ...(tOpts.emptyText ? { emptyText: tOpts.emptyText } : {}),
    ...(tOpts.snIndex !== undefined ? { snIndex: tOpts.snIndex } : {}),
    ...(tOpts.leftText ? { leftText: tOpts.leftText } : {}),
    ...(tOpts.cachePageSelection !== undefined ? { cachePageSelection: tOpts.cachePageSelection } : {}),
    ...(tOpts.defaultSort ? { defaultSort: tOpts.defaultSort } : {}),
    // 服务端排序契约：`false` 与省略等价，但显式 `false` 也是有效输入 → 判 `!== undefined`。
    ...(tOpts.sortParam !== undefined ? { sortParam: tOpts.sortParam } : {}),
    ...(tOpts.refetchKeepPage !== undefined ? { refetchKeepPage: tOpts.refetchKeepPage } : {}),
    ...(tOpts.localPagination !== undefined ? { localPagination: tOpts.localPagination } : {}),
    // 顶层 treeConfig（AI-09 子项③）+ tableOptions.treeConfig（AN-08）→ 运行时唯一家
    // tableOptions.treeConfig。合并规则见 resolveTreeOptions（顶层覆盖同名字键）。
    // vxe 原样认 childrenField/expandAll；el-table/a-table 在组件侧翻译成 tree-props /
    // childrenColumnName + default-expand-all(-rows)。即便子键为空也发（vxe 靠 treeConfig
    // 的存在进入树模式；默认引擎靠行数据里的嵌套子数组，treeConfig 存在不产生副作用）。
    ...(treeOpts ? { treeConfig: treeOpts } : {}),
    // tableOptions.expandConfig（AN-08）：vxe 行展开开关（JSON 子集），原样透传。
    ...(tOpts.expandConfig ? { expandConfig: tOpts.expandConfig } : {}),
    // 顶层 mergeConfig（AI-23）→ 运行时唯一家 tableOptions.mergeConfig。
    // 三端组件侧读到它后各自落地：el-table spanMethod / a-table 列级 customCell /
    // vxe mergeMethod（求值全部复用 core buildRowSpanMethod，三端等价由构造保证）。
    ...(config.mergeConfig ? { mergeConfig: { rowsBy: [...config.mergeConfig.rowsBy] } } : {}),
    // vxe 一等公民（JSON 安全子集，AI-31）：只在 engine:'vxe' 生效。
    // `false` 是 showFooter / keepSource 的有效取值 → 判 `!== undefined`。
    ...(tOpts.showFooter !== undefined ? { showFooter: tOpts.showFooter } : {}),
    ...(tOpts.footerData ? { footerData: tOpts.footerData } : {}),
    ...(tOpts.exportConfig !== undefined ? { exportConfig: tOpts.exportConfig } : {}),
    ...(tOpts.toolbarConfig !== undefined ? { toolbarConfig: tOpts.toolbarConfig } : {}),
    ...(tOpts.columnConfig ? { columnConfig: tOpts.columnConfig } : {}),
    ...(tOpts.keepSource !== undefined ? { keepSource: tOpts.keepSource } : {}),
    // vxe 一等公民 · 配置型（AI-31 Batch 2B）：对象原样透传，`false` 语义保留。
    ...(tOpts.keyboardConfig ? { keyboardConfig: tOpts.keyboardConfig } : {}),
    ...(tOpts.mouseConfig ? { mouseConfig: tOpts.mouseConfig } : {}),
    ...(tOpts.validConfig ? { validConfig: tOpts.validConfig } : {}),
    ...(tOpts.seqConfig ? { seqConfig: tOpts.seqConfig } : {}),
    ...(tOpts.printConfig !== undefined ? { printConfig: tOpts.printConfig } : {}),
  }

  // Query form layout (minFoldRows for collapse)
  if (plan.emits('formLayout')) {
    schema.formLayout = config.formLayout
  }

  // New multi-dialog mode
  if (useNewDialogMode) {
    if (plan.emits('toolbarBtns')) {
      schema.toolbarBtns = config.toolbarBtns
    }
    if (plan.emits('tableBtns')) {
      schema.tableBtns = config.tableBtns
    }
    if (plan.emits('operationColumn')) {
      schema.operationColumn = config.operationColumn
    }
    if (plan.emits('dialogs')) {
      const schemaDialogs: Record<string, unknown> = {}
      for (const [key, dlg] of Object.entries(config.dialogs ?? {})) {
        const dialogSchema: Record<string, unknown> = {}
        if (dlg.title) dialogSchema.title = dlg.title
        if (dlg.width) dialogSchema.width = dlg.width
        if (dlg.formItems) {
          dialogSchema.formItems = dlg.formItems.map((f: any) => buildFormItem(f, 'form', config.i18n))
        }
        if (dlg.formLayout) dialogSchema.formLayout = dlg.formLayout
        if (dlg.isDraggable) dialogSchema.isDraggable = true
        if (dlg.maxHeight) dialogSchema.maxHeight = dlg.maxHeight
        if (dlg.fullscreen) dialogSchema.fullscreen = true
        if (dlg.isHiddenFooter) dialogSchema.isHiddenFooter = true
        // AI-27：弹窗底座数据键 —— AI 契约已放行，但生成器此前只逐键拷贝 9 个，
        // 于是即便宿主 LLM 声明了 `showClose:false`，产物里也没有这个键
        // （AI-27 前的第二道静默丢弃：契约放行 → 生成器丢 → 运行时无从消费）。
        // 逐键显式拷贝、不 spread，是为了让 check-schema-contract 的
        // `dialogSchema.KEY =` 扫描能逐个咬住「声明了却没发射」。
        if (dlg.showClose !== undefined) dialogSchema.showClose = dlg.showClose
        if (dlg.destroyOnClose !== undefined) dialogSchema.destroyOnClose = dlg.destroyOnClose
        if (dlg.modal !== undefined) dialogSchema.modal = dlg.modal
        if (dlg.closeOnClickModal !== undefined) dialogSchema.closeOnClickModal = dlg.closeOnClickModal
        if (dlg.closeOnPressEscape !== undefined) dialogSchema.closeOnPressEscape = dlg.closeOnPressEscape
        if (dlg.hiddenFullBtn) dialogSchema.hiddenFullBtn = true
        if (dlg.appendTo) dialogSchema.appendTo = dlg.appendTo
        if (dlg.cacheKey) dialogSchema.cacheKey = dlg.cacheKey
        if (dlg.configBtn) {
          dialogSchema.configBtn = dlg.configBtn
          // schema 模式下弹窗由 <es-crud-page> 在运行时装配：它只给 `confirm` / `cancel`
          // 挂 click（es-crud-page 的 resolveDialogBtns），`custom`（或省略 action）原样
          // 返回 —— 产出一个**点了没反应**的按钮，而 schema 模式又没有 wrapper SFC 可供
          // 宿主补 click。这里不改数据（契约允许），但必须点名，否则死按钮是静默的。
          const dead = (dlg.configBtn as Array<{ name?: string; action?: string }>).filter(
            (b) => b.action !== 'confirm' && b.action !== 'cancel'
          )
          for (const b of dead) {
            warnings.push(
              `Dialog "${sanitizeForComment(key)}" 的 configBtn "${sanitizeForComment(String(b.name ?? '(unnamed)'))}" ` +
                `action=${b.action ? `'${sanitizeForComment(String(b.action))}'` : 'omitted'}：schema 模式下运行时只装配 ` +
                `confirm/cancel 的 click，这个按钮会是死按钮 —— 改用 mode:'sfc'（click 在 wrapper 里补）或删掉它。`
            )
          }
        }
        if (dlg.hasCustomRender) {
          dialogSchema.hasCustomRender = true
          warnings.push(`Dialog "${sanitizeForComment(key)}" has hasCustomRender=true — implement render function in wrapper SFC.`)
        }
        schemaDialogs[key] = dialogSchema
      }
      schema.dialogs = schemaDialogs
    }
  } else {
    // Legacy mode: use dialogFormItems + actions
    if (formFields.length > 0 && hasDialog) {
      schema.dialogFormItems = formFields.map(f => buildFormItem(f, 'form', config.i18n))
    }
  }

  // AN-06：`actions` **两种模式都发射**。
  //
  // 此前它只在 legacy 分支里出现，于是新模式（只发 `dialogs`）的页面必须靠组件端
  // `props.schema.actions || ['add','edit','delete']` 兜底 —— 那个兜底是**猜**的：
  // `actions:['view']` 的只读页照样渲染「新增/编辑/删除」，点删除真的发 DELETE；
  // 反过来 `actions:['export','import']` 的页也会多出三种写操作。
  // 发出真实意图后，组件端只按 schema 结构推导（见 core `resolveCrudActions`），不再猜。
  //
  // 位置放在分支之后：legacy 的键序（dialogFormItems → actions → pagination）保持不变，
  // 只有新模式新增一个键，`one-config:check` 的差异面因此最小。
  schema.actions = [...config.actions]

  // AN-08：schema 模式此前只发 `pageSize` —— 配置里声明的 `pagination.pageSizes`
  // （每页条数选项）被静默丢掉，而 SFC 模式照发（见下方 `pagination` ref）。同一份配置
  // 换 mode 分页器的可选条数就变了，且零告警。两个模式必须等价。
  schema.pagination = {
    pageSize: config.pagination?.pageSize || 10,
    ...(Array.isArray(config.pagination?.pageSizes) && config.pagination!.pageSizes!.length
      ? { pageSizes: [...config.pagination!.pageSizes!] }
      : {}),
  }

  // W4：出处随 pageSchema 一起发射（键放最后，运行时忽略；`read_page` 读回）。
  // 它让产物自描述 —— 宿主下一轮改页面时解压的是生成器的真实输入，而不是从
  // formItems / columns 反推配置（反推会把猜测固化进下一版）。
  schema[PAGE_SOURCE_KEY] = pageSource

  // 用 inlineJson 而非裸 JSON.stringify：schema 会被内联进 wrapper SFC 的 <script>，
  // 用户可控的 label 含 `</script>` 时否则能提前闭合宿主 script 标签。正常内容字节不变。
  const schemaJson = inlineJson(schema, 2)
  const wrapperCode = useNewDialogMode
    ? buildSchemaWrapperNew(config, renderFields, warnings, target)
    : buildSchemaWrapper(config, hasDelete, hasDialog, renderFields, target)

  const esPlusPkg = getEsPlusPackageName(target)
  // 注意：这里的真值语义（falsy = JS）与场景发射 `typescript === false ? 'js' : 'ts'`
  // 不同，CLI 在 create 时又补 true。三处不一致是已知缺陷（见整改方案 B1 后半），
  // 但统一会改变所有「不传 typescript」调用方的产物形态，必须连同 30 处测试解析一起
  // 单独成批 —— 本批只修 `readPageSource`（它现在两种形态都能读）。
  const tsImport = config.typescript
    ? `import type { CrudPageSchema } from '${esPlusPkg}'\n\nexport const pageSchema: CrudPageSchema = `
    : `export const pageSchema = `

  const code = `${tsImport}${schemaJson}\n`

  // 空 `dialogs` record 已被 plan 当作缺席（见 render-plan.ts）——摘要按同一条规则报数，
  // 否则会出现「产物里根本没有 dialogs，摘要却说 0 个弹窗」的自相矛盾。
  const dialogKeys = config.dialogs ? Object.keys(config.dialogs).length : 0
  const dialogCount = dialogKeys || (hasDialog ? 1 : 0)
  const summary = [
    `Generated CrudPageSchema (structured mode, target=${target}):`,
    `- ${queryFields.length} query fields, ${tableFields.length} table columns`,
    `- ${dialogCount} dialog(s) configured`,
    `- Actions: ${config.actions.join(', ')}`,
    `- API: ${config.apiUrl}`,
    `- Mode: schema + wrapper SFC`,
    useNewDialogMode ? '- Multi-dialog mode' : '- Legacy actions mode',
    config.typescript ? '- TypeScript enabled' : '',
    config.permissions ? '- Permissions configured' : '',
    target === 'vue2'
      ? '- Target: Vue 2 + Element UI (@es-plus/vue2)'
      : target === 'antdv'
        ? '- Target: Vue 3 + Ant Design Vue (@es-plus/adapter-antdv)'
        : '- Target: Vue 3 + Element Plus (@es-plus/vue3)',
  ].filter(Boolean).join('\n')

  return { code, wrapperCode, summary, warnings, schema }
}

function generateSFC(
  config: StructuredCrudConfig,
  plan: RenderPlan,
  pageSource: EsPlusPageSource,
): StructuredGenerateResult {
  const warnings: string[] = []
  const target = readTarget(config)
  const isVue2 = target === 'vue2'
  const esPlusPkg = getEsPlusPackageName(target)
  const queryFields = config.fields.filter(f => f.inQuery !== false)
  // 嵌套容器不派生表格列（它没有数据绑定）
  const tableFields = config.fields.filter(f => f.inTable !== false && !isNestedContainerField(f))
  const formFields = config.fields.filter(f => f.inForm !== false)
  const hasDelete = config.actions.includes('delete')
  const hasDialog = config.actions.includes('add') || config.actions.includes('edit') || config.actions.includes('view')
  // P1-2c：显式动作请求表（与 IR / wrapper 同一份计划；SFC 不再按 title 约定推导 method/url）
  const actionPlan = planActionRequests(config)
  const hasCustomActions = actionPlan.customKeys.length > 0
  const hasActionPlan = Object.keys(actionPlan.entries).length > 0
  const hasRender = tableFields.some(f => f.render)
  const ts = config.typescript

  // 导入是唯一「按钮存在但生成器无法替宿主实现」的动作：handleImport 只发提示。
  // 生成期必须点名，否则宿主会把空占位当成已接好的上传。
  if (config.actions.includes('import')) {
    warnings.push(
      'actions 含 "import"：SFC 产物里的 handleImport 只是占位提示（不含上传实现）——请在 handleImport 中接入上传/IPC 逻辑。'
    )
  }
  if (hasCustomActions) {
    warnings.push(
      `actionsDetail 自定义动作（${actionPlan.customKeys.join(', ')}）在 SFC 模式以 handleAction 暴露（不自动生成按钮）—— 宿主可经组件 ref 调用；需要按钮请改用 mode=schema 或自行在 SFC 中加按钮。`
    )
  }

  // Vue 2 SFC 模式提醒：JSX render 需 babel-preset-jsx-vue2（target 级能力差异见下方矩阵）
  if (isVue2) {
    if (hasDialog) {
      warnings.push('target=vue2 + mode=sfc: dialog uses JSX render — ensure your project includes @vue/babel-preset-jsx (or use mode=schema for simpler output).')
    }
  } else if (hasDialog) {
    // vue3 / antdv：弹窗 render 用 JSX，需 <script setup lang="tsx|jsx"> + @vitejs/plugin-vue-jsx
    warnings.push(`target=${target} + mode=sfc: dialog uses a JSX render function, so the generated <script setup> is emitted with lang="${ts ? 'tsx' : 'jsx'}". Ensure @vitejs/plugin-vue-jsx is installed and registered in vite.config (alongside @vitejs/plugin-vue). Use mode=schema if you prefer a JSX-free wrapper.`)
  }

  // target 级能力差异：与 mode 无关（schema / sfc 两种产物落到同一套运行时），
  // 因此两种 mode 都从同一张矩阵取告警（AN-09）。
  warnings.push(...generatorCapabilityWarnings(target, config))

  // 行内编辑仅 vxe 引擎生效（AI-09 子项④ / AN-11④）：见 generateFromConfig 里的统一判定。

  // antdv + SFC + 列 render：render 源码**原样内联**（B9：生成器不改写用户源码里的
  // 标识符），因此按 Element 语义写的 `h(ElTag, { type })` 会原封不动出现在 antdv 产物里
  // —— ElTag 未导入、Tag 也不用 `type`。提醒用户按目标库写（或改用 mode=schema，
  // 由 buildStatusTagTemplate 生成正确的 <a-tag :color>）。
  if (target === 'antdv' && hasRender) {
    warnings.push(
      'target=antdv + mode=sfc: inline column render() source is emitted VERBATIM (the generator does not rewrite identifiers in your code). Write it against Ant Design Vue — `import { Tag } from \'ant-design-vue\'` and `h(Tag, { color: … })`, since a-Tag uses `color` (green/red), not Element\'s `type`. Alternatively use mode=schema, which generates a correct <a-tag :color> slot automatically.',
    )
  }

  // WS-5「标记而非静默丢弃」：SFC 模式当前只从 actions 推导单个通用弹窗与操作列，
  // 不消费 config.dialogs / tableBtns / toolbarBtns / operationColumn（schema 模式才全量支持）。
  // 检测到这些键就显式告警，引导改用 mode=schema 或手工补全，而不是默默忽略。
  const ignoredInSfc: string[] = []
  if (config.dialogs && Object.keys(config.dialogs).length) {
    ignoredInSfc.push('dialogs (per-dialog titles/formItems/layout — a single generic dialog is derived from actions instead)')
  }
  if (Array.isArray(config.tableBtns) && config.tableBtns.length) {
    ignoredInSfc.push('tableBtns (toolbar buttons + code:1/2 positioning)')
  }
  // toolbarBtns 此前**漏在清单外**：generateSFC 全程不读它（引用数 0），于是它既不生效、
  // 也不告警 —— 违反本函数自己的「显式告警，而不是默默忽略」约定。SFC 模式下表单按钮由
  // queryBtns/actions 派生，toolbarBtns 的 name/position/dialogKey 全部丢失。
  if (Array.isArray(config.toolbarBtns) && config.toolbarBtns.length) {
    ignoredInSfc.push('toolbarBtns (form-area buttons + position/dialogKey)')
  }
  if (config.operationColumn) {
    ignoredInSfc.push('operationColumn (width/label/fixed)')
  }
  if (ignoredInSfc.length) {
    warnings.push(
      `mode=sfc does not yet consume: ${ignoredInSfc.join('; ')}. ` +
        `These were IGNORED (surfaced here, not dropped silently). Use mode=schema for full support, or add them to the emitted SFC by hand.`
    )
  }

  // AI-31①：表单面的 render 在这里同样载不动 —— 查询表单与（旧式）弹窗表单都是内联 JSON
  // （下方 `const formItems` / `const dialogFormItems`）。dialogs 不收：新式 dialogs 已被上面
  // 的 ignoredInSfc 整体告警，重复报同一件事只会稀释信号。
  const sfcFormFaceRenderWarn = formFaceRenderWarning(config, { includeDialogs: false })
  if (sfcFormFaceRenderWarn) warnings.push(sfcFormFaceRenderWarn)

  // F3（W2.4）：顶层 formLayout 此前只有 schema 模式消费（EsCrudPage 的 formLayoutProps），
  // SFC 模式从不读 —— 同一份 config 换 mode 布局就静默丢失。这里按 EsCrudPage 的映射
  // （labelWidth 直传、minFoldRows 直传、rowLayProps.gutter=16）把等价的
  // layoutFormProps 绑到查询 es-form。`span` 已于 AI-31③ 从契约删除（layout 级无消费者，
  // 列数是逐字段的 querySpan/formSpan）。
  const sfcFormLayout = plan.emits('formLayout')
    ? ((config.formLayout || {}) as {
        labelWidth?: string | number
        minFoldRows?: number
        layout?: Record<string, unknown>
      })
    : {}
  const sfcFormLayProps: Record<string, unknown> = {}
  // 键名必须是 labelWidth（与 schema 模式同一语义：查询字段的 label 宽度）。
  // 曾映射成 labelBtnWidth —— es-form 只用它渲染按钮行，于是「查询表单标签宽 100px」
  // 在两种模式下都只改变了空按钮行，字段本身没变。
  if (sfcFormLayout.labelWidth !== undefined) sfcFormLayProps.labelWidth = sfcFormLayout.labelWidth
  if (sfcFormLayout.minFoldRows) sfcFormLayProps.minFoldRows = sfcFormLayout.minFoldRows
  // 分组容器（P1-3）：`layout` 是 `layoutFormProps` 的兄弟键，原样透传。
  const sfcFormGroupLayout = sfcFormLayout.layout
  const hasSfcFormLayout =
    Object.keys(sfcFormLayProps).length > 0 || sfcFormGroupLayout !== undefined

  const lines: string[] = []

  // Template
  lines.push(`<template>`)
  lines.push(`  <es-table`)
  lines.push(`    ref="tableRef"`)
  lines.push(`    :columns="columns"`)
  lines.push(`    :options="options"`)
  if (isVue2) {
    // F7：vue2 es-table 从不 emit `update:dataSource`，`.sync` 是永不触发的假承诺；
    // 只发单向输入。`pagination` 仍会 emit `update:pagination`，`.sync` 成立。
    lines.push(`    :data-source="tableData"`)
    lines.push(`    :pagination.sync="pagination"`)
  } else {
    lines.push(`    v-model:data-source="tableData"`)
    lines.push(`    v-model:pagination="pagination"`)
  }
  lines.push(`  >`)
  lines.push(
    `    <es-form :model="queryForm" :form-item-list="formItems" :config-btn="queryBtns"` +
      (hasSfcFormLayout ? ` :layout-form-props="formLayoutProps"` : '') +
      ` />`,
  )
  lines.push(`  </es-table>`)
  lines.push(`</template>`)
  lines.push(``)

  // Script — Vue 2 需要 defineComponent + setup() 包装，Vue 3 直接用 <script setup>。
  // 两端一致：弹窗 render 走 JSX（vue2 用 @vue/babel-preset-jsx / @vitejs/plugin-vue2-jsx，
  // vue3 用 @vitejs/plugin-vue-jsx），因此 hasDialog 时必须标 lang="tsx|jsx"，否则 esbuild
  // 的 ts/js loader 遇到 <EsForm/> 直接解析失败（Expected ">" but found "ref"）。
  const scriptLang = hasDialog ? (ts ? 'tsx' : 'jsx') : (ts ? 'ts' : '')
  if (isVue2) {
    lines.push(scriptLang ? `<script lang="${scriptLang}">` : `<script>`)
  } else {
    lines.push(scriptLang ? `<script setup lang="${scriptLang}">` : `<script setup>`)
  }

  // W4：sfc 模式没有 pageSchema，出处写在 script 块内的单行注释里。
  // `inlineJson` 把 `</script` 转义成 `<\/script`（HTML 解析器不再看到结束标签），
  // JSON.stringify 又没有裸换行 —— 因此它一定是**一行**，且不会提前闭合脚本块。
  // 但 JSON.stringify **不转义** U+2028 / U+2029（JSON 合法、JS 里是行终止符）：
  // 写在 `//` 注释里会把注释提前截断，后半段 JSON 变成代码（fuzz 的 label 用例抓到）。
  // 两处都显式转义成 `\uXXXX` 序列；JSON.parse 会还原，宿主拿到的值不变。
  // 用码点构造，避免在源码里直接写这两个不可见分隔符（编辑器/格式器容易连同行尾一起清掉）。
  const LS = String.fromCharCode(0x2028)
  const PS = String.fromCharCode(0x2029)
  const sourceJson = inlineJson(pageSource)
    .split(LS)
    .join('\\u2028')
    .split(PS)
    .join('\\u2029')
  lines.push(`// ${PAGE_SOURCE_MARK}: ${sourceJson}`)

  // Imports
  const vueImports = isVue2 ? ['defineComponent', 'reactive', 'ref'] : ['reactive', 'ref']
  if (hasRender) vueImports.push('h')
  lines.push(`import { ${vueImports.join(', ')} } from 'vue'`)

  // es-plus 具名导入：弹窗需 useDialog + EsForm（JSX render 引用）；增删改查需全局 httpRequest（方案B）
  const esPlusNamed: string[] = []
  if (hasDialog) esPlusNamed.push('useDialog', 'EsForm')
  if (hasDelete || hasDialog || hasCustomActions || hasActionPlan) esPlusNamed.push('httpRequest')
  if (esPlusNamed.length > 0) {
    lines.push(`import { ${esPlusNamed.join(', ')} } from '${esPlusPkg}'`)
  }

  // Element 命名映射（ElMessage/ElTag → Vue 2 的 Message/Tag）
  const epImports: string[] = []
  if (hasRender) epImports.push('ElTag')
  // 弹窗提交路径（openForm 的确定按钮）无条件调用 ElMessage.success/error ——
  // 此前只在 hasDelete 时导入，于是「没有删除动作但有弹窗」的产物在 vue-tsc 里
  // 报 `Cannot find name 'ElMessage'`（antdv 端是 `message`）：语法能过、类型不过。
  // import 动作的 handleImport 占位也发 ElMessage.warning，同样要导入。
  if (hasDelete) epImports.push('ElMessageBox', 'ElMessage')
  else if (hasDialog || config.actions.includes('import') || hasCustomActions || hasActionPlan) epImports.push('ElMessage')
  if (epImports.length > 0) {
    lines.push(buildElementImport(epImports, target))
  }
  // AN-14：TS 模式下给「表单项 / 按钮 / 列 / 表格选项」加类型注解。
  // 不加注解时数组字面量会被**放宽**成 `{ formtype: string }` / `{ type: string }`，
  // 赋给 `:form-item-list` / `:config-btn` 时在 vue-tsc 里报 TS2322 —— 产物语法正确、
  // 类型不正确。注解同时把拼错的键（如 `formtype` 写成 `formType`）变成类型错误。
  if (ts) {
    // `LayoutFormProps` 与上面四兄弟同理：`formLayoutProps` 里的 `layout.type`
    // （'tabs' | 'steps' | 'collapse'）在裸字面量里会被放宽成 `string`，赋给
    // `:layout-form-props` 时 TS2322 —— 只有注解能把联合类型收住。
    const typeNames = ['FormItemOption', 'BtnConfig', 'TableColumn', 'TableOptions']
    if (hasSfcFormLayout) typeNames.push('LayoutFormProps')
    lines.push(`import type { ${typeNames.join(', ')} } from '${esPlusPkg}'`)
  }
  lines.push(``)

  // Vue 2 模式：开始 defineComponent({ setup() {
  if (isVue2) {
    lines.push(`export default defineComponent({`)
    lines.push(`  setup() {`)
  }

  // TypeScript interface
  // AN-14：`reactive<QueryForm>` 的泛型必须与 interface 的**发射条件**一致 ——
  // 此前 interface 只在有查询字段时发射，而 reactive 的泛型无条件写，于是「无查询字段的
  // TS 产物」引用了一个不存在的类型（vue-tsc: Cannot find name 'QueryForm'）。
  const hasQueryFormType = ts && queryFields.length > 0
  if (hasQueryFormType) {
    lines.push(`interface QueryForm {`)
    lines.push(...buildModelTypeMembers(queryFields))
    lines.push(`}`)
    lines.push(``)
  }

  // Reactive state
  const modelInit = buildModelInitLiteral(queryFields)
  if (hasQueryFormType) {
    lines.push(`const queryForm = reactive<QueryForm>({ ${modelInit} })`)
  } else {
    lines.push(`const queryForm = reactive({ ${modelInit} })`)
  }
  lines.push(`const tableData = ref([])`)
  lines.push(`const tableRef = ref(null)`)
  // pageSizes 由 es-table 从 pagination 对象读取（component.vue: paginationConfig.pageSizes）。
  // 配置里声明了 pageSizes 就透传，避免静默丢弃用户的每页条数选项。
  const pageSizesPart = Array.isArray(config.pagination?.pageSizes) && config.pagination.pageSizes.length
    ? `, pageSizes: ${inlineJson(config.pagination.pageSizes)}`
    : ''
  lines.push(`const pagination = ref({ current: 1, pageSize: ${config.pagination?.pageSize || 10}, total: 0${pageSizesPart} })`)
  if (hasDialog) lines.push(`const dialog = useDialog()`)
  lines.push(``)

  // formItems —— 这段 JSON 会被内联进生成 SFC 的 <script> 块，必须用 inlineJson：
  // 用户可控的 label 里写 `</script>` 否则能提前闭合宿主 script 标签（见 codegen-escape.ts）。
  const formItemsJson = inlineJson(queryFields.map(f => buildFormItem(f, 'query', config.i18n)), 2)
  lines.push(...buildFormFaceRenderPlaceholderLines(config, '', { includeDialogs: false, dialect: 'js' }))
  lines.push(`const formItems${ts ? ': FormItemOption[]' : ''} = ${formItemsJson}`)
  if (hasSfcFormLayout) {
    // 与 schema 模式（EsCrudPage.formLayoutProps）等价：labelWidth 映射到按钮区 label 宽度；
    // `layout`（P1-3 分组容器）是同级键，原样透传。
    const layoutPart = sfcFormGroupLayout ? `, layout: ${inlineJson(sfcFormGroupLayout)}` : ''
    lines.push(
      `const formLayoutProps${ts ? ': LayoutFormProps' : ''} = { rowLayProps: { gutter: 16 }, formLayProps: ${inlineJson(sfcFormLayProps)}${layoutPart} }`,
    )
  }
  lines.push(``)

  // queryBtns
  lines.push(`const queryBtns${ts ? ': BtnConfig[]' : ''} = [`)
  lines.push(`  { name: '查询', type: 'primary', key: '${SPECIAL_BTN_KEYS.QUERY}', triggerEvent: true },`)
  lines.push(`  { name: '重置', key: '${SPECIAL_BTN_KEYS.RESET}', triggerEvent: true },`)
  // P1-2d：actionsDetail[key].confirm / permissionValue 也应用到 SFC 派生工具栏按钮（actionsDetail 优先于 permissions）。
  const detailBtnAttrs = (key: string): string => {
    const d = actionDetailAttrs(config, key)
    const perm = d.permissionValue ?? (config.permissions as Record<string, string | undefined> | undefined)?.[key]
    return `${perm ? `, permissionValue: ${q(perm)}` : ''}${d.confirm !== undefined ? `, confirm: ${JSON.stringify(d.confirm)}` : ''}`
  }
  if (config.actions.includes('add')) {
    lines.push(`  { name: '新增', type: 'primary', key: 'add', icon: 'Plus', click: () => openForm(${q(DIALOG_TITLES.add)})${detailBtnAttrs('add')} },`)
  }
  if (config.actions.includes('export')) {
    lines.push(`  { name: '导出', key: 'export', icon: 'Download', click: () => handleExport()${detailBtnAttrs('export')} },`)
  }
  if (config.actions.includes('import')) {
    lines.push(`  { name: '导入', key: 'import', icon: 'Upload', click: () => handleImport()${detailBtnAttrs('import')} },`)
  }
  lines.push(`]`)
  lines.push(``)

  // columns
  lines.push(`const columns${ts ? ': TableColumn[]' : ''} = [`)
  // AI-09 子项②：顶层 `expandConfig` 在此落到展开列。若 columns 里没有 `type:'expand'`
  // 列，前置一个（展开列与数据列正交，不破坏 columns 的 override 语义）。
  const hasExpandColSfc = ((config.columns ?? []) as Array<Record<string, unknown>>).some((c) => c.type === 'expand')
  if (config.expandConfig && !hasExpandColSfc) {
    pushSfcColumn({ type: 'expand', expandConfig: config.expandConfig }, lines, '  ', warnings)
  }
  if (config.columns && config.columns.length > 0) {
    // 显式列逃生数组（override 非 merge）：数据列的顺序/构成完全由 columns 决定，
    // `fields` 不再派生表格列。逐列递归发射（`groups` 多级表头自指）。操作列仍按
    // 下方 actionBtns 追加（与派生路径一致，schema 模式同语义）。
    //
    // 字段级源码扩展点（render/formatter）不是列结构的一部分，列 JSON 也表达不了，
    // 故仍按 prop 从 `fields` 认领并内联 —— 否则同一份配置加个 `columns` 就静默丢掉
    // 自定义单元格/格式化。被 columns 排除的 render 字段由入口告警点名（两种 mode 共用）。
    const extensionFields = new Map(
      tableFields
        .filter((f) => f.render || f.formatter)
        .map((f) => [f.prop, f] as const)
    )
    // 显式列只覆盖**结构**：字段级 dataOptions 作为数据缺省继承下来（schema 模式同口径）。
    const explicitColumns = attachFieldDataOptions(
      config.columns as Array<Record<string, unknown>>,
      tableFields
    )
    for (const c of explicitColumns) {
      const col = config.expandConfig && c.type === 'expand' ? { ...c, expandConfig: config.expandConfig } : c
      pushSfcColumn(col, lines, '  ', warnings, extensionFields)
    }
  } else {
    for (const f of tableFields) {
      const col = buildTableColumnSFC(f, config, warnings)
      lines.push(`  ${col},`)
    }
  }
  // operation column
  //
  // AN-22：sfc 模式此前无条件从 actions 派生操作列 —— `operationColumn:false`
  // （「隐藏操作列」）既不生效也**不告警**（上面的 ignoredInSfc 只登记 truthy 值），
  // 同一份 config 换 mode 就多出一列按钮。plan 把 `false` 落成 emit（抑制即语义），
  // 对象形态才落 downgrade（并在 ignoredInSfc 里点名）。
  const actionBtns =
    plan.entries.operationColumn.disposition === 'emit' && config.operationColumn === false
      ? []
      : buildActionBtns(config)
  if (actionBtns.length > 0) {
    lines.push(`  {`)
    lines.push(`    prop: '${OPERATION_COLUMN_PROP_SFC}',`)
    lines.push(`    label: '操作',`)
    lines.push(`    width: ${actionBtns.length * 80 + 20},`)
    lines.push(`    fixed: 'right',`)
    lines.push(`    btns: [`)
    for (const btn of actionBtns) {
      lines.push(`      ${btn},`)
    }
    lines.push(`    ]`)
    lines.push(`  }`)
  }
  lines.push(`]`)
  lines.push(``)

  // options
  const tOpts: TableOpts = (config.tableOptions || {}) as TableOpts
  lines.push(`const options${ts ? ': TableOptions' : ''} = {`)
  lines.push(`  border: ${tOpts.border !== false},`)
  lines.push(`  stripe: ${tOpts.stripe !== false},`)
  lines.push(`  highlightCurrentRow: ${tOpts.highlightCurrentRow !== false},`)
  // F3（W2.4）：`headerCellStyle` 一度在这里写死 `{ background: '#f5f7fa' }` ——
  // schema 模式尊重用户值，SFC 却把它静默换回默认值：同 config 换 mode 表头样式就变。
  // 现在与 schema 模式同口径：**只在用户给了时才发**，默认底色交给主题 CSS
  //（内联样式会压过宿主主题，暗色下表头成为唯一亮块）。
  if (tOpts.headerCellStyle) {
    lines.push(`  headerCellStyle: ${inlineJson(tOpts.headerCellStyle)},`)
  }
  lines.push(`  apiParams: { url: ${q(config.apiUrl)} },`)
  lines.push(`  rowkey: ${q(tOpts.rowkey || 'id')},`)
  if (tOpts.heightType) lines.push(`  heightType: ${q(tOpts.heightType)},`)
  if (tOpts.tabHeight) lines.push(`  tabHeight: ${numOrStr(tOpts.tabHeight)},`)
  // AI-30①：下列键**不得**寄生在 `if (tOpts.virtual)` 里。此前 `rowHeight`/`height` 被
  // 该分支门住 —— 于是「配了 height 但没开 virtual」的配置在 SFC 模式下**静默丢高度**
  // （schema 模式照发 `height: 400`，两模式产物不等价）。`height` 就是 el-table 自己的
  // `height` prop（与虚拟滚动无关），`rowHeight`/`estimatedRowHeight`/`overscanCount` 才
  // 是虚拟引擎的调优键 —— 但**发射**它们与开不开虚拟无关：运行时自会按引擎取用，
  // 生成器不该替宿主决定「这个值有没有意义」而把它丢掉（「发射而非静默丢弃」，同 AI-22）。
  if (tOpts.virtual) lines.push(`  virtual: true,`)
  if (tOpts.rowHeight) lines.push(`  rowHeight: ${tOpts.rowHeight},`)
  if (tOpts.height) lines.push(`  height: ${numOrStr(tOpts.height)},`)
  // AI-30②：这三键 schema 模式早已发射（见上方 tableOptions 构造），SFC 块漏了 —— 同 config
  // 换 mode 就丢键。逐键补上，形态与 schema 模式一致（数字直出、字符串经 q()）。
  if (tOpts.estimatedRowHeight) lines.push(`  estimatedRowHeight: ${tOpts.estimatedRowHeight},`)
  if (tOpts.overscanCount) lines.push(`  overscanCount: ${tOpts.overscanCount},`)
  if (tOpts.rowClassName) lines.push(`  rowClassName: ${q(tOpts.rowClassName)},`)
  if (tOpts.engine) lines.push(`  engine: ${q(tOpts.engine)},`)
  if (tOpts.multiSelect) lines.push(`  multiSelect: true,`)
  // 后端响应字段映射：SFC 的 options 是手搓块（非 JSON.stringify），逐键用 q() 转义
  // —— 与 schema 模式同等地「发射而非静默丢弃」（WS-5）。
  if (tOpts.configTableOut) {
    const cto = tOpts.configTableOut
    const ctoParts = (['total', 'tableData', 'pageSize', 'current'] as const)
      .filter((k) => cto[k])
      .map((k) => `${k}: ${q(cto[k])}`)
    if (ctoParts.length) lines.push(`  configTableOut: { ${ctoParts.join(', ')} },`)
  }
  // vxe 行内编辑开关（AI-09 子项④）→ options.editConfig。纯 JSON 数据（无函数值）→
  // 用既有 inlineJson() 序列化（转义 </script>，同 schema/formItems 的做法）。
  if (tOpts.editConfig) lines.push(`  editConfig: ${inlineJson(tOpts.editConfig)},`)
  // AI-22：与 schema 模式同等地「发射而非静默丢弃」这些 tableOptions 键（SFC 的 options
  // 是手搓块，字符串/数字经 q()/numOrStr() 转义；defaultSort 是纯 JSON → inlineJson）。
  if (tOpts.size) lines.push(`  size: ${q(tOpts.size)},`)
  if (tOpts.showHeader !== undefined) lines.push(`  showHeader: ${tOpts.showHeader},`)
  if (tOpts.emptyText) lines.push(`  emptyText: ${q(tOpts.emptyText)},`)
  if (tOpts.snIndex !== undefined) lines.push(`  snIndex: ${tOpts.snIndex},`)
  if (tOpts.leftText) lines.push(`  leftText: ${q(tOpts.leftText)},`)
  if (tOpts.cachePageSelection !== undefined) lines.push(`  cachePageSelection: ${tOpts.cachePageSelection},`)
  if (tOpts.defaultSort) lines.push(`  defaultSort: ${inlineJson(tOpts.defaultSort)},`)
  if (tOpts.sortParam !== undefined) lines.push(`  sortParam: ${inlineJson(tOpts.sortParam)},`)
  if (tOpts.refetchKeepPage !== undefined) lines.push(`  refetchKeepPage: ${tOpts.refetchKeepPage},`)
  if (tOpts.localPagination !== undefined) lines.push(`  localPagination: ${tOpts.localPagination},`)
  // 顶层 treeConfig（AI-09 子项③）+ tableOptions.treeConfig（AN-08）→ options.treeConfig。
  // 只有窄子集时保持既有的手搓逐键发射（产物逐字不变）；出现 vxe 富键时整体 inlineJson
  // （纯 JSON 数据，且转义 </script> —— 与 editConfig/defaultSort 同路）。
  const treeOpts = resolveTreeOptions(tOpts, config)
  if (treeOpts) {
    if (!tOpts.treeConfig) {
      const tcParts: string[] = []
      if (config.treeConfig?.childrenField) tcParts.push(`childrenField: ${q(config.treeConfig.childrenField)}`)
      if (config.treeConfig?.expandAll !== undefined) tcParts.push(`expandAll: ${config.treeConfig.expandAll}`)
      lines.push(`  treeConfig: { ${tcParts.join(', ')} },`)
    } else {
      lines.push(`  treeConfig: ${inlineJson(treeOpts)},`)
    }
  }
  // tableOptions.expandConfig（AN-08）：vxe 行展开开关，纯 JSON → inlineJson。
  if (tOpts.expandConfig) lines.push(`  expandConfig: ${inlineJson(tOpts.expandConfig)},`)
  // 顶层 mergeConfig（AI-23）→ options.mergeConfig。rowsBy 是字符串数组（纯 JSON）→ inlineJson 序列化。
  if (config.mergeConfig) {
    lines.push(`  mergeConfig: ${inlineJson({ rowsBy: config.mergeConfig.rowsBy })},`)
  }
  // vxe 一等公民（JSON 安全子集，AI-31）：布尔直出，对象 / 二维数组走 inlineJson。
  if (tOpts.showFooter !== undefined) lines.push(`  showFooter: ${tOpts.showFooter},`)
  if (tOpts.footerData) lines.push(`  footerData: ${inlineJson(tOpts.footerData)},`)
  if (tOpts.exportConfig !== undefined) lines.push(`  exportConfig: ${inlineJson(tOpts.exportConfig)},`)
  if (tOpts.toolbarConfig !== undefined) lines.push(`  toolbarConfig: ${inlineJson(tOpts.toolbarConfig)},`)
  if (tOpts.columnConfig) lines.push(`  columnConfig: ${inlineJson(tOpts.columnConfig)},`)
  if (tOpts.keepSource !== undefined) lines.push(`  keepSource: ${tOpts.keepSource},`)
  // vxe 一等公民 · 配置型（AI-31 Batch 2B）：对象走 inlineJson，`true` 也安全（JSON 字面量）。
  if (tOpts.keyboardConfig) lines.push(`  keyboardConfig: ${inlineJson(tOpts.keyboardConfig)},`)
  if (tOpts.mouseConfig) lines.push(`  mouseConfig: ${inlineJson(tOpts.mouseConfig)},`)
  if (tOpts.validConfig) lines.push(`  validConfig: ${inlineJson(tOpts.validConfig)},`)
  if (tOpts.seqConfig) lines.push(`  seqConfig: ${inlineJson(tOpts.seqConfig)},`)
  if (tOpts.printConfig !== undefined) lines.push(`  printConfig: ${inlineJson(tOpts.printConfig)},`)
  lines.push(`}`)

  // P1-2c：显式动作请求表 + 通用 runAction + 自定义动作 handleAction（与 IR / wrapper 同语义）
  if (hasActionPlan || hasDialog) {
    lines.push(``)
    lines.push(...buildActionRequestTableLines(actionPlan, ts, ''))
    lines.push(``)
    lines.push(...buildRunActionLines({ target, ts, indent: '', surface: 'sfc' }))
  }
  if (hasDialog) {
    // 标题 → 动作 key 的**显式映射**（生成期数据，不是 method 约定；i18n 切换不改 method）
    const dialogKeys = (['add', 'edit', 'view'] as const).filter((k) => config.actions.includes(k))
    lines.push(``)
    lines.push(
      `const DIALOG_ACTION_KEYS${ts ? ': Record<string, string>' : ''} = { ${dialogKeys
        .map((k) => `[${q(DIALOG_TITLES[k])}]: ${q(k)}`)
        .join(', ')} }`
    )
  }
  if (hasCustomActions) {
    lines.push(``)
    lines.push(`async function handleAction(key${ts ? ': string' : ''}, row${ts ? ': any' : ''} = {}, form${ts ? ': any' : ''} = row) {`)
    lines.push(`  return runAction(key, row, form)`)
    lines.push(`}`)
  }

  // delete handler（P1-2d：actionsDetail.delete.confirm —— 字符串改文案、false 跳过确认）
  if (hasDelete) {
    const delConfirm = actionDetailAttrs(config, 'delete').confirm
    lines.push(``)
    lines.push(`${delConfirm === false ? 'async ' : ''}function handleDelete(row${ts ? ': any' : ''}) {`)
    if (delConfirm === false) {
      lines.push(`  await runAction('delete', row, row, '删除成功', '删除失败')`)
    } else {
      lines.push(...buildDeleteConfirmBlock({
        target,
        indent: '  ',
        ...(typeof delConfirm === 'string' ? { content: delConfirm } : {}),
        bodyLines: [`await runAction('delete', row, row, '删除成功', '删除失败')`],
      }))
    }
    lines.push(`}`)
  }

  // export/import handlers
  if (config.actions.includes('export')) {
    lines.push(``)
    lines.push(`function handleExport() {`)
    // `as any` 必须跟着 `typescript` 走：JS 产物（`lang=""` / `lang="jsx"`）里的类型断言是**语法错**，
    // 且它是无条件发射的 —— 于是「`mode=sfc` + `actions` 含 export + typescript:false」这一类配置
    // 会静默产出编译不过的组件。由 `check:generator-fuzz`（属性式守卫）实测咬出：
    // 语料里恰好没有同时带 export 与 sfc 的用例，Tier A 编译腿因此一直是 100%。
    lines.push(
      `  window.open(\`${qBt(config.apiUrl)}/export?\${new URLSearchParams(queryForm${ts ? ' as any' : ''}).toString()}\`)`,
    )
    lines.push(`}`)
  }
  if (config.actions.includes('import')) {
    lines.push(``)
    lines.push(`function handleImport() {`)
    // 不能留空实现：按钮在、点击零反馈、告警也空 = 静默死按钮（与 AN-06② 的
    // wrapper 分支同一条纪律）。脚手架替宿主决定不了上传方式，但至少让「尚未实现」
    // 在界面上可见。
    lines.push(`  ElMessage.warning('导入尚未实现：请在 handleImport 中接入上传逻辑')`)
    lines.push(`}`)
  }

  // dialog form
  if (hasDialog) {
    lines.push(``)
    lines.push(`function openForm(title${ts ? ': string' : ''}, row${ts ? ': any' : ''} = {}) {`)
    const dialogModelInit = buildModelInitLiteral(formFields)
    // 当没有任何表单字段（全部 inForm:false）时 dialogModelInit 为空串，直接拼
    // `{ ${''}, ...row }` 会产出前导逗号 `reactive({ , ...row })` —— JS 语法错。
    // filter(Boolean) 剔除空段，保证 `reactive({ ...row })` 恒合法。
    const formInit = [dialogModelInit, '...row'].filter(Boolean).join(', ')
    lines.push(`  const formData = reactive({ ${formInit} })`)
    lines.push(`  const isView = title === ${q(DIALOG_TITLES.view)}`)
    lines.push(``)

    const dialogFormItemsJson = inlineJson(formFields.map(f => buildFormItem(f, 'form', config.i18n)), 4)
    lines.push(`  const dialogFormItems${ts ? ': FormItemOption[]' : ''} = ${dialogFormItemsJson}`)
    lines.push(``)

    lines.push(`  dialog({`)
    lines.push(`    title,`)
    lines.push(`    width: '560px',`)
    lines.push(`    render: (h, { registerRef }) => (`)
    lines.push(`      <EsForm`)
    lines.push(`        ref={el => el && registerRef('form', el)}`)
    lines.push(`        model={formData}`)
    lines.push(`        formItemList={dialogFormItems}`)
    lines.push(`        layoutFormProps={{ formLayProps: { labelWidth: '100px', isBtnHidden: true } }}`)
    lines.push(`      />`)
    lines.push(`    ),`)
    lines.push(`    configBtn: isView ? [`)
    lines.push(`      { name: '关闭', click: (_, { close }) => close() }`)
    lines.push(`    ] : [`)
    lines.push(`      { name: '取消', click: (_, { close }) => close() },`)
    lines.push(`      { name: '确定', type: 'primary', click: async (_, { close, getRefs }) => {`)
    lines.push(`        try {`)
    lines.push(`          await getRefs('form')?.validate()`)
    lines.push(`        } catch {`)
    lines.push(`          return // 表单校验未通过：用户需修正，静默中止`)
    lines.push(`        }`)
    lines.push(`        const actionKey = DIALOG_ACTION_KEYS[title] || ''`)
    lines.push(`        const ok = await runAction(actionKey, row, formData, title + '成功', title + '失败')`)
    lines.push(`        if (ok) close()`)
    lines.push(`      }}`)
    lines.push(`    ]`)
    lines.push(`  })`)
    lines.push(`}`)
  }

  // Vue 2 模式：闭合 setup() 并把所有顶层声明 return 出去
  if (isVue2) {
    const exposedNames: string[] = ['queryForm', 'formItems', 'queryBtns', 'tableRef', 'tableData', 'pagination', 'columns', 'options']
    // setup() 没 return 的名字在模板里**不可见**：`:layout-form-props="formLayoutProps"`
    // 会报 TS2339（Property 'formLayoutProps' does not exist on …），运行时则是静默 undefined。
    if (hasSfcFormLayout) exposedNames.push('formLayoutProps')
    if (hasDialog) exposedNames.push('dialog', 'openForm')
    if (hasDelete) exposedNames.push('handleDelete')
    if (config.actions.includes('export')) exposedNames.push('handleExport')
    if (config.actions.includes('import')) exposedNames.push('handleImport')
    if (hasCustomActions) exposedNames.push('handleAction')
    lines.push(``)
    lines.push(`    return { ${exposedNames.join(', ')} }`)
    lines.push(`  }`)
    lines.push(`})`)

    // 给 setup 体内的语句加 4 空格缩进（除 export default 之前的 import / 模板部分）
    // 此处不做缩进改写，因为模板字符串生成时 setup() 体本身不带缩进，
    // Vue 2 setup() 中的代码缩进等价于 Vue 3 顶层代码——babel/typescript 不强制缩进，
    // 仅风格上略不一致，保留原样以减少改造面。
  }

  if (!isVue2 && hasCustomActions) {
    lines.push(``)
    lines.push(`defineExpose({ handleAction })`)
  }

  lines.push(`</script>`)

  let code = lines.join('\n')

  // 目标 UI 库命名替换：ElMessage/ElMessageBox/ElTag → 对应命名
  // （antdv 的 ElMessageBox 结构差异已由 buildDeleteConfirmBlock 处理，此处仅收尾标识符）
  code = rewriteElementUsage(code, target, userSourceSegments(config))

  const summary = [
    `Generated full SFC (structured mode, target=${target}):`,
    `- ${queryFields.length} query fields, ${tableFields.length} table columns, ${formFields.length} dialog fields`,
    `- Actions: ${config.actions.join(', ')}`,
    `- API: ${config.apiUrl}`,
    config.typescript ? '- TypeScript enabled' : '',
    config.permissions ? '- Permissions configured' : '',
    isVue2
      ? '- Target: Vue 2 + Element UI (@es-plus/vue2). JSX render needs @vue/babel-preset-jsx.'
      : target === 'antdv'
        ? '- Target: Vue 3 + Ant Design Vue (@es-plus/adapter-antdv)'
        : '- Target: Vue 3 + Element Plus (@es-plus/vue3)',
  ].filter(Boolean).join('\n')

  return { code, summary, warnings }
}

/**
 * P1-2c：显式动作请求表（来自 `planActionRequests` —— 与 IR `data.write` 同一份解析）。
 * 生成物不再按 `key === 'add'` / `title === '新增'` 推导 method/url：method/url/body/onSuccess 全是数据。
 */
function buildActionRequestTableLines(plan: ActionRequestPlan, ts: boolean, indent: string): string[] {
  const keys = Object.keys(plan.entries).sort()
  if (!keys.length) return []
  const out: string[] = []
  out.push(`${indent}// P1-2c：显式动作请求表（actionsDetail 或旧约定回退；与 IR data.write 同源；method/url 不按 key/title 约定推导）`)
  out.push(`${indent}const ACTION_REQUESTS${ts ? ': Record<string, any>' : ''} = {`)
  for (const key of keys) {
    const spec = plan.entries[key]
    const fields = [`method: ${q(spec.method)}`, `url: ${q(spec.url)}`]
    if (spec.body !== undefined) {
      fields.push(`body: ${typeof spec.body === 'string' ? q(spec.body) : inlineJson(spec.body)}`)
    }
    if (spec.onSuccess !== undefined) fields.push(`onSuccess: ${q(spec.onSuccess)}`)
    out.push(`${indent}  ${q(key)}: { ${fields.join(', ')} },`)
  }
  out.push(`${indent}}`)
  return out
}

/**
 * P1-2c：通用动作执行器（生成 wrapper / SFC 共用）。
 *
 *   ACTION_REQUESTS[key] → 解析 `:param`（row 优先、form 回落）→ body（form/row/字段映射）→
 *   httpRequest → 成功提示 → onSuccess（refresh 保留页码 / reload 回第 1 页 / patch-row 就地合并 / none）→ 失败提示。
 * 语义与 `:ir` 的 `runCrudIrWrite` 对齐（URL 参数 row 优先、映射缺值报错、写后刷新语义）。
 */
function buildRunActionLines(opts: {
  target: TargetFramework
  ts: boolean
  indent: string
  surface: 'wrapper' | 'sfc'
}): string[] {
  const { target, ts, indent, surface } = opts
  const isVue2 = target === 'vue2'
  const refreshLine =
    surface === 'sfc'
      ? `tableRef.value?.refresh ? tableRef.value.refresh() : tableRef.value?.httpRequestInstance?.()`
      : isVue2
        ? `crudRef.value && crudRef.value.refresh && crudRef.value.refresh()`
        : `crudRef.value?.refresh?.()`
  const reloadLines =
    surface === 'sfc'
      ? [`tableRef.value?.httpRequestInstance?.()`]
      : isVue2
        ? [
            `const tableRef = crudRef.value && crudRef.value.tableRef`,
            `const table = tableRef && tableRef.value ? tableRef.value : tableRef`,
            `if (table && table.httpRequestInstance) table.httpRequestInstance()`,
          ]
        : [
            `const tableRef = crudRef.value?.tableRef`,
            `const table = tableRef?.value ?? tableRef`,
            `table?.httpRequestInstance?.()`,
          ]
  const t = (type: string): string => (ts ? type : '')
  const out: string[] = []
  out.push(`${indent}async function runAction(key${t(': string')}, row${t(': any')}, form${t(': any')}, successText${t(': string')} = '操作成功', errorText${t(': string')} = '操作失败') {`)
  out.push(`${indent}  const req = ACTION_REQUESTS[key]`)
  out.push(`${indent}  if (!req) return false`)
  out.push(`${indent}  try {`)
  out.push(`${indent}    const url = req.url.replace(/:([A-Za-z_$][\\w$]*)/g, (_m${t(': string')}, name${t(': string')}) => {`)
  out.push(`${indent}      let value = (row || {})[name]`)
  out.push(`${indent}      if (value === undefined || value === null || value === '') value = (form || {})[name]`)
  out.push(`${indent}      if (value === undefined || value === null) throw new Error('请求 URL 的 :' + name + ' 无法从 row/form 解析')`)
  out.push(`${indent}      return encodeURIComponent(String(value))`)
  out.push(`${indent}    })`)
  out.push(`${indent}    let data${t(': any')}`)
  out.push(`${indent}    if (req.body === 'form') data = form`)
  out.push(`${indent}    else if (req.body === 'row') data = row`)
  out.push(`${indent}    else if (req.body) {`)
  out.push(`${indent}      data = {}`)
  out.push(`${indent}      for (const [field, expr] of Object.entries(req.body)) {`)
  out.push(`${indent}        const parts = String(expr).split('.')`)
  out.push(`${indent}        const src = parts[0] === 'row' ? row : form`)
  out.push(`${indent}        if (!src || src[parts[1]] === undefined) throw new Error('请求体映射 ' + field + ' 取不到值：' + expr)`)
  out.push(`${indent}        data[field] = src[parts[1]]`)
  out.push(`${indent}      }`)
  out.push(`${indent}    }`)
  out.push(`${indent}    const res = await httpRequest({ url, method: req.method, ...(data !== undefined ? { data } : {}) })`)
  out.push(`${indent}    ElMessage.success(successText)`)
  out.push(`${indent}    const mode = req.onSuccess || 'refresh'`)
  out.push(`${indent}    if (mode === 'reload') {`)
  for (const l of reloadLines) out.push(`${indent}      ${l}`)
  out.push(`${indent}    } else if (mode === 'patch-row') {`)
  out.push(`${indent}      const patch = form && Object.keys(form).length ? form : res && typeof res === 'object' ? res : {}`)
  out.push(`${indent}      if (row && typeof row === 'object') Object.assign(row, patch)`)
  out.push(`${indent}    } else if (mode !== 'none') {`)
  out.push(`${indent}      ${refreshLine}`)
  out.push(`${indent}    }`)
  out.push(`${indent}    return true`)
  out.push(`${indent}  } catch {`)
  out.push(`${indent}    ElMessage.error(errorText)`)
  out.push(`${indent}    return false`)
  out.push(`${indent}  }`)
  out.push(`${indent}}`)
  return out
}

function buildSchemaWrapper(config: StructuredCrudConfig, _hasDelete: boolean, _hasDialog: boolean, renderFields: FieldConfig[], target: TargetFramework): string {
  const ts = config.typescript
  const isVue2 = target === 'vue2'
  const esPlusPkg = getEsPlusPackageName(target)
  const tOpts: TableOpts = (config.tableOptions || {}) as TableOpts
  const plan = planActionRequests(config)
  // P1-2c：删除事件按解析出的写请求表绑定（actionsDetail.delete 显式声明时即使 actions 不含 delete 也能生效）
  const hasDelete = Boolean(plan.entries.delete)
  const lines: string[] = []

  lines.push(`<template>`)
  lines.push(`  <es-crud-page`)
  lines.push(`    ref="crudRef"`)
  lines.push(`    :schema="pageSchema"`)
  lines.push(`    :http-request="fetchData"`)
  if (hasDelete) lines.push(`    @delete="handleDelete"`)
  lines.push(`    @dialog-open="handleDialogOpen"`)
  lines.push(`    @btn-click="handleBtnClick"`)
  lines.push(`  >`)
  if (renderFields.length > 0) {
    for (const f of renderFields) {
      // Vue 2.6+ scoped slot 在模板中也用 #name="..."，与 Vue 3 写法兼容
      lines.push(...buildExtensionPointSlotLines(f, target))
    }
  }
  lines.push(...buildFormFaceRenderPlaceholderLines(config, '    ', { includeDialogs: true }))
  lines.push(`  </es-crud-page>`)
  lines.push(`</template>`)
  lines.push(``)

  // Script 头：Vue 3 用 <script setup>，Vue 2 用 defineComponent
  if (isVue2) {
    lines.push(ts ? `<script lang="ts">` : `<script>`)
    lines.push(`import { defineComponent, ref } from 'vue'`)
  } else {
    lines.push(ts ? `<script setup lang="ts">` : `<script setup>`)
    lines.push(`import { ref } from 'vue'`)
  }

  const epImports: string[] = []
  if (hasDelete) epImports.push('ElMessageBox', 'ElMessage')
  else epImports.push('ElMessage')
  lines.push(buildElementImport([...new Set(epImports)], target))

  // 全局 HTTP 请求自由函数（方案B）：fetchData / 增删改共用同一请求实例
  lines.push(`import { httpRequest } from '${esPlusPkg}'`)
  lines.push(`import { pageSchema } from './schema'`)
  lines.push(``)

  // Vue 2: 包一层 defineComponent
  if (isVue2) {
    lines.push(`export default defineComponent({`)
    lines.push(`  setup() {`)
  }

  // 共享业务体（Vue 2 / Vue 3 一致；命名差异通过最终的字符串替换处理）
  const indent = isVue2 ? '    ' : ''
  const body: string[] = []
  body.push(`${indent}const crudRef = ref(null)`)
  // P1-1c：弹窗表单可能不含 rowkey 字段（如 edit 弹窗只放业务字段）；@dialog-open 捕获打开时的行，
  // 写请求 URL 的 rowkey 先取 data[rowkey]，缺失时回落到该行 —— 否则生成物会 PUT /api/x/undefined。
  body.push(`${indent}const dialogRows${ts ? ': Record<string, any>' : ''} = {}`)
  body.push(``)
  body.push(`${indent}function handleDialogOpen(key${ts ? ': string' : ''}, row${ts ? ': any' : ''}) {`)
  body.push(`${indent}  if (row) dialogRows[key] = row`)
  body.push(`${indent}  else delete dialogRows[key]`)
  body.push(`${indent}}`)
  body.push(``)
  body.push(`${indent}async function fetchData(params${ts ? ': any' : ''}) {`)
  body.push(`${indent}  const res = await httpRequest({`)
  body.push(`${indent}    url: ${q(config.apiUrl)},`)
  body.push(`${indent}    method: 'GET',`)
  body.push(`${indent}    params: { ...params.formParams, pageIndex: params.pageIndex, pageSize: params.pageSize }`)
  body.push(`${indent}  })`)
  body.push(`${indent}  return res`)
  body.push(`${indent}}`)

  // P1-2c：显式动作请求表 + 通用 runAction（替换 key/title 约定）
  if (Object.keys(plan.entries).length > 0) {
    body.push(``)
    body.push(...buildActionRequestTableLines(plan, ts, indent))
    body.push(``)
    body.push(...buildRunActionLines({ target, ts, indent, surface: 'wrapper' }))
  }

  if (hasDelete) {
    const delConfirm = actionDetailAttrs(config, 'delete').confirm
    body.push(``)
    body.push(`${indent}${delConfirm === false ? 'async ' : ''}function handleDelete(row${ts ? ': any' : ''}) {`)
    if (delConfirm === false) {
      body.push(`${indent}  await runAction('delete', row, row, '删除成功', '删除失败')`)
    } else {
      body.push(...buildDeleteConfirmBlock({
        target,
        indent: `${indent}  `,
        ...(typeof delConfirm === 'string' ? { content: delConfirm } : {}),
        bodyLines: [`await runAction('delete', row, row, '删除成功', '删除失败')`],
      }))
    }
    body.push(`${indent}}`)
  }

  body.push(``)
  body.push(`${indent}function handleBtnClick(key${ts ? ': string' : ''}, data${ts ? ': any' : ''}) {`)
  if (config.actions.includes('add') && plan.entries.add) {
    body.push(`${indent}  if (key === '${CRUD_PAGE_BTN_CLICK_KEYS.ADD_CONFIRM}') {`)
    body.push(`${indent}    runAction('add', {}, data || {}, '新增成功', '新增失败')`)
    body.push(`${indent}    return`)
    body.push(`${indent}  }`)
  }
  if (config.actions.includes('edit') && plan.entries.edit) {
    body.push(`${indent}  if (key === '${CRUD_PAGE_BTN_CLICK_KEYS.EDIT_CONFIRM}') {`)
    body.push(`${indent}    const row = dialogRows.edit || (data && typeof data === 'object' ? data : {})`)
    body.push(`${indent}    runAction('edit', row, data || {}, '编辑成功', '编辑失败')`)
    body.push(`${indent}    return`)
    body.push(`${indent}  }`)
  }
  // 非弹窗动作：legacy 模式下 EsCrudPage 仍按 `actions` 派生「导出/导入」按钮并
  // emit `btn-click`（vue3 es-crud-page.vue handleToolbarBtnClick 同时 emit('export')
  // 与 emit('btn-click','export')），但本 wrapper 此前只处理两个 confirm 键 ——
  // 两个按钮都渲染得出来、点下去零反应、且没有任何告警。与 buildSchemaWrapperNew
  // 的同一段对齐：导出真的发请求，导入给出显式未实现提示。
  if (config.actions.includes('export')) {
    body.push(`${indent}  if (key === 'export') {`)
    body.push(
      `${indent}    window.open(\`${qBt(config.apiUrl)}/export?\${new URLSearchParams(data || {}).toString()}\`)`,
    )
    body.push(`${indent}  }`)
  }
  if (config.actions.includes('import')) {
    body.push(`${indent}  if (key === 'import') {`)
    body.push(`${indent}    ElMessage.warning('导入尚未实现：请在 handleBtnClick 中接入上传逻辑')`)
    body.push(`${indent}  }`)
  }
  // P1-2c：自定义动作（行/工具栏按钮以 key 触发；legacy 模式按钮面由 actions 派生，一般无自定义键）
  for (const key of plan.customKeys) {
    body.push(`${indent}  if (key === ${q(key)}) {`)
    body.push(`${indent}    const payloadRow = data && typeof data === 'object' ? data : {}`)
    body.push(`${indent}    runAction(${q(key)}, payloadRow, payloadRow)`)
    body.push(`${indent}    return`)
    body.push(`${indent}  }`)
  }
  body.push(`${indent}}`)

  lines.push(...body)

  if (isVue2) {
    // AN-14：`pageSchema` 是从 './schema' import 进来的**绑定**，Vue 2 的 template
    // 只能解析 setup() 的返回值 —— 不 return 就取不到，`:schema="pageSchema"` 会静默
    // 变成 undefined（页面空表、无任何报错）。vue-tsc 把它报成
    // `TS2339: Property 'pageSchema' does not exist on type 'CreateComponentPublicInstance…'`。
    const exposed = ['crudRef', 'fetchData', 'handleDialogOpen', 'handleBtnClick', 'pageSchema']
    if (hasDelete) exposed.splice(2, 0, 'handleDelete')
    lines.push(``)
    lines.push(`    return { ${exposed.join(', ')} }`)
    lines.push(`  }`)
    lines.push(`})`)
  }

  lines.push(`</script>`)

  let code = lines.join('\n')
  // 目标 UI 库命名替换（antdv 的 ElMessageBox 结构差异已由 buildDeleteConfirmBlock 处理）
  code = rewriteElementUsage(code, target, userSourceSegments(config))
  return code
}

function buildSchemaWrapperNew(config: StructuredCrudConfig, renderFields: FieldConfig[], warnings: string[], target: TargetFramework): string {
  const ts = config.typescript
  const isVue2 = target === 'vue2'
  const esPlusPkg = getEsPlusPackageName(target)
  const tOpts: TableOpts = (config.tableOptions || {}) as TableOpts
  const lines: string[] = []
  const plan = planActionRequests(config)
  // P1-2c：删除/弹窗/自定义动作都按解析出的写请求表绑定（actionsDetail 显式声明时不再依赖 actions 约定）
  const hasDelete = Boolean(plan.entries.delete)
  const dialogs = config.dialogs || {}
  const customRenderDialogs = Object.entries(dialogs).filter(([, d]) => d.hasCustomRender)

  // AN-06②：`import` 在 wrapper 里只有「明确提示未实现」的占位分支（见 handleBtnClick）。
  // 生成期就要说清楚，免得宿主以为脚手架已经接了上传。
  if (config.actions.includes('import')) {
    warnings.push(
      'actions 含 "import"：生成的 wrapper 不含上传实现，点击「导入」只会提示「导入尚未实现」——请在 handleBtnClick 中接入上传/IPC 逻辑。'
    )
  }

  lines.push(`<template>`)
  lines.push(`  <es-crud-page`)
  lines.push(`    ref="crudRef"`)
  lines.push(`    :schema="pageSchema"`)
  lines.push(`    :http-request="fetchData"`)
  if (hasDelete) lines.push(`    @delete="handleDelete"`)
  lines.push(`    @dialog-confirm="handleDialogConfirm"`)
  lines.push(`    @dialog-open="handleDialogOpen"`)
  lines.push(`    @btn-click="handleBtnClick"`)
  lines.push(`  >`)
  if (renderFields.length > 0) {
    for (const f of renderFields) {
      lines.push(...buildExtensionPointSlotLines(f, target))
    }
  }
  lines.push(...buildFormFaceRenderPlaceholderLines(config, '    ', { includeDialogs: true }))
  lines.push(`  </es-crud-page>`)
  lines.push(`</template>`)
  lines.push(``)

  // Script 头：Vue 3 用 <script setup>，Vue 2 用 defineComponent + setup()
  if (isVue2) {
    lines.push(ts ? `<script lang="ts">` : `<script>`)
    lines.push(`import { defineComponent, ref } from 'vue'`)
  } else {
    lines.push(ts ? `<script setup lang="ts">` : `<script setup>`)
    lines.push(`import { ref } from 'vue'`)
  }

  const epImports: string[] = []
  if (hasDelete) epImports.push('ElMessageBox', 'ElMessage')
  else epImports.push('ElMessage')
  // 使用 buildElementImport 自动适配命名（ElMessage → Message 等）和包名
  lines.push(buildElementImport([...new Set(epImports)], target))
  // 全局 HTTP 请求自由函数（方案B）：fetchData / 弹窗确认 / 删除共用同一请求实例
  lines.push(`import { httpRequest } from '${esPlusPkg}'`)
  lines.push(`import { pageSchema } from './schema'`)
  lines.push(``)

  // Vue 2: 包一层 defineComponent({ setup() {
  if (isVue2) {
    lines.push(`export default defineComponent({`)
    lines.push(`  setup() {`)
  }

  // 业务体：Vue 2 模式下整体加 4 空格缩进作为 setup() 函数体内容
  // 命名差异（ElMessageBox/ElMessage）通过末尾的字符串替换处理
  const indent = isVue2 ? '    ' : ''
  const refreshExpr = isVue2 ? 'crudRef.value && crudRef.value.refresh && crudRef.value.refresh()' : 'crudRef.value?.refresh()'
  const body: string[] = []

  body.push(`${indent}const crudRef = ref(null)`)
  // P1-1c：弹窗表单可能不含 rowkey 字段（如 edit 弹窗只放业务字段）；@dialog-open 捕获打开时的行，
  // 写请求 URL 的 rowkey 先取 data[rowkey]，缺失时回落到该行 —— 否则生成物会 PUT /api/x/undefined。
  body.push(`${indent}const dialogRows = {}`)
  body.push(``)
  body.push(`${indent}function handleDialogOpen(key${ts ? ': string' : ''}, row${ts ? ': any' : ''}) {`)
  body.push(`${indent}  if (row) dialogRows[key] = row`)
  body.push(`${indent}  else delete dialogRows[key]`)
  body.push(`${indent}}`)
  body.push(``)

  // fetchData
  body.push(`${indent}async function fetchData(params${ts ? ': any' : ''}) {`)
  body.push(`${indent}  const res = await httpRequest({`)
  body.push(`${indent}    url: ${q(config.apiUrl)},`)
  body.push(`${indent}    method: 'GET',`)
  body.push(`${indent}    params: { ...params.formParams, pageIndex: params.pageIndex, pageSize: params.pageSize }`)
  body.push(`${indent}  })`)
  body.push(`${indent}  return res`)
  body.push(`${indent}}`)

  // P1-2c：显式动作请求表 + 通用 runAction（替换 key/title 约定）
  if (Object.keys(plan.entries).length > 0) {
    body.push(``)
    body.push(...buildActionRequestTableLines(plan, ts, indent))
    body.push(``)
    body.push(...buildRunActionLines({ target, ts, indent, surface: 'wrapper' }))
  }

  // delete handler
  if (hasDelete) {
    const delConfirm = actionDetailAttrs(config, 'delete').confirm
    body.push(``)
    body.push(`${indent}${delConfirm === false ? 'async ' : ''}function handleDelete(row${ts ? ': any' : ''}) {`)
    if (delConfirm === false) {
      body.push(`${indent}  await runAction('delete', row, row, '删除成功', '删除失败')`)
    } else {
      body.push(...buildDeleteConfirmBlock({
        target,
        indent: `${indent}  `,
        ...(typeof delConfirm === 'string' ? { content: delConfirm } : {}),
        bodyLines: [`await runAction('delete', row, row, '删除成功', '删除失败')`],
      }))
    }
    body.push(`${indent}}`)
  }

  // dialog-confirm handler（P1-2c：按键查 ACTION_REQUESTS 表；method/url 不再按 key 约定推导）
  body.push(``)
  body.push(`${indent}function handleDialogConfirm(dialogKey${ts ? ': string' : ''}, data${ts ? ': any' : ''}) {`)
  const dialogEntries = Object.entries(dialogs).filter(([, d]) => !d.hasCustomRender)
  for (const [key] of dialogEntries) {
    // view 只读弹窗 + 未解析出写请求的键（如仅 hasCustomRender）不发写请求。
    if (!plan.entries[key]) continue
    body.push(`${indent}  if (dialogKey === ${q(key)}) {`)
    // @dialog-open 捕获的行兜底（弹窗表单不含 rowkey 时 URL 参数仍可解析；runAction 的 row 优先）
    body.push(`${indent}    runAction(${q(key)}, dialogRows[dialogKey] || {}, data || {})`)
    body.push(`${indent}    return`)
    body.push(`${indent}  }`)
  }
  body.push(`${indent}}`)

  // btn-click handler (for non-dialog actions like export)
  body.push(``)
  body.push(`${indent}function handleBtnClick(key${ts ? ': string' : ''}, payload${ts ? '?: any' : ''}) {`)
  if (config.actions.includes('export')) {
    body.push(`${indent}  if (key === 'export') {`)
    body.push(`${indent}    window.open(\`${qBt(config.apiUrl)}/export?\${new URLSearchParams(payload || {}).toString()}\`)`)
    body.push(`${indent}  }`)
  }
  if (config.actions.includes('import')) {
    // AN-06②：`import` 此前在 wrapper 里**没有任何分支** —— 按钮渲染出来了、点击
    // 静默无反应（`handleImport` 是 legacy 分支的函数，新模式根本没有它）。
    // 生成的脚手架无法替宿主决定上传方式（表单上传 / OSS / 分片），故给出显式提示，
    // 让「未实现」在界面上可见，而不是一个死按钮。
    body.push(`${indent}  if (key === 'import') {`)
    body.push(`${indent}    ElMessage.warning('导入尚未实现：请在 handleBtnClick 中接入上传逻辑')`)
    body.push(`${indent}  }`)
  }
  // P1-2c：自定义动作（actionsDetail.approve 等）—— 行/工具栏按钮以 key 触发，row/form 都取 payload
  //（行按钮 payload=row；工具栏按钮 payload=查询模型）；delete 由 @delete 处理，不在此重复执行。
  for (const key of plan.customKeys) {
    body.push(`${indent}  if (key === ${q(key)}) {`)
    body.push(`${indent}    const payloadRow = payload && typeof payload === 'object' ? payload : {}`)
    body.push(`${indent}    runAction(${q(key)}, payloadRow, payloadRow)`)
    body.push(`${indent}    return`)
    body.push(`${indent}  }`)
  }
  body.push(`${indent}}`)

  // Custom render dialog placeholders
  if (customRenderDialogs.length > 0) {
    body.push(``)
    body.push(`${indent}// Custom render dialogs — implement in pageSchema.dialogs[key].render`)
    for (const [key] of customRenderDialogs) {
      body.push(`${indent}// Dialog "${sanitizeForComment(key)}" uses custom render — configure in schema or override via openDialog`)
    }
  }

  lines.push(...body)

  // Vue 2: 闭合 setup() 并把所有顶层声明 return 出去
  if (isVue2) {
    // AN-14：同 buildSchemaWrapper —— pageSchema 必须经 setup() 返回才进得了模板作用域。
    const exposed = ['crudRef', 'fetchData', 'handleDialogConfirm', 'handleDialogOpen', 'handleBtnClick', 'pageSchema']
    if (hasDelete) exposed.splice(2, 0, 'handleDelete')
    lines.push(``)
    lines.push(`    return { ${exposed.join(', ')} }`)
    lines.push(`  }`)
    lines.push(`})`)
  }

  lines.push(`</script>`)

  let code = lines.join('\n')
  // 目标 UI 库命名替换（antdv 的 ElMessageBox 结构差异已由 buildDeleteConfirmBlock 处理）
  code = rewriteElementUsage(code, target, userSourceSegments(config))
  return code
}

/**
 * 表单面的 render（AI-31①）。`buildFormItem` 此前**没有** render 分支 —— 文档站 demo 07/13
 * 「表单里的 render」经 AI 入口声明后，schema / SFC 两种模式下都**静默**退化成默认控件。
 *
 * 判定只收「**表格面够不着**的 render」：`inTable === false` 且参与查询/表单面，以及弹窗
 * `formItems` 自带的 render。`FieldConfig.render` 是**单一**字段级扩展点，而表格列在用它
 * （15 个 render 语料皆是）时其源码本就是单元格签名 `(_, { row })`，把它顺带喂给表单控件
 * 是**语义错位** —— 那些字段既不告警也不发射，正是本节只收「表格面够不着」的原因。
 *
 * 为什么只标记不发射（源码论证，非「偷懒」）：两条独立的硬事实各自都足以否决「注入」——
 *   1. **载体不够**：两种模式的表单项都是 **JSON 数据**（schema 的 `pageSchema.formItems`、
 *      SFC 内联的 `const formItems` / `const dialogFormItems`），JSON 载不动函数。
 *   2. **签名与调用点都不对**：即使硬塞进去也不会被调用。`es-form.vue` 的 `RenderDomForm`
 *      调用约定是 `props.render?.(h, model, { row, index })`（`es-form.vue:678`），与表格
 *      单元格的 `(h, { row })` 不同形；更关键的是它**只在 `v-else` 分支被读**
 *      （`es-form.vue:16-21`：有 `formtype` 走 `formInputComponents(item)`，无 `formtype` 才
 *      用 `item.render`），而 `buildFormItem` **恒**写 `formtype`（`:1127`）。即注入的 render
 *      是一段**永不可达**的死代码 —— 那才是真正的「假修复」。
 * 故与本文件 `formatter` 的降级同规：发含源码的告警 + 在产物里落 `TODO(es-plus)` 注释占位
 * —— **标记而非丢弃**。手工接线时需同时**去掉该项的 `formtype`**，render 才会被 `es-form` 调用。
 */
function collectFormFaceRenderFields(
  config: StructuredCrudConfig,
  opts: { includeDialogs?: boolean } = {}
): FieldConfig[] {
  const out: FieldConfig[] = []
  const seen = new Set<string>()
  const add = (f: FieldConfig | undefined) => {
    if (f && f.render && f.prop && !seen.has(f.prop)) {
      seen.add(f.prop)
      out.push(f)
    }
  }
  for (const f of config.fields) {
    if (f.inTable === false && (f.inQuery !== false || f.inForm !== false)) add(f)
  }
  // 新式 dialogs 的 formItems：**schema 模式**要收（弹窗表单项在 schema 里同样载不动函数）；
  // **SFC 模式**不收 —— 那里整个 dialogs 已被 ignoredInSfc 整体告警（见 generateSFC），
  // 再报一次表单面的 render 只会重复同一件事。
  if (opts.includeDialogs) {
    for (const d of Object.values(config.dialogs ?? {})) {
      for (const f of (d as { formItems?: FieldConfig[] }).formItems ?? []) add(f)
    }
  }
  return out
}

/** 表单面 render 的降级告警文案（无此类字段则 null）；两种模式共用，避免各写一份而分叉。 */
function formFaceRenderWarning(
  config: StructuredCrudConfig,
  opts: { includeDialogs?: boolean } = {}
): string | null {
  const fields = collectFormFaceRenderFields(config, opts)
  if (!fields.length) return null
  const hints = fields.map((f) => `"${f.prop}": ${sanitizeForComment(String(f.render))}`).join('; ')
  return (
    `A form-item render function cannot be inlined (form items are serialized as JSON data in both modes, and the form-control render signature differs from a table cell's). ` +
    `Fields [${fields.map((f) => f.prop).join(', ')}] will fall back to the default control; a \`TODO(es-plus)\` marker is written into the generated SFC. ` +
    `Original renders: ${hints}. The requirement is marked, not silently dropped.`
  )
}

/** 上述标记在产物里的落点：纯注释，零运行时面。`dialect` 决定注释语法（模板 vs `<script>`）。 */
function buildFormFaceRenderPlaceholderLines(
  config: StructuredCrudConfig,
  indent: string,
  opts: { includeDialogs?: boolean; dialect?: 'html' | 'js' } = {}
): string[] {
  const fields = collectFormFaceRenderFields(config, opts)
  if (!fields.length) return []
  const js = opts.dialect === 'js'
  const head = js ? '//' : '<!--'
  const tail = js ? '' : ' -->'
  const lines = [`${indent}${head} TODO(es-plus): form-item render requested but not emittable (AI-31①) — wire these in a wrapper (drop the item's \`formtype\`, es-form only calls item.render when formtype is absent):${tail}`]
  for (const f of fields) {
    lines.push(`${indent}${head}   "${sanitizeForComment(String(f.prop))}": ${sanitizeForComment(String(f.render))}${tail}`)
  }
  return lines
}

function buildExtensionPointSlotLines(field: FieldConfig, target: TargetFramework): string[] {
  // 优雅降级契约（WS-5）：schema 模式无法内联 render 函数。与其静默丢弃需求，
  // 生成一个带 TODO(es-plus) 标记的扩展点插槽，并把用户原始的 render 意图作为
  // 注释回显——占位内容是可编译的默认状态标签，等待开发者替换为真实标记。
  const lines: string[] = []
  // prop 落在这里是 **HTML 属性值** 位置（#column-xxx 插槽名），q()/qBt() 都放行 `"`，
  // 必须走 qAttr：实测 prop 含 `"@mouseover="` 会凭空注入一个 HTML 事件属性。
  // 但 qAttr 只转义属性**值**的定界符，救不了属性**名**里的空白/引号 —— 这类 prop
  // 写不出静态插槽名（`#column-foo bar` 会拆成插槽 `column-foo` + 伪属性 `bar`）。
  // 不发射坏模板：留占位注释，告警由 `warnNonIdentifierProps` 统一发（两种 mode 各一份）。
  const slotName = `column-${field.prop}`
  if (!isStaticSlotNameSafe(slotName)) {
    return [
      `    <!-- TODO(es-plus): custom render for "${sanitizeForComment(String(field.label))}" — prop ${sanitizeForComment(String(field.prop))} 含空白/引号等字符，写不成静态插槽名 #${sanitizeForComment(slotName)}。请改用已存在的普通列名，或在宿主里自行绑定该插槽。 -->`,
    ]
  }
  lines.push(`    <template #column-${qAttr(field.prop)}="{ row }">`)
  lines.push(`      <!-- TODO(es-plus): custom render for "${sanitizeForComment(String(field.label))}" — replace this default stub with your markup. -->`)
  if (field.render) {
    lines.push(`      <!-- requested render: ${sanitizeForComment(field.render)} -->`)
  }
  lines.push(...buildStatusTagTemplate({ target, prop: field.prop, indent: '      ' }))
  lines.push(`    </template>`)
  return lines
}

// 转义器已提到 codegen-escape.ts 单源 —— 本包 4 处生成代码共用同一份实现。
// `formatter`/`render` 是源码扩展点（函数源码串），刻意不经转义。

export function buildFormItem(field: FieldConfig, context: 'query' | 'form', i18n?: boolean): Record<string, unknown> {
  const item: Record<string, unknown> = {
    prop: field.prop,
    // labelKey 优先序（AI-22）：字段级显式 labelKey → i18n 派生的 `field.<prop>`。
    // `label` 始终保留：它是 `FormItemOption` 的**必填**字段（labelKey 只是优先显示的
    // 翻译键，翻译缺失时回落到 label）。此前 i18n 模式下只发 labelKey，产物在
    // `FormItemOption[]` 上直接报 TS2741（缺 label）—— 类型契约与发射器不一致。
    label: field.label,
    ...(field.labelKey ? { labelKey: field.labelKey } : i18n ? { labelKey: `field.${field.prop}` } : {}),
    formtype: field.formtype,
    span: context === 'query'
      ? (field.querySpan || (field.formtype === 'DatePicker' || field.formtype === 'TimePicker' ? 8 : 6))
      : (field.formSpan || 24),
    attrs: { clearable: true, ...(field.attrs || {}) },
  }

  if (field.dataOptions) item.dataOptions = field.dataOptions
  if (field.apiParams) item.apiParams = field.apiParams
  // 表单分组 key（P1-3）：纯字符串，schema/SFC 两模式共用这一发射点。
  // 只作用于 query / 弹窗表单（buildFormItem 的两个 context），**不进**表格列。
  if (field.group) item.group = field.group
  // 字段级权限编码：字符串，可直接进 schema 模式 JSON；运行时由 es-form 的 formItemListFilter
  // 按全局 permission(code) 过滤（无权限则整个表单项不渲染）。按钮级 permissions 是另一回事。
  if (field.permissionValue) item.permissionValue = field.permissionValue
  // 声明式显隐条件：**纯 JSON 数据**（非 JS 函数），可直接内联进 schema 模式的 pageSchema
  // （SFC 模式同样经 inlineJson 序列化 formItems），故此处两种模式共用一个 emit 点。
  // 运行时由 core `normalizeFormItem` 编译为谓词（三端 formItemListFilter 照旧调用 isHidden）。
  // 只作用于 query / 弹窗表单（buildFormItem 的两个 context），**不进**表格列（buildTableColumn）。
  if (field.isHidden) item.isHidden = field.isHidden
  // 字段联动（AI-07）：**纯 JSON 数据**（非 JS 回调）—— dependencies/when/fulfill 全是可
  // JSON 化的表达式节点与字面量选项数组，schema 模式直接内联、SFC 模式随 inlineJson 序列化，
  // 故两种模式共用同一 emit 点（同 isHidden，无需降级分支）。同样只作用于 query / 弹窗表单，
  // **不进**表格列（buildTableColumn 不处理 reactions）。
  if (field.reactions) item.reactions = field.reactions

  if (context === 'form') {
    const rules: any[] = []
    if (field.required) {
      const isSelectType = ['Select', 'Autocomplete', 'Radio', 'Checkbox', 'Cascader', 'TreeSelect', 'DatePicker', 'TimePicker', 'Switch'].includes(field.formtype)
      rules.push({
        required: true,
        message: `请${isSelectType ? '选择' : '输入'}${field.label}`,
        trigger: isSelectType ? 'change' : 'blur',
      })
    }
    if (field.rules) {
      for (const r of field.rules) {
        const rule: any = { message: r.message }
        if (r.required) rule.required = true
        if (r.pattern) rule.pattern = r.pattern
        if (r.min !== undefined) rule.min = r.min
        if (r.max !== undefined) rule.max = r.max
        if (r.type) rule.type = r.type
        if (r.trigger) rule.trigger = r.trigger
        rules.push(rule)
      }
    }
    if (rules.length > 0) {
      item.formItemOptions = { rules }
    }
  }

  // P1-3 第二期：嵌套对象容器 —— 一层 children。
  // 容器**不绑定数据**：剥掉 formtype / attrs / formItemOptions（否则会渲染出一个没有
  // model 路径的输入框），只保留标识（prop/label/labelKey）、分组与 children。
  // 子字段递归复用本函数（context 相同），其 prop 保持相对路径 —— 绝对化由运行时
  // core `flattenFormItems` 单源完成（schema 与 SFC 两种产物共用同一份摊平语义）。
  const children = (field as { children?: FieldConfig[] }).children
  if (Array.isArray(children) && children.length > 0) {
    delete item.formtype
    delete item.attrs
    delete item.formItemOptions
    // 容器自身是整行标题（运行时恒 span 24），不发它自己的栅格；子字段也**不预设**栅格，
    // 列数交给运行时按「容器内子字段数」算（`flattenFormItems` 的 autoSpan）——否则
    // 生成器给每个子字段钉 span 6 / 24，容器内的自适应就永远轮不到。
    delete item.span
    item.children = children.map((child) => {
      const built = buildFormItem(child, context, i18n)
      if (child.querySpan === undefined && child.formSpan === undefined) delete built.span
      return built
    })
  }

  return item
}

/**
 * 声明式 `expandConfig` 在两个「不消费 detail row」的引擎上的降级告警。
 *
 * 抽出来是因为**片段表格也发同一个键**：同一条事实若只有整页路径告警，片段用户
 * 会得到「产物看起来正常、展开行永远空白」的静默失败。返回 `undefined` = 无告警。
 *
 * 边界：vue2 + Element UI 没有虚拟引擎（运行时降级为普通 el-table，展开列照常渲染），
 * 对它发「不会被渲染」是假告警 —— 与 `applyExpandConfig` 原判据一致。
 */
export function expandConfigEngineWarning(
  engine: unknown,
  virtual: unknown,
  target: TargetFramework | undefined,
): string | undefined {
  if (engine === 'vxe') {
    return 'expandConfig 的声明式展开内容不会被 vxe 引擎渲染（vxe 展开内容走插槽）——数据已保留，但需宿主提供 expand 插槽或改用默认引擎。'
  }
  if (engine === 'virtual' || virtual) {
    if ((target ?? DEFAULT_TARGET) !== 'vue2') {
      return 'expandConfig 的声明式展开内容不会被虚拟滚动引擎渲染（el-table-v2 无 detail row）——数据已保留，但需改用默认引擎。'
    }
  }
  return undefined
}

/**
 * AI-09 子项②：把顶层声明式 `expandConfig` 落到展开列上（schema 模式）。
 *
 * 语义：`expandConfig` 一旦给出，表格就必须**恰好有一个**行展开器。
 * - 若 columns 里已有 `type:'expand'` 列 → 内容挂到它（位置保留）。
 * - 否则前置一个 `{ type:'expand', expandConfig }`（展开列与数据列正交，不破坏
 *   `columns` 的 override 语义）。
 *
 * 「mark, never drop」的边界：vxe / virtual 引擎不消费列上的声明式展开内容
 * （vxe 走插槽、el-table-v2 无 detail row），此时发**降级告警**而非静默——数据仍保留。
 */
function applyExpandConfig(
  columns: Array<Record<string, unknown>>,
  config: StructuredCrudConfig,
  warnings: string[],
): Array<Record<string, unknown>> {
  const ec = config.expandConfig
  if (!ec) return columns
  const tOpts = (config.tableOptions ?? {}) as Record<string, unknown>
  const engineWarning = expandConfigEngineWarning(tOpts.engine, tOpts.virtual, config.target)
  if (engineWarning) warnings.push(engineWarning)
  const out = columns.map((c) => ({ ...c }))
  const idx = out.findIndex((c) => c.type === 'expand')
  if (idx >= 0) out[idx] = { ...out[idx], expandConfig: ec }
  else out.unshift({ type: 'expand', expandConfig: ec })
  return out
}

/**
 * 派生表格列（一字段一列）。
 *
 * @param i18n 是否走 `labelKey` 派生
 * @param defaultSorted 该列是否被 `tableOptions.defaultSort` 点名 —— 是则补 `sortable: true`
 *   （AN-10：默认排序只在列可排序时生效；`FieldConfig` 无 sortable 键，所以由生成器补齐）
 */
export function buildTableColumn(field: FieldConfig, i18n?: boolean, defaultSorted = false): Record<string, unknown> {
  const col: Record<string, unknown> = {
    prop: field.prop,
    // labelKey 优先序（AI-22）：字段级显式 labelKey → i18n 派生的 `field.<prop>`。
    // `label` **始终保留**（与 buildFormItem 同一条纪律）：labelKey 只是优先显示的
    // 翻译键，宿主未装配 `t` 时列组件必须回落到 label。此前 i18n 模式下只发 labelKey，
    // 而 vue3/vue2 的 column-item 只在 `cols.labelKey && typeof esPlus.t === 'function'`
    // 时才产出 label —— 没装配 t 的宿主得到**整列表头空白**，与 prompt 里「否则回落
    // label」的承诺相反（antdv 同理：fallback 的 col.label 根本不存在）。
    ...(field.labelKey ? { labelKey: field.labelKey } : i18n ? { labelKey: `field.${field.prop}` } : {}),
    label: field.label,
  }
  if (field.width) col.width = field.width
  if (field.minWidth) col.minWidth = field.minWidth
  if (field.align) col.align = field.align
  if (field.fixed) col.fixed = field.fixed
  if (defaultSorted) col.sortable = true
  // AN-10：契约为 `ellipsis`（三端都认）。此前发 `showOverflowTooltip` —— 那是 el-table 的
  // 原生 prop，只有 vue3/vue2 默认引擎吃，vxe ×3 / 虚拟引擎 / a-table 全部**静默丢弃**。
  if (field.ellipsis) col.ellipsis = true
  // D2：字段级列筛选直接投影到派生列（与显式 columns 上的同名字段语义一致）。
  // 逐键发射，省略即不写 —— 产物与「把同样四个键写进显式列」逐字节一致。
  if (field.filters) col.filters = field.filters
  // filterMultiple 的默认值是 true，故显式 false（单选）必须发射 —— 用真值判断会丢掉它。
  if (field.filterMultiple !== undefined) col.filterMultiple = field.filterMultiple
  if (field.filterMode) col.filterMode = field.filterMode
  if (field.autoFilters) col.autoFilters = true
  // Schema mode cannot inline render expressions, so the wrapper emits a
  // `<template #column-<prop>>` scoped slot. es-table (all three renderers)
  // only renders that slot when the column declares scopedSlots.customRender,
  // so wire it up here — otherwise the emitted template is dead code.
  if (field.render) col.scopedSlots = { customRender: `column-${field.prop}` }
  // 字段级权限编码：字符串，可直接进 schema 模式 JSON；运行时由 es-table 的 filteredColumns
  // 按全局 permission(code) 过滤（无权限则该列不渲染）。与静态 hidCol 同层。
  if (field.permissionValue) col.permissionValue = field.permissionValue
  // 声明式码值映射：字段级 dataOptions（表单 Select 的同一份选项）直接带到派生列。
  // 「表单是下拉、表格却显示 0/1/2」是最常见的割裂；用户不必为表格再写一遍同样的选项。
  // 投影到列契约（label/value/tagType）：字段面的 children/disabled 列上不存在。
  const colOptions = projectColumnDataOptions(field.dataOptions)
  if (colOptions) col.dataOptions = colOptions
  return col
}

/**
 * 递归发射一个显式列（`config.columns` 元素）为 SFC 对象字面量。
 *
 * `groups` 自指递归 → 多级表头。只发结构化属性：字符串一律经 `q()` 转义、
 * 数字/px 经 `numOrStr()`，因此数据字段永远不会变成可执行 JS（与 `buildTableColumnSFC`
 * 同一条防线）。**刻意不发 `render`/`formatter`**：显式列是结构化路径，自定义单元格
 * 仍走字段级扩展点（`FieldConfig.render`/`formatter`，那两处才有源码闸）。
 *
 * 键顺序固定为「标识 → 尺寸 → 行为 → 权限 → 嵌套」，与派生列风格一致；缺省键一律省略，
 * 产物可读。`type`/`ellipsis`/`groups` 均按渲染契约原名发射（vue3/vue2 `column-item.vue`
 * 直接读 `type`（原生透传）与 `ellipsis`）。AN-10 之后派生路径与显式列路径**同一个词形**
 * （`ellipsis`）；`showOverflowTooltip` 只是用户显式写下的存量写法，原样保留给三端兼容层。
 */
/**
 * 单列 → SFC 列字面量（`groups` 多级表头自指；`btns` / `expandConfig` /
 * `editRender` / `dataOptions` 走 `inlineJson`）。
 *
 * 导出供片段表格复用：显式 `columns` / 顶层 `expandConfig` 必须与整页走同一发射器，
 * 否则同一份列配置在两条路径上会长出不同的键集。
 */
export function pushSfcColumn(
  col: Record<string, unknown>,
  lines: string[],
  indent: string,
  warnings: string[],
  extensionFields?: Map<string, FieldConfig>,
): void {
  const inner = `${indent}  `
  lines.push(`${indent}{`)
  const str = (k: string) => {
    if (col[k] !== undefined) lines.push(`${inner}${k}: ${q(String(col[k]))},`)
  }
  const num = (k: string) => {
    if (col[k] !== undefined) lines.push(`${inner}${k}: ${numOrStr(col[k] as string | number)},`)
  }
  const bool = (k: string) => {
    if (col[k] !== undefined) lines.push(`${inner}${k}: ${col[k] === true},`)
  }
  str('prop')
  str('label')
  str('labelKey')
  str('type')
  str('align')
  if (col.fixed !== undefined) {
    lines.push(`${inner}fixed: ${typeof col.fixed === 'boolean' ? col.fixed : q(String(col.fixed))},`)
  }
  num('width')
  num('minWidth')
  bool('sortable')
  bool('ellipsis')
  bool('showOverflowTooltip')
  str('permissionValue')
  if (Array.isArray(col.groups) && col.groups.length > 0) {
    lines.push(`${inner}groups: [`)
    for (const g of col.groups as Array<Record<string, unknown>>) {
      pushSfcColumn(g, lines, `${inner}  `, warnings, extensionFields)
    }
    lines.push(`${inner}],`)
  } else if (!col.type && typeof col.prop === 'string') {
    // 字段级源码扩展点（render/formatter）：显式列的结构由用户决定，但函数型扩展点
    // 无法写进列 JSON —— 与派生列同一条契约，按 prop 认领并内联（见 sourceExtensionParts）。
    const field = extensionFields?.get(col.prop)
    if (field) {
      for (const part of sourceExtensionParts(field, warnings)) lines.push(`${inner}${part},`)
    }
  }
  // btns 是数据显示（name/type/permissionValue），不是源码扩展点 → 用 JSON 序列化。
  // AN-11①：改用 `inlineJson`（转义 `</script>`）—— 这些值同样会被内联进宿主 SFC 的
  // `<script>` 块，裸 `JSON.stringify` 让列级按钮名里的 `</script>` 能提前闭合脚本。
  // AN-11②：`JSON.stringify` **不会**因为函数而抛错（对象里的函数被静默删掉、数组里的
  // 静默变 null），原先的 `try/catch + 告警` 是死代码。改由 `findNonJsonValues` 显式点名。
  if (Array.isArray(col.btns) && col.btns.length > 0) {
    const nonJson = findNonJsonValues(col.btns, 'btns')
    if (nonJson.length > 0) {
      warnings.push(`显式 columns 里的 btns 含无法 JSON 化的值（${nonJson.join(', ')}）—— 整键已省略以保证编译通过；按钮的 click 请改用 name/type/dialogKey 或字段级扩展点。`)
    } else {
      lines.push(`${inner}btns: ${inlineJson(col.btns)},`)
    }
  }
  // expandConfig（AI-09 子项②）是纯 JSON 数据（title/fields 字段明细）→ 同 btns。
  if (col.expandConfig !== undefined && col.expandConfig !== null) {
    const nonJson = findNonJsonValues(col.expandConfig, 'expandConfig')
    if (nonJson.length > 0) {
      warnings.push(`行展开 expandConfig 含无法 JSON 化的值（${nonJson.join(', ')}）—— 整键已省略以保证编译通过。`)
    } else {
      lines.push(`${inner}expandConfig: ${inlineJson(col.expandConfig)},`)
    }
  }
  // editRender（AI-09 子项④）→ 列级行内编辑器，纯 JSON 数据 → 同 btns/expandConfig。
  if (col.editRender !== undefined && col.editRender !== null) {
    const nonJson = findNonJsonValues(col.editRender, 'editRender')
    if (nonJson.length > 0) {
      warnings.push(`列级行内编辑器 editRender 含无法 JSON 化的值（${nonJson.join(', ')}）—— 整键已省略以保证编译通过。`)
    } else {
      lines.push(`${inner}editRender: ${inlineJson(col.editRender)},`)
    }
  }
  // dataOptions（单元格码值映射）同样是纯 JSON 数据 → 同 btns/expandConfig。
  if (col.dataOptions !== undefined && col.dataOptions !== null) {
    const nonJson = findNonJsonValues(col.dataOptions, 'dataOptions')
    if (nonJson.length > 0) {
      warnings.push(`列级 dataOptions 含无法 JSON 化的值（${nonJson.join(', ')}）—— 整键已省略以保证编译通过。`)
    } else {
      lines.push(`${inner}dataOptions: ${inlineJson(col.dataOptions)},`)
    }
  }
  // filters（W3-2 列筛选）是纯 JSON 选项（text/value）→ 同 btns/dataOptions。
  // `filterMode` / `filterMultiple` 是标量，直接发射（三端适配器按同一口径读）。
  // 只发 JSON：`filterMethod` 是函数，不在 AI 契约里（组件契约仍接受手写函数）。
  if (col.filters !== undefined && col.filters !== null) {
    const nonJson = findNonJsonValues(col.filters, 'filters')
    if (nonJson.length > 0) {
      warnings.push(`列级 filters 含无法 JSON 化的值（${nonJson.join(', ')}）—— 整键已省略以保证编译通过。`)
    } else {
      lines.push(`${inner}filters: ${inlineJson(col.filters)},`)
    }
  }
  bool('filterMultiple')
  str('filterMode')
  // P2-3：autoFilters 是布尔开关（纯 JSON），与 filterMultiple 同路发射。
  bool('autoFilters')
  // `x-*` 是有意的扩展元数据（`sanitizeExplicitColumns` 明确保留）。SFC/片段路径
  // 此前只发白名单键，于是同一份列在 schema 模式里保留、在 SFC 里静默消失 ——
  // 这里按 JSON 数据发射，三种模式回到同一口径。
  for (const key of Object.keys(col)) {
    if (!isExtensionKey(key) || col[key] === undefined) continue
    const nonJson = findNonJsonValues(col[key], key)
    if (nonJson.length > 0) {
      warnings.push(`显式 columns 里的 ${key} 含无法 JSON 化的值（${nonJson.join(', ')}）—— 整键已省略以保证编译通过。`)
    } else {
      lines.push(`${inner}${q(key)}: ${inlineJson(col[key])},`)
    }
  }
  lines.push(`${indent}},`)
}

export function buildTableColumnSFC(field: FieldConfig, config: StructuredCrudConfig, warnings?: string[]): string {
  const parts: string[] = []
  parts.push(`prop: ${q(field.prop)}`)
  // i18n 模式与 schema 模式（buildTableColumn/buildFormItem）统一走 labelKey：
  // es-table 内部按 labelKey 解析 i18n 文案。绝不能内联 `label: '${t('...')}'` ——
  // 内层单引号会截断外层字符串（编译失败），且 SFC 从不 import/定义 t。
  if (field.labelKey) {
    // 字段级显式 labelKey 优先（AI-22）。label 一并发射：翻译键失效（宿主未装配 t）
    // 时列组件回落到它 —— 与 schema 模式 buildTableColumn 同一口径。
    parts.push(`labelKey: ${q(field.labelKey)}`)
    parts.push(`label: ${q(field.label)}`)
  } else if (config.i18n) {
    parts.push(`labelKey: ${q(`field.${field.prop}`)}`)
    parts.push(`label: ${q(field.label)}`)
  } else {
    parts.push(`label: ${q(field.label)}`)
  }
  // width/minWidth/align/fixed 此前是手写裸拼（`'${field.width}'`），未复用本文件
  // 已有的转义器 —— 实测 width 传 `20' + (1) + '` 会生成
  // `width: '20' + (1) + '',`，把数据字段变成可执行 JS。numOrStr/q 对正常值
  // （数字、'20px'、'left'）的输出与原先逐字节相同，仅注入场景才变。
  if (field.width) parts.push(`width: ${numOrStr(field.width)}`)
  if (field.minWidth) parts.push(`minWidth: ${numOrStr(field.minWidth)}`)
  if (field.align) parts.push(`align: ${q(field.align)}`)
  if (field.fixed) parts.push(`fixed: ${typeof field.fixed === 'boolean' ? field.fixed : q(field.fixed)}`)
  // AN-10：与 schema 模式同一口径 —— `defaultSort` 点名的派生列补 sortable；省略号发 `ellipsis`
  // 契约键（不再发 el-table 专有的 `showOverflowTooltip`，见 buildTableColumn 注释）。
  if (config.tableOptions?.defaultSort?.prop === field.prop) parts.push(`sortable: true`)
  if (field.ellipsis) parts.push(`ellipsis: true`)
  // D2：字段级列筛选 —— 与显式列同键同形（纯 JSON）。函数值不进 JSON，显式点名后省略。
  if (field.filters) {
    const nonJson = findNonJsonValues(field.filters, 'filters')
    if (nonJson.length > 0) {
      warnings?.push(`字段 ${field.prop} 的 filters 含无法 JSON 化的值（${nonJson.join(', ')}）—— 整键已省略以保证编译通过。`)
    } else {
      parts.push(`filters: ${inlineJson(field.filters)}`)
    }
  }
  if (field.filterMultiple !== undefined) parts.push(`filterMultiple: ${field.filterMultiple === true}`)
  if (field.filterMode) parts.push(`filterMode: ${q(field.filterMode)}`)
  if (field.autoFilters) parts.push(`autoFilters: true`)
  // 字段级权限编码：字符串权限码（非表达式），经 q() 转义后内联 —— 运行时由 es-table 的
  // filteredColumns 按全局 permission(code) 过滤（无权限则该列不渲染）。刻意不过 assertEmittableExpr：
  // 它是权限码不是 JS 源码。与静态 hidCol 同层。
  if (field.permissionValue) parts.push(`permissionValue: ${q(field.permissionValue)}`)
  // 声明式码值映射（纯 JSON）：与 schema 模式 buildTableColumn 同口径，派生列直接带上。
  // 投影到列契约的键集 —— 字段面允许的 `children`/`disabled` 不是列的可表达键（见
  // projectColumnDataOptions），原样内联会让生成的 TS 报 TS2353。
  const columnOptions = projectColumnDataOptions(field.dataOptions)
  if (columnOptions) parts.push(`dataOptions: ${inlineJson(columnOptions)}`)
  parts.push(...sourceExtensionParts(field, warnings))
  return `{ ${parts.join(', ')} }`
}

/**
 * 字段级**源码扩展点**（`formatter` / `render`）的发射片段 —— SFC 模式专用。
 *
 * 两处消费：派生列（`buildTableColumnSFC`）与显式 `columns` 里与字段同 prop 的数据列
 * （`pushSfcColumn`）。显式列是结构化路径，不能承载函数；但 `FieldConfig.render/formatter`
 * 本就是文档承诺的字段级扩展点，显式列若丢掉它们，同一份配置换 `columns` 就静默失去格式化
 * / 自定义单元格（schema 模式已按扩展点插槽接上，见 `attachFieldRenderSlots`）。
 *
 * 发射前过语法闸（`assertEmittableExpr`）：畸形字符串内联进对象字面量会让整个 SFC 编译
 * 失败，而生成器不抛错 —— 坏码会静默产出。闸不过就**省略该扩展点 + 降级告警**
 * （与 schema 模式「emit unformatted + warn」一致）。
 */
function sourceExtensionParts(field: FieldConfig, warnings?: string[]): string[] {
  const parts: string[] = []
  if (field.formatter) {
    if (assertEmittableExpr(field.formatter)) {
      parts.push(`formatter: ${field.formatter}`)
    } else {
      warnings?.push(`Field "${field.prop}" 的 formatter 不是合法的 JS/TS 表达式，已省略以保证编译通过（原文：${sanitizeForComment(field.formatter)}）。请修正后手动补回。`)
    }
  }
  if (field.render) {
    if (assertEmittableExpr(field.render)) {
      parts.push(`render: ${field.render}`)
    } else {
      warnings?.push(`Field "${field.prop}" 的 render 不是合法的 JS/TS 表达式，已省略以保证编译通过（原文：${sanitizeForComment(field.render)}）。请修正后手动补回。`)
    }
  }
  return parts
}

export function buildActionBtns(config: StructuredCrudConfig): string[] {
  const btns: string[] = []
  // P1-2d：actionsDetail[key].confirm / permissionValue / visibleWhen 应用到 SFC 派生行按钮
  // （actionsDetail 优先于 permissions；visibleWhen 为 JSONLogic 行条件显隐，由三端 operate 列求值）。
  const attrs = (key: string): string => {
    const d = actionDetailAttrs(config, key)
    const perm = d.permissionValue ?? (config.permissions as Record<string, string | undefined> | undefined)?.[key]
    return `${perm ? `, permissionValue: ${q(perm)}` : ''}${d.confirm !== undefined ? `, confirm: ${JSON.stringify(d.confirm)}` : ''}${d.visibleWhen !== undefined ? `, visibleWhen: ${JSON.stringify(d.visibleWhen)}` : ''}`
  }
  if (config.actions.includes('view')) {
    btns.push(`{ name: '查看', type: 'primary', clickEvent: (row) => openForm(${q(DIALOG_TITLES.view)}, row)${attrs('view')} }`)
  }
  if (config.actions.includes('edit')) {
    btns.push(`{ name: '编辑', type: 'primary', clickEvent: (row) => openForm(${q(DIALOG_TITLES.edit)}, row)${attrs('edit')} }`)
  }
  if (config.actions.includes('delete')) {
    btns.push(`{ name: '删除', type: 'danger', clickEvent: (row) => handleDelete(row)${attrs('delete')} }`)
  }
  return btns
}

export function inferTsType(field: FieldConfig): string {
  switch (field.formtype) {
    case 'Switch': return 'boolean'
    case 'InputNumber': return 'number | null'
    case 'Rate':
    case 'Slider': return 'number'
    case 'Checkbox':
    case 'Transfer': return 'any[]'
    case 'Cascader': return 'any[]'
    // TreeSelect 的模型是**节点值**（不是路径数组）：单选是标量、多选是数组，取 any 最稳
    case 'TreeSelect': return 'any'
    case 'DatePicker':
    case 'TimePicker':
      return field.attrs?.type?.toString().includes('range') ? 'string[]' : 'string'
    case 'Select':
    case 'Autocomplete':
      return "string | number | ''"
    default: return 'string'
  }
}

export function getDefaultValue(field: FieldConfig): string {
  switch (field.formtype) {
    case 'Switch': return 'false'
    case 'InputNumber': return 'null'
    case 'Rate':
    case 'Slider': return '0'
    case 'Checkbox':
    case 'Transfer':
    case 'Cascader': return '[]'
    case 'DatePicker':
    case 'TimePicker':
      return field.attrs?.type?.toString().includes('range') ? '[]' : "''"
    default: return "''"
  }
}

// ============================================================================
// 嵌套对象字段（P1-3 第二期）：模型初始化 / 类型成员
// ============================================================================

/** 有 children 的字段是**容器**：不绑定数据、不派生表格列、不产生默认值条目。 */
function isNestedContainerField(field: FieldConfig): boolean {
  const children = (field as { children?: unknown }).children
  return Array.isArray(children) && children.length > 0
}

/**
 * 子字段在容器对象里的相对 key：`address` + `address.city` → `city`。
 * 子字段写相对 prop 时原样返回。
 */
function childRelativeProp(parentProp: string, childProp: string): string {
  const parent = String(parentProp ?? '')
  const child = String(childProp ?? '')
  if (parent && child.startsWith(`${parent}.`)) return child.slice(parent.length + 1)
  return child
}

/**
 * 生成模型初始化字面量的**内部片段**（可直接放进 `reactive({ ... })`）。
 *
 * - 普通字段：与历史产物逐字一致（`qKey(prop): 默认值`，含点号 prop 的引号形态）；
 * - 容器：`address: { city: '', street: '' }` —— 运行时按嵌套路径读写，模型上必须有
 *   这个容器对象（ADV 的 strict 名字路径解析还会在缺失时 console.error）。
 * - 容器 prop 带点号时按段包成嵌套对象（`extra.address` → `{ extra: { address: … } }`）。
 */
export function buildModelInitLiteral(fields: readonly FieldConfig[]): string {
  const parts: string[] = []
  for (const f of fields) {
    if (!f) continue
    const children = (f as { children?: FieldConfig[] }).children
    if (!Array.isArray(children) || children.length === 0) {
      parts.push(`${qKey(f.prop)}: ${getDefaultValue(f)}`)
      continue
    }
    const inner = children
      .map((c) => `${qKey(childRelativeProp(f.prop, c.prop))}: ${getDefaultValue(c)}`)
      .join(', ')
    // 点号容器 prop 用嵌套对象承载，避免产出 `'extra.address': {...}`（运行时读不到）。
    // 最外一段是**属性名**（`address: {…}` / `extra: { address: {…} }`），其余段是对象层级；
    // 整段都包成 `{ address: … }` 会得到对象字面量表达式，拼进 `reactive({ A: '', {…} })` 是语法错。
    const segs = String(f.prop).split('.').filter(Boolean)
    if (segs.length === 0) {
      // prop 不合法的退化路径：宁可产出一个可编译的属性，也不静默丢掉这个字段
      parts.push(`${qKey(f.prop)}: { ${inner} }`)
      continue
    }
    let literal = `{ ${inner} }`
    for (let i = segs.length - 1; i >= 0; i--) {
      literal = i === 0 ? `${qKey(segs[i])}: ${literal}` : `{ ${qKey(segs[i])}: ${literal} }`
    }
    parts.push(literal)
  }
  return parts.join(', ')
}

/**
 * 生成 TS interface 的成员行（含缩进）：容器聚合成一层对象类型。
 *
 * 返回的每行都以两个空格开头，调用点直接 `lines.push(...)`。
 */
export function buildModelTypeMembers(fields: readonly FieldConfig[]): string[] {
  const out: string[] = []
  for (const f of fields) {
    if (!f) continue
    const children = (f as { children?: FieldConfig[] }).children
    if (!Array.isArray(children) || children.length === 0) {
      out.push(`  ${qKey(f.prop)}: ${inferTsType(f)}`)
      continue
    }
    const inner = children
      .map((c) => `${qKey(childRelativeProp(f.prop, c.prop))}: ${inferTsType(c)}`)
      .join('; ')
    out.push(`  ${qKey(f.prop)}: { ${inner} }`)
  }
  return out
}
