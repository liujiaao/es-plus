import { describe, expect, it } from 'vitest'
import {
  detectRequestShape,
  fragmentNeedsModelMessage,
  isFragmentShape,
  shapeMismatchWarning,
} from '../src/intent-shape'

describe('intent-shape > detectRequestShape', () => {
  it('“创建一个表单提交的任务…” → form（本次线上误判的原始输入）', () => {
    const v = detectRequestShape('创建一个表单提交的任务：姓名、手机号、邮箱、地址、爱好')
    expect(v.shape).toBe('form')
    expect(v.signals.join(',')).toContain('form:表单')
  })

  it('“图片上传表单” → form', () => {
    expect(detectRequestShape('做一个图片上传表单').shape).toBe('form')
  })

  it('“表格展示…”无 CRUD 动作 → table', () => {
    expect(detectRequestShape('用表格展示订单号、金额').shape).toBe('table')
  })

  it('“弹窗里编辑” → dialog', () => {
    expect(detectRequestShape('做一个编辑弹窗，字段有标题、描述').shape).toBe('dialog')
  })

  it('表格 + 新增/编辑/删除 → crud（管理页）', () => {
    expect(detectRequestShape('做一个用户管理页：表格显示姓名，支持新增、编辑、删除').shape).toBe('crud')
  })

  it('裸 CRUD 动作词、无表面词 → crud', () => {
    expect(detectRequestShape('做一个可新增和删除的页面').shape).toBe('crud')
  })

  it('“带新增按钮的表格”是片段请求，不得误判为 CRUD', () => {
    expect(detectRequestShape('做一个带新增按钮的订单表格').shape).toBe('table')
  })

  it('“查询条件 + 列表/列 + 批量”是整页 CRUD（preview-parity 的真实 fixture）', () => {
    const nl =
      '商品列表，10 万行数据，启用虚拟滚动。查询条件：商品名（模糊）、分类、价格区间。列：商品名、分类、价格、库存、上架状态。支持批量上下架。'
    expect(detectRequestShape(nl).shape).toBe('crud')
  })

  it('“只做一个筛选表单，查询条件有…” 仍是 form 片段（查询条件不单独升级为整页）', () => {
    expect(detectRequestShape('只做一个筛选表单，查询条件有姓名、状态').shape).toBe('form')
  })

  it('混合/无法判定 → unknown（保持现状，不猜）', () => {
    expect(detectRequestShape('按这个来').shape).toBe('unknown')
    expect(detectRequestShape('查询 + 表单 + 表格 + 弹窗都有关联').shape).toBe('unknown')
  })

  it('空串 → unknown', () => {
    expect(detectRequestShape('   ').shape).toBe('unknown')
  })

  it('isFragmentShape 只认 form/table/dialog', () => {
    expect(isFragmentShape('form')).toBe(true)
    expect(isFragmentShape('table')).toBe(true)
    expect(isFragmentShape('dialog')).toBe(true)
    expect(isFragmentShape('crud')).toBe(false)
    expect(isFragmentShape('unknown')).toBe(false)
  })

  it('回退文案包含形状、原因与下一步', () => {
    const msg = fragmentNeedsModelMessage('form')
    expect(msg).toContain('独立表单')
    expect(msg).toContain('规则引擎只生成整页 CRUD')
    expect(msg).toContain('/v1')
    expect(fragmentNeedsModelMessage('crud')).toBe('')
  })

  it('生成后对账文案（产物是整页但请求是片段）', () => {
    const msg = shapeMismatchWarning('table')
    expect(msg).toContain('独立表格')
    expect(msg).toContain('整页 CRUD')
    expect(shapeMismatchWarning('crud')).toBe('')
  })
})
