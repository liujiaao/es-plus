#!/usr/bin/env node
/**
 * 守卫：组件「能力边界」数据与三端契约一致（WP-S5 · S27）。
 *
 * ## 验收口径
 *
 * 计划要求「三端差异页与 parity 登记表一致」。本守卫把这句话变成可执行的判据：
 *
 * A. **新鲜度**：三站 `src/data/generated/component-boundaries.js` 必须与从
 *    `renderer-contract.mjs` 重新派生出的结果逐字节一致。改了契约没重跑生成器 → 红。
 *
 * B. **不丢条目**：契约里每条 `deviation` / `knownGaps` 都必须在生成物里出现
 *    （按 contract+key+renderer 三元组比对）。**反向核对**：生成物里的每一条也必须
 *    在契约里真实存在 —— 两个方向都要，否则「文档多写一条」和「少写一条」都发现不了。
 *
 * C. **能映射到组件**：不能有 unmapped 键（有的话页面上永远不显示这条差异）。
 *
 * D. **被页面使用**：主站必须有页面 import 这份数据（否则生成了没人用）。
 *
 * 纪律沿袭：本守卫只 import **纯模块**（契约靠 `await import` 取、派生用 lib 的纯函数），
 * 绝不 import 可执行生成器 —— 否则会先重写被检查对象再比对，永远绿。
 *
 * 退出码：0 = 一致；1 = 有缺口。
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BOUNDARY_SITES, targetOf, moduleForSite, buildBoundaries } from './lib/component-boundaries.mjs'
import { stripCommentsFor, selfProofSourceText } from './lib/source-text.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}

{
  const bad = selfProofSourceText()
  if (bad) {
    console.error(`❌ 剥注释工具自证失败：${bad}`)
    process.exit(1)
  }
}

const contracts = await import('./renderer-contract.mjs')
const contractSet = {
  FORM_RENDER: contracts.FORM_RENDER_CONTRACT,
  FORM_BEHAVIOR: contracts.FORM_BEHAVIOR_CONTRACT,
  COLUMN: contracts.COLUMN_CONTRACT,
  EMIT: contracts.EMIT_CONTRACT,
}

const { items, unmapped } = buildBoundaries(contractSet)

// C. 契约条目必须能映射到组件
if (unmapped.length) {
  fail(
    `有 ${unmapped.length} 条契约差异无法映射到组件：${unmapped.join(', ')} —— ` +
      `在 lib/component-boundaries.mjs 的 KEY_TO_COMPONENT 里登记它们属于哪个组件，否则文档上永远看不到`,
  )
}

// 契约侧的条目集合（三元组）
const expectedKeys = new Set(items.map((i) => `${i.contract}|${i.key}|${i.renderer}`))
if (expectedKeys.size === 0) {
  fail('契约里一条 deviation / knownGaps 都没有 —— 要么契约被清空了，要么字段名变了，本守卫正在空转')
}

const expectedModule = moduleForSite(contractSet)

for (const site of BOUNDARY_SITES) {
  const rel = `${site}/src/data/generated/component-boundaries.js`
  const abs = targetOf(site)
  if (!existsSync(abs)) {
    fail(`${rel} 不存在（运行 npm run boundaries:gen）`)
    continue
  }
  const actual = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')

  // A. 新鲜度
  if (actual !== expectedModule) {
    fail(`${rel} 与契约派生的结果不一致（改了 renderer-contract.mjs 没重跑生成器？）`)
  }

  // B. 双向核对条目集合
  const payload = JSON.parse(actual.slice(actual.indexOf('export default ') + 'export default '.length))
  const actualKeys = new Set()
  for (const [component, rows] of Object.entries(payload.byComponent ?? {})) {
    for (const r of rows) actualKeys.add(`${r.contract}|${r.key}|${r.renderer}`)
  }
  for (const k of expectedKeys) {
    if (!actualKeys.has(k)) fail(`${rel} 缺少契约里的差异条目 ${k}（页面会漏掉这条说明）`)
  }
  for (const k of actualKeys) {
    if (!expectedKeys.has(k)) {
      fail(`${rel} 有契约里不存在的条目 ${k} —— 文档比契约多写了一条（可能是旧数据）`)
    }
  }
}

// D. 三站都必须真正展示这份数据
//
// 2026-12：起初只有主站组件页渲染了能力边界 —— 数据生成到三站却只在主站用，
// 等于子站读者看不到「这三端差异是什么」。现在要求：
//   · 每站至少有一个页面 import 生成物；
//   · **有差异的组件**（生成物里出现的 key）在该站都要有页面挂载展示组件，
//     否则「这站恰好没写那一页」就会让差异悄悄消失。
const SHOWCASE = {
  'es-plus-docs': { file: 'es-plus-docs/src/views/ComponentDoc.vue', marker: 'component-boundaries' },
  'es-pc': { file: 'es-pc/src/components/doc/CapabilityBoundaries.vue', marker: 'component-boundaries' },
  'es-eui': { file: 'es-eui/src/components/doc/CapabilityBoundaries.vue', marker: 'component-boundaries' },
}
/** 每站的「组件页挂载点」：slug → 页面文件（新增组件页时在这里补一行） */
const COMPONENT_PAGES = {
  'es-plus-docs': {
    'es-form': 'es-plus-docs/src/views/ComponentDoc.vue',
    'es-table': 'es-plus-docs/src/views/ComponentDoc.vue',
  },
  'es-pc': {
    'es-form': 'es-pc/src/views/EsForm.vue',
    'es-table': 'es-pc/src/views/EsTable.vue',
  },
  'es-eui': {
    'es-form': 'es-eui/src/views/docs/EsFormDocs.vue',
    'es-table': 'es-eui/src/views/docs/EsTableDocs.vue',
  },
}

