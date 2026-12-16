/**
 * P1-3a：`handoff@1` —— 托管分区（managed / host）+ 重生成保留宿主区。
 *
 * 锁定验收：
 *   1. `generateFromConfig(config, { handoff: true })` 在页面里注入 host 区（toolbar）与 handoff 元数据
 *      （schema 模式的 schema.ts 保持原样）；不传 handoff 时逐字节与历史相同；
 *   2. 无宿主编辑重生成 → 与当前产物**逐字节相同**；
 *   3. 手改 host 区 → 重生成逐字节保留宿主区，managed 区按新配置重写；
 *   4. 手改 managed 区（页面或 schema.ts）→ 抛 `HandoffError('region-modified')`（不覆盖手改）；
 *   5. `ejectPage` → 以它为 base 重生成抛 `ejected`（冲突不覆盖）；
 *   6. `claimRegion`：host 区 = 认领（重生成保留并携带 claimed）；managed 区 = 接管 → 重生成 `region-claimed`；
 *   7. base 缺元数据 → `no-handoff-meta`；缺文件 → `invalid-base`；
 *   8. `ArtifactFile.regions` 在 artifact@3 起进入 `regionHashes` 与 fingerprint（P2-1b；无 regions 时 `{}`，文件不带该字段）。
 */
import { describe, it, expect } from 'vitest'
import { generateFromConfig } from '../src/structured-generator.js'
import type { StructuredCrudConfig } from '../src/structured-config.schema.js'
import {
  HANDOFF_CONTRACT,
  HANDOFF_HOST_TOOLBAR,
  HANDOFF_MANAGED_PAGE,
  HANDOFF_MANAGED_SCHEMA,
  HANDOFF_META_MARK,
  HandoffError,
  claimRegion,
  ejectPage,
  extractHostRegions,
  handoffHash,
  inspectHandoff,
  readHandoffMeta,
  regionFreeCode,
} from '../src/handoff.js'
import { buildArtifactEnvelope } from '../src/scene/artifact.js'

function config(extra: Partial<StructuredCrudConfig> = {}, typescript = true): StructuredCrudConfig {
  return {
    name: 'OrderManage',
    apiUrl: '/api/orders',
    typescript,
    fields: [
      { prop: 'no', label: '单号', formtype: 'Input' },
      { prop: 'status', label: '状态', formtype: 'Input' },
    ],
    actions: ['add', 'edit', 'delete'],
    dialogs: {
      add: {
        title: '新增订单',
        formItems: [
          { prop: 'no', label: '单号', formtype: 'Input' },
          { prop: 'status', label: '状态', formtype: 'Input' },
        ],
      },
      edit: {
        title: '编辑订单',
        formItems: [
          { prop: 'no', label: '单号', formtype: 'Input' },
          { prop: 'status', label: '状态', formtype: 'Input' },
        ],
      },
    },
    toolbarBtns: [{ name: '新增', key: 'add', type: 'primary', dialogKey: 'add' }],
    operationColumn: {
      label: '操作',
      btns: [
        { name: '编辑', key: 'edit', dialogKey: 'edit' },
        { name: '删除', key: 'delete', type: 'danger' },
      ],
    },
    ...extra,
  } as StructuredCrudConfig
}

/** 在 host 区正文里塞一段宿主自定义内容。 */
function editHost(code: string, id: string, body: string): string {
  const lines = code.split('\n')
  const start = lines.findIndex((l) => l.includes(`<es-plus:region id="${id}" kind="host"`))
  let end = start + 1
  while (end < lines.length && !lines[end].includes(`</es-plus:region id="${id}">`)) end++
  lines.splice(start + 1, end - start - 1, ...body.split('\n'))
  return lines.join('\n')
}

function filesOf(configInput: StructuredCrudConfig, base?: readonly { path: string; code: string }[] | string) {
  const r = generateFromConfig(configInput, {
    handoff: base === undefined ? true : { base },
  })
  return {
    result: r,
    files: r.wrapperCode
      ? [
          { path: 'schema.ts', code: r.code },
          { path: 'Page.vue', code: r.wrapperCode },
        ]
      : [{ path: 'Page.vue', code: r.code }],
  }
}

