#!/usr/bin/env node
/**
 * 生成三站的「组件能力边界」数据（阶段 4 / WP-S5 · S27）。
 *
 * ## 解决什么
 *
 * 计划要求「每个组件页增加能力边界小节：三端差异（来自 parity 登记表自动生成）、
 * 降级实现、已知限制」，验收口径是「三端差异页与 parity 登记表一致」。
 *
 * 注意计划里点名的 `parity-known-gaps.json` **在仓库里并不存在** —— 这些差异真实写在
 * `scripts/renderer-contract.mjs` 的 `deviation` / `knownGaps` 字段上（三端契约单源）。
 * 所以这里从**契约模块派生**，而不是新建一份 JSON 手抄一遍：
 * 手抄必然分叉，而分叉的那一天没有任何守卫会红。
 *
 * ## 产物
 *
 * `{site}/src/data/generated/component-boundaries.js`，形状：
 *   { byComponent: { 'es-form': [ {kind,kindLabel,contract,key,renderer,reason} ] }, total, unmapped }
 *
 * 三站共用同一份内容（差异是**组件能力**层面的，与站点无关）——
 * 但每站各生成一份模块，理由与子站文档相同：不同打包器的模块解析规则不同，
 * 而「站内普通 import」是两边都稳的形态。
 *
 * 用法：node scripts/gen-component-boundaries.mjs [--check]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname } from 'node:path'
import { BOUNDARY_SITES, targetOf, moduleForSite } from './lib/component-boundaries.mjs'

const isCheck = process.argv.includes('--check')

// 契约模块（纯数据，import 无副作用）
const contracts = await import('./renderer-contract.mjs')
const contractSet = {
  FORM_RENDER: contracts.FORM_RENDER_CONTRACT,
  FORM_BEHAVIOR: contracts.FORM_BEHAVIOR_CONTRACT,
  COLUMN: contracts.COLUMN_CONTRACT,
  EMIT: contracts.EMIT_CONTRACT,
}

const expected = moduleForSite(contractSet)

let changed = 0
for (const site of BOUNDARY_SITES) {
  const target = targetOf(site)
  const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null
  if (current === expected) continue
  changed++
  if (isCheck) {
    console.error(`✗ 能力边界数据过期：${site}/src/data/generated/component-boundaries.js`)
    continue
  }
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, expected)
  console.log(`✎ 已写入 ${site}/src/data/generated/component-boundaries.js`)
}

// 未映射的契约键必须显式失败：新加一条差异但页面不显示，是这条链路最可能的失效方式
const payload = JSON.parse(expected.slice(expected.indexOf('export default ') + 'export default '.length))
if (payload.unmapped.length) {
  console.error(
    `❌ 有 ${payload.unmapped.length} 条契约差异无法映射到组件：${payload.unmapped.join(', ')}\n` +
      '   在 lib/component-boundaries.mjs 的 KEY_TO_COMPONENT 里登记它属于哪个组件；' +
      '否则这条差异永远不会出现在文档上。',
  )
  process.exit(1)
}

if (isCheck) {
  if (changed) {
    console.error('\n运行：npm run boundaries:gen')
    process.exit(1)
  }
  console.log(`✅ 三站能力边界数据与契约一致（${payload.total} 条 × ${BOUNDARY_SITES.length} 站）`)
} else {
  console.log(
    changed
      ? `✅ 已更新 ${changed} 个模块（共 ${payload.total} 条边界：${Object.entries(payload.byComponent)
          .map(([k, v]) => `${k} ${v.length}`)
          .join(' / ')}）`
      : '✅ 已是最新',
  )
}
