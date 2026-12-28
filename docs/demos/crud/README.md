# `/demos/crud` 的构建期证据

这一目录是主站整页 CRUD 完整故事页（`/demos/crud`，`es-plus-docs/src/views/DemosCrud.vue`）的**唯一数据源**。
页面只读这里的产物，不手写数字 / 哈希 / diff / verify 结果；所有生成物由 `scripts/gen-crud-demo.mjs` 用真实函数与
MCP 工具 handler 计算并冻结。

```bash
node scripts/gen-crud-demo.mjs            # 生成 / 覆盖产物（docs/demos/crud/ 下非 sources/ 文件）
node scripts/gen-crud-demo.mjs --check    # 重算并逐字节比对（不写盘；含遗留旧产物检查）
```

## 手写输入（`sources/`，不在 `--check` 覆盖范围）

| 文件 | 作用 |
| --- | --- |
| `sources/intent.json` | `generate_scene({ scene: 'crud', intent })` 的手写意图表（**不是模型产物**）；完整配置由它确定性生成 |
| `sources/minimal.config.json` | 最小 `StructuredCrudConfig`（手写；显式写全，验证零告警、零自动修复） |
| `sources/users.data.json` | 本地 mock 的 14 条用户数据（pageSize 8 → 2 页） |
| `sources/patch.json` | 「补 `$id` → rename prop」的字段、`$id` 与目标 prop 名 |

改这些文件后重跑生成器；页面与 `--check` 会跟着变。

## 生成物（全部由脚本产出，禁止手改）

| 路径 | 是什么 | 谁消费 |
| --- | --- | --- |
| `configs/full.json` | `generate_scene` 的 `envelope.config`（实跑区的配置；手写 intent → 确定性生成） | 页面实跑区、矩阵、后续 patch |
| `configs/minimal.json` | 最小配置的冻结副本 | 页面「最小配置」tab |
| `configs/ai-origin.json` | 独立 AI 案例「员工花名册」的 config 原样副本（`origin=ai`，冻结配置可重放） | 页面「AI 来路」tab |
| `configs/ai-origin.provenance.json` | AI 案例的 manifest 元数据：origin / claim / replay / model / nl / promptTrials + `purchase-approval` 不可重放对照 | 页面 AI 来路 |
| `generated/Page.vue` | `generate_scene` 产出的包装 SFC（`envelope.files[1]`） | 页面「生成物 · Page.vue」；宿主可挂路由 |
| `generated/schema.ts` | 生成的 schema 文件（含 `__esPlusSource` 出处；`envelope.files[0]`） | `read_page` 回读；宿主可保存/编译 |
| `generated/page-schema.json` | `generateFromConfig(config, {mode:'schema'}).schema`（实跑区挂的 `CrudPageSchema`） | 页面实跑区 `<es-crud-page :schema>` |
| `generated/read-page.json` | `read_page` handler 的真实回读 + `buildReadPageResult` 结构化结果（含 `CrudPageIR` / `irHost` / losses） | 页面「生成物 · CrudPageIR」 |
| `generated/artifact.json` | 完整 `artifact@3` 信封（含 files 源码 / config / fingerprint / generator / capability） | 下载完整信封 |
| `generated/artifact-summary.json` | 信封摘要投影（省略 `files[].code`；供可读展示） | 页面「生成物 · artifact@3」 |
| `generated/host.json` | `host` 块（`esplus.host@1`：ownership / next / verify / budget） | 页面「生成物 · host」 |
| `generated/host-states.json` | 由真实 `transitionHostState` 逐步校验的 `draft → validated → generated → read → patched → verified` 轨迹 + 非法迁移抛错证明 | 页面「host 状态机」 |
| `generated/scene-call.json` | 本次 `generate_scene` 的真实入参（intent）与结果摘要；含两次调用 fingerprint/host 一致性 | 页面「AI 来路」intent viewer / 证据 |
| `generated/field-matrix.json` | 从完整配置 + mock 数据算出的字段矩阵（查询/表格/表单/弹窗/必填）与统计 | 页面「字段矩阵」 |
| `generated/minimal-check.json` | 最小配置的 `prepareConfig` + `generateFromConfig` 结果：valid / changes 0 / warnings 0 / 计数 | 页面「最小配置」验证行 |
| `patch/step1.ops.json` · `patch/step2.ops.json` | 两步补丁的真实 ops（可直接喂 `es-plus patch --ops`） | CLI 复跑 / 页面 ops viewer |
| `patch/step1.config.json` | 补 `$id` 后的配置（rename 的 base） | step2 / stale-base 的 base |
| `patch/renamed.config.json` | rename 后的配置（未写回 `configs/full.json`） | 重新生成证据 |
| `patch/step1-add-id.json` · `patch/step2-rename.json` | 真实 `patch_config` 结果（`result` 含 baseHash/nextHash/regionHashes/changedRegions/fieldDiff） | 页面「改一次」 |
| `patch/stale-base.json` | 拿旧 `baseHash` 打补丁 → `rejected/stale-base` 且不返回 config | 页面「改一次」 |
| `patch/no-change.json` | 同一补丁重放 → `no-change`、`nextHash === baseHash` | 页面「改一次」 |
| `patch/regenerate.json` | rename 后重新 `generateFromConfig`：列 / 弹窗 / IR 三面同步、IR 带 `$id`、warnings 0 | 页面「改一次」 |
| `verify/pass.json` | `verify_artifact` 对生成物文件的结果（7 项检查） | 页面 verify |
| `verify/after-patch.json` | rename 后重新生成再 verify 的结果 | 页面 verify / 改后校验 |
| `verify/fail.json` | 构造的失败样例：`compileLog` 命中 TS 错误 → `passed=false`（非本页产物真实编译失败） | 页面 verify 失败样例 |
| `mock.js` · `mock-data.json` | 本地 mock 后端（内存数据、请求、保存/删除副作用、CSV）与初始数据；页面实跑区用 | 页面运行区 |
| `provenance.json` | 工具调用序列与结果摘要、交叉校验清单（handler ≡ shared 纯函数 / 复跑逐字节 / 两次生成一致）、输入 SHA-256、契约版本、CLI 命令 | 页面「AI 来路」/「证据与复跑」 |
| `manifest.json` | 每个产物的字节数与 SHA-256（不含 `sources/`） | 页面证据卡 / 守卫 |

