# A33 剩余内容工作：单源化落地执行方案（含已验证的落地模板）

> 生成：2026-12-14 · 基线：一致性链 183/183、definition95 95.81%（206/215）、fragment scoped ≥0.93（地板）
> 状态：**Track 1 已落地 2 块（B8 布局、B5 表格结构）**；其余块按本文模板逐块执行。

---

## 一、现状测量（脚本实测，不是估计）

| 指标 | 数值 |
| --- | --- |
| 生产 prompt（`ai-nl-to-config-prompt.ts`） | 68,997 字节 |
| schema `.describe()` 调用 | 183 处 / 26,917 字符 |
| **「同一事实写两遍」的重复事实** | **54 条**（分段 + 包含度 ≥0.6 的保守下界） |
| 重复体量 | prompt 侧 **10,780 字符（≈15.6%）** · describe 侧 **8,199 字符（≈30.4%）** |

> 与审计原文「48% 与 describe 逐字重复」的差异说明：审计用的是它的粗略口径；本次用
> 「语义段切分 + 包含度」重新量，且 formtype 块已在上一轮单源化，故剩余重复更低。
> **54 条 = 本轮要处理的确定范围**，不是全部散文。

### 重复事实的字段分布（Top，按重复体量）

| schema 字段 | 重复事实 | prompt 字符 | describe 字符 |
| --- | --- | --- | --- |
| `children`（嵌套对象分区） | 14 | 2,801 | 2,168 |
| `tableOptions`（引擎/表格选项） | 8 | 1,374 | 1,256 |
| `reactions`（联动 DSL） | 4 | 1,196 | 770 |
| `dialogs`（弹窗底座） | 3 | 969 | 584 |
| `render`（自定义渲染） | 3 | 251 | 780 |
| `isHidden` | 2 | 400 | 568 |
| `toolbarBtns` / `tableBtns` | 5 | 616 | 585 |
| `mergeConfig` / `treeConfig` / `expandConfig` | 5 | 801 | 639 |
| `columns` / `groups` | 2 | 518 | 251 |
| `apiParams` / `dataOptions` | 2 | 582 | 152 |
| `permissionValue` | 2 | 133 | 221 |
| `querySpan`（已完成） | 1 | 404 | 51 |

---

## 二、两条路线（明确取舍）

### Track 1：结构单源，**输出字节不变 → 零评测成本**（推荐先做）

把一块的 prompt 规则与 schema describe **原文**搬进 `packages/shared/src/teaching/<block>.ts`，
prompt 与 schema 都引用同一模块常量；加「块守卫」断言。

- 因为字符串值一字不改 → `promptFingerprint`（crud/prd/fragments）与 `tools/list` 快照都不变
  → **不需要重跑 3.5h 评测、不需要写回基线**；
- 收益：同一块只有一处持有原文；schema 无法再偷偷贴回第二份（守卫断言）；
  跨投影锚点断言防止两个投影语义漂移。

**已验证**：B8（列宽/formLayout）、B5（merge/tree/expand）落地后：
`check:eval-freshness` ✅、`tools:list:check` ✅、一致性链 **183/183** ✅；
两块守卫都做了反向验证（把 schema 改回内联原文 → 红）。

### Track 2：内容瘦身（改文字），**必须一次全量评测**

把块升级为「事实模型 + 两个渲染器」（full / compact），会改动输出字节 → 触发
`check:eval-freshness` 与 `tools:list:check` → 必须：

`定向探针（--only）→ 全量跑批（约 3.5h）→ 人工写回基线（rates/byDimension/en/corpusHash/promptFingerprint）`

**当前不建议做**：门槛余量只有 **1 例**（definition95 206/215；95% 需 ≥205），且 formtype 的
短 describe 曾让片段 scoped 从 97.1% 降到 ~95.7%（已重定地板吸收）。Track 2 应当
作为**单块、可回滚、带验收**的实验，一次只做一个块。

---

## 三、剩余块清单与推荐顺序（Track 1）

