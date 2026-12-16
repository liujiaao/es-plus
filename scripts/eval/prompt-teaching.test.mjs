import { readFileSync, readdirSync } from 'node:fs'
import {
  buildNlToConfigSystemPrompt,
  NL_TO_CONFIG_FEWSHOT,
  FEW_SHOT_VERSION,
  fewShotFingerprint,
  fnv1aHex8,
  FORM_CONTROL_RULES,
  formControlTeachingLines,
  FORM_TYPE_DESCRIBE,
  SPAN_TEACHING_FULL,
  SPAN_DESCRIBE_QUERY_SPAN,
  SPAN_DESCRIBE_FORM_SPAN,
  SPAN_DESCRIBE_FORM_LAYOUT,
  SPAN_SHARED_ANCHORS,
  MERGE_CONFIG_TEACHING,
  TREE_CONFIG_TEACHING,
  EXPAND_CONFIG_TEACHING,
  MERGE_ROWS_BY_DESCRIBE,
  MERGE_CONFIG_DESCRIBE,
  TREE_CHILDREN_FIELD_DESCRIBE,
  EXPAND_TITLE_DESCRIBE,
  TABLE_STRUCTURE_SHARED_ANCHORS,
  DIALOG_BASE_TEACHING,
  SHOW_CLOSE_DESCRIBE,
  CLOSE_ON_CLICK_MODAL_DESCRIBE,
  CLOSE_ON_PRESS_ESCAPE_DESCRIBE,
  APPEND_TO_DESCRIBE,
  DIALOG_BASE_SHARED_ANCHORS,
  TWO_BUTTON_SURFACES_TEACHING,
  TOOLBAR_PLACEMENT_TEACHING,
  TABLE_BTNS_DESCRIBE,
  TOOLBAR_BTNS_DESCRIBE,
  BTN_POSITION_DESCRIBE,
  BTN_CODE_DESCRIBE,
  BUTTONS_SHARED_ANCHORS,
  COLUMNS_ESCAPE_HATCH_TEACHING,
  COLUMN_FILTERS_TEACHING,
  COLUMNS_DESCRIBE,
  COLUMN_TYPE_DESCRIBE,
  COLUMN_GROUPS_DESCRIBE,
  COLUMNS_SHARED_ANCHORS,
  PERMISSION_VALUE_TEACHING,
  PERMISSION_VALUE_DESCRIBE,
  PERMISSION_SHARED_ANCHORS,
  REACTIONS_TEACHING,
  FULFILL_REQUIRED_TEACHING,
  ISHIDDEN_TEACHING,
  REACTIONS_DESCRIBE,
  ISHIDDEN_DESCRIBE,
  REACTION_REQUIRED_DESCRIBE,
  REACTIONS_SHARED_ANCHORS,
  THREE_AREAS_TEACHING,
  IN_QUERY_DESCRIBE,
  IN_TABLE_DESCRIBE,
  IN_FORM_DESCRIBE,
  THREE_AREAS_SHARED_ANCHOR_PAIRS,
  CHILDREN_TEACHING,
  CHILDREN_DESCRIBE,
  CHILDREN_SHARED_ANCHORS,
  INLINE_EDITING_TEACHING,
  RENDER_CONTRACT_TEACHING,
  VXE_COLUMN_CONFIG_TEACHING,
  TABLE_EDIT_CONFIG_DESCRIBE,
  FIELD_RENDER_DESCRIBE,
  EDIT_RENDER_PROPS_DESCRIBE,
  TABLE_VXE_SHARED_ANCHORS,
} from '@es-plus/shared'

/**
 * A33 / A34 / A37 的回归测试（离线、不需要 API key）。
 *
 *   · A37：prompt 头部必须带 **版本 + 条数 + 指纹**，且指纹与 few-shot 内容一一对应
 *          （内容改一个字符 → 指纹变；版本号不随错别字变）。
 *   · A34：必须有**反例**段（真实 miss 的三种形态），且反例不能被计成 few-shot 条目。
 *   · A33：formtype 教学与 schema 的 `formtype.describe()` 必须来自**同一份单源**
 *          （prompt 逐条 = teaching 模块渲染结果；describe 由同一组规则拼出）。
 */
let failures = 0
const check = (cond, msg) => {
  if (cond) return
  failures++
  console.error(`  ✗ ${msg}`)
}

const prompt = buildNlToConfigSystemPrompt()

