# ES-Plus Vue2 组合兼容改造与 Vue 2.6 支持 — 独立评审（2026-12-18）

> 评审基线：`HEAD 8446b745`（P1 预览 v2 已获用户审批）。评审过程未改仓库源码；实验工程与证据在本地 `.tmp-eval/vue2-review/`（spike/、evidence/，被 .gitignore 忽略，不随本报告入库）。本报告为评审结论与建议，代码修复（P0/P1）待用户拍板后另起改动。

## 0. 一页结论（给决策者）

- **当前 `not-runnable-as-is` 成立，但原因不止「片段 from 'vue' / ref 不解包」**。实测最先挡住 es-eui 的是生成片段的 `<script lang="ts">`（es-eui 无 TS 管线，2.6 与 2.7 都先在构建期挂）；JS 化后是 `defineComponent` 等命名导出在 Vue 2.6 的 `vue` 中不存在（构建只 warning、运行时白屏）；此外 **@4 生成的 Vue2 `Page.vue` 漏了 `components` 注册**（Options API 下子组件全退化成未知标签，**升级 2.7 也一样坏**）。
- **真 2.6 可跑已实测**：Vue 2.6.14 + @vue/composition-api 1.7.2 + Element UI + 真实 `@es-plus/vue2`，同时满足 (a) `typescript:false`、(b) 构建期 `vue$` → shim（default 真 Vue + 命名导出 composition-api）、(c) 修 `Page.vue` 的 `components` 后，OrderOps 生成页的取数/查询/刷新图表/编辑弹窗/guard/确定→PUT+刷新/图表事件全部通过；2.7.16 在 (a)+(c) 下同样通过。**不需要改生成器导入形状，不需要改 useComposition（生成页不用它）。**
- **「Vue 2.6 支持」目前只等于 `@es-plus/vue2` 运行时 + 手写 Options API**；所有 Vue2 生成产物（整页 CRUD/片段/组合）都是 Vue 2.7 形状 + 默认 TS；仓库现有 Vue2 e2e 全跑 2.7.16，唯一 2.6 测试是 mock。文档只把「组合」标 2.6 不可运行会误导，需要统一精确口径（见 §5 表）。
- **推荐路径**：
  - **现在做（P0，约 2–3 人日）**：保留 es-eui 2.6 不升级；修 `components` 注册、TS 契约（JS 宿主 `typescript:false` 或 TS loader + warning/文档）、`generate_composition` 的 target 继承；统一 compat/文档/能力地图/README/es-eui 首页口径；补「Vue 2.7 生成页真挂载」e2e + 静态守卫。
  - **下一步（P1，推荐 C，约 3–5 人日，需用户确认是否承诺「2.6 也能跑生成物/组合」）**：host 映射（shim）作为受支持的 2.6 路径：`@es-plus/vue2/vue26` 或文档化 alias + `typescript:false` + `useComposition.isRef`/plain handle；在 es-eui（保持 2.6）做映射版组合演示，复用 `subsite-eui` 作真 2.6 回归；compat 改为 as-is 不可运行 / with-mapping 实测可运行。**不做 B（生成器双形状，3.5–7 人日 + 长期双份维护）。**
  - **备选 A（4.5–9 人日，不解决 2.6）**：es-eui 升 Vue 2.7 + 44 个 examples 改 import + TS 管线 + 全站回归；仅当决定告别 2.6 / 第三站必须升级时做。
  - **若暂不承诺 2.6 生成物（D，1–2.5 人日）**：至少按 P0 修 bug + 改口径 + 加守卫，不能原样保留。
- **需用户决策**：① 是否承诺 2.6 跑生成产物/组合（C 或 D）；② es-eui 是否升 2.7（A）；③ TS 契约（默认 TS vs 改默认/加 warning）；④ `@es-plus/vue2` 与 composition-api 依赖策略；⑤ 是否批准因 `components` 修复导致的重生成/指纹变化（`693fe1a8ab111774` 等）。

---

- 评审对象：`@es-plus/vue2`（1.6.1）、`es-eui`（Vue 2.6.14 + @vue/composition-api 1.7.2 + Element UI 2.15.14）、`generate_composition` / composition@4 / `useComposition` 的 Vue 2 产物。
- 基线：`HEAD 8446b745`（评审开始时工作区干净；本次评审**未改仓库源码**，未 commit、未 `--bless`、未改 `package.json`/依赖）。
- **并行改动提醒**：评审后半段有其他协作者在同一工作区改仓库（`git status` 出现 docs/why-es-plus.md、comparison.md、capability-map.json、es-eui 等 ~100 个文件改动，非本评审产生）。本报告的文件:行与「现状」描述以 **HEAD 8446b745 + 评审时读到的内容** 为准；当前 worktree 中部分文档已在并行修正（例：`docs/why-es-plus.md` 当前已出现 Vue 2 边界段；`comparison.md` 已把「2.6 兼容」写成「评审中」），引用行号可能漂移；落地前请以最终工作区复核。本评审未触碰这些文件。
- 产出范围：仅 `.tmp-eval/vue2-review/**`。临时工程在 `spike/`，证据在 `evidence/`，独立端口 51852。
- 结论口径：**实测** = 本次在仓库已有依赖树上真实构建/挂载/交互；**源码** = 只读代码推断；**未验证** = 明确标出。

---

## TL;DR

1. `docs/demos/composition/compat.json` 的 `not-runnable-as-is` **结论成立**，但它写的原因链**不完整且会误导改造范围**。在 es-eui 同样的工具链（vue-cli 5 / webpack 5 / vue-loader-v15 / Vue 2.6.14）里，实际阻塞按出现顺序是：
   1. **`<script lang="ts">`**：生成片段默认 `typescript:true`，es-eui 没有 TS loader/`typescript`，构建直接报 `Module parse failed: The keyword 'interface' is reserved`（`filters.vue`、`edit.vue`）。`orders.vue` 的 `ref<any>(null)` 若只粗暴去掉 `lang="ts"` 会被当成 JS 比较表达式，**静默变成 `false`**，比报错更危险。
   2. **`import { defineComponent, reactive, ref, computed } from 'vue'`**：Vue 2.6 的 `vue` 包不导出这些（Node 实测全为 `undefined`）。webpack 5 只发 warning，构建仍 "DONE"；运行时 `TypeError: (0, i.defineComponent) is not a function`，整页白屏。
   3. **生成的 `Page.vue` 没有 `components` 注册**：`v4Vue2PageCode` 只 import 了 `Filters/Orders/Edit/HostChart`，Options API 不会自动注册，子组件全部退化为 `<filters>/<orders>/<edit>/<hostchart>` 未知元素；即使导入映射正确也只渲染出 tabs。**这个 bug 在 Vue 2.7.16 下同样存在**——所以「升级 2.7 就能跑」也不成立。旧的 @3 发射器反而有 `components:`（`composition.ts:790`），@4 是回归。
   4. **手写页 `useComposition` 不解包 composition-api 的 ref**：真实 `ref` 是 `Object.seal` 的 `RefImpl`，只有 `value`、没有 `__v_isRef`（`isRef` 靠 `instanceof`），且封死后**补不了** `__v_isRef`。实测 `refreshCalls=0`；Vue 2.7 原生 ref 为 `1`；传 plain handle 为 `1`。
2. **技术可行性已实测（不是只看文档）**：Vue 2.6.14 + composition-api 1.7.2 + Element UI 2.15.14 + 真实 `@es-plus/vue2` dist，在同时满足三件事时，**同一份 OrderOps 生成页可以真实交互**（Playwright 实测：初始取数、查询→reload、行按钮刷新图表→HostChart.refresh、编辑行→弹窗（guard 放行）、处理中行→guard 拦截、确定→校验+PUT+关闭+onSuccess→表格 refresh、图表 emit→页面事件、`:visible.sync` 关弹窗、`computed configBtn` 均通过）：
   - (a) 片段/页用 `typescript:false`（或宿主配 TS loader）；
   - (b) 构建期 `vue$` 映射到 shim（默认导出真 Vue，命名导出 `defineComponent/ref/reactive/computed/...` 取自 `@vue/composition-api`）；
   - (c) 修 `Page.vue` 的 `components` 注册。
   Vue 2.7.16 在 (a)+(c) 下同样全部通过（原生 `vue` 导出，无需 shim）。**B/C 可行，但不是「只改 import」**。
3. **更大的口径问题**：Vue 2 的**生成产物**（不只组合；整页 CRUD、片段同样是）都是 **Vue 2.7 形状 + 默认 TS**（`structured-generator.ts:1452,1476-1478`、`fragment-generator.ts:173,606,1109`、`composition-v4-emit.ts:285,349-354`）。仓库所有 Vue 2 e2e 跑的是 **Vue 2.7.16**（`__tests__/e2e/fixtures/vue2-fresh/package.json`、`__tests__/e2e-runtime/vue2/vite.config.ts:17-27`、fixture 产物 `vue2/src/fragments/form-01.vue:5-7`）；唯一「2.6 测试」是 mock（`packages/vue2/__tests__/vue26-import-order.spec.ts:21-34`）。因此 **「Vue 2.6 支持」当前只对 `@es-plus/vue2` 运行时 + 手写 Options API/配置成立**；文档只把「组合」标成 2.6 不可运行会误导（`comparison.md:81`「不影响整页 CRUD」、es-eui 首页 `:109`「整页 CRUD 与片段拼装可用」）。
4. **三端生成 target 有可用性 bug**：`generate_composition({target:'vue2'})` 只要片段 intent 没显式带 `target` 就报 `组合节点 "filters" 的 target=vue3 与页面 target=vue2 不一致`；原因是片段 Zod schema `.default('vue3')` 已把默认值填进 `parsed.data`，页面 target 不会向下传递。实测报错原文见 §2.3。`@3` 旧路径还显式拒绝 vue2 + guard / 可组合弹窗（`composition.ts:328-332,388-392`），只有 `@4` 支持（`composition-v4-emit.ts:380-402`）。
5. **推荐路径**：
   - **现在做（P0，约 2–3 人日）**：不升级 es-eui；修 `components` 注册；定 TS 契约（es-eui/JS 宿主用 `typescript:false`，或加 TS 管线；产出里给出明确 warning/文档）；修 target 继承；把 compat / comparison / guide / 能力地图 / README / vue2 指南 / MCP 资源统一成「**Vue 2.6 = `@es-plus/vue2` 运行时 + 手写；生成产物（CRUD/片段/组合）为 Vue 2.7 形状，2.6 需宿主映射**」；加「生成 vue2 页在 2.7 下真正挂载」的 e2e 与静态守卫；修正 `gen-composition-demo` 的探测（真实 ref、真实构建证据）。
   - **下一步（P1，推荐 C，约 3–5 人日，需用户确认是否承诺 2.6 跑生成产物）**：保留 es-eui 2.6，用 **host 映射（shim）** 作为受支持的 2.6 兼容路径：`@es-plus/vue2` 提供 `vue26` 兼容入口/文档化 alias + `typescript:false` + `useComposition` 的 `isRef`/plain-handle + 在 es-eui 做映射版组合演示（复用现有 `subsite-eui` 构建/e2e 作真 2.6 回归）。**不做 B（生成器双形状）**。
   - **备选 A（4.5–9 人日，不解决 2.6）**：es-eui 升 Vue 2.7 + 44 个 examples 改 import + TS 管线 + 全站回归 + `@es-plus/vue2` 对 composition-api 静态依赖的处理。作为「决定告别 2.6」后的终局，或仅为了让第三站演示组合且不保留 2.6 时选；**A 与 B 不要同时做**。
   - **暂不做**：B 的 `target:'vue2.6'` / composition-api 导入双形状；从 Vue 3 源码转换；任何发布（main 未发布，116 changesets 待消费）。
   - 需用户决策：见 §7。

---

## 1. 评审方法与边界

