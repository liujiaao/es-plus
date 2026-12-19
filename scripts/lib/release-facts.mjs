/**
 * 发布事实单源（P0-4）—— **纯构建器**，不写盘、不打印。
 *
 * ## 为什么单独一个模块
 *
 * `docs/product/facts.json` 是发版事实的派生汇总：发布态、当前/上一版版本、工具面、
 * AI 案例、eval 读数、指南篇数。它要同时被：
 *   · `scripts/gen-release-facts.mjs`（写盘）；
 *   · `scripts/check-release-state.mjs`（守卫，比对生成物是否过期）；
 *   · 后续的实网 gate / e2e（读同一份数字，不再手抄）。
 *
 * 守卫**不能 import 生成器脚本**：模块顶层就写盘，会让「检查」先把被检查对象重写一遍
 * 再比对，永远绿（仓库在子站文档上踩过这个坑）。所以这里只做读源 + 组装，纯函数式；
 * 生成器负责写盘，守卫负责逐字节比对。
 *
 * ## 为什么不取运行时钟
 *
 * `generatedAt` 若用 `new Date()`，每次重跑都会变，生成物就无法幂等、也无法用
 * `--check` 做新鲜度判据。这里取**所有源事实日期里最新的一个**（release-state.checkedAt、
 * 发布日、eval measuredAt、准确率基线 updatedAt、能力地图 updatedAt），输出 ISO 时间。
 * 源没变，输出就逐字节相同。
 *
 * ## 字段口径（lead 在 live gate / e2e 复用）
 *
 *   release        最新**已发布**版本（来自 release-history.releases[0]）+ 当前通道状态/核对日
 *                  · version/date/releasedAt/status/checkedAt/versions/tools
 *   releaseDate    `release.date` 的顶层便捷别名（live gate / e2e 直接读；同一生成器派生）
 *   current        各包 package.json 当前版本（发版后=release.versions；有未发布改动时可不同）
 *   previous       最新发布版本的上一版 8 包版本（2.1.0 的上一版：2.0.0/1.9.0/1.5.1）
 *   tools          main 工具面（tools-list.snapshot.json 实测）：{ full, frontDoor }
 *   previousTools  上一版已发布工具面（2.1.0 的上一版：19 / 13，按 2.0.0 tag 快照实测）
 *   cases          AI 画廊案例：{ total, originAi, originConfig, originHandcrafted, originOther }
 *   eval           last-accuracy.json 读数：rate（0-1 小数）/ ratePercent（两位小数字符串）/
 *                  measuredAt / measuredDate / model / baseline / artifactSource / runId /
 *                  corpusHash / commit / commitFull / target / measurement / corpus
 *   articles       指南注册表（doc-registry.ts 的 docsData）：{ count, en }
 *   mcp            @es-plus/mcp-server 包版本：{ version }
 *   counts         其他可计算计数：{ packages, guides, enGuides, components, capabilities, aiCases }
 *
 * 所有映射的键顺序固定为 `RELEASE_PACKAGES` 的顺序，保证 JSON 可重现。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSiteModule } from './site-module-loader.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

export const RELEASE_HISTORY_FILE = 'docs/product/release-history.json'
export const FACTS_FILE = 'docs/product/facts.json'

/** 发布包清单（键顺序 = facts 里映射的键顺序；与 README / live gate 一致）。 */
export const RELEASE_PACKAGES = Object.freeze({
  '@es-plus/shared': 'shared',
  '@es-plus/mcp-server': 'mcp-server',
  '@es-plus/cli': 'cli',
  '@es-plus/core': 'core',
  '@es-plus/vue3': 'vue3',
  '@es-plus/vue2': 'vue2',
  '@es-plus/adapter-antdv': 'adapter-antdv',
  'create-es-plus': 'create-es-plus',
})

export const PACKAGE_NAMES = Object.freeze(Object.keys(RELEASE_PACKAGES))

const readJson = (root, rel) => JSON.parse(readFileSync(join(root, rel), 'utf8'))

const requireField = (value, label) => {
  if (value === undefined || value === null || value === '') throw new Error(`${label} 缺失`)
  return value
}

