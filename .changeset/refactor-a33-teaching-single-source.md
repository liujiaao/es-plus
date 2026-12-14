---
"@es-plus/shared": patch
---

A33 内容工作（Track 1）：把「列宽/布局」「表格结构」两块教学文本单源化，**输出字节不变**（零评测成本）。

## 背景

A33 剩余的是「prompt 教学散文与 schema `.describe()` 各写一份」的**内容工作**。
本轮先做了定量剖析（脚本实测）：54 条「同一事实写两遍」、prompt 侧 10,780 字符（≈15.6%）、
describe 侧 8,199 字符（≈30.4%），集中在 `children` / `tableOptions` / `reactions` / `dialogs`。

据此把工作拆成两条路线，并只执行**零风险的那条**：

- **Track 1（本轮）**：原文搬运 + 同一模块持有 + 块守卫 + 跨投影锚点。字符串值一字不改 ⟹
  `promptFingerprint` 与 `tools/list` 快照都不变 ⟹ **不需要 3.5h 评测、不需要写回基线**；
- **Track 2（未做，需评审决定）**：改文字瘦身，必须定向探针 → 全量跑批 → 写回基线。
  当前 definition95 余量只有 1 例（206/215，95% 需 ≥205），不适合批量改文案。

## 本轮落地

### B8 列宽 / formLayout（`teaching/span.ts`）
- prompt 的「列宽由字段决定、formLayout 没有 span 键」规则 + `querySpan`/`formSpan`/`formLayout`
  三条 describe → 同一模块常量；
- 跨投影锚点：`formLayout` / `span` / `12`。

### B5 表格结构（`teaching/table-structures.ts`）
- merge / tree / expand 三条 prompt 规则 + `rowsBy`/`mergeConfig`/`childrenField`/展开行 `title`
  四条 describe；
- 跨投影锚点：`rowsBy` / `childrenField` / `expandConfig` / `rowspan`。

### 守卫（`check:prompt-teaching` 扩展）
每块断言：①prompt 含教学原文；②schema 引用常量；③**schema 无原文残留**（防「改引用又贴回一份」）；
④跨投影锚点两边都在（防语义漂移）；⑤模块不依赖 zod/prompt（浏览器可打包）。
两块都做了**反向验证**：把 schema 改回内联原文 → 守卫红；还原 → 绿。

## 字节不变性证明（这是「零评测成本」的依据）

- `check:eval-freshness` ✅（crud/prd/fragments 三个 prompt 指纹均未变）
- `tools:list:check` ✅（tool schema 与快照逐字节一致）
- `check:consistency` **183/183** ✅

## 两起事故与修正（已写入方案文档，防后人重踩）

1. **锚点不唯一**：`mergeConfig: z` 之后的第一个 `.describe(` 其实是内部 `rowsBy` 的 ——
   两个锚点解析到同一字面量，按索引替换叠加把顶层 describe 劈开；
2. **拼接字面量**：describe 可能是 `"…" + "…"` 多段拼接，只搬第一段会留下 `+ "…"` 残片。

修正规则已固化：抽取时断言「锚点 start 互不相同」与「字面量后不出现 `+`」；出现即报错，
改长锚点或整条搬运。

## 方案文档

`docs/internal/A33-PROSE-SINGLE-SOURCE-PLAN.md`：剩余 8 块的清单、顺序、块级模板、
验收矩阵、Track 2 的执行协议与风险（含「单块可回滚」要求）。Track 1 全部 10 块估 1–2 个工作日。

## 追加落地（同日第 2 批：B2 / B3 / B4）

### B2 弹窗底座（`teaching/dialog.ts`）
- prompt「Dialog appearance and close behaviour」规则 + 12 个数据键 describe（showClose /
  destroyOnClose / modal / closeOnClickModal / closeOnPressEscape / hiddenFullBtn / appendTo /
  cacheKey / isDraggable / maxHeight / fullscreen / isHiddenFooter）→ 同一模块；
- 跨投影锚点：showClose / closeOnClickModal / closeOnPressEscape / appendTo / destroyOnClose / modal。

### B3 按钮面（`teaching/buttons.ts`）
- 4 条 prompt 规则（工具栏定位、两个按钮面、只列命名按钮、按语义绑定）+ tableBtns / toolbarBtns /
  operationColumn describe + position/code（两个按钮 schema 里文本相同 → 收敛成一个常量）；
