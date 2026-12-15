/**
 * P1-3a：`handoff@1` —— 生成物的**托管分区**（managed / host regions）与重生成保留宿主区。
 *
 * ## 为什么
 *
 * 生成页落盘后，宿主一定会手改（加一个工具栏按钮、调一下布局）。今天的生成器只能整页覆盖：
 * 手改要么丢，要么只能 eject 后彻底脱管。`handoff@1` 把页面拆成两类分区：
 *
 *   - **managed 区**：生成器拥有；重生成整体重写。宿主手改 managed 区 → 生成器拒绝覆盖并报
 *     `region-modified`（不静默吞掉手改，也不悄悄覆盖）。
 *   - **host 区**：宿主拥有；生成器只保留、不改写。宿主手改 host 区 → 重生成**逐字节保留**。
 *
 * ## 载体（自描述，无需额外文件）
 *
 * 页面文件（`Page.vue`）里带两种标记：
 *
 *   - host 区：HTML 注释对
 *     `<!-- <es-plus:region id="toolbar" kind="host" generator="preserve"> -->` … `<!-- </es-plus:region id="toolbar"> -->`
 *   - handoff 元数据：`<script>` 块内一行 `// __esPlusHandoff: {…}`（`es-plus.handoff@1`），记录每个文件的分区
 *     与内容哈希、`claimed`（宿主声明的区域）、`ejected`（宿主接管整页）：
 *     `{ contract, generator, files: [{ path, regions: [{ id, kind, contentHash }] }], claimed, ejected }`
 *
 * 哈希是 FNV-1a 双种子 16 位十六进制（与产物信封同一算法，不是安全哈希；P2-1 再升 SHA-256）。
 * 确定性：`managedHash` = 去掉 handoff 元数据行与所有 region 块后的代码哈希 —— 所以插件在 host 区里的
 * 任何改动都不影响 managed 校验，而 managed 区任何改动都会。
 *
 * ## 重生成（`applyHandoff`）
 *
 *   1. 宿主编辑基础（base）先按 base 自己的 handoff 元数据校验：缺元数据 → `no-handoff-meta`；
 *      `ejected` → `ejected`（冲突，不覆盖）；`claimed` 里有 managed 区 → `region-claimed`；
 *      各文件 managed 内容与记录不符 → `region-modified`；
 *   2. 新生成物重新插入 host 区占位；base 里各 host 区的**正文逐字节复制**到新产物的同名区；
 *   3. 重新计算各文件分区哈希并写入新的 handoff 元数据。
 *
 * 无宿主编辑且配置未变时，重生成结果与当前产物**逐字节相同**（测试锁定）。
 *
 * MCP 侧 `generate_scene(..., { base })` / `esplus_claim` / `esplus_eject` 的接线在 P1-3b；本模块是
 * 唯一实现，生成器（`generateFromConfig(config, { handoff })`）与它们共用同一套函数。
 */

/** 协议标识。读回端按它判版本；未知版本明确报错而不是猜字段。 */
export const HANDOFF_CONTRACT = 'es-plus.handoff@1' as const

/** 元数据行的标记（`// __esPlusHandoff: <json>`）。 */
export const HANDOFF_META_MARK = '__esPlusHandoff' as const

/** host 区默认 id（工具栏/操作区；生成器与宿主约定的第一块 host 区）。 */
export const HANDOFF_HOST_TOOLBAR = 'toolbar' as const

/** 各文件里 managed 区的 id：页面文件用 `page`，schema 文件用 `schema`。 */
export const HANDOFF_MANAGED_PAGE = 'page' as const
export const HANDOFF_MANAGED_SCHEMA = 'schema' as const

export type HandoffErrorCode =
  | 'region-modified'
  | 'ejected'
  | 'region-claimed'
  | 'no-handoff-meta'
  | 'region-not-found'
  | 'invalid-base'

/** handoff 冲突/非法输入错误（带机器可读 `code`；生成器与 MCP 工具都按它分流）。 */
export class HandoffError extends Error {
  readonly code: HandoffErrorCode
  constructor(code: HandoffErrorCode, message: string) {
    // 把 code 写进 message：MCP/CLI 只能看到文本时仍能识别错误类别（如 `[region-modified]`）。
    super(`[${code}] ${message}`)
    this.name = 'HandoffError'
    this.code = code
  }
}