const toMs = (value) => {
  const text = String(value ?? '').trim()
  if (!text) return NaN
  return Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T00:00:00.000Z` : text)
}

/** 按 RELEASE_PACKAGES 固定顺序重排版本映射；缺包/非字符串直接抛错。 */
function versionsInPackageOrder(source, label) {
  if (!source || typeof source !== 'object') throw new Error(`${label} 不是对象`)
  const out = {}
  const missing = []
  for (const pkg of PACKAGE_NAMES) {
    const version = source[pkg]
    if (typeof version !== 'string' || !version.trim()) missing.push(pkg)
    else out[pkg] = version
  }
  if (missing.length) throw new Error(`${label} 缺少包版本：${missing.join(', ')}`)
  return out
}

function toolsOf(source, label) {
  if (!source || typeof source !== 'object') throw new Error(`${label} 不是对象`)
  const full = source.full
  const frontDoor = source.frontDoor
  if (!Number.isInteger(full) || !Number.isInteger(frontDoor)) {
    throw new Error(`${label} 必须是 { full: 整数, frontDoor: 整数 }（实际 ${JSON.stringify(source)}）`)
  }
  return { full, frontDoor }
}

function originCounts(cases) {
  if (!Array.isArray(cases) || cases.length === 0) throw new Error('docs/cases/ai-cases.json 的 cases 为空')
  const counts = { total: cases.length, originAi: 0, originConfig: 0, originHandcrafted: 0, originOther: 0 }
  for (const c of cases) {
    if (c?.origin === 'ai') counts.originAi += 1
    else if (c?.origin === 'config') counts.originConfig += 1
    else if (c?.origin === 'handcrafted') counts.originHandcrafted += 1
    else counts.originOther += 1
  }
  return counts
}

/**
 * 组装发布事实（不写盘）。
 *
 * @param {object} [opts]
 * @param {string} [opts.root] 仓库根（测试可注入）
 * @param {() => Promise<Record<string, unknown>>} [opts.loadRegistry] 文档注册表加载器（测试可注入）
 * @returns {Promise<object>} facts 对象（键顺序固定，可 JSON.stringify 重现）
 */
export async function buildReleaseFacts({ root = ROOT, loadRegistry = null } = {}) {
  const state = readJson(root, 'docs/product/release-state.json')
  const history = readJson(root, RELEASE_HISTORY_FILE)
  const releases = Array.isArray(history?.releases) ? history.releases : []
  if (releases.length === 0) throw new Error(`${RELEASE_HISTORY_FILE} 的 releases 为空`)
  const latest = releases[0]
  const previous = latest.previous
  if (!previous || typeof previous !== 'object') {
    throw new Error(`${RELEASE_HISTORY_FILE}：最新发布 ${latest?.version ?? '(缺失)'} 缺少 previous（上一版读数）`)
  }

  const latestVersions = versionsInPackageOrder(latest.versions, `${RELEASE_HISTORY_FILE} releases[0].versions`)
  const previousVersions = versionsInPackageOrder(
    previous.versions,
    `${RELEASE_HISTORY_FILE} releases[0].previous.versions`,
  )
  const releaseTools = toolsOf(latest.tools, `${RELEASE_HISTORY_FILE} releases[0].tools`)
  const previousTools = toolsOf(previous.tools, `${RELEASE_HISTORY_FILE} releases[0].previous.tools`)

  const current = {}
  for (const pkg of PACKAGE_NAMES) {
    current[pkg] = requireField(readJson(root, `packages/${RELEASE_PACKAGES[pkg]}/package.json`).version, `${pkg} version`)
  }
  const mcpVersion = current['@es-plus/mcp-server']

  const snapshot = readJson(root, 'packages/mcp-server/tools-list.snapshot.json')
  const fullTools = snapshot?.profiles?.full
  const frontDoorTools = snapshot?.profiles?.['front-door']
  if (!Array.isArray(fullTools) || !Array.isArray(frontDoorTools)) {
    throw new Error('packages/mcp-server/tools-list.snapshot.json 缺少 profiles.full / profiles.front-door')
  }

  const aiCases = readJson(root, 'docs/cases/ai-cases.json')
  const cases = originCounts(aiCases.cases)

  const accuracy = readJson(root, '__tests__/golden/last-accuracy.json')
  const baseline = readJson(root, '__tests__/golden/accuracy-baseline.json')
  const rate = accuracy?.definition95?.rate
  const pass = accuracy?.definition95?.pass
  const total = accuracy?.definition95?.total
  if (typeof rate !== 'number' || typeof pass !== 'number' || typeof total !== 'number') {
    throw new Error('__tests__/golden/last-accuracy.json 缺少 definition95.rate/pass/total')
  }
  const measuredAt = requireField(accuracy.measuredAt, 'last-accuracy.measuredAt')
  if (!Number.isFinite(Date.parse(measuredAt))) throw new Error(`last-accuracy.measuredAt 非法：${measuredAt}`)
  if (!Number.isInteger(baseline?.version)) throw new Error('__tests__/golden/accuracy-baseline.json 缺少整数 version')

  const capabilityMap = readJson(root, 'docs/product/capability-map.json')
  const components = readJson(root, 'docs/product/components.json')
  if (!Array.isArray(capabilityMap?.rows)) throw new Error('docs/product/capability-map.json 缺少 rows')
  if (!Array.isArray(components?.components)) throw new Error('docs/product/components.json 缺少 components')

  const registry = loadRegistry
    ? await loadRegistry()
    : await loadSiteModule('es-plus-docs/src/docs/doc-registry.ts', { site: 'es-plus-docs' })
  const docsData = registry?.docsData
  if (!docsData || typeof docsData !== 'object') throw new Error('doc-registry.ts 未导出 docsData')
  const guideSlugs = Object.keys(docsData)
  if (guideSlugs.length === 0) throw new Error('doc-registry.ts 的 docsData 为空')
  const enGuides = guideSlugs.filter((slug) => docsData[slug]?.contentEn).length

  // generatedAt = 源事实里最新的日期（不取运行时钟，保证幂等）。
  const candidates = [
    ['release-state.checkedAt', state.checkedAt],
    ['release-state.releasedAt', state.releasedAt],
    [`${RELEASE_HISTORY_FILE} releases[0].date`, latest.date],
    [`${RELEASE_HISTORY_FILE} releases[0].releasedAt`, latest.releasedAt],
    ['last-accuracy.measuredAt', measuredAt],
    ['accuracy-baseline.updatedAt', baseline.updatedAt],
    ['capability-map.meta.updatedAt', capabilityMap.meta?.updatedAt],
  ]
  let newest = { label: '', ms: -Infinity }
  for (const [label, value] of candidates) {
    const ms = toMs(value)
    if (Number.isFinite(ms) && ms > newest.ms) newest = { label, ms }
  }
  if (!Number.isFinite(newest.ms)) {
    throw new Error('无法从 release-state / release-history / eval / capability-map 推导 generatedAt')
  }

  return {
    schemaVersion: 1,
    generatedAt: new Date(newest.ms).toISOString(),
    release: {
      version: requireField(latest.version, `${RELEASE_HISTORY_FILE} releases[0].version`),
      date: requireField(latest.date, `${RELEASE_HISTORY_FILE} releases[0].date`),
      releasedAt: state.releasedAt ?? latest.releasedAt ?? latest.date,
      status: requireField(state.status, 'release-state.status'),
      checkedAt: requireField(state.checkedAt, 'release-state.checkedAt'),
      versions: latestVersions,
      tools: releaseTools,
    },
    // 顶层 releaseDate 是 release.date 的便捷别名（live gate / e2e 常用；单一生成器派生，不会分叉）。
    releaseDate: requireField(latest.date, `${RELEASE_HISTORY_FILE} releases[0].date`),
    current,
    previous: previousVersions,
    tools: { full: fullTools.length, frontDoor: frontDoorTools.length },
    previousTools,
    cases,
    eval: {
      rate,
      ratePercent: (rate * 100).toFixed(2),
      measuredAt,
      measuredDate: measuredAt.slice(0, 10),
      model: requireField(accuracy.model, 'last-accuracy.model'),
      baseline: `v${baseline.version}`,
      artifactSource: accuracy.artifactSource ?? null,
      runId: accuracy.runId ?? null,
      corpusHash: requireField(accuracy.corpusHash, 'last-accuracy.corpusHash'),
      commit: String(accuracy.commit ?? '').slice(0, 8) || null,
      commitFull: accuracy.commit ?? null,
      target: accuracy.target ?? null,
      measurement: accuracy.measurement ?? null,
      corpus: { cases: accuracy.cases ?? null, heldout: accuracy.heldoutCases ?? null },
    },
    articles: { count: guideSlugs.length, en: enGuides },
    mcp: { version: mcpVersion },
    counts: {
      packages: PACKAGE_NAMES.length,
      guides: guideSlugs.length,
      enGuides,
      components: components.components.length,
      capabilities: capabilityMap.rows.length,
      aiCases: cases.total,
    },
  }
}

/** 生成物的稳定序列化（2 空格缩进 + 末尾换行）。生成器与守卫共用同一份。 */
export function serializeReleaseFacts(facts) {
  return `${JSON.stringify(facts, null, 2)}\n`
}

export { ROOT as RELEASE_FACTS_ROOT }
