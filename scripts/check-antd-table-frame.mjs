// antd 边框表格「外框闭合 + 颜色协调 + 不撑高」守卫（静态）。
//
// 2026-12-09 两轮线上反馈：
//   ① 顶部两角不闭合、右侧表头竖线加粗；
//   ② 有滚动条（固定高度）时底部没有边框线、无滚动条时底部靠「行自己的底边线」、
//      外框颜色与 antd 单元格边线不协调。
//
// 根因（antd 4.x）：
//   · 边框表格没有单一外框元素：左边线在 `.ant-table-container`、顶边线在表头 <table>、
//     右边线靠各单元格 border-inline-end 拼；
//   · `.ant-table-container::before/::after` 被 antd 用作左右 30px 横向滚动阴影
//     （position:absolute; width:30px; z-index:4），不能拿来画外框；
//   · 真实 border 会给表格加 2px 总高：固定高度时 `.table_containers` 的 overflow:hidden
//     恰好把底边线裁掉（这就是「有滚动条时没有底框」）；
//   · 站点曾用 `--es-border`(#d8dee6) 画外框，与 antd 单元格 #f0f0f0 不同色。
//
// 最终修法（本守卫钉住）：
//   1. 外框 = `.ant-table` 根节点的 ::after 覆盖层（绝对定位、不占布局、z-index 高于固定列）；
//   2. 颜色 = antd 自身 token（colorBorderSecondary，经 --es-plus-table-border 透传）；
//   3. container 真实 border=0，内部重复的顶/右/底线与最后一行/列边线全部清掉；
//   4. 滚动条占位列（th.ant-table-cell-scrollbar）无右边线/阴影；
//   5. 站点不得再打「给表头/表体补右边线」的旧补丁。
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const read = (p) => readFileSync(join(ROOT, p), 'utf8')

const failures = []
const ok = (cond, msg) => {
  if (!cond) failures.push(msg)
}
const stripComments = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '')
const squash = (s) => s.replace(/\s+/g, ' ')

const src = stripComments(read('packages/adapter-antdv/src/components/es-table/src/component.vue'))
const flat = squash(src)

// 1) 外框覆盖层挂在 .ant-table 根节点（container 的伪元素被 antd 滚动阴影占用）
ok(
  /\.ant-table\.ant-table-bordered::after\s*\{[^}]*content:\s*''/.test(flat) &&
    /\.ant-table\.ant-table-bordered::after\s*\{[^}]*position:\s*absolute/.test(flat),
  'adapter：外框必须是 `.ant-table-bordered::after` 绝对定位覆盖层（不能再用 container/border）'
)

// 2) 覆盖层 z-index 必须高于 antd 固定列（antd sticky 单元格 z-index 2~5）
const overlayBlock = (flat.match(/\.ant-table\.ant-table-bordered::after\s*\{[^}]*\}/) ?? [''])[0]
const zMatch = overlayBlock.match(/z-index:\s*(\d+)/)
ok(
  !!zMatch && Number(zMatch[1]) >= 10,
  'adapter：外框覆盖层 z-index 必须 ≥10（否则会被固定列 sticky 单元格背景盖住）'
)

