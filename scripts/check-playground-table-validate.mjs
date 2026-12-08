// A5 守卫：Playground 表格列配置的同步校验必须咬得住「拼错键 / 缺列身份」，
// 且对合法配置零误报。校验器是 `es-plus-docs/src/utils/validate-table-columns.ts`，
// 合法键清单来自本站生成的 `es-table-columns.schema.json`（与 monaco 同源）。
//
// 用 esbuild 现场打包 TS（与 check-schema-contract 同一手法），避免给站点引入测试框架。
import { buildSync } from 'esbuild'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dirname, '..')
const SRC = resolve(ROOT, 'es-plus-docs/src/utils/validate-table-columns.ts')
const SCHEMA = resolve(ROOT, 'es-plus-docs/src/schemas/es-table-columns.schema.json')

const out = buildSync({
  entryPoints: [SRC],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
})
const code = out.outputFiles[0].text
const { validateTableColumns } = await import(
  'data:text/javascript;base64,' + Buffer.from(code).toString('base64')
)

const schema = JSON.parse(readFileSync(SCHEMA, 'utf8'))
const allowed = Object.keys(schema?.items?.properties ?? {})
if (allowed.length === 0) {
  console.error('✗ es-table-columns.schema.json 没解析出 items.properties')
  process.exit(1)
}

let failed = 0
const check = (name, actual, predicate) => {
  const ok = predicate(actual)
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : ` -> ${JSON.stringify(actual)}`}`)
  if (!ok) failed++
}

// 合法配置：零问题（默认示例 + 嵌套键 + x- 扩展键）
check(
  '合法列配置零误报',
  validateTableColumns(
    [
      { prop: 'name', label: '姓名', width: 120 },
      { label: '组', groups: [{ prop: 'age', label: '年龄' }] },
      { prop: 'status', dataOptions: [{ label: '启用', value: 1 }], 'x-theme': 'dark' },
    ],
    allowed,
  ),
  (p) => p.length === 0,
)

// 拼错键：必须点名（「写错 ≠ 猜不到」同样适用）
check(
  '拼错键被点名',
  validateTableColumns([{ prop: 'name', lable: '姓名' }], allowed),
  (p) => p.length === 1 && p[0].includes('未知键「lable」') && p[0].includes('第 1 列'),
)

// 缺列身份：prop/key 都没有 → 提示
check(
  '缺 prop/key 被点名',
  validateTableColumns([{ label: '无名' }], allowed),
  (p) => p.some((x) => x.includes('缺少 prop/key')),
)

// key 也算身份（非字段列）
check(
  'key 可作为列身份',
  validateTableColumns([{ key: 'ops', label: '操作' }], allowed),
  (p) => p.length === 0,
)

// 多级表头 / 非字段列没有 prop 是合法的，不得误报
check(
  'groups 表头与 type 列不要求 prop',
  validateTableColumns(
    [{ label: '组', groups: [{ prop: 'age', label: '年龄' }] }, { type: 'selection' }, { type: 'index' }],
    allowed,
  ),
  (p) => p.length === 0,
)

// 非数组整体判负
check(
  '非数组判负',
  validateTableColumns({ prop: 'name' }, allowed),
  (p) => p.length === 1 && p[0].includes('必须是数组'),
)

// 非对象元素判负
check(
  '非对象元素判负',
  validateTableColumns(['name'], allowed),
  (p) => p.length === 1 && p[0].includes('不是对象'),
)

// 合法键清单为空时只做列身份校验（防御 schema 未生成）
check(
  '空清单退化为身份校验',
  validateTableColumns([{ prop: 'name', whatever: 1 }], []),
  (p) => p.length === 0,
)

if (failed > 0) {
  console.error(`\n✗ playground 表格列校验守卫失败：${failed} 条`)
  process.exit(1)
}
console.log('\n✓ playground 表格列校验守卫：拼错键/缺身份均咬得住，合法配置零误报')
