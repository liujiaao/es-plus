#!/usr/bin/env node
/**
 * 产物自证（`verifyArtifact`）的 meta-eval —— 无需 API key，进 CI 的 check:consistency。
 *
 * 为什么需要它：`check:artifact-freshness` 只拿**仓库里当前那一份**产物跑一遍。若判据本身
 * 被悄悄放宽（例如 `definition95` 缺失时直接跳过、徽章 message 解析失败就 `continue`），
 * 那份真产物照样绿 —— 守卫的失效不会被它自己的绿光照亮。这里用合成产物 + 临时徽章把
 * 每条判据打穿：
 *
 *   · **完整测量必须自带门禁分**：`measurement: complete` 却不能提供 `definition95`
 *     ⟹ 红（手改 / 写入方漏字段都长这样）。
 *   · **收敛腿样本地板**：95% 定义 = scoped ∨ ≤K 轮收敛；收敛语料只有 5 条时「第二条腿」
 *     只是噪声，产物不得自称完整测量。
 *   · **徽章（公开发布面）双向对齐**：畸形 message、灰度徽章配真实分数、数字徽章配无分数
 *     的产物，三种漂移都必须红 —— 此前它们被静默跳过。
 *
 * 徽章路径经 `ctx.badgeFiles` 注入临时文件：判据行为不该由仓库里那一对徽章的当前状态决定。
 */
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { failedRecordTarget, verifyArtifact } from './artifact.mjs'

let checks = 0
const failures = []
function check(cond, msg) {
  checks++
  if (cond) return
  failures.push(msg)
  console.error(`  ✗ ${msg}`)
}
/** 断言某次判定**红了**且消息命中预期子串（只断「红了」会掩盖报错跑偏）。 */
function checkFails(result, substr, label) {
  check(result.failures.length > 0, `${label}: 应当判红，实际通过`)
  check(
    result.failures.some((m) => m.includes(substr)),
    `${label}: 报错未命中预期子串 ${JSON.stringify(substr)}；实际 = ${JSON.stringify(result.failures)}`
  )
}
const clean = (result) => result.failures.length === 0

const tmp = mkdtempSync(join(tmpdir(), 'esplus-artifact-'))
let badgeSeq = 0
/** 写一个临时徽章文件，返回 [路径, 取值器]（取值器默认读 definition95.rate）。 */
function badgeFile(obj, pick = (a) => a.definition95?.rate) {
  const p = join(tmp, `badge-${badgeSeq++}.json`)
  writeFileSync(p, JSON.stringify(obj))
  return [p, pick]
}

/**
 * 一条结构完整的「完整测量」产物（各用例在其上做单点变异）。
 *
 * `measuredAt` 用**当前时间**而不是固定日期：G8 的新鲜度判据要求产物在时效内，
 * 写死一个日期会让这套夹具在 14 天后集体变红 —— 那时候所有人都会以为是守卫坏了。
 * 时效判据本身另有专门的用例（传 `now` 注入），不受这里影响。
 */
const complete = (over = {}) => ({
  measuredAt: new Date().toISOString(),
  commit: 'deadbeef',
  runId: 'run-1',
  artifactSource: 'nightly',
  corpusHash: 'hash-1',
  corpusFiles: 216,
  fixedFieldsUsed: false,
  measurement: 'complete',
  definition95: { k: 3, source: 'heldout', rate: 0.96, pass: 96, total: 100 },
  convergence: { k: 3, total: 40, rateAtK: 0.6 },
  attributeAccuracy: 0.99,
  attributeRows: 100,
  ...over,
});

