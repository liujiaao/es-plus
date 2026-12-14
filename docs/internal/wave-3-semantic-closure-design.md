# Wave 3 — 语义闭环与一致契约（Semantic Closure）

> 日期：2026-12-04 · 状态：**实施中（A1/A2/A4/B1/B2/B3 已落地）**
> 上游：[Wave 1 — 评测可信](./wave-1-eval-trust-design.md) · [Wave 2 — 生产可信](./wave-2-production-trust-design.md)
> 依据：2026-12-04 全量源码核对（逐条回读源码，结论见 §1）
> 一句话：**Wave 1 让数字可信，Wave 2 让生成可信；Wave 3 要让「校验」真正对上「需求」。**
>
> **进度速览**
>
> | 项 | 状态 | 证据 |
> |---|---|---|
> | A1 校验管线单一化（四宿主） | ✅ | `prepare-config.ts`；shared 1004 / mcp 428 / cli 103 全绿 |
> | A2 instructions 权限语义 | ✅ | fail-closed + front-door-profile 守卫 |
> | A3 prompt 未知键断言 | ✅ | 改为「前门拒绝 + did-you-mean」；随第 ④ 轮重测 |
> | A4 徽章阈值 | ✅ | 92.1% → yellow；`check:site-claims` 绿 |
> | B1 需求覆盖对账 | ✅ | `requirement-coverage.ts`；0 误报 / 1382 变异 100%；`validate_intent` + CLI + 站点 |
> | B2 欠定预算 | ✅ | `undetermined.ts`；`validate_intent` + CLI + 站点 |
> | B3 收敛来源分级 | ✅ | 30 条语料 `targets`；`check:scorers` 双断言 |
> | C1 契约生成式单源 | ✅ | `contract.generated.ts` + `contract:check`；core/vue3/antdv 全绿 |
> | C3 行为级 e2e | ✅ | 三端表单 fixture + 9/9；**抓出 antdv filterable 按 value 过滤的真差异** |
> | E1 四腿公开 / E2 en 棘轮 | ✅ | README 四腿表（不写死读数）+ `ratchet.mjs` en 不降棘轮已在位 |
> | A5 Playground 表格校验 | ✅ | `validate-table-columns.ts` + `check:playground-table`（拼错键/缺身份/合法零误报） |
> | S3 演示模型标注 | ✅ | AiCrud 常驻 `demo-model-note`：演示模型 X · 读数是夜间 eval |
> | S4 站点检查单源 | ✅ | `scripts/lib/site-checks.mjs` + `check:site` 聚合入口；`guard-groups` 同源 |
> | E3 需求覆盖观测 | ✅ | eval record 增 `coverage` 块（只观测、不门禁） |
> | D attrs 一致性 | ✅ | `filterable` 成为顶层快捷属性（与 clearable 同级）；core 555 测试 / schemas / exports 全绿 |
> | C2、inQuery 语义 | 🟡 | C2 方案已出（v2 实施）；inQuery 见 §12，语料内部不一致，暂不改 prompt |
>
> **仍红**：`check:eval-freshness`（产物 22.3 天未刷新、corpusHash 与 promptFingerprint 均漂移）
> —— A3 与 coverage 门禁化都必须等一次完整测量。

---

## 0. 本文要解决什么

前两波都成立，但留下了一个结构性缺口：

- Wave 2 把「95%」重定义为 **schema-grounded 语料上、NL 锁定维度的 zero-edit ∨ ≤K 轮收敛**。
  这个定义是诚实且可达的，但它是**与作者 gold 对齐**的度量，不是「产物符合业务需求」的度量。
- 生产链路里，宿主拿到的只是一个 `isError: true/false` 和若干 warnings。
  **「哪些部分是模型替你猜的」是隐形的**，宿主无法转述给用户。
- 同一份配置在三个入口得到**不同强度的校验**（MCP 严格 / 站点与 eval 宽松）。
- `instructions` 与 prompt 里各有一句**与实现相反**的描述（权限 fail-open、未知键静默 strip）。

Wave 3 的目标不是再调一次指标，而是做三件事：

1. **一致性**：同一份配置，在任何入口得到同一份判定（A 批）。
2. **语义闭环**：把「需求说了什么」变成机器可判定的覆盖对账，并把「模型替你决定了什么」显性化（B 批）。
3. **契约与呈现**：组件契约单源化、行为级守卫、指标四腿公开（C/E 批）。

**先做 A 批（零模型成本、纯正确性修复），再做 B 批（承重）。**

---

## 1. 逐项核对结果（2026-12-04）

判定图例：`✗ 真缺陷` · `△ 设计边界/表述过度` · `✓ 已修（旧审计过时）`

| # | 断言 | 源码核实 | 判定 |
|---|---|---|---|
| 1 | 三端 `validateField` 不同构（vue2 返回 void） | `packages/vue2/.../es-form.vue:968-994` 已把 callback 包成 `Promise<boolean>` | ✓ 已修 |
| 2 | antdv `sortable` 语义被改成本地排序 | `column-adapter.ts:65-69` `sorter:true`；`component.vue:869-870` 注释明确 a-table 不本地排序 | ✓ 已修 |
| 3 | 请求 Promise 永不 settle | `core/request.ts:214-216` 已把非对象响应归一化为 `{}` 再调 success | ✓ 已修 |
| 4 | 契约双源（core/constants.ts ↔ shared/contract.ts） | `core/constants.ts:1-23` 头注承认双份；`check-schema-contract.mjs` 做全量深比较（非名字比对） | △ 有意保留（D1），但仍是结构债 |
| 5 | 三端一致性门禁只比名字 | `check-renderer-parity.mjs` 已升级为 `FORM_RENDER_CONTRACT` / `FORM_BEHAVIOR_CONTRACT` / `COLUMN_CONTRACT` / `EMIT_CONTRACT` + deviation 登记 | △ 已强化；仍验不了运行时属性转发 |
| 6 | 公开类型带 `[key:string]:unknown` | `config.ts:66-67`、`types.ts:1320-1329` 均有注释「允许任意扩展键」 | △ 设计选择；建议 v2 收窄为 `x-*` |
| 7 | 三端能力降级（ColorPicker / 虚拟滚动） | `renderer-contract.mjs:35-42` deviation 登记；`vue2/.../component.vue:434-437` 降级告警 | △ 已登记，对外表述需补限定词 |
| 8 | `generate_scene` 的 intent 是自由 record | `generate-scene.ts:45-49` `z.record(z.string(), z.any())` | △ 设计边界（结构化靠下游 Zod） |
| 9 | `validate_intent` 的需求锚点只有 label 逐字匹配 | `scene/intent-validation.ts:180-185` `spec.includes(label)` | ✗ 弱检查（真改写会被误罚，错 label 抄对反而通过） |
| 10 | 站点 AI 校验弱于 MCP | `es-plus-docs/src/utils/mcp-flow.ts:314-315` 只 `safeParse`；而 `shared/validate-and-repair.ts:151-167` **已含** unknown-keys + did-you-mean | ✗ 真缺口（站点绕过了已存在的严格校验器） |
| 11 | eval 校验弱于 MCP | `shared/repair-config.ts:291-311` 只 `safeParse`；`scripts/eval-llm.mjs` 全仓无 `collectUnknownKeys` | ✗ 真缺口（门禁测的是更弱的校验器） |
| 12 | prompt 说「未知键被静默 strip」 | `ai-nl-to-config-prompt.ts:1022`；与 `validate-and-repair.ts:151` 行为相反 | ✗ prompt 漂移 |
| 13 | instructions 说「缺 permission 会 fail OPEN」 | `mcp-server/src/instructions.ts:183`；`core/field-resolver.ts:300-324` 是 **fail-closed**（拒绝/隐藏） | ✗ 安全语义描述相反（真缺陷） |
| 14 | 徽章 92.1% 显示为绿色 | `scripts/eval-llm.mjs:2188` `>=90 → green` | ✗ 呈现缺陷（未达标却是绿色） |
| 15 | MCP 无澄清机制（elicitation） | `grep -r elicit packages/mcp-server` = 0 | ✗ 真缺口 |
| 16 | `validate_intent` / `coverage_report` 未接入主流程 | `instructions.ts:170-176` 第 4 步已要求先调 `validate_intent`；多页规格用 `coverage_report` | ✓ 已接入（此前表述过强，更正） |
| 17 | 度量口径现状 | `last-accuracy.json`：definition95 **92.12%**（187/203，`passed:false`）；zero-edit 86.7%；core zh **51.2%** / en **23.0%**；gate 分维度 formtype **73.68%**、vxeConfig **33.3%**、columns 85.3%；`givenInputs:[target,mode]`；`fixedFieldsUsed:false` | 事实（承重前提） |
| 18 | 收敛腿靠语料作者写的纠正话术 | `__tests__/golden/cases/27-*.json`：`refinements[0].correction` 是对缺失需求的**完整规格**，`convergesBy:1` | △ 度量语义需在口径中明示 |

**核对结论：**

- 9 月那份审计的组件层问题（#1/#2/#3）**已修**，不再构成缺陷；旧报告只能当历史读。
- 真正残留的组件层问题是 **#4 契约双源**与 **#6 索引签名**——都是「有意保留的设计选择」，应写入版本路线（C 批），而不是当 bug 修。
- AI 原生层的**真缺陷集中在「校验口径不一致」**（#10/#11/#12/#13），全部是「已经有好东西，但另一个入口没用它」——修复成本极低、收益直接。
- 语义层的根本缺口仍是 **#9**：需求锚点只有一个逐字匹配。B 批围绕它展开。

---

## 2. 批次划分与依赖

```
A 批（一致性，0 模型成本）
  A1 校验管线单一化 ──┬──▶ S1 站点接入
  A2 instructions 更正 ─┤
  A3 prompt 更正 ──────┘（会改 prompt fingerprint → 与下一次计划内 eval 合并）
  A4 徽章阈值
  A5 Playground 表格路径

B 批（语义闭环，承重）
  B1 nl-evidence 下沉 + spec 覆盖对账 ──▶ B2 欠定预算（assumptions）──▶ S2 站点展示
  B3 收敛来源分级（独立，可并行）

C 批（组件契约，结构性）
  C1 契约生成式单源
  C3 行为级 e2e
  C2 索引签名收窄（v2 路线，仅出方案不实施）

E 批（度量治理）—— 可与任意批次并行
```

顺序理由：**A 批必须先于 B 批**——B 批的对账结果会被站点与 eval 使用，若校验口径仍三态不一，
「覆盖对账通过」在别的入口可能被拒，结论不可信。

---

## 3. A 批 · 一致性与表述（估计 2–3 天）

### A1 · 校验管线单一化（P0，最便宜的高杠杆）

**问题**
`normalize → repair → strict validate` 这条管线在四个宿主各写了一遍，强度不同：

| 宿主 | 现状 |
|---|---|
| MCP `generate_scene` / `generate_crud_from_config` | `validateAndRepair`（含 unknown-keys）✓ |
| MCP `validate_config` | 同上 ✓ |
| CLI `--from-config` | `repairConfig` + `validateAndRepair` ✓ |
| 站点 `mcpFlow` | 只 `StructuredCrudConfigSchema.safeParse`，无 unknown-keys、无 normalize ✗ |
| eval | `normalizeConfig` + `repairConfig`，无 unknown-keys ✗ |

**方案**
在 `packages/shared/src/prepare-config.ts` 新增唯一入口：

```ts
export interface PrepareResult {
  config: StructuredCrudConfig          // 归一 + 有界修复后的配置
  repairs: string[]                     // 每次修复的来源（供宿主回显）
  validation: ValidationResult          // 权威严格判定（含 unknown-keys）
}
export function prepareConfig(raw: unknown): PrepareResult
```

内部顺序固定：

1. `normalizeConfig(raw)`（别名 / 搬迁 / 弹窗简写 / 字符串布尔）；
2. `repairConfig(normalized)`（只接受 `issueCount` 严格下降的候选，沿用现状）；
3. `validateAndRepair(repaired)`（权威判定，含 `collectUnknownKeys`）；
4. 返回三步的产物，**不做任何静默归一**——`repairs` 必须逐条可回显。

**文件级改动**

- 新增 `packages/shared/src/prepare-config.ts` + `__tests__/prepare-config.spec.ts`（10+ 例：
  别名字段、未知键、越修复越差被拒绝、已合法配置零 repair）。
