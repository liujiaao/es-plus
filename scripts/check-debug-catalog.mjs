#!/usr/bin/env node
/**
 * P2-3 开发体验门禁：`useComposition({ debug: true })` 三视图 + 错误码目录。
 *
 * ## 判据
 *
 *   ① **三视图契约**：`debug` 关闭时返回形状不变（无 `debug` 键）；开启后 `resolution`（解析结果）/
 *      `wiring`（接线路由表）/ `dispatches`（请求派发）三块齐全且与 `planComposition` 同形；
 *   ② **运行期派发真的被记录**：行按钮 → open、表单 query → reload、弹窗 onSuccess → refresh、
 *      页面事件、`expose`、`open()`；`guard` 求值为假 → 记 `blocked: 'guard'` 且**目标不被调用**；
 *      `clear()` 只清派发记录；
 *   ③ **错误码目录**：`es-plus-docs/src/docs/usage.md` 的「错误码速查」覆盖 handoff@1 的 6 个 code、
 *      patch@1 的 7 个 code、IR 的 `CrudPageIR:` 前缀；且这些 code 真的存在于对应源码（文档不凭空造码）；
 *   ④ 从源码 esbuild 打包（命中 `core/build` 即判红），不依赖 dist。
 *
 * 用法：`node scripts/check-debug-catalog.mjs`
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const DOCS = join(ROOT, 'es-plus-docs', 'src', 'docs', 'usage.md')
const HANDOFF_SRC = join(ROOT, 'packages', 'shared', 'src', 'handoff.ts')
const PATCH_SRC = join(ROOT, 'packages', 'shared', 'src', 'config-patch.ts')
const IR_SRC = join(ROOT, 'packages', 'core', 'src', 'crud-ir.ts')

let failures = 0
function check(label, cond, detail = '') {
  if (cond) console.log(`  ✅ ${label}`)
  else {
    failures++
    console.error(`  ✗ ${label}${detail ? ` —— ${detail}` : ''}`)
  }
}

async function loadRuntime() {
  const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-debug-catalog-'))
  const entry = join(tmp, 'entry.ts')
  try {
    writeFileSync(
      entry,
      "export { useComposition } from '../../packages/core/src/composition-runtime.ts'\n",
      'utf8',
    )
    const outfile = join(tmp, 'runtime.mjs')
    const result = await build({
      entryPoints: [entry],
      bundle: true,
      format: 'esm',
      outfile,
      platform: 'node',
      logLevel: 'silent',
      metafile: true,
      banner: {
        js: "import { createRequire as __createRequire } from 'node:module';const require = __createRequire(import.meta.url);",
      },
    })
    const inputs = Object.keys(result.metafile.inputs)
    return {
      mod: await import(pathToFileURL(outfile).href),
      fromBuild: inputs.filter((p) => /core[\\/]build[\\/]/.test(p)),
      cleanup: () => rmSync(tmp, { recursive: true, force: true }),
    }
  } catch (err) {
    rmSync(tmp, { recursive: true, force: true })
    throw err
  }
}

async function main() {
  const { mod, fromBuild, cleanup } = await loadRuntime()
  try {
    check('从源码打包（未命中 core/build）', fromBuild.length === 0, `命中：${fromBuild.join(', ')}`)
    const { useComposition } = mod

    const mk = () => {
      const calls = []
      const opens = []
      const emits = []
      return {
        emit: (...args) => emits.push(args),
        emits,
        users: { refresh: () => calls.push('users.refresh'), reload: () => calls.push('users.reload') },
        filter: { validate: () => {}, resetFields: () => {} },
        edit: { open: (...args) => opens.push(args) },
        calls,
        opens,
      }
    }
    const handleOf = (h) => h

    // ── ① debug 关闭：形状不变 ──
    {
      const h = mk()
      const page = useComposition({
        nodes: { users: { artifact: 'table', ref: handleOf(h.users), role: 'master' } },
      })
      check('debug 关闭：返回值没有 debug 键', !('debug' in page) && page.debug === undefined)
    }

    // ── ①② debug 开启：三视图 + 派发/guard 拦截 ──
    {
      const h = mk()
      const page = useComposition({
        nodes: {
          filter: { artifact: 'form', ref: h.filter },
          users: { artifact: 'table', ref: handleOf(h.users), role: 'master', rowActions: ['edit', 'blocked', 'remove'] },
          edit: { artifact: 'dialog-component', ref: h.edit, title: '编辑' },
        },
        wires: [
          { from: 'filter:query', to: 'users:reload' },
          { from: 'filter:submit', to: 'page:emit:save' },
          { from: 'filter:reset', to: 'users:reload' },
          { from: 'users:row-action', when: { key: 'edit' }, to: 'edit:open' },
          { from: 'users:row-action', when: { key: 'blocked' }, to: 'users:reload', guard: { '==': [{ var: 'payload.key' }, 'never'] } },
          { from: 'users:row-action', when: { key: 'remove' }, to: 'page:emit:remove' },
          { from: 'edit:onSuccess', to: 'users:refresh' },
        ],
        emit: h.emit,
        debug: true,
      })
      const dbg = page.debug
      check('debug 开启：debug 快照存在', !!dbg)
      check(
        '① resolution：behavior / nodes / defaultTableId / faces',
        dbg?.resolution.behavior === 'data-wiring' &&
          dbg.resolution.nodes.map((n) => n.id).join(',') === 'filter,users,edit' &&
          dbg.resolution.defaultTableId === 'users' &&
          dbg.resolution.faces.expose.includes('refresh'),
      )
      check(
        '② wiring：行路由 / 表单路由 / 弹窗成功路由 / pageEvents',
        dbg?.wiring.rowRoutes.length === 3 &&
          dbg.wiring.rowRoutes.find((r) => r.when === 'blocked')?.guard !== undefined &&
          dbg.wiring.formRoutes.map((r) => r.from).join(',') === 'filter:query,filter:submit,filter:reset' &&
          dbg.wiring.dialogSuccessRoutes.map((r) => `${r.from}->${r.to}`).join(',') === 'edit:onSuccess->users:refresh' &&
          dbg.wiring.pageEvents.includes('remove') &&
          dbg.wiring.pageEvents.includes('save') &&
          dbg.wiring.wires.length === 7,
      )

      page.rowActionHandlers.users({ key: 'edit', row: { id: 1 } })
      check(
        '③ 行按钮 → open 记录',
        dbg?.dispatches.at(-1)?.kind === 'row-action' &&
          dbg.dispatches.at(-1).from === 'users:row-action#edit' &&
          dbg.dispatches.at(-1).to === 'edit:open',
      )

      h.calls.length = 0
      page.rowActionHandlers.users({ key: 'blocked', row: { id: 1 } })
      check(
        'guard 拦截：记 blocked 且目标未被调用',
        dbg?.dispatches.at(-1)?.blocked === 'guard' &&
          dbg.dispatches.at(-1).to === 'users:reload' &&
          !h.calls.includes('users.reload'),
      )

      page.onQuery({ keyword: 'abc' })
      check(
        '表单 query → reload 记录',
        dbg?.dispatches.at(-1)?.kind === 'form' &&
          dbg.dispatches.at(-1).from === 'filter:query' &&
          dbg.dispatches.at(-1).to === 'users:reload' &&
          h.calls.includes('users.reload'),
      )

      page.rowActionHandlers.users({ key: 'edit', row: { id: 2 } })
      const success = h.opens.at(-1)?.[2]
      h.calls.length = 0
      success?.({ id: 2 })
      check(
        '弹窗 onSuccess → refresh 记录',
        dbg?.dispatches.at(-1)?.kind === 'dialog-success' &&
          dbg.dispatches.at(-1).from === 'edit:onSuccess' &&
          dbg.dispatches.at(-1).to === 'users:refresh' &&
          h.calls.includes('users.refresh'),
      )

      page.rowActionHandlers.users({ key: 'remove', row: { id: 3 } })
      check(
        '页面事件记录',
        dbg?.dispatches.at(-1)?.to === 'page:emit:remove' && h.emits.some((e) => e[0] === 'remove'),
      )

      page.refresh({ q: 1 })
      check(
        'expose refresh 记录',
        dbg?.dispatches.at(-1)?.kind === 'expose' && dbg.dispatches.at(-1).to === 'users:refresh',
      )
      page.open('edit', { row: { id: 9 } })
      check('open() 记录', dbg?.dispatches.at(-1)?.kind === 'open' && dbg.dispatches.at(-1).to === 'edit:open')

      dbg.clear()
      check(
        'clear 只清派发记录（解析/接线保留）',
        dbg?.dispatches.length === 0 && dbg.resolution.nodes.length === 3 && dbg.wiring.wires.length === 7,
      )
    }

    // ── ③ 错误码目录：文档 ↔ 源码 ──
    const docs = readFileSync(DOCS, 'utf8')
    const handoffSrc = readFileSync(HANDOFF_SRC, 'utf8')
    const patchSrc = readFileSync(PATCH_SRC, 'utf8')
    const irSrc = readFileSync(IR_SRC, 'utf8')
    const handoffCodes = ['region-modified', 'ejected', 'region-claimed', 'no-handoff-meta', 'invalid-base', 'region-not-found']
    const patchCodes = ['invalid-patch', 'invalid-path', 'invalid-value', 'prototype-key', 'missing-target', 'test-failed', 'stale-base']
    check('错误码目录：handoff@1 6 个 code 全部在文档里', handoffCodes.every((c) => docs.includes(c)), handoffCodes.filter((c) => !docs.includes(c)).join(', '))
    check('错误码目录：handoff code 均存在于 handoff.ts', handoffCodes.every((c) => handoffSrc.includes(c)))
    check('错误码目录：patch@1 7 个 code 全部在文档里', patchCodes.every((c) => docs.includes(c)), patchCodes.filter((c) => !docs.includes(c)).join(', '))
    check('错误码目录：patch code 均存在于 config-patch.ts', patchCodes.every((c) => patchSrc.includes(c)))
    check('错误码目录：IR 前缀 CrudPageIR: 在文档与 crud-ir.ts 里', docs.includes('CrudPageIR:') && irSrc.includes('CrudPageIR:'))
    check('调试三视图文档：使用指南含 debug 三视图小节', docs.includes('调试三视图') && docs.includes('resolution') && docs.includes('dispatches'))

    if (failures > 0) {
      console.error(`\n❌ 调试/错误码门禁失败：${failures} 项`)
      process.exitCode = 1
    } else {
      console.log('\n✅ 调试/错误码门禁通过：debug 三视图（解析/接线/派发）+ guard 拦截 + 错误码目录（handoff/patch/IR）')
    }
  } finally {
    cleanup()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
