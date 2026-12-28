#!/usr/bin/env node
/**
 * 文档数字 ↔ 可计算事实守卫（WP-G10）。
 *
 * ## 为什么需要它
 *
 * 2026-12 审计在 `check-readme-claims` 里只找到 5 类被绑定的数字（契约类型数、
 * EsDialog API、DialogOptions、语料规模、降幅）。README 与架构文档里其余的数字 ——
 * 「19 个工具收缩到 13 个」「~345 KB 降到 ~23 KB」这类 —— **没有任何守卫**，
 * 于是它们能自由漂移。审计实测的漂移已经发生过：
 *   · `packages/mcp-server/src/tools/index.ts` 的注释写「generate_crud 80.9 KB」，
 *     快照里实际是 132.3 KB；
 *   · `AI-NATIVE-ARCHITECTURE.md` 写「语料 188 条 CRUD」，实际 227；
 *   · 同一个文件的「front-door 12 工具」实际 13。
 *
 * 手写数字不是笔误问题，是**承诺与交付分叉**的问题：读者按 345 KB 做的容量规划，
 * 在 400 KB 时不会有任何红灯。所以这里把「文档里出现的数字」与「从源码/快照算出来的
 * 数字」做**相等性**断言（不是「出现过某词」式的启发）。
 *
 * ## 覆盖面
 *
 * 只绑定**能从产物直接算出**的数字（可机器核对，无需人判断）：
 *   1. 工具总数（full profile）与 front-door profile 的工具数；
 *   2. `tools/list` 的有效载荷体积（KB，按 UTF-8 字节算）；
 *   3. 契约类型数（PUBLIC_CONTRACT_TYPES）与 formtype 数（VALID_FORM_TYPES）；
 *   4. AI 语料规模（crud / heldout）；
 *   5. 迁移指南：当前工具面（full / front-door）与真实迁移案例的证据文件；
 *   6. benchmark 的「当前实测」快照 ↔ `last-accuracy.json` / `accuracy-baseline.json`
 *      （含 en 腿与 core 的口径拆分、弱维分母与 corpusHash / measuredAt）。
 *
 * 每个断言都写清「哪个文件、哪一句、期望多少、实际多少」，并附上该数字的**唯一来源**
 * —— 下一个维护者不需要猜：数字变了要么改文案，要么说明产物为什么变了。
 *
 * ## 为什么不直接解析 markdown AST
 *
 * 这些数字都以「中文量词 + 阿拉伯数字」的形式出现（`19 个工具`、`~345 KB`），
 * 且同类表述会在正文、表格、注释里重复。用针对性正则 + 显式锚点比通用解析更稳：
 * 一旦某句话被改写导致正则不匹配，**这里会判红**（而不是静默漏检），
 * 维护者据此更新锚点 —— 这正是我们要的「改文案必须动守卫」。
 *
 * 用法：node scripts/check-doc-numbers.mjs
 * 退出码：0 = 全部一致；1 = 有漂移或锚点失效。
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { requireFloor } from './lib/guard-hardening.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SNAPSHOT = join(ROOT, 'packages/mcp-server/tools-list.snapshot.json')

let failed = false
const failures = []
const fail = (msg) => {
  failed = true
  failures.push(msg)
}

const read = (rel) => {
  const abs = join(ROOT, rel)
  if (!existsSync(abs)) {
    fail(`文件缺失：${rel}`)
    return ''
  }
  return readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
}

// ── 事实来源 1：MCP 工具面快照 ────────────────────────────────────────────
if (!existsSync(SNAPSHOT)) {
  console.error(`❌ 缺少工具面快照 ${relative(ROOT, SNAPSHOT)} —— 先运行 npm run tools:list:gen`)
  process.exit(1)
}
const snap = JSON.parse(readFileSync(SNAPSHOT, 'utf8'))
const fullTools = snap.profiles?.full ?? []
// profile 名带连字符（`front-door`），必须用方括号取值 —— 点号会被当成减法。
const frontDoorTools = snap.profiles?.['front-door'] ?? []
if (!fullTools.length || !frontDoorTools.length) {
  console.error('❌ 快照里的 profiles.full / profiles.front-door 为空 —— 守卫无法证明任何事')
  process.exit(1)
}

/**
 * `tools/list` 的有效载荷体积（KB）。
 *
 * 口径必须与 `check-surface-budget.mjs` 完全一致，否则两个守卫会对同一份快照
 * 得出不同数字（那比没有守卫更糟）。快照里每个工具按 profile 分开存
 * （`snap.tools[name]['front-door']` / `['full']`），因为同一工具在两个档位的
 * 描述可以不同。
 *
 * 这里刻意按 **UTF-8 字节** 计而不是 `String.length`（后者是 UTF-16 码元，
 * 中文描述会被低估约 4% —— 审计实测 22.7 KB vs 23.6 KiB 正是这个差异）；
 * README 的「~345 KB」与「~23 KB」是取整写法，断言时给 ±2 KB 容差。
 */
