#!/usr/bin/env node
/**
 * W3 —— `tools/list` 预算守卫（宿主每轮要读多少字节）。
 *
 * ## 为什么要守卫「字节数」
 *
 * 工具面收缩（front-door 只留场景路由器 + 组合页 + 确定性支撑工具）的收益不在
 * 「少几个名字」，而在**宿主每轮的上下文开销**：`tools/list` 是随每次请求一起发出去
 * 的，一个 `generate_crud` 的形状就占 80.9 KB。能力没变（`check-scene-parity` 证明
 * `generate_scene` 的四个 scene 逐字节复现），但字节数可以悄悄涨回来 —— 加一个字段、
 * 抄一段描述，没有任何现有守卫会红。数字没有门禁就一定会漂。
 *
 * ## 为什么读快照而不是重新测量
 *
 * 测量要起真 SDK、跑 `client.listTools()`，已在 `tools-list-snapshot.mjs` 里做一次。
 * 本脚本**只读快照文件**，因此必须排在 `tools:list:check` 之后：前者先证明快照与源码
 * 一致（否则这里量的是陈旧产物，与本仓 `generated-artifacts-go-stale` 是同一类陷阱）。
 * 分组 runner 的组内顺序就是执行顺序，故两者放在同一个步进里，顺序写死在这里的注释
 * 和 `GUARD_GROUPS` 中。
 *
 * ## 预算的三种读法
 *
 *   · **总量**（profile 级）：front-door 的出口指标是 < 40 KB；
 *   · **单工具上限**：防止「总量没超、但把某一个工具养成巨无霸」——
 *     `generate_composition` 的描述是一份使用手册，它自己就占了 7.3 KB；
 *   · **档位落差**：front-door 必须显著小于 full，否则收缩被悄悄抵消。
 *
 * 数值是**棘轮**：只许下调，上调必须在 PR 里说明理由（与 `check:ratchet` 同一口径）。
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, relative } from 'node:path'
import { ROOT } from './lib/front-door.mjs'

const SNAPSHOT = join(ROOT, 'packages', 'mcp-server', 'tools-list.snapshot.json')

/** 预算表。单位 KB（1024 字节）。 */
const BUDGETS = {
  'front-door': {
    // W3 出口指标：宿主每轮拿到的工具面 < 40 KB 是**产品口径**（实测 23.5）。
    //
    // 2026-12（G7）：这里原本写 40（= 产品口径本身），而实测只有 21.1 → 白留 18.9 KB，
    // 意味着「涨到 40 才红」。余量棘轮（MAX_SLACK_KB）上线后被点出，按实测 + 余量重定线到 27。
    // 注意：27 是**回归线**，40 仍是产品口径 —— 回归线应当贴近实测，否则它守的不是回归。
    // 2026-12（P1-3b）：新增 esplus_claim / esplus_eject 两个 handoff 工具 + generate_scene 的
    // handoff/base 入参，实测 26.3 KB → 按实测重定线 26 → 27（余量 ~0.7 KB；棘轮照旧只许降）。
    // 2026-12（P1-4b-2c）：generate_composition @4（kind/component/slot/layout/guard）入参与描述
    // 实测 29.1 KB → 按实测重定线 27 → 30（余量 ~0.9 KB；棘轮照旧只许降；最大单工具 9.7 KB）。
    // 2026-12（W3）：coverage_report/spec + evidence 契约增长 → 实测 30.1 KB，预算 31。
    total: 31,
    // 单工具上限：当前最大的是 generate_composition 9.7 KB（它同时是前门的「怎么接线」手册）。
    perTool: 10,
  },
  full: {
    // 默认档**刻意**保持完整（AN-26：默认档不改是兼容性决定，翻默认值要等 AN-25 收敛）。
    // 这里只做棘轮：不许在默认档上继续加肥。
    //
    // 2026-11-10 由 250 / 85 上调到 275 / 95：W2 把两份手写副本（前门旋钮、以及
    // `generate_crud_from_config` 的 configShape）都改成从 shared 权威 schema 派生，
    // 宿主读到的描述随之从手写副本换成 shared 的那一份（合计 +22.9 KB，实测 266.7）。
    // 这不是泄漏，是**有意**采用：手写副本里有事实性错误（例如称 antdv 的 a-table 支持
    // 虚拟滚动，实际两端都没有）。换成权威文案等于让教学面与配置判据同源。
    //
    // 2026-11-10 再上调到 345 / 135（实测 340.8 / 130.5，+60.5 → +74.3 KB）。全部来自
    // 本批（W2 片段镜像退役）：`generate_crud` / `generate_form` / `generate_table` /
    // `generate_dialog` 的**字段形状**改用 shared 的 `SurfaceFieldSchema`（派生前是
    // 「短描述」手写镜像，见旧 `_fragment-shapes.ts`）。shared 的描述更长，且
    // `generate_crud` 把同一份 item 形状内联进 `surfaces.query/table/form` 三处，
    // 字节逐倍放大（单工具 +40.7 KB）。
    //
    // 其中 `rules` / `permissionValue` 两条教学文案原本**只**存在于手写镜像里
    //（`check-fragment-prompts` 曾因派生后丢失而红）—— 已上提到 shared 权威 schema，
    // 否则片段 prompt 会退回「看得见键名、看不见语义」。这不是泄漏，是**有意**采用：
    // 手写副本里有过事实性错误（例如称 antdv 的 a-table 支持虚拟滚动，实际两端都没有）。
    // front-door 仍是出口口径（21.1 KB / 12 工具，未动、不含这些工具）；full 是遗留适配器。
    //
    // 2026-12：**口径修正**，不是放宽。本守卫此前用 `String.length`（UTF-16 码元）计，
    // 中文描述被低估约 0.6%（实测 347.1 KB 字节 vs 345.0 KB 码元）。也就是说
    // 「345 通过」那段时间，宿主实际每轮要读 347.1 KB —— 预算表比现实小了一截。
    // 改为 UTF-8 字节后按**实测值**重新定线：347.1 → 348（余量 ~0.9 KB，棘轮照旧只许降）。
    //
    // 欠账（A6，见 .changeset）：`generate_crud` 133.1 KB 来自 `surfaces.query/table/form`
    // **三处各自内联同一份 `SurfaceFieldSchema`**；把它收敛成一份就能一次拿回 ~40 KB。
    // 在那之前这条线只能贴着实测值走。
    //
    // 2026-12（P1-3b）：新增 `esplus_claim` / `esplus_eject` 两个 handoff@1 宿主工具（前门与 full 都注册）
    // 以及 `generate_scene` 的 `handoff`/`base` 入参 —— 实测 front-door 26.2 KB、full 350.8 KB。
    // 按实测重定线：front-door 26 → 27、full 349 → 352（余量各 ~0.7 / ~1.1 KB；棘轮照旧只许降）。
    // handoff 是「托管分区 + 重生成保留宿主区」的必要宿主闭环；欠账 A6（generate_crud 三面内联同一份
    // SurfaceFieldSchema）收敛后应一次性大幅下调。
    // 2026-12（P1-4b-2c）：generate_composition 支持 @4（kind/component/slot/layout/wire guard）——
    // 工具是 front-door 公开面，nodeShape/wireShape/compositionShape 与描述实测增长约 2.3 KB（front-door
    // 26.8 → 29.1、full 351.3 → 353.7；最大单工具 generate_composition 9.7 KB）。
    // 按实测重定线：front-door 27 → 30、full 352 → 355（余量 ~0.9 / ~1.3 KB；棘轮照旧只许降）。
    // 2026-12（W3）：coverage_report 增加可选 spec + page evidence（与 es-plus.spec@1 对齐），
    // verify_artifact 描述增加 compile 状态；实测 front-door 30.1 / full 355.5。
    // 这是有意的契约增长（仍保持 23/17 工具面与 <40 KB 产品口径），预算随实测 +1 KB。
    total: 356,
    perTool: 136, // 当前最大 generate_crud ≈132 KB（UTF-8 字节，shared 权威文案三面各内联一次）；front-door 最大 generate_composition ≈9.7 KB
  },
}

