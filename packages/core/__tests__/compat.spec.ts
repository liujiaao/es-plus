import { describe, it, expect } from 'vitest'
import {
  normalizeFormType,
  resolveFormLayProps,
  toCssSize,
  getButtonPosition,
  isButtonLeft,
  isButtonRight,
  getCallback,
  normalizeFormItem,
  normalizeFormItemList,
  filterBtnProps,
  BTN_ORCHESTRATION_KEYS,
} from '../src/compat'
import type { BtnConfig, FormItemOption, ListenToCallBack } from '../src/types'

// ============================================================================
// FormType 归一化
// ============================================================================

describe('compat > normalizeFormType', () => {
  it('PascalCase 原样返回', () => {
    expect(normalizeFormType('Input')).toBe('Input')
    expect(normalizeFormType('Select')).toBe('Select')
    expect(normalizeFormType('DatePicker')).toBe('DatePicker')
    expect(normalizeFormType('TimePicker')).toBe('TimePicker')
    expect(normalizeFormType('Slider')).toBe('Slider')
  })

  it('camelCase 旧写法转为 PascalCase', () => {
    expect(normalizeFormType('datePicker')).toBe('DatePicker')
    expect(normalizeFormType('timePicker')).toBe('TimePicker')
  })

  it('未知值原样返回', () => {
    expect(normalizeFormType('CustomWidget')).toBe('CustomWidget')
    expect(normalizeFormType('')).toBe('')
  })
})

// ============================================================================
// LayoutFormProps 兼容
// ============================================================================

describe('compat > resolveFormLayProps', () => {
  it('优先读 formLayProps', () => {
    const result = resolveFormLayProps({
      formLayProps: { isBtnHidden: true, labelWidth: '120px' },
      fromLayProps: { isBtnHidden: false, labelWidth: '80px' },
    })
    expect(result.isBtnHidden).toBe(true)
    expect(result.labelWidth).toBe('120px')
  })

  it('formLayProps 不存在时 fallback 到 fromLayProps', () => {
    const result = resolveFormLayProps({
      fromLayProps: { isBtnHidden: true, labelWidth: '80px' },
    })
    expect(result.isBtnHidden).toBe(true)
    expect(result.labelWidth).toBe('80px')
  })

  it('两者都不存在时返回空对象', () => {
    expect(resolveFormLayProps({})).toEqual({})
    expect(resolveFormLayProps(undefined)).toEqual({})
  })

  it('只有 formLayProps 时正常工作', () => {
    const result = resolveFormLayProps({
      formLayProps: { minFoldRows: 3 },
    })
    expect(result.minFoldRows).toBe(3)
  })
})

// ============================================================================
// 尺寸归一化
// ============================================================================

describe('compat > toCssSize', () => {
  it('number 补 px（含 0 与负数）', () => {
    expect(toCssSize(420)).toBe('420px')
    expect(toCssSize(0)).toBe('0px')
    expect(toCssSize(-1)).toBe('-1px')
    expect(toCssSize(12.5)).toBe('12.5px')
  })

  it('纯数字字符串与数字等价', () => {
    expect(toCssSize('420')).toBe('420px')
    expect(toCssSize(' 420 ')).toBe('420px')
    expect(toCssSize('12.5')).toBe('12.5px')
  })

  it('带单位 / 关键字字符串原样透传', () => {
    expect(toCssSize('420px')).toBe('420px')
    expect(toCssSize('100%')).toBe('100%')
    expect(toCssSize('70vh')).toBe('70vh')
    expect(toCssSize('auto')).toBe('auto')
  })

  it('空值 / 非有限数 / 非数字串 → undefined', () => {
    expect(toCssSize(undefined)).toBeUndefined()
    expect(toCssSize(null)).toBeUndefined()
    expect(toCssSize('')).toBeUndefined()
    expect(toCssSize('   ')).toBeUndefined()
    expect(toCssSize(Number.NaN)).toBeUndefined()
    expect(toCssSize(Number.POSITIVE_INFINITY)).toBeUndefined()
  })
})

// ============================================================================
// 按钮位置兼容
// ============================================================================

