#!/usr/bin/env node
/**
 * 守卫：三端（vue3 / vue2 / antdv）同名文件的**共享代码行数**（WP-C5）。
 *
 * ## 为什么是「绝对行数」而不是「比率」
 *
 * 第一版用 Jaccard 比率做棘轮，实测撞到一个**反常**：把 `use-table-resize` 里
 * 完全共享的 13 行算法下沉到 core 后，比率反而从 81% **涨到 83.7%** ——
 * 因为删掉的正是「三端都有」的行，分子分母同减，比率上升。
 * 也就是说：**比率会惩罚真正的去重**，拿它当棘轮会把人往反方向推。
 *
 * 现在的主指标是**三端共享行的绝对条数**（`|A∩B∩C|` 求和）：下沉共享代码它下降，
 * 往三端各抄一段它上升，方向与目标一致。比率仍打印，但只作诊断。
 *
 * ## 口径
 *
 * - 「有意义代码行」= 去空行、去纯注释行后的 trim 文本（三端注释在讲各自差异，
 *   算进去会把说明当镜像）；
 * - 逐文件：`|A∩B∩C|`（三端都出现的行）—— 这就是「同一段实现被抄了三份」的量；
 * - 汇总：各文件求和，**只许降**。
 *
 * ## 已知局限（实测踩过，别把它当完美指标）
 *
 * 它把「**不可避免的胶水**」也算成共享行：把算法下沉到 core 之后，三端剩下的是
 * 结构相同的薄调用块（读几个 DOM 尺寸 → 调 core → 写回 ref），这些行在三端本来就
 * 完全一致。实测 `use-table-resize` 下沉 13 行算法后，共享行从 84 只降到 71 ——
 * 因为新增的调用块又贡献了约 10 行「相同」行。
 *
 * 所以：**数字降得慢不等于没做对**。判断「是否真的收敛」要看两件事一起：
 *   ① 该文件的共享行里，还有多少是**算法/判定逻辑**（可下沉），多少是**胶水**（不可免）；
 *   ② core 侧是否已有对应的单源实现 + 测试（本仓的做法：算法进 core，胶水留渲染器）。
 *
 * ## 纳入范围
 *
 * 只算含运行时逻辑的同名文件（`SCOPE`）。声明、公共 API barrel、按 vxe 大版本分叉的
 * 类型增强登记在 `EXEMPT` 并写明原因；出现**未归类**的三端同名文件 → 红。
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

const ROOTS = {
  vue3: join(ROOT, 'packages/vue3/src'),
  vue2: join(ROOT, 'packages/vue2/src'),
  antdv: join(ROOT, 'packages/adapter-antdv/src'),
}

/** 含运行时逻辑的同名文件（纳入棘轮）。 */
const SCOPE = [
  'composables/use-form-inputs.ts',
  'composables/use-form-layout.ts',
  'composables/use-form-request.ts',
  'composables/use-table-resize.ts',
  'composables/use-table-selection.ts',
  'components/svg-icon/src/svg-icon.vue',
  'locale.ts',
]

/**
 * 逐文件「三端共享行」上限（2026-12 实测，**只许降**）。
 * 收敛一处就下调；降了不调会被「棘轮提醒」点名。
 */
const FILE_CEILINGS = {
  'composables/use-table-resize.ts': 71, // 84 → 71：tabHeight 解析 + 高度算式下沉 core
  'composables/use-table-selection.ts': 2, // 39 → 2：状态机下沉 core 的 createTableSelectionBridge（vue3/vue2 各剩薄绑定）
  'composables/use-form-inputs.ts': 35,
  'composables/use-form-layout.ts': 23,
  'composables/use-form-request.ts': 14,
  'components/svg-icon/src/svg-icon.vue': 14,
  'locale.ts': 2, // 91.7% → 2 行：逻辑进 core 的 createReactiveLocaleBridge
}

/** 三端共享行**合计**上限（只许降；目标见执行方案 WP-C5）。 */
const AGGREGATE_CEILING = 161

/** 排除项 + 原因。键必须真实存在（过期会被点名删除）。 */
const EXEMPT = {
  'vxe-types-augment.ts':
    '类型增强，内容按 target 的 vxe 大版本分叉（vue2 → v3.x；vue3/antdv → v4.x），不是可合并副本',
  'shims-vue.d.ts': '纯声明（*.vue 模块声明），无可合并逻辑',
  'types/index.ts': '公共 API 类型出口，三端对外表面本就应一致',
  'index.ts': '包入口（install / 全局注册），差异只在框架 API 形态',
  'components/es-crud-page/index.ts': '组件入口（install / isPlugin 装配）',
  'components/es-dialog/index.ts': '组件入口',
  'components/es-error-boundary/index.ts': '组件入口',
  'components/es-form/index.ts': '组件入口',
  'components/es-table/index.ts': '组件入口',
  'components/svg-icon/index.ts': '组件入口',
}

/** 收敛提示阈值（行）：实测比登记低这么多，就提示下调棘轮。 */
const SHRINK_HINT_LINES = 5

const failures = []
const fail = (m) => {
  failures.push(m)
  console.error(`✗ ${m}`)
}

