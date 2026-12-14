/**
 * 源码文本工具：**剥注释**（WP-G1 / G4）。
 *
 * ## 为什么需要
 *
 * 大量守卫靠「在源码里找某个字符串」来断言结构存在或不存在，例如：
 *
 *   · `check-header-parity`：断言站点页面里有 `class="search-btn"`、`<DocSearch />`；
 *   · `check-motion`：断言 CSS 里有 `--es-ease: cubic-bezier(...)`、且不允许写 `all` 过渡；
 *   · `check-eui-column-prop`：断言列定义里有 `key:` 却没有 `prop:`。
 *
 * 这类判据有个共同的坑：**注释里也能出现同样的字符串**。
 *
 *   - 「必须有」型的断言：把实现挪进注释（或注释掉旧实现）→ 判据**仍然绿**（假通过）；
 *   - 「禁止有」型的断言：在注释里写一句 `// 别用 transition: all` → 判据**变红**（假失败）。
 *
 * 两种都会把 reviewer 带偏：前者漏掉真缺陷，后者逼人删掉有价值的说明。
 *
 * ## 设计要点
 *
 * 1. **按语言分开**：JS/TS 的 `//`、CSS 的 `/* *\/`、HTML/Vue 模板的 `<!-- -->` 规则各不相同，
 *    混用一个正则必然出错（典型事故：把 `https://` 当行注释，把 CSS 里的 `//` 当注释）。
 * 2. **不追求完美解析**：这里只求「注释不再参与字符串匹配」。字符串字面量、正则字面量的
 *    边界处理到**不会把注释标记误判**的程度；不负责 AST。
 * 3. **保留换行**：剥掉内容后仍保留原行数，这样报错里的行号还能对上原文件。
 */

/**
 * 剥 JS/TS 注释。
 *
 * 处理边界（这些都踩过）：
 * - `'…'` / `"…"` / `` `…` `` 内的 `//`、`/*` 不是注释；
 * - 正则字面量 `/…/` 内的东西不是注释 —— 用「前一个非空白字符」启发式判断 `/` 是除号还是正则开头；
 * - 模板字符串里的 `${…}` 允许嵌套，这里按深度跳过（不为求值，只为不误判注释）。
 *
 * @param {string} code
 * @returns {string} 剥掉注释后的文本（行数不变）
 */
export function stripJsComments(code) {
  let out = ''
  let i = 0
  let prevMeaningful = '' // 上一个非空白、非注释字符（判断 `/` 是否为正则）
  const n = code.length
  while (i < n) {
    const ch = code[i]
    const next = code[i + 1]

    // 行注释
    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') i++
      continue
    }
    // 块注释（保留换行）
    if (ch === '/' && next === '*') {
      i += 2
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') out += '\n'
        i++
      }
      i += 2
      continue
    }

    // 字符串字面量
    if (ch === "'" || ch === '"') {
      const quote = ch
      out += ch
      i++
      while (i < n) {
        if (code[i] === '\\') {
          out += code[i] + (code[i + 1] ?? '')
          i += 2
          continue
        }
        out += code[i]
        if (code[i] === quote) {
          i++
          break
        }
        i++
      }
      prevMeaningful = quote
      continue
    }

    // 模板字符串（含 ${} 嵌套）
    if (ch === '`') {
      out += ch
      i++
      let depth = 0
      while (i < n) {
        if (code[i] === '\\') {
          out += code[i] + (code[i + 1] ?? '')
          i += 2
          continue
        }
        if (code[i] === '$' && code[i + 1] === '{') {
          depth++
          out += '${'
          i += 2
          continue
        }
        if (depth > 0 && code[i] === '}') {
          depth--
          out += '}'
          i++
          continue
        }
        if (depth === 0 && code[i] === '`') {
          out += '`'
          i++
          break
        }
        out += code[i]
        i++
      }
      prevMeaningful = '`'
      continue
    }

    // 正则字面量：`/` 前面不是值（标识符/数字/`)`/`]`）时按正则处理
    if (ch === '/' && !/[\w$)\]]/.test(prevMeaningful)) {
      out += ch
      i++
      let inClass = false
      while (i < n) {
        const c = code[i]
        if (c === '\\') {
          out += c + (code[i + 1] ?? '')
          i += 2
          continue
        }
        if (c === '[') inClass = true
        else if (c === ']') inClass = false
        else if (c === '/' && !inClass) {
          out += c
          i++
          break
        } else if (c === '\n') {
          // 不是正则，回退（避免把正常的除号吞掉整行）
          break
        }
        out += c
        i++
      }
      prevMeaningful = '/'
      continue
    }

    out += ch
    if (ch !== ' ' && ch !== '\t' && ch !== '\r') prevMeaningful = ch
    i++
  }
  return out
}

