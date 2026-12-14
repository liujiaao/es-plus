/**
 * A39 —— 工具的 **per-call 超时与取消**。
 *
 * ## 缺陷
 *
 * 此前每个工具都是「调用 → 等 handler 返回」，**没有任何时间上限、也没有取消通道**。
 * 对本仓的工具来说这不是理论问题：
 *
 *   · 生成器是纯计算，但输入可以很大（整份大 schema / 深嵌套 surfaces）；
 *   · 宿主（IDE / Agent）有自己的超时预算，超时后它无法通知我们 —— 我们这边的计算
 *     还会继续跑，占着 CPU 与内存，而宿主已经放弃了这次结果；
 *   · 用户点「取消」时，SDK 会在 `extra.signal` 上发 abort，但 handler 从没看过它。
 *
 * 结果：宿主看到超时，我们却不知道；下一次调用叠加上一次没结束的计算。
 *
 * ## 修法
 *
 * 挂在**已有的唯一包装点**（`_arg-guard.ts` 里那个同时覆盖 `registerTool` 与旧式
 * `tool` 的 wrapped 函数）——不另开一条注册链。新增工具自动继承，不需要记得加。
 *
 * 行为：
 *   1. `extra.signal` 已 abort → 立即返回「已取消」，**不启动 handler**；
 *   2. handler 超时 → 返回**可操作**的错误（说明「本次没有任何结果」+ 怎么缩输入 /
 *      怎么调超时），而不是让宿主干等；
 *   3. 超时/取消一律 `isError: true`，与 `validate_config` 的错误语义一致。
 *
 * 默认 60s，可用 `ES_PLUS_TOOL_TIMEOUT_MS` 覆盖，`0` = 关闭（本地调试大输入的逃生舱）。
 * 为什么 60s：本仓最快的工具 <50ms、最慢的 `generate_composition` 压测 <2s ——
 * 60s 已比正常慢两个数量级，只会命中「输入异常巨大」或「逻辑死循环」。
 */

const DEFAULT_TIMEOUT_MS = 60_000

/** 读环境覆盖；非法值回落默认（环境变量拼错不该让服务器起不来） */
export function resolveToolTimeoutMs(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.ES_PLUS_TOOL_TIMEOUT_MS
  if (raw === undefined || raw === '') return DEFAULT_TIMEOUT_MS
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 0) return DEFAULT_TIMEOUT_MS
  return n
}

/** 超时/取消时回给宿主的结果（MCP 工具结果形状） */
function errorResult(text: string) {
  return {
    isError: true,
    content: [{ type: 'text' as const, text }],
  }
}

/**
 * 执行 `run()` 并施加超时 / 取消。**纯函数式**：不改 server、不改 handler。
 *
 * @param name 工具名（错误正文里要指名道姓）
 * @param run 真正执行 handler 的闭包
 * @param extra MCP SDK 的 RequestHandlerExtra（可能带 `signal`）
 * @param timeoutMs 超时毫秒；0 = 关闭
 */
export async function withToolTimeout(
  name: string,
  run: () => unknown,
  extra: { signal?: AbortSignal } | undefined,
  timeoutMs: number = resolveToolTimeoutMs(),
): Promise<unknown> {
  const signal = extra?.signal

  // ① 开始前已被取消：不启动 handler
  if (signal?.aborted) {
    return errorResult(
      `工具 ${name} 在开始前就被取消（宿主 aborted）。本次没有执行任何计算 —— ` +
        '可以稍后重试，或缩小输入后重试。',
    )
  }

  // timeoutMs === 0：显式关闭（本地逃生舱）
  if (!timeoutMs) return run()

  let onAbort: (() => void) | undefined
  const aborted = new Promise<never>((_, reject) => {
    if (!signal) return
    onAbort = () => reject(Object.assign(new Error('aborted'), { __aborted: true }))
    signal.addEventListener('abort', onAbort, { once: true })
  })

  let timer: ReturnType<typeof setTimeout> | undefined
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(Object.assign(new Error('timeout'), { __timeout: true })),
      timeoutMs,
    )
    timer.unref?.()
  })

  try {
    // handler 同步抛错照常冒泡（不是超时）；Promise.race 已用 Promise.resolve 包住
    return await Promise.race([Promise.resolve(run()), aborted, timedOut])
  } catch (e) {
    const err = e as { __timeout?: boolean; __aborted?: boolean }
    if (err?.__timeout) {
      return errorResult(
        `工具 ${name} 超过 ${Math.round(timeoutMs / 1000)}s 未返回，已中止等待。` +
          '\n\n本次**没有产出任何结果**（不是部分成功）。常见原因与改法：' +
          '\n  · 输入过大（整份 schema / 深层嵌套 surfaces）→ 拆小后分次生成；' +
          '\n  · 需要更长时间时，在服务器环境里设置 ES_PLUS_TOOL_TIMEOUT_MS（毫秒）。',
      )
    }
    if (err?.__aborted) {
      return errorResult(`工具 ${name} 已被宿主取消，本次没有产出结果。`)
    }
    throw e
  } finally {
    if (timer) clearTimeout(timer)
    if (onAbort && signal) signal.removeEventListener('abort', onAbort)
  }
}
