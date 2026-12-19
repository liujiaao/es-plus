#!/usr/bin/env node
/**
 * 发布事实生成器（P0-4）：`docs/product/facts.json`。
 *
 * ## 为什么需要它
 *
 * 发版事实此前散在五处手抄：`release-state.json`（发布态）、`RELEASE.md` / 发布说明
 * （上一版版本与工具面）、`last-accuracy.json`（eval 读数）、`ai-cases.json`（案例数）、
 * `tools-list.snapshot.json`（工具面）。每处各写一遍的结果是：2.1.0 收尾时 release-state
 * 写着旧工具面 19/15，而 `@es-plus/mcp-server@2.0.0` tag 的快照实测是 19/13 —— 同一事实
 * 两个数字，读者无法判断信哪个。
 *
 * `docs/product/release-history.json` 记录发布历史，本脚本把它与 release-state、
 * 8 包 package.json、工具面快照、AI 案例、eval 产物、文档注册表、能力地图**现场归并**成
 * `docs/product/facts.json`。守卫（`check:release-state`）用同一份纯构建器重算并逐字节
 * 比对：源变了而 facts 没重生成，直接红。
 *
 * ## 生成物必须可重现（幂等）
 *
 * `generatedAt` 不取运行时钟，而是取所有源事实日期里最新的一个（见
 * `scripts/lib/release-facts.mjs` 头注）。同一份源重复运行输出逐字节相同，`--check` 才有意义。
 *
 * 用法：
 *   node scripts/gen-release-facts.mjs            # 写 docs/product/facts.json
 *   node scripts/gen-release-facts.mjs --check    # 只校验是否最新（CI / 守卫用）
 *
 * 退出码：0 = 已生成 / 与磁盘一致；1 = 构建失败或产物过期。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  FACTS_FILE,
  RELEASE_FACTS_ROOT,
  buildReleaseFacts,
  serializeReleaseFacts,
} from './lib/release-facts.mjs'

const CHECK = process.argv.includes('--check')
const target = join(RELEASE_FACTS_ROOT, FACTS_FILE)

let facts
try {
  facts = await buildReleaseFacts()
} catch (err) {
  console.error(`❌ 发布事实构建失败：${err.message}`)
  process.exit(1)
}
const expected = serializeReleaseFacts(facts)
const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null

const summary =
  `release ${facts.release.version}（${facts.release.date} · ${facts.release.status}）· ` +
  `tools ${facts.tools.full}/${facts.tools.frontDoor}（上一版 ${facts.previousTools.full}/${facts.previousTools.frontDoor}）· ` +
  `eval ${facts.eval.ratePercent}%（${facts.eval.artifactSource}/${facts.eval.runId ?? 'runId=null'}）· ` +
  `AI 案例 ${facts.cases.total}（ai ${facts.cases.originAi} / config ${facts.cases.originConfig} / handcrafted ${facts.cases.originHandcrafted}）· ` +
  `指南 ${facts.articles.count}（en ${facts.articles.en}）· generatedAt ${facts.generatedAt}`

if (CHECK) {
  if (current === null) {
    console.error(`✗ ${FACTS_FILE} 不存在（运行 npm run gen:release-facts）`)
    process.exit(1)
  }
  if (current !== expected) {
    console.error(`✗ ${FACTS_FILE} 与源事实不一致（运行 npm run gen:release-facts）`)
    console.error(`  期望：${summary}`)
    process.exit(1)
  }
  console.log(`✅ ${FACTS_FILE} 与源事实一致（${summary}）`)
  process.exit(0)
}

if (current === expected) {
  console.log(`✅ ${FACTS_FILE} 已是最新，无需写入（${summary}）`)
} else {
  writeFileSync(target, expected)
  console.log(`✎ 已写入 ${FACTS_FILE}（${summary}）`)
}
