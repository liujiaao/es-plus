#!/usr/bin/env node
/**
 * 公共类型契约的 zero-any 门禁（W4）。
 *
 * 范围是**对外类型入口**：
 *   - packages/core/src/public-types.ts / types.ts
 *   - packages/{vue3,vue2,adapter-antdv}/src/types/index.ts
 *
 * 不扫内部实现/测试/适配层；那些仍有 `any`，但不是本门禁的承诺面。
 * 用 TypeScript AST 扫描 `AnyKeyword`，注释/字符串不会误报。
 */
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const FILES = [
  'packages/core/src/public-types.ts',
  'packages/core/src/types.ts',
  'packages/vue3/src/types/index.ts',
  'packages/vue2/src/types/index.ts',
  'packages/adapter-antdv/src/types/index.ts',
]

const failures = []
let scanned = 0
for (const rel of FILES) {
  const path = join(ROOT, rel)
  if (!existsSync(path)) {
    failures.push(`${rel} 不存在（公共类型入口被移动？更新本守卫）`)
    continue
  }
  scanned += 1
  const text = readFileSync(path, 'utf8')
  const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      const pos = node.getStart(sf)
      const { line, character } = sf.getLineAndCharacterOfPosition(pos)
      failures.push(`${rel}:${line + 1}:${character + 1} 公共类型出现 any`)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
}

if (scanned === 0) failures.push('没有扫描到任何公共类型入口（守卫空转）')
if (failures.length) {
  console.error('❌ 公共类型 zero-any 门禁失败：')
  for (const f of failures) console.error(`  - ${f}`)
  console.error('请用具体类型 / 泛型 / unknown + narrowing 替代；内部实现的 any 不在此门禁。')
  process.exit(1)
}
console.log(`✅ 公共类型入口 zero-any（${scanned} 个文件）`)
