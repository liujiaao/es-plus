/**
 * 组件总览目录的**纯逻辑**（生成器与守卫共用，无副作用）。
 *
 * ## 为什么需要这层
 *
 * `renderers`（该组件在某端是否**存在**）不写进单源 JSON，而是按三端包的组件目录**机械检测**。
 * 理由：手写「支持/不支持」的声明很容易过期 —— 组件在某端删了、JSON 里还写着 supported，
 * 页面就会对用户撒谎。机械检测让这条声明永远等于事实。
 *
 * 单源：`docs/product/components.json`（name / tagline / problem / 各站文档路径）。
 * 生成物：`{site}/src/data/generated/components.js`（每站一份，附该站的 docs 路径）。
 *
 * 与 `lib/site-data.mjs` 同一套纪律：生成器只 import 本模块，守卫**只** import 本模块，
 * 绝不 import 可执行生成器（否则守卫会先把被检查对象重写一遍再比对，永远绿）。
 */
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

export const CATALOG_SOURCE = 'docs/product/components.json'

/** 渲染端 → 该端包内组件目录 */
export const RENDERERS = {
  vue3: 'packages/vue3/src/components',
  vue2: 'packages/vue2/src/components',
  antdv: 'packages/adapter-antdv/src/components',
}

/** 接收总览页的站点 */
export const CATALOG_SITES = ['es-plus-docs', 'es-pc', 'es-eui']

/** 生成物路径 */
export function targetOfCatalog(site) {
  return join(ROOT, site, 'src', 'data', 'generated', 'components.js')
}

/** 读单源清单 */
export function readCatalog() {
  return JSON.parse(readFileSync(join(ROOT, CATALOG_SOURCE), 'utf8'))
}

/**
 * 机械检测某组件在某端是否存在。
 *
 * 判据用**目录存在**（`<pkg>/src/components/<id>/`）而不是导入表：
 * 目录是这个包「拥有这个组件」的最直接证据，且不依赖各端 index.ts 的写法差异。
 */
export function supportsIn(componentId, renderer) {
  const base = RENDERERS[renderer]
  if (!base) throw new Error(`未知渲染端：${renderer}`)
  return existsSync(join(ROOT, base, componentId))
}

/** 为某站生成数据模块文本（含该站自己的文档路径） */
export function moduleForSite(site) {
  const catalog = readCatalog()
  const items = catalog.components.map((c) => {
    const renderers = Object.fromEntries(
      Object.keys(RENDERERS).map((r) => [r, supportsIn(c.id, r)]),
    )
    return {
      id: c.id,
      name: c.name,
      tagline: c.tagline,
      problem: c.problem,
      renderers,
      /** 三端是否都存在（页面据此显示「三端一致」而不用自己算） */
      allRenderers: Object.values(renderers).every(Boolean),
      docsPath: c.docs[site],
    }
  })
  return (
    '// 本文件由 scripts/gen-component-catalog.mjs 生成，请勿手改。\n' +
    `// 源：${CATALOG_SOURCE}（renderers 由三端包目录机械检测）\n` +
    `export default ${JSON.stringify({ site, components: items }, null, 2)}\n`
  )
}
