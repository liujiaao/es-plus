/**
 * P12 — 已发布评测产物的**新鲜度与分支语义**。
 *
 * ## 与 `artifact.mjs` 的分工
 *
 * `verifyArtifact` 回答「这份产物自己说的话前后一致吗」——它与分支无关，任何 ref 上都该绿。
 * 本模块回答另一个问题：**这个分支允许发布什么样的数字，以及它还能算数多久**。
 * 两者都必需：产物可以完全自洽却已经三周没刷新；也可以很新却是 `measurement: failed`。
 *
 * ## 当前的四类失效（本模块逐条封死）
 *
 * 1. **失败覆盖成功**：一次中继全灭把 407 行全部记成「未测到」，失败分支直接覆盖
 *    `last-accuracy.json` 与徽章，于是一份真实的 88.14% 被一份「没测到」抹掉。
 *    修法在写入方（`eval-llm.mjs` 写到 `FAILED_ACCURACY_FILE`）；本模块校验旁路文件
 *    存在时它**确实**是失败记录，且主产物仍是完整测量。
 * 2. **发布分支上长期没有完整测量**：master 的徽章是公开面，`failed`/legacy 产物
 *    不该被当作「可以算数的数字」。master 上判红；其它分支只警告（本地快照天然落后）。
 * 3. **数字描述的是旧语料 / 旧 prompt**：`corpusHash` 与当前语料不符，或
 *    `promptFingerprint` 与当前源码不符。master 上判红；其它分支警告。
 * 4. **数字太旧**：`measuredAt` 超过上限（默认 7 天）。**默认只警告**（master 上也只警告）：
 *    外部模型 / 中继故障会让 nightly 断更，不该因此阻断文档部署；警告会提示开 issue / 刷新。
 *    发版前由 `release:preflight` 调用 `--release`（或 `ESPLUS_EVAL_RELEASE=1`）把过期、
 *    不完整、指纹不符**全部升级为硬失败**（与分支无关），避免把旧数字当发布事实。
 *
 * `commit` 漂移**永远只警告**：nightly 是「先测量、后提交产物」，所以 master 上产物的
 * `commit` 天然是提交它的那次 commit 的父提交 —— 把它判红会让 master 每次全绿变红。
 *
 * ## 两种模式
 *
 *   · 默认（一致性 / 文档部署）：第 2/3 类在 master 上红、其它分支警告；第 4 类**只警告**。
 *   · `--release` / `ESPLUS_EVAL_RELEASE=1`：第 2/3/4 类一律硬失败（不看分支），供
 *     `release:preflight` 在发版前强制要求「完整、当前、且足够新」的测量。
 *
 * ## 为什么分支语义不能塞进 `verifyArtifact`
 *
 * PR/本地工作区里的产物是旧快照（`develop` 领先 master 若干提交），把它当红会让
 * 「每次改语料都红一次」；而 master 上继续只警告，则发布面可以在无人察觉的情况下
 * 停更数周。两种环境的正确答案不同，判据就必须知道自己在哪种环境里。
 */
import { execSync } from 'node:child_process'
import { diffPromptFingerprint, isPromptFingerprint } from './prompt-fingerprint.mjs'

export const PUBLISHED_BRANCH = 'master'
export const MAX_STALE_DAYS = 7
export const DAY_MS = 86_400_000
/** `--release` 的等价环境变量；`release:preflight` 在子进程里也可用它。 */
export const RELEASE_ENV = 'ESPLUS_EVAL_RELEASE'
export const RELEASE_FLAG = '--release'

/**
 * 是否进入「发布强校验」模式：CLI 传 `--release` 或环境变量 `ESPLUS_EVAL_RELEASE=1/true`。
 * 两种入口都保留，方便 CI / 本地 / 预检脚本以各自顺手的方式调用同一套判据。
 */
export function detectReleaseMode({ argv = [], env = process.env } = {}) {
  if (argv.includes(RELEASE_FLAG)) return true
  return /^(?:1|true|yes)$/i.test(String(env[RELEASE_ENV] ?? '').trim())
}

/** 环境变量优先（可测），其次 GitHub 的 ref（PR 是 `123/merge`，天然不是 master），最后问 git。 */
export function detectBranch(env = process.env, gitBranch = null) {
  if (env.ESPLUS_EVAL_BRANCH) return env.ESPLUS_EVAL_BRANCH
  if (env.GITHUB_REF_NAME) return env.GITHUB_REF_NAME
  if (gitBranch !== null) return gitBranch
  return null
}

/** `git rev-parse --abbrev-ref HEAD`；detached 时返回 null（按非发布分支处理）。 */
export function currentBranch() {
  try {
    const b = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim()
    return b && b !== 'HEAD' ? b : null
  } catch {
    return null
  }
}

export const isCompleteMeasurement = (m) => m === 'complete' || m === 'complete-gated-leg-only'

