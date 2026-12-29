#!/usr/bin/env node
/**
 * 实网发布 gate —— 对「已上线」的三站、GitHub Pages、npm registry、外链做一次可复跑核对。
 *
 * 设计原则（为什么不是本地守卫的重复）：
 *   - 事实只取**实网**：三站页面（Playwright 真实渲染）+ npmjs registry + GitHub API；
 *     不读本地 `docs/product/release-state.json` 当事实（期望版本是脚本内常量）。
 *   - 旧线/旧构建必须红：判据按「发布后应成立」写死，不为通过旧线放宽。
 *   - 外部分析（GoatCounter）、外部数据源、relay 的请求失败不计入站点缺陷；
 *     GitHub 直连不可达时改用 `api.github.com` 回退（仍可区分 404 与网络失败），
 *     无法回退的链接（issues/new、discussions）降级为警告。
 *   - 部署传播/EdgeOne 缓存：用 `--retries=<n> --wait=<ms>` 重跑**失败项**，不必整轮重来。
 *
 * 用法：
 *   node scripts/release-live-gate.mjs
 *   node scripts/release-live-gate.mjs --retries=3 --wait=20000
 *   node scripts/release-live-gate.mjs --json
 *   node scripts/release-live-gate.mjs --base-main=https://main.esplus-ai.com \
 *     --base-pc=https://antdv.esplus-ai.com --base-eui=https://esui.esplus-ai.com \
 *     --pages=https://liujiaao.github.io/es-plus
 *
 * 退出码：0 = 全部硬判据通过（可有警告）；1 = 有失败；2 = 参数错误。
 * 证据：默认写 `.tmp-eval/release/live-gate.json`（可用 `--out=` 改）。
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { createReporter } from './lib/report.mjs'
import { readContract } from './lib/route-contract.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const RELEASE_DIR = join(ROOT, '.tmp-eval', 'release')
const DEFAULT_OUT = join(RELEASE_DIR, 'live-gate.json')
const TMP_DIR = join(RELEASE_DIR, '_gate-tmp')

// ── 发布期望（2026-12-19 起从 docs/product/facts.json 派生，不再手写版本/工具数）──
// facts 由 docs/product/release-history.json + release-state + package.json + tools snapshot 生成；
// 版本表仍以 npm registry 实网为准，facts 只提供“这一版应该是什么”的期望值。
const FACTS = JSON.parse(readFileSync(join(ROOT, 'docs/product/facts.json'), 'utf8'))
const EXPECTED_VERSIONS = { ...FACTS.current }
const EXPECTED_TOOLS = { ...FACTS.tools }
const EXPECTED_ORDERS = ['SO-2026-1001', 'SO-2026-1002', 'SO-2026-1003', 'SO-2026-1004', 'SO-2026-1005', 'SO-2026-1006']
const OLD_PHRASES = ['main 未发布', '尚未随 npm 发布']
const NPM_REGISTRY = 'https://registry.npmjs.org'
const GH_REPO = 'liujiaao/es-plus'
const GH_REPO_URL = `https://github.com/${GH_REPO}`
const MCP_VERSION = EXPECTED_VERSIONS['@es-plus/mcp-server']
const SHARED_VERSION = EXPECTED_VERSIONS['@es-plus/shared']
const MCP_TARBALL = `${NPM_REGISTRY}/@es-plus/mcp-server/-/mcp-server-${MCP_VERSION}.tgz`
const SHARED_TARBALL = `${NPM_REGISTRY}/@es-plus/shared/-/shared-${SHARED_VERSION}.tgz`

const DEFAULT_TARGETS = {
  main: 'https://main.esplus-ai.com',
  pc: 'https://antdv.esplus-ai.com',
  eui: 'https://esui.esplus-ai.com',
  pages: 'https://liujiaao.github.io/es-plus',
}

// mcp-server 2.1.0 tarball 的新能力文件（路径相对 package/；实际构建产物位置以 2026-12-18 本地 build 为准）
const MCP_FILES = [
  'build/tools/generate-composition.js',
  'build/tools/generate-scene.js',
  'build/tools/verify-artifact.js',
  'build/tools/patch-config.js',
  'build/tools/esplus-handoff.js',
  'build/tools/coverage-report.js',
  'build/host-protocol.js',
]
// composition-v4 不在 mcp-server 包内，而在 @es-plus/shared 的 build/scene/ 下（mcp 依赖 shared）
const SHARED_FILES = [
  'build/scene/composition-v4.js',
  'build/scene/composition-v4-emit.js',
  'build/scene/artifact.js',
  'build/scene/composition.js',
  'build/verify-artifact.js',
  'build/evidence.js',
  'build/spec-inventory.js',
  'build/design-transcript.js',
]
const MCP_TOOLS_REQUIRED = {
  full: [
    'generate_composition',
    'generate_scene',
    'generate_crud',
    'generate_crud_schema',
    'generate_crud_from_config',
    'generate_form',
    'generate_table',
    'generate_dialog',
    'patch_config',
    'verify_artifact',
    'read_page',
    'esplus_claim',
    'esplus_eject',
  ],
  frontDoor: [
    'generate_scene',
    'generate_composition',
    'patch_config',
    'verify_artifact',
    'read_page',
    'esplus_claim',
    'esplus_eject',
    'validate_config',
    'validate_intent',
    'coverage_report',
  ],
}
// front-door 档应隐藏的 6 个兼容/片段入口（与 main 工具面定义一致）
const MCP_TOOLS_HIDDEN_IN_FRONT_DOOR = [
  'generate_crud',
  'generate_crud_from_config',
  'generate_crud_schema',
  'generate_form',
  'generate_table',
  'generate_dialog',
]

const escRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const VERSION_PATTERNS = [
  [MCP_VERSION, new RegExp(escRe(MCP_VERSION))],
  [EXPECTED_VERSIONS['@es-plus/vue3'], new RegExp(escRe(EXPECTED_VERSIONS['@es-plus/vue3']))],
  [EXPECTED_VERSIONS['@es-plus/core'], new RegExp(escRe(EXPECTED_VERSIONS['@es-plus/core']))],
  [EXPECTED_VERSIONS['@es-plus/vue2'], new RegExp(escRe(EXPECTED_VERSIONS['@es-plus/vue2']))],
  [`${EXPECTED_TOOLS.full} tools`, new RegExp(`${EXPECTED_TOOLS.full}\\s*tools`)],
  [`${EXPECTED_TOOLS.frontDoor} front-door`, new RegExp(`${EXPECTED_TOOLS.frontDoor}\\s*front-door`)],
]

// 外部分析 / 外部数据源 / relay：这些 host 的请求失败不计入站点缺陷
const NOISE_HOSTS = [
  'goatcounter.com',
  'gc.zgo.at',
  'zgo.at',
  'dummyjson.com',
  'fakestoreapi.com',
  'jsonplaceholder.typicode.com',
  'cube.elemecdn.com',
  'element.eleme.io',
  'unpkg.com',
]

const OLD_404_ROUTES = [
  ['demos-composition', '/demos/composition', false],
  ['two-routes', '/two-routes', false],
  ['capabilities', '/capabilities', false],
  ['demos-crud', '/demos/crud', false],
  ['guide-composition', '/guide/composition', false],
  ['advanced-use-composition', '/advanced/use-composition', false],
  ['guide-ai-delivery', '/guide/ai-delivery', false],
  ['demos-composition-intent', '/demos/composition#intent', true],
]

// ── 小工具 ────────────────────────────────────────────────────────────
function usageText() {
  return [
    '实网发布 gate（三站 + GitHub Pages + npm registry + 外链）',
    '',
    '用法：node scripts/release-live-gate.mjs [options]',
    '',
    '选项：',
    '  --base-main=<url>   主站地址（默认 https://main.esplus-ai.com）',
    '  --base-pc=<url>     es-pc 地址（默认 https://antdv.esplus-ai.com）',
    '  --base-eui=<url>    es-eui 地址（默认 https://esui.esplus-ai.com）',
    '  --pages=<url>       GitHub Pages 直连根地址（默认 https://liujiaao.github.io/es-plus）',
    '  --skip-npm          跳过 npm registry / tarball / 工具面检查',
    '  --json              stdout 只输出 JSON（仍写证据文件；重试日志走 stderr）',
    '  --out=<path>        证据 JSON 路径（默认 .tmp-eval/release/live-gate.json）',
    '  --retries=<n>       失败项最多重试 n 轮（默认 0；每轮只重跑失败项）',
    '  --wait=<ms>         开始前等待 + 重试间隔（毫秒）。应对部署传播 / EdgeOne 缓存；',
    '                      未指定时：retries>0 默认 15000，否则 0',
    '  --help, -h          显示本帮助',
    '',
    '说明：默认即硬判据；退出码 0 通过 / 1 失败 / 2 参数错误。',
    '外链：esplus-ai.com 站内链接硬断言 200；GitHub 链接优先直连，直连不可达时回退 api.github.com',
    '（404 仍硬失败；网络/限流/无法回退的 issues-new、discussions 降级为 warning 并在 JSON 标明）。',
    'Pages 直连：主站硬断言 200 + 发布态横幅（含已发布/版本/23-17）+ sitemap 新路由；',
    'es-pc / es-eui 直连硬断言 200 + title，资源指纹与自定义域不一致时记 warning（非硬失败）。',
  ].join('\n')
}

function parseArgs(argv) {
  const opts = {
    json: false,
    skipNpm: false,
    retries: 0,
    waitMs: null,
    out: DEFAULT_OUT,
    targets: { ...DEFAULT_TARGETS },
  }
  const takeValue = (arg, name) => {
    const raw = arg.slice(name.length + 1)
    if (!raw) throw new Error(`${name} 需要一个值`)
    return raw
  }
  for (const arg of argv) {
    if (arg === '--json') opts.json = true
    else if (arg === '--skip-npm') opts.skipNpm = true
    else if (arg === '--help' || arg === '-h') {
      console.log(usageText())
      process.exit(0)
    } else if (arg.startsWith('--base-main=')) opts.targets.main = normalizeBase(takeValue(arg, '--base-main'))
    else if (arg.startsWith('--base-pc=')) opts.targets.pc = normalizeBase(takeValue(arg, '--base-pc'))
    else if (arg.startsWith('--base-eui=')) opts.targets.eui = normalizeBase(takeValue(arg, '--base-eui'))
    else if (arg.startsWith('--pages=')) opts.targets.pages = normalizeBase(takeValue(arg, '--pages'))
    else if (arg.startsWith('--out=')) opts.out = takeValue(arg, '--out')
    else if (arg.startsWith('--retries=')) {
      const n = Number(takeValue(arg, '--retries'))
      if (!Number.isInteger(n) || n < 0 || n > 20) throw new Error('--retries 需为 0..20 的整数')
      opts.retries = n
    } else if (arg.startsWith('--wait=')) {
      const n = Number(takeValue(arg, '--wait'))
      if (!Number.isFinite(n) || n < 0 || n > 600000) throw new Error('--wait 需为 0..600000 的毫秒数')
      opts.waitMs = Math.round(n)
    } else throw new Error(`未知参数：${arg}`)
  }
  if (opts.waitMs === null) opts.waitMs = opts.retries > 0 ? 15000 : 0
  opts.out = resolve(process.cwd(), opts.out)
  for (const [key, value] of Object.entries(opts.targets)) {
    try {
      const u = new URL(value)
      if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('bad protocol')
    } catch {
      throw new Error(`--base-${key === 'pages' ? 'pages' : key} 不是有效 URL：${value}`)
    }
  }
  return opts
}

function normalizeBase(url) {
  return String(url || '').trim().replace(/\/+$/, '')
}
function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase()
  } catch {
    return ''
  }
}
function relPath(abs) {
  const rel = relative(ROOT, abs).replace(/\\/g, '/')
  return rel.startsWith('..') ? abs : rel
}
function shortError(error, max = 240) {
  const text = String(error?.message || error || '未知错误').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max)}…` : text
}
function fmt(value, max = 700) {
  if (value === undefined || value === null) return '（无）'
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return text.length > max ? `${text.slice(0, max)}…（截断，共 ${text.length} 字符）` : text
}
function sleep(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms))
}
function oldPhraseHits(text) {
  return OLD_PHRASES.filter((phrase) => (text || '').includes(phrase))
}
function orderMisses(orders, misses) {
  const got = Array.isArray(orders) ? [...orders].sort() : []
  const missing = EXPECTED_ORDERS.filter((order) => !got.includes(order))
  const extra = got.filter((order) => !EXPECTED_ORDERS.includes(order))
  if (missing.length) misses.push(`OrderOps 缺行：${missing.join(', ')}`)
  if (extra.length) misses.push(`OrderOps 多行：${extra.join(', ')}`)
  if (!missing.length && !extra.length && got.length !== EXPECTED_ORDERS.length) {
    misses.push(`OrderOps 唯一行数=${got.length}（期望 ${EXPECTED_ORDERS.length}）`)
  }
}
function notFoundMiss(facts, misses) {
  if (facts.notFound) misses.push('落到 404 页面（.es-nf / 页面不存在）')
  else if (!facts.h1) misses.push('h1 为空')
  else if (/页面不存在/.test(facts.h1)) misses.push(`h1 为 404 文案：${facts.h1}`)
}

// ── HTTP / GitHub / tar 基础 ──────────────────────────────────────────
async function fetchJson(url, { timeout = 25000 } = {}) {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeout),
      headers: { 'user-agent': 'es-plus-release-live-gate', accept: 'application/json' },
    })
    let json = null
    let parseError = null
    try {
      json = await res.json()
    } catch (e) {
      parseError = shortError(e)
    }
    return { status: res.status, json, parseError, error: null }
  } catch (e) {
    return { status: null, json: null, parseError: null, error: shortError(e) }
  }
}

async function fetchText(url, { timeout = 25000, attempts = 2, accept = 'text/html,application/xml,text/plain,*/*;q=0.8' } = {}) {
  let lastError = null
  for (let i = 0; i < attempts; i += 1) {
    if (i > 0) await sleep(900)
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(timeout),
        headers: { 'user-agent': 'Mozilla/5.0 es-plus-release-live-gate', accept, 'cache-control': 'no-cache' },
      })
      const text = await res.text()
      return { status: res.status, text, url: res.url, error: null }
    } catch (e) {
      lastError = e
    }
  }
  return { status: null, text: '', url, error: shortError(lastError) }
}