// ─── 结构：完整测量必须自带 definition95 与收敛腿 ─────────────────────────
{
  check(clean(verifyArtifact(complete(), { badgeFiles: [] })), '完整测量（合格形状）必须判过')

  // Ruler v3：`rulerVersion` 是身份字段，但**不是**必填 —— 已提交的产物是旧代码写的，
  // 判红会让守卫恒红到下一次夜间全量跑批为止（恒红 = 红盲）。缺了必须可见地提示。
  const noRuler = complete()
  check(clean(verifyArtifact(noRuler, { badgeFiles: [] })), '无 rulerVersion 不得判红（旧产物合法）')
  check(
    verifyArtifact(noRuler, { badgeFiles: [] }).warnings.some((w) => w.includes('rulerVersion')),
    '无 rulerVersion 必须给出提示（百分比不可与新版横向比较）'
  )
  check(
    !verifyArtifact(complete({ rulerVersion: 'label-identity-v1+deco-projection-v1' }), { badgeFiles: [] })
      .warnings.some((w) => w.includes('rulerVersion')),
    '带 rulerVersion 时不得再提示'
  )

  // 模型输入指纹：与 rulerVersion 同一处置 —— 旧产物缺键只提示；**写出来但结构坏了**
  // 是写入方缺陷（不是版本差），任何分支都判红。
  const fingerprint = {
    version: 1,
    crud: 'a'.repeat(16),
    prd: 'b'.repeat(16),
    fragments: { table: 'c'.repeat(16), form: 'd'.repeat(16), dialog: 'e'.repeat(16) },
  }
  const noFp = verifyArtifact(complete(), { badgeFiles: [] })
  check(clean(noFp), '无 promptFingerprint 不得判红（旧产物合法）')
  check(noFp.warnings.some((w) => w.includes('promptFingerprint')), '无 promptFingerprint 必须给出提示')
  const withFp = verifyArtifact(complete({ promptFingerprint: fingerprint }), { badgeFiles: [] })
  check(clean(withFp) && !withFp.warnings.some((w) => w.includes('promptFingerprint')), '合法 promptFingerprint 不得提示或判红')
  for (const [label, bad] of [
    ['缺 fragments', { ...fingerprint, fragments: undefined }],
    ['短哈希', { ...fingerprint, crud: 'abc' }],
    ['版本不对', { ...fingerprint, version: 2 }],
    ['非对象', 'deadbeef'],
  ]) {
    checkFails(
      verifyArtifact(complete({ promptFingerprint: bad }), { badgeFiles: [] }),
      'promptFingerprint',
      `promptFingerprint ${label}`
    )
  }

  const noD95 = complete()
  delete noD95.definition95
  // A5：编译分母含 en 腿，产物带一份按语言的诊断拆分。
  // 拆分**不是**第二个门禁口径（全局那一对才是），故：桶自身必须自洽（红），
  // 桶之和与全局不一致只提示（警告）—— 否则一次「只跑了一半的观测腿」会把门禁判红。
  const langSplit = {
    compileMeasured: 4,
    compileCompiled: 3,
    compileFailure: 1,
    compileRate: 0.75,
    compileByLang: { zh: { measured: 2, compiled: 2, failure: 0 }, en: { measured: 2, compiled: 1, failure: 1 } },
  }
  check(clean(verifyArtifact(complete(langSplit), { badgeFiles: [] })), '自洽的 compileByLang 应判过')
  checkFails(
    verifyArtifact(
      complete({ ...langSplit, compileByLang: { zh: { measured: 2, compiled: 2, failure: 1 } } }),
      { badgeFiles: [] }
    ),
    'compileByLang.zh 不自洽',
    'compileByLang 桶内 compiled+failure≠measured 必须判红'
  )
  checkFails(
    verifyArtifact(complete({ ...langSplit, compileByLang: { zh: { measured: '2', compiled: 2, failure: 0 } } }), {
      badgeFiles: [],
    }),
    'compileByLang.zh 字段非法',
    'compileByLang 桶字段非整数必须判红'
  )
  const partial = verifyArtifact(
    complete({ ...langSplit, compileByLang: { zh: { measured: 2, compiled: 2, failure: 0 } } }),
    { badgeFiles: [] }
  )
  check(clean(partial), 'compileByLang 之和与全局不一致不得判红（观测腿可能只跑了一半）')
  check(
    partial.warnings.some((w) => w.includes('compileByLang')),
    'compileByLang 之和与全局不一致必须给出提示（否则读者会拿一个去解释另一个）'
  )

  // A3：门禁口径逐维视图的自洽性（观测口径，但 pass>applicable 是矛盾数字）。
  check(
    clean(
      verifyArtifact(
        complete({ byCapabilityOnPinned: { propSet: { applicable: 2, pass: 2, rate: 1 } , formtype: { applicable: 0, pass: 0, rate: null } } }),
        { badgeFiles: [] }
      )
    ),
    '自洽的 byCapabilityOnPinned 应判过（含 applicable=0 / rate=null）'
  )
  checkFails(
    verifyArtifact(complete({ byCapabilityOnPinned: { propSet: { applicable: 2, pass: 3, rate: 1.5 } } }), {
      badgeFiles: [],
    }),
    'byCapabilityOnPinned.propSet 非法',
    'byCapabilityOnPinned 的 pass > applicable 必须判红'
  )
  checkFails(
    verifyArtifact(complete({ byCapabilityOnPinned: { propSet: { applicable: 0, pass: 0, rate: 0 } } }), {
      badgeFiles: [],
    }),
    'rate 必须是 null',
    'applicable=0 却写 rate=0 必须判红（「没人 pin」不是「全错」）'
  )

  checkFails(verifyArtifact(noD95, { badgeFiles: [] }), '缺少 definition95 块', '完整测量缺 definition95')

  const noConv = complete()
  delete noConv.convergence
  checkFails(verifyArtifact(noConv, { badgeFiles: [] }), '缺少 convergence 块', '完整测量缺 convergence')

  checkFails(
    verifyArtifact(complete({ convergence: { total: 5 } }), { badgeFiles: [] }),
    '低于地板 30',
    '收敛腿样本 5 条（AN-02 之前的真实状态）必须判红'
  )
  checkFails(
    verifyArtifact(complete({ convergence: { total: '40' } }), { badgeFiles: [] }),
    '低于地板 30',
    '收敛腿样本非整数必须判红（不能把字符串当真值）'
  )
  check(
    clean(verifyArtifact(complete({ convergence: { total: 30 } }), { badgeFiles: [] })),
    '收敛腿样本恰等于地板 30 应判过'
  )

  // 门禁腿完整、观测腿残缺：同一套要求（门禁数字仍必须可核对）。
  check(
    clean(verifyArtifact(complete({ measurement: 'complete-gated-leg-only' }), { badgeFiles: [] })),
    'complete-gated-leg-only（合格形状）必须判过'
  )
  checkFails(
    verifyArtifact(complete({ measurement: 'complete-gated-leg-only', convergence: { total: 5 } }), {
      badgeFiles: [],
    }),
    '低于地板 30',
    'complete-gated-leg-only 同样受收敛样本地板约束'
  )

  // 失败产物**不**要求分数：那正是「没测到」的形状。
  check(
    clean(
      verifyArtifact(
        {
          commit: 'deadbeef',
          runId: 'run-2',
          artifactSource: 'nightly',
          corpusHash: 'hash-1',
          corpusFiles: 216,
          fixedFieldsUsed: false,
          measurement: 'failed',
          failures: ['health gate'],
          passed: false,
        },
        { badgeFiles: [] }
      )
    ),
    'measurement=failed 但带 failures[] 的产物必须判过（不要求分数）'
  )
  checkFails(
    verifyArtifact(complete({ measurement: 'failed' }), { badgeFiles: [] }),
    '缺少 `failures[]`',
    'measurement=failed 但缺 failures[] 必须判红'
  )

  // P12：失败记录不得发布准确率数字（「没测到」≠「测到 0 分」）。
  checkFails(
    verifyArtifact({ ...complete(), measurement: 'failed', failures: ['health gate'] }, { badgeFiles: [] }),
    '发布了准确率字段',
    'measurement=failed 却带 definition95 必须判红（失败记录不得发布准确率）'
  )
  checkFails(
    verifyArtifact(
      {
        ...complete({ definition95: undefined, attributeAccuracy: undefined }),
        measurement: 'failed',
        failures: ['x'],
        inSchemaIntentScoped: 0.82,
      },
      { badgeFiles: [] }
    ),
    'inSchemaIntentScoped',
    'measurement=failed 却带 scoped 数字同样必须判红'
  )
  // 确定性腿的数字**可以**带：编译 / 类型 / 片段 / PRD 是代码或独立语料的性质，
  // 不受这次 CRUD 中继故障影响，失败记录**应该**保留它们（见 artifact.mjs 头注）。
  check(
    clean(
      verifyArtifact(
        {
          ...complete({ definition95: undefined, attributeAccuracy: undefined, attributeRows: undefined }),
          measurement: 'failed',
          failures: ['x'],
          compileMeasured: 4,
          compileCompiled: 4,
          compileFailure: 0,
          compileRate: 1,
          fragments: {
            compileMeasured: 2,
            compileCompiled: 2,
            compileFailure: 0,
            compileRate: 1,
            notMeasured: 0,
            gateOk: true,
            scopedMin: 0.7,
            scoped: 0.9,
          },
        },
        { badgeFiles: [] }
      )
    ),
    '失败记录带确定性腿的数字不得判红（它们是诊断证据，不是发布的成绩）'
  )
}