/**
 * @param {object} ctx
 * @param {object} ctx.artifact        `last-accuracy.json` 的内容
 * @param {string|null} ctx.branch     当前分支（`detectBranch`）
 * @param {string|null} [ctx.headCommit]
 * @param {string|null} [ctx.corpusHash] 当前语料指纹
 * @param {object|null} [ctx.promptFingerprint] 当前源码渲染出的模型输入指纹
 *        （由 `prompt-sources.mjs` 采集；不传则跳过这一条判据）
 * @param {number} [ctx.now]           ms（默认 Date.now()，测试可注入）
 * @param {number} [ctx.maxDays]       新鲜度上限
 * @param {string} [ctx.publishedBranch]
 * @param {boolean} [ctx.release]      `--release` 强校验：过期 / 不完整 / 指纹缺失或不符全部硬失败
 * @returns {{failures: string[], warnings: string[]}}
 */
export function evaluateFreshness({
  artifact,
  branch,
  headCommit = null,
  corpusHash = null,
  promptFingerprint = null,
  now = Date.now(),
  maxDays = MAX_STALE_DAYS,
  publishedBranch = PUBLISHED_BRANCH,
  release = false,
} = {}) {
  const failures = []
  const warnings = []

  if (!artifact || typeof artifact !== 'object') {
    return { failures: ['产物不是对象 —— 无法判断新鲜度'], warnings }
  }

  const onPublishedBranch = branch === publishedBranch
  // 同一条判据在发布分支上是红、在其它分支上是警告，但消息必须说明「这里为什么只警告」，
  // 否则本地看到一行警告会以为 master 上也是同样的宽松。`--release` 下不看分支：发布前
  // 无论从哪个分支跑，都必须是完整、当前、足够新的测量。
  const publish = (msg) => {
    if (release) failures.push(`${msg}（--release 模式：发布前必须满足）`)
    else if (onPublishedBranch) failures.push(msg)
    else warnings.push(`${msg}（分支 ${branch ?? '(detached)'} 只警告；${publishedBranch} 上判红）`)
  }

  const measurement = artifact.measurement
  if (!isCompleteMeasurement(measurement)) {
    publish(
      `产物不是一次完整测量（measurement=${measurement ?? '(缺失)'}）—— ` +
        `发布分支必须有一份能核对门禁分母的数字；诊断请看失败记录旁路文件`
    )
  }

  if (typeof artifact.measuredAt !== 'string' || !Number.isFinite(Date.parse(artifact.measuredAt))) {
    publish(`产物 measuredAt 非法：${JSON.stringify(artifact.measuredAt)} —— 无法判断新鲜度`)
  } else {
    const ageDays = (now - Date.parse(artifact.measuredAt)) / DAY_MS
    if (ageDays > maxDays) {
      const staleMsg =
        `产物已 ${ageDays.toFixed(1)} 天未刷新（上限 ${maxDays} 天）—— ` +
        `徽章/门禁读到的数字已经过期，nightly 可能断了`
      // 默认不判红：外部模型 / 中继故障不该阻断文档部署；发版前由 --release 强制刷新。
      if (release) {
        failures.push(`${staleMsg}（--release 模式：发布前必须刷新，不能带过期读数发版）`)
      } else {
        warnings.push(
          `${staleMsg}（只警告：master 上也不判红，避免外部模型/中继故障阻断文档部署；` +
            `请开 issue 并刷新，发布前用 --release / npm run release:preflight 强校验）`
        )
      }
    } else if (ageDays < -0.5) {
      warnings.push(`产物 measuredAt 在未来 ${(-ageDays).toFixed(1)} 天（时钟偏差？）`)
    }
  }

  if (corpusHash) {
    if (!artifact.corpusHash) {
      publish('产物缺 corpusHash —— 无法证明数字描述的是当前语料')
    } else if (artifact.corpusHash !== corpusHash) {
      publish(
        `产物 corpusHash ${artifact.corpusHash} ≠ 当前语料 ${corpusHash}` +
          ` —— 已发布的数字描述的是旧语料，需要一次新的完整测量`
      )
    }
  }

  // prompt 指纹与语料指纹同一条纪律：数字必须能被证明「是用当前这份 system prompt 测的」。
  // 旧产物没有这个键 → 只警告（不能让它红到下一次全量跑批为止，恒红 = 红盲）；
  // 有键但不一致 → 与 corpusHash 不符同样处理（master 上红、其它分支警告）：
  // prompt 改了而没重测，徽章上的数字就属于另一版教法，读者却会当成当前成绩。
  if (promptFingerprint) {
    if (artifact.promptFingerprint == null) {
      const msg =
        '产物无 `promptFingerprint`（模型输入指纹）—— 下一次全量跑批会补齐；' +
        '在补齐前，无法证明这份数字对应的 system prompt 仍是当前源码'
      // 默认只警告（不能红到下一次全量跑批为止，恒红 = 红盲）；发版前 --release 必须能证明。
      if (release) failures.push(`${msg}（--release 模式：发布前必须补齐指纹）`)
      else warnings.push(msg)
    } else if (isPromptFingerprint(artifact.promptFingerprint)) {
      const diffs = diffPromptFingerprint(artifact.promptFingerprint, promptFingerprint)
      if (diffs.length) {
        publish(
          `产物 promptFingerprint 与当前源码不一致（${diffs.join('；')}）—— ` +
            `已发布的数字是用另一版 system prompt 测出来的，需要一次新的完整测量`
        )
      }
    }
    // 结构非法的情形由 `verifyArtifact` 判红（与分支无关），此处不重复报。
  }

  // 只警告：nightly 先测量、后提交产物（见文件头）。
  if (headCommit && artifact.commit && artifact.commit !== headCommit) {
    warnings.push(
      `产物 commit ${String(artifact.commit).slice(0, 8)} ≠ HEAD ${headCommit.slice(0, 8)}` +
        `（nightly 先测量后提交，master 上天然落后一个提交；工作区旧快照同理）`
    )
  }

  return { failures, warnings }
}

