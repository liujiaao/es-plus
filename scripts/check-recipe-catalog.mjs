#!/usr/bin/env node
/**
 * P2-3b 守卫：`recipes` 文档族（10 个配方，三站同源，内联数据，含「常见错误 + 上线前要改什么」）。
 *
 * 判据：
 *   1. `es-plus-docs/src/docs/recipes.md` 恰好 10 个编号配方（1..10）；每个都有「常见错误」+「上线前要改什么」；
 *   2. 每个配方至少一个代码围栏（内联数据/代码，不是外链）；总计 ≥10 个围栏；
 *   3. 主站注册：DOC_META / doc-registry / AppSidebar / Doc.vue NAV_ORDER / 中英 locale keys；
 *   4. 三站同源：`PAGES` 含 recipes、ROUTE_MARKERS/SITE_ROUTES 登记、两个子站模板 import 生成物、
 *      生成物存在且含配方正文、路由与导航（router/doc-nav/DocLayout·nav-groups）都有入口；
 *   5. 主站 md 镜像（llms）存在；
 *   6. 不把正文复制成子站第二份 markdown（单一真源）；
 *   7. **语义校验（评审补强）**：5 个 JSON 配方必须能过 {@link StructuredCrudConfigSchema} 与
 *      `generateFromConfig`（且零告警）；TS 配方按真实 API 断言（`useComposition` = artifact+ref，
 *      不是生成器的 scene/intent；`defineCrudService` = transport+response+onError，不是旧三件套；
 *      handoff = `emitSceneArtifact` + handoff/base；patch = `applyConfigPatch` + baseHash）。
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'
import { PAGES, ROUTE_MARKERS, SITE_ROUTES } from './lib/subsite-docs.mjs'

const report = createReporter({ label: 'recipe-catalog 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')
const has = (rel, needle) => existsSync(join(ROOT, rel)) && read(rel).includes(needle)

// 1) 正文：10 个编号配方
const mdRel = 'es-plus-docs/src/docs/recipes.md'
check(existsSync(join(ROOT, mdRel)), `${mdRel} 不存在`)
const md = existsSync(join(ROOT, mdRel)) ? read(mdRel) : ''
const headings = [...md.matchAll(/^## (\d+)\.\s+(.+)$/gm)].map((m) => ({ n: Number(m[1]), title: m[2].trim() }))
check(headings.length === 10, `配方数应为 10（实际 ${headings.length}）：${headings.map((h) => h.n).join(',')}`)
check(headings.every((h, i) => h.n === i + 1), `配方编号应从 1 连续到 10（实际 ${headings.map((h) => h.n).join(',')}）`)
const sections = md.split(/^## \d+\.\s+/m).slice(1)
check(sections.length === 10, `按标题切出的配方段数应为 10（实际 ${sections.length}）`)
for (const [i, sec] of sections.entries()) {
  const label = `配方 ${i + 1}`
  check(sec.includes('常见错误'), `${label} 缺少「常见错误」`)
  check(sec.includes('上线前要改什么'), `${label} 缺少「上线前要改什么」`)
  check(/```/.test(sec), `${label} 缺少代码围栏（内联数据/代码）`)
  check(sec.trim().length >= 260, `${label} 正文过短（${sec.trim().length} 字符），配方应可独立执行`)
  check(!/\b(TODO|TBD|FIXME)\b/.test(sec), `${label} 含 TODO/TBD/FIXME 占位`)
}
const fences = (md.match(/^```[a-z]*$/gm) ?? []).length
check(fences >= 20, `代码围栏总数应 ≥20（开/闭各计；实际 ${fences}）`)
const dataFences = (md.match(/^```(json|ts)$/gm) ?? []).length
check(dataFences >= 10, `json/ts 数据围栏应 ≥10（实际 ${dataFences}）`)
check(md.includes('## 1. 标准 CRUD') && md.includes('## 10. 接真实后端'), '缺少首个/末个配方（标题被改写？）')

// 2) 主站注册
const docMeta = read('es-plus-docs/src/docs/doc-meta.ts')
check(/['"]recipes['"]\s*:/.test(docMeta), 'doc-meta.ts 未注册 recipes')
const registry = read('es-plus-docs/src/docs/doc-registry.ts')
check(registry.includes("@/docs/recipes.md?raw") && registry.includes("'recipes':"), 'doc-registry.ts 未 import/map recipes')
check(has('es-plus-docs/src/components/layout/AppSidebar.vue', "/guide/recipes") && has('es-plus-docs/src/components/layout/AppSidebar.vue', 'sidebar.recipes'), 'AppSidebar 未加入 /guide/recipes 入口')
const docVue = read('es-plus-docs/src/views/Doc.vue')
check(/NAV_ORDER = \[[\s\S]*?'recipes'/.test(docVue), 'Doc.vue NAV_ORDER 未包含 recipes')
check(has('es-plus-docs/src/locales/zh-CN.json', '"recipes"') && has('es-plus-docs/src/locales/en-US.json', '"recipes"'), 'locale 缺少 sidebar.recipes（zh/en）')
check(has('es-plus-docs/public/md/guide/recipes.md', '实战配方'), '主站 llms 镜像 public/md/guide/recipes.md 缺失/过期（运行 npm run llms:gen）')

// 3) 三站同源
check(PAGES.includes('recipes'), 'subsite-docs PAGES 未包含 recipes（子站不生成正文）')
check(ROUTE_MARKERS.recipes === 'recipes', 'ROUTE_MARKERS 未登记 recipes')
check(SITE_ROUTES['es-pc']?.recipes === '/recipes', `es-pc SITE_ROUTES.recipes 应为 /recipes（实际 ${SITE_ROUTES['es-pc']?.recipes}）`)
check(SITE_ROUTES['es-eui']?.recipes === '/guide/recipes', `es-eui SITE_ROUTES.recipes 应为 /guide/recipes（实际 ${SITE_ROUTES['es-eui']?.recipes}）`)
for (const site of ['es-pc', 'es-eui']) {
  const gen = `${site}/src/docs/generated/recipes.js`
  check(existsSync(join(ROOT, gen)), `${gen} 不存在（运行 npm run subsite-docs:gen）`)
  check(has(gen, '常见错误') && has(gen, '上线前要改什么'), `${gen} 未包含配方正文（生成物过期？）`)
  check(!existsSync(join(ROOT, `${site}/src/docs/recipes.md`)), `${site} 出现了第二份 recipes.md —— 必须只用主站单源`)
}
check(has('es-pc/src/views/GuideRecipes.vue', "@/docs/generated/recipes.js"), 'es-pc 薄模板未 import 生成物')
check(has('es-eui/src/views/guide/recipes.vue', "@/docs/generated/recipes.js"), 'es-eui 薄模板未 import 生成物')
check(has('es-pc/src/router/index.js', "path: 'recipes'") && has('es-pc/src/router/index.js', 'GuideRecipes'), 'es-pc 路由缺少 recipes')
check(has('es-eui/src/router/index.js', "path: 'recipes'") && has('es-eui/src/router/index.js', 'GuideRecipes'), 'es-eui 路由缺少 recipes')
check(has('es-pc/src/utils/doc-nav.js', "key: 'recipes'") && has('es-pc/src/layouts/DocLayout.vue', 'to="/recipes"'), 'es-pc 导航（DOC_NAV / DocLayout）缺少 recipes')
check(has('es-eui/src/utils/doc-nav.js', '/guide/recipes') && has('es-eui/src/utils/nav-groups.js', '/guide/recipes'), 'es-eui 导航（DOC_NAV / NAV_GROUPS）缺少 recipes')
check(has('scripts/doc-meta.mjs', "'recipes': 'es-pc/src/views/GuideRecipes.vue'") && has('scripts/doc-meta.mjs', "'/guide/recipes': 'es-eui/src/views/guide/recipes.vue'"), 'scripts/doc-meta.mjs 缺少子站 recipes 页面映射')
check(has('es-pc/src/docs/generated/recipes.js', 'es-plus') && has('es-eui/src/docs/generated/recipes.js', 'es-plus'), '子站 recipes 生成物内容异常')
check(
  (existsSync(join(ROOT, 'es-pc/public/llms.txt')) ? read('es-pc/public/llms.txt').includes('recipes') : true) &&
    (existsSync(join(ROOT, 'es-eui/public/llms.txt')) ? read('es-eui/public/llms.txt').includes('recipes') : true),
  '子站 llms.txt 缺少 recipes 条目（运行 npm run llms:gen）',
)


// ── 7) 语义校验：JSON 配方过真 schema/生成器；TS 配方对真实 API 形状断言 ────────
const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-recipe-catalog-'))
let generateFromConfig
try {
  const entry = join(tmp, 'entry.ts')
  writeFileSync(
    entry,
    "export { generateFromConfig } from '../../packages/shared/src/structured-generator.ts'",
    'utf8',
  )
  const outfile = join(tmp, 'shared.mjs')
  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    outfile,
    platform: 'node',
    logLevel: 'silent',
    alias: {
      '@es-plus/shared': join(ROOT, 'packages', 'shared', 'src', 'index.ts'),
      '@es-plus/core': join(ROOT, 'packages', 'core', 'src', 'index.ts'),
    },
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module';const require = __createRequire(import.meta.url);",
    },
  })
  ;({ generateFromConfig } = await import(pathToFileURL(outfile).href))
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

const jsonBlocks = [...md.matchAll(/```json\n([\s\S]*?)\n```/g)].map((m) => m[1])
check(jsonBlocks.length === 5, `JSON 配方块应为 5 个（实际 ${jsonBlocks.length}）`)
for (const [i, raw] of jsonBlocks.entries()) {
  let cfg
  try {
    cfg = JSON.parse(raw)
  } catch (err) {
    report.fail(`配方 JSON #${i + 1} 不是合法 JSON：${err.message}`)
    continue
  }
  try {
    const r = generateFromConfig({ ...cfg, mode: 'schema' })
    check(!r.isError, `配方 JSON #${i + 1} 生成失败（isError）`)
    const warns = r.warnings ?? []
    check(
      warns.length === 0,
      `配方 JSON #${i + 1} 有生成告警（配方应可直接抄、零告警）：${JSON.stringify(warns).slice(0, 200)}`,
    )
  } catch (err) {
    report.fail(
      `配方 JSON #${i + 1} 未通过 StructuredCrudConfigSchema/生成器：${String(err.message).split('\n').slice(0, 3).join(' ')}`,
    )
  }
}

const tsBlocks = [...md.matchAll(/```ts\n([\s\S]*?)\n```/g)].map((m) => m[1])
check(tsBlocks.length >= 5, `TS 配方块应 ≥5（实际 ${tsBlocks.length}）`)
const compBlocks = tsBlocks.filter((b) => b.includes('useComposition('))
check(compBlocks.length >= 2, '应有 ≥2 个 useComposition 配方（主从组合 + 组件嵌入）')
for (const b of compBlocks) {
  check(b.includes('artifact:') && b.includes('ref:'), 'useComposition 配方必须用 artifact + ref（运行时 API）')
  check(!/\bscene:/.test(b), 'useComposition 配方不应传生成器入参 scene（应 artifact + ref）')
  check(!/nodes:\s*\[/.test(b), 'useComposition 的 nodes 应为 { id: {...} } 对象（不是数组）')
}
check(
  compBlocks.some((b) => b.includes('manifest:') && b.includes('componentHandlers')),
  '组件嵌入配方应使用 artifact:"component" + manifest + componentHandlers',
)
const defineBlocks = tsBlocks.filter((b) => b.includes('defineCrudService('))
check(defineBlocks.length === 1, '应有 1 个 defineCrudService 配方')
for (const b of defineBlocks) {
  const m = b.match(/defineCrudService\(\{([\s\S]*?)\n\}\)/)
  check(!!m, 'defineCrudService 配方应展示完整的 defineCrudService({ ... }) 调用')
  const opts = m ? m[1] : ''
  check(opts.includes('transport:'), 'defineCrudService 配方缺少 transport（真实 API 必填）')
  check(
    !/\bhttpRequest\s*:/.test(opts) && !/\bapiParams\s*:/.test(opts) && !/\bconfigTableOut\s*:/.test(opts),
    'defineCrudService 配方把旧三件套当 options 传入（应传 transport + response，产出三件套）',
  )
  check(opts.includes('onError:') && opts.includes('err.kind'), 'defineCrudService 配方应展示 onError(err.kind) 三通道')
  check(/baseUrl:|resource:/.test(opts) && /response:/.test(opts), 'defineCrudService 配方应声明 baseUrl/resource 与 response 映射')
}
const handoffBlocks = tsBlocks.filter((b) => b.includes('emitSceneArtifact('))
check(
  handoffBlocks.length === 1 && handoffBlocks[0].includes('handoff: true') && handoffBlocks[0].includes('base:'),
  'handoff 配方应用 emitSceneArtifact + handoff/base（不是未定义的 generate_scene JS 调用）',
)
const patchBlocks = tsBlocks.filter((b) => b.includes('applyConfigPatch('))
check(
  patchBlocks.length === 1 && patchBlocks[0].includes('applyConfigPatch(') && patchBlocks[0].includes('baseHash'),
  'patch 配方应调用 applyConfigPatch + baseHash',
)

report.finish(`✅ check:recipe-catalog：${passed} 项通过（10 配方 × 常见错误/上线前/内联数据 · 主站注册 · 三站同源 · 路由/导航/llms · JSON 过生成器零告警 · TS 对真实 API）`)
