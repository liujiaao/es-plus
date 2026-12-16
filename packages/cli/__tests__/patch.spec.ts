/**
 * P2-1 — CLI patch 入口：`es-plus patch <config> --ops <ops.json>`。
 *
 * 锁定：
 *   1. `applied` 给出新 config（`configText`）与 fieldDiff / changedRegions；`--out` 只在该状态写盘；
 *   2. 同一 replace 再打一次 → `no-change`（不产生 configText → CLI 不写盘）；
 *   3. `--base` 不匹配 → `stale-base` rejected（不产生 configText → CLI 不写盘、exit 1）；
 *   4. 带 `$id` 的字段 rename → `fieldDiff.renamed`；
 *   5. 输入非法（非 JSON / ops 非数组）→ 明确报错；
 *   6. 命令已注册为 `patch`，选项含 `--ops / --base / --out / --json`。
 */
import { describe, it, expect } from 'vitest'
import type { StructuredCrudConfig } from '@es-plus/shared'
import { patchCommand, resolvePatchFromText } from '../src/commands/patch'

const config: StructuredCrudConfig = {
  name: 'OrderManage',
  apiUrl: '/api/orders',
  fields: [
    { $id: 'f-no', prop: 'no', label: '单号', formtype: 'Input' },
    { $id: 'f-status', prop: 'status', label: '状态', formtype: 'Input' },
  ],
  actions: ['add', 'edit', 'delete'],
  dialogs: {
    add: {
      title: '新增',
      formItems: [
        { $id: 'f-no', prop: 'no', label: '单号', formtype: 'Input' },
        { $id: 'f-status', prop: 'status', label: '状态', formtype: 'Input' },
      ],
    },
  },
} as unknown as StructuredCrudConfig

describe('P2-1 — CLI patch：resolvePatchFromText', () => {
  it('applied：给出新 config（configText）+ changedRegions + fieldDiff；不改输入对象', () => {
    const input = JSON.stringify(config)
    const r = resolvePatchFromText(input, JSON.stringify([
      { op: 'replace', path: '/config/fields/0/label', value: '订单号' },
      { op: 'add', path: '/config/fields/-', value: { $id: 'f-remark', prop: 'remark', label: '备注', formtype: 'Input' } },
    ]))
    expect(r.ok).toBe(true)
    expect(r.status).toBe('applied')
    expect(r.result?.nextHash).not.toBe(r.result?.baseHash)
    expect(r.result?.changedRegions).toEqual(['fields'])
    expect(r.result?.fieldDiff).toEqual({ added: ['remark'], removed: [], changed: ['no'], renamed: [] })
    const next = JSON.parse(r.configText!)
    expect(next.fields.map((f: any) => f.prop)).toEqual(['no', 'status', 'remark'])
    expect(next.fields[0].label).toBe('订单号')
    // 输入文本不被改写（纯函数）
    expect(JSON.parse(input).fields[0].label).toBe('单号')
  })

  it('no-change：同一 replace 再打一次 → status=no-change，不产生 configText（CLI 不写盘）', () => {
    const r = resolvePatchFromText(JSON.stringify(config), JSON.stringify([
      { op: 'replace', path: '/config/fields/0/label', value: '单号' },
    ]))
    expect(r.ok).toBe(true)
    expect(r.status).toBe('no-change')
    expect(r.configText).toBeUndefined()
    expect(r.result?.nextHash).toBe(r.result?.baseHash)
  })

  it('stale-base：--base 不匹配 → rejected（不产生 configText；CLI exit 1、不写盘）', () => {
    const r = resolvePatchFromText(
      JSON.stringify(config),
      JSON.stringify([{ op: 'replace', path: '/config/fields/0/label', value: '订单号' }]),
      { baseHash: '0'.repeat(64) },
    )
    expect(r.ok).toBe(false)
    expect(r.status).toBe('rejected')
    expect(r.error).toContain('stale-base')
    expect(r.configText).toBeUndefined()
  })

  it('带 $id 的 rename：fieldDiff.renamed 报 from→to；no-id 时仍 remove+add', () => {
    const r = resolvePatchFromText(JSON.stringify(config), JSON.stringify([
      { op: 'replace', path: '/config/fields/0/prop', value: 'orderNo' },
      { op: 'replace', path: '/config/dialogs/add/formItems/0/prop', value: 'orderNo' },
    ]))
    expect(r.status).toBe('applied')
    expect(r.result?.fieldDiff?.renamed).toEqual([{ $id: 'f-no', from: 'no', to: 'orderNo' }])
    expect(r.result?.fieldDiff?.added).toEqual([])
    expect(r.result?.fieldDiff?.removed).toEqual([])

    const noIds = { ...config, fields: config.fields.map(({ $id, ...rest }: any) => rest) }
    const r2 = resolvePatchFromText(JSON.stringify(noIds), JSON.stringify([
      { op: 'replace', path: '/config/fields/0/prop', value: 'orderNo' },
    ]))
    expect(r2.result?.fieldDiff?.renamed).toEqual([])
    expect(r2.result?.fieldDiff?.added).toEqual(['orderNo'])
    expect(r2.result?.fieldDiff?.removed).toEqual(['no'])
  })

  it('输入非法：非 JSON / ops 非数组 / 非法 path → 明确报错（不抛）；test 失败 → rejected', () => {
    expect(resolvePatchFromText('not json', '[]').ok).toBe(false)
    expect(resolvePatchFromText(JSON.stringify(config), 'not json').error).toContain('--ops')
    expect(resolvePatchFromText(JSON.stringify(config), '{}').error).toContain('数组')
    const badPath = resolvePatchFromText(JSON.stringify(config), JSON.stringify([{ op: 'replace', path: '/config/__proto__/x', value: 1 }]))
    expect(badPath.status).toBe('rejected')
    expect(badPath.error).toMatch(/invalid-path|prototype|__proto__/)
    const testFail = resolvePatchFromText(JSON.stringify(config), JSON.stringify([
      { op: 'replace', path: '/config/fields/0/label', value: '订单号' },
      { op: 'test', path: '/config/apiUrl', value: '/api/other' },
    ]))
    expect(testFail.status).toBe('rejected')
    expect(testFail.error).toContain('test-failed')
    expect(testFail.configText).toBeUndefined()
  })

  it('命令已注册为 `patch`（--ops / --base / --out / --json）', () => {
    expect(patchCommand.name()).toBe('patch')
    const flags = patchCommand.options.map((o) => o.long)
    expect(flags).toEqual(expect.arrayContaining(['--ops', '--base', '--out', '--json']))
  })
})
