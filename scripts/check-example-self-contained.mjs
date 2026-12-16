#!/usr/bin/env node
/**
 * P2-3b 守卫：组合示例**自包含**（去 mock / 不依赖后端起页）。
 *
 * 判据：
 *   1. 组合示例视图/演示组件不 import 任何 `*.mock.js`、不发网络请求（fetch/axios/XMLHttpRequest）——
 *      页面只用生成好的数据与本地片段，打开即可渲染；
 *   2. 三个站点的组合画廊数据来自同一份生成物（`generatedBy: scripts/gen-composition-gallery.mjs`），
 *      数据内联在模块里（不读外部 JSON / 接口）；
 *   3. 主站 `UseComposition.vue` 只用 `@es-plus/vue3` + 本地 composition-demo 片段，片段文件都在；
 *   4. 不存在「先加载 mock 再替换」的旧式示例接线（`import('...mock')` / `mockData`）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createReporter } from './lib/report.mjs'

const ROOT = join(import.meta.dirname, '..')
const report = createReporter({ label: 'example-self-contained 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')
const exists = (rel) => existsSync(join(ROOT, rel))

const VIEWS = [
  'es-plus-docs/src/views/AiComposition.vue',
  'es-pc/src/views/AiComposition.vue',
  'es-eui/src/views/ai-composition.vue',
  'es-plus-docs/src/components/examples/advanced/UseComposition.vue',
  'es-plus-docs/src/components/composition-demo/UsersTableFragment.vue',
  'es-plus-docs/src/components/composition-demo/FilterFormFragment.vue',
  'es-plus-docs/src/components/composition-demo/EditDialogFragment.vue',
]
const MOCK_IMPORT = /(?:import\s[^;]*?from\s*|import\s*\(\s*)['"][^'"]*mock[^'"]*['"]|['"][^'"]*\.mock(?:\.js)?['"]/i
const NETWORK = /\bfetch\s*\(|\baxios\s*\(|new\s+XMLHttpRequest\b/
for (const rel of VIEWS) {
  check(exists(rel), `${rel} 不存在`)
  if (!exists(rel)) continue
  const text = read(rel)
  check(!MOCK_IMPORT.test(text), `${rel} import 了 mock 数据（组合示例应自包含，去 mock）`)
  check(!NETWORK.test(text), `${rel} 含网络请求（fetch/axios/XMLHttpRequest）—— 示例应打开即渲染`)
  check(!/\bmockData\b|\bmockRows\b/.test(text), `${rel} 含 mockData/mockRows 旧式示例接线`)
}

// 组合画廊数据：三站同一份生成物、内联、无外部读取
const GALLERY = [
  'es-plus-docs/src/cases/generated/composition-gallery.js',
  'es-pc/src/cases/generated/composition-gallery.js',
  'es-eui/src/cases/generated/composition-gallery.js',
]
for (const rel of GALLERY) {
  check(exists(rel), `${rel} 不存在（运行 npm run composition:gallery）`)
  if (!exists(rel)) continue
  const g = read(rel)
  check(g.includes('"generatedBy": "scripts/gen-composition-gallery.mjs"'), `${rel} 不是 composition-gallery 生成物`)
  check(g.includes('"code":'), `${rel} 未内联示例代码（自包含要求数据在模块内）`)
  check(!/readFileSync|fetch\(|XMLHttpRequest|import\(['"]\.\.?\/.*\.json/.test(g), `${rel} 含外部读取/请求（应内联数据）`)
  check(!MOCK_IMPORT.test(g), `${rel} 引用了 mock 模块`)
}

// UseComposition 只用 vue + @es-plus/vue3 + 本地片段
const uc = read('es-plus-docs/src/components/examples/advanced/UseComposition.vue')
check(uc.includes("from '@es-plus/vue3'") && uc.includes('useComposition'), 'UseComposition 应直接使用 @es-plus/vue3 的 useComposition')
for (const frag of ['FilterFormFragment', 'UsersTableFragment', 'EditDialogFragment']) {
  check(uc.includes(`@/components/composition-demo/${frag}.vue`), `UseComposition 未引用本地片段 ${frag}`)
  check(exists(`es-plus-docs/src/components/composition-demo/${frag}.vue`), `本地片段 ${frag}.vue 不存在`)
}

report.finish(`✅ check:example-self-contained：${passed} 项通过（${VIEWS.length} 个示例/片段无 mock 无网络 · 3 站画廊数据内联 · UseComposition 只用本地片段）`)
