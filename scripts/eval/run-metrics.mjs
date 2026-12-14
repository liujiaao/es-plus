/**
 * 跑批指标聚合（纯函数）—— **唯一实现**。
 *
 * ## 为什么抽出来
 *
 * `scripts/eval/rescore.mjs` 要用一份落盘的预测（dump）离线重算同一批指标。
 * 如果 rescore 另写一份聚合，两段代码迟早漂移，而漂移的表现是「复算与产物对不上」——
 * 读者会先怀疑打分器，实际是复制品不同步。
 *
 * 因此本文件是 CRUD / 片段两条腿指标聚合的唯一实现：`eval-llm.mjs`（真跑批）与
 * `rescore.mjs`（离线复算）都调它。**判据（`definition95` / `core` / `scoped` / 各维度）
 * 的定义仍只在 `scorers.mjs`**——这里只做「把逐行结果按同一口径求和」，不含任何新口径。
 *
 * ## 口径纪律（与 eval-llm.mjs 头部一致，改动前先读那里）
 *
 *   - 门禁语言是 zh；en 只观测，不进门禁数字。
 *   - heldout = zh 行中非 few-shot 派生的那些；留出集为空时才退回全量（避免除零）。
 *   - `model-failure` 行（模型答错）**在成绩里**并按 0 计；它由逐行 `byCapability` 的
 *     applicable=false 体现 —— 这里不改写任何行的分数。
 *   - 片段腿与 CRUD 腿是两套独立分母，绝不合并。
 */

import { CAPABILITY_SCORERS, meets95Definition, summarize95, summarizeConvergence, summarizeSchemaRepair } from './scorers.mjs'
import { summarizeCompile } from './compile-leg.mjs'

/**
 * 「≤K 轮收敛」的 K。
 *
 * 用户拍板的 95% 定义是「scoped zero-edit ∨ ≤K 轮收敛」，K 与 scoped 维度集同源
 * （AI-33②）。此前它是 `eval-llm.mjs` 里的一个裸常量，rescore 无法引用 ⟹ 复算会
 * 悄悄用另一个 K。现在单点定义在这里，两处都 import。
 */
export const CONVERGE_K = 3

const meanOf = (rows) => (sel) => (rows.length ? rows.reduce((a, r) => a + sel(r), 0) / rows.length : 0)

/**
 * CRUD 腿指标聚合。
 *
 * @param {Array<object>} rows 逐行结果（含 lang / fewshotDerived / exactIntent* / propF1 /
 *        attrAcc / actionsF1 / byCapability / convergence / compiles / error）
 * @param {{convergeK?: number}} [opts]
 * @returns {object} 与 eval-llm.mjs 原内联聚合逐字段同名，便于直接解构替换
 */
