/**
 * P2-1（patch@1）：配置级 JSON-Patch 子集 + SHA-256 内容哈希。
 *
 * 锁定：
 *   1. `add / remove / replace / test` 原子应用；path 限 `/config/...`；原型污染段拒绝；
 *   2. `stale-base`（乐观并发）、`no-change`（幂等）、`test-failed`（不落任何修改）；
 *   3. 区域哈希按顶层键：改一列只变 `fields`、改 `apiUrl` 只变 `apiUrl`；
 *   4. `fieldDiff` 按 `prop` 报 added/removed/changed；P2-1b 带 `$id` 时区分 rename vs 增删；
 *   5. **golden 往返**：patched config 与手写期望 config 生成产物逐字节相同（schema / SFC / IR）；
 *   6. `sha256Hex` / `stableStringify` 的确定性与键序无关性（浏览器安全实现）。
 */
import { describe, it, expect } from 'vitest'
import {
  CONFIG_PATCH_CONTRACT,
  applyConfigPatch,
  configHash,
  configRegionHashes,
  sha256Hex,
  stableStringify,
  type ConfigPatchOperation,
} from '../src/index.js'
import { generateFromConfig } from '../src/structured-generator.js'
import type { StructuredCrudConfig } from '../src/structured-config.schema.js'

function baseConfig(): StructuredCrudConfig {
  return {
    name: 'OrderManage',
    apiUrl: '/api/orders',
    fields: [
      { prop: 'no', label: '单号', formtype: 'Input' },
      { prop: 'status', label: '状态', formtype: 'Input' },
    ],
    actions: ['add', 'edit', 'delete'],
    dialogs: {
      add: { title: '新增订单', formItems: [{ prop: 'no', label: '单号', formtype: 'Input' }] },
      edit: { title: '编辑订单', formItems: [{ prop: 'no', label: '单号', formtype: 'Input' }] },
    },
  } as StructuredCrudConfig
}

describe('P2-1 — sha256Hex / stableStringify（内容哈希基础）', () => {
  it('SHA-256 标准向量（字符串 / 空串 / 中文 / 长输入）', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
    expect(sha256Hex('订单管理')).toHaveLength(64)
    expect(sha256Hex('x'.repeat(1000))).toMatch(/^[0-9a-f]{64}$/)
    expect(sha256Hex('abc')).not.toBe(sha256Hex('abd'))
  })

  it('stableStringify 与键序无关；拒绝非 JSON 值', () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: [3, { z: 1, y: 2 }] } })).toBe(
      stableStringify({ a: { c: [3, { y: 2, z: 1 }], d: 2 }, b: 1 }),
    )
    expect(() => stableStringify({ a: () => 1 })).toThrow()
    expect(() => stableStringify({ a: Number.NaN })).toThrow()
  })
})