export interface HandoffRegion {
  id: string
  kind: 'managed' | 'host'
  contentHash: string
}

export interface HandoffFileMeta {
  path: string
  regions: HandoffRegion[]
}

export interface HandoffMeta {
  contract: typeof HANDOFF_CONTRACT
  generator: 'es-plus'
  files: HandoffFileMeta[]
  /** 宿主通过 `esplus_claim` 声明的区域 id（host 区 = 已认领；managed 区 = 接管，生成器拒绝覆盖）。 */
  claimed: string[]
  /** 宿主通过 `esplus_eject` 接管整页：生成器对以它为 base 的重生成返回冲突，不覆盖。 */
  ejected: boolean
  /** eject 时声明的文件清单（信息性；默认全部文件）。 */
  ejectedFiles?: string[]
}

export interface HandoffFile {
  path: string
  code: string
}

export interface HandoffHostRegion {
  id: string
  /** 开/闭标记在行数组里的下标（闭标记含）。 */
  startLine: number
  endLine: number
  /** 开/闭标记之间的正文（逐字节；跨行用 `\n` 连接）。 */
  body: string
  contentHash: string
}

export interface HandoffInspection {
  meta: HandoffMeta | null
  hostRegions: HandoffHostRegion[]
  /** 当前页面去掉 meta 与 region 块后的 managed 内容哈希。 */
  managedHash: string
}

const OPEN_RE = /^\s*<!-- <es-plus:region id="([^"]+)" kind="(host|managed)" generator="(preserve|rewrite)"> -->\s*$/
const CLOSE_RE = /^\s*<!-- <\/es-plus:region id="([^"]+)"> -->\s*$/
const META_RE = /^\s*\/\/ __esPlusHandoff: (.+)$/

const OPEN_MARK = (id: string): string =>
  `<!-- <es-plus:region id="${id}" kind="host" generator="preserve"> -->`
const CLOSE_MARK = (id: string): string => `<!-- </es-plus:region id="${id}"> -->`

const TOOLBAR_HINT =
  '<!-- host 区域：可在此添加自定义工具栏/操作区；重生成按原字节保留（managed 区手改会被拒绝） -->'

/** FNV-1a 32 位（`Math.imul` 与平台无关）。 */
function fnv1a(text: string, seed: number): number {
  let hash = seed >>> 0
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

/** 内容哈希（16 位十六进制；与产物信封同算法，非安全哈希）。 */
export function handoffHash(text: string): string {
  const a = fnv1a(text, 0x811c9dc5)
  const b = fnv1a(text, 0x9e3779b9)
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')
}

function linesOf(code: string): string[] {
  return code.replace(/\r\n/g, '\n').split('\n')
}

/**
 * 提取页面里的 host 区（按标记顺序；正文为标记之间的原始行，保持缩进与空行）。
 * 标记不成对 → `invalid-base`。
 */
export function extractHostRegions(code: string): HandoffHostRegion[] {
  const lines = linesOf(code)
  const out: HandoffHostRegion[] = []
  for (let i = 0; i < lines.length; i++) {
    const m = OPEN_RE.exec(lines[i])
    if (!m) continue
    const [, id, kind] = m
    if (kind !== 'host') continue
    let j = i + 1
    while (j < lines.length) {
      const c = CLOSE_RE.exec(lines[j])
      if (c && c[1] === id) break
      j++
    }
    if (j >= lines.length) {
      throw new HandoffError('invalid-base', `host 区 "${id}" 缺少结束标记（<!-- </es-plus:region id="${id}"> -->）`)
    }
    const body = lines.slice(i + 1, j).join('\n')
    out.push({ id, startLine: i, endLine: j, body, contentHash: handoffHash(body) })
    i = j
  }
  return out
}

/**
 * 去掉 handoff 元数据行与所有 region 块（开闭标记连同正文）后的代码 —— **managed 区**的确定性视图。
 * 宿主改 host 区正文不会改变它；改 managed 区任意字节都会。
 */
export function regionFreeCode(code: string): string {
  const lines = linesOf(code)
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    if (META_RE.test(lines[i])) continue
    if (OPEN_RE.test(lines[i])) {
      let j = i + 1
      while (j < lines.length && !CLOSE_RE.test(lines[j])) j++
      i = j
      continue
    }
    out.push(lines[i])
  }
  return out.join('\n')
}

