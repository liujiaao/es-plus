// antd 边框表格「外框闭合」守卫（静态）。
//
// 2026-12-09 线上反馈：antd 站所有表格案例的**顶部两角边框不闭合**，右侧表头竖线**加粗**。
// 根因不是「少画一条线」，而是 antd 4.x 把边框表格的外框拆在三处绘制：
//   · 左边线 → `.ant-table-container` 的 border-inline-start；
//   · 顶边线 → 表头 <table> 的 border-top（固定表头时表头是独立 table）；
//   · 右边线 → 各单元格自己的 border-inline-end 拼出来。
// 站点曾在 es-pc/global.css 里修（给表头/表体补右边线），但只补半边，且与滚动条占位列
// 自带的右边线叠加，反而让「右侧表头竖线」变成 2px。正确修法是**外框只由 container 画**，
// 内部重复的顶/右/底线全部去掉 —— 位置也必须在组件包（所有消费方共享），不能在站点补。
//
// 本守卫钉住：
//   1. adapter 侧的 container 单元素外框 + 内部重复线清除规则还在；
//   2. 站点不再重新引入「按 div 补右边线」的旧补丁（那正是加粗的来源）。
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

const tableSrc = stripComments(
  read('packages/adapter-antdv/src/components/es-table/src/component.vue'),
)

// 1) 外框由 container 单元素绘制（四边 1px）
ok(
  /\.ant-table-bordered\s*>\s*\.ant-table-container\s*\{[^}]*border:\s*1px solid/.test(tableSrc) ||
    /\.ant-table\.ant-table-bordered\s*>\s*\.ant-table-container\s*\{[^}]*border:\s*1px solid/.test(
      tableSrc,
    ),
  'adapter：`.ant-table-bordered > .ant-table-container` 必须由单元素画完整外框（border: 1px solid）'
)

// 2) 三张 table 的 border-top 必须清掉（否则与 container 顶边线叠成 2px）
ok(
  /\.ant-table-bordered\s*>\s*\.ant-table-container\s*>\s*\.ant-table-(header|body|content)\s*>\s*table\s*\{[^}]*border-top:\s*0/.test(
    tableSrc,
  ),
  'adapter：表头/表体/普通内容的 <table> 顶边线必须清零（container 已画顶框，否则双线）'
)

// 3) 表头/表体 div 上的右/底线必须清掉（旧站点补丁画在这里，会与 container 重复）
ok(
  /\.ant-table-bordered\s*>\s*\.ant-table-container\s*>\s*\.ant-table-(header|body)[^}]*border-inline-end:\s*0[^}]*border-bottom:\s*0/.test(
    tableSrc.replace(/\s+/g, ' '),
  ) ||
    (/border-inline-end:\s*0/.test(tableSrc) && /border-bottom:\s*0/.test(tableSrc)),
  'adapter：表头/表体 div 的 border-inline-end / border-bottom 必须清零（避免与 container 外框重复）'
)

// 4) 滚动条占位列的右边线/阴影必须清掉 —— 「右侧表头竖线加粗」的直接来源
ok(
  /ant-table-cell-scrollbar[^}]*border-inline-end:\s*0/.test(tableSrc.replace(/\s+/g, ' ')) &&
    /ant-table-cell-scrollbar[^}]*box-shadow:\s*none/.test(tableSrc.replace(/\s+/g, ' ')),
  'adapter：滚动条占位列（th.ant-table-cell-scrollbar）的右边线与阴影必须清零，否则表头右缘比表体粗'
)

// 5) 站点不得再引入旧补丁（给 header/body 补 border-inline-end 的写法）
const siteCss = stripComments(read('es-pc/src/styles/global.css'))
ok(
  !/\.ant-table-bordered\s*>\s*\.ant-table-container\s*>\s*\.ant-table-(header|body)[^{}]*\{[^}]*border-inline-end:\s*1px/.test(
    siteCss,
  ),
  'es-pc/global.css 又引入了「给表头/表体 div 补右边线」的旧补丁 —— 会与组件外框叠成 2px（外观归组件包，站点不要再打补丁）'
)

if (failures.length) {
  console.error(`\nantd 表格外框守卫失败：${failures.length} 条`)
  for (const f of failures) console.error(`  ✗ ${f}`)
  process.exit(1)
}
console.log('✅ antd 表格外框守卫：container 单元素外框 + 内部重复线清零 + 站点无旧补丁')
