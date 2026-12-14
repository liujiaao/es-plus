#!/usr/bin/env node
/**
 * 守卫：tools/list 里的**重复内联**体积（A6 的债务可视化 + 棘轮）。
 *
 * ## 为什么需要这条
 *
 * `generate_crud` 的 `surfaces.query / table / form` 是**同一份字段形状**，
 * 在 JSON Schema 里各内联一次 —— 同一份 27 KB 的 schema 出现 4 次。
 * 实测全档 347.1 KB 里 **161.7 KB 是重复字节（47%）**。
 *
 * ## 为什么现在不去重（而不是懒）
 *
 * 审计的建议是「用 `$ref`/`$defs` 共享」。技术上**被上游封死**：
 * `@modelcontextprotocol/sdk` 在 `tools/list` 时把 Zod 转 JSON Schema 的调用是
 *
 *     z4mini.toJSONSchema(schema, { target, io })      // zod-json-schema-compat.js
 *
 * —— 没有 `reused` 通道（Zod 4 支持 `reused: 'ref'` 才会产出 `$defs`/`$ref`），
 * 且非 Zod 的 `inputSchema` 会被 `normalizeObjectSchema` 判成无效、退回空 schema。
 * 所以去重要么改上游、要么绕开 `McpServer` 自己实现 `tools/list`。
 *
 * 在那之前，这条守卫的作用是：**债务必须可见、且不许继续长胖**。
 * 一旦上游支持（或我们绕开），把 ALLOWED 里的数字降到 0 即可 —— 棘轮只许降。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const SNAPSHOT = join(ROOT, 'packages/mcp-server/tools-list.snapshot.json')

/**
 * 已登记的重复内联（KB，UTF-8 字节）。键是 `${profile}/${tool}`。
 * 新增一项 = 承认又一份重复；改小 = 真的减了肥。**只许降**。
 */
const ALLOWED = {
  // 4 份字段形状（surfaces.query/table/form + children 基座各 4 次）。
  // 去重被 SDK 封死，见头注。
  'full/generate_crud': 121.0,
  // 2 份（config 的 surfaces 与 fields 各内联一次）。
  'full/generate_crud_from_config': 40.7,
}

/** 允许的测量抖动（KB）：只用来吸收舍入，不是给增长留的口子。 */
const TOLERANCE_KB = 0.6

const bytes = (o) => Buffer.byteLength(typeof o === 'string' ? o : JSON.stringify(o), 'utf8')
const kb = (n) => n / 1024

function collectFieldNodes(node, out = []) {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const v of node) collectFieldNodes(v, out)
    return out
  }
  const props = node.properties
  if (props && typeof props === 'object' && 'formtype' in props) out.push(node)
  for (const v of Object.values(node)) collectFieldNodes(v, out)
  return out
}

function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`
  if (v && typeof v === 'object') {
    const keys = Object.keys(v).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`
  }
  return JSON.stringify(v)
}

let snap
try {
  snap = JSON.parse(readFileSync(SNAPSHOT, 'utf8'))
} catch (e) {
  console.error(`✗ 读不到 tools/list 快照：${SNAPSHOT}\n  ${e.message}\n  先跑 npm run tools:list:snapshot`)
  process.exit(1)
}

const measured = new Map()
for (const profile of Object.keys(snap.profiles ?? {})) {
  for (const name of snap.profiles[profile]) {
    const schema = snap.tools[name]?.[profile]?.inputSchema
    if (!schema) continue
    const groups = new Map()
    for (const node of collectFieldNodes(schema)) {
      const key = canon(node)
      const g = groups.get(key) ?? { count: 0, size: bytes(node) }
      g.count += 1
      groups.set(key, g)
    }
    let dup = 0
    for (const g of groups.values()) if (g.count > 1) dup += (g.count - 1) * g.size
    if (dup > 0) measured.set(`${profile}/${name}`, kb(dup))
  }
}

const failures = []
const fail = (m) => {
  failures.push(m)
  console.error(`✗ ${m}`)
}

// 1) 未登记的重复内联 = 又长胖了
for (const [key, value] of measured) {
  if (!(key in ALLOWED)) {
    fail(`${key} 出现未登记的重复内联 ${value.toFixed(1)} KB —— 新增重复必须先在 ALLOWED 登记并说明原因`)
  }
}

// 2) 超过登记值 = 增长
for (const [key, allowed] of Object.entries(ALLOWED)) {
  const value = measured.get(key)
  if (value === undefined) {
    fail(`${key} 登记了 ${allowed.toFixed(1)} KB 的重复内联，但实测没有 —— 请把该条从 ALLOWED 删除（棘轮只许降）`)
    continue
  }
  if (value > allowed + TOLERANCE_KB) {
    fail(`${key} 重复内联 ${value.toFixed(1)} KB 超过登记值 ${allowed.toFixed(1)} KB —— 不许继续重复`)
  }
  // 3) 明显降了 = 提醒收紧登记值（否则棘轮失效）
  if (value < allowed - 5) {
    console.warn(
      `! ${key} 重复内联已降到 ${value.toFixed(1)} KB（登记 ${allowed.toFixed(1)} KB）—— ` +
        '请下调 ALLOWED 的数字，保持棘轮有效',
    )
  }
}

const total = [...measured.values()].reduce((a, b) => a + b, 0)
if (failures.length) {
  console.error(`\n重复内联守卫失败（${failures.length} 项）；当前合计 ${total.toFixed(1)} KB`)
  process.exit(1)
}
console.log(
  `✅ tools/list 重复内联在登记范围内：${total.toFixed(1)} KB（${measured.size} 个工具；` +
    '去重被 MCP SDK 的 Zod→JSON Schema 转换封死，见本脚本头注）',
)
