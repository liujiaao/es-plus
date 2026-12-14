#!/usr/bin/env node
/**
 * 入门 CRUD 示例契约守卫（P0-1 · 组合审计 D-01）。
 *
 * ## 它防的是什么
 *
 * 审计发现：`crud-page.md` 的「最小配置」与「零后端也能跑」、以及主站 / es-pc 的
 * `crud-page/Basic.vue` 仍教**已废弃**的 `actions` + `dialogFormItems` 旧契约；
 * 而 AI/生成器已全面走 `toolbarBtns` + `operationColumn` + `dialogs`。新用户抄到的
 * 第一份示例就把他们带进 deprecated 路径，且与后续「多弹窗模式（推荐）」自相矛盾。
 *
 * 本守卫锁住「入门示例」这一小撮文件（不要求所有历史示例立刻迁移）：
 *   · 主站 / es-pc / es-eui 的 `crud-page/Basic.vue`；
 *   · `crud-page.md` 里前两个 `CrudPageSchema` 示例代码块（即「最小配置」「零后端」）。
 *
 * 规则：schema 顶层键不得出现已废弃键（从运行时类型 `@deprecated` 读）；必须显式声明
 * 按钮面与弹窗表（`dialogs` + `toolbarBtns` 或 `operationColumn`）。
 *
 * 用法：node scripts/check-crud-demo-contract.mjs
 * 退出码：0 = 通过；1 = 入门示例仍是旧契约 / 解析失败。
 */
import { readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createReporter } from './lib/report.mjs'
import {
  findAnnotatedObjects,
  objectEnd,
  topLevelKeys,
  readCrudContract,
} from './lib/crud-schema-prose.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const report = createReporter({ label: '入门 CRUD 示例契约守卫' })

const TYPES = join(ROOT, 'packages/vue3/src/components/es-crud-page/src/types.ts')
const contract = readCrudContract(readFileSync(TYPES, 'utf8'))
if (contract.keys.length === 0 || contract.deprecated.length === 0) {
  report.fail('无法从 types.ts 解析 CrudPageSchema 契约 / 废弃键（解析失败不能当成通过）')
  report.finish()
}
const deprecated = new Set(contract.deprecated)
const MODERN = ['dialogs']

const VUE_DEMOS = [
  'es-plus-docs/src/components/examples/crud-page/Basic.vue',
  'es-pc/src/views/es-crud/Basic.vue',
  'es-eui/src/examples/crud/Basic.vue',
]
const DOC = 'es-plus-docs/src/docs/crud-page.md'
const DOC_BLOCKS = 2

function verdict(rel, line, keys) {
  const bad = keys.filter((k) => deprecated.has(k))
  for (const k of bad) {
    report.fail(`${rel}:${line}: 入门示例仍用已废弃键「${k}」—— 新契约请用 toolbarBtns / operationColumn / dialogs`)
  }
  const missingModern = MODERN.filter((k) => !keys.includes(k))
  const hasButtonSurface = keys.includes('toolbarBtns') || keys.includes('operationColumn')
  if (missingModern.length) {
    report.fail(`${rel}:${line}: 入门示例缺 ${missingModern.join(' / ')} —— 新契约要求显式声明弹窗表`)
  }
  if (!hasButtonSurface) {
    report.fail(`${rel}:${line}: 入门示例缺按钮面（toolbarBtns 或 operationColumn）—— 新契约要求显式声明`)
  }
  return bad.length === 0 && missingModern.length === 0 && hasButtonSurface
}

function lineAt(text, index) {
  return text.slice(0, index).split('\n').length
}

let checked = 0

/* ① 三个 SFC 入门示例 */
for (const rel of VUE_DEMOS) {
  const abs = join(ROOT, rel)
  let text
  try {
    text = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
  } catch {
    report.fail(`${rel}: 文件不存在（入门示例被删/改名？请同步本守卫）`)
    continue
  }
  const m = /(?:const\s+schema|schema)\s*(?::\s*[A-Za-z_]\w*)?\s*(?:=|:)\s*\{/.exec(text)
  if (!m) {
    report.fail(`${rel}: 找不到 schema 对象字面量（结构变了？请同步本守卫）`)
    continue
  }
  const open = m.index + m[0].length - 1
  const end = objectEnd(text, open)
  if (end === -1) {
    report.fail(`${rel}: schema 对象未闭合`)
    continue
  }
  checked++
  verdict(rel, lineAt(text, open), topLevelKeys(text.slice(open, end + 1)))
}

/* ② crud-page.md 的前两个 CrudPageSchema 代码块 */
{
  const abs = join(ROOT, DOC)
  const text = readFileSync(abs, 'utf8').replace(/\r\n/g, '\n')
  const lines = text.split('\n')
  let inFence = false
  let fenceChar = ''
  let buf = []
  let startLine = 0
  let offset = 0
  let found = 0
  for (let i = 0; i < lines.length && found < DOC_BLOCKS; i++) {
    const line = lines[i]
    const m = /^ {0,3}(`{3,}|~{3,})/.exec(line)
    if (m) {
      if (!inFence) {
        inFence = true
        fenceChar = m[1][0]
        buf = []
        startLine = i + 2
      } else if (m[1][0] === fenceChar) {
        const content = buf.join('\n')
        if (content.includes('CrudPageSchema')) {
          const objs = findAnnotatedObjects(content, 'CrudPageSchema')
          for (const obj of objs) {
            if (found >= DOC_BLOCKS) break
            checked++
            found++
            const lineNo = startLine + content.slice(0, obj.open).split('\n').length - 1
            verdict(DOC, lineNo, topLevelKeys(obj.objectText))
          }
        }
        inFence = false
      }
    } else if (inFence) {
      buf.push(line)
    }
    offset += line.length + 1
  }
  if (found < DOC_BLOCKS) {
    report.fail(`${DOC}: 只解析到 ${found} 个入门 CrudPageSchema 示例块（预期 ≥${DOC_BLOCKS}）—— 解析失败不能当成通过`)
  }
}

if (checked < 5) {
  report.fail(`只检查到 ${checked} 处入门示例（预期 5：3 个 Basic.vue + 2 个文档块）—— 扫描面失效`)
}
report.ok(`检查 ${checked} 处入门示例 · 废弃键 ${[...deprecated].join(' / ')}`)
report.finish()
