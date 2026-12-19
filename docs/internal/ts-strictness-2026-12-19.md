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
- 统一 `FormItemOption`（core ↔ vue3/renderers）以去掉本轮的类型边界 `as any`。
- 对 `actions-detail-parity` 的并发稳定性做一次复现/隔离评估。
