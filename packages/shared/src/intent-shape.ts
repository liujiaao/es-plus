/**
 * 「用户要的是什么形状」的确定性检测（Wave 3 · 站点 AI 原生补强）。
 *
 * 为什么需要它：站点把「是否只做一个表面」完全交给模型（prompt 里一句软指令
 * 「If the request is ONE surface only … emit a tool envelope」）。模型答对时没问题，
 * 但一旦模型调用失败/回退到规则引擎，规则引擎**只会产整页 CRUD** —— 于是
 * “创建一个表单提交的任务” 被硬做成一张带查询/新增/编辑/删除的管理页，且没有任何
 * 机制能发现「产物形状 ≠ 用户意图」。这个模块把该判断变成确定性代码，用于：
 *
 *   1. 回退前拦截：识别到 form/table/dialog 且只有规则引擎可用 ⟹ fail-closed（宁可报错）；
 *   2. 生成后对账：AI 产物形状与意图不符 ⟹ 追加 warning（观测，不静默）；
 *   3. 评测/守卫：形状判断可单测，不依赖模型。
 *
 * 判据刻意保守：只认**显式表面词**（表单/表格/弹窗…）与**显式 CRUD 动作词**
 *（新增/编辑/删除/管理/维护…）。混合出现（例如「查询表格 + 新增」）一律 crud，
 * 识别不了就 unknown —— **不猜**，unknown 时保持原有行为。
 */

export type RequestShape = 'crud' | 'form' | 'table' | 'dialog' | 'unknown'

export interface ShapeVerdict {
  shape: RequestShape
  /** 命中的信号词（便于 trace/测试；不参与判定顺序之外的含义） */
  signals: string[]
}

const FORM_CUES = /表单|填写|录入|提交|报名|问卷|form|survey|questionnaire/i
const TABLE_CUES = /表格|列表|清单|table|list(?:ing)?\b/i
const DIALOG_CUES = /弹窗|弹框|对话框|模态框|modal|dialog|popover/i
/** CRUD 动作词逐项计数：只有「≥2 种动作」或「页面/管理」语境才算整页。 */
const CRUD_ACTIONS: RegExp[] = [
  /新增|添加|create|add/i,
  /编辑|修改|update|edit/i,
  /删除|remove|delete/i,
  /批量|批量操作|bulk/i,
]
/** 页面级语境：出现这些词说明用户要的是「一整个管理页」，而不是单个表面。 */
const PAGE_CUES = /管理页|管理台|后台|页面|系统|增删改查|crud|工作台|dashboard/i
/**
 * 「查询条件 / 查询字段」+ 表格/列表 = 典型整页（查询表单 + 表格）。
 * 单独出现不算页面级语境 —— 「只做一个筛选表单，查询条件有…」仍然是 form 片段。
 */
const QUERY_PAGE_CUES = /查询条件|查询字段|查询项/i

const hit = (re: RegExp, text: string): string | null => {
  const m = re.exec(text)
  return m ? m[0] : null
}
const countActions = (text: string): number => CRUD_ACTIONS.filter((re) => re.test(text)).length

/**
 * 检测请求的表面形状。规则（按优先级，全部基于显式措辞，不猜）：
 *
 * 1. 表格 + 表单/弹窗同时出现、且无页面语境 → unknown（混合面，保持现状）
 * 2. 页面语境（管理页/后台/页面/系统/增删改查）+ 任一面/动作 → crud（整页）
 * 3. 表格 + ≥2 种 CRUD 动作 → crud（典型「表格 + 新增编辑删除」）
 * 4. 弹窗词（且无表格/表单词）→ dialog
 * 5. 表单词（且无表格词）→ form
 * 6. 表格词（无页面语境、≤1 种动作）→ table（“带新增按钮的表格”仍是表格片段）
 * 7. 裸动作词 ≥2 且无任何表面词 → crud（“做一个可新增和删除的”）
 * 8. 其余 → unknown
 *
 * 关键教训（2026-12-08 线上）：`提交`/`表单` 这类词不能被 `新增` 等动作词带偏成整页；
 * 而 `管理页`/`页面` 这类语境词必须能把「表格 + 增删改」升级成整页。
 */
export function detectRequestShape(nl: string): ShapeVerdict {
  const text = (nl ?? '').trim()
  if (!text) return { shape: 'unknown', signals: [] }
  const cues: Array<[string, string | null]> = [
    ['form', hit(FORM_CUES, text)],
    ['table', hit(TABLE_CUES, text)],
    ['dialog', hit(DIALOG_CUES, text)],
    ['page', hit(PAGE_CUES, text)],
  ]
  const signals = cues.filter(([, c]) => c).map(([k, c]) => `${k}:${c}`)
  const on = (k: string) => cues.some(([key, c]) => key === k && c)

  const hasForm = on('form')
  const hasTable = on('table')
  const hasDialog = on('dialog')
  // 「查询条件 + 表格/列表」是整页的强信号（见 QUERY_PAGE_CUES 注释）。
  const hasPage = on('page') || (QUERY_PAGE_CUES.test(text) && hasTable)
  const actions = countActions(text)

  // 1. 混合面且无页面语境 → 不猜
  if (hasTable && (hasForm || hasDialog) && !hasPage) return { shape: 'unknown', signals }
  // 2. 页面语境
  if (hasPage && (hasTable || hasForm || hasDialog || actions > 0)) return { shape: 'crud', signals }
  // 3. 表格 + 多种动作 → 整页
  if (hasTable && actions >= 2) return { shape: 'crud', signals }
  // 4-6. 单一面
  if (hasDialog && !hasTable && !hasForm) return { shape: 'dialog', signals }
  if (hasForm && !hasTable) return { shape: 'form', signals }
  if (hasTable) return { shape: 'table', signals }
  // 7. 裸动作词
  if (actions >= 2) return { shape: 'crud', signals }
  return { shape: 'unknown', signals }
}

/** 片段形状（规则引擎无法胜任的形状）。 */
export function isFragmentShape(shape: RequestShape): boolean {
  return shape === 'form' || shape === 'table' || shape === 'dialog'
}

const SHAPE_LABEL: Record<Exclude<RequestShape, 'unknown' | 'crud'>, string> = {
  form: '独立表单',
  table: '独立表格',
  dialog: '独立弹窗',
}

/**
 * 回退时的可执行报错文案：说清「你要什么 / 为什么现在给不了 / 怎么才能给」。
 * 站点与 CLI 共用这一句，避免两处措辞分叉。
 */
export function fragmentNeedsModelMessage(shape: RequestShape): string {
  if (!isFragmentShape(shape)) return ''
  return (
    `该请求被识别为「${SHAPE_LABEL[shape as keyof typeof SHAPE_LABEL]}」：` +
    '独立片段需要配置 AI 模型生成；当前可用的规则引擎只生成整页 CRUD，' +
    '所以本次没有生成（避免给出形状错误的产物）。' +
    '请在「AI 设置」里配置模型（Base URL 需指向 OpenAI 兼容的 /v1 端点）后重试。'
  )
}

/**
 * 生成后对账：请求是单面片段、产物却是整页 CRUD 时的告警文案。
 * 只 warn 不 fail —— 产物本身能跑，但用户应当知道「理解可能跑偏了」。
 */
export function shapeMismatchWarning(shape: RequestShape): string {
  if (!isFragmentShape(shape)) return ''
  return (
    `请求被识别为「${SHAPE_LABEL[shape as keyof typeof SHAPE_LABEL]}」，但本次产出的是整页 CRUD 配置。` +
    '如果你只需要单个表面，请在描述里明确写「只做一个…（表单/表格/弹窗）」。'
  )
}