- 读：`docs/demos/composition/*`、`compat.json`、`scripts/gen-composition-demo.mjs`、`packages/shared`（组合/片段/CRUD 生成器）、`packages/core/src/composition-runtime.ts`、`packages/vue2`、`packages/mcp-server`、`es-eui`、相关 docs/能力地图/e2e/Playwright 配置。
- 做（真实运行）：
  - 用真实 MCP handler（esbuild 打包 `src`）重生成 vue3/vue2/antdv 产物，核对指纹与 compat.json 一致；测 target 切换、`verify_artifact`、`read_page`、模板编译器 2.6/2.7。
  - Node 级探针：真实 Vue 2.6.14/2.7.16、真实 composition-api 1.7.2 的 ref 形状、`useComposition` 行为、2.7 + composition-api 的干净上下文。
  - 搭建两个最小 vue-cli 5 工程（`eui26-app` 用 Vue 2.6.14；`eui27-app` 用 Vue 2.7.16，node_modules 以 junction 复用 es-eui 依赖，仅替换 `vue`），引入真实 `@es-plus/vue2` dist + Element UI + 生成的 OrderOps 页；分别构建（TS 原样 / JS 无映射 / JS + shim）并用 Playwright 真正点击断言。
- 没做/未知：见 §8。

---

## 2. 现状复现：为什么是 `not-runnable-as-is`

### 2.1 生成物与 compat.json 对账（实测，指纹一致）

`spike/gen-vue2.mjs` 用 `docs/demos/composition/intent.json` 喂真实 `generate_composition`（源码打包）：

| 项 | 期望（compat.json） | 实测 |
|---|---|---|
| baseline vue3 指纹 / 行数 | `e64b821cbf52c9c0` / 134 | 完全一致 |
| vue2（page+每片段 intent 都显式 `target:'vue2'`）指纹 / 行数 | `693fe1a8ab111774` / 187 | 完全一致 |
| vue2 片段 imports | `defineComponent, reactive, ref, computed`（来自 `'vue'`） | `filters.vue`: `defineComponent, reactive, ref`；`orders.vue`: `defineComponent, ref`；`edit.vue`: `defineComponent, computed, reactive, ref` + `httpRequest` |
| vue2 Page imports | 无 `useComposition`；`evalExpr` 来自 `@es-plus/vue2` | `import { evalExpr } from '@es-plus/vue2'`；`useComposition` 未出现 |
| `verify_artifact(target=vue2, mode=composition)` | compat 未记录 | **passed=true**（7 项结构检查；不编译/不运行，`compileLog` 未提供） |
| `read_page`（vue2 Page.vue） | compat 未记录 | 成功读回 composition-source@1 |
| 模板编译 | vue@2.7 compiler-sfc | 2.7.16 与 **es-eui 的 2.6.14 `vue-template-compiler` 都 0 error / 0 tip** |

证据：`evidence/generate-and-verify.json`、`evidence/gen-vue2.log`、`evidence/generate-vue2-text.txt`、`spike/generated-vue2/*`。

**注意**：vue2 组合产物**没有落盘进 `docs/demos/composition/`**（只有 `generated/`(vue3) 与 `generated-antdv/`，见目录清单），只有 `compat.json` 记录指纹；因此 `Page.vue` 缺 `components` 这类运行时缺陷不会在仓库里被看到，也不会被 `gen-composition-demo --check` 发现。

### 2.2 最小失败链（每一层都有实测/源码证据）

#### 层 1：TS（最先发生）

- 生成片段默认 `typescript:true`（`docs/demos/composition/intent.json` 未写 typescript → 片段 schema 默认 true；见 `packages/mcp-server/src/tools/generate-table.ts:18-22` 等）。产物是 `<script lang="ts">` + `interface` + 泛型（`spike/generated-vue2/filters.vue:5-17`、`orders.vue:45-47`、`edit.vue:17-35`）。
- es-eui 是纯 JS 工程：`es-eui/package.json` 无 `typescript`/`ts-loader`/`@vue/cli-plugin-typescript`；`es-eui/src` 无 `.ts`/`lang="ts"`（实测 0 个）；webpack 只有 babel。
- 实测构建（`eui26-app`，复用 es-eui node_modules）：`build-26-ts-plain.log` → `Module parse failed: The keyword 'interface' is reserved`（`edit.vue`、`filters.vue`）。
- 2.7 同样失败：`build-27-ts-plain.log` 同样两条 TS error（Vue 2.7 不解决 TS loader）。
- 隐藏风险：`orders.vue:46` 是 `const tableRef = ref<any>(null)`（生成器 `fragment-generator.ts:708` 的 `ref${ts ? '<any>' : ''}(null)`）。任何「只删 `lang="ts"` / 只剥接口」的土办法会让它变成 JS 比较表达式 `ref < any > (null)`（`false`），refresh/reload 静默失效。
- 唯一干净做法：`typescript:false`（已实测，JS 变体指纹 `6f7ce6d14740447d`，片段为 `<script>`）或宿主真正具备 TS 管线。

#### 层 2：`from 'vue'` 的 Composition API（compat.json 的主结论）

- 生成片段：`import { defineComponent, reactive, ref } from 'vue'` 等（`fragment-generator.ts:173-174,606,1109-1110`；`composition-v4-emit.ts` 通过 `emitSceneArtifact` 复用同一批片段）。
- Vue 2.6.14 的 `vue` 包实测：`defineComponent/ref/reactive/computed/h/onMounted/provide/inject` 全为 `undefined`（`evidence/probe-node.log`）。Vue 2.7.16 全为 `function`。
- 实测构建（JS 变体、无映射）：webpack 5 **只发 warning**（`export 'defineComponent' ... was not found in 'vue' (possible exports: default)`），构建仍 DONE；Playwright 打开即白屏，`pageerror: TypeError: (0 , i.defineComponent) is not a function`。证据：`evidence/build-26-js-plain.log`、`evidence/probe-page-26-js-plain.json`、截图 `shot-26-js-plain.png`。
- 结论：错误在构建期是 warning，**必须靠运行时/e2e 才能发现**；「编译通过」或「构建 DONE」都不能作为可运行证据。

#### 层 3：`v4Vue2PageCode` 缺 `components` 注册（新发现，2.7 也坏）

- `packages/shared/src/scene/composition-v4-emit.ts:343-476`：`v4Vue2PageCode` import 了片段与组件（:349-354），`export default { name: 'ComposedPage', ... }`（:372-379）**没有任何 `components` 键**。
- 对照旧 @3 发射器 `packages/shared/src/scene/composition.ts:788-790` 有 `components: { ...componentNodes }`；@4 是回归。
- 实测（Vue 2.6 + shim + JS、未修 `components`）：页面 mount 成功、tabs 渲染，但 DOM 只有：
  `<filters></filters><orders></orders><edit></edit><hostchart></hostchart>`，表格/表单/图表全部没有；生产构建下 Vue 2 对未知组件**静默无 warning**。证据：`evidence/probe-page-26-js-shim.json`、`shot-26-js-shim.png`。
- 手工在 spike 的 `Page.vue` 加 `components: { Filters, Orders, Edit, HostChart }` 后（仅 spike 副本），同一构建立即完整渲染并在 2.6 与 2.7 均通过全部交互（§2.4）。
- 现有守卫为何没抓到：`composition-v4-emit.spec.ts:151-172` 只断言 import/字符串/模板编译；`scripts/check-composition-contract.mjs:80-95` 只编译模板/脚本；`gen-composition-demo` 不挂载 vue2 页；`composition-demo.spec.ts` 只挂载主站与 es-pc 的页（Vue 2 只断言 compat 文案）。`scripts/check-composition-contract.mjs` 文档自述「vue2：vue@2.7/compiler-sfc 的 parse + compileTemplate」——纯编译。

#### 层 4：`useComposition` 不解包 composition-api ref（手写页；compat.json 结论成立但表述有误）

- 运行时判定：`packages/core/src/composition-runtime.ts:210-216` 只认 `__v_isRef === true`；`handleOf`（:438-451）与 `openDialog`（:494）都用它解包。
- 真实 composition-api 1.7.2 ref：`Object.keys(r)===['value']`、`__v_isRef===false`、`isRef(r)===true`；`createRef` 里 `Object.seal(r)`（es-eui `@vue/composition-api/dist/vue-composition-api.mjs:617-645`），`isRef` 是 `value instanceof RefImpl`。**因此 `ref.__v_isRef = true` 补不上去**（sealed；`compat.json:76` 的「补 `__v_isRef`」不可行，除非包一层）。
- 实测 `useComposition({nodes:{orders:{artifact:'table', ref: realCompApiRef}}})` → `refresh()` 调用 0 次；传 Vue 2.7 原生 ref → 1 次；传 plain handle → 1 次。证据：`evidence/probe-node.log`。
- 生成的 vue2 组合页**不用** `useComposition`（Options API 内联 `__dispatch` + `evalExpr`），所以层 4 不是生成页的阻塞；它只影响在 2.6 上手写组合页的团队。修复选项（未实现，仅建议）：`useComposition` 增加 `isRef?: (v)=>boolean`（由宿主传 `@vue/composition-api` 的 `isRef`），或文档化 plain handle/wrapper；不要做不可靠的结构猜测。

#### 层 5：es-eui 的 `@vue/composition-api` 与 2.7（只影响选 A 时）

- es-eui 有 **44 个** `src/examples/**/*.vue` 直接 `from '@vue/composition-api'` 并调用 `ref/reactive/computed/...`（如 `combination/BatchEdit.vue:33`、`form/ComputedFields.vue:24`、`vue2-compat/RechargeRecord.vue:58`），由 `src/examples/index.js` 静态 import，文档页（`EsFormDocs.vue:513`、`EsTableDocs.vue:757` 等）通过 `getComponent` 真正挂载。`es-eui/src/main.js:38` 的 `Vue.use(VueCompositionAPI)` 已被注释；2.6 下 polyfill 由 `@es-plus/vue2` 的 import 自动安装（`packages/vue2/src/vue-compat.ts:53-61`）。
- 升到 Vue 2.7 后 `@es-plus/vue2` 走原生分支、**不再安装 polyfill**。干净上下文实测（`ca27`：vue 2.7.16 + composition-api 1.7.2）：未 `Vue.use` 时 `ref()` 抛 `[vue-composition-api] must call Vue.use(VueCompositionAPI) before using any function.`；`Vue.use` 后才可调用。因此 **A 必须把 44 个 examples 的 import 改为 `'vue'`**（并重生成 `src/examples/raw-sources.generated.js`），否则这些文档页在 2.7 下运行时抛错。
- 另：`@es-plus/vue2` dist 第 5 行 `import * as Pt from "@vue/composition-api"` 是**静态** import（`packages/vue2/dist/es-plus-vue2.js:5`；源码 `vue-compat.ts:27`），peer 也声明必须装（`packages/vue2/package.json:69`）。所以就算 A「移除 @vue/composition-api」，只要不改 `@es-plus/vue2`，es-eui 的依赖树里仍必须能解析它；要真正去掉得改 `vue-compat`（2.6 支持/动态导入/拆入口）并处理发布契约。

### 2.3 target 联动（实测）

- `generate_composition({...intent, target:'vue2'})`（片段 intent 不带 target）→ **失败**：
  `组合生成失败：组合节点 "filters" 的 target=vue3 与页面 target=vue2 不一致 —— 一张页面不能混装两个框架的组件。`
  （`evidence/generate-and-verify.json` → `targetSwitchTrap`）。
- 原因链：`generate-composition.ts:276` 取 `node.intent`；`:292` 用各场景 Zod schema `safeParse`；`generate-table.ts:18-21`（及 form/dialog 同形）`target` 带 `.default("vue3")`；`generate-composition.ts:309-331` 把带默认 `target:'vue3'` 的 `parsed.data` 放进 v4 plan；`composition-v4.ts:518-538` 再判「显式页面 target vs 节点 intent.target」→ 不一致即抛（错误本身是对的，问题是默认值把「未指定」变成了「显式 vue3」）。
- 显式给所有片段 intent 写 `target` 后成功（`gen-vue2.mjs` 的 `planForTarget`，与 `gen-composition-demo.mjs:598-603` 的 workaround 相同）。只把页面 `target` 去掉、节点 intent 显式 `vue2` 时，页面 target 正确推断为 vue2（实测 `targetInference.resolvedTarget='vue2'`）。
- 低风险修法（未实施）：在 `generate-composition.ts:275-292` 解析前判断**原始** `node.intent` 是否带 `target`；页面 `args.target` 存在且原始 intent 没带 → 注入页面 target 再 parse（不要依赖 parse 后值）；显式不一致仍报原错。standalone `generate_table/form/dialog` 的默认行为不变。这样页面 `target` 才真正能「一改全改」。
- 文档现状：`GuideComposition.vue:307` 已写「缺省取首个片段 intent.target，再缺省 vue3」，但没说明「切换页面 target 需逐节点显式所有 intent」；工具描述说「Defaults to the first node's explicit target」也和实际（Zod 默认后的 target）不符。应同步。

