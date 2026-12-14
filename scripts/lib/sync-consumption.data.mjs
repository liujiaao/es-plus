/**
 * `sync-*` 家族的**被消费断言**清单（G6）。
 *
 * ## 为什么需要这份清单
 *
 * `sync-cases.mjs --check` 之类的守卫只证明「三站副本与 `docs/**` 单源**逐字节一致**」。
 * 它证明不了另一件同样重要的事：**副本被页面真的 import 了吗**。
 *
 * 于是存在一个静默失效的形态：同步照常跑、字节照常一致、门禁全绿，
 * 而页面早就改成读另一份数据（或干脆又抄回了内联数据）——
 * 副本变成死文件，单源维护的是没人用的东西。
 *
 * 这里登记「哪些同步产物应当被站点源码 import」，由 `check-sync-consumption.mjs` 断言。
 *
 * ## 字段
 *
 * - `id`     家族名（报告用）
 * - `source` 单源位置（相对仓库根）
 * - `targets` 每个站点里的副本位置（相对站点根，`{site}` 会被替换）
 * - `sites`  接收该产物的站点
 * - `rule`   消费要求：
 *     · `import` —— 站点源码里必须能找到一个 import/引用（默认）
 *     · `build-only` —— 构建期消费（如 CSS 令牌被样式 `@use`），只校验存在与一致，
 *       不要求 JS import；**必须写 `why`** 说明它怎么被消费
 * - `why`    `build-only` 时必填
 */
export const SYNC_CONSUMPTION = [
  {
    id: 'cases-catalog',
    source: 'docs/cases/cases.json',
    targets: 'src/cases/cases.json',
    sites: ['es-plus-docs', 'es-pc', 'es-eui'],
    rule: 'import',
  },
  {
    id: 'cases-metrics',
    source: 'docs/cases/cases-metrics.json',
    targets: 'src/cases/cases-metrics.json',
    sites: ['es-plus-docs', 'es-pc', 'es-eui'],
    rule: 'import',
  },
  {
    id: 'cases-registry',
    // registry 是生成物（不是 docs 单源），但同样必须被页面 import，否则案例画廊取不到数据
    source: 'docs/cases/ai-cases.json',
    targets: 'src/cases/generated/registry.js',
    sites: ['es-plus-docs', 'es-pc', 'es-eui'],
    rule: 'import',
  },
  {
    id: 'flagship-approval',
    source: 'docs/cases/flagship-approval.json',
    targets: 'src/cases/flagship-approval.json',
    sites: ['es-plus-docs', 'es-pc', 'es-eui'],
    rule: 'import',
  },
  {
    id: 'product-shots',
    source: 'docs/product/shots.json',
    targets: 'src/product/shots.json',
    // 图片三站都要（public/product，按 URL 引用），但**清单**只有主站 ProductShots.vue 读。
    // 另两站此前各拿一份死副本 → 已收窄 sync-product 的清单分发目标。
    sites: ['es-plus-docs'],
    rule: 'import',
  },
  {
    id: 'ai-tools',
    source: 'docs/ai/ai-tools.json',
    targets: 'src/ai/ai-tools.json',
    // 主站没有独立的 AI 工具链页面（写进 markdown 文档），故不再分发 ——
    // 此前它那份是死副本，被本守卫抓到后收窄了 sync-ai 的分发目标。
    sites: ['es-pc', 'es-eui'],
    rule: 'import',
  },
]

/**
 * 白名单：某站确实**不消费**某产物（例如该站没有对应页面）。
 * 键 = `${site}:${id}`，值 = 原因（必填，会打印出来）。
 */
export const NOT_CONSUMED = {
  // 例：'es-eui:product-shots': '该站没有产品截图页',
}