describe('compat > getButtonPosition', () => {
  it('position 字段优先', () => {
    expect(getButtonPosition({ name: 'btn', position: 'left' })).toBe('left')
    expect(getButtonPosition({ name: 'btn', position: 'right' })).toBe('right')
  })

  it('position + code 同时存在时 position 优先', () => {
    // position: 'left' 应该优先于 code: 2
    expect(getButtonPosition({ name: 'btn', position: 'left', code: 2 })).toBe('left')
  })

  it('无 position 时 fallback 到 code', () => {
    expect(getButtonPosition({ name: 'btn', code: 1 })).toBe('left')
    expect(getButtonPosition({ name: 'btn', code: 2 })).toBe('right')
  })

  it('两者都未配时默认 left', () => {
    expect(getButtonPosition({ name: 'btn' })).toBe('left')
  })

  // ── 非法输入对齐（回归：此前 compat 与 field-resolver 两份实现，非法 position 分叉）──
  // 配置来自手写 JSON / AI 生成时 position 完全可能是类型外的值。此前 compat 版
  // `if (btn.position) return btn.position` 把 'center' **原样返回**（返回值类型却写着
  // 'left' | 'right'），于是 isButtonRight 与 isButtonLeft 双双为 false，
  // 按钮在左右两栏都不出现 —— 静默消失。现委托 resolveButtonSide(btn, 'table')。
  it("非法 position（类型外的值）视为未配置，继续 fallback 到 code", () => {
    // 无 code → 落到表格链默认值 left
    expect(getButtonPosition({ name: 'btn', position: 'center' } as any)).toBe('left')
    // 有 code → 由 code 决定
    expect(getButtonPosition({ name: 'btn', position: 'center', code: 2 } as any)).toBe('right')
    expect(getButtonPosition({ name: 'btn', position: 'center', code: 1 } as any)).toBe('left')
  })

  it('非法 position 不再让 isButtonLeft / isButtonRight 双双为 false', () => {
    const btn = { name: 'btn', position: 'center' } as any
    expect(isButtonLeft(btn)).toBe(true)
    expect(isButtonRight(btn)).toBe(false)
  })

  it('表格链不含 direction（与 field-resolver 的 kind=table 一致）', () => {
    // direction 只属于表单按钮语义；表格按钮写了它不该改变落位
    expect(getButtonPosition({ name: 'btn', direction: 'right' } as any)).toBe('left')
  })
})

// ============================================================================
// 回调别名兼容
// ============================================================================

describe('compat > getCallback', () => {
  it('直接按新名称查找', () => {
    const cb: ListenToCallBack = {
      responseTransform: (data: unknown) => data as unknown[],
      beforeRequest: (params: unknown) => params,
      afterResponse: (res: unknown) => res,
    }
    expect(typeof getCallback(cb, 'responseTransform')).toBe('function')
    expect(typeof getCallback(cb, 'beforeRequest')).toBe('function')
    expect(typeof getCallback(cb, 'afterResponse')).toBe('function')
  })

  it('新名称查找时 fallback 旧名称', () => {
    const cb: ListenToCallBack = {
      crtn: (data: unknown) => data as unknown[],
      brcb: (params: unknown) => params,
      qrcb: (res: unknown) => res,
    }
    // 用新名称查找，应能通过别名映射找到旧名称的函数
    expect(typeof getCallback(cb, 'responseTransform')).toBe('function')
    expect(typeof getCallback(cb, 'beforeRequest')).toBe('function')
    expect(typeof getCallback(cb, 'afterResponse')).toBe('function')
  })

  it('旧名称查找时 fallback 新名称', () => {
    const cb: ListenToCallBack = {
      responseTransform: (data: unknown) => data as unknown[],
      beforeRequest: (params: unknown) => params,
      afterResponse: (res: unknown) => res,
    }
    // 用旧名称查找，应能通过反向映射找到新名称的函数
    expect(typeof getCallback(cb, 'crtn')).toBe('function')
    expect(typeof getCallback(cb, 'brcb')).toBe('function')
    expect(typeof getCallback(cb, 'qrcb')).toBe('function')
  })

  it('新名称优先于旧名称', () => {
    const calledWith: string[] = []
    const cb: ListenToCallBack = {
      responseTransform: () => { calledWith.push('new'); return [] },
      crtn: () => { calledWith.push('old'); return [] },
    }
    const fn = getCallback(cb, 'responseTransform')
    fn!()
    expect(calledWith).toEqual(['new'])
  })

  it('cb 为 undefined 时返回 undefined', () => {
    expect(getCallback(undefined, 'brcb')).toBeUndefined()
  })

  it('未找到回调时返回 undefined', () => {
    expect(getCallback({}, 'responseTransform')).toBeUndefined()
  })

  it('回调函数可正常执行并返回值', () => {
    const cb: ListenToCallBack = {
      beforeRequest: (params: unknown) => ({ ...(params as Record<string, unknown>), extra: true }),
    }
    const fn = getCallback(cb, 'beforeRequest')
    const result = fn!({ keyword: 'test' })
    expect(result).toEqual({ keyword: 'test', extra: true })
  })

  it('旧名称 brcb 也能通过 getCallback("beforeRequest") 找到', () => {
    const cb: Record<string, (...args: unknown[]) => unknown> = {
      brcb: (params: unknown) => ({ ...(params as Record<string, unknown>), intercepted: true }),
    }
    const fn = getCallback(cb, 'beforeRequest')
    const result = fn!({ keyword: 'test' })
    expect(result).toEqual({ keyword: 'test', intercepted: true })
  })
})

