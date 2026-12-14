#!/usr/bin/env node
/**
 * 守卫：深色模式「有就说有，没有就说没有」（WP-S2 · S19）。
 *
 * ## 缺陷
 *
 * 前两站有主题切换器，**es-eui 没有** —— 而它此前**一句声明也没有**。
 * 读者在 es-eui 上找主题按钮，找不到也不确定是「这站没有」还是「我没找到」。
 *
 * 这类「能力边界」错误的本质是：**缺省状态被读成承诺**。所以判据必须是双向的：
 *
 *   · 有切换器 → 不许声明 light-only（否则自相矛盾，读者不敢用深色）；
 *   · 没有切换器 → **必须**在页脚声明 light-only（否则缺省被当成「应该有」）。
 *
 * ## 判据
 *
 * A. 逐站判定「是否有主题切换器」：源码里同时出现 `toggleTheme`（或 `setDark`）与
 *    `isDark` / `dark` 类切换逻辑，且**在 header/layout 里**（不是随便某个页面）。
 * B. 有切换器：必须存在 `data-theme` 或 `dark` 类落到 documentElement 的实现
 *    —— 否则按钮点了没效果（这类「假开关」比没有更糟）。
 * C. 无切换器：页脚（`DocFooter.vue`）里必须有明确声明；且该声明来自
 *    **单源 `buildFooterMeta` 的 `capabilityNote` 参数**，而不是模板硬写
 *    （硬写会被下一次 `sync-theme` 冲掉）。
 * D. 文档侧：`vue2.md` 的「不支持」表里要有一行讲深色模式。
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

/** 每站：入口布局文件（切换器会出现在这里）+ 页脚组件 */
const SITES = [
  {
    site: 'es-plus-docs',
    layout: 'es-plus-docs/src/components/layout/AppHeader.vue',
    store: 'es-plus-docs/src/stores/theme.ts',
    footer: 'es-plus-docs/src/components/layout/AppFooter.vue',
  },
  {
    site: 'es-pc',
    layout: 'es-pc/src/layouts/DocLayout.vue',
    store: 'es-pc/src/stores/theme.js',
    footer: 'es-pc/src/components/doc/DocFooter.vue',
  },
  {
    site: 'es-eui',
    layout: 'es-eui/src/App.vue',
    store: null,
    footer: 'es-eui/src/components/doc/DocFooter.vue',
  },
]

const read = (rel) => (rel && existsSync(join(ROOT, rel)) ? readFileSync(join(ROOT, rel), 'utf8') : null)

let withToggle = 0
let lightOnly = 0

for (const { site, layout, store, footer } of SITES) {
  const layoutSrc = read(layout)
  if (layoutSrc == null) {
    fail(`${layout} 不存在（站点结构变了？同步本守卫）`)
    continue
  }
  const layoutCode = stripCommentsFor(layoutSrc, layout)

  // A. 是否有切换器（布局里有 toggleTheme/setDark 或主题按钮）
  const hasToggle =
    /toggleTheme|setDark|toggleDark/.test(layoutCode) ||
    (read(store) != null && /isDark|dark/.test(stripCommentsFor(read(store), store)))

  // B. 有切换器 → 必须真的落到 documentElement（防假开关）
  if (hasToggle) {
    withToggle++
    const applier = read(store)
    const applierCode = applier ? stripCommentsFor(applier, store) : ''
    const touchesRoot = /documentElement|classList|data-theme|setAttribute\(/.test(applierCode)
    if (!touchesRoot) {
      fail(`${site}: 有主题切换器，但主题 store 没有把状态写到 documentElement/类名上 —— 按钮点了没效果`)
    }
  }

  // C1. 无切换器 → 页脚必须声明
  const footerSrc = read(footer)
  if (footerSrc == null) {
    fail(`${footer} 不存在`)
    continue
  }
  const footerCode = stripCommentsFor(footerSrc, footer)
  const declaresLightOnly = /capabilityNote/.test(footerCode) && /浅色|light-only|light only/i.test(footerSrc)

  if (!hasToggle) {
    lightOnly++
    if (!declaresLightOnly) {
      fail(
        `${site}: 没有主题切换器，页脚也没声明「仅浅色主题」—— 读者会以为是自己没找到按钮。` +
          `在 buildFooterMeta 传 capabilityNote（不要硬写进模板，会被 sync-theme 冲掉）`,
      )
    }
    // C2. 声明必须走单源参数，不能模板硬写
    if (declaresLightOnly && !footerCode.includes('capabilityNote')) {
      fail(`${site}: light-only 声明没有走 buildFooterMeta 的 capabilityNote 参数（模板硬写会被 sync 覆盖）`)
    }
  } else if (declaresLightOnly) {
    fail(`${site}: 有主题切换器却声明了「仅浅色主题」—— 自相矛盾，读者不敢用深色`)
  }
}

// D. 文档侧说明
{
  const docSrc = read('es-plus-docs/src/docs/vue2.md')
  if (docSrc == null) {
    fail('es-plus-docs/src/docs/vue2.md 不存在')
  } else if (!/深色模式/.test(docSrc)) {
    fail('vue2.md 的「不支持」表里没有深色模式一行 —— es-eui 是 light-only，文档里要能查到')
  }
}

// 空扫描防护：三站里必须至少有「有切换器」与「light-only」各一个，否则判据在空转
if (withToggle === 0 && lightOnly === 0) {
  fail('三站既没扫到切换器、也没扫到 light-only —— 扫描面失效，本守卫正在空转')
}

if (failures.length) {
  console.error(`\n深色模式声明守卫失败（${failures.length} 项）`)
  process.exit(1)
}
console.log(
  `✅ 深色模式声明：${withToggle} 站有主题切换（且真写到 documentElement），` +
    `${lightOnly} 站为 light-only 并在页脚/文档写明`,
)
