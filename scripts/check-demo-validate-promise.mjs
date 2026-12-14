#!/usr/bin/env node
/**
 * 站内 demo 的 `EsForm.validate()` 必须是 Promise 语义守卫（静态，无需浏览器）。
 *
 * 为什么需要它：`EsForm.validate()` 在三端都按 Promise 语义实现 —— 通过 resolve、
 * 不通过 **reject**，**没有回调参数**（Element UI 的 `el-form.validate(cb)` 回调风格
 * 是旧 API；本仓 vue2 端已按 Promise 语义对齐 vue3/antdv，并在 dev guide/quickstart
 * 里明写「写成 validate((valid) => …) 时整个保存流程永远不执行」）。
 *
 * 但 2026-12-10 全站审计发现 5 个 eui demo 仍写成回调风格：
 *   `formRef.validate((valid) => { if (valid) … })`
 * 实际运行时不报"错"，只是：回调永不执行（点提交无反应）+ 校验失败时 unhandled rejection。
 * 这类"文档自己教错"的 demo 会直接带偏宿主，故用守卫钉死：站点源码里不得再出现
 * `.validate((...)` 回调形态。
 *
 * 允许：`validate()` / `validate().then()` / `await validate().catch()` / try-catch。
 * 用法：`node scripts/check-demo-validate-promise.mjs`；退出码 0 = 无回调风格调用。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'
import { requireFloor } from './lib/guard-hardening.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const SITE_DIRS = ['es-eui/src', 'es-plus-docs/src', 'es-pc/src']
const EXTENSIONS = new Set(['.vue', '.ts', '.tsx', '.js', '.jsx'])
// `.validate(` 紧跟 `(` 或空白+`(` —— 回调形态：validate((valid) => …)
const CALLBACK_RE = /\.validate\s*\(\s*\(/

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
      walk(full, out)
    } else if (EXTENSIONS.has(name.slice(name.lastIndexOf('.')))) {
      // 生成文件（如 es-eui/src/examples/raw-sources.generated.js 是 demo 源码快照）
      // 由 `scripts/generate-raw-sources.js` 生成，扫描源 demo 即可，避免要求
      // 先跑生成步骤才能过 lint/一致性。
      if (!name.includes('.generated.')) out.push(full)
    }
  }
  return out
}

const hits = []
let scanned = 0
const unreadable = []
for (const dir of SITE_DIRS) {
  let files
  try {
    files = walk(join(ROOT, dir))
  } catch {
    // 站点目录整体读不了（改名 / 权限）时，下面的扫描会退化成「0 个文件、0 处违规」。
    // 记下来，最后统一判红 —— 见文件末尾的扫描面下限。
    unreadable.push(dir)
    continue
  }
  for (const file of files) {
    scanned += 1
    const src = readFileSync(file, 'utf8')
    if (!CALLBACK_RE.test(src)) continue
    const lines = src.split('\n')
    lines.forEach((line, i) => {
      if (CALLBACK_RE.test(line)) hits.push(`${relative(ROOT, file)}:${i + 1}: ${line.trim()}`)
    })
  }
}

// 扫描面下限 + 目录不可读：本守卫的判据是「有没有命中」，而命中数天然可以是 0。
// 真正承重的是「扫了多少文件」：三站源码合计几千个文件，低于 500 只可能是
// 目录改名或权限坏了 —— 那时「无命中」不构成任何证据。
const floorErr = requireFloor(scanned, 500, ' 三站源码文件')
if (floorErr || unreadable.length) {
  console.error('❌ 本守卫无法证明任何事：')
  if (floorErr) console.error('   - ' + floorErr)
  if (unreadable.length) {
    console.error(`   - 站点目录整体不可读：${unreadable.join(', ')}（多半已改名或权限不足）`)
  }
  process.exit(1)
}

if (hits.length) {
  console.error(`\n❌ 发现 ${hits.length} 处 EsForm.validate() 回调风格调用（应为 Promise 语义）：`)
  for (const h of hits) console.error('  - ' + h)
  console.error(
    '\n修法：`validate().then(...).catch(...)` 或 `try { await validate() } catch { … }`；' +
      '回调参数不会被执行，且校验失败会变成 unhandled rejection。',
  )
  process.exit(1)
}
console.log(
  `✅ 站内 demo 的 EsForm.validate() 均为 Promise 语义（无回调风格调用；扫描 ${scanned} 个文件）`,
)