### 2.4 可行性正例：满足三条件后，2.6 与 2.7 都真实可跑（实测）

spike 构造：真实 `@es-plus/vue2` dist + Element UI + `@es-plus/vue2` style + 真实生成的 OrderOps 页（JS 变体 + 手工补 `components`）+ 一个 `HostChart`（`refresh()`、emit `point-click`）+ mock 全局 `httpRequest`。构建：vue-cli 5 / webpack 5 / vue-loader-v15（2.6 走 `vue-template-compiler@2.6.14`；2.7 走 `vue@2.7.16` 的 `compiler-sfc`）。

| 交互 | 2.6.14 + composition-api 1.7.2 + shim | 2.7.16 原生 |
|---|---|---|
| 初始挂载 / tabs / 表格取数（GET） | ✅ 3 行、表单/按钮全渲染 | ✅ |
| `查询` → `orders.reload` | ✅ httpCalls 3→4 | ✅ |
| 行按钮 `刷新图表` → `chart.refresh()` | ✅ `refreshes: 1`（`$refs.ordersRef.refresh` 可调） | ✅ |
| 行按钮 `编辑`（pending）→ guard 放行 → 弹窗打开 | ✅ 标题「编辑订单」 | ✅ |
| 弹窗 `确定` → validate → `httpRequest` PUT → 关闭 → onSuccess → 表格 refresh | ✅ PUT `/api/demo/ops-orders/1`，再 GET；`:visible.sync` 生效 | ✅ |
| 行按钮 `编辑`（processing）→ guard 拦截 | ✅ 弹窗不打开 | ✅ |
| `HostChart` emit `point-click` → 页面 emit `chart-point-click` | ✅ 页面事件到达（App 计数 1） | ✅ |
| 关闭弹窗 `取消` | ✅ 成功 | ✅（见下） |

证据：`evidence/probe-page-26-js-shim-patched.json`、`evidence/probe-page-27-js-patched.json`、`evidence/build-26-js-shim-patched.log`、`evidence/build-27-js.log`、截图 `shot-26-js-shim-patched.png` / `shot-27-js-patched.png`。

注：2.7 探针里「取消」一步因当时弹窗已自动关闭而 skip，其余交互与 2.6 一致；`chart-point-click` 的 payload 在前端被包成 `{id, data}` 是页面与 `useComposition` 的统一约定（我们的 HostChart 测试里多发了一层 `{id,data}`，非缺陷）。

**由此可得**：
- 条件 (a) JS 输出、(b) 导入映射、(c) `components` 修复 同时满足后，**生成页在 2.6 可运行**；不需要改生成器导入形状，不需要改 `useComposition`（生成页不用它）。
- 仅满足 (a)+(c) 时，2.7 可运行；**仅升级到 2.7 不满足 (a)+(c) 仍然坏**。
- 仅做 (b) 但保留 TS，es-eui 构建仍会先挂在 TS；仅做 (a) 不修 (c)，只渲染空壳。

---

## 3. Vue 2.6 支持边界（按层，逐项给判据）

| 层 | 2.6 现状 | 依据 |
|---|---|---|
| `@es-plus/vue2` 运行时（EsForm/EsTable/EsDialog/EsCrudPage/useDialog/`httpRequest` 等） | ✅ 支持；es-eui 站在 2.6 上跑 | `es-eui/package.json:24,38,44`；`vue-compat.ts:36-71`；es-eui 真人真机/`subsite-eui` e2e（构建产物） |
| 手写 Options API SFC（es-eui 页面、`@es-plus/vue2` 组件） | ✅ 支持 | es-eui 全站即证；`es-eui/src/examples/**` 大量 Options API/组合式 | 
| 手写 `setup()` + `@vue/composition-api`（在 2.6） | ✅ setup 可运行；`useComposition` 的 ref 自动解包 ❌ | Node 实测 `refreshCalls=0`；`Object.seal` 不能补 marker |
| 生成片段（form/table/dialog，任何 scene） | ❌ as-is：TS + `from 'vue'` | `fragment-generator.ts:173,606,1109`；es-eui 构建实测（2.6/2.7 都因 TS 失败；JS 变体 2.6 缺导出） |
| 生成整页 CRUD（schema / sfc，target=vue2） | ❌ as-is：同样 `defineComponent, reactive, ref` from `'vue'` + `<script lang="ts">`；**源码核实，未单独在 es-eui 构建** | `structured-generator.ts:1452-1454,1476-1478,1515-1517`；e2e 的 vue2 全在 2.7（`vue2-fresh/package.json`、`e2e-runtime/vue2/vite.config.ts:17-27`、`src/fragments/form-01.vue:5-7`） |
| 生成组合页（@4，vue2） | ❌ as-is（层 1/2/3）；满足 (a)(b)(c) 后 ✅（本次实测） | §2.4 |
| 生成组合页（@3 legacy，vue2） | @3 有 `components`（`composition.ts:790`），但同样 `from 'vue'` + TS；guard/可组合弹窗被显式拒绝（`composition.ts:328-332,388-392`） | 源码；未单独挂载 |
| `verify_artifact` / `read_page`（vue2 组合） | 结构校验通过、可回读 plan；**不编译、不运行，不能当可运行证据** | `evidence/generate-and-verify.json` |
| 文档/MCP 对 2.7 的说明 | 部分如实，部分矛盾 | 见 §5 |

**关键表述建议**（避免把「2.6 运行时支持」误读成「2.6 上所有生成物支持」）：

> `@es-plus/vue2` 运行时与手写 Options API 兼容 Vue 2.6（自动安装 `@vue/composition-api`）与 Vue 2.7。生成器产出的 Vue 2 代码（整页 CRUD / 片段 / 组合页）是 **Vue 2.7 形状**（`defineComponent`/`ref` 来自 `'vue'`，片段默认 `<script lang="ts">`）；在 Vue 2.6 上运行它们需要宿主提供构建期映射（`vue` → `@vue/composition-api`）并把 `typescript` 设为 `false` 或配置 TS loader。es-eui（Vue 2.6.14）当前未启用该映射，所以组合页/片段/生成 CRUD 仍标 `not-runnable-as-is`；`@es-plus/vue2` 运行时（手写页/配置）不受影响。

---

## 4. 选项矩阵

> 工作量按 1 名熟悉仓库的工程师「人日」估算；含测试/文档/回归。均以「先做 P0 的两个真缺陷修复」为前提（`components`、TS 契约），否则所有选项都跑不起来。

### A. es-eui 升级 Vue 2.7 + Element UI（保留 Vue2；移除 composition-api 的「使用」）

- **改动面**：
  - `es-eui/package.json`：`vue`→`^2.7.16`、`vue-template-compiler`→`^2.7.16`（或按需移除）；`@vue/composition-api` 是否移除见下；`package-lock.json` 需更新。
  - `es-eui/vue.config.js`：`vue$` 继续 pin `node_modules/vue`（2.7）；`@vue/composition-api` alias 保留（因 `@es-plus/vue2` dist 静态 import）或随库改造；`symlinks:false` 保留；vue-loader-v15 15.11.1 会通过 `vue/compiler-sfc` 自动识别 2.7（`@vue/vue-loader-v15/lib/compiler.js:10-20`），无需手写配置；`@vue/cli-service` 5.0.9 对 Vue 2.7 的 `vue-template-compiler` 依赖已做成 optional（`base.js:69-73`）。
  - 44 个 `es-eui/src/examples/**/*.vue` 的 `from '@vue/composition-api'` → `from 'vue'`；重跑 `es-eui/scripts/generate-raw-sources.js` 更新 `src/examples/raw-sources.generated.js`。
  - `es-eui/src/main.js:36-38` 注释更新；`router/index.js:253-257`、`views/home/index.vue:105-114`、`views/fragment-dashboard.vue:18` 等 2.6 口径更新。
  - TS：es-eui 仍无 TS 管线。要让 es-eui 跑生成的 vue2 组合页，必须二选一：加 `@vue/cli-plugin-typescript`+`ts-loader`+tsconfig（~0.5–1.5 d，注意 webpack 构建内存/时间），或所有演示 plan 显式 `typescript:false`（改了产物形状/指纹，且用户文档需同步）。
  - `@es-plus/vue2`：如果不改它，2.7 下仍需能解析 `@vue/composition-api`（dist:5, peer）。「移除 composition-api」只对 es-eui 直接依赖成立，依赖树里仍有（npm 7+ peer 自动装）；要彻底移除需改 `vue-compat`（拆 2.6 入口/动态按需）并处理 2.6 用户与发版。
  - 守卫/脚本：`scripts/check-vue2-template.mjs` 用 `vue-template-compiler`（`@vue/component-compiler-utils` 的 `compiler.compile`）；2.7 下要么继续装 `vue-template-compiler@2.7.16` 并验证 API 兼容，要么改走 `vue/compiler-sfc`；`scripts/check-eui-column-prop.mjs`、`check:raw-sources`、`check:subsite-facts`、`check:guide-pages`、`check:site-claims` 等需复跑。
  - 发布态：`@es-plus/vue2` 的 peer/README/文档口径（2.7 仍需装 comp-api 以解析静态 import）要更新；es-eui 不改 npm 发布；main 未发布，**不发布**。
- **成本**：约 **4.5–9 人日**（依赖+配置 0.5–1；44 examples codemod+raw 重生成 0.5–1；TS 决策 0.5–1.5；全站回归/修 2–4；docs/compat/守卫 0.5–1；`@es-plus/vue2` comp-api 策略 0.5–2）。不确定性：Element UI 2.15.14 / vxe-table 3.22.9 / vxe-pc-ui 3.16.22 / vue-router 3.5.3 在 Vue 2.7 下的行为**未验证**；`check:vue2-template` 兼容未验证；构建内存/时长风险（es-eui 注释已提示内存敏感）。
- **风险**：中高。主要风险不在 Vue 2.7 本身（`@es-plus/vue2` 在 2.7 有 e2e 覆盖，我们的 spike 也通过），而在：44 个 examples 漏改/改错 → 文档页运行时崩；`@vue/composition-api` 仍被静态依赖，形成「文档说 2.7 不需要、实际必须装」的矛盾；vxe/Element UI 的 2.7 行为；失去仓库里唯一的真实 2.6 宿主（此后 2.6 只剩 mock 测试，回归不可见）。
- **兼容/生态**：Vue 2.7 是 Vue 2 最后版本、仍 EOL；Element UI 2.15.14 官方 peer `vue ^2.5.17`，社区普遍用于 2.7；vxe 3.x 对 2.7 的兼容未在本仓验证。对 2.6 用户**没有任何帮助**（es-eui 只是仓库文档站）。
- **对 publish 影响**：不发布则无直接影响；若同时改 `@es-plus/vue2` 的 comp-api 契约，属于 package 合同变更（见 §6）。
- **验证方式**：`cd es-eui && npm run build`；`subsite-eui` Playwright（`subsites.spec.ts`）；`npm run check:vue2-template`、`check:raw-sources`、`check:guide-pages`、`check:subsite-facts`；逐页打开 examples 路由（console/页面断言）；`@es-plus/vue2` 在 2.7 的既有 `test:e2e:runtime` vue2 project；`packages/vue2` 单测。
- **结论**：**不是 2.6 支持路径**；只有「决定告别 2.6 / 放弃 2.6 演示」或「第三站必须升级且不做映射」时才选。

### B. 保留 Vue 2.6 + @vue/composition-api：生成器/运行时改造成 2.6 形状

- **改动面**：
  - 生成器：为 vue2 增加「composition-api 兼容」形状（新 target 如 `vue2.6` 或 intent 开关），片段 `from 'vue'` → `from '@vue/composition-api'`（或从 `@es-plus/vue2` 再导出）；`composition-v4-emit` 的 `Page` 是 Options API，不需要 composition 导入；`structured-generator` / `fragment-generator` / `schema-generator` / `scaffold` 全部同源（否则只修组合、CRUD 仍坏——不一致）；`composition-v4.ts` TARGETS、`capability`、`verify_artifact`、Zod schema、MCP 描述、docs、e2e 都要加第三值/开关；指纹/快照大量变化；2025 个测试与 demo 需重生成。
  - 或更窄的开关：`vue2` 片段加 `compat: 'composition-api'`（不新增 target）→ 仍需改 `emitFragments` 传参 + 所有片段生成器 + 文档；产物形状分叉。
  - 运行时：`useComposition` 的 ref 解包（`isRef` 选项或 plain handle 文档；`core` 不依赖 comp-api）；生成页不用它。
  - TS：JS 输出（`typescript:false`）或要求宿主 TS loader；同 A。
  - 真 2.6 回归：新增一个真实 Vue 2.6 构建/运行 fixture（webpack/vue-cli；`@vitejs/plugin-vue2` 是 2.7-only）或让 es-eui 作为 2.6 宿主跑映射；否则新形状无测试。
