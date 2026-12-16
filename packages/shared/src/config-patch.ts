/**
 * `patch@1` —— 配置级 JSON-Patch 子集（P2-1 第一批；纯函数、JSON 安全、浏览器可用）。
 *
 * ## 为什么是「配置级」而不是「源码级」
 *
 * 生成页是**确定性产物**：`config → 代码` 是纯函数。因此「改一列 / 加一个按钮」不需要做
 * 源码补丁 —— 对 `StructuredCrudConfig` 打补丁，再走同一条生成器即可得到与手写新 config
 * 逐字节相同的产物（本文件 `check:patch-roundtrip` 的 golden 往返证明这一点）。
 *
 * ## 契约（`es-plus.patch@1`）
 *
 * - 操作：JSON-Patch 子集 **`add` / `remove` / `replace` / `test`**；`path` 必须限定在
 *   `/config/...`（不允许替换整个 config，也不允许触碰 `/config` 之外的东西）；
 * - **原子性**：先克隆 base 再顺序应用；任何一步失败 → `rejected`，不返回 config；
 * - **乐观并发（stale-base）**：调用方传上次结果里的 `nextHash` 作为 `baseHash`；不匹配 →
 *   `stale-base`（不写不返回 config）；
 * - **幂等**：应用后与 base 规范形相同 → `no-change`（`nextHash === baseHash`）；同一 patch
 *   在已应用过的 config 上再来一次得到 `no-change`；
 * - **区域哈希**：按 config 顶层键（`fields` / `actions` / `dialogs` / `toolbarBtns` …）计算
 *   SHA-256；`changedRegions` 精确到区域（改一列只变 `fields`，改 `apiUrl` 只变 `apiUrl`）；
 * - **字段差异**：`fieldDiff` 给出 `added / removed / changed / renamed`。两侧字段带**同一个
 *   `$id`**（P2-1b 出处 id）时按 `$id` 匹配：prop 变了 → `renamed`（不误报 remove + add）；
 *   没有 `$id` 时仍按 `prop` 匹配，rename 只能表现为 remove + add（不猜）。
 * - **原型污染防护**：路径段 `__proto__` / `constructor` / `prototype` 一律拒绝。
 *
 * 已由 P2-1b 补齐：`artifact@3` 内容寻址（SHA-256 替换 FNV、`generator.version` + contract 集合、
 * `regionHashes` 进产物信封，见 `packages/shared/src/scene/artifact.ts`）。
 * 仍未包含：`check:artifact-ref`、MCP/CLI 的 patch 入口（`fields[].$id` 已由 P2-1b 接入 config / IR / fieldDiff）。
 */
import { sha256Hex, stableStringify } from './content-hash.js'
import type { StructuredCrudConfig } from './structured-config.schema.js'

export const CONFIG_PATCH_CONTRACT = 'es-plus.patch@1' as const

export type ConfigPatchOpName = 'add' | 'remove' | 'replace' | 'test'

export interface ConfigPatchOperation {
  op: ConfigPatchOpName
  /** JSON Pointer；必须为 `/config` 或以 `/config/` 开头。 */
  path: string
  /** add / replace / test 必填；remove 忽略。 */
  value?: unknown
}

export type ConfigPatchErrorCode =
  | 'invalid-patch'
  | 'invalid-path'
  | 'invalid-value'
  | 'prototype-key'
  | 'missing-target'
  | 'test-failed'
  | 'stale-base'

export interface ConfigPatchError {
  code: ConfigPatchErrorCode
  message: string
  path?: string
  index?: number
}

export interface ConfigPatchFieldRename {
  $id: string
  from: string
  to: string
}

export interface ConfigPatchFieldDiff {
  added: string[]
  removed: string[]
  changed: string[]
  /** 同一 `$id`、prop 变化的字段（P2-1b：区分 rename vs 增删；无 `$id` 时为空）。 */
  renamed: ConfigPatchFieldRename[]
}

export interface ConfigPatchResult {
  contract: typeof CONFIG_PATCH_CONTRACT
  status: 'applied' | 'no-change' | 'rejected'
  error?: ConfigPatchError
  /** 应用后的生效配置（`rejected` 时不存在；`no-change` 时为 base 的克隆）。 */
  config?: StructuredCrudConfig
  baseHash: string
  /** 应用后的内容哈希；`no-change` 时等于 baseHash，`rejected` 时不存在。 */
  nextHash?: string
  /** 应用后 config 的顶层区域哈希。 */
  regionHashes?: Record<string, string>
  /** 相对 base 发生变化的顶层区域（新增 / 删除 / 值变化）。 */
  changedRegions?: string[]
  fieldDiff?: ConfigPatchFieldDiff
  appliedOps?: number
}