/**
 * 余量上限（G7）：预算 - 实测 超过这个数就判红，要求把预算下调。
 *
 * 为什么需要：预算表是**人工写死的常量**，实测变小后没人会主动去改小它 ——
 * 于是余量越留越多，守卫能容忍的回归量也跟着变大。极端情况：实测 200 KB、预算 348 KB，
 * 那么「涨回 348」一路绿灯，收缩成果等于没有守卫。
 *
 * 判据取「预算的 2% 或 3 KB，二者取大」：给单次正常波动留空间（描述文案微调），
 * 但不允许把一次收缩的成果白留成余量。
 */
const MAX_SLACK_KB = (budgetTotal) => Math.max(3, budgetTotal * 0.02)

const failures = []
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}

if (!existsSync(SNAPSHOT)) {
  console.error(
    `✗ 缺少 tools/list 快照：${SNAPSHOT}\n` +
      '  先运行 `npm run tools:list:snapshot` 生成基线（本守卫只读它，不自己测量）。',
  )
  process.exit(1)
}

/**
 * 一个工具在 tools/list 里占的**真实传输字节数**（A9）。
 *
 * 旧实现用 `String.length` —— 那是 UTF-16 码元数，**中文描述会被低估约 0.6%**
 * （审计实测 22.7 KB vs 23.6 KiB 就是这个差；本仓 full 档实测 345.0 vs 347.1 KB）。
 * 预算守的是「宿主每轮要读多少字节」，所以必须按 UTF-8 字节算。
 *
 * **本函数是唯一的测量入口**：循环里不许再直接写 `.length`。这样「口径被改回去」
 * 只可能发生在这一个函数里，下面的自证就能咬住它。
 */
