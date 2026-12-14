/**
 * 组件「能力边界」的**纯逻辑**（生成器与守卫共用，无副作用）。
 *
 * ## 数据从哪来（关键：不手抄）
 *
 * 素材全部来自 `scripts/renderer-contract.mjs` 里已经写好的三端契约：
 *   · `deviation: { 渲染端: 原因 }` —— 有意为之的降级/机制差异；
 *   · `knownGaps:  { 渲染端: 原因 }` —— 已知限制（常常是「三端一致，非跨端差异」）；
 *
 * 站点页面上要展示的「能力边界」因此是**派生物**，不是第二份手写清单 ——
 * 否则文档与契约必然分叉（而 `check-renderer-parity` 只管契约、不管文档）。
 * 计划的验收口径正是「三端差异页与 parity 登记表一致」，派生是从构造上满足它。
 *
 * ## 归一化
 *
 * 契约里的键是**能力名**（`ColorPicker` / `column:ellipsis` / `groups:default`），
 * 要按**组件**聚合成页面上的小节。`KEY_TO_COMPONENT` 做这层映射；
 * 未登记的键不静默丢弃，而是进 `unmapped` 并让守卫判红 ——
 * 「新加了一条差异但页面上不显示」是这条链路最可能的失效方式。
 */
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** 契约键前缀 → 组件 id */
export const KEY_TO_COMPONENT = {
  // 表单类：formtype 渲染降级、表单行为
  FORM_RENDER: 'es-form',
  FORM_BEHAVIOR: 'es-form',
  // 表格类：列语义、事件
  COLUMN: 'es-table',
  EMIT: 'es-table',
}

/** 差异分类在页面上的措辞（避免页面自己造词） */
export const KIND_LABELS = {
  deviation: '有意差异',
  knownGap: '已知限制',
}

/**
 * 把契约里的 reason 归一成**可读文本**。
 *
 * 实测踩到：`EMIT_CONTRACT` 的某条不是字符串，而是
 * `{ keys: ['update:dataSource'], reason: '…' }` 这样的对象。
 * 直接 `JSON.stringify` 会在页面上渲染成裸 JSON（读者看到一坨引号），
 * 而 `String(obj)` 更糟 —— 是 `[object Object]`。这里按形态取内层 `reason`，
 * 只有真取不到时才退回 JSON（并保留 keys 作为提示）。
 */
function readableReason(reason) {
  if (typeof reason === 'string') return reason
  if (reason && typeof reason === 'object') {
    if (typeof reason.reason === 'string') {
      const keys = Array.isArray(reason.keys) && reason.keys.length ? `（涉及：${reason.keys.join(', ')}）` : ''
      return reason.reason + keys
    }
    return JSON.stringify(reason)
  }
  return String(reason)
}

/**
 * 本模块**保持纯函数**：契约对象由调用方（生成器 / 守卫）通过 `await import()` 取到后传入。
 * 这样既避开「库里做顶层 await」的限制，也让守卫可以传入**篡改过的**契约做自证
 * （见 check-component-boundaries 的反向验证）。
 */
export function buildBoundaries(contracts) {
  const items = []
  const unmapped = new Set()

  const walk = (node, contract, path) => {
    if (!node || typeof node !== 'object') return
    const bag = node.deviation
    if (bag && typeof bag === 'object') {
      for (const [renderer, reason] of Object.entries(bag)) {
        const component = KEY_TO_COMPONENT[contract]
        if (!component) {
          unmapped.add(`${contract}:${path}`)
          continue
        }
        items.push({
          component,
          kind: 'deviation',
          contract,
          key: path,
          renderer,
          reason: readableReason(reason),
        })
      }
    }
    const gaps = node.knownGaps
    if (gaps && typeof gaps === 'object') {
      for (const [renderer, reason] of Object.entries(gaps)) {
        const component = KEY_TO_COMPONENT[contract]
        if (!component) {
          unmapped.add(`${contract}:${path}`)
          continue
        }
        items.push({
          component,
          kind: 'knownGap',
          contract,
          key: path,
          renderer,
          reason: readableReason(reason),
        })
      }
    }
    for (const [k, v] of Object.entries(node)) {
      if (k === 'deviation' || k === 'knownGaps' || k === 'overlaps') continue
      if (v && typeof v === 'object') walk(v, contract, path ? `${path}.${k}` : k)
    }
  }

  for (const [name, contract] of Object.entries(contracts)) walk(contract, name, '')
  return { items, unmapped: [...unmapped] }
}

/** 生成某站的「能力边界」数据模块文本 */
export function moduleForSite(contracts) {
  const { items, unmapped } = buildBoundaries(contracts)
  // 按组件聚合，页面直接 v-for
  const byComponent = {}
  for (const it of items) {
    if (!byComponent[it.component]) byComponent[it.component] = []
    byComponent[it.component].push({
      kind: it.kind,
      kindLabel: KIND_LABELS[it.kind],
      contract: it.contract,
      key: it.key,
      renderer: it.renderer,
      reason: it.reason,
    })
  }
  const payload = {
    generatedFrom: 'scripts/renderer-contract.mjs',
    total: items.length,
    unmapped,
    byComponent,
  }
  return (
    '// 本文件由 scripts/gen-component-boundaries.mjs 生成，请勿手改。\n' +
    '// 源：scripts/renderer-contract.mjs 的 deviation / knownGaps（三端契约单源）\n' +
    `export default ${JSON.stringify(payload, null, 2)}\n`
  )
}

/** 生成物路径 */
export function targetOf(site) {
  return join(ROOT, site, 'src', 'data', 'generated', 'component-boundaries.js')
}

/** 接收该数据的站点 */
export const BOUNDARY_SITES = ['es-plus-docs', 'es-pc', 'es-eui']

