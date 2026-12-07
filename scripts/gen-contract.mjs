#!/usr/bin/env node
/**
 * 契约数据常量的生成器（Wave 3·C1）。
 *
 * `packages/core/src/constants.ts` 与 `packages/shared/src/contract.ts` 曾是**两份手写副本**
 * （core 必须零依赖，不能 import 依赖 ajv+zod 的 shared）。本脚本把「数据常量」这一段
 * 从 shared 的**运行时导出**生成到 `packages/core/src/contract.generated.ts`：
 *
 *   - 单一真源仍是 `shared/contract.ts`；
 *   - 生成的是**源码**，core 因此仍零依赖；
 *   - 手写部分只剩 `normalizeFormType`（行为）与 core 独有的 `TABLE_CONTEXT_INJECT_KEY`。
 *
 * 为什么用运行时值而不是解析源码：值可能由表达式拼出（`as const` 数组、嵌套对象），
 * 文本解析会漏。esbuild 打包后用 data: URL 求值，与 `check-schema-contract` 同一判据来源。
 *
 * 用法：
 *   node scripts/gen-contract.mjs            # 写入
 *   node scripts/gen-contract.mjs --check    # 只校验（CI）
 */
import { build } from 'esbuild'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const SHARED_CONTRACT = join(ROOT, 'packages/shared/src/contract.ts')
const OUT = join(ROOT, 'packages/core/src/contract.generated.ts')

/** 生成哪些常量、按什么顺序（与 shared/contract.ts 的声明顺序一致）。 */
const KEYS = [
  'VALID_FORM_TYPES',
  'FORM_TYPE_ALIASES',
  'SPECIAL_BTN_KEYS',
  'BUILT_IN_BTN_KEYS',
  'OPERATION_COLUMN_PROP_SFC',
  'OPERATION_COLUMN_PROP_CRUD_PAGE',
  'VALID_CRUD_ACTIONS',
  'DEFAULT_CONFIG_TABLE_OUT',
  'CRUD_PAGE_BTN_CLICK_KEYS',
  'CRUD_PAGE_DIALOG_KEYS',
  'DEFAULT_TOOLBAR_BTNS',
  'DEFAULT_ROW_BTNS',
]

/** `FORM_TYPE_ALIASES` 在 shared 带显式 Record 注解；生成时保留，避免字面量类型收紧。 */
const RECORD_KEYS = new Set(['FORM_TYPE_ALIASES'])

const quote = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : quote(k))

function serialize(value) {
  if (typeof value === 'string') return quote(value)
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return `[${value.map(serialize).join(', ')}]`
  if (value && typeof value === 'object') {
    const body = Object.entries(value)
      .map(([k, v]) => `${key(k)}: ${serialize(v)}`)
      .join(', ')
    return `{ ${body} }`
  }
  throw new Error(`不支持的常量值: ${String(value)}`)
}

const result = await build({
  entryPoints: [SHARED_CONTRACT],
  bundle: true,
  format: 'esm',
  write: false,
  platform: 'node',
  logLevel: 'silent',
})
const code = result.outputFiles[0].text
const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)

const missing = KEYS.filter((k) => !(k in mod))
if (missing.length) {
  console.error(`❌ shared/contract.ts 缺少常量: ${missing.join(', ')}`)
  process.exit(1)
}

const blocks = KEYS.map((k) => {
  const type = RECORD_KEYS.has(k) ? ': Record<string, string>' : ''
  const asConst = RECORD_KEYS.has(k) ? '' : ' as const'
  return `export const ${k}${type} = ${serialize(mod[k])}${asConst}`
})

const banner = `// GENERATED FILE — do not edit by hand.
// Source: packages/shared/src/contract.ts
// Regenerate: npm run contract:sync   ·   Verify: npm run contract:check
// 手写部分见 constants.ts（normalizeFormType / TABLE_CONTEXT_INJECT_KEY）。
`
const text = `${banner}\n${blocks.join('\n\n')}\n`

const mode = process.argv.includes('--check') ? 'check' : 'write'
if (mode === 'check') {
  const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : ''
  if (current !== text) {
    console.error('❌ packages/core/src/contract.generated.ts 与 shared/contract.ts 不一致')
    console.error('   运行 `npm run contract:sync` 重新生成（不要手改生成文件）。')
    process.exit(1)
  }
  console.log('✓ contract.generated.ts 与 shared/contract.ts 一致')
} else {
  writeFileSync(OUT, text)
  console.log(`✓ 已生成 ${OUT}（${KEYS.length} 个常量）`)
}
