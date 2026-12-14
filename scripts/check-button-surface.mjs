#!/usr/bin/env node
/**
 * 两个按钮面的**分工**守卫（静态，无需 API key、无需构建）。
 *
 * ## 为什么需要它
 *
 * `tableBtns`（表格上方的工具栏）与 `toolbarBtns`（查询表单按钮区，跟在 查询/重置 后面）
 * 是**两个不同的渲染位置**，不是别名。但两边都能写 `{ name, type, position, dialogKey }`，
 * 于是模型看不出区别 —— 2026-10-27 那批全量 dump 里 **11/11** 条「表格上方左侧…右侧…」
 * 语料都把按钮写进了 `toolbarBtns`：`tableBtns` 维度被结构性判负，而「左/右」这个要求
 * 在表单按钮区**根本无处落地**（那边不读 `position`）。
 *
 * 这正是本仓反复出现的形状：同一个语义两个键、没有一条规则说清谁管哪儿，模型只能猜。
 * 修法是**把分工写进模型看得见的三处**，并让它们与运行时事实绑定：
 *
 *   1. 系统 prompt 有一条定位规则：只有 `tableBtns` 认 `position`；
 *   2. shared schema 的 `toolbarBtns.describe` 不再声称支持 position（旧措辞正是误导源）；
 *   3. MCP 工具 schema 同上（第二处模型可见面，曾经与 shared 说法相反）。
 *
 * 第 4 条把「事实」本身钉住：**EsForm 的按钮区不读 `position`**。哪天它开始读了（真去支持
 * 分侧），这条会红 —— 那时 prompt 的「只有 tableBtns 认 position」就该改，而不是留着变成假话。
 * 这是有意的连锁：守卫红 = 有一处真相变了，请同步，而不是「守卫太吵」。
 *
 * 用法：`node scripts/check-button-surface.mjs`
 * 退出码：0 = 三处说法一致且与运行时事实相符；1 = 至少一处漂移。
 */
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const read = (p) => readFileSync(join(ROOT, p), 'utf8')

/**
 * 教学单源模块（A33）：prompt 与 schema describe 的**原文现在住在 packages/shared/src/teaching/**。
 * 本守卫检查的是「模型可见的说法」，所以必须把这批渲染源一起读进来 —— 否则
 * 文本一旦搬家，守卫就变成假红（2026-12-14 实际发生：B3 把按钮面文本搬进 teaching/buttons.ts 后本守卫红了）。
 * 这**不是**放水：断言仍在，只是把「拼接后的可见文本」作为检查对象。
 */
const teachingText = readdirSync(join(ROOT, 'packages/shared/src/teaching'))
  .filter((f) => f.endsWith('.ts'))
  .map((f) => read('packages/shared/src/teaching/' + f))
  .join('\n')

const failures = []
const ok = (cond, msg) => {
  if (!cond) failures.push(msg)
}

// ── 1. 系统 prompt：一条说清分工的规则 ────────────────────────────────────────
const promptSrc = read('packages/shared/src/ai-nl-to-config-prompt.ts')
const promptSurface = promptSrc + '\n' + teachingText
ok(
  /Only `tableBtns` honours/.test(promptSurface),
  '系统 prompt 缺少分工规则：「Only `tableBtns` honours `position`」—— 删掉它，模型会重新把「表格上方」写进 toolbarBtns'
)
ok(
  /ABOVE THE TABLE/.test(promptSurface) && /QUERY-FORM button area/.test(promptSurface),
  '系统 prompt 必须同时说清两个面的位置（ABOVE THE TABLE / QUERY-FORM button area），否则「上方」仍是歧义'
)

// ── 2/3. 两处模型可见的 schema 说明：toolbarBtns 不得再声称支持 position ───────
const schemaSrc = read('packages/shared/src/structured-config.schema.ts')
const toolbarLine = (src, key) => src.split('\n').find((l) => l.trim().startsWith(`${key}: `)) ?? ''
const toolbarSurface = toolbarLine(schemaSrc, 'toolbarBtns') + '\n' + teachingText
ok(!/position:left\|right/.test(toolbarSurface), 'shared schema：toolbarBtns 的说明又声称支持 position（表单按钮区不读它）')
ok(
  /NO left\/right placement/.test(toolbarSurface),
  'shared schema：toolbarBtns 的说明应明写「没有左右定位」'
)
const tableBtnsSurface = toolbarLine(schemaSrc, 'tableBtns') + '\n' + teachingText
ok(
  /only button surface that honours/.test(tableBtnsSurface),
  'shared schema：tableBtns 的说明应明写它是唯一认 position 的按钮面'
)