const OPS: readonly ConfigPatchOpName[] = ['add', 'remove', 'replace', 'test']
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const ABSENT = '\u0000<absent>'

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  const proto = Object.getPrototypeOf(v)
  return proto === Object.prototype || proto === null
}

/** 校验 JSON 值（patch 的 value 与 base config 都只允许 JSON 数据）。 */
function isJsonValue(v: unknown, seen: Set<unknown> = new Set()): boolean {
  if (v === null) return true
  const t = typeof v
  if (t === 'string' || t === 'boolean') return true
  if (t === 'number') return Number.isFinite(v)
  if (t !== 'object') return false
  if (seen.has(v)) return false
  seen.add(v)
  let ok = true
  if (Array.isArray(v)) ok = v.every((item) => isJsonValue(item, seen))
  else if (isPlainObject(v)) ok = Object.values(v).every((item) => isJsonValue(item, seen))
  else ok = false
  seen.delete(v)
  return ok
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/** `StructuredCrudConfig` 的内容哈希（含键序无关的规范形）。 */
export function configHash(config: StructuredCrudConfig): string {
  return sha256Hex(stableStringify(config))
}

/** 顶层区域哈希：每个 config 顶层键一份 SHA-256（值缺失用固定 sentinel）。 */
export function configRegionHashes(config: StructuredCrudConfig): Record<string, string> {
  const record = config as unknown as Record<string, unknown>
  const out: Record<string, string> = {}
  for (const key of Object.keys(record).sort()) {
    out[key] = sha256Hex(stableStringify(record[key] === undefined ? ABSENT : record[key]))
  }
  return out
}

function parseConfigPath(path: unknown): string[] {
  if (typeof path !== 'string' || path === '' || path[0] !== '/') {
    throw new PatchReject('invalid-path', `path 必须是 JSON Pointer（以 "/" 开头），实际 ${JSON.stringify(path)}`)
  }
  const raw = path.slice(1).split('/')
  if (raw.some((seg) => seg === '')) {
    throw new PatchReject('invalid-path', `path 不允许空段：${path}`)
  }
  const segs = raw.map((seg) => seg.replace(/~1/g, '/').replace(/~0/g, '~'))
  if (segs[0] !== 'config') {
    throw new PatchReject('invalid-path', `path 只能落在 /config 之下（实际 ${path}）`)
  }
  if (segs.length < 2) {
    throw new PatchReject('invalid-path', '不允许替换整个 /config —— 请逐个字段/数组项操作')
  }
  const rest = segs.slice(1)
  for (const seg of rest) {
    if (FORBIDDEN_KEYS.has(seg)) throw new PatchReject('prototype-key', `path 含禁用段 "${seg}"（原型污染防护）`)
  }
  return rest
}

class PatchReject extends Error {
  code: ConfigPatchErrorCode
  path?: string
  constructor(code: ConfigPatchErrorCode, message: string, path?: string) {
    super(message)
    this.code = code
    this.path = path
  }
}

function parseArrayIndex(seg: string): number {
  if (!/^(0|[1-9][0-9]*)$/.test(seg)) throw new PatchReject('invalid-path', `数组下标非法：${seg}`)
  return Number(seg)
}

function readExisting(container: unknown, seg: string, path: string): unknown {
  if (Array.isArray(container)) {
    const idx = parseArrayIndex(seg)
    if (idx >= container.length) throw new PatchReject('missing-target', `目标不存在：${path}`, path)
    return container[idx]
  }
  if (isPlainObject(container)) {
    if (!Object.prototype.hasOwnProperty.call(container, seg)) {
      throw new PatchReject('missing-target', `目标不存在：${path}`, path)
    }
    return container[seg]
  }
  throw new PatchReject('missing-target', `目标父级不是对象/数组：${path}`, path)
}

function targetOf(root: { config: unknown }, segs: string[], path: string): unknown {
  let cur: unknown = root
  for (let i = 0; i < segs.length; i++) {
    cur = readExisting(cur, segs[i], path)
  }
  return cur
}

function applyOp(root: { config: unknown }, rawOp: unknown, index: number): void {
  if (!isPlainObject(rawOp)) {
    throw new PatchReject('invalid-patch', `operations[${index}] 必须是对象`)
  }
  const unknownKeys = Object.keys(rawOp).filter((k) => k !== 'op' && k !== 'path' && k !== 'value')
  if (unknownKeys.length) {
    throw new PatchReject('invalid-patch', `operations[${index}] 含未知键 "${unknownKeys[0]}"（只接受 op / path / value）`)
  }
  const op = rawOp.op as ConfigPatchOpName
  if (typeof op !== 'string' || !OPS.includes(op)) {
    throw new PatchReject('invalid-patch', `operations[${index}].op 只支持 ${OPS.join(' / ')}（实际 ${JSON.stringify(rawOp.op)}）`)
  }
  const path = rawOp.path as string
  const segs = parseConfigPath(path)
  const label = `operations[${index}] ${path}`
  const hasValue = Object.prototype.hasOwnProperty.call(rawOp, 'value')
  if (op !== 'remove') {
    if (!hasValue) throw new PatchReject('invalid-patch', `${label}：${op} 必须提供 value`)
    if (!isJsonValue(rawOp.value)) {
      throw new PatchReject('invalid-value', `${label}：value 必须是纯 JSON 值（不含函数 / undefined / 非有限数）`, path)
    }
  } else if (hasValue && rawOp.value !== undefined) {
    throw new PatchReject('invalid-patch', `${label}：remove 不接受 value`)
  }

  // 定位父级（segs 已去掉开头的 `config` 段，从 config 本体开始下钻）
  let parent: unknown = root.config
  for (let i = 0; i < segs.length - 1; i++) {
    parent = readExisting(parent, segs[i], path)
  }
  const last = segs[segs.length - 1]

  if (op === 'test') {
    const current = readExisting(parent, last, path)
    if (stableStringify(current) !== stableStringify(rawOp.value)) {
      throw new PatchReject('test-failed', `${label}：test 失败（当前值 ${stableStringify(current)} ≠ 期望 ${stableStringify(rawOp.value)}）`, path)
    }
    return
  }

  if (Array.isArray(parent)) {
    if (op === 'add') {
      if (last === '-') {
        parent.push(cloneJson(rawOp.value))
        return
      }
      const idx = parseArrayIndex(last)
      if (idx > parent.length) throw new PatchReject('invalid-path', `${label}：add 下标越界（${idx} > ${parent.length}）`, path)
      parent.splice(idx, 0, cloneJson(rawOp.value))
      return
    }
    const idx = parseArrayIndex(last)
    if (idx >= parent.length) throw new PatchReject('missing-target', `目标不存在：${path}`, path)
    if (op === 'remove') parent.splice(idx, 1)
    else parent[idx] = cloneJson(rawOp.value)
    return
  }

  if (isPlainObject(parent)) {
    const exists = Object.prototype.hasOwnProperty.call(parent, last)
    if (op === 'add') {
      parent[last] = cloneJson(rawOp.value)
      return
    }
    if (!exists) throw new PatchReject('missing-target', `目标不存在：${path}`, path)
    if (op === 'remove') delete parent[last]
    else parent[last] = cloneJson(rawOp.value)
    return
  }

  throw new PatchReject('invalid-path', `${label}：父级不是对象/数组`, path)
}

function fieldDiffOf(base: StructuredCrudConfig, next: StructuredCrudConfig): ConfigPatchFieldDiff {
  type RawField = Record<string, unknown>
  const rawFields = (cfg: StructuredCrudConfig): RawField[] =>
    ((cfg.fields ?? []) as unknown[]).filter(
      (f): f is RawField => !!f && typeof f === 'object' && typeof (f as RawField).prop === 'string',
    )
  const oldFields = rawFields(base)
  const newFields = rawFields(next)
  // 新侧索引：prop → field（先出现胜）；$id 只收唯一出现的（重复 $id 视为歧义，走 prop 匹配）
  const newByProp = new Map<string, RawField>()
  for (const f of newFields) if (!newByProp.has(f.prop as string)) newByProp.set(f.prop as string, f)
  const newIdCount = new Map<string, number>()
  for (const f of newFields) if (typeof f.$id === 'string' && f.$id) newIdCount.set(f.$id, (newIdCount.get(f.$id) ?? 0) + 1)
  const newById = new Map<string, RawField>()
  for (const f of newFields) {
    if (typeof f.$id === 'string' && f.$id && newIdCount.get(f.$id) === 1 && !newById.has(f.$id)) newById.set(f.$id, f)
  }
  const matchedNew = new Set<RawField>()
  const added: string[] = []
  const removed: string[] = []
  const changed: string[] = []
  const renamed: ConfigPatchFieldRename[] = []
  for (const f of oldFields) {
    const prop = f.prop as string
    const id = typeof f.$id === 'string' ? f.$id : undefined
    const byId = id && newIdCount.get(id) === 1 ? newById.get(id) : undefined
    if (byId && !matchedNew.has(byId)) {
      matchedNew.add(byId)
      const toProp = byId.prop as string
      if (toProp !== prop) renamed.push({ $id: id!, from: prop, to: toProp })
      else if (stableStringify(f) !== stableStringify(byId)) changed.push(prop)
      continue
    }
    const byProp = newByProp.get(prop)
    if (byProp && !matchedNew.has(byProp)) {
      matchedNew.add(byProp)
      if (stableStringify(f) !== stableStringify(byProp)) changed.push(prop)
      continue
    }
    removed.push(prop)
  }
  for (const f of newFields) if (!matchedNew.has(f)) added.push(f.prop as string)
  return {
    added: added.sort(),
    removed: removed.sort(),
    changed: changed.sort(),
    renamed: renamed.sort((a, b) => a.$id.localeCompare(b.$id) || a.from.localeCompare(b.from)),
  }
}

function changedRegionsOf(
  base: StructuredCrudConfig,
  next: StructuredCrudConfig,
  baseRegions: Record<string, string>,
): string[] {
  const nextRegions = configRegionHashes(next)
  const keys = new Set([...Object.keys(baseRegions), ...Object.keys(nextRegions)])
  const changed: string[] = []
  for (const key of [...keys].sort()) {
    if ((baseRegions[key] ?? ABSENT) !== (nextRegions[key] ?? ABSENT)) changed.push(key)
  }
  return changed
}

/**
 * 对 `StructuredCrudConfig` 应用 JSON-Patch 子集。
 *
 * @param baseConfig 当前配置（不会被修改）
 * @param operations JSON-Patch 子集（path 限 `/config/...`）
 * @param opts.baseHash 上次结果里的 `nextHash`；不匹配 → `stale-base`
 */
export function applyConfigPatch(
  baseConfig: StructuredCrudConfig,
  operations: readonly ConfigPatchOperation[],
  opts: { baseHash?: string } = {},
): ConfigPatchResult {
  const baseHash = configHash(baseConfig)
  const reject = (error: ConfigPatchError): ConfigPatchResult => ({
    contract: CONFIG_PATCH_CONTRACT,
    status: 'rejected',
    error,
    baseHash,
  })

  if (opts.baseHash !== undefined && opts.baseHash !== baseHash) {
    return reject({
      code: 'stale-base',
      message: `stale-base: baseHash 不匹配（当前 ${baseHash}，收到 ${String(opts.baseHash)}）—— 请基于最新配置重新生成补丁`,
    })
  }
  if (!Array.isArray(operations)) {
    return reject({ code: 'invalid-patch', message: 'operations 必须是数组' })
  }
  if (!isJsonValue(baseConfig)) {
    return reject({ code: 'invalid-value', message: 'base config 含非 JSON 值（函数 / undefined / 非有限数）' })
  }

  const baseRegions = configRegionHashes(baseConfig)
  const wrapper = { config: cloneJson(baseConfig) as unknown }
  try {
    operations.forEach((op, i) => applyOp(wrapper, op, i))
  } catch (err) {
    if (err instanceof PatchReject) {
      return reject({ code: err.code, message: `[${err.code}] ${err.message}`, ...(err.path ? { path: err.path } : {}) })
    }
    return reject({ code: 'invalid-patch', message: `[invalid-patch] ${err instanceof Error ? err.message : String(err)}` })
  }

  const nextConfig = wrapper.config as StructuredCrudConfig
  const nextHash = configHash(nextConfig)
  if (nextHash === baseHash) {
    return {
      contract: CONFIG_PATCH_CONTRACT,
      status: 'no-change',
      config: cloneJson(baseConfig),
      baseHash,
      nextHash: baseHash,
      regionHashes: baseRegions,
      changedRegions: [],
      fieldDiff: { added: [], removed: [], changed: [], renamed: [] },
      appliedOps: 0,
    }
  }
  return {
    contract: CONFIG_PATCH_CONTRACT,
    status: 'applied',
    config: nextConfig,
    baseHash,
    nextHash,
    regionHashes: configRegionHashes(nextConfig),
    changedRegions: changedRegionsOf(baseConfig, nextConfig, baseRegions),
    fieldDiff: fieldDiffOf(baseConfig, nextConfig),
    appliedOps: operations.length,
  }
}
