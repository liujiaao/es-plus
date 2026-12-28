#!/usr/bin/env node
/**
 * 发布后 npm 核对（W1 之后新增的发布后验证入口）。
 *
 * 只读实网，不发布、不改文件，证据写 `.tmp-eval/release/post-publish-verify.json`：
 *   1. 8 个包的 registry latest / 目标版本存在
 *   2. 8 个 per-package tag 存在
 *   3. 新能力文件经 unpkg 可访问（可 --skip-files 用于发布前冒烟）
 *   4. @es-plus/mcp-server 元数据含 mcpName
 *
 * 站点与 MCP 工具面仍由 `npm run release:live-gate` 负责；本脚本是发布后 npm 侧的
 * 第一道快速核对，失败时不要回滚/改版本，先照 RELEASE.md §4.4 处理。
 *
 * 用法：
 *   npm run release:verify-published
 *   node scripts/post-publish-verify.mjs --skip-files
 *   node scripts/post-publish-verify.mjs --retries=3 --wait=10000 --json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(ROOT, '.tmp-eval', 'release', 'post-publish-verify.json')
const NPM = 'https://registry.npmjs.org'
const PKG_NAMES = [
  '@es-plus/shared',
  '@es-plus/mcp-server',
  '@es-plus/cli',
  '@es-plus/core',
  '@es-plus/vue3',
  '@es-plus/vue2',
  '@es-plus/adapter-antdv',
  'create-es-plus',
]

const argv = process.argv.slice(2)
const has = (flag) => argv.includes(flag)
const valueOf = (prefix) => {
  const hit = argv.find((a) => a.startsWith(prefix))
  return hit ? hit.slice(prefix.length) : undefined
}
const skipFiles = has('--skip-files')
const json = has('--json')
const retries = Math.max(0, Number(valueOf('--retries=') ?? 0) || 0)
const waitMs = Math.max(0, Number(valueOf('--wait=') ?? 0) || 0)
const outPath = valueOf('--out=') ? join(ROOT, valueOf('--out=')) : OUT

const expected = Object.fromEntries(
  PKG_NAMES.map((pkg) => {
    const dir = pkg === 'create-es-plus' ? 'create-es-plus' : pkg.replace('@es-plus/', '')
    const pkgPath = join(ROOT, 'packages', dir, 'package.json')
    if (!existsSync(pkgPath)) throw new Error(`找不到包：${pkgPath}`)
    return [pkg, JSON.parse(readFileSync(pkgPath, 'utf8')).version]
  }),
)

const checks = []
const add = (id, ok, detail, warning = false) => checks.push({ id, ok, detail, warning: warning && !ok })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchWithTimeout(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    signal: AbortSignal.timeout(opts.timeout ?? 30000),
    headers: {
      'user-agent': 'es-plus-post-publish-verify',
      ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
      ...(opts.headers ?? {}),
    },
  })
  return res
}

async function getJson(url, opts = {}) {
  let lastError = null
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchWithTimeout(url, opts)
      if (res.status === 200) return { status: 200, json: await res.json() }
      lastError = `HTTP ${res.status}`
      if (attempt < retries) await sleep(waitMs)
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
      if (attempt < retries) await sleep(waitMs)
    }
  }
  return { status: 0, error: lastError }
}

const FAILURE_FILES = {
  '@es-plus/shared': [
    'build/verify-artifact.js',
    'build/evidence.js',
    'build/spec-inventory.js',
    'build/design-transcript.js',
  ],
  '@es-plus/mcp-server': [
    'build/tools/verify-artifact.js',
    'build/tools/coverage-report.js',
    'build/host-protocol.js',
  ],
  '@es-plus/cli': ['build/commands/verify.js', 'build/commands/intake.js'],
}

for (const pkg of PKG_NAMES) {
  const version = expected[pkg]
  const meta = await getJson(`${NPM}/${pkg.replace('/', '%2F')}`)
  const latest = meta.json?.['dist-tags']?.latest
  const hasVersion = !!meta.json?.versions?.[version]
  const ok = meta.status === 200 && latest === version && hasVersion
  add(
    `npm.latest:${pkg}`,
    ok,
    ok
      ? `${pkg}@${version}（latest）`
      : `期望 latest=${version} 且 versions[${version}] 存在；实际 latest=${latest ?? '(无)'}，存在=${hasVersion}（${meta.error || meta.status}）`,
  )
  if (pkg === '@es-plus/mcp-server') {
    const mcpName = meta.json?.versions?.[version]?.mcpName
    add(
      'npm.mcpName:@es-plus/mcp-server',
      mcpName === 'io.github.liujiaao/es-plus',
      `mcpName=${mcpName ?? '(无)'}`,
    )
  }
  const tag = `${pkg}@${version}`
  const tagRes = await fetchWithTimeout(`https://api.github.com/repos/liujiaao/es-plus/git/ref/tags/${encodeURI(tag)}`)
  add(
    `tag:${tag}`,
    tagRes.status === 200,
    tagRes.status === 200 ? '存在' : `HTTP ${tagRes.status}`,
  )
}

if (!skipFiles) {
  for (const [pkg, files] of Object.entries(FAILURE_FILES)) {
    for (const file of files) {
      const url = `https://unpkg.com/${pkg}@${expected[pkg]}/${file}`
      const res = await fetchWithTimeout(url, { method: 'HEAD' })
      add(`unpkg:${pkg}/${file}`, res.status === 200, `HTTP ${res.status}`, true)
    }
  }
  const coreTypes = await fetchWithTimeout(
    `https://unpkg.com/@es-plus/core@${expected['@es-plus/core']}/build/types.d.ts`,
  )
  const text = coreTypes.status === 200 ? await coreTypes.text() : ''
  add(
    'unpkg:@es-plus/core/build/types.d.ts:FormItemOptionOf',
    coreTypes.status === 200 && text.includes('FormItemOptionOf'),
    coreTypes.status === 200 ? `含 FormItemOptionOf=${text.includes('FormItemOptionOf')}` : `HTTP ${coreTypes.status}`,
    true,
  )
}

const ok = checks.every((c) => c.ok || c.warning)
const warningCount = checks.filter((c) => c.warning).length
const report = {
  generatedAt: new Date().toISOString(),
  expected,
  skipFiles,
  ok,
  checks,
  warnings: warningCount,
  failures: checks.filter((c) => !c.ok && !c.warning).map((c) => `${c.id}: ${c.detail}`),
}
mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8')

if (json) console.log(JSON.stringify(report, null, 2))
else {
  for (const c of checks) {
    const mark = c.ok ? '✓' : c.warning ? '⚠' : '✗'
    console.log(`${mark} ${c.id}${c.ok ? '' : ` — ${c.detail}`}`)
  }
  console.log(
    `\n${ok ? '✅' : '❌'} post-publish verify: ${checks.filter((c) => c.ok).length}/${checks.length} passed` +
      `${warningCount ? ` · ${warningCount} warning` : ''} · ${outPath}`,
  )
}
process.exitCode = ok ? 0 : 1
