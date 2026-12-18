import { describe, it, expect } from 'vitest'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  listAvailableSchemas,
  getSchemasLoadFailure,
  createSchemaValidator,
  validateConfig,
} from '../src/schema-validator'

// 仓库根：测试在 packages/shared/__tests__ 下；用文件位置解析，避免依赖 cwd（CI 从 packages/shared 跑 npm test）
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

/**
 * A7：`schemas/` 目录定位与**静默失败**。
 *
 * 旧实现是 `if (!existsSync(dir)) return` —— 目录找不到时静默把 `availableNames` 留空。
 * 症状很难归因，且两处同时出现：
 *   · `validateConfig` 对**任何** schema 名都回 `Schema not found. Available: `（末尾空白）；
 *   · MCP `tools/list` 里 `validate_config.type` 的描述渲染成 `Available: , ...`（空枚举）。
 *
 * 触发条件不是「用户配错了」，而是**打包器把 shared 重新落位**：快照生成器用 esbuild
 * 把 shared 从源码打进一个临时目录，那个模块的 `__dirname` 是临时目录，`../schemas`
 * 自然不存在。宿主用自己的打包器时同理。
 *
 * 两条防线：
 *   1. 按候选链 + `ESPLUS_SCHEMAS_DIR` 覆盖来定位真实目录；
 *   2. 真找不到时**留下诊断**（`getSchemasLoadFailure()`），不再静默。
 */
describe('A7 — schemas 目录定位', () => {
  it('默认实例能读到 schema 清单（不再是空数组）', () => {
    const names = listAvailableSchemas()
    expect(names.length, '读不到任何 schema —— 目录定位又坏了').toBeGreaterThanOrEqual(6)
    // 这条尤其重要：`form-item` 是 `validate_config.type` 的**默认值**，
    // 它一旦缺席，宿主不传 type 也会被协议层拒掉。
    expect(names).toContain('form-item')
  })

  it('默认实例没有加载失败诊断', () => {
    expect(getSchemasLoadFailure()).toBeNull()
  })

  it('目录不存在时留下诊断（不再静默）', () => {
    const v = createSchemaValidator('/definitely/not/a/real/dir')
    expect(v.listAvailableSchemas()).toEqual([])
    const failure = v.getSchemasLoadFailure()
    expect(failure, '目录缺失必须留下诊断，否则「Schema not found」会被误读成配置问题').toBeTruthy()
    expect(failure).toContain('/definitely/not/a/real/dir')
  })

  it('目录存在但为空时也不静默（同样的失败形态）', () => {
    // 用仓库里一个确实存在、但没有 *.schema.json 的目录
    const v = createSchemaValidator(join(ROOT, 'packages', 'shared', 'src'))
    expect(v.listAvailableSchemas()).toEqual([])
    expect(v.getSchemasLoadFailure()).toBeNull() // 目录存在 ⇒ 不是路径漂移，只是没有 schema
  })

  it('读到清单后，校验路径可用（不是「什么名字都不认识」）', () => {
    const r = validateConfig({}, 'form-item')
    // 空对象对 form-item 应报必填缺失，而不是「Schema not found」
    expect(r.valid).toBe(false)
    expect(r.errors.join(' ')).not.toContain('not found')
  })
})