/**
 * 剥 CSS/SCSS 注释（`/* *\/` 与 SCSS 的 `//`）。
 *
 * 不处理 `//` 是**故意的取舍**：CSS 里 `//` 在 `url(http://…)` 中会出现，
 * 而 SCSS 的 `//` 注释又确实存在。这里用「`//` 前面是空白或行首」作为 SCSS 行注释判据，
 * 足以覆盖本项目样式（`url()` 里的 `//` 前面是 `:`，不会误伤）。
 *
 * @param {string} css
 */
export function stripCssComments(css) {
  let out = ''
  let i = 0
  const n = css.length
  while (i < n) {
    const ch = css[i]
    if (ch === '/' && css[i + 1] === '*') {
      i += 2
      while (i < n && !(css[i] === '*' && css[i + 1] === '/')) {
        if (css[i] === '\n') out += '\n'
        i++
      }
      i += 2
      continue
    }
    if (ch === '/' && css[i + 1] === '/' && (i === 0 || /[\s;{}]/.test(css[i - 1]))) {
      while (i < n && css[i] !== '\n') i++
      continue
    }
    // 字符串里的 // 不误判
    if (ch === "'" || ch === '"') {
      const quote = ch
      out += ch
      i++
      while (i < n) {
        out += css[i]
        if (css[i] === '\\') {
          out += css[i + 1] ?? ''
          i += 2
          continue
        }
        if (css[i] === quote) {
          i++
          break
        }
        i++
      }
      continue
    }
    out += ch
    i++
  }
  return out
}

/** 剥 HTML 注释（`<!-- … -->`），保留换行。 */
export function stripHtmlComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, (m) => '\n'.repeat((m.match(/\n/g) || []).length))
}

/**
 * 按 `.vue` 的分块剥注释：`<template>` 用 HTML 规则，`<style>` 用 CSS 规则，
 * `<script>` 与其余用 JS 规则。
 *
 * 这样 `check-header-parity`（找模板里的 `class="search-btn"`）与
 * `check-motion`（找样式里的 `--es-ease`）就能共用同一套剥法。
 *
 * @param {string} src `.vue` 文件全文
 */
export function stripVueComments(src) {
  const blocks = []
  const re = /<(template|style|script)\b[^>]*>([\s\S]*?)<\/\1>/g
  let last = 0
  let m
  while ((m = re.exec(src)) !== null) {
    // 块之间的部分：先剥 HTML 注释，再按 JS 处理。
    // 踩过的坑：SFC 顶层的 `<!-- … -->` 不在任何块里，只按 JS 规则剥会漏掉，
    // 于是「注释里写着 class="search-btn"」仍被当成实现存在（假通过）。
    blocks.push(stripJsComments(stripHtmlComments(src.slice(last, m.index))))
    const [, tag, body] = m
    const opener = src.slice(m.index, m.index + m[0].indexOf('>') + 1)
    const closer = m[0].slice(m[0].lastIndexOf('</'))
    const stripped = tag === 'template' ? stripHtmlComments(body) : tag === 'style' ? stripCssComments(body) : stripJsComments(body)
    blocks.push(opener + stripped + closer)
    last = m.index + m[0].length
  }
  blocks.push(stripJsComments(stripHtmlComments(src.slice(last))))
  return blocks.join('')
}

/**
 * 按扩展名自动选剥法（守卫里最常用的入口）。
 *
 * @param {string} text
 * @param {string} file 文件名或相对路径（只看扩展名）
 */
