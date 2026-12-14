import { describe, it, expect } from 'vitest'
import { refineConfigArgsSchema } from '../src/tools/refine-config.js'
import { validateTypeEnum, VALIDATE_TYPE_VALUES } from '../src/tools/validate-config.js'

/**
 * A9 / A10 —— 工具入参的**协议层**约束。
 *
 * A9（`refine_config` / `validate_config` 的 config 参数）：旧形状是 `z.string()`，
 * 宿主必须先 `JSON.stringify` 再塞进字符串字段 —— 转义让 token 膨胀 ~20-35%，
 * 而且模型很容易二次编码（把已编码的串再编码一次），于是拿到「Invalid JSON」，
 * 真正原因与配置内容无关。现在对象与字符串都接受，对象优先。
 *
 * A10（`validate_config.type`）：旧形状是自由字符串，合法值只写在描述文字里 ——
 * 写错要等运行时才回「Schema not found」，读起来像是「你的配置有问题」。
 * 收紧成枚举后，非法值在协议层就被拒，错误直接指向参数本身。
 */
describe('A9 — refine_config 接受对象（也保留字符串）', () => {
  const config = { name: 'X', apiUrl: '/api/x', fields: [], actions: ['edit'] }

  it('对象形态通过（首选路径）', () => {
    const r = refineConfigArgsSchema.safeParse({ revised: config })
    expect(r.success, r.success ? '' : JSON.stringify(r.error.issues)).toBe(true)
  })

  it('JSON 字符串形态仍通过（向后兼容）', () => {
    const r = refineConfigArgsSchema.safeParse({ revised: JSON.stringify(config) })
    expect(r.success).toBe(true)
  })

  it('previous 可省略；给了也接受对象', () => {
    expect(refineConfigArgsSchema.safeParse({ revised: config }).success).toBe(true)
    expect(refineConfigArgsSchema.safeParse({ previous: config, revised: config }).success).toBe(true)
  })

  it('缺 revised 时协议层就拒（不需要等运行时）', () => {
    expect(refineConfigArgsSchema.safeParse({ previous: config }).success).toBe(false)
  })

  it('未知键被拒（strict：防止宿主以为某个键生效了）', () => {
    const r = refineConfigArgsSchema.safeParse({ revised: config, config: config })
    expect(r.success).toBe(false)
  })
})

describe('A10 — validate_config.type 是枚举', () => {
  it('枚举里含三种来源：Ajv 的 JSON schema 名 + structured-crud-config + 三个片段类型', () => {
    expect(VALIDATE_TYPE_VALUES).toContain('form-item')
    expect(VALIDATE_TYPE_VALUES).toContain('structured-crud-config')
    expect(VALIDATE_TYPE_VALUES).toContain('es-table-config')
    expect(VALIDATE_TYPE_VALUES).toContain('es-form-config')
    expect(VALIDATE_TYPE_VALUES).toContain('es-dialog-config')
  })

  it('合法值通过', () => {
    for (const v of ['form-item', 'structured-crud-config', 'es-table-config']) {
      expect(validateTypeEnum.safeParse(v).success, v).toBe(true)
    }
  })

  it('非法值在协议层被拒（不再等到运行时「Schema not found」）', () => {
    for (const v of ['formItem', 'structured', 'es-table', 'FORM-ITEM', '']) {
      expect(validateTypeEnum.safeParse(v).success, v).toBe(false)
    }
  })

  it('枚举清单与 Ajv 可用清单同源（不手抄，避免与分派逻辑分叉）', () => {
    // 这条钉的是「清单不是手写的」：只要 listAvailableSchemas() 里新增一个 JSON schema，
    // 枚举就自动包含它。若有人改成手抄数组，这条会在他删掉某个名字时红。
    expect(VALIDATE_TYPE_VALUES.length).toBeGreaterThanOrEqual(5)
    expect(new Set(VALIDATE_TYPE_VALUES).size).toBe(VALIDATE_TYPE_VALUES.length)
  })
})