- `packages/shared/src/index.ts` barrel 导出。
- 改 `packages/mcp-server/src/tools/generate-scene.ts`：`emitSceneArtifact` 之前统一走 `prepareConfig`
  （当前 `generate_crud` 内部已有等价逻辑，改为委托，确保场景四分支同源）。
- 改 `es-plus-docs/src/utils/mcp-flow.ts:314`：`validateConfig()` 内部改调 `prepareConfig`，
  把 `unknownKeys` 与 `repairs` 写进 `TraceEntry.output`（Trace 面板可看到「未知键被拒绝」）。
- 改 `scripts/eval-llm.mjs`：生成后先跑 `prepareConfig`；**本批只观测**——record 增
  `unknownKeyRows: number` 与 `unknownKeySamples: string[]`，不改门禁、不改 miss 判定。
  下一轮（观测满两周且 >0 时）再决定是否升级为 `errorKind:'unknown-key'`。
- 改 `packages/cli/src/commands/create.ts`：`--from-config` 改调 `prepareConfig`（行为不变，少一份实现）。

**验收**

- 新增 fixture `unknown-key.config.json`（含 `rowKey` / `surfaces.formFeilds` 两处拼写错误）：
  MCP `validate_config`、站点 `mcpFlow`、eval `prepareConfig` 三处返回**同一组** `/path: unknown key`
  错误串（逐字节比较）。
- `check:consistency` 全绿；shared / mcp / cli / site 单测通过。

**风险**：eval 侧若某行因未知键被判「未测到」，会改变分母 → 因此本批**只观测不判定**。

**落地记录（2026-12-04，站点 + MCP + CLI 已合入）**
新增 [prepare-config.ts](../../packages/shared/src/prepare-config.ts)（唯一管线，返回
`{config, changes, renames, repairs, validation}`）+
[prepare-config.spec.ts](../../packages/shared/__tests__/prepare-config.spec.ts)（5 例）；
浏览器 facade 增出 `prepareConfig`，站点 `mcp-flow` 改走它；`scene/emit.ts`（generate_scene 的
table 分支）、`generate-from-config.ts`、CLI `--from-config` 三处也已统一（保留原有
「自动归一 / 自动修复」文案，不改变宿主可见行为）。
回归：shared **977** / mcp-server **425** / cli **99** 测试全绿；三包 typecheck 0。
浏览器验证 18/18 通过、0 console error；用本地 mock 模型跑通「首轮未知键被拒 → 回灌 → 次轮收敛」。
详见 [wave-3-runtime-verification-2026-12-04.md](./wave-3-runtime-verification-2026-12-04.md)。

---

### A2 · instructions 的权限语义更正（P0，安全相关）

**问题**
`instructions.ts:183` 写「a missing `permission` fails OPEN」；实际 `core/field-resolver.ts:300-324`
是 **fail-closed**：声明了 `permissionValue` 的元素在未配置全局 `permission` 时被**拒绝**（按钮隐藏 / 字段不渲染）。
这句话会让宿主以为「不配也安全」，实际后果是内容整块消失——两者都必须让宿主预先知道。

> 注：仓库里其余的 `fail-open` 是 `isHidden` 表达式在**未知算子/非法 field** 时的语义
> （`field-resolver.ts:53`：返回 false = 不隐藏），与权限门是两个轴。instructions 那句是串轴。

**方案**

- 改 `instructions.ts:183` 为：
  > 「a missing `permission` **fails CLOSED** — every element carrying `permissionValue` is denied
  > (buttons disappear, fields/columns are not rendered). Configure `permission` before shipping.」
- 同批检查 `docs/ai/ai-tools.md` 与三个站点的 `docs/*.md` 是否有同一句错误（grep `fails OPEN` / `fail-open`）。
- 新增守卫 `scripts/check-instructions-truth.mjs`（或并入 `check:teaching-keys`）：
  断言 instructions 文本**不含** `fails OPEN`，且同时出现 `fail-closed` 与 `permissionValue`。

**验收**：`node scripts/check-instructions-truth.mjs` 绿；故意把 `CLOSED` 改回 `OPEN` → 红。

**落地记录（2026-12-04）**
`instructions.ts` 已改为「fails CLOSED + permissionValue 的后果」；守卫**没有**新建独立脚本，
而是并入既有 `front-door-profile.spec.ts` 的 `server instructions` 块（两档都断言：不含 `fails OPEN`、
含 `fails CLOSED`、点名 `permissionValue`）。理由：仓库已有该 spec 覆盖 instructions 的正文档位说明，
再开一个 `check:*` 脚本只会增加一条需要接线/维护的重复门禁。

---

### A3 · prompt 的未知键断言更正（P1）

**问题**
`ai-nl-to-config-prompt.ts:1022` 告诉模型「an unknown key is stripped with NO error and NO warning」。
自 AN-08 起，`validateAndRepair` 已对未知键报错 + did-you-mean（`validate-and-repair.ts:151-167`），
前门 `generate_scene` 也会在 zod strip 之前点名（`generate-scene.ts:101-107`）。
这句话现在会**误导模型**去规避本来会被明确拒绝的键，也让「为什么不能写 on」的理由失真。

**方案**

- 改写为准确表述：
  > 「Unknown keys are **rejected** at the front door with a `did-you-mean` (unknown-keys gate);
  > keys under passthrough regions such as `attrs` are forwarded as-is. Do not emit runtime-only
  > keys (`on` / `httpRequest` / `listenToCallBack` / `isInitRun` / `entryQuery`) — they are not part
  > of the schema and will be reported as unknown, not silently applied.」
- 保留原句的**意图**（不要发明 schema 外的键），只修正事实错误。

**注意（代价）**：改 prompt 会改变 `promptFingerprint`，`check:eval-freshness` 会让旧 accuracy
记录失效。因此本项**必须与下一次计划内付费 eval 同一 PR 合入**，不允许单独合入制造「记录过期」。

**验收**：`check:eval-prompt`（措辞锁）更新并通过；新 fingerprint 在 eval 记录里出现。

---

### A4 · 徽章阈值与目标语义（P1，呈现）

**问题**
`eval-llm.mjs:2188`：`pct >= 95 ? brightgreen : pct >= 90 ? green : ...`。92.1% 显示**绿色**，
而门禁目标是 95%，`passed:false`。对外读起来就是「绿 = 达标」。

**方案**

- 阈值改为：`>=95 brightgreen` / `>=90 **yellow**` / `>=80 orange` / else `red`。
- label 增加目标后缀：`heldout 95%-definition (target 95%)`。
- 徽章写盘逻辑不变（仍 nightly commit-back）。

**验收**：把颜色映射抽成 `badgeColor(pct)` 纯函数，在 `run-metrics.test.mjs` 断言
`92.12 → yellow`、`95 → brightgreen`、`85 → orange`；用当前记录重算徽章 JSON 校验 `color === 'yellow'`；
`check:site-claims` / `check:readme` 绿。

**落地记录（2026-12-04）**
阈值与 label 已改（`>=90` 由 green 降为 yellow，label 加 `(target 95%)`）；当前
`last-accuracy-badge.json` 已同步为 `92.1% / yellow`（此前是 green）。
**偏离**：颜色映射仍内联在 `eval-llm.mjs`（该文件是脚本入口，抽纯函数需改模块结构），
验收改为「产物 JSON 与 `check:site-claims` 的读法一致」；纯函数化留到下一次动 eval 时一并做。

---

### A5 · Playground 表格路径补校验（P2）

**问题**
`Playground.vue` 的表单配置已有 `validateFormItems` + monaco markers（`Playground.vue:242-313`），
但表格列/数据仍是 `JSON.parse` 直用（`Playground.vue:353-354`）——「语法合法但 schema 非法」的列
会静默渲染异常。

**方案**：`applyTableConfig` 复用同一模式——从已加载的 `es-table.schema.json` 取
`columns.items.properties` 做同步检查（至少 `prop` 必填、未知键提示），再叠加 monaco markers。

**验收**：给列塞一个拼错键 → 红字提示且不应用；合法配置零变化。

---

## 4. B 批 · 语义闭环（承重，估计 8–10 天）

> 这一批回答的是本轮审计的核心问题：**「产物是否符合业务需求」能不能被判定？**
> 答案：在「需求被显式说出」的范围内**能**，而且需要的机器已经在仓库里了。

### B1 · 把 `nl-evidence` 下沉为运行时需求对账（P0，承重）

**关键发现**
`scripts/lib/nl-evidence.mjs` 已经有一张**逐维度的 NL 措辞证据表**：

- `CONTAINER_EVIDENCE`：actions / tableBtns / dialogs / treeConfig / editConfig / permissions / i18n /
  formLayout / columns / configTableOut… 每个维度一条正则；
- `FORM_TYPE_CUES`：控件名词 → formtype（「下拉 → Select」「数字输入 → InputNumber」）；
- `membership-trap.mjs` 的 `extractSurfaceList(nl, surface)`：抽取「查询条件有 A、B、C」这类**穷举列举**。

但这张表**只活在 scripts 里**，用途仅限「守卫语料自报的 `nlStatedDims` 是否诚实」。
也就是说：**仓库已经知道怎么从自然语言里确定性地读出「需求说了什么」，却只拿它检查自己的语料，没拿它检查产物。**

**方案：把同一张表移到 shared，一次实现、三处使用。**

1. **下沉**：`scripts/lib/nl-evidence.mjs` + `membership-trap.mjs` 的纯函数部分
   → `packages/shared/src/nl-evidence.ts`（无依赖、确定性、可单测）。
   scripts 侧改为 re-export（保持 `check:membership-trap` / `crud-fairness` 零改动）。
2. **新增 `packages/shared/src/requirement-coverage.ts`**：

```ts
export type RequirementKind = 'verb' | 'field' | 'surface' | 'control' | 'constraint'

export interface RequirementItem {
  kind: RequirementKind
  token: string          // 'export' | 'phone' | 'inQuery:amount' | 'formtype:status' | 'range:amount'
  evidence: string       // 命中的原文片段（给宿主解释用）
}

export interface CoverageResult {
  detected: RequirementItem[]   // spec 里**明确说出**的需求
  covered: RequirementItem[]    // intent/config 已覆盖
  missing: RequirementItem[]    // 说了但没做 → error
  unsupported: RequirementItem[] // 说了但声明式做不了 → warning + 建议 extension point
}

export function extractRequirements(spec: string): { items: RequirementItem[]; undetectable: string[] }
export function checkRequirementCoverage(items, config): CoverageResult
```

3. **判定规则（确定性，绝不调模型）**：
   - **verb**：`CONTAINER_EVIDENCE.actions` 命中 → 映射到 `add/edit/view/delete/export/import`；
     config 的 `actions` 与派生按钮（`effectiveRowBtns` / `normalizedToolbarBtns`）必须包含它，
     否则 `missing`。
   - **field**：`extractSurfaceList(spec, 'inQuery'|'inTable'|'inForm')` 的列举项，用
     `listMentionsStrict` 对 `fields[].label` 匹配；列举了却没进该面 → `missing`。
   - **control**：`FORM_TYPE_CUES` 命中某控件名词，且该名词与某字段 label 在**同一句、相距 ≤12 字**
     共现 → 该字段的 `formtype` 必须等于推断值；否则 `missing`（这是 formtype 维度 73.68% 的直接抓手）。
     共现窗口刻意取小：宁可漏判，也不把「表格展示状态」误当成「状态用下拉」。
   - **constraint**：`/区间|范围/` 但 schema 无字段级 range → `unsupported`（不误报为 missing）。
   - **误报控制**：抽取器刻意保守（认不出 = 不判定），并在输出里明示
     `undetectable: ['自由散文里的业务规则不在此清单内']`。

4. **接入**：
   - `validate_intent` 的 `spec` 模式已经在收 `spec`（`validate-intent.ts:117-122`），
     把 `coverage` 加进 `structuredContent` 与渲染文本：
     ```
     Coverage (spec-grounded):
       ✓ verbs 3/3 · fields 4/4 · controls 2/2
       ✗ missing: verb export — spec says 「支持导出」 but actions/tableBtns do not export
       ⚠ unsupported: constraint range:amount — declarative schema has no field-level range
     ```
   - `coverage_report` 复用同一实现（它已按页做 L1/L2/L3，补一列 `requirements` 即可）。
   - CLI：`es-plus validate --spec <file>` 透出同一份报告。

**为什么这是正确的解法（而不是继续调 gold）**