- **成本**：约 **3.5–7 人日** + **长期维护两套 Vue 2 产物形状**（每个生成器/测试/文档/指纹都要双份考虑）。
- **风险**：高。永久分叉；用户/AI 看到的代码因 target 而异，`read_page`/fingerprint/评测/示例要区分；`@vue/composition-api` 是 2.6 专用且已停止维护；与「升级 2.7」的长期方向相反；大量 golden/快照 churn。
- **兼容/生态**：2.6 用户零 bundler 配置即可复制产物（若宿主已装 comp-api + Vue；仍需配 `typescript:false` 或 TS loader）；生态继续萎缩。
- **对 publish 影响**：新 target/开关/产物形状 = `@es-plus/shared`、`@es-plus/mcp-server`、`@es-plus/vue2`（若再导出 API）契约变化；main 未发布，可随大版本落，但需 changeset + 文档 + 评估。
- **验证方式**：真实 Vue 2.6 + composition-api 构建/挂载 e2e（必须）；所有生成器 target 矩阵；fingerprint/快照；`check:composition-contract`/`check:generator-targets`/`check:scene-parity`；两次 target 生成对比。
- **结论**：**不推荐**。同样的目标用 C（host 映射）能以更低维护成本达到，且不改生成器契约。

### C. 构建期映射 / 转译（不改生成器；host shim + JS；可选发布兼容入口）

- **做法（本次已验证的最小闭环）**：
  - 生成物保持 Vue 2.7 形状（`from 'vue'`）；用户/站点在构建器把 `vue$` 映射到一个 shim：默认导出真实 Vue（`vue/dist/vue.runtime.esm.js`），命名导出从 `@vue/composition-api` 取 `defineComponent/ref/reactive/computed/watch/onMounted/provide/inject/h/...`（`spike/eui26-app/src/vue26-shim.js`，~25 行）。
  - 生成时 `typescript:false`（或宿主 TS loader）；修 `components`。
  - 手写 `useComposition`：补 `isRef` 选项或文档化 plain handle/wrapper（不改生成器）。
  - 可选：把 shim 作为 `@es-plus/vue2/vue26` 子路径导出（发布一个稳定、可测试的兼容入口），文档给出 webpack/vue-cli（`resolve.alias: { vue$: '@es-plus/vue2/vue26' }` + `symlinks:false` 注意事项）与 Vite 2.6 的边界（`@vitejs/plugin-vue2` 需 `vue/compiler-sfc`=2.7，2.6 需用旧 `vite-plugin-vue2` 或 webpack；**未验证**）。
  - 在 es-eui（保持 2.6）增加一个映射版 `/demos/composition`：`vue.config.js` 把 `vue$` 指向 shim（现有 44 个 examples 直接 import `@vue/composition-api`，不受影响；shim 默认导出仍是真 Vue，全站需回归），新增 `HostChart`/数据 mock/生成物，`typescript:false`；`subsite-eui` e2e 增加断言。这样 **es-eui 继续是 2.6 真回归基线**，同时第三站可演示 2.6 组合。
- **成本**：约 **3–5 人日**（shim 入口+构建+文档 0.5–1；es-eui 映射演示/生成脚本/路由/HostChart 1–1.5；TS 决策 0.5；`isRef`/plain handle + 测试 0.5；e2e/compat/守卫/回归 0.5–1；余量）。若不做 es-eui 演示、只发 shim+文档+独立 2.6 fixture：类似或略高（新 fixture 依赖/构建 1–2 d）。
- **风险**：中。
  - **产物可审性/可读性**：生成的代码仍写 `from 'vue'`，在 2.6 工程里静态看是「错」的；IDE/类型检查可能报错；复制到没有 alias 的工程直接崩。文档/产物头部需注明「Vue 2.6 宿主需映射」，或由工具在 warning/host 块里带出。
  - **全站 alias 影响**：`vue$` 是全局 alias，es-eui 里 element-ui、@es-plus/vue2、示例都会经过 shim；我们的最小 app 验证了 Element UI/`@es-plus/vue2`/生成页正常，但 es-eui 全站（router/vuex/vxe/44 examples）需完整回归。
  - **TS**：不配 TS loader 的 2.6 用户必须 `typescript:false`；`generate_composition` 的 plan 默认仍是 TS，需在 tool 描述/文档/warning 里讲清。
  - **Vite 2.6 路径**：未验证；`@vitejs/plugin-vue2@2.3` 依赖 2.7 的 `vue/compiler-sfc`（`vite.config.ts:21-27` 注释也说明）；2.6 用户多为 webpack/vue-cli，但需明确边界。
  - `@es-plus/vue2` 的静态 comp-api import：shim 场景下仍需 comp-api（2.6 本来就要装），无新增问题。
- **兼容/生态**：对现有 2.6 工程改动小（一个 alias + 可能一个 TS 选项）；不需要升级 Vue/Element UI；2.7 工程无需 shim；可渐进（只新页面用映射）。
- **对 publish 影响**：新增 `@es-plus/vue2/vue26` 子路径 + `useComposition` 可选 `isRef` = 非破坏 minor；若先只做文档化 shim 而不发布，零包变更。
- **验证方式**：真 2.6 构建（webpack/vue-cli）+ Playwright 交互（本次已跑通最小闭环，见 §2.4）；es-eui 全站 build + `subsite-eui`；2.7 回归（无 shim 路径）；产物 warning/文档一致性守卫。
- **结论**：**推荐作为「Vue 2.6 支持生成产物/组合」的路径**（P1，可先文档化 shim，视需要再发布子路径）；也是让第三站演示组合的最便宜方式，同时保留 2.6 真宿主。

### D. 不做组合（保持现状）

- **做法**：
  - 产品口径：Vue 2.6 = `@es-plus/vue2` 运行时 + 手写 Options API/配置；组合工作台仅主站（Vue3 EP）+ es-pc（AntDV）；Vue2 组合与生成产物（CRUD/片段/组合）须 Vue 2.7（或映射）。
  - 文档/守卫修正（见 §5）：`comparison.md:33-34,81,117,138`、`why-es-plus*.md:3,742`、`README*.md:61-62`、`vue2.md`/`vue2-eol.md`/`installation.md`、`GuideComposition.vue:351,691`、`DemosComposition.vue:488-501`、`GuideAiDelivery.vue:669`、`docs/product/capability-map.json:286-300,461,523`、`es-eui/src/views/home/index.vue:105-114`、`router/index.js:253-257`、`fragment-dashboard.vue:18`、MCP `conventions.ts:98,117,842`（已是 2.7）、`examples.ts:56-57`（已是 2.7）、`crud-page-schema.ts:207-225`（**缺** 2.7 提示，且示例本身 import `'vue'`）、`README.md:136-139` / `vue2-eol.md:24`（comp-api 安装措辞矛盾）。
  - 修正 `compat.json`：把「阻塞点在片段导入」「补 `__v_isRef`」「升级 2.7 即可」改准确；明确 `not-runnable-as-is` 的条件清单：TS、`from 'vue'`、`components` 缺失、ref 解包；并说明「升级 2.7 仍需要修 `components` + JS/TS 选择」。
  - 新增守卫：`check:composition-contract` 断言 vue2 页面 `components` 覆盖所有 import；`check:site-claims`/`check:guide-pages` 断言「Vue 2.6 生成产物」限定语；e2e `composition-demo` 保持 compat 文案断言；`crud-page-schema` 加 2.7 提示并守卫。
  - **仍然建议修 `components`**（否则 D 下 2.7 也不可用），以及至少一个 2.7 生成页真运行时 e2e（否则同类 bug 继续漏）；2.6 真运行时测试可选（可把我们的 spike 方法固化成轻量脚本）。
- **成本**：约 **1–2.5 人日**（文档/守卫/compat 0.5–1.5；`components`+测试 0.5；可选 2.6 探针 0.5–1）。
- **风险**：低技术风险；产品风险是「2.6 用户仍不能用生成器/组合」的期待差，以及第三站与主站组合演示不齐。若用户/市场把「Vue 2.6 兼容」当卖点，长期可能被追问。
- **兼容/生态**：零运行时风险；不新增依赖；不改 artifact/指纹（除 `components` 修复导致的 vue2 指纹变化）。
- **对 publish 影响**：只有文档/守卫；`components` 修复会改变 vue2 composition 指纹（`693fe1a8ab111774` → 新值），需重生成 compat/demos；不发布无影响。
- **验证方式**：`npm run check:composition-contract`、`check:site-claims`、`check:guide-pages`、`check:composition-demo`、`check:subsite-facts`、`check:doc-drift`、`docs:check`；es-eui build + `subsite-eui`；e2e 主站/`composition-demo`。
- **结论**：**若不承诺 2.6 跑生成产物，D 是发布前的诚实基线**；但必须补 `components` 修复与文档精确化，不能原样保留。

### 汇总

| 选项 | 目标 | 改动面 | 成本(人日) | 风险 | 2.6 用户收益 | 维护/生态 | 推荐 |
|---|---|---|---|---|---|---|---|
| A es-eui→2.7 | 站点升级/对齐生成物 | 依赖+44 examples+TS+回归 | 4.5–9 | 中高 | 无（仅站点） | 2.7 原生，干净；失去 2.6 真宿主 | 仅当放弃 2.6 |
| B 生成器 2.6 形状 | 2.6 零配置产物 | 全生成器+契约+双形状 | 3.5–7 + 长期 | 高 | 有（需 TS 选项） | 双形状、2.6 生态萎缩 | 不推荐 |
| C host 映射/shim | 2.6 跑生成物/组合 | shim+JS+components+isRef+站点演示 | 3–5 | 中 | 有（需 alias+JS） | 单一产物形状；需要文档/回归 | **推荐（P1，若承诺 2.6 生成物）** |
| D 不做 | 2.6 仅运行时/手写 | 文档/守卫/compat+components | 1–2.5 | 低 | 无新增 | 最简 | **推荐（发布前基线）** |

> A 与 D 不是互斥的终态；**A 不解决 2.6 支持**。若「第三站现在就要跑组合」是硬需求，C 与 A 二选一：C 保留 2.6 并演示映射；A 升级站点但 2.6 用户仍无解。

---

## 5. 文档/口径现状核对（逐条）

> 说明：本表按 **HEAD 8446b745 + 评审时读取内容** 核对；评审期间已有并行改动（见开头的「并行改动提醒」）开始修正其中部分条目（`why-es-plus`/`comparison`）。落地时请以最终工作区复核，但下表「仍缺」项（生成产物 scope、`components`/TS、`crud-page-schema` 示例、es-eui home、vue2 指南）在并行改动里未见覆盖。

