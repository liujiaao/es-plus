#!/usr/bin/env node
/**
 * `patch@1` 门禁（P2-1 第一批）—— 配置级 JSON-Patch 子集 + SHA-256 内容哈希。
 *
 * ## 判据
 *
 *   ① **golden 往返逐字节**：取真实 golden 语料（`01-user-manage`）的 config，对
 *      `fields[].label` / `apiUrl` 打 replace 补丁 → patched config 与手写期望 config
 *      `generateFromConfig`（schema + SFC）逐字节相同（code / wrapperCode / schema / IR）；
 *   ② **幂等 no-change**：同一补丁在已应用过的 config 上再来一次（`baseHash=nextHash`）→
 *      `no-change`，`nextHash` 不变；
 *   ③ **stale-base**：错误 `baseHash` → `rejected/stale-base`，不返回 config；
 *   ④ **区域最小性**：只改一列 → `changedRegions=['fields']`；只改 apiUrl → `['apiUrl']`；
 *   ⑤ **原子性 / 结构化拒绝**：test 失败、越界 / 缺目标 / `/config` 之外 / 原型污染段 →
 *      `rejected` 且不返回 config（没有半截修改）；
 *   ⑥ **内容哈希**：SHA-256 标准向量；configHash 与键序无关；改一个字节必变；重复调用一致。
 *
 * ## 驱动方式
 *
 * 与 `check-artifact-envelope.mjs` 同一条路：esbuild 现打包 `packages/shared/src`（命中
 * `shared/build` 即判红），不依赖 dist / 不调 MCP handler。
 *
 * 用法：`node scripts/check-patch-roundtrip.mjs`
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const GOLDEN = join(ROOT, '__tests__', 'golden', 'cases', '01-user-manage.json')

let failures = 0
function check(label, cond, detail = '') {
  if (cond) {
    console.log(`  ✅ ${label}`)
  } else {
    failures++
    console.error(`  ✗ ${label}${detail ? ` —— ${detail}` : ''}`)
  }
}

async function loadShared() {
  const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-patch-roundtrip-'))
  const entry = join(tmp, 'entry.ts')
  try {
    writeFileSync(
      entry,
      [
        "export { applyConfigPatch, configHash, configRegionHashes, CONFIG_PATCH_CONTRACT } from '../../packages/shared/src/config-patch.ts'",
        "export { sha256Hex, stableStringify } from '../../packages/shared/src/content-hash.ts'",
        "export { generateFromConfig } from '../../packages/shared/src/structured-generator.ts'",
      ].join('\n'),
      'utf8',
    )
    const outfile = join(tmp, 'patch.mjs')
    const result = await build({
      entryPoints: [entry],
      bundle: true,
      format: 'esm',
      outfile,
      platform: 'node',
      logLevel: 'silent',
      metafile: true,
      alias: { '@es-plus/shared': join(ROOT, 'packages', 'shared', 'src', 'index.ts') },
      banner: {
        js: "import { createRequire as __createRequire } from 'node:module';const require = __createRequire(import.meta.url);",
      },
    })
    const inputs = Object.keys(result.metafile.inputs)
    const fromBuild = inputs.filter((p) => /shared[\\/]build[\\/]/.test(p))
    return {
      mod: await import(pathToFileURL(outfile).href),
      fromBuild,
      cleanup: () => rmSync(tmp, { recursive: true, force: true }),
    }
  } catch (err) {
    rmSync(tmp, { recursive: true, force: true })
    throw err
  }
}

const clone = (v) => JSON.parse(JSON.stringify(v))
const diffRegions = (a, b) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].filter((k) => a[k] !== b[k]).sort()
}

async function main() {
  const { mod, fromBuild, cleanup } = await loadShared()
  try {
    check('从源码打包（未命中 shared/build）', fromBuild.length === 0, `命中：${fromBuild.join(', ')}`)
    const {
      applyConfigPatch,
      configHash,
      configRegionHashes,
      CONFIG_PATCH_CONTRACT,
      sha256Hex,
      stableStringify,
      generateFromConfig,
    } = mod

    // ── ⑥ 内容哈希 ──
    check(
      'SHA-256 标准向量（abc / 空串）',
      sha256Hex('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' &&
        sha256Hex('') === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
    const raw = JSON.parse(readFileSync(GOLDEN, 'utf8'))
    const base = clone(raw.config)
    const baseHash = configHash(base)
    check('configHash 64 位十六进制且重复调用一致', /^[0-9a-f]{64}$/.test(baseHash) && configHash(clone(base)) === baseHash)
    const reversed = Object.fromEntries(Object.entries(base).reverse())
    check('configHash 与顶层键序无关（canonical JSON）', configHash(reversed) === baseHash)
    check(
      '改一个字节必变（apiUrl 末尾加 /）',
      configHash({ ...base, apiUrl: `${base.apiUrl}/` }) !== baseHash,
    )
    check('stableStringify 键序无关', stableStringify({ b: 1, a: { d: 2, c: 3 } }) === stableStringify({ a: { c: 3, d: 2 }, b: 1 }))

    const label0 = base.fields[0].label
    const label1 = base.fields[1].label
    const ops = [
      { op: 'replace', path: '/config/fields/0/label', value: `${label0}·补丁` },
      { op: 'replace', path: '/config/fields/1/label', value: `${label1}·补丁` },
      { op: 'replace', path: '/config/apiUrl', value: `${base.apiUrl}/v2` },
    ]

    // ── ③ stale-base ──
    const stale = applyConfigPatch(base, ops, { baseHash: '0'.repeat(64) })
    check('stale-base：错误 baseHash → rejected/stale-base 且无 config', stale.status === 'rejected' && stale.error?.code === 'stale-base' && stale.config === undefined)

    // ── ① golden 往返逐字节 ──
    const patched = applyConfigPatch(base, ops, { baseHash })
    check('补丁应用成功（contract=patch@1）', patched.status === 'applied' && patched.contract === CONFIG_PATCH_CONTRACT)
    const expected = clone(base)
    expected.fields[0].label = `${label0}·补丁`
    expected.fields[1].label = `${label1}·补丁`
    expected.apiUrl = `${base.apiUrl}/v2`
    check('patched config 与手写期望 config 内容哈希相同', configHash(patched.config) === configHash(expected))
    check('base 未被修改', configHash(base) === baseHash)

    for (const mode of ['schema', 'sfc']) {
      const a = generateFromConfig({ ...patched.config, mode })
      const b = generateFromConfig({ ...expected, mode })
      const same =
        !a.isError &&
        !b.isError &&
        a.code === b.code &&
        (a.wrapperCode ?? '') === (b.wrapperCode ?? '') &&
        JSON.stringify(a.schema ?? null) === JSON.stringify(b.schema ?? null) &&
        JSON.stringify(a.ir ?? null) === JSON.stringify(b.ir ?? null)
      check(`golden 往返逐字节（${mode}）`, same)
    }

    // ── ④ 区域最小性 ──
    const baseRegions = configRegionHashes(base)
    const patchedRegions = configRegionHashes(patched.config)
    check('区域变化恰好是 fields + apiUrl', JSON.stringify(diffRegions(baseRegions, patchedRegions)) === JSON.stringify(['apiUrl', 'fields']))
    const labelOnly = applyConfigPatch(base, [{ op: 'replace', path: '/config/fields/0/label', value: '仅改一列' }])
    check('只改一列 → changedRegions=[fields]', JSON.stringify(labelOnly.changedRegions) === JSON.stringify(['fields']))
    const apiOnly = applyConfigPatch(base, [{ op: 'replace', path: '/config/apiUrl', value: '/api/only' }])
    check('只改 apiUrl → changedRegions=[apiUrl]', JSON.stringify(apiOnly.changedRegions) === JSON.stringify(['apiUrl']))

    // ── ② 幂等 no-change ──
    const again = applyConfigPatch(patched.config, ops, { baseHash: patched.nextHash })
    check(
      '同一补丁再次应用 → no-change（nextHash 不变）',
      again.status === 'no-change' && again.nextHash === patched.nextHash && again.changedRegions?.length === 0,
    )
    const sameVal = applyConfigPatch(base, [{ op: 'replace', path: '/config/apiUrl', value: base.apiUrl }])
    check('同值 replace → no-change', sameVal.status === 'no-change' && sameVal.nextHash === baseHash)

    // ── ⑤ 原子性 / 拒绝 ──
    const cases = [
      ['test 失败', [{ op: 'test', path: '/config/apiUrl', value: '/api/not-this' }], 'test-failed'],
      ['/config 之外', [{ op: 'replace', path: '/other/x', value: 1 }], 'invalid-path'],
      ['整个 /config', [{ op: 'replace', path: '/config', value: {} }], 'invalid-path'],
      ['原型污染段', [{ op: 'replace', path: '/config/__proto__/x', value: 1 }], 'prototype-key'],
      ['缺目标', [{ op: 'remove', path: '/config/nope/deep' }], 'missing-target'],
      ['非法值', [{ op: 'replace', path: '/config/apiUrl', value: () => 1 }], 'invalid-value'],
      ['未知 op', [{ op: 'move', path: '/config/apiUrl', value: 1 }], 'invalid-patch'],
      ['未知键', [{ op: 'replace', path: '/config/apiUrl', value: 1, extra: true }], 'invalid-patch'],
    ]
    for (const [label, badOps, code] of cases) {
      const r = applyConfigPatch(base, badOps)
      check(`拒绝：${label} → ${code}`, r.status === 'rejected' && r.error?.code === code && r.config === undefined, JSON.stringify(r.error))
    }
    const atomic = applyConfigPatch(base, [
      { op: 'replace', path: '/config/apiUrl', value: '/api/half' },
      { op: 'remove', path: '/config/nope' },
    ])
    check('原子回滚（前一步成功、后一步失败 → 无 config）', atomic.status === 'rejected' && atomic.config === undefined && configHash(base) === baseHash)

    if (failures > 0) {
      console.error(`\n❌ patch@1 门禁失败：${failures} 项`)
      process.exitCode = 1
    } else {
      console.log('\n✅ patch@1 门禁通过：golden 往返逐字节 / 幂等 / stale-base / 区域最小性 / 原子拒绝 / SHA-256 内容哈希')
    }
  } finally {
    cleanup()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