- 它把「真值」从**作者的一份 gold 配置**换成**需求原文里被明确说出的部分**——这与 Wave 2
  的 scoped 口径同源（只对说出口的记分），但方向相反：scoped 是「评分器少扣分」，
  coverage 是「主动找漏项」。两者共用同一张证据表，口径不可能漂。
- 它可被宿主在**生成前**调用，因此能在写盘之前拦住「需求漏了」——这是 gold 对齐永远做不到的。
- 它完全确定性，可单测、可回归、零模型成本。

**风险与边界（必须写进文档）**

- 只覆盖**可判定措辞**（列举式、动词式、控件名词式）。散文式需求（「体验要流畅」）不可判定，
  必须显式声明不在范围内——不能让宿主误以为「coverage ✓ = 需求全对」。
- 措辞表是按 CRUD 中文语料调的；英文 spec 的召回率会低。**首版只对 `zh` 报 `missing`，
  `en` 只报 `detected`**（与现有 zh 门禁 / en 观测的分轨一致）。

**验收**

- 单测 20+：verb 漏 `export` → missing；列举字段未进面 → missing；「区间」→ unsupported；
  无 spec → `coverage: null`（不误报）；错误 label 被逐字抄进 spec 也不误判为 covered。
- meta-eval（**预期不是 0**）：把现有 203 个 heldout 的 `nl` 当 spec、gold 当 config 跑一遍。
  它一定会把**语料自身的矛盾**翻出来——例如 NL 穷举了某字段却把 gold 标成 `inQuery:false`
  （`ai-95-gap-review-2026-10-27.md` §D11 已点名 6 例）。验收口径是：
  **每条 `missing` 被逐条归类**（语料修正 / 教学缺口 / 真漏项），归类写进
  `check:requirement-coverage` 的 allowlist（每条带原因），allowlist 不许无原因增长。
  这才是 B1 的第一份真实产出：它同时是「需求对账器」和「语料矛盾探测器」。
- 反向：故意从 gold 删掉 `export` → 红。

**落地记录（2026-12-04）**

已落地：
- `packages/shared/src/nl-evidence.ts`（列举抽取 + 动词 + 控件 + 约束，单一实现）；
- `packages/shared/src/requirement-coverage.ts`（`extractRequirements` / `checkRequirementCoverage`
  / `summarizeCoverage` / `coverageTargetOfConfig`）；
- `validate_intent` 在传 `spec` 时返回 `coverage`（text + structuredContent）；
- 守卫 `check:requirement-coverage`（`scripts/check-requirement-coverage.mjs`）：
  **296 例语料 0 误报** + **1382 个变异 100% 捕获**——两条一起证明它既不误报也不恒真；
- 单测 17 例（动词否定/括号枚举/增删改查/控件串味/区间/片段场景）。

**追加落地（同日）：CLI `es-plus validate --spec`**
[validate.ts](../../packages/cli/src/commands/validate.ts) 新增 `--spec <file>` + 纯函数
`coverageReportLines(config, spec)`（CLI 打印与单测共用同一份措辞）。实测：

```
✔ 校验通过 (schema: structured-crud-config)
需求覆盖: coverage: 3/4 covered · 1 missing
  - 缺: verb:export 「支持新增、导出」
欠定决策: 2 处（模型按 schema 默认填，需用户确认）
  - /fields/0/inForm: 需求没有提到「订单号」在新增/编辑表单里——…对吗？
  - /fields/0/formtype: 「订单号」用 Input（按语义推断，需求没指定控件），对吗？
（advisory：覆盖 / 欠定只报告，不影响校验结果）
```

CLI 测试 103 条全绿（+4 覆盖报告用例）。**这是 B1/B2 第一次出现在真实工具面**——
宿主/用户在写盘前就能看到「需求漏了什么、模型替你决定了什么」。

**与设计的两处偏离（据实记录）**：
1. **advisory 而非 error**：`missing` 只报告，不改 `ok` / `isError`。理由是覆盖抽取的召回边界
   要先在真实语料上观测（与 scoped 口径「先观测后门禁」同纪律）。升级为 error 需另立 PR。
2. **脚本侧暂未 re-export**：`scripts/lib/{membership-trap,nl-evidence}.mjs` 仍是独立副本。
   原因：两者用途不同——运行时对账要「动词/列举/控件」，语料守卫要「pin 的措辞证据」
   （`fieldEvidence`/`tokenEvidence`），对噪声的容忍方向相反；强行合并会让任一侧变松或变紧。
   下一 PR 把两者收敛为一张带「严格/宽松」参数的表，在此之前以 `check:membership-trap`
   与 `check:requirement-coverage` 双守卫兜底。

**实现中发现并修掉的误报（语料体检 106 → 48 → 11 → 0/296）**：括号里的枚举值被当动作、
`日期范围/权限范围/适用范围` 被当字段级区间、控件名词跨列举项串味、`表格列序为：` 的叙述被当字段、
`筛选` 句被当控件要求、片段场景把「用户编辑弹窗」的「编辑」当缺失动作。

---

### B2 · 欠定预算：把「模型替你决定的」显性化（P0，承重）

**问题**
Wave 2 的 scoped 口径说明了一个事实：**大量决策 NL 不会说，由模型按 schema 默认值填**。
但这些决策在生产链路里是隐形的——用户看到的是一份「校验通过」的配置，不知道哪些地方是猜的。

**方案**
新增 `packages/shared/src/undetermined.ts`：

```ts
export interface Assumption {
  path: string            // '/fields/2/inQuery'
  value: unknown          // true（schema 默认）
  reason: 'nl-silent' | 'schema-default' | 'derived'
  question: string        // 可直接展示给用户的一句话
}
export function assessUndetermined(config, spec?): Assumption[]
```

判定（全部确定性）：

- 对每个字段 × `inQuery/inTable/inForm`：若 spec 没有 `extractSurfaceList` 命中该面、
  也没有显式 `false` 表述 → 记一条 `nl-silent`；`question` 形如
  「`状态` 会出现在**查询条件**里（你未提及，默认包含），对吗？」
- `formtype`：若 `FORM_TYPE_CUES` 没命中该字段 → 记 `schema-default`
  「`金额` 用 `InputNumber`（按语义推断）」。
- 数量有上限（默认 20 条），超出只报总数，避免噪音。

**接入**

- `validate_intent` / `generate_scene` 的 `structuredContent` 增 `assumptions`（`generate_scene`
  需要新增可选 `spec` 入参——**只加一个字符串参数**，不扩场景形状）。
- CLI `create` 输出到 stderr（stdout 保持产物纯净）。
- 站点：`mcpFlow` 已把 `structuredContent` 喂给 TraceTab；在 Preview 上方加一行
  「AI 替你做了 N 个决定 · 查看」（复用 `DiffBadge` 的交互）。

**验收**：同一 spec/config 多次运行输出稳定；spec 显式覆盖所有面时 `assumptions` 为空；
单测覆盖「显式 false 不产生 assumption」。

**落地记录（2026-12-04）**

已落地 [undetermined.ts](../../packages/shared/src/undetermined.ts)：`assessUndetermined` +
`surfaceEntriesOfIntent` / `surfaceEntriesOfConfig` 投影助手；`validate_intent` 在传 `spec` 时
返回 `undetermined { assumptions, total }` 并在文本里输出前 5 条问句。单测 10 例 + mcp 用例 1 条；
shared **1004** / mcp **428** 全绿。

**与设计的三处偏离**：
1. `reason` 采 `'nl-silent' | 'nl-excluded' | 'schema-default'`：新增 `nl-excluded`
   （spec 穷举了该面却没列它，而产物仍默认包含）——这是比「完全没提」更该确认的一类；
   暂不做 `'derived'`（没有可靠的确定性判据区分「派生」与「默认」）。
2. 只接入了 `validate_intent`；`generate_scene` 尚未新增 `spec` 入参（会扩工具 schema），
   CLI / 站点展示留在下一 PR。
   **更新（同日）**：CLI `validate --spec` 与站点 AiCrud 已接线——站点用**用户原话**当 spec，
   生成后在预览上方展示「需求覆盖 x/y」与「AI 替你决定 N 处」，并注明「只识别明确列举与控件措辞」。
3. 上限 20 条在函数内生效，但同时返回 `total`；`validate_intent` 文本只展示前 5 条。

---

### B3 · 收敛来源分级（P1，诚实性）

**问题**
`convergence@3` 的 11/203 来自 `refinements`——而 `refinements` 是**语料作者预先写好的完整规格**
（case 27：「创建时间也要能当查询条件，按时间区间筛选」）。这测的是「能听懂精确指令」，
不是「能在模糊反馈下收敛」。

**方案（不改现有口径，只加固）**

1. record 增 `convergence.bySource = { turn0: 19, scripted: 11 }`（数据已有，只是没分开报）。
2. golden case 的 `refinements[]` 增**必填** `targets: string[]`（须是 `pinnedDims` 的子集）；
   `check:gold-self` 断言每条 correction 前后 diff **只改变 targets 指向的维度**——
   防止出现「一句万能话术」让任意 case 收敛。
3. README 徽章副标题注明「收敛腿为脚本化修正（作者撰写），非真实用户反馈」。

**验收**：给 case 27 的 correction 追加一句无关改写 → `targets` 约束红；
`test:golden` 全绿（27/28/29/08/26 五条需补 `targets`）。

**落地记录（2026-12-04）**

- 实际是 **30 条**精修语料（不止设计里点名的 5 条）：`conv-01`～`conv-25` + `08/26/27/28/29`
  全部补齐 `targets`，`test:golden` **227/227**。
- `score-golden.mjs` 增形状校验：有 `refinements` 必须带非空 `targets`，且 `targets ⊆ pinnedDims`。
- `check:scorers` 增两条 corpus 级断言：`targets ⊆ pinnedDims`；**纠正文本必须提到目标字段的 label**
  （防「一句万能话术覆盖任意 case」）。
- README 徽章脚注补「脚本化纠正，不是真实用户反馈」。

**与设计的两处偏离**：
1. 设计说「`check:gold-self` 断言 correction 前后 diff 只改变 targets」——做不到：语料里没有
   「纠正前」的配置，只有最终 gold。改为**可判定的等价物**：`targets ⊆ pinnedDims` +
   纠正文本提到目标字段 label。前者保证「只动声明过的维度」，后者保证「话术确实在说这个字段」。
2. `convergence.bySource` 不需要新增：record 早已分列 `turn0` / `scripted`（`eval-llm.mjs`），
   设计里「数据已有，只是没分开报」的观察不准确——它一直是分开报的。

---

## 5. C 批 · 组件契约（估计 4–5 天）

### C1 · 契约生成式单源（P1）

**问题**：`core/constants.ts` 与 `shared/contract.ts` 是两份手写副本，靠 `check-schema-contract`
深比较兜底。一旦有人绕过守卫（改 core 再同步 schema），漂移仍可能发生；而且「两份手写」本身就是
认知成本。

**方案（否决新包，选生成）**

- 新增 `scripts/gen-contract.mjs`：用 esbuild 转译 `shared/contract.ts`，取 12 个契约常量的
  **运行时值**，序列化成 `packages/core/src/constants.ts` 的常量区（带
  `// GENERATED from packages/shared/src/contract.ts — do not edit` 头）。
- 函数部分（`normalizeFormType` 等）保留手写——它们是行为不是数据，生成收益低。
- `check:contract-sync`（`--check`）加入 `check:consistency`。

**为什么否决 `@es-plus/contract` 新包**：保留 D1 的理由（发布顺序、全量改 import、core 零依赖），
生成式单源拿到同样的单一真源，改动面却只有 1 个脚本 + 1 个文件。

**验收**：生成文件与当前 `constants.ts` 常量区逐字节一致（先跑 diff 证明零行为变化），
再切换；`check:schema-contract` 继续作为交叉守卫保留。

**落地记录（2026-12-07）**

- 新增 [gen-contract.mjs](../../scripts/gen-contract.mjs)：esbuild 打包 `shared/contract.ts` →
  data:URL 求值 → 生成 `packages/core/src/contract.generated.ts`（12 个数据常量，`as const` 保留字面量类型）。
- [constants.ts](../../packages/core/src/constants.ts) 改为 re-export + 手写
  `normalizeFormType` / `TABLE_CONTEXT_INJECT_KEY` / 两个字面量类型。
- `npm run contract:sync` / `contract:check` 已入 `check:consistency`；
  **变异验证**：手改生成文件 → `contract:check` 红 → 恢复后绿。
