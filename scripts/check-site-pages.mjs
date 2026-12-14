#!/usr/bin/env node
/**
 * 8 个「站点页面族」的三站结构守卫（WP-S3 · S21）。
 *
 * ## 缺陷
 *
 * 三站有 8 个页面族是**同构**的（首页、案例、旗舰案例、AI 生成、原生 vs AI、AI 画廊、
 * 快速开始、404）。它们各自独立实现，而计划对它们的验收是「三站都有、结构一致、
 * 共享数据走单源」。此前**没有任何守卫**保证这件事 —— 现实里的失败形态都很安静：
 *
 *   · 某站的页面文件被改名/删除 → 路由指向不存在的模块，构建时才红（甚至因为懒加载
 *     只在访问时才红）；
 *   · 页面文件在、但**路由没接** → 做了没人找得到（`check-nav-coverage` 从路由出发，
 *     所以它看不见「文件存在但没被路由引用」这类）；
 *   · 三站首页/快速开始的**共享数据**被某一站改回内联副本 → 数字与文案各自漂移
 *     （`check-site-data` 只查它登记的两份数据，管不到别处又被抄一遍）。
 *
 * ## 判据（每条都对应上面一种失败形态）
 *
 * A. **存在**：8 族 × 3 站的文件都在（路径映射写死在 FAMILIES，改名必须同步这里）；
 * B. **路由可达**：该站 router 里必须引用这个页面（懒加载或静态都算）；
 * C. **非空壳**：页面有 `<template>` 且模板非空（防止"占位文件"骗过存在性检查）；
 * D. **共享数据被消费**：Home 三站都要 import `fit-guide` 生成物、
 *    QuickStart 三站都要 import `quickstart-cases` 生成物 ——
 *    这两份数据是单源分发的，任何一站改回内联副本都会在这里红。
 *
 * 退出码：0 = 全部成立；1 = 有缺口。
 */
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stripCommentsFor, selfProofSourceText } from './lib/source-text.mjs'
import { createReporter } from './lib/report.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
// 报告器（G3）：错误前缀与退出码全仓统一，见 scripts/lib/report.mjs
const report = createReporter({ label: '站点页面族结构守卫' })

{
  const bad = selfProofSourceText()
  if (bad) {
    console.error(`❌ 剥注释工具自证失败：${bad}`)
    process.exit(1)
  }
}

const ROUTERS = {
  'es-plus-docs': 'es-plus-docs/src/router/index.ts',
  'es-pc': 'es-pc/src/router/index.js',
  'es-eui': 'es-eui/src/router/index.js',
}

/**
 * 8 个页面族。每族给出**三站各自的文件路径**与**路由里应出现的片段**。
 *
 * 路由片段与文件路径分开写：es-eui 的路径是 kebab-case、主站/es-pc 是 PascalCase，
 * 而路由引用里的写法也不完全等于文件名（`home/index.vue`）。
 */
const FAMILIES = [
  {
    name: 'Home',
    files: {
      'es-plus-docs': 'es-plus-docs/src/views/Home.vue',
      'es-pc': 'es-pc/src/views/Home.vue',
      'es-eui': 'es-eui/src/views/home/index.vue',
    },
    routeTokens: ['Home.vue', 'home/index.vue'],
    mustImport: '@/data/generated/fit-guide',
  },
  {
    name: 'Cases',
    files: {
      'es-plus-docs': 'es-plus-docs/src/views/Cases.vue',
      'es-pc': 'es-pc/src/views/Cases.vue',
      'es-eui': 'es-eui/src/views/cases.vue',
    },
    routeTokens: ['Cases.vue', 'cases.vue'],
  },
  {
    name: 'FlagshipApproval',
    files: {
      'es-plus-docs': 'es-plus-docs/src/views/FlagshipApproval.vue',
      'es-pc': 'es-pc/src/views/FlagshipApproval.vue',
      'es-eui': 'es-eui/src/views/flagship-approval.vue',
    },
    routeTokens: ['FlagshipApproval.vue', 'flagship-approval.vue'],
  },
  {
    name: 'AiGenerated',
    files: {
      'es-plus-docs': 'es-plus-docs/src/views/AiGenerated.vue',
      'es-pc': 'es-pc/src/views/AiGenerated.vue',
      'es-eui': 'es-eui/src/views/ai-generated.vue',
    },
    routeTokens: ['AiGenerated.vue', 'ai-generated.vue'],
  },
  {
    name: 'NativeVsAi',
    files: {
      'es-plus-docs': 'es-plus-docs/src/views/NativeVsAi.vue',
      'es-pc': 'es-pc/src/views/NativeVsAi.vue',
      'es-eui': 'es-eui/src/views/native-vs-ai.vue',
    },
    routeTokens: ['NativeVsAi.vue', 'native-vs-ai.vue'],
  },
  {
    name: 'AiGallery',
    files: {
      'es-plus-docs': 'es-plus-docs/src/views/AiGallery.vue',
      'es-pc': 'es-pc/src/views/AiGallery.vue',
      'es-eui': 'es-eui/src/views/ai-gallery.vue',
    },
    routeTokens: ['AiGallery.vue', 'ai-gallery.vue'],
  },
  {
    name: 'QuickStart',
    files: {
      'es-plus-docs': 'es-plus-docs/src/views/QuickStart.vue',
      'es-pc': 'es-pc/src/views/QuickStart.vue',
      'es-eui': 'es-eui/src/views/quickstart.vue',
    },
    routeTokens: ['QuickStart.vue', 'quickstart.vue'],
    mustImport: '@/data/generated/quickstart-cases',
  },
  {
    name: 'NotFound',
    files: {
      'es-plus-docs': 'es-plus-docs/src/views/NotFound.vue',
      'es-pc': 'es-pc/src/views/NotFound.vue',
      'es-eui': 'es-eui/src/views/NotFound.vue',
    },
    routeTokens: ['NotFound.vue'],
  },
]

