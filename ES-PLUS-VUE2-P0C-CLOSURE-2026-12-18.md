# ES-Plus Vue2 组合 P0+C 落地收口（2026-12-18）

- 用户决定：**走 P0+C（Vue 2.6 与 Vue 2.7 组合生成都支持）**。
- 基线：`d285f6db`（P2 + 浏览器审查 + Vue2 评审）；实现提交：**`e98cafaf`**（109 files, +8289/−322）。
- 配套：[ES-PLUS-VUE2-COMPOSITION-REVIEW.md](./ES-PLUS-VUE2-COMPOSITION-REVIEW.md)（评审 + §11 落地记录）、`packages/vue2/README.md`「Vue 2.6 宿主映射（C）」、`docs/demos/composition/compat.json`、`docs/demos/composition/es-eui-with-mapping.json`、本地证据 `.tmp-eval/vue2-p0/`（gitignored）。

## 1. 结果一句话

**P0 四个缺陷/缺口已修；C 方案已落地并在真实 Vue 2.6 浏览器运行；Vue 2.7 生成页已真挂载 e2e。** 最终支持口径：

| 场景 | Vue 2.6.14 | Vue 2.7.16 |
| --- | --- | --- |
| `@es-plus/vue2` 运行时 + 手写 **Options API** | ✅ | ✅ |
| 手写 composition-api（`setup`/`ref`） | ✅（`@vue/composition-api`，运行时自动安装） | ✅ 原生 |
| 手写 `useComposition` | ✅ 传 `isRef` 或 plain handle（默认不解包 sealed ref） | ✅ 原生 ref |
| 生成组合页（`generate_composition target=vue2`） | ✅ **C 映射**：`vue$`→`@es-plus/vue2/vue26` + `typescript:false`；es-eui `/demos/composition` 实测 | ✅ 原生 + `typescript:false`/TS loader；`vue2-order-ops.spec.ts` 实测 |
| 生成整页 CRUD / 片段 | 同上：2.6 需映射 + `typescript:false`；2.7 原生 | 同左 |
| as-is（无映射、默认 TS） | ❌ `not-runnable-as-is`（`typescript-default` / `vue-imports`） | 需 TS 设置；`components` 已修 |

> 能力地图 `composition-three-end` 保持 **partial**：2.6 需构建期映射、2.7 也需 TS 设置（不是 as-is 开箱即用）；不把「映射后支持」写成「复制即跑」。

## 2. P0 交付

| 项 | 结果 |
| --- | --- |
| @4 Vue2 Page 缺 `components`（2.7 也坏的 bug） | 生成器输出 `components: { Filters, Orders, Edit, HostChart }`；片段/组件重名在 `planV4` 结构化拒绝（`组合注册名冲突`）；无组件时省略空 block |
| `generate_composition` target 继承 | parse **前**把页面 `target` 注入未显式声明的 fragment intent；显式不同仍报原错误；@4 + @3 生效；standalone 默认不变；describe 修正 |
| TS 契约 / warning | 默认 `typescript:true` 不变；`VUE2_TARGET_WARNING` 仅挂 Vue2 target 的 @4 `warnings`（文本/信封/指纹）：2.7 不需映射但仍需 TS 设置；2.6 需 `vue$`→`@es-plus/vue2/vue26` + `typescript:false`/TS loader；@3 legacy 暂无 warning（已记录） |
| `useComposition.isRef` | 新增 `isRef?: (v) => boolean`；`__v_isRef` 始终识别；plain handle 不受影响；isRef 抛错退回 plain handle；表单/弹窗/expose 全覆盖 |
| 测试/守卫 | shared 6/6、core 21/21（全量 45 文件 784）、mcp 31 文件 468（generate-composition 20 条含 target 继承 5 条）、vue2 29 文件 480；`check:composition-contract` 新增 vue2 components 静态断言（负向自证缺 components 即红）；`tools/list` 快照更新，surface budget 29.5/354.9 KB 绿 |

## 3. C 交付（2.6 映射）

