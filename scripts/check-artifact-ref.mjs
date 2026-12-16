#!/usr/bin/env node
/**
 * P2-1b `fields[].$id` 出处守卫（`check:artifact-ref`，源码打包执行）。
 *
 * 钉住：
 *   1. config 的 `fields[].$id` / `dialogs[*].formItems[].$id` → `CrudPageIR.fields[].$id`（按 prop 匹配；
 *      同一 `$id` 同 prop 跨 fields/弹窗复用合法；同 `$id` 不同 prop 视为歧义不附加；无 `$id` 不伪造）；
 *   2. `$id` **只进出处**：不渲染进 `pageSchema`（columns/formItems/dialogs）也不进 `toCrudPageSchema`；
 *      `fromCrudPageSchema`（无 config）读回时没有 `$id`；
 *   3. rename/add/remove：`config-patch` 的 `fieldDiff.renamed` 只对同 `$id` 的 prop 变化报 rename；
 *      没有 `$id` 时仍报 remove+add；补丁后 IR 的 `$id` 与 prop 同步；
 *   4. 补丁不触碰 fields 时 `$id` 原样保留（出处不改写）。
 */
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'

const report = createReporter({ label: 'artifact-ref 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}

const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-artifact-ref-'))
try {
  const entry = join(tmp, 'entry.ts')
  writeFileSync(
    entry,
    [
      "import { generateFromConfig } from '../../packages/shared/src/structured-generator.ts'",
      "import { crudIrFromConfig } from '../../packages/shared/src/crud-ir-from-config.ts'",
      "import { applyConfigPatch } from '../../packages/shared/src/config-patch.ts'",
      "import { toCrudPageSchema, fromCrudPageSchema } from '../../packages/core/src/crud-ir.ts'",
      'export { generateFromConfig, crudIrFromConfig, applyConfigPatch, toCrudPageSchema, fromCrudPageSchema }',
    ].join('\n'),
    'utf8',
  )
  const outfile = join(tmp, 'artifact-ref.mjs')
  await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    outfile,
    platform: 'node',
    logLevel: 'silent',
    alias: {
      '@es-plus/shared': join(ROOT, 'packages', 'shared', 'src', 'index.ts'),
      '@es-plus/core': join(ROOT, 'packages', 'core', 'src', 'index.ts'),
    },
    banner: { js: "import { createRequire as __createRequire } from 'node:module';const require = __createRequire(import.meta.url);" },
  })
  const mod = await import(pathToFileURL(outfile).href)

  const baseCfg = () => ({
    name: '字段出处',
    apiUrl: '/api/fields',
    fields: [
      { $id: 'f-name', prop: 'name', label: '姓名', formtype: 'Input' },
      { $id: 'f-status', prop: 'status', label: '状态', formtype: 'Input' },
      { prop: 'remark', label: '备注', formtype: 'Input' },
    ],
    actions: ['add', 'edit', 'delete'],
    dialogs: {
      add: {
        title: '新增',
        formItems: [
          { $id: 'f-name', prop: 'name', label: '姓名', formtype: 'Input' },
          { $id: 'f-dialog-note', prop: 'note', label: '说明', formtype: 'Input' },
        ],
      },
    },
  })

  // 1) IR 出处
  const ir = mod.crudIrFromConfig(baseCfg()).ir
  const byProp = new Map(ir.fields.map((f) => [f.prop, f]))
  check(byProp.get('name')?.$id === 'f-name', `fields[0].$id 应附加到 IR：实际 ${byProp.get('name')?.$id}`)
  check(byProp.get('status')?.$id === 'f-status', `fields[1].$id 应附加到 IR：实际 ${byProp.get('status')?.$id}`)
  check(byProp.get('remark')?.$id === undefined, '无 $id 的字段不得被伪造 $id')
  check(byProp.get('note')?.$id === 'f-dialog-note', `仅出现在弹窗 formItems 的字段也应带出处：实际 ${byProp.get('note')?.$id}`)
  const ids = ir.fields.map((f) => f.$id).filter(Boolean)
  check(new Set(ids).size === ids.length, `IR 字段 $id 应唯一：${JSON.stringify(ids)}`)

  // 同 $id 不同 prop → 歧义，不附加
  const ambiguous = baseCfg()
  ambiguous.fields[1].$id = 'f-name'
  const ambIr = mod.crudIrFromConfig(ambiguous).ir
  const ambIds = ambIr.fields.filter((f) => f.prop === 'name' || f.prop === 'status').map((f) => f.$id)
  check(ambIds.every((id) => id === undefined), `同 $id 用于不同 prop 时必须视为歧义不附加：实际 ${JSON.stringify(ambIds)}`)

  // 2) 只进出处：渲染面不含 $id
  const { schema } = mod.generateFromConfig({ ...baseCfg(), mode: 'schema' })
  const stripped = JSON.parse(JSON.stringify(schema, (k, v) => (k === '__esPlusSource' ? '[source]' : v)))
  check(!JSON.stringify(stripped).includes('"$id"'), 'pageSchema 渲染面不得出现 $id（只允许在 __esPlusSource 出处里）')
  const rendered = mod.toCrudPageSchema(ir).schema
  check(!JSON.stringify(rendered).includes('"$id"'), 'toCrudPageSchema(ir) 不得把 $id 渲染进 schema')
  const back = mod.fromCrudPageSchema(stripped)
  check(!!back.ir, 'fromCrudPageSchema 应能读回 IR')
  check(back.ir.fields.every((f) => f.$id === undefined), 'fromCrudPageSchema（无 config）读回的 IR 不应有 $id（只进出处）')

  // 3) rename / add / remove
  const renamed = mod.applyConfigPatch(baseCfg(), [
    { op: 'replace', path: '/config/fields/0/prop', value: 'displayName' },
    { op: 'replace', path: '/config/fields/0/label', value: '显示名' },
    // 同一个 $id 也在弹窗 formItems 里复用：rename 要同步改，否则 $id 会同时指向两个 prop（歧义、不附加）
    { op: 'replace', path: '/config/dialogs/add/formItems/0/prop', value: 'displayName' },
    { op: 'replace', path: '/config/dialogs/add/formItems/0/label', value: '显示名' },
  ])
  check(renamed.status === 'applied', `rename 补丁应 applied：${renamed.status}`)
  check(
    JSON.stringify(renamed.fieldDiff?.renamed) === JSON.stringify([{ $id: 'f-name', from: 'name', to: 'displayName' }]),
    `同 $id 的 prop 变化应报 renamed：实际 ${JSON.stringify(renamed.fieldDiff)}`,
  )
  check(renamed.fieldDiff?.added?.length === 0 && renamed.fieldDiff?.removed?.length === 0, 'rename 不应同时报 added/removed')
  const renamedIr = mod.crudIrFromConfig(renamed.config).ir
  const disp = renamedIr.fields.find((f) => f.prop === 'displayName')
  check(disp?.$id === 'f-name', `补丁后 IR 的 rename 字段应保留 $id：实际 ${disp?.$id}`)
  check(!renamedIr.fields.some((f) => f.prop === 'name'), '补丁后 IR 不应再有旧 prop')

  const added = mod.applyConfigPatch(baseCfg(), [
    { op: 'add', path: '/config/fields/-', value: { $id: 'f-phone', prop: 'phone', label: '电话', formtype: 'Input' } },
  ])
  check(JSON.stringify(added.fieldDiff?.added) === JSON.stringify(['phone']) && added.fieldDiff?.renamed?.length === 0, `新增字段应报 added 且无 renamed：${JSON.stringify(added.fieldDiff)}`)
  check(mod.crudIrFromConfig(added.config).ir.fields.find((f) => f.prop === 'phone')?.$id === 'f-phone', '新增字段的 $id 应进入 IR')

  const removed = mod.applyConfigPatch(baseCfg(), [{ op: 'remove', path: '/config/fields/1' }])
  check(JSON.stringify(removed.fieldDiff?.removed) === JSON.stringify(['status']) && removed.fieldDiff?.renamed?.length === 0, `删除字段应报 removed：${JSON.stringify(removed.fieldDiff)}`)
  check(!mod.crudIrFromConfig(removed.config).ir.fields.some((f) => f.prop === 'status'), '删除字段后 IR 不应再有该字段')

  // 没有 $id：rename 仍 remove + add（不猜）
  const noIds = { ...baseCfg(), fields: baseCfg().fields.map(({ $id, ...rest }) => rest) }
  const noIdPatch = mod.applyConfigPatch(noIds, [
    { op: 'replace', path: '/config/fields/0/prop', value: 'displayName' },
    { op: 'replace', path: '/config/fields/0/label', value: '显示名' },
  ])
  check(
    noIdPatch.fieldDiff?.renamed?.length === 0 &&
      JSON.stringify(noIdPatch.fieldDiff?.added) === JSON.stringify(['displayName']) &&
      JSON.stringify(noIdPatch.fieldDiff?.removed) === JSON.stringify(['name']),
    `无 $id 时 rename 只能报 remove+add：${JSON.stringify(noIdPatch.fieldDiff)}`,
  )

  // 4) 补丁不触碰 fields → $id 原样保留
  const apiPatch = mod.applyConfigPatch(baseCfg(), [{ op: 'replace', path: '/config/apiUrl', value: '/api/v2/fields' }])
  const apiIr = mod.crudIrFromConfig(apiPatch.config).ir
  check(apiIr.fields.find((f) => f.prop === 'name')?.$id === 'f-name' && apiIr.fields.find((f) => f.prop === 'status')?.$id === 'f-status', '只改 apiUrl 时 IR 的 $id 应原样保留')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

report.finish(`✅ check:artifact-ref：${passed} 项通过（$id 出处 / 渲染隔离 / rename·add·remove / 歧义与回退）`)
