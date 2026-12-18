# create-es-plus

## 0.2.0

### Minor Changes

- 1df605f: A41（脚手架无单测）+ A36（MCP 修复循环边界未写进文档）。

  ## A41：`create-es-plus` 此前**没有任何单测**

  脚手架生成的东西坏了，只有用户 `npx create-es-plus` 之后才会发现 —— 台账里这是确认未解决项。

  ### 改法：把纯函数导出 + CLI 条件执行

  `src/index.ts` 里所有逻辑都是模块私有、末尾直接 `run().catch(...)`，**import 就会执行 CLI**，
  没法单测。改成：

  - 导出 `isValidTarget` / `isEmptyEnough` / `copyTemplate` / `rewritePackageName` /
    `writeMcpConfig` / `TEMPLATES_DIR` / `RENDERERS`；
  - 末尾改为 `if (invokedDirectly) run()`（比较 `process.argv[1]` 与 `import.meta.url`）——
    被 import 时不执行。

  ### 8 条单测（`__tests__/create-es-plus.spec.ts`）

  | 用例                 | 断言要点                                                                     |
  | -------------------- | ---------------------------------------------------------------------------- |
  | `isValidTarget`      | 只接受三端；`vue4`/空串/`null`/`1` 一律拒绝                                  |
  | `RENDERERS`          | 三端齐全，且每个模板目录都有 `package.json` + `index.html`                   |
  | `isEmptyEnough`      | 不存在 / 空目录 / 只有 `.git` → 可写；有其它文件 → 不可写                    |
  | `copyTemplate`       | 递归拷贝；**`_gitignore` 还原成 `.gitignore`**（npm 发包会剥掉真实 dotfile） |
  | `rewritePackageName` | 只改 `name`，`version`/`dependencies` 原样保留；缺 `package.json` 时静默跳过 |
  | `writeMcpConfig`     | 写出 `.mcp.json`，server 指向 `@es-plus/mcp-server`                          |
  | 端到端形状           | 三端各拷一次模板 → 改包名 → 写 MCP，产物自洽且**声明了对应渲染包**           |

  全部在 `mkdtemp` 临时目录里跑，不碰仓库文件。

  ### 接入 CI

  `e2e.yml` 的单测矩阵加上 `create-es-plus`（此前它不在矩阵里，所以即使有测试也不会在 CI 跑）；
  `package.json` 加 `test` + `pretest`（先 `tsc` 构建）。

  ## A36：MCP 侧没有 repair loop —— 把边界写进文档

  公开文档 `mcp-server.md` 新增一节「边界：修错循环在**宿主**那边，不在 MCP 这边」，
  用一张表说清分工：生成/校验给改法在 MCP，**拿着改法重试、编译、跑测试在宿主**。
  并写明三条原因：静默修正会改变用户意图、重试预算属于调用方、越权改 schema 外的东西
  是这类工具最容易出的错。同时指出：要「一次到位」用 `generate_scene`（确定性，无需修复循环）。

  这条是文档缺口而非代码缺陷 —— 但「架构红线没人写」等于下一个人会重新讨论一遍。

  ## 验证

  - `create-es-plus` 单测 **8 条全绿**；`tsc --noEmit` 通过；
  - `npm run llms:gen` 已按文档改动重生成镜像与子站索引；
  - `check:consistency` **180/180**。

### Patch Changes