// ─── P12：PRD 提取腿的自有门禁（passed 必须与之同向） ──────────────────────
{
  const goodPrd = {
    cases: 22,
    measured: 22,
    notMeasured: 0,
    membershipRate: 0.9526,
    membershipCorrect: 181,
    membershipTotal: 190,
    compileMeasured: 22,
    compileCompiled: 22,
    compileFailure: 0,
    compileRate: 1,
    membershipFloor: 0.9,
    gateOk: true,
    gateFailures: [],
  }
  check(clean(verifyArtifact(complete({ prd: goodPrd }), { badgeFiles: [] })), 'PRD gateOk=true 且数字自洽应判过')
  checkFails(
    verifyArtifact(complete({ passed: true, prd: { ...goodPrd, gateOk: false, gateFailures: ['membership 0.5 < 地板 0.9'] } }), {
      badgeFiles: [],
    }),
    'PRD 提取腿 gateOk=false',
    'passed=true 但 PRD gateOk=false 必须判红（P12：PRD 门禁已进入 passed）'
  )
  checkFails(
    verifyArtifact(complete({ prd: { ...goodPrd, membershipRate: 0.8 } }), { badgeFiles: [] }),
    '门禁判定与数字矛盾',
    'PRD gateOk=true 但 membership 低于地板，必须判红（产物自相矛盾）'
  )
  checkFails(
    verifyArtifact(complete({ prd: { ...goodPrd, measured: 20 } }), { badgeFiles: [] }),
    '不完整不能算过',
    'PRD gateOk=true 但有行未测到，必须判红'
  )
  checkFails(
    verifyArtifact(
      complete({ prd: { ...goodPrd, compileCompiled: 21, compileFailure: 1, compileRate: Number((21 / 22).toFixed(4)) } }),
      { badgeFiles: [] }
    ),
    '门禁判定与数字矛盾',
    'PRD gateOk=true 但编译有失败，必须判红'
  )
  // 老产物没有 gateOk：不得因此判红（恒红 = 红盲）。
  check(
    clean(verifyArtifact(complete({ prd: { cases: 22, measured: 22, notMeasured: 0, membershipCorrect: 181, membershipTotal: 190, membershipRate: 0.9526 } }), { badgeFiles: [] })),
    '无 gateOk 的旧 PRD 块不得判红'
  )
}

