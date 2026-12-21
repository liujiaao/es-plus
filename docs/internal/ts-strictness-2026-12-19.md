# TypeScript 严格性基线（2026-12-19，P2 质量收口）

## 状态
已接受并落地：**`@es-plus/vue2` 与 `@es-plus/vue3` 本轮先后启用 `strict: true`**；所有 8 个可发布包 + 三个站点（站点本身 strict）现均为严格模式。

## 基线（实测）
| 范围 | strict | 验证 |
|---|---|---|
| `@es-plus/core` | ✅ true（原已开） | `tsc --noEmit --strict` 0 错 |
| `@es-plus/shared` | ✅ true（原已开） | 0 错 |
| `@es-plus/cli` / `@es-plus/mcp-server` / `@es-plus/adapter-antdv` / `create-es-plus`（含 3 模板） | ✅ true（原已开） | CI typecheck |
| `es-plus-docs` | ✅ true（原已开） | CI docs build/typecheck |
| `@es-plus/vue2` | ✅ **本轮开启** | `vue-tsc -p tsconfig.build.json`、build、**480 tests** 通过 |
| `@es-plus/vue3` | ✅ **本轮开启** | `vue-tsc -p tsconfig.build.json`、build、**770 tests** 通过（`tsc --strict` 0 错） |

## vue2（1 处修复）
- `render-dom-tb.ts` 的 `render` prop 声明原为 `(...args: unknown[]) => unknown`；列配置真实签名是 `(h: RenderFn, ctx: {...}) => unknown`，strictFunctionTypes 下 `unknown` 不可赋给 `RenderFn`。
- 修复：prop 按真实调用形态声明 `(...args: any[]) => unknown`；调用处仍传 `h` 与 `{ value, row, index }`，运行时不变。

## vue3（5 项 strict 错误 + tsconfig.build 暴露的 3 项）
| 位置 | 问题 | 处理 |
|---|---|---|
| `use-dialog.ts` 重载 | 实现签名缺显式返回类型；`destroyCurrent` 以 `as any` 挂载，显式返回 `DialogCallable` 后报缺属性 | 实现显式返回 `DialogCallable`；两分支统一 `callable.close/destroy/destroyCurrent`（不再 `as any` 挂属性） |
| `use-column-adapter.ts:178/186` | `onUpdate:modelValue` 实际参数 `CheckboxValueType`（boolean/string/number），handler 只声明 `boolean` | 改 `(val: unknown) => options.onSelectRow/All(..., Boolean(val))`（布尔语义不变） |
| `use-form-inputs.ts:439` | `#file` 插槽类型为 `(...args: unknown[]) => VNode` | 参数收窄为 `unknown` 解构 `{ file }` 并 `as typeof slots.file` |
| `use-form-request.ts:64` | vue3 `FormItemOption` 与 `core/build/types` 的 `isHidden` 历史漂移 | 跨边界显式 `as any`；运行时结构一致，类型统一列入后续 |
| `es-form.vue:351/488/930`（仅 tsconfig.build/vue-tsc 报） | core/vue3 `FormItemOption` 漂移（2 处）；ElCollapse `onUpdate:modelValue` 参数更宽 | 前两处 `as any` 跨边界；collapse 改 `(v: unknown)` + `as string[]`，分支逻辑不变 |

- 说明：`use-form-request.ts` 与 `es-form.vue` 的 `FormItemOption` 漂移是**历史类型分叉**，不是本轮引入；严格模式下用显式边界 cast 收口，运行时未改。统一两份 `FormItemOption` 需要动 core 公共类型，留待后续。
- 测试：首次全量 vue3 有一个 `actions-detail-parity` 失败，单独与复跑均通过（与本次改动无关的并发时序抖动）；最终 **55 文件 / 770 测试**全过。若 CI 再现，应单独排查该用例的并发隔离。

## 其他同批清理
- `.changeset/config.json` 的 `ignore: ["es-plus-ui"]` 对应已不存在的遗留包，删除；ignore 现为空。
- 新代码/新包默认 strict；CI `typecheck` 覆盖各包 `tsconfig.build`。

