import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CAPABILITY_TOKENS } from '../../scripts/feature-coverage.data.mjs'

// 仓库根：测试在 packages/shared/__tests__ 下；用文件位置解析，避免依赖 cwd（CI 从 packages/shared 跑 npm test）
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

/**
 * A19 / A20 —— 能力台账的分类口径。
 *
 * 台账（`docs/ai/feature-coverage.json` + `ai-capability-matrix.json`）是对外承诺，
 * 它的错不是「代码坏了」而是「文档说谎」，且**自相矛盾**最难发现：
 *
 *   · A19：`useDialogApi` 原记 D 档（= 非 AI 生成目标），可它的 reason 自己写着
 *     「独立弹窗场景的产物正是 useDialog 形态」—— 既然产物就是它，那它就是可达的。
 *     实测 `generate_scene({scene:'dialog'})` 产出 `import { useDialog } from '@es-plus/vue3'`
 *     与 `const dialog = useDialog()`。
 *
 *   · A20：`columnGroups` 原记 B 档、note 却写「片段 generate_table 自 P10 起直收」。
 *     真相是**两条轴**被混在了一起：档位轴是「CRUD 页能否一步生成」（A/B 的定义就写着
 *     generate_crud / generate_crud_from_config），而「table 场景片段直收 columns」是
 *     场景片段轴。结论是档位保持 B，但 note 必须写清轴，不能读起来像自相矛盾。
 */

describe('A19 — useDialogApi 不是「非 AI 生成目标」', () => {
  const def = CAPABILITY_TOKENS.useDialogApi

  it('档位不再是 D（dialog 场景的产物就是它）', () => {
    expect(def.tier, 'useDialogApi 又被记回 D 档了？dialog 场景产物直接调用 useDialog').not.toBe('D')
  })

  it('声明了 scenes 且含 dialog（可达性由场景给出）', () => {
    expect(Array.isArray(def.scenes)).toBe(true)
    expect(def.scenes).toContain('dialog')
  })

  it('D 档不再持有「useDialog 形态即产物」自相矛盾的 reason', () => {
    const reason = String(def.reason ?? '')
    expect(reason).not.toContain('非 AI 生成目标')
  })
})

describe('A20 — 档位轴（CRUD 页）与场景片段轴分开表达', () => {
  for (const token of ['columnGroups', 'columnSortable', 'columnsDecl']) {
    it(`${token}：档位轴仍是 CRUD（B 档 + via 指向 columns）`, () => {
      const def = CAPABILITY_TOKENS[token]
      expect(def.tier).toBe('B')
      expect(def.via).toBe('FRONT_DOOR_UNREACHABLE:columns')
    })

    it(`${token}：note 不再把两条轴混成一句（不出现「前门不收…但…直收」式的对立表述）`, () => {
      const note = String(CAPABILITY_TOKENS[token].note ?? '')
      // 允许同时提到 CRUD 与 table，但必须点明「CRUD 需 from_config」这个限定，
      // 否则读者会以为前门直接收 columns。
      if (note.includes('直收')) {
        expect(note).toMatch(/CRUD|crud/)
      }
    })
  }

  it('矩阵的 reach 对 columns 类令牌保持 config-only（CRUD 轴）', () => {
    const matrix = JSON.parse(readFileSync(join(ROOT, 'docs', 'ai', 'ai-capability-matrix.json'), 'utf8'))
    expect(matrix.tokens.columnGroups.reach).toBe('config-only')
    expect(matrix.tokens.useDialogApi.reach).toBe('front-door:scene(dialog)')
  })
})