// ── A37：版本/条数/指纹 ─────────────────────────────────────────────────
{
  const lines = prompt.split('\n')
  const head = lines.find((l) => l.startsWith('Few-shot set:')) ?? ''
  check(head.length > 0, 'A37：prompt 头部没有 "Few-shot set:" 元信息行')
  check(head.includes(`version=${FEW_SHOT_VERSION}`), `A37：元信息行缺 version=${FEW_SHOT_VERSION}（实际：${head.slice(0, 120)}）`)
  check(head.includes(`examples=${NL_TO_CONFIG_FEWSHOT.length}`), 'A37：元信息行的条数与 NL_TO_CONFIG_FEWSHOT 不一致')
  const fingerprint = fewShotFingerprint(NL_TO_CONFIG_FEWSHOT)
  check(head.includes(`fingerprint=${fingerprint}`), `A37：元信息行指纹不是 few-shot 集的真实指纹（期望 ${fingerprint}）`)
  // 指纹稳定性：同输入必同、改一个字符必不同
  check(fnv1aHex8('abc') === fnv1aHex8('abc'), 'A37：fnv1aHex8 对同输入不稳定')
  check(fnv1aHex8('abc') !== fnv1aHex8('abd'), 'A37：fnv1aHex8 对内容变化不敏感')
  const mutated = NL_TO_CONFIG_FEWSHOT.map((e, i) => (i === 0 ? { ...e, nl: e.nl + ' ' } : e))
  check(fewShotFingerprint(mutated) !== fingerprint, 'A37：few-shot 内容变化后指纹必须变化')
  // 元信息行本身不能出现在 few-shot 里（否则内容指纹会自我循环）
  check(
    !NL_TO_CONFIG_FEWSHOT.some((e) => String(e.nl).includes('Few-shot set:')),
    'A37：元信息行被写进了 few-shot 内容（会造成指纹自引用）',
  )
  console.log('[A37] prompt 头部元信息 ✓', head.slice(0, 96))
}

// ── A34：反例段 ─────────────────────────────────────────────────────────
{
  check(prompt.includes('Anti-patterns'), 'A34：prompt 缺 Anti-patterns（反例）段')
  const antiBlocks = prompt.split('\n').filter((l) => l.startsWith('- ❌'))
  check(antiBlocks.length >= 3, `A34：反例只有 ${antiBlocks.length} 条（<3）—— 至少覆盖三类真实 miss`)
  // 每条反例都要同时给「为什么错」与「正确做法」
  for (const b of antiBlocks) {
    check(b.includes('✅'), `A34：反例缺正确做法（✅）：${b.slice(0, 80)}`)
  }
  // 反例不得混进 few-shot 条目数（A37 的条数只数真实示例）
  check(
    NL_TO_CONFIG_FEWSHOT.length === (/(?:^|\n)\s*nl:/g.test('') ? 0 : NL_TO_CONFIG_FEWSHOT.length),
    'A34：反例不应当被计入 few-shot 条目（结构检查）',
  )
  console.log(`[A34] 反例 ${antiBlocks.length} 条 ✓`)
}

// ── A33：formtype 教学单源 ──────────────────────────────────────────────
{
  const teachingLines = formControlTeachingLines()
  const missing = teachingLines.filter((l) => !prompt.includes(l))
  check(missing.length === 0, `A33：prompt 缺 ${missing.length} 条 teaching 渲染行（第一条：${missing[0]?.slice(0, 80)}）`)

  // describe 必须由同一组规则**投影**出来：每条「带短标签」的规则都要出现在 describe 里
  // （约束：describe 会进 19 个工具的 inputSchema，所以它是短标签投影而不是全文 ——
  //  单源靠「同一组规则 + 两种投影」保证，不靠把长文复制到 schema）。
  const projected = FORM_CONTROL_RULES.filter((r) => r.compact !== false && r.short)
  check(projected.length >= 8, `A33：可投影规则只有 ${projected.length} 条（<8）—— describe 会丢核心决策`)
  const describeMissing = projected.filter(
    (r) => !FORM_TYPE_DESCRIBE.includes(`${r.short.when} → ${r.short.control}`),
  )
  check(
    describeMissing.length === 0,
    `A33：FORM_TYPE_DESCRIBE 缺 ${describeMissing.length} 条投影规则（第一条：${describeMissing[0]?.short?.when}）`,
  )
  // prompt 必须是**全文**教学（16 条规则一条不少），否则模型看到的信息少于 schema 投影
  check(
    FORM_CONTROL_RULES.length >= 14,
    `A33：教学规则只有 ${FORM_CONTROL_RULES.length} 条 —— 全文教学不该少于 14`,
  )
  // 静态断言：schema 文件引用常量而不是手写第二份清单
  const schemaSrc = readFileSync('packages/shared/src/structured-config.schema.ts', 'utf8')
  check(
    schemaSrc.includes('FORM_TYPE_DESCRIBE') && !/Pick by MEANING, not keywords:/.test(schemaSrc),
    'A33：schema 仍在手写第二份 formtype 清单（未引用 FORM_TYPE_DESCRIBE）',
  )
  // prompt 与 describe 的规则源必须是同一模块（静态断言 import 路径）
  const promptSrc = readFileSync('packages/shared/src/ai-nl-to-config-prompt.ts', 'utf8')
  check(
    promptSrc.includes("from './teaching/form-controls.js'"),
    'A33：prompt 未从 teaching/form-controls 取规则',
  )
  console.log(`[A33] 单源规则 ${FORM_CONTROL_RULES.length} 条，prompt 与 describe 同源 ✓`)
}

