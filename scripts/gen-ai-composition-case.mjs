#!/usr/bin/env node
/**
 * AI 画廊的 **composition@4 案例**产物生成器 + 新鲜度守卫。
 *
 * ## 它解决什么
 *
 * `docs/cases/ai-cases.json` 过去 10 例全是 CRUD/片段，没有任何 composition@4 案例；
 * 而 `/demos/composition` 已经有一张**真实运行**的 OrderOps 组合页（手写 intent →
 * 真实 `generate_composition` → 生成物落盘 → 主站运行 + e2e）。本脚本把那份已运行资产
 * 登记为画廊案例 `order-ops-composition`，并把它做成**可机械重放**的：
 *
 *   docs/demos/composition/intent.json（手写 intent，冻结输入）
 *     └─ 真 `generate_composition` handler ─▶ Page.vue + 3 片段
 *          ├─ 与 docs/demos/composition/generated/*.vue 逐字节一致（正在运行的产物）
 *          └─ 写入 docs/cases/ai-generated/order-ops-composition/：
 *               · order-ops-composition.plan.json      冻结 intent（= 画廊 schema / 下载）
 *               · order-ops-composition.generated.json 产物包（逐文件 code + sha256）
 *               · order-ops-composition.meta.json      来源 / 取证 / 兼容 / 文件身份
 *
 * 之后 `check:ai-cases` 会用同一个真 handler 重放冻结 intent，逐文件比对产物包与工作台
 * 运行文件 —— 「产物 = 编译(冻结 intent)」这条等式和 CRUD 的 frozen-config 一样是门禁。
 *
 * ## 诚实边界（重要）
 *
 * **本案例不是 origin=ai**：intent 是仓库里手写的（`docs/demos/composition/intent.json`），
 * 生成过程**没有调用任何 LLM**。所以它的 origin 是 `config`（手写冻结输入 + 确定性生成器），
 * 不是 `ai`。「AI 组合（模型写 intent）」的真实冻结记录仍缺 —— 不拿手写 intent 冒充模型产物。
 * 该边界同时写进 meta、画廊详情与 `docs/ai/ai-showcase.md`。
 *
 * ## 用法
 *   node scripts/gen-ai-composition-case.mjs            # 生成 / 重写案例产物
 *   node scripts/gen-ai-composition-case.mjs --check    # 重算并逐字节校验（不写盘）
 *   node scripts/gen-ai-composition-case.mjs --date=2026-12-18
 *
 * 退出码：0 = 生成成功 / 一致；1 = 生成失败、证据缺失或漂移。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { captureFrontDoor, ROOT } from './lib/front-door.mjs'
import {
  assertCompositionEnvelope,
  compositionBundleOf,
  compositionFilesFromText,
  sameJson,
} from './lib/ai-cases.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const CHECK = process.argv.includes('--check')
const DATE_ARG = process.argv.find((a) => a.startsWith('--date='))
const CASE_ID = 'order-ops-composition'
const WORKBENCH_REL = 'docs/demos/composition'
const WORKBENCH_DIR = join(ROOT, WORKBENCH_REL)
const WORKBENCH_GENERATED = join(WORKBENCH_DIR, 'generated')
const CASE_DIR = join(ROOT, 'docs', 'cases', 'ai-generated', CASE_ID)
const PLAN_FILE = join(CASE_DIR, `${CASE_ID}.plan.json`)
const FILES_FILE = join(CASE_DIR, `${CASE_ID}.generated.json`)
const META_FILE = join(CASE_DIR, `${CASE_ID}.meta.json`)

const rel = (abs) => relative(ROOT, abs).replace(/\\/g, '/')
const read = (abs) => readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
/** 统一序列化：2 空格 + 末尾换行；同一份数据必须得到同样的字节。 */
const jsonText = (v) => `${JSON.stringify(v, null, 2)}\n`

let failed = false
const failBuild = (msg) => {
  failed = true
  console.error(`❌ ${msg}`)
}

/** 工作台生成的真实文件（正在被 /demos/composition import 运行的那批）。 */
function activeGeneratedFiles() {
  const names = readdirSync(WORKBENCH_GENERATED)
    .filter((f) => f.endsWith('.vue'))
    .sort()
  return new Map(names.map((name) => [name, read(join(WORKBENCH_GENERATED, name))]))
}

