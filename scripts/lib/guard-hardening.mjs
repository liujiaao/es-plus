/**
 * 守卫加固的公共小工具（WP-G1）。
 *
 * ## 为什么需要它
 *
 * 2026-12 审计在 111 个 `check-*.mjs` 里定位到三类「能静默变绿」的形态，
 * 它们的共同点是：**判据本身没错，但判据的输入可以为空**。
 *
 *   1. **空集即绿**：`files.filter(/^VirtualTable/)` 扫不到任何文件时循环 0 次，
 *      断言集合为空 ⇒ 打印「✅ 0 个…全部合规」并 exit 0。改个文件名就绕过。
 *      → `requireFloor()`：扫描面低于下限就判红，并提示「本守卫正在空转」。
 *   2. **`catch { continue }`**：目录被改名 / 文件读不了时静默跳过该文件。
 *      → `createSkipCounter()`：跳过数超过阈值就判红（少量跳过是常态，全跳过不是）。
 *   3. **`--update` 洗白**：任何人跑一次即可把新增违规写进基线，且不需要任何理由。
 *      → `isBless()` / `blessNote()`：改名为 `--bless`，必须同时给 `--reason=…`，
 *      理由随基线一起落盘（`blessedBy` / `blessedReason` / `blessedAt`），CI 里禁用。
 *
 * 这三个都是「让守卫自己承认扫不到东西」，比再加 100 条断言更能提高整套门禁的可信度。
 */

/**
 * 扫描面下限：少于 `min` 个样本就判红。
 *
 * @param {number} count 实际扫描/命中的样本数
 * @param {number} min   下限（取「当前真实数量」的 60%~80%，别写死成 1）
 * @param {string} what  扫的是什么（进错误信息，让人知道该改哪里）
 * @returns {string|null} 失败信息；null = 通过
 */
export function requireFloor(count, min, what) {
  if (count >= min) return null
  return (
    `只扫到 ${count} 个${what}（下限 ${min}）—— 目录/命名变了，本守卫正在空转，` +
    `请同步扫描规则。空集通过是最危险的绿灯：它看起来守住了，其实什么都没守。`
  )
}

/**
 * 跳过计数器：把 `catch { continue }` 变成「可解释的少量跳过」。
 *
 * 用法：
 *   const skips = createSkipCounter({ maxRatio: 0.1, label: '设计令牌扫描' })
 *   ...
 *   try { … } catch { skips.add(rel) ; continue }
 *   ...
 *   const err = skips.check()
 *
 * `maxRatio` 是「跳过数 / 访问数」的上限。默认 0.1：偶尔有一两个读不了的文件正常，
 * 超过一成说明路径或权限已经坏了。
 */
export function createSkipCounter({ maxRatio = 0.1, label = '扫描' } = {}) {
  const skipped = []
  let visited = 0
  return {
    visit() {
      visited += 1
    },
    add(what) {
      skipped.push(String(what))
    },
    get visited() {
      return visited
    },
    get skipped() {
      return skipped.length
    },
    /** @returns {string|null} */
    check() {
      if (!skipped.length) return null
      const ratio = visited ? skipped.length / visited : 1
      if (ratio <= maxRatio) return null
      const sample = skipped.slice(0, 5).join(', ')
      return (
        `${label}跳过了 ${skipped.length}/${visited} 个文件（上限 ${Math.round(maxRatio * 100)}%）—— ` +
        `多半是目录改名或权限问题，不是「这些文件没问题」。例：${sample}`
      )
    },
  }
}

/** 当前是否处于 `--bless` 模式（旧的 `--update` 已改名并禁用）。 */
export function isBless() {
  return process.argv.includes('--bless')
}

/** 旧参数名被误用时给出明确指引（而不是静默把它当成「不更新」）。 */
export function rejectLegacyUpdateFlag() {
  if (process.argv.includes('--update')) {
    console.error(
      '❌ `--update` 已停用：它会让人在不写任何理由的情况下把新增违规洗进基线。\n' +
        '   改用 `--bless --reason="为什么这批新增是可接受的"`，理由会随基线一起落盘。',
    )
    process.exit(1)
  }
}

/**
 * 读取 `--reason=…`（`--bless` 必填），并在 CI 里拒绝 bless。
 *
 * @returns {string} 理由文本（非空）
 */
export function blessNote() {
  if (process.env.CI) {
    console.error(
      '❌ 不允许在 CI 里 --bless：基线只能由人在本地、带理由地推进，否则「基线」会变成' +
        '「当前状态」的同义词，守卫也就失去了意义。',
    )
    process.exit(1)
  }
  const arg = process.argv.find((a) => a.startsWith('--reason='))
  const reason = arg ? arg.slice('--reason='.length).trim() : ''
  if (!reason || reason.length < 8) {
    console.error(
      '❌ --bless 必须带 `--reason="…"`（至少 8 个字符，写清为什么这批新增可接受）。\n' +
        '   这条理由会写进基线文件的 blessedReason，未来的 reviewer 靠它判断当时的决定。',
    )
    process.exit(1)
  }
  return reason
}

/** 组装带出处信息的基线对象（每次 bless 都能追溯是谁、何时、为什么）。 */
export function withBlessMeta(baseline, reason) {
  return {
    ...baseline,
    blessedReason: reason,
    blessedAt: new Date().toISOString().slice(0, 10),
  }
}
