// 站点检查聚合入口（Wave 3 · S4）：`npm run check:site`。
//
// 与 `check:consistency` 的区别：consistency 覆盖全仓（含契约/生成器/eval），且在 CI 里
// 逐项跑；这里只跑**站点相关**的两组检查，给「改了一个页面」的人和部署流程一个短路径。
// 清单在 `scripts/lib/site-checks.mjs`（guard-groups 也用同一份，避免两处漂移）。
//
// 语义刻意与 consistency 一致：每一项都跑完再汇总，一处红不遮其余；退出码非 0 即失败。
import { spawnSync } from 'node:child_process'
import { DOCS_TOKEN_CHECKS, SITE_CHECKS } from './lib/site-checks.mjs'

const GROUPS = [
  { title: '站点结构 / 文档声明 / 分发', steps: SITE_CHECKS },
  { title: '文档镜像 / 品牌 token', steps: DOCS_TOKEN_CHECKS },
]

const failed = []
const startedAt = Date.now()
for (const group of GROUPS) {
  console.log(`\n━━ ${group.title}（${group.steps.length} 步）━━`)
  for (const step of group.steps) {
    const t0 = Date.now()
    const res = spawnSync('npm', ['run', step], { stdio: 'inherit', shell: process.platform === 'win32' })
    const ms = Date.now() - t0
    if (res.status === 0) {
      console.log(`✓ ${step}（${ms}ms）`)
    } else {
      console.log(`✗ ${step}（${ms}ms，exit ${res.status ?? '?'}）`)
      failed.push(step)
    }
  }
}

const total = GROUPS.reduce((n, g) => n + g.steps.length, 0)
const secs = ((Date.now() - startedAt) / 1000).toFixed(1)
if (failed.length) {
  console.error(`\n[check:site] ${total - failed.length}/${total} 步通过（${secs}s），失败：`)
  for (const step of failed) console.error(`  - ${step}`)
  process.exit(1)
}
console.log(`\n[check:site] 全部 ${total} 步通过（${secs}s）✔`)
