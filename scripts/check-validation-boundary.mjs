#!/usr/bin/env node
/**
 * 守卫：两份校验器的**边界**（A11）。
 *
 * ## 守的真实缺陷
 *
 * 仓库里同时存在两套校验器：
 *
 *   · **Ajv**（`packages/shared/src/schema-validator.ts`）—— 读 `packages/shared/schemas/*.schema.json`，
 *     服务 `validate_config` 这条「按 JSON Schema 名字校验裸 JSON」的路径；
 *   · **Zod**（`packages/shared/src/*` 的 `StructuredCrudConfigSchema` 等）—— 主产物（页面配置）
 *     的唯一真源，生成器与自修复循环都走它。
 *
 * 两者**覆盖面不重合**：Ajv 校验不了主产物（JSON Schema 侧的枚举/形状与 Zod 侧不是同一份定义）。
 * 一旦没人写清「谁是权威」，就会出现经典的困惑：
 *
 *   「AI 说配置合法，但我按 `schemas/*.schema.json` 校验失败」——到底该信哪个？
 *
 * 更糟的是**漂移**：有人为了修一个边角 case 把某个包引入 Ajv，于是第二套「事实」开始扩散。
 *
 * ## 判据（A11 决策：主产物只信 Zod；Ajv 只在一条窄路径）
 *
 * 1. **Ajv 只允许出现在 `schema-validator.ts` 一个文件里** —— 任何其它源码 import Ajv 即红。
 *    这不是「Ajv 不好」，而是「第二套校验事实必须被限制在一处，才可能被讲清楚」。
 * 2. **主产物校验路径必须是 Zod**：`generate-from-config` / `generate-crud` 的校验入口
 *    必须调用 `safeParse`（Zod），**不得**是 Ajv。
 * 3. **公开文档必须写明分工**（`mcp-server.md` 的 A11 小节）：谁是权威、各自管什么、
 *    冲突时信谁。文档缺失 = 下一个人会重新困惑一遍。
 * 4. `validate_config` 的工具描述必须**显式说明**它走的是 JSON Schema（Ajv）语义，
 *    避免宿主把它的结论当成「主产物合法性」的最终裁决。
 *
 * 退出码：0 = 全绿；1 = 有缺口。
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createReporter } from './lib/report.mjs'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
// 统一报告器（G1/G3）：不在这里自建 fail —— check:fail-duplication 的棘轮只许收缩。
const report = createReporter({ label: '校验器边界守卫' })
let checkpoints = 0

const readAbs = (rel) => {
  const abs = join(ROOT, rel)
  return existsSync(abs) ? readFileSync(abs, 'utf8') : null
}

/** 递归列出某目录下的源码文件（跳过 node_modules/dist/build） */
function listSources(relDir) {
  const out = []
  const walk = (absDir) => {
    if (!existsSync(absDir)) return
    for (const e of readdirSync(absDir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (['node_modules', 'dist', 'build', 'coverage', '__tests__', 'bundled'].includes(e.name)) continue
        walk(join(absDir, e.name))
      } else if (/\.(ts|mts|mjs|js)$/.test(e.name)) {
        out.push(join(absDir, e.name))
      }
    }
  }
  walk(join(ROOT, relDir))
  return out
}