for (const site of Object.keys(ROUTERS)) {
  const routerRel = ROUTERS[site]
  if (!existsSync(join(ROOT, routerRel))) {
    report.fail(`${routerRel} 不存在（站点结构变了？同步本守卫）`)
    continue
  }
  const routerCode = stripCommentsFor(readFileSync(join(ROOT, routerRel), 'utf8'), routerRel)

  for (const family of FAMILIES) {
    const rel = family.files[site]
    const abs = join(ROOT, rel)

    // A. 存在
    if (!existsSync(abs)) {
      report.fail(`${site} 缺少 ${family.name} 页面：${rel}`)
      continue
    }

    const raw = readFileSync(abs, 'utf8')
    const code = stripCommentsFor(raw, rel)

    // C. 非空壳（模板存在且不是一行空 div）
    if (!/<template>[\s\S]*<\/template>/.test(code)) {
      report.fail(`${rel}: 没有 <template> 块 —— 占位文件不能算实现了页面`)
      continue
    }
    const template = /<template>([\s\S]*)<\/template>/.exec(code)?.[1] ?? ''
    const meaningful = template
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !/^<\/?[a-zA-Z-]+[^>]*>$/.test(l))
    if (meaningful.length < 3) {
      report.fail(`${rel}: 模板几乎为空（有效内容 ${meaningful.length} 行）—— 像占位文件`)
    }

    // B. 路由可达
    const routed = family.routeTokens.some((t) => routerCode.includes(t))
    if (!routed) {
      report.fail(
        `${site} 的 ${family.name} 页面存在（${rel}）但 ${routerRel} 没有引用它 —— ` +
          '做了没人找得到（构建可能不报错，懒加载只在访问时炸）',
      )
    }

    // D. 共享数据被消费
    if (family.mustImport && !code.includes(family.mustImport)) {
      report.fail(
        `${rel}: 没有 import ${family.mustImport} —— 该页面的数据是单源分发的，` +
          '改回内联副本会让三站数字各自漂移',
      )
    }
  }
}

// ── S15：Playground 三站化 ──────────────────────────────────────────────
// 主站 Playground 加 EsCrudPage 选项卡（整页 CRUD 演练）；两子站用 iframe 嵌主站，
// 并带 ?renderer=<本站 key> 让主站提示「你在看 Element Plus 运行时，但配置三端通用」。
{
  const mainPlayground = 'es-plus-docs/src/views/Playground.vue'
  if (!existsSync(join(ROOT, mainPlayground))) {
    report.fail(mainPlayground + ' 不存在（结构变了？同步本守卫）')
  } else {
    const code = stripCommentsFor(readFileSync(join(ROOT, mainPlayground), 'utf8'), mainPlayground)
    if (!/es-crud-page/.test(code)) {
      report.fail(mainPlayground + ': 没有 EsCrudPage 选项卡（S15 的整页 CRUD 演练）')
    }
    // 不写死 `route.query`（有人会给 useRoute() 的返回值起名 playgroundRoute）——
    // 判据是「用 vue-router 的 query 读」而不是「变量叫 route」。
    if (!/\.query\.renderer/.test(code)) {
      report.fail(
        mainPlayground + ': 没有读 route.query.renderer —— 子站 iframe 的来源提示不会显示',
      )
    }
    if (/window\.location\.search/.test(code)) {
      report.fail(mainPlayground + ': 仍用 window.location.search（hash 路由下取不到 query）')
    }
  }

  const SUB_PLAYGROUND = [
    ['es-pc/src/views/PlaygroundPage.vue', 'antdv'],
    ['es-eui/src/views/playground.vue', 'vue2'],
  ]
  for (const [rel, renderer] of SUB_PLAYGROUND) {
    if (!existsSync(join(ROOT, rel))) {
      report.fail(rel + ' 不存在（S15 要求两子站都有 Playground 页）')
      continue
    }
    const code = stripCommentsFor(readFileSync(join(ROOT, rel), 'utf8'), rel)
    if (!code.includes('renderer=' + renderer)) {
      report.fail(rel + ': iframe 没带 ?renderer=' + renderer + ' —— 主站无法提示读者来源渲染端')
    }
    if (!/三端通用/.test(code)) {
      report.fail(rel + ': 没写「配置三端通用」—— 嵌的是 Element Plus 运行时，读者会误以为本站教程只适用一端')
    }
    if (!/<iframe/.test(code)) {
      report.fail(rel + ': 没有 iframe —— 子站应嵌主站 Playground 而不是自建第二运行时')
    }
  }
}

// 空扫描防护：8 族 × 3 站 = 24 个检查点，扫到 0 说明路径映射失效
const totalPoints = FAMILIES.length * Object.keys(ROUTERS).length
if (totalPoints !== 24) {
  report.fail(`检查点数量异常：${totalPoints}（应为 8 族 × 3 站 = 24）`)
}

report.finish(
  '✅ 8 个页面族 × 3 站结构成立：文件存在、模板非空壳、路由可达；' +
    'Home/QuickStart 的共享数据在三站都被 import',
)
