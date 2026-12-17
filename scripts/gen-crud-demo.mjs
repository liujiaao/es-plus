#!/usr/bin/env node
/**
 * `/demos/crud` 的构建期生成器 —— 把「一份配置 → 能跑、能审、能改、能验、三端可运行」的
 * 证据全部**真实算出来**并冻结到 `docs/demos/crud/`（页面只读这些产物，不手抄）。
 *
 *   node scripts/gen-crud-demo.mjs            # 生成 / 覆盖产物
 *   node scripts/gen-crud-demo.mjs --check    # 只校验新鲜度（重算后逐字节比对，不写盘）
 *
 * ## 真源与产物
 *
 *   手写输入（`sources/`）：
 *     - intent.json           generate_scene({scene:'crud'}) 的意图表（手写，非模型产物）
 *     - minimal.config.json   最小 StructuredCrudConfig（手写；验证零告警、零自动修复）
 *     - users.data.json       本地 mock 的 14 条用户数据
 *     - patch.json            「补 $id → rename prop」的字段与目标名
 *
 *   真实函数 / MCP 工具 handler（见 provenance.json 的 toolCalls / crossChecks）：
 *     - detect_project_target   用 es-plus-docs/package.json 实测目标端
 *     - generate_scene          → artifact@3 信封（files / config / fingerprint）+ host 块
 *     - generateFromConfig      → CrudPageSchema（实跑区与 Page.vue/schema.ts 的同一份产物）
 *     - read_page               → 从 schema.ts 回读 config + CrudPageIR（es-plus.crud@4）
 *     - patch_config / applyConfigPatch → 补 $id、rename、stale-base、no-change（含 diff/哈希）
 *     - verify_artifact / verifyArtifact → pass、改后重生成 pass、compileLog 失败样例
 *     - transitionHostState     → draft→validated→generated→read→patched→verified
 *
 *   AI 来路不是模型产物：`configs/ai-origin.json` 原样取自 `docs/cases/generated/employee-roster.config.json`
 *   （origin=ai，冻结配置可重放）；purchase-approval 的「不可重放」原因取自 `docs/cases/ai-cases.json`。
 *
 * ## 纪律
 *
 * - **不写盘语义**：patch 只返回新 config + diff；本脚本把结果冻结为证据，但不改 `configs/full.json`
 *   或任何源码文件；改后的配置单独存 `patch/renamed.config.json`。
 * - **不手抄**：页面展示的哈希、行数、diff、verify 结果都来自这里生成的文件；`--check` 重算比对。
 * - **确定性**：不写时间戳 / 机器路径；同一输入重复运行逐字节相同（generate_scene 也跑两次对账）。
 * - 生成器自己带断言：任何一步与预期不符（例如 rename 没进 fieldDiff.renamed、verify 没通过）
 *   直接非零退出 —— 不允许「生成一份看起来像证据的 JSON」。
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { build } from 'esbuild'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')
const DEMO = join(ROOT, 'docs', 'demos', 'crud')
const SOURCES = join(DEMO, 'sources')
const CHECK = process.argv.includes('--check')

// 打包后的 shared 会按自身位置找 schemas/；显式指到仓库里的真实目录，避免一条与结果无关的 stderr 噪音。
process.env.ESPLUS_SCHEMAS_DIR = join(ROOT, 'packages', 'shared', 'schemas')

const rel = (abs) => relative(ROOT, abs).replace(/\\/g, '/')
const toLF = (text) => String(text).replace(/\r\n?/g, '\n')
const sha256 = (text) => createHash('sha256').update(toLF(text), 'utf8').digest('hex')
const bytesOf = (text) => Buffer.byteLength(toLF(text), 'utf8')
const lineCount = (text) => toLF(text).replace(/\n$/, '').split('\n').length
const json = (value) => JSON.stringify(value, null, 2) + '\n'

const readJson = (abs) => JSON.parse(readFileSync(abs, 'utf8'))
const readText = (abs) => toLF(readFileSync(abs, 'utf8'))

function failBuild(message) {
  throw new Error(message)
}
function must(condition, message) {
  if (!condition) failBuild(message)
}
function withoutConfig(result) {
  const { config: _config, ...rest } = result
  return rest
}
function fileSummary(files) {
  return files.map((f) => ({
    path: f.path,
    language: f.language ?? (f.path.endsWith('.vue') ? 'vue' : 'typescript'),
    bytes: bytesOf(f.code),
    lines: lineCount(f.code),
    sha256: sha256(f.code),
  }))
}

/** 生成物清单（写盘前收集；--check 用它逐字节比对，并检查遗留的旧产物）。 */
const outputs = new Map()
function emit(relPath, content) {
  outputs.set(relPath, toLF(content))
}
const output = (relPath, value) => emit(relPath, json(value))

async function loadRuntime() {
  const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-crud-demo-'))
  const entry = join(tmp, 'entry.ts')
  writeFileSync(
    entry,
    [
      "export { generateFromConfig, prepareConfig, buildSemanticWarnings, applyConfigPatch, configHash, crudIrFromConfig, emitSceneArtifact } from '../../packages/shared/src/index.ts'",
      "export { registerTools } from '../../packages/mcp-server/src/tools/index.ts'",
      "export { SCENE_INTENT_SCHEMAS } from '../../packages/mcp-server/src/tools/generate-scene.ts'",
      "export { verifyArtifact, transitionHostState, HOST_STATES, HOST_PROTOCOL_CONTRACT } from '../../packages/mcp-server/src/host-protocol.ts'",
      "export { buildReadPageResult } from '../../packages/mcp-server/src/tools/read-page.ts'",
    ].join('\n'),
    'utf8',
  )
  const outfile = join(tmp, 'runtime.mjs')
  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    outfile,
    platform: 'node',
    logLevel: 'silent',
    alias: { '@es-plus/shared': join(ROOT, 'packages', 'shared', 'src', 'index.ts') },
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module';const require = __createRequire(import.meta.url);",
    },
  })
  const mod = await import(pathToFileURL(outfile).href)
  return { mod, cleanup: () => rmSync(tmp, { recursive: true, force: true }) }
}