// ============================================================================
// FormItem 快捷属性合并
// ============================================================================

describe('compat > normalizeFormItem', () => {
  it('placeholder 自动注入到 attrs', () => {
    const item = normalizeFormItem({ prop: 'name', label: 'Name', placeholder: '请输入' })
    expect(item.attrs?.placeholder).toBe('请输入')
  })

  it('clearable 自动注入到 attrs', () => {
    const item = normalizeFormItem({ prop: 'name', label: 'Name', clearable: true })
    expect(item.attrs?.clearable).toBe(true)
  })

  // D 批（Wave 3 · attrs 一致性）：filterable 与 clearable 同级，不再要求写进 attrs。
  it('filterable 自动注入到 attrs', () => {
    const item = normalizeFormItem({ prop: 'city', label: '城市', filterable: true })
    expect(item.attrs?.filterable).toBe(true)
  })

  it('filterable 与显式 attrs.filterable 冲突时 attrs 优先', () => {
    const item = normalizeFormItem({
      prop: 'city',
      label: '城市',
      filterable: true,
      attrs: { filterable: false },
    })
    expect(item.attrs?.filterable).toBe(false)
  })

  it('disabled 自动注入到 attrs', () => {
    const item = normalizeFormItem({ prop: 'name', label: 'Name', disabled: true })
    expect(item.attrs?.disabled).toBe(true)
  })

  it('attrs 中已有的同名属性优先（不被快捷属性覆盖）', () => {
    const item = normalizeFormItem({
      prop: 'name',
      label: 'Name',
      placeholder: '快捷占位',
      attrs: { placeholder: '显式占位' },
    })
    expect(item.attrs?.placeholder).toBe('显式占位')
  })

  it('无快捷属性时不添加多余 attrs', () => {
    const item = normalizeFormItem({ prop: 'name', label: 'Name' })
    // 原始 item 没有 attrs，normalizeFormItem 不会添加空的 attrs
    // 但如果原始有 attrs 则保留
    const itemWithAttrs = normalizeFormItem({ prop: 'name', label: 'Name', attrs: { class: 'test' } })
    expect(itemWithAttrs.attrs?.class).toBe('test')
  })

  // AI-06：声明式 isHidden（JSON 条件）→ 运行时水合为谓词。
  // 这是「三端 formItemListFilter 零改动」的承重点：归一化的唯一入口把它编译掉。
  it('声明式 isHidden（单条件对象）水合为函数，且语义正确', () => {
    const item = normalizeFormItem({
      prop: 'reason',
      label: '原因',
      isHidden: { field: 'type', op: 'ne', value: 'part' },
    })
    expect(typeof item.isHidden).toBe('function')
    // 水合发生在运行时：静态类型仍是「条件对象 | 函数」联合，故经 unknown 收窄。
    const fn = item.isHidden as unknown as (m: Record<string, unknown>) => boolean
    expect(fn({ type: 'full' })).toBe(true)
    expect(fn({ type: 'part' })).toBe(false)
  })

  it('声明式 isHidden（条件数组 = AND）水合为函数', () => {
    const item = normalizeFormItem({
      prop: 'list',
      label: '名单',
      isHidden: [{ field: 'a', op: 'eq', value: 1 }, { field: 'b', op: 'falsy' }],
    })
    const fn = item.isHidden as unknown as (m: Record<string, unknown>) => boolean
    expect(fn({ a: 1, b: false })).toBe(true)
    expect(fn({ a: 1, b: true })).toBe(false)
  })

  it('函数形态的 isHidden 原样透传（不被水合覆盖）', () => {
    const orig = () => true
    const item = normalizeFormItem({ prop: 'a', label: 'A', isHidden: orig })
    expect(item.isHidden).toBe(orig)
  })

  it('声明式 isHidden（表达式形态）也水合为函数（AI-16 超集）', () => {
    const item = normalizeFormItem({
      prop: 'reason',
      label: '原因',
      isHidden: { or: [{ '==': [{ var: 'status' }, 'rejected'] }, { empty: [{ var: 'status' }] }] },
    })
    const fn = item.isHidden as unknown as (m: Record<string, unknown>) => boolean
    expect(typeof fn).toBe('function')
    expect(fn({ status: 'rejected' })).toBe(true)
    expect(fn({ status: '' })).toBe(true)
    expect(fn({ status: 'pending' })).toBe(false)
  })

  it('缺省 isHidden 不引入多余键', () => {
    const item = normalizeFormItem({ prop: 'a', label: 'A' })
    expect('isHidden' in item).toBe(false)
  })
})

