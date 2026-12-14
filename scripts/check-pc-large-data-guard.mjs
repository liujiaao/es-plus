#!/usr/bin/env node
/**
 * es-pc 大数据 demo 守卫（静态，无需浏览器）。
 *
 * 2026-12-10/11 审计：es-pc `/advanced` 的「万行数据」系列 demo 把 1 万行（部分 5 万行）
 * 直接交给 a-table，且只传 `v-model:pagination` 却没开 `options.localPagination` ——
 * 组件不切片（displayDataSource 返回全量 dataSource），a-table 一次渲染全部行，
 * 实测点「加载示例」后主线程冻结 **>10 分钟**；原文案「渲染需短暂等待」不成立。
 * （同一批 demo 里，多选示例 1000 行/pageSize 10 也因此翻页失效、跨页勾选无意义。）
 *
 * 约定（本守卫钉死）：
 *   1. `es-pc/src/views/es-advanced/VirtualTable*.vue` 这类大数据 demo 必须
 *      `localPagination: true`（请求模式 demo 走 httpRequest 的除外）；
 *   2. 文案不得再声称「一次渲染 1 万条 / 需短暂等待」——实际是冻结，应写明
 *      「内存中 1 万行 · 客户端分页（a-table 无虚拟滚动）」。
 *
 * 用法：`node scripts/check-pc-large-data-guard.mjs`；退出码 0 = 通过。
 */
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'
import { requireFloor } from './lib/guard-hardening.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const DIR = join(ROOT, 'es-pc/src/views/es-advanced')

const files = readdirSync(DIR).filter((n) => /^VirtualTable.*\.vue$/.test(n))
const failures = []

// 扫描面下限：本守卫的**全部**断言都在下面这个循环里 —— 一旦 demo 改名
// （比如统一成 LargeDataTable.vue），files 变成空数组，循环 0 次，断言集合为空，
// 于是打印「✅ 0 个…均按页渲染」并 exit 0。空集通过是最危险的绿灯。
const floor = requireFloor(files.length, 4, ' VirtualTable* 大数据 demo')
if (floor) failures.push(floor)

for (const name of files) {
  const file = join(DIR, name)
  const src = readFileSync(file, 'utf8')
  const rel = relative(ROOT, file)
  // 请求模式（httpRequest/apiParams）由后端分页，不需要 localPagination
  const isRequestMode = /httpRequest\s*:|apiParams\s*:/.test(src)
  if (!isRequestMode && !/localPagination\s*:\s*true/.test(src)) {
    failures.push(`${rel}: 大数据 demo 未开 options.localPagination —— a-table 会一次性渲染全量行（冻结页面）`)
  }
  if (/一次渲染\s*1\s*万|渲染需短暂等待/.test(src)) {
    failures.push(`${rel}: 文案仍声称「一次渲染 1 万 / 短暂等待」，与实测冻结 >10 分钟不符`)
  }
}

if (failures.length) {
  console.error(`\n❌ es-pc 大数据 demo 守卫失败：${failures.length} 条`)
  for (const f of failures) console.error('  - ' + f)
  process.exit(1)
}
console.log(`✅ es-pc 大数据 demo 守卫：${files.length} 个 VirtualTable* demo 均按页渲染且文案如实`)
