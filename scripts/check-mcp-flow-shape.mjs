// P0-2/P1-4 守卫：站点 mcp-flow 的「形状 fail-closed / 形状对账 / 规则引擎降级 warning」。
//
// 为什么值得一条守卫：2026-12-08 线上事故里，链路是
//   Base URL 少 /v1 → AI 调用失败 → 静默回退规则引擎（只产整页 CRUD）
//   → “创建一个表单提交的任务” 变成管理页，且「爱好」渲染成空复选框。
// 这条守卫把站点真实的 mcp-flow 打包到 node，用假 fetch 复现这些场景：
//   · AI 失败/返回 HTML + 片段意图 ⟹ 必须抛错（不是产整页）
//   · 纯离线 + 片段意图 ⟹ 必须抛错；unknown 意图 ⟹ 不得误杀
//   · AI 产整页 + 片段意图 ⟹ 产出保留但 warnings 有形状提示
//   · 离线 CRUD 页 + 缺选项控件 ⟹ 降级 Input 且 warning 透出
import { buildSync } from 'esbuild'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const out = buildSync({
  entryPoints: [resolve(ROOT, 'es-plus-docs/src/utils/mcp-flow.ts')],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  alias: {
    '@es-plus/shared': resolve(ROOT, 'es-plus-docs/src/utils/shared-browser.ts'),
    // 与 vite.config.ts 同一别名：node 真 esbuild 依赖 fs，打进 data URL 会炸。
    esbuild: resolve(ROOT, 'es-plus-docs/src/utils/esbuild-browser-shim.ts'),
  },
  logLevel: 'silent',
})
const { mcpFlow } = await import(
  'data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')
)

let failed = 0
const check = (name, ok, detail = '') => {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok || !detail ? '' : ' -> ' + detail}`)
  if (!ok) failed++
}
const opts = (extra = {}) => ({ onTrace: () => {}, target: 'vue3', ...extra })
const run = async (prompt, extra) => {
  try {
    return { result: await mcpFlow(prompt, [], opts(extra)), error: null }
  } catch (e) {
    return { result: null, error: e }
  }
}

const realFetch = globalThis.fetch
const setFetch = (fn) => {
  globalThis.fetch = fn
}
const AI = { apiKey: 'sk-test', baseUrl: 'https://relay.test/v1', model: 'm' }

setFetch(async () => {
  throw new Error('Failed to fetch')
})
const r1 = await run('创建一个表单提交的任务：姓名、手机号、邮箱、地址、爱好', { ai: AI })
check('AI 失败 + 表单意图 → fail-closed', !!r1.error && /独立表单/.test(r1.error.message), r1.error?.message ?? '仍然产出了 result')

setFetch(async () => new Response('<!doctype html><html></html>', { status: 200 }))
const r2 = await run('做一个图片上传表单', { ai: AI })
check('AI 返回 HTML + 表单意图 → fail-closed', !!r2.error, r2.error?.message ?? '仍然产出了 result')

setFetch(realFetch)
const r3 = await run('用表格展示订单号、金额', {})
check('离线 + 表格意图 → fail-closed', !!r3.error && /独立表格/.test(r3.error.message), r3.error?.message ?? '(no error)')

const r4 = await run('按这个来', {})
check('离线 + unknown 意图 → 不误杀（仍走规则引擎）', !r4.error && r4.result?.engine === 'rule', r4.error?.message ?? r4.result?.engine)

const golden = JSON.parse(
  readFileSync(resolve(ROOT, '__tests__/golden/cases/conv-08-material-remark-table.json'), 'utf8'),
)
setFetch(async () =>
  new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(golden.config) } }] }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }),
)
const r5 = await run('创建一个表单提交的任务：姓名', { ai: AI })
check('AI 产整页 + 表单意图 → 产出保留', !r5.error && !!r5.result, r5.error?.message)
check(
  '并追加形状对账 warning',
  !!r5.result && r5.result.warnings.some((w) => /识别为「独立表单」/.test(w)),
  JSON.stringify(r5.result?.warnings),
)
check(
  'AI 产物给出多文件视图（App.vue 含 <template> + schema.ts 含 pageSchema）',
  !!r5.result &&
    Array.isArray(r5.result.codeFiles) &&
    r5.result.codeFiles.length === 2 &&
    r5.result.codeFiles.some((f) => f.name === 'App.vue' && f.content.includes('<template>')) &&
    r5.result.codeFiles.some((f) => f.name === 'schema.ts' && f.content.includes('pageSchema')),
  JSON.stringify(r5.result?.codeFiles?.map((f) => f.name)),
)

setFetch(realFetch)
const r6 = await run('做一个用户管理页：表格显示姓名、爱好，支持新增、编辑、删除', {})
check('离线 + CRUD 意图 → 正常产页', !r6.error && r6.result?.engine === 'rule', r6.error?.message)
check(
  '「爱好」缺选项 → 降级 Input 且 warning 透出',
  !!r6.result && (r6.result.warnings ?? []).some((w) => /爱好/.test(w)),
  JSON.stringify(r6.result?.warnings),
)
check(
  '离线产物同样给出 App.vue + schema.ts 两个文件',
  !!r6.result &&
    r6.result.codeFiles?.length === 2 &&
    r6.result.codeFiles.some((f) => f.name === 'App.vue' && f.content.includes('<template>')) &&
    r6.result.codeFiles.some((f) => f.name === 'schema.ts' && f.content.includes('pageSchema')),
  JSON.stringify(r6.result?.codeFiles?.map((f) => f.name)),
)

globalThis.fetch = realFetch
if (failed > 0) {
  console.error(`\n✗ mcp-flow 形状守卫失败：${failed} 条`)
  process.exit(1)
}
console.log('\n✓ mcp-flow 形状守卫：fail-closed / 形状对账 / 降级 warning 全部咬得住')