const payloadSplit = (t) => ({
  desc: Buffer.byteLength(t.description ?? '', 'utf8'),
  schema: Buffer.byteLength(JSON.stringify(t.inputSchema ?? {}), 'utf8'),
})

const payloadBytes = (t) => {
  const s = payloadSplit(t)
  return s.desc + s.schema
}

/**
 * 自证：体积必须按 UTF-8 字节计（A9）。
 *
 * 这条断言守的是**守卫自己**：口径一旦被改回 `String.length`，预算表就会重新比现实
 * 小一截（中文描述低估 ~0.6%），而「通过」看起来毫无异样 —— 本仓最忌讳的失效形态。
 * 用一段纯 ASCII 与一段纯中文各测一次：两者的 char 长度都是 2，字节数一个 2 一个 6。
 */
{
  // 断言的是**测量入口本身**（不是 Buffer 的行为）：两个汉字 = 6 字节，2 个字符。
  // 若有人把 payloadSplit 改回 `.length`，这里会立刻拿到 2 而不是 6。
  const probe = payloadSplit({ description: '中文', inputSchema: {} })
  if (probe.desc !== 6) {
    console.error(
      `✗ 自证失败：'中文' 的 description 应计 6 字节，实测 ${probe.desc} —— ` +
        '口径已退回 String.length（UTF-16 码元），预算表会比现实小一截。',
    )
    process.exit(1)
  }
  const probeSchema = payloadSplit({ description: '', inputSchema: { a: '中' } })
  if (probeSchema.schema === Buffer.byteLength(JSON.stringify({ a: '中' }), 'utf8')) {
    // 这条只是确认 schema 也走同一入口（JSON.stringify 后的字节）
  } else {
    console.error('✗ 自证失败：schema 体积未按 UTF-8 字节计')
    process.exit(1)
  }
}

const snap = JSON.parse(readFileSync(SNAPSHOT, 'utf8'))