describe('P1-3a — handoff@1 注入（未传 handoff 时零变化）', () => {
  it('默认生成（不传 handoff）：无 region / 无 meta / 无 handoff 结果字段', () => {
    const r = generateFromConfig(config())
    expect(r.handoff).toBeUndefined()
    expect(r.wrapperCode).not.toContain('<es-plus:region')
    expect(r.wrapperCode).not.toContain(META_MARK_LINE())
    const sfc = generateFromConfig({ ...config(), mode: 'sfc' })
    expect(sfc.handoff).toBeUndefined()
    expect(sfc.code).not.toContain('<es-plus:region')
  })

  it('schema 模式 handoff:true：Page.vue 注入 toolbar host 区 + 元数据；schema.ts 保持原样', () => {
    const plain = generateFromConfig(config())
    const { result: r, files } = filesOf(config())
    const page = files.find((f) => f.path === 'Page.vue')!.code
    const schema = files.find((f) => f.path === 'schema.ts')!.code
    // schema.ts 没有 region / meta（只有 Page.vue 承载 handoff）
    expect(schema).toBe(plain.code)
    expect(schema).not.toContain('<es-plus:region')
    // Page.vue：toolbar host 区插在 <es-crud-page …> 开标签之后
    expect(page).toContain('<!-- <es-plus:region id="toolbar" kind="host" generator="preserve"> -->')
    expect(page).toContain('<!-- </es-plus:region id="toolbar"> -->')
    const openIdx = page.indexOf('<es-crud-page')
    const regionIdx = page.indexOf('<es-plus:region id="toolbar"')
    expect(regionIdx).toBeGreaterThan(openIdx)
    // 元数据在 <script> 内且是合法 JSON
    const meta = readHandoffMeta(page)!
    expect(meta.contract).toBe(HANDOFF_CONTRACT)
    expect(meta.generator).toBe('es-plus')
    expect(meta.claimed).toEqual([])
    expect(meta.ejected).toBe(false)
    const pageMeta = meta.files.find((f) => f.path === 'Page.vue')!
    expect(pageMeta.regions.map((x) => `${x.kind}:${x.id}`)).toEqual([
      `managed:${HANDOFF_MANAGED_PAGE}`,
      `host:${HANDOFF_HOST_TOOLBAR}`,
    ])
    const schemaMeta = meta.files.find((f) => f.path === 'schema.ts')!
    expect(schemaMeta.regions).toEqual([
      { id: HANDOFF_MANAGED_SCHEMA, kind: 'managed', contentHash: handoffHash(schema) },
    ])
    // 结果里的 handoff 与页面元数据同源
    expect(r.handoff).toEqual({
      contract: HANDOFF_CONTRACT,
      files: meta.files,
      preserved: [],
      claimed: [],
    })
    // managed 哈希 = 去掉 meta 与 region 块后的页面代码
    const insp = inspectHandoff(page)
    expect(insp.managedHash).toBe(handoffHash(regionFreeCode(page)))
    expect(insp.hostRegions).toHaveLength(1)
    expect(insp.hostRegions[0].id).toBe('toolbar')
    // host 区正文是占位提示
    expect(insp.hostRegions[0].body).toContain('host 区域')
  })

  it('SFC 模式 handoff:true：整页注入 toolbar host 区（<template> 之后）+ 元数据；单文件 regions 只有 page', () => {
    const { result: r, files } = filesOf({ ...config(), mode: 'sfc' })
    expect(files).toHaveLength(1)
    const code = files[0].code
    expect(code).toContain('<!-- <es-plus:region id="toolbar" kind="host" generator="preserve"> -->')
    expect(code.indexOf('<es-plus:region id="toolbar"')).toBeGreaterThan(code.indexOf('<template>'))
    expect(code.indexOf('<es-plus:region id="toolbar"')).toBeLessThan(code.indexOf('<es-table'))
    const meta = r.handoff!
    expect(meta.files).toHaveLength(1)
    expect(meta.files[0].path).toBe('Page.vue')
    expect(meta.files[0].regions.map((x) => `${x.kind}:${x.id}`)).toEqual([
      `managed:${HANDOFF_MANAGED_PAGE}`,
      `host:${HANDOFF_HOST_TOOLBAR}`,
    ])
    expect(readHandoffMeta(code)!.files).toEqual(meta.files)
  })
})

