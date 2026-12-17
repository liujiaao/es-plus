#!/usr/bin/env node
/**
 * P0 守卫：发布态与文档态一致。
 *
 * 背景（审查报告 §4.3 / §0.2-10）：仓库有 112+ 未消费 changeset；npm latest 仍是
 * shared/mcp 2.0.0、vue3 1.9.0、core 1.5.1；published shared 2.0.0 仍是 composition@3/
 * artifact@2、无 useComposition/patch@1/@4；published mcp 仅 19 工具。站点/README 却按
 * 23 工具与新能力宣传，用户 `npx` 拿不到。
 *
 * 约定（用户 2026-12-17 确认）：先按「main 未发布」提示落地，不动发布。
 * 判定：
 *   1. docs/product/release-state.json 记录 channel/published/pendingChangesets/unreleased/notice；
 *   2. 仍有未消费 changeset 时：README / README.en / getting-started / installation 必须有
 *      「main 未发布 + published 版本」提示；release-state.json 的 published 与已知 npm 读数一致；
 *   3. 消费完 changeset（版本已 bump）后：必须撤下「尚未随 npm 发布」提示，并同步
 *      GENERATOR_VERSION / 版本脚注 / server.json（由其它守卫负责），否则本守卫提醒同步；
 *   4. 不联网检查 npm（离线环境）；读数由发布态文件与人工核对，check 仅保证「文件之间不打架」。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'

const report = createReporter({ label: 'release-state 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')
const has = (rel, needle) => existsSync(join(ROOT, rel)) && read(rel).includes(needle)

const stateRel = 'docs/product/release-state.json'
check(existsSync(join(ROOT, stateRel)), `${stateRel} 不存在（发布态单源）`)
const state = JSON.parse(read(stateRel))
check(state.channel === 'main', `release-state.channel 应为 main（实际 ${state.channel}）`)
check(/^\d{4}-\d{2}-\d{2}$/.test(state.checkedAt || ''), 'release-state.checkedAt 应为 YYYY-MM-DD')
const published = state.published || {}
for (const pkg of ['@es-plus/shared', '@es-plus/mcp-server', '@es-plus/vue3', '@es-plus/core']) {
  check(typeof published[pkg] === 'string' && /^\d+\.\d+\.\d+$/.test(published[pkg]), `release-state.published 缺少 ${pkg} 的版本`)
}
check(Array.isArray(state.unreleased) && state.unreleased.length > 0, 'release-state.unreleased 应为非空数组（列出未发布能力）')
check(typeof state.notice === 'string' && state.notice.includes('main'), 'release-state.notice 应说明 main 分支与 published 版本')
check((state.notice || '').includes('尚未随 npm 发布'), 'release-state.notice 应明确「尚未随 npm 发布」')

// 未消费 changeset = 目录里的 changeset md（排除 README）
const changesetDir = join(ROOT, '.changeset')
let changesetCount = 0
if (existsSync(changesetDir)) {
  const { readdirSync } = await import('node:fs')
  changesetCount = readdirSync(changesetDir).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md').length
}
check(changesetCount > 0, `应存在未消费 changeset（实际 ${changesetCount}；若已发版请走「已发布」分支并同步本守卫）`)

// README + 入门页必须带发布态提示
check(has('README.md', '发布态（2026-12-17）') && has('README.md', '尚未随 npm 发布') && has('README.md', 'main'), 'README.md 缺少「main 未发布 + published 版本」提示')
check(has('README.en.md', 'Release state (2026-12-17)') && has('README.en.md', 'not yet published to npm'), 'README.en.md 缺少「main 未发布 + published 版本」提示')
check(has('es-plus-docs/src/docs/getting-started.md', '发布态') && has('es-plus-docs/src/docs/getting-started.md', 'main'), 'getting-started.md 缺少发布态提示（main 未发布）')
check(has('es-plus-docs/src/docs/installation.md', '发布态') && has('es-plus-docs/src/docs/installation.md', 'main'), 'installation.md 缺少发布态提示（main 未发布）')
check(has('es-plus-docs/public/md/guide/getting-started.md', '发布态'), 'getting-started llms 镜像缺发布态提示（运行 npm run llms:gen）')

// 已知 npm 读数（2026-12-17 实查）：若本文件被改成别的值，必须同时更新核对日期与证据；这里钉住当前已知读数。
const KNOWN = {
  '@es-plus/shared': '2.0.0',
  '@es-plus/mcp-server': '2.0.0',
  '@es-plus/vue3': '1.9.0',
  '@es-plus/core': '1.5.1',
}
for (const [pkg, ver] of Object.entries(KNOWN)) {
  check(published[pkg] === ver, `release-state.published[${pkg}] 应为已知读数 ${ver}（实际 ${published[pkg]}）—— 发版后请更新本守卫与核对日期`)
}
check(state.publishedTools?.full === 19, 'release-state.publishedTools.full 应为已发布 mcp 实查的 19 工具（当前 main 为 23）')
check(state.publishedTools?.frontDoor === 15, 'release-state.publishedTools.frontDoor 应为已发布 mcp 实查的 15 front-door（当前 main 为 17）')

// 发布态提示与「main 能力」必须共存：README 仍有 23 tools 声明时要同时有发布态提示（上面已查）
check(has('README.md', '23 tools') || has('README.md', '23 个') || has('README.md', '23 tools / 17 front-door') || has('README.md', '23'), 'README.md 应说明 main 的工具面（当前 23/17），并与发布态提示并存')
check(JSON.stringify(state.unreleased || []).includes('自由组合') && JSON.stringify(state.unreleased).includes('patch@1'), 'release-state.unreleased 应包含自由组合与 patch@1')

// 三站发布态横幅（用户 2026-12-17 确认：先按 main 未发布提示落地）
const BANNERS = [
  // 主站顶栏是 fixed：横幅挂在 AppContent（main 内、固定头避让之后），否则会被页头盖住
  ['es-plus-docs/src/components/layout/ReleaseBanner.vue', 'es-plus-docs/src/components/layout/AppContent.vue'],
  ['es-pc/src/components/ReleaseBanner.vue', 'es-pc/src/layouts/DocLayout.vue'],
  ['es-eui/src/components/ReleaseBanner.vue', 'es-eui/src/App.vue'],
]
for (const [bannerRel, appRel] of BANNERS) {
  check(existsSync(join(ROOT, bannerRel)), `${bannerRel} 不存在（main 未发布横幅）`)
  check(existsSync(join(ROOT, appRel)) && read(appRel).includes('ReleaseBanner'), `${appRel} 未挂载 ReleaseBanner`)
  check(has(bannerRel, 'main 未发布') && has(bannerRel, 'versionLine'), `${bannerRel} 未从 release-state 生成 main 未发布提示`)
  check(has(bannerRel, '尚未随 npm 发布'), `${bannerRel} 未说明未发布能力`)
}
for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
  check(has(`${site}/src/data/generated/release-state.js`, 'published'), `${site} 未生成 release-state 数据（运行 npm run site-data:gen）`)
}

// 版本脚注/发布态：当前共享包仍为 2.0.0（未发版）；若 shared 已 bump，则说明已进入发版流程，提示同步
const sharedVersion = JSON.parse(read('packages/shared/package.json')).version
if (String(sharedVersion) !== '2.0.0') {
  report.fail(`packages/shared 已升到 ${sharedVersion}：已进入发版流程，请撤下 README/入门页的「main 未发布」提示、更新 release-state.published 与 GENERATOR_VERSION/版本脚注/server.json，再更新本守卫`)
}
// GENERATOR_VERSION 必须与 shared 版本一致（发版流程未完成时两者应同为 2.0.0；不同即需同步）
const artifactSrc = read('packages/shared/src/scene/artifact.ts')
const genVer = artifactSrc.match(/GENERATOR_VERSION\s*=\s*'([^']+)'/)?.[1]
check(!!genVer, '未从 packages/shared/src/scene/artifact.ts 解析到 GENERATOR_VERSION')
check(genVer === String(sharedVersion), `GENERATOR_VERSION（${genVer}）与 shared package 版本（${sharedVersion}）不一致；发版前需同步（见 ES-PLUS-P2-CLOSURE-SUMMARY）`)

report.finish(
  `✅ check:release-state：${passed} 项通过（未消费 changeset ${changesetCount} · published 读数 · README/入门页 main 未发布提示 · 发布态单源）`,
)
