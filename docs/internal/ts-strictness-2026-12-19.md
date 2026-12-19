# TypeScript 严格性基线（2026-12-19，P2 质量收口）

## 状态
已接受；`@es-plus/vue2` 本轮启用 `strict: true`；`@es-plus/vue3` 暂缓（余 5 个 strict 错误，已列清单）。

## 基线（实测）
| 范围 | strict | 证据/备注 |
|---|---|---|
| `@es-plus/core` | ✅ true | `tsc -p packages/core/tsconfig.json --noEmit --strict` 0 错 |
| `@es-plus/shared` | ✅ true | 同上，0 错 |
| `@es-plus/cli` | ✅ true | 原已开启 |
| `@es-plus/mcp-server` | ✅ true | 原已开启 |
| `@es-plus/adapter-antdv` | ✅ true | 原已开启 |
| `create-es-plus`（含 3 个模板） | ✅ true | 原已开启 |
| `es-plus-docs` | ✅ true | 站点 tsconfig 原已开启 |
| `@es-plus/vue2` | ✅ **本轮开启** | 见下 |
| `@es-plus/vue3` | ❌ false（noImplicitAny + strictNullChecks 已开） | 余 5 个 strict 错误 |

## vue2 开启过程
- `packages/vue2/tsconfig.json`：`strict: false`（加 `noImplicitAny` / `strictNullChecks`）→ `strict: true`。
- `vue-tsc --noEmit -p tsconfig.build.json` 暴露 **1 个** strict 错误：`render-dom-tb.ts` 的 `render` prop 声明为 `(...args: unknown[]) => unknown`，而列配置的真实签名是 `(h: RenderFn, ctx: {...}) => unknown`；strictFunctionTypes 下 `unknown` 不可赋给 `RenderFn`。
- 修复：prop 声明按真实调用形态改为 `(...args: any[]) => unknown`（调用处仍传 `h` 与 `{ value, row, index }`），不改运行时行为。
- 验证：`npm run typecheck --workspace @es-plus/vue2` ✅；`npm run build --workspace @es-plus/vue2` ✅；`npm test --workspace @es-plus/vue2` **29 文件 / 480 测试** ✅；`tsc -p packages/vue2/tsconfig.json --noEmit --strict` 0 错。

## vue3 暂缓清单（5 个 strict 错误）
1. `packages/vue3/src/components/es-dialog/src/use-dialog.ts:148` — TS2394 重载签名与实现签名不兼容；
2. `packages/vue3/src/components/es-table/src/engines/use-column-adapter.ts:178` — checkbox handler 参数 `boolean` vs `CheckboxValueType`；
3. 同上 `:186` — 同类；
4. `packages/vue3/src/composables/use-form-inputs.ts:439` — render 回调 `({file}) => VNode` 不兼容 `(...args: unknown[]) => VNode`；
5. `packages/vue3/src/composables/use-form-request.ts:64` — `FormItemOption` 在 `vue3/src/types` 与 `core/build/types` 之间 `isHidden` 形状漂移。
- 这些是**类型层**问题（其中 1/5 涉及重载/core 类型漂移），修它们会动公共类型或运行时重载，不适合混在纯配置批次；列入下一批（建议先在 vue3 内用 `strict` 临时跑修 5 项，再切 tsconfig）。
- 当前 vue3 仍保留 `noImplicitAny` + `strictNullChecks`（大部分 strict 收益已在），未启用 strictFunctionTypes / strictPropertyInitialization / useUnknownInCatchVariables。

## 其他同批清理
- `.changeset/config.json` 的 `ignore: ["es-plus-ui"]` 是已不存在的遗留包（`es-plus-ui` 目录早已移除），删除；ignore 现为空。
- 新代码/新包默认 strict；CI 的 `typecheck` 已覆盖各包。

## 未做/后续
- vue3 strict（5 项）；`tsconfig.build` 与 `tsconfig` 的 strict 继承一致性复核；`noUncheckedIndexedAccess` / `exactOptionalPropertyTypes` 暂不评估。
