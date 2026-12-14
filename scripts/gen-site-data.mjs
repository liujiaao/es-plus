#!/usr/bin/env node
/**
 * 生成三站共用的**页面数据模块**（阶段 4 / WP-S3 / S21）。
 *
 * ## 解决什么
 *
 * 「快速上手」这类页面的**内容**（三个案例的标题、痛点、收益、示例代码、跳转目标）
 * 在三站里各写一遍，实测三端共享行占并集 26%（67/258 行）。目前还没漂移，
 * 但这类数据一旦有一站改了数字（"70 行"改 "60 行"），另外两站不会报错，
 * 只会让宣传口径不一致 —— 而这是审计里明确要求 `check-site-claims` 守住的东西。
 *
 * 现在：`docs/product/quickstart-cases.json` 是唯一真源，本脚本为每站生成
 * `src/data/generated/quickstart-cases.js`，两个差异点在这里解析掉：
 *
 *   · `routes`：同一案例在三站的文档路径不同（`/components/es-form` vs `/es-form` vs
 *     `/component/esform`），按站取；
 *   · `%PKG%`：示例代码里的包名（`@es-plus/vue3` / `@es-plus/adapter-antdv` / `@es-plus/vue2`），
 *     按站替换。**这是唯一允许的差异** —— 其它文字必须三站逐字相同。
 *
 * ## 生成物是派生物
 *
 * `check-site-data.mjs` 会重新生成并与磁盘比对；不一致就红。
 *
 * 用法：node scripts/gen-site-data.mjs [--check]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SITE_DATA_FILES, SITE_OF, PKG_OF, moduleFor, targetOfSiteData } from './lib/site-data.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const isCheck = process.argv.includes('--check')

let changed = 0
for (const key of SITE_DATA_FILES) {
  for (const site of SITE_OF[key]) {
    const expectedModule = moduleFor(site, key)
    const target = targetOfSiteData(site, key)
    const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null
    if (current === expectedModule) continue
    changed += 1
    if (isCheck) {
      console.error(`✗ 页面数据过期：${site}/src/data/generated/${key}.js`)
      continue
    }
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, expectedModule)
    console.log(`✎ 已写入 ${site}/src/data/generated/${key}.js（${Buffer.byteLength(expectedModule)} 字节，包名 ${PKG_OF[site]}）`)
  }
}

if (isCheck) {
  if (changed) {
    console.error('\n三站页面数据与 `docs/product/*.json` 不一致。运行：npm run site-data:gen')
    process.exit(1)
  }
  console.log(`✅ 三站页面数据与单源 JSON 一致（${SITE_DATA_FILES.length} 份数据 × ${Object.keys(SITE_OF).length} 站）`)
} else {
  console.log(changed ? `✅ 已更新 ${changed} 个数据模块` : '✅ 数据模块已是最新，无需写入')
}
void ROOT
