#!/usr/bin/env node
/**
 * 守卫：`scripts/lib/source-text.mjs` 的**剥注释**工具自证（G4）。
 *
 * ## 为什么单独一条守卫
 *
 * 这套工具被 `check-header-parity`、`check-motion`、`check-eui-column-prop` 等多个守卫共用。
 * 它一旦坏掉（例如把字符串里的 `//` 当注释、或漏剥某种注释），**所有使用它的守卫都会静默失效** ——
 * 表现是「仍然全绿，但什么都没守住」，比单个守卫写错更危险。
 *
 * 所以这里把它的非空证明提升为独立门禁步骤：工具坏 → 这一步先红，不必等到某个业务守卫
 * 给出可疑的绿。
 *
 * ## 自证覆盖的 11 种情形
 *
 * 见 `selfProofSourceText()`：JS 行注释 / 块注释 / 字符串里的 `//` / 模板字符串 `${}` /
 * CSS 块注释 / `url(http://…)` / HTML 注释 / `.vue` 三种块 + 块外注释 / 真实内容保留 / 行数不漂移。
 *
 * 退出码：0 = 自证全绿；1 = 工具已坏（并指出坏在哪一条）。
 */
import { readFileSync } from 'node:fs'
import { selfProofSourceText, stripCommentsFor, hasCode } from './lib/source-text.mjs'

const failure = selfProofSourceText()
if (failure) {
  console.error(`❌ 剥注释工具自证失败：${failure}`)
  console.error(
    '   这套工具被多个守卫共用；它坏掉后它们会「看起来仍然全绿」。' +
      '先修 scripts/lib/source-text.mjs，再谈别的守卫。',
  )
  process.exit(1)
}

// 额外的现场抽检：证明它在**仓库真实文件**上也不是空转（不是只对合成用例有效）。
const REAL_CASES = [
  ['es-plus-docs/src/components/layout/AppHeader.vue', /search-btn/, true],
  ['docs/theme/docs-chrome.css', /es-search-panel/, true],
]
let checked = 0
for (const [file, re, expect] of REAL_CASES) {
  let src
  try {
    src = readFileSync(file, 'utf8')
  } catch (e) {
    // 文件不存在不算失败（站点可能改名），但要提示 —— 避免「抽检静默跳过」变成新的空转口子
    console.warn(`! 抽检跳过 ${file}：${e.message}`)
    continue
  }
  checked += 1
  const got = hasCode(src, file, re)
  if (got !== expect) {
    console.error(`❌ 真实文件抽检不符：${file} 期望 ${expect} 实际 ${got}`)
    process.exit(1)
  }
}
if (checked < 1) {
  console.error('❌ 真实文件抽检一个都没跑（文件都改名了？）—— 本守卫正在空转')
  process.exit(1)
}

void stripCommentsFor
console.log(`✅ 剥注释工具自证 11 条 + ${checked} 个真实文件抽检通过（被多个守卫共用，坏掉会让它们静默全绿）`)
