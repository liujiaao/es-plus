#!/usr/bin/env node
/**
 * P2-3b 守卫：组合示例**镜像率**（主站↔es-pc 组合画廊视图抽共享单源）。
 *
 * 背景：`AiComposition.vue` 原先是主站 / es-pc 两份逐行相同的 487 行手写副本。现在抽成
 * `docs/product/composition-example/AiComposition.src.vue` 单源，由 `gen-composition-view.mjs`
 * 生成到两站（主站注入 usePageMeta；es-pc 不注入）。本守卫：
 *   1. 两个生成物与单源逐字节一致（新鲜度；改完单源运行 `npm run example:view:gen`）；
 *   2. 生成物带 `<!-- 生成自 … -->` 标记；es-eui（Vue2）保持手写、不误标生成；
 *   3. 手写重复行从基线 **487** 降到 ≤ 50%（≤243）；棘轮只许降（当前应 ≈ 0）。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createReporter } from './lib/report.mjs'
import {
  GENERATED_MARK,
  ROOT,
  SHARED_VIEW_REL,
  VIEW_TARGETS,
  expectedViews,
  mirrorMetrics,
} from './lib/composition-view.mjs'

const report = createReporter({ label: 'example-mirror-rate 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n')

check(existsSync(join(ROOT, SHARED_VIEW_REL)), `共享单源 ${SHARED_VIEW_REL} 不存在`)
const actual = {}
for (const { rel, text } of expectedViews()) {
  check(existsSync(join(ROOT, rel)), `${rel} 不存在（运行 npm run example:view:gen）`)
  if (!existsSync(join(ROOT, rel))) continue
  const got = read(rel)
  actual[rel] = got
  check(got === text, `${rel} 与共享单源不一致（运行 npm run example:view:gen）—— 不要手改生成物`)
  check(got.includes(GENERATED_MARK), `${rel} 缺少「生成自…」标记`)
}
// es-eui：Vue 2 语法，单独维护；但必须仍消费同一份数据单源
const euiRel = 'es-eui/src/views/ai-composition.vue'
check(existsSync(join(ROOT, euiRel)), `${euiRel} 不存在`)
if (existsSync(join(ROOT, euiRel))) {
  const eui = read(euiRel)
  check(!eui.includes(GENERATED_MARK), 'es-eui 组合画廊不该被标成生成物（Vue 2 视图单独维护）')
  check(eui.includes('@/cases/generated/composition-gallery.js'), 'es-eui 组合画廊应继续消费 composition-gallery 数据单源')
}

const m = mirrorMetrics(actual)
check(m.baseline === 487, '镜像率基线应为抽单源前实测 487 行')
check(m.handWrittenDuplicate <= m.target, `主站↔pc 手写重复行 ${m.handWrittenDuplicate} > 目标 ${m.target}（基线 ${m.baseline} 的 50%）`)
check(m.handWrittenDuplicate < m.baseline, `镜像率棘轮：手写重复行 ${m.handWrittenDuplicate} 不得回到基线 ${m.baseline}`)

report.finish(
  `✅ check:example-mirror-rate：${passed} 项通过（共享单源新鲜度 × 2 站 · es-eui 手写/同数据 · 手写重复 ${m.baseline} → ${m.handWrittenDuplicate} 行，降 ${m.reductionPct}%）`,
)