/** HEAD 优先、405/403/501 回落 GET；网络错误重试；返回最后一次结果。 */
async function probeHttp(url, { method = 'HEAD', timeout = 20000, retries = 1 } = {}) {
  let currentMethod = method
  let last = { status: null, method: currentMethod, error: '未执行', ms: 0 }
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) await sleep(800)
    const started = Date.now()
    try {
      const res = await fetch(url, {
        method: currentMethod,
        redirect: 'follow',
        signal: AbortSignal.timeout(timeout),
        headers: { 'user-agent': 'Mozilla/5.0 es-plus-release-live-gate', accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
      })
      try {
        await res.body?.cancel?.()
      } catch {
        /* body 已消费/不可取消：忽略 */
      }
      last = { status: res.status, method: currentMethod, error: null, ms: Date.now() - started }
      if (currentMethod === 'HEAD' && [403, 405, 501].includes(res.status)) {
        currentMethod = 'GET'
        continue
      }
      if (res.status >= 500 && attempt < retries) continue
      return last
    } catch (e) {
      last = { status: null, method: currentMethod, error: shortError(e), ms: Date.now() - started }
    }
  }
  return last
}

async function probeGithubDirect() {
  try {
    const res = await fetch(`${GH_REPO_URL}`, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(9000),
      headers: { 'user-agent': 'Mozilla/5.0 es-plus-release-live-gate', accept: 'text/html' },
    })
    return { ok: true, status: res.status }
  } catch (e) {
    return { ok: false, error: shortError(e) }
  }
}

/** 把 github.com/liujiaao/es-plus/... 链接映射到 api.github.com 的等价校验。 */
function mapGithubApi(url) {
  let u
  try {
    u = new URL(url)
  } catch {
    return null
  }
  if (u.hostname !== 'github.com') return null
  const parts = u.pathname.split('/').filter(Boolean).map((p) => decodeURIComponent(p))
  if (parts[0] !== 'liujiaao' || parts[1] !== 'es-plus') return null
  const rest = parts.slice(2)
  const repoApi = `/repos/${GH_REPO}`
  if (rest.length === 0) return { apiPath: repoApi, kind: 'repo', note: '仓库根' }
  if (rest[0] === 'blob' || rest[0] === 'tree') {
    const ref = rest[1]
    const filePath = rest.slice(2).join('/')
    if (!ref || !filePath) return null
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/')
    const refHint = ref === 'main' ? '；注意：仓库默认分支是 master，没有 main 分支（若链接指向 main 需改 master）' : ''
    return {
      apiPath: `${repoApi}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`,
      kind: rest[0],
      ref,
      path: filePath,
      note: `${filePath} @ ${ref}${refHint}`,
    }
  }
  if (rest[0] === 'releases') return { apiPath: `${repoApi}/releases?per_page=1`, kind: 'releases', note: 'releases' }
  if (rest[0] === 'issues' && rest[1] !== 'new') return { apiPath: `${repoApi}/issues?per_page=1`, kind: 'issues', note: 'issues' }
  if (rest[0] === 'issues' && rest[1] === 'new') return null // issue 模板链接无 API 等价物
  if (rest[0] === 'discussions') return null // discussions 需 GraphQL，未认证不可用
  return null
}

async function fetchGithubApi(api, { timeout = 16000 } = {}) {
  let last = { status: null, error: '未执行' }
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt > 0) await sleep(700)
    try {
      const res = await fetch(`https://api.github.com${api.apiPath}`, {
        signal: AbortSignal.timeout(timeout),
        headers: {
          'user-agent': 'es-plus-release-live-gate',
          accept: 'application/vnd.github+json',
          'x-github-api-version': '2022-11-28',
        },
      })
      const text = await res.text()
      return { status: res.status, text, error: null, remaining: res.headers.get('x-ratelimit-remaining') }
    } catch (e) {
      last = { status: null, text: '', error: shortError(e), remaining: null }
    }
  }
  return last
}

function parseTar(buf) {
  const entries = []
  let offset = 0
  while (offset + 512 <= buf.length) {
    const header = buf.subarray(offset, offset + 512)
    if (header.every((byte) => byte === 0)) break
    const name = header.subarray(0, 100).toString('utf8').replace(/\0.*$/, '')
    const size = parseInt(header.subarray(124, 136).toString('ascii').replace(/\0.*$/, '').trim() || '0', 8)
    const type = String.fromCharCode(header[156])
    const prefix = header.subarray(345, 500).toString('utf8').replace(/\0.*$/, '')
    entries.push({ name: (prefix ? `${prefix}/` : '') + name, size, type, data: buf.subarray(offset + 512, offset + 512 + size) })
    offset += 512 + Math.ceil(size / 512) * 512
  }
  return entries
}

function parseTarGz(buf) {
  return parseTar(gunzipSync(buf))
}

async function getTarball(state, key, url) {
  if (state.tarballs[key]?.ok) return state.tarballs[key]
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(90000), headers: { 'user-agent': 'es-plus-release-live-gate' } })
    const buf = Buffer.from(await res.arrayBuffer())
    if (res.status !== 200) {
      return { ok: false, status: res.status, bytes: buf.length, error: `HTTP ${res.status}` }
    }
    const entries = parseTarGz(buf)
    const result = { ok: true, status: 200, bytes: buf.length, entries, names: new Set(entries.map((entry) => entry.name)) }
    state.tarballs[key] = result
    return result
  } catch (e) {
    return { ok: false, status: null, error: shortError(e) }
  }
}

/** 从 2.1.0 tarball 提取后，用真 MCP server/client 内存通道实测工具面。 */
async function measurePublishedToolSurface(tar) {
  try {
    const dir = join(TMP_DIR, 'mcp-surface')
    rmSync(dir, { recursive: true, force: true })
    for (const entry of tar.entries) {
      if (entry.type !== '0' || entry.name.endsWith('/')) continue
      const dest = join(dir, entry.name)
      mkdirSync(dirname(dest), { recursive: true })
      writeFileSync(dest, entry.data)
    }
    const mod = await import(pathToFileURL(join(dir, 'package', 'build', 'tools', 'index.js')).href)
    const { McpServer } = await import('@modelcontextprotocol/sdk/server/mcp.js')
    const { Client } = await import('@modelcontextprotocol/sdk/client/index.js')
    const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js')
    const measured = {}
    for (const profile of ['full', 'front-door']) {
      const server = new McpServer({ name: 'es-plus-release-live-gate', version: '0.0.0' })
      mod.registerTools(server, profile)
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
      await server.connect(serverTransport)
      const client = new Client({ name: 'es-plus-live-gate-client', version: '0.0.0' })
      await client.connect(clientTransport)
      const { tools } = await client.listTools()
      await client.close()
      await server.close()
      measured[profile === 'full' ? 'full' : 'frontDoor'] = { count: tools.length, names: tools.map((tool) => tool.name).sort() }
    }
    return { ok: true, ...measured }
  } catch (e) {
    return { ok: false, error: shortError(e) }
  }
}

/** 抓取页面实际链接；只收 esplus-ai.com 与 GitHub(liujiaao/es-plus) 外链（跨 origin）。 */
async function collectExternalLinks(page, pageOrigin, source, state) {
  let links = []
  try {
    links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href))
  } catch {
    return
  }
  for (const raw of links) {
    let u
    try {
      u = new URL(raw)
    } catch {
      continue
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') continue
    if (u.origin === pageOrigin) continue
    let category = null
    if (u.hostname === 'esplus-ai.com' || u.hostname.endsWith('.esplus-ai.com')) category = 'esplus'
    else if (
      u.hostname === 'github.com' &&
      (u.pathname === `/${GH_REPO}` || u.pathname.startsWith(`/${GH_REPO}/`)) &&
      !u.pathname.endsWith('.git')
    ) {
      category = 'github'
    }
    if (!category) {
      state.ignoredExternal.add(`${u.origin}${u.pathname}`)
      continue
    }
    const key = u.href
    if (!state.links.has(key)) state.links.set(key, { url: key, category, sources: new Set() })
    state.links.get(key).sources.add(source)
  }
}

// ── Playwright 运行期错误过滤 ─────────────────────────────────────────
function attachRuntimeCapture(page, siteHost) {
  const pageErrors = []
  const consoleErrors = []
  const ignored = []
  const sameOriginResourceErrors = []
  const ownHost = (siteHost || '').toLowerCase()
  page.on('pageerror', (error) => {
    const text = shortError(error, 360)
    const noise = NOISE_HOSTS.find((host) => text.includes(host))
    if (noise) ignored.push({ kind: 'pageerror', host: noise, text: text.slice(0, 120) })
    else pageErrors.push(text)
  })
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return
    const text = (msg.text() || '').replace(/\s+/g, ' ').trim().slice(0, 300)
    let url = ''
    try {
      url = msg.location()?.url || ''
    } catch {
      /* location 不可用：按站点错误处理 */
    }
    let host = ''
    try {
      host = new URL(url).hostname.toLowerCase()
    } catch {
      host = ''
    }
    const isExternal = !!host && host !== ownHost && !host.endsWith(`.${ownHost}`)
    if (isExternal) {
      // 外部分析 / 外部数据源 / relay 的请求失败不计入站点缺陷；保留 host 供报告展示
      ignored.push({ kind: 'console', host, url: url.slice(0, 160), text: text.slice(0, 120) })
      return
    }
    if (ownHost === 'liujiaao.github.io' && /Failed to load resource/.test(text)) {
      sameOriginResourceErrors.push({ url: url.slice(0, 200), text: text.slice(0, 100) })
      return
    }
    consoleErrors.push({ text, url: url.slice(0, 200) })
  })
  return { pageErrors, consoleErrors, ignored, sameOriginResourceErrors }
}

function runtimeText(cap) {
  const hosts = [...new Set(cap.ignored.map((item) => item.host).filter(Boolean))]
  const ignoredText = cap.ignored.length ? `忽略外部 ${cap.ignored.length} 条（${hosts.join(', ') || 'external'}）` : '无外部噪声'
  const errors = []
  if (cap.pageErrors.length) errors.push(`pageerror ${cap.pageErrors.length} 条`)
  if (cap.consoleErrors.length) errors.push(`console error ${cap.consoleErrors.length} 条`)
  return errors.length ? `${errors.join(' / ')}；${ignoredText}` : `0 pageerror / 0 console error；${ignoredText}`
}

async function loadPage(ctx, url, { siteHost, ready, waitFor, settleMs = 1200, timeout = 45000 }) {
  const page = await ctx.newPage()
  const cap = attachRuntimeCapture(page, siteHost)
  let status = null
  let navError = null
  try {
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout })
    status = res?.status() ?? null
    const readySelector = ready || 'h1, .release-banner, .es-nf, #app > *'
    await page.waitForSelector(readySelector, { timeout: 10000 }).catch(() => {})
    if (waitFor) await page.waitForSelector(waitFor, { timeout: 8000 }).catch(() => {})
    await page.waitForTimeout(settleMs)
  } catch (e) {
    navError = shortError(e)
  }
  return { page, status, navError, cap }
}

/**
 * 页面级检查的通用壳：加载 → 收集外链 → 可选交互 → 读 DOM → 断言 → 运行时错误（严格）。
 * def.expected 不写 pageerror 时自动补「0 pageerror / 0 console error（过滤外部）」。
 */
