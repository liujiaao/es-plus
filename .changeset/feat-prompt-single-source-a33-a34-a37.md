---
"@es-plus/shared": minor
---

A33 / A34 / A37：formtype 教学单源化、few-shot 指纹写进 prompt、补反例。

## A33：`formtype` 的教学与 schema `.describe()` 现在来自**同一份单源**

- 新增 `packages/shared/src/teaching/form-controls.ts`：
  - `FORM_CONTROL_RULES`（16 条决策规则，含 Radio / Checkbox，比原来两边各自的清单更全）；
  - `formControlTeachingLines()` —— prompt 逐条渲染（长文教学）；
  - `FORM_TYPE_DESCRIBE` —— 同一组规则的**短标签投影**，给 schema `formtype.describe()`。
- prompt 的 11 条手写清单换成 `...formControlTeachingLines()`；
- `structured-config.schema.ts` 的 `formtype.describe()` 改为引用 `FORM_TYPE_DESCRIBE`
  （删掉 638 字符的手写第二份清单）。

**为什么 schema 侧是投影而不是全文**：`formtype.describe()` 会进 19 个工具的 inputSchema，
全文搬过去实测让 `tools/list` total 涨 5.3 KB（generate_crud 一项就 +5.3 KB）、直接超预算。
短标签投影 414 字符，单源不变、体积回落：full 档 **344.7 KB / 348 KB 预算**（front-door 23.5/26）。

## A34：三类**真实 miss 形态**的反例

prompt 新增 `Anti-patterns` 段（每条都给「为什么错 + ✅ 正确做法」），取自本次跑批的 misses：

1. 把 `tableOptions.*` 写到顶层（`configTableOut` / `engine` / `editConfig`）→ 被 unknown-keys 拒绝；
2. `isHidden` / `reactions` 拿下拉 **label** 当分支依据（真实后端存的是 value，条件永不成立）；
3. 把 `position` 写到 `toolbarBtns`（只有 `tableBtns` 认 left/right）。

## A37：few-shot 版本 + 条数 + 指纹写进 prompt 头部

- 新增 `packages/shared/src/teaching/few-shot-meta.ts`：`FEW_SHOT_VERSION`、
  `fnv1aHex8`（纯 JS FNV-1a —— 不能用 `node:crypto`，`@es-plus/shared` 会被浏览器打包）、
  `fewShotFingerprint(entries)`、`fewShotMetaLine(meta)`。
- `buildNlToConfigSystemPrompt()` 第一行即：
  `Few-shot set: version=v1, examples=29, fingerprint=1c181335 (metadata for hosts and the accuracy eval — do not paraphrase this line into the output).`
- 与 artifact 的 `promptFingerprint` 互为印证：内容变 → 版本/指纹一起变，宿主日志里直接可见。

## 验证（新增 `check:prompt-teaching`，进一致性链）

`scripts/eval/prompt-teaching.test.mjs`（离线，无需 key）：

- A37：头部元信息存在、条数与 `NL_TO_CONFIG_FEWSHOT` 一致、指纹等于重算值；
  同输入稳定、改一个字符即变；元信息行不得混进 few-shot 内容（防指纹自引用）；
- A34：`Anti-patterns` 段存在、≥3 条、每条都带 ✅ 正确做法；
- A33：prompt 含全部教学行；`FORM_TYPE_DESCRIBE` 覆盖所有可投影规则；schema 与 prompt
  都从 `teaching/form-controls` 取（静态断言，防止又长出第二份手写清单）。

## 连带修正（守卫逼出来的，都是真问题）

- `check:crud-fairness` 的证据表：多轮语料的更正文案要落在守卫的保守措辞表内
  （「表格上方右侧」「每行的操作列」）——**补措辞而不是放宽正则**；
- `check:doc-numbers`：允许小数体积（`344.7 KB` 是实测值，旧正则只认整数会误判「文案被改写」）；
- README / README.en 的语料计数（227→239、heldout 203→215）与 tools/list 体积（347→344.7 KB）；
- `tools/list` 快照与 `formatDescribe` 预算重生成。
