#!/usr/bin/env node
/**
 * P1 守卫：三站导航同名同序的 7 组骨架 + 主站单源新鲜度。
 *
 * 设计（审查 §5.2）：主站 7 组 = 开始 / 整页 CRUD / 自由组合 / AI 原生 / 组件与引擎 /
 * 迁移与上线 / 对比与关于；es-pc、es-eui 沿用同名同序骨架（items 按端）。
 * 主站单源：docs/product/navigation.json → es-plus-docs/src/data/generated/navigation.js。
 * 本守卫与 check:nav-coverage 分工：后者管「入口/落点/孤儿」，本守卫管「组名/顺序/单源」。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'

const report = createReporter({ label: 'navigation 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')
const has = (rel, s) => existsSync(join(ROOT, rel)) && read(rel).includes(s)

const GROUPS = ['开始', '整页 CRUD', '自由组合', 'AI 原生', '组件与引擎', '迁移与上线', '对比与关于']

// ── 1) 主站单源结构 ────────────────────────────────────────────────────
const nav = JSON.parse(read('docs/product/navigation.json'))
check(nav.sections.length === 7, `navigation.json 应为 7 组（实际 ${nav.sections.length}）`)
nav.sections.forEach((sec, i) => {
  check(sec.title === GROUPS[i], `第 ${i + 1} 组应为「${GROUPS[i]}」（实际 ${sec.title}）`)
  check(sec.titleEn && sec.titleEn.trim(), `组「${sec.title}」缺 titleEn`)
  check(sec.items.length >= 1 && sec.items.length <= 8, `组「${sec.title}」项数应在 1–8（实际 ${sec.items.length}）`)
  for (const it of sec.items) {
    check(it.path?.startsWith('/'), `组「${sec.title}」有非法路径 ${it.path}`)
    check(it.label && it.labelEn, `组「${sec.title}」${it.path} 缺中英 label`)
    check(typeof it.icon === 'string' && it.icon, `组「${sec.title}」${it.path} 缺 icon`)
  }
})
const items = nav.sections.flatMap((s) => s.items)
check(items.length === 45, `主站侧栏应为 45 项（实际 ${items.length}）`)
check(new Set(items.map((i) => i.path)).size === items.length, '主站侧栏路径有重复')
check(nav.top.length === 7, `顶栏应为 7 项（实际 ${nav.top.length}）`)
const TOP = ['首页', '两条主线', '整页 CRUD', '自由组合', 'AI 原生', '组件', '对比']
check(nav.top.map((t) => t.label).join('|') === TOP.join('|'), `顶栏顺序应为 ${TOP.join(' / ')}（实际 ${nav.top.map((t) => t.label).join(' / ')}）`)
check(nav.top.every((t) => t.labelEn && t.path?.startsWith('/')), '顶栏项缺 labelEn 或路径')
// 顶栏一级组与侧栏关键组同义：首页/两条主线/整页 CRUD/自由组合/AI 原生/组件/对比
check(nav.top[1].path === '/two-routes', '顶栏「两条主线」应链 /two-routes')
check(nav.top[2].path === '/demos/crud', '顶栏「整页 CRUD」应链 /demos/crud')
check(nav.top[3].path === '/demos/composition', '顶栏「自由组合」应链 /demos/composition')
check(nav.sections[0].items.some((i) => i.path === '/two-routes'), '开始组缺 /two-routes')
check(nav.sections[0].items.some((i) => i.path === '/capabilities'), '开始组缺 /capabilities')
check(nav.sections[1].items.some((i) => i.path === '/demos/crud'), '整页 CRUD 组缺 /demos/crud')
check(nav.sections[2].items.some((i) => i.path === '/demos/composition'), '自由组合组缺 /demos/composition')
check(nav.sections[3].items.some((i) => i.path === '/guide/ai-delivery'), 'AI 原生组缺 /guide/ai-delivery')
check(nav.sections[6].items.some((i) => i.path === '/guide/comparison'), '对比与关于组缺对比页')

// ── 2) 生成物新鲜度 ────────────────────────────────────────────────────
const genRel = 'es-plus-docs/src/data/generated/navigation.js'
const expected = `// 本文件由 scripts/gen-navigation.mjs 生成，请勿手改。
// 源：docs/product/navigation.json（主站 7 组单源；三站同名同序骨架由 check:navigation 校验）
export const NAV_TOP = ${JSON.stringify(nav.top, null, 2)}

export const NAV_SECTIONS = ${JSON.stringify(nav.sections, null, 2)}
`
check(existsSync(join(ROOT, genRel)), `${genRel} 不存在（运行 npm run navigation:gen）`)
check(read(genRel) === expected, `${genRel} 与单源不一致（运行 npm run navigation:gen，不要手改生成物）`)
check(has('es-plus-docs/src/components/layout/AppSidebar.vue', "from '@/data/generated/navigation.js'"), 'AppSidebar 未消费生成的导航单源')
check(has('es-plus-docs/src/components/layout/AppHeader.vue', "from '@/data/generated/navigation.js'"), 'AppHeader 未消费生成的导航单源')
check(!has('es-plus-docs/src/components/layout/AppSidebar.vue', 'sidebar.section.'), 'AppSidebar 仍残留旧 8 组硬编码 key（应已改单源）')
check(!has('es-plus-docs/src/components/layout/AppHeader.vue', "t('header.advanced')"), 'AppHeader 仍残留旧 7 项硬编码导航')

// ── 3) es-pc：7 组同名同序 ────────────────────────────────────────────
const pc = read('es-pc/src/layouts/DocLayout.vue')
const pcTitles = [...pc.matchAll(/<template #title>([^<]+)<\/template>/g)].map((m) => m[1].trim())
check(pcTitles.length === 7, `es-pc 侧栏应为 7 组（实际 ${pcTitles.length}：${pcTitles.join(' / ')}）`)
check(pcTitles.join('|') === GROUPS.join('|'), `es-pc 组名/顺序应为 ${GROUPS.join(' / ')}（实际 ${pcTitles.join(' / ')}）`)
check(pc.includes('key="start-group"') && pc.includes('key="about-group"'), 'es-pc 缺 7 组菜单 key')
check(pc.includes('https://main.esplus-ai.com/#/demos/composition'), 'es-pc 自由组合组未链主站组合工作台')
check(pc.includes('https://main.esplus-ai.com/#/two-routes'), 'es-pc 开始组未链主站两条主线')
check(!/\.doc-layout\.is-landing \.doc-sider\s*\{\s*display:\s*none/.test(pc), 'es-pc landing 仍隐藏侧栏（本端无顶栏主导航 → 桌面无导航）')

// ── 4) es-eui：7 组同名同序 ────────────────────────────────────────────
const eui = read('es-eui/src/utils/nav-groups.js')
const euiTitles = [...eui.matchAll(/^ {4}title: '([^']+)',$/gm)].map((m) => m[1])
check(euiTitles.length >= 7, `es-eui 左栏应为 7 组（解析到 ${euiTitles.length}）`)
check(euiTitles.slice(0, 7).join('|') === GROUPS.join('|'), `es-eui 组名/顺序应为 ${GROUPS.join(' / ')}（实际 ${euiTitles.slice(0, 7).join(' / ')}）`)
check(eui.includes('/component/combination') && eui.includes('/fragment-dashboard'), 'es-eui 自由组合组缺本地可达页')
check(has('es-eui/src/App.vue', 'https://main.esplus-ai.com/#/two-routes'), 'es-eui 顶栏未链主站两条主线')
check(!/^ {2}title: '(快速上手|核心案例|案例与证据|开发指南|进阶|AI 工具链)'/m.test(eui), 'es-eui 左栏仍残留旧 7 组名之一')

report.finish(`✅ check:navigation：${passed} 项通过（主站 7 组/45 项单源 + 顶栏 7 项 + 生成物新鲜度；es-pc / es-eui 7 组同名同序）`)