/**
 * 失败记录旁路文件的结构判定（复用 `verifyArtifact` 的「失败记录不得发布数字」等纪律，
 * 由调用方传入；这里只补旁路文件独有的、便宜且确定的形状检查）。
 *
 * `mainArtifact` 传入时再钉一条**成对**不变量：旁路文件只在「主产物仍是一份完整测量」
 * 时才有意义。若两份都不是完整测量，说明写入方在某个分支上漏判了，读者会看到两份失败
 * 记录却没有任何可算数的数字。
 */
export function evaluateFailedSidecar(sidecar, { mainArtifact = null } = {}) {
  const failures = []
  if (!sidecar || typeof sidecar !== 'object') {
    failures.push('失败记录旁路文件不是对象')
    return { failures }
  }
  if (sidecar.measurement !== 'failed') {
    failures.push(`失败记录旁路文件的 measurement=${JSON.stringify(sidecar.measurement)}，必须是 'failed'`)
  }
  if (!Array.isArray(sidecar.failures) || sidecar.failures.length === 0) {
    failures.push('失败记录旁路文件必须有非空的 failures[]（否则无法诊断为什么没测到）')
  }
  if (mainArtifact && !isCompleteMeasurement(mainArtifact.measurement)) {
    failures.push(
      `失败记录旁路文件存在，但主产物的 measurement=${mainArtifact.measurement ?? '(缺失)'} —— ` +
        '旁路文件只应在主产物保留完整测量时存在（否则没有可撤回的数字）'
    )
  }
  return { failures }
}

/**
 * W5 逐行归因旁路文件 —— 只校验「它属于主产物那一次测量」。
 *
 * 归因比读数**更容易**悄悄过期：它会跟着 nightly 一起提交，但没有任何守卫绑定它，
 * 于是「跨维度命中率」会一直描述几周前那批预测。判据不用时间（一次测量内部的
 * measuredAt 允许缺省），而用**同一性**：语料哈希、尺子版本、模型、门禁读数、K 必须
 * 与主产物逐项相同。少一项就说明两份文件不是同一次跑批写的。
 *
 * 归因可以来自 `rescore`（零 API 复算），那时 `rulerVersion` 是**当前**尺子、而
 * 主产物是当次跑批的尺子 —— 这种「新尺子量旧产物」刻意**不**当发布面产物提交；
 * 若真有人提交，这里会红，提示它不能冒充当前测量的归因。
 */
export function evaluateMissesSidecar(misses, { mainArtifact = null } = {}) {
  const failures = []
  if (!misses || typeof misses !== 'object') {
    failures.push('逐行归因旁路文件不是对象')
    return { failures }
  }
  if (!mainArtifact) return { failures }
  const pairs = [
    ['corpusHash', misses.corpusHash, mainArtifact.corpusHash],
    ['rulerVersion', misses.rulerVersion, mainArtifact.rulerVersion],
    ['model', misses.model, mainArtifact.model],
  ]
  for (const [key, a, b] of pairs) {
    if (a !== b) {
      failures.push(
        `逐行归因的 ${key}=${JSON.stringify(a)} 与主产物 ${JSON.stringify(b)} 不同 —— ` +
          '归因必须与已发布读数来自同一次测量'
      )
    }
  }
  const gateRate = misses.gate?.rate ?? null
  const mainRate = mainArtifact.definition95?.rate ?? null
  if (gateRate !== mainRate) {
    failures.push(
      `逐行归因的 gate.rate=${JSON.stringify(gateRate)} 与主产物 definition95.rate=${JSON.stringify(mainRate)} 不同`
    )
  }
  if (misses.convergeK !== mainArtifact.definition95?.k) {
    failures.push(
      `逐行归因的 convergeK=${JSON.stringify(misses.convergeK)} 与主产物 definition95.k=${JSON.stringify(mainArtifact.definition95?.k)} 不同`
    )
  }
  if (!Array.isArray(misses.rows) || typeof misses.failing !== 'number' || typeof misses.total !== 'number') {
    failures.push('逐行归因缺少 rows[] / failing / total（结构不完整，无法用于定位）')
  } else if (misses.rows.length !== Math.min(misses.failing, 400)) {
    failures.push(
      `逐行归因 rows.length=${misses.rows.length} 与 min(failing,400)=${Math.min(misses.failing, 400)} 不符 ` +
        '（截断规则必须与 summarizeMisses 一致）'
    )
  }
  return { failures }
}
