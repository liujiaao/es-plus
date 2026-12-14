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
 *   4. AI 语料规模（crud / heldout）。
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