function META_MARK_LINE(): string {
  return `// ${HANDOFF_META_MARK}:`
}

describe('P1-3a — 重生成：无编辑逐字节相同 / host 编辑保留 / managed 编辑拒绝', () => {
  it('无宿主编辑：以当前产物为 base 重生成 → 逐字节相同（schema 与 SFC）', () => {
    const schemaBase = filesOf(config())
    const schemaNext = filesOf(config(), schemaBase.files)
    expect(schemaNext.files).toEqual(schemaBase.files)

    const sfcBase = filesOf({ ...config(), mode: 'sfc' })
    const sfcNext = filesOf({ ...config(), mode: 'sfc' }, sfcBase.files[0].code)
    expect(sfcNext.files).toEqual(sfcBase.files)
    expect(sfcNext.result.handoff!.preserved).toEqual(['toolbar'])
  })

  it('手改 host 区：重生成逐字节保留宿主内容，managed 内容按新配置重写', () => {
    const base = filesOf(config())
    const basePage = base.files.find((f) => f.path === 'Page.vue')!.code
    const hostBody = [
      '    <div class="host-toolbar">',
      '      <button data-host="export">导出全部</button>',
      '    </div>',
    ].join('\n')
    const editedPage = editHost(basePage, 'toolbar', hostBody)
    const editedFiles = base.files.map((f) => (f.path === 'Page.vue' ? { ...f, code: editedPage } : f))

    // 新配置：加字段/改标题 → managed 区必须重写
    const nextConfig = config({
      fields: [
        { prop: 'no', label: '订单号', formtype: 'Input' },
        { prop: 'status', label: '状态', formtype: 'Input' },
      ],
    })
    const next = filesOf(nextConfig, editedFiles)
    const nextPage = next.files.find((f) => f.path === 'Page.vue')!.code
    // host 区正文逐字节保留（含空行/缩进）
    expect(nextPage).toContain(hostBody)
    const hostNow = extractHostRegions(nextPage).find((h) => h.id === 'toolbar')!
    expect(hostNow.body).toBe(hostBody)
    expect(hostNow.contentHash).toBe(handoffHash(hostBody))
    // 新配置生效：字段 label 在 schema.ts（managed 区已重写）；Page.vue 的 managed 内容随 schema 哈希更新
    expect(next.files.find((f) => f.path === 'schema.ts')!.code).toContain('订单号')
    expect(nextPage).not.toBe(editedPage)
    // 旧 base 的 managed 区未改 → 校验通过；新 meta 记录新 managed 哈希
    expect(next.result.handoff!.preserved).toEqual(['toolbar'])
    const meta = readHandoffMeta(nextPage)!
    const pageMeta = meta.files.find((f) => f.path === 'Page.vue')!
    expect(pageMeta.regions.find((x) => x.kind === 'managed')!.contentHash).toBe(
      handoffHash(regionFreeCode(nextPage)),
    )
    // 再次以「带宿主内容的新产物」为 base 重生成（同配置）→ 仍逐字节相同
    const again = filesOf(nextConfig, next.files)
    expect(again.files).toEqual(next.files)
    expect(again.files.find((f) => f.path === 'Page.vue')!.code).toContain(hostBody)
  })

  it('SFC 模式：手改 host 区同样逐字节保留（base 为字符串）', () => {
    const base = filesOf({ ...config(), mode: 'sfc' })
    const page = base.files[0].code
    const body = '  <div class="sfc-host">导入/导出</div>'
    const edited = editHost(page, 'toolbar', body)
    const next = filesOf({ ...config(), mode: 'sfc' }, edited)
    expect(next.files[0].code).toContain(body)
    expect(extractHostRegions(next.files[0].code)[0].body).toBe(body)
    expect(next.result.handoff!.preserved).toEqual(['toolbar'])
  })

  it('手改 managed 区（Page.vue）→ region-modified（不覆盖手改）', () => {
    const base = filesOf(config())
    const page = base.files.find((f) => f.path === 'Page.vue')!.code
    const edited = page.replace('es-crud-page', 'es-crud-page data-host-edit="1"')
    expect(edited).not.toBe(page)
    const baseFiles = base.files.map((f) => (f.path === 'Page.vue' ? { ...f, code: edited } : f))
    let err: unknown
    try {
      generateFromConfig(config(), { handoff: { base: baseFiles } })
    } catch (e) {
      err = e
    }
    expect(err).toBeInstanceOf(HandoffError)
    expect((err as HandoffError).code).toBe('region-modified')
    expect((err as HandoffError).message).toContain('Page.vue')
    expect((err as HandoffError).message).toContain('托管区')
  })

  it('手改 managed 区（schema.ts）→ region-modified；缺 schema 文件 → invalid-base', () => {
    const base = filesOf(config())
    const schema = base.files.find((f) => f.path === 'schema.ts')!.code
    const editedSchema = schema.replace('单号', '编号')
    expect(editedSchema).not.toBe(schema)
    const editedFiles = base.files.map((f) => (f.path === 'schema.ts' ? { ...f, code: editedSchema } : f))
    expect(() => generateFromConfig(config(), { handoff: { base: editedFiles } })).toThrow(/region-modified/)
    try {
      generateFromConfig(config(), { handoff: { base: editedFiles } })
    } catch (e) {
      expect((e as HandoffError).code).toBe('region-modified')
      expect((e as HandoffError).message).toContain('schema.ts')
    }
    // 只传 Page.vue 给 schema 模式：meta 需要 schema.ts → invalid-base
    expect(() =>
      generateFromConfig(config(), {
        handoff: { base: base.files.filter((f) => f.path === 'Page.vue') },
      }),
    ).toThrow(/invalid-base|缺少文件/)
  })
})