- 交叉守卫 `check-schema-contract` 同步改造：`loadContractExports` 由 `transformSync` 改为
  `buildSync`（必须跟随 re-export 链才能拿到导出），并把「零依赖」判据从「禁止任何 import」
  收紧为「只允许相对导入」；`FORM_TYPE_ALIASES` 解析放宽到单行对象。
- 回归：core 553 / vue3 729 / antdv 777 全绿；`check:schema` ✅、`check:exports` ✅；
  core 与 vue3 构建通过。

### C3 · 行为级 e2e（P1）

**问题**：`check-renderer-parity` 已能断言「键绑到哪个组件」（`FORM_BEHAVIOR_CONTRACT`），
但断言不了「属性真的到达了 DOM」——`clearable` 映射 `allowClear` 这类修复，仍只能靠人发现。

**方案**：扩 `__tests__/e2e-runtime`，每个 formtype × 三端各一条**行为断言**：

- `clearable` → 点击清除图标后 model 为空；
- `filterable` → 输入关键字后选项被过滤；
- `disabled` → 输入不改变 model；
- `placeholder` → DOM 属性存在。

**验收**：故意把 antdv 的 `allowClear` 映射删掉 → 测试红（当前只有静态守卫，删了不会红）。

**落地记录（2026-12-07）**

- 复用表格 fixture 的 `?lib=` 双端能力，新增 [FormApp.vue](../../__tests__/e2e-runtime/table/src/FormApp.vue)
  与 `?app=form` 入口；[form-behavior.spec.ts](../../__tests__/e2e-runtime/tests/form-behavior.spec.ts)
  在 `vue3-table` / `antdv-table` 两个 project 各跑 3 条（clearable / filterable / disabled），**6/6 绿**。
- **测出一个真实的三端语义差异**：`filterable` 在 EP 里按 **label** 过滤，而 ADV 的 `showSearch`
  默认按 **value**（`optionFilterProp` 缺省 = `'value'`）。同一份配置输入「北」：EP 筛出「北京」，
  ADV 得到空列表。修复在 [use-form-inputs.ts](../../packages/adapter-antdv/src/composables/use-form-inputs.ts)：
  `showSearch === true` 且用户未指定 `optionFilterProp` 时补 `'label'`（保留逃生口；Cascader 不适用）。
- **验收照做**：删掉 `Input: { clearable: 'allowClear' }` 映射 → 重建 dist → antdv 的 clearable
  用例红；恢复后 6/6 绿。antdv 单元测试 777 条无回归。
- **顺带发现**：`filterable` **不是**顶层快捷键（顶层只有 `placeholder/clearable/disabled`），
  必须写进 `attrs`。这是一处 API 不一致，已记入 D 批候选。

**三端齐全（同日）**：vue2 fixture 补了 [FormApp.vue](../../__tests__/e2e-runtime/vue2/src/FormApp.vue)
与 `?app=form` 入口（main.ts 分流）。三端一起跑 **9/9**（vue2 / vue3 / antdv × 3 条）。
vue2 的 Element UI 与 EP 共用 `.el-input__clear` / `.el-select` 选择器，spec 只按 project 名分派 lib。

**未覆盖**：`filterable` 之外的高阶属性（remote / multiple / collapse-tags）与表格行为——表格行为已由
`table-vue3` / `table-antdv` 两条腿覆盖。

### C2 · 索引签名收窄（v2 路线，本波只出方案）

**现状**：`[key: string]: unknown` 在 `EsPlusOptions` / `DialogOptions` 等公开类型上，注释写明
「允许任意扩展键」。这既是扩展能力，也是拼写错误的通道。

**方案（不本波实施，写入 v2 路线图）**：

```ts
// 模板字面量索引签名（TS 4.4+）：只放行 x-* 扩展键
export interface DialogOptions {
  // …具名键…
  [key: `x-${string}`]: unknown
}
```

与 `unknown-keys.ts` 的 `isExtensionKey`（`/^x-/i`）**同一约定**，形成「运行时 + 类型层」双闸。
迁移：v1.x 先在文档声明「扩展键须以 `x-` 开头」，v2 收窄。

**验收（v2）**：`const x: DialogOptions = { widht: 1 }` 编译失败；`{ 'x-theme': 'dark' }` 通过。

---

## 6. S 批 · 站点（估计 2–3 天）

> 编号用 `S` 而不是 `D`，避免与 §8 引用的结构债决策 D1–D5 混淆。

### S1 · 站点接入统一校验（P0，依赖 A1）

`mcp-flow.ts` 改调 `prepareConfig` 后，`TraceEntry` 增 `unknown_keys` / `repairs` 两个字段；
Trace 面板显示「未知键拒绝」而不是「校验通过」。**这是演示站最具说服力的一处修复**——
访客第一次能看到「es-plus 真的拦住了模型的幻觉键」。

### S2 · 欠定预算展示（P1，依赖 B2）

AiCrud 结果区加 `AssumptionsPanel`（≤5 条 + 「还有 N 条」），每条可点「确认 / 修改」——
把「AI 替你决定」变成可交互的验收，而不是黑箱。

### S3 · 演示模型与徽章对齐（P1）

`ai-endpoint.ts` 默认 `gpt-4o-mini`（`ai-endpoint.ts:31-32`），徽章读数来自 `deepseek-flash`。
两种处理，二选一：

- **对齐**：relay 部署环境设 `VITE_AI_MODEL` = 夜间 eval 同款；
- **标注**：AiCrud 页脚常驻「演示模型 X · 准确率读数来自 Y（见 README）」。
推荐标注（成本最低且诚实），对齐作为后续优化。

### S4 · 三站内容单源边界（P2）

三站技术栈分裂（vue-cli / Vite ×2）是既定结构，不重写。只做一件事：**把「站点检查脚本」
收敛为一张清单**（`scripts/check-site-*.mjs` 40+ 个 → 一个 `check:site` 聚合入口 + 分组），
降低「加一个页面要记得改 5 个门禁」的认知成本。

---

## 7. E 批 · 度量治理（估计 1–2 天）

### E1 · 四腿并列公开（P1）

README 与站点把四个数**并排**写，而不是只写最大的那个：

| 腿 | 当前 | 含义 |
|---|---|---|
| `definition95`（门禁） | 92.12% | scoped zero-edit ∨ ≤3 轮脚本化收敛 |
| scoped zero-edit | 86.7% | 首轮命中锁定维度 |
| core（zh / en） | 51.2% / 23.0% | 整份配置与 gold 四维全等 |
| compile | 100% | 真编译 |

一句话注脚：「四个数回答四个不同的问题，任何一个单独都不是『业务正确率』。」

**落地记录（2026-12-07）**

README 已加四腿表，但**不写死当前读数**——这是本仓既有门禁的硬约束
（`check-site-claims` §7：正文不得写死准确率，当前值只有徽章/artifact 一个权威来源）。
表里给「口径 / 它回答的问题 / 读哪里」，并补一句「需求没说、由模型按默认填的部分不在此列
（`es-plus validate --spec` 会列为 `undetermined`）」。`check:readme` / `check:site-claims` 均绿。

### E2 · en 腿不降棘轮（P2）

`ratchet.mjs` 对 en 只观测。改为「不下降棘轮」（允许上行、禁止下行），绝对值线等 v2 的
label 身份策略落地后再定（沿用 remediation plan L1 的结论）。

**落地记录（2026-12-07）：已在代码中（无需改动）。**
`ratchet.mjs:212-238` 早已实现 `baseline.en.definition95` / `en.propSet` 的不下降棘轮；
基线未填时只警告、不误红。本项在 remediation plan L1 提出时即已落地，文档此前把它记成「待做」。

### E3 · `requirementCoverage` 观测（P2，依赖 B1）

eval record 增 `coverage: { detected, covered, missing }`（按 spec 跑），先观测；连续两周
`missing` 稳定为 0 后，再考虑作为门禁的一部分。

---

## 8. 明确不做（否决项与理由）

| 事项 | 否决理由 |
|---|---|
| 给 `formatter`/`render` 加 AST 白名单 | 与 D2 决策冲突；白名单误杀合法写法，且字段语义本就是「宿主愿意执行的源码」 |
| 引入 PNG 截图基线做三端一致证据 | 与 D3 冲突；当前问题是结构同构，`pairs.json` 已直接断言 |
| 本地沙箱 `--verify-compile` 闭环 | 与 D4 冲突；逐次构建时延 + 需要宿主侧模型回环，破坏「工具确定性」分界 |
| 用 `diff(gold,pred)` 自动生成精修话术 | 泄题，Wave 2 已明确否决 |
| 把 en 并入 95% 单一分母 | 两种语言的身份模型不同源，加总会掩盖问题（remediation plan L1） |
| 用 LLM judge 代替确定性覆盖对账 | 引入不可复现的黑箱，且与「确定性工具」承重分界冲突；B1 的保守抽取已给出可解释边界 |
| 自研 ColorPicker / 虚拟滚动补 antdv | 与 D5 冲突；deviation 已登记、有测试 |
| 把 95% 目标下调到 92% | 目标可以暂未达成，但不能为目标改定义；徽章颜色改黄即可诚实呈现 |

---

## 9. 排期与验收矩阵

| 批次 | 项 | 依赖 | 估时 | 关键验收 |
|---|---|---|---|---|
| A | A1 管线单一化 | — | 1.5d | 三入口同 fixture 同错误串 |
| A | A2 instructions 更正 | — | 0.5d | 新守卫红/绿 |
| A | A3 prompt 更正 | 下一次 eval | 0.5d | fingerprint 更新 + prompt 测试 |
| A | A4 徽章阈值 | — | 0.2d | 92.1% → yellow |
| A | A5 Playground | — | 0.5d | 非法列被拒 |
| B | B1 需求覆盖对账 | A1 | 5d | 每条 `missing` 均可归因（语料矛盾 / 教学缺口 / 真漏项），零未解释 |
| B | B2 欠定预算 | B1 | 3d | spec 全覆盖 → assumptions=0 |
| B | B3 收敛来源分级 | — | 1d | `targets` 约束红 |
| C | C1 契约生成单源 | — | 1.5d | 生成 diff 为零 |
| C | C3 行为 e2e | — | 2d | 删映射 → 红 |
| S | S1 站点接入 | A1 | 0.5d | Trace 显示 unknown key |
| S | S2 assumptions 面板 | B2 | 1d | 交互可确认 |
| S | S3 模型标注 | — | 0.3d | 页脚常驻 |
| E | E1 四腿公开 | — | 0.5d | README 表 |
| E | E2 en 棘轮 | — | 0.5d | 下行红 |

**总计约 18–20 人日**；A 批（约 3 天）可立即合入且无模型成本。

**回滚点**

- A1/A3 改的是校验与 prompt → 若 eval 读数异常，回滚单个 PR 即可（不改 schema、不改产物）。
- B1 只新增报告字段，不改生成路径 → 回滚零影响。
- B2 的 `spec` 入参是**可选**的 → 不传即旧行为。
- C1 生成式单源切换前先证明字节 diff 为零，可随时切回手写。

---

## 10. 一句话

**Wave 3 不赌模型，也不赌指标：它把仓库里已经存在的「NL 措辞证据表」从脚本搬进运行时，
第一次让「需求说了什么」与「产物做了什么」可以逐项对账；同时把四个入口的校验收敛成一条管线，
让「校验通过」在任何地方都意味着同一件事。**

---

## 11. 评测执行记录（2026-12-07）

用 `deepseek-flash`（newapi-devops 中继）连跑五轮，第一次给 Wave 2 的门禁拿到**真测量**：

| 轮次 | definition95 | core(zh) | 备注 |
|---|---|---|---|
| ① 修复前 | 95.1% | 49.8% | 崩在汇总行，未写产物 |
| ② 修复后 | 94.1% | 49.3% | 产物/徽章首次刷新（此前陈旧 25 天） |
| ③ 教学面 + 尺子修复后 | 95.6%（194/203） | 51.7% | 过 95% 门禁 |
| ④ A3 + 片段尺子修复后 | 96.1%（195/203） | 53.2% | 片段腿 94.2% 达标；重基线 v5 |
| ⑤ `fieldRules` 归一 + inForm 教学后 | **96.6%（196/203）** | 52.7% | **片段腿 98.55%（68/69）**；重基线 v6 |
| ⑥ D/E3 落地后 | 95.1%（193/203） | 51.2% | **采样噪声**：两轮 dims 互有升降（propSet 25→22 改善、columns 12→11 改善、membership 136→139 恶化）；未重基线 |
| ⑦ inQuery gold 归一后 | 95.6%（194/203） | 52.7% | 语料指纹 ac3d5813；重基线 v7；片段 98.55% |