describe('P2-1 — applyConfigPatch', () => {
  it('add/replace/remove/test 原子应用；返回 config / 哈希 / 区域 / 字段差异', () => {
    const base = baseConfig()
    const ops: ConfigPatchOperation[] = [
      { op: 'test', path: '/config/apiUrl', value: '/api/orders' },
      { op: 'replace', path: '/config/fields/0/label', value: '订单号' },
      { op: 'add', path: '/config/fields/-', value: { prop: 'remark', label: '备注', formtype: 'Input' } },
      { op: 'remove', path: '/config/fields/1' },
      { op: 'add', path: '/config/toolbarBtns', value: [{ name: '导出', key: 'export', actionType: 'export' }] },
    ]
    const res = applyConfigPatch(base, ops, { baseHash: configHash(base) })
    expect(res.contract).toBe(CONFIG_PATCH_CONTRACT)
    expect(res.status).toBe('applied')
    expect(res.error).toBeUndefined()
    expect(res.config!.fields.map((f) => f.prop)).toEqual(['no', 'remark'])
    expect(res.config!.fields[0].label).toBe('订单号')
    expect((res.config as any).toolbarBtns).toEqual([{ name: '导出', key: 'export', actionType: 'export' }])
    expect(res.baseHash).toBe(configHash(base))
    expect(res.nextHash).toBe(configHash(res.config!))
    expect(res.nextHash).not.toBe(res.baseHash)
    expect(res.changedRegions).toEqual(['fields', 'toolbarBtns'])
    expect(res.fieldDiff).toEqual({ added: ['remark'], removed: ['status'], changed: ['no'], renamed: [] })
    // 原 base 不被修改
    expect(base.fields.map((f) => f.prop)).toEqual(['no', 'status'])
  })

  it('P2-1b：同 $id 的 prop 变化 → renamed（不误报 remove+add）；无 $id 仍 remove+add', () => {
    const withIds = baseConfig()
    withIds.fields[0].$id = 'f-no'
    withIds.fields[1].$id = 'f-status'
    // rename：只改 prop（+label），同 $id
    const renamed = applyConfigPatch(withIds, [
      { op: 'replace', path: '/config/fields/0/prop', value: 'orderNo' },
      { op: 'replace', path: '/config/fields/0/label', value: '订单编号' },
    ])
    expect(renamed.status).toBe('applied')
    expect(renamed.fieldDiff).toEqual({
      added: [],
      removed: [],
      changed: [],
      renamed: [{ $id: 'f-no', from: 'no', to: 'orderNo' }],
    })
    // 新增带 $id 的字段 → added；同 $id 判定仍成立
    const added = applyConfigPatch(withIds, [
      { op: 'add', path: '/config/fields/-', value: { $id: 'f-remark', prop: 'remark', label: '备注', formtype: 'Input' } },
    ])
    expect(added.fieldDiff).toEqual({ added: ['remark'], removed: [], changed: [], renamed: [] })
    // 删除带 $id 的字段 → removed（不误报为其他字段 rename）
    const removed = applyConfigPatch(withIds, [{ op: 'remove', path: '/config/fields/1' }])
    expect(removed.fieldDiff).toEqual({ added: [], removed: ['status'], changed: [], renamed: [] })
    // 没有 $id：rename 只能表现成 remove + add（不猜）
    const noIds = applyConfigPatch(baseConfig(), [
      { op: 'replace', path: '/config/fields/0/prop', value: 'orderNo' },
      { op: 'replace', path: '/config/fields/0/label', value: '订单编号' },
    ])
    expect(noIds.fieldDiff).toEqual({ added: ['orderNo'], removed: ['no'], changed: [], renamed: [] })
  })

  it('test 失败 → rejected（test-failed），不返回 config', () => {
    const res = applyConfigPatch(baseConfig(), [
      { op: 'replace', path: '/config/fields/0/label', value: 'X' },
      { op: 'test', path: '/config/apiUrl', value: '/api/other' },
    ])
    expect(res.status).toBe('rejected')
    expect(res.error?.code).toBe('test-failed')
    expect(res.config).toBeUndefined()
    expect(res.nextHash).toBeUndefined()
  })

  it('stale-base：baseHash 不匹配时拒绝；匹配时通过', () => {
    const base = baseConfig()
    const ops: ConfigPatchOperation[] = [{ op: 'replace', path: '/config/apiUrl', value: '/api/orders/v2' }]
    const stale = applyConfigPatch(base, ops, { baseHash: '0'.repeat(64) })
    expect(stale.status).toBe('rejected')
    expect(stale.error?.code).toBe('stale-base')
    expect(stale.config).toBeUndefined()
    const ok = applyConfigPatch(base, ops, { baseHash: configHash(base) })
    expect(ok.status).toBe('applied')
    expect(ok.config!.apiUrl).toBe('/api/orders/v2')
  })

  it('幂等：同一值 replace → no-change；已应用过的 patch 再来一次 → no-change（baseHash 用 nextHash）', () => {
    const base = baseConfig()
    const same = applyConfigPatch(base, [{ op: 'replace', path: '/config/fields/0/label', value: '单号' }])
    expect(same.status).toBe('no-change')
    expect(same.nextHash).toBe(same.baseHash)
    expect(same.changedRegions).toEqual([])
    expect(same.config).toEqual(base)

    const ops: ConfigPatchOperation[] = [{ op: 'replace', path: '/config/fields/0/label', value: '订单号' }]
    const first = applyConfigPatch(base, ops)
    expect(first.status).toBe('applied')
    const second = applyConfigPatch(first.config!, ops, { baseHash: first.nextHash! })
    expect(second.status).toBe('no-change')
    expect(second.nextHash).toBe(first.nextHash)
    expect(second.config).toEqual(first.config)
  })

  it('区域最小性：改一列只变 fields；改 apiUrl 只变 apiUrl；加工具栏只变 toolbarBtns', () => {
    const base = baseConfig()
    const fieldPatch = applyConfigPatch(base, [{ op: 'replace', path: '/config/fields/0/label', value: '订单号' }])
    expect(fieldPatch.changedRegions).toEqual(['fields'])
    const apiPatch = applyConfigPatch(base, [{ op: 'replace', path: '/config/apiUrl', value: '/api/v2/orders' }])
    expect(apiPatch.changedRegions).toEqual(['apiUrl'])
    const btnPatch = applyConfigPatch(base, [
      { op: 'add', path: '/config/toolbarBtns', value: [{ name: '新增', key: 'add' }] },
    ])
    expect(btnPatch.changedRegions).toEqual(['toolbarBtns'])
    // 未变区域哈希完全相同
    const a = configRegionHashes(base)
    const b = fieldPatch.regionHashes!
    expect(b.apiUrl).toBe(a.apiUrl)
    expect(b.dialogs).toBe(a.dialogs)
    expect(b.fields).not.toBe(a.fields)
  })

  it('非法路径 / 值 / 未知键 / 原型污染 / 缺目标 → rejected 且错误码明确', () => {
    const base = baseConfig()
    const rejected = (ops: unknown[]) => applyConfigPatch(base, ops as never)
    expect(rejected([{ op: 'replace', path: '/other/x', value: 1 }]).error?.code).toBe('invalid-path')
    expect(rejected([{ op: 'replace', path: '/config', value: {} }]).error?.code).toBe('invalid-path')
    expect(rejected([{ op: 'replace', path: '/config/__proto__/x', value: 1 }]).error?.code).toBe('prototype-key')
    expect(rejected([{ op: 'replace', path: '/config/constructor/x', value: 1 }]).error?.code).toBe('prototype-key')
    expect(rejected([{ op: 'move', path: '/config/apiUrl', value: 1 }]).error?.code).toBe('invalid-patch')
    expect(rejected([{ op: 'replace', path: '/config/apiUrl' }]).error?.code).toBe('invalid-patch')
    expect(rejected([{ op: 'replace', path: '/config/apiUrl', value: () => 1 }]).error?.code).toBe('invalid-value')
    expect(rejected([{ op: 'replace', path: '/config/apiUrl', value: Number.NaN }]).error?.code).toBe('invalid-value')
    expect(rejected([{ op: 'replace', path: '/config/missingKey', value: 1 }]).error?.code).toBe('missing-target')
    expect(rejected([{ op: 'remove', path: '/config/fields/9' }]).error?.code).toBe('missing-target')
    expect(rejected([{ op: 'add', path: '/config/fields/9', value: { prop: 'x', label: 'X', formtype: 'Input' } }]).error?.code).toBe('invalid-path')
    expect(rejected([{ op: 'replace', path: '/config/apiUrl', value: 1, extra: true }]).error?.code).toBe('invalid-patch')
    // 任一步失败 → 原子回滚（没有部分 config 返回）
    const atomic = rejected([
      { op: 'replace', path: '/config/apiUrl', value: '/api/changed' },
      { op: 'remove', path: '/config/nope' },
    ])
    expect(atomic.status).toBe('rejected')
    expect(atomic.config).toBeUndefined()
  })

  it('golden 往返：patched config 与手写期望 config 生成物逐字节相同（schema / wrapper / SFC / IR）', () => {
    const base = baseConfig()
    const ops: ConfigPatchOperation[] = [
      { op: 'replace', path: '/config/fields/0/label', value: '订单号' },
      { op: 'add', path: '/config/fields/-', value: { prop: 'remark', label: '备注', formtype: 'Input' } },
      { op: 'add', path: '/config/toolbarBtns', value: [{ name: '新增', type: 'primary', dialogKey: 'add' }] },
      { op: 'replace', path: '/config/apiUrl', value: '/api/v2/orders' },
    ]
    const patched = applyConfigPatch(base, ops)
    expect(patched.status).toBe('applied')

    const expected = baseConfig()
    expected.fields = [
      { prop: 'no', label: '订单号', formtype: 'Input' },
      { prop: 'status', label: '状态', formtype: 'Input' },
      { prop: 'remark', label: '备注', formtype: 'Input' },
    ]
    expected.apiUrl = '/api/v2/orders'
    ;(expected as any).toolbarBtns = [{ name: '新增', type: 'primary', dialogKey: 'add' }]
    // 键序不同不影响产物（canonical hash 相同）
    expect(configHash(patched.config!)).toBe(configHash(expected))

    for (const mode of ['schema', 'sfc'] as const) {
      const a = generateFromConfig({ ...patched.config!, mode })
      const b = generateFromConfig({ ...expected, mode })
      expect(a.isError).toBeFalsy()
      expect(b.isError).toBeFalsy()
      expect(a.code).toBe(b.code)
      expect(a.wrapperCode ?? '').toBe(b.wrapperCode ?? '')
      expect(JSON.stringify(a.schema ?? null)).toBe(JSON.stringify(b.schema ?? null))
      expect(JSON.stringify(a.ir ?? null)).toBe(JSON.stringify(b.ir ?? null))
    }
  })
})