| 位置 | 现状 | 问题 | 建议 |
|---|---|---|---|
| `docs/demos/composition/compat.json:72-77` | 结论正确；原因=片段导入 + ref 无 `__v_isRef`；建议 A 或 B | 漏了 TS 与 `components`；「补 `__v_isRef`」不可行（sealed）；「升级 2.7」不够；只测了假 ref/未真实构建 | 改为分层原因；补 `components`/TS；区分 as-is / with-mapping；证据指向新增真实构建/挂载 e2e |
| `scripts/gen-composition-demo.mjs:377-446` | `probeEsEui` 在 Node 里手动 `vue.use`、用 `{value,__v_isRef}` 假 ref 对比、compileVue2 用 2.7 编译器、不跑 es-eui 构建 | 结论正确但证据「近似」；`withVIsRef` 不是真实 2.7 ref；不覆盖 TS/`components` | 用真实 comp-api ref（+ plain handle/wrapper）；把真实 2.6/2.7 构建挂载放进 e2e/独立脚本，compat 引用其输出；不伪造 |
| `es-plus-docs/src/views/DemosComposition.vue:488-501` | 「阻塞点在片段导入」 | 不完整（TS 先失败；`components` 使映射后仍空壳；「补 ref」也非唯一） | 改为「as-is 不可运行；原因 4 层；映射+JS+components 后可运行（若做 C）」 |
| `es-plus-docs/src/views/GuideComposition.vue:351,691` | 「Vue 2.7 形状...es-eui 2.6 不可直接运行...需升级或映射」 | 未提 TS/`components`；暗示升级即可 | 同步精确化；若 C 落地，改为「2.6 需映射；es-eui 已用映射实测」 |
| `es-plus-docs/src/docs/comparison.md:33-34,81,117,138` | 已诚实标组合 2.6 not-runnable；但 `:81`「不影响整页 CRUD 的同配置可运行」 | 生成 CRUD 也是 2.7 形状 + TS；只有运行时/手写不受影响；`comparison.md:34`「Vue 2 生成页是 Vue 2.7 形状」只指组合 | 明确「整页 CRUD 的『同配置可运行』指 @es-plus/vue2 运行时/手写；生成器产物同组合一样需 2.7/映射」 |
| `docs/why-es-plus.md:3,742`（及 `.en`、`es-plus-docs/src/docs/why-es-plus.md`） | HEAD 时：`三端可运行、可审、可改、可验证`；e2e 6 组合；无 Vue 2.6/组合限定。**并行改动后当前已加 Vue 2 边界段（约 :344,:553-558）**，但 `:3` 的一句话总述与 e2e 段仍易被读成「生成产物三端可运行」 | 读者会把「三端可运行」理解为生成产物/组合；e2e 的 vue2 是 2.7；需保留/补齐「生成产物需 2.7」总述限定 | 在总述/README 同步加限定（当前并行改动只补了局部）；e2e 段标注 vue2=2.7.16 |
| `README.md:3,37,61-62,136-139` / `README.en.md` | 「三端可运行」+「自由组合」并列；Vue 2.6「还需要 @vue/composition-api」 | 同上；2.7 安装行没提 comp-api 仍需被解析（dist 静态 import） | 加限定语；安装说明统一为「2.6 必须装；2.7 也需在依赖树中（当前 dist 会 import），但不要 Vue.use」 |
| `es-plus-docs/src/docs/vue2.md:13-26,189-199` | 只讲 runtime 安装/差异；未提生成产物 2.7 形状 | 用户按指南用生成器会在 2.6 失败 | 新增「Vue 2.6 与生成产物」小节（TS、import 映射、components、组合 as-is 不可运行） |
| `es-plus-docs/src/docs/vue2-eol.md:24,29-34` | 「组合式 API：2.6 需要；2.7 不需要」；es-eui 是 2.6 站 | 与 `@es-plus/vue2` peer/静态 import 矛盾（2.7 仍需可解析）；未提生成产物 | 改为「2.7 不需要调用/安装 polyfill 插件，但当前实现仍静态 import，需依赖可解析」；补生成产物边界 |
| `es-plus-docs/src/docs/installation.md:213-250` | 2.6/2.7 安装；comp-api 必须装 | 与 README/vue2-eol 措辞不一致 | 单一来源统一；顺便说明 2.7 下不要 Vue.use |
| `es-eui/src/views/home/index.vue:105-114` | 「Vue 2.6 与自由组合：整页 CRUD 与片段拼装可用；组合工作台不可直接运行」 | 「整页 CRUD 与片段拼装可用」对**生成物**不成立；只有运行时/手写 | 改为「@es-plus/vue2 运行时/手写页可用；生成器产物（整页/片段/组合）为 Vue 2.7 形状」 |
| `es-eui/src/router/index.js:253-257`、`fragment-dashboard.vue:18` | 片段产物面向 Vue 2.7、本站 2.6 只做源码/编译 | 正确 | 保持，并补 TS/`components` 说明 |
| `docs/product/capability-map.json:286-300,461,523` | composition-three-end partial，写 not-runnable；migration-vue2 提组合生成物 | 未提生成 CRUD/片段同样 2.7；「边界」里「需升级 2.7」不够 | 更新 summary/boundary；如做 C，新增「2.6 + 映射实测可运行」证据与边界 |
| `packages/mcp-server/src/resources/conventions.ts:98,117,842`、`examples.ts:56-57` | 已明确「requires vue@>=2.7」 | 好；但只覆盖这些资源 | 保留；与 docs 对齐 |
| `packages/mcp-server/src/resources/crud-page-schema.ts:207-225,302-310` | Vue 2 示例 import `defineComponent, ref` from `'vue'`，未提 2.7 | 2.6 用户按此写会崩；且示例正确注册了 `components`（反衬组合页 bug） | 在示例旁注「需 vue>=2.7；2.6 请用 Options API / 映射」 |
| `packages/vue2/README.md:48-68` | 2.6/2.7 安装；未提生成产物 | 同 vue2 指南 | 加生成产物边界 |
| `es-eui/src/examples/**` 44 文件 | 直接 import `@vue/composition-api` | 2.6 正常；A 必须改 | 见 A |
| `packages/vue2/__tests__/vue26-import-order.spec.ts` | 唯一「2.6」测试是 mock（`vi.mock('vue')` 2.6.14 + mock comp-api） | 无真实 2.6 运行时/构建覆盖；`probeEsEui` 也未覆盖 | 标为「导入顺序回归」；真实 2.6 覆盖见 P1 的 es-eui 映射/独立 fixture |
| e2e 矩阵 | `vue2-fresh` = `vue ^2.7.16`；`e2e-runtime/vue2` 用 2.7.16 + Vite；`vue2` project `testIgnore` 排除了 `composition*` | 2.6 无 e2e；生成页未挂载；组合页 e2e 只跑主站/es-pc | 加 2.7 生成页挂载 e2e；P1 若做 C，加 2.6 映射 e2e（es-eui 或新 fixture） |

---

## 6. 三端/生成策略与发布态

1. **target 默认/联动**（§2.3）：页面 target 不向下传递 → 建议 handler 在 raw intent 缺 target 时继承页面 target；工具描述同步。`generate_composition` 的「同 plan 换 target」示例（`gen-composition-demo.mjs:598-603`）可保留作显式用法。
2. **@3 vs @4**：`@3`（旧 `{id, plan}` 无 kind/layout）显式拒绝 vue2+guard（`composition.ts:388-392`）与 composable 弹窗（:328-332）；`@4` 的 vue2 支持内联 guard（`composition-v4-emit.ts:380-402`）与 component/slot/layout。文档/能力地图说「gurad 支持 vue2」时须限定 @4；想要 guard 的旧形状用户必须补 `kind`/`layout` 才走 @4（`generate-composition.ts:220-235`）。可考虑让 legacy 形状在 vue2+guard 时自动提示改用 @4。
3. **vue2 弹窗**：只支持 `mode:'component'`（`composition-v4.ts:532-536`、`composition.ts:328-332`）；组合示例已用 component。文档已有（`GuideComposition.vue:535,688`）。
4. **es-eui 的组件/CRUD 是否受 2.7 影响**：A 下，运行时/手写页组件基本不受影响（`@es-plus/vue2` 2.7 有 e2e；我们的 spike 通过），但 44 个 examples 直接 import comp-api 会运行时抛错；TS 生成物仍需处理；`check:vue2-template` 的 compiler 依赖需改；vxe/Element/vue-router 的全站回归未知。B/C 下 es-eui 保持 2.6，已有 44 examples 与运行时不受影响；C 的全站 `vue$` alias 需回归。
5. **`@es-plus/vue2` peer/构建**：`peerDependencies`：`vue ^2.6.14 || ^2.7.0`、`@vue/composition-api ^1.7.0`、`element-ui ^2.15.0`、可选 `vxe-table`（`package.json:68-76`）；devDeps 是 `vue 2.7.16`、`@vitejs/plugin-vue2`（2.7 编译器）；dist 外部化 `vue`、`element-ui`、`@vue/composition-api`、`@es-plus/core`；dist 第 5 行静态 import comp-api；`vue-compat.ts:36-71` 运行时按 `Vue.version` 分支；`vue26-import-order.spec.ts` 只证明模块求值顺序（mock）。**「2.6 支持」在库层面是真实设计（es-eui 在 2.6 上跑），但测试层面缺真实 2.6 覆盖。**
6. **published 发布态**：`docs/product/release-state.json`：`main` 未发布；published `@es-plus/shared 2.0.0`、`@es-plus/mcp-server 2.0.0`、`@es-plus/vue3 1.9.0`、`@es-plus/core 1.5.1`；`pendingChangesets: 116`。**`@es-plus/vue2` 未列在 published 列表**（当前包版本 1.6.1，`es-plus-docs/src/docs/changelog.md:11`）；线上 npm latest 是否已是 1.6.1 未在本机验证 → 标**未知**。结论：**不发布**；任何 `@es-plus/vue2`/`@es-plus/core`/`@es-plus/shared` 改动都只进 changeset，待用户决定发版时再同步 release-state/README/安装页/版本徽标。`@es-plus/vue2` 的 `@vue/composition-api` 静态依赖使得「2.7 用户不装 comp-api」在构建期会失败（npm 7+ peer 自动装，pnpm 视配置），属待修的一致性问题（P2）。

---

## 7. 推荐路径与分阶段计划

### 7.1 推荐结论

- **现在（P0，必做，~2–3 人日）**：**保留 es-eui 在 Vue 2.6，不升级**；先把「生成页在 Vue 2.7 也跑不起来」的 `components` 缺陷与 TS 契约修掉，把文档/能力地图/兼容实验改成精确口径（**Vue 2.6 = 运行时 + 手写；生成产物 = 2.7 形状；2.6 需映射**），并补真运行时 e2e 与静态守卫。
- **下一步（P1，推荐 C，~3–5 人日）**：若用户确认要兑现「Vue 2.6 也能用生成物/组合」，采用 **host 映射（C）**：`@es-plus/vue2` 提供 `vue26` 兼容入口/文档化 shim + `typescript:false` 约定 + `useComposition` `isRef`/plain handle；在 es-eui（保持 2.6）做映射版组合演示，复用 `subsite-eui` 作真 2.6 回归。**不把 B（生成器双形状）列入计划**。
- **暂不做**：B、从 Vue3 源码转换、发布、把「2.6 支持生成产物」写成默认承诺（除非 P1 完成并有 2.6 e2e）。
- **备选 A（仅当决定放弃 2.6 / 第三站必须升级）**：走 §7.4 清单；与 P0 的 `components`/TS 决策共享；**A 不等于 2.6 支持**。

> 如果用户只问「要不要升级 es-eui 到 2.7 让第三站跑组合」：仅从「第三站演示」看 A 与 C 都能达到；C 保留 2.6 卖点且更便宜（3–5 vs 4.5–9 人日），但多一个 host alias/文档契约；A 更符合长期淘汰 2.6 的方向，但要改 44 个 examples + TS 管线 + 全站回归，且失去唯一 2.6 真宿主。**建议：发布前先 P0；是否 A/C 由用户按「是否继续承诺 2.6」拍板。**

### 7.2 P0 任务清单（具体文件/测试/守卫/文档）

**代码修复**
1. `packages/shared/src/scene/composition-v4-emit.ts`（`v4Vue2PageCode`，:343–476）：在 `export default { name:'ComposedPage', ... }` 增加 `components: { ... }`，覆盖所有片段组件名 + `v4.components` 的组件名；检查与 import 名冲突（片段 `pascalOf(id)` vs component `component`，如 `chart` 片段 + `Chart` 组件）并报错或重命名；更新 @4 输出。
   - 顺带：给 `vue2` 目标加显式 warning（仅一次，随该修复一起改指纹）：「vue2 产物为 Vue 2.7 形状（defineComponent/ref from 'vue'）；Vue 2.6 宿主需映射到 @vue/composition-api；片段默认 `<script lang="ts">`，JS 宿主请设 `typescript:false` 或配 TS loader；生成页必须注册 `components`」。注意 warning 进 fingerprint（`composition-v4-emit.ts:550-563`）→ compat/示例指纹会变。