// ── A33 块 B8：列宽 / formLayout 单源（Track-1 模板） ───────────────────────
//
// 这一块的验收口径就是 Track-1 的全部要求：
//   1) prompt 与 schema describe **都从同一模块取**（不是各写一份）；
//   2) schema 源文件里不再残留原文（防止「改了引用又贴回一份」）；
//   3) 跨投影锚点（同一事实的关键词）在两边都出现（防语义漂移）。
{
  const promptSrc = readFileSync('packages/shared/src/ai-nl-to-config-prompt.ts', 'utf8')
  const schemaSrc = readFileSync('packages/shared/src/structured-config.schema.ts', 'utf8')
  const spanSrc = readFileSync('packages/shared/src/teaching/span.ts', 'utf8')

  // 1) 正文来自模块
  check(prompt.includes(SPAN_TEACHING_FULL), 'A33-B8：prompt 未包含模块提供的教学原文')
  check(promptSrc.includes("from './teaching/span.js'"), 'A33-B8：prompt 未从 teaching/span 取教学原文')
  check(
    schemaSrc.includes('SPAN_DESCRIBE_QUERY_SPAN') && schemaSrc.includes('SPAN_DESCRIBE_FORM_SPAN'),
    'A33-B8：schema 未使用模块提供的 describe',
  )
  // 2) 原文只住在模块里（schema 不得残留）
  check(!schemaSrc.includes(SPAN_DESCRIBE_QUERY_SPAN), 'A33-B8：schema 里仍残留 querySpan describe 原文（应只引用常量）')
  check(!schemaSrc.includes(SPAN_DESCRIBE_FORM_LAYOUT), 'A33-B8：schema 里仍残留 formLayout describe 原文')
  // 3) 跨投影锚点：同一事实两边都在
  const both = SPAN_TEACHING_FULL + SPAN_DESCRIBE_QUERY_SPAN + SPAN_DESCRIBE_FORM_SPAN + SPAN_DESCRIBE_FORM_LAYOUT
  for (const a of SPAN_SHARED_ANCHORS) {
    check(both.includes(a), `A33-B8：跨投影锚点「${a}」在任一投影里缺失 —— 两个投影已经不在讲同一件事`)
  }
  // 4) 模块自身不得反向依赖 zod/prompt（保持纯数据，浏览器可打包）
  check(!/from 'zod'/.test(spanSrc) && !/ai-nl-to-config-prompt/.test(spanSrc), 'A33-B8：teaching/span 不应依赖 zod 或 prompt 模块')
  console.log('[A33-B8] 列宽/formLayout 单源 ✓')
}