function significantLines(text) {
  const out = new Set()
  let inBlock = false
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    let line = raw.trim()
    if (inBlock) {
      const end = line.indexOf('*/')
      if (end === -1) continue
      line = line.slice(end + 2).trim()
      inBlock = false
    }
    if (line.startsWith('/*')) {
      if (!line.includes('*/')) inBlock = true
      continue
    }
    if (!line || line.startsWith('//')) continue
    out.add(line)
  }
  return out
}

function walk(dir, base, out) {
  if (!existsSync(dir)) return
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name)
    if (entry.isDirectory()) walk(abs, join(base, entry.name), out)
    else if (/\.(ts|vue)$/.test(entry.name)) out.add(join(base, entry.name).replace(/\\/g, '/'))
  }
}

// ─── 1) 三端同名文件清单 ────────────────────────────────────────────────
const sets = {}
for (const [name, root] of Object.entries(ROOTS)) {
  const out = new Set()
  walk(root, '', out)
  sets[name] = out
}
if (!sets.vue3.size || !sets.vue2.size || !sets.antdv.size) {
  fail('有端扫不到源文件（目录改名了？请同步本守卫的 ROOTS）')
}
const common = [...sets.vue3].filter((f) => sets.vue2.has(f) && sets.antdv.has(f)).sort()

// ─── 2) 归类完整性 ─────────────────────────────────────────────────────
const scoped = new Set(SCOPE)
const exempt = new Set(Object.keys(EXEMPT))
for (const f of common) {
  if (!scoped.has(f) && !exempt.has(f)) {
    fail(
      `三端同名文件 ${f} 未归类 —— 在 SCOPE 登记（纳入棘轮，要收敛）或在 EXEMPT 登记（写明为何设计如此）`,
    )
  }
}
for (const f of [...scoped, ...exempt]) {
  if (!common.includes(f)) {
    fail(`登记的 ${f} 已不是三端同名文件（改名/合并了？）—— 请从 SCOPE/EXEMPT 删除，保持登记有效`)
  }
}

// ─── 3) 逐文件三端共享行 + 合计 ─────────────────────────────────────────
const texts = {}
for (const [name, root] of Object.entries(ROOTS)) {
  texts[name] = {}
  for (const rel of SCOPE) {
    try {
      texts[name][rel] = significantLines(readFileSync(join(root, rel), 'utf8'))
    } catch {
      texts[name][rel] = null
    }
  }
}

const perFile = []
let sharedTotal = 0
let unionTotal = 0
for (const rel of SCOPE) {
  const a = texts.vue3[rel]
  const b = texts.vue2[rel]
  const c = texts.antdv[rel]
  if (!a || !b || !c) {
    fail(`SCOPE 文件 ${rel} 在某端不存在（改名了？同步本守卫）`)
    continue
  }
  const sharedAll = [...a].filter((v) => b.has(v) && c.has(v)).length
  const union = new Set([...a, ...b, ...c]).size
  sharedTotal += sharedAll
  unionTotal += union
  perFile.push({ file: rel, sharedAll, union, ratio: union === 0 ? 0 : sharedAll / union })
}

for (const { file, sharedAll } of perFile) {
  const ceiling = FILE_CEILINGS[file]
  if (ceiling === undefined) {
    fail(`${file} 没有逐文件上限（新增 SCOPE 文件必须同时登记上限）`)
    continue
  }
  if (sharedAll > ceiling) {
    fail(`${file} 三端共享行 ${sharedAll} 超过登记上限 ${ceiling} —— 三端又抄回了一份`)
  } else if (sharedAll < ceiling - SHRINK_HINT_LINES) {
    console.warn(`! ${file} 三端共享行已降到 ${sharedAll}（登记 ${ceiling}）—— 请下调上限保持棘轮有效`)
  }
}
for (const file of Object.keys(FILE_CEILINGS)) {
  if (!SCOPE.includes(file)) fail(`FILE_CEILINGS 里的 ${file} 不在 SCOPE 中（过期登记）`)
}

if (sharedTotal > AGGREGATE_CEILING) {
  fail(
    `三端共享行合计 ${sharedTotal} 超过上限 ${AGGREGATE_CEILING} —— ` +
      `优先下沉「共享行最多」的文件到 core 的无渲染逻辑层`,
  )
} else if (sharedTotal < AGGREGATE_CEILING - SHRINK_HINT_LINES) {
  console.warn(`! 三端共享行合计已降到 ${sharedTotal}（上限 ${AGGREGATE_CEILING}）—— 请下调 AGGREGATE_CEILING`)
}

if (failures.length) {
  console.error(`\n三端镜像率守卫失败（${failures.length} 项）`)
  process.exit(1)
}

const worst = perFile.sort((x, y) => y.sharedAll - x.sharedAll).slice(0, 3)
console.log(
  `✅ 三端镜像：共享行合计 ${sharedTotal} / 上限 ${AGGREGATE_CEILING}（占并集 ${((sharedTotal / unionTotal) * 100).toFixed(1)}%）；` +
    `${SCOPE.length} 个实现类同名文件、${exempt.size} 个登记排除项；` +
    `最高三位 ${worst.map((w) => `${w.file} ${w.sharedAll} 行`).join(' / ')}`,
)
