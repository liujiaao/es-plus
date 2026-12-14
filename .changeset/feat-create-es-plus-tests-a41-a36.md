---
"create-es-plus": minor
---

A41（脚手架无单测）+ A36（MCP 修复循环边界未写进文档）。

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

| 用例 | 断言要点 |
| --- | --- |
| `isValidTarget` | 只接受三端；`vue4`/空串/`null`/`1` 一律拒绝 |
| `RENDERERS` | 三端齐全，且每个模板目录都有 `package.json` + `index.html` |
| `isEmptyEnough` | 不存在 / 空目录 / 只有 `.git` → 可写；有其它文件 → 不可写 |
| `copyTemplate` | 递归拷贝；**`_gitignore` 还原成 `.gitignore`**（npm 发包会剥掉真实 dotfile） |
| `rewritePackageName` | 只改 `name`，`version`/`dependencies` 原样保留；缺 `package.json` 时静默跳过 |
| `writeMcpConfig` | 写出 `.mcp.json`，server 指向 `@es-plus/mcp-server` |
| 端到端形状 | 三端各拷一次模板 → 改包名 → 写 MCP，产物自洽且**声明了对应渲染包** |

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