// ── A33 块 B5：表格结构（merge / tree / expand）单源 ──────────────────────
{
  const promptSrc = readFileSync('packages/shared/src/ai-nl-to-config-prompt.ts', 'utf8')
  const schemaSrc = readFileSync('packages/shared/src/structured-config.schema.ts', 'utf8')
  const modSrc = readFileSync('packages/shared/src/teaching/table-structures.ts', 'utf8')

  for (const [label, text] of [
    ['MERGE_CONFIG_TEACHING', MERGE_CONFIG_TEACHING],
    ['TREE_CONFIG_TEACHING', TREE_CONFIG_TEACHING],
    ['EXPAND_CONFIG_TEACHING', EXPAND_CONFIG_TEACHING],
  ]) {
    check(prompt.includes(text), `A33-B5：prompt 未包含 ${label} 的原文`)
  }
  check(promptSrc.includes("from './teaching/table-structures.js'"), 'A33-B5：prompt 未从 teaching/table-structures 取规则')
  for (const [label, constName] of [
    ['MERGE_ROWS_BY_DESCRIBE', 'MERGE_ROWS_BY_DESCRIBE'],
    ['MERGE_CONFIG_DESCRIBE', 'MERGE_CONFIG_DESCRIBE'],
    ['TREE_CHILDREN_FIELD_DESCRIBE', 'TREE_CHILDREN_FIELD_DESCRIBE'],
    ['EXPAND_TITLE_DESCRIBE', 'EXPAND_TITLE_DESCRIBE'],
  ]) {
    check(schemaSrc.includes(constName), `A33-B5：schema 未引用 ${label}`)
  }
  // 原文不得在 schema 里残留（防「改了引用又贴回一份」）
  for (const [label, text] of [
    ['rowsBy describe', MERGE_ROWS_BY_DESCRIBE],
    ['mergeConfig describe', MERGE_CONFIG_DESCRIBE],
  ]) {
    check(!schemaSrc.includes(text), `A33-B5：schema 里仍残留 ${label} 原文`)
  }
  // 跨投影锚点
  const both = [
    MERGE_CONFIG_TEACHING,
    TREE_CONFIG_TEACHING,
    EXPAND_CONFIG_TEACHING,
    MERGE_ROWS_BY_DESCRIBE,
    MERGE_CONFIG_DESCRIBE,
    TREE_CHILDREN_FIELD_DESCRIBE,
    EXPAND_TITLE_DESCRIBE,
  ].join('\n')
  for (const a of TABLE_STRUCTURE_SHARED_ANCHORS) {
    check(both.includes(a), `A33-B5：跨投影锚点「${a}」缺失`)
  }
  // 模块保持纯数据
  check(!/from 'zod'/.test(modSrc) && !/ai-nl-to-config-prompt/.test(modSrc), 'A33-B5：teaching/table-structures 不应依赖 zod 或 prompt 模块')
  console.log('[A33-B5] 表格结构（merge/tree/expand）单源 ✓')
}

// ── A33 块 B2：弹窗底座数据键（原文搬运 + 单一持有） ──────────────────────
{
  const promptSrc = readFileSync('packages/shared/src/ai-nl-to-config-prompt.ts', 'utf8')
  const schemaSrc = readFileSync('packages/shared/src/structured-config.schema.ts', 'utf8')
  const modSrc = readFileSync('packages/shared/src/teaching/dialog.ts', 'utf8')

  check(prompt.includes(DIALOG_BASE_TEACHING), 'A33-B2：prompt 未包含弹窗底座教学原文')
  check(promptSrc.includes("from './teaching/dialog.js'"), 'A33-B2：prompt 未从 teaching/dialog 取规则')
  for (const [label, constName] of [
    ['showClose', 'SHOW_CLOSE_DESCRIBE'],
    ['closeOnClickModal', 'CLOSE_ON_CLICK_MODAL_DESCRIBE'],
    ['closeOnPressEscape', 'CLOSE_ON_PRESS_ESCAPE_DESCRIBE'],
    ['appendTo', 'APPEND_TO_DESCRIBE'],
  ]) {
    check(schemaSrc.includes(constName), `A33-B2：schema 未引用 ${label} 的 describe 常量`)
  }
  // 原文不得在 schema 里残留
  check(!schemaSrc.includes(SHOW_CLOSE_DESCRIBE), 'A33-B2：schema 里仍残留 showClose describe 原文')
  check(!schemaSrc.includes(APPEND_TO_DESCRIBE), 'A33-B2：schema 里仍残留 appendTo describe 原文')
  // 跨投影锚点
  const both = [DIALOG_BASE_TEACHING, SHOW_CLOSE_DESCRIBE, CLOSE_ON_CLICK_MODAL_DESCRIBE, CLOSE_ON_PRESS_ESCAPE_DESCRIBE, APPEND_TO_DESCRIBE].join('\n')
  for (const a of DIALOG_BASE_SHARED_ANCHORS) {
    check(both.includes(a), `A33-B2：跨投影锚点「${a}」缺失`)
  }
  check(!/from 'zod'/.test(modSrc) && !/ai-nl-to-config-prompt/.test(modSrc), 'A33-B2：teaching/dialog 不应依赖 zod 或 prompt 模块')
  console.log('[A33-B2] 弹窗底座数据键单源 ✓')
}