/** 读取 handoff 元数据（无则 null；契约不符 → `invalid-base`）。 */
export function readHandoffMeta(code: string): HandoffMeta | null {
  for (const line of linesOf(code)) {
    const m = META_RE.exec(line)
    if (!m) continue
    let parsed: unknown
    try {
      parsed = JSON.parse(m[1])
    } catch {
      throw new HandoffError('invalid-base', 'handoff 元数据不是合法 JSON')
    }
    const meta = parsed as HandoffMeta
    if (!meta || typeof meta !== 'object' || meta.contract !== HANDOFF_CONTRACT) {
      throw new HandoffError(
        'invalid-base',
        `未知 handoff 契约：${JSON.stringify((parsed as { contract?: unknown })?.contract)}（期望 ${HANDOFF_CONTRACT}）`,
      )
    }
    return {
      ...meta,
      files: Array.isArray(meta.files) ? meta.files : [],
      claimed: Array.isArray(meta.claimed) ? meta.claimed : [],
      ejected: Boolean(meta.ejected),
    }
  }
  return null
}

/** 写入 handoff 元数据（替换已有行；插在 `<script …>` 行之后）。 */
export function writeHandoffMeta(code: string, meta: HandoffMeta): string {
  const lines = linesOf(code).filter((l) => !META_RE.test(l))
  const si = lines.findIndex((l) => /^\s*<script\b/.test(l))
  if (si < 0) throw new HandoffError('invalid-base', '页面缺少 <script> 块，无法写入 handoff 元数据')
  lines.splice(si + 1, 0, `// ${HANDOFF_META_MARK}: ${JSON.stringify(meta)}`)
  return lines.join('\n')
}

/** 检查页面当前状态（meta / host 区 / managed 哈希）。 */
export function inspectHandoff(code: string): HandoffInspection {
  return {
    meta: readHandoffMeta(code),
    hostRegions: extractHostRegions(code),
    managedHash: handoffHash(regionFreeCode(code)),
  }
}

/**
 * 在页面模板的固定锚点插入 host 区占位：
 *   - schema wrapper（含 `<es-crud-page>`）：`<es-crud-page …>` 开标签之后；
 *   - SFC 整页（含 `<es-table>`）：`<template>` 之后。
 * 已有同名 host 区时原样返回（幂等）。
 */
export function insertHostRegion(
  code: string,
  id: string = HANDOFF_HOST_TOOLBAR,
  hint: string = TOOLBAR_HINT,
): string {
  if (extractHostRegions(code).some((r) => r.id === id)) return code
  const lines = linesOf(code)
  let at = -1
  if (lines.some((l) => /^\s*<es-table\b/.test(l))) {
    const ti = lines.findIndex((l) => /^\s*<template>\s*$/.test(l))
    if (ti >= 0) at = ti + 1
  } else {
    const wi = lines.findIndex((l) => /^\s*<es-crud-page\b/.test(l))
    if (wi >= 0) {
      const end = lines.findIndex((l, k) => k > wi && /^\s*>\s*$/.test(l))
      if (end >= 0) at = end + 1
    }
  }
  if (at < 0) throw new HandoffError('invalid-base', '找不到可插入 host 区的模板锚点（<es-crud-page> 或 <template>）')
  lines.splice(at, 0, OPEN_MARK(id), `  ${hint}`, CLOSE_MARK(id))
  return lines.join('\n')
}

/** 把页面里某个 host 区的正文替换为给定字节（逐行原样写入；找不到区 → `invalid-base`）。 */
function replaceHostBody(code: string, id: string, body: string): string {
  const lines = linesOf(code)
  const start = lines.findIndex((l) => {
    const m = OPEN_RE.exec(l)
    return !!m && m[1] === id && m[2] === 'host'
  })
  if (start < 0) throw new HandoffError('invalid-base', `新产物里找不到 host 区 "${id}"（无法回落 base 的宿主区）`)
  let end = start + 1
  while (end < lines.length) {
    const c = CLOSE_RE.exec(lines[end])
    if (c && c[1] === id) break
    end++
  }
  if (end >= lines.length) throw new HandoffError('invalid-base', `host 区 "${id}" 缺少结束标记`)
  const bodyLines = body === '' ? [] : body.split('\n')
  lines.splice(start + 1, end - start - 1, ...bodyLines)
  return lines.join('\n')
}

