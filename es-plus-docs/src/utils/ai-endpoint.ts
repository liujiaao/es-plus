/**
 * AI 接入点的解析规则（站点唯一的判断处）。
 *
 * 三种宿主，三种答案，**不要**在组件里各判一遍：
 *
 *   1. 本地开发：有 vite 同源代理 `/openai` → base 默认 `/openai/v1`，仍要访客自己的 key；
 *   2. 线上 + 自建中继：构建时注入 `VITE_AI_BASE_URL` + `VITE_AI_RELAY=true` →
 *      **免 key**（key 只在 `infra/ai-relay` 的环境变量里，浏览器永远看不到）；
 *   3. 线上 + 访客自带网关：什么都没注入 → base 留空、必须填 key 与网关。
 *
 * 第 2 条写错的代价是「页面看着能用、一按就 401」，所以 relay 只在
 * **两个变量同时成立**时才启用 —— 只给了 base 而没声明 relay 的，一律按第 3 条处理。
 *
 * 2026-12-08 线上事故补的两条铁律：
 *   · **Base URL 必须规范化**：用户填 `https://gateway.example.com`（无 `/v1`）时，
 *     站点会请求 `/chat/completions`，很多网关返回的是 **HTML 首页（HTTP 200）** ——
 *     `res.json()` 失败后静默回退到规则引擎，看起来像「AI 没理解意图」。规范化只补
 *     标准 OpenAI 路径，不猜非标准网关的自定义前缀。
 *   · **保存前必须探活**：`GET {base}/models` 拿不到 JSON 就禁止保存，别让一次配置
 *     错误在后面表现为「AI 生成质量差」。
 */
export interface AiEnvVars {
  VITE_AI_BASE_URL?: string
  VITE_AI_MODEL?: string
  VITE_AI_RELAY?: string
  /** vite 的 import.meta.env.DEV */
  DEV?: boolean
}

export interface AiEndpoint {
  baseUrl: string
  model: string
  /** 中继模式：上游密钥由中继托管，访客无需填 key */
  relay: boolean
  /** 是否必须由访客填写 API Key */
  keyRequired: boolean
}

const DEV_PROXY_BASE = '/openai/v1'
const DEFAULT_MODEL = 'gpt-4o-mini'

/**
 * 规范化 OpenAI 兼容 Base URL：
 *
 * - 去首尾空白与末尾 `/`；
 * - 误把 `…/chat/completions` 当 base 填进来 → 去掉（站点自己会拼）；
 * - 无路径（`https://host`）或只有 `/` → 补 `/v1`；
 * - 已有路径（`/v1`、`/openai/v1`、自建前缀 `/api/openai`）→ 原样保留，**不猜**。
 */
export function normalizeAiBaseUrl(raw: string | undefined): string {
  let url = (raw ?? '').trim()
  if (!url) return ''
  url = url.replace(/\/+$/, '')
  url = url.replace(/\/chat\/completions$/i, '')
  // 相对路径（vite 代理）不做 /v1 补全：默认值本身就是 /openai/v1。
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) return url
  try {
    const u = new URL(url)
    if (u.pathname === '' || u.pathname === '/') {
      u.pathname = '/v1'
      return u.toString().replace(/\/+$/, '')
    }
  } catch {
    return url
  }
  return url
}

export interface AiProbeResult {
  ok: boolean
  /** 失败原因（可直接展示给用户） */
  reason?: string
  /** 规范化后的 base（探活通过时即为应保存值） */
  baseUrl: string
}

/**
 * 保存前的连通性探针：`GET {base}/models`。
 *
 * 判定只看「是否拿到一个 JSON 响应」：
 *   · 200 + JSON 列表 → 通过；
 *   · 401/403 + JSON → 通道是通的、只是 key 不对（仍视为通过，提示交给生成阶段）；
 *   · 非 JSON（典型是网关的 HTML 首页）→ 失败：路径不对；
 *   · 网络错误/超时 → 失败：不可达。
 */
export async function probeAiEndpoint(
  rawBaseUrl: string,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8000,
): Promise<AiProbeResult> {
  const baseUrl = normalizeAiBaseUrl(rawBaseUrl)
  if (!baseUrl) return { ok: false, baseUrl, reason: 'Base URL 为空' }
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(baseUrl) && !baseUrl.startsWith('/')) {
    return { ok: false, baseUrl, reason: 'Base URL 必须是 http(s) 地址或站点相对路径' }
  }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetchImpl(`${baseUrl}/models`, {
      method: 'GET',
      signal: ctrl.signal,
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
    })
    const text = await res.text().catch(() => '')
    let json: unknown = null
    try {
      json = JSON.parse(text)
    } catch {
      json = null
    }
    if (json === null) {
      return {
        ok: false,
        baseUrl,
        reason:
          `该地址返回的不是 JSON（HTTP ${res.status}）。` +
          'OpenAI 兼容端点通常需要以 /v1 结尾（例如 https://host/v1）；请检查 Base URL 路径。',
      }
    }
    return { ok: true, baseUrl }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return {
      ok: false,
      baseUrl,
      reason: `无法连接该地址：${msg}。请检查网关地址与浏览器跨域（CORS）配置。`,
    }
  } finally {
    clearTimeout(timer)
  }
}

export function resolveAiEndpoint(env: AiEnvVars): AiEndpoint {
  const injected = normalizeAiBaseUrl(env.VITE_AI_BASE_URL)
  const baseUrl = injected || (env.DEV ? DEV_PROXY_BASE : '')
  const relay = env.VITE_AI_RELAY === 'true' && injected !== ''
  return {
    baseUrl,
    model: (env.VITE_AI_MODEL ?? '').trim() || DEFAULT_MODEL,
    relay,
    keyRequired: !relay,
  }
}
