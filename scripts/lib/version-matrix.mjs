/**
 * 版本支持矩阵的**纯逻辑**（生成器与守卫共用，无副作用）。
 *
 * ## 为什么是「读 package.json」而不是手写表格
 *
 * 版本支持矩阵最容易犯的错是**手写声明过期**：`peerDependencies` 从 `^3.2.0`
 * 提到 `^3.4.0`，文档还写着 3.2 —— 没人会报错，读者按文档选的版本却可能装上不兼容的组合。
 *
 * 所以矩阵的每一格都从各自包 package.json 的 `peerDependencies` /
 * `engines` **机械读取**，页面只负责展示。手写只能写「矩阵解释不了的判断」
 * （如「Vue 2 已 EOL，本包只做维护」），那部分走 `NOTES`。
 *
 * ## 与「三端能力边界」（S27）的区别
 *
 * S27 讲**组件能力**差异（某端无 ColorPicker → 降级）；本矩阵讲**依赖版本**范围
 * （某包要求 element-plus ^2.2.0）。两者都从机械数据派生，但来源不同：
 * 前者读 `renderer-contract.mjs`，后者读各包 `package.json`。
 */
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** 要展示的包（顺序即页面上的顺序：核心 → 三端 → 工具链） */
export const MATRIX_PACKAGES = [
  { dir: 'packages/core', name: '@es-plus/core' },
  { dir: 'packages/shared', name: '@es-plus/shared' },
  { dir: 'packages/vue3', name: '@es-plus/vue3' },
  { dir: 'packages/vue2', name: '@es-plus/vue2' },
  { dir: 'packages/adapter-antdv', name: '@es-plus/adapter-antdv' },
  { dir: 'packages/mcp-server', name: '@es-plus/mcp-server' },
  { dir: 'packages/cli', name: '@es-plus/cli' },
]

/**
 * 「peer 依赖说明」——矩阵里放不进表格的判断，只能人写。
 * 每条都必须带**依据**（写到哪条 peer / 哪份文档），避免变成又一处会过期的断言。
 */
export const NOTES = {
  'packages/vue2': [
    'Vue 2 已于 2023-12-31 EOL：本包只做**维护性更新**，不新增功能（见「Vue 2 支持周期」页）。',
    'Element UI 2.x 的宽度/校验行为依赖其全局单例，locale 需宿主自行配置（本库无法注入）。',
  ],
  'packages/vue3': [
    '`vue` peer 写的是 `^3.2.0`：这是**编译期 API** 的下限（`defineProps`/`withDefaults`）。',
    '`toValue`（3.3 才有）在本库内被刻意回避，因此 3.2 用户不会被隐式要求升级。',
  ],
  'packages/adapter-antdv': [
    'Ant Design Vue 4.x 要求 `dayjs` 作为 peer —— 它不再自带日期库。',
  ],
}

/** 读某包的 peer / engines 原始声明 */
export function readPackageFacts(dir) {
  const abs = join(ROOT, dir, 'package.json')
  if (!existsSync(abs)) return null
  const pkg = JSON.parse(readFileSync(abs, 'utf8'))
  return {
    name: pkg.name,
    version: pkg.version ?? null,
    peerDependencies: pkg.peerDependencies ?? {},
    engines: pkg.engines ?? {},
  }
}

/**
 * 生成矩阵数据。
 *
 * 形状刻意保持「行 = 包，列 = 依赖项」的原始样貌，页面据此渲染表格；
 * **不在生成阶段做版本范围合并/解释**（那是页面的文案工作，且解释容易出错）。
 */
export function buildMatrix() {
  const rows = MATRIX_PACKAGES.map(({ dir, name }) => {
    const facts = readPackageFacts(dir)
    return {
      dir,
      name,
      version: facts?.version ?? null,
      peerDependencies: facts?.peerDependencies ?? {},
      engines: facts?.engines ?? {},
      notes: NOTES[dir] ?? [],
    }
  })

  // 所有包出现过的 peer 依赖名（列顺序：先 vue，再 UI 库，再其它，保证三站一致）
  const allPeers = new Set()
  for (const r of rows) for (const k of Object.keys(r.peerDependencies)) allPeers.add(k)
  const priority = (n) => {
    if (n === 'vue') return 0
    if (n.includes('element-plus')) return 1
    if (n.includes('element-ui')) return 2
    if (n.includes('ant-design-vue')) return 3
    if (n.startsWith('@element-plus')) return 4
    if (n.startsWith('@ant-design')) return 5
    if (n === 'vxe-table') return 6
    if (n === 'dayjs') return 7
    return 10
  }
  const peerNames = [...allPeers].sort((a, b) => priority(a) - priority(b) || a.localeCompare(b))

  const nodeEngines = new Set()
  for (const r of rows) if (r.engines.node) nodeEngines.add(r.engines.node)

  return { rows, peerNames, nodeEngines: [...nodeEngines] }
}

/** 生成数据模块文本 */
export function moduleForSite() {
  const matrix = buildMatrix()
  return (
    '// 本文件由 scripts/gen-version-matrix.mjs 生成，请勿手改。\n' +
    '// 源：packages/*/package.json 的 peerDependencies / engines（机械读取，非手写声明）\n' +
    `export default ${JSON.stringify(matrix, null, 2)}\n`
  )
}

/** 生成物路径 */
export function targetOf(site) {
  return join(ROOT, site, 'src', 'data', 'generated', 'version-matrix.js')
}

/** 接收矩阵的站点 */
export const MATRIX_SITES = ['es-plus-docs', 'es-pc', 'es-eui']
