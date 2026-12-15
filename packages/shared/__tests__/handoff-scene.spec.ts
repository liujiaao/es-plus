/**
 * P1-3b：`handoff@1` 进场景发射层 —— `emitSceneArtifact` 的 `handoff` 选项：
 *   - `handoff:true`：页面注入 host 区 + 元数据；信封 `files[].regions` 填充分区；
 *   - `handoff:{ base }`：重生成保留 host 区；managed 手改 → isError（region-modified）；ejected → isError（ejected）；
 *   - 不传 handoff：文本/信封与历史逐字节相同（无 regions 键、无标记）。
 */
import { describe, it, expect } from 'vitest'
import { emitScene, emitSceneArtifact } from '../src/scene/emit.js'
import type { CrudIntent } from '../src/scene/emit.js'
import {
  HANDOFF_CONTRACT,
  HANDOFF_HOST_TOOLBAR,
  HANDOFF_MANAGED_PAGE,
  HANDOFF_MANAGED_SCHEMA,
  HANDOFF_META_MARK,
  ejectPage,
  extractHostRegions,
  readHandoffMeta,
} from '../src/handoff.js'

const field = (prop: string, label: string) => ({ prop, label, formtype: 'Input' })

function intent(extra: Partial<CrudIntent> = {}): CrudIntent {
  return {
    name: 'OrderManage',
    apiUrl: '/api/orders',
    target: 'vue3',
    mode: 'schema',
    surfaces: {
      query: [field('no', '单号')],
      table: [field('no', '单号'), field('status', '状态')],
      form: [field('no', '单号'), field('status', '状态')],
      dialog: ['add', 'edit'],
    },
    ...extra,
  } as CrudIntent
}

function editHost(code: string, body: string): string {
  const lines = code.split('\n')
  const start = lines.findIndex((l) => l.includes('<es-plus:region id="toolbar" kind="host"'))
  let end = start + 1
  while (end < lines.length && !lines[end].includes('</es-plus:region id="toolbar">')) end++
  lines.splice(start + 1, end - start - 1, ...body.split('\n'))
  return lines.join('\n')
}

function fileOf(res: ReturnType<typeof emitSceneArtifact>, path: string) {
  const f = res.envelope?.files.find((x) => x.path === path)
  if (!f) throw new Error(`missing file ${path}`)
  return f
}