| # | 块 | 迁移内容 | 难度 | 风险 | 状态 |
| --- | --- | --- | --- | --- | --- |
| 1 | **B8 布局** | querySpan/formSpan/formLayout describes + span 规则 | 低 | 已降 | ✅ 已完成 |
| 2 | **B5 表格结构** | merge/tree/expand 规则 + 4 条 describe | 中 | 已降（含 2 起事故） | ✅ 已完成 |
| 3 | B2 弹窗底座 | 12 个底座数据键 describes + dialog 规则 | 中 | 已降 | ✅ 已完成 |
| 4 | B3 按钮面 | tableBtns/toolbarBtns/operationColumn/position/code | 中 | 已降 | ✅ 已完成 |
| 5 | B4 列与筛选 | columns/prop/type/groups + 两条规则 | 中 | 已降 | ✅ 已完成 |
| 6 | B9 权限门控 | permissionValue（字段/列）+ 规则 | 低 | 已降 | ✅ 已完成 |
| 7 | B7 选项与远程 | 重复事实已由 formtype 单源覆盖；reaction 内 dataOptions 已并入 B6 | 低 | 已降 | ✅ 已覆盖 |
| 8 | B6 联动 | reactions/isHidden/required/disabled/value/dataOptions | **高** | 已降 | ✅ 已完成 |
| 9 | B1 三区归属 | inQuery/inTable/inForm + 排除规则 | 高（措辞差异大） | 已降（用锚点对） | ✅ 已完成 |
| 10a | B10a 嵌套对象 | children + 嵌套对象规则 | 高（最大单项） | 已降 | ✅ 已完成 |
| 10b | B10b vxe 行内编辑 + render 契约 | 剩余高置信重复（editConfig/render/editRender.props） | 高 | 已降 | ✅ 已完成 |

> 顺序原则：**先做「锚点唯一、describe 是单体字面量」的块**（B2/B3/B4/B9/B7），
> 再做多 describe 的 B6，最后做体量大且含拼接/递归结构的 B10。

---

## 四、块级落地模板（已验证；含两次事故的修正）

### 4.1 步骤

1. **定块**：列出该块涉及的 prompt 规则标记 + schema describe 锚点（字段名）。
2. **抽取**：把**原始字面量**（含引号/转义）搬进 `teaching/<block>.ts`；
   - 常量命名：`<BLOCK>_TEACHING`（prompt 侧）与 `<FIELD>_DESCRIBE`（schema 侧）；
   - 同时导出 `<BLOCK>_SHARED_ANCHORS`（跨投影断言用的关键词）。
3. **接线**：prompt 用常量替换规则字面量；schema 用常量替换 `.describe(<literal>)`。
4. **加块守卫**（`scripts/eval/prompt-teaching.test.mjs`）：断言
   ①prompt 含教学原文；②schema 引用常量；③**schema 无原文残留**；
   ④跨投影锚点两边都在；⑤模块不引 zod/prompt。
5. **反向验证**：把 schema 改回内联原文 → 守卫必须红；还原必须绿。
6. **字节证明**：`npm run build --workspace @es-plus/shared` →
   `check:eval-freshness` ✅ + `npm run tools:list:check` ✅ → 说明字节没变，**无需评测**。
7. **全量门禁**：`check:consistency` 必须 183/183；交付自检 `check:delivery-complete`。

### 4.2 两条**必须遵守**的教训（B5 实际踩过）

1. **锚点唯一性**：`mergeConfig: z` 之后的第一个 `.describe(` 其实是它内部 `rowsBy` 的 ——
   两个锚点解析到同一字面量，按索引替换叠加会把顶层 describe 前缀劈开（本次事故）。
   **规则**：抽取后先断言「所有锚点解析到的 `start` 互不相同」，否则报错并人工改锚点
   （用更长锚点，如 `'  mergeConfig: z\n    .object'`）。
2. **拼接字面量**：describe 可能是 `"…acros" + "s consecutive…"` 多段拼接，只搬第一段会
   留下 `+ "…"` 残片（本次第二起事故）。**规则**：抽取时从字面量起点扫到 `.describe(` 的
   配对 `)`，把**整条表达式**（含 `+` 段）作为常量；或断言「字面量后紧跟 `)` 或 `,`，
   出现 `+` 就报错」。

