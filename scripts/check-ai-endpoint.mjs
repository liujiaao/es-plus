// P0-1 守卫：AI 接入点规范化 + 探活必须咬得住「少写 /v1」这类线上事故。
// 用 esbuild 现场打包 `es-plus-docs/src/utils/ai-endpoint.ts`（纯 TS、无浏览器依赖），
// 不给站点引入测试框架 —— 与 check-playground-table 同一手法。
import { buildSync } from 'esbuild'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const SRC = resolve(ROOT, 'es-plus-docs/src/utils/ai-endpoint.ts')
const out = buildSync({
  entryPoints: [SRC],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
})
const { normalizeAiBaseUrl, probeAiEndpoint, resolveAiEndpoint } = await import(
  'data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')
)

let failed = 0
const check = (name, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected)
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : ` -> ${JSON.stringify(actual)}（期望 ${JSON.stringify(expected)}）`}`)
  if (!ok) failed++
}

// ── 规范化 ────────────────────────────────────────────────────────────────
check('根地址补 /v1（本次事故的输入）', normalizeAiBaseUrl('https://newapi-devops.szlanyou.com'), 'https://newapi-devops.szlanyou.com/v1')
check('尾斜杠去掉', normalizeAiBaseUrl('https://host/v1/'), 'https://host/v1')
check('已有 /v1 原样', normalizeAiBaseUrl('https://host/v1'), 'https://host/v1')
check('自建前缀不猜', normalizeAiBaseUrl('https://host/api/openai'), 'https://host/api/openai')
check('误填 /chat/completions 去尾', normalizeAiBaseUrl('https://host/v1/chat/completions'), 'https://host/v1')
check('vite 相对代理原样', normalizeAiBaseUrl('/openai/v1'), '/openai/v1')
check('空值 → 空串', normalizeAiBaseUrl('  '), '')

// ── 探活（注入假 fetch，零网络） ──────────────────────────────────────────
const jsonFetch = async () => new Response(JSON.stringify({ data: [] }), { status: 200 })
const htmlFetch = async () => new Response('<!doctype html><html></html>', { status: 200 })
const boomFetch = async () => {
  throw new Error('Failed to fetch')
}

check('JSON /models → 通过', (await probeAiEndpoint('https://host', 'k', jsonFetch)).ok, true)
const htmlProbe = await probeAiEndpoint('https://host', 'k', htmlFetch)
check('HTML 首页 → 失败（提示 /v1）', htmlProbe.ok, false)
check('HTML 失败原因含 /v1', /\/v1/.test(htmlProbe.reason ?? ''), true)
const boomProbe = await probeAiEndpoint('https://host', 'k', boomFetch)
check('网络错误 → 失败', boomProbe.ok, false)
check('网络错误原因含 CORS', /CORS/.test(boomProbe.reason ?? ''), true)
check('保存值用规范化后的 base', (await probeAiEndpoint('https://host', 'k', jsonFetch)).baseUrl, 'https://host/v1')

// ── 解析入口也走规范化 ───────────────────────────────────────────────────
const ep = resolveAiEndpoint({ VITE_AI_BASE_URL: 'https://host', VITE_AI_RELAY: 'true', DEV: false })
check('注入的 base 被规范化', ep.baseUrl, 'https://host/v1')
check('relay 仍启用', ep.relay, true)

if (failed > 0) {
  console.error(`\n✗ AI 接入点守卫失败：${failed} 条`)
  process.exit(1)
}
console.log('\n✓ AI 接入点守卫：规范化 / HTML 误配 / 网络失败 / relay 解析均咬得住')
