# 组件 6 篇 / 高级 3 篇英文策略（2026-12-21，P1-5 收尾）

## 现状盘点

| 类别 | 页面（slug） | 数据结构 | 说明性文本规模 |
|---|---|---|---|
| 组件文档 | `es-form` / `es-table` / `es-crud-page` / `es-dialog` / `es-error-boundary` / `svg-icon`（6 篇） | `es-plus-docs/src/views/component-doc.data.ts`（882 行） | 65 处 `description`、57 个示例分组、约 30+ 条特性卡；演示与 API 表由 SFC / 源码派生 |
| 高级指南 | `use-dialog` / `linkage` / `vxe-table`（3 篇） | `es-plus-docs/src/views/advanced-doc.data.ts`（251 行） | 58 处 `description`、55 个分组、约 20+ 条特性卡 |
| 指南（已英译 21 篇） | `src/docs/*.en.md` | 手写英文正文 | 已完成（`changelog` 为摘要） |

**为什么不能直接整页机器翻译**：
1. 演示组件是**真运行代码**，示例内的中文 UI 文案/注释随 SFC 源码走（`examples/**/*.vue`），翻译页面数据不会翻译运行中的 demo；
2. API 表由 `component-doc.data.ts` / `advanced-doc.data.ts` 与源码派生，中文行文与仓库源同步；另写英文 API 表 = 第二份真源，马上漂移；
3. 说明性文本量大（~120 处 description + ~110 个分组 + 特性卡），一次全译难以核对，且中文源仍在迭代。

## 决策：分层英文 overlay（说明性段落优先）

**机制**：新增英文 overlay 数据文件（`component-doc.en.ts` / `advanced-doc.en.ts`），按 slug 覆盖页面字段；`ComponentDoc.vue` / `AdvancedDoc.vue` 在 `locale === 'en-US'` 时合并；页面顶部显示显式英文提示，说明当前译了什么、什么仍是中文。不新建 `/en/` 路由（与 `english-routing-decision` 一致；英文由 locale 切换）。

| 层级 | 内容 | 状态 | 说明 |
|---|---|---|---|
| **Tier 1** | 页面 `title` + `description`（9 页） | **本次已落地（pilot）** | 英文界面下页面标题与导语为英文；顶部提示「English overview (pilot)」；其余仍中文 |
| **Tier 2** | 特性卡（`features[].name/desc`）+ 示例分组标签（`group`） | 下一批 | 数量约 50+ 条；按页分批；与中文源同批更新 |
| **Tier 3** | 示例 `title`/`description`、API 表 | 暂不做 | 示例标题/描述随演示改版；API 表**保持中文源**（源码派生），英文页只提供说明性导语与代码；不维护第二份 API 表 |

**不计入「英文覆盖」**：`facts.articles.en` 仍指 21 篇指南；组件/高级页在 FAQ 中**不**列为「有英文版」；只有 Tier 1+2 完成并经守卫确认后才考虑在 FAQ/事实中单列 `components.en` 指标。`changelog.en` 为摘要的既有口径不变。

## 本次 pilot 验收

- `component-doc.en.ts` 覆盖 6 个 slug；`advanced-doc.en.ts` 覆盖 3 个 slug；英文 `title`/`description` 非空。
- 中文界面**完全不变**（overlay 仅在 `en-US` 生效）；英文界面显示英文标题/导语 + 顶部提示；features/examples/API 仍中文（提示中说明）。
- `check:guide-pages` 增加 overlay 覆盖守卫：两数据的 slug 集与 overlay 键一致、两个视图都 import overlay 且使用 `englishOverview`。
- e2e：英文 locale 打开 `/#/components/es-form`，断言 H1 = `EsForm — Advanced Form`、导语英文、提示可见；中文 locale 仍为原中文标题（`layout.spec.ts`）。
- 不新增 `/en/` 路径、不改 sitemap/llms 的组件/高级条目（仍中文源）；`changelog.en`/FAQ 不变。

## 下一批（Tier 2）建议

1. 先做 9 页「特性卡」：按页翻译 `features[].name/desc`，保留 `icon` 由中文源提供（overlay 只覆盖文本）。
2. 再做示例分组标签（`group`）：与 `useExampleGroups` 共用映射；英文分组名按现有 en-US 术语表统一（Basic / Linkage & data / …）。
3. 示例标题/描述（Tier 3）等演示稳定后再评估；API 表不译，提供「API reference is source-derived; see Chinese page / typed d.ts」的英文说明。
4. 维护规则：中文源改动说明性字段时，同批更新 overlay；`check:guide-pages` 守卫在 Tier 2 后扩展为字段级（非空/键对齐）。

## 关联

- 英文路由与覆盖口径：`english-routing-decision-2026-12-19.md`
- 文档平台：`docs-platform-ssg-decision-2026-12-19.md`
- 本次 pilot 文件：`es-plus-docs/src/views/component-doc.en.ts`、`advanced-doc.en.ts`、`ComponentDoc.vue`、`AdvancedDoc.vue`
- 已知遗留：演示内中文、`cli` 运行时中文、SSR 运行时消息中文；`usage`/`crud-page` 命名已在 2026-12-21 统一为侧栏名（H1/meta/FAQ 一致）。
