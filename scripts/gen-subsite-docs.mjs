#!/usr/bin/env node
/**
 * 生成子站可用的文档片段（阶段 4 / WP-S3 数据单源）。
 *
 * ## 解决什么
 *
 * 主站的指南页是 markdown 驱动，两个子站（es-pc / es-eui）是**手写 Vue 页面**。
 * 此前要「三站都有某页」，只能三处各写一遍 —— 于是内容必然分叉（审计 S21）。
 *
 * 现在：主站的 `.md` 是唯一真源，本脚本把它渲染成自包含 HTML 片段，
 * 写到两个子站，子站用薄模板 `v-html` 渲染。内容改一处，三站同步。
 *
 * ## 目前同步的页面
 *
 * | 源 markdown | 子站生成物 |
 * | --- | --- |
 * | `es-plus-docs/src/docs/go-live-checklist.md` | `{es-pc,es-eui}/src/docs/generated/go-live-checklist.js` |
 * | `es-plus-docs/src/docs/faq.md` | `{es-pc,es-eui}/src/docs/generated/faq.js` |
 * | `es-plus-docs/src/docs/comparison.md` | `{es-pc,es-eui}/src/docs/generated/comparison.js` |
 * | `es-plus-docs/src/docs/benchmark.md` | `{es-pc,es-eui}/src/docs/generated/benchmark.js` |
 * | `es-plus-docs/src/docs/roadmap.md` | `{es-pc,es-eui}/src/docs/generated/roadmap.js` |
 * | `es-plus-docs/src/docs/vue2-eol.md` | `{es-pc,es-eui}/src/docs/generated/vue2-eol.js` |
 *
 * ## 为什么产出 `.js` 而不是 `.html`
 *
 * 两个子站的打包器不同：es-pc 是 Vite（支持 `?raw`），es-eui 是 webpack（**不支持**）。
 * 产出 `.html` + `?raw` 只能在 Vite 侧工作，es-eui 构建当场失败。
 * 改成「一个导出字符串的 JS 模块」后，两种打包器都只是普通 import ——
 * 差异消失，模板也不用为打包器写特例。
 *
 * ## 片段按站渲染
 *
 * 正文里的跨页链接要按该站的路由结构改写（两子站路径不同：es-pc 是扁平路径，
 * es-eui 在 `/guide/*` 下），未同步的页面统一指向主站 —— 详见 `lib/md-fragment.mjs`。
 * 所以两站的 `.js` 内容可以不同，这是有意为之。
 *
 * 新增一页只需要在 `PAGES` / `ROUTE_MARKERS` / `SITE_ROUTES` 里各加一行 ——
 * 以及给两个子站加薄模板与路由。
 *
 * ## 生成物是**派生物**，不要手改
 *
 * `check-subsite-docs.mjs` 会重新渲染并与磁盘逐字节比对；不一致就红（提示跑本脚本）。
 *
 * 用法：node scripts/gen-subsite-docs.mjs [--check]
 *   --check  只比对，不写盘（CI 用；等价于 check-subsite-docs）
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname } from 'node:path'
import { PAGES, SUBSITES, moduleOf, targetOf } from './lib/subsite-docs.mjs'

const isCheck = process.argv.includes('--check')
let changed = 0

for (const slug of PAGES) {
  for (const site of SUBSITES) {
    const fragment = moduleOf(slug, site)
    const target = targetOf(site, slug)
    const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null

    if (current === fragment) continue
    changed += 1

    if (isCheck) {
      console.error(`✗ 片段过期：${site}/src/docs/generated/${slug}.js`)
      continue
    }
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, fragment)
    console.log(`✎ 已写入 ${site}/src/docs/generated/${slug}.js（${Buffer.byteLength(fragment)} 字节）`)
  }
}

if (isCheck) {
  if (changed) {
    console.error('\n子站文档片段与主站 markdown 不一致。运行：npm run subsite-docs:gen')
    process.exit(1)
  }
  console.log(`✅ 子站文档片段与主站 markdown 一致（${PAGES.length} 页 × ${SUBSITES.length} 站）`)
} else {
  console.log(changed ? `✅ 已更新 ${changed} 个片段` : '✅ 片段已是最新，无需写入')
}