| 项 | 结果 |
| --- | --- |
| `@es-plus/vue2/vue26` | 新子路径（ESM `dist/vue26.js` / CJS / `.d.ts`）：default = 真实 Vue runtime；43 个命名导出取自 `@vue/composition-api`（2.6）或 Vue 原生（2.7）；2.6 模块求值期幂等安装 polyfill；主入口字节不变；真实 2.6.14 + webpack 5 + Element UI 验证（pinned/file PASS；须 pin `vue/dist/vue.runtime.esm.js$` 到宿主 2.6，否则 monorepo 下 shim 会解析到 `packages/vue2` 的 2.7 devDependency） |
| es-eui `/demos/composition` | 保持 **Vue 2.6.14** + Element UI 2.15.14 + composition-api 1.7.2；`vue$`→`dist/vue26.js` + runtime pin；生成器 `scripts/gen-eui-composition-demo.mjs` 调真实 handler（`target:vue2`、所有 fragment intent 显式 `target:vue2`、`typescript:false`）；产物 `generated-vue2/{Page,filters,orders,edit}.vue` + manifest（`--check` 重放；fingerprint `13497b511fa8439d`；verify 7 项；Page `components` 断言）；页面含 6 行/查询/重置/编辑 guard/PUT+刷新/图表 refresh/emit/代码 tabs/verify/映射证据/离开恢复 httpRequest；路由 `duplicate:true`、左栏/页脚本地入口、site-structure 39 |
| compat | `probeEsEui` 失败改为真实 composition-api ref：默认 `refreshCalls=0`、传 `isRef`→1、plain handle→1、2.7 形状 ref→1；`pageBlockers=[typescript-default, vue-imports]`、`handwrittenBlockers=[ref-unwrap]`；`withMapping` 读 `docs/demos/composition/es-eui-with-mapping.json`（verified；5 个 es-eui e2e）；`verdict` 仍 `not-runnable-as-is` |
| 2.6 全站回归 | es-eui 全站 build 通过（166 个 `.vue`）；42 个静态路由 smoke 0 pageerror / 0 非外部 console error；全局 `vue$` 映射无回归（无需退回仅生成页生效） |

## 4. 验证

| 项 | 结果 |
| --- | --- |
| `check:consistency` | **201/201**（164.4s） |
| 主站 e2e | **68 passed**（`--project=ai-gallery-docs`；含 ai-gallery / ai-crud / composition-demo 6 / crud-demo / guide-pages / layout 等） |
| es-pc e2e | **6 passed / 6 skipped**（`subsites.spec.ts` + `pc-composition.spec.ts`） |
| es-eui e2e | **10 passed / 1 skipped**（`subsites.spec.ts`；5 个映射工作台用例） |
| Vue2 e2e | **46 passed**（`--project=vue2`；`vue2-order-ops.spec.ts` 6 passed） |
| 单测 | shared 6/6；core 21/21（全量 784）；mcp 468；vue2 480；相关包 build/typecheck 绿 |
| 守卫 | `check:composition-contract` 48 组；`check:composition-demo` 31 份；`check:ai-cases` 11 例；`check:ai-evidence` 190；`check:delivery` 117 changesets/213 bumps；`guards:index` 186；`check:guide-pages` 470；`check:navigation` 188；`check:nav-coverage`（es-eui 39）；`check:site-seo`/`check:sitemap`/`check:subsite-facts`/`check:site-claims`/`check:design-tokens`/`check:raw-sources`/`check:vue2-template`/`check:eui-column-prop`/`check:eol-hygiene` 绿 |
| 构建/预算 | docs 493.4 / es-pc 638.2 / es-eui 298.2 KB gz；回归线 500/650/305；`check:bundle-budget` 绿（C shim 约 +1.0–1.3 KB，仍 ≤400 目标）；eslint 0 error |
| 2.6 真实运行证据 | `docs/demos/composition/es-eui-with-mapping.json`（verified，e2e passed 5，Vue 2.6.14 / comp-api 1.7.2 / Element UI 2.15.14 / shim `@es-plus/vue2/vue26` / `typescript:false` / fingerprint `13497b511fa8439d`）；`.tmp-eval/vue2-p0/{report-emit,report-shim,report-eui,report-vue27-e2e}.md` |
| 新页 a11y 定向 | es-eui `/demos/composition`（dist）：`h1=1`、heading 无跳级、重复 id 0、`main` landmark、0 pageerror / 0 console.error；Element UI 内部小按钮/输入无 accessible name 为既有库内残余（与全量 a11y 报告同类）；**未跑 axe/键盘链/全量 a11y** |

## 5. 文档 / 发布

- 更新：`docs/why-es-plus(.en).md`、`comparison(.en).md`、`roadmap(.en).md`、`migration.md`、`README(.en).md`、`vue2.md`、`vue2-eol.md`、`installation.md`、`docs/ai/ai-showcase.md`、`DemosComposition.vue`、`GuideComposition.vue`、`GuideAiDelivery.vue`、es-eui 首页/quickstart/fragment-dashboard、`capability-map.json`、`site-structure.md`、`site-footer.js`。
- 发布：新增 changeset（`@es-plus/shared`/`@es-plus/core`/`@es-plus/mcp-server`/`@es-plus/vue2` 各 minor）→ **117**；`release-state.json` pending 117 / checkedAt 2026-12-18 / unreleased 记 Vue2 组合；**未发布、未部署**。
- benchmark：493.4 / 638.2 / 298.2；C 映射 shim 成本 +约 1.3 KB 写入基准页与预算注释。
- 提交：`e98cafaf`（实现 + 文档 + 生成物 + 测试）；`package.json` 仅 exports/typesVersions 元数据，`npm install --package-lock-only` 无 diff，按 hook 文档以 `--no-verify` 提交（lint/typecheck 已单独绿）。本收口文档随后提交。

