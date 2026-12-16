#!/usr/bin/env node
/**
 * P2-2 `host-protocol@1` 守卫（源码打包执行，不是扫字符串）。
 *
 * 钉住：
 *   1. 三个生成工具成功信封带 `host` 块（state / ownership / preflight / runtime / preview / verify / next[] / budget）；
 *   2. `next[].tool` 与 preflight 工具在 **full / front-door** 两个 profile 都已注册；
 *   3. `host` 块不改变产物指纹（同一输入两次指纹一致）；
 *   4. `verify_artifact` 只判不改：好产物 passed，compileLog / 不安全路径 / 缺 template / 非法 target 判失败；
 *   5. 状态机合法迁移 + 非法迁移抛错；
 *   6. 资源 `esplus://host-protocol` 与 host 块 / 文档同源（契约/状态/verify_artifact）；
 *   7. 文档（mcp-server.md / AI-NATIVE / README）提 `esplus://host-protocol`、`esplus.host@1`、`verify_artifact`；
 *   8. `patch_config`（P2-1）两档注册；`ownership.patch = { contract, via: 'mcp-tool', tool: 'patch_config' }`；
 *      applied / no-change / stale-base 语义与 shared/CLI 同源。
 */
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { ROOT } from './lib/front-door.mjs'
import { createReporter } from './lib/report.mjs'

const report = createReporter({ label: 'host-protocol 守卫' })
let passed = 0
const check = (ok, msg) => {
  if (ok) passed++
  else report.fail(msg)
}