// ── 判据 1：Ajv 在**运行时代码**里只允许一个文件 ────────────────────────
//
// 守卫脚本（`scripts/check-*.mjs`）用 Ajv 校验数据文件是**开发期**行为，
// 与本条要守的「运行时的第二套校验事实」无关，故不在范围内。
{
  checkpoints++
  const ALLOWED = join('packages', 'shared', 'src', 'schema-validator.ts')
  const sources = listSources('packages')
  /** 命中 Ajv 导入的文件（注释掉的不算：那是说明文字） */
  const ajvUsers = []
  for (const abs of sources) {
    const text = readFileSync(abs, 'utf8')
    // 去掉行注释与块注释后再判，避免「文档里提到 ajv」被当成使用
    const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    if (/from\s+['"]ajv['"]|require\(\s*['"]ajv['"]\s*\)/.test(code)) {
      ajvUsers.push(abs.slice(ROOT.length + 1))
    }
  }
  if (ajvUsers.length === 0) {
    report.fail('没找到任何 Ajv 使用 —— 校验器结构变了？同步本守卫（否则它在空转）')
  } else {
    for (const f of ajvUsers) {
      if (f !== ALLOWED) {
        report.fail(
          `Ajv 出现在 ${f}（只允许 ${ALLOWED}）—— 第二套「校验事实」被扩散了。` +
            '要么把校验并入 schema-validator，要么在计划里登记新的窄路径并更新本守卫。',
        )
      }
    }
  }
}

// ── 判据 2：主产物校验路径必须是 Zod ───────────────────────────────────
//
// 主产物的校验不在 MCP 工具层，而在 shared 的「准备/修复/生成」三处：
//   prepare-config / repair-config / structured-generator / validate-and-repair
// 都直接用 `StructuredCrudConfigSchema.safeParse`。这里钉住「至少有一个真实入口是 Zod」，
// 且**主产物路径不得出现 Ajv**（否则就是两套事实打架）。
{
  checkpoints++
  const MAIN_ARTIFACT_ENTRIES = [
    'packages/shared/src/validate-and-repair.ts',
    'packages/shared/src/structured-generator.ts',
    'packages/shared/src/repair-config.ts',
  ]
  for (const rel of MAIN_ARTIFACT_ENTRIES) {
    const src = readAbs(rel)
    if (!src) {
      report.fail(`${rel} 不存在（主产物校验入口改名了？同步本守卫）`)
      continue
    }
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    // 逐文件要求：每个主产物入口都必须自己走 Zod —— 「至少一个文件有」挡不住
    // 「某个入口被悄悄换成别的校验」这种单点替换。
    if (!/StructuredCrudConfigSchema\.safeParse\s*\(/.test(code)) {
      report.fail(
        `${rel} 没有 StructuredCrudConfigSchema.safeParse —— 这个主产物入口绕开了权威 schema（A11）`,
      )
    }
    if (/from\s+['"]ajv['"]/.test(code)) {
      report.fail(`${rel} 使用了 Ajv —— 主产物校验必须走 Zod 单源（A11）`)
    }
  }
  // MCP 侧的主产物生成工具也不应直接引 Ajv
  const genTool = readAbs('packages/mcp-server/src/tools/generate-from-config.ts')
  if (genTool && /from\s+['"]ajv['"]/.test(genTool)) {
    report.fail('generate-from-config.ts 直接使用了 Ajv —— 主产物校验必须走 Zod 单源（A11）')
  }
}

// ── 判据 3：公开文档写明分工 ───────────────────────────────────────────
{
  checkpoints++
  const DOC = 'es-plus-docs/src/docs/mcp-server.md'
  const doc = readAbs(DOC)
  if (!doc) {
    report.fail(`${DOC} 不存在`)
  } else {
    const required = [
      ['主产物', '文档要写明「主产物」的校验归属'],
      ['Zod', '文档要引用 Zod 作为主产物权威'],
      ['Ajv', '文档要说明 Ajv 的适用范围'],
    ]
    for (const [needle, why] of required) {
      if (!doc.includes(needle)) report.fail(`${DOC}：缺「${needle}」—— ${why}`)
    }
    // 必须**逐字**给出裁决口径：宽匹配（出现 "冲突" / "Zod" 任一词）挡不住反转措辞，
    // 反向验证时把「以 Zod 为准」改成「以 Ajv 为准」必须红。
    if (!doc.includes('冲突时以谁为准')) {
      report.fail(`${DOC}：缺「冲突时以谁为准」小节 —— 这正是 A11 的核心问题`)
    }
    if (!doc.includes('以 Zod 为准')) {
      report.fail(`${DOC}：没有写明「以 Zod 为准」的裁决口径`)
    }
  }
}

// ── 判据 4：validate_config 的工具描述标注 JSON Schema 语义 ─────────────
{
  checkpoints++
  const src = readAbs('packages/mcp-server/src/tools/validate-config.ts')
  if (!src) {
    report.fail('packages/mcp-server/src/tools/validate-config.ts 不存在')
  } else {
    // 描述里要出现 JSON Schema / schemas 的说明（工具从 schema 名取 JSON Schema 校验）
    if (!/JSON Schema|schemas\//.test(src)) {
      report.fail(
        'validate-config 的工具描述没有说明它按 `schemas/*.schema.json`（JSON Schema）校验 —— ' +
          '宿主会把它当成主产物合法性裁决',
      )
    }
  }
}

// ── 空扫描自证：审计点数必须与预期相符 ────────────────────────────────
{
  const EXPECTED = 4
  if (checkpoints !== EXPECTED) {
    report.fail(`自证失败：本守卫应有 ${EXPECTED} 个检查点，实际执行了 ${checkpoints} 个`)
  }
}

report.finish(
  '✅ 校验器边界成立：Ajv 只在 schema-validator 一条窄路径；主产物走 Zod safeParse；' +
    '公开文档写明分工与冲突裁决',
)