- 1df605f: A39（工具 per-call 超时/取消）+ A40（脚手架 smoke 定期复检）。

  ## A39：MCP 工具此前**没有时间上限、也不看取消信号**

  此前每个工具都是「调用 → 等 handler 返回」。对本仓的工具不是理论问题：

  - 生成器是纯计算，但输入可以很大（整份 schema / 深嵌套 surfaces）；
  - 宿主（IDE / Agent）有自己的超时预算，超时后**无法通知我们** —— 我们这边继续算，
    占着 CPU/内存，而宿主已经放弃了这次结果；
  - 用户点取消时 SDK 会在 `extra.signal` 上发 abort，但 handler 从没看过它。

  结果：宿主看到超时，我们却不知道；下一次调用叠加上一次没结束的计算。

  ### 修法：挂在**已有的唯一包装点**

  `_arg-guard.ts` 里那个 wrapped 函数已经同时覆盖 `registerTool` 与旧式 `tool` 两条注册路径 ——
  就在这里套 `withToolTimeout(name, () => handler(args, extra), extra)`，不另开注册链。
  新工具自动继承，不需要记得加。

  行为：

  | 情形                        | 结果                                                                                                         |
  | --------------------------- | ------------------------------------------------------------------------------------------------------------ |
  | `extra.signal` 已 abort     | 立即回「已取消」，**不启动 handler**                                                                         |
  | handler 超时（默认 60s）    | `isError: true` + 工具名 + 「本次**没有产出任何结果**」+ 两条改法（拆小输入 / 设 `ES_PLUS_TOOL_TIMEOUT_MS`） |
  | 执行中被 abort              | 立即结束，回「已被宿主取消」                                                                                 |
  | 同步抛错                    | **照常冒泡**（不能被当成超时吞掉）                                                                           |
  | `ES_PLUS_TOOL_TIMEOUT_MS=0` | 关闭超时（本地调试大输入的逃生舱）                                                                           |

  为什么默认 60s：本仓最快工具 <50ms、最慢的 `generate_composition` 压测 <2s ——
  60s 已比正常慢两个数量级，只会命中「输入异常巨大」或「逻辑死循环」。

  ### 7 条单测

  快返回透传 / 同步抛错冒泡 / 超时错误含工具名与两条改法且明确「没有产出任何结果」/
  开始前已取消不启动 handler / 执行中取消立即结束 / `0` 关闭 / 环境变量解析（含非法值回落默认）。

  ## A40：脚手架 smoke 只在改脚手架时触发

  workflow 原本刻意只在 `packages/create-es-plus/**` 变动时跑（它要真 `npm install` + `vite build`，
  比静态守卫慢一个量级），且**刻意测 `latest`**（复刻用户真实体验）。

  缺口在于：模板里 `@es-plus/*` 固定写 `latest`，于是「新发布的包与模板不兼容」要等到
  **下一次有人动脚手架**才会暴露 —— 中间可能隔几周，而用户是这期间踩到的。

  修法：加 `schedule: cron '0 3 * * 1'`（每周一 03:00 UTC，北京时间 11:00）——
  不需要任何代码改动，专门探测「模板 + latest」这对组合的漂移。

  ## 顺带：新源码文件触发了「快照过期」守卫

  新增 `_tool-timeout.ts` 改变了 mcp-server 的源码指纹 → `check:surface-budget` 立刻报
  「tools/list 快照已过期」。这正是第 44 轮加的新鲜度判据在起作用（此前它只读快照、
  源码改了也不报）。重生成快照后恢复：front-door 23.5 KB / 26 KB，full 347.3 KB / 348 KB。

  ## 验证

  - mcp-server 单测 **444 条**（437 + 7 新增）；
  - `check:consistency` **180/180**；
  - `check:surface-budget` 恢复绿（快照已重生成）。

## 0.1.2

### Patch Changes

- ae61615: 主页与模板 README 的三站链接切到生产域名（`main.esplus-ai.com` / `antdv.esplus-ai.com` /
  `esui.esplus-ai.com`），GitHub Pages 保留为镜像；包元数据 `homepage` 一并更新。

## 0.1.1

### Patch Changes

- b71d8c5: README 补三站线上演示互链

  npm 包页展示的就是仓库 README，而 `npm create es-plus` 是新用户的第一入口。补上
  Vue 3 + Element Plus / Vue 3 + Ant Design Vue / Vue 2 + Element UI 三个可运行站点与
  仓库链接，让「选完渲染器能长什么样」在安装前就能看到。

  本次为文档改动，唯一目的是刷新 npm 包页（源码与模板未变）。