**根因修复（这条让 nightly 断了 25 天）**：`eval-llm.mjs` 的 `legPct` 定义在 `if` 块内、
却在 en 腿汇总行使用 → 全量跑必在写产物前 `ReferenceError`。nightly 表现为「静默断更」而非崩溃。
同批修掉 en 腿把 rate 当 count 打印的 `0.4%` 级错误。

**测量治理**：
- 棘轮新增 `corpusHash` / `promptFingerprint` 跨语料/跨教法**拒绝比较**（此前只拦 rulerVersion，
  于是本次拿 11-12 的基线比新语料，报出 5 条假回归）。
- `filters[].value` 是作者自选码值（NL 只给文案）→ 不再参与列比较，补默认值归一
  （`+filter-value-unmeasured-v1`）。
- `headerCellStyle` 的 kebab-case 与 camelCase 在 `:style` 下等价（`background-color` →
  `backgroundColor`），此前 antdv 变体因此被判负（`+css-kebab-style-v1`）。
- `accuracy-baseline.json` 重记 v6：`0.9655 / 0.5271 / en 77.5% / fragment 0.9855`，
  带 `corpusHash` / `promptFingerprint`；片段地板随本轮上调到 98.55%。
- `fieldRules`：`type:integer` 蕴含 `type:number`（同一字段并存时后者不增加约束，
  `+integer-subsumes-number-v1`）—— 模型把「整数 + 区间」拆成两条也被判等。
- 徽章守卫改用 `pass/total` 精确复算：`rate` 存四位小数（0.9655）再乘 100 会得到 96.5499…，
  与徽章的 196/203 → 96.6 产生纯精度假红（2026-12-07 实测踩到）。

**新增工具**：`--only <substr>` 定向探针（不写产物），把「改一句 prompt → 验证」从 40 分钟压到秒级；
`npm run eval:llm:probe N`（避开 npm 吞掉 `--limit` 的坑）。

**A3 已完成**：prompt 里「未知键被静默 strip」改写为「前门拒绝 + did-you-mean；passthrough 区域原样透传」，
并随轮次重新测量（指纹已进产物与基线）。

**仍待办**：`columns` 的 5 条（多为行内编辑页把展示字段默认 `inQuery:true`，与 gold「无查询面」冲突，
属 prompt 语义边界，需先定规则）、`isHidden` 4 条、`73-engineer` 的 propSet；片段剩 1 例（98.55%）。

---

## 12. 收官状态与遗留决策（2026-12-08）

### 12.1 本日补完的项

| 项 | 落地物 | 验证 |
|---|---|---|
| A5 | `es-plus-docs/src/utils/validate-table-columns.ts`；Playground `applyTableConfig` 复用；`check:playground-table` 入 consistency | 守卫 8 断言（拼错键/缺身份/多级表头/type 列/合法零误报）；docs build 通过 |
| S3 | AiCrud 页脚 `data-testid="demo-model-note"`；中英 i18n | docs build 通过 |
| S4 | `scripts/lib/site-checks.mjs`（两张有序清单）+ `scripts/check-site.mjs`（`npm run check:site`）；`guard-groups` 改为同源展开 | `check:site` 29/29 通过；分组清单与 legacy 150 步逐项相等 |
| D | `filterable` 进 `FORM_ITEM_SHORTCUT_KEYS`（core compat）；core/vue3/antdv 类型 + schemas + bundled types 同步 | core 555 测试通过；`check:exports` / `schemas:check` 绿 |
| E3 | eval-llm 逐行 `checkRequirementCoverage(nl, pred)`，record 增 `coverage`（cases/detected/covered/missing/unsupported/byLanguage） | 定向探针通过；全量读数待下一次跑批落盘 |
| C2 | 方案已在 §5 给出（`x-${string}` 模板字面量索引签名 + `x-` 约定）；本波不实施 | 文档即交付物（v2 路线） |

### 12.2 `inQuery` 语义：先定证据，再定规则（未改 prompt）

对 227 条 CRUD 语料做了一次审计（NL 里**完全没有**查询/筛选/搜索措辞的 122 条）：

- **104 条** gold 仍保留 `inQuery:true`（沉默即包含）；
- **18 条** conv-*（纯表格/片段式）gold 全 `inQuery:false`；
- **3 条**（93 / 97 / 106，行内编辑维护页）只把「被编辑的主字段」标成 `false`，标识列仍为 `true`。

结论：语料内部对「沉默」并不一致，`inQuery` 的 5 条 miss 是**语料惯例差异**，不是模型能力缺口。
因此**不改 prompt**（改了就为 3 条语料牺牲 104 条的默认口径）。可选后续（需拍板）：

1. 把 93/97/106 的 gold 标成 `inQuery:true`（承认“默认包含”），或
2. 在语料里显式声明「行内编辑维护页无查询面」这类惯例，再教学；
3. 维持现状：把这 5 条作为观测残留记录在案。

**倾向**：方案 1（改 gold，不改规则）——规则应当由产品语义决定，而不是由 3 条历史用例反向决定。

**决定并执行（2026-12-08，人工批准）**：采用方案 1。93/97/106 三条 gold 去掉被编辑主字段的
`inQuery:false`（回到 schema 默认「沉默即包含」），**prompt 不动**。语料指纹因此
`65ae1f5a → ac3d5813`，已按新语料重跑全量并重基线 v7（definition95 95.6%，194/203）。
另一组 conv-*（18 条纯表格/片段式）保持全 `false` 不动 —— 它们的 NL 明确是「表格展示」，
与「管理页默认有查询」不是同一语义。

### 12.3 E3 首次真实观测（2026-12-08 全量）

record 的 `coverage` 块首次落盘：

- `detected 1389 · covered 1388 · missing 1 · unsupported 0 · errors 0`（cases 429，按行计）；
- zh：1388/1389 覆盖（1 条 missing 是真实「用户说了、产物没覆盖」线索，待逐行归因）；
- **en：detected 0** —— `nl-evidence` 的词表是中文措辞（下拉/开关/查询…），英文 spec 检测不到需求项。
  这不是 bug 而是**已知边界**：en 腿的覆盖观测暂不可用，后续要么扩词表，要么只对 zh 观测。

### 12.4 棘轮红（第 ⑥ 轮）的归因与处理

同一 ruler/语料/prompt 下，第 ⑥ 轮 95.1%(193/203) vs 基线 96.5%(196/203)，且 dims 互有升降
（propSet/columns 改善，membership 恶化）—— 判定为 **deepseek-flash 采样噪声**（±1–2 行），
不是 D/E3 引入的回归（D 只加类型快捷属性、E3 是纯观测）。处理：**不重基线、不改 prompt**，
保留该次真实产物，等下一次跑批或 nightly 复核；同时修掉棘轮的一个真 bug ——
基线 `promptFingerprint` 存的是完整对象，旧代码按字符串比，导致「基线未记录」误报。

### 12.5 Deploy Docs 包体回归线：470 → 480（2026-12-08，人工批准）

Deploy Docs 自 2026-11-12 起一直被 skip（Typecheck 红），所以这条预算线一个多月没真正跑到；
恢复后首次测量：`/guide/getting-started` 首屏 **471.9 KB**（入口 392.7），超过 470 回归线。
量到的是 10-28 收紧（448.6）之后 Wave 1/2/3 的**累积增量**（AI 原生页面、文档站内容、i18n 文案），
不是某一次提交的突发回归；`target 300` 不变。

经人工批准，`check-bundle-budget.mjs` 的 `ceiling` 抬到 **480**（+2.1% headroom），并在脚本里
写明理由。约定：下次再抬线仍须先定位增量来源并写明理由，不许连续无理由上调。

### 12.6 本轮收尾后的状态

- Wave 3 设计范围内：A/B/C1/C3/D/E 全部落地；C2 只出方案（v2）；A5/S3/S4/E3 补齐；inQuery 按
  方案 1 归一 gold 并重基线 v7。
- 评测：第 ⑦ 轮 95.6%（194/203）、片段 98.55%、coverage 1388/1389。
- 基线：v7（corpusHash `ac3d5813`，ruler 含 `filter-value-unmeasured-v1 + css-kebab-style-v1 +
  integer-subsumes-number-v1`，fragmentScopedMin 0.9855）。
- CI：Typecheck / E2E 绿；Deploy Docs 在抬线后应转绿（待下一次 workflow_run 验证）。
- 剩余：nightly eval 尚未手动 dispatch 验证；`isHidden`/`columns` 的观测残留；en 覆盖词表。

---

## 13. 线上「表单被生成成整页」事故复盘与修复（2026-12-08）

### 13.1 现象

演示站输入「创建一个表单提交的任务：姓名、手机号、邮箱、地址、爱好」，产物是**整页 CRUD**
（查询 + 5 列 + 新增/编辑/删除），且「爱好」标签下是**空白控件**。用户配置了 AI 模型，界面
芯片显示「规则引擎（AI 回退）」。

### 13.2 三层根因（都有可复现证据）

1. **AI 调用失败 → 静默回退**：Base URL 填的是网关根地址（少 `/v1`），`POST /chat/completions`
   返回的是网关的 HTML 首页（HTTP 200）→ `res.json()` 失败 → 回退。证据：直连根路径返回
   `<!doctype html>`，而 `/v1/chat/completions` 正常。
2. **规则引擎只会整页 CRUD，且没有任何形状拦截**：回退调 `generateCrudSchema`，它按设计产
   `formItems + columns + queryBtns + actions`。片段路由只存在于 AI 路径的「信封」约定里，
   离线/回退路径**没有**——于是「要表单」变成「给管理页」。
3. **「爱好」→ Checkbox 但无 `dataOptions`**：`crud-engine.ts` 关键词表命中 `爱好 → Checkbox`，
   离线引擎推断不出选项，渲染器输出空复选框组（标签在、控件空白），校验层也不拦。

对照组：**同一句输入、同一份 system prompt，直连 `/v1` 时模型正确返回
`{"tool":"generate_form",…,"hobbies":"Input"}`** —— 说明不是模型理解不了，而是请求没走到模型。

### 13.3 修复（按层）

| 层 | 修复 | 守卫 |
|---|---|---|
| P0-1 配置 | `normalizeAiBaseUrl`（根地址补 `/v1`、误填 `/chat/completions` 去尾、自建前缀不猜）+ 保存前 `GET {base}/models` 探活，非 JSON / 不可达**禁止保存**并给可执行提示 | `check:ai-endpoint`（12 断言） |
| P0-2 回退 | `detectRequestShape`（shared，纯规则）判定 form/table/dialog/crud/unknown；**片段意图 + 规则引擎 = fail-closed**（报错说明「要什么/为什么给不了/怎么配」），不再产形状错误的页 | `check:mcp-flow-shape`（8 断言，打包真实 mcp-flow + 假 fetch） |
| P0-3 呈现 | 回退原因从一次性 toast 升级为**常驻横幅**（含「打开 AI 设置」），芯片仍是 warning 色 | 同上 + 浏览器构建 |
| P1-4 规则引擎 | 需要选项的控件（Select/Radio/Checkbox/Cascader/TreeSelect/Transfer）在无 `dataOptions` 时**确定降级为 Input**，并把降级原因作为 `warnings` 透出到站点 | shared 单测 + 同一条形状守卫 |
| P2 对账 | 生成后若形状仍不符（模型无视信封产整页）→ `warnings` 追加形状提示（观测，不拦，避免误杀） | 同一条形状守卫 |

### 13.4 边界与残留

- 形状判定刻意保守：混合面 / 无法判定 → `unknown`，保持原行为（不猜）；「表格 + 单个新增按钮」
  仍判为 table 片段，「管理页/后台/页面 + 动作」才升级为 crud。
- AI 产出形状不符**只告警不失败**：模型可能给出了更完整的实现，硬拦会误杀；fail-closed 只用于
  「根本没有 AI、只能规则引擎」这条确定无法满足片段诉求的路径。
- 部署侧仍需把 `VITE_AI_BASE_URL` 指向 `/v1` 端点（规范化只兜底标准 OpenAI 路径，不猜自定义前缀）。
- en 需求的覆盖检测词表仍只有中文措辞（见 §12.3），与本事故独立。

### 13.5 追加修复：「生成代码」缺组件模板（2026-12-08）

**现象**：代码页只显示 `export const pageSchema = …`（schema.ts），看不到 `<template>`。

**根因**：schema 模式真实产物是**两个文件**（`App.vue` wrapper SFC + `schema.ts`），但
`generateFromConfig` 把它们分放在 `code`（= schema.ts）与 `wrapperCode`（= SFC），站点
只渲染了 `code` —— 模板被生成、没被展示。这不是"没生成"，是"没给出"。

**修复**：`FlowResult` 增 `codeFiles: [{name, content}]`；AI schema 模式 = App.vue + schema.ts，
AI sfc 模式 = App.vue，片段 = 单文件，离线 = App.vue + schema.ts。AiCrud「生成代码」增加
文件切换（`data-testid="code-file-switcher"`），默认展示含 `<template>` 的 App.vue。

**验证**：`check:mcp-flow-shape` 增两条断言（AI/离线都必须是两文件且 App.vue 含 `<template>`）；
浏览器用例「AI 整页」「离线兜底」各增一条：切换器存在、App.vue 有模板、schema.ts 有 pageSchema。

---

## 14. 旗舰案例「点驳回弹出查看」多弹窗串台复盘（2026-12-09）

### 14.1 现象

合同审批旗舰案例（三站同源）里，在「查看 / 驳回」之间快速来回切换，点「驳回」会弹出
「合同审批详情」；通过按钮偶尔也被详情弹窗顶掉。**三站点一致**。

### 14.2 根因：组件层，不是 schema

schema 本身完全正确：`operationColumn.btns` 里「查看 → `dialogKey: detail`」、
「驳回 → `dialogKey: reject`」，宿主用文档化的 `@row-click` 打开详情。问题出在**事件冒泡**：

1. 操作列按钮点击后，事件继续冒泡到 `<tr>` → el-table 派发 `row-click`；
2. `EsCrudPage` 把 `row-click` 透传为 `row-click` 事件 → 宿主 `handleRowClick` 打开「详情」；
3. 两次 `openDialog` 落在**同一个 useDialog 单例**上，后开的「详情」覆盖了刚打开的「驳回」——
   用户看到的就是「点驳回出现查看」。

这也解释了「快速来回切换才明显」：慢速操作时两次弹窗生命周期不重叠，观感正常。
自动化复现（Playwright，docs 站）在修复前 100% 复现：`close detail → click reject` 后标题仍是
「合同审批详情」；修复后 5 个 timeing（0/100/200/350/600ms）× 3 轮全部正确。

### 14.3 修复（组件层统一边界，三端共用一条判据）

- **core** 新增 `isInteractiveEventTarget(target)`（`packages/core/src/dom-interactive.ts`）：
  原生按钮/链接/输入/`role=button|link|checkbox|radio`/contenteditable + 三端组件类名
  （`.el-*` / `.ant-*`）都算「交互控件」。
- **三端操作列按钮**：点击处理里 `e.stopPropagation()`（vue3 `h(ElButton, onClick)`、
  vue2 render `on.click`、antdv 模板 `@click.stop` 与 vxe JSX `onClick`）。
- **三端 row-click 透传**：el-table 分支、vxe 分支、virtual 分支、antdv 的 `customRow`
  与 `customCell` 都先过 `isInteractiveEventTarget(event.target)`，交互控件上的点击不再
  当作行点击；**普通单元格的行点击保持原样**。
- 顺带修复的同类问题：点选择框、行内链接、行内输入框不再误开详情。

### 14.4 验证

- 浏览器回归 `__tests__/e2e-runtime/tests/flagship-dialogs.spec.ts`（3 条，真实 docs 站）：
  ① 快速切换 4 轮，标题与可见弹窗数（必须恰为 1）全程正确；② 「通过」只弹 confirm 框、
  不弹详情；③ 普通金额单元格点击仍打开详情。
- 单测：core `dom-interactive.spec.ts`（4 条判据）；vue3 `es-table.spec.ts`（按钮点击不冒泡 +
  row-click 忽略交互目标）；vue2 `elTableListeners().row-click` 同一断言；antdv
  `customRow.onClick` 同一断言。
- 四包全量：core 559 / vue3 731 / vue2 452 / antdv 778，全绿。

---

## 15. antd 表格「顶角不闭合 + 右侧表头竖线加粗」复盘（2026-12-09）

### 15.1 现象

antd 站（es-pc）所有表格案例：边框表格**顶部两角不闭合**（边框线不相交），且**右侧表头竖向分隔线明显比表体粗**。

### 15.2 根因：antd 把外框画在三个元素上，旧站点补丁只补了半边

antd 4.x 的「边框表格」没有单一外框元素，外框分散绘制：

| 边 | 实际绘制元素（实测 computed） |
|---|---|
| 左 | `.ant-table-container` 的 `border-inline-start: 1px` |
| 顶 | 表头 `<table>` 的 `border-top: 1px`（固定表头时表头是独立 table） |
| 右 | 各单元格自己的 `border-inline-end` 拼出来 |
| 底 | 表体 div / 单元格 |

开启固定表头（纵向滚动）后，表头与表体被拆成两个 `<table>`：表头 table 比外层宽一个
**滚动条占位列**（实测 850 vs 845），顶线被 `overflow:hidden` 裁掉；右侧竖线又由
**滚动条占位列的右边线/阴影** + 站点补丁加在表头 div 上的右边线各画一次 →
顶角悬空 + 右侧 2px。

站点曾在 `es-pc/src/styles/global.css` 里打补丁（给表头/表体 div 补 `border-inline-end`、
给表体补 `border-bottom`），但只补半边、且没有清掉滚动条占位列自带的线 → 加粗没解决；
补丁位置也不对：**外观属于组件包**，每个消费方各打一份必然漂移。

### 15.3 第一轮修复（已被 15.5 取代）：container 单元素真实 border

第一轮把外框改成 `.ant-table-bordered > .ant-table-container { border: 1px solid var(--es-border, #f0f0f0) }`，
方向对（四角闭合、单线），但引出两个新问题（见 15.5），最终实现改为根节点覆盖层。

### 15.4 第二轮反馈：底框消失 + 外框颜色不协调

用户继续反馈（真实截图）：

1. **有纵向滚动条（固定高度）时底部没有边框线**；
2. 无滚动条时底部看起来「靠表格行自己的底边线」，并非外框；
3. 外框颜色（`--es-border` = #d8dee6）与 antd 单元格边线（#f0f0f0）是两种灰，不协调。

用 Playwright + 像素扫描定位：

- **底框被裁**：container 真实 border 让表格总高多 2px；`heightType: 'height'` 时
  `.table_containers` 为 `overflow: hidden`，实测 container.bottom − holders.bottom = **1.5px**，
  裁掉的恰好是 container 底边线（300px 档复现，500px 档有余量所以看得见）。
- **颜色**：computed `borderColor: rgb(216,222,230)`（站点 token），而单元格是
  `rgb(240,240,240)` —— 外框必须取 **antd 自己的 token** `colorBorderSecondary`。
- **container 的伪元素不能用**：CDP 查到 antd 已把
  `.ant-table-container::before/::after` 用作左右 30px 横向滚动阴影
  （`position:absolute; width:30px; z-index:4`），挂上去会被覆盖/错位。
- **outline 也不够**：不占布局、底边可见，但左右边线会被固定列 sticky 单元格
  （antd z-index 2~5）盖住（旗舰案例固定右列复现）。

### 15.5 最终修复：`.ant-table` 根节点绝对定位覆盖层

- 外框改到**表格根节点**：`.ant-table-bordered { position: relative }` +
  `.ant-table-bordered::after { position:absolute; inset:0; border:1px solid
  var(--es-plus-table-border, #f0f0f0); pointer-events:none; z-index:10 }`
  —— 绝对定位不占布局（不再撑高、底框不被裁），z-index 10 高于固定列（左右边线可见）；
- 颜色：`theme.useToken().colorBorderSecondary` 经根节点 inline style 透传为
  `--es-plus-table-border`，与 antd 单元格同色；不再用站点 `--es-border`；
- container 真实 border 归零；三张 table 的 `border-top`、header/body div 的右/底线、
  **最后一行 td 的底边、最后一列 td 的右边**、滚动条占位列的右边线/阴影全部清零
  （否则与外框叠成 2px）；
- 站点 `es-pc/global.css` 旧补丁删除，只留指向组件包的注释。

### 15.6 验证

- 像素级验证（DPR4 截图 + 逐像素扫描）：旗舰案例（横向滚动+固定右列）、普通表、
  固定高度 300px/100% 四种形态，**左右上下四边均出现 1px #f0f0f0 线**；
  `container.bottom − holders.bottom = 0`（不再溢出被裁），`last row/col` 边线为 0。
- 浏览器回归：`table-antdv.spec.ts`「边框：根节点覆盖层闭合外框 + antd 同色 + 不占布局」
  （覆盖层 1px/z≥10/覆盖整表宽/颜色等于单元格边线色/container border 全 0/内部重复线全 0）。
- 静态守卫：`check:antd-table-frame` 升级为「根节点覆盖层 + antd token 颜色 + 不占布局 +
  内部重复线清零 + 站点无旧补丁」，入 consistency。

### 15.7 第三轮反馈：滚动条与表格边框（最终方案：隐藏原生 + 框内 overlay 滚动条）

用户连续三轮反馈：

1. 有纵向滚动条时，每行底边线到右侧就断，与最外层右边框之间留一条空白；
2. 底部外框线缺失、表头底边线「溢出」到外框之外；
3. 滚动条像**外挂在表格外**，和 Element 表格不是一个整体，且「纵向滚动条无法激活拖动」。

**根因：经典滚动条的 gutter 在 body 内部，而外框/行线分属两层。**
经典滚动条（Windows Chrome/Edge；本仓还自定义了 `::-webkit-scrollbar { width: 6px }`）
占据 `.ant-table-body` 的 6px 内部 gutter：行/单元格只铺到 `clientWidth`，外框画在
`offsetWidth` 最外缘 → 行线永远差 6px 到不了边框。headless Chromium 用 overlay 滚动条
（gutter=0），所以自动化此前完全测不到；headful 实测 `body.offsetWidth−clientWidth = 6`。

**中间方案（已废弃）：外框按 gutter 内缩。** 能闭合行线，但滚动条被挤到外框之外
（「外挂」），表头 `<table>` 的底边线仍按 `offsetWidth` 画 → 溢出外框 6px；且自绘边界
与 EP 的视觉不一致。用户明确要求「滚动条属于表格、与 Element 一致」。

**最终方案：隐藏原生滚动条（不占布局），在框内自绘 overlay 滚动条。** 对齐 EP 的
`el-scrollbar` 行为：

- `.ant-table-body { scrollbar-width: none }` + `::-webkit-scrollbar { width/height: 0 }`
  —— 滚动能力保留（wheel/键盘/触控板），但不再预留 gutter；
- 外框覆盖层恢复 `inset: 0`（贴根节点四边）：行底边线/右边线、表头行线全部与外框相交，
  表头不再溢出；
- 组件在 `.table_containers` 内渲染 `.es-table-scrollbars`：量 `body` 相对容器的
  top/left/clientWidth/clientHeight/scrollHeight/scrollWidth，按比例画竖/横 thumb
  （`tabHeight` 变化、数据变化、`onUpdated` 时重算；scroll 事件只更新偏移，
  不反复量布局）；
- **thumb 可拖拽**（用户反馈「无法拖动」）：`pointerdown` 后挂窗口级
  `pointermove/pointerup`，按 `(scrollHeight−clientHeight)/(trackHeight−thumbHeight)`
  的比例把位移换算成 `body.scrollTop/scrollLeft`；thumb 是 `pointer-events:auto`，
  轨道透明不挡单元格点击；
- **窗体尺寸变化会重算**（用户反馈「窗体变化时滚动条位置没有跟着变」）：window resize +
  `ResizeObserver`（观察组件根节点）→ rAF 合并抖动 + 双 rAF 等 antd 列宽/布局完成后再量；
  只靠 `onUpdated` 会漏（antd 内部 resize 列宽不一定触发本组件重渲染）。
- 无滚动（`scrollHeight ≤ clientHeight`）时不渲染 thumb，普通表格行为不变；
- 滚动条占位列 `th.ant-table-cell-scrollbar` 背景透明（表头不再留悬空灰条）。

**验证**：headful（gutter=6）实测 body gutter **0**、行 `tdRight` = 外框右边线（846 全宽）、
overlay 宽度 = 根宽、thumb 位于框内右缘；滚轮后 `body.scrollTop=293` 且 thumb
`translateY` 同步变化；拖拽 thumb 后 `scrollTop>0`；headless e2e 用同一条逻辑
（`?scroll=1` fixture）断言原生隐藏 / 行线到外框 / thumb 在框内 / 滚轮与拖拽都生效。
`check:antd-table-frame` 增「原生滚动条隐藏 + 框内 overlay 存在 + 状态测量 + 占位列透明」四组断言。

### 15.8 横向滚动（`scroll.x` / 固定列）同样走框内 overlay

antd 有两种滚动宿主：固定表头（`scroll.y`）用 `.ant-table-body`；**只横向滚动**
（`scroll.x`，例如旗舰案例的固定右列）用 `.ant-table-content`。15.7 只处理了前者，
横向滚动条仍是原生样式 → 同样会占 gutter、落在框外。补齐：

- 原生滚动条隐藏规则同时覆盖 `.ant-table-body, .ant-table-content`；
- 滚动宿主探测 `getScrollHost()` 优先 `.ant-table-body`，否则 `.ant-table-content`；
  scroll 事件监听、thumb 测量/拖拽全部共用同一套逻辑，横/竖两个 thumb 按需渲染；
- 守卫补「content 宿主也要隐藏原生滚动条 + overlay 会出现」断言；e2e 新增
  `?hscroll=1` fixture（宽列 + 固定右列触发 `scroll.x='max-content'`）：
  原生隐藏 / 横向 thumb 在框内 / 拖动后 `scrollLeft>0`。

**验证（headful，旗舰案例 1080px 视口）**：`.ant-table-content` `scrollWidth 1443 > clientWidth 702`、
horizontal thumb `right ≤ 外框 right`、`bottom ≤ 外框 bottom`、原生 `scrollbar-width: none`，
拖动后 `scrollLeft=206`；截图确认横向滚动条位于表格框内底部、不再外挂。

---

## 16. 三站表格外观一致性审计（2026-12-10）

为避免「用户报一个修一个」，按同一套不变量对三站全量表格做了一次浏览器审计。

### 16.1 审计方法与不变量

**antd 站（es-pc）**：EsTable 页 6 组共 25 个演示 + Advanced 页 15 个演示，headful Chromium
（Windows 经典滚动条，gutter 真实存在；headless 的 overlay 滚动条测不到 gutter 问题）。
逐表断言：

1. 边框表必须存在根节点 `::after` 外框，1px 且宽度 = 表宽；
2. 无横向滚动时表头 `<table>` 右缘不得越出外框；
3. 滚动宿主（`.ant-table-body` / `.ant-table-content`）有溢出时必须：
   原生滚动条隐藏（`scrollbar-width:none`）+ 对应轴 overlay thumb 存在，且 thumb 不越出宿主/外框；
4. 最后一行 `td` 底边线、最后一列 `td` 右边线为 0（否则与外框叠 2px）；
5. 外框颜色 = antd 单元格边线色（`colorBorderSecondary`）；
6. 无 pageerror。

**三站同案例对比**（`docs-vue3`/EP、`eui-vue2`/EUI、`pc-antd`/ADV）：旗舰案例 + 分页演示，
比较「操作列按钮形态 / 外框 / 滚动条实现」：

| 项 | vue3（Element Plus） | vue2（Element UI） | antd（ADV） |
|---|---|---|---|
| 操作列按钮 | `el-button is-text`，透明底 + 语义色 | `el-button--text`，透明底 + 语义色 | `ant-btn-link`，透明底 + 语义色 |
| 外框 | el-table 边框 | el-table 边框 | 根节点 `::after` 1px（antd 自身外框是拆开画的） |
| 滚动条 | `el-scrollbar__bar` overlay（2 条） | `el-scrollbar__bar` overlay | 自绘 `.es-table-scrollbar__thumb` overlay |
| 表头/行线与外框 | 由 el-table 自身闭合 | 由 el-table 自身闭合 | 已对齐（15.5–15.8） |

### 16.2 结果

- antd 站 **40/40** 表格通过上述不变量（审计脚本另有 2 条为「非 EsTable 包装的裸 a-table」
  与「取样表头单元格无边框」的脚本误报，已排除）；
- 三站旗舰案例的操作列按钮、外框、滚动条行为一致；EP/EUI 用组件库自带 overlay 滚动条，
  ADV 用组件包自绘（因为 antd 没有 overlay 滚动条能力，且经典滚动条会破坏外框闭合）；
- 回归网：`check:antd-table-frame`（静态，adapter 规则 + 站点无旧补丁）、四包单测、
  antdv e2e 4 条（外框 / 空态铺满 / 纵向滚动 + 拖拽 / 横向滚动 + 拖拽）、vue3 空态 1 条。

### 16.3 复现方式

- 审计需 **headful** Chromium（`chromium.launch({ headless: false })`），headless 的 overlay
  滚动条 `gutter=0`，15.7 的 gutter 问题在 headless 下不可见；
- 三站 dev server：docs `51731`、es-eui `8080`、es-pc `3000+`；逐表取
  `getComputedStyle(root, '::after')`、滚动宿主 `scrollWidth/Height`、thumb rect 与
  `last td` 边线做断言即可复跑。

---

## 17. 缓存实例弹窗（cacheKey）关不掉 / 状态丢失复盘（2026-12-10）

### 17.1 现象

文档站「useDialog 高级弹窗 → 实例与定制 → 缓存实例（cacheKey）」：点弹窗内的「关闭」
关不掉（弹窗仍在），有控制台报错；即使关掉，重开后输入的内容也不在了。三站同源。

### 17.2 根因（两个独立缺陷，都在组件包的 use-dialog）

**缺陷 A：程序化实例缺少 `update:visible` 回写桥（vue3 / antdv）。**
`useDialog` 用 `createVNode + render` 手工挂载弹窗，没有父级 `v-model:visible`。而
`es-dialog` 的关闭链（configBtn 的 `close`、右上角 X、ESC、遮罩）只做
`emit('update:visible', false)`（vue3 的 `dialogVisible` getter 直接读
`props.visible`）——没人回写，`props.visible` 恒为 true：

- vue3：**关不掉**（getter 读 props，仍为 true）；
- antdv：内部 `dialogVisible` ref 会收起，但 `props.visible` 仍 true —— 下次以同
  cacheKey 打开时 `watch(props.visible)` 不触发，内部 ref 停在 false，**重开打不开**。

vue2 的 `initInstance` 早已有这条桥（`$on('update:visible', v => vm.visible = v)`），
所以三端症状不同但根因同族。修法：vue3/antdv 的 `initInstance` 在用户未显式传
`onUpdate:visible` 时，注入桥接监听，把 `update:visible` 写回 `component.props.visible`。

**缺陷 B：cacheKey 实例继承了 `destroyOnClose: true` 的工厂默认（三端）。**
`useDialog` 给普通弹窗定 `destroyOnClose: true`（关闭即销毁内容，符合「一次性弹窗」语义）。
cacheKey 分支原样沿用 → 关闭时内容被卸载，缓存实例只剩壳，重开重新挂载组件，
internal state（输入框内容）全丢。修法：cacheKey 分支把 `destroyOnClose` 缺省改为
**false**（缓存语义 = 关闭不销毁内容），用户显式传 `true` 时尊重；三端
`openCached`/mergedOptions 同步，`baseProps` 记录修正后的值，命中缓存时以它为底。

### 17.3 验证

- 线上文档站复现脚本（headless）：修复前 configBtn「关闭」后 `.el-dialog:visible = 1`；
  修复后 = 0，且重开输入值保留；ESC / 遮罩 / 自定义头部 X 四条关闭链路全部生效，无 pageerror。
- 三端单测各 +2：
  - 「组件自发关闭（emit update:visible false）必须真的收起，且能再次打开」；
  - 「缓存实例关闭不销毁内容：destroyOnClose 缺省 false（显式 true 尊重）」。
  vue3 733 / vue2 454 / antdv 780 全绿。
- e2e：`__tests__/e2e-runtime/tests/dialog-cache.spec.ts` 在真实文档站覆盖
  「关闭按钮 / ESC / X + 重开保留输入 + 无 pageerror」。
- 守卫：`check:type-exports` 的 `cacheKey` 能力登记不变（三端都已实现，本次是行为修正）。

### 17.4 排错记录（教训）

修复过程里用 PowerShell `Get-Content -Raw` + `WriteAllText` 批量替换 vue3/antdv 的
`use-dialog.ts`，把 UTF-8 中文注释读成 ANSI（mojibake）并破坏括号结构 → 测试 transform
失败。已用 `git checkout --` 恢复后改用编辑工具逐处修改。**涉及中文字符串/注释的源文件
不要用 PowerShell 默认编码做批量替换**（本仓此前也踩过 `Set-Content` 的同款坑）。

---

## 18. 三站全案例浏览器审计（2026-12-10）

用户要求：三站点所有案例逐个用自动化浏览器审查样式与交互，发现瑕疵逐个修复。
执行方式：三站各起 dev server，三个子代理并行穷举（只读源码、只写 `.tmp-audit/<site>/`），
逐页/逐分组/逐 demo 截图 + 真实点击（弹窗/抽屉/消息捕获后关闭），汇总后由主代理复核修复。

### 18.1 覆盖

| 站点 | 页面 | 分组 | demo/案例 | 点击 | 截图 |
|---|---|---|---|---|---|
| docs（Vue3 + EP） | 14 | — | 全量路由页 + 组件/高级演示 | — | 217 |
| es-pc（Vue3 + ADV） | 27 | 15 | 104 demo | 392 | 261 |
| es-eui（Vue2 + EUI） | — | — | 100 demo | 304 | — |

### 18.2 确认并修复的缺陷

1. **`/ai-gallery/purchase-approval` 整页白屏（三站，high）**
   - 现象：直接访问该 URL 白屏；pageerror `Cannot read properties of undefined (reading 'formItems')`；
     antdv 端还伴随 `useInjectMenu(...)` 为 undefined 的级联报错。
   - 根因：`purchase-approval` 在 manifest 里是 `host.kind: "custom"`（专属页 `/ai-generated`），
     **没有 schema**；三站 AiGallery 详情页却把所有 `entry` 都交给通用宿主 `ai-case-host`，
     EsCrudPage 拿到 undefined schema 渲染崩掉。
   - 修复：三站详情页按 host 分流 —— 仅 `host.kind === 'generic'` 渲染 `ai-case-host`；
     custom 案例渲染信息页 + 指向 `host.route` 的按钮；未知 id 仍走原有 empty。
   - 防回归：`check:ai-gallery-host-guard`（三站模板静态断言）+ e2e
     「画廊详情页按宿主分流」（custom → 信息页/链接；generic → 正常宿主；无 pageerror）。

2. **antdv 固定列场景 `minWidth` 列被压成几十 px（`/es-table#fixed`、`/es-crud-page`
   完整业务场景，medium）**
   - 现象：声明 `minWidth:200` 的「性别/爱好/特长」实测 51/37/37px，表头竖排单字、
     单元格只剩「-」；「创建日期」列被压到约 40px。
   - 根因：a-table 的列只有 `width`、**没有 `minWidth`**（ant-design-vue 4.x）；固定列会开
     `scroll.x='max-content'`（表宽=列宽和），只有 `minWidth` 的列没有宽度可依 → 被内容压缩。
   - 修复：`adaptedColumns` 在横向滚动模式（`hasFixedColumn`）下把 `minWidth` 落成 `width`；
     非滚动表保持 `minWidth` 语义不变。单测 +2（固定列转换 / 非滚动不变）。
   - 验证：`/es-table#fixed` 实测 邮箱/性别/爱好/特长 = 200px；`/es-crud-page` 创建日期 120px。

3. **es-eui 5 个 demo 用回调式 `validate((valid) => …)`（medium）**
   - 现象：点提交无反应；校验失败时 `Unhandled promise rejection: Error: EsForm validation failed`。
   - 根因：`EsForm.validate()` 三端都是 Promise 语义（通过 resolve / 不通过 reject，
     **没有回调参数**；eui 的 dev guide/quickstart 自己就写了这条），demo 仍按 Element UI
     旧回调风格写 → 回调永不执行。
   - 修复：`DialogNativeForm` / `CustomRender` / `DynamicRule` / `FormNested` / `Validation`
     改为 `.then(...).catch(...)`；`RechargeRecord` 的 `await validate()` 补 catch。
   - 防回归：`check:demo-validate-promise` 扫描三站源码禁止 `.validate((` 回调风格；
     eui 实机复验：空表单点提交出现「请检查表单填写 / 嵌套字段校验未通过」，无 pageerror。

