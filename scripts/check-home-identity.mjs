#!/usr/bin/env node
/**
 * 守卫：三站首页的「首屏身份」与「适用 / 不适用」卡片（WP-S4 · S23/S24）。
 *
 * ## 守的两个真实缺陷
 *
 * 1. **首屏没写自己是哪个渲染端**。三端是三套包名（`@es-plus/vue3` / `@es-plus/vue2` /
 *    `@es-plus/adapter-antdv`），新手装错是**最常见的第一次失败**，而且错装不会报错 ——
 *    只会「样式全乱 / 组件不出来」。所以每站首屏必须写明：本站渲染端 + 包名 + 一行安装命令。
 *
 *    判据里还有一条**反向**要求：安装命令里**不能出现另两端的包名**。
 *    从别的站复制代码时忘了改包名，正是这类错误的真实来源。
 *
 * 2. **首页只有「适合谁」，没有「不适合谁」**。只讲优点会让读者在错误场景里试用两周才发现
 *    不合适。所以要求三站首页都有「适用 / 不适用」两组卡片，且内容来自**同一份单源**
 *    （`docs/product/fit-guide.json`）—— 各写一遍必然出现「这站说适合、那站说不适合」。
 *
 * ## 判据
 *
 * A. 每站首页含本站包名（hero 段内）与一行 `npm i <本站包>`；
 * B. 该安装命令不含另两端的包名（防复制粘贴装错）；
 * C. 首页 import 了 `fit-guide` 生成物（数据单源被真正使用）；
 * D. 首页同时渲染「适合」与「不适合」两组（各自有 v-for 遍历 fit / notFit）。
 *
 * 退出码：0 = 全绿；1 = 有缺口。
 */
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripCommentsFor, selfProofSourceText } from './lib/source-text.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const fail = (msg) => {
  failures.push(msg)
  console.error(`✗ ${msg}`)
}

{
  const bad = selfProofSourceText()
  if (bad) {
    console.error(`❌ 剥注释工具自证失败：${bad}`)
    process.exit(1)
  }
}

/** 每站：首页文件 + 本站包名 + 另两端包名（用于反向断言） */
const HOMES = [
  {
    site: 'es-plus-docs',
    file: 'es-plus-docs/src/views/Home.vue',
    pkg: '@es-plus/vue3',
    others: ['@es-plus/vue2', '@es-plus/adapter-antdv'],
  },
  {
    site: 'es-pc',
    file: 'es-pc/src/views/Home.vue',
    pkg: '@es-plus/adapter-antdv',
    others: ['@es-plus/vue3', '@es-plus/vue2'],
  },
  {
    site: 'es-eui',
    file: 'es-eui/src/views/home/index.vue',
    pkg: '@es-plus/vue2',
    others: ['@es-plus/vue3', '@es-plus/adapter-antdv'],
  },
]

for (const { site, file, pkg, others } of HOMES) {
  const abs = join(ROOT, file)
  if (!existsSync(abs)) {
    fail(`${file} 不存在（站点结构变了？同步本守卫）`)
    continue
  }
  const raw = readFileSync(abs, 'utf8')
  // 只判**代码**：注释里写包名不算「首屏写明了」（G4 纪律）
  const code = stripCommentsFor(raw, file)

  // A. 本站包名
  if (!code.includes(pkg)) {
    fail(`${file}：首页没有出现本站渲染端包名 ${pkg} —— 读者不知道装哪个包（错装不会报错）`)
  }

  // A. 一行安装命令
  const installRe = new RegExp(`npm (?:i|install)[^\\n]*${pkg.replace('/', '\\/')}`)
  if (!installRe.test(code)) {
    fail(`${file}：首页没有一行 \`npm i ${pkg}\` 形式的安装命令 —— 三步安装会把人送到另一个页面`)
  }

  // B. 安装命令里不能出现另两端的包名
  for (const line of code.split('\n')) {
    if (!/npm (i|install)/.test(line)) continue
    for (const other of others) {
      if (line.includes(other)) {
        fail(
          `${file}：安装命令里出现了**另一端的**包名 ${other} —— ` +
            `十有八九是从别的站复制过来忘了改（${line.trim().slice(0, 80)}）`,
        )
      }
    }
  }

  // C. 数据单源被真正使用
  if (!code.includes('data/generated/fit-guide')) {
    fail(`${file}：首页没有 import fit-guide 生成物 —— 适用/不适用卡片没接上单源数据`)
  }

  // D. 两组都渲染
  if (!/v-for="[^"]*\bfit\b/.test(code)) {
    fail(`${file}：首页没有遍历 fitGuide.fit（「适合」组没渲染）`)
  }
  if (!/v-for="[^"]*\bnotFit\b/.test(code)) {
    fail(`${file}：首页没有遍历 fitGuide.notFit（「不适合」组没渲染）—— 只讲优点会误导选型`)
  }
}

// E. 单源本身要有内容（防止清空 JSON 后页面变成两个空列表）
{
  const abs = join(ROOT, 'docs/product/fit-guide.json')
  if (!existsSync(abs)) {
    fail('docs/product/fit-guide.json 不存在')
  } else {
    const data = JSON.parse(readFileSync(abs, 'utf8'))
    for (const key of ['fit', 'notFit']) {
      if (!Array.isArray(data[key]) || data[key].length < 3) {
        fail(`fit-guide.json 的 ${key} 少于 3 条 —— 决策卡片会显得敷衍（当前 ${data[key]?.length ?? 0} 条）`)
      }
    }
  }
}

if (failures.length) {
  console.error(`\n首屏身份 / 适用卡片守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(
  `✅ 首屏身份与适用卡片：三站首页都写明本站渲染端与安装命令（无错装交叉）、` +
    `适用/不适用两组卡片共用同一份单源数据`,
)