export function computeCrudMetrics(rows, { convergeK = CONVERGE_K } = {}) {
  const zhRows = rows.filter((r) => r.lang === 'zh')
  const enRows = rows.filter((r) => r.lang === 'en')
  const n = zhRows.length
  const heldout = zhRows.filter((r) => !r.fewshotDerived)
  const fewshotRows = zhRows.filter((r) => r.fewshotDerived)

  const meanAll = meanOf(zhRows)
  const meanHeldout = meanOf(heldout)
  const meanFewshot = meanOf(fewshotRows)

  const exact = meanAll((r) => (r.exactIntentCore ? 1 : 0))
  const exactHeldout = heldout.length ? meanHeldout((r) => (r.exactIntentCore ? 1 : 0)) : null
  const exactFewshot = fewshotRows.length ? meanFewshot((r) => (r.exactIntentCore ? 1 : 0)) : null
  const exactFull = meanAll((r) => (r.exactIntentFull ? 1 : 0))
  const exactFullHeldout = heldout.length ? meanHeldout((r) => (r.exactIntentFull ? 1 : 0)) : null
  const exactScoped = meanAll((r) => (r.exactIntentScoped ? 1 : 0))
  const exactScopedHeldout = heldout.length ? meanHeldout((r) => (r.exactIntentScoped ? 1 : 0)) : null
  const propF1 = meanAll((r) => r.propF1?.f1 ?? 0)
  // 属性准确率只在「有共享字段」的行上有定义（scorers 返回 null）。对 null 行取 0 会把
  // 「无可测项」当成「全错」，取 1 又会真空抬高 —— 故只在可测行上取均值并公布分母。
  const attrRows = zhRows.filter((r) => typeof r.attrAcc === 'number')
  const attrAcc = attrRows.length ? attrRows.reduce((a, r) => a + r.attrAcc, 0) / attrRows.length : null
  // 命名能力（观测量，不进门禁；Ruler v3 / R2）：被对齐到的字段里 **prop 写法也相同** 的占比。
  // label 身份放宽后，`propF1` 恒为 1 不再说明任何事 —— 「模型会不会给字段起名」这个能力
  // 只能靠这个数看见（它掉下去不影响分数，影响的是「人读产物时的可维护性」判断）。
  const propNameRows = zhRows.filter((r) => typeof r.propNameMatch === 'number')
  const propNameMatch = propNameRows.length
    ? propNameRows.reduce((a, r) => a + r.propNameMatch, 0) / propNameRows.length
    : null
  const actF1 = meanAll((r) => r.actionsF1?.f1 ?? 0)

  // B3 收敛（只观测、不门禁）：收敛语料 = 标了 refinements 的中文行；heldout 优先、空则退全量。
  // firstTurn=0 即 zero-edit 收敛（0 次纠正）；null = 喂完所有纠正仍未 scoped 命中。
  const convZhRows = zhRows.filter((r) => r.convergence)
  const convHeldout = convZhRows.filter((r) => !r.fewshotDerived)
  const convSource = convHeldout.length ? convHeldout : convZhRows
  const convStats = summarizeConvergence(
    convSource.map((r) => ({ firstTurn: r.convergence.firstTurn })),
    convergeK
  )

  // A26：schema 自修复与语义收敛**分开聚合**（两个不同的量，见 scorers.mjs 的
  // summarizeSchemaRepair 头注）。放进这里而不是 eval-llm，是为了让 rescore 离线复算
  // 也得到同一份数字 —— 口径只有一处实现。
  const schemaRepairStats = summarizeSchemaRepair(rows)

  // 「95% 定义」统一数：scoped zero-edit ∨ ≤K 轮收敛，按 per-row OR 聚合。
  const def95Rows = heldout.length ? heldout : zhRows
  const def95 = summarize95(def95Rows, convergeK)

  // en 腿（L1 ③）：同样的 95% 定义与 propSet，**只做不下降棘轮**（`ratchet.mjs`），
  // 不设绝对值线 —— en 的字段命名有自由度，绝对值会把「命名彩票」当能力缺口去压模型。
  // 分母 = en 的 heldout 行（与 zh 同口径：few-shot 派生行不参与泛化结论）。
  const enHeldout = enRows.filter((r) => !r.fewshotDerived)
  const enDef95 = summarize95(enHeldout, convergeK)
  const enPropSetApplicable = enHeldout.filter((r) => r.byCapability?.propSet?.applicable).length
  const enPropSetPass = enHeldout.filter((r) => r.byCapability?.propSet?.pass).length
  const enStats = {
    definition95: enDef95,
    propSet: {
      applicable: enPropSetApplicable,
      pass: enPropSetPass,
      rate: enPropSetApplicable ? Number((enPropSetPass / enPropSetApplicable).toFixed(4)) : null,
    },
  }

  // Tier A 编译门（AN-13）：分母 = **真有产物的行**（`error` 为空）。
  //
  // 分母**含 en 腿**（A5）：编译门问的是「发射器能不能把合法配置变成能编译的产物」，
  // 这与「模型答得对不对」无关，也**不**受观测腿样本偏置影响 —— 每条产物都是独立的
  // 一次发射，少几条只是少几条证据，不会像准确率那样把「没测到」算成「得 0 分」。
  // 而 en 行喂的是**英文 NL → 另一批配置**，正是「这类输入结构性过」里此前没被覆盖的那半边：
  // 只数 zh 时，`compileRate === 1` 的真实含义是「这批中文用例碰巧过」。
  // 门禁强度不因此改变口径：失败仍然是失败的**产物**，不是模型的语义 miss。
  const compileStats = summarizeCompile(rows, (r) => meets95Definition(r, convergeK))

  // 按维度在留出集上聚合：applicable=被多少 case 用到，pass=命中数，rate=命中率。
  // 注意 capRows 用的是 `rows`（含 en），与留出集口径**刻意不同**——沿用既有行为，
  // rescore 也必须一致，否则复算的 byCapability 会与产物对不上。
  const capRows = heldout.length ? heldout : rows
  const byCapability = {}
  for (const { key } of CAPABILITY_SCORERS) {
    let applicable = 0
    let pass = 0
    for (const r of capRows) {
      const c = r.byCapability?.[key]
      if (c && c.applicable) {
        applicable++
        if (c.pass) pass++
      }
    }
    byCapability[key] = {
      applicable,
      pass,
      rate: applicable ? Number((pass / applicable).toFixed(4)) : null,
    }
  }

  // 同一批维度的**门禁口径**视图（A3）：分母只数「金标真的钉了该维」的行。
  //
  // 为什么需要第二个分母：`byCapability` 的分母是全部 heldout 行，而门禁（`definition95`）
  // 只吃每行自己的 `pinnedDims`。于是「`dataOptions` 42.3%」看起来最急，实际只被 pin 了
  // 5 行 —— 按它排序会把预算投到一个对门禁几乎没有杠杆的维度上。两个口径并列公布，
  // 才分得清「这个维度差」与「这个维度差且重要」。
  // 计数口径刻意与 `byCapability` 同构（否则两列不可比）：只为**可判**的行进分母，
  // 一个 pin 了却不可判的 token（该维对这个 gold 不适用）从分母里消失，与 elsewhere 一致。
  const byCapabilityOnPinned = {}
  for (const { key } of CAPABILITY_SCORERS) {
    let applicable = 0
    let pass = 0
    for (const r of capRows) {
      // token 可以是整维（`dataOptions`）或字段级（`formtype:amount`）；两者都算「钉了这维」。
      const pinned = (r.pinnedDims ?? []).some((t) => t === key || t.startsWith(`${key}:`))
      if (!pinned) continue
      const c = r.byCapability?.[key]
      if (c && c.applicable) {
        applicable++
        if (c.pass) pass++
      }
    }
    byCapabilityOnPinned[key] = {
      applicable,
      pass,
      rate: applicable ? Number((pass / applicable).toFixed(4)) : null,
    }
  }

  // 门禁数字 = 用户拍板的「95% 定义」；core（四维 exactIntentCore）降为并列诊断。
  const coreRate = exactHeldout ?? exact
  const gateRate = def95.rate ?? 0

  return {
    zhRows,
    enRows,
    n,
    heldout,
    fewshotRows,
    exact,
    exactHeldout,
    exactFewshot,
    exactFull,
    exactFullHeldout,
    exactScoped,
    exactScopedHeldout,
    propF1,
    attrRows,
    attrAcc,
    propNameMatch,
    propNameRows,
    actF1,
    convZhRows,
    convHeldout,
    convStats,
    schemaRepairStats,
    def95,
    enStats,
    compileStats,
    compileRate: compileStats.rate,
    byCapability,
    byCapabilityOnPinned,
    coreRate,
    gateRate,
  }
}

