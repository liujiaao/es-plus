#!/usr/bin/env node
/**
 * 守卫：版本支持矩阵与 `package.json` 一致（WP-S5 · S29）。
 *
 * ## 守的是什么
 *
 * 版本矩阵的失败方式不是「页面报错」，而是**声明过期**：某包的 `peerDependencies`
 * 提升了下限、页面还写着旧值 —— 读者照着页面选版本，装上不兼容的组合；
 * 而且没有任何构建会因此变红。
 *
 * 判据：
 *
 * A. **新鲜度**：三站生成物与「从 packages/ 重新读取」的结果逐字节一致；
 * B. **逐格核对**：生成物里每个包的 peer 版本范围必须等于该包 `package.json` 的真实值
 *    （不是同一份数据自比 —— 而是拿磁盘上的 package.json 再读一次）；
 * C. **不丢包**：`MATRIX_PACKAGES` 里的每个包都必须在矩阵里出现；
 * D. **被页面使用**：主站必须有页面 import 这份数据。
 *
 * 纪律：只 import 纯模块 `lib/version-matrix.mjs`，绝不 import 可执行生成器。
 *
 * 退出码：0 = 一致；1 = 有缺口。
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MATRIX_PACKAGES, MATRIX_SITES, targetOf, moduleForSite } from './lib/version-matrix.mjs'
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

const expected = moduleForSite()
const expectedPayload = JSON.parse(expected.slice(expected.indexOf('export default ') + 'export default '.length))

// 空扫描防护：一个 peer 都没读到说明路径变了
if (expectedPayload.peerNames.length === 0) {
  fail('矩阵里一个 peer 依赖都没有 —— 包路径变了，本守卫正在空转')
}

for (const site of MATRIX_SITES) {
  const rel = `${site}/src/data/generated/version-matrix.js`
  const abs = targetOf(site)
  if (!existsSync(abs)) {
    fail(`${rel} 不存在（运行 npm run matrix:gen）`)
    continue
  }
  const actual = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')

  // A. 新鲜度
  if (actual !== expected) {
    fail(`${rel} 与 packages 的真实声明不一致（改了 package.json 没重跑生成器？运行 npm run matrix:gen）`)
  }

  // B + C：逐格核对（拿磁盘上的 package.json 再读一次）
  const payload = JSON.parse(actual.slice(actual.indexOf('export default ') + 'export default '.length))
  const byName = new Map(payload.rows.map((r) => [r.name, r]))
  for (const { dir, name } of MATRIX_PACKAGES) {
    const row = byName.get(name)
    if (!row) {
      fail(`${rel} 缺少包 ${name}（MATRIX_PACKAGES 里有，矩阵里没有）`)
      continue
    }
    const real = JSON.parse(readFileSync(join(ROOT, dir, 'package.json'), 'utf8'))
    const realPeer = real.peerDependencies ?? {}
    for (const [dep, range] of Object.entries(realPeer)) {
      if (row.peerDependencies[dep] !== range) {
        fail(
          `${rel} 的 ${name} · ${dep} 写的是 ${row.peerDependencies[dep] ?? '(空)'}，` +
            `但 package.json 是 ${range} —— 页面上的版本范围已过期`,
        )
      }
    }
    // 反向：矩阵里多出来的 peer（包已经删掉这个 peer 了）
    for (const dep of Object.keys(row.peerDependencies)) {
      if (!(dep in realPeer)) {
        fail(`${rel} 的 ${name} 仍列着 peer ${dep}，但 package.json 已经不再声明它`)
      }
    }
  }
}

// E. 问题反馈路径（同一工作包 S29 的另一半）
//
// 计划要求「Issue 模板区分三端不一致 / 文档错误 / AI 生成错误，并要求附配置 JSON」。
// 模板是纯 YAML、不会被任何构建校验 —— 删掉一个模板或去掉「必须附配置」的约束
// 都不会有人发现，直到某天收到一条无法复现的 issue。
const ISSUE_KINDS = [
  ['.github/ISSUE_TEMPLATE/parity_mismatch.yml', '三端不一致', ['parity']],
  ['.github/ISSUE_TEMPLATE/docs_issue.yml', '文档错误', ['docs']],
  ['.github/ISSUE_TEMPLATE/ai_generation_issue.yml', 'AI 生成错误', ['ai']],
]
for (const [file, label, labels] of ISSUE_KINDS) {
  const abs = join(ROOT, file)
  if (!existsSync(abs)) {
    fail(`Issue 模板缺失：${file}（${label} 这一类反馈没有入口）`)
    continue
  }
  const text = readFileSync(abs, 'utf8')
  if (!text.includes('labels:')) {
    fail(`${file} 没有 labels —— 反馈无法自动分流`)
  }
  for (const l of labels) {
    if (!text.includes(`"${l}"`)) fail(`${file} 的 labels 里缺少 "${l}"`)
  }
  // 「要求附配置 JSON」是计划明写的约束
  if (!text.includes('render: json')) {
    fail(`${file} 没有要求附配置 JSON（render: json）—— 无法复现的反馈等于无效反馈`)
  }
  if (!/required: true/.test(text)) {
    fail(`${file} 里没有任何必填项 —— 模板形同虚设`)
  }
}

// D. 被页面使用
{
  const site = 'es-plus-docs'
  let used = false
  const walk = (dir) => {
    if (used || !existsSync(dir)) return
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, e.name)
      if (e.isDirectory()) {
        if (['node_modules', 'dist'].includes(e.name)) continue
        walk(abs)
      } else if (/\.(vue|js|ts)$/.test(e.name)) {
        const text = stripCommentsFor(readFileSync(abs, 'utf8'), abs)
        if (text.includes('data/generated/version-matrix')) used = true
      }
    }
  }
  walk(join(ROOT, site, 'src'))
  if (!used) fail(`${site}：没有页面 import version-matrix —— 版本支持策略页没接上数据`)
}

if (failures.length) {
  console.error(`\n版本矩阵守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(
  `✅ 版本矩阵：${expectedPayload.rows.length} 个包 × ${expectedPayload.peerNames.length} 个 peer 依赖，` +
    `三站数据与 package.json 逐格一致`,
)