describe('compat > normalizeFormItemList', () => {
  it('批量归一化', () => {
    const items: FormItemOption[] = [
      { prop: 'a', label: 'A', placeholder: '输入A' },
      { prop: 'b', label: 'B', clearable: true },
      { prop: 'c', label: 'C', disabled: true },
    ]
    const result = normalizeFormItemList(items)
    expect(result[0].attrs?.placeholder).toBe('输入A')
    expect(result[1].attrs?.clearable).toBe(true)
    expect(result[2].attrs?.disabled).toBe(true)
  })
})

// ============================================================================
// 按钮配置透传过滤
// ============================================================================

describe('compat > filterBtnProps', () => {
  it('剥离 click（关键：函数透传到原生 <button> 会遮蔽 HTMLElement.prototype.click）', () => {
    const click = () => {}
    const out = filterBtnProps({ click, type: 'primary' })
    expect('click' in out).toBe(false)
    expect(out.type).toBe('primary')
  })

  it('剥离全部编排字段，保留可安全透传的 props', () => {
    const out = filterBtnProps({
      click: () => {},
      render: () => {},
      name: '查询',
      key: 'query',
      icon: 'Search',
      disabled: () => true,
      permissionValue: 'sys:query',
      position: 'right',
      code: 2,
      direction: 'row',
      action: 'add',
      actionType: 'export',
      dialogKey: 'add',
      triggerEvent: 'click',
      isHide: false,
      isHidden: false,
      hidden: false,
      // 应保留：
      type: 'primary',
      size: 'small',
      loading: true,
      plain: true,
    })
    for (const k of BTN_ORCHESTRATION_KEYS) {
      expect(k in out).toBe(false)
    }
    expect(out).toEqual({ type: 'primary', size: 'small', loading: true, plain: true })
  })

  it('extraOmit 额外剥离各端模板已显式绑定的键（如 table 工具栏另绑 type/size/loading）', () => {
    const out = filterBtnProps(
      { type: 'primary', size: 'small', loading: true, round: true },
      ['type', 'size', 'loading']
    )
    expect(out).toEqual({ round: true })
  })

  it('不修改原始对象', () => {
    const btn = { click: () => {}, type: 'primary' }
    const out = filterBtnProps(btn)
    expect('click' in btn).toBe(true)
    expect(out).not.toBe(btn)
  })

  it('BTN_ORCHESTRATION_KEYS 包含 click', () => {
    expect(BTN_ORCHESTRATION_KEYS).toContain('click')
  })
})