// ─── P12：失败记录不得撤回已发布的完整测量 ─────────────────────────────────
{
  check(failedRecordTarget(null) === 'primary', '没有旧产物 ⟹ 失败记录写主文件（失败必须可诊断）')
  check(failedRecordTarget({ measurement: 'failed' }) === 'primary', '上次也是失败 ⟹ 仍写主文件（没有可撤回的数字）')
  check(failedRecordTarget({}) === 'primary', 'pre-AN-03 旧产物 ⟹ 写主文件')
  check(failedRecordTarget(complete()) === 'sidecar', '已有完整测量 ⟹ 失败记录写旁路，主产物/徽章不动')
  check(
    failedRecordTarget(complete({ measurement: 'complete-gated-leg-only' })) === 'sidecar',
    'complete-gated-leg-only 同样是可撤回的已发布测量'
  )
}

// ─── 徽章与产物双向对齐（公开发布面） ─────────────────────────────────────
{
  check(
    clean(verifyArtifact(complete(), { badgeFiles: [badgeFile({ message: '96.0%' })] })),
    '徽章数字与产物一致（1 位小数四舍五入）应判过'
  )
  checkFails(
    verifyArtifact(complete(), { badgeFiles: [badgeFile({ message: '95.0%' })] }),
    '产物是 96.0%',
    '徽章数字与产物不符必须判红'
  )
  checkFails(
    verifyArtifact(complete(), { badgeFiles: [badgeFile({ message: 'pending' })] }),
    '既不是百分比也不是灰度占位',
    '畸形徽章 message 必须判红（此前被静默跳过）'
  )
  checkFails(
    verifyArtifact(complete(), { badgeFiles: [badgeFile({ message: 96 })] }),
    '既不是百分比也不是灰度占位',
    '非字符串 message 同样必须判红'
  )
  checkFails(
    verifyArtifact(complete(), { badgeFiles: [badgeFile({ message: 'measurement failed' })] }),
    '仍写着 measurement failed',
    '产物有分数而徽章仍是灰度，必须判红（发布面落后于产物）'
  )
  check(
    clean(
      verifyArtifact(
        { ...complete(), measurement: 'failed', failures: ['x'], definition95: undefined, attributeAccuracy: undefined },
        { badgeFiles: [badgeFile({ message: 'measurement failed' })] }
      )
    ),
    '失败产物 + 灰度徽章应判过'
  )
  checkFails(
    verifyArtifact(
      { ...complete(), measurement: 'failed', failures: ['x'], definition95: undefined },
      { badgeFiles: [badgeFile({ message: '96.0%' })] }
    ),
    '产物没有对应分数',
    '徽章有数字而产物没分数，必须判红（公开面不得先于测量）'
  )
  // 片段/ scoped 徽章走各自的取值器，不是复用 definition95。
  check(
    clean(
      verifyArtifact(complete({ inSchemaIntentScoped: 0.85 }), {
        badgeFiles: [badgeFile({ message: '85.0%' }, (a) => a.inSchemaIntentScoped)],
      })
    ),
    'scoped 徽章按自身取值器比对'
  )
  // 徽章文件缺失不是失败（失败产物可能只写灰度；文件本身也可能尚未生成）。
  check(
    clean(verifyArtifact(complete(), { badgeFiles: [[join(tmp, 'does-not-exist.json'), (a) => a.definition95?.rate]] })),
    '徽章文件缺失时跳过徽章判据（不判红）'
  )
}