export function stripCommentsFor(text, file) {
  const ext = String(file).toLowerCase().split('.').pop()
  if (ext === 'vue') return stripVueComments(text)
  if (ext === 'css' || ext === 'scss' || ext === 'less') return stripCssComments(text)
  if (ext === 'html' || ext === 'htm') return stripHtmlComments(text)
  if (ext === 'md') return stripHtmlComments(text)
  return stripJsComments(text)
}

/**
 * 在「已剥注释」的文本上做正则存在性判断。
 *
 * @param {string} text 原文
 * @param {string} file 用于选剥法
 * @param {RegExp} re
 */
export function hasCode(text, file, re) {
  return re.test(stripCommentsFor(text, file))
}

/**
 * 非空证明（供各守卫内嵌，和项目里其它守卫的自证风格一致）。
 *
 * 返回 `null` = 自证通过；否则返回失败信息。任何一条不通，说明**这个工具本身坏了**，
 * 用了它的守卫都会静默失效 —— 所以自证是便宜且必要的。
 */
export function selfProofSourceText() {
  const cases = [
    // 1. JS 行注释里的字符串必须被剥掉
    ["const a = 1 // class=\"x\"\n", 'a.js', /class="x"/, false, 'JS 行注释未被剥离'],
    // 2. JS 块注释里的字符串必须被剥掉
    ['const a = 1 /* <DocSearch /> */\n', 'a.ts', /<DocSearch\s*\/>/, false, 'JS 块注释未被剥离'],
    // 3. JS 字符串里的 // 不能被当注释（否则会把后面的真代码吃掉）
    ['const u = "http://a"\nconst b = 2\n', 'a.js', /const b = 2/, true, '字符串里的 // 被误当注释'],
    // 4. 模板字符串里的 ${} 嵌套不影响剥离
    ['const t = `a${ {x: 1} }b`\nconst c = 3\n', 'a.js', /const c = 3/, true, '模板字符串处理有误'],
    // 5. CSS 块注释里的声明必须被剥掉
    ['/* --es-ease: cubic-bezier(0,0,1,1); */\n.a{color:red}', 'a.scss', /--es-ease:/, false, 'CSS 块注释未被剥离'],
    // 6. CSS url() 里的 // 不能被当注释
    ['.a{background:url(http://x/y.png)}.b{color:red}', 'a.css', /\.b\{color:red\}/, true, 'url() 里的 // 被误当注释'],
    // 7. HTML 注释里的属性必须被剥掉
    ['<!-- class="search-btn" -->\n<div class="other"></div>', 'a.html', /class="search-btn"/, false, 'HTML 注释未被剥离'],
    // 8a. .vue：**块外**的 HTML 注释也必须剥（SFC 顶层注释，最容易漏）
    [
      '<!-- <DocSearch /> -->\n<template><div/></template>',
      'a.vue',
      /<DocSearch\s*\/>/,
      false,
      '.vue 块外 HTML 注释未被剥离',
    ],
    // 8. .vue：模板注释 / 样式注释 / 脚本注释分别按对应规则剥离
    [
      '<template><!-- <DocSearch /> --><div/></template>\n<style>/* --es-ease: x */</style>\n<script>// class="search-btn"</script>',
      'a.vue',
      /DocSearch|--es-ease:|class="search-btn"/,
      false,
      '.vue 分块剥注释失效',
    ],
    // 9. .vue：真实内容（不在注释里）必须保留
    [
      '<template><DocSearch /><div class="search-btn"/></template>\n<style>--es-ease: cubic-bezier(0,0,1,1);</style>',
      'a.vue',
      /DocSearch/,
      true,
      '.vue 真实内容被误剥',
    ],
    // 10. 行号不漂移（断言剥完的行数不变，否则报错行号会指错地方）
    ['a\n// c\nb\n', 'a.js', /^a\n\nb$/m, true, '剥注释后行数漂移'],
  ]
  for (const [text, file, re, expect, msg] of cases) {
    const got = hasCode(text, file, re)
    if (got !== expect) return `${msg}（期望 ${expect}，实际 ${got}）`
  }
  return null
}