2. `packages/mcp-server/src/tools/generate-composition.ts:275-292`：raw intent 无 `target` 且页面 `args.target` 存在时注入页面 target（显式不一致仍报错）；更新工具描述（`compositionShape.target` 的 describe）与 `GuideComposition.vue:307` 说明。
3. `packages/core/src/composition-runtime.ts`（P0 可选，与 P1 一起也行）：若不做 C，先把 `compat.json` 的「补 `__v_isRef`」改为「plain handle / wrapper 或新增 `isRef` 选项」；文档/类型不要声称自动解包 comp-api ref。
4. `packages/shared/__tests__/composition-v4-emit.spec.ts:151-172`：断言 vue2 页含 `components:` 且覆盖 `Filters/Orders/Edit/HostChart`；断言 JS 变体 `<script>` 无 TS。
5. `scripts/check-composition-contract.mjs`（编译检查处 :80-95 及 vue2 结构检查）：增加「vue2 Page 必须注册所有 import 的组件」「vue2 片段/页不得在 target=vue2 时要求 2.6 可运行（仅记录）」等；如 fingerprint 变化按真实重生成更新，不 --bless。
6. `scripts/gen-composition-demo.mjs:355-446`：`probeEsEui` 改用真实 composition-api ref（`req26('@vue/composition-api')` + `ref`）；增加 plain-handle 对照；删除「withVIsRef 假对象」结论或注明是形状模拟；`compileVue2` 只用 2.7 编译器时在 output 标注；把真实构建/挂载证据放到 e2e；compat 字段建议：`verdictAsIs:'not-runnable-as-is'`、`blockers:[ts, vue-imports, missing-components, ref-unwrap]`、`withMapping`（P1 后）、`evidence` 路径。**重生成** `docs/demos/composition/compat.json`、`docs/demos/composition/*`、`es-plus-docs/src/components/composition/generated/artifacts.json`、`es-pc/src/components/composition/generated/artifacts.json`（`node scripts/gen-composition-demo.mjs`；不 `--bless`，但需用户批准因指纹变化）。
7. e2e：在 `__tests__/e2e-runtime/vue2`（Vue 2.7.16 + Vite）增加**生成组合页**的挂载与交互（可复用 `FragmentsApp.vue` 或新 `CompositionPageApp`；生成来源用 `scripts/gen-composition-demo.mjs` 或新生成脚本；HostChart stub；断言表格行/查询/行按钮/编辑弹窗/guard/页面事件）。注意 `playwright.config.ts:48` 的 `testIgnore` 含 `composition` 子串，新 spec 命名要避开或改 ignore 为精确模式；`vue2` project 目前 2.7。若 P1 走 C，再在 `subsite-eui`（2.6）加映射版断言。
8. 真实 2.6 证据（P0 可作轻量脚本/不阻塞）：把 `spike/eui26-app` 的模式固化为 `scripts/check-vue2-26-composition.mjs`（或文档记录实验）——用 vue-cli/webpack + Vue 2.6.14 + comp-api 1.7.2 构建并断言；P1 做 es-eui 映射后即由 `subsite-eui` 承担。**不要**把 mock 的 `vue26-import-order.spec.ts` 当 2.6 运行证据。
9. `packages/vue2/__tests__/vue26-import-order.spec.ts` 头注可保留，但标注「导入顺序回归（mock），真实 2.6 构建/运行见 …」；README 写明 2.6 测试现状。

**文档/守卫**（§5 表逐项）：`docs/demos/composition/compat.json`（生成物）、`es-plus-docs/src/views/DemosComposition.vue`、`GuideComposition.vue`、`comparison.md`、`why-es-plus*.md`（root + `es-plus-docs/src/docs/` + `.en`）、`README*.md`、`vue2.md`、`vue2-eol.md`、`installation.md`、`faq.md`、`es-eui/src/views/home/index.vue`、`router/index.js` 注释、`fragment-dashboard.vue`、`docs/product/capability-map.json`、`packages/mcp-server/src/resources/crud-page-schema.ts`、`packages/vue2/README.md`；同步命令 `npm run docs:check`、`check:guide-pages`、`check:site-claims`、`check:subsite-facts`、`check:release-state`、`check:doc-drift`。加守卫：`scripts/check-site-claims.mjs`/`check-guide-pages.mjs` 断言「Vue 2.6 生成产物」限定语与 `not-runnable-as-is`；`check:composition-contract` 断言 `components`；`check:crud`? 在 `check:generator-targets`/文档中断言「vue2 生成物 requires 2.7」。

**P0 验收**
- `npm run check:composition-contract`、`check:composition-demo`、`check:site-claims`、`check:guide-pages`、`check:subsite-facts`、`docs:check`、`check:generator-targets` 绿；e2e `composition-demo`、`vue2`（含新生成页 spec）绿；`es-eui` build + `subsite-eui` 绿（P0 不改 es-eui 运行时；doc 改动后重建）。
- `compat.json` 中每个「实测」字段都有命令/证据；`not-runnable-as-is` 的 blockers 与实测一致；不出现「补 `__v_isRef`」「升级即跑」。
- 回归：`packages/shared`、`packages/core`、`packages/mcp-server`、`packages/vue2` 单测；`check:vue2-template`（未升级 es-eui 时仍 2.6 编译器）。

### 7.3 P1 任务清单（推荐 C：保留 2.6 + host 映射）

1. `packages/vue2`：新增 `src/vue26-compat.ts`（内容 = spike 的 shim：default 真 Vue + comp-api 命名导出）与 `vite.config.ts`/`package.json` 的 `./vue26` 子路径（或先不发布，文档提供 ~25 行 shim）；新增 `packages/vue2/__tests__/vue26-compat.spec.ts`（导入路径、命名导出、与真实 Vue 2.6 + comp-api 的解析；构建产物 smoke）；README 用法（webpack/vue-cli / Vite 边界）。
2. `packages/core/src/composition-runtime.ts`：`UseCompositionOptions.isRef?: (v: unknown) => boolean`（默认 `__v_isRef`）；`isRefLike` 改为用 `options.isRef`（不依赖 Vue）；测试：真实 comp-api ref 在 `isRef: isRef` 下解包；plain handle 仍可用；文档更新 `UseCompositionOptions`/指南（手写 2.6 页）。`@es-plus/vue2`/`vue3`/`adapter-antdv` 透传；changeset。
3. es-eui（保持 2.6）：
   - `es-eui/vue.config.js`：`vue$` → 新 shim（或 `@es-plus/vue2/vue26`），保留 `element-ui$`/`@es-plus/vue2$`/`@es-plus/core$`/`symlinks:false`；验证 44 examples/现有 CRUD 页面不回归。
   - 新增 `HostChart.vue`、组合演示页/路由（`src/views/demos-composition.vue` + `router/index.js`），数据 mock；生成物用 `typescript:false`；构建期生成脚本（可扩 `scripts/gen-composition-demo.mjs` 输出 es-eui 资产或新 `scripts/gen-eui-composition-demo.mjs`），产物落盘 + 指纹 + 出处；`es-eui/src/views/home/index.vue`/`fragment-dashboard.vue` 口径改为「2.6 + 映射已实测」。
   - `scripts/gen-composition-demo.mjs`：为 es-eui 生成/校验（新 target 资产路径）；`compat.json` 增加 `withMapping` 段落（实测命令/结果/条件）。
4. e2e/守卫：`subsite-eui` project 增 `subsites.spec.ts`（或新 `eui-composition.spec.ts`，需在 `subsite-eui` testMatch 中加）断言真实 2.6 页交互（表格/查询/编辑弹窗/guard/图表事件）；`check:composition-demo`/`check:guide-pages`/`check:site-claims` 同步；`check:vue2-template`、`check:raw-sources`、`check:eui-column-prop` 复跑。
5. 文档：`compat.json` from `not-runnable-as-is` → `runnable-with-mapping`（明确 as-is 仍不可运行；给出 alias + `typescript:false` + `isRef` 三条件）；Guide/Demos/comparison/capability-map 同步「2.6+映射可运行」；`vue2.md`/`vue2-eol` 新增「2.6 与生成产物」；README/why-es-plus 加边界。
6. 验证：真实 2.6 构建（es-eui）+ Playwright；2.7 回归（无 shim）；`packages/vue2` 1.6.x 兼容（2.6/2.7）；发布态说明（main 未发布；新子路径/选项走 changeset；不发布）。
7. 退出条件/回滚：若 es-eui 全站 alias 回归成本超预期，回退为「仅文档化 shim + 独立 2.6 fixture」，不阻塞发布；shim/`isRef` 改动可独立 revert（不涉及生成器）。

### 7.4 A 的破坏性检查清单与回滚策略（若选 A）

**破坏性检查清单**
- [ ] `es-eui/package.json` + `package-lock.json`：`vue` 2.7.16、`vue-template-compiler` 2.7.16（或移除后验证无脚本依赖）、`@vue/composition-api` 去留；`npm ci` 能复现；Node 20 下构建内存/时长。
- [ ] 44 个 `src/examples/**/*.vue` 的 comp-api import 改 `'vue'`；`raw-sources.generated.js` 重生成；`check:raw-sources`。
- [ ] `vue.config.js`：`vue$` pin 2.7、element-ui 单实例、`symlinks:false`、`@vue/composition-api` alias（若库仍需）；`vue-loader-v15` 走 `vue/compiler-sfc`。
- [ ] `@es-plus/vue2` dist 静态 import comp-api 可解析（否则构建失败）；`isVue27Plus` 走原生；不安装 polyfill；`Vue.use(VueCompositionAPI)` 不在入口；`@es-plus/vue2` install 警告不触发。
- [ ] TS：es-eui 加 TS 管线或演示 plan `typescript:false`；验证 `orders.vue` 不出现 `ref<any>` 被当 JS；`vue2` 生成物在 es-eui 下可构建。
- [ ] 组件/CRUD/示例/路由回归：`subsite-eui` + 逐页打开 examples（Element UI、vxe 页面、组合示例、useDialog、EsCrudPage、i18n/权限/主题）；console 无 Vue 2.7 警告（`$listeners`、setup 双跑、inject 等）；`element-ui` Message/MessageBox；vxe-table 3.22.9/vxe-pc-ui 3.16.22 分页/编辑/导出；`vue-router` scroll/导航；`vuex`。
- [ ] 守卫：`check:vue2-template`（compiler 依赖）、`check:eui-column-prop`、`check:raw-sources`、`check:demo-residue`、`check:site-claims`、`check:subsite-facts`、`check:guide-pages`、`check:composition-demo`、`check:release-state`、`docs:check`；`@es-plus/vue2` 的 `packages/vue2` 单测 + e2e vue2（2.7 本已覆盖，但 es-eui 独立验证）。
- [ ] 2.6 支持声明：升级后仓库无真实 2.6 宿主；保留 `@es-plus/vue2` peer 范围/文档，或明确弃用 2.6；`vue26-import-order` 仍 mock；是否新增 2.6 fixture 作补偿（否则 2.6 支持失去验证）。
- [ ] 发布/变更：`@es-plus/vue2` peer/README/`@vue/composition-api` 说明；changeset；`release-state` 不发布；es-eui 非发布包。
- [ ] 回滚演练：在分支/独立 commit 落地，确认可 `git revert`。

**回滚策略**
- 以独立 commit 序列：①依赖+lock+config；②examples 44 文件+raw sources；③TS/生成器/演示；④docs/守卫。任一阶段失败可只回滚后续 commit。
- 回滚依赖：恢复 `es-eui/package.json`/`package-lock.json` 到 2.6.14 + `vue-template-compiler@2.6.14` + comp-api；恢复 `vue.config.js` 的 `vue$`/alias；`npm ci`（或按仓库安装约定）；重跑 es-eui build + `subsite-eui` + `check:vue2-template` + `check:raw-sources`；确认 `@es-plus/vue2` 未被改动（若改过，revert 包与 changeset）。
- 若已发布（当前不发布）：发布补丁回退 2.6 依赖说明或在 README/安装页声明；major/minor 视契约。**本批不发布**，回滚仅仓库级别。
- 若 A 后发现要支持 2.6：再走 C（shim + JS + components + 2.6 fixture）；不要回头做 B。

### 7.5 若短期保留 2.6（D/C）：必须补的诚实标注与守卫

- 文案：必须出现「2.6 运行时/手写」与「生成产物（CRUD/片段/组合）2.7 形状」的区分；组合 2.6 明确「as-is 不可运行；映射（C）后才可」。
- 数据：`compat.json` 的 `verdict`/`summary`/`requirements` 必须与实测一致，且给 `testedBytes`（指纹）+ 证据路径；`esEui` 增加 `blockers`（TS、vue exports、components、ref unwrap）；`verify_artifact` 不写作可运行证据。
- 守卫：`check:composition-contract` 断言 vue2 `components`；`check:guide-pages`/`check:site-claims`/`check:subsite-facts` 断言限定语；e2e 断 text + 真交互；`check:crud-demo`/`vue2-fragments` 确认 2.7 生成页有运行时测试；`docs:check`/`check:doc-drift` 同步；MCP 资源 `crud-page-schema` 加 2.7 提示并守卫（或用 `check:tool-shapes`/`check:source-text` 类断言）。
- 真实 2.6 证据：若保留 2.6，至少在 es-eui 做映射演示（C）或独立 2.6 fixture；否则承认「2.6 只有运行时/手写验证（es-eui 站），生成物 2.6 未验证」。

