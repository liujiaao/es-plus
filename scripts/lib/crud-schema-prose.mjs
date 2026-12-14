/**
 * 文档/示例里 `CrudPageSchema` 对象的解析与契约来源（供两个 P0 守卫共用）。
 *
 * ## 为什么单独成 lib
 *
 * 两个守卫都要做同一件事：**在任意文本（markdown 代码块 / SFC）里找到一个对象字面量，
 * 读出它的顶层键**。各写一份就会在「字符串里的 `{`」「注释里的 `,`」这类边界上漂移。
 *
 * 契约（合法键 / 废弃键 / actions 枚举）**从运行时类型源码读**，不在守卫里手抄一份：
 * `packages/vue3/src/components/es-crud-page/src/types.ts` 是 `CrudPageSchema` 的真源。
 */

/** 从 `open` 处的 `{` 起，配平到闭合 `}`（跳过字符串与注释）。返回闭合下标；失败返回 -1。 */
export function objectEnd(text, open) {
  if (text[open] !== '{') return -1
  let depth = 0
  let inStr = null
  let escaped = false
  for (let i = open; i < text.length; i++) {
    const c = text[i]
    if (inStr) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === inStr) inStr = null
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      inStr = c
      continue
    }
    if (c === '/' && text[i + 1] === '/') {
      const nl = text.indexOf('\n', i)
      if (nl === -1) return -1
      i = nl
      continue
    }
    if (c === '/' && text[i + 1] === '*') {
      const close = text.indexOf('*/', i + 2)
      if (close === -1) return -1
      i = close + 1
      continue
    }
    if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/** 读对象字面量的顶层键（深度 1 的 `key:`；跳过字符串 / 注释 / 嵌套对象与数组内元素）。 */
export function topLevelKeys(objectText) {
  const keys = []
  let i = 1 // 跳过外层 {
  let depth = 0
  let inStr = null
  let escaped = false
  let prevNonSpace = '{'
  while (i < objectText.length - 1) {
    const c = objectText[i]
    if (inStr) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === inStr) inStr = null
      i++
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      inStr = c
      i++
      continue
    }
    if (c === '/' && objectText[i + 1] === '/') {
      const nl = objectText.indexOf('\n', i)
      i = nl === -1 ? objectText.length : nl + 1
      continue
    }
    if (c === '/' && objectText[i + 1] === '*') {
      const close = objectText.indexOf('*/', i + 2)
      i = close === -1 ? objectText.length : close + 2
      continue
    }
    if (c === '{' || c === '[') {
      depth++
      prevNonSpace = c
      i++
      continue
    }
    if (c === '}' || c === ']') {
      depth--
      prevNonSpace = c
      i++
      continue
    }
    if (depth === 0 && /[A-Za-z_$]/.test(c) && (prevNonSpace === '{' || prevNonSpace === ',')) {
      let j = i
      while (j < objectText.length && /[\w$]/.test(objectText[j])) j++
      let k = j
      while (k < objectText.length && /\s/.test(objectText[k])) k++
      if (objectText[k] === ':') {
        keys.push(objectText.slice(i, j))
        i = k + 1
        prevNonSpace = ':'
        continue
      }
      i = j
      continue
    }
    if (!/\s/.test(c)) prevNonSpace = c
    i++
  }
  return keys
}

/**
 * 从 `CrudPageSchema` 类型源码读出契约：合法键、废弃键、actions 枚举。
 * 解析失败（0 键）由调用方显式判红 —— 不能把「没解析到」当「全部通过」。
 */
export function readCrudContract(typesSource) {
  const text = typesSource.replace(/\r\n/g, '\n')
  const start = text.indexOf('export interface CrudPageSchema {')
  if (start === -1) return { keys: [], deprecated: [], actions: [] }
  const open = text.indexOf('{', start)
  const end = objectEnd(text, open)
  if (end === -1) return { keys: [], deprecated: [], actions: [] }
  const body = text.slice(open, end + 1)

  const keys = []
  const deprecated = []
  // 逐行扫：@deprecated 注释作用到紧随其后的属性（与 tsc 语义一致）
  let pendingDeprecated = false
  for (const line of body.split('\n')) {
    if (/\/\*\*?/.test(line) && !/\*\//.test(line)) continue
    if (/@deprecated/.test(line)) {
      pendingDeprecated = true
      continue
    }
    const m = /^ {2}([A-Za-z_]\w*)\??\s*:/.exec(line)
    if (m) {
      keys.push(m[1])
      if (pendingDeprecated) deprecated.push(m[1])
      pendingDeprecated = false
    }
  }

  const actionMatch = /export type CrudAction\s*=\s*([^\n]+)/.exec(text)
  const actions = actionMatch ? [...actionMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]) : []
  return { keys, deprecated, actions }
}

/** 在文本里找所有 `<marker> ... = {`（或 `satisfies ... {`）形式并抽取对象。返回 [{ open, end, objectText }]。 */
export function findAnnotatedObjects(text, marker) {
  const out = []
  let from = 0
  for (;;) {
    const idx = text.indexOf(marker, from)
    if (idx === -1) break
    from = idx + marker.length
    // 严格模式：marker 之后（跳过空白）必须紧跟 `= {` 或 `satisfies … {`，
    // 否则它只是散文里的类型名（「CrudPageSchema 的字段…」），不能把后面的任意 `{` 当对象。
    let i = from
    while (i < text.length && /\s/.test(text[i])) i++
    if (text[i] === '=') {
      i++
      while (i < text.length && /\s/.test(text[i])) i++
    } else if (text.startsWith('satisfies', i)) {
      i += 'satisfies'.length
      while (i < text.length && text[i] !== '{' && text[i] !== '\n') i++
    } else {
      continue
    }
    if (text[i] !== '{') continue
    const open = i
    const end = objectEnd(text, open)
    if (end === -1) continue
    out.push({ open, end, objectText: text.slice(open, end + 1) })
  }
  return out
}

/** 读顶层 `actions: [...]` 里的字符串值（校验枚举用）。 */
export function topLevelArrayStrings(objectText, key) {
  const re = new RegExp(`(?:^|[,\\s])${key}\\s*:\\s*\\[([^\\]]*)\\]`)
  const m = re.exec(objectText)
  if (!m) return null
  return [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1])
}
