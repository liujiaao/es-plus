#!/usr/bin/env node
/**
 * P0 守卫：子站事实与选中态。
 *
 * 审查报告 §4.4 的 P0：
 *   · es-eui 安装页教 babel-plugin-component + theme-chalk 按需引入（@es-plus/vue2 只发布
 *     整包 dist，没有 lib/ 分组件产物与 theme-chalk），且 main.js 示例没引样式；
 *   · es-eui 介绍页写 14 控件（实为 16）、"0 依赖负担"（依赖 Vue/Element UI/vxe 等）、
 *     "三端通用"（应为同配置可运行、按端适配）、版本停在 1.4.0（实为 1.6.1）；
 *   · /component/installation 与 /guide/installation 双入口；首页链旧地址；
 *   · es-pc 侧栏选中映射缺 10 个路由名（全部回落 home）；es-eui 顶栏「快速开始」不认
 *     起步三页（/guide/quickstart 等）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'

const report = createReporter({ label: 'subsite-facts 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')
const has = (rel, needle) => existsSync(join(ROOT, rel)) && read(rel).includes(needle)

// ── 1) es-eui 安装页：真实包产物 + 样式；不再教不存在的按需方案 ───────────
const inst = 'es-eui/src/views/guide/installation.vue'
const instSrc = read(inst)
check(instSrc.includes("@es-plus/vue2/dist/style.css"), 'es-eui 安装页 main.js/样式示例未引入 @es-plus/vue2/dist/style.css')
check(!instSrc.includes('@es-plus/vue2/lib'), 'es-eui 安装页仍在教不存在的 @es-plus/vue2/lib')
check(!instSrc.includes('styleLibraryName'), 'es-eui 安装页仍保留 babel-plugin-component 的 styleLibraryName（本包无 lib/ 分组件产物）')
check(!/按需引入（推荐）/.test(instSrc), 'es-eui 安装页仍把按需引入标为「推荐」')
check(instSrc.includes('按需引入') && instSrc.includes('整包 dist'), 'es-eui 安装页应说明整包 dist 与按需引入边界')
check(instSrc.includes('Step 3') || instSrc.includes('样式引入与「按需引入」边界'), 'es-eui 安装页 Step 3 应改成样式/边界说明')
check(instSrc.includes("styleImport: \"import '@es-plus/vue2/dist/style.css'\""), 'es-eui 安装页复制数据缺 styleImport')
check(!instSrc.includes('babelPlugin:') && !instSrc.includes('babelrc:'), 'es-eui 安装页仍保留 babelPlugin/babelrc 复制数据')

// 去重：/component/installation 重定向，doc-nav 不再登记，首页改链 /guide/installation
check(has('es-eui/src/router/index.js', "redirect: '/guide/installation'"), 'es-eui /component/installation 未重定向到 /guide/installation')
check(!has('es-eui/src/utils/doc-nav.js', '/component/installation'), 'es-eui doc-nav 仍登记重复的 /component/installation')
check(!has('es-eui/src/views/home/index.vue', 'to="/component/installation"'), 'es-eui 首页仍链旧安装地址 /component/installation')
check(has('es-eui/src/views/home/index.vue', 'to="/guide/installation"'), 'es-eui 首页未链 /guide/installation')

// ── 2) es-eui 介绍页：数字/依赖/三端口径/版本 ───────────────────────────
const intro = read('es-eui/src/views/guide/introduction.vue')
check(!intro.includes('依赖负担'), 'es-eui 介绍页仍写「0 依赖负担」（实际依赖 Vue/Element UI/vxe 等）')
check(intro.includes('额外框架'), 'es-eui 介绍页第三个统计应改成「额外框架」等可证事实')
check(!/14\s*\n\s*<\/div>\s*\n?\s*<div class="stat-label">\s*\n?\s*控件类型/.test(intro), 'es-eui 介绍页控件类型仍为 14（应为 16）')
check(/16\s*\n\s*<\/div>\s*\n?\s*<div class="stat-label">\s*\n?\s*控件类型/.test(intro) || intro.includes('控件类型') && intro.includes('16'), 'es-eui 介绍页控件类型应为 16')
check(intro.includes('6\n'), 'es-eui 介绍页核心组件数应为 6（不是 5+）')
check(!intro.includes('三端通用'), 'es-eui 介绍页仍写「三端通用」（应为同配置可运行、按端适配）')
check(intro.includes('按端适配'), 'es-eui 介绍页未说明按端适配')
check(intro.includes("version: 'v1.6.1'") && intro.includes("version: 'v1.6.0'"), 'es-eui 介绍页版本记录未更新到 1.6.1/1.6.0')
const vue2Ver = JSON.parse(read('packages/vue2/package.json')).version
check(intro.includes(`v${vue2Ver}`), `es-eui 介绍页未包含当前 vue2 版本 v${vue2Ver}`)
check(!intro.includes('随 core 1.5 落地'), 'es-eui 介绍页 v1.5.0 条目与 core CHANGELOG 不符（应写内置文案/表单分组等）')

// ── 3) es-eui EsCrudPage：示例范围如实 ───────────────────────────────────
const crudDocs = read('es-eui/src/views/docs/EsCrudPageDocs.vue')
check(crudDocs.includes('完整 11 个示例') && crudDocs.includes('本站保留代表性示例'), 'es-eui EsCrudPage 文档未如实说明本站仅保留代表示例（完整 11 例在 es-pc）')
check(!crudDocs.includes('三个渲染端（Vue 2 / Element Plus / Ant Design Vue）共用同一份配置'), 'es-eui EsCrudPage 文档仍用「三端共用同一份配置」的旧口径')
check(crudDocs.includes('同一份 schema 可在三个渲染端'), 'es-eui EsCrudPage 文档未改成「同一份 schema 三端可运行」')

// ── 4) es-pc 侧栏选中映射：补齐 10 个缺失路由名，且目标 key 存在 ───────────
const layout = read('es-pc/src/layouts/DocLayout.vue')
const mapBlock = layout.slice(layout.indexOf('const routeNameToMenuKey'), layout.indexOf('return map[name]', layout.indexOf('const routeNameToMenuKey')))
const menuKeys = new Set([...layout.matchAll(/key="([a-z0-9-]+)"/g)].map((m) => m[1]))
const EXPECT = {
  FragmentDashboard: 'fragment-dashboard',
  NativeVsAi: 'native-vs-ai',
  AiGallery: 'ai-gallery',
  AiGalleryComposition: 'ai-gallery-composition',
  AiGalleryWorkflows: 'ai-gallery-workflows',
  AiGalleryCase: 'ai-gallery',
  GuideRecipes: 'recipes',
  GuideChecklist: 'go-live-checklist',
  ComponentsIndex: 'components-index',
  Playground: 'playground',
}
for (const [name, key] of Object.entries(EXPECT)) {
  check(new RegExp(`['"]?${name}['"]?\\s*:\\s*['"]${key}['"]`).test(mapBlock), `es-pc routeNameToMenuKey 缺少 ${name} → ${key}（会回落 home）`)
  check(menuKeys.has(key), `es-pc 侧栏没有 key=${key}（映射目标不存在）`)
}
check(!/'\s*NotFound\s*'/.test(mapBlock) || /NotFound:\s*'home'/.test(mapBlock), 'es-pc NotFound 映射异常')

// ── 5) es-eui 顶栏「快速开始」选中：起步三页 ─────────────────────────────
const app = read('es-eui/src/App.vue')
check(/\/guide\/quickstart/.test(app) && /\/guide\/installation/.test(app) && /\/guide\/introduction/.test(app), 'es-eui 顶栏「快速开始」未覆盖起步三页')
check(app.includes("startsWith('/quickstart')"), 'es-eui 顶栏「快速开始」丢了 /quickstart 选中')

report.finish(`✅ check:subsite-facts：${passed} 项通过（es-eui 安装/介绍/EsCrudPage · es-pc 选中映射 · es-eui 顶栏选中）`)