### 7.6 工作量与不确定性（汇总，人日）

| 项 | 估算 | 不确定性 |
|---|---|---|
| P0 修复+测试+文档+守卫（不含发布） | 2–3 d | 低；取决于指纹/演示重生成审批与文档面 |
| P1 C（shim + isRef + es-eui 2.6 映射演示 + e2e/docs） | 3–5 d | 中；es-eui 全站 alias 回归、生成脚本接入、文档面 |
| A（es-eui→2.7，含 44 examples + TS + 全站回归 + 库依赖策略） | 4.5–9 d | 高；vxe/Element/守卫/构建内存未验证；TS 管线 |
| B（生成器双形状） | 3.5–7 d + 长期双份维护 | 高；不建议 |
| D（仅文档/守卫/compat + components + 2.7 e2e） | 1–2.5 d | 低 |
| 发布/同步（若将来发版） | 另计 | 需 release-state/README/安装页/徽标同步；当前不发布 |

---

## 8. 风险、未决与需用户决策项

### 风险（按优先级）

1. **`components` 缺陷已进入已审批的 preview v2 叙事**：当前文档称「Vue2 生成页已过编译」、暗示升级 2.7 即可；真实是「2.7 + JS/TS 选择 + `components` 修复」才可运行。若按现状发布叙述，会形成「可运行」的假象 → 必须在 P0 修正前不宣称。
2. **「Vue 2.6 支持」的范围**：生成器（CRUD/片段/组合）全部 2.7 形状；仅运行时/手写 2.6。文档只把「组合」标为不可运行 → 用户按 README/指南用生成器会踩坑；且 MCP 示例 `crud-page-schema.ts` 会直接给 2.6 用户 2.7 形状代码。
3. **可审 diff/产物形状变化**：`components` 修复 + （若加）warning 会改变 vue2 组合指纹/产物；`compat.json`、演示站点资产、e2e 断言、可能 golden 都需重生成；用户已审批 v2，需明确批准。
4. **A 的 2.6 回归真空**：升级 es-eui 后仓库无真实 2.6 宿主；`vue26-import-order` 只是 mock；e2e 全是 2.7；未来 2.6 回归不可见。若要保留 2.6 承诺，必须保留 2.6 验证（C/es-eui 或新 fixture）。
5. **`@vue/composition-api` 依赖矛盾**：dist 静态 import + peer；文档多处说「2.7 不需要」；2.7 用户若未装（pnpm/旧 npm）构建失败；移除又影响 2.6 支持与发布契约。
6. **C 的 alias 全局影响**：es-eui 全站 `vue$` 改 shim 后需要完整回归；Vite+2.6 未验证；用户产物仍显示 `from 'vue'`，可审性/IDE 报错需文档与 warning 处理。
7. **A 的全站回归与依赖风险未验证**：Element UI 2.15.14/vxe 3.22.9/vxe-pc-ui 3.16.22/vue-router 3.5.3 在 2.7 的实际表现、`check:vue2-template` 的编译器依赖、构建内存；**未验证**。
8. **生成器 target 陷阱**：页面 target 不传递 → 用户/模型按「只改 target」会直接报错；虽错误清晰，但文档/工具描述易误导；且 @3 仍拒绝 vue2+guard，与 @4 能力不同。
9. **`ref<any>` 等 TS 类型在 JS 宿主静默失效**：任何「只剥类型」的方案都可能把 `ref<any>(null)` 变 `false`；应坚持 `typescript:false` 或真 TS 管线。

### 未验证/未知（明确标出）

- es-eui 全站在 Vue 2.7 下的 build/路由/视觉/console 回归（A 未做）。
- Element UI 2.15.14、vxe-table 3.22.9、vxe-pc-ui 3.16.22、vue-router 3.5.3、vuex 3.6.2 在 Vue 2.7 下的兼容性（未做；社区常见但本仓未测）。
- `scripts/check-vue2-template.mjs` 在 Vue 2.7 下的编译器路径（`vue-template-compiler@2.7.16` / `vue/compiler-sfc`）兼容性（未做）。
- Vite 5 + Vue 2.6 的映射路径（`@vitejs/plugin-vue2` 需要 2.7 `vue/compiler-sfc`）；我们的 2.6 验证走 webpack/vue-cli 5（与 es-eui 同工具链）。
- `@es-plus/vue2` UMD 构建在 2.6 下（spike 用 ESM dist；UMD 未测）。
- 手写 `useComposition` 在真实挂载的 2.6 页面（Node 真实 ref 探针 + 源码路径一致；未单独做浏览器页）。
- `isRef` 选项/`vue26` 子路径/es-eui 映射演示（均未实现；仅 spike 验证 shim 思路）。
- `components` 修复对 `component` 节点/名字冲突/`@slot`/grid/stack 等边界（只测了 OrderOps tabs + component + slot header）。
- `@3` 旧 vue2 页的真实运行（源码有 components；未挂载）。
- 生成 CRUD 在 es-eui 的具体构建失败（源码/同类机制确认，未单独构建）。
- 真实 npm 上 `@es-plus/vue2` 的 latest 版本（release-state 未列；未联网核对）。
- composition-api 1.7.2 + Vue 2.7 同时 `Vue.use` 的「setup 双跑」实际警告/行为（只验证了「不安装时 ref 抛错」；双跑为仓库注释/文档所述，未在此复核）。

### 需用户决策（阻塞项）

1. **要不要承诺「Vue 2.6 跑生成产物/组合」？**
   - 若否 → 采用 D 口径（P0，1–2.5 d），文档改准确，第三站继续不演示组合；或后续升级 2.7（A）。
   - 若是 → 采用 C（P1，3–5 d）；保留 es-eui 2.6 作真 2.6 基线，并接受 host alias + `typescript:false` 的契约。
2. **es-eui 是否升级到 Vue 2.7（A）？** 升级则第三站对齐生成物、但不再验证 2.6；需接受 44 examples 改写 + TS 管线 + 全站回归；不升级则保留 2.6 卖点，需用 C 做映射演示。
3. **TS 契约**：vue2 生成物默认 `typescript:true`（现状）是否保留？JS 宿主必须 `typescript:false`/TS loader；是否在产物里新增 warning（会改 fingerprint）或仅在文档/工具描述说明？es-eui 演示用 `typescript:false` 还是加 TS 管线？
4. **`@es-plus/vue2` 与 `@vue/composition-api` 的依赖契约**：保留静态 import + peer（2.7 也必须装，需修文档）；还是拆 2.6/2.7 入口或让其可选（需 minor/major 决策与发版节奏；当前不发布）。
5. **是否批准重生成/指纹变化**：`components` 修复（+ 可能的 vue2 warning/target 继承）会改变 `693fe1a8ab111774` 等 vue2 指纹与 `compat.json`/站点资产；preview v2 已审批，需明确允许重生成（`node scripts/gen-composition-demo.mjs`，非 `--bless`）与 e2e/文档同步；发布仍保持「main 未发布」。
6. **验证投入**：是否接受为 2.6 保留一条真实构建/e2e（P1）而不是只靠 mock/Node 探针？若不做，需在文档明确「2.6 生成物不受 CI 运行时保护」。

---

## 9. 证据索引

### 9.1 关键源码/文档（file:line）

> 行号基于 `HEAD 8446b745` 与评审时读取内容；并行改动后部分文档行号会漂移（见开头提醒）。`packages/*` 源码与生成器未被并行改动（截至评审结束时 `git status` 显示改动集中在 docs/sites/scripts/ai-cases 等），生成器行号可直接复核。

- 兼容现状：`docs/demos/composition/compat.json:29-41,43-78`；`scripts/gen-composition-demo.mjs:355-366,377-446,598-603,643-645`；`es-plus-docs/src/views/DemosComposition.vue:488-501`；`es-plus-docs/src/views/GuideComposition.vue:351,691`；`es-eui/src/views/home/index.vue:105-114`；`es-eui/src/router/index.js:253-257`；`es-eui/src/views/fragment-dashboard.vue:18`。
- 生成器：
  - `packages/shared/src/scene/composition-v4-emit.ts:12-16,205-272,274-341,343-476,524-532`（vue2 页无 `components`；guard 内联；@3/@4 分派）。
  - `packages/shared/src/scene/composition.ts:328-332,386-392,760-790`（@3 vue2 `components` 存在；guard/composable 拒绝）。
  - `packages/shared/src/scene/composition-v4.ts:141,518-538`（target 推断/不一致/弹窗限制）。
  - `packages/shared/src/fragment-generator.ts:165-186,600-623,706-733,1101-1120,1133`（vue2 `defineComponent`/`from 'vue'`/`ref<any>`/TS）。
  - `packages/shared/src/structured-generator.ts:1448-1478,1514-1517,2037-2058,2214-2235`（CRUD/包装 vue2 同形状）。
  - `packages/mcp-server/src/tools/generate-composition.ts:220-235,275-331,339-344`（wantsV4、意图 parse、v4 plan）。
  - `packages/mcp-server/src/tools/generate-table.ts:18-22`（及 generate-form/dialog 同形；target 默认 vue3）。
  - `packages/mcp-server/src/tools/verify-artifact.ts:20-29`（verify 不编译/不运行）。
- 运行时：`packages/core/src/composition-runtime.ts:31-32,49-50,210-216,438-451,494`；`packages/vue2/src/index.ts:174-177`；`packages/vue3/src/index.ts:132-133`；`packages/vue2/src/vue-compat.ts:25-27,36-71,84-120,149-159`；`packages/vue2/dist/es-plus-vue2.js:5`；`packages/vue2/package.json:68-76,84-94`。
- 2.6 测试/2.7 e2e：`packages/vue2/__tests__/vue26-import-order.spec.ts:21-34,83-90`；`__tests__/e2e/fixtures/vue2-fresh/package.json`；`__tests__/e2e-runtime/vue2/vite.config.ts:17-27,39-50`；`__tests__/e2e-runtime/vue2/src/fragments/form-01.vue:5-7`；`__tests__/e2e-runtime/vue2/src/main.ts:6-14`；`__tests__/e2e-runtime/playwright.config.ts:43-55,96-102`；`__tests__/e2e-runtime/tests/composition-demo.spec.ts:316-326`；`__tests__/e2e-runtime/tests/guide-pages.spec.ts:264-268,452-453`。
- es-eui：`es-eui/package.json:24,33-44`；`es-eui/vue.config.js:30,44-58`；`es-eui/src/main.js:36-38`；`es-eui/src/examples/index.js`（静态 import 全部）；44 个 examples 的 `@vue/composition-api` import（如 `examples/combination/BatchEdit.vue:33`、`examples/form/ComputedFields.vue:24`、`examples/vue2-compat/RechargeRecord.vue:58`）；`es-eui/src/views/docs/EsFormDocs.vue:513`、`EsTableDocs.vue:757`（examples 真挂载）；`@vue/vue-loader-v15/lib/compiler.js:10-20`；`@vue/cli-service/lib/config/base.js:62-108`；`@vue/cli-service/lib/util/getVueMajor.js`。
- composition-api 1.7.2：`es-eui/node_modules/@vue/composition-api/dist/vue-composition-api.mjs:617-645`（seal + `instanceof` isRef）。
- MCP 资源：`packages/mcp-server/src/resources/conventions.ts:98,117,842`；`examples.ts:50-60`；`crud-page-schema.ts:207-225,302-310`。
- 文档口径：`es-plus-docs/src/docs/comparison.md:33-34,81,117,138`；`docs/why-es-plus.md:3,742`（`docs/why-es-plus.en.md:3`）；`README.md:3,37,61-62,134-139`（`README.en.md` 对应）；`es-plus-docs/src/docs/vue2.md:13-26,189-199`；`vue2-eol.md:24,29-34`；`installation.md:213-250`；`faq.md:77`；`packages/vue2/README.md:48-68`；`docs/product/release-state.json`（published/main 未发布/116 changesets）；`docs/product/capability-map.json:286-300,461,523`。
- 守卫：`scripts/check-composition-contract.mjs:37-38,59,80-95,318-371,481`；`scripts/check-vue2-template.mjs:20-29,41-63`。