function makePageCheck(env, def) {
  const { ctx, state } = env
  return {
    id: def.id,
    group: def.group,
    async run() {
      const loaded = await loadPage(ctx, def.url, {
        siteHost: def.siteHost,
        ready: def.ready,
        waitFor: def.waitFor,
        settleMs: def.settleMs,
        timeout: def.timeout,
      })
      const misses = []
      const warnings = []
      try {
        if (def.collectSource) await collectExternalLinks(loaded.page, new URL(def.url).origin, def.collectSource, state)
        let actionResult = null
        if (def.action) {
          try {
            actionResult = await def.action(loaded.page, loaded)
          } catch (e) {
            misses.push(`交互失败：${shortError(e)}`)
          }
        }
        let facts = {}
        try {
          facts = (await loaded.page.evaluate(def.evaluate, actionResult)) || {}
        } catch (e) {
          misses.push(`读取 DOM 失败：${shortError(e)}`)
        }
        if (loaded.navError) misses.push(`导航失败：${loaded.navError}`)
        if (loaded.status !== 200) misses.push(`HTTP ${loaded.status ?? '无响应'}`)
        try {
          def.validate(facts, misses, warnings)
        } catch (e) {
          misses.push(`断言异常：${shortError(e)}`)
        }
        const cap = loaded.cap
        if (cap.pageErrors.length) misses.push(`pageerror ${cap.pageErrors.length} 条：${cap.pageErrors.slice(0, 2).join(' / ')}`)
        if (cap.consoleErrors.length) {
          misses.push(`console error ${cap.consoleErrors.length} 条：${cap.consoleErrors.slice(0, 3).map((item) => item.text).join(' / ')}`)
        }
        let summaryText = ''
        try {
          summaryText = def.summary(facts, loaded)
        } catch {
          summaryText = fmt(facts, 300)
        }
        const runtimeNote = runtimeText(cap)
        const expected = /pageerror/.test(def.expected) ? def.expected : `${def.expected}；0 pageerror / 0 console error（过滤外部）`
        const ok = misses.length === 0
        return {
          ok,
          expected,
          actual: ok
            ? `${summaryText}；运行时：${runtimeNote}`
            : `${misses.join('；')}；实测：${summaryText}；运行时：${runtimeNote}`,
          detail: ok ? `${summaryText}；${runtimeNote}` : undefined,
          warnings,
        }
      } finally {
        await loaded.page.close().catch(() => {})
      }
    },
  }
}

// ── 页面 / 外链检查构造 ───────────────────────────────────────────────
function makeHomeChecks(env, { key, base, siteHost, collectSource }) {
  const url = `${base}/`
  const bannerCheck = makePageCheck(env, {
    id: `${key}.home.banner`,
    group: key,
    url,
    siteHost,
    ready: '.release-banner',
    collectSource,
    settleMs: 1200,
    evaluate: () => {
      const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
      const body = txt(document.body)
      return {
        title: document.title,
        bannerFound: !!document.querySelector('.release-banner'),
        banner: txt(document.querySelector('.release-banner')),
        bodyOld: ['main 未发布', '尚未随 npm 发布'].filter((phrase) => body.includes(phrase)),
        bodyLen: body.length,
      }
    },
    validate: (facts, misses) => {
      if (!/ES-Plus/.test(facts.title || '')) misses.push(`标题不含 ES-Plus（实际：${facts.title || '无'}）`)
      if (!facts.bannerFound) misses.push('未找到 .release-banner')
      else {
        if (!facts.banner.includes('已发布')) misses.push('横幅缺少「已发布」')
        for (const [label, re] of VERSION_PATTERNS) {
          if (!re.test(facts.banner)) misses.push(`横幅缺少 ${label}`)
        }
        if (key === 'eui' && !new RegExp(`vue2\\s+${escRe(EXPECTED_VERSIONS['@es-plus/vue2'])}`, 'i').test(facts.banner)) {
          misses.push(`es-eui 横幅缺少 vue2 ${EXPECTED_VERSIONS['@es-plus/vue2']}`)
        }
      }
      for (const phrase of facts.bodyOld || []) misses.push(`页面出现旧文案「${phrase}」`)
      if (!facts.bodyLen || facts.bodyLen < 400) misses.push(`页面正文过短（${facts.bodyLen || 0} 字符）`)
    },
    expected:
      // 2026-12-21：期望值从 facts 派生，不再写死 2.1.0 时代的版本号（包级批次 2.1.1 时
      // 期望串仍写成 1.10.0，失败信息会自相矛盾）。
      `标题含 ES-Plus；.release-banner 含 已发布、${MCP_VERSION}、${EXPECTED_VERSIONS['@es-plus/vue3']}、${EXPECTED_VERSIONS['@es-plus/core']}、${EXPECTED_VERSIONS['@es-plus/vue2']}、${EXPECTED_TOOLS.full} tools、${EXPECTED_TOOLS.frontDoor} front-door；页面不含「main 未发布」「尚未随 npm 发布」` +
      (key === 'eui' ? `；es-eui 横幅含 vue2 ${EXPECTED_VERSIONS['@es-plus/vue2']}` : ''),
    summary: (facts) => `title=${facts.title}；banner=${(facts.banner || '（无）').slice(0, 180)}`,
  })
  const runtimeCheck = makePageCheck(env, {
    id: `${key}.home.runtime`,
    group: key,
    url,
    siteHost,
    ready: '.release-banner',
    collectSource,
    settleMs: 1000,
    evaluate: () => {
      const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
      return {
        title: document.title,
        bodyLen: txt(document.body).length,
        appChildren: document.querySelector('#app')?.children.length || 0,
        bannerFound: !!document.querySelector('.release-banner'),
      }
    },
    validate: (facts, misses) => {
      if (!/ES-Plus/.test(facts.title || '')) misses.push(`标题不含 ES-Plus（实际：${facts.title || '无'}）`)
      if (!facts.bodyLen || facts.bodyLen < 400) misses.push(`页面正文过短（${facts.bodyLen || 0} 字符）`)
      if (!facts.bannerFound) misses.push('未找到 .release-banner')
    },
    expected: 'HTTP 200；页面已渲染（正文 ≥ 400 字符、标题含 ES-Plus、.release-banner 存在）；0 pageerror / 0 console error（过滤 GoatCounter/外部数据源/relay）',
    summary: (facts) => `title=${facts.title}；bodyLen=${facts.bodyLen}；appChildren=${facts.appChildren}`,
  })
  return [bannerCheck, runtimeCheck]
}

function routeCheck(env, { key, base, siteHost, id, hash, ready, waitFor, settleMs, collectSource, action, evaluate, validate, expected, summary }) {
  return makePageCheck(env, {
    id,
    group: key,
    url: `${base}/#${hash}`,
    siteHost,
    ready: ready || 'h1',
    waitFor,
    settleMs: settleMs ?? 1200,
    collectSource,
    action,
    evaluate,
    validate,
    expected,
    summary,
  })
}

function buildMainChecks(env) {
  const { targets } = env
  const base = targets.main
  const siteHost = hostOf(base)
  const checks = [...makeHomeChecks(env, { key: 'main', base, siteHost, collectSource: 'main:home' })]

  checks.push(
    routeCheck(env, {
      key: 'main',
      base,
      siteHost,
      id: 'main.two-routes',
      hash: '/two-routes',
      waitFor: '[data-testid="two-routes-title"]',
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const body = txt(document.body)
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          bodyLen: body.length,
          hasCrud: body.includes('整页 CRUD'),
          hasComposition: body.includes('自由组合'),
          linkCount: document.querySelectorAll('a[href]').length,
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('两条主路')) misses.push('h1 未含「两条主路」')
        if (!(facts.h1 || '').includes('整页 CRUD') || !(facts.h1 || '').includes('自由组合')) misses.push('h1 未同时含「整页 CRUD」「自由组合」')
        if (!facts.hasCrud || !facts.hasComposition) misses.push('正文未同时出现「整页 CRUD」「自由组合」')
        if (!facts.bodyLen || facts.bodyLen < 500) misses.push(`正文过短（${facts.bodyLen || 0} 字符）`)
      },
      expected: 'h1 含「两条主路」「整页 CRUD」「自由组合」；正文含两条主线内容；非 404',
      summary: (facts) => `h1=${facts.h1}；bodyLen=${facts.bodyLen}；links=${facts.linkCount}`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'main',
      base,
      siteHost,
      id: 'main.demos-crud',
      hash: '/demos/crud',
      waitFor: '.crud-demo tr.el-table__row',
      settleMs: 1600,
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const body = txt(document.body)
        const root = document.querySelector('.crud-demo')
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          elRows: root ? root.querySelectorAll('tr.el-table__row').length : 0,
          hasFirstUser: body.includes('林晓'),
          bodyLen: body.length,
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('整页 CRUD')) misses.push('h1 未含「整页 CRUD」')
        if (!(facts.elRows >= 6)) misses.push(`表格行数=${facts.elRows || 0}（期望 ≥ 6；mock 14 条、pageSize 8 时首批 8 行）`)
        if (!facts.hasFirstUser) misses.push('运行表格未出现首批用户「林晓」')
      },
      expected: 'h1 含「整页 CRUD」；/demos/crud 运行表格出现且 ≥ 6 行（当前构建 8 行：mock 14 条 / pageSize 8）；含首批用户「林晓」；非 404',
      summary: (facts) => `h1=${facts.h1}；表格 ${facts.elRows} 行；含 林晓=${facts.hasFirstUser}`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'main',
      base,
      siteHost,
      id: 'main.demos-composition',
      hash: '/demos/composition',
      ready: '[data-testid="comp-demo-page"]',
      waitFor: '[data-testid="comp-generated-page"]',
      settleMs: 1800,
      collectSource: 'main:composition',
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const root = document.querySelector('[data-testid="comp-generated-page"]')
        const rows = root ? [...root.querySelectorAll('tr')] : []
        const orders = [...new Set(rows.flatMap((tr) => (tr.textContent || '').match(/SO-2026-10\d\d/g) || []))].sort()
        return {
          h1: txt(document.querySelector('h1')),
          generated: !!root,
          orders,
          tableCount: root ? root.querySelectorAll('table').length : 0,
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('运营工作台')) misses.push('h1 未含「运营工作台」')
        if (!(facts.h1 || '').includes('OrderOps')) misses.push('h1 未含「OrderOps」')
        if (!facts.generated) misses.push('未找到生成页 [data-testid="comp-generated-page"]')
        orderMisses(facts.orders, misses)
      },
      expected: 'h1 含「运营工作台」「OrderOps」；生成页 OrderOps 唯一行 = 6（SO-2026-1001..1006）；非 404',
      summary: (facts) => `h1=${facts.h1}；生成页 OrderOps ${(facts.orders || []).length} 行（${(facts.orders || []).join(', ')}）`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'main',
      base,
      siteHost,
      id: 'main.guide-migration',
      hash: '/guide/migration',
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const body = txt(document.body)
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          bodyLen: body.length,
          hasVue2: body.includes('Vue 2'),
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('迁移指南')) misses.push('h1 未含「迁移指南」')
        if (!facts.hasVue2) misses.push('正文未出现「Vue 2」')
        if (!facts.bodyLen || facts.bodyLen < 800) misses.push(`正文过短（${facts.bodyLen || 0} 字符）`)
      },
      expected: 'h1 含「迁移指南」；正文含「Vue 2」且非空；非 404',
      summary: (facts) => `h1=${facts.h1}；bodyLen=${facts.bodyLen}；含 Vue 2=${facts.hasVue2}`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'main',
      base,
      siteHost,
      id: 'main.guide-changelog',
      hash: '/guide/changelog',
      settleMs: 1500,
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const body = txt(document.body)
        // 注意：evaluate 在浏览器上下文执行，不能引用 MCP_VERSION / EXPECTED_VERSIONS（Node 常量）；
        // 之前在这里直接引用导致 ReferenceError。返回正文文本，由 validate（Node 侧）比对版本。
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          body,
          hasCurrent: body.includes('当前版本'),
          bodyLen: body.length,
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        const body = facts.body || ''
        if (!(facts.h1 || '').includes('更新日志')) misses.push('h1 未含「更新日志」')
        if (!body.includes(MCP_VERSION)) misses.push(`正文未出现「${MCP_VERSION}」`)
        if (!body.includes(EXPECTED_VERSIONS['@es-plus/vue3'])) misses.push(`正文未出现「${EXPECTED_VERSIONS['@es-plus/vue3']}」`)
        if (!facts.hasCurrent) misses.push('未出现「当前版本」表')
        if (!facts.bodyLen || facts.bodyLen < 800) misses.push(`正文过短（${facts.bodyLen || 0} 字符）`)
      },
      expected: `h1 含「更新日志」；正文含「当前版本」表与 ${MCP_VERSION} / ${EXPECTED_VERSIONS['@es-plus/vue3']}；非 404`,
      summary: (facts) => {
        const body = facts.body || ''
        return `h1=${facts.h1}；含 ${MCP_VERSION}=${body.includes(MCP_VERSION)}；含 ${EXPECTED_VERSIONS['@es-plus/vue3']}=${body.includes(EXPECTED_VERSIONS['@es-plus/vue3'])}`
      },
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'main',
      base,
      siteHost,
      id: 'main.guide-ai-delivery',
      hash: '/guide/ai-delivery',
      ready: 'h1',
      waitFor: '[data-testid="ad-release"]',
      settleMs: 1500,
      collectSource: 'main:ai-delivery',
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const sec = document.querySelector('[data-testid="ad-release"]')
        const secText = txt(sec)
        const body = txt(document.body)
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          secHead: txt(sec?.querySelector('h2')),
          secText,
          secOld: ['main 未发布', '尚未随 npm 发布'].filter((phrase) => secText.includes(phrase)),
          hasFull23: /full\s*23\s*个/.test(secText),
          hasFront17: /front-door\s*17\s*个/.test(secText),
          hasPublished: secText.includes('已发布'),
          bodyHas23: body.includes('23'),
          bodyHas17: body.includes('17'),
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('AI 可验证交付')) misses.push('h1 未含「AI 可验证交付」')
        if (!String(facts.secText || '').includes(MCP_VERSION)) misses.push(`发布态区未出现「${MCP_VERSION}」`)
        if (!facts.hasPublished) misses.push('发布态区未出现「已发布」')
        if (!facts.hasFull23) misses.push('发布态区未出现「full 23 个」')
        if (!facts.hasFront17) misses.push('发布态区未出现「front-door 17 个」')
        for (const phrase of facts.secOld || []) misses.push(`发布态区仍出现旧文案「${phrase}」`)
        if (!facts.bodyHas23 || !facts.bodyHas17) misses.push('正文未同时出现 23 / 17')
      },
      expected: `h1 含「AI 可验证交付」；发布态区含「已发布」「${MCP_VERSION}」「full ${EXPECTED_TOOLS.full} 个 / front-door ${EXPECTED_TOOLS.frontDoor} 个」，且不含「main 未发布」「尚未随 npm 发布」；非 404`,
      summary: (facts) =>
        `h1=${facts.h1}；发布态区 h2=${facts.secHead}；含 ${MCP_VERSION}=${String(facts.secText || '').includes(MCP_VERSION)} / 已发布=${facts.hasPublished} / full 23 个=${facts.hasFull23} / front-door 17 个=${facts.hasFront17}`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'main',
      base,
      siteHost,
      id: 'main.guide-why',
      hash: '/guide/why-es-plus',
      waitFor: 'small',
      settleMs: 1600,
      collectSource: 'main:why',
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const smalls = [...document.querySelectorAll('small')].map(txt)
        const footnotes = smalls.filter((text) => text.includes('本文档版本') || text.includes('版本对应'))
        const footnote = footnotes[footnotes.length - 1] || ''
        const body = txt(document.body)
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          footnote,
          bodyOld: ['main 未发布', '尚未随 npm 发布'].filter((phrase) => body.includes(phrase)),
          bodyLen: body.length,
        }
      },
      validate: (facts, misses, warnings) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('为什么是 ES-Plus')) misses.push('h1 未含「为什么是 ES-Plus」')
        if (!facts.footnote) misses.push('未找到版本脚注（<small> 内含「本文档版本」/「版本对应」）')
        else {
          for (const version of [
            EXPECTED_VERSIONS['@es-plus/vue3'],
            EXPECTED_VERSIONS['@es-plus/vue2'],
            EXPECTED_VERSIONS['@es-plus/core'],
            MCP_VERSION,
          ]) {
            if (!facts.footnote.includes(version)) misses.push(`版本脚注缺少 ${version}`)
          }
          for (const phrase of OLD_PHRASES) {
            if (facts.footnote.includes(phrase)) misses.push(`版本脚注仍出现旧文案「${phrase}」`)
          }
          if (!facts.footnote.includes('已发布')) warnings.push('版本脚注未出现「已发布」字样（当前构建可能未同步 why-es-plus 文档）；硬判据为含新版本且无旧文案')
        }
        if (!facts.bodyLen || facts.bodyLen < 2000) misses.push(`正文过短（${facts.bodyLen || 0} 字符）`)
      },
      expected: `h1 含「为什么是 ES-Plus」；版本脚注含 ${EXPECTED_VERSIONS['@es-plus/vue3']} / ${EXPECTED_VERSIONS['@es-plus/vue2']} / ${EXPECTED_VERSIONS['@es-plus/core']} / ${MCP_VERSION}，且不含「main 未发布」「尚未随 npm 发布」；非 404`,
      summary: (facts) => `h1=${facts.h1}；脚注=${(facts.footnote || '（无）').slice(0, 160)}`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'main',
      base,
      siteHost,
      id: 'main.guide-vue2',
      hash: '/guide/vue2',
      settleMs: 1500,
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const body = txt(document.body)
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          hasHeading: body.includes('生成产物在 Vue 2.6 上运行'),
          hasCMapping: body.includes('C 映射'),
          hasVue26: body.includes('@es-plus/vue2/vue26'),
          hasTs: body.includes('typescript'),
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('Vue 2 指南')) misses.push('h1 未含「Vue 2 指南」')
        if (!facts.hasHeading) misses.push('正文未出现「生成产物在 Vue 2.6 上运行」')
        if (!facts.hasCMapping) misses.push('正文未出现「C 映射」')
        if (!facts.hasVue26) misses.push('正文未出现「@es-plus/vue2/vue26」')
        if (!facts.hasTs) misses.push('正文未出现 typescript 说明')
      },
      expected: 'h1 含「Vue 2 指南」；正文含「生成产物在 Vue 2.6 上运行」「C 映射」「@es-plus/vue2/vue26」；非 404',
      summary: (facts) => `h1=${facts.h1}；C 映射=${facts.hasCMapping}；vue26=${facts.hasVue26}；typescript=${facts.hasTs}`,
    }),
  )

  // 旧线上 404 的 8 个主站链接回归（逐条 goto；重叠路由也独立留证）
  for (const [slug, route, needsIntent] of OLD_404_ROUTES) {
    checks.push(
      makePageCheck(env, {
        id: `main.old404.${slug}`,
        group: 'main',
        url: `${base}/#${route}`,
        siteHost,
        ready: 'h1',
        waitFor: needsIntent ? '#intent' : undefined,
        settleMs: 1200,
        evaluate: () => {
          const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
          return {
            h1: txt(document.querySelector('h1')),
            bodyLen: txt(document.body).length,
            notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
            intent: !!document.querySelector('#intent'),
            hash: location.hash,
          }
        },
        validate: (facts, misses) => {
          notFoundMiss(facts, misses)
          if (!facts.bodyLen || facts.bodyLen < 200) misses.push(`正文过短（${facts.bodyLen || 0} 字符）`)
          if (needsIntent && !facts.intent) misses.push('未找到 #intent 区块')
        },
        expected: `旧 404 路由 ${route}：HTTP 200、非 404、h1 非空、正文 ≥ 200 字符${needsIntent ? '、#intent 区块存在' : ''}`,
        summary: (facts) => `h1=${facts.h1}；bodyLen=${facts.bodyLen}${needsIntent ? `；#intent=${facts.intent ? '存在' : '缺失'}` : ''}`,
      }),
    )
  }

  return checks
}