describe('P1-3b — emitSceneArtifact handoff@1', () => {
  it('不传 handoff：文本与信封不出现 region / 元数据 / regions 键（历史逐字节不变）', () => {
    const res = emitSceneArtifact({ scene: 'crud', intent: intent() })
    expect(res.isError).toBeFalsy()
    const page = fileOf(res, 'Page.vue')
    expect(page.code).not.toContain('<es-plus:region')
    expect(page.code).not.toContain(`// ${HANDOFF_META_MARK}:`)
    expect('regions' in page).toBe(false)
    for (const f of res.envelope!.files) expect('regions' in f).toBe(false)
    // 与 emitScene 文本逐字节相同
    expect(emitScene({ scene: 'crud', intent: intent() }).text).toBe(res.text)
  })

  it('handoff:true：文本含 host 区与元数据；信封 files[].regions 填充分区；emitScene 文本一致', async () => {
    const plan = { scene: 'crud' as const, intent: intent(), handoff: { enabled: true } }
    const res = emitSceneArtifact(plan)
    expect(res.isError).toBeFalsy()
    expect(res.envelope).toBeTruthy()
    expect(res.text).toContain('<!-- <es-plus:region id="toolbar" kind="host" generator="preserve"> -->')
    expect(res.text).toContain(`// ${HANDOFF_META_MARK}:`)
    expect(emitScene(plan).text).toBe(res.text)

    const page = fileOf(res, 'Page.vue')
    const schema = fileOf(res, 'schema.ts')
    expect(page.code).toContain('<es-plus:region id="toolbar"')
    expect(page.regions).toEqual([
      { id: HANDOFF_MANAGED_PAGE, kind: 'managed', contentHash: expect.any(String) },
      { id: HANDOFF_HOST_TOOLBAR, kind: 'host', contentHash: expect.any(String) },
    ])
    expect(schema.regions).toEqual([
      { id: HANDOFF_MANAGED_SCHEMA, kind: 'managed', contentHash: expect.any(String) },
    ])
    // 页面里的元数据与信封 regions 同源
    const meta = readHandoffMeta(page.code)!
    expect(meta.contract).toBe(HANDOFF_CONTRACT)
    expect(meta.files.find((f) => f.path === 'Page.vue')!.regions).toEqual(page.regions)
    expect(meta.files.find((f) => f.path === 'schema.ts')!.regions).toEqual(schema.regions)
  })

  it('base 重生成：手改 host 区逐字节保留；无编辑同意图 → 逐字节相同', () => {
    const first = emitSceneArtifact({ scene: 'crud', intent: intent(), handoff: { enabled: true } })
    const page0 = fileOf(first, 'Page.vue').code
    const schema0 = fileOf(first, 'schema.ts').code
    const base0 = [
      { path: 'Page.vue', code: page0 },
      { path: 'schema.ts', code: schema0 },
    ]
    // 无编辑：逐字节相同
    const same = emitSceneArtifact({ scene: 'crud', intent: intent(), handoff: { base: base0 } })
    expect(same.isError).toBeFalsy()
    expect(same.envelope!.files).toEqual(first.envelope!.files)

    // 手改 host 区
    const hostBody = '    <div class="host-actions">导出</div>'
    const edited = editHost(page0, hostBody)
    const baseEdited = [
      { path: 'Page.vue', code: edited },
      { path: 'schema.ts', code: schema0 },
    ]
    const next = emitSceneArtifact({ scene: 'crud', intent: intent(), handoff: { base: baseEdited } })
    expect(next.isError).toBeFalsy()
    const pageNext = fileOf(next, 'Page.vue')
    expect(pageNext.code).toContain(hostBody)
    expect(extractHostRegions(pageNext.code)[0].body).toBe(hostBody)
    expect(next.text).toContain(hostBody)
    expect(pageNext.regions!.find((r) => r.kind === 'host')!.contentHash).not.toBe(
      fileOf(first, 'Page.vue').regions!.find((r) => r.kind === 'host')!.contentHash,
    )
  })

  it('SFC 模式：base 为页面字符串；host 区保留、managed 重写', () => {
    const sfcIntent = intent({ mode: 'sfc' })
    const first = emitSceneArtifact({ scene: 'crud', intent: sfcIntent, handoff: { enabled: true } })
    expect(first.isError).toBeFalsy()
    expect(first.envelope!.files).toHaveLength(1)
    const page0 = first.envelope!.files[0].code
    expect(first.envelope!.files[0].regions!.map((r) => `${r.kind}:${r.id}`)).toEqual([
      `managed:${HANDOFF_MANAGED_PAGE}`,
      `host:${HANDOFF_HOST_TOOLBAR}`,
    ])
    const hostBody = '  <div class="sfc-host">自定义工具条</div>'
    const edited = editHost(page0, hostBody)
    const next = emitSceneArtifact({
      scene: 'crud',
      intent: sfcIntent,
      handoff: { base: edited },
    })
    expect(next.isError).toBeFalsy()
    const nextPage = next.envelope!.files[0].code
    expect(extractHostRegions(nextPage)[0].body).toBe(hostBody)
    // managed 区里的出处注释/模板被重新生成（仍含新生成的 __esPlusSource 注释）
    expect(nextPage).toContain('__esPlusSource')
    expect(nextPage).toContain(hostBody)
  })

  it('managed 手改 → isError + 文本含 region-modified（不产出信封）', () => {
    const first = emitSceneArtifact({ scene: 'crud', intent: intent(), handoff: { enabled: true } })
    const page = editHost(fileOf(first, 'Page.vue').code, '    <!-- host edit -->')
    const editedManaged = page.replace('es-crud-page', 'es-crud-page data-host-edit="1"')
    const base = [
      { path: 'Page.vue', code: editedManaged },
      { path: 'schema.ts', code: fileOf(first, 'schema.ts').code },
    ]
    const res = emitSceneArtifact({ scene: 'crud', intent: intent(), handoff: { base } })
    expect(res.isError).toBe(true)
    expect(res.envelope).toBeUndefined()
    expect(res.text).toContain('region-modified')
    expect(res.text).toContain('Page.vue')
    expect(res.text).toContain('生成器没有覆盖任何文件')
  })

  it('ejected base → isError + 文本含 ejected', () => {
    const first = emitSceneArtifact({ scene: 'crud', intent: intent(), handoff: { enabled: true } })
    const ejected = ejectPage(fileOf(first, 'Page.vue').code, ['Page.vue', 'schema.ts']).code
    const base = [
      { path: 'Page.vue', code: ejected },
      { path: 'schema.ts', code: fileOf(first, 'schema.ts').code },
    ]
    const res = emitSceneArtifact({ scene: 'crud', intent: intent(), handoff: { base } })
    expect(res.isError).toBe(true)
    expect(res.envelope).toBeUndefined()
    expect(res.text).toContain('ejected')
    expect(res.text).toContain('拒绝覆盖')
  })

  it('非 crud 场景传 handoff → isError（不静默忽略）', () => {
    const res = emitSceneArtifact({
      scene: 'table',
      intent: { fields: [field('name', '名称')], target: 'vue3' },
      handoff: { enabled: true },
    } as never)
    expect(res.isError).toBe(true)
    expect(res.text).toContain("仅支持 scene='crud'")
    expect(res.envelope).toBeUndefined()
  })
})