function payloadKb(names, profile) {
  let bytes = 0
  for (const name of names) {
    const t = snap.tools?.[name]?.[profile]
    if (!t) continue
    const text = (t.description ?? '') + JSON.stringify(t.inputSchema ?? {})
    bytes += Buffer.byteLength(text, 'utf8')
  }
  return { bytes, kb: bytes / 1024 }
}

const fullKb = payloadKb(fullTools, 'full')
const fdKb = payloadKb(frontDoorTools, 'front-door')

// ── 事实来源 2：契约常量 ─────────────────────────────────────────────────
const publicTypesSrc = read('packages/core/src/public-types.ts')
const contractCount = (publicTypesSrc.match(/PUBLIC_CONTRACT_TYPES\s*=\s*\[([\s\S]*?)\]\s*as const/)?.[1] ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean).length
const formTypeCount = (
  read('packages/core/src/contract.generated.ts').match(/VALID_FORM_TYPES\s*=\s*\[([\s\S]*?)\]\s*as const/)?.[1] ?? ''
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean).length
if (!contractCount) fail('未能从 public-types.ts 解析出 PUBLIC_CONTRACT_TYPES 数量（守卫失明）')
if (!formTypeCount) fail('未能从 contract.generated.ts 解析出 VALID_FORM_TYPES 数量（守卫失明）')

// ── 事实来源 3：AI 语料规模 ──────────────────────────────────────────────
function countCaseFiles() {
  const out = { crud: 0, all: 0 }
  const walk = (dir) => {
    if (!existsSync(dir)) return
    for (const name of readdirSync(dir)) {
      const abs = join(dir, name)
      const st = statSync(abs)
      if (st.isDirectory()) walk(abs)
      else if (name.endsWith('.json') && /^(?!last-accuracy|accuracy-baseline)/.test(name)) {
        out.all += 1
        if (/crud/i.test(abs) || /^cases[\\/]/.test(relative(join(ROOT, '__tests__/golden'), abs))) out.crud += 1
      }
    }
  }
  walk(join(ROOT, '__tests__/golden'))
  return out
}

/**
 * 断言「文档里写的是 N」。
 *
 * `anchors` 是若干 `{ file, pattern, label }`：pattern 必须命中，且**第一个捕获组**
 * 解析成数字后必须等于 `expected`。命中不到 ⇒ 判红（锚点失效，说明文案被改了，
 * 守卫必须跟着改，否则它守的就是一句已经不存在的话）。
 */
