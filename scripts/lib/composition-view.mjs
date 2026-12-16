/**
 * P2-3b：组合画廊视图（`AiComposition.vue`）的**共享单源**渲染器（纯模块）。
 *
 * 主站与 es-pc 的组合画廊视图原本是两份逐行相同的 487 行手写副本（缺页元数据只差 2 行）。
 * 这里把它们抽成一份单源：`docs/product/composition-example/AiComposition.src.vue`，
 * 由 `scripts/gen-composition-view.mjs` 生成到两个站点（主站注入 `usePageMeta`，es-pc 不注入）。
 *
 * 生成物带 `<!-- 生成自 … -->` 标记。`check:example-mirror-rate` 用同一份 `expectedViews()`
 * 守新鲜度，并度量「主站↔pc 的手写重复行」：生成物中来自单源的行不计入重复，
 * 目标 ≤ 抽单源前基线（487 行）的 50%。
 *
 * es-eui 是 Vue 2 语法（Options API / 不同模板写法），不在此生成范围；它继续消费同一份
 * `@/cases/generated/composition-gallery.js` 数据单源。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const SHARED_VIEW_REL = 'docs/product/composition-example/AiComposition.src.vue'
export const PLACEHOLDER = '/* __PAGE_META__ */'
export const GENERATED_MARK = '生成自 docs/product/composition-example/AiComposition.src.vue'

/** 生成物清单：主站注入页元数据；es-pc 不注入。 */
export const VIEW_TARGETS = [
  {
    site: 'es-plus-docs',
    rel: 'es-plus-docs/src/views/AiComposition.vue',
    pageMeta: true,
  },
  {
    site: 'es-pc',
    rel: 'es-pc/src/views/AiComposition.vue',
    pageMeta: false,
  },
]

const PAGE_META_BLOCK = `// 逐页 title / description：单一来源在 utils/page-meta.ts（check:page-meta 静态核对）。
// 放在脚本末尾不影响求值 —— ESM 的 import 声明会被提升，这样文件级注释与 import 分组都不被打断。
import { usePageMeta } from '@/utils/page-meta'

usePageMeta('ai-gallery-composition')`

/** 读共享单源并渲染出某个站点的期望内容（与磁盘逐字节比较）。 */
export function renderView(target, sharedText) {
  const shared = sharedText ?? readFileSync(join(ROOT, SHARED_VIEW_REL), 'utf8').replace(/\r\n/g, '\n')
  if (!shared.includes(PLACEHOLDER)) throw new Error(`共享视图缺占位行 ${PLACEHOLDER}`)
  const rendered = shared.replace(PLACEHOLDER, target.pageMeta ? PAGE_META_BLOCK : '')
  // 去掉 es-pc 分支里占位行留下的空行（行首空行会让 `</script>` 前多一行，与旧文件有差异）
  const normalized = rendered.replace(/\n\n<\/script>/, target.pageMeta ? '\n</script>' : '\n</script>')
  return normalized.replace(/\r\n/g, '\n')
}

export function expectedViews() {
  const shared = readFileSync(join(ROOT, SHARED_VIEW_REL), 'utf8').replace(/\r\n/g, '\n')
  return VIEW_TARGETS.map((t) => ({ ...t, text: renderView(t, shared) }))
}

/** 规范化「有意义代码行」：去空行 / 注释 / 生成标记 / 页元数据行。 */
export function codeLines(text) {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .filter((l) => !/^(\/\/|\/\*|\*|<!--|-->)/.test(l))
    .filter((l) => !/usePageMeta|page-meta|__PAGE_META__|生成自 docs\/product/.test(l))
}

/** 多重集交集（同一行出现多次按次数计）。 */
function intersectCount(a, b) {
  const counts = new Map()
  for (const l of b) counts.set(l, (counts.get(l) ?? 0) + 1)
  let n = 0
  for (const l of a) {
    const c = counts.get(l) ?? 0
    if (c > 0) {
      n++
      counts.set(l, c - 1)
    }
  }
  return n
}

/**
 * 主站↔pc 组合画廊视图的「手写重复行」：两边共有的有意义行，**减去**由共享单源生成的行。
 * 抽单源前基线实测 = 487 行（两边逐行相同，只差页元数据 2 行）；目标 ≤ 50%（≤243）。
 */
export function mirrorMetrics(actualByRel) {
  const shared = codeLines(readFileSync(join(ROOT, SHARED_VIEW_REL), 'utf8'))
  const main = codeLines(actualByRel['es-plus-docs/src/views/AiComposition.vue'] ?? '')
  const pc = codeLines(actualByRel['es-pc/src/views/AiComposition.vue'] ?? '')
  const common = intersectCount(main, pc)
  // 共享单源覆盖的共有行（同一行在两边都出现且来自单源）：不计入手写重复
  const sharedSet = new Set(shared)
  const covered = intersectCount(main.filter((l) => sharedSet.has(l)), pc.filter((l) => sharedSet.has(l)))
  return {
    baseline: 487,
    target: Math.floor(487 / 2),
    mainLines: main.length,
    pcLines: pc.length,
    common,
    sharedCovered: covered,
    handWrittenDuplicate: Math.max(0, common - covered),
    reductionPct: Math.round(((487 - Math.max(0, common - covered)) / 487) * 100),
  }
}
