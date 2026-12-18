#!/usr/bin/env node
/**
 * P0 守卫：AI 证据必须「说真话」—— 画廊/工坊/案例宿主按 origin、per-site claim、
 * replay 如实显示，不再把冻结配置/手写页说成模型生成，不再用三站最大值冒充本端 claim。
 *
 * 背景（审查报告 §4.1.4 / §4.2 / §4.3）：
 *   · 10 例里只有 2 例 origin=ai；画廊 H1/文案却整体按「模型写出的配置」叙事；
 *   · AI 工坊回放集合 7 条只有 1 条 origin=ai，却叫「录制下来的模型输出」；
 *   · 画廊用 item.claim（三站最大值）显示「三端可交互」，6 例子站只是 compile；
 *   · 3 个 custom 的「下载 schema」是空操作；12 个能力簇只显示第一个；
 *   · 子站没有 AI 画廊 e2e，却按 execute 宣传；ai-showcase.md 仍写旧口径。
 *
 * 判定：
 *   1. manifest：origin 合法；子站 claim 一律 compile（无 AI e2e）；execute 必须有 e2e[]；
 *      顶层 claim = 各站最大；flagship/purchase 当前 compile；
 *   2. registry：带 origin / sites / e2e / schema；custom schema 可下载；
 *   3. 三站画廊：hero 标出处、显示 origin、本端 claim、三站主张、全部能力簇；
 *      下载按 schema 有无显隐；不再有旧文案/旧 claim 标签；
 *   4. AI 工坊：回放只筛 origin=ai；文案/引擎标签/回放元数据不再说「录制下来的模型输出」；
 *   5. AiCaseHost：本端 claim + origin + promptTrials（含失败）如实显示；
 *   6. ai-showcase.md 与 e2e 断言同步（不再 16 条/没有 e2e project/没有编排契约）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'

const report = createReporter({ label: 'ai-evidence 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')
const has = (rel, needle) => existsSync(join(ROOT, rel)) && read(rel).includes(needle)

const manifest = JSON.parse(read('docs/cases/ai-cases.json'))
const RANK = { measure: 0, compile: 1, execute: 2 }
const cases = manifest.cases

// ── 1) manifest 事实与 claim 规则 ──────────────────────────────────────
for (const c of cases) {
  check(['ai', 'config', 'handcrafted'].includes(c.origin), `${c.id} origin 非法：${c.origin}`)
  check(c.sites?.['es-pc'] !== 'execute', `${c.id} 在 es-pc 声明 execute —— 子站 AI 画廊无 e2e project，封顶 compile`)
  check(c.sites?.['es-eui'] !== 'execute', `${c.id} 在 es-eui 声明 execute —— 子站 AI 画廊无 e2e project，封顶 compile`)
  if (c.sites?.['es-plus-docs'] === 'execute') {
    check((c.e2e ?? []).length > 0, `${c.id} 在主站声明 execute 但 e2e[] 为空（跑过的才叫 execute）`)
  }
  const max = ['es-plus-docs', 'es-pc', 'es-eui']
    .map((s) => c.sites?.[s])
    .sort((a, b) => RANK[b] - RANK[a])[0]
  check(c.claim === max, `${c.id} 顶层 claim=${c.claim} 不等于各站最大值 ${max}`)
}
const flagship = cases.find((c) => c.id === 'flagship-approval')
const purchase = cases.find((c) => c.id === 'purchase-approval')
check(flagship?.claim === 'compile' && flagship?.sites?.['es-plus-docs'] === 'compile', 'flagship-approval 无浏览器 e2e，应降为 compile（补 e2e 后再抬）')
check(purchase?.claim === 'compile' && purchase?.sites?.['es-plus-docs'] === 'compile', 'purchase-approval 无浏览器 e2e/不可重放，应降为 compile')
check(cases.filter((c) => c.claim === 'execute').every((c) => (c.e2e ?? []).length > 0), '存在无 e2e 却标 execute 的案例')

// ── 1b) composition@4 案例的出处边界 ───────────────────────────────────
// 画廊里有了 composition 案例，但**不能**把它说成「AI 生成的组合」：当前仓库没有真实
// 模型写 composition intent 的冻结记录。本案例是 origin=config（手写 intent → 真
// generate_composition → 可重放）。以下断言钉住这条边界与它的运行取证，防止以后
// 把「有组合案例」误读成「AI 组合已取证」。
const comp = cases.find((c) => c.id === 'order-ops-composition')
check(!!comp, 'manifest 缺少 composition@4 案例 order-ops-composition')
if (comp) {
  check(comp.origin === 'config', `order-ops-composition 的 origin 应为 config（手写 intent + 确定性生成），实际 ${comp.origin}`)
  check(comp.replay?.kind === 'composition-plan', `order-ops-composition 的 replay.kind 应为 composition-plan，实际 ${comp.replay?.kind}`)
  check((comp.provenance ?? {}).model == null, 'order-ops-composition 的 provenance.model 必须为空（它不是模型产物）')
  check((comp.e2e ?? []).includes('composition-demo.spec.ts'), 'order-ops-composition 必须登记运行页 e2e（composition-demo.spec.ts）')
  check((comp.e2e ?? []).includes('ai-gallery.spec.ts'), 'order-ops-composition 必须登记画廊 e2e（ai-gallery.spec.ts）')
  check(comp.host?.kind === 'custom' && comp.host?.route === '/ai-gallery', 'order-ops-composition 应由画廊详情页承载（custom → /ai-gallery）')
  check((comp.guards ?? []).includes('check:composition-demo'), 'order-ops-composition 的承诺应交给 check:composition-demo 承担（工作台产物新鲜度）')
  const meta = existsSync(join(ROOT, comp.artifacts.meta)) ? JSON.parse(read(comp.artifacts.meta)) : null
  check(!!meta, 'order-ops-composition 缺少 meta.json')
  if (meta) {
    check(meta.origin === 'config' && meta.provenance?.model == null, 'composition 案例 meta 必须如实写 origin=config / model=null')
    check(/LLM|非模型|手写/.test(meta.originNote ?? ''), 'composition 案例 meta.originNote 未说明「手写 intent、非模型」')
    check(/不冒充|尚无|待/.test(meta.nonAiBoundary ?? ''), 'composition 案例 meta.nonAiBoundary 未写清「AI 组合尚无真实取证、不冒充」')
    check(meta.verify?.passed === true, 'composition 案例 meta.verify 未记录 verify_artifact 通过')
    check(meta.compat?.esEui?.verdict === 'not-runnable-as-is', 'composition 案例 meta.compat.esEui 未如实记录 Vue 2.6 as-is not-runnable-as-is')
    check(meta.compat?.esEui?.generatedVue2PageRegistersComponents === true, 'composition 案例 meta.compat.esEui 未记录 @4 Page components 已注册（P0）')
    check(
      meta.compat?.esEui?.withMapping?.status === 'verified' && /subsite-eui|demos\/composition/.test(JSON.stringify(meta.compat.esEui.withMapping)),
      'composition 案例 meta.compat.esEui 未记录 C 方案映射版 es-eui 运行证据（withMapping verified + e2e）',
    )
    check(meta.readPageReplay?.pageIdentical === true, 'composition 案例 meta.readPageReplay 未记录回读重放逐字节一致')
    check(meta.workbench?.generatedDir === 'docs/demos/composition/generated', 'composition 案例 meta.workbench.generatedDir 应指向正在运行的工作台生成目录')
  }
}

// ── 2) registry / case-plan 带出处与可下载 schema ───────────────────────
const planSrc = read('scripts/lib/case-plan.mjs')
check(planSrc.includes('origin:') && planSrc.includes('sites:') && planSrc.includes('e2e:'), 'case-plan 未把 origin/sites/e2e 写进 registry')
check(/schemaRel/.test(planSrc) && /artifacts\?\.schema/.test(planSrc), 'case-plan 未为 custom 案例 import schema（下载会空操作）')
for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
  const rel = `${site}/src/cases/generated/registry.js`
  check(existsSync(join(ROOT, rel)), `${rel} 不存在（运行 npm run sync-cases）`)
  if (!existsSync(join(ROOT, rel))) continue
  const g = read(rel)
  check(g.includes('origin: ') && g.includes('sites: ') && g.includes('e2e: '), `${site} registry 缺少 origin/sites/e2e 字段`)
  check(g.includes("import flagshipApproval from '../flagship-approval.json'"), `${site} registry 未 import custom 的 flagship schema`)
}

// ── 3) 三站画廊：hero / origin / 本端 claim / 三站主张 / 全簇 / 下载 ────
for (const [file, site] of [
  ['es-plus-docs/src/views/AiGallery.vue', 'es-plus-docs'],
  ['es-pc/src/views/AiGallery.vue', 'es-pc'],
  ['es-eui/src/views/ai-gallery.vue', 'es-eui'],
]) {
  check(existsSync(join(ROOT, file)), `${file} 不存在`)
  if (!existsSync(join(ROOT, file))) continue
  const s = read(file)
  check(s.includes('标清出处') || s.includes('标清'), `${file} hero 未标清出处`)
  check(!s.includes('模型写出的配置'), `${file} 仍把全部案例说成「模型写出的配置」`)
  check(!s.includes('三端可交互'), `${file} 仍有「三端可交互」旧标签/文案`)
  check(s.includes('ORIGIN_LABEL') && s.includes('originLabel'), `${file} 未显示 origin`)
  check(s.includes('SITE_CLAIM') && s.includes('siteClaim'), `${file} 未按本端显示 claim`)
  check(s.includes('三站主张') && s.includes('siteClaimText'), `${file} 未显示三站主张`)
  check(s.includes('clusterText') && s.includes('ai-card-clusters'), `${file} 未显示全部能力簇`)
  check(s.includes('ai-card-origin') && s.includes('ai-card-sites'), `${file} 缺少 origin/sites 展示`)
  check(s.includes('v-if="item.schema"'), `${file} 下载 schema 未按 schema 有无显隐`)
  check(s.includes(site), `${file} 缺少本端 SITE key ${site}`)
  check(s.includes('可交互（有 e2e）') && s.includes('冻结配置 · 非模型') && s.includes('手写页'), `${file} claim/origin 标签未更新`)
}

// ── 3b) 三站画廊的 composition 入口与诚实叙事 ───────────────────────────
for (const [file, site] of [
  ['es-plus-docs/src/views/AiGallery.vue', 'es-plus-docs'],
  ['es-pc/src/views/AiGallery.vue', 'es-pc'],
  ['es-eui/src/views/ai-gallery.vue', 'es-eui'],
]) {
  if (!existsSync(join(ROOT, file))) continue
  const s = read(file)
  check(s.includes('order-ops-composition.plan.json'), `${file} 未 import composition 案例 plan（宿主未接线）`)
  check(s.includes('composition-plan'), `${file} 未识别 composition-plan 回放类型`)
  check(s.includes('gallery-composition-note'), `${file} 缺 composition 案例的诚实说明块`)
  check(/origin=config（非模型）|origin=config/.test(s), `${file} 的 composition 说明未写明 origin=config（非模型）`)
  check(/不把非 AI 来路标成 origin=ai|不冒充/.test(s), `${file} 未声明「不把非 AI 来路标成 origin=ai」`)
  check(/AI 组合（模型写 intent）尚无真实冻结记录|AI 组合.*真实冻结记录/.test(s), `${file} 未说明 AI 组合 origin 仍缺真实取证`)
  check(/AiCompositionCase|ai-composition-case/.test(s), `${file} 未渲染 composition 案例详情组件`)
  check(
    s.includes('gallery-search') && s.includes('gallery-origin-filter') && s.includes('gallery-cluster-filter'),
    `${file} 未提供搜索 / 出处 / 能力簇筛选（新增案例需可被筛到）`
  )
  if (site === 'es-eui') {
    check(/not-runnable-as-is/.test(s), `${file} 未说明 es-eui（Vue 2.6）上组合生成物 as-is 不可直接运行`)
    check(/\/demos\/composition|映射|vue26|withMapping/.test(s), `${file} 未说明 es-eui 的映射版组合页（C）与 as-is 的边界`)
  } else {
    check(
      s.includes('run-route="/demos/composition"') && s.includes('to="/demos/composition"'),
      `${file} 未指向运行中的组合工作台 /demos/composition`
    )
  }
}

// ── 4) AI 工坊：回放只筛 AI origin；文案/引擎标签/元数据 ─────────────────
const crud = read('es-plus-docs/src/views/AiCrud.vue')
check(/c\.origin === 'ai'/.test(crud) && /replay === 'frozen-config'/.test(crud), 'AI 工坊回放未按 origin=ai 筛选')
const zh = JSON.parse(read('es-plus-docs/src/locales/zh-CN.json')).aiCrud
const en = JSON.parse(read('es-plus-docs/src/locales/en-US.json')).aiCrud
check(!/录制下来的模型输出|之前录制的模型回答|录制产物/.test([zh.replayTitle, zh.replayDialogNotice, zh.replayMeta, zh.engineReplay].join(' ')), 'zh-CN 仍把回放写成「录制下来的模型输出/录制产物」')
check(!/recorded model response|previously recorded model response|recorded output/i.test([en.replayTitle, en.replayDialogNotice, en.replayMeta, en.engineReplay].join(' ')), 'en-US 仍把回放写成 recorded model response/output')
check(/AI 生成的冻结配置|origin=ai/.test(zh.replayTitle + zh.replayDialogNotice), 'zh-CN 回放未说明是 AI 生成的冻结配置')
check(/frozen/i.test(en.replayTitle) && /origin=ai/.test(en.replayDialogNotice), 'en-US 回放未说明 frozen / origin=ai')
check(zh.engineReplay === '回放（AI 冻结配置）', `zh engineReplay 应为「回放（AI 冻结配置）」（实际 ${zh.engineReplay}）`)
check(en.engineReplay === 'Replay (frozen AI config)', `en engineReplay 应为 Replay (frozen AI config)（实际 ${en.engineReplay}）`)
check(zh.replayMeta.includes('生成于') && zh.replayMeta.includes('冻结配置'), 'zh replayMeta 未改为 生成于/冻结配置')
check(zh.replayDialogNotice.includes('不需要 API Key'), 'zh 回放提示丢了「不需要 API Key」（e2e 依赖）')

// ── 5) AiCaseHost：本端 claim + origin + promptTrials ───────────────────
for (const [file, site] of [
  ['es-plus-docs/src/components/AiCaseHost.vue', 'es-plus-docs'],
  ['es-pc/src/components/AiCaseHost.vue', 'es-pc'],
  ['es-eui/src/components/ai-case-host.vue', 'es-eui'],
]) {
  const s = read(file)
  check(!s.includes('三端可交互'), `${file} 仍有「三端可交互」claim 标签`)
  check(s.includes('originLabel') && s.includes('ai-case-origin'), `${file} 未显示 origin`)
  check(s.includes('promptTrials'), `${file} 未显示 promptTrials（试跑次数含失败）`)
  check(s.includes(site) || s.includes(`'${site}'`), `${file} 未按本端（${site}）取 claim`)
  check(s.includes('可交互（有 e2e）') && s.includes('冻结配置 · 非模型'), `${file} claim/origin 标签未更新`)
}

// ── 6) ai-showcase / e2e 同步 ───────────────────────────────────────────
const showcase = read('docs/ai/ai-showcase.md')
check(!showcase.includes('16 条 Playwright'), 'ai-showcase 仍写旧的 16 条 e2e')
check(!showcase.includes('没有 e2e project'), 'ai-showcase 仍写「没有 e2e project」（已过时）')
check(!showcase.includes('片段之间没有编排契约'), 'ai-showcase 仍写「片段之间没有编排契约」（已过时）')
check(!showcase.includes('模型只写一份 JSON 配置'), 'ai-showcase 仍把全部案例说成模型写配置')
check(showcase.includes('origin=ai') && showcase.includes('origin'), 'ai-showcase 未解释 origin')
check(showcase.includes('子站一律封顶') || showcase.includes('子站 AI 页主张封顶'), 'ai-showcase 未说明子站 claim 封顶 compile')
check(showcase.includes('AI 与配置案例画廊') || showcase.includes('AI 与配置'), 'ai-showcase 未更新画廊定位')
const gallerySpec = read('__tests__/e2e-runtime/tests/ai-gallery.spec.ts')
check(gallerySpec.includes('画廊如实标注 origin') && gallerySpec.includes('三站主张'), 'ai-gallery e2e 缺 origin/本端 claim 断言')
check(gallerySpec.includes('.ai-gallery-group > h2'), 'ai-gallery e2e 仍用分组整块 hasText（会被卡片全簇文字干扰）')
const crudSpec = read('__tests__/e2e-runtime/tests/ai-crud.spec.ts')
check(crudSpec.includes("c.origin === 'ai'"), 'ai-crud e2e 回放集合未改为 origin=ai')
check(crudSpec.includes('生成于') && crudSpec.includes('回放（AI 冻结配置）'), 'ai-crud e2e 未同步新回放文案')

// ── 7) composition@4 案例：文档 / e2e 与 manifest 同步 ───────────────────
check(showcase.includes('order-ops-composition'), 'ai-showcase 未登记 composition@4 案例 order-ops-composition')
check(showcase.includes('composition-plan'), 'ai-showcase 未说明 composition 冻结 intent 的重放判据（composition-plan）')
check(/AI 组合[^\n]*(尚无|待补|缺)/.test(showcase), 'ai-showcase 未说明「AI 组合 origin 仍缺真实取证」')
check(/不把非 AI 来路标成 origin=ai|不冒充/.test(showcase), 'ai-showcase 未说明不把非 AI 来路标成 origin=ai')
check(
  gallerySpec.includes('ai-composition-case') && gallerySpec.includes('order-ops-composition'),
  'ai-gallery e2e 缺 composition 案例卡片/详情断言'
)
check(
  gallerySpec.includes('gallery-search') && gallerySpec.includes('gallery-origin-filter') && gallerySpec.includes('gallery-cluster-filter'),
  'ai-gallery e2e 缺 搜索/出处/能力簇筛选 断言'
)
check(
  gallerySpec.includes('acc-run-link') && gallerySpec.includes('comp-generated-page'),
  'ai-gallery e2e 未验证「从 composition 详情打开 /demos/composition 并真实运行」'
)

report.finish(
  `✅ check:ai-evidence：${passed} 项通过（origin/per-site claim/replay · 三站画廊/宿主 · AI 工坊回放 · 全簇/下载 · composition@4 出处边界 · showcase/e2e 同步）`,
)
