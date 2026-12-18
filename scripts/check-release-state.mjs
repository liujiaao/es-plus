#!/usr/bin/env node
/**
 * P0 守卫：发布态与文档态一致（发布前 / 发版中 / 已发布 三态）。
 *
 * 背景（审计报告 §4.3 / §0.2-10）：仓库曾有 112+ 未消费 changeset；npm latest 仍是
 * shared/mcp 2.0.0、vue3 1.9.0、core 1.5.1；published shared 2.0.0 仍是 composition@3 /
 * artifact@2、无 useComposition/patch@1/@4；published mcp 仍是 19 工具。站点/README
 * 却按 23 工具与 31 项能力宣传，用户 `npx` 拿不到。
 *
 * 约定（2026-12-18 发版）：
 *   - `status: 'unreleased'`：仍有未消费 changeset；README/入门页带「main 未发布」提示；
 *   - `status: 'publishing'`：`changeset version` 已消费、版本已 bump；README 仍可保留
 *     「main 未发布」（尚未真正发到 npm），但 `releaseVersions` 必须与各 package.json 一致；
 *   - `status: 'released'`：已发布；`published` 与各 package.json 一致、publishedTools 与
 *     main 工具面一致，README/入门页/三站横幅切到「已发布」，不再出现「main 未发布 / 尚未随 npm 发布」。
 *
 * 判定：
 *   1. docs/product/release-state.json 记录 channel/status/published/pendingChangesets/unreleased/notice；
 *   2. changeset 数量与 pendingChangesets 对账（unreleased > 0；publishing/released = 0）；
 *   3. README / 入门页 / 三站横幅与状态一致；published 读数和状态一致；
 *   4. GENERATOR_VERSION 与 shared 版本一致；server.json 与 mcp-server 版本一致；
 *   5. 不联网检查 npm（离线环境）；published 读数由发布后人工核对（npm view），check 只保证
 *      「文件之间不打架」。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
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
const pkgVersion = (dir) => JSON.parse(read(`packages/${dir}/package.json`)).version

const RELEASE_PACKAGES = {
  '@es-plus/shared': 'shared',
  '@es-plus/mcp-server': 'mcp-server',
  '@es-plus/vue3': 'vue3',
  '@es-plus/core': 'core',
  '@es-plus/vue2': 'vue2',
  '@es-plus/adapter-antdv': 'adapter-antdv',
  '@es-plus/cli': 'cli',
  'create-es-plus': 'create-es-plus',
}
const OLD_PUBLISHED = {
  '@es-plus/shared': '2.0.0',
  '@es-plus/mcp-server': '2.0.0',
  '@es-plus/vue3': '1.9.0',
  '@es-plus/core': '1.5.1',
}
const CURRENT_TOOLS = { full: 23, frontDoor: 17 }
const OLD_TOOLS = { full: 19, frontDoor: 15 }
const FULL_TOOL_VERSION = '2.1.0'

const stateRel = 'docs/product/release-state.json'
check(existsSync(join(ROOT, stateRel)), `${stateRel} 不存在（发布态单源）`)
const state = JSON.parse(read(stateRel))
const status = state.status || 'unreleased'
check(['unreleased', 'publishing', 'released'].includes(status), `release-state.status 应为 unreleased/publishing/released（实际 ${status}）`)
check(state.channel === 'main', `release-state.channel 应为 main（实际 ${state.channel}）`)
check(/^\d{4}-\d{2}-\d{2}$/.test(state.checkedAt || ''), 'release-state.checkedAt 应为 YYYY-MM-DD')

const published = state.published || {}
const releaseVersions = state.releaseVersions || {}
const expectedVersions = Object.fromEntries(Object.entries(RELEASE_PACKAGES).map(([pkg, dir]) => [pkg, pkgVersion(dir)]))
const actualPublished = Object.fromEntries(Object.entries(RELEASE_PACKAGES).map(([pkg]) => [pkg, published[pkg]]))
const allPublishedNew = Object.entries(expectedVersions).every(([pkg, ver]) => published[pkg] === ver)
const anyPublishedNew = Object.entries(expectedVersions).some(([pkg, ver]) => published[pkg] === ver)
const isReleased = status === 'released'
const isPublishing = status === 'publishing'

// ── changeset 对账 ─────────────────────────────────────────────
const changesetDir = join(ROOT, '.changeset')
const changesetCount = existsSync(changesetDir)
  ? readdirSync(changesetDir).filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md').length
  : 0
if (status === 'unreleased') {
  check(changesetCount > 0, `unreleased 应存在未消费 changeset（实际 ${changesetCount}）`)
  check(state.pendingChangesets === changesetCount, `release-state.pendingChangesets（${state.pendingChangesets}）应等于未消费 changeset 数（${changesetCount}）`)
} else {
  check(changesetCount === 0, `${status} 态不应再有未消费 changeset（实际 ${changesetCount}）；请先 npx changeset version 并提交`)
  check(state.pendingChangesets === 0, `release-state.pendingChangesets 应为 0（实际 ${state.pendingChangesets}）`)
}

// ── 发布读数 ───────────────────────────────────────────────────
if (isReleased) {
  check(allPublishedNew, `released 态的 published 应等于各 package.json 当前版本（实际 ${JSON.stringify(actualPublished)}；期望 ${JSON.stringify(expectedVersions)}）`)
  check(!anyPublishedNew || allPublishedNew, 'released 态不应只发布部分包（published 必须覆盖全部 8 个包）')
  check(state.publishedTools?.full === CURRENT_TOOLS.full, `released 态 publishedTools.full 应为 ${CURRENT_TOOLS.full}（实际 ${state.publishedTools?.full}）`)
  check(state.publishedTools?.frontDoor === CURRENT_TOOLS.frontDoor, `released 态 publishedTools.frontDoor 应为 ${CURRENT_TOOLS.frontDoor}（实际 ${state.publishedTools?.frontDoor}）`)
  check(Array.isArray(state.unreleased), 'release-state.unreleased 应为数组（released 态可为空）')
  check((state.notice || '').includes('已发布'), 'released 态 notice 应说明已发布')
  check(!(state.notice || '').includes('尚未随 npm 发布'), 'released 态 notice 不应再写「尚未随 npm 发布」')
  check((state.notice || '').includes('main'), 'release-state.notice 应说明 main 分支')
  check((state.notice || '').includes(expectedVersions['@es-plus/mcp-server']), 'released 态 notice 应包含 mcp-server 新版本')
} else {
  // unreleased / publishing：published 仍是旧读数，新版本只出现在 releaseVersions
  for (const [pkg, ver] of Object.entries(OLD_PUBLISHED)) {
    check(published[pkg] === ver, `release-state.published[${pkg}] 应为已知旧读数 ${ver}（实际 ${published[pkg]}）`)
  }
  check(state.publishedTools?.full === OLD_TOOLS.full, `release-state.publishedTools.full 应为旧读数 ${OLD_TOOLS.full}（实际 ${state.publishedTools?.full}）`)
  check(state.publishedTools?.frontDoor === OLD_TOOLS.frontDoor, `release-state.publishedTools.frontDoor 应为旧读数 ${OLD_TOOLS.frontDoor}（实际 ${state.publishedTools?.frontDoor}）`)
  check(Array.isArray(state.unreleased) && state.unreleased.length > 0, `${status} 态 unreleased 应为非空数组（列出未发布能力）`)
  check(typeof state.notice === 'string' && state.notice.includes('main'), 'release-state.notice 应说明 main 分支与 published 版本')
  check((state.notice || '').includes('尚未随 npm 发布'), `${status} 态 notice 应明确「尚未随 npm 发布」`)
  check(JSON.stringify(state.unreleased || []).includes('自由组合') && JSON.stringify(state.unreleased).includes('patch@1'), 'release-state.unreleased 应包含自由组合与 patch@1')
}
if (isPublishing || isReleased) {
  check(Object.keys(releaseVersions).length > 0, `${status} 态 releaseVersions 应列出本次发布版本`)
  for (const [pkg, ver] of Object.entries(expectedVersions)) {
    check(releaseVersions[pkg] === ver, `release-state.releaseVersions[${pkg}] 应为 ${ver}（实际 ${releaseVersions[pkg]}）`)
  }
}

// ── README / 入门页 / 三站横幅 ─────────────────────────────────
const RELEASE_DATE = state.checkedAt
if (isReleased) {
  check(has('README.md', `发布态（${RELEASE_DATE}）`) && has('README.md', '已发布') && has('README.md', expectedVersions['@es-plus/mcp-server']), 'README.md 缺少「已发布 + 新版本」提示')
  check(!has('README.md', '尚未随 npm 发布'), 'README.md 不应再出现「尚未随 npm 发布」')
  check(has('README.en.md', `Release state (${RELEASE_DATE})`) && /published/i.test(read('README.en.md')) && has('README.en.md', expectedVersions['@es-plus/mcp-server']), 'README.en.md 缺少「released + 新版本」提示')
  check(!has('README.en.md', 'not yet published to npm'), 'README.en.md 不应再出现 not yet published to npm')
  check(has('es-plus-docs/src/docs/getting-started.md', `发布态（${RELEASE_DATE}）`) && !has('es-plus-docs/src/docs/getting-started.md', '尚未随 npm 发布'), 'getting-started.md 未切到已发布提示')
  check(has('es-plus-docs/src/docs/installation.md', `发布态（${RELEASE_DATE}）`) && !has('es-plus-docs/src/docs/installation.md', '尚未随 npm 发布'), 'installation.md 未切到已发布提示')
  check(has('es-plus-docs/public/md/guide/getting-started.md', `发布态（${RELEASE_DATE}）`), 'getting-started llms 镜像未切到已发布提示（运行 npm run llms:gen）')
  check((read('docs/product/release-state.json').match(/已发布/g) || []).length >= 1, 'release-state 缺少已发布读数')
  check(!/not yet published/i.test(read('README.en.md')), 'README.en.md 仍残留 not yet published')
} else {
  check(has('README.md', '发布态（2026-12-17）') && has('README.md', '尚未随 npm 发布') && has('README.md', 'main'), 'README.md 缺少「main 未发布 + published 版本」提示')
  check(has('README.en.md', 'Release state (2026-12-17)') && has('README.en.md', 'not yet published to npm'), 'README.en.md 缺少「main 未发布 + published 版本」提示')
  check(has('es-plus-docs/src/docs/getting-started.md', '发布态') && has('es-plus-docs/src/docs/getting-started.md', 'main'), 'getting-started.md 缺少发布态提示（main 未发布）')
  check(has('es-plus-docs/src/docs/installation.md', '发布态') && has('es-plus-docs/src/docs/installation.md', 'main'), 'installation.md 缺少发布态提示（main 未发布）')
  check(has('es-plus-docs/public/md/guide/getting-started.md', '发布态'), 'getting-started llms 镜像缺发布态提示（运行 npm run llms:gen）')
}
check(has('README.md', '23 tools') || has('README.md', '23 个') || has('README.md', '23 tools / 17 front-door') || has('README.md', '23'), 'README.md 应说明 main 的工具面（当前 23/17）')

const BANNERS = [
  // 主站顶栏是 fixed：横幅挂在 AppContent（main 内、固定头避让之后），否则会被页头盖住
  ['es-plus-docs/src/components/layout/ReleaseBanner.vue', 'es-plus-docs/src/components/layout/AppContent.vue'],
  ['es-pc/src/components/ReleaseBanner.vue', 'es-pc/src/layouts/DocLayout.vue'],
  ['es-eui/src/components/ReleaseBanner.vue', 'es-eui/src/App.vue'],
]
for (const [bannerRel, appRel] of BANNERS) {
  check(existsSync(join(ROOT, bannerRel)), `${bannerRel} 不存在（发布态横幅）`)
  check(existsSync(join(ROOT, appRel)) && read(appRel).includes('ReleaseBanner'), `${appRel} 未挂载 ReleaseBanner`)
  if (isReleased) {
    check(has(bannerRel, 'versionLine') && has(bannerRel, '已发布'), `${bannerRel} 未从 release-state 生成已发布提示`)
    check(!has(bannerRel, 'main 未发布') && !has(bannerRel, '尚未随 npm 发布'), `${bannerRel} 不应再出现「main 未发布 / 尚未随 npm 发布」`)
  } else {
    check(has(bannerRel, 'main 未发布') && has(bannerRel, 'versionLine'), `${bannerRel} 未从 release-state 生成 main 未发布提示`)
    check(has(bannerRel, '尚未随 npm 发布'), `${bannerRel} 未说明未发布能力`)
  }
}
for (const site of ['es-plus-docs', 'es-pc', 'es-eui']) {
  check(has(`${site}/src/data/generated/release-state.js`, 'published'), `${site} 未生成 release-state 数据（运行 npm run site-data:gen）`)
}

// ── 版本一致性：GENERATOR_VERSION ↔ shared；server.json ↔ mcp-server ──
const sharedVersion = expectedVersions['@es-plus/shared']
const artifactSrc = read('packages/shared/src/scene/artifact.ts')
const genVer = artifactSrc.match(/GENERATOR_VERSION\s*=\s*'([^']+)'/)?.[1]
check(!!genVer, '未从 packages/shared/src/scene/artifact.ts 解析到 GENERATOR_VERSION')
check(genVer === String(sharedVersion), `GENERATOR_VERSION（${genVer}）与 shared package 版本（${sharedVersion}）不一致；发版前需同步`)
const serverJson = JSON.parse(read('packages/mcp-server/server.json'))
check(serverJson.version === expectedVersions['@es-plus/mcp-server'], `server.json version（${serverJson.version}）与 @es-plus/mcp-server 版本（${expectedVersions['@es-plus/mcp-server']}）不一致`)
check((serverJson.packages || []).every((p) => p.version === expectedVersions['@es-plus/mcp-server']), 'server.json packages[].version 未与 mcp-server 版本同步')
if (isReleased) {
  check(expectedVersions['@es-plus/mcp-server'] === FULL_TOOL_VERSION, `发布后核对：mcp-server 应为 ${FULL_TOOL_VERSION}（实际 ${expectedVersions['@es-plus/mcp-server']}）`)
}
// 版本脚注 / 站点 claims 由 check:site-claims/check:doc-numbers 覆盖；此处仅记录当前版本
report.finish(
  `✅ check:release-state：${passed} 项通过（status=${status} · 未消费 changeset ${changesetCount} · published 读数 · README/入门页/三站横幅 · GENERATOR_VERSION ${genVer} · server.json ${serverJson.version}）`,
)
