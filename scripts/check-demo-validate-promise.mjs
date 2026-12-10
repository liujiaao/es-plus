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
for (const dir of SITE_DIRS) {
  let files
  try {
    files = walk(join(ROOT, dir))
  } catch {
    continue
  }
  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    if (!CALLBACK_RE.test(src)) continue
    const lines = src.split('\n')
    lines.forEach((line, i) => {
      if (CALLBACK_RE.test(line)) hits.push(`${relative(ROOT, file)}:${i + 1}: ${line.trim()}`)
    })
  }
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
console.log('✅ 站内 demo 的 EsForm.validate() 均为 Promise 语义（无回调风格调用）')
