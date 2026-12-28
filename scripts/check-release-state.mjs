#!/usr/bin/env node
/**
 * P0 守卫：发布态与文档态一致（发布前 / 发版中 / 已发布 三态）+ 发布事实单源（P0-4）。
 *
 * 背景（审计报告 §4.3 / §0.2-10）：仓库曾有 112+ 未消费 changeset；npm latest 仍是
 * shared/mcp 2.0.0、vue3 1.9.0、core 1.5.1；published shared 2.0.0 仍是 composition@3 /
 * artifact@2、无 useComposition/patch@1/@4；published mcp 仍是 19 工具。站点/README
 * 却按 23 工具与 31 项能力宣传，用户 `npx` 拿不到。
 *
 * 约定（2026-12-18 发版）：
 *   - `status: 'unreleased'`：仍有未消费 changeset；README/入门页带「master 未发布」提示；
 *   - `status: 'publishing'`：`changeset version` 已消费、版本已 bump；README 仍可保留
 *     「master 未发布」（尚未真正发到 npm），但 `releaseVersions` 必须与各 package.json 一致；
 *   - `status: 'released'`：已发布；`published` 与各 package.json 一致、publishedTools 与
 *     master 工具面一致，README/入门页/三站横幅切到「已发布」，不再出现「master 未发布 / 尚未随 npm 发布」。
 *
 * P0-4 去硬编码（2026-12-19）：
 *   - `OLD_PUBLISHED` / `OLD_TOOLS` 从 `docs/product/release-history.json` 的最新发布派生，
 *     不再写死 2.0.0/1.9.0/1.5.1 与旧发布工具面（2.0.0 tag 实测 19/13）；
 *   - `CURRENT_TOOLS` 从 `packages/mcp-server/tools-list.snapshot.json` 派生；
 *     `FULL_TOOL_VERSION` 从 `@es-plus/mcp-server` 的 package.json 派生；
 *   - README / README.en 的发布态日期由 `release-state.checkedAt` 派生（unreleased 分支
 *     不再写死 2026-12-17）；工具面断言改为精确句式（`23 工具（17 前门）` 等）；
 *   - `docs/product/facts.json` 必须与源事实逐字节一致（用 `scripts/lib/release-facts.mjs`
 *     重算比对；源变了没重生成 → 红）。
 *
 * 判定：
 *   1. docs/product/release-state.json 记录 channel/status/published/pendingChangesets/unreleased/notice；
 *   2. changeset 数量与 pendingChangesets 对账（unreleased > 0；publishing/released = 0）；
 *   3. README / 入门页 / 三站横幅与状态一致；published 读数和状态一致；
 *   4. GENERATOR_VERSION 与 shared 版本一致；server.json 与 mcp-server 版本一致；
 *   5. release-history 与 release-state / package.json / tools 快照互相一致；facts.json 新鲜；
 *   6. 不联网检查 npm（离线环境）；published 读数由发布后人工核对（npm view），check 只保证
 *      「文件之间不打架」。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'
import {
  FACTS_FILE,
  PACKAGE_NAMES,
  RELEASE_HISTORY_FILE,
  RELEASE_PACKAGES,
  buildReleaseFacts,
  serializeReleaseFacts,
} from './lib/release-facts.mjs'

const report = createReporter({ label: 'release-state 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')
const has = (rel, needle) => existsSync(join(ROOT, rel)) && read(rel).includes(needle)
const pkgVersion = (dir) => JSON.parse(read(`packages/${dir}/package.json`)).version

const stateRel = 'docs/product/release-state.json'
if (!existsSync(join(ROOT, stateRel))) {
  report.fail(`${stateRel} 不存在（发布态单源）`)
  report.finish()
}
let state
try {
  state = JSON.parse(read(stateRel))
} catch (err) {
  report.fail(`${stateRel} 不是合法 JSON：${err.message}`)
  report.finish()
}

const status = state.status || 'unreleased'
check(['unreleased', 'publishing', 'released'].includes(status), `release-state.status 应为 unreleased/publishing/released（实际 ${status}）`)
check(state.channel === 'master', `release-state.channel 应为 master（实际 ${state.channel}）`)
check(/^\d{4}-\d{2}-\d{2}$/.test(state.checkedAt || ''), 'release-state.checkedAt 应为 YYYY-MM-DD')

const published = state.published || {}
const releaseVersions = state.releaseVersions || {}
const expectedVersions = Object.fromEntries(PACKAGE_NAMES.map((pkg) => [pkg, pkgVersion(RELEASE_PACKAGES[pkg])]))
const actualPublished = Object.fromEntries(PACKAGE_NAMES.map((pkg) => [pkg, published[pkg]]))
const allPublishedNew = PACKAGE_NAMES.every((pkg) => published[pkg] === expectedVersions[pkg])
const anyPublishedNew = PACKAGE_NAMES.some((pkg) => published[pkg] === expectedVersions[pkg])
const isReleased = status === 'released'
const isPublishing = status === 'publishing'

// ── 发布历史（P0-4：OLD_PUBLISHED / OLD_TOOLS 的唯一来源）────────────
check(existsSync(join(ROOT, RELEASE_HISTORY_FILE)), `${RELEASE_HISTORY_FILE} 不存在（发布历史单源）`)
let history = null
if (existsSync(join(ROOT, RELEASE_HISTORY_FILE))) {
  try {
    history = JSON.parse(read(RELEASE_HISTORY_FILE))
  } catch (err) {
    report.fail(`${RELEASE_HISTORY_FILE} 不是合法 JSON：${err.message}`)
  }
}
const releases = Array.isArray(history?.releases) ? history.releases : []
const latestRelease = releases[0] ?? null
const oldPublished = latestRelease?.versions ?? {}
const oldTools = latestRelease?.tools ?? {}
check(releases.length >= 2, `release-history 应记录当前版与上一版（releases=${releases.length}；至少 2）`)
for (let i = 0; i < releases.length; i++) {
  const rel = releases[i]
  check(/^\d{4}-\d{2}-\d{2}$/.test(rel?.date || ''), `release-history releases[${i}].date 应为 YYYY-MM-DD（实际 ${rel?.date}）`)
  check(
    typeof rel?.version === 'string' && /^\d+\.\d+\.\d+/.test(rel.version),
    `release-history releases[${i}].version 应为发布标签（如 2.1.1；包级批次可不同于 mcp-server 版本，实际 ${rel?.version}）`
  )
  for (const pkg of PACKAGE_NAMES) {
    check(typeof rel?.versions?.[pkg] === 'string', `release-history releases[${i}] 缺 ${pkg} 版本`)
  }
  if (i < releases.length - 1) {
    const prev = rel?.previous
    const next = releases[i + 1]
    check(!!prev && typeof prev === 'object', `release-history releases[${i}] 缺 previous（上一版读数）`)
    if (prev) {
      check(prev.version === next?.version, `release-history releases[${i}].previous.version（${prev.version}）应等于 releases[${i + 1}].version（${next?.version}）`)
      for (const pkg of PACKAGE_NAMES) {
        check(
          prev.versions?.[pkg] === next?.versions?.[pkg],
          `release-history releases[${i}].previous.versions[${pkg}]（${prev.versions?.[pkg]}）应等于 releases[${i + 1}].versions[${pkg}]（${next?.versions?.[pkg]}）`
        )
      }
      if (prev.tools && next?.tools) {
        check(
          prev.tools.full === next.tools.full && prev.tools.frontDoor === next.tools.frontDoor,
          `release-history releases[${i}].previous.tools（${JSON.stringify(prev.tools)}）应等于 releases[${i + 1}].tools（${JSON.stringify(next.tools)}）`
        )
      }
    }
  }
}
check(
  latestRelease?.previous?.tools &&
    Number.isInteger(latestRelease.previous.tools.full) &&
    Number.isInteger(latestRelease.previous.tools.frontDoor),
  'release-history 最新条目的 previous.tools 应为 { full, frontDoor }（facts.previousTools 依赖它）'
)

// ── 当前工具面 / 版本（P0-4：从快照与 package.json 派生）──────────────
const snapshotRel = 'packages/mcp-server/tools-list.snapshot.json'
check(existsSync(join(ROOT, snapshotRel)), `${snapshotRel} 不存在（运行 npm run tools:list:snapshot）`)
let snapshot = null
if (existsSync(join(ROOT, snapshotRel))) {
  try {
    snapshot = JSON.parse(read(snapshotRel))
  } catch (err) {
    report.fail(`${snapshotRel} 不是合法 JSON：${err.message}`)
  }
}
const snapshotFull = snapshot?.profiles?.full
const snapshotFrontDoor = snapshot?.profiles?.['front-door']
const currentTools = {
  full: Array.isArray(snapshotFull) ? snapshotFull.length : 0,
  frontDoor: Array.isArray(snapshotFrontDoor) ? snapshotFrontDoor.length : 0,
}
check(currentTools.full > 0 && currentTools.frontDoor > 0, 'tools-list.snapshot.json 的 profiles.full / profiles.front-door 为空 —— 工具面无法派生')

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
  check(state.publishedTools?.full === currentTools.full, `released 态 publishedTools.full 应为 ${currentTools.full}（实际 ${state.publishedTools?.full}）`)
  check(state.publishedTools?.frontDoor === currentTools.frontDoor, `released 态 publishedTools.frontDoor 应为 ${currentTools.frontDoor}（实际 ${state.publishedTools?.frontDoor}）`)
  check(Array.isArray(state.unreleased), 'release-state.unreleased 应为数组（released 态可为空）')
  check((state.notice || '').includes('已发布'), 'released 态 notice 应说明已发布')
  check(!(state.notice || '').includes('尚未随 npm 发布'), 'released 态 notice 不应再写「尚未随 npm 发布」')
  check((state.notice || '').includes('master'), 'release-state.notice 应说明 master 分支')
  check((state.notice || '').includes(expectedVersions['@es-plus/mcp-server']), 'released 态 notice 应包含 mcp-server 新版本')

  // release-history 的最新条目必须就是这次已发布版本（版本 / 工具面 / 日期）
  check(
    PACKAGE_NAMES.every((pkg) => latestRelease?.versions?.[pkg] === expectedVersions[pkg]),
    `released 态 release-history 最新发布版本应与 package.json 当前版本一致（history=${JSON.stringify(oldPublished)}；期望 ${JSON.stringify(expectedVersions)}）`
  )
  check(
    latestRelease?.tools?.full === currentTools.full && latestRelease?.tools?.frontDoor === currentTools.frontDoor,
    `released 态 release-history 最新工具面应与 tools-list.snapshot.json 一致（history=${JSON.stringify(latestRelease?.tools)}；snapshot=${JSON.stringify(currentTools)}）`
  )
  check(
    latestRelease?.date === (state.releasedAt || state.checkedAt),
    `released 态 release-history 最新发布日期（${latestRelease?.date}）应等于 release-state.releasedAt/checkedAt（${state.releasedAt || state.checkedAt}）`
  )
} else {
  // unreleased / publishing：published 仍是上一版已发布读数（从 release-history 最新条目派生）
  for (const pkg of PACKAGE_NAMES) {
    check(published[pkg] === oldPublished[pkg], `release-state.published[${pkg}] 应为上一版已发布读数 ${oldPublished[pkg]}（实际 ${published[pkg]}）`)
  }
  check(state.publishedTools?.full === oldTools.full, `release-state.publishedTools.full 应为上一版已发布读数 ${oldTools.full}（实际 ${state.publishedTools?.full}）`)
  check(state.publishedTools?.frontDoor === oldTools.frontDoor, `release-state.publishedTools.frontDoor 应为上一版已发布读数 ${oldTools.frontDoor}（实际 ${state.publishedTools?.frontDoor}）`)
  check(Array.isArray(state.unreleased) && state.unreleased.length > 0, `${status} 态 unreleased 应为非空数组（列出未发布能力）`)
  check(typeof state.notice === 'string' && state.notice.includes('master'), 'release-state.notice 应说明 master 分支与 published 版本')
  check((state.notice || '').includes('尚未随 npm 发布'), `${status} 态 notice 应明确「尚未随 npm 发布」`)
  // 2026-12-21：不再硬编码 2.1.0 时代的「自由组合 / patch@1」；unreleased 语义是「本次尚未发布能力」，
  // 由发布者按当前批次填写（非空即可），旧守卫会把后续包级批次逼成假话。
  if (isPublishing) {
    check(
      PACKAGE_NAMES.every((pkg) => latestRelease?.versions?.[pkg] === published[pkg]),
      `publishing 态 release-history 最新条目应仍为已发布读数（published=${JSON.stringify(published)}；history=${JSON.stringify(latestRelease?.versions)}）`
    )
  }
}
if (isPublishing || isReleased) {
  check(Object.keys(releaseVersions).length > 0, `${status} 态 releaseVersions 应列出本次发布版本`)
  for (const pkg of PACKAGE_NAMES) {
    check(releaseVersions[pkg] === expectedVersions[pkg], `release-state.releaseVersions[${pkg}] 应为 ${expectedVersions[pkg]}（实际 ${releaseVersions[pkg]}）`)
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
  check(has('README.md', `发布态（${RELEASE_DATE}）`) && has('README.md', '尚未随 npm 发布') && has('README.md', 'master'), 'README.md 缺少「master 未发布 + published 版本」提示（日期应为 release-state.checkedAt）')
  check(has('README.en.md', `Release state (${RELEASE_DATE})`) && has('README.en.md', 'not yet published to npm'), 'README.en.md 缺少「master 未发布 + published 版本」提示（日期应为 release-state.checkedAt）')
  check(has('es-plus-docs/src/docs/getting-started.md', '发布态') && has('es-plus-docs/src/docs/getting-started.md', 'master'), 'getting-started.md 缺少发布态提示（master 未发布）')
  check(has('es-plus-docs/src/docs/installation.md', '发布态') && has('es-plus-docs/src/docs/installation.md', 'master'), 'installation.md 缺少发布态提示（master 未发布）')
  check(has('es-plus-docs/public/md/guide/getting-started.md', '发布态'), 'getting-started llms 镜像缺发布态提示（运行 npm run llms:gen）')
}
// 工具面：精确句式（不再用「README 里出现过 23」这种宽松匹配——正文任何一处 23 都能骗过它）。
const readmeText = read('README.md')
const readmeEnText = read('README.en.md')
check(
  readmeText.includes(`${currentTools.full} 工具（${currentTools.frontDoor} 前门）`),
  `README.md 发布态应写「${currentTools.full} 工具（${currentTools.frontDoor} 前门）」（当前工具面，精确句式）`
)
check(
  readmeText.includes(`${currentTools.full} tools / ${currentTools.frontDoor} front-door`),
  `README.md 应写「${currentTools.full} tools / ${currentTools.frontDoor} front-door」（当前工具面）`
)
check(
  readmeEnText.includes(`${currentTools.full} tools / ${currentTools.frontDoor} front-door`),
  `README.en.md 应写「${currentTools.full} tools / ${currentTools.frontDoor} front-door」（当前工具面）`
)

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
    check(!has(bannerRel, 'master 未发布') && !has(bannerRel, '尚未随 npm 发布'), `${bannerRel} 不应再出现「master 未发布 / 尚未随 npm 发布」`)
  } else {
    check(has(bannerRel, 'master 未发布') && has(bannerRel, 'versionLine'), `${bannerRel} 未从 release-state 生成 master 未发布提示`)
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

// ── 发布事实生成物（P0-4）：facts.json 必须与源事实逐字节一致 ─────────
check(existsSync(join(ROOT, FACTS_FILE)), `${FACTS_FILE} 不存在（运行 npm run gen:release-facts）`)
let facts = null
if (existsSync(join(ROOT, FACTS_FILE))) {
  try {
    facts = JSON.parse(read(FACTS_FILE))
  } catch (err) {
    report.fail(`${FACTS_FILE} 不是合法 JSON：${err.message}`)
  }
}
if (facts) {
  check(facts.release?.version === latestRelease?.version, `facts.release.version（${facts.release?.version}）应等于 release-history 最新版本（${latestRelease?.version}）`)
  check(
    facts.tools?.full === currentTools.full && facts.tools?.frontDoor === currentTools.frontDoor,
    `facts.tools（${JSON.stringify(facts.tools)}）应等于 tools-list.snapshot.json 实测（${JSON.stringify(currentTools)}）`
  )
  check(
    PACKAGE_NAMES.every((pkg) => facts.current?.[pkg] === expectedVersions[pkg]),
    'facts.current 应等于 8 包 package.json 当前版本'
  )
  check(
    facts.previousTools?.full === latestRelease?.previous?.tools?.full &&
      facts.previousTools?.frontDoor === latestRelease?.previous?.tools?.frontDoor,
    `facts.previousTools（${JSON.stringify(facts.previousTools)}）应等于 release-history 最新条目的 previous.tools（${JSON.stringify(latestRelease?.previous?.tools)}）`
  )
  check(
    typeof facts.eval?.rate === 'number' &&
      typeof facts.eval?.measuredAt === 'string' &&
      'artifactSource' in (facts.eval || {}) &&
      'runId' in (facts.eval || {}),
    'facts.eval 应记录 eval 读数与来源（rate / measuredAt / artifactSource / runId）'
  )
  try {
    const expectedFacts = serializeReleaseFacts(await buildReleaseFacts())
    check(read(FACTS_FILE) === expectedFacts, `${FACTS_FILE} 与源事实不一致（运行 npm run gen:release-facts）`)
  } catch (err) {
    report.fail(`无法重算 ${FACTS_FILE}：${err.message}`)
  }
  if (facts.eval && (facts.eval.artifactSource !== 'ci' || facts.eval.runId == null)) {
    report.warn(
      `eval 产物仍为 ${facts.eval.artifactSource ?? '(未知)'}/runId=${facts.eval.runId ?? 'null'}（非 nightly CI 产物；${facts.eval.measurement ?? 'measurement?'} @ ${facts.eval.measuredAt}）。` +
        `下一步：恢复 eval-llm.yml 或手动 npm run eval:llm 刷新；发版前 npm run release:preflight 会以 --release 强校验新鲜度。`
    )
  }
}

// 版本脚注 / 站点 claims 由 check:site-claims/check:doc-numbers 覆盖；此处仅记录当前版本
report.finish(
  `✅ check:release-state：${passed} 项通过（status=${status} · 未消费 changeset ${changesetCount} · ` +
    `历史最新 ${latestRelease?.version ?? '(缺失)'}@${latestRelease?.date ?? '?'} · 当前工具面 ${currentTools.full}/${currentTools.frontDoor} · ` +
    `发布工具面 ${oldTools.full}/${oldTools.frontDoor} · 上一版工具面 ${latestRelease?.previous?.tools?.full}/${latestRelease?.previous?.tools?.frontDoor} · published 读数 · README/入门页/三站横幅 · ` +
    `GENERATOR_VERSION ${genVer} · server.json ${serverJson.version} · facts.json 新鲜）`
)
