#!/usr/bin/env node
/**
 * AI 工具链文案单源同步：docs/ai/ai-tools.json 为权威源，分发到三个文档站点。
 *
 * 三站 AI 页（es-pc AiTools.vue / es-eui ai-tools.vue）从各自 src/ai/ai-tools.json 读取，
 * 保证 MCP / CLI / 在线体验文案跨站零漂移（docs/internal/改造三端站点.md §5.5）。
 *
 * 用法：
 *   node scripts/sync-ai.mjs           # 同步：拷贝单源到各站点
 *   node scripts/sync-ai.mjs --check   # 校验：各站点与单源逐字节一致（CI）
 *
 * 退出码：0 = 成功/一致；1 = 校验发现漂移。
 */
import { writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { readText, sameText } from './lib/text-sync.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const SOURCE = join(ROOT, 'docs', 'ai', 'ai-tools.json')

// G6：只分发给**真正消费**它的站点。
//
// 主站没有独立的 AI 工具链页面（它把 AI 工具写进 markdown 文档），
// 此前仍被分发一份 `src/ai/ai-tools.json` —— 门禁全绿、副本却是死的。
// 死副本的代价不止是仓库体积：它让「单源」看起来有三处消费方，掩盖了真实接线。
const TARGETS = [
  join(ROOT, 'es-pc', 'src', 'ai', 'ai-tools.json'),
  join(ROOT, 'es-eui', 'src', 'ai', 'ai-tools.json'),
]

const CHECK = process.argv.includes('--check')

function rel(p) {
  return p.replace(ROOT + '\\', '').replace(ROOT + '/', '').replace(/\\/g, '/')
}

function main() {
  const srcContent = readText(SOURCE)
  let drift = false
  let synced = 0

  for (const target of TARGETS) {
    if (CHECK) {
      // 三个站点均已纳入版本库与构建：目标缺失属异常，显式报错而非静默跳过
      // （此前误以为 es-eui/ 被 .gitignore，导致该站目标被删时漏检）。
      if (!existsSync(target)) {
        console.error(`❌ 目标不存在：${rel(target)}`)
        drift = true
        continue
      }
      const dstContent = existsSync(target) ? readText(target) : null
      if (!sameText(dstContent, srcContent)) {
        console.error(`❌ AI 文案漂移：${rel(target)} 与单源不一致`)
        drift = true
      }
    } else {
      const dir = dirname(target)
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
      writeFileSync(target, srcContent)
      synced++
    }
  }

  if (CHECK) {
    if (drift) {
      console.error('\nAI 文案与单源不同步。运行 `npm run ai:sync` 重新生成，不要手改各站点副本。')
      process.exit(1)
    }
    console.log(`✅ 全部 ${TARGETS.length} 个站点 AI 文案与单源逐字节一致`)
  } else {
    console.log(`✅ 已从单源同步 ai-tools.json 到 ${synced} 个站点`)
  }
}

main()
