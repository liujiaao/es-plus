#!/usr/bin/env node
/**
 * 守卫：`sync-*` 产物的**被消费断言**（G6 / WP-G1）。
 *
 * ## 缺陷形态（审计 G6）
 *
 * 同步脚本只证明一件事：三站副本与 `docs/**` 单源**逐字节一致**。
 * 它证明不了副本**被页面真的 import 了**。于是有这样一种静默失效：
 *
 *   同步照常跑 → 字节照常一致 → 门禁全绿 → 而页面早已改读别的数据（或又抄回内联数据）
 *   → 副本成了死文件，单源维护的是没人用的东西。
 *
 * 这不是假想：`check-site-data`（上一轮新增）里「被页面 import」那条判据，
 * 正是在补同一类窟窿；这里把它推广到所有 `sync-*` 家族。
 *
 * ## 判据（每条都对 `SYNC_CONSUMPTION` 登记项执行）
 *
 * 1. **副本存在**：`{site}/{targets}` 必须在；
 * 2. **与单源一致**：字节比对（`sync-*` 的 `--check` 也做，但这里保证本守卫单独跑也有意义）；
 * 3. **被消费**：该站 `src/` 里必须有 import/引用它（`build-only` 项豁免，但必须登记 `why`）；
 * 4. **无豁免漂移**：`NOT_CONSUMED` 里的键必须仍真实存在（页面加了回来就该删豁免）；
 * 5. **登记有效性**：登记的目标文件必须真的存在（防止清单自己过期）。
 *
 * ## 为什么消费判据是「字符串引用」而不是 AST
 *
 * 目标文件可能是 JSON（`import cases from '@/cases/cases.json'`）、可能是生成 JS、
 * 也可能被 `require`/`fetch` 引用。判据取「站内源码出现该相对路径」——
 * 与 `check-contract-consumption` 的取向一致：宁可被同名路径误判，也不要漏。
 * 误判的代价是「漏掉一个真实的死文件」，那才是这条守卫存在的意义。
 *
 * 退出码：0 = 全部被消费；1 = 有死副本 / 漂移 / 过期登记。
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SYNC_CONSUMPTION, NOT_CONSUMED } from './lib/sync-consumption.data.mjs'
import { stripCommentsFor, selfProofSourceText } from './lib/source-text.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
let warnings = 0
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}
const warn = (msg) => {
  warnings += 1
  console.warn(`! ${msg}`)
}

// 0) 依赖的剥注释工具自证
{
  const bad = selfProofSourceText()
  if (bad) {
    console.error(`❌ 剥注释工具自证失败：${bad}`)
    process.exit(1)
  }
}

const norm = (s) => s.replace(/\r\n?/g, '\n')

/** 递归列出目录下的源码文件 */
function walk(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue
      walk(abs, out)
    } else if (/\.(vue|js|ts|mjs|cjs)$/.test(entry.name)) out.push(abs)
  }
  return out
}

/** 站内源码里是否引用了某相对路径（允许 `@/…` 别名与相对路径两种写法） */
function isReferenced(site, targetRel) {
  const srcRoot = join(ROOT, site, 'src')
  const abs = join(ROOT, site, targetRel)
  if (!existsSync(abs)) return { referenced: false, sample: null }
  // 引用写法：`@/cases/cases.json`、`../cases/cases.json`、`@/cases/generated/registry`
  const withoutSrc = targetRel.replace(/^src\//, '')
  const bare = withoutSrc.replace(/\.(json|js|ts)$/, '')
  const needles = [`@/${withoutSrc}`, `@/${bare}`, withoutSrc, bare]
  for (const file of walk(srcRoot, [])) {
    if (file === abs) continue
    const text = stripCommentsFor(readFileSync(file, 'utf8'), file)
    for (const needle of needles) {
      if (text.includes(needle)) {
        return { referenced: true, sample: relative(ROOT, file).replace(/\\/g, '/') }
      }
    }
  }
  return { referenced: false, sample: null }
}

for (const entry of SYNC_CONSUMPTION) {
  const { id, source, targets, sites, rule = 'import', why } = entry

  // 5) 登记有效性：单源必须存在
  if (!existsSync(join(ROOT, source))) {
    fail(`[${id}] 单源 ${source} 不存在（登记过期？）`)
    continue
  }
  if (rule === 'build-only' && !why) {
    fail(`[${id}] rule 为 build-only 时必须写 why（说明构建期怎么消费）`)
  }

  for (const site of sites) {
    const targetRel = targets
    const abs = join(ROOT, site, targetRel)
    const exemptKey = `${site}:${id}`
    const exempted = NOT_CONSUMED[exemptKey]

    // 1) 副本存在
    if (!existsSync(abs)) {
      fail(`[${id}] ${site} 缺少副本 ${targetRel}（运行对应 npm run sync:* ）`)
      continue
    }

    // 2) 与单源一致
    const srcText = norm(readFileSync(join(ROOT, source), 'utf8'))
    const tgtText = norm(readFileSync(abs, 'utf8'))
    // 生成物（registry.js）与单源 json 不同形，不做字节比对 —— 它的一致性由 sync-cases --check 负责
    const isGenerated = targetRel.includes('/generated/')
    if (!isGenerated && srcText !== tgtText) {
      fail(`[${id}] ${site} 的副本与单源 ${source} 不一致（运行对应 npm run sync:* ）`)
    }

    // 3) 被消费
    if (rule === 'import') {
      if (exempted) {
        warn(`[${id}] ${site} 已登记不消费：${exempted}`)
        continue
      }
      const { referenced, sample } = isReferenced(site, targetRel)
      if (!referenced) {
        fail(
          `[${id}] ${site} 里没有任何页面引用 ${targetRel} —— 副本成了死文件` +
            `（单源维护的是没人用的东西）。若该站确实不用它，在 NOT_CONSUMED 登记原因。`,
        )
      } else if (process.env.SYNC_CONSUMPTION_VERBOSE) {
        console.log(`  [${id}] ${site} ← ${sample}`)
      }
    }
  }
}

// 4) 豁免漂移检查：NOT_CONSUMED 的键必须指向仍存在、且**仍未**被引用的目标
for (const [key, why] of Object.entries(NOT_CONSUMED)) {
  const [site, id] = key.split(':')
  const entry = SYNC_CONSUMPTION.find((e) => e.id === id)
  if (!entry) {
    fail(`NOT_CONSUMED 的 ${key} 指向未知家族 ${id}（登记过期）`)
    continue
  }
  if (!entry.sites.includes(site)) {
    fail(`NOT_CONSUMED 的 ${key}：${site} 不在该家族的接收站点里`)
    continue
  }
  if (!why || String(why).trim().length < 4) {
    fail(`NOT_CONSUMED 的 ${key} 必须写原因（当前：${JSON.stringify(why)}）`)
  }
  const { referenced } = isReferenced(site, entry.targets)
  if (referenced) {
    fail(`NOT_CONSUMED 的 ${key} 已经过时：该站现在引用了 ${entry.targets}，请删掉这条豁免`)
  }
}

if (failures.length) {
  console.error(`\nsync 消费断言失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(
  `✅ sync 产物消费断言：${SYNC_CONSUMPTION.length} 个家族 × ${new Set(SYNC_CONSUMPTION.flatMap((e) => e.sites)).size} 站，` +
    `副本存在 / 与单源一致 / 被页面引用；豁免 ${Object.keys(NOT_CONSUMED).length} 条` +
    (warnings ? `（${warnings} 条登记不消费）` : ''),
)