## 真实函数 / 工具（生成期调用）

- `generate_scene({scene:'crud', intent})`（MCP handler，full 档）→ `artifact@3` + `host`
- `generateFromConfig`（shared）→ 复跑 `files` 逐字节一致 + `CrudPageSchema`
- `read_page({code: 'generated/schema.ts', ir: true})`（MCP handler）→ config / IR / losses；
  与 `crudIrFromConfig(config).ir` 同一份
- `patch_config`（MCP handler）≡ `applyConfigPatch`（shared）→ 补 `$id` / rename / stale-base / no-change
- `verify_artifact`（MCP handler）≡ `verifyArtifact`（shared）→ pass / 改后 pass / compileLog fail
- `detect_project_target`（MCP handler）→ 读 `es-plus-docs/package.json`，target=vue3（high）
- `transitionHostState`（mcp-server host-protocol）→ 状态机轨迹 + 非法迁移抛错
- AI 来路不做模型调用：`configs/ai-origin.*` 直接取自 `docs/cases/ai-cases.json` 与
  `docs/cases/generated/employee-roster.{config,meta}.json`

生成器自带断言：任何一步与预期不符（例如 rename 没进 `fieldDiff.renamed`、stale-base 返回了 config、
verify 未通过、两次 generate 指纹不同、handler 与 shared 函数结果不一致）都会非零退出，不会产出一份
「看起来像证据」的 JSON。

## 页面 / 守卫 / 集成（root 待接入）

- 页面：`es-plus-docs/src/views/DemosCrud.vue`（直接相对导入 `../../../docs/demos/crud/**`，**没有站点镜像副本**；
  Vite dev/build 都从仓库 `docs/` 读取）。
- e2e：`__tests__/e2e-runtime/tests/crud-demo.spec.ts`（`ai-gallery-docs` project，`testMatch` 已包含 `crud-demo`）。
  ```bash
  npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=ai-gallery-docs crud-demo.spec.ts
  ```
- 建议 npm script（root 的 `package.json`）：
  - `"crud-demo:gen": "node scripts/gen-crud-demo.mjs"`
  - `"check:crud-demo": "node scripts/gen-crud-demo.mjs --check"`
  并纳入 `check:consistency` / CI（与 `check:artifact-freshness` 等同一类新鲜度守卫）。
- 页面元信息：`es-plus-docs/src/utils/page-meta.ts` 增加 `'demos-crud'` 条目（页面已调用 `usePageMeta('demos-crud')`）；
  title 不含数字/百分号且 ≤30 字、description 20–120 字（`check:page-meta` 口径）。
- 导航 / 搜索 / sitemap / llms：`/demos/crud` 需进入 `docs/product/navigation.json`（如仍由它驱动）、
  `scripts/gen-search-index` / `gen-sitemap` / `gen-llms` 的数据源；本页侧栏已由 root 接入（截图可见「整页 CRUD → 完整示例」）。
- 站内声明守卫（如 `check:site-claims` / `check:doc-numbers`）若扫描页面里的百分比：本页所有数字都从
  `docs/brand/one-config-diff.json`、`docs/cases/cases-metrics.json`、`docs/tri-render/pairs.json` 与生成物读取，
  没有字面量；如守卫只认文本字面量需按 root 的既有规则调整，不要改数字。
- 设计 token：`DemosCrud.vue` 的 scoped CSS 只用 `var(--es-*)` / 既有 Element Plus 别名，无新增字号/颜色/间距字面量；
  若 `check:design-tokens` 仍报新增，请以该守卫输出为准（不要 `--bless` 掩盖）。
- `docs/demos/crud/` 之外没有修改任何业务源码；没有新增站点镜像目录。

## 边界（与页面口径一致）

- 运行区是**本地 mock**：内存数据、无真实网络请求、无登录/权限/错误处理；刷新恢复 14 条。
- 完整配置来自**手写 intent**，不是模型产物；AI 来路是独立案例「员工花名册」（origin=ai，冻结配置可重放），
  采购申请审批页是「AI 生成但不可重放」；本页没有做「同一 intent 的 AI 版本」。
- `patch` 只返回新 config + diff，不写盘；`verify_artifact` 只判文件形状/路径/结构/compileLog，不运行编译器；
  `artifact@3` 的 fingerprint 是内容身份（SHA-256），不是安全签名；`host` 不参与指纹。
- 三端：同一份配置/契约可运行；wrapper/组件/能力按端适配，视觉跟随各自 UI 库；本页用户管理只在主站运行，
  三端证据是合同审批 / 员工花名册案例。发布状态：`master` 分支的新能力（artifact@3 / patch@1 / host@1 等）已随 2.1.0 发布（2026-12-18）
  （见 `docs/product/release-state.json`）。
