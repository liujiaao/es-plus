---
"@es-plus/shared": patch
---

修复：能力台账的对外口径错误（A19 / A20）。

## A19：`useDialogApi` 被记成 D 档（「非 AI 生成目标」）

它自己的 `reason` 就写着「独立弹窗场景的产物正是 useDialog 形态」—— 既然产物就是它，
那它就是可达的，与 D 档定义直接矛盾。实测：

```
generate_scene({ scene: 'dialog', intent: { fields: [...] } })
  → import { useDialog } from '@es-plus/vue3'
  → const dialog = useDialog()
```

AI 不需要自己写这个 API，声明 `fields` 就能拿到成品。改为 A 档
（`scenes: ['crud','dialog']`，`keys: ['fields']`），并把矩阵里的 `reach` 标成
`front-door:scene(dialog)`（新增 `reachOverride`）。

## A20：`columnGroups` 的「档位 vs note」看起来自相矛盾

note 写着「片段 generate_table 自 P10 起直收」，而档位是 B（= 前门不收）。
排查发现是**两条轴被混进了一句话**：

- **档位轴是 CRUD 页**：A/B 的定义本来就写着 `generate_crud` / `generate_crud_from_config`。
  crud 前门确实不收 `columns` → 保持 B 是正确的。
- **场景片段轴**：`generate_scene({scene:'table'})` 直收 `columns`（实测传
  `fields + columns[].groups` 能产出三层表头）。这条由令牌的 `scenes` 与矩阵的
  `sceneCapability` 表达。

所以修的是**表述**，不是档位：note 统一改成「CRUD 需 from_config；table 场景片段直收」，
并在 `feature-coverage.data.mjs` 与生成器里写清为何两条轴必须分开判。

### 排查中被否掉的两个诱人改法（记录以免重犯）

1. **把 columns 类令牌升为 A 档**：这样矩阵「前门可达」会从 22 涨到 24，看起来更漂亮；
   但 `check-ai-cases --strict-coverage` 立刻红 —— 覆盖门要求每个「前门可达」令牌至少被
   一个 AI 案例引用，而 `columnGroups` / `columnSortable` 没有案例。为了凑数字去造案例，
   是把分类问题变成债。
2. **让 B 档判据也算上场景意图键**：这会让 `columns` 变成「前门够得到」，于是三个 B 档
   令牌的 `via` 集体陈旧。根因是把场景片段轴混进了 CRUD 轴。

`readReachability()` 现在额外返回 `sceneKeys`（四场景意图键之并），A 档的 keys ⊆ 可达集
校验因此能承认场景面；但 **B 档判据保持只看 `crudShape` 顶层键**，两条轴互不污染。

## 测试

`packages/shared/__tests__/a19-a20-capability-ledger.spec.ts` 10 条：
A19（档位不再是 D / scenes 含 dialog / reason 不再自相矛盾）、
A20（三个 columns 令牌档位轴仍 B + via 正确 / note 不混轴 / 矩阵 reach 分别为
`config-only` 与 `front-door:scene(dialog)`）。

反向验证：把 `useDialogApi` 改回 D 档 →
`expected 'D' not to be 'D'`（用例自带「又被记回 D 档了？」的说明）。

## 连带的重生成

档位变更会传播到站点案例台账：`npm run sites:coverage:gen` 与 `npm run ai:matrix`
已重跑（映射 145 例不变，`check-ai-cases --strict-coverage` 通过）。
