/**
 * 三站页面数据的**纯逻辑**（生成器与守卫共用，无副作用）。
 *
 * ## 为什么单独一个模块
 *
 * 上一轮在子站文档上踩过一次：「守卫 import 了可执行生成器脚本 → import 即执行 →
 * 守卫先把被检查对象重写一遍再比对 → 永远绿」。这里从一开始就把纯逻辑隔离出来，
 * `gen-site-data.mjs`（写盘）与 `check-site-data.mjs`（校验）都只 import 本模块。
 *
 * ## 数据形状
 *
 * 单源 JSON：`docs/product/quickstart-cases.json`
 *   { hero: {...}, cases: [{ id, title, pain, win, routes: { <site>: path }, code }] }
 *
 * 三站差异**只有两处**，都在这里解析掉：
 *   1. `routes` —— 同一案例在三站的文档路径不同；
 *   2. `code` 里的 `%PKG%` —— 示例代码引用的包名不同。
 * 其余文字必须逐字相同（`check-site-claims` 有意把「三站宣传口径一致」当硬指标）。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** 三站 → 该站渲染包名（只用于替换 `%PKG%`） */
export const PKG_OF = {
  'es-plus-docs': '@es-plus/vue3',
  'es-pc': '@es-plus/adapter-antdv',
  'es-eui': '@es-plus/vue2',
}

/** 数据键 → 单源 JSON 路径 */
export const SITE_DATA_SOURCES = {
  'quickstart-cases': 'docs/product/quickstart-cases.json',
  'two-routes': 'docs/product/two-routes.json',
  'capability-map': 'docs/product/capability-map.json',
  'release-state': 'docs/product/release-state.json',
  // 「适用 / 不适用」决策卡片（S24）：三站首页底部共用同一份内容
  'fit-guide': 'docs/product/fit-guide.json',
}

/** 数据键 → 消费它的站点 */
export const SITE_OF = {
  'quickstart-cases': ['es-plus-docs', 'es-pc', 'es-eui'],
  'two-routes': ['es-plus-docs'],
  'capability-map': ['es-plus-docs'],
  'release-state': ['es-plus-docs', 'es-pc', 'es-eui'],
  'fit-guide': ['es-plus-docs', 'es-pc', 'es-eui'],
}

export const SITE_DATA_FILES = Object.keys(SITE_OF)

/** 生成物路径 */
export function targetOfSiteData(site, key) {
  return join(ROOT, site, 'src', 'data', 'generated', `${key}.js`)
}

/** 读单源 JSON */
export function readSource(key) {
  const rel = SITE_DATA_SOURCES[key]
  if (!rel) throw new Error(`未知数据键：${key}`)
  return JSON.parse(readFileSync(join(ROOT, rel), 'utf8'))
}

/** 供生成器遍历用：每个站点的模块文本 */
export function moduleFor(site, key) {
  const data = readSource(key)
  const resolve = (node, s) => {
    if (typeof node === 'string') return node.split('%PKG%').join(PKG_OF[s])
    if (Array.isArray(node)) return node.map((v) => resolve(v, s))
    if (node && typeof node === 'object') {
      const out = {}
      for (const [k, v] of Object.entries(node)) {
        if (k === 'routes') {
          out.route = v[s]
          continue
        }
        out[k] = resolve(v, s)
      }
      return out
    }
    return node
  }
  return (
    '// 本文件由 scripts/gen-site-data.mjs 生成，请勿手改。\n' +
    `// 源：${SITE_DATA_SOURCES[key]}\n` +
    `export default ${JSON.stringify(resolve(data, site), null, 2)}\n`
  )
}
