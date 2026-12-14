import { describe, it, expect, afterEach } from 'vitest'
import { buildReactionRequiredRule } from '../src/reactions'
import { configureEsPlus, resetGlobalConfig } from '../src/config'

/**
 * D9 —— `reactions` 派生的必填文案必须走字典。
 *
 * 修前 `buildReactionRequiredRule` 写死中文（'该字段' / '请选择' / '请输入'）。
 * 它在 **core** 里，而 core 与框架无关 —— 一旦写死，en-US 宿主拿到的校验消息就是
 * 「请选择姓名」这种中英混排，且这个字符串由 reactions（纯 JSON 规则）自动派生，
 * 宿主连改的地方都没有（reactions 没有写 message 的位置）。
 */
const CJK = /[\u4e00-\u9fa5]/

describe('D9 — reactions 必填文案跟随 locale', () => {
  afterEach(() => resetGlobalConfig())

  it('zh-CN：请选择/请输入 + label', () => {
    configureEsPlus({ locale: 'zh-CN' })
    expect(buildReactionRequiredRule({ label: '姓名', formtype: 'Input' }).message).toBe('请输入姓名')
    expect(buildReactionRequiredRule({ label: '城市', formtype: 'Select' }).message).toBe('请选择城市')
  })

  it('en-US：不得出现中文（含 label 是中文时也不该冒出中文字典值）', () => {
    configureEsPlus({ locale: 'en-US' })
    const input = buildReactionRequiredRule({ label: 'Name', formtype: 'Input' }).message
    const select = buildReactionRequiredRule({ label: 'City', formtype: 'Select' }).message
    expect(input).toBe('Please enter Name')
    expect(select).toBe('Please select City')
    expect(CJK.test(input), `en-US 下仍出现中文：${input}`).toBe(false)
    expect(CJK.test(select), `en-US 下仍出现中文：${select}`).toBe(false)
  })

  it('没有 label 时退回 prop（历史行为，保持不变）', () => {
    configureEsPlus({ locale: 'zh-CN' })
    expect(buildReactionRequiredRule({ prop: 'foo' }).message).toBe('请输入foo')
  })

  it('label 与 prop 都缺时用字典的「该字段 / this field」兜底', () => {
    configureEsPlus({ locale: 'zh-CN' })
    expect(buildReactionRequiredRule({}).message).toBe('请输入该字段')
    configureEsPlus({ locale: 'en-US' })
    const msg = buildReactionRequiredRule({}).message
    expect(msg).toBe('Please enter this field')
    expect(CJK.test(msg), `en-US 下仍出现中文：${msg}`).toBe(false)
  })

  it('触发时机与 required 保持原样（回归）', () => {
    const rule = buildReactionRequiredRule({ label: 'X', formtype: 'Input' })
    expect(rule.required).toBe(true)
    expect(rule.trigger).toEqual(['blur', 'change'])
  })

  it('Select 类控件用「请选择」而不是「请输入」', () => {
    configureEsPlus({ locale: 'zh-CN' })
    for (const ft of ['Select', 'DatePicker', 'Cascader', 'TreeSelect', 'Checkbox', 'Radio']) {
      expect(buildReactionRequiredRule({ label: 'X', formtype: ft }).message, ft).toContain('请选择')
    }
  })
})
