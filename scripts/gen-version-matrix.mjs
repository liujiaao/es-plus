#!/usr/bin/env node
/**
 * 生成三站的「版本支持矩阵」数据（阶段 4 / WP-S5 · S29）。
 *
 * ## 解决什么
 *
 * 计划要求「版本支持策略页：各包支持的 Vue / UI 库版本矩阵、弃用周期、兼容别名期限」。
 * 这类页面最容易犯的错是**手写声明过期**：`peerDependencies` 提了版本、文档还写着旧的，
 * 没人会报错，读者按文档选却装上不兼容的组合。
 *
 * 所以每一格都从各包 package.json 的 peerDependencies / engines 机械读取，页面只展示。
 *
 * 用法：node scripts/gen-version-matrix.mjs [--check]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname } from 'node:path'
import { MATRIX_SITES, targetOf, moduleForSite } from './lib/version-matrix.mjs'

const isCheck = process.argv.includes('--check')
const expected = moduleForSite()

let changed = 0
for (const site of MATRIX_SITES) {
  const target = targetOf(site)
  const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null
  if (current === expected) continue
  changed++
  if (isCheck) {
    console.error(`✗ 版本矩阵数据过期：${site}/src/data/generated/version-matrix.js`)
    continue
  }
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, expected)
  console.log(`✎ 已写入 ${site}/src/data/generated/version-matrix.js`)
}

const payload = JSON.parse(expected.slice(expected.indexOf('export default ') + 'export default '.length))
// 空扫描防护：矩阵至少要读到几个 peer 声明，否则说明包装满了或路径变了
if (payload.peerNames.length === 0) {
  console.error('❌ 一个 peer 依赖都没读到 —— 包路径变了？本生成器正在空转')
  process.exit(1)
}

if (isCheck) {
  if (changed) {
    console.error('\n运行：npm run matrix:gen')
    process.exit(1)
  }
  console.log(
    `✅ 三站版本矩阵与 packages 一致（${payload.rows.length} 个包 × ${payload.peerNames.length} 个 peer 依赖）`,
  )
} else {
  console.log(
    changed
      ? `✅ 已更新 ${changed} 个模块（${payload.rows.length} 包 / peer 列：${payload.peerNames.join(', ')}）`
      : '✅ 已是最新',
  )
}
