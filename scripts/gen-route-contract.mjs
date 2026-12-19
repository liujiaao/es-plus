#!/usr/bin/env node
/**
 * 路由契约生成器 CLI（`npm run route-contract:gen` / `--check`）。
 *
 * 共享逻辑在 `scripts/lib/route-contract.mjs`；本文件只做参数分派，保证无论从
 * npm script 还是直接 `node scripts/gen-route-contract.mjs` 调用都走同一实现。
 */
import { checkContract, readContract, writeContract } from './lib/route-contract.mjs'

if (process.argv.includes('--check')) {
  const problems = checkContract()
  if (problems.length) {
    for (const p of problems) console.error(`✗ ${p}`)
    process.exit(1)
  }
  console.log(`✅ route-contract 一致：${readContract().articlePaths.length} 条文章路径（路径 canonical）；其余为 hash canonical`)
} else {
  const files = writeContract()
  console.log(`✅ 已生成 route-contract（${readContract().articlePaths.length} 条文章路径）：${files.join(' / ')}`)
}