function buildPcChecks(env) {
  const { targets } = env
  const base = targets.pc
  const siteHost = hostOf(base)
  const checks = [...makeHomeChecks(env, { key: 'pc', base, siteHost, collectSource: 'pc:home' })]

  checks.push(
    routeCheck(env, {
      key: 'pc',
      base,
      siteHost,
      id: 'pc.demos-composition',
      hash: '/demos/composition',
      ready: '[data-testid="demos-composition-pc"]',
      waitFor: '[data-testid="comp-generated-page"]',
      settleMs: 1800,
      collectSource: 'pc:composition',
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const root = document.querySelector('[data-testid="comp-generated-page"]')
        const rows = root ? [...root.querySelectorAll('tr')] : []
        const orders = [...new Set(rows.flatMap((tr) => (tr.textContent || '').match(/SO-2026-10\d\d/g) || []))].sort()
        return {
          h1: txt(document.querySelector('h1')),
          generated: !!root,
          orders,
          tableCount: root ? root.querySelectorAll('table').length : 0,
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('同一份 OrderOps 意图')) misses.push('h1 未含「同一份 OrderOps 意图」')
        if (!(facts.h1 || '').includes('Ant Design Vue')) misses.push('h1 未含「Ant Design Vue」')
        if (!facts.generated) misses.push('未找到生成页 [data-testid="comp-generated-page"]')
        orderMisses(facts.orders, misses)
      },
      expected: 'h1 含「同一份 OrderOps 意图」「Ant Design Vue」；生成页 OrderOps 唯一行 = 6（SO-2026-1001..1006）；非 404',
      summary: (facts) => `h1=${facts.h1}；生成页 OrderOps ${(facts.orders || []).length} 行（${(facts.orders || []).join(', ')}）`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'pc',
      base,
      siteHost,
      id: 'pc.fragment-dashboard',
      hash: '/fragment-dashboard',
      ready: '[data-testid="fragment-dashboard"]',
      waitFor: '[data-testid="fd-count"]',
      settleMs: 1600,
      action: async (page) => {
        const button = page.locator('[data-testid="fragment-dashboard"] table button', { hasText: '查看' }).first()
        await button.click({ timeout: 8000 })
        await page.waitForSelector('.ant-modal', { state: 'visible', timeout: 8000 })
        await page.waitForTimeout(600)
        return { clicked: true }
      },
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const root = document.querySelector('[data-testid="fragment-dashboard"]')
        const modal = [...document.querySelectorAll('.ant-modal')].find((el) => el.offsetParent !== null)
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          antRows: root ? root.querySelectorAll('tr.ant-table-row').length : 0,
          fdCount: txt(document.querySelector('[data-testid="fd-count"]')),
          modalVisible: !!modal,
          modalTitle: txt(modal?.querySelector('.ant-modal-title')),
          modalText: txt(modal).slice(0, 300),
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('三个片段拼成一个分析页')) misses.push('h1 未含「三个片段拼成一个分析页」')
        if (!(facts.antRows >= 6)) misses.push(`结果表行数=${facts.antRows || 0}（期望 ≥ 6）`)
        if (!/条命中/.test(facts.fdCount || '')) misses.push(`fd-count 未显示命中数（实际：${facts.fdCount || '无'}）`)
        if (!facts.modalVisible) misses.push('点击行内「查看」后未出现 .ant-modal')
        else {
          if (!(facts.modalTitle || '').includes('查看')) misses.push(`弹窗标题不是「查看」（实际：${facts.modalTitle || '无'}）`)
          if (!/客户|金额|订单/.test(facts.modalText || '')) misses.push(`弹窗内容未含表单字段（实际：${(facts.modalText || '').slice(0, 80)}）`)
        }
      },
      expected: 'h1 含「三个片段拼成一个分析页」；结果表 ≥ 6 行且 fd-count 显示命中数；点击行内「查看」弹出 .ant-modal（标题含「查看」、内容含客户/金额/订单字段）；非 404',
      summary: (facts) =>
        `h1=${facts.h1}；结果表 ${facts.antRows} 行；fd-count=${facts.fdCount}；弹窗=${facts.modalVisible ? `可见（title=${facts.modalTitle}）` : '未出现'}`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'pc',
      base,
      siteHost,
      id: 'pc.guide',
      hash: '/guide',
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          bodyLen: txt(document.body).length,
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('快速上手')) misses.push('h1 未含「快速上手」')
        if (!facts.bodyLen || facts.bodyLen < 500) misses.push(`正文过短（${facts.bodyLen || 0} 字符）`)
      },
      expected: 'h1 含「快速上手」；正文非空；非 404',
      summary: (facts) => `h1=${facts.h1}；bodyLen=${facts.bodyLen}`,
    }),
  )

  return checks
}