- 跨投影锚点：tableBtns / toolbarBtns / position / dialogKey / actionType。

### B4 列与筛选（`teaching/columns.ts`）
- 2 条 prompt 规则（多级表头与非字段列、列筛选）+ columns / prop / type / groups 四条 describe；
- 跨投影锚点：columns / groups / type / index。

### 守卫加固（本轮发现的两处守卫缺陷）
1. **import ≠ 调用点**：`schemaSrc.includes(CONST)` 会被 import 行满足 → 反向验证假绿。
   已加通用断言：每个 teaching 常量在 schema 出现 **≥2 次**（import + 调用点），覆盖 29 个常量；
2. **源码文本级守卫要跟着搬家**：`check:button-surface` 原先直接扫 prompt/schema 源码，
   B3 搬家后变假红 → 升级为「prompt + teaching 全部渲染源」，断言数量不变。

### 验证
- 每块：`check:eval-freshness` ✅ + `tools:list:check` ✅（重建 shared 后）→ 字节不变、零评测成本；
- 每块：块守卫 + **精确原文注入**的反向验证（改回内联 → 红，还原 → 绿）；
- 全量：`check:consistency` **183/183** ✅。

## 追加落地（同日第 3 批：B9 / B6 / B1 / B10a）

| 块 | 内容 | 模块 |
| --- | --- | --- |
| **B9 权限门控** | per-field permission gate 规则 + 字段/列 permissionValue describe | `teaching/permission.ts` |
| **B6 字段联动** | 3 条 prompt 规则（选项随字段变化 / 选值必填 / 条件显隐）+ reactions、isHidden、required、disabled、value、reaction dataOptions | `teaching/reactions.ts` |
| **B1 三区归属** | 排除规则 + inQuery / inTable / inForm | `teaching/three-areas.ts` |
| **B10a 嵌套对象** | Nested-object form sections 规则 + `children` describe（最大单项） | `teaching/children.ts` |

### 验证

- 每块：重建 shared 后 `check:eval-freshness` ✅ + `tools:list:check` ✅ → **字节不变、零评测成本**；
- 每块：**精确原文注入**的反向验证（B9/B6/B1/B10a 全部「红 → 还原绿」）；
- 通用断言扩展到 **41 个** `*_DESCRIBE` 常量（import + 调用点 ≥2 次）；
- 全量：`check:consistency` **183/183**。

### 第五条教训：锚点对

B1 两侧措辞不同（prompt 用键名/中文、describe 用英文语义），改用**锚点对**断言
（`[查询条件, query/filter field]` 等），比字符串包含更准确地表达「两个投影在讲同一件事」。

### 剩余

**B10b `tableOptions`（23 个字段）**：按高度/密度、虚拟滚动与引擎、vxe 配置族拆三个子块执行，
方案已写入 `docs/internal/A33-PROSE-SINGLE-SOURCE-PLAN.md` §4.7。

## 追加落地（同日第 4 批：B10b，Track 1 收口）

B10b 只搬**剩余高置信重复**（迁移后重测的结论驱动，不做无意义搬运）：

- prompt 两条规则（行内编辑三件套、render 契约）→ `teaching/table-vxe.ts`；
- schema 三处 describe（`tableOptions.editConfig` 的 keepSource 语义、Field `render`、`editRender.props` 的 required hint / digits）。

### 迁移前后同口径测量（脚本可复算）

| 指标 | 迁移前 | 迁移后 |
| --- | --- | --- |
| 「同一事实写两遍」 | 54 | **13** |
| prompt 侧重复字符 | 10,780 | **≈3,450** |
| 包含度 ≥0.85 的高置信重复 | 有（Top 1.00） | **0** |
| 包含度 ≥0.75 的配对 | 有 | **0** |

剩余 13 条全部是 0.6–0.75 的**互补内容**（prompt 语义 vs describe API 契约），
原文搬运已无可搬之物；进一步收敛需 Track 2（改字节 → 配对全量评测）。

### 验证

- B10b：重建 shared 后 `check:eval-freshness` ✅ + `tools:list:check` ✅ → 字节不变；
- B10b 反向验证：精确原文注入 → 红、还原 → 绿；
- 块守卫：11 块全绿，通用断言覆盖 **44 个** describe 常量；
- 全量：`check:consistency` **183/183**。