// ─── 行级重放：产物必须自证「补跑没改分母」 ────────────────────────────────
// 重放是唯一会让同一条语料被答两次的路径。分母若因此变大/变小，分数会「看起来好一点」
// 而没有任何其它信号 —— 故对账恒等式写进产物自证。
{
  // 正常形状：重放过的行都补回来了，且 attempted = recovered + stillUnmeasured。
  check(
    clean(
      verifyArtifact(
        complete({ replay: { crud: { attempted: 3, recovered: 3, stillUnmeasured: 0, skippedModelFailure: 2, skippedOverCap: 0, aborted: false }, fragments: null } }),
        { badgeFiles: [] }
      )
    ),
    '重放对账成立且仍没测到为 0 时不得判红（正常批次）'
  )
  check(
    clean(verifyArtifact(complete({ replay: { crud: null, fragments: null } }), { badgeFiles: [] })),
    '两腿都为 null（本次无需重放）是正常情况，不得判红'
  )
  // 反例 1：对账不成立（写入方把「出现几次算几行」的旧语义漏回来）。
  checkFails(
    verifyArtifact(
      complete({ replay: { crud: { attempted: 3, recovered: 2, stillUnmeasured: 0, skippedModelFailure: 0, skippedOverCap: 0, aborted: false }, fragments: null } }),
      { badgeFiles: [] }
    ),
    '对账不成立',
    'recovered + stillUnmeasured ≠ attempted'
  )
  // 反例 2：recovered > attempted —— 「补回的比尝试的还多」是自相矛盾。
  checkFails(
    verifyArtifact(
      complete({ replay: { crud: { attempted: 1, recovered: 2, stillUnmeasured: 0, skippedModelFailure: 0, skippedOverCap: 0, aborted: false }, fragments: null } }),
      { badgeFiles: [] }
    ),
    '对账不成立',
    'recovered 超过 attempted'
  )
  // 反例 3：字段非法（缺 aborted / 负数）。
  checkFails(
    verifyArtifact(
      complete({ replay: { crud: { attempted: 2, recovered: -1, stillUnmeasured: 3, skippedModelFailure: 0, skippedOverCap: 0 }, fragments: null } }),
      { badgeFiles: [] }
    ),
    '字段非法',
    '负数 / 缺 aborted'
  )
  // 反例 4：passed=true 却仍有行没补回来 —— 与 AN-18 的「未测到不得发布为通过」同一条纪律。
  checkFails(
    verifyArtifact(
      complete({
        passed: true,
        replay: { crud: { attempted: 2, recovered: 1, stillUnmeasured: 1, skippedModelFailure: 0, skippedOverCap: 0, aborted: true }, fragments: null },
      }),
      { badgeFiles: [] }
    ),
    'stillUnmeasured',
    'passed=true 但有行没测到'
  )
}