function buildEuiChecks(env) {
  const { targets } = env
  const base = targets.eui
  const siteHost = hostOf(base)
  const checks = [...makeHomeChecks(env, { key: 'eui', base, siteHost, collectSource: 'eui:home' })]

  checks.push(
    makePageCheck(env, {
      id: 'eui.home.v2note',
      group: 'eui',
      url: `${base}/`,
      siteHost,
      ready: '.release-banner',
      collectSource: 'eui:home',
      settleMs: 1200,
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const body = txt(document.body)
        const anchorHrefs = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') || '')
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          hasV2Note: body.includes('Vue 2.6 与生成产物'),
          hasVue26: body.includes('@es-plus/vue2/vue26'),
          hasLocalDemo: anchorHrefs.some((href) => href === '#/demos/composition' || href.startsWith('#/demos/composition')),
          reviewHref: anchorHrefs.find((href) => href.includes('ES-PLUS-VUE2-COMPOSITION-REVIEW')) || '',
          bodyLen: body.length,
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!facts.hasV2Note) misses.push('首页正文未出现「Vue 2.6 与生成产物」')
        if (!facts.hasVue26) misses.push('首页正文未出现「@es-plus/vue2/vue26」')
        if (!facts.hasLocalDemo) misses.push('首页未链到本地 #/demos/composition')
        if (!facts.reviewHref) misses.push('首页未出现 Vue2 组合评审文档链接')
        if (!facts.bodyLen || facts.bodyLen < 400) misses.push(`正文过短（${facts.bodyLen || 0} 字符）`)
      },
      expected: 'es-eui 首页正文含「Vue 2.6 与生成产物」「@es-plus/vue2/vue26」，链到本地 #/demos/composition 与 Vue2 组合评审文档；非 404',
      summary: (facts) => `h1=${facts.h1}；V2 注释=${facts.hasV2Note}；vue26=${facts.hasVue26}；本页演示链接=${facts.hasLocalDemo}；评审链接=${facts.reviewHref || '无'}`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'eui',
      base,
      siteHost,
      id: 'eui.demos-composition',
      hash: '/demos/composition',
      ready: '[data-testid="demos-composition-eui"]',
      waitFor: '[data-testid="eui-comp-generated-page"]',
      settleMs: 1800,
      collectSource: 'eui:composition',
      action: async (page) => {
        await page.locator('[data-testid="eui-comp-tab-mapping"]').click({ timeout: 8000 })
        await page.waitForSelector('[data-testid="eui-comp-mapping-evidence"]', { timeout: 8000 })
        await page.waitForTimeout(500)
        return { mappingTab: true }
      },
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const root = document.querySelector('[data-testid="eui-comp-generated-page"]')
        const rows = root ? [...root.querySelectorAll('tr')] : []
        const orders = [...new Set(rows.flatMap((tr) => (tr.textContent || '').match(/SO-2026-10\d\d/g) || []))].sort()
        const evidence = txt(document.querySelector('[data-testid="eui-comp-mapping-evidence"]'))
        const body = txt(document.body)
        return {
          h1: txt(document.querySelector('h1')),
          generated: !!root,
          orders,
          evidence,
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          hasTsFalse: body.includes('typescript: false') || body.includes('typescript:false'),
          hasVue26: body.includes('@es-plus/vue2/vue26'),
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('同一份 OrderOps 意图')) misses.push('h1 未含「同一份 OrderOps 意图」')
        if (!(facts.h1 || '').includes('Vue 2.6')) misses.push('h1 未含「Vue 2.6」')
        if (!(facts.h1 || '').includes('host 映射')) misses.push('h1 未含「host 映射」')
        if (!facts.generated) misses.push('未找到生成页 [data-testid="eui-comp-generated-page"]')
        orderMisses(facts.orders, misses)
        if (!facts.hasVue26) misses.push('正文未出现「@es-plus/vue2/vue26」')
        if (!facts.hasTsFalse) misses.push('正文未出现「typescript: false」')
        if (!facts.evidence) misses.push('点击「映射与证据」tab 后未找到 [data-testid="eui-comp-mapping-evidence"]')
        else {
          if (!facts.evidence.includes('@es-plus/vue2/vue26')) misses.push('映射证据未含「@es-plus/vue2/vue26」')
          if (!/mappingConfigured\s+true/.test(facts.evidence)) misses.push('映射证据 mappingConfigured 不为 true')
          if (!/runtimeBoundToEuiVue\s+true/.test(facts.evidence)) misses.push('映射证据 runtimeBoundToEuiVue 不为 true')
          if (!/shimBuilt\s+true/.test(facts.evidence)) misses.push('映射证据 shimBuilt 不为 true')
        }
      },
      expected:
        'h1 含「同一份 OrderOps 意图，在 Vue 2.6 上通过 host 映射真实运行」；生成页 OrderOps 唯一行 = 6；映射证据含 @es-plus/vue2/vue26 且 mappingConfigured/runtimeBoundToEuiVue/shimBuilt = true；正文含 typescript:false；非 404',
      summary: (facts) =>
        `h1=${facts.h1}；OrderOps ${(facts.orders || []).length} 行；映射证据：vue26=${(facts.evidence || '').includes('@es-plus/vue2/vue26')} · mappingConfigured=${/mappingConfigured\s+true/.test(facts.evidence || '')} · runtimeBoundToEuiVue=${/runtimeBoundToEuiVue\s+true/.test(facts.evidence || '')} · shimBuilt=${/shimBuilt\s+true/.test(facts.evidence || '')}`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'eui',
      base,
      siteHost,
      id: 'eui.guide-vue2-eol',
      hash: '/guide/vue2-eol',
      settleMs: 1500,
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const body = txt(document.body)
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          hasGen: body.includes('生成产物与组合页'),
          hasC: body.includes('C 方案') || body.includes('C 映射'),
          hasVue26: body.includes('@es-plus/vue2/vue26'),
          hasTs: body.includes('typescript:false') || body.includes('typescript: false'),
          bodyLen: body.length,
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('Vue 2 支持周期')) misses.push('h1 未含「Vue 2 支持周期」')
        if (!facts.hasGen) misses.push('正文未出现「生成产物与组合页」')
        if (!facts.hasC) misses.push('正文未出现「C 方案」/「C 映射」')
        if (!facts.hasVue26) misses.push('正文未出现「@es-plus/vue2/vue26」')
        if (!facts.hasTs) misses.push('正文未出现 typescript:false')
        if (!facts.bodyLen || facts.bodyLen < 800) misses.push(`正文过短（${facts.bodyLen || 0} 字符）`)
      },
      expected: 'h1 含「Vue 2 支持周期」（es-eui 无 /guide/vue2 路由；按 root 确认以现有 /guide/vue2-eol 为准）；正文含「生成产物与组合页」「C 方案/C 映射」「@es-plus/vue2/vue26」「typescript:false」；非 404',
      summary: (facts) => `h1=${facts.h1}；生成产物与组合页=${facts.hasGen}；C 方案/映射=${facts.hasC}；vue26=${facts.hasVue26}；typescript:false=${facts.hasTs}`,
    }),
  )

  checks.push(
    routeCheck(env, {
      key: 'eui',
      base,
      siteHost,
      id: 'eui.quickstart',
      hash: '/quickstart',
      ready: '.case',
      settleMs: 1500,
      collectSource: 'eui:quickstart',
      evaluate: () => {
        const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
        const cases = [...document.querySelectorAll('.case')].map((card) => ({
          title: txt(card.querySelector('.content-subtitle')),
          href: card.querySelector('.case-link')?.getAttribute('href') || '',
          external: card.querySelector('.case-link')?.getAttribute('target') === '_blank',
        }))
        return {
          h1: txt(document.querySelector('h1')),
          notFound: !!document.querySelector('.es-nf, [data-testid="not-found"]'),
          cases,
          bodyLen: txt(document.body).length,
        }
      },
      validate: (facts, misses) => {
        notFoundMiss(facts, misses)
        if (!(facts.h1 || '').includes('两条主路')) misses.push('h1 未含「两条主路」')
        const case3 = (facts.cases || []).find((item) => item.title.includes('③') && item.title.includes('生成式'))
        if (!case3) misses.push('未找到案例 ③（自由组合 · 生成式）卡片')
        else {
          if (!/^#\/demos\/composition$/.test(case3.href || '')) misses.push(`案例 ③ 链接不是本站 #/demos/composition（实际：${case3.href || '无'}）`)
          if (case3.external) misses.push('案例 ③ 链接被标成外链（target=_blank）')
        }
      },
      expected: 'h1 含「两条主路」；案例 ③（自由组合 · 生成式）的 .case-link 指向本地 #/demos/composition（非主站外链）；非 404',
      summary: (facts) => {
        const case3 = (facts.cases || []).find((item) => item.title.includes('③')) || {}
        return `h1=${facts.h1}；③=${case3.title || '（未找到）'} → ${case3.href || '（无）'}`
      },
    }),
  )

  return checks
}

function assetBasenames(html) {
  const refs = [...new Set((html.match(/(?:src|href)="[^"]+"/g) || []).map((item) => item.replace(/^[^=]+=/, '').replace(/"/g, '')))]
  return refs
    .filter((url) => /\.js(?:\?|$)/.test(url) && /(?:assets|\/js\/)/.test(url) && !/goatcounter/.test(url))
    .map((url) => url.split('/').pop())
    .sort()
}

async function fingerprintWarning(customBase, pagesBase, label) {
  try {
    const [custom, pages] = await Promise.all([
      fetchText(`${customBase}/`, { timeout: 25000, attempts: 2 }),
      fetchText(`${pagesBase}/`, { timeout: 30000, attempts: 2 }),
    ])
    if (custom.status !== 200 || pages.status !== 200) return null
    const a = assetBasenames(custom.text)
    const b = assetBasenames(pages.text)
    if (!a.length || !b.length) return null
    if (JSON.stringify(a) === JSON.stringify(b)) return null
    return `${label} GitHub Pages 直连的资源指纹与自定义域不一致（自定义域 ${a.slice(0, 2).join(', ')}…；Pages ${b.slice(0, 2).join(', ')}…）：Pages 可能仍是旧构建或传播未完成；非硬失败（Pages 仅要求 200+标题，主站另含横幅硬判据）`
  } catch {
    return null
  }
}

/** 小并发映射：路径检查要拉几十个 URL，串行太慢、全并发对边缘节点不友好。 */
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i], i)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()))
  return out
}

/**
 * 路径式静态层检查（2026-12-19 新增；覆盖 61 项旧 gate 完全没测的“规范域路径页”）。
 *
 * 旧 gate 只走 `/#/...`（hash），因此 2026-12-18 复核时出现过：
 *   · 规范域 `/guide/getting-started/` 返回默认 SPA 壳（内容页没部署）；
 *   · `llms.txt` 的路径链接落到首页/404；
 *   · 壳页缺 noindex/跳转，或 `#/quickstart` 与 canonical 口径不一致。
 * 本组把“线上真实返回的 HTML”作为判据：
 *   A. 31 篇预渲染文章页：规范域 + Pages 均 200、含 prerender-shell、canonical 为路径；
 *   B. 交互页壳：规范域 + Pages 均 200、含 es-plus-shell、noindex、跳转到 `#/route`；
 *   C. llms.txt 的 `/md` 镜像与站点 hash 链接可达；
 *   D. 未知路径：Pages 必须 404；EdgeOne 的软 404 在控制台配置前记为警告（不阻断发布）。
 */