### 4.4 第三条教训（B3/B4 实际踩到）：守卫要区分「import」与「调用点」

B4 的反向验证一度**假绿**：把 `.describe(COLUMN_TYPE_DESCRIBE)` 改回内联原文后，
守卫仍然通过 —— 因为	extbf{「schema 引用了常量」是用 `schemaSrc.includes(CONST)` 判断的，
而 import 行就满足了这个条件}。

修正（已落地为通用断言）：每个 teaching 常量必须在 schema 里出现 **≥2 次**（import + 调用点），
并额外断言「原文不在 schema 里残留」。通用断言覆盖 29 个 `*_DESCRIBE` 常量，新增块自动受约束。

### 4.5 第四条教训（B3 实际踩到）：反向验证必须注入**精确原文**

第一次做 B3 反向验证时，我手写的注入文本被截断了（与真原文不一致），守卫当然不红 ——
这**不能证明守卫有效**。正确做法：从模块常量里读出精确原文（正则/JSON 序列化）再注入。

此外，**源码文本级守卫要跟着搬家**：`check:button-surface` 原本直接扫 prompt/schema 源码，
B3 把按钮面文本搬进 `teaching/buttons.ts` 后它变成假红（找不到短语）。已升级为
「读 prompt + teaching 全部渲染源」，断言数量不变 —— 这不是放水，而是把检查对象从
「文件位置」改成「渲染后可见文本」。

### 4.6 第五条教训（B1 实际踩到）：两侧措辞不同时用「锚点对」

B1 的 prompt 规则用键名/中文（inQuery/inTable/inForm、「查询条件」「表格展示」），
schema describe 用英文语义（query/filter field、table column、add/edit form）——
**不存在同一字面量**，硬套「两边都包含」的锚点必然假红。

修正：引入**锚点对** `[[查询条件, query/filter field], …]`：断言「每种说法各自出现在它该在的一侧」。
这比字符串包含更准确地表达了「两个投影在讲同一件事」。

### 4.7 B10b（tableOptions）拆分建议

`tableOptions` 有 23 个字段、describe 多且互相引用，一次性搬风险高。建议按语义拆三个子块，
每块独立守卫与验证（仍然零评测成本）：

1. **B10b-1 高度/密度基础键**：heightType / tabHeight / height / size / showHeader / emptyText / border / stripe / rowkey / snIndex / leftText / multiSelect / highlightCurrentRow / headerCellStyle；
2. **B10b-2 虚拟滚动与引擎**：virtual / engine / rowHeight / estimatedRowHeight / overscanCount（+ 对应 prompt 规则：三端引擎差异、vue2/antdv 无虚拟引擎）；
3. **B10b-3 vxe 配置族**：editConfig / treeConfig / expandConfig / configTableOut / exportConfig / footerData / keyboardConfig 等（注意这些键在 `tableOptions` 内与顶层同名键**不同层**，锚点必须带缩进区分）。

### 4.3 可复用的校验片段（贴进守卫）

```js
// 锚点唯一性（抽取阶段）
const starts = items.map((i) => literalStart)
if (new Set(starts).size !== starts.length) throw new Error('锚点冲突：两个条目指向同一字面量')

// 拼接检测（抽取阶段）
const tail = src.slice(lit.end).trimStart()
if (tail.startsWith('+')) throw new Error('该 describe 是多段拼接，需整条搬运')
```

---

## 五、Track 2（可选内容瘦身）的执行协议

只有当你确实要**缩短 prompt/describe 文本**（而不是只做单源）时才执行；一次一块：

1. 建事实模型：`{ facts: [{ id, full, compact }] }`，prompt/describe 各渲染；
2. **定向探针**：挑受影响的 5–10 条语料 `--only` 跑，对比 scoped/attr（不写产物）；
3. **全量跑批**（3.5h）：`node scripts/eval-llm.mjs --require-key`；
4. 验收（全绿才写回基线）：definition95 **≥95.0%**（≥205/215）、fragment scoped **≥0.93**、
   `tools/list` **≤348 KB**、`check:consistency` 183/183；
5. 写回基线（rates/byDimension/en/corpusHash/promptFingerprint/model），`source` 里记录变更；
6. 不达标 → `git checkout` 该块并保留测量记录（这是「单块可回滚」的意义）。

