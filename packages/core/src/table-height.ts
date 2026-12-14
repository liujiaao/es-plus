/**
 * 表格高度计算的**纯算法层**（WP-C5 第一步：把三端重复度最高的部分下沉到 core）。
 *
 * ## 为什么是这里
 *
 * vue3 / vue2 / antdv 三份 `use-table-resize.ts`（161 / 196 / 170 行）实测行重合率 81%
 * —— 三端镜像率最高的一项。其中**真正会算错的**只有两段：
 *   1. `parseTabHeight` 的三类解析（px / 有单位需实测 / 无法解析）；
 *   2. 由「容器高 − 表头 − 按钮条 − 分页器」推出表格高度的算式。
 *
 * 其余都是框架胶水（ref / ResizeObserver / watch / 生命周期），本来就必须各写一份。
 * 所以这里只下沉算法，DOM 读取与观察器留在渲染器 —— core 保持零依赖、无 DOM。
 *
 * ## 为什么 tabHeight 要分三类
 *
 * 混为一谈就是**静默吃单位**：
 *   - `'600'` / `'600px'` → 像素，可直接用；
 *   - `'100%'` / `'100vh'` / `'1.5rem'` → 有单位、拿不到像素值，只能交给「量真实容器」。
 *     此前 `parseInt('100%')` 得到 100，把「占满」静默当成 100px；`parseInt('1.5rem')`
 *     更是得到 1；
 *   - 其余（`undefined` / 纯文本）→ 沿用 450 默认。
 */

/** `tabHeight` 的三类解析结果。 */
export type TabHeightParse = { kind: 'px'; value: number } | { kind: 'measure' } | { kind: 'fallback' }

/** 无任何可用高度时的兜底（与历史行为一致）。 */
export const DEFAULT_TABLE_HEIGHT = 450

/** 容器比「表头 + 按钮条 + 分页器」还矮时，额外给的余量。 */
export const NEGATIVE_SLACK = 300

/**
 * 解析 `tabHeight`。
 *
 * @param value 数字（视为 px）或字符串（`'600'` / `'600px'` / `'100%'` / `'1.5rem'` …）
 */
export function parseTabHeight(value: number | string | undefined): TabHeightParse {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? { kind: 'px', value } : { kind: 'fallback' }
  }
  if (typeof value !== 'string') return { kind: 'fallback' }
  const trimmed = value.trim()
  const px = /^(-?\d+(?:\.\d+)?)(px)?$/i.exec(trimmed)
  if (px) return { kind: 'px', value: Number(px[1]) }
  if (/^-?\d+(?:\.\d+)?[a-z%]+$/i.test(trimmed)) return { kind: 'measure' }
  return { kind: 'fallback' }
}

/** `computeTableHeight` 的入参：所有 DOM 尺寸由调用方量好后传入。 */
export interface TableHeightInput {
  /** 高度模式；`'height'` 时按父容器量（贴底分页）。 */
  heightType?: 'auto' | 'height' | 'maxHeight' | string
  /** `parseTabHeight(tabHeight)` 的结果。 */
  tabHeight: TabHeightParse
  /**
   * 容器高度：调用方传 `element.parentElement?.offsetHeight || element.offsetHeight`。
   * 仅在需要「按容器量」时被采用（见 `computeTableHeight`）。
   */
  containerHeight: number
  /** 表头按钮区高度。 */
  headBarHeight: number
  /** 表格标题/操作区高度。 */
  tbBtnHeight: number
  /** 分页器高度。 */
  paginationHeight: number
  /**
   * 额外固定占位（可选）。
   *
   * antdv 需要它：a-table 的 `scroll.y` **只控制 body 高度**，表头是独立的一块，
   * 不扣掉就会「表头 + body」超出容器、把分页器盖住。渲染器用
   * `.ant-table-header` / `.ant-table-thead` 量出表头高度后从这里传入。
   */
  extraHeight?: number
}

/**
 * 由「容器高 − 表头 − 按钮条 − 分页器」推出表格高度。
 *
 * 决策顺序（与三端原实现逐条一致）：
 *   1. `tabHeight` 是像素 → 直接用它；
 *   2. 否则若 `heightType === 'height'` 或 `tabHeight` 是「有单位」→ 用实测容器高；
 *   3. 否则用默认 450。
 * 若算出「容器比要减的还矮」（负值），改用「要减的总和 + 300」，
 * 避免表格高度为负被浏览器当成 0（表现为表格塌成一条线）。
 */
export function computeTableHeight(input: TableHeightInput): number {
  const { heightType, tabHeight } = input
  const totalContainerNum = Math.round(
    (input.paginationHeight || 0) +
      (input.headBarHeight || 0) +
      (input.tbBtnHeight || 0) +
      (input.extraHeight || 0),
  )

  const base =
    tabHeight.kind === 'px'
      ? tabHeight.value
      : heightType === 'height' || tabHeight.kind === 'measure'
        ? input.containerHeight
        : DEFAULT_TABLE_HEIGHT

  const maxContainer = Number.isNaN(base) ? DEFAULT_TABLE_HEIGHT : base
  const minTableNum = maxContainer - totalContainerNum
  const tabContainer = Math.sign(minTableNum) === -1 ? totalContainerNum + NEGATIVE_SLACK : maxContainer

  return Math.floor(tabContainer) - totalContainerNum
}