function buildPathChecks(env) {
  const { targets } = env
  const checks = []
  let contract
  try {
    contract = readContract()
  } catch (e) {
    checks.push({
      id: 'paths.contract',
      group: 'paths',
      async run() {
        return { ok: false, expected: 'route-contract 可读', actual: `读取失败：${shortError(e)}` }
      },
    })
    return checks
  }
  const mainOrigin = targets.main.replace(/\/$/, '')
  const pagesBase = `${targets.pages.replace(/\/$/, '')}/`
  const articlePaths = contract.articlePaths

  async function articleCheck(label, base) {
    const results = await mapLimit(articlePaths, 5, async (path) => {
      const url = `${base}${path}/`.replace(/([^:]\/)\/+/g, '$1')
      const res = await fetchText(url, { timeout: 22000, attempts: 2 })
      const misses = []
      if (res.status !== 200) misses.push(`HTTP ${res.status ?? res.error}`)
      else {
        if (!res.text.includes('prerender-shell')) misses.push('不是预渲染内容页（缺少 prerender-shell）')
        const canonical = /<link\s+rel="canonical"\s+href="([^"]+)"/i.exec(res.text)?.[1] ?? ''
        if (canonical !== `${mainOrigin}${path}/`) misses.push(`canonical=${canonical || '(缺失)'}（应为 ${mainOrigin}${path}/）`)
        if (!/<title>[^<]*ES-Plus/i.test(res.text) && !/<title>[^<]*· ES-Plus/i.test(res.text)) misses.push('title 缺少 ES-Plus')
      }
      return { path, misses, url }
    })
    const bad = results.filter((r) => r.misses.length)
    return {
      ok: bad.length === 0,
      expected: `${articlePaths.length} 篇预渲染文章页均 200 + prerender-shell + 路径 canonical${label ? `（${label}）` : ''}`,
      actual: bad.length
        ? `${bad.length}/${articlePaths.length} 失败：${bad.slice(0, 3).map((b) => `${b.path}（${b.misses.join('；')}）`).join(' | ')}`
        : `${articlePaths.length}/${articlePaths.length} 通过（prerender-shell + canonical 路径）`,
      detail: bad.length ? undefined : `内容页路径层正常：${articlePaths.length} 篇（${label || base}）`,
    }
  }

  checks.push({ id: 'paths.main.articles', group: 'paths', async run() { return articleCheck('规范域', mainOrigin) } })
  checks.push({ id: 'paths.pages.articles', group: 'paths', async run() { return articleCheck('Pages', pagesBase) } })

  // B. 交互页壳：noindex 跳转落地页（规范域 + Pages）
  const shellPaths = ['/quickstart', '/cases', '/two-routes', '/components', '/demos/crud', '/demos/composition', '/ai-gallery', '/capabilities']
  checks.push({
    id: 'paths.shells',
    group: 'paths',
    async run() {
      const jobs = []
      for (const base of [mainOrigin, pagesBase]) {
        for (const path of shellPaths) {
          jobs.push({ base, path, url: `${base}${path}/`.replace(/([^:]\/)\/+/g, '$1') })
        }
      }
      const results = await mapLimit(jobs, 5, async (job) => {
        const res = await fetchText(job.url, { timeout: 22000, attempts: 2 })
        const misses = []
        if (res.status !== 200) misses.push(`HTTP ${res.status ?? res.error}`)
        else {
          const html = res.text
          if (!html.includes('es-plus-shell')) misses.push('缺 es-plus-shell 标记')
          if (!/<meta\s+name="robots"\s+content="noindex,follow"/i.test(html)) misses.push('缺 noindex')
          const canonical = /<link\s+rel="canonical"\s+href="([^"]+)"/i.exec(html)?.[1] ?? ''
          if (canonical !== `${mainOrigin}/#${job.path}`) misses.push(`canonical=${canonical || '(缺失)'}`)
          if (!html.includes(`location.replace(${JSON.stringify(`${mainOrigin}/#${job.path}`)})`)) misses.push('缺跳转脚本')
        }
        return { ...job, misses }
      })
      const bad = results.filter((r) => r.misses.length)
      return {
        ok: bad.length === 0,
        expected: `${shellPaths.length} 个交互页壳（规范域 + Pages）均 200、noindex、canonical/跳转为 hash`,
        actual: bad.length
          ? `${bad.length}/${results.length} 失败：${bad.slice(0, 3).map((b) => `${b.url}（${b.misses.join('；')}）`).join(' | ')}`
          : `${shellPaths.length}×2 个壳页通过（noindex + 跳转 + hash canonical）`,
        detail: bad.length ? undefined : `交互页壳 2 套宿主均正常（${shellPaths.join(' ')}）`,
      }
    },
  })

  // C. llms.txt：镜像/资源链接可达 + 站点链接为 hash 且路由真实（这里只验证链接 200，语义由本地守卫管）
  checks.push({
    id: 'paths.llms',
    group: 'paths',
    async run() {
      const misses = []
      const llms = await fetchText(`${mainOrigin}/llms.txt`, { timeout: 25000, attempts: 2 })
      if (llms.status !== 200) {
        return { ok: false, expected: 'llms.txt 200 + 链接全部可达', actual: `llms.txt HTTP ${llms.status ?? llms.error}` }
      }
      const pagesLlms = await fetchText(`${pagesBase}llms.txt`, { timeout: 25000, attempts: 2 })
      if (pagesLlms.status !== 200) misses.push(`Pages llms.txt HTTP ${pagesLlms.status ?? pagesLlms.error}`)
      // 2026-12-21：两套宿主的 llms 条目对账。只查「规范域自己的链接 200」抓不到
      // 「规范域仍是旧构建」——旧 llms 的链接也都 200。Pages 已发布新条目而规范域缺失时记警告
      // （部署传播窗口内可能暂时落后；持续落后=EdgeOne 构建失败/停更，需控制台处理）。
      const warnings = []
      const mainLinks = new Set([...llms.text.matchAll(/\((https:\/\/main\.esplus-ai\.com[^)]*)\)/g)].map((m) => m[1]))
      const pagesLinks = new Set(
        [...pagesLlms.text.matchAll(/\((https:\/\/main\.esplus-ai\.com[^)]*)\)/g)].map((m) => m[1]),
      )
      if (pagesLlms.status === 200) {
        const missingOnMain = [...pagesLinks].filter((u) => !mainLinks.has(u))
        if (missingOnMain.length) {
          warnings.push(
            `规范域 llms.txt 落后于 Pages（规范域 ${mainLinks.size} / Pages ${pagesLinks.size}；Pages 有而规范域缺：` +
              `${missingOnMain.slice(0, 3).join('、')}${missingOnMain.length > 3 ? ` 等 ${missingOnMain.length} 条` : ''}）` +
              `—— EdgeOne 可能仍在重建或构建失败；请检查 EdgeOne 构建/缓存`,
          )
        }
        const extraOnMain = [...mainLinks].filter((u) => !pagesLinks.has(u))
        if (extraOnMain.length) {
          warnings.push(
            `规范域 llms.txt 比 Pages 多 ${extraOnMain.length} 条（例：${extraOnMain.slice(0, 2).join('、')}）—— 可能两边构建时间差；若持续请检查`,
          )
        }
      }
      const urls = [...new Set([...llms.text.matchAll(/\((https:\/\/main\.esplus-ai\.com[^)]*)\)/g)].map((m) => m[1]))]
        .filter((u) => !u.includes('#/') && u !== `${mainOrigin}/`)
      const results = await mapLimit(urls, 5, async (url) => {
        const res = await probeHttp(url, { method: 'HEAD', timeout: 20000, retries: 1 })
        return { url, status: res.status, error: res.error }
      })
      const bad = results.filter((r) => r.status !== 200)
      if (bad.length) misses.push(`${bad.length}/${results.length} 条 llms 链接非 200（${bad.slice(0, 3).map((b) => `${b.url}→${b.status ?? b.error}`).join('、')}）`)
      return {
        ok: misses.length === 0,
        expected: `llms.txt 200；${urls.length} 条镜像/资源链接全部 200；Pages llms.txt 200；两套 llms 条目一致（落后记警告）`,
        actual: misses.length
          ? misses.join('；')
          : `${urls.length} 条链接全部 200；Pages llms.txt 200；规范域 ${mainLinks.size} 条 / Pages ${pagesLinks.size} 条`,
        detail: misses.length ? undefined : `llms 链接全部可达（${urls.length} 条；规范域 ${mainLinks.size}/Pages ${pagesLinks.size}）`,
        warnings,
      }
    },
  })

  // D. 未知路径：Pages 应 404；EdgeOne 软 404 在控制台配置前记警告
  checks.push({
    id: 'paths.soft404',
    group: 'paths',
    async run() {
      const probe = async (url) => {
        try {
          const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 es-plus-release-live-gate' } })
          const text = await res.text()
          return { status: res.status, text }
        } catch (e) {
          return { status: null, error: shortError(e), text: '' }
        }
      }
      const slug = `no-such-page-${Date.now().toString(36)}`
      const pages = await probe(`${pagesBase}${slug}/`)
      const custom = await probe(`${mainOrigin}/${slug}/`)
      const misses = []
      const warnings = []
      if (pages.status !== 404) misses.push(`Pages 未知路径应 404，实际 ${pages.status ?? pages.error}`)
      if (custom.status === 404) {
        // 正确
      } else if (custom.status === 200) {
        warnings.push(`规范域未知路径返回 ${custom.status}（EdgeOne SPA 软 404）—— 需在 EdgeOne 控制台配置 404 响应；不影响内容/壳页硬判据`)
      } else {
        misses.push(`规范域未知路径探测失败：${custom.status ?? custom.error}`)
      }
      return {
        ok: misses.length === 0,
        expected: 'Pages 未知路径 404；规范域未知路径非 200（软 404 记警告直至 EdgeOne 配置）',
        actual: misses.length ? misses.join('；') : `Pages=${pages.status}；规范域=${custom.status}${warnings.length ? '（软 404，警告）' : ''}`,
        detail: misses.length ? undefined : '未知路径处理符合预期',
        warnings,
      }
    },
  })

  return checks
}

function buildPagesChecks(env) {
  const { ctx, targets } = env
  const checks = []

  checks.push({
    id: 'pages.main',
    group: 'pages',
    async run() {
      const pagesBase = `${targets.pages}/`
      const loaded = await loadPage(ctx, pagesBase, { siteHost: 'liujiaao.github.io', ready: '.release-banner', settleMs: 1600, timeout: 45000 })
      const misses = []
      const warnings = []
      let facts = {}
      try {
        facts = await loaded.page.evaluate(() => {
          const txt = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim()
          const body = txt(document.body)
          return {
            title: document.title,
            bannerFound: !!document.querySelector('.release-banner'),
            banner: txt(document.querySelector('.release-banner')),
            bodyOld: ['main 未发布', '尚未随 npm 发布'].filter((phrase) => body.includes(phrase)),
            bodyLen: body.length,
          }
        })
      } catch (e) {
        misses.push(`读取 DOM 失败：${shortError(e)}`)
      } finally {
        await loaded.page.close().catch(() => {})
      }
      if (loaded.navError) misses.push(`导航失败：${loaded.navError}`)
      if (loaded.status !== 200) misses.push(`HTTP ${loaded.status ?? '无响应'}`)
      const title = facts.title || ''
      const banner = facts.banner || ''
      if (!/ES-Plus/.test(title)) misses.push(`标题不含 ES-Plus（实际：${title || '无'}）`)
      if (!facts.bannerFound) misses.push('未找到 .release-banner（Pages 直连仍是旧构建？）')
      else {
        if (!banner.includes('已发布')) misses.push('横幅缺少「已发布」')
        for (const [label, re] of VERSION_PATTERNS) {
          if (!re.test(banner)) misses.push(`横幅缺少 ${label}`)
        }
      }
      for (const phrase of facts.bodyOld || []) misses.push(`页面出现旧文案「${phrase}」`)
      if (!facts.bodyLen || facts.bodyLen < 400) misses.push(`正文过短（${facts.bodyLen || 0} 字符）`)

      let sitemapNote = 'sitemap 未取到（降级警告）'
      try {
        const sitemap = await fetchText(`${targets.pages}/sitemap.xml`, { timeout: 25000, attempts: 2 })
        if (sitemap.status === 200) {
          const markers = ['two-routes', 'demos/crud', 'demos/composition', 'capabilities', 'ai-delivery']
          const missing = markers.filter((marker) => !sitemap.text.includes(marker))
          if (missing.length) misses.push(`Pages sitemap 缺少新路由标记：${missing.join(', ')}（仍是旧构建？）`)
          else sitemapNote = 'sitemap 含新路由（two-routes/demos-crud/demos-composition/capabilities/ai-delivery）'
        } else {
          warnings.push(`Pages sitemap 未取到（HTTP ${sitemap.status ?? sitemap.error}）；以页面横幅为硬判据`)
        }
      } catch (e) {
        warnings.push(`Pages sitemap 读取失败：${shortError(e)}`)
      }

      const cap = loaded.cap
      if (cap.pageErrors.length) warnings.push(`Pages 直连 pageerror ${cap.pageErrors.length} 条：${cap.pageErrors.slice(0, 2).join(' / ')}`)
      if (cap.consoleErrors.length) warnings.push(`Pages 直连 console error ${cap.consoleErrors.length} 条：${cap.consoleErrors.slice(0, 3).map((item) => item.text).join(' / ')}`)
      if (cap.sameOriginResourceErrors.length) {
        warnings.push(
          `Pages 直连同源资源 404 ${cap.sameOriginResourceErrors.length} 条（子路径 /es-plus/ 下根绝对路径资源，如 /product/…；自定义域名不受影响；非硬失败）`,
        )
      }
      const fp = await fingerprintWarning(targets.main, targets.pages, '主站')
      if (fp) warnings.push(fp)

      const runtimeNote = runtimeText(cap)
      const summaryText = `title=${title}；banner=${banner.slice(0, 160) || '（无）'}；${sitemapNote}；运行时：${runtimeNote}`
      return {
        ok: misses.length === 0,
        expected: `Pages 主站 HTTP 200；标题含 ES-Plus；.release-banner 含 已发布、${MCP_VERSION}、${EXPECTED_VERSIONS['@es-plus/vue3']}、${EXPECTED_VERSIONS['@es-plus/core']}、${EXPECTED_VERSIONS['@es-plus/vue2']}、${EXPECTED_TOOLS.full} tools、${EXPECTED_TOOLS.frontDoor} front-door；无旧文案；sitemap 含新路由`,
        actual: misses.length ? `${misses.join('；')}；实测：${summaryText}` : summaryText,
        detail: misses.length ? undefined : `Pages 主站为发布态新构建（${banner.slice(0, 110)}…）；sitemap 新路由齐`,
        warnings,
      }
    },
  })

  for (const [name, pcLike] of [
    ['pc', true],
    ['eui', false],
  ]) {
    const pagesBase = `${targets.pages}/${pcLike ? 'es-pc' : 'es-eui'}`
    checks.push({
      id: `pages.${name}`,
      group: 'pages',
      async run() {
        const res = await fetchText(`${pagesBase}/`, { timeout: 30000, attempts: 2 })
        const misses = []
        const warnings = []
        const title = res.status === 200 ? (res.text.match(/<title>([^<]*)<\/title>/i)?.[1] || '').trim() : ''
        if (res.status !== 200) misses.push(`HTTP ${res.status ?? `网络失败（${res.error}）`}`)
        else if (!/ES-Plus/.test(title)) misses.push(`HTML <title> 不含 ES-Plus（实际：${title || '无'}）`)
        const fp = await fingerprintWarning(pcLike ? targets.pc : targets.eui, pagesBase, pcLike ? 'es-pc' : 'es-eui')
        if (fp) warnings.push(fp)
        const summaryText = `HTTP ${res.status ?? 'ERR'}；title=${title || '（无）'}${res.status === 200 ? `；HTML ${res.text.length} 字符` : ''}`
        return {
          ok: misses.length === 0,
          expected: `Pages 直连 ${pcLike ? '/es-plus/es-pc/' : '/es-plus/es-eui/'}：HTTP 200；HTML <title> 含 ES-Plus`,
          actual: misses.length ? `${misses.join('；')}；实测：${summaryText}` : summaryText,
          detail: misses.length ? undefined : summaryText,
          warnings,
        }
      },
    })
  }

  return checks
}