---

## 六、验收矩阵（每块都必须过）

| 门禁 | 命令 | 预期 |
| --- | --- | --- |
| 编译 | `npm run build --workspace @es-plus/shared` | exit 0 |
| 块守卫 | `node scripts/eval/prompt-teaching.test.mjs` | 全部 `[A33-*] ✓` |
| 反向验证 | 改回内联原文 → 同一守卫 | 红 → 还原绿 |
| prompt 字节 | `node scripts/check-eval-freshness.mjs` | ✅（证明零评测成本） |
| schema 字节 | `npm run tools:list:check --silent` | exit 0 |
| 全量门禁 | `node scripts/check-consistency.mjs` | 183/183 |
| 交付 | `node scripts/check-delivery-complete.mjs` | ✅ |

---

## 七、排期与工作量

| 阶段 | 内容 | 估时 |
| --- | --- | --- |
| 已完成 | B8 + B5（含两起事故的修复与反向验证） | 已投入 |
| 剩余 Track 1 | B2/B3/B4/B9/B7（5 块，机械迁移） | 每块 30–60 分钟 |
| 剩余 Track 1 | B6（联动，最长） | 1–1.5 小时 |
| 剩余 Track 1 | B1 + B10（措辞差异大/含递归结构，可能需要改锚点或拆块） | 2–4 小时 |
| 可选 Track 2 | 每块一次全量评测 + 写回 | 每块 4–5 小时（其中评测 3.5h） |

**结论**：Track 1 全部 10 块约 **1–2 个工作日**，且全程零评测成本、零基线风险；
Track 2 建议在 Track 1 完成后、单独按块评估（当前 95% 门槛余量仅 1 例，不建议批量改文案）。

---

## 八、收口结论（Track 1 完成，2026-12-14）

**11 块全部落地**：B8 / B5 / B2 / B3 / B4 / B9 / B6 / B1 / B10a / B10b（B7 经核实已被 formtype 单源覆盖）。

### 迁移前后同口径测量

| 指标 | 迁移前 | 迁移后 | 变化 |
| --- | --- | --- | --- |
| 「同一事实写两遍」的事实数 | 54 | **13** | −76% |
| prompt 侧重复字符 | 10,780 | **≈3,450** | −68% |
| 高置信重复（包含度 ≥0.85） | 3+ 条（Top 达 1.00） | **0 条** | 归零 |
| 包含度 ≥0.75 的配对 | 有 | **0 条** | 归零 |

剩余 13 条全部落在 **0.6–0.75** 区间，经人工核对是**互补内容**（prompt 讲语义与陷阱、describe 讲 API
契约与默认值），不是「同一句话写两遍」——原文搬运已无可搬之物，真正的进一步收敛属于 **Track 2**
（事实模型 + 双投影渲染，会改输出字节，必须配对一次全量评测）。

### 验收矩阵（每块都执行过）

| 门禁 | 结果 |
| --- | --- |
| 重建 shared 后 `check:eval-freshness` | ✅（prompt 指纹未变 → 字节不变） |
| `tools:list:check` | ✅（tool schema 与快照逐字节一致） |
| 块守卫（`check:prompt-teaching`） | 11 个块断言全绿；通用断言覆盖 **44 个** describe 常量（import+调用点 ≥2 次） |
| 反向验证（注入精确原文） | 每块「红 → 还原绿」 |
| `check:consistency` | **183/183** |

### 收益与代价

- **收益**：同一事实只有一处持有原文；schema 不可能再偷偷贴回第二份（守卫）；跨投影锚点/锚点对防止语义漂移；
  全部零评测成本、零基线变更。
- **代价**：11 个 `teaching/*.ts` 模块与「渲染源级守卫」的维护成本；已在方案 §4 记录五条事故与修正规则。

### 后续（可选）

- **Track 2**：对剩余 13 条互补内容做「事实模型 + 双渲染」，一次一块、每块配对一次全量评测（3.5h）并写回基线；
  当前 definition95 余量仅 1 例（206/215 ≥ 205），**不建议批量改文案**。