async function buildExpected() {
  // ── 1) 冻结输入：手写 intent（也是工作台正在用的那一份） ─────────────────
  const intentAbs = join(WORKBENCH_DIR, 'intent.json')
  if (!existsSync(intentAbs)) throw new Error(`缺少工作台 intent：${rel(intentAbs)}`)
  const planText = read(intentAbs)
  const plan = JSON.parse(planText)

  // ── 2) 证据文件（工作台已真实产出；本脚本只引用并核对，不重写它们） ──────
  const evidence = {
    verify: join(WORKBENCH_DIR, 'verify.json'),
    readPage: join(WORKBENCH_DIR, 'read-page.json'),
    compat: join(WORKBENCH_DIR, 'compat.json'),
    handoff: join(WORKBENCH_DIR, 'handoff.json'),
    mcpCalls: join(WORKBENCH_DIR, 'mcp-calls.json'),
  }
  for (const [kind, abs] of Object.entries(evidence)) {
    if (!existsSync(abs)) throw new Error(`缺少工作台证据 ${kind}：${rel(abs)}`)
  }
  const verify = JSON.parse(read(evidence.verify))
  const readPage = JSON.parse(read(evidence.readPage))
  const compat = JSON.parse(read(evidence.compat))
  const handoff = JSON.parse(read(evidence.handoff))
  if (verify.passed !== true) throw new Error(`工作台 verify.json 未通过（passed=${verify.passed}）`)
  if (readPage.kind !== 'composition') throw new Error(`read-page.json 不是 composition 回读（kind=${readPage.kind}）`)

  // ── 3) 跑真 handler：冻结 intent → 产物 ────────────────────────────────
  const { mod, cleanup } = await captureFrontDoor()
  let generated
  let replayFromReadPage
  try {
    const res = await mod.callComposition(plan)
    if (res.isError) throw new Error(`generate_composition 失败：${res.content?.[0]?.text?.split('\n')[0] ?? 'unknown'}`)
    const envelope = res.structuredContent
    if (!envelope || envelope.contract !== 'es-plus.composition@4') {
      throw new Error(`期望 es-plus.composition@4 信封，实际 ${envelope?.contract}`)
    }
    const text = res.content?.[0]?.text ?? ''
    const files = compositionFilesFromText(text)
    assertCompositionEnvelope(files, envelope, CASE_ID)
    generated = { envelope, files }
  } finally {
    cleanup()
  }
  if (generated.envelope.fingerprint !== 'e64b821cbf52c9c0') {
    failBuild(`指纹漂移：${generated.envelope.fingerprint}（工作台现存产物为 e64b821cbf52c9c0）`)
  }

  // 回读：read_page 记下的归一化 plan 再喂回 generate_composition → 逐字节相同。
  {
    const { mod: mod2, cleanup: cleanup2 } = await captureFrontDoor()
    try {
      const res2 = await mod2.callComposition(readPage.compositionPlan)
      if (res2.isError) throw new Error(`read_page plan 重放失败：${res2.content?.[0]?.text?.split('\n')[0]}`)
      replayFromReadPage = {
        fingerprint: res2.structuredContent?.fingerprint,
        pageIdentical: res2.structuredContent?.page?.code === generated.envelope.page.code,
        files: compositionFilesFromText(res2.content?.[0]?.text ?? ''),
      }
    } finally {
      cleanup2()
    }
  }
  if (!replayFromReadPage.pageIdentical || replayFromReadPage.fingerprint !== generated.envelope.fingerprint) {
    throw new Error('read_page 回读的 plan 重放后与原始产物不一致（回读/重放链路坏了）')
  }
  const readPageFiles = new Map(replayFromReadPage.files.map((f) => [f.path, f.code]))
  for (const f of generated.files) {
    if (readPageFiles.get(f.path) !== f.code) throw new Error(`read_page 重放后 ${f.path} 与原始产物不一致`)
  }

  // ── 4) 与**正在运行**的工作台生成物逐字节比对 ───────────────────────────
  const active = activeGeneratedFiles()
  const replayMap = new Map(generated.files.map((f) => [f.path, f.code]))
  if (active.size !== replayMap.size) {
    failBuild(`工作台生成物文件数（${active.size}）≠ 重放产物数（${replayMap.size}）`)
  }
  for (const [name, code] of replayMap) {
    if (!active.has(name)) {
      failBuild(`工作台生成目录缺少 ${name}（重放产物里有）`)
    } else if (active.get(name) !== code) {
      failBuild(`工作台生成物 ${name} 与冻结 intent 重放结果不一致（运行页与案例不是同一份产物）`)
    }
  }
  for (const name of active.keys()) {
    if (!replayMap.has(name)) failBuild(`工作台生成目录多出 ${name}（冻结 intent 重放不产生它）`)
  }

  // ── 5) 组装三个案例产物 ─────────────────────────────────────────────────
  const bundle = compositionBundleOf(generated.envelope, generated.files)
  const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex')

  const existingMeta = existsSync(META_FILE) ? JSON.parse(read(META_FILE)) : null
  const date = DATE_ARG ? DATE_ARG.slice('--date='.length) : existingMeta?.generatedAt ?? new Date().toISOString().slice(0, 10)
  const fileIndex = bundle.files.map(({ code, ...identity }) => identity)
  const e2e = ['ai-gallery.spec.ts', 'composition-demo.spec.ts']

  const meta = {
    id: CASE_ID,
    title: '订单运营工作台（OrderOps）· 组合 composition@4',
    mode: 'sfc',
    target: 'vue3',
    generatedAt: date,
    origin: 'config',
    originNote:
      '冻结配置（非模型）：intent 由仓库手写（docs/demos/composition/intent.json），生成过程未调用任何 LLM；' +
      '它经真实 generate_composition（composition@4 真 handler）确定性生成，产物与 /demos/composition 正在运行的生成页逐字节相同。' +
      'AI 组合（模型写 intent）的真实冻结记录仍缺 —— 本案例不冒充 origin=ai。',
    provenance: {
      origin: 'config',
      model: null,
      llmCalls: 0,
      handwrittenIntent: true,
      intent: rel(intentAbs),
      generator: 'generate_composition（mcp-server 真 handler；contract es-plus.composition@4）',
      generatedBy: 'scripts/gen-ai-composition-case.mjs',
      generatedAt: date,
      command: 'node scripts/gen-ai-composition-case.mjs',
      note: '模型写 intent 的 AI 组合案例尚未取得真实取证；本案例是「手写 intent → 确定性生成」的 config 出处。',
    },
    contract: generated.envelope.contract,
    fingerprint: generated.envelope.fingerprint,
    nodes: generated.files.filter((f) => f.path !== 'Page.vue').map((f) => f.path),
    layout: plan.layout?.type ?? 'stack',
    behavior: plan.behavior ?? 'data-wiring',
    verify: { passed: verify.passed, checks: (verify.checks ?? []).length, contract: verify.contract },
    readPageReplay: {
      kind: readPage.kind,
      contract: readPage.contract,
      pageIdentical: replayFromReadPage.pageIdentical,
      fingerprintEqual: replayFromReadPage.fingerprint === generated.envelope.fingerprint,
      note: '工作台 read_page 记录的回读 plan（含归一化 intent 默认值）再喂回真 handler，产物与原产物逐字节相同；check:ai-cases 会重跑这条回读重放。',
    },
    handoff: {
      supported: false,
      claimOk: handoff.claim?.ok === true,
      ejectOk: handoff.eject?.ok === true,
      note: '组合页没有 handoff@1 元数据，esplus_claim / esplus_eject 真实返回 no-handoff-meta；未伪造成功。',
    },
    compat: {
      targets: (compat.targets ?? []).map((t) => ({
        target: t.target,
        compiled: t.compiled === true,
        pageLines: t.pageLines,
      })),
      esEui: compat.esEui
        ? {
            vue: compat.esEui.vue,
            compositionApi: compat.esEui.compositionApi,
            verdict: compat.esEui.verdict,
            blockers: compat.esEui.blockers ?? [],
            generatedVue2PageRegistersComponents: compat.esEui.generatedVue2PageRegistersComponents === true,
            withMapping: compat.esEui.withMapping ?? null,
            note: 'Vue 2.6.14 + @vue/composition-api：as-is not-runnable（片段默认 TS、2.6 的 vue 不导出 defineComponent/ref；手写 useComposition 需 isRef/plain handle）。P0 已修 @4 Page components；C 方案（vue$→@es-plus/vue2/vue26 + typescript:false）已在 es-eui /demos/composition 真实运行（见 withMapping）；Vue 2.7 原生且同样需处理 TS。',
          }
        : null,
      esPc: compat.esPc ?? null,
    },
    workbench: {
      route: '/demos/composition',
      generatedDir: `${WORKBENCH_REL}/generated`,
      sourceIntent: rel(intentAbs),
      e2e: 'composition-demo.spec.ts',
      claim: '主站真实运行 + e2e；es-pc 同 plan 的 antdv 生成页真实运行（子站 claim 按守则封顶 compile）；es-eui（Vue 2.6）as-is not-runnable，经 @es-plus/vue2/vue26 映射 + typescript:false 的 /demos/composition 真实运行（withMapping e2e）；2.7 原生。',
    },
    evidence: {
      verify: rel(evidence.verify),
      readPage: rel(evidence.readPage),
      compat: rel(evidence.compat),
      handoff: rel(evidence.handoff),
      mcpCalls: rel(evidence.mcpCalls),
    },
    files: fileIndex,
    e2e,
    gallery: {
      route: `/ai-gallery/${CASE_ID}`,
      note: '画廊详情只展示来源/取证/产物并指向运行页；运行页本身是 /demos/composition（主站）/ es-pc 同名路由。',
    },
    nonAiBoundary:
      'AI 组合（模型写 composition intent）尚无真实冻结记录：本仓库没有可回放的 origin=ai 组合产物，' +
      '因此本案例登记为 origin=config（手写 intent → 确定性生成），不冒充 AI 生成。' +
      '补齐方式：在具备模型凭据的环境真实调用模型写 intent → 人工/脚本冻结 → 按同一重放判据登记 origin=ai（见 docs/ai/ai-showcase.md 与 P2 报告）。',
  }

  return {
    planText,
    bundleText: jsonText(bundle),
    metaText: jsonText(meta),
    summary: {
      date,
      fingerprint: generated.envelope.fingerprint,
      files: generated.files.map((f) => f.path),
      fileCount: generated.files.length,
      bundleSha: sha(jsonText(bundle)),
      verify: verify.passed,
      checks: (verify.checks ?? []).length,
      esEui: compat.esEui?.verdict,
      activeEqual: true,
    },
  }
}