// ── npm 检查 ─────────────────────────────────────────────────────────
function buildNpmChecks(env) {
  const { state } = env
  const checks = []

  for (const [pkg, expected] of Object.entries(EXPECTED_VERSIONS)) {
    checks.push({
      id: `npm.latest.${pkg}`,
      group: 'npm',
      async run() {
        const url = `${NPM_REGISTRY}/${pkg.startsWith('@') ? pkg.replace('/', '%2F') : pkg}/latest`
        const res = await fetchJson(url, { timeout: 25000 })
        if (res.error || res.status !== 200) {
          return { ok: false, expected: `latest = ${expected}`, actual: `请求失败：${res.error || `HTTP ${res.status}`}（${url}）` }
        }
        const got = res.json?.version ?? '（无 version 字段）'
        state.npmVersions[pkg] = got
        return {
          ok: got === expected,
          expected: `latest = ${expected}`,
          actual: `latest = ${got}`,
          detail: got === expected ? `${pkg}@${got}（registry.npmjs.org）` : undefined,
        }
      },
    })
  }

  checks.push({
    id: 'npm.tarball.mcp-server',
    group: 'npm',
    async run() {
      const tar = await getTarball(state, 'mcp', MCP_TARBALL)
      if (!tar.ok) return { ok: false, expected: `HTTP 200 + gzip tar（@es-plus/mcp-server@${MCP_VERSION}）`, actual: `下载/解析失败：${tar.error || `HTTP ${tar.status}`}（${MCP_TARBALL}）` }
      const detail = `${MCP_TARBALL} → HTTP 200（${tar.entries.length} 个文件，${Math.round(tar.bytes / 1024)} KB）`
      return { ok: true, expected: `HTTP 200 + gzip tar（@es-plus/mcp-server@${MCP_VERSION}）`, actual: `HTTP 200（${tar.entries.length} 文件，${Math.round(tar.bytes / 1024)} KB）`, detail }
    },
  })

  checks.push({
    id: 'npm.tarball.mcp-server.files',
    group: 'npm',
    async run() {
      const tar = await getTarball(state, 'mcp', MCP_TARBALL)
      if (!tar.ok) return { ok: false, expected: `包含新能力文件：${MCP_FILES.join(', ')}`, actual: `tarball 不可用：${tar.error || `HTTP ${tar.status}`}` }
      const missing = MCP_FILES.filter((file) => !tar.names.has(`package/${file}`))
      const detail = `新能力文件齐（${MCP_FILES.length} 个：generate-composition / generate-scene / verify-artifact / patch-config / esplus-handoff / coverage-report / host-protocol）`
      return {
        ok: missing.length === 0,
        expected: `mcp-server tarball 含新能力文件：${MCP_FILES.join(', ')}`,
        actual: missing.length ? `缺少：${missing.join(', ')}` : detail,
        detail: missing.length ? undefined : detail,
      }
    },
  })

  checks.push({
    id: 'npm.tarball.shared',
    group: 'npm',
    async run() {
      const tar = await getTarball(state, 'shared', SHARED_TARBALL)
      if (!tar.ok) return { ok: false, expected: `HTTP 200 + gzip tar（@es-plus/shared@${SHARED_VERSION}）`, actual: `下载/解析失败：${tar.error || `HTTP ${tar.status}`}（${SHARED_TARBALL}）` }
      const missing = SHARED_FILES.filter((file) => !tar.names.has(`package/${file}`))
      const detail = `shared 包内新能力文件齐（${SHARED_FILES.length} 个：composition-v4 / verify-artifact / evidence / spec-inventory / design-transcript 等）`
      return {
        ok: missing.length === 0,
        expected: `shared tarball 200 且含 ${SHARED_FILES.join(' / ')}`,
        actual: missing.length ? `缺少：${missing.join(', ')}` : `HTTP 200（${tar.entries.length} 文件，${Math.round(tar.bytes / 1024)} KB）；${detail}`,
        detail: missing.length ? undefined : detail,
      }
    },
  })

  checks.push({
    id: 'npm.mcp.tools',
    group: 'npm',
    async run() {
      const tar = await getTarball(state, 'mcp', MCP_TARBALL)
      if (!tar.ok) {
        return {
          ok: false,
          expected: `已发布工具面 full ${EXPECTED_TOOLS.full} / front-door ${EXPECTED_TOOLS.frontDoor}（tarball 离线实测）`,
          actual: `tarball 不可用，无法实测：${tar.error || `HTTP ${tar.status}`}`,
        }
      }
      const measured = await measurePublishedToolSurface(tar)
      if (measured.ok) {
        state.toolsObserved = {
          full: measured.full.count,
          frontDoor: measured.frontDoor.count,
          names: { full: measured.full.names, frontDoor: measured.frontDoor.names },
        }
        const misses = []
        if (measured.full.count !== EXPECTED_TOOLS.full) misses.push(`full=${measured.full.count}（期望 ${EXPECTED_TOOLS.full}）`)
        if (measured.frontDoor.count !== EXPECTED_TOOLS.frontDoor) misses.push(`front-door=${measured.frontDoor.count}（期望 ${EXPECTED_TOOLS.frontDoor}）`)
        for (const name of MCP_TOOLS_REQUIRED.full) if (!measured.full.names.includes(name)) misses.push(`full 缺 ${name}`)
        for (const name of MCP_TOOLS_REQUIRED.frontDoor) if (!measured.frontDoor.names.includes(name)) misses.push(`front-door 缺 ${name}`)
        for (const name of MCP_TOOLS_HIDDEN_IN_FRONT_DOOR) if (measured.frontDoor.names.includes(name)) misses.push(`front-door 不应暴露 ${name}`)
        const actual = `full ${measured.full.count} / front-door ${measured.frontDoor.count}（${MCP_VERSION} tarball 离线实测：真 McpServer + Client.listTools；含 generate_composition / generate_scene / patch_config / verify_artifact / read_page / esplus_claim / esplus_eject）`
        return {
          ok: misses.length === 0,
          expected: `full ${EXPECTED_TOOLS.full} / front-door ${EXPECTED_TOOLS.frontDoor}；front-door 隐藏 generate_crud / generate_form / generate_table / generate_dialog / generate_crud_from_config / generate_crud_schema；含 generate_composition / patch_config / verify_artifact / esplus_claim / esplus_eject`,
          actual: misses.length ? `${misses.join('；')}；实测：${actual}` : actual,
          detail: misses.length ? undefined : actual,
        }
      }
      // 离线实测不可用 → 回退为文件核对（按任务约定注明）
      const required = ['build/tools/generate-composition.js', 'build/tools/generate-scene.js', 'build/tools/verify-artifact.js', 'build/tools/patch-config.js', 'build/tools/esplus-handoff.js']
      const missing = required.filter((file) => !tar.names.has(`package/${file}`))
      state.toolsObserved = null
      const warning = `${MCP_VERSION} tarball 已下载，但离线实测 MCP 工具面失败（${measured.error}）；已回退为文件核对；23/17 由 publish workflow / 工具列表核对`
      return {
        ok: missing.length === 0,
        expected: '已发布工具面 full 23 / front-door 17（优先 tarball 离线实测；失败则核对新工具文件并注明）',
        actual: missing.length
          ? `离线实测失败（${measured.error}）且缺少文件：${missing.join(', ')}`
          : `离线实测不可用（${measured.error}）；已核对 ${required.length} 个新工具文件齐全；23/17 由 publish workflow/工具列表核对`,
        detail: missing.length ? undefined : '新工具文件齐全；23/17 由 publish workflow/工具列表核对（降级）',
        warnings: [warning],
      }
    },
  })

  checks.push({
    id: 'npm.mcp.metadata',
    group: 'npm',
    async run() {
      const tar = await getTarball(state, 'mcp', MCP_TARBALL)
      if (!tar.ok) return { ok: false, expected: `tarball + registry ${MCP_VERSION} 元数据：mcpName=io.github.liujiaao/es-plus · version=${MCP_VERSION} · dist.tarball=…/mcp-server-${MCP_VERSION}.tgz`, actual: `tarball 不可用：${tar.error || `HTTP ${tar.status}`}` }
      const pkgEntry = tar.entries.find((entry) => entry.name === 'package/package.json')
      let pkg = null
      try {
        pkg = JSON.parse(pkgEntry?.data.toString('utf8') || '{}')
      } catch {
        pkg = null
      }
      const reg = await fetchJson(`${NPM_REGISTRY}/@es-plus%2Fmcp-server/${MCP_VERSION}`, { timeout: 25000 })
      const regJson = reg.json || {}
      const misses = []
      if (!pkg) misses.push('tarball package.json 不可解析')
      else {
        if (pkg.version !== MCP_VERSION) misses.push(`tarball package.json version=${pkg.version}`)
        if (pkg.name !== '@es-plus/mcp-server') misses.push(`tarball package.json name=${pkg.name}`)
        if (pkg.mcpName !== 'io.github.liujiaao/es-plus') misses.push(`tarball mcpName=${pkg.mcpName}`)
      }
      if (reg.status !== 200) misses.push(`registry ${MCP_VERSION} 元数据请求失败（${reg.error || `HTTP ${reg.status}`}）`)
      else {
        if (regJson.version !== MCP_VERSION) misses.push(`registry version=${regJson.version}`)
        if (regJson.mcpName !== 'io.github.liujiaao/es-plus') misses.push(`registry mcpName=${regJson.mcpName}`)
        const tarball = regJson.dist?.tarball || ''
        if (!tarball.endsWith(`/mcp-server-${MCP_VERSION}.tgz`)) misses.push(`registry dist.tarball=${tarball || '（无）'}`)
      }
      const actual = `tarball mcpName=${pkg?.mcpName} · version=${pkg?.version}；registry mcpName=${regJson.mcpName} · version=${regJson.version} · dist.tarball=${regJson.dist?.tarball || '（无）'}`
      return {
        ok: misses.length === 0,
        expected: `tarball + registry ${MCP_VERSION} 元数据：version=${MCP_VERSION}、mcpName=io.github.liujiaao/es-plus、dist.tarball=…/mcp-server-${MCP_VERSION}.tgz`,
        actual: misses.length ? `${misses.join('；')}；实测：${actual}` : actual,
        detail: misses.length ? undefined : actual,
      }
    },
  })

  // 可选：server.json@master 与 mcp-server 2.1.0 对应（GitHub API；不可达降级警告）
  checks.push({
    id: 'npm.server-json',
    group: 'npm',
    async run() {
      const expected = `packages/mcp-server/server.json@master version=${MCP_VERSION} 且 packages[0].version=${MCP_VERSION}（与 @es-plus/mcp-server ${MCP_VERSION} 一致；可选 GitHub API 核对）`
      const api = await fetchGithubApi({ apiPath: `/repos/${GH_REPO}/contents/packages/mcp-server/server.json?ref=master` })
      if (api.status === 200) {
        let server = null
        try {
          const payload = JSON.parse(api.text)
          server = JSON.parse(Buffer.from(payload.content || '', 'base64').toString('utf8'))
        } catch {
          server = null
        }
        if (!server) return { ok: false, expected, actual: 'server.json@master 无法解析（GitHub contents API 返回内容异常）' }
        const misses = []
        if (server.version !== MCP_VERSION) misses.push(`server.json version=${server.version}`)
        const pkgVer = server.packages?.[0]?.version
        if (pkgVer !== MCP_VERSION) misses.push(`server.json packages[0].version=${pkgVer}`)
        const actual = `server.json@master：version=${server.version} · packages[0].version=${pkgVer} · name=${server.name}`
        return { ok: misses.length === 0, expected, actual: misses.length ? `${misses.join('；')}；实测：${actual}` : actual, detail: misses.length ? undefined : actual }
      }
      if (api.status === 404 || api.status === 410) {
        return { ok: false, expected, actual: `GitHub API ${api.status}：packages/mcp-server/server.json@master 不存在` }
      }
      return {
        ok: true,
        expected,
        actual: `GitHub API 不可用（${api.status ?? api.error}），server.json 未校验；降级为警告`,
        detail: 'server.json 未校验（GitHub API 不可用；可选检查，降级）',
        warnings: [`server.json 未校验：GitHub API ${api.status ?? api.error}`],
      }
    },
  })

  return checks
}

