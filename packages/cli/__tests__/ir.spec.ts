/**
 * P1-1d-2：CLI 暴露 IR —— `es-plus ir <file>`（从生成页出处或配置 JSON 输出 CrudPageIR）。
 */
import { describe, it, expect } from 'vitest'
import { emitComposition, generateFromConfig, type CompositionPlan, type StructuredCrudConfig } from '@es-plus/shared'
import { irCommand, resolveIrFromText } from '../src/commands/ir'

const config: StructuredCrudConfig = {
  name: 'UserManage',
  apiUrl: '/api/users',
  target: 'vue3',
  mode: 'schema',
  fields: [
    { prop: 'name', label: '姓名', formtype: 'Input' },
    { prop: 'status', label: '状态', formtype: 'Select', inForm: false },
  ],
  actions: ['add', 'edit', 'delete'],
} as StructuredCrudConfig

describe('P1-1d-2 — CLI ir：resolveIrFromText', () => {
  it('配置 JSON：输出 CrudPageIR（data.list/write + fields）', () => {
    const r = resolveIrFromText(JSON.stringify(config), 'config.json')
    expect(r.ok).toBe(true)
    expect(r.source).toBe('config')
    const ir = r.ir as any
    expect(ir.contract).toBe('es-plus.crud@4')
    expect(ir.data.list).toEqual({ method: 'GET', url: '/api/users' })
    expect(ir.data.write.add).toMatchObject({ method: 'POST', url: '/api/users' })
    expect(ir.fields.map((f: any) => f.prop)).toEqual(['name', 'status'])
    expect(Array.isArray(r.losses)).toBe(true)
    expect(Array.isArray(r.warnings)).toBe(true)
  })

  it('生成页（schema.ts / sfc Page.vue）：从 __esPlusSource 读回配置再投影，与配置 JSON 同一份 IR', () => {
    const json = resolveIrFromText(JSON.stringify(config), 'config.json')
    const schema = generateFromConfig(config)
    const fromSchema = resolveIrFromText(schema.code, 'schema.ts')
    expect(fromSchema.ok).toBe(true)
    expect(fromSchema.source).toBe('page')
    expect(JSON.stringify(fromSchema.ir)).toBe(JSON.stringify(json.ir))

    const sfc = generateFromConfig({ ...config, mode: 'sfc' } as StructuredCrudConfig)
    const fromSfc = resolveIrFromText(sfc.code, 'Page.vue')
    expect(fromSfc.ok).toBe(true)
    expect(fromSfc.source).toBe('page')
    expect((fromSfc.ir as any).contract).toBe('es-plus.crud@4')
  })

  it('组合页没有单页 IR：明确报错（不猜）；非法输入也报错', () => {
    const comp = emitComposition({
      name: 'Composed',
      nodes: [
        {
          id: 'users',
          plan: { scene: 'table', intent: { fields: [{ prop: 'name', label: '姓名', formtype: 'Input' }] } },
        },
      ],
    } as CompositionPlan)
    expect(comp.isError).toBeFalsy()
    const page = comp.files!.find((f) => f.path === 'Page.vue')!.code
    const r = resolveIrFromText(page, 'Page.vue')
    expect(r.ok).toBe(false)
    expect(r.error).toContain('组合页')
    expect(r.error).toContain('CrudPageIR')

    const bad = resolveIrFromText('not json or provenance', 'x.txt')
    expect(bad.ok).toBe(false)
    expect(bad.error).toContain('无法从')
  })

  it('命令已注册为 `ir`（--out / --full 选项存在）', () => {
    expect(irCommand.name()).toBe('ir')
    const flags = irCommand.options.map((o) => o.long)
    expect(flags).toEqual(expect.arrayContaining(['--out', '--full']))
  })
})