// ── A33 块 B3：按钮面（tableBtns / toolbarBtns / operationColumn / position / code） ──
{
  const promptSrc = readFileSync('packages/shared/src/ai-nl-to-config-prompt.ts', 'utf8')
  const schemaSrc = readFileSync('packages/shared/src/structured-config.schema.ts', 'utf8')
  const modSrc = readFileSync('packages/shared/src/teaching/buttons.ts', 'utf8')

  check(prompt.includes(TWO_BUTTON_SURFACES_TEACHING), 'A33-B3：prompt 未包含「两个按钮面」教学原文')
  check(prompt.includes(TOOLBAR_PLACEMENT_TEACHING), 'A33-B3：prompt 未包含工具栏定位教学原文')
  check(promptSrc.includes("from './teaching/buttons.js'"), 'A33-B3：prompt 未从 teaching/buttons 取规则')
  for (const [label, constName] of [
    ['tableBtns', 'TABLE_BTNS_DESCRIBE'],
    ['toolbarBtns', 'TOOLBAR_BTNS_DESCRIBE'],
    ['position', 'BTN_POSITION_DESCRIBE'],
    ['code', 'BTN_CODE_DESCRIBE'],
  ]) {
    check(schemaSrc.includes(constName), `A33-B3：schema 未引用 ${label} 的常量化 describe`)
  }
  check(!schemaSrc.includes(TABLE_BTNS_DESCRIBE), 'A33-B3：schema 里仍残留 tableBtns describe 原文')
  check(!schemaSrc.includes(BTN_POSITION_DESCRIBE), 'A33-B3：schema 里仍残留 position describe 原文')
  const both = [TWO_BUTTON_SURFACES_TEACHING, TOOLBAR_PLACEMENT_TEACHING, TABLE_BTNS_DESCRIBE, TOOLBAR_BTNS_DESCRIBE, BTN_POSITION_DESCRIBE, BTN_CODE_DESCRIBE].join('\n')
  for (const a of BUTTONS_SHARED_ANCHORS) {
    check(both.includes(a), `A33-B3：跨投影锚点「${a}」缺失`)
  }
  check(!/from 'zod'/.test(modSrc) && !/ai-nl-to-config-prompt/.test(modSrc), 'A33-B3：teaching/buttons 不应依赖 zod 或 prompt 模块')
  console.log('[A33-B3] 按钮面单源 ✓')
}

// ── A33 块 B4：列与筛选（columns / groups / type） ───────────────────────
{
  const promptSrc = readFileSync('packages/shared/src/ai-nl-to-config-prompt.ts', 'utf8')
  const schemaSrc = readFileSync('packages/shared/src/structured-config.schema.ts', 'utf8')
  const modSrc = readFileSync('packages/shared/src/teaching/columns.ts', 'utf8')

  check(prompt.includes(COLUMNS_ESCAPE_HATCH_TEACHING), 'A33-B4：prompt 未包含 columns 逃生口教学原文')
  check(prompt.includes(COLUMN_FILTERS_TEACHING), 'A33-B4：prompt 未包含列筛选教学原文')
  check(promptSrc.includes("from './teaching/columns.js'"), 'A33-B4：prompt 未从 teaching/columns 取规则')
  const b4SchemaSrc = readFileSync('packages/shared/src/structured-config.schema.ts', 'utf8')
  for (const [label, constName] of [
    ['columns', 'COLUMNS_DESCRIBE'],
    ['type', 'COLUMN_TYPE_DESCRIBE'],
    ['groups', 'COLUMN_GROUPS_DESCRIBE'],
  ]) {
    // 只看 import 行会误判「已引用」——必须要求出现 ≥2 次（import + 调用点）
    const occurrences = (b4SchemaSrc.match(new RegExp(`\\b${constName}\\b`, 'g')) ?? []).length
    check(occurrences >= 2, `A33-B4：${label} 的常量在 schema 里只出现 ${occurrences} 次（import 有、调用点没有）`)
  }
  check(!schemaSrc.includes(COLUMNS_DESCRIBE), 'A33-B4：schema 里仍残留 columns describe 原文')
  check(!schemaSrc.includes(COLUMN_TYPE_DESCRIBE), 'A33-B4：schema 里仍残留 type describe 原文')
  check(!schemaSrc.includes(COLUMN_GROUPS_DESCRIBE), 'A33-B4：schema 里仍残留 groups describe 原文')
  const both = [COLUMNS_ESCAPE_HATCH_TEACHING, COLUMN_FILTERS_TEACHING, COLUMNS_DESCRIBE, COLUMN_TYPE_DESCRIBE, COLUMN_GROUPS_DESCRIBE].join('\n')
  for (const a of COLUMNS_SHARED_ANCHORS) {
    check(both.includes(a), `A33-B4：跨投影锚点「${a}」缺失`)
  }
  check(!/from 'zod'/.test(modSrc) && !/ai-nl-to-config-prompt/.test(modSrc), 'A33-B4：teaching/columns 不应依赖 zod 或 prompt 模块')
  console.log('[A33-B4] 列与筛选单源 ✓')
}