describe('P1-3a — eject / claim / 冲突语义', () => {
  it('eject 后以它为 base 重生成 → ejected 冲突（不覆盖）', () => {
    const base = filesOf(config())
    const page = base.files.find((f) => f.path === 'Page.vue')!.code
    const ejected = ejectPage(page, ['Page.vue', 'schema.ts'])
    expect(ejected.meta.ejected).toBe(true)
    expect(ejected.meta.ejectedFiles).toEqual(['Page.vue', 'schema.ts'])
    expect(readHandoffMeta(ejected.code)!.ejected).toBe(true)
    const files = base.files.map((f) => (f.path === 'Page.vue' ? { ...f, code: ejected.code } : f))
    let err: unknown
    try {
      generateFromConfig(config(), { handoff: { base: files } })
    } catch (e) {
      err = e
    }
    expect(err).toBeInstanceOf(HandoffError)
    expect((err as HandoffError).code).toBe('ejected')
    expect((err as HandoffError).message).toContain('拒绝覆盖')
    expect((err as HandoffError).message).toContain('Page.vue')
    // SFC：字符串 base 同样生效
    const sfc = filesOf({ ...config(), mode: 'sfc' })
    const sfcEjected = ejectPage(sfc.files[0].code)
    expect(() => generateFromConfig({ ...config(), mode: 'sfc' }, { handoff: { base: sfcEjected.code } })).toThrow(
      /ejected|拒绝覆盖/,
    )
  })

  it('claim host 区（toolbar）：记录 claimed；重生成成功并保留 claimed', () => {
    const base = filesOf(config())
    const page = base.files.find((f) => f.path === 'Page.vue')!.code
    const claimed = claimRegion(page, 'toolbar')
    expect(claimed.already).toBe(false)
    expect(claimed.region).toEqual({ id: 'toolbar', kind: 'host', file: 'Page.vue' })
    expect(claimed.meta.claimed).toEqual(['toolbar'])
    const idem = claimRegion(claimed.code, 'toolbar')
    expect(idem.already).toBe(true)
    expect(idem.code).toBe(claimed.code)
    const files = base.files.map((f) => (f.path === 'Page.vue' ? { ...f, code: claimed.code } : f))
    const next = filesOf(config(), files)
    expect(next.result.handoff!.claimed).toEqual(['toolbar'])
    expect(readHandoffMeta(next.files.find((f) => f.path === 'Page.vue')!.code)!.claimed).toEqual(['toolbar'])
  })

  it('claim managed 区（page / schema）：重生成返回 region-claimed 冲突；未知区 → region-not-found', () => {
    const base = filesOf(config())
    const page = base.files.find((f) => f.path === 'Page.vue')!.code
    const claimedPage = claimRegion(page, 'page')
    expect(claimedPage.region).toEqual({ id: 'page', kind: 'managed', file: 'Page.vue' })
    const files = base.files.map((f) => (f.path === 'Page.vue' ? { ...f, code: claimedPage.code } : f))
    let err: unknown
    try {
      generateFromConfig(config(), { handoff: { base: files } })
    } catch (e) {
      err = e
    }
    expect((err as HandoffError).code).toBe('region-claimed')
    expect((err as HandoffError).message).toContain('"page"')

    const claimedSchema = claimRegion(page, 'schema')
    const files2 = base.files.map((f) => (f.path === 'Page.vue' ? { ...f, code: claimedSchema.code } : f))
    expect(() => generateFromConfig(config(), { handoff: { base: files2 } })).toThrow(/region-claimed/)

    expect(() => claimRegion(page, 'nope')).toThrow(/找不到区域/)
    try {
      claimRegion(page, 'nope')
    } catch (e) {
      expect((e as HandoffError).code).toBe('region-not-found')
      expect((e as HandoffError).message).toContain('toolbar')
    }
  })

  it('base 缺 handoff 元数据 → no-handoff-meta；claim/eject 无元数据同样报错', () => {
    const plain = generateFromConfig(config())
    expect(() => generateFromConfig(config(), { handoff: { base: plain.wrapperCode! } })).toThrow(
      /no-handoff-meta|缺少 es-plus\.handoff@1 元数据/,
    )
    try {
      generateFromConfig(config(), { handoff: { base: plain.wrapperCode! } })
    } catch (e) {
      expect((e as HandoffError).code).toBe('no-handoff-meta')
    }
    try {
      claimRegion(plain.wrapperCode!, 'toolbar')
    } catch (e) {
      expect((e as HandoffError).code).toBe('no-handoff-meta')
    }
    try {
      ejectPage(plain.wrapperCode!)
    } catch (e) {
      expect((e as HandoffError).code).toBe('no-handoff-meta')
    }
  })
})

describe('P1-3a — ArtifactFile.regions（预留字段不扰动旧指纹）', () => {
  it('P2-1b：regions 进 regionHashes + fingerprint；无 regions 时 regionHashes={} 且文件不带 regions 字段', () => {
    const base = {
      scene: 'crud' as const,
      artifact: 'crud-page' as const,
      target: 'vue3' as const,
      mode: 'schema' as const,
      config: { name: 'X' },
      warnings: [],
    }
    const plain = buildArtifactEnvelope({
      ...base,
      files: [{ path: 'Page.vue', code: 'x', language: 'vue' }],
    })
    const withRegions = buildArtifactEnvelope({
      ...base,
      files: [
        {
          path: 'Page.vue',
          code: 'x',
          language: 'vue',
          regions: [{ id: 'page', kind: 'managed', contentHash: handoffHash('x') }],
        },
      ],
    })
    expect(plain.regionHashes).toEqual({})
    expect(withRegions.regionHashes).toEqual({ page: handoffHash('x') })
    expect(withRegions.fingerprint).not.toBe(plain.fingerprint)
    expect(withRegions.files[0].regions).toHaveLength(1)
    expect('regions' in plain.files[0]).toBe(false)
  })
})