// ── 快照新鲜度（G7）─────────────────────────────────────────────────────
// 本守卫只读快照、不自己测量（测量要起真 SDK）。所以必须证明「这份快照是当前源码的」：
// 否则源码改大后若忘记重新生成，这里量到的是旧字节数 —— 预算"通过"，
// 而宿主实际拿到的已经是另一坨更大的 JSON。指纹由生成器写入。
{
  const hashOf = () => {
    const h = createHash('sha256')
    const walk = (dir) => {
      const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
      for (const e of entries) {
        const q = join(dir, e.name)
        if (e.isDirectory()) walk(q)
        else if (e.name.endsWith('.ts')) {
          // 与 tools-list-snapshot 一致：仓库相对路径 + CRLF→LF 归一，Windows 与 CI Linux 哈希一致
          h.update(relative(ROOT, q).replace(/\\/g, '/'))
          h.update(readFileSync(q, 'utf8').replace(/\r\n/g, '\n'))
        }
      }
    }
    walk(join(ROOT, 'packages', 'mcp-server', 'src'))
    return h.digest('hex').slice(0, 16)
  }
  if (!snap.sourceHash) {
    fail(
      '快照没有 sourceHash 字段（旧格式）—— 无法证明它对应当前源码。' +
        ' 运行 `npm run tools:list:snapshot` 重新生成。',
    )
  } else {
    const current = hashOf()
    if (current !== snap.sourceHash) {
      fail(
        `tools/list 快照已过期（源码指纹 ${current} ≠ 快照 ${snap.sourceHash}）—— ` +
          '先运行 `npm run tools:list:snapshot`，否则这里量的是旧产物（预算可能假绿）。',
      )
    }
  }
}
const kb = (a, b) => (a + b) / 1024
const fmt = (n) => n.toFixed(1)



const measured = {}
for (const [profile, budget] of Object.entries(BUDGETS)) {
  const names = snap.profiles?.[profile]
  if (!Array.isArray(names) || names.length === 0) {
    fail(`快照里没有 ${profile} 的工具名单（结构变了请同步本守卫）`)
    continue
  }

  let desc = 0
  let schema = 0
  const per = []
  for (const name of names) {
    const t = snap.tools?.[name]?.[profile]
    if (!t) {
      fail(`${profile}: 名单里有 ${name}，但快照没有它的定义`)
      continue
    }
    // 唯一测量入口（见 payloadSplit 的说明）；拆成描述/schema 只为诊断输出。
    const { desc: d, schema: s } = payloadSplit(t)
    desc += d
    schema += s
    per.push({ name, kb: kb(d, s) })
  }
  const total = kb(desc, schema)
  measured[profile] = { total, tools: names.length }

  if (total > budget.total) {
    const top = per.sort((a, b) => b.kb - a.kb).slice(0, 3).map((x) => `${x.name} ${fmt(x.kb)} KB`)
    fail(
      `${profile} 的 tools/list 总量 ${fmt(total)} KB 超出预算 ${budget.total} KB（最大：${top.join('、')}）`,
    )
  }
  // 余量棘轮（G7）：实测比预算小太多 → 说明预算该下调了，否则退化的容忍量被白留。
  {
    const slack = budget.total - total
    const allowed = MAX_SLACK_KB(budget.total)
    if (slack > allowed) {
      fail(
        `${profile} 的实测 ${fmt(total)} KB 比预算 ${budget.total} KB 少了 ${fmt(slack)} KB` +
          `（允许余量 ${fmt(allowed)} KB）—— 请把 BUDGETS.${profile}.total 下调到 ${Math.floor(total + allowed)} KB，` +
          '否则这段余量会让未来的回归一路绿灯（棘轮只许降）',
      )
    }
  }

  for (const { name, kb: size } of per) {
    if (size > budget.perTool) {
      fail(`${profile}: ${name} 单工具 ${fmt(size)} KB 超出上限 ${budget.perTool} KB`)
    }
  }
}

// 档位落差：front-door 存在的意义是把宿主的选择面与字节量一起压下来。
// 若两者接近，说明某个重量级工具漏回了 front-door（或 full 被瘦身到无差别）。
if (measured['front-door'] && measured.full) {
  const fd = measured['front-door'].total
  const full = measured.full.total
  if (fd >= full) {
    fail(`front-door 的 ${fmt(fd)} KB 不小于 full 的 ${fmt(full)} KB —— 收缩已被抵消`)
  } else if (full / fd < 4) {
    fail(
      `front-door 只有 full 的 ${fmt(full / fd)} 分之一（预期 ≥ 4）—— ` +
        '检查是否有重量级工具回到了 front-door',
    )
  }
}

if (!failures.length) {
  const parts = Object.entries(measured).map(
    ([p, m]) => `${p} ${fmt(m.total)} KB / ${m.tools} 个工具（预算 ${BUDGETS[p].total} KB）`,
  )
  console.log(`✅ tools/list 预算：${parts.join('；')}`)
  process.exit(0)
}

process.exit(1)