function expectNumber({ expected, unit, source, anchors }) {
  for (const a of anchors) {
    const src = read(a.file)
    if (!src) continue
    const m = a.pattern.exec(src)
    if (!m) {
      fail(
        `${a.file}：找不到「${a.label}」的锚点 —— 文案被改写过，请更新本守卫的 pattern。\n` +
          `     期望数字：${expected}${unit}（来源：${source}）`,
      )
      continue
    }
    const got = Number(String(m[1]).replace(/,/g, ''))
    if (!Number.isFinite(got)) {
      fail(`${a.file}：「${a.label}」的捕获组不是数字（${m[1]}）`)
      continue
    }
    if (got !== expected) {
      fail(
        `${a.file}：${a.label} 写的是 ${got}${unit}，实测是 ${expected}${unit}\n` +
          `     来源：${source}\n` +
          `     → 改文案，或确认产物为什么变了（若产物是对的，改本守卫的期望值并说明原因）。`,
      )
    }
  }
}

// ── 断言 1：工具总数与 profile 收缩 ──────────────────────────────────────
expectNumber({
  expected: fullTools.length,
  unit: ' 个工具',
  source: `tools-list.snapshot.json 的 profiles.full（${fullTools.length} 项）`,
  anchors: [
    {
      file: 'README.md',
      pattern: /把\s*(\d+)\s*个工具收缩到\s*\d+\s*个/,
      label: 'full 档工具数',
    },
  ],
})
expectNumber({
  expected: frontDoorTools.length,
  unit: ' 个工具',
  source: `tools-list.snapshot.json 的 profiles.front-door（${frontDoorTools.length} 项）`,
  anchors: [
    {
      file: 'README.md',
      pattern: /把\s*\d+\s*个工具收缩到\s*(\d+)\s*个/,
      label: 'front-door 档工具数',
    },
  ],
})

// mcp-server 文档的架构图也写工具数；组合页必须指向 generate_composition。
{
  const doc = read('es-plus-docs/src/docs/mcp-server.md')
  const m = /Tools \((\d+)\)/.exec(doc)
  if (!m) {
    fail('es-plus-docs/src/docs/mcp-server.md：找不到架构图的「Tools (N)」锚点')
  } else if (Number(m[1]) !== fullTools.length) {
    fail(
      `es-plus-docs/src/docs/mcp-server.md：架构图写 Tools (${m[1]})，tools-list.snapshot.json 的 full 是 ${fullTools.length}`,
    )
  }
  if (/组合页声明式[^\n]*generate_crud_from_config/.test(doc)) {
    fail('es-plus-docs/src/docs/mcp-server.md：组合页 B 层仍指向 generate_crud_from_config（应为 generate_composition）')
  }
}

// ── 断言 2：tools/list 体积（允许 ±2 KB 的四舍五入写法）─────────────────
{
  const src = read('README.md')
  const m = /`tools\/list`\s*因此从\s*~?(\d+(?:\.\d+)?)\s*KB\s*降到\s*~?(\d+(?:\.\d+)?)\s*KB/.exec(src)
  if (!m) {
    fail(
      'README.md：找不到「tools/list 从 X KB 降到 Y KB」的锚点 —— 文案被改写过，请更新本守卫。\n' +
        `     实测：full ${fullKb.kb.toFixed(1)} KB / front-door ${fdKb.kb.toFixed(1)} KB`,
    )
  } else {
    const gotFull = Number(m[1])
    const gotFd = Number(m[2])
    // 文案写的是「~345」这种取整值；允许 2 KB 取整误差，但不允许数量级漂移
    if (Math.abs(gotFull - fullKb.kb) > 2) {
      fail(
        `README.md：full 档 tools/list 写 ${gotFull} KB，实测 ${fullKb.kb.toFixed(1)} KB（UTF-8 字节）\n` +
          `     → 预算表在 check-surface-budget.mjs；两者必须同源。`,
      )
    }
    if (Math.abs(gotFd - fdKb.kb) > 2) {
      fail(
        `README.md：front-door 档 tools/list 写 ${gotFd} KB，实测 ${fdKb.kb.toFixed(1)} KB（UTF-8 字节）`,
      )
    }
  }
}