function makeMockModule(users) {
  const initial = JSON.stringify(users, null, 2)
  return `/**
 * 「用户管理」演示页的本地 mock 后端 —— 由 scripts/gen-crud-demo.mjs 生成，禁止手改。
 *
 * 边界：只在本页内存里模拟，不发真实网络请求、不连真实后端；刷新页面后数据恢复为
 * sources/users.data.json 的 ${users.length} 条初始记录。真实项目里：
 *   - createHttpRequest 换成你的 axios / fetch（或全局 httpRequest）；
 *   - handleDialogConfirm / handleRowAction 换成你的保存 / 删除接口；
 *   - 分页与筛选参数按你后端的字段名适配（这里用 es-table 默认响应键 rows / records）。
 */
const INITIAL = ${initial}

let DB = INITIAL.map((row) => ({ ...row }))
let nextId = DB.reduce((max, row) => Math.max(max, row.id), 0) + 1

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** es-table 请求契约：{ pageNo, pageSize, formParams } → { rows, records, pageNo, pageSize }。 */
export function createHttpRequest({ delay = 140 } = {}) {
  return async (params = {}) => {
    const { formParams = {} } = params
    const pageNo = Number(params.pageNo || params.pageIndex || 1)
    const pageSize = Number(params.pageSize || 8)
    if (delay) await sleep(delay)
    const name = String(formParams.name || '').trim()
    const dept = String(formParams.dept || '').trim()
    const status = formParams.status
    const rows = DB.filter((row) => {
      if (name && !row.name.includes(name)) return false
      if (dept && row.dept !== dept) return false
      if (status !== undefined && status !== '' && status !== null && Number(row.status) !== Number(status)) return false
      return true
    })
    const start = (pageNo - 1) * pageSize
    return {
      rows: rows.slice(start, start + pageSize).map((row) => ({ ...row })),
      records: rows.length,
      pageNo,
      pageSize,
    }
  }
}

/** 弹窗确认：add 新建、edit 原地更新（用打开弹窗时的 row 定位）；返回提示文案。 */
export function handleDialogConfirm(key, data = {}, openedRow) {
  if (key === 'add') {
    const record = {
      id: nextId++,
      name: data.name || '-',
      dept: data.dept || '',
      // 没选状态时按「在职」入库：0 是合法取值，不能把空值当 0。
      status: data.status === undefined || data.status === null || data.status === '' ? 1 : Number(data.status),
      phone: data.phone || '-',
      createTime: new Date().toISOString().slice(0, 10),
    }
    DB.unshift(record)
    return \`已新增：\${record.name}（\${record.dept}）\`
  }
  if (key === 'edit') {
    const id = Number(openedRow?.id ?? data.id)
    const target = DB.find((item) => item.id === id)
    if (!target) return null
    Object.assign(target, {
      name: data.name ?? target.name,
      dept: data.dept ?? target.dept,
      status: data.status === undefined || data.status === null || data.status === '' ? target.status : Number(data.status),
      phone: data.phone ?? target.phone,
    })
    return \`已保存：\${target.name}（\${target.dept}）\`
  }
  return null
}

/** 行 / 工具栏按钮副作用：本页只有「删除」会改内存数据；导出由宿主读 listUsers() 生成 CSV。 */
export function handleRowAction(key, row) {
  if (key === 'delete') {
    const id = Number(row?.id)
    const index = DB.findIndex((item) => item.id === id)
    if (index === -1) return null
    const [removed] = DB.splice(index, 1)
    return \`已删除：\${removed.name}（\${removed.dept}）\`
  }
  return null
}

/** 当前内存快照（导出 / 调试用）。 */
export function listUsers() {
  return DB.map((row) => ({ ...row }))
}

/** 将用户行导出为 CSV（带 BOM，Excel 直接打开不乱码）。 */
export function toCsv(rows = DB) {
  const header = ['姓名', '部门', '状态', '手机号', '创建时间']
  const body = rows.map((row) => [
    row.name,
    row.dept,
    Number(row.status) === 1 ? '在职' : '离职',
    row.phone,
    row.createTime,
  ])
  const quote = (cell) => \`"\${String(cell ?? '').replace(/"/g, '""')}"\`
  return '\\uFEFF' + [header, ...body].map((cols) => cols.map(quote).join(',')).join('\\n')
}
`
}

