# Vue 2 支持策略 ADR（2026-12-19，P1-3）

## 状态
已接受（决策 D4 落地）；不改变 2.1.0 已发布能力，不新增 2.6 运行时依赖。

## 背景
- Vue 2 已 EOL（2023-12-31）；es-eui 当前钉在 **Vue 2.6.14 + Element UI 2.15**。
- 审计（2026-12-18/19）确认两条线：
  - **A（升级）**：把 es-eui 升到 Vue 2.7，换取原生 Composition API、去掉 `@vue/composition-api` polyfill；
  - **C（映射）**：2.6 生成物通过 `vue$` → `@es-plus/vue2/vue26` 构建映射 + `typescript:false` 运行，不升级运行时。
- 2.1.0 已发布 `@es-plus/vue2@1.7.0`：手写 Options API 运行时同时支持 2.6/2.7；生成物（整页 CRUD/片段/组合页）是 2.7 形状；C 映射版已在 es-eui `/demos/composition` 真跑。

## 决策
1. **冻结 A**：本轮/2.2 不把 es-eui 升到 Vue 2.7；不维护 2.6/2.7 双构建。Vue 2.7 仍是推荐线；2.6 保留为「回归锚点」。
2. **C 是 2.6 生成物的唯一契约**：
   - 构建期 `vue$` → `@es-plus/vue2/vue26`（默认导出真实 Vue 运行时；命名导出 `defineComponent/ref/reactive/computed/...` 取自 `@vue/composition-api`，2.6 下模块求值即安装 polyfill）；
   - 生成时 `typescript:false`（或宿主自备 TS loader）；不要只删 `lang="ts"`；
   - 适用边界：`@es-plus/vue2` 手写 Options API 运行时直接支持 2.6/2.7；**生成器产物**在 2.6 上必须走 C。
3. **契约以测试与守卫固定**，不靠文档自证：
   - 单测：`packages/vue2/__tests__/vue26-shim.spec.ts`（8 测）、`vue26-shim-26-branch.spec.ts`（2 测）、`vue26-import-order.spec.ts`（1 测）、`vue-compat.spec.ts`（18 测）；`exports` 子路径导出；
   - 运行时/e2e：`__tests__/e2e-runtime/tests/vue2-crud.spec.ts`、`vue2-fragments.spec.ts`、`vue2-order-ops.spec.ts` 与 `vue2` project；
   - 子站：es-eui `/demos/composition` 的 C 映射运行（`subsites.spec.ts`）；
   - 能力台账：`composition-three-end` 保持 **partial**（2.6 需 C 映射；as-is `not-runnable-as-is`），不得写成 verified 全绿。
4. **公开边界如实**：`/guide/vue2` 的「生成产物在 Vue 2.6 上运行（C 映射）」、`/guide/vue2-eol` 的 EOL/替代建议、es-eui 页脚 light-only 与 EOL 说明保持一致。

## 非目标 / 未验证
- **Vite 5 + Vue 2.6** 组合未验证（C 跑在 webpack 4/es-eui 上；Vite 5 的 Vue 2 插件生态另论）。
- `<script>` UMD / 无构建的 Vue 2.6 不是支持路径；`@es-plus/vue2` 的 dist 只承诺 2.7 形状的生成物 + C 映射。
- 不承诺 2.6 上的 SSR / 新特性；Element UI 无虚拟滚动/深色模式，按 `/guide/vue2`「不支持」表为准。
- A 若因安全/维护成本重启，需要单独变更单、es-eui 全量 e2e 与 benchmark 刷新，不在 P1 内顺手做。

## 验证（本轮复跑）
- `npm test --workspace @es-plus/vue2`：全部通过（含上述 shim/compat 用例）。
- `npm run test:e2e:runtime -- --project=vue2`（CI E2E 已覆盖）。
- 守卫：`check:capability-ledger`、`check:version-matrix`、`check:doc-numbers`、`check:site-claims`。

## 复审触发条件
- Vue 2.6 安全漏洞/Element UI 维护阻断；用户对 2.6 生成物需求增长；Vite 5 成为主路径；或 2.7 升级成本被证明低于 C 文档/测试维护成本。