## 未做/后续
- `noUncheckedIndexedAccess` / `exactOptionalPropertyTypes` 暂不评估（会大面积改动既有代码，收益/噪音比待测）。
- ~~统一 `FormItemOption`~~（2026-12-20 已落地，见上）。
- 对 `actions-detail-parity` 的并发稳定性做一次复现/隔离评估。

## 追加进展（2026-12-20）

- **`FormItemOption` 已统一为 core 单源（落地）**：
  - vue3 的 `packages/vue3/src/types/index.ts` 不再维护 30 字段副本，改为：
    `import type { FormItemOption as CoreFormItemOption } from '@es-plus/core'` + `export type FormItemOption = CoreFormItemOption`。
  - 去掉 `use-form-request.ts` / `es-form.vue` 的 3 处跨边界 `as any`；`vue-tsc`、build、**770 tests** 通过。
  - 守卫同步升级（均为通用能力，不是特例绕过）：`check-type-exports` 识别「从 core 导入并改名再导出」的别名 → 走 viaCore；`check-option-shape` 的 `expectRef` 对 core 别名放行（形状由 core 断言）；`check-site-api-drift` 的 `typeEntries` 对 core 别名解析到 core 同名 interface。
  - `npm run bundle-types --workspace @es-plus/mcp-server` 重新生成 `packages/mcp-server/bundled/*.d.ts`（源变化后必须重跑）；consistency **201/201**。
  - 注：这是公开类型的统一（vue3 `FormItemOption` 即 core 的同一类型），按 **patch** 记入 vue3；若下游依赖旧 vue3 独有的类型细节（如 `render` 的 VNode|string 变体）需在发布说明提示。
- **`noUncheckedIndexedAccess`（2026-12-21 更新）**：**`@es-plus/vue3` 已启用**（修 7 处：es-form 分组 `groups[0]!` / `groups[current]!` / item 存在性守卫、column-item `parts[i]` 收窄、vxe-engine `s[0]` 收窄、`#file` 插槽 `NonNullable`；typecheck/build/**770 tests** 通过）。**未启用**：core `tsc` **156** 错、shared **150** 错、vue2 `vue-tsc` **18** 错（`vue-tsc` 会检查模板/JSX，不能只看 `tsc`）；待后续清理。
- **`actions-detail-parity` 并发隔离（2026-12-21）**：临时生成目录由固定 `.tmp-actions-detail` 改为按进程 `.tmp-actions-detail-<pid>`（`basename` 拼动态 import 路径），消除并发/重跑共享目录与模块缓存；单独连跑 3 次均通过（每次 1 test），全量 770 通过；CI 全量下若再偶发，再加 retry 或显式等待。

## 追加尝试（2026-12-20，已回退）
- **`FormItemOption` 统一（尝试 1）**：把 vue3 的 `isHidden` 函数第三参从 Element Plus `FormProps` 改为与 core/vue2 一致的 `unknown`（并去掉 `use-form-request`/`es-form` 的跨边界 `as any`）。结果：`vue-tsc` 仍报 3 处 —— `FormItemOption` 的 `isHidden` 函数参数里 `item` 互指 core/vue3 两端类型，递归结构仍不相等（还涉及 `render`/其它字段的类型别名差异）。**已回退**（保留原 `FormProps` 与 3 处边界 cast；strict 仍通过）。
  - 结论：真正的统一需要让 vue3 **复用 core 的 `FormItemOption`**（或抽出 `@es-plus/shared` 的类型层），而不是只对齐一个字段；这会影响三端公开类型，需单独评估/可能 minor。
- **`noUncheckedIndexedAccess` 测量**：`tsc` 下 core **156** 错、shared **150** 错；vue3 `tsc` 1 错但 `vue-tsc -p tsconfig.build.json` 6+ 处（es-form 分组可能 undefined ×2、formItem 派生类型、column-item 字符串索引、vxe-engine 可能 undefined）。**未启用**；先处理 core/shared 的索引访问（或先只在无错误的新代码启用），vue3 的 6 处可随 `FormItemOption` 统一一起做。
- **`actions-detail-parity`**：本轮未再复现全量失败；仍保留「首跑失败/复跑通过」记录，建议在 CI 出现时再隔离（或把该 spec 的共享状态显式 reset）。