### 18.3 复核后剔除的误报（规则）

- **表格/内容「溢出预览容器」**：固定列 / scroll.x 表的 `table` 元素本来宽于滚动视口
  （横向滚动容器内），不是布局缺陷；审计脚本初版未识别滚动宿主，产生大量 low 误报。
- **「点击无响应」**：`展开全部`（onMounted 已展开）/ 纯展示型 icon 按钮 /
  对静态 mock 点「查询/重置」（数据相同无 DOM 变化）均属预期。
- **eui 表单内嵌表格点击后行数变化**：删除=删行、提交=提示成功、重置=清空明细，均为 demo
  设计行为；首版用页面级 table 选择器误判。
- **`ERR_CONNECTION_TIMED_OUT`（外链头像 / GoatCounter）**：审计环境离线，非站点缺陷。
- **`/`、`/quickstart` 的 `useInjectMenu` 报错**：dev/HMR 冷启噪声，隔离复跑 0 复现。

### 18.4 审计方法沉淀

- 三站 dev：docs `51731`（源码模式）、es-pc `3016+`（消费 dist）、es-eui `8081`（webpack）；
- 逐页：`pageerror` + console error 采集 → 分组切换 → 逐 demo 截图 + 按钮点击 →
  覆盖层（dialog/message-box）捕获文案后 ESC/关闭 → 断言关键元素变化/宽高/滚动宿主；
- 页面级横向滚动、页头/列宽挤压、表头竖排单字是可机械判定的高价值样式信号；
- 「溢出预览容器」必须排除滚动容器内部元素，否则误报率极高。

### 18.5 补齐审计（2026-12-11）

上一轮遗留两个缺口，本轮补齐并修复新发现：

1. **docs 站全量 demo 已覆盖**：`advanced/*` 实为 3 个页面 ×（13+25+16）个分组案例，
   加上 components 5 页（es-form / es-table / es-crud-page / es-error-boundary / svg-icon），
   完整脚本跑完 **110 案例 / 24 分组 / 358 次点击**；`/components/es-dialog`、
   `/components/es-vxe-table` 是**不存在的路由**（dialog/vxe 在 advanced 下），不列入。
   新增 findings 26 条，复核全部为已知误报类（滚动容器内表格宽度、树已默认展开、
   装饰性 icon 按钮、外链超时），**无新缺陷**。
2. **画廊详情页 30 个（3 站 × 10 案例）全部复验**：7 个 generic 案例三站都正常渲染
   宿主（表格行 / 表单 / 按钮），3 个 custom 案例三站都显示专属页入口且不渲染通用宿主，
   0 pageerror。engine-lab 首轮「0 行」是选择器漏了 vxe 行（`.vxe-body--row` 50 行），误报。
3. **万行数据示例会冻结页面（es-pc `/advanced`，high）**
   - 现象：点「加载示例」后页面主线程冻结；2026-12-10 实测 **>10 分钟无响应**
     （Playwright 连 `evaluate` 都挂起）。原文案「渲染需短暂等待」不成立。
   - 根因：这几个 demo 把 1 万行（部分 50000）直接交给 a-table；a-table 没有虚拟滚动。
     更关键的是：它们传了 `v-model:pagination` 却没开 `options.localPagination`，
     组件不会切片 —— `displayDataSource` 返回全量 dataSource，a-table 一次渲染全部行；
     多选示例（1000 行 / pageSize 10）也因此**翻页完全失效、跨页勾选无意义**。
   - 修复：
     - `VirtualTable / Sort / CustomRender / RowStyle`：`localPagination: true` +
       `pageSize: 100`（1 万行仅在内存，按页渲染）；Sort 的排序处理仍对全量数据排序后切片；
     - `VirtualTableSelect`：`localPagination: true`（1000 行 / 每页 10 行，翻页与跨页勾选恢复）；
     - 文案改为「1 万行在内存 · 客户端分页（a-table 无虚拟滚动）」，并明说「单页渲染上万行
       会冻结页面；虚拟滚动请用 engine:'vxe'」；
     - 顺带修 antdv「固定列从第 0 列连续」告警：`createSnAdvColumn` 转发 `fixed`
       （`fixed:true → 'left'`），单测 +1。修复前 `/advanced` 排序+固定列示例每次加载都刷
       `Index 0 of columns missing fixed='left' prop`，且冻结列从第 1 列才生效。
   - 验证（es-pc 实机）：单示例加载 ~0.5s 渲染当前页；进阶 5 示例全部挂载 ~2.7s（模块已编译），
     无 pageerror/告警；排序点击后文案 `age 升序`；多选翻页行内容变化、每页 10 行；
   - 防回归：`check:pc-large-data-guard` —— 静态断言 `es-pc` 的 6 个 `VirtualTable*.vue`
     大数据 demo 必须 `localPagination: true`（请求模式除外），且文案不得再写
     「一次渲染 1 万 / 短暂等待」。

### 18.6 antd 表格「列被压扁且不出横向滚动条」（2026-12-11 报障）

**现象**：es-pc `/advanced`「主表点选 → 从表重查」两张表，订单号/客户列被压成竖排单字、
内容只剩「-」，容器明显装不下却没有横向滚动条；用户预期是列宽总和 > 表格总宽时自动横滚。

**根因（两层）**：
1. a-table 默认布局：列的 `width/minWidth` 只是「建议值」，总宽超过容器时浏览器按比例
   压缩列；**只有设置 `scroll.x` 时 antd 才切到固定列宽 + 横向滚动**。适配器此前只在
   `hasFixedColumn` 时设 `scroll.x='max-content'`，没有覆盖「无固定列但列宽和 > 容器」。
2. 覆盖性：即便加判定，antd 的异步数据/固定表头/列宽二次布局会把 `scrollWidth` 在
   `onUpdated` 与 `nextTick` **之后**才撑开（实测 row-approval 表 846→900），而父组件的
   `onUpdated` 不会因 antd 内部重渲染触发；`ResizeObserver` 只看盒尺寸（固定高度下表体
   高度不变）也不触发 → 横向 overlay 滚动条一直不出现（手动 resize 才出现）。

**修复**：
- 运行时量容器宽 `tableContainerWidth`（`measureScrollbar` 更新），计算列宽和
  `columnWidthSum`（含分组表头展开、跳过 selection/expand/hidCol、合成序号列、操作列按
  `btns*70+20`、弹性列按 80 = Element Plus 默认 min-width）；
- `isColumnOverflow = 列宽和 > 容器宽`：无固定列且溢出时 `scroll.x = 列宽和`；
- 溢出/固定列模式下 `applyFixedColumnWidths` 把 minWidth 落成 width、弹性列补默认宽，
  让列保持声明宽度而不被压缩；
- 组件根挂 `MutationObserver`（childList/subtree/characterData/style-class，rAF 合并），
  antd 内部二次布局后补测，横向滚动条不再依赖手动 resize；
- overlay 横向 thumb 自动出现、可拖动（复用 15.8 的 thumb 机制）。

**验证**：报障 Demo 两表 `scrollWidth > clientWidth`、列宽 140/110/64/110/90/80 与
110/… 全部落地、overlay thumb 可拖（scrollLeft 0→193）；`/es-table`、`/es-crud-page`、
`/es-dialog`、`/es-vxe-table`、`/advanced` 全表回归：0 个挤压表、仅溢出表出现滚动条、
0 页面级横向滚动；单测 +3（溢出判定/不溢出保持 minWidth/固定列不变）、e2e 新增
「无固定列 + 列宽和 > 容器 → 自动横滚且列不被压扁」（fixture `?lib=antdv&overflow=1`）。

### 18.7 antd 全屏弹窗定位/铺满修复（2026-12-11 两次反馈）

**现象①**：`/es-dialog` 点「全屏弹窗」后，弹窗只贴在视口**最底部**（一张 90px 高的白条）。
**现象②**：修完定位后弹窗正确置顶铺宽，但**底部没有铺满**：头部+正文+底部按钮只占顶部
约 280px，下方仍是遮罩。

**根因（三层）**：
1. 全屏实现用 `width:100vw` + `.ant-modal-content{height:100vh}`；antd modal wrap 是
   `position:fixed; overflow:auto`，**Windows 经典滚动条**让 wrap 的 `clientW/H` 比
   100vw/100vh 小 → wrap 先出横滚、再出纵滚（scrollHeight 1996 = ::before 995 + modal 1001）；
2. antd centered 用 `::before{height:100%}` + `.ant-modal{display:inline-block; vertical-align:middle}`；
   modal 高度 ≥ wrap 内容高时，inline-block 基线布局把满高 modal **推到容器底部**；
3. `.ant-modal-body` 写死 `height: viewH(innerHeight-135)`，进一步把 wrap 撑出滚动条；
   且 antd 4.x（vc-dialog）在 `.ant-modal` 与 `.ant-modal-content` 之间还有一层**无类名
   panel div（height:auto）**，只给 content 设 `height:100%` 会按 auto 解析 → 底部不铺满。

**修复**：
- 全屏 wrap `overflow:hidden`（全屏绝不允许 wrap 自己滚动）；
- `.ant-modal` 改 `position:absolute; top/left:0; width/max-width:100%; height:100%`，
  并 `display:flex; flex-direction:column`；
- 补 `.ant-modal > div`（panel 层）`height:100%; display:flex; flex-direction:column; min-height:0`，
  `.ant-modal-content` `height:100%; flex:1; min-height:0`，`.ant-modal-body` `flex:1; overflow:auto`；
- hostBindings：全屏宽度用 `'100%'`（不用 100vw）、全屏时关闭 `centered`；
- `initDialogHeight`：全屏不再写死 body 高度（交给 flex）。

**验证**：headful Chromium（Windows 经典滚动条，用户同环境）实测全屏：wrap
`clientH=scrollH=1001`、`overflow:hidden`，modal/content `1001×1652 @ y=0`，body 893、
footer 贴底 957；退出全屏回到窗口态居中、再进全屏仍铺满；normal/限高/可拖拽弹窗不受影响。
e2e 新增「全屏弹窗：铺满 wrap 且 wrap 无内部滚动条」（fixture `?lib=antdv&dialog=1`，
含动画结束等待），antdv-table **14/14**；静态守卫 `check:antd-dialog-fullscreen`
钉死「100% 铺满 + 无 100vh/100vw + panel 高度链 + 全屏关闭 centered」，consistency 157/157。

### 18.8 查询表单与表格之间的异常留白（2026-12-14 报障）

**现象**：antd 站 `/advanced`「完整后台管理页」（查询表单槽 + `heightType:'height'` 表格）
查询按钮行与表头之间出现 ~70px 空白；表格本身高度也偏矮（body 347 而非 369）。

**根因**：`use-table-resize` 的高度算式要扣掉「头部槽 + 分页器 + 表头」的**实测高度**：
`scroll.y = tabHeight − headBar − pagination − tableHeader`。首次测量发生在 antd
`size=small` 等样式落地前的中间态：表头被量成 61px（实际 39px），算式多扣 22px；
而表头/分页器当时**没有被 ResizeObserver 观察**（只观察了容器父级与头部槽），数值稳定后
不会重算 → `.table_containers` 的 `justify-content: space-between` 把多出的空间平均
塞到「头部槽 ↔ 表格」之间，表现为大块留白。

**修复**（`packages/adapter-antdv/src/composables/use-table-resize.ts`）：
- `observeParts()` 观察所有参与算式的元素：容器、容器父级、头部槽、**分页器**、
  **表头**（`.ant-table-header` / `thead`）；表头/分页被 antd 重建时每轮 RO 回调重挂；
- 首帧后再用 `requestAnimationFrame(() => resizeObservers())` 补量一次，避开样式落地
  前的中间态；值未变时 `tableHeight` 不写 ref，不会自激。

**验证**：AdminPage 实测 `scroll.y` 347→**369**（=520−67−45−39），插槽 bottom 与
表格 wrapper top 间距 **0px**（修复前 23px，用户更宽视口下更大），插槽+表头+body+分页
正好铺满 520 容器；普通/空态/滚动表格回归不受影响。e2e 新增「查询插槽 + 固定高度：
表格紧贴插槽且高度按实测表头扣减」（fixture `?lib=antdv&slot=1`），断言 gap <3px 且
body 高度 = 容器−插槽−分页−表头（±2px）；并扩展 `check:antd-table-frame` 静态守卫
（必须观察表头/分页 + rAF 补测）。
