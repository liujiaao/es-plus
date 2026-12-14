/**
 * 守卫脚本的共用「检查报告器」（WP-G1 · G3）。
 *
 * ## 为什么要它
 *
 * `scripts/` 下 99 个脚本各自写了几乎一样的 `fail`（其中 67 个是同一形态）。
 * 重复的代价不是行数，是**约定会漂**：错误前缀有的 `✗` 有的 `❌`，
 * 退出码有的 `process.exit(1)` 有的 `process.exitCode = 1`，
 * 「扫描到 0 项」有的报绿有的报红。读者在不同守卫的日志之间切换时要重新适应。
 *
 * 更麻烦的是**迁移**：想统一「空扫描即失败」这类判据时，得在 99 个文件里各改一遍，
 * 于是没人改。
 *
 * ## 用法
 *
 * ```js
 * import { createReporter } from './lib/report.mjs'
 * const report = createReporter({ label: '可访问性基线守卫' })
 * report.fail('某条判据不满足')   // 打印 ✗，记一条
 * report.ok('全部通过')          // 打印 ✅
 * report.finish()               // 有失败则打印汇总并 exit(1)
 * ```
 *
 * 需要「不只打印、还要收集原因字符串」时用 `report.failures`（数组）。
 */
import process from 'node:process'

/** 统一失败前缀：全仓守卫日志里只用这一个（此前有 ✗ / ❌ / FAIL 三种） */
export const FAIL_PREFIX = '✗'
export const OK_PREFIX = '✅'

/**
 * @param {object} opts
 * @param {string} opts.label 守卫名（用于汇总行，如「能力边界守卫」）
 * @param {(msg: string) => void} [opts.onFail] 额外的失败副作用（少数脚本要做统计）
 */
export function createReporter({ label = '检查', onFail } = {}) {
  /** @type {string[]} */
  const failures = []
  let passCount = 0

  const fail = (msg) => {
    failures.push(msg)
    if (onFail) onFail(msg)
    console.error(`${FAIL_PREFIX} ${msg}`)
  }

  const ok = (msg) => {
    passCount += 1
    if (msg) console.log(`${OK_PREFIX} ${msg}`)
  }

  const warn = (msg) => {
    console.warn(`⚠ ${msg}`)
  }

  /**
   * 收尾：有失败 → 汇总 + exit(1)；否则打印一行成功摘要。
   *
   * 「扫描到 0 项」不该自动算绿 —— 那需要各脚本显式判断（例如 requireFloor），
   * 本函数不做隐式假设，避免把「没扫到」静默当成功。
   */
  const finish = (summary) => {
    if (failures.length) {
      console.error(`\n${label}失败（${failures.length} 项）`)
      process.exit(1)
    }
    console.log(summary || `${OK_PREFIX} ${label}通过（${passCount} 项）`)
    return true
  }

  return {
    fail,
    ok,
    warn,
    finish,
    get failures() {
      return failures
    },
    get failed() {
      return failures.length > 0
    },
    get passCount() {
      return passCount
    },
  }
}