async function main() {
  const { mod, cleanup } = await loadRuntime()
  try {
    const tools = {}
    mod.registerTools(
      {
        tool(name, _description, _shape, handler) {
          tools[name] = { handler }
        },
        resource() {},
      },
      'full',
    )
    for (const name of ['detect_project_target', 'generate_scene', 'read_page', 'patch_config', 'verify_artifact']) {
      must(typeof tools[name]?.handler === 'function', `MCP 工具未注册：${name}`)
    }
    const call = async (name, args) => tools[name].handler(args)

    const crossChecks = []
    const cross = (name, ok) => {
      crossChecks.push({ name, ok: Boolean(ok) })
      must(ok, `交叉校验失败：${name}`)
    }

    // ── 0. 手写输入 ────────────────────────────────────────────────────────
    const intent = readJson(join(SOURCES, 'intent.json'))
    const minimalSource = readJson(join(SOURCES, 'minimal.config.json'))
    const users = readJson(join(SOURCES, 'users.data.json'))
    const patchSpec = readJson(join(SOURCES, 'patch.json'))
    must(Array.isArray(users) && users.length > 0, 'sources/users.data.json 为空')
    must(users.length > 8, 'mock 数据需要超过一页（pageSize=8）才能验证翻页')

    // ── 1. detect_project_target（真实 handler；读 es-plus-docs/package.json） ──
    const docsPkgPath = join(ROOT, 'es-plus-docs', 'package.json')
    const detectRes = await call('detect_project_target', { packageJson: readFileSync(docsPkgPath, 'utf8') })
    must(!detectRes.isError, 'detect_project_target 失败')
    const detectText = detectRes.content[0].text
    const detectMatch = /Detected target: (\w+) \(confidence: (\w+)\)/.exec(detectText)
    must(detectMatch, 'detect_project_target 输出无法解析')
    const detectOutcome = { target: detectMatch[1], confidence: detectMatch[2] }

    // ── 2. generate_scene（真实 MCP handler）→ artifact@3 + host ─────────────
    const genRes = await call('generate_scene', { scene: 'crud', intent })
    must(!genRes.isError, `generate_scene 失败：${String(genRes.content?.[0]?.text).slice(0, 200)}`)
    must(genRes.structuredContent, 'generate_scene 成功响应缺少 structuredContent')
    const structured = genRes.structuredContent
    const host = structured.host
    must(host && host.contract === 'esplus.host@1', '成功信封缺少 host 块（esplus.host@1）')
    const envelope = { ...structured }
    delete envelope.host

    // 与 shared 纯函数对账；同输入再跑一次证明确定性。
    // generate_scene 的 intent schema 会给缺省键填默认值、并按 schema 键序重排 surface 字段；
    // 直接调 shared 函数时用同一份「过 Zod」的 intent，才能做逐字节对账。
    const parsedIntent = mod.SCENE_INTENT_SCHEMAS.crud.parse(intent)
    const direct = mod.emitSceneArtifact({ scene: 'crud', intent: parsedIntent })
    cross('generate_scene 信封 ≡ emitSceneArtifact（fingerprint / files / config / warnings）', Boolean(direct.envelope) && direct.envelope.fingerprint === envelope.fingerprint && JSON.stringify(direct.envelope.files) === JSON.stringify(envelope.files) && JSON.stringify(direct.envelope.config) === JSON.stringify(envelope.config) && JSON.stringify(direct.envelope.warnings) === JSON.stringify(envelope.warnings))
    cross('generate_scene 文本 ≡ emitSceneArtifact 文本', direct.text === genRes.content[0].text)
    const genRes2 = await call('generate_scene', { scene: 'crud', intent })
    cross('generate_scene 两次调用 fingerprint 相同', genRes2.structuredContent?.fingerprint === envelope.fingerprint)
    cross('generate_scene 两次调用 host 相同', JSON.stringify(genRes2.structuredContent?.host) === JSON.stringify(host))
    cross('artifact@3 且文件为 schema.ts + Page.vue', envelope.contract === 'es-plus.artifact@3' && envelope.files?.length === 2 && envelope.files.some((f) => f.path === 'schema.ts') && envelope.files.some((f) => f.path === 'Page.vue'))

    const pageFile = envelope.files.find((f) => f.path === 'Page.vue')
    const schemaFile = envelope.files.find((f) => f.path === 'schema.ts')
    const fullConfig = envelope.config
    const fullHash = mod.configHash(fullConfig)

    // 从 config 复跑 generateFromConfig：结果必须与信封 files 逐字节相同（复跑证据）
    const regen0 = mod.generateFromConfig({ ...fullConfig, mode: 'schema' })
    cross('generateFromConfig(envelope.config, schema) 逐字节复现 Page.vue / schema.ts', regen0.code === schemaFile.code && regen0.wrapperCode === pageFile.code)
    cross('完整配置 generateFromConfig 零告警', Array.isArray(regen0.warnings) && regen0.warnings.length === 0)
    cross('generateFromConfig 附带的 IR 与 crudIrFromConfig 同源', JSON.stringify(regen0.ir) === JSON.stringify(mod.crudIrFromConfig(fullConfig).ir))

    // ── 3. read_page（真实 handler）→ 回读 config + CrudPageIR ────────────────
    const readRes = await call('read_page', { code: schemaFile.code, label: 'schema.ts', ir: true })
    must(!readRes.isError, 'read_page 失败')
    const readHandlerText = readRes.content[0].text
    const read = mod.buildReadPageResult({ code: schemaFile.code, label: 'schema.ts' })
    must(read.ok === true, 'buildReadPageResult 失败')
    cross('read_page handler 输出含 CrudPageIR 段', readHandlerText.includes('## CrudPageIR（es-plus.crud@4）'))
    cross('read_page 回读 config 哈希 ≡ 完整配置哈希', mod.configHash(read.config) === fullHash)
    cross('read_page 回读逐键无损（lossy / surfacesLossy 均为空）', read.lossy.length === 0 && read.surfacesLossy.length === 0)
    cross('read_page 的 IR ≡ crudIrFromConfig(config).ir', isDeepStrictEqual(read.ir, mod.crudIrFromConfig(fullConfig).ir))

    // ── 4. 字段矩阵（从真实 config + 数据算出） ──────────────────────────────
    const dialogs = fullConfig.dialogs ?? {}
    const fieldMatrix = {
      $comment: '由 scripts/gen-crud-demo.mjs 从 configs/full.json（generate_scene 的 envelope.config）与 mock 数据计算；禁止手改。',
      config: 'configs/full.json',
      configHash: fullHash,
      fields: (fullConfig.fields ?? []).map((field) => {
        const inDialogs = Object.entries(dialogs)
          .filter(([, dlg]) => (dlg.formItems ?? []).some((item) => item.prop === field.prop))
          .map(([key]) => key)
        const requiredInDialog = Object.values(dialogs).some((dlg) =>
          (dlg.formItems ?? []).some((item) => item.prop === field.prop && item.required === true),
        )
        return {
          prop: field.prop,
          label: field.label,
          formtype: field.formtype,
          required: field.required === true || requiredInDialog,
          inQuery: field.inQuery === true,
          inTable: field.inTable === true,
          inForm: field.inForm === true,
          inDialogs,
        }
      }),
      stats: {
        fields: (fullConfig.fields ?? []).length,
        queryFields: (fullConfig.fields ?? []).filter((f) => f.inQuery === true).length,
        tableColumns: (fullConfig.fields ?? []).filter((f) => f.inTable === true).length,
        formFields: (fullConfig.fields ?? []).filter((f) => f.inForm === true).length,
        dialogs: Object.keys(dialogs),
        actions: fullConfig.actions ?? [],
        pageSize: fullConfig.pagination?.pageSize ?? null,
        mockRows: users.length,
      },
      note: '表单面到「弹窗」的映射来自 config.dialogs[*].formItems；运行时按钮由 actions 派生（本页 config 未显式声明 toolbarBtns / operationColumn）。',
    }

    // ── 5. 最小配置验证（真实 generateFromConfig；必须零告警、零修复） ─────────
    const prepared = mod.prepareConfig(minimalSource)
    must(prepared.validation.valid === true, `最小配置校验失败：${prepared.validation.errors.join('; ')}`)
    must(prepared.changes.length === 0, `最小配置触发了自动归一/修复（最小配置应显式写全）：${prepared.changes.join('; ')}`)
    const minimalGen = mod.generateFromConfig(minimalSource)
    const minimalWarnings = [...(prepared.validation.warnings ?? []), ...minimalGen.warnings, ...mod.buildSemanticWarnings(minimalSource)]
    must(minimalWarnings.length === 0, `最小配置产生告警：${minimalWarnings.join('; ')}`)
    const minimalHash = mod.configHash(minimalSource)
    const minimalCheck = {
      $comment: '由 scripts/gen-crud-demo.mjs 用真实 prepareConfig + generateFromConfig 算出；禁止手改。',
      config: 'configs/minimal.json',
      configHash: minimalHash,
      prepared: {
        valid: prepared.validation.valid,
        errors: [...prepared.validation.errors],
        warnings: [...(prepared.validation.warnings ?? [])],
        changes: [...prepared.changes],
      },
      generateFromConfig: {
        warnings: [...minimalGen.warnings],
        semanticWarnings: [...mod.buildSemanticWarnings(minimalSource)],
        schema: {
          formItems: (minimalGen.schema?.formItems ?? []).length,
          columns: (minimalGen.schema?.columns ?? []).length,
          dialogs: Object.keys(minimalGen.schema?.dialogs ?? {}),
          actions: minimalGen.schema?.actions ?? [],
        },
        schemaLines: lineCount(minimalGen.code),
        pageLines: lineCount(minimalGen.wrapperCode ?? ''),
      },
      note: '最小配置走的是 StructuredCrudConfig 高级入口（不是 intent）；dialog formItems 显式写全，避免自动归一/修复。',
    }

    // ── 6. 改一次：补 $id → rename prop（真实 patch_config + applyConfigPatch） ─
    const baseField = fullConfig.fields.find((f) => f.prop === patchSpec.field)
    must(baseField, `patch.json 的 field="${patchSpec.field}" 不在完整配置 fields 里`)
    const fieldIndex = fullConfig.fields.indexOf(baseField)

    const step1Ops = [{ op: 'add', path: `/config/fields/${fieldIndex}/$id`, value: patchSpec.id }]
    const p1Res = await call('patch_config', { config: fullConfig, ops: step1Ops, baseHash: fullHash })
    must(!p1Res.isError, `补 $id 补丁被拒绝：${p1Res.content?.[0]?.text}`)
    const p1 = JSON.parse(p1Res.content[0].text)
    const p1Direct = mod.applyConfigPatch(fullConfig, step1Ops, { baseHash: fullHash })
    cross('patch_config（补 $id）≡ applyConfigPatch', isDeepStrictEqual(p1, p1Direct))
    must(p1.status === 'applied', `补 $id 状态应为 applied（实际 ${p1.status}）`)
    must(p1.appliedOps === step1Ops.length, '补 $id 的 appliedOps 不一致')
    must(JSON.stringify(p1.changedRegions) === JSON.stringify(['fields']), `补 $id 只应改 fields 区域（实际 ${JSON.stringify(p1.changedRegions)}）`)
    must(p1.nextHash && p1.nextHash !== p1.baseHash, '补 $id 后 nextHash 应变化')
    const cfg1 = p1.config
    must(mod.configHash(cfg1) === p1.nextHash, '补 $id 后的 config 哈希与 nextHash 不一致')

    const step2Ops = [{ op: 'replace', path: `/config/fields/${fieldIndex}/prop`, value: patchSpec.toProp }]
    for (const [key, dlg] of Object.entries(cfg1.dialogs ?? {})) {
      ;(dlg.formItems ?? []).forEach((item, index) => {
        if (item.prop === patchSpec.field) {
          step2Ops.push({ op: 'replace', path: `/config/dialogs/${key}/formItems/${index}/prop`, value: patchSpec.toProp })
        }
      })
    }
    must(step2Ops.length >= 3, 'rename 补丁应同时改 fields 与弹窗表单（否则改名后弹窗仍是旧 prop）')

    const p2Res = await call('patch_config', { config: cfg1, ops: step2Ops, baseHash: p1.nextHash })
    must(!p2Res.isError, `rename 补丁被拒绝：${p2Res.content?.[0]?.text}`)
    const p2 = JSON.parse(p2Res.content[0].text)
    const p2Direct = mod.applyConfigPatch(cfg1, step2Ops, { baseHash: p1.nextHash })
    cross('patch_config（rename）≡ applyConfigPatch', isDeepStrictEqual(p2, p2Direct))
    must(p2.status === 'applied', `rename 状态应为 applied（实际 ${p2.status}）`)
    must(p2.fieldDiff?.renamed?.length === 1, `rename 应进入 fieldDiff.renamed（实际 ${JSON.stringify(p2.fieldDiff)}）`)
    const rename = p2.fieldDiff.renamed[0]
    must(rename.$id === patchSpec.id && rename.from === patchSpec.field && rename.to === patchSpec.toProp, 'fieldDiff.renamed 内容与 patch.json 不一致')
    must(p2.fieldDiff.added.length === 0 && p2.fieldDiff.removed.length === 0 && p2.fieldDiff.changed.length === 0, '按 $id 匹配的 rename 不应同时报 added / removed / changed')
    must(p2.changedRegions.includes('fields') && p2.changedRegions.includes('dialogs'), `rename 应同时改 fields + dialogs（实际 ${JSON.stringify(p2.changedRegions)}）`)
    must(p2.appliedOps === step2Ops.length, 'rename 的 appliedOps 不一致')
    const cfg2 = p2.config
    must(mod.configHash(cfg2) === p2.nextHash, 'rename 后的 config 哈希与 nextHash 不一致')

    // stale-base：拿「上一版（补 $id 之前）」的哈希打 rename 补丁 → 必须拒绝且不返回 config
    const staleRes = await call('patch_config', { config: cfg1, ops: step2Ops, baseHash: fullHash })
    must(staleRes.isError === true, 'stale-base 应以 isError 返回')
    const stale = JSON.parse(staleRes.content[0].text)
    const staleDirect = mod.applyConfigPatch(cfg1, step2Ops, { baseHash: fullHash })
    cross('patch_config（stale-base）≡ applyConfigPatch', isDeepStrictEqual(stale, staleDirect))
    must(stale.status === 'rejected' && stale.error?.code === 'stale-base', `stale-base 判定错误：${JSON.stringify(stale.error)}`)
    must(stale.config === undefined, 'stale-base 不允许返回 config')
    must(stale.baseHash === p1.nextHash, 'stale-base 的 baseHash 应为当前配置哈希')

    // no-change：同一份 rename 补丁在改完的配置上重放（baseHash = nextHash）→ 幂等
    const ncRes = await call('patch_config', { config: cfg2, ops: step2Ops, baseHash: p2.nextHash })
    must(!ncRes.isError, 'no-change 补丁被误判为错误')
    const nc = JSON.parse(ncRes.content[0].text)
    const ncDirect = mod.applyConfigPatch(cfg2, step2Ops, { baseHash: p2.nextHash })
    cross('patch_config（no-change）≡ applyConfigPatch', isDeepStrictEqual(nc, ncDirect))
    must(nc.status === 'no-change' && nc.nextHash === nc.baseHash && nc.nextHash === p2.nextHash, 'no-change 语义错误（nextHash 应等于 baseHash）')
    must(nc.appliedOps === 0 && nc.changedRegions.length === 0, 'no-change 不应产生改动')
    must(JSON.stringify(nc.fieldDiff) === JSON.stringify({ added: [], removed: [], changed: [], renamed: [] }), 'no-change 的 fieldDiff 应为空')

    // 改完重新生成 → verify：rename 必须在字段/列/弹窗三面一致，IR 带上 $id
    const regen1 = mod.generateFromConfig({ ...cfg2, mode: 'schema' })
    must(regen1.warnings.length === 0, `rename 后重新生成有告警：${regen1.warnings.join('; ')}`)
    const regenColumns = (regen1.schema?.columns ?? []).map((c) => c.prop)
    must(regenColumns.includes(patchSpec.toProp) && !regenColumns.includes(patchSpec.field), `rename 后列未更新：${JSON.stringify(regenColumns)}`)
    const regenDialogs = Object.fromEntries(Object.entries(regen1.schema?.dialogs ?? {}).map(([key, dlg]) => [key, (dlg.formItems ?? []).map((f) => f.prop)]))
    for (const [key, props] of Object.entries(regenDialogs)) {
      must(props.includes(patchSpec.toProp) && !props.includes(patchSpec.field), `rename 后弹窗 ${key} 表单未更新：${JSON.stringify(props)}`)
    }
    const regenIrField = (regen1.ir?.fields ?? []).find((f) => f.prop === patchSpec.toProp)
    must(regenIrField && regenIrField.$id === patchSpec.id, `rename 后 IR 未带上 $id（${JSON.stringify(regenIrField)}）`)

    // ── 7. verify_artifact（真实 handler）—— pass / 改后 pass / compileLog fail ─
    const verifyInputFiles = envelope.files.map(({ path, code }) => ({ path, code }))
    const verifyArgs = { target: host.verify?.target ?? envelope.target, mode: host.verify?.mode ?? envelope.mode }
    const passRes = await call('verify_artifact', { files: verifyInputFiles, ...verifyArgs })
    const pass = JSON.parse(passRes.content[0].text)
    const passDirect = mod.verifyArtifact({ files: verifyInputFiles, ...verifyArgs })
    cross('verify_artifact（pass）≡ verifyArtifact', isDeepStrictEqual(pass, passDirect))
    must(pass.passed === true && pass.failures.length === 0, `生成的产物未通过 verify_artifact：${pass.failures?.join('; ')}`)
    must(pass.checks.some((c) => c.id === 'files.safePath' && c.ok) && pass.checks.some((c) => c.id === 'vue.shape' && c.ok), 'verify 检查项缺少 files.safePath / vue.shape')

    const afterPatchFiles = [{ path: 'schema.ts', code: regen1.code }, { path: 'Page.vue', code: regen1.wrapperCode }]
    const afterPatchRes = await call('verify_artifact', { files: afterPatchFiles, ...verifyArgs })
    const afterPatch = JSON.parse(afterPatchRes.content[0].text)
    const afterPatchDirect = mod.verifyArtifact({ files: afterPatchFiles, ...verifyArgs })
    cross('verify_artifact（改后重生成）≡ verifyArtifact', isDeepStrictEqual(afterPatch, afterPatchDirect))
    must(afterPatch.passed === true && afterPatch.failures.length === 0, `改后重生成的产物未通过 verify_artifact：${afterPatch.failures?.join('; ')}`)

    // 失败样例：宿主把真实的编译错误作为 compileLog 传入（构造样例，不是本页产物真的编译失败）
    const compileLog = `src/schema.ts(42,15): error TS2304: Cannot find name '${fullConfig.name}Row'.`
    const failRes = await call('verify_artifact', { files: verifyInputFiles, compileLog, ...verifyArgs })
    const failResult = JSON.parse(failRes.content[0].text)
    const failDirect = mod.verifyArtifact({ files: verifyInputFiles, compileLog, ...verifyArgs })
    cross('verify_artifact（compileLog 失败样例）≡ verifyArtifact', isDeepStrictEqual(failResult, failDirect))
    must(failResult.passed === false && failResult.failures.some((f) => f.startsWith('compileLog.clean:')), 'compileLog 失败样例未被判失败')
    must(failResult.checks.find((c) => c.id === 'compileLog.clean')?.ok === false, 'compileLog.clean 检查项应为 false')

    // ── 8. host 状态机（真实 transitionHostState） ───────────────────────────
    const transitions = [
      ['validate', 'draft', 'validated'],
      ['generate', 'validated', 'generated'],
      ['read', 'generated', 'read'],
      ['patch', 'read', 'patched'],
      ['verify', 'patched', 'verified'],
    ]
    const trail = []
    let state = 'draft'
    for (const [action, from, expected] of transitions) {
      must(state === from, `状态机顺序错误：期望从 ${from} 出发，实际 ${state}`)
      const next = mod.transitionHostState(state, action)
      must(next === expected, `transitionHostState(${state}, ${action}) 应为 ${expected}（实际 ${next}）`)
      trail.push({ from: state, action, to: next })
      state = next
    }
    must(state === 'verified', '状态机终点应为 verified')
    let invalidTransitionThrows = false
    try {
      mod.transitionHostState('draft', 'verify')
    } catch {
      invalidTransitionThrows = true
    }
    must(invalidTransitionThrows, '非法迁移 draft --verify--> 应抛错')
    const hostStates = {
      $comment: 'trail 由 scripts/gen-crud-demo.mjs 逐步调用真实 transitionHostState 得到；非法迁移会抛错。',
      contract: host.contract,
      states: [...mod.HOST_STATES],
      envelopeState: host.state,
      trail,
      final: state,
      invalidTransition: { from: 'draft', action: 'verify', throws: invalidTransitionThrows },
    }

    // ── 9. 产物文件内容 ──────────────────────────────────────────────────────
    emit('generated/Page.vue', pageFile.code)
    emit('generated/schema.ts', schemaFile.code)
    emit('generated/page-schema.json', json(regen0.schema))
    emit('configs/full.json', json(fullConfig))
    emit('configs/minimal.json', json(minimalSource))
    emit('generated/field-matrix.json', json(fieldMatrix))
    emit('generated/minimal-check.json', json(minimalCheck))
    emit('generated/host.json', json(host))
    emit('generated/host-states.json', json(hostStates))
    emit('generated/artifact.json', json(envelope))

    const artifactSummary = {
      $comment: '由 scripts/gen-crud-demo.mjs 从完整 artifact@3 信封投影（为可读性省略 files[].code；完整信封见 artifact.json，可下载）。',
      contract: envelope.contract,
      scene: envelope.scene,
      artifact: envelope.artifact,
      target: envelope.target,
      mode: envelope.mode,
      fingerprint: envelope.fingerprint,
      regionHashes: envelope.regionHashes,
      generator: envelope.generator,
      warnings: envelope.warnings,
      config: {
        hash: fullHash,
        topKeys: Object.keys(fullConfig),
        bytes: bytesOf(json(fullConfig)),
      },
      files: fileSummary(envelope.files),
      capability: envelope.capability ?? null,
      note: 'fingerprint 覆盖 files（path/code/language）、config、warnings、regionHashes；generator 与 capability 是出处/解释视图，不参与指纹。',
    }
    emit('generated/artifact-summary.json', json(artifactSummary))

    const sceneCall = {
      $comment: 'generate_scene 的真实入参与结果摘要；input 即 sources/intent.json。',
      tool: 'generate_scene',
      profile: 'full',
      args: { scene: 'crud', intent },
      isError: false,
      outcome: {
        contract: envelope.contract,
        scene: envelope.scene,
        artifact: envelope.artifact,
        target: envelope.target,
        mode: envelope.mode,
        fingerprint: envelope.fingerprint,
        files: envelope.files.map((f) => ({ path: f.path, lines: lineCount(f.code), bytes: bytesOf(f.code) })),
        warnings: envelope.warnings,
        configHash: fullHash,
        hostState: host.state,
        hostNext: (host.next ?? []).map((n) => n.tool),
      },
      deterministic: {
        secondCallFingerprint: genRes2.structuredContent?.fingerprint ?? null,
        sameFingerprint: genRes2.structuredContent?.fingerprint === envelope.fingerprint,
        sameHost: JSON.stringify(genRes2.structuredContent?.host) === JSON.stringify(host),
      },
    }
    emit('generated/scene-call.json', json(sceneCall))

    const readPage = {
      $comment: 'read_page 的真实回读：handler 输出与 buildReadPageResult 的结构化结果；IR 不携带 __esPlusSource（irLosses 如实列出）。',
      tool: 'read_page',
      profile: 'full',
      input: { code: 'generated/schema.ts', label: 'schema.ts', ir: true },
      handler: {
        isError: Boolean(readRes.isError),
        textBytes: bytesOf(readHandlerText),
        textSha256: sha256(readHandlerText),
        hasIrSection: readHandlerText.includes('## CrudPageIR（es-plus.crud@4）'),
        includesFullConfig: readHandlerText.includes(JSON.stringify(read.config, null, 2)),
        includesIr: readHandlerText.includes(JSON.stringify(read.ir, null, 2)),
      },
      result: {
        ok: read.ok,
        kind: read.kind,
        contract: read.contract,
        target: read.target,
        mode: read.mode,
        lossy: read.lossy,
        surfacesLossy: read.surfacesLossy,
        irLosses: read.irLosses,
        configHash: mod.configHash(read.config),
        ir: read.ir,
        irHost: read.irHost,
      },
    }
    emit('generated/read-page.json', json(readPage))

    // ── 10. patch / verify 证据 ──────────────────────────────────────────────
    emit('patch/step1.ops.json', json(step1Ops))
    emit('patch/step2.ops.json', json(step2Ops))
    emit('patch/step1.config.json', json(cfg1))
    emit('patch/renamed.config.json', json(cfg2))

    emit(
      'patch/step1-add-id.json',
      json({
        $comment: '由 scripts/gen-crud-demo.mjs 调真实 patch_config handler 算出；config 另存 patch/step1.config.json。',
        step: 1,
        title: '补出处 id（$id）',
        why: '先给字段一个稳定出处 id。之后按 $id 匹配，rename 才不会误报成 remove + add。',
        base: 'configs/full.json',
        ops: step1Ops,
        result: withoutConfig(p1),
        nextConfig: 'patch/step1.config.json',
        via: 'MCP patch_config handler → @es-plus/shared applyConfigPatch（两路结果交叉校验一致）',
      }),
    )
    emit(
      'patch/step2-rename.json',
      json({
        $comment: '由 scripts/gen-crud-demo.mjs 调真实 patch_config handler 算出；config 另存 patch/renamed.config.json。',
        step: 2,
        title: `rename prop：${patchSpec.field} → ${patchSpec.toProp}`,
        why: `fields 与 dialogs 的 formItems 一起改：只改 fields 会让查询/列叫 ${patchSpec.toProp}、弹窗还叫 ${patchSpec.field}。base 里已有 $id，所以 fieldDiff 报 renamed 而不是 remove + add。`,
        base: 'patch/step1.config.json',
        ops: step2Ops,
        result: withoutConfig(p2),
        nextConfig: 'patch/renamed.config.json',
        via: 'MCP patch_config handler → @es-plus/shared applyConfigPatch（两路结果交叉校验一致）',
      }),
    )
    emit(
      'patch/stale-base.json',
      json({
        $comment: 'stale-base：拿上一版（补 $id 之前）的 baseHash 打 rename 补丁 → 拒绝且不返回 config。',
        scenario: 'stale-base',
        title: '拿旧 baseHash 打补丁 → 拒绝（stale-base）',
        why: '乐观并发：调用方把上次的 nextHash 作为 baseHash 传回；不匹配说明配置已变，必须基于最新配置重来。',
        base: 'patch/step1.config.json',
        ops: step2Ops,
        receivedBaseHash: fullHash,
        currentBaseHash: p1.nextHash,
        result: withoutConfig(stale),
        hasConfig: stale.config !== undefined,
        via: 'MCP patch_config handler（isError=true）→ @es-plus/shared applyConfigPatch（两路结果交叉校验一致）',
      }),
    )
    emit(
      'patch/no-change.json',
      json({
        $comment: 'no-change：同一份 rename 补丁在已改完的配置上重放（baseHash=nextHash）→ 幂等，nextHash 不变。',
        scenario: 'no-change',
        title: '同一份补丁重放 → no-change',
        why: '补丁幂等：add 同值 $id、replace 同值 prop 都不产生新内容；nextHash 与 baseHash 相同，可以安全重试。',
        base: 'patch/renamed.config.json',
        ops: step2Ops,
        baseHash: p2.nextHash,
        result: withoutConfig(nc),
        via: 'MCP patch_config handler → @es-plus/shared applyConfigPatch（两路结果交叉校验一致）',
      }),
    )
    emit(
      'patch/regenerate.json',
      json({
        $comment: '改名后重新 generateFromConfig 的实测：三面（查询/列/弹窗）一致、IR 带 $id；之后再 verify。',
        from: 'patch/renamed.config.json',
        configHash: p2.nextHash,
        generateFromConfig: {
          mode: 'schema',
          warnings: regen1.warnings,
          columns: regenColumns,
          dialogProps: regenDialogs,
          irField: regenIrField,
          schemaLines: lineCount(regen1.code),
          pageLines: lineCount(regen1.wrapperCode ?? ''),
        },
        verify: 'verify/after-patch.json',
        note: '没有写回 configs/full.json：patch 只返回新 config；是否落盘由宿主决定。',
      }),
    )

    emit(
      'verify/pass.json',
      json({
        $comment: 'verify_artifact 对 generate_scene 产出的真实文件的结果；handler 与 verifyArtifact 交叉校验一致。',
        scenario: 'generated',
        title: '生成物 verify：通过',
        files: fileSummary(envelope.files),
        args: verifyArgs,
        result: pass,
        via: 'MCP verify_artifact handler → verifyArtifact()（两路结果交叉校验一致）',
        boundary: 'verify 只判文件形状 / 路径安全 / target·mode / SFC 结构 / compileLog；它不运行编译器、不改文件。pass 不等于「已通过 tsc / vite 构建」——构建由宿主执行，本页 pass 未传 compileLog（该检查项为跳过）。',
      }),
    )
    emit(
      'verify/after-patch.json',
      json({
        $comment: 'rename 后重新生成（patch/regenerate.json 的产物）再 verify 的结果。',
        scenario: 'after-patch',
        title: '改完重新生成 verify：通过',
        files: fileSummary(afterPatchFiles),
        args: verifyArgs,
        result: afterPatch,
        via: 'MCP verify_artifact handler → verifyArtifact()（两路结果交叉校验一致）',
        boundary: '同 verify/pass.json：只证明文件形状与传入日志；真正编译由宿主执行。',
      }),
    )
    emit(
      'verify/fail.json',
      json({
        $comment: '构造的失败样例：宿主把真实编译错误作为 compileLog 传入，verify 判失败。不是本页产物真的编译失败。',
        scenario: 'compileLog',
        title: '宿主传入 compileLog 错误 → 判失败',
        construct: true,
        compileLog,
        files: fileSummary(envelope.files),
        args: { ...verifyArgs, compileLog },
        result: failResult,
        via: 'MCP verify_artifact handler → verifyArtifact()（两路结果交叉校验一致）',
        boundary: 'compileLog 由宿主（tsc / vite / vue-tsc）提供；verify 只做确定性扫描（命中 error TS\\d+ / SyntaxError / Failed to compile 等模式），0 模型调用。',
      }),
    )

    // ── 11. AI 来路（真实冻结案例；不用模型，也不假装是本页的 AI 版） ──────────
    const aiManifest = readJson(join(ROOT, 'docs', 'cases', 'ai-cases.json'))
    const aiCases = aiManifest.cases ?? []
    const roster = aiCases.find((c) => c.id === 'employee-roster')
    const purchase = aiCases.find((c) => c.id === 'purchase-approval')
    must(roster && roster.origin === 'ai' && roster.replay?.kind === 'frozen-config', 'AI 来路：employee-roster 应为 origin=ai 且冻结配置可重放')
    must(purchase && purchase.origin === 'ai' && purchase.replay?.kind === 'unavailable', 'AI 来路：purchase-approval 应为 origin=ai 且不可重放')
    const rosterConfigPath = join(ROOT, roster.artifacts.config)
    const rosterMetaPath = join(ROOT, roster.artifacts.meta)
    const rosterConfig = readJson(rosterConfigPath)
    const rosterMeta = readJson(rosterMetaPath)
    const aiOriginProvenance = {
      $comment: 'AI 来路取自真实冻结案例（docs/cases/ai-cases.json + employee-roster.config.json / .meta.json）；本页没有运行模型，也没有把 AI 案例说成用户管理页的 AI 版本。',
      id: roster.id,
      title: roster.title,
      origin: roster.origin,
      tier: roster.tier,
      clusters: roster.clusters,
      claim: roster.claim,
      sites: roster.sites,
      host: roster.host,
      mode: roster.mode,
      targets: roster.targets,
      replay: roster.replay,
      provenance: roster.provenance,
      meta: rosterMeta,
      artifacts: roster.artifacts,
      source: rel(rosterConfigPath),
      configHash: mod.configHash(rosterConfig),
      contrast: {
        'purchase-approval': {
          id: purchase.id,
          title: purchase.title,
          origin: purchase.origin,
          claim: purchase.claim,
          sites: purchase.sites,
          host: purchase.host,
          replay: purchase.replay,
          provenance: purchase.provenance,
          artifacts: purchase.artifacts,
        },
      },
      note: '员工花名册是 origin=ai 的独立案例：模型只写 StructuredCrudConfig（0 个函数），保存了 config 所以可机械重放；它不是用户管理页的 AI 版本。',
    }
    emit('configs/ai-origin.json', json(rosterConfig))
    emit('configs/ai-origin.provenance.json', json(aiOriginProvenance))

    // ── 12. mock ─────────────────────────────────────────────────────────────
    emit('mock-data.json', json(users))
    emit('mock.js', makeMockModule(users))

    // ── 13. provenance（来源哈希 / 工具调用 / 交叉校验） ─────────────────────
    const sourceFiles = [
      'docs/demos/crud/sources/intent.json',
      'docs/demos/crud/sources/minimal.config.json',
      'docs/demos/crud/sources/users.data.json',
      'docs/demos/crud/sources/patch.json',
      'docs/cases/ai-cases.json',
      'docs/cases/generated/employee-roster.config.json',
      'docs/cases/generated/employee-roster.meta.json',
      'es-plus-docs/package.json',
    ]
    const provenance = {
      $comment: '由 scripts/gen-crud-demo.mjs 生成；记录本次冻结用到的输入哈希、真实工具调用与交叉校验。没有时间戳/机器路径，便于逐字节对比。',
      generator: 'scripts/gen-crud-demo.mjs',
      commands: {
        generate: 'node scripts/gen-crud-demo.mjs',
        check: 'node scripts/gen-crud-demo.mjs --check',
        patchRenameCli: `es-plus patch docs/demos/crud/patch/step1.config.json --ops docs/demos/crud/patch/step2.ops.json --base ${p1.nextHash} --json`,
        patchStaleCli: `es-plus patch docs/demos/crud/patch/step1.config.json --ops docs/demos/crud/patch/step2.ops.json --base ${fullHash} --json`,
      },
      origin: {
        full: {
          kind: 'handwritten-intent',
          source: 'docs/demos/crud/sources/intent.json',
          note: 'intent 由人填写（不是模型产物）；generate_scene 只做确定性组合与生成。',
        },
        minimal: {
          kind: 'handwritten-config',
          source: 'docs/demos/crud/sources/minimal.config.json',
          note: 'StructuredCrudConfig 高级入口；validate = 零告警、零自动修复。',
        },
        aiOrigin: {
          kind: 'ai',
          id: roster.id,
          source: rel(rosterConfigPath),
          note: '独立 AI 案例（冻结配置可重放），不是本页用户管理的 AI 版本。',
        },
      },
      sources: sourceFiles.map((path) => {
        const abs = join(ROOT, path)
        return { path, bytes: bytesOf(readText(abs)), sha256: sha256(readText(abs)) }
      }),
      contracts: {
        artifact: envelope.contract,
        generatorVersion: envelope.generator.version,
        generatorContracts: envelope.generator.contracts,
        patch: p1.contract,
        verify: pass.contract,
        host: host.contract,
        hostProtocol: mod.HOST_PROTOCOL_CONTRACT,
        readPage: read.contract,
        crudIr: read.ir.contract,
      },
      toolCalls: [
        {
          tool: 'detect_project_target',
          profile: 'full',
          input: 'es-plus-docs/package.json',
          summary: `target=${detectOutcome.target} · confidence=${detectOutcome.confidence}`,
          outcome: detectOutcome,
        },
        {
          tool: 'generate_scene',
          profile: 'full',
          input: 'sources/intent.json',
          summary: `fingerprint ${envelope.fingerprint.slice(0, 12)}… · files ${envelope.files.map((f) => f.path).join(' + ')} · warnings ${envelope.warnings.length} · host.state=${host.state}`,
          outcome: { isError: false, fingerprint: envelope.fingerprint, files: envelope.files.map((f) => f.path), warnings: envelope.warnings.length, hostState: host.state },
        },
        {
          tool: 'read_page',
          profile: 'full',
          input: 'generated/schema.ts',
          summary: `ok=${read.ok} · lossy ${read.lossy.length} · surfacesLossy ${read.surfacesLossy.length} · irLosses ${read.irLosses.length}`,
          outcome: { isError: false, ok: read.ok, lossy: read.lossy.length, surfacesLossy: read.surfacesLossy.length, irLosses: read.irLosses.length },
        },
        {
          tool: 'patch_config',
          profile: 'full',
          scenario: 'step1-add-id',
          summary: `${p1.status} · base ${p1.baseHash.slice(0, 8)}… → next ${p1.nextHash.slice(0, 8)}… · changedRegions ${p1.changedRegions.join(', ')} · fieldDiff.changed ${p1.fieldDiff.changed.join(', ')}`,
          outcome: { status: p1.status, baseHash: p1.baseHash, nextHash: p1.nextHash, changedRegions: p1.changedRegions },
        },
        {
          tool: 'patch_config',
          profile: 'full',
          scenario: 'step2-rename',
          summary: `${p2.status} · renamed ${rename.$id}: ${rename.from} → ${rename.to} · changedRegions ${p2.changedRegions.join(', ')}`,
          outcome: { status: p2.status, baseHash: p2.baseHash, nextHash: p2.nextHash, changedRegions: p2.changedRegions, renamed: p2.fieldDiff.renamed },
        },
        {
          tool: 'patch_config',
          profile: 'full',
          scenario: 'stale-base',
          summary: `rejected/${stale.error?.code} · hasConfig ${stale.config !== undefined} · baseHash 未匹配（收到旧版 ${fullHash.slice(0, 8)}…，当前 ${p1.nextHash.slice(0, 8)}…）`,
          outcome: { isError: true, status: stale.status, error: stale.error?.code, hasConfig: stale.config !== undefined },
        },
        {
          tool: 'patch_config',
          profile: 'full',
          scenario: 'no-change',
          summary: `${nc.status} · appliedOps ${nc.appliedOps} · nextHash === baseHash (${nc.nextHash.slice(0, 8)}…)`,
          outcome: { status: nc.status, nextHash: nc.nextHash, appliedOps: nc.appliedOps },
        },
        {
          tool: 'verify_artifact',
          profile: 'full',
          scenario: 'pass',
          summary: `passed=${pass.passed} · failures=${pass.failures.length} · checks=${pass.checks.length}`,
          outcome: { passed: pass.passed, failures: pass.failures.length },
        },
        {
          tool: 'verify_artifact',
          profile: 'full',
          scenario: 'after-patch',
          summary: `passed=${afterPatch.passed} · failures=${afterPatch.failures.length} · checks=${afterPatch.checks.length}`,
          outcome: { passed: afterPatch.passed, failures: afterPatch.failures.length },
        },
        {
          tool: 'verify_artifact',
          profile: 'full',
          scenario: 'compileLog-fail',
          summary: `passed=${failResult.passed} · failures: ${failResult.failures.join('; ')}`,
          outcome: { passed: failResult.passed, failures: failResult.failures },
        },
      ],
      crossChecks,
      frozen: {
        manifest: 'manifest.json',
        note: '所有输出由本脚本一次产出；--check 重算并逐字节比对（含 manifest），任何手改或源码漂移都会变红。',
      },
    }
    emit('provenance.json', json(provenance))

    // ── 14. manifest（对每个输出算 hash/bytes） ───────────────────────────────
    const manifestOutputs = [...outputs.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([path, content]) => ({ path, bytes: bytesOf(content), sha256: sha256(content) }))
    emit(
      'manifest.json',
      json({
        $comment: '由 scripts/gen-crud-demo.mjs 生成；每项为 docs/demos/crud/ 下的产物字节数与 SHA-256（不含 sources/ 与 README）。',
        generator: 'scripts/gen-crud-demo.mjs',
        count: manifestOutputs.length,
        outputs: manifestOutputs,
      }),
    )

    // ── 15. 写盘 / 校验 ──────────────────────────────────────────────────────
    const GENERATED_DIRS = ['configs', 'generated', 'patch', 'verify']
    const GENERATED_ROOT_FILES = ['mock.js', 'mock-data.json', 'manifest.json']

    if (CHECK) {
      let stale = 0
      for (const [relPath, content] of outputs) {
        const abs = join(DEMO, relPath)
        const actual = existsSync(abs) ? readText(abs) : null
        if (actual !== content) {
          stale += 1
          console.error(`✗ ${relPath} 与生成器重算结果不一致（${actual === null ? '缺失' : '内容过期'}）`)
        }
      }
      // 遗留的旧产物（生成器已不再产出）同样算漂移
      const expected = new Set(outputs.keys())
      for (const dir of GENERATED_DIRS) {
        const abs = join(DEMO, dir)
        if (!existsSync(abs)) continue
        for (const name of readdirSync(abs)) {
          const relPath = `${dir}/${name}`
          if (!expected.has(relPath)) {
            stale += 1
            console.error(`✗ ${relPath} 是生成器不再产出的遗留文件`)
          }
        }
      }
      for (const name of GENERATED_ROOT_FILES) {
        if (!expected.has(name)) {
          stale += 1
          console.error(`✗ ${name} 不在期望产物清单里`)
        }
      }
      if (stale > 0) {
        console.error(`\n❌ /demos/crud 产物过期：${stale} 处 —— 运行 \`node scripts/gen-crud-demo.mjs\` 重新生成（不要手改 docs/demos/crud/ 下的生成物）`)
        process.exitCode = 1
        return
      }
      console.log(`✅ /demos/crud 产物与生成器重算一致（${outputs.size} 个文件；含 manifest / 交叉校验 ${crossChecks.length} 项）`)
      return
    }

    for (const dir of ['configs', 'generated', 'patch', 'verify']) {
      mkdirSync(join(DEMO, dir), { recursive: true })
    }
    for (const [relPath, content] of outputs) {
      writeFileSync(join(DEMO, relPath), content, 'utf8')
    }
    console.log(
      `✅ 已生成 docs/demos/crud：${outputs.size} 个产物（${[...outputs.keys()].filter((p) => p.startsWith('generated/')).length} 个生成物 / ${[...outputs.keys()].filter((p) => p.startsWith('patch/')).length} 个补丁结果 / ${[...outputs.keys()].filter((p) => p.startsWith('verify/')).length} 个 verify 结果）；` +
        `交叉校验 ${crossChecks.length} 项全部通过`,
    )
    console.log(`   art@3 fingerprint: ${envelope.fingerprint}`)
    console.log(`   full config hash:  ${fullHash}`)
    console.log(`   rename: ${patchSpec.field} → ${patchSpec.toProp}（fieldDiff.renamed 1 条；stale-base 拒绝；no-change 幂等）`)
    console.log(`   verify: pass=${pass.passed} / after-patch=${afterPatch.passed} / compileLog-fail=${failResult.passed}`)
  } finally {
    cleanup()
  }
}

main().catch((err) => {
  console.error(`❌ gen-crud-demo 失败：${err instanceof Error ? err.message : String(err)}`)
  if (process.env.CRUD_DEMO_DEBUG) console.error(err)
  process.exitCode = 1
})