// ── 外链检查 ─────────────────────────────────────────────────────────
function buildExternalChecks(env) {
  const { state } = env
  const checks = []
  const links = [...state.links.values()].sort((a, b) => a.url.localeCompare(b.url))
  const esplus = links.filter((link) => link.category === 'esplus')
  const github = links.filter((link) => link.category === 'github')

  checks.push({
    id: 'external.collected',
    group: 'external',
    async run() {
      const expected = '至少 5 个去重外部链接（esplus-ai.com + GitHub），且来自三站首页/关键页'
      const sources = [...new Set(links.flatMap((link) => [...link.sources]))].sort()
      const actual = `共 ${links.length} 个（esplus-ai.com ${esplus.length} / GitHub ${github.length}）；来源页：${sources.join(', ') || '无'}`
      if (links.length < 5) {
        return { ok: false, expected, actual: `${actual}；不足 5 个（是否页面未加载/外链结构变化？）` }
      }
      return { ok: true, expected, actual, detail: `${links.length} 个去重外链（esplus ${esplus.length} / GitHub ${github.length}），来自 ${sources.length} 个页面` }
    },
  })

  // esplus-ai.com：按 origin+pathname 归组探测（hash 路由共享同一 HTTP 资源），每组硬断言 200
  const groups = new Map()
  for (const link of esplus) {
    let u
    try {
      u = new URL(link.url)
    } catch {
      continue
    }
    const key = `${u.protocol}//${u.host}${u.pathname}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(link)
  }
  let index = 0
  for (const [key, group] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    index += 1
    const id = `external.esplus.${String(index).padStart(2, '0')}`
    const linkList = group.map((link) => link.url).join(' , ')
    checks.push({
      id,
      group: 'external',
      async run() {
        const res = await probeHttp(key, { method: 'HEAD', timeout: 20000, retries: 1 })
        const ok = res.status === 200
        const detail = `${key} → HTTP ${res.status ?? `网络失败（${res.error}）`}（${res.method || 'HEAD'}${res.ms != null ? `，${res.ms}ms` : ''}）${group.length > 1 ? `；覆盖 ${group.length} 个同源链接` : ''}`
        return {
          ok,
          expected: `HTTP 200：${key}${group.length > 1 ? `（同源路径覆盖 ${group.length} 个链接）` : ''}`,
          actual: ok ? detail : `${detail}；链接：${linkList}`,
          detail: ok ? detail : undefined,
        }
      },
    })
  }

  // GitHub：直连优先；直连不可达/429/5xx → api.github.com 回退；404 硬失败；无法回退 → 警告
  let githubIndex = 0
  for (const link of github) {
    githubIndex += 1
    const id = `external.github.${String(githubIndex).padStart(2, '0')}`
    checks.push({
      id,
      group: 'external',
      async run() {
        const expected = `HTTP 200（直连或 GitHub API 回退）：${link.url}`
        const result = await probeGithubLink(link.url, state)
        if (result.ok) {
          return {
            ok: true,
            expected,
            actual: result.detail,
            detail: result.detail,
            warnings: result.degraded ? [result.warning || `${link.url} 未能直接验证（降级为警告）`] : undefined,
          }
        }
        return { ok: false, expected, actual: `${result.detail}；链接：${link.url}` }
      },
    })
  }

  return checks
}

async function probeGithubLink(url, state) {
  const api = mapGithubApi(url)
  let direct = null
  if (state.githubDirect?.ok) {
    direct = await probeHttp(url, { method: 'HEAD', timeout: 12000, retries: 1 })
    if (direct.status === 200) return { ok: true, detail: `HTTP 200（直连）` }
    if (direct.status === 404 || direct.status === 410) {
      // 直连 404 时用 API 复核（GitHub 分支/缓存偶有差异）；API 200 则通过
      if (api) {
        const confirmed = await fetchGithubApi(api)
        if (confirmed.status === 200) {
          return { ok: true, detail: `HTTP 200（直连 ${direct.status}，GitHub API 回退确认 200；可能为缓存/分支解析差异）` }
        }
      }
      return {
        ok: false,
        detail: `HTTP ${direct.status}（直连）${api?.note ? `；${api.note}` : ''}`,
      }
    }
    // 429 / 5xx / 网络失败 → 继续走 API 回退
  }
  if (!api) {
    const reason = state.githubDirect?.ok ? (direct ? `直连 HTTP ${direct.status ?? direct.error}` : '直连失败') : `直连 github.com 不可达（${state.githubDirect?.error || '网络异常'}）`
    return {
      ok: true,
      degraded: true,
      detail: `${reason}；该链接无 GitHub API 回退（issues/new 或 discussions 等），未验证，降级为警告`,
      warning: `${url} 无法验证（${reason}；无 API 回退）`,
    }
  }
  const confirmed = await fetchGithubApi(api)
  if (confirmed.status === 200) {
    return { ok: true, detail: `HTTP 200（GitHub API 回退${state.githubDirect?.ok ? '' : '；直连不可达'}）` }
  }
  if (confirmed.status === 404 || confirmed.status === 410) {
    return { ok: false, detail: `HTTP ${confirmed.status}（GitHub API 回退）${api.note ? `；${api.note}` : ''}` }
  }
  return {
    ok: true,
    degraded: true,
    detail: `GitHub API 回退不可用（HTTP ${confirmed.status ?? confirmed.error}）；未验证，降级为警告`,
    warning: `${url} 无法验证（GitHub API ${confirmed.status ?? confirmed.error}；直连${state.githubDirect?.ok ? ` HTTP ${direct?.status ?? '失败'}` : '不可达'}）`,
  }
}

// ── 运行器 ───────────────────────────────────────────────────────────
async function runGroup(env, group, title, checks) {
  if (!checks.length) return
  const { opts, state, report, logLine } = env
  if (!opts.json) console.log(`\n── ${title} ──`)
  const results = new Map()
  let pending = checks
  for (let attempt = 1; attempt <= opts.retries + 1 && pending.length; attempt += 1) {
    if (attempt > 1) {
      logLine(`⏳ ${title}：第 ${attempt}/${opts.retries + 1} 次尝试，等待 ${opts.waitMs}ms 后重试 ${pending.length} 项：${pending.map((check) => check.id).join('、')}`)
      await sleep(opts.waitMs)
    }
    for (const check of pending) {
      const started = Date.now()
      let res
      try {
        res = await check.run()
      } catch (e) {
        res = { ok: false, expected: '检查可执行', actual: `检查脚本异常：${shortError(e)}` }
      }
      if (!res || typeof res.ok !== 'boolean') {
        res = { ok: false, expected: '检查返回 { ok, expected, actual }', actual: `无效返回：${fmt(res, 200)}` }
      }
      res.durationMs = Date.now() - started
      results.set(check.id, { res, attempt })
    }
    pending = pending.filter((check) => !results.get(check.id).res.ok)
  }
  for (const check of checks) {
    const { res, attempt } = results.get(check.id)
    const ok = !!res.ok
    const record = {
      id: check.id,
      group,
      ok,
      expected: res.expected,
      actual: res.actual,
      ...(res.detail ? { detail: res.detail } : {}),
      attempt,
      durationMs: res.durationMs,
    }
    state.checks.push(record)
    if (res.warnings) for (const message of res.warnings) state.warnings.push({ id: check.id, message })
    if (!opts.json) {
      if (ok) {
        const retryNote = attempt > 1 ? `（第 ${attempt} 次尝试通过）` : ''
        report.ok(`${check.id} — ${res.detail || res.actual || 'ok'}${retryNote}`)
      } else {
        const retryNote = attempt > 1 ? `（第 ${attempt} 次尝试）` : ''
        report.fail(`${check.id} — 期望：${fmt(res.expected)}；实际：${fmt(res.actual)}${retryNote}`)
      }
    }
  }
}

function buildResult(env) {
  const { opts, state, targets } = env
  const failures = state.checks
    .filter((check) => !check.ok)
    .map(({ id, group, expected, actual, detail }) => ({ id, group, expected, actual, ...(detail ? { detail } : {}) }))
  const warningMap = new Map()
  for (const warning of state.warnings) {
    const key = `${warning.id}::${warning.message}`
    if (!warningMap.has(key)) warningMap.set(key, warning)
  }
  const warnings = [...warningMap.values()]
  const links = [...state.links.values()]
    .sort((a, b) => a.url.localeCompare(b.url))
    .map((link) => ({ url: link.url, category: link.category, sources: [...link.sources].sort() }))
  return {
    generatedAt: new Date().toISOString(),
    ok: failures.length === 0,
    targets: {
      main: targets.main,
      pc: targets.pc,
      eui: targets.eui,
      pages: targets.pages,
      pagesPc: `${targets.pages}/es-pc/`,
      pagesEui: `${targets.pages}/es-eui/`,
      npmRegistry: NPM_REGISTRY,
      githubRepo: GH_REPO_URL,
    },
    versions: {
      expected: EXPECTED_VERSIONS,
      npmLatest: state.npmVersions,
      tools: { expected: EXPECTED_TOOLS, observed: state.toolsObserved || null },
    },
    options: {
      retries: opts.retries,
      waitMs: opts.waitMs,
      skipNpm: opts.skipNpm,
      json: opts.json,
      out: relPath(opts.out),
    },
    summary: {
      total: state.checks.length,
      passed: state.checks.length - failures.length,
      failed: failures.length,
      warnings: warnings.length,
      externalLinks: links.length,
      ignoredExternalOrigins: [...state.ignoredExternal].sort(),
      githubDirect: state.githubDirect,
    },
    checks: state.checks,
    failures,
    warnings,
    links,
  }
}

async function main() {
  let opts
  try {
    opts = parseArgs(process.argv.slice(2))
  } catch (e) {
    console.error(`参数错误：${e.message}\n`)
    console.error(usageText())
    process.exit(2)
  }
  const logLine = (message) => {
    if (opts.json) console.error(message)
    else console.log(message)
  }
  const report = createReporter({ label: '实网发布 gate' })
  const state = {
    checks: [],
    warnings: [],
    links: new Map(),
    ignoredExternal: new Set(),
    npmVersions: {},
    toolsObserved: null,
    tarballs: {},
    githubDirect: null,
  }
  const targets = opts.targets
  const env = { opts, state, report, targets, logLine, ctx: null }

  mkdirSync(RELEASE_DIR, { recursive: true })
  rmSync(TMP_DIR, { recursive: true, force: true })
  mkdirSync(TMP_DIR, { recursive: true })

  if (!opts.json) {
    console.log('实网发布 gate（release-live）')
    console.log(`目标：main=${targets.main} · pc=${targets.pc} · eui=${targets.eui} · pages=${targets.pages}`)
    console.log(`选项：retries=${opts.retries} · wait=${opts.waitMs}ms · skipNpm=${opts.skipNpm} · out=${relPath(opts.out)}`)
  }
  if (opts.waitMs > 0) {
    logLine(`⏳ 开始前等待 ${opts.waitMs}ms（部署传播 / EdgeCache 缓存）…`)
    await sleep(opts.waitMs)
  }

  let browser = null
  try {
    browser = await chromium.launch({ headless: true })
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'zh-CN',
      colorScheme: 'light',
    })
    env.ctx = context

    const npmChecks = opts.skipNpm ? [] : buildNpmChecks(env)
    const mainChecks = buildMainChecks(env)
    const pcChecks = buildPcChecks(env)
    const euiChecks = buildEuiChecks(env)
    const pagesChecks = buildPagesChecks(env)
    const pathChecks = buildPathChecks(env)

    await runGroup(env, 'npm', `npm 发布核对（registry.npmjs.org · ${MCP_VERSION} tarball · 工具面 ${EXPECTED_TOOLS.full}/${EXPECTED_TOOLS.frontDoor}）`, npmChecks)
    await runGroup(env, 'main', `三站 · 主站 ${targets.main}（桌面 1440×900）`, mainChecks)
    await runGroup(env, 'pc', `三站 · es-pc ${targets.pc}（桌面 1440×900）`, pcChecks)
    await runGroup(env, 'eui', `三站 · es-eui ${targets.eui}（桌面 1440×900）`, euiChecks)
    await runGroup(env, 'pages', `GitHub Pages 直连 ${targets.pages}（/es-plus/、/es-plus/es-pc/、/es-plus/es-eui/）`, pagesChecks)
    await runGroup(env, 'paths', '路径式静态层（文章预渲染 / 交互页壳 / llms 落地 / 软 404）', pathChecks)

    // 外链：先探测 github.com 直连可达性，再按已收集链接生成检查
    state.githubDirect = await probeGithubDirect()
    if (!state.githubDirect.ok) {
      const message = `直连 github.com 不可达（${state.githubDirect.error}）；GitHub 外链改用 api.github.com 回退校验（issues/new、discussions 等无 API 映射的链接降级为警告）`
      state.warnings.push({ id: 'external.github.direct', message })
      logLine(`⚠ ${message}`)
    }
    await runGroup(env, 'external', '外链核对（esplus-ai.com 站内硬断言 · GitHub 直连/API 回退）', buildExternalChecks(env))
  } catch (e) {
    const message = shortError(e)
    state.checks.push({
      id: 'gate.fatal',
      group: 'summary',
      ok: false,
      expected: 'gate 正常执行',
      actual: `脚本/浏览器异常：${message}`,
      ...(e?.stack ? { detail: String(e.stack).split('\n').slice(0, 4).join(' | ').slice(0, 500) } : {}),
    })
    if (!opts.json) report.fail(`gate.fatal — 期望：gate 正常执行；实际：脚本/浏览器异常：${message}`)
  } finally {
    if (browser) await browser.close().catch(() => {})
    rmSync(TMP_DIR, { recursive: true, force: true })
  }

  // 写 JSON（任何路径都写；包括 fatal 与失败）
  const result = buildResult(env)
  mkdirSync(dirname(opts.out), { recursive: true })
  writeFileSync(opts.out, `${JSON.stringify(result, null, 2)}\n`, 'utf8')

  if (opts.json) {
    console.log(JSON.stringify(result, null, 2))
    process.exitCode = result.ok ? 0 : 1
    return
  }

  const failed = state.checks.filter((check) => !check.ok)
  console.log('\n── 总结 ──')
  console.log(`generatedAt=${result.generatedAt}（${opts.retries} 轮重试 / wait ${opts.waitMs}ms）`)
  console.log(`检查 ${result.summary.total} 项：通过 ${result.summary.passed} / 失败 ${result.summary.failed} / 警告 ${result.summary.warnings}`)
  console.log(`外链收集 ${result.summary.externalLinks} 个；证据 JSON：${relPath(opts.out)}`)
  if (result.warnings.length) {
    console.log(`\n警告（${result.warnings.length}，非硬失败）：`)
    for (const warning of result.warnings) console.log(`  ⚠ ${warning.id}：${warning.message}`)
  }
  if (failed.length) {
    console.log(`\n失败（${failed.length}）：`)
    for (const check of failed) console.log(`  ✗ ${check.id}：期望 ${fmt(check.expected, 280)}；实际 ${fmt(check.actual, 380)}`)
    console.log('\n部署/传播后重试：node scripts/release-live-gate.mjs --retries=3 --wait=20000')
    console.log('（或 npm run release:live-gate -- --retries=3 --wait=20000；只重跑失败项）')
    report.finish()
  } else if (result.warnings.length) {
    report.finish(`✅ 实网发布 gate 通过：${result.summary.total} 项检查全部通过（警告 ${result.warnings.length} 条，见上/JSON）；证据 ${relPath(opts.out)}`)
  } else {
    report.finish(`✅ 实网发布 gate 通过：${result.summary.total} 项检查全部通过；证据 ${relPath(opts.out)}`)
  }
}

main().catch((error) => {
  console.error(`实网发布 gate 未捕获异常：${shortError(error)}`)
  if (error?.stack) console.error(error.stack)
  process.exit(1)
})
