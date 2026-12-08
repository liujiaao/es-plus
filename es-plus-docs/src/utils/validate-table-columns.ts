/**
 * Playground「表格列配置」的**同步**校验（Wave 3 · A5）。
 *
 * 为什么需要它：Playground 的三条 apply 路径此前只做 `JSON.parse`。列配置里一个拼错的
 * 键（`with` 写成 `widht`、`lable`）在 JSON 层完全合法，monaco 的 markers 又依赖异步的
 * schema 计算 —— 刚粘贴就点「应用」时可能还没算完，于是「绿色应用成功 + 表格静默少一列」。
 *
 * 合法键清单**不手写**：由调用方从本站生成的 `es-table-columns.schema.json` 的
 * `items.properties` 传入（与 monaco 的 schema 同源）。扩展键 `x-*` 与运行时
 * `unknown-keys.ts` 的 `isExtensionKey` 同一约定，直接放行。
 *
 * 只做「未知键」与「列身份」两类同步兜底；类型 / 嵌套结构（groups / editRender / btns）
 * 交给 monaco 的 JSON 语言服务，不在这里重复实现。
 */
const EXTENSION_KEY = /^x-/i

export function validateTableColumns(
  cols: unknown,
  allowedKeys: readonly string[],
): string[] {
  if (!Array.isArray(cols)) return ['列配置必须是数组']
  const problems: string[] = []
  const allowed = new Set(allowedKeys)
  cols.forEach((col, i) => {
    const c = col as Record<string, unknown> | null | undefined
    const where = `第 ${i + 1} 列（${String(c?.label ?? c?.prop ?? '未命名')}）`
    if (!c || typeof c !== 'object' || Array.isArray(c)) {
      problems.push(`${where}：不是对象`)
      return
    }
    // 列身份：普通数据列必须有 prop/key；但多级表头（groups）与非字段列
    //（type: index/selection/expand）本来就没有 prop —— 不能误报。
    const isGroupHeader = Array.isArray(c.groups)
    const isNonFieldColumn = typeof c.type === 'string'
    if (!c.prop && !c.key && !isGroupHeader && !isNonFieldColumn) {
      problems.push(`${where}：缺少 prop/key`)
    }
    if (allowed.size === 0) return
    for (const key of Object.keys(c)) {
      if (allowed.has(key) || EXTENSION_KEY.test(key)) continue
      problems.push(`${where}：未知键「${key}」（合法键：${[...allowed].join('、')}）`)
    }
  })
  return problems
}