// ── 断言 3：契约类型数 / formtype 数（README 已有守卫，这里防「别处又写一遍」）──
expectNumber({
  expected: contractCount,
  unit: ' 个契约类型',
  source: 'packages/core/src/public-types.ts 的 PUBLIC_CONTRACT_TYPES',
  anchors: [
    { file: 'README.md', pattern: /(\d+)\s*个跨渲染器契约类型/, label: '契约类型数（README）' },
  ],
})

// ── 断言 4：AI 语料规模（架构文档）──────────────────────────────────────
{
  const { all } = countCaseFiles()
  const goldenCases = read('__tests__/golden/last-accuracy.json')
  let corpus = null
  try {
    corpus = JSON.parse(goldenCases)
  } catch {
    corpus = null
  }
  if (corpus && typeof corpus.cases === 'number') {
    // 架构文档里出现过「188 条 CRUD / 166 heldout + 22 派生」这种过期口径。
    // 这里只钉「当前产物里的数字必须出现在文档里」，并把具体数字交给产物。
    const arch = read('packages/mcp-server/AI-NATIVE-ARCHITECTURE.md')
    const claimed = arch.match(/CRUD\s*(\d+)\s*条/)
    if (claimed && Number(claimed[1]) !== corpus.cases) {
      fail(
        `packages/mcp-server/AI-NATIVE-ARCHITECTURE.md：CRUD 语料写 ${claimed[1]} 条，` +
          `last-accuracy.json 实测 ${corpus.cases} 例\n` +
          `     → 架构文档不该手写语料规模，改成「见 last-accuracy.json」或同步数字。`,
      )
    }
    if (!claimed) {
      // 没写就不判红：这条断言只管「写了就必须对」，不强制文档必须写数字。
    }
  }
  if (all === 0) {
    fail('__tests__/golden 下一个用例文件都没扫到 —— 语料路径变了，本守卫正在空转')
  }
}

// ── 断言 5：迁移指南（当前工具面 + 真实案例证据）──────────────────────────
// `migration.md` 曾把 v2.0.0 发布时的 19 / 13 写成「当前」工具总数（实际已 23 / 17），
// 而「真实迁移案例」如果只写故事、证据文件被改名/删除，读者按路径找不到任何东西。
// 这里钉住两件事：数字与快照同源；案例引用的真实资产确实存在且正文真的引用了它们。
{
  const src = read('es-plus-docs/src/docs/migration.md')
  const m = /当前 main 已增至 full \*\*(\d+)\*\* \/ front-door \*\*(\d+)\*\*/.exec(src)
  if (!m) {
    fail('migration.md：找不到「当前 main 已增至 full N / front-door M」锚点 —— 文案被改写，请同步本守卫')
  } else {
    if (Number(m[1]) !== fullTools.length) {
      fail(`migration.md：当前工具面写 full ${m[1]}，工具快照是 ${fullTools.length}`)
    }
    if (Number(m[2]) !== frontDoorTools.length) {
      fail(`migration.md：当前工具面写 front-door ${m[2]}，工具快照是 ${frontDoorTools.length}`)
    }
  }
  const MIGRATION_EVIDENCE = [
    'docs/cases/generated/legacy-erp-api.config.json',
    'docs/cases/generated/legacy-erp-api.json',
    'docs/cases/generated/legacy-erp-api.mock.js',
    'docs/cases/generated/legacy-erp-api.meta.json',
    'docs/cases/ai-cases.json',
    'docs/examples/native/filter-table.vue',
    'docs/cases/cases-metrics.json',
    'es-eui/src/examples/dialog/Drawer.vue',
    'es-eui/src/cases/generated/legacy-erp-api.json',
    'es-eui/src/components/ai-case-host.vue',
    'docs/demos/composition/compat.json',
    'docs/product/capability-map.json',
    '__tests__/e2e-runtime/tests/ai-gallery.spec.ts',
  ]
  for (const rel of MIGRATION_EVIDENCE) {
    if (!existsSync(join(ROOT, rel))) fail(`migration.md 的迁移案例证据文件缺失：${rel}`)
    else if (!src.includes(rel)) {
      fail(`migration.md 未引用迁移案例证据文件 ${rel} —— 案例必须可复核（正文要给出真实文件路径）`)
    }
  }
}