const mcpSrc = read('packages/mcp-server/src/tools/generate-crud.ts')
const mcpToolbar = (mcpSrc.match(/toolbarBtns: z[\s\S]*?\.describe\(\s*(["'])([\s\S]*?)\1\s*\)/) ?? [])[2] ?? ''
ok(mcpToolbar.length > 0, 'MCP 工具 schema：找不到 toolbarBtns 的 describe（结构变了？请同步本守卫）')
ok(!/position:left\|right/.test(mcpToolbar), 'MCP 工具 schema：toolbarBtns 的说明又声称支持 position')
ok(/No left\/right placement/.test(mcpToolbar), 'MCP 工具 schema：toolbarBtns 的说明应明写「没有左右定位」')

// ── 4. 运行时事实：EsForm 的按钮区不读 position ───────────────────────────────
// 只扫模板/脚本正文，注释里的解释不算（沿用 entry-keys 的 stripComments 口径）。
const stripComments = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '')
const esFormFiles = ['packages/vue3/src/components/es-form/src/es-form.vue', 'packages/vue2/src/components/es-form/es-form.vue']
for (const f of esFormFiles) {
  let src
  try {
    src = read(f)
  } catch {
    continue // 某一端没有这个文件不算漂移（覆盖边界写在本守卫头注里）
  }
  ok(
    !/\bposition\b/.test(stripComments(src)),
    `${f} 开始读 position 了 —— 若表单按钮区真的支持左右分侧，请同步改 prompt 与两处 schema 说明（本守卫第 4 条正是为此存在）`
  )
}

if (failures.length) {
  console.error(`\n按钮面分工守卫失败：${failures.length} 条`)
  for (const f of failures) console.error(`  ✗ ${f}`)
  process.exit(1)
}

// ── 5. 操作列按钮形态：三端必须是「可点击文本」 ───────────────────────────────
// 2026-12-09 线上反馈：antdv 站旗舰案例的操作列是一排**实心按钮**，与 vue3/vue2 的
// 文本按钮不一致。根因是 adapter 只绑了 `:type`（primary/danger → 实心），漏了文本形态；
// 而 AntDV 4.2 的 Button 又没有 `text` 属性（4.6 才有），必须用 `type="link"`。
// 这条守卫把「三端都渲染文本按钮」钉成事实，任何一端改回实心都会红。
{
  const vue3Table = read('packages/vue3/src/components/es-table/src/component.vue')
  const vue2Table = read('packages/vue2/src/components/es-table/component.vue')
  const antdvTable = read('packages/adapter-antdv/src/components/es-table/src/component.vue')

  // vue3：操作列 render 里 h(ElButton, { text: true, … })（中间可能夹注释，给足窗口）
  ok(
    /el\.prop === 'operate'[\s\S]{0,1600}?text:\s*true/.test(vue3Table) ||
      /h\(ElButton,\s*\{[\s\S]{0,1600}?text:\s*true/.test(vue3Table),
    'vue3 操作列按钮不再是 text 按钮（h(ElButton, { text: true })? 否则会渲染成实心按钮）'
  )
  // vue2：Element UI 用 type: 'text'（props.type 可跨行）
  ok(
    /props:\s*\{\s*type:\s*'text',?\s*\}/.test(vue2Table) ||
      /h\(\s*'el-button'[\s\S]{0,400}?type:\s*'text'/.test(vue2Table),
    "vue2 操作列按钮不再是 `props: { type: 'text' }`（Element UI 的文本按钮）"
  )
  // antdv a-table 路径：type="link" + 语义色 style
  ok(
    /<a-button[\s\S]{0,260}?type="link"/.test(antdvTable) &&
      /operateBtnStyle\(btn\.type\)/.test(antdvTable),
    'antdv a-table 操作列按钮必须是 `type="link"` + `operateBtnStyle(...)`（文本按钮 + 语义色）'
  )
  // antdv vxe 路径：JSX 里 type: 'link'
  ok(
    /h\(AButton,\s*\{[\s\S]{0,260}?type:\s*'link'/.test(antdvTable),
    "antdv vxe 操作列按钮必须是 JSX `type: 'link'`（与 a-table 路径同形）"
  )
  // 语义色映射必须存在（三端同义色：primary/success/warning/danger/info）
  ok(
    /OPERATION_BTN_TYPE_COLOR[\s\S]{0,400}?danger:/.test(antdvTable) ||
      /operateBtnStyle/.test(antdvTable),
    'antdv 操作列缺少语义色映射（danger/success 等会退化成同一种颜色）'
  )
}

if (failures.length) {
  console.error(`\n按钮面 / 操作列按钮形态守卫失败：${failures.length} 条`)
  for (const f of failures) console.error(`  ✗ ${f}`)
  process.exit(1)
}
console.log(
  '✅ 按钮面守卫通过（prompt 有定位规则 / 两处 schema 说明一致 / EsForm 仍不读 position / 三端操作列均为文本按钮）'
)