// ── G8：产物新鲜度上限（超期必须显式降级，而不是静默报绿）──────────────
// 背景：此前只有「commit 不一致」的警告，于是一份半年前测的准确率可以永远以
// 「当前读数」的姿态挂在徽章与文档上 —— 自洽但不代表今天的代码。
{
  const NOW = Date.parse('2026-12-12T00:00:00Z')
  const OLD = '2026-06-01T00:00:00.000Z'
  const fresh = complete()
  const stale = { ...complete(), measuredAt: OLD }
  const declared = { ...stale, staleReading: true, staleReason: '夜间评测停跑' }
  const noDate = { ...complete(), measuredAt: undefined }

  const freshFailures = verifyArtifact(fresh, { badgeFiles: [], now: NOW }).failures
  check(
    !freshFailures.some((f) => f.includes('天')),
    'G8：14 天内的产物不得因时效被判红',
  )

  const staleFailures = verifyArtifact(stale, { badgeFiles: [], now: NOW }).failures
  check(
    staleFailures.some((f) => f.includes('天') && f.includes('staleReading')),
    'G8：超期且未声明降级必须判红，并指出两条解法（重跑 / staleReading）',
  )

  const declaredRes = verifyArtifact(declared, { badgeFiles: [], now: NOW })
  check(clean(declaredRes), 'G8：超期但显式声明 staleReading 必须判过（降级是声明）')
  check(
    declaredRes.warnings.some((w) => w.includes('历史读数')),
    'G8：降级后必须仍持续打印「历史读数」警告（不能沉默）',
  )

  const noDateFailures = verifyArtifact(noDate, { badgeFiles: [], now: NOW }).failures
  check(
    noDateFailures.some((f) => f.includes('measuredAt')),
    'G8：缺 measuredAt 的产物必须判红（无法判断时效）',
  )
}

rmSync(tmp, { recursive: true, force: true })

if (failures.length) {
  console.error(`\nartifact meta-eval FAILED: ${failures.length}/${checks} 处断言未过`)
  process.exit(1)
}
console.log(`artifact meta-eval OK — ${checks} 条判据全部咬得住（完整测量自证 + 徽章双向对齐）。✔`)
