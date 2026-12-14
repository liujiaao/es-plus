#!/usr/bin/env node
/**
 * 生成三站「组件总览」目录数据（阶段 4 / WP-S1 · S9）。
 *
 * ## 解决什么
 *
 * 三站此前都**没有**组件总览页：主站只有 `/components/:name` 单篇文档，
 * 子站是侧栏一列条目。新读者必须先知道「有哪些组件」才能去查某一篇 ——
 * 这一步原先只能靠侧栏自己数。
 *
 * 现在：`docs/product/components.json` 是组件清单单源（名字 / 一句话价值 / 解决什么问题 /
 * 各站文档路径），本脚本为每站生成 `src/data/generated/components.js`。
 *
 * ## `renderers` 为什么是算出来的
 *
 * 每张卡片要显示「三端是否都支持」。这个事实**不写进 JSON**，而是按三端包的
 * `src/components/<id>/` 目录机械检测 —— 手写声明会过期，页面就会对用户撒谎。
 *
 * 用法：node scripts/gen-component-catalog.mjs [--check]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname } from 'node:path'
import { CATALOG_SITES, targetOfCatalog, moduleForSite } from './lib/component-catalog.mjs'

const isCheck = process.argv.includes('--check')
let changed = 0

for (const site of CATALOG_SITES) {
  const expected = moduleForSite(site)
  const target = targetOfCatalog(site)
  const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null
  if (current === expected) continue
  changed += 1
  if (isCheck) {
    console.error(`✗ 组件目录过期：${site}/src/data/generated/components.js`)
    continue
  }
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, expected)
  console.log(`✎ 已写入 ${site}/src/data/generated/components.js`)
}

if (isCheck) {
  if (changed) {
    console.error('\n组件目录与单源不一致。运行：npm run components:gen')
    process.exit(1)
  }
  console.log(`✅ 三站组件目录与单源一致（${CATALOG_SITES.length} 站）`)
} else {
  console.log(changed ? `✅ 已更新 ${changed} 个组件目录模块` : '✅ 组件目录已是最新，无需写入')
}