async function main() {
  const expected = await buildExpected()
  const outputs = [
    [PLAN_FILE, expected.planText, 'plan'],
    [FILES_FILE, expected.bundleText, 'generated'],
    [META_FILE, expected.metaText, 'meta'],
  ]

  if (CHECK) {
    let drift = 0
    for (const [abs, text, kind] of outputs) {
      if (!existsSync(abs)) {
        failBuild(`缺少案例产物 ${kind}：${rel(abs)}（运行 node scripts/gen-ai-composition-case.mjs）`)
        drift++
      } else if (read(abs) !== text) {
        failBuild(`案例产物漂移：${rel(abs)}（重跑 node scripts/gen-ai-composition-case.mjs）`)
        drift++
      }
    }
    if (failed || drift) {
      console.error(`\n❌ composition 案例产物校验失败：${drift} 份漂移`)
      process.exit(1)
    }
    console.log(
      `✅ composition 案例产物一致：plan + generated（${expected.summary.fileCount} 文件 / sha256 ${expected.summary.bundleSha.slice(0, 12)}…）+ meta；` +
        `与工作台运行文件逐字节相同 · fingerprint ${expected.summary.fingerprint} · verify ${expected.summary.checks} 项通过`
    )
    return
  }

  for (const [abs, text] of outputs) {
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, text, 'utf8')
  }
  if (failed) {
    console.error('\n❌ 产物已写入，但上面的证据/一致性问题需要先修')
    process.exit(1)
  }
  console.log(`✅ composition 案例产物已生成：${outputs.map(([abs]) => rel(abs)).join('、')}`)
  console.log(
    `   intent: ${WORKBENCH_REL}/intent.json（手写，非模型）→ generate_composition → ` +
      `${expected.summary.files.join('、')}`
  )
  console.log(
    `   fingerprint: ${expected.summary.fingerprint} · verify: ${expected.summary.checks} 项通过 · ` +
      `工作台运行文件逐字节一致 · es-eui: ${expected.summary.esEui}`
  )
  console.log(`   下一步：npm run cases:sync 分发三站副本；npm run check:ai-cases`)
}

main().catch((err) => {
  console.error(`❌ gen-ai-composition-case 异常：${err?.stack ?? err}`)
  process.exit(1)
})
