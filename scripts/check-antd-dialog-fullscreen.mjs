#!/usr/bin/env node
/**
 * antdv 全屏弹窗定位守卫（静态，无需浏览器）。
 *
 * 2026-12-11 报障：antd 站 `/es-dialog` 点「全屏弹窗」后弹窗贴在视口最底部。
 * 根因（headful Windows 必现，headless overlay 滚动条下不可见）：
 *   · 全屏实现用 `width:100vw` + `.ant-modal-content{height:100vh}`；
 *   · antd modal wrap 是 `position:fixed; overflow:auto`，经典滚动条（6px）让
 *     wrap 的 clientWidth/Height 比 100vw/100vh 小 → wrap 先出横滚、再出纵滚；
 *   · 叠加 antd centered 的 inline-block 基线布局（::before 100% + vertical-align:middle），
 *     modal 高度 >= wrap 内容高时被推到容器底部 → 全屏弹窗出现在屏幕最下方。
 *
 * 正确实现（本守卫钉住）：
 *   1. 全屏 wrap：`overflow:hidden`（全屏绝不允许 wrap 自己滚动）；
 *   2. `.ant-modal`：`position:absolute; top:0; left:0; width/max-width:100%; height:100%`
 *      —— 贴合 wrap 内容盒，不再用 100vw/100vh；
 *   3. `.ant-modal-content`：`height:100%`（不是 100vh）；
 *   4. hostBindings：全屏宽度用 `'100%'`、全屏时必须关闭 centered；
 *   5. 全屏时 body 不再写死 `height:innerHeight-N`（交给 content 的 column flex + body flex:1）。
 *
 * 用法：`node scripts/check-antd-dialog-fullscreen.mjs`；退出码 0 = 通过。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const src = readFileSync(
  join(ROOT, 'packages/adapter-antdv/src/components/es-dialog/src/component.vue'),
  'utf8',
)
// 注释里会提到「不能再用 100vh/100vw」，做 token 检查前先剥注释
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
const flat = code.replace(/\s+/g, ' ')
const failures = []
const ok = (cond, msg) => {
  if (!cond) failures.push(msg)
}

// CSS：全屏块
const cssStart = flat.indexOf('.es-dialog-fullscreen {')
const cssBlock = cssStart >= 0 ? flat.slice(cssStart, cssStart + 1400) : ''

ok(/&\.ant-modal-wrap\s*\{[^}]*overflow:\s*hidden/.test(cssBlock), '全屏 wrap 必须 overflow:hidden（经典滚动条下 wrap 出滚动会把弹窗顶到底部）')
ok(/\.ant-modal\s*\{[^}]*position:\s*absolute/.test(cssBlock), '全屏 .ant-modal 必须 position:absolute 铺满 wrap（不能依赖 centered 基线布局）')
ok(/\.ant-modal\s*\{[^}]*width:\s*100%\s*!important/.test(cssBlock), '全屏 .ant-modal 宽度必须是 100% !important（100vw 含经典滚动条宽度）')
ok(/\.ant-modal\s*\{[^}]*height:\s*100%/.test(cssBlock), '全屏 .ant-modal 高度必须是 100%（不是 100vh）')
// antd 4.x 在 .ant-modal 与 .ant-modal-content 之间还有一层无类名 panel div（height:auto），
// 不补高度链的话 content 的 height:100% 会回退成内容高 → 全屏只有头部+正文高度（底部不铺满）
ok(/\.ant-modal\s*>\s*div\s*\{[^}]*height:\s*100%/.test(cssBlock), '全屏必须给 `.ant-modal > div`（vc-dialog panel）补 height:100%（否则底部不铺满）')
ok(/\.ant-modal\s*>\s*div\s*\{[^}]*display:\s*flex/.test(cssBlock), '全屏 `.ant-modal > div` 必须是 flex 容器（让 content/body 纵向填充）')
ok(/\.ant-modal-content\s*\{[^}]*height:\s*100%/.test(cssBlock), '全屏 .ant-modal-content 高度必须是 100%（不是 100vh）')
ok(!/100vh|100vw/.test(cssBlock), '全屏样式不得再出现 100vh / 100vw（会与经典滚动条/基线布局冲突）')

// hostBindings：全屏宽度 100%、关闭 centered
ok(
  /width:\s*isFullscreen\.value\s*\?\s*'100%'\s*:\s*props\.width/.test(flat),
  "hostBindings 全屏宽度必须是 '100%'（不是 100vw）",
)
ok(
  /centered:\s*props\.alignCenter\s*!==\s*false\s*&&\s*!props\.top\s*&&\s*!isFullscreen\.value/.test(flat),
  'hostBindings 全屏时必须关闭 centered（否则 antd 基线布局会把满高弹窗推到容器底部）',
)

// body 高度：全屏分支不能写死 height: viewH
ok(
  /isDrawer\.value\s*\|\|\s*!isFullscreen\.value/.test(flat) &&
    !/return\s*\{\s*height:\s*`\$\{viewH\}px`/.test(flat),
  '全屏 body 高度不得写死 `${viewH}px`（应交给 content column flex + body flex:1）',
)

if (failures.length) {
  console.error(`\nantd 全屏弹窗守卫失败：${failures.length} 条`)
  for (const f of failures) console.error(`  ✗ ${f}`)
  process.exit(1)
}
console.log('✅ antd 全屏弹窗守卫：贴合 wrap 绝对定位铺满 + 无 100vh/100vw + 全屏关闭 centered')