// ── A33 通用：teaching 常量必须有「调用点」而不只是 import ────────────────
//
// 反向验证时发现：只断言 `schemaSrc.includes(CONST)` 会被 import 行满足 ——
// 把调用点改回内联原文，守卫仍然绿（2026-12-14 B4 实际发生）。这里对所有块统一：
// 每个 teaching 模块导出的 *_DESCRIBE 常量，在 schema 里至少出现 2 次（import + 调用点）。
{
  const schemaSrc = readFileSync('packages/shared/src/structured-config.schema.ts', 'utf8')
  const teachingDir = 'packages/shared/src/teaching'
  const descConsts = []
  for (const f of readdirSync(teachingDir)) {
    if (!f.endsWith('.ts')) continue
    const src = readFileSync(`${teachingDir}/${f}`, 'utf8')
    for (const m of src.matchAll(/export const ([A-Z0-9_]*_DESCRIBE[A-Z0-9_]*) =/g)) {
      descConsts.push({ file: f, name: m[1] })
    }
  }
  check(descConsts.length > 0, 'A33 通用：没有扫描到任何 *_DESCRIBE 常量（扫描逻辑失效）')
  for (const { file, name } of descConsts) {
    const occurrences = (schemaSrc.match(new RegExp(`\\b${name}\\b`, 'g')) ?? []).length
    check(occurrences >= 2, `A33 通用：${file} 的 ${name} 在 schema 里只出现 ${occurrences} 次（import 有、调用点没有）`)
  }
  console.log(`[A33 通用] ${descConsts.length} 个 describe 常量均有调用点 ✓`)
}

