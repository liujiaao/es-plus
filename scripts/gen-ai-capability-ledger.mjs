#!/usr/bin/env node
/**
 * 能力台账站点化（W2）：把 shared 的 `capabilityLedger()` 投影到
 *   - docs/ai/capability-ledger.json（可审计快照）
 *   - es-plus-docs/src/data/generated/capability-ledger.js（站点页面数据）
 *
 * 与 MCP 资源 `esplus://capabilities` 同源，禁止手改生成物。
 *
 * 用法：
 *   node scripts/gen-ai-capability-ledger.mjs           # 生成
 *   node scripts/gen-ai-capability-ledger.mjs --check   # CI：只校验生成物是否与源码一致
 */
import { build } from 'esbuild'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sameText } from './lib/text-sync.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const CHECK = process.argv.includes('--check')
const JSON_OUT = join(ROOT, 'docs', 'ai', 'capability-ledger.json')
const SITE_OUT = join(ROOT, 'es-plus-docs', 'src', 'data', 'generated', 'capability-ledger.js')

const tmp = mkdtempSync(join(tmpdir(), 'esplus-capability-ledger-'))
try {
  const entry = join(tmp, 'entry.ts')
  writeFileSync(
    entry,
    `import { capabilityLedger } from ${JSON.stringify(join(ROOT, 'packages', 'shared', 'src', 'scene', 'capability.ts'))}\n` +
      'export { capabilityLedger }\n',
    'utf8',
  )
  const outfile = join(tmp, 'capability-ledger.mjs')
  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    outfile,
    platform: 'node',
    logLevel: 'silent',
    alias: { '@es-plus/shared': join(ROOT, 'packages', 'shared', 'src', 'index.ts') },
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module';const require = __createRequire(import.meta.url);",
    },
  })
  const mod = await import(pathToFileURL(outfile).href)
  const ledger = mod.capabilityLedger()
  const jsonText = `${JSON.stringify(ledger, null, 2)}\n`
  const siteText =
    '// 本文件由 scripts/gen-ai-capability-ledger.mjs 生成，请勿手改。\n' +
    '// 源：packages/shared/src/scene/capability.ts 的 capabilityLedger()（与 MCP esplus://capabilities 同源）\n' +
    `export default ${JSON.stringify(ledger, null, 2)}\n`
  let drift = false
  for (const [target, expected] of [
    [JSON_OUT, jsonText],
    [SITE_OUT, siteText],
  ]) {
    const current = existsSync(target) ? readFileSync(target, 'utf8') : null
    if (sameText(current, expected)) continue
    drift = true
    if (CHECK) {
      console.error(`✗ 能力台账生成物过期：${target.replace(ROOT + '\\', '').replace(ROOT + '/', '')}`)
    } else {
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, expected, 'utf8')
      console.log(`✎ 已写入 ${target.replace(ROOT + '\\', '').replace(ROOT + '/', '')}`)
    }
  }
  if (CHECK) {
    if (drift) {
      console.error('\n能力台账生成物与 capabilityLedger() 不一致。运行：npm run capability:ledger:gen')
      process.exit(1)
    }
    console.log('✅ 能力台账生成物与 capabilityLedger() 一致（docs + 站点数据）')
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