## 6. 未做 / 边界 / 外部

1. **A（es-eui 升 2.7）未做**；**B（生成器双形状）不做**。当前 2.6 组合支持 = C 映射路径。
2. **TS 契约**：默认仍 `typescript:true`；2.7/2.6 生成页均需显式 `typescript:false` 或 TS loader（2.6 + TS loader 未实测；Vite + 2.6 未实测；2.6.14 之外补丁版本未验证）。
3. **@3 legacy Vue2 无 warning**（只 @4 挂）；`component` 路径未单独在 2.6 构建；生成页无 `useComposition`/debug。
4. **手写 `useComposition` 2.6**：需 `isRef`/plain handle，未做自动探测（避免结构猜测）。
5. **能力行 `composition-three-end` 保持 partial**；es-eui AI 画廊 claim 仍按子站守则 `compile`（详情指向映射页/主站；不改 claim 边界）；`order-ops-composition` 仍 `origin=config`（真实 `origin=ai` 仍缺凭据/中继 403 `origin_not_allowed`）。
6. **发布/部署**：主站 v2 未上线（子站 8 个外链实网 404）；三站线上仍旧构建；GitHub blob 404 待 push；未发布/未 push/未部署。
7. **未跑**：axe/键盘专项/全量 a11y（新页定向检查通过）；Firefox/Safari；CLS；英文 54 页；es-eui `/components` chrome；es-pc markdown 复制等 P2 余项（见 `ES-PLUS-BROWSER-AUDIT-REPORT.md` §6）。
8. 性能后续：`adapter-antdv` `icon.ts` 按需化、docs 路由元数据/入口拆块、es-eui 首页/导航拆块；完成后可收紧首屏线。

## 7. 复跑

```bash
node scripts/gen-eui-composition-demo.mjs --check
node scripts/gen-composition-demo.mjs --check
node scripts/check-consistency.mjs
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=vue2
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=subsite-eui subsites.spec.ts
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=subsite-pc subsites.spec.ts pc-composition.spec.ts
npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=ai-gallery-docs
node scripts/check-bundle-budget.mjs
```

## 8. 追加：用户报告 es-eui dev 8080 页面空白（2026-12-18 14:50）

- **现象**：`localhost:8080/#/demos/composition` 左栏/顶栏正常，正文空白；控制台 `[vue-router] Failed to resolve async component: TypeError: (0, vue__WEBPACK_IMPORTED_MODULE_0__.defineComponent) is not a function` + `App` 的 `isComponent` 未定义 warning。
- **根因（非生产缺陷）**：8080 的 dev server 进程 PID 6648 **启动于 2026-12-15 17:29**，早于 C 映射（`es-eui/vue.config.js` 改于 12-18 13:37）。`vue.config.js` 的 `resolve.alias` 是 webpack 启动期配置、HMR 不热更：HMR 加载了新的路由/页面/生成物，但 `vue$` 仍按旧配置解析到真实 Vue 2.6 → 生成片段的 `defineComponent` 为 undefined。**生产构建/Playwright（dist）已用新 alias，均通过**；不是代码或 shim 缺陷。
- **修复**：重启 es-eui dev server（结束旧进程，`npm run serve`；现运行于 8080，managed job `pwsh-a2963d4f3c0747eb`）。重启后 `/demos/composition` 正常渲染：h1 正确、标题正确、0 pageerror / 0 console warning。
- **顺手修复真实 warning**：`es-eui/src/App.vue` 根节点 `:class="{ 'is-component': isComponent }"` 引用了不存在的 computed（仅 `isComponents` 存在；旧代码每页都报 warning、非致命）→ 改为 `isComponents`；重启后控制台干净。
- **文档**：`packages/vue2/README.md` 与 `docs/vue2.md` 增补「改完 `vue.config.js` alias 必须重启 dev server（HMR 不热更；必要时清 `node_modules/.cache`）」。
- **验证**：8080 dev 页面 probe（h1/正文/0 console error）；es-eui 全站 build、`subsite-eui` e2e、`check:vue2-template`/`design-tokens`/`llms` 等见提交记录。
