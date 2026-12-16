#!/usr/bin/env node
/**
 * P2-3b：把组合画廊视图（`AiComposition.vue`）从共享单源生成到主站与 es-pc。
 *
 *   node scripts/gen-composition-view.mjs            # 写生成物
 *   node scripts/gen-composition-view.mjs --check    # 只校验新鲜度（guard 同口径）
 *
 * 单源：`docs/product/composition-example/AiComposition.src.vue`；生成器只做两件事：
 *   · 主站注入 `usePageMeta('ai-gallery-composition')` 块；es-pc 不注入（页元数据由子站自己处理）；
 *   · 生成物带 `<!-- 生成自 … -->` 头。
 * es-eui 是 Vue 2 语法，单独维护（继续消费同一份 composition-gallery 数据单源）。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expectedViews, ROOT } from './lib/composition-view.mjs'

const CHECK = process.argv.includes('--check')
let changed = 0
let mismatch = 0
for (const { rel, text } of expectedViews()) {
  const abs = join(ROOT, rel)
  const actual = existsSync(abs) ? readFileSync(abs, 'utf8').replace(/\r\n/g, '\n') : null
  if (CHECK) {
    if (actual !== text) {
      mismatch++
      console.error(`✗ ${rel} 与共享单源不一致（运行 npm run example:view:gen）`)
    }
    continue
  }
  if (actual !== text) {
    writeFileSync(abs, text)
    changed++
    console.log(`✎ 已写入 ${rel}`)
  }
}
if (CHECK) {
  if (mismatch) {
    console.error(`✗ 组合画廊视图生成物过期：${mismatch} 个文件（运行 npm run example:view:gen）`)
    process.exit(1)
  }
  console.log('✅ 组合画廊视图与共享单源一致（主站 / es-pc）')
} else {
  console.log(`✅ 已更新 ${changed} 个组合画廊视图（主站 / es-pc；单源 docs/product/composition-example/AiComposition.src.vue）`)
}