/** 计算单个文件的分区元数据（页面含 host 区；其它文件只有一个 managed 区）。 */
function regionsForFile(file: HandoffFile, pagePath: string): HandoffFileMeta {
  if (file.path === pagePath) {
    const hosts = extractHostRegions(file.code)
    return {
      path: file.path,
      regions: [
        {
          id: HANDOFF_MANAGED_PAGE,
          kind: 'managed',
          contentHash: handoffHash(regionFreeCode(file.code)),
        },
        ...hosts.map((h) => ({ id: h.id, kind: 'host' as const, contentHash: h.contentHash })),
      ],
    }
  }
  const id = file.path.startsWith('schema.') ? HANDOFF_MANAGED_SCHEMA : file.path
  return {
    path: file.path,
    regions: [{ id, kind: 'managed', contentHash: handoffHash(regionFreeCode(file.code)) }],
  }
}

export interface ApplyHandoffInput {
  /** 新生成的产物文件（尚未注入 region / meta）。 */
  freshFiles: readonly HandoffFile[]
  /** 宿主手里的上一版：单文件页面字符串，或完整文件数组（schema 模式 = schema + Page.vue）。 */
  base?: string | readonly HandoffFile[]
}

export interface ApplyHandoffResult {
  files: HandoffFile[]
  meta: HandoffMeta
  /** 从 base 逐字节保留下来的 host 区 id。 */
  preserved: string[]
  pagePath: string
}

/**
 * 把 handoff@1 应用到新生成物（见文件头「重生成」四步）。冲突/非法基础一律抛 `HandoffError`。
 */
export function applyHandoff(input: ApplyHandoffInput): ApplyHandoffResult {
  const fresh = input.freshFiles.map((f) => ({ path: f.path, code: f.code }))
  const pageIndex = fresh.findIndex((f) => f.path.endsWith('.vue'))
  if (pageIndex < 0) throw new HandoffError('invalid-base', '产物里没有 .vue 页面文件，无法应用 handoff')
  const pagePath = fresh[pageIndex].path

  // 1) 新产物插入 host 区占位（幂等）
  fresh[pageIndex] = { ...fresh[pageIndex], code: insertHostRegion(fresh[pageIndex].code, HANDOFF_HOST_TOOLBAR) }

  const preserved: string[] = []
  let carriedClaims: string[] = []

  if (input.base !== undefined) {
    const baseFiles: HandoffFile[] =
      typeof input.base === 'string'
        ? [{ path: pagePath, code: input.base }]
        : input.base.map((f) => ({ path: f.path, code: f.code }))
    const basePage =
      baseFiles.find((f) => f.path === pagePath) ?? (baseFiles.length === 1 ? baseFiles[0] : undefined)
    if (!basePage) throw new HandoffError('invalid-base', `base 里没有页面文件 ${pagePath}`)
    const meta = readHandoffMeta(basePage.code)
    if (!meta) {
      throw new HandoffError(
        'no-handoff-meta',
        `base 页面缺少 ${HANDOFF_CONTRACT} 元数据（// ${HANDOFF_META_MARK}: …）—— 请先用 handoff 模式生成，或整页重生成`,
      )
    }
    if (meta.ejected) {
      throw new HandoffError(
        'ejected',
        `页面已被 eject（宿主接管${meta.ejectedFiles?.length ? `：${meta.ejectedFiles.join(', ')}` : ''}）—— 生成器拒绝覆盖；请自行维护 eject 后的文件`,
      )
    }
    // 2) 校验 base：每个文件的 managed 区不得被手改；claimed 的 managed 区不得被覆盖
    for (const fm of meta.files) {
      const bf = fm.path === pagePath ? basePage : baseFiles.find((f) => f.path === fm.path)
      if (!bf) throw new HandoffError('invalid-base', `base 缺少文件 ${fm.path}`)
      const managed = fm.regions.find((r) => r.kind === 'managed')
      if (!managed) {
        throw new HandoffError('invalid-base', `base 的 handoff 元数据缺少 ${fm.path} 的 managed 区记录`)
      }
      if (meta.claimed.includes(managed.id)) {
        throw new HandoffError(
          'region-claimed',
          `托管区 "${managed.id}"（${fm.path}）已被 esplus_claim 声明为宿主所有 —— 生成器拒绝覆盖；请改用 eject 后自行维护`,
        )
      }
      const current = handoffHash(regionFreeCode(bf.code))
      if (current !== managed.contentHash) {
        throw new HandoffError(
          'region-modified',
          `base 的托管区被手改：${fm.path}（managed 区与 handoff 记录不一致）—— 生成器不会覆盖手改内容；请还原该区域，或 eject 后自行维护`,
        )
      }
    }
    // 3) base 的 host 区正文逐字节回落；host 区的 claimed 声明保留
    const hosts = extractHostRegions(basePage.code)
    for (const h of hosts) {
      fresh[pageIndex] = {
        ...fresh[pageIndex],
        code: replaceHostBody(fresh[pageIndex].code, h.id, h.body),
      }
      preserved.push(h.id)
    }
    const hostIds = new Set(hosts.map((h) => h.id))
    carriedClaims = meta.claimed.filter((id) => hostIds.has(id))
  }

  // 4) 重新计算分区与元数据，写回页面
  const filesMeta = fresh.map((f) => regionsForFile(f, pagePath))
  const meta: HandoffMeta = {
    contract: HANDOFF_CONTRACT,
    generator: 'es-plus',
    files: filesMeta,
    claimed: carriedClaims,
    ejected: false,
  }
  fresh[pageIndex] = { ...fresh[pageIndex], code: writeHandoffMeta(fresh[pageIndex].code, meta) }
  return { files: fresh, meta, preserved, pagePath }
}

