#!/usr/bin/env node
/**
 * AI 画廊详情页「宿主分流」守卫（静态，三站同源）。
 *
 * 2026-12-10 全站审计：直接访问 `/ai-gallery/purchase-approval`（manifest 里
 * `host.kind = "custom"`，专属页是 `/ai-generated`）时，三站的 AiGallery 都把
 * `entry` 直接喂给通用宿主 `ai-case-host` —— 该条目没有 schema，EsCrudPage 收到
 * undefined → 整页白屏 + `Cannot read properties of undefined (reading 'formItems')`。
 *
 * 正确语义：只有 `host.kind === 'generic'` 的案例才在画廊详情里用通用宿主渲染；
 * custom 宿主案例给信息页 + 指向 `host.route`（如 `/ai-generated`）的链接。
 * 本守卫钉住三站模板都存在这条分流（允许 Vue2 写法 `entry.host && entry.host.kind`）。
 *
 * 用法：`node scripts/check-ai-gallery-host-guard.mjs`；退出码 0 = 三站都分流。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { stripCommentsFor, selfProofSourceText } from './lib/source-text.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')

const TARGETS = [
  'es-plus-docs/src/views/AiGallery.vue',
  'es-pc/src/views/AiGallery.vue',
  'es-eui/src/views/ai-gallery.vue',
]

const failures = []

// G4：判据跑在**剥掉注释**的文本上。
// 这里是模板里的结构判据：「必须有」能被注释喂饱、「反例」会被一句说明文字触发假失败。
{
  const bad = selfProofSourceText()
  if (bad) {
    console.error(`❌ 剥注释工具自证失败：${bad}`)
    process.exit(1)
  }
}

for (const file of TARGETS) {
  let src
  try {
    src = stripCommentsFor(readFileSync(join(ROOT, file), 'utf8'), file)
  } catch {
    failures.push(`${file}: 文件不存在（站点结构变了？请同步本守卫）`)
    continue
  }
  if (!/host\??\.kind\s*===\s*'generic'/.test(src)) {
    failures.push(`${file}: 缺少「只有 host.kind === 'generic' 才渲染 ai-case-host」守卫`)
  }
  if (!/host\??\.route/.test(src)) {
    failures.push(`${file}: custom 宿主案例未提供专属页链接（host.route）`)
  }
  // 反例：ai-case-host 必须带条件渲染，不能是裸的 v-if="entry"
  if (/<ai-case-host\s+v-if="entry"\s/.test(src)) {
    failures.push(`${file}: ai-case-host 又变回 v-if="entry"（custom 案例会白屏）`)
  }
}

if (failures.length) {
  console.error(`\n❌ AI 画廊宿主分流守卫失败：${failures.length} 条`)
  for (const f of failures) console.error('  - ' + f)
  process.exit(1)
}
console.log('✅ AI 画廊宿主分流守卫：三站都只对 generic 案例渲染通用宿主，custom 案例走专属页链接')