### 9.2 本次实验产物（均在 `.tmp-eval/vue2-review/`）

| 文件 | 内容 |
|---|---|
| `spike/gen-vue2.mjs` | 真实 MCP handler 重生成；target 陷阱；verify/read_page；2.6/2.7 模板编译；JS 变体；写 `generated-vue2/`、`generated-vue2-js/` |
| `spike/probe-node.mjs` | Vue 2.6/2.7 导出、真实 ref 形状、`useComposition`（comp-api ref 0 / plain 1 / 2.7 ref 1）、2.7+comp-api |
| `spike/ca27/probe.cjs` | 干净 2.7 + comp-api：未 `Vue.use` 时 `ref()` 抛错；`Vue.use` 后可用（无 `__v_isRef`） |
| `spike/eui26-app/` | Vue 2.6.14 + es-eui 工具链 spike 工程（`vue.config.js` 可按 `SPIKE_VARIANT` 切换 ts-plain/js-plain/js-shim；`src/vue26-shim.js`；HostChart；mock httpRequest） |
| `spike/eui27-app/` | Vue 2.7.16 同构工程（node_modules junction 自 es-eui，仅 `vue` 换 2.7.16；`setup-nm27.mjs`） |
| `spike/generated-vue2/` | 与 compat.json 指纹一致的 vue2 产物（TS）；`Page.vue` 为原始（缺 components）版本 |
| `spike/generated-vue2-js/` | `typescript:false` 产物；`Page.vue` 含 **spike 手工补的** `components: { Filters, Orders, Edit, HostChart }`（不是仓库代码） |
| `spike/probe-page.mjs`、`serve-dist.mjs` | Playwright 交互探针；静态服务（51852） |
| `evidence/probe-node.log` | Node 探针输出 |
| `evidence/probe-ca27-clean.log` | 干净 2.7 + comp-api 输出 |
| `evidence/generate-and-verify.json`、`gen-vue2.log`、`generate-vue2-text.txt`、`generate-vue2-js-text.txt` | 生成/指纹/target 陷阱/verify/read_page/双编译器结果 |
| `evidence/build-26-ts-plain.log` | 2.6 TS 片段构建失败（interface） |
| `evidence/build-26-js-plain.log`、`probe-page-26-js-plain.json` | 2.6 JS 无映射：webpack warning；运行时 `defineComponent is not a function` 白屏 |
| `evidence/build-26-js-shim.log`、`probe-page-26-js-shim.json` | 2.6 JS+shim、**未修 components**：仅 tabs/空壳 |
| `evidence/build-26-js-shim-patched.log`、`probe-page-26-js-shim-patched.json`、`shot-26-js-shim-patched.png` | 2.6 JS+shim+components：全部交互通过 |
| `evidence/build-27-ts-plain.log` | 2.7 TS 片段同样失败 |
| `evidence/build-27-js.log`、`probe-page-27-js-patched.json`、`shot-27-js-patched.png` | 2.7 JS+components：全部交互通过（无 shim） |
| `evidence/shot-*.png` | 截图证据（26 白屏/空壳/正常；27 正常） |

### 9.3 复跑命令（均在仓库根；不写源码）

```powershell
# 1) Node 探针（真实依赖树；无需安装）
node .tmp-eval/vue2-review/spike/probe-node.mjs

# 2) 重新生成 + 指纹/target/verify/编译（只写 .tmp-eval）
node .tmp-eval/vue2-review/spike/gen-vue2.mjs

# 3) 真实构建（spike 工程；vue-cli 5 / webpack 5；es-eui 依赖 junction）
#    2.6：TS 原样 / JS 无映射 / JS+shim
cd .tmp-eval/vue2-review/spike/eui26-app
$env:SPIKE_VARIANT='ts-plain'; $env:SPIKE_VUE='26'; node node_modules/@vue/cli-service/bin/vue-cli-service.js build
$env:SPIKE_VARIANT='js-plain'; $env:SPIKE_VUE='26'; node node_modules/@vue/cli-service/bin/vue-cli-service.js build
$env:SPIKE_VARIANT='js-shim';  $env:SPIKE_VUE='26'; node node_modules/@vue/cli-service/bin/vue-cli-service.js build

#    2.7（node_modules 已由 setup-nm27.mjs 生成；vue → 2.7.16）
cd ../eui27-app
$env:SPIKE_VARIANT='ts-plain'; $env:SPIKE_VUE='27'; node node_modules/@vue/cli-service/bin/vue-cli-service.js build
$env:SPIKE_VARIANT='js-shim';  $env:SPIKE_VUE='27'; node node_modules/@vue/cli-service/bin/vue-cli-service.js build

# 4) 静态服务（51852）+ Playwright 交互
node .tmp-eval/vue2-review/spike/serve-dist.mjs --dir .tmp-eval/vue2-review/spike/eui26-app/dist --port 51852
node .tmp-eval/vue2-review/spike/probe-page.mjs http://127.0.0.1:51852/ 26-js-shim-patched
```

> 说明：`eui26-app/node_modules` 是指向 `es-eui/node_modules` 的 junction；`eui27-app/node_modules` 由 `setup-nm27.mjs` 生成（600 个 junction + `vue` 2.7.16）。未安装任何新依赖、未改仓库 package.json/lock。`spike` 中的 `generated-vue2-js/Page.vue` 是**spike 副本**，含手工 `components` 补丁；仓库生成器本身未改。

---

## 10. 结论一句话

**compat.json 的 `not-runnable-as-is` 是对的，但真正的阻塞是「TS + 2.7 形状导入 + 缺 components 注册」三件套；只升级 2.7 或只做导入映射都跑不起来。** 在完成 P0（修 `components`、定 TS 契约、把「2.6 = 运行时/手写；生成产物 = 2.7 形状」写进文档/守卫）之后，Vue 2.6 的组合支持有两条清晰路线：**推荐 C（保留 2.6 + host shim + JS + 真实 2.6 回归，3–5 人日）**；若决定告别 2.6 则选 **A（es-eui 升 2.7，4.5–9 人日，仍需 P0 修复）**；**不建议 B（生成器双形状）**；发布仍保持 main 未发布、不发布。

---

## 11. 落地记录（2026-12-18 · P0+C，commit `e98cafaf`）

> 用户在评审后确认「走 P0+C（都支持）」。以下为实际落地与验证；评审正文保留为决策前基线（当时 116 changesets、@4 Page 缺 `components` 未修），本节的数字/口径为最终状态。

### 11.1 P0（源码 + 守卫）

| 项 | 落地 |
| --- | --- |
| @4 Vue2 Page `components` | `v4Vue2PageCode` 输出 `components: { Filters, Orders, Edit, HostChart }`；片段 vs component / 片段 vs 片段重名在 `planV4` 结构化拒绝（`组合注册名冲突`）；无组件时省略空 block |
| target 继承 | `generate_composition` 在 parse **前**把页面 `target` 注入未显式声明的 fragment intent；显式不同仍报原混装错误；@4 与 @3 均生效；standalone 默认不变 |
| TS 契约 | 不改变默认 `typescript: true`；`VUE2_TARGET_WARNING` 仅挂 Vue2 target 的 @4 `warnings`（文本 + 信封 + 指纹）；明确「2.7 不需 `vue$` 映射但仍需 TS 设置；2.6 需映射 + TS」；@3 legacy 暂未加 warning（已记录边界） |
| `useComposition.isRef` | 新增可选 `isRef?: (v) => boolean`；`__v_isRef` 始终识别；自定义 isRef 抛错退回 plain handle；`openDialog`/`handleOf` 全覆盖 |
| 测试 | shared 6/6（components/JS/冲突/warning）、core 21/21（sealed RefImpl/isRef/plain/混用/抛错）、mcp 20 条 generate-composition（target 继承 5 条）、全量 core 45 文件 784、mcp 31 文件 468、vue2 29 文件 480 |
| 守卫 | `check:composition-contract` ⑧ vue2 Page 必须注册全部默认 import 组件（负向自证缺 components 即红）；`check:ai-evidence` 190 项（含 components/withMapping）；`tools/list` 快照更新，surface budget 29.5/354.9 KB 绿 |

### 11.2 C（Vue 2.6 映射 + 2.7 原生）

| 项 | 落地 |
| --- | --- |
| `@es-plus/vue2/vue26` | 新子路径（ESM/CJS/d.ts）：default 真实 Vue runtime；43 个命名导出取自 `@vue/composition-api`（2.6）或 Vue 原生（2.7）；2.6 模块求值期幂等安装 polyfill；主入口字节不变；真实 2.6.14 + webpack 5 + Element UI 验证（pinned/file PASS；naive 会误解析到 2.7 → README 要求 pin `vue/dist/vue.runtime.esm.js$`） |
| es-eui `/demos/composition` | 保持 Vue 2.6.14 + Element UI 2.15.14 + composition-api 1.7.2；`vue$`→`dist/vue26.js` + runtime pin + 生成时 `typescript:false`；生成器 `scripts/gen-eui-composition-demo.mjs`（真实 handler；`--check`；Page `components` 断言）；6 行/查询/编辑 guard/PUT+refresh/图表 refresh/emit/代码 tabs/离开恢复 httpRequest；`/demos/composition` 路由 `duplicate:true`、左栏本地入口、页脚本地入口、site-structure 39 |
| compat | `probeEsEui` 改真实 comp-api ref：`compApiRef=0`、`+isRef=1`、`plainHandle=1`、`v27LikeRef=1`；`pageBlockers=[typescript-default, vue-imports]`、`handwrittenBlockers=[ref-unwrap]`；`withMapping` 读 `docs/demos/composition/es-eui-with-mapping.json`（verified，e2e 5 passed） |
| e2e | Vue 2.7：`vue2-order-ops.spec.ts` 6 passed（真挂载 + 6 行 + 查询/重置 + guard + 编辑 PUT + refresh + emit + 组件注册/无未知标签 + 无 pageerror）；vue2 project 全量 46 passed；Vue 2.6：`subsites.spec.ts` es-eui 10 passed/1 skipped（含 5 个映射工作台用例）；es-pc 6 passed/6 skipped；main 68 passed |
| 2.6 真实浏览器 | es-eui 全站构建通过（166 `.vue`）；42 个静态路由 smoke 0 pageerror / 0 非外部 console error；全站 `vue$` 映射无回归 |

### 11.3 口径 / 发布 / 验证

- **能力地图**：`composition-three-end` 保持 **partial**（2.6 需映射、2.7 原生也需 TS 设置；不是 as-is 开箱即用）；`why`/`comparison`/`roadmap`/`migration`/`vue2`/`vue2-eol`/`installation`/`README`/AI showcase 均已改为「as-is 2.6 不可运行；C 映射实测；2.7 原生」；页面/指南保留 `not-runnable-as-is` 与 `Vue 2.6.14` 事实。
- **发布**：新增 1 份 changeset（shared/core/mcp-server/vue2 各 minor）→ **117**；release-state 更新（pending 117、checkedAt 2026-12-18、unreleased 记 Vue2 组合）；仍未发布/未部署。
- **benchmark**：493.4 / 638.2 / 298.2 KB gz（C shim 约 +1.0–1.3 KB；回归线 500/650/305 不变）；预算绿。
- **全量验证**：`check:consistency` **201/201**（164.4s）；三站 build 绿；eslint 0 error；EOL 干净；`check:delivery` 117/213 bumps；`guards:index` 186 个脚本；`check:ai-cases` 11 例；`check:composition-demo` 31 份；`check:bundle-budget` 绿；新页 a11y 定向（es-eui `/demos/composition`：h1=1、无 heading 跳级、无重复 id、main landmark、0 pageerror）通过（未跑 axe/键盘/全量 a11y）。
- **未做/边界**：A（es-eui 升 2.7）未做；B（生成器双形状）不做；TS 默认仍 `true`（2.7/2.6 都要显式设 `typescript:false` 或配 TS loader）；@3 legacy 无 Vue2 warning；2.6 + TS loader 未实测；Vite + 2.6 未实测；手写 `useComposition` 2.6 需 `isRef`/plain handle（未做自动检测）；生成页无 `useComposition`/debug；能力行 partial 不升级；es-eui AI 画廊 claim 仍按子站守则 `compile`（详情指向映射页/主站）；未跑 axe/键盘专项/全量 a11y；未发布、未部署。