// ── 断言 6：benchmark 的当前实测快照 ↔ 评测产物 ───────────────────────────
// benchmark 曾把 en 腿 definition95（75.79%，144/190）写进 `core` 的 en 列，
// 而 `core` 的 en 值是 byLanguage.en = 52.11%（99/190）—— 两个口径不同定义、不同分母，
// 且页面读数与 artifact 各自漂移时没有任何守卫。这里逐项对账（快照必须与产物一致；
// 夜间 eval 换了读数就该同步更新本页）：
//   · definition95 / scoped / core / en 腿 / exactIntentFull / compileRate / typecheck；
//   · 弱维（completeness，分母 = 全部 heldout）的率与分子/分母；
//   · 快照的 measuredAt / corpusHash / baseline version。
{
  const bench = read('es-plus-docs/src/docs/benchmark.md')
  let art = null
  let base = null
  try { art = JSON.parse(read('__tests__/golden/last-accuracy.json')) } catch { fail('benchmark 守卫：last-accuracy.json 无法解析') }
  try { base = JSON.parse(read('__tests__/golden/accuracy-baseline.json')) } catch { fail('benchmark 守卫：accuracy-baseline.json 无法解析') }
  if (art && base) {
    const num = (v) => Number(v)
    const rate2 = (v) => Number((v * 100).toFixed(2))
    const enHeldout = art.observedRows.rows - art.fewshotDerivedCases
    const find = (re, label) => {
      const m = re.exec(bench)
      if (!m) fail(`benchmark.md：找不到「${label}」行 / 锚点（格式变了？请同步本守卫）`)
      return m
    }
    const expectRate = (label, got, expected) => {
      if (Math.abs(num(got) - expected) > 0.005) fail(`benchmark.md：${label} 写 ${got}%，产物是 ${expected}%`)
    }
    const expectInt = (label, got, expected) => {
      if (num(got) !== expected) fail(`benchmark.md：${label} 写 ${got}，产物是 ${expected}`)
    }

    let m = find(/\| `definition95`（门禁） \| \*\*([\d.]+)%\*\*（(\d+)\/(\d+)）/, 'definition95')
    if (m) {
      expectRate('definition95.rate', m[1], rate2(art.definition95.rate))
      expectInt('definition95.pass', m[2], art.definition95.pass)
      expectInt('definition95.total', m[3], art.definition95.total)
    }
    m = find(/\| `scoped zero-edit` \| \*\*([\d.]+)%\*\*（(\d+)\/(\d+)）/, 'scoped zero-edit')
    if (m) {
      expectRate('scoped zero-edit', m[1], rate2(art.inSchemaIntentScoped))
      expectInt('scoped zero-edit.pass', m[2], art.definition95.zeroEdit.pass)
      expectInt('scoped zero-edit.total', m[3], art.definition95.zeroEdit.total)
    }
    m = find(/\| `core`（zh \/ en，`byLanguage`） \| \*\*([\d.]+)%\*\*（zh，(\d+) 留出）\/ \*\*([\d.]+)%\*\*（en，(\d+) 留出）/, 'core')
    if (m) {
      expectRate('core.zh', m[1], rate2(art.coreRate))
      expectInt('core.zh 分母（留出）', m[2], art.heldoutCases)
      expectRate('core.en', m[3], rate2(art.byLanguage.en))
      expectInt('core.en 分母（留出）', m[4], enHeldout)
    }
    m = find(/\| `en` 腿 `definition95`（观测） \| \*\*([\d.]+)%\*\*（(\d+)\/(\d+)）/, 'en 腿 definition95')
    if (m) {
      expectRate('en 腿 definition95', m[1], rate2(base.en.definition95))
      expectInt('en 腿 definition95.pass', m[2], Math.round(base.en.definition95 * enHeldout))
      expectInt('en 腿 definition95.total', m[3], enHeldout)
    }
    m = find(/\| `exactIntentFull` \| \*\*([\d.]+)%\*\*/, 'exactIntentFull')
    if (m) expectRate('exactIntentFull', m[1], rate2(art.exactIntentFull))
    m = find(/\| `compileRate` \| \*\*([\d.]+)%\*\*（(\d+)\/(\d+)）/, 'compileRate')
    if (m) {
      expectRate('compileRate', m[1], rate2(art.compileRate))
      expectInt('compileRate.compiled', m[2], art.compileCompiled)
      expectInt('compileRate.measured', m[3], art.compileMeasured)
    }
    m = find(/\| `typecheck` \| \*\*([\d.]+)%\*\*（(\d+)\/(\d+)）/, 'typecheck')
    if (m) {
      expectRate('typecheck', m[1], rate2(art.typecheck.rate))
      expectInt('typecheck.ok', m[2], art.typecheck.ok)
      expectInt('typecheck.measured', m[3], art.typecheck.measured)
    }
    // 弱维：completeness（分母 = 全部 heldout 行），与 gated（NL-stated）不可相减。
    if (!/弱维（`completeness`，分母 = 全部 \d+ 条留出/.test(bench)) {
      fail('benchmark.md：弱维行必须写明 completeness 与分母口径（分母 = 全部 heldout 条）—— 否则读者会把两个分母混用')
    }
    for (const dim of ['permissions', 'tableBtns', 'operationColumn', 'membership', 'dataOptions']) {
      const c = art.completeness?.[dim]
      if (!c) { fail(`benchmark 守卫：last-accuracy.json 缺 completeness.${dim}`); continue }
      const dimRe = new RegExp('`' + dim + '` ([\\d.]+)%（(\\d+)\\/(\\d+)）')
      const dm = dimRe.exec(bench)
      if (!dm) { fail(`benchmark.md：找不到弱维 ${dim} 的「rate%（pass/applicable）」写法`); continue }
      expectRate(`弱维 ${dim}`, dm[1], rate2(c.rate))
      expectInt(`弱维 ${dim}.pass`, dm[2], c.pass)
      expectInt(`弱维 ${dim}.applicable`, dm[3], c.applicable)
    }
    // 快照身份：日期 / 语料哈希 / 基线版本 必须与产物一致。
    if (!bench.includes(`measuredAt ${art.measuredAt}`)) fail(`benchmark.md：快照日期未写 measuredAt ${art.measuredAt}（或与产物不一致）`)
    if (!bench.includes(`corpusHash ${art.corpusHash}`)) fail(`benchmark.md：快照未写 corpusHash ${art.corpusHash}（或与产物不一致）`)
    if (!bench.includes(`baseline v${base.version}`)) fail(`benchmark.md：快照未写 baseline v${base.version}（或与 accuracy-baseline.json 不一致）`)
  }
}

// ── 扫描面下限：本守卫读的文件数必须达标，否则说明路径整体变了 ────────────
const floorErr = requireFloor(
  ['README.md', 'packages/core/src/public-types.ts', 'packages/core/src/contract.generated.ts'].filter((p) =>
    existsSync(join(ROOT, p)),
  ).length,
  3,
  ' 事实来源文件',
)
if (floorErr) fail(floorErr)

if (failed) {
  console.error(`❌ 文档数字与实测事实不符（${failures.length} 处）：\n`)
  for (const f of failures) console.error(`  · ${f}\n`)
  process.exit(1)
}

console.log(
  `✅ 文档数字 ↔ 实测事实一致：` +
    `工具面 ${frontDoorTools.length}/${fullTools.length}、` +
    `tools/list ${fullKb.kb.toFixed(1)} KB → ${fdKb.kb.toFixed(1)} KB、` +
    `契约类型 ${contractCount}、formtype ${formTypeCount}`,
)