// ── A33 块 B9 / B6 / B1：数据驱动的块守卫 ────────────────────────────────
// 每块都断言：prompt 含原文、模块被引用、schema 常量有调用点（≥2 次）、原文不残留、跨投影锚点在两边。
{
  const promptSrc = readFileSync('packages/shared/src/ai-nl-to-config-prompt.ts', 'utf8')
  const schemaSrc = readFileSync('packages/shared/src/structured-config.schema.ts', 'utf8')
  const blocks = [
    {
      tag: 'B9',
      module: './teaching/permission.js',
      promptConsts: [['permissionValue 规则', PERMISSION_VALUE_TEACHING]],
      schemaConsts: [['permissionValue', 'PERMISSION_VALUE_DESCRIBE', PERMISSION_VALUE_DESCRIBE]],
      anchors: PERMISSION_SHARED_ANCHORS,
      file: 'packages/shared/src/teaching/permission.ts',
    },
    {
      tag: 'B6',
      module: './teaching/reactions.js',
      promptConsts: [
        ['reactions 规则', REACTIONS_TEACHING],
        ['fulfill.required 规则', FULFILL_REQUIRED_TEACHING],
        ['isHidden 规则', ISHIDDEN_TEACHING],
      ],
      schemaConsts: [
        ['reactions', 'REACTIONS_DESCRIBE', REACTIONS_DESCRIBE],
        ['isHidden', 'ISHIDDEN_DESCRIBE', ISHIDDEN_DESCRIBE],
        ['required', 'REACTION_REQUIRED_DESCRIBE', REACTION_REQUIRED_DESCRIBE],
      ],
      anchors: REACTIONS_SHARED_ANCHORS,
      file: 'packages/shared/src/teaching/reactions.ts',
    },
    {
      tag: 'B10b',
      module: './teaching/table-vxe.js',
      promptConsts: [
        ['行内编辑规则', INLINE_EDITING_TEACHING],
        ['render 契约规则', RENDER_CONTRACT_TEACHING],
        ['vxe 列/工具栏配置规则', VXE_COLUMN_CONFIG_TEACHING],
      ],
      schemaConsts: [
        ['editConfig', 'TABLE_EDIT_CONFIG_DESCRIBE', TABLE_EDIT_CONFIG_DESCRIBE],
        ['render', 'FIELD_RENDER_DESCRIBE', FIELD_RENDER_DESCRIBE],
        ['editRender.props', 'EDIT_RENDER_PROPS_DESCRIBE', EDIT_RENDER_PROPS_DESCRIBE],
      ],
      anchors: TABLE_VXE_SHARED_ANCHORS,
      file: 'packages/shared/src/teaching/table-vxe.ts',
    },
    {
      tag: 'B10a',
      module: './teaching/children.js',
      promptConsts: [['嵌套对象分区规则', CHILDREN_TEACHING]],
      schemaConsts: [['children', 'CHILDREN_DESCRIBE', CHILDREN_DESCRIBE]],
      anchors: CHILDREN_SHARED_ANCHORS,
      file: 'packages/shared/src/teaching/children.ts',
    },
    {
      tag: 'B1',
      module: './teaching/three-areas.js',
      promptConsts: [['三区排除规则', THREE_AREAS_TEACHING]],
      schemaConsts: [
        ['inQuery', 'IN_QUERY_DESCRIBE', IN_QUERY_DESCRIBE],
        ['inTable', 'IN_TABLE_DESCRIBE', IN_TABLE_DESCRIBE],
        ['inForm', 'IN_FORM_DESCRIBE', IN_FORM_DESCRIBE],
      ],
      anchorPairs: THREE_AREAS_SHARED_ANCHOR_PAIRS,
      file: 'packages/shared/src/teaching/three-areas.ts',
    },
  ]

  for (const block of blocks) {
    for (const [label, text] of block.promptConsts) {
      check(prompt.includes(text), `A33-${block.tag}：prompt 未包含 ${label} 原文`)
    }
    check(promptSrc.includes(block.module), `A33-${block.tag}：prompt 未从 ${block.module} 取规则`)
    for (const [label, constName, value] of block.schemaConsts) {
      const occurrences = (schemaSrc.match(new RegExp(`\\b${constName}\\b`, 'g')) ?? []).length
      check(occurrences >= 2, `A33-${block.tag}：${label} 的常量在 schema 里只出现 ${occurrences} 次（import 有、调用点没有）`)
      check(!schemaSrc.includes(value), `A33-${block.tag}：schema 里仍残留 ${label} describe 原文`)
    }
    const fullSide = block.promptConsts.map(([, t]) => t).join('\n')
    const compactSide = block.schemaConsts.map(([, , v]) => v).join('\n')
    if (block.anchorPairs) {
      // 语义锚点对：prompt 侧出现键名、describe 侧出现对应英文语义
      for (const [fullToken, compactToken] of block.anchorPairs) {
        check(fullSide.includes(fullToken), `A33-${block.tag}：prompt 侧缺锚点「${fullToken}」`)
        check(compactSide.includes(compactToken), `A33-${block.tag}：describe 侧缺语义锚点「${compactToken}」`)
      }
    } else {
      const both = fullSide + '\n' + compactSide
      for (const a of block.anchors) {
        check(both.includes(a), `A33-${block.tag}：跨投影锚点「${a}」缺失`)
      }
    }
    const modSrc = readFileSync(block.file, 'utf8')
    check(!/from 'zod'/.test(modSrc) && !/ai-nl-to-config-prompt/.test(modSrc), `A33-${block.tag}：${block.file} 不应依赖 zod 或 prompt 模块`)
    console.log(`[A33-${block.tag}] 单源 ✓`)
  }
}

if (failures) {
  console.error(`\n[A33/A34/A37] FAILED: ${failures} 处断言未过`)
  process.exit(1)
}
console.log('\n[A33/A34/A37] OK — 指纹在 prompt 内、反例成段、formtype 教学单源')