const tmp = mkdtempSync(join(ROOT, 'node_modules', 'es-host-protocol-'))
try {
  const entry = join(tmp, 'entry.ts')
  writeFileSync(
    entry,
    [
      "import { registerTools } from '../../packages/mcp-server/src/tools/index.ts'",
      "import { registerResources } from '../../packages/mcp-server/src/resources/index.ts'",
      "import { HOST_PROTOCOL_CONTRACT, HOST_STATES, VERIFY_ARTIFACT_CONTRACT, canHostTransition, transitionHostState, verifyArtifact, HOST_PROTOCOL_DOC } from '../../packages/mcp-server/src/host-protocol.ts'",
      'export function capture(profile) {',
      '  const tools = {}',
      '  const resources = {}',
      '  const fake = {',
      '    tool(name, _desc, _shape, handler) { tools[name] = { handler } },',
      '    resource(name, uri, meta, handler) { resources[uri] = { name, meta, handler } },',
      '  }',
      '  registerTools(fake, profile)',
      '  registerResources(fake, profile)',
      '  return { tools, resources, names: Object.keys(tools) }',
      '}',
      'export { HOST_PROTOCOL_CONTRACT, HOST_STATES, VERIFY_ARTIFACT_CONTRACT, canHostTransition, transitionHostState, verifyArtifact, HOST_PROTOCOL_DOC }',
    ].join('\n'),
    'utf8',
  )
  const outfile = join(tmp, 'host-protocol.mjs')
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    outfile,
    platform: 'node',
    logLevel: 'silent',
    metafile: true,
    alias: { '@es-plus/shared': join(ROOT, 'packages', 'shared', 'src', 'index.ts') },
    banner: { js: "import { createRequire as __createRequire } from 'node:module';const require = __createRequire(import.meta.url);" },
  })
  const fromBuild = Object.keys(result.metafile.inputs).filter((p) => /shared[\\/]build[\\/]/.test(p))
  check(fromBuild.length === 0, `打包命中了 shared/build（${fromBuild.length} 个）：守卫会测到陈旧产物`)

  const mod = await import(pathToFileURL(outfile).href)
  const full = mod.capture('full')
  const front = mod.capture('front-door')

  // 1) 工具存在 & 资源存在
  for (const [profile, cap] of [
    ['full', full],
    ['front-door', front],
  ]) {
    check(cap.names.includes('verify_artifact'), `${profile}: 未注册 verify_artifact`)
    check(cap.names.includes('patch_config'), `${profile}: 未注册 patch_config`)
    check(!!cap.resources['esplus://host-protocol'], `${profile}: 未注册 esplus://host-protocol 资源`)
  }

  const crudIntent = {
    name: 'HostUsers',
    apiUrl: '/api/users',
    target: 'vue3',
    surfaces: {
      table: [{ prop: 'name', label: '姓名', formtype: 'Input' }],
      form: [{ prop: 'name', label: '姓名', formtype: 'Input' }],
      dialog: ['add'],
    },
  }
  const calls = {
    'generate_scene/crud': await full.tools.generate_scene.handler({ scene: 'crud', intent: crudIntent }),
    'generate_scene/table': await full.tools.generate_scene.handler({
      scene: 'table',
      intent: { apiUrl: '/api/logs', target: 'vue3', fields: [{ prop: 'ip', label: 'IP', formtype: 'Input' }] },
    }),
    generate_crud: await full.tools.generate_crud.handler(crudIntent),
    generate_composition: await full.tools.generate_composition.handler({
      name: 'HostCompose',
      target: 'vue3',
      nodes: [
        { id: 'users', scene: 'table', intent: { fields: [{ prop: 'name', label: '姓名', formtype: 'Input' }], rowButtons: [{ key: 'edit', name: '编辑' }] } },
        { id: 'edit', scene: 'dialog', intent: { fields: [{ prop: 'name', label: '姓名', formtype: 'Input' }], target: 'vue3' } },
      ],
    }),
  }

  for (const [label, res] of Object.entries(calls)) {
    check(!res.isError, `${label}: 生成失败（${String(res.content?.[0]?.text).slice(0, 120)}）`)
    const env = res.structuredContent ?? {}
    const host = env.host
    check(!!host, `${label}: 成功信封缺少 host 块`)
    if (!host) continue
    check(host.contract === 'esplus.host@1', `${label}: host.contract = ${host.contract}`)
    check(host.state === 'generated', `${label}: host.state = ${host.state}`)
    check(Array.isArray(host.states) && host.states.join(',') === 'draft,validated,generated,read,patched,verified', `${label}: host.states 不完整`)
    check(host.ownership?.generator === 'es-plus' && host.ownership?.managed === 'generator', `${label}: ownership 缺 generator/managed`)
    check(
      host.ownership?.patch?.contract === 'es-plus.patch@1' &&
        host.ownership?.patch?.via === 'mcp-tool' &&
        host.ownership?.patch?.tool === 'patch_config',
      `${label}: ownership.patch 应为 mcp-tool/patch_config/es-plus.patch@1`,
    )
    check(
      full.names.includes(host.ownership?.patch?.tool) && front.names.includes(host.ownership?.patch?.tool),
      `${label}: ownership.patch.tool=${host.ownership?.patch?.tool} 未在两档注册`,
    )
    check(host.preflight?.required === false && Array.isArray(host.preflight?.tools), `${label}: preflight 形状不对`)
    check(!!host.runtime?.entry && Array.isArray(host.runtime?.files) && host.runtime.files.length > 0, `${label}: runtime 缺 entry/files`)
    check(host.preview?.entry === host.runtime?.entry, `${label}: preview.entry 与 runtime.entry 不一致`)
    check(host.verify?.tool === 'verify_artifact' && host.verify?.contract === 'esplus.verify@1' && host.verify?.filesFrom === 'envelope.files', `${label}: verify 块不对`)
    check(host.budget?.maxModelCalls === 1 && host.budget?.maxTokens > 0, `${label}: budget 缺 maxModelCalls/maxTokens`)
    check(typeof env.fingerprint === 'string' && env.fingerprint.length >= 8, `${label}: 信封缺少 fingerprint`)
    for (const n of host.next ?? []) {
      check(full.names.includes(n.tool), `${label}: next[].tool=${n.tool} 在 full 未注册`)
      check(front.names.includes(n.tool), `${label}: next[].tool=${n.tool} 在 front-door 未注册`)
    }
    for (const t of host.preflight?.tools ?? []) {
      check(full.names.includes(t) && front.names.includes(t), `${label}: preflight 工具 ${t} 未在两档注册`)
    }
    // host 块不是指纹的一部分：浅拷贝附加，原字段（contract/fingerprint）仍在
    check(env.contract?.startsWith('es-plus.') && env.host !== env.fingerprint, `${label}: host 块污染信封身份字段`)
  }
  // 同一输入两次指纹一致 & host 稳定
  const again = await full.tools.generate_scene.handler({ scene: 'crud', intent: crudIntent })
  check(again.structuredContent?.fingerprint === calls['generate_scene/crud'].structuredContent?.fingerprint, '同输入两次生成 fingerprint 不一致')
  check(
    JSON.stringify(again.structuredContent?.host) === JSON.stringify(calls['generate_scene/crud'].structuredContent?.host),
    '同输入两次生成 host 块不一致',
  )
  check(
    calls['generate_scene/crud'].structuredContent?.host.next?.some((n) => n.tool === 'read_page') &&
      calls['generate_scene/crud'].structuredContent?.host.next?.some((n) => n.tool === 'verify_artifact'),
    'generate_scene/crud 的 next 应同时建议 read_page + verify_artifact',
  )
  check(
    calls['generate_composition'].structuredContent?.host.next?.some((n) => n.tool === 'verify_artifact') &&
      calls['generate_composition'].structuredContent?.host.runtime?.mode === 'composition',
    'generate_composition 的 host 应指向 verify_artifact 且 mode=composition',
  )

  // 2b) patch_config：applied / no-change / stale-base（与 shared/CLI 同源）
  const patchCfg = {
    name: 'PatchProbe',
    apiUrl: '/api/x',
    fields: [{ prop: 'name', label: '名称', formtype: 'Input' }],
    actions: ['add', 'edit', 'delete'],
  }
  const p1 = await full.tools.patch_config.handler({
    config: patchCfg,
    ops: [{ op: 'replace', path: '/config/apiUrl', value: '/api/y' }],
  })
  const p1j = JSON.parse(p1.content[0].text)
  check(p1.isError !== true && p1j.status === 'applied' && p1j.config?.apiUrl === '/api/y', `patch_config：applied 应返回新 config（实际 ${p1j.status}）`)
  check(typeof p1j.nextHash === 'string' && p1j.nextHash !== p1j.baseHash, 'patch_config：applied 应给出新 nextHash')
  const p2 = await full.tools.patch_config.handler({
    config: p1j.config,
    ops: [{ op: 'replace', path: '/config/apiUrl', value: '/api/y' }],
  })
  const p2j = JSON.parse(p2.content[0].text)
  check(p2.isError !== true && p2j.status === 'no-change' && p2j.nextHash === p2j.baseHash, `patch_config：同值再打应 no-change 且 nextHash===baseHash（实际 ${p2j.status}）`)
  const p3 = await full.tools.patch_config.handler({
    config: patchCfg,
    ops: [{ op: 'replace', path: '/config/apiUrl', value: '/api/y' }],
    baseHash: '0'.repeat(64),
  })
  const p3j = JSON.parse(p3.content[0].text)
  check(p3.isError === true && p3j.status === 'rejected' && p3j.error?.code === 'stale-base' && p3j.config === undefined, `patch_config：--base 不匹配应 stale-base/isError 且不返回 config（实际 ${p3j.status}）`)

  // 2) 状态机
  check(mod.canHostTransition('draft', 'validate') && mod.transitionHostState('draft', 'validate') === 'validated', '状态机：draft→validate 不合法')
  check(mod.transitionHostState('generated', 'read') === 'read', '状态机：generated→read 不合法')
  check(mod.transitionHostState('read', 'patch') === 'patched' && mod.transitionHostState('patched', 'verify') === 'verified', '状态机：read→patch→verify 不合法')
  let threw = false
  try {
    mod.transitionHostState('draft', 'verify')
  } catch {
    threw = true
  }
  check(threw, '状态机：draft --verify--> 必须抛错')
  check(mod.HOST_STATES.length === 6 && mod.HOST_STATES[0] === 'draft' && mod.HOST_STATES[5] === 'verified', 'HOST_STATES 词表漂移')

  // 3) verify_artifact：好/坏路径
  const env = calls['generate_scene/crud'].structuredContent
  const good = await full.tools.verify_artifact.handler({
    files: env.files,
    target: env.host.verify.target,
    mode: env.host.verify.mode,
  })
  const goodJson = JSON.parse(good.content[0].text)
  check(goodJson.contract === 'esplus.verify@1' && goodJson.passed === true, `verify_artifact：生成物应通过（${goodJson.failures?.join('; ')}）`)
  check(goodJson.checks?.some((c) => c.id === 'vue.shape' && c.ok), 'verify_artifact：缺少 vue.shape 检查项')
  const badCompile = JSON.parse(
    (
      await full.tools.verify_artifact.handler({
        files: [{ path: 'Page.vue', code: '<template/><script/>' }],
        compileLog: 'error TS2304: Cannot find name x',
      })
    ).content[0].text,
  )
  check(badCompile.passed === false && badCompile.failures.some((f) => f.includes('compileLog')), 'verify_artifact：compileLog 错误必须判失败')
  const badPath = JSON.parse(
    (await full.tools.verify_artifact.handler({ files: [{ path: '../x.vue', code: '<template/><script/>' }] })).content[0].text,
  )
  check(badPath.passed === false && badPath.failures.some((f) => f.includes('files.safePath')), 'verify_artifact：不安全路径必须判失败')
  const badVue = JSON.parse(
    (await full.tools.verify_artifact.handler({ files: [{ path: 'X.vue', code: 'export default {}' }] })).content[0].text,
  )
  check(badVue.passed === false && badVue.failures.some((f) => f.includes('vue.shape')), 'verify_artifact：缺 template/script 必须判失败')
  const badTarget = JSON.parse(
    (await full.tools.verify_artifact.handler({ files: [{ path: 'X.vue', code: '<template/><script/>' }], target: 'react' })).content[0].text,
  )
  check(badTarget.passed === false && badTarget.failures.some((f) => f.includes('target.valid')), 'verify_artifact：非法 target 必须判失败')

  // 4) 资源与文档同源
  const docRes = await full.resources['esplus://host-protocol'].handler()
  const docText = docRes.contents[0].text
  check(docText === mod.HOST_PROTOCOL_DOC, 'esplus://host-protocol 资源正文应直接来自 HOST_PROTOCOL_DOC')
  check(
    docText.includes('esplus.host@1') && docText.includes('esplus.verify@1') && docText.includes('verify_artifact') && docText.includes('draft') && docText.includes('verified'),
    'host-protocol 资源正文缺少契约/状态/verify_artifact',
  )
  for (const [file, needle] of [
    ['es-plus-docs/src/docs/mcp-server.md', 'esplus://host-protocol'],
    ['es-plus-docs/src/docs/mcp-server.md', 'verify_artifact'],
    ['packages/mcp-server/AI-NATIVE-ARCHITECTURE.md', 'esplus://host-protocol'],
    ['packages/mcp-server/AI-NATIVE-ARCHITECTURE.md', 'verify_artifact'],
    ['packages/mcp-server/README.md', 'verify_artifact'],
  ]) {
    const text = readFileSync(join(ROOT, file), 'utf8')
    check(text.includes(needle), `${file} 未提及 ${needle}`)
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

report.finish(`✅ check:host-protocol：${passed} 项通过（host 块 × 4 入口 / next 注册 / verify_artifact / 状态机 / 资源同源）`)