// 3) 覆盖层颜色必须用 antd token 透传变量，而不是站点 token
ok(
  /border:\s*1px solid var\(--es-plus-table-border/.test(flat),
  'adapter：外框颜色必须走 var(--es-plus-table-border)（antd colorBorderSecondary），不得用 --es-border'
)
ok(
  /--es-plus-table-border['"]?\s*:/.test(flat) &&
    /\.useToken\s*\(/.test(flat) &&
    /colorBorderSecondary/.test(flat),
  'adapter：未把 antd token colorBorderSecondary 透传为 --es-plus-table-border（颜色会与单元格不一致）'
)

// 3.5) 滚动条：原生滚动条必须隐藏（其 gutter 会把行线截断在外框之前），
//      由框内自绘 overlay thumb 承担视觉（对齐 Element Plus el-scrollbar）。
//      2026-12-09 多轮反馈：把外框向内缩能闭合，但滚动条会「外挂」在表外、表头行线溢出
//      6px —— 最终改为「隐藏原生 + 框内自绘」。
ok(
  /\.ant-table-body[^{]*\{[^}]*scrollbar-width:\s*none/.test(flat) &&
    /\.ant-table-body::-webkit-scrollbar[^{]*\{[^}]*width:\s*0/.test(flat),
  'adapter：原生滚动条必须隐藏（scrollbar-width:none + ::-webkit-scrollbar width/height 0），否则 gutter 会截断行线'
)
ok(
  /\.ant-table-body,\s*\.ant-table-content[^{]*\{[^}]*scrollbar-width:\s*none/.test(flat) &&
    /\.ant-table-content::-webkit-scrollbar/.test(flat),
  'adapter：`.ant-table-content` 也要隐藏原生滚动条（scroll.x/固定列的横向滚动宿主，旗舰案例走这条）'
)
ok(
  /getScrollHost/.test(flat) && /ant-table-content/.test(flat),
  'adapter：滚动宿主未覆盖 `.ant-table-content`（仅横向滚动时 overlay 滚动条不会出现）'
)
ok(
  /es-table-scrollbars/.test(flat) && /es-table-scrollbar--vertical/.test(flat),
  'adapter：缺少框内自绘 scrollbar（.es-table-scrollbars / --vertical），应与 Element 表格的 overlay 滚动条视觉一致'
)
ok(
  /scrollbarState/.test(flat) && /scrollHeight\s*>\s*body\.clientHeight/.test(flat),
  'adapter：缺少滚动条状态测量（scrollHeight/clientHeight → scrollbarState），thumb 不会出现/跟随滚动'
)
ok(
  /window\.addEventListener\('resize'/.test(flat) &&
    /new ResizeObserver\(/.test(flat) &&
    /scheduleMeasure/.test(flat),
  'adapter：缺少 window resize + ResizeObserver 重算（窗体变化后 overlay 滚动条位置/尺寸会停在旧值）'
)
ok(
  /pointerdown/.test(flat) && /beginThumbDrag/.test(flat),
  'adapter：overlay 滚动条 thumb 必须可拖拽（pointerdown → 拖动同步 body.scrollTop/scrollLeft）'
)
ok(
  /ant-table-cell-scrollbar[^}]*background:\s*transparent/.test(flat),
  'adapter：滚动条占位列背景必须透明（否则表头右缘留下一条悬空灰条）'
)

// 4) 真实 border 会撑高 2px 被裁 —— container 必须是 0 border
ok(
  /\.ant-table\.ant-table-bordered\s*>\s*\.ant-table-container\s*\{[^}]*border:\s*0/.test(flat),
  'adapter：.ant-table-container 的 border 必须为 0（真实 border 会撑高 2px，固定高度下底框被裁）'
)

// 5) 内部重复的顶/右/底线全清 + 最后一行/列边线清掉（否则与外框叠 2px）
ok(
  /\.ant-table-bordered\s*>\s*\.ant-table-container\s*>\s*\.ant-table-(header|body|content)\s*>\s*table\s*\{[^}]*border-top:\s*0/.test(
    flat,
  ),
  'adapter：三张 table 的 border-top 必须清零（外框已画顶边）'
)
ok(
  /border-inline-end:\s*0/.test(flat) && /border-bottom:\s*0/.test(flat),
  'adapter：表头/表体 div 的 border-inline-end / border-bottom 必须清零'
)
ok(
  /tbody\s*>\s*tr:last-child\s*>\s*td[^{]*\{[^}]*border-bottom:\s*0/.test(flat),
  'adapter：最后一行 td 的 border-bottom 必须清零（否则底部与外框叠成 2px）'
)
ok(
  /tbody\s*>\s*tr\s*>\s*td:last-child[^{]*\{[^}]*border-inline-end:\s*0/.test(flat),
  'adapter：最后一列 td 的 border-inline-end 必须清零（否则右侧与外框叠成 2px）'
)

// 6) 滚动条占位列的右边线/阴影是「右侧表头加粗」来源
ok(
  /ant-table-cell-scrollbar[^}]*border-inline-end:\s*0/.test(flat) &&
    /ant-table-cell-scrollbar[^}]*box-shadow:\s*none/.test(flat),
  'adapter：滚动条占位列（th.ant-table-cell-scrollbar）右边线与阴影必须清零'
)

// 7) 空态/少行数据：body 必须以 scroll.y 为 min-height，否则 a-table 只收缩到内容高，
//    .table_containers 的 space-between 会把表格推到底部（2026-12-09 第三次反馈）。
ok(
  /\.ant-table-body[^{]*\{[^}]*min-height:\s*var\(--es-plus-table-body-min-height/.test(flat),
  'adapter：.ant-table-body 必须以 var(--es-plus-table-body-min-height) 撑满（否则空表格被推到底部）'
)
ok(
  /--es-plus-table-body-min-height['"]?\s*:/.test(flat) &&
    /tableScroll\.value\?\.y|tableScroll\.value\.y/.test(flat),
  'adapter：未把 scroll.y 透传为 --es-plus-table-body-min-height（空态/少行时表格无法铺满）'
)

// 7.5) 2026-12-11：无固定列、列宽和 > 容器时必须**自动横向滚动**，不能再让 a-table
//   把列按比例压扁（/advanced 主表点选→从表重查：订单号/客户 压成竖排单字且无滚动条）。
ok(
  /columnWidthSum/.test(flat) && /isColumnOverflow/.test(flat) && /tableContainerWidth/.test(flat),
  'adapter：缺少「容器宽 + 列宽和」横向溢出判定（isColumnOverflow/columnWidthSum/tableContainerWidth）'
)
ok(
  /applyFixedColumnWidths/.test(flat),
  'adapter：溢出时必须把 minWidth/弹性列落成 width（applyFixedColumnWidths），否则 scroll 模式下列被压成 0'
)
ok(
  /scroll\.x\s*=\s*columnWidthSum\.value/.test(flat),
  'adapter：溢出时 scroll.x 必须设为列宽和（否则 antd 仍按容器 100% 压缩列宽）'
)
ok(
  /new MutationObserver\(/.test(flat) && /tableContainerRef\.value/.test(flat),
  'adapter：缺少组件子树 MutationObserver 补测（antd 异步数据/二次布局晚于 onUpdated 时横向滚动条不会出现）'
)

// 7.6) 2026-12-14：高度算式依赖表头/分页/头部槽的**实测高度**，首帧 antd 中间态
//   （表头 61→39）会让算式多扣一行，多出的空间被 space-between 塞成「查询表单与表格
//   之间的大块留白」。use-table-resize 必须观察这些参与算式的元素，并在首帧后补量。
const resizeSrc = squash(
  stripComments(read('packages/adapter-antdv/src/composables/use-table-resize.ts')),
)
ok(
  /observeParts/.test(resizeSrc) &&
    /const el = tableContainerRef\.value/.test(resizeSrc) &&
    /observeEl\(el\)/.test(resizeSrc) &&
    /observeEl\(paginationRef\.value\)/.test(resizeSrc) &&
    /observeEl\(headBarRef\.value\)/.test(resizeSrc) &&
    /ant-table-header/.test(resizeSrc),
  'use-table-resize：必须观察容器/头部槽/分页器/表头（表头首帧从 61→39，未观察会多扣一行高度 → 查询表单与表格间大块留白）'
)
ok(
  /requestAnimationFrame\(\(\) => resizeObservers\(\)\)/.test(resizeSrc),
  'use-table-resize：首帧后必须再量一次（rAF），否则拿到 antd 样式落地前的中间态高度'
)

// 8) 站点不得再引入旧补丁
const siteCss = stripComments(read('es-pc/src/styles/global.css'))
ok(
  !/\.ant-table-bordered\s*>\s*\.ant-table-container\s*>\s*\.ant-table-(header|body)[^{}]*\{[^}]*border-inline-end:\s*1px/.test(
    siteCss,
  ),
  'es-pc/global.css 又引入了「给表头/表体补右边线」的旧补丁（外观归组件包，站点不要再打补丁）'
)

if (failures.length) {
  console.error(`\nantd 表格外框守卫失败：${failures.length} 条`)
  for (const f of failures) console.error(`  ✗ ${f}`)
  process.exit(1)
}
console.log(
  '✅ antd 表格外框守卫：根节点覆盖层 + antd token 颜色 + 不占布局 + 内部重复线清零 + 站点无旧补丁 + 无固定列溢出自动横滚'
)
