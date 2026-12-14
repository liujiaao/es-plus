#!/usr/bin/env node
/**
 * 文档 CrudPageSchema 示例守卫（P0-1 · 组合审计 D-01/D-02）。
 *
 * ## 它防的是什么
 *
 * 2026-12-14 组合能力审计发现：`why-es-plus` 用一份**不存在的** `CrudPageSchema`
 * （`api` / `fields` / `tableColumn` / `queryField` / `dialog` / `actions:['create']`）
 * 演示「一份 Schema 出整页」—— 头号卖点的示例**一个键都不工作**，且 4 处镜像扩散、
 * 无任何守卫。读者复制后组件静默忽略未知键，页面空白。
 *
 * 本守卫扫描**面向读者的 markdown 代码块**：凡是 `CrudPageSchema` 注解的对象字面量，
 * 顶层键必须来自运行时类型（`packages/vue3/.../es-crud-page/src/types.ts` 的
 * `CrudPageSchema` 接口），`actions` 数组值必须来自 `CrudAction` 枚举。
 *
 * ## 为什么从 types.ts 读契约而不是手抄
 *
 * 手抄的键表迟早与运行时漂移 —— 这正是本守卫要防的病。解析失败（0 键）判红，
 * 不把「没解析到」当成「全部通过」。
 *
 * 用法：node scripts/check-prose-schema.mjs
 * 退出码：0 = 通过；1 = 发现未知键 / 非法枚举 / 解析失败。
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createReporter } from './lib/report.mjs'
import {
  findAnnotatedObjects,
  topLevelArrayStrings,
  topLevelKeys,
  readCrudContract,
} from './lib/crud-schema-prose.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const report = createReporter({ label: '文档 CrudPageSchema 示例守卫' })

const TYPES = join(ROOT, 'packages/vue3/src/components/es-crud-page/src/types.ts')
const contract = readCrudContract(readFileSync(TYPES, 'utf8'))
if (contract.keys.length === 0) {
  report.fail('无法从 types.ts 解析 CrudPageSchema 契约（解析失败不能当成通过）')
  report.finish()
}
const allowed = new Set(contract.keys)

/** 面向读者的 markdown 扫描面（站点镜像来自 sync-docs；根 docs 也扫，防只在站点侧修）。 */
const DIRS = ['es-plus-docs/src/docs', 'docs', 'es-pc/src', 'es-eui/src']
const SKIP_DIR = /(^|[\\/])(node_modules|dist|build|\.tmp[^\\/]*|internal)([\\/]|$)/

function walk(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const e of readdirSync(dir)) {
    const p = join(dir, e)
    if (SKIP_DIR.test(p)) continue
    const st = statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (e.endsWith('.md')) out.push(p)
  }
  return out
}

/** 切出 markdown 围栏代码块：[{ start, content }]，start 为块内容在全文的起始下标。 */
function fences(text) {
  const out = []
  const lines = text.split('\n')
  let inFence = false
  let fenceChar = ''
  let startLine = 0
  let startOffset = 0
  let offset = 0
  let buf = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const m = /^ {0,3}(`{3,}|~{3,})/.exec(line)
    if (m) {
      if (!inFence) {
        inFence = true
        fenceChar = m[1][0]
        buf = []
        startLine = i + 1
        startOffset = offset + line.length + 1
      } else if (m[1][0] === fenceChar) {
        out.push({ startLine, startOffset, content: buf.join('\n') })
        inFence = false
      }
    } else if (inFence) {
      buf.push(line)
    }
    offset += line.length + 1
  }
  return out
}

let files = 0
let objects = 0
for (const file of DIRS.flatMap((d) => walk(join(ROOT, d)))) {
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
  if (!text.includes('CrudPageSchema')) continue
  files++
  const rel = relative(ROOT, file).replace(/\\/g, '/')
  for (const fence of fences(text)) {
    if (!fence.content.includes('CrudPageSchema')) continue
    for (const obj of findAnnotatedObjects(fence.content, 'CrudPageSchema')) {
      objects++
      const line = fence.startLine + fence.content.slice(0, obj.open).split('\n').length - 1
      const keys = topLevelKeys(obj.objectText)
      const unknown = keys.filter((k) => !allowed.has(k))
      for (const k of unknown) {
        report.fail(
          `${rel}:${line}: CrudPageSchema 使用了运行时**不存在**的键「${k}」—— 组件会静默忽略它；` +
            `可用键：${contract.keys.join(' / ')}`,
        )
      }
      const actionValues = topLevelArrayStrings(obj.objectText, 'actions')
      if (actionValues) {
        for (const v of actionValues) {
          if (!contract.actions.includes(v)) {
            report.fail(
              `${rel}:${line}: actions 里的「${v}」不是合法动作（合法：${contract.actions.join(' / ')}）`,
            )
          }
        }
      }
    }
  }
}

if (files === 0) report.fail('扫描面内没有任何 markdown 提到 CrudPageSchema —— 扫描路径失效或文档被删空')
if (objects === 0) report.fail('没有解析到任何 CrudPageSchema 对象字面量 —— 解析器失效（不能当通过）')
report.ok(`扫描 ${files} 份文档 · ${objects} 个 CrudPageSchema 示例对象 · 合法键 ${contract.keys.length} 个`)
report.finish()