/**
 * 逐行失败归因（W5）—— **只观测**，不参与任何门禁/徽章。
 *
 * ## 解决什么
 *
 * `scoreAll` 早就有 `attrMisses`（字段属性对不上），但产物只留聚合数字：
 * 「membership 48%」到底是哪些 case、漏的是哪个字段/面，复盘只能手工 rescore 再自己
 * 重跑判据。这里把失败行原样落盘（受上限约束），让产物自己带证据。
 *
 * ## 口径
 *
 * · 「失败」= 没过 95% 定义（`meets95Definition`）**或**该行有 error。过了的行不落盘。
 * · `scopedMisses` = 该行 pin 了但没命中的 token（`inTable:x` / `membership` / …），
 *   这正是 membership / dataOptions 这类弱维度的第一手数据。
 * · `errorKind` 与分数**分开**记：`model-failure` 是成绩（在分母里按 0 计），
 *   `no-answer`/`truncated` 是没测到 —— 两者在归因里不可混为「模型不会」。
 * · 上限只截断**体积**（400 行 × 每行 12 条），聚合计数始终是全量，`truncated` 显式报出。
 *
 * @param {Array<object>} rows 与 computeCrudMetrics 同一份逐行结果
 * @param {{convergeK?: number}} [opts]
 */
export function summarizeMisses(rows, { convergeK = CONVERGE_K } = {}) {
  const byDimension = {}
  for (const { key } of CAPABILITY_SCORERS) byDimension[key] = { applicable: 0, missed: 0 }

  const failing = []
  for (const r of rows) {
    const caps = r.byCapability ?? {}
    const failedCapabilities = []
    for (const { key } of CAPABILITY_SCORERS) {
      const c = caps[key]
      if (!c?.applicable) continue
      byDimension[key].applicable++
      if (!c.pass) {
        byDimension[key].missed++
        failedCapabilities.push(key)
      }
    }
    const passed = !r.error && meets95Definition(r, convergeK)
    if (passed) continue
    failing.push({
      file: r.file,
      lang: r.lang,
      heldout: !r.fewshotDerived,
      ...(r.error ? { errorKind: r.errorKind ?? 'unknown' } : {}),
      ...(failedCapabilities.length ? { failedCapabilities } : {}),
      ...(Array.isArray(r.scopedMisses) && r.scopedMisses.length
        ? { scopedMisses: r.scopedMisses.slice(0, 12) }
        : {}),
      ...(Array.isArray(r.attrMisses) && r.attrMisses.length ? { attrMisses: r.attrMisses.slice(0, 12) } : {}),
      ...(r.convergence ? { firstConvergedTurn: r.convergence.firstTurn } : {}),
    })
  }

  return {
    total: rows.length,
    failing: failing.length,
    notMeasured: rows.filter((r) => !!r.error).length,
    byDimension,
    rows: failing.slice(0, 400),
    truncated: Math.max(0, failing.length - 400),
  }
}