const boundaryComponents = [...new Set(items.map((i) => i.component))]
for (const site of BOUNDARY_SITES) {
  const showcase = SHOWCASE[site]
  if (!showcase || !existsSync(join(ROOT, showcase.file))) {
    fail(`${site}: 能力边界展示组件不存在（${showcase?.file ?? '未登记'}）`)
    continue
  }
  const showcaseCode = stripCommentsFor(readFileSync(join(ROOT, showcase.file), 'utf8'), showcase.file)
  if (!showcaseCode.includes(showcase.marker)) {
    fail(`${showcase.file}: 没有引用生成物 component-boundaries —— 数据生成了但没展示`)
  }
  for (const comp of boundaryComponents) {
    const page = COMPONENT_PAGES[site]?.[comp]
    if (!page) {
      fail(`${site}: 有差异的组件 ${comp} 没有登记挂载页（在 COMPONENT_PAGES 里补一行）`)
      continue
    }
    if (!existsSync(join(ROOT, page))) {
      fail(`${site}: ${comp} 的挂载页 ${page} 不存在（改名了？同步 COMPONENT_PAGES）`)
      continue
    }
    const rawPage = readFileSync(join(ROOT, page), 'utf8')
    const pageCode = stripCommentsFor(rawPage, page)
    const mounted =
      // 主站：能力边界小节直接写在 ComponentDoc.vue 的模板里（含 #boundaries 小节）
      pageCode.includes('id="boundaries"') ||
      // 子站：以组件形式挂载
      /<CapabilityBoundaries\b/.test(pageCode)
    if (!mounted) {
      fail(
        `${page}: ${comp} 的页面没有在**模板里挂载**能力边界（只 import 不渲染等于没展示）` +
          ` —— ${site} 读者看不到这三端差异`,
      )
    }
  }
}

if (failures.length) {
  console.error(`\n能力边界守卫失败（${failures.length} 项）`)
  process.exit(1)
}
/** 每类组件各有多少条（报告用：让「某组件突然一条差异都没有」一眼可见） */
const counts = {}
for (const i of items) counts[i.component] = (counts[i.component] ?? 0) + 1
const byComponent = Object.entries(counts).map(([k, v]) => `${k} ${v}`)
console.log(
  `✅ 能力边界：${expectedKeys.size} 条契约差异 × ${BOUNDARY_SITES.length} 站全部同步到页面（${byComponent.join(' / ')}）`,
)