export interface ClaimRegionResult {
  code: string
  meta: HandoffMeta
  region: { id: string; kind: 'managed' | 'host'; file: string }
  /** 之前已声明过（幂等重放）。 */
  already: boolean
}

/**
 * `esplus_claim`: 宿主声明对某区域的所有权。
 *   - host 区：记录为已认领（重生成继续保留该区）；
 *   - managed 区：记录为宿主接管 —— 之后以该页为 base 重生成会返回 `region-claimed`（冲突，不覆盖）。
 * 未找到区 → `region-not-found`；无元数据 → `no-handoff-meta`。
 */
export function claimRegion(code: string, regionId: string): ClaimRegionResult {
  const meta = readHandoffMeta(code)
  if (!meta) {
    throw new HandoffError('no-handoff-meta', `页面缺少 ${HANDOFF_CONTRACT} 元数据；请先用 handoff 模式生成`)
  }
  let found: { id: string; kind: 'managed' | 'host'; file: string } | undefined
  for (const fm of meta.files) {
    const r = fm.regions.find((x) => x.id === regionId)
    if (r) {
      found = { id: r.id, kind: r.kind, file: fm.path }
      break
    }
  }
  if (!found) {
    const known = meta.files.flatMap((f) => f.regions.map((r) => `${r.id}(${f.path})`)).join(', ')
    throw new HandoffError('region-not-found', `找不到区域 "${regionId}"；已知区域：${known}`)
  }
  const already = meta.claimed.includes(regionId)
  const nextMeta: HandoffMeta = already ? meta : { ...meta, claimed: [...meta.claimed, regionId] }
  return { code: already ? code : writeHandoffMeta(code, nextMeta), meta: nextMeta, region: found, already }
}

export interface EjectPageResult {
  code: string
  meta: HandoffMeta
}

/**
 * `esplus_eject`: 宿主接管整页（或指定 files）—— 之后以该页为 base 的重生成返回 `ejected` 冲突，不覆盖。
 * 无元数据 → `no-handoff-meta`。
 */
export function ejectPage(code: string, files?: readonly string[]): EjectPageResult {
  const meta = readHandoffMeta(code)
  if (!meta) {
    throw new HandoffError('no-handoff-meta', `页面缺少 ${HANDOFF_CONTRACT} 元数据；请先用 handoff 模式生成`)
  }
  const nextMeta: HandoffMeta = {
    ...meta,
    ejected: true,
    ...(files && files.length ? { ejectedFiles: [...files] } : {}),
  }
  return { code: writeHandoffMeta(code, nextMeta), meta: nextMeta }
}