/**
 * 片段腿汇总（AI-SCENE-COVERAGE §1.2；只观测）。
 *
 * 口径纪律与 CRUD 一致：`model-failure` = 模型答错了 ⟹ **在成绩里**（记 0 分）；
 * `no-answer`/`truncated` = 没测到 ⟹ 不进分母，但必须显式报出条数。
 * 编译口径与 CRUD 的 Tier A 腿（AN-13）同一把尺子：分母 = **真有产物**的行。
 *
 * @param {Array<{error?:string|null, errorKind?:string|null, scene?:string, score?:object|null, compiles?:boolean}>} fragmentRows
 * @param {(kind: string|null|undefined) => boolean} isNotMeasured 未测到判据（repair-loop 提供）
 */
export function computeFragmentMetrics(fragmentRows, isNotMeasured) {
  const fragNotMeasuredRows = fragmentRows.filter((r) => r.error && isNotMeasured(r.errorKind))
  const fragMeasured = fragmentRows.filter((r) => !(r.error && isNotMeasured(r.errorKind)))
  const fragCompile = summarizeCompile(fragmentRows)
  const fragHit = (r, sel) => (r.score ? (sel(r.score) ? 1 : 0) : 0)
  const fragMean = (rs, sel) => (rs.length ? rs.reduce((a, r) => a + fragHit(r, sel), 0) / rs.length : null)

  // P3：片段腿的 gated witness 已切到 `generate_scene`。这里把四段摊开，避免
  // 「compiles=true」掩盖 route/intent/landing 的回退（例如路由器把场景分派错，
  // 但产物恰好也能编译）。只观测，不新增门禁判据。
  const sceneLegRows = fragmentRows.filter((r) => r.sceneLeg)
  const sceneLeg = {
    attempted: sceneLegRows.length,
    landed: sceneLegRows.filter((r) => r.sceneLeg.landing === 'fragment').length,
    rejected: sceneLegRows.filter((r) => r.sceneLeg.landing === 'rejected').length,
    // 其中「模型入参不被接受」的行：它们没有产物（不进编译分母），但按 0 分计入准确率。
    // 非模型侧拒绝由 `fragment-leg.mjs` 单独判红。
    rejectedModelSide: sceneLegRows.filter((r) => r.sceneLeg.rejectedKind === 'model-guard').length,
    intentRejected: sceneLegRows.filter((r) => r.sceneLeg.intent === 'rejected').length,
    witnessFailures: sceneLegRows.reduce((n, r) => n + (r.sceneLeg.witness?.length ?? 0), 0),
    byScene: {},
  }
  for (const scene of ['table', 'form', 'dialog']) {
    const rs = sceneLegRows.filter((r) => r.sceneLeg.route === scene)
    sceneLeg.byScene[scene] = rs.length
      ? {
          attempted: rs.length,
          landed: rs.filter((r) => r.sceneLeg.landing === 'fragment').length,
          rejected: rs.filter((r) => r.sceneLeg.landing === 'rejected').length,
          witnessFailures: rs.reduce((n, r) => n + (r.sceneLeg.witness?.length ?? 0), 0),
        }
      : null
  }

  const summary = {
    cases: fragmentRows.length,
    measured: fragMeasured.length,
    notMeasured: fragNotMeasuredRows.length,
    core: fragMean(fragMeasured, (s) => s.exactIntentCore),
    full: fragMean(fragMeasured, (s) => s.exactIntentFull),
    scoped: fragMean(fragMeasured, (s) => s.exactIntentScoped),
    stated: fragMean(fragMeasured, (s) => s.exactIntentStated),
    // 命名能力（观测量，与 CRUD 同源）：片段语料没有 en 腿，故全部按 label 对齐。
    propNameMatch: (() => {
      const vals = fragMeasured.map((r) => r.score?.propNameMatch).filter((v) => typeof v === 'number')
      return vals.length ? vals.reduce((a, v) => a + v, 0) / vals.length : null
    })(),
    compileRate: fragCompile.rate,
    compileMeasured: fragCompile.measured,
    compileCompiled: fragCompile.compiled,
    compileFailure: fragCompile.failure,
    sceneLeg,
    byScene: {},
    byDim: {},
  }
  for (const scene of ['table', 'form', 'dialog']) {
    const rs = fragMeasured.filter((r) => r.scene === scene)
    if (!rs.length) {
      summary.byScene[scene] = null
      continue
    }
    const sceneCompile = summarizeCompile(fragmentRows.filter((r) => r.scene === scene))
    summary.byScene[scene] = {
      cases: rs.length,
      core: fragMean(rs, (s) => s.exactIntentCore),
      full: fragMean(rs, (s) => s.exactIntentFull),
      scoped: fragMean(rs, (s) => s.exactIntentScoped),
      stated: fragMean(rs, (s) => s.exactIntentStated),
      compileRate: sceneCompile.rate,
    }
  }

  const fragDimAgg = {}
  for (const r of fragMeasured) {
    for (const [dim, v] of Object.entries(r.score?.byDim ?? {})) {
      if (!v.applicable) continue
      const a = (fragDimAgg[dim] ??= { applicable: 0, pass: 0 })
      a.applicable++
      if (v.pass) a.pass++
    }
  }
  for (const [dim, a] of Object.entries(fragDimAgg)) {
    summary.byDim[dim] = {
      applicable: a.applicable,
      pass: a.pass,
      rate: Number((a.pass / a.applicable).toFixed(4)),
    }
  }

  return { fragmentSummary: summary, fragNotMeasuredRows }
}
