#!/usr/bin/env node
/**
 * 守卫：请求漏斗的函数不得在渲染器里**再写一份**（D8）。
 *
 * ## 为什么需要这条
 *
 * `checkQueryFields` / `formatConfigOut` / `queryTableListMethod` 是请求管线的三个判据/漏斗，
 * 三端（vue3 / vue2 / antdv）此前**各写了一份**，而且不是逐字相同：
 *
 *   · 判据不同：core 要求「4 个键齐全」，三端写成「对象里的键都在白名单」——后者
 *     放过部分映射，于是 `{total,pageSize,current}`（漏 tableData）被当成完整映射
 *     原样采用，`tableData` 为 undefined → 表格**静默空表**（已修）。
 *   · 键名不同：core 内部用 `listData`，用户面用 `tableData`，两份副本各自挑了一个。
 *
 * 这类副本的代价不是「多几行」，而是**同一份配置在不同入口行为不同**，且没有任何
 * 报错。本守卫把「不许再出现本地定义」变成机器判据。
 *
 * 允许名单刻意留空：真有例外必须写清原因，而不是默默放过。
 */
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

/** 必须来自 `@es-plus/core` 的请求漏斗函数。 */
const CORE_ONLY = [
  'checkQueryFields',
  'checkConfigTableOut',
  'formatConfigOut',
  'queryTableListMethod',
  'runQueryTableList',
  // D8 同类副本：事件回调调用（`beforeRequest` / `afterResponse` 的宿主钩子）。
  // 三端曾各写一份 `getListenToCallBack`（9/7/7 行，逻辑逐字相同）→
  // 收敛到 core 的 `invokeListenToCallBack`；旧名一并纳入，防止按老名字再写一份。
  'invokeListenToCallBack',
  'getListenToCallBack',
]

/** 渲染器文件（三端各一份表格实现）。 */
const RENDERERS = [
  'packages/vue3/src/components/es-table/src/component.vue',
  'packages/vue2/src/components/es-table/component.vue',
  'packages/adapter-antdv/src/components/es-table/src/component.vue',
]

/**
 * 例外登记：`${file}::${fn}` → 原因。
 *
 * 加条目等于承认「这一端暂时不能共用」，必须写清为什么 —— 而且要能**缩小**：
 * 每次收敛掉一处就删掉一行，条目数只许降（下面 `DEBT_MAX` 是棘轮）。
 */
const ALLOW = {}

/** 债务棘轮：登记条目数不得超过此值（只许降）。D8 三批收敛完毕 → 0。 */
const DEBT_MAX = 0

const failures = []
const fail = (m) => {
  failures.push(m)
  console.error(`✗ ${m}`)
}

for (const file of RENDERERS) {
  const abs = join(ROOT, file)
  if (!existsSync(abs)) {
    fail(`渲染器文件不存在：${file}（路径变了？请同步本守卫）`)
    continue
  }
  const src = readFileSync(abs, 'utf-8').replace(/\r\n?/g, '\n')

  for (const fn of CORE_ONLY) {
    // 本地定义形态：`const fn = ` / `function fn(` / `export function fn(`（排除 `.fn(` 调用）
    const re = new RegExp(`^\\s*(?:export\\s+)?(?:const|let|var|function|async function)\\s+${fn}\\b`, 'm')
    if (re.test(src)) {
      const key = `${file}::${fn}`
      if (ALLOW[key]) continue
      fail(
        `${file} 里又出现了本地 \`${fn}\` 定义 —— 请求漏斗必须来自 @es-plus/core（三份副本已经漂移过一次）`,
      )
    }
  }
}

// 棘轮：债务条数只许降。收敛掉一处后请删掉对应的 ALLOW 行并下调 DEBT_MAX。
const debt = Object.keys(ALLOW)
if (debt.length > DEBT_MAX) {
  fail(`登记的债务条目 ${debt.length} 条超过棘轮上限 ${DEBT_MAX} —— 不许新增例外（应删掉已收敛的条目）`)
}

if (failures.length) {
  console.error(`\n请求漏斗单源守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(
  `✅ 请求漏斗单源：${RENDERERS.length} 个渲染器文件里没有 ${CORE_ONLY.join(' / ')} 的本地定义；` +
    `已知债务 ${debt.length}/${DEBT_MAX} 条`,
)
