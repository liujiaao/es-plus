---
title: 'MCP Server'
route: '/guide/mcp-server'
canonical: 'https://main.esplus-ai.com/guide/mcp-server/'
source: 'es-plus-docs/src/docs/mcp-server.md'
type: 'guide'
---
# @es-plus/mcp-server

`@es-plus/mcp-server` 是 ES-Plus 官方的 MCP (Model Context Protocol) Server，让 AI 编码工具一行配置即可获得 @es-plus/vue3 的 CRUD 页面生成能力。

## 什么是 MCP？

MCP (Model Context Protocol) 是 Anthropic 提出的开放协议标准，用于连接 AI 助手与外部工具/数据源。通过 MCP，AI 编码工具可以：

- 调用 **Tools**（工具）—— 执行操作，如生成代码、校验配置
- 读取 **Resources**（资源）—— 获取上下文信息，如 Schema 定义、类型文档
- 使用 **Prompts**（提示模板）—— 获取结构化的系统提示

ES-Plus 的 MCP Server 将组件库的能力暴露给 AI 工具，让 AI 能够**精准**生成 @es-plus/vue3 的配置代码。

## 客户端兼容矩阵

| 客户端 | MCP 支持 | 推荐配置位置 |
|---|---|---|
| **Claude Code (CLI)** | ✅ 官方支持 | `~/.claude.json` 或项目根 `.mcp.json` |
| **Claude Desktop** | ✅ 官方支持 | `claude_desktop_config.json` |
| **Cursor** | ✅ 官方支持 | `.cursor/mcp.json` |
| **Windsurf** | ✅ 官方支持 | `~/.codeium/windsurf/mcp_config.json` |
| **VS Code (GitHub Copilot)** | ✅ Insiders 频道已支持 | `.vscode/mcp.json` |
| **Continue** | ✅ 0.9+ 支持 | `~/.continue/config.json` |
| **Cline / Roo Code** | ✅ 支持 | 客户端 GUI 内配置 |
| **Claude Web (claude.ai)** | ❌ 暂未提供 MCP 客户端 | — |
| **GitHub Copilot Chat (Stable)** | ❌ 仅 Insiders 频道 | — |
| **OpenAI Codex / Codex CLI** | ❌ **不支持 MCP 协议** | — |
| **Cody** | ⚠️ 早期版本不支持，新版本未验证 | — |

::: warning
**Codex / Claude Web / Copilot Stable 上"配置失败"不是本包的问题** —— 它们目前根本没有 MCP 客户端实现。请先查上表确认你的客户端在 ✅ 行。
:::

## 配置（按稳定性从高到低）

### 方式 A — 全局安装 + 直接命令（**强烈推荐**，最稳）

```bash
npm i -g @es-plus/mcp-server
```

然后在客户端配置文件里指向已安装的可执行文件：

```json
{
  "mcpServers": {
    "es-plus": {
      "command": "mcp-server-es-plus",
      "args": []
    }
  }
}
```

**为什么推荐**：进程启动 < 200ms，不再走 `npx` 的网络/缓存解析流程，**避免大多数 MCP 客户端的 10-30 秒连接超时**。

升级：`npm update -g @es-plus/mcp-server` 即可。

### 方式 B — npx 启动（无需预装，但首次冷启动慢）

```json
{
  "mcpServers": {
    "es-plus": {
      "command": "npx",
      "args": ["-y", "@es-plus/mcp-server"]
    }
  }
}
```

::: warning 关键提示
**首次运行 `npx -y` 会从 npm 下载本包及依赖，慢网络下耗时 30-90 秒**。多数 MCP 客户端的连接超时是 10-30 秒，因此你可能看到"连接失败"——这通常**不是配置错误，是 npx 还没下完**。等待完成后下次启动会快得多（命中本地 npx 缓存）。

中国大陆用户建议先 `npm config set registry https://registry.npmmirror.com/` 加速下载。
:::

### 方式 C — 本地路径（贡献者 / 自托管）

```bash
git clone https://github.com/liujiaao/es-plus.git
cd es-plus/packages/mcp-server
npm install
npm run build
```

```json
{
  "mcpServers": {
    "es-plus": {
      "command": "node",
      "args": ["/abs/path/to/es-plus/packages/mcp-server/build/index.js"]
    }
  }
}
```

## 各客户端具体配置示例

::: tip
下面所有示例都用**方式 A（全局安装后的直接命令）**。如果坚持用 npx，把 `"command": "mcp-server-es-plus"` 替换为 `"command": "npx"`、`"args": []` 替换为 `"args": ["-y", "@es-plus/mcp-server"]` 即可。
:::

### Claude Code (CLI)

```bash
claude mcp add es-plus -- mcp-server-es-plus
```

或在项目根 `.mcp.json`：

```json
{
  "mcpServers": {
    "es-plus": { "command": "mcp-server-es-plus", "args": [] }
  }
}
```

### Cursor

`.cursor/mcp.json`：

```json
{
  "mcpServers": {
    "es-plus": { "command": "mcp-server-es-plus", "args": [] }
  }
}
```

### Windsurf

`~/.codeium/windsurf/mcp_config.json`：

```json
{
  "mcpServers": {
    "es-plus": { "command": "mcp-server-es-plus", "args": [] }
  }
}
```

### VS Code (GitHub Copilot Insiders)

`.vscode/mcp.json`：

```json
{
  "servers": {
    "es-plus": { "command": "mcp-server-es-plus", "args": [] }
  }
}
```

### Continue

`~/.continue/config.json` 的 `experimental.modelContextProtocolServers` 数组里加：

```json
{
  "experimental": {
    "modelContextProtocolServers": [
      { "transport": { "type": "stdio", "command": "mcp-server-es-plus", "args": [] } }
    ]
  }
}
```

### Claude Desktop

`claude_desktop_config.json`：

```json
{
  "mcpServers": {
    "es-plus": { "command": "mcp-server-es-plus", "args": [] }
  }
}
```

> **前提**：Node.js >= 18；项目已安装 `@es-plus/vue3` + `element-plus`（Vue 3）或 `@es-plus/vue2` + `element-ui`（Vue 2）。

## 两份校验器：谁是权威（A11）

仓库里同时存在两套校验器，它们**管的不是同一件事**，这一点必须讲清楚 ——
否则会出现「AI 说配置合法，我按 `schemas/*.schema.json` 校验却失败」这种困惑：

| 校验器 | 位置 | 管什么 | 结论的效力 |
| --- | --- | --- | --- |
| **Zod**（权威） | `@es-plus/shared` 的 `StructuredCrudConfigSchema` | **主产物**（页面配置）：字段、列、按钮、弹窗、动作 | **最终裁决**。生成器、自修复循环、`generate_scene` 全走它 |
| Ajv | `@es-plus/shared` 的 `schema-validator` | 按 `schemas/*.schema.json`（JSON Schema）校验**裸 JSON** | 只对 `validate_config` 这条路径负责，**不代表主产物合法** |

### 冲突时以谁为准

**以 Zod 为准。** 两份结论不一致时，正确做法是「按 Zod 的结果改配置」，
而不是反过来改 Zod —— 主产物的形状、默认值、跨端语义都定义在 Zod 侧；
JSON Schema 是发给外部工具/编辑器用的**投影**，不是第二份事实。

> 为什么不允许「两套都当权威」：两套定义必然会漂移（改了一边忘另一边），
> 而漂移的表现是「同一份配置在不同入口得到相反结论」—— 用户无法判断该信谁。
> 所以运行时代码里 **Ajv 只允许出现在 `schema-validator.ts` 一个文件**
> （守卫 `check:validation-boundary` 会在别的源码里出现 Ajv 时判红）。

## 边界：修错循环在**宿主**那边，不在 MCP 这边

调用 AI 生成配置时，最常见的疑问是：「校验失败了，谁负责改到通过？」——
答案是**宿主（IDE / Agent）**，不是本 MCP Server。这是架构红线，不是偷懒：

| 环节 | 谁做 | 为什么 |
| --- | --- | --- |
| 生成配置 | MCP 工具 | 输入意图 → 输出结构化配置 |
| 校验并给出**可操作的改法** | MCP 工具（`validate_config`） | 错误必须带「改成什么」，否则宿主无从下手 |
| 拿着改法重试 | **宿主 / Agent** | 重试要花模型的 token 与轮次，属于调用方的成本与策略 |
| 编译产物、跑测试 | 宿主的工程环境 | 本库不知道你的构建链、mock、接口 |

所以本 Server 只保证「失败时**说清楚怎么改**」（见 `validate_config` 的 `suggestions`），
**不**自动重试、**不**偷偷修正用户配置。原因：

1. 静默修正会改变用户意图 —— 你以为生成的是 A，实际被改成了 B；
2. 重试预算应由调用方决定（模型选择、成本上限、超时都在那侧）；
3. 让「机器改」越权修 schema 之外的东西（比如删掉一个它不认识的字段），
   正是这类工具最容易出的错。

需要「一次到位」时，用 `generate_scene`（前门）：它内部是**确定性**的，
同一输入必出同一产物，不需要修复循环。

## AI 生成面的边界：哪些能生成、哪些必须手写（A23）

「能不能让 AI 生成图表 / 复杂上传 / 权限编排？」——**不能，而且这是刻意的。**
本库把能力分成四层，每层的生成方式与代价都不同：

| 层 | 形态 | 谁来写 | 例子 |
| --- | --- | --- | --- |
| **A · 前门声明式** | 纯数据配置，`generate_scene` 一步可达 | **AI 生成** | CRUD 页、查询表单、表格、弹窗 |
| **B · 组合页声明式** | 仍是数据；前门通过 `generate_composition` 组装 | AI 生成 + 一次组装 | 多片段拼页、自定义区块顺序 |
| **C · 逃生舱** | 函数值 / 源码串（`render`、`escapeHatch`） | **人工**（AI 只给骨架） | 单元格自定义渲染、特殊按钮行为 |
| **D · 非生成目标** | 宿主编排 / 组件命令式 API | **人工** | 图表库、复杂上传、权限编排、跨页联动 |

C、D 两层不是「还没支持」，而是**有意不收进生成面**：它们要么依赖宿主环境（图表库、
上传后端、权限模型），要么需要读调用方源码上下文 —— AI 生成出来必然是「看起来对、
跑起来错」。正确的做法是让人写，并让数据层保持可生成。

### 为什么不提供通用 `rawCode` 注入槽

有人会问：给个 `rawCode: string` 直接把任意代码塞进产物，不就能覆盖一切了？
**我们不做这个。** 三条理由，每一条都直指本库的核心价值：

1. **产物必须是可校验的数据**。`rawCode` 一旦进来，它就无法被 Zod 校验、
   无法被 schema 约束、无法给出「改成什么」的修复建议 —— 本库「AI 说我修好了」的可信度就没了。
2. **三端等价会破**。同一段代码在 Vue 3 / Vue 2 / Ant Design Vue 上不一定成立；
   「一份配置三端渲染」是本站所有宣传的前提，raw code 是它唯一的漏洞。
3. **可 diff 性会破**。配置可以 diff、可以 review、可以回滚；注入的代码片段不行 ——
   而「长期可维护」正是配置驱动最大的收益。

### 需要「生成之外」的能力时怎么办

按优先级：

1. **先用声明式表达**：多数需求（列渲染、按钮、弹窗内容）已经有声明式配置项；
2. **再用 C 层逃生舱**：`render` 这类**有类型、有位置**的扩展点，AI 只生成骨架，人填逻辑；
3. **仍不够 → 宿主自绘**：把该区块留在应用里，用组合页（B 层）给数据部分占位；
4. **确实要新能力 → 提 issue 做成 A/B 层**：让它是**数据**，而不是让用户手里多一段代码。

> 实时的能力矩阵（场景 × 能力、前门可达性）由源码生成：
> `docs/ai/ai-capability-matrix.json`（禁止手改），本站 `/capabilities` 页的「AI 意图键台账」区展示的就是它。

## Prompt 的 role 限制（A35）

用 `prompts/get` 取 `crud-page` 这类 prompt 时，返回的 `messages` **只有 `user` / `assistant` 两种角色**
（MCP 协议如此），所以我们会把「system 级指令 + few-shot 教学」放进第一条 **user** 消息里。

这不是实现偷懒，是协议的硬约束 —— 但读者必须知道后果：

| 你可用的通道 | 指令以什么身份到达模型 | 建议 |
| --- | --- | --- |
| **工具调用**（`generate_scene` 等） | 参数 + 工具描述（宿主通常以 system/tool 身份呈现） | **首选**。产物由工具直接返回，不经模型转述 |
| **Prompt**（`prompts/get`） | 全文落在 user 角色 | 宿主若需要 system 语义，应在自己的客户端里把它**重新映射**为 system 消息 |
| 服务器级 `instructions` | 由宿主按 MCP 规范注入 | 长期在线场景用它做常驻引导，比每次塞进 user 更省 token |

换句话说：`crud-page` prompt 是给「不想接工具、只要一段可粘贴提示词」的场景准备的；
如果你在写客户端，优先走工具 + `instructions`，不要依赖 prompt 的 role 语义。

## 故障排查（Troubleshooting）

按出现频率排列，**90% 的"启动失败"是前两个**。

### 1. 配置后客户端报"连接失败 / connection timeout"

**原因**：用了方式 B (`npx -y`)，首次运行需要从 npm 下载包，慢网络 30-90 秒，超过客户端默认 10-30 秒超时。

**解决**：
- 切换到**方式 A**（全局安装）—— 进程启动 < 200ms，不再依赖 npx
- 如果坚持用 npx，先在终端手动跑一次 `npx -y @es-plus/mcp-server --version` 让本地 cache 命中，再启动客户端
- 中国大陆用户：`npm config set registry https://registry.npmmirror.com/`

### 2. Windows 下 npx 找不到 / spawn 错误

**原因**：
- npm 全局 bin 没在 PATH 里
- 用户路径含中文/空格（如 `C:\Users\张三`），npx cache 写入失败
- PowerShell vs CMD vs Git Bash 的 PATH 差异

**解决**：
- 优先用方式 A：装完后在终端跑 `mcp-server-es-plus --version`，能输出版本即说明 PATH OK
- 排查 PATH：`npm config get prefix` 输出的目录加进 `%PATH%`
- 路径含中文用户：用方式 C（本地路径）+ 写绝对路径绕开

### 3. 启动后立即断开 / "Unexpected token" / JSON parse error

**原因**：MCP 用 stdio 通信，**stdout 是协议管道**，任何 `console.log` 输出都会被当成 MCP 消息，客户端 JSON parse 失败 → 断连。

**解决**：本包源码已确保所有日志走 `process.stderr`。如果还看到这种错，多半是 Node 版本不够（见下条），或本机有 npm warning 写到 stdout。先排查 Node 版本。

### 4. "SyntaxError: Unexpected token '??=' / 私有字段"

**原因**：Node 版本 < 18。本包用了 Node 18+ 语法。

```bash
node --version    # 必须 >= 18.0.0
```

建议用 [nvm](https://github.com/nvm-sh/nvm) 切到 Node 20 LTS。

### 5. AI 调用工具返回的 schema 类型不对 / 协议版本错

**原因**：MCP SDK 协议版本与某些老客户端不匹配。本包用 `@modelcontextprotocol/sdk@^1.0.0`，要求客户端的 SDK 在 1.x。Continue 0.8.x、Cursor 0.40 之前的版本都有兼容性问题。

**解决**：升级 AI 客户端到最新版。

### 6. 多客户端同时连，进程频繁重启

**原因**：每个客户端开独立 stdio 子进程。这是 MCP 协议预期行为，不是 bug——但占资源。当前未提供 HTTP transport 选项，如有强需求请提 issue。

### 7. 工具 `detect_project_target` 返回错误

**原因**：客户端没有把 `package.json` 的内容传给工具。

**解决**：在描述里明确说"我的 package.json 内容如下：..."，或让 AI 先读项目文件再调工具。

### 自检命令

```bash
mcp-server-es-plus --version    # 输出版本号
mcp-server-es-plus --help        # 用法说明
```

> 若这两条命令**没有任何输出、直接挂住**，说明装的是 1.4.1 或更早的版本 —— 那些版本没有 CLI 参数处理，会把参数当普通启动参数忽略。请升级后再自检。

## MCP Tools（可调用工具）

配置完成后，AI 工具会自动发现并使用以下 **23 个工具**（默认 `full` profile；设 `ESPLUS_MCP_PROFILE=front-door` 时隐藏 6 个重量级/兼容/legacy 入口，只留场景路由器、组合页与确定性支撑工具）：

| 工具 | 定位 | front-door |
|------|------|:----------:|
| `generate_scene` | **前门 / 场景路由器**：按「要建什么」（crud / table / form / dialog）+ 场景意图表生成，产物与旧工具逐字节相同 | ✅ |
| `generate_composition` | **组合页**：把多个独立片段（table / form / dialog）装成一张能跑的 `Page.vue`，接线由运行时契约确定，也接受显式 `wires`；P1-4 @4 另支持不透明 `component`、`slot`、`layout`（stack/grid/tabs）与 wire `guard`（vue3/antdv 运行时页 + vue2 Options API 内联页；旧形状仍 @3） | ✅ |
| `generate_crud` | **兼容入口（adapter）**：与 `generate_scene` 的 `scene='crud'` 逐字节相同，保留旧工具名 | ⛔ |
| `generate_form` | 单面片段：独立 `<es-form>` SFC | ⛔ |
| `generate_table` | 单面片段：独立 `<es-table>` SFC | ⛔ |
| `generate_dialog` | 单面片段：独立 `useXxxDialog()` composable 或 `<es-dialog>` SFC | ⛔ |
| `detect_project_target` | 读宿主 `package.json` 判定 `vue3` / `vue2` / `antdv` | ✅ |
| `validate_config` | 确定性校验配置（只判不改） | ✅ |
| `ingest_schema` | OpenAPI / JSON Schema / 示例 JSON / TS 接口 / SQL DDL → 草拟配置 | ✅ |
| `refine_config` | 对已 pin 的配置做一轮精修：校验 + 结构化 diff | ✅ |
| `validate_intent` | **生成前校验**：能力报告（accepted/degraded/unsupported/missing）+ 逐字段问题（面归属、重复 prop、缺 formtype、label 不在规格里） | ✅ |
| `coverage_report` | **覆盖分级**：按 P9 能力台账给规格清单逐页判定 L1 直出 / L2 直出+扩展点 / L3 需宿主代码；可选 `spec` 校验 `evidence[].quote` 逐字来自原文 | ✅ |
| `read_page` | **回读闭环**：从上一轮生成物无损读回出处（`__esPlusSource`），并机械投影出可直接喂前门的 `surfaces`；`lossy[]` 逐条说明输入与产物的差异；传 `ir:true` 另返回 `CrudPageIR`（`es-plus.crud@4`，与 `crudIrFromConfig` 同源；组合页无单页 IR） | ✅ |
| `patch_config` | **P2-1 patch@1**：对 `StructuredCrudConfig` 打 JSON-Patch 子集（`add/remove/replace/test`、`stale-base`/`no-change`、`$id` rename）；返回新 config / diff，**不写盘** | ✅ |
| `verify_artifact` | **P2-2 确定性校验**（只判不改）：文件形状 / 安全相对路径 / target·mode / `.vue` 结构 / `compileLog` 错误特征；返回 `{ passed, checks, failures, summary }`，`summary.compile` 区分 skipped/clean/error；真实构建证据用 CLI `es-plus verify` | ✅ |
| `esplus_claim` | **handoff@1 宿主区认领**：认领 host 区（重生成保留）或声明 managed 区接管（后续重生成冲突） | ✅ |
| `esplus_eject` | **handoff@1 整页接管**：eject 后以该页为 base 重生成返回 `ejected` 冲突，不覆盖 | ✅ |
| `list_form_types` | 列出全部 `formtype` 及其渲染器 | ✅ |
| `get_component_api` | 组件 API / 类型文档 | ✅ |
| `scaffold_page` | 最小页面脚手架 | ✅ |
| `doctor_page` | 静态检查宿主入口是否满足 preflight 清单 | ✅ |
| `generate_crud_from_config` | **ADVANCED**：已持有类型化配置时的直通生成 | ⛔ |
| `generate_crud_schema` | **LEGACY FALLBACK**：正则 → CrudPageSchema + 包装 SFC | ⛔ |

**宿主闭环（P2-2）**：三个生成工具的成功信封在 `structuredContent.host` 携带 `esplus.host@1` 块（`state` / `ownership` / `preflight` / `runtime` / `preview` / `verify` / `next[]` / `budget`）；`next[]` 只指向当前 profile 已注册的工具（`read_page` / `verify_artifact` / `generate_composition`）；`host.ownership.patch = { contract: 'es-plus.patch@1', via: 'mcp-tool', tool: 'patch_config' }`；`host` 不参与 `fingerprint`。完整契约见资源 `esplus://host-protocol` —— 与 `host` 块构造、`verify_artifact` 校验逻辑同一源码模块。

> profile 是**工具面**的开关，不是能力差异：被隐藏的兼容入口与三个单面片段，产物都能由 `generate_scene` 的对应 `scene` 逐字节复现（同一组发射器，`check-scene-parity` 断言）；高级/legacy 三个则只在 `full` 档可见。隐藏它们是为了让宿主在前门与旧入口之间没有选择歧义，同时把每轮必读的 `tools/list` 从约 350.8 KB 压到约 26.2 KB。提示词、resources 与工具描述会按同一份 profile 同步调整。

### generate_scene（前门 / 场景路由器 / SCENE ROUTER）

**功能**：按「用户要建什么」而不是「记得哪个工具名」来生成。入参是 `{ scene, intent }`：`scene` 取 `crud` / `table` / `form` / `dialog`，`intent` 是该场景的意图表 —— `scene: 'crud'` 时与 `generate_crud` 的入参完全相同（`name` / `apiUrl` / `surfaces` / 可选旋钮），片段场景则与 `generate_table` / `generate_form` / `generate_dialog` 的入参相同。路由与发射由确定性代码完成，产物与对应旧工具**逐字节相同**，因此可以在 `full` 档的旧入口与 `front-door` 档的场景入口之间无感切换。

**何时使用**：当你想显式命名产物类别（页面 / 独立表格 / 独立表单 / 弹窗）时。多个片段要装进**同一张页面**时用 `generate_composition`；普通列表/表格页面用 `scene: 'crud'`（`full` 档的 `generate_crud` 是同一条路径的兼容别名，`front-door` 档不注册）。

**handoff@1（P1-3b）**：`scene: 'crud'` 可传 `handoff: true` 在 `Page.vue` 注入 `toolbar` host 区与 `// __esPlusHandoff` 元数据；传 `base`（SFC 页面字符串，或 schema 模式 `[{path,code}]`）重生成时**逐字节保留宿主区**、重写 managed 区。managed 手改 → `isError`（文本含 `region-modified`）；eject 后的页面 → `isError`（`ejected`）；claim 的 managed 区 → `region-claimed`；无编辑且意图不变 → 文本与信封逐字节相同。信封 `files[].regions` 记录逐文件分区与哈希；配套 `esplus_claim` / `esplus_eject`。

### esplus_claim / esplus_eject（handoff@1 宿主侧）

- `esplus_claim({ pageRef, regionId })`：`pageRef` 是带 `// __esPlusHandoff` 元数据的整页源码。认领 host 区（如 `toolbar`）→ 记录 `claimed`，重生成继续逐字节保留；声明 managed 区（`page` / `schema`）→ 记录接管，后续 base 重生成返回 `region-claimed`；幂等；未知区 `region-not-found`、无元数据 `no-handoff-meta`。返回更新后的整页源码。
- `esplus_eject({ pageRef, files? })`：接管整页（`ejected: true`，可选 `ejectedFiles`）→ 后续 base 重生成返回 `ejected` 冲突、不覆盖。返回更新后的整页源码。
- 两者都不生成代码，只改页面里的 handoff 元数据；宿主保存返回的源码后再交给 `generate_scene({ scene:'crud', base })`。

### generate_composition（组合页 / PAGE COMPOSER）

**P1-4 @4 增量**：节点形状扩展到三种 —— `{kind:'fragment', scene, intent}`（旧 `{id, scene, intent}` 仍接受）、
`{kind:'component', component, importFrom, manifest:{exposes,emits}}`（不透明宿主组件：无意图、无内省、不生成逻辑；未接线的 emit 自动升级为
页面事件 `<node>:<emit>`）、`{kind:'slot', slot}`（`default` → `<slot />`）。可传 `layout: { type:'stack'|'grid'|'tabs', regions:[{id, children}] }`
（children = 节点 id 或 `@slot`，每个节点恰好放置一次）；wire 支持 JSONLogic 子集 `guard`（求值上下文 `{action,node,row,payload}`，不满足不执行）。
@4 的信封 `contract` 为 `es-plus.composition@4`，含 `layout`/`components`/`slots`；vue3/antdv 生成运行时组合页（`useComposition`），
vue2 生成 Options API 内联页（`$refs` + 内联 `__dispatch`，guard 用 `evalExpr` 现场求值）；旧形状仍输出 `@3`；`read_page` 回读的
`compositionPlan` 可原样重放（逐字节相同）。

**功能**：把独立片段装配成一张页面 —— 产物是一份 `Page.vue` 加每个节点一个文件。入参 `{ name?, target?, behavior?, nodes: [{ id, role?, scene, intent }], wires? }`，每个节点只放该场景的独立工具入参。`form` 至多一个（多表单的 `submit` 语义无法确定性区分），`table` / `dialog` 可以多个（master-detail、多弹窗）。接线由 `ARTIFACT_RUNTIME` 确定性派生：

- 行按钮 key 与某个弹窗节点 id 相同 → 打开该弹窗（标题取弹窗 `intent.defaultTitle`，缺省用注册表标题），否则升级为页面事件 `row-action`；
- 查询 → **默认表** `reload(model)`（新搜索回第 1 页）；重置 → `reload()`（片段先清空字段）。默认表 = `role: 'master'` 的 table，否则页面里唯一的 table；多表且两者都没有时不猜，升级为页面事件 `query` / `reset`，并在产物与信封 `warnings` 里点名（给出每个节点的 `<节点camel>Refresh` / `<节点camel>Reload`，如 `order-list` → `orderListRefresh`，与声明 `role:'master'` 两条出路）；
- 表单提交 → 页面事件 `save`；弹窗提交成功 → 默认表 `refresh()`（停留在当前页；无默认表时升级为 `success` 事件）。

片段表单**只发它 `buttons` 渲染出的按钮能发的事件**：缺省 `buttons:'none'` 时按钮区整块隐藏（`query` / `submit` / `reset` 都不会发生），`'query'` 发 `query` + `reset`，`'submit'` 发 `submit` + `reset`。组合**不代改**节点意图（否则节点产物就与单独 `generate_form` 不一致），因此接不上这些事件的接线会在 `warnings` 里点名并给出改法 —— 否则就是「页面声明了 `save`，界面上却没有保存按钮」的死分支。

`wires` 可**显式声明**接线（如 master-detail：主表 `row-action` key=view → 明细表 `reload(row)`，整行数据作为参数传入），与派生接线同源校验；同一 `from` 上显式覆盖派生。默认整行透传；明细接口只接受外键时用 `to.model` 只映射声明的行字段（`{ departmentId: '$row.departmentId' }` → `reload({ departmentId: row.departmentId })`）。接线目标必须是页面**真的调得动**的通道（`ARTIFACT_RUNTIME.invokable`：表格 `refresh` / `reload`、表单 `validate` / `resetFields`、component 弹窗 `open` / `close`；`form.model` 是响应式数据，不是方法）；`open` 需要行数据，只接受 `row-action` 源；composable 弹窗没有模板 ref，只能由行按钮分派打开；`when.rowAction` 必须是该表 `rowButtons` 里声明过的 key，否则生成的分支永远不会触发。这些在计划阶段就结构化拒绝，错误正文带节点名。页面的 `emit` 面由**最终接线**投影 —— 被显式接线接管的事件不会出现在 `emits` 里。缺省档 `data-wiring` 只派生表格取数/刷新，**不生成** POST/PUT/DELETE/GET（内建请求语义请用 `scene: 'crud'`）；`behavior: 'ui-only'` 只装配 UI 接线（行按钮 → 弹窗），查询/重置/成功全部升级为页面事件，由宿主自己发请求。

页面暴露 `refresh` / `reload` / `open(id, { title?, row?, onSuccess? })`，未命中 id 返回 `false`；多表页面另给每个节点一对 `<节点camel>Refresh` / `<节点camel>Reload`（节点 id 的 camelCase，如 `order-list` → `orderListRefresh`）。vue2 页面的弹窗只能是 `mode: 'component'`。

### generate_crud（兼容入口 / COMPAT adapter）

**功能**：自然语言请求的兼容入口，与 `generate_scene` 的 `scene='crud'` 调用**同一条** `emitScene` 路径，产物逐字节相同，保留旧工具名以免破坏既有宿主。你只需填 `surfaces` 意图表 —— query / table / form / dialog 各放哪些字段、要哪些弹窗；之后的路由与三端编译由确定性代码完成：**有表格**的请求走 golden 覆盖的单一生成器（一次成码），**无表格**的子集（如单独查询表单、单独弹窗）产出自包含片段。显式旋钮（`tableOptions` / `formLayout` / `operationColumn` / `tableBtns` / `toolbarBtns` / `expandConfig` / `treeConfig` / `mergeConfig`）可一并传入，原样转交合成器。

### generate_form / generate_table / generate_dialog（单面片段）

**功能**：当用户明确只要**一个**表单 / 表格 / 弹窗（而不是整页 CRUD）时，产出**自包含**的 `.vue` 片段，可以放在原生或第三方组件旁边而不与宿主作用域冲突。字段词汇与 `generate_crud` 完全一致。

| 工具 | 产物 | 适用 |
|------|------|------|
| `generate_form` | 自带 reactive model + `formItemList` 的 `<es-form>` SFC | 搜索栏、设置表单、嵌在自定义布局里的表单 |
| `generate_table` | 自带 columns/options/数据源与分页 ref 的 `<es-table>` SFC | 独立列表；给 `apiUrl` 即经 `apiParams` 自动请求 |
| `generate_dialog` | `mode='composable'`（默认）→ 可复用的 `useXxxDialog()`；`mode='component'` → 自包含 `<es-dialog>` SFC | 独立新增/编辑弹窗，或与单独生成的表格配套 |

> **不要用片段工具手工拼整页 CRUD**：`generate_crud` 的弹窗是声明式配置，走前门一次成码且有 golden 覆盖。片段工具只适合「用户明确只要一个面」。`generate_dialog` 的 composable 形态需要宿主启用 JSX 插件（弹窗体是 JSX render），`mode='component'` 则不需要。`generate_dialog` 的 `open(title, row?, onSuccess?, request?)`（P1-2d）第 4 参可显式传 `{ method, url }` 覆盖「`新增`→POST、其余 PUT」标题启发式；缺省不传仍保持旧行为。

### detect_project_target

**功能**：读宿主项目的 `package.json` 内容（由宿主用文件读取工具读出后原样传入），判定该用哪个 target：`vue3`（`@es-plus/vue3`）、`vue2`（`@es-plus/vue2`）还是 `antdv`（`@es-plus/adapter-antdv`）。

**何时调用**：在任何 `generate_*` **之前**。否则只能默认 `vue3` —— 在 Vue 2 或 Ant Design Vue 项目里会生成语法正确、但依赖装不上的代码。

**输入参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| packageJson | string | ✅ | 宿主 `package.json` 的**原始字符串**内容 |

### generate_crud_from_config（ADVANCED / 已持有类型化配置时用）

**功能**：从**结构化配置**生成**生产级** CRUD 页面代码（零 TODO、零占位符）

这是**高级路径**：当你已经持有一份类型化配置（持久化、做过于 diff、或刚经 `refine_config` 修订）时直接使用。**自然语言请求请走 `generate_scene`（前门）** —— 它把「填整份配置」压缩成「填 `surfaces`」，路由由确定性代码完成。

与 `generate_crud_schema`（正则关键词兜底）不同，此工具的入参是一套**类型化字段**（不是一坨 JSON 字符串）——由你（AI 客户端）按字段**语义**逐项填空。字段的 `.describe()` 语义指引与枚举合法值都内嵌在工具的 JSON schema 里，直接约束你的输出。

> **推理在你这边**：读需求 → 填 `name`（PascalCase）/ `apiUrl`（真实地址）/ `fields[]`（`prop`/`label`/`formtype` + `inQuery`/`inTable`/`inForm`）/ `actions[]`。schema 无法表达的业务逻辑（自定义校验、跨字段计算、副作用）**不要静默丢弃**，而是落成带标记的扩展点（`formatter`/`render` 串），并在返回的 `warnings` 里显式列出。调用前先读 `esplus://conventions`、`esplus://examples/nl-to-config`、`esplus://types`，草拟后对照原始需求自审一遍再调用。

**输入参数**：结构化对象（工具 inputSchema 逐字段约束），主要字段：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | ✅ | 页面/组件名（PascalCase），如 `UserManage` |
| apiUrl | string | ✅ | 资源的真实 REST 基础地址，如 `/api/users` |
| fields | FieldConfig[] | ✅ | 字段定义，每个数据属性一项（含 `formtype`/`inQuery`/`inTable`/`inForm`） |
| actions | string[] | ✅ | 启用的 CRUD 动作：`add`/`edit`/`delete`/`view`/`export`/`import` |
| mode | `schema`\|`sfc` | | 输出模式，默认 `schema` |
| target | `vue3`\|`vue2`\|`antdv` | | 目标渲染器，默认 `vue3` |
| dialogs / tableBtns / operationColumn / permissions / i18n … | | | 见示例与类型资源 |

> 旧文档里 `config: string`（一坨 JSON 字符串）的入参已废弃——现在工具直接暴露完整结构化形状以开启约束解码。

**输出模式**：

- **schema 模式**（默认）：输出 CrudPageSchema JSON + 包装 SFC（约 30 行）
- **sfc 模式**：输出完整独立的 Vue 3 SFC（约 200 行）

**基础配置示例**：

```json
{
  "name": "UserManage",
  "apiUrl": "/api/system/users",
  "fields": [
    { "prop": "username", "label": "用户名", "formtype": "Input", "required": true },
    { "prop": "phone", "label": "手机号", "formtype": "Input" },
    { "prop": "status", "label": "状态", "formtype": "Select",
      "dataOptions": [{ "label": "启用", "value": 1 }, { "label": "禁用", "value": 0 }],
      "render": "(_, { row }) => h(ElTag, { type: row.status === 1 ? 'success' : 'danger' }, () => row.status === 1 ? '启用' : '禁用')" },
    { "prop": "createTime", "label": "创建时间", "formtype": "DatePicker",
      "attrs": { "type": "daterange", "valueFormat": "YYYY-MM-DD" }, "inForm": false, "querySpan": 8 }
  ],
  "actions": ["add", "edit", "delete"],
  "permissions": { "add": "system:user:add", "edit": "system:user:edit", "delete": "system:user:delete" }
}
```

**多弹窗配置示例**：

```json
{
  "name": "UserManage",
  "apiUrl": "/api/system/users",
  "fields": [
    { "prop": "username", "label": "用户名", "formtype": "Input", "required": true },
    { "prop": "status", "label": "状态", "formtype": "Select",
      "dataOptions": [{ "label": "启用", "value": 1 }, { "label": "禁用", "value": 0 }] }
  ],
  "toolbarBtns": [
    { "name": "新增", "type": "primary", "icon": "Plus", "dialogKey": "add" },
    { "name": "导入", "icon": "Upload", "dialogKey": "import" },
    { "name": "导出", "icon": "Download", "actionType": "export" }
  ],
  "operationColumn": {
    "label": "操作",
    "width": 240,
    "fixed": "right",
    "btns": [
      { "name": "编辑", "type": "primary", "dialogKey": "edit" },
      { "name": "审批", "type": "warning", "dialogKey": "approve" },
      { "name": "删除", "type": "danger", "key": "delete", "confirm": "确定删除该条数据吗？" }
    ]
  },
  "dialogs": {
    "add": {
      "title": "新增用户",
      "width": "600px",
      "formItems": [
        { "prop": "username", "label": "用户名", "formtype": "Input", "required": true },
        { "prop": "phone", "label": "手机号", "formtype": "Input" }
      ]
    },
    "edit": {
      "title": "编辑用户",
      "width": "600px",
      "formItems": [
        { "prop": "username", "label": "用户名", "formtype": "Input" },
        { "prop": "phone", "label": "手机号", "formtype": "Input" }
      ]
    },
    "approve": {
      "title": "审批",
      "width": "500px",
      "formItems": [
        { "prop": "result", "label": "审批结果", "formtype": "Radio" },
        { "prop": "remark", "label": "备注", "formtype": "Input" }
      ]
    },
    "import": {
      "title": "批量导入",
      "width": "500px",
      "hasCustomRender": true
    }
  }
}
```

**StructuredCrudConfig 完整字段说明**：

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `name` | string | ✅ | PascalCase 组件名 |
| `apiUrl` | string | ✅ | 真实 API 端点 |
| `fields` | FieldConfig[] | ✅ | 字段配置数组 |
| `actions` | string[] | 旧模式必填 | CRUD 操作：add/edit/delete/view/export/import |
| `toolbarBtns` | object[] | 否 | 工具栏按钮（多弹窗模式） |
| `operationColumn` | object \| false | 否 | 操作列配置（多弹窗模式） |
| `dialogs` | Record<string, object> | 否 | 弹窗配置（多弹窗模式） |
| `mode` | 'schema' \| 'sfc' | 否 | 输出模式，默认 schema |
| `typescript` | boolean | 否 | 是否生成 TypeScript，默认 true |
| `permissions` | Record<string, string> | 否 | 权限标识映射 |
| `tableOptions` | object | 否 | 表格选项 |
| `pagination` | object | 否 | 分页配置 |

**FieldConfig 字段说明**：

| 字段 | 类型 | 说明 |
|------|------|------|
| `prop` | string | 后端字段名 |
| `label` | string | 显示标签 |
| `formtype` | string | 表单类型（16 种，见 `list_form_types`） |
| `inQuery` | boolean | 是否在查询表单中显示（默认 true） |
| `inTable` | boolean | 是否在表格中显示（默认 true） |
| `inForm` | boolean | 是否在弹窗表单中显示（默认 true） |
| `required` | boolean | 是否必填 |
| `rules` | object[] | 自定义验证规则 |
| `attrs` | object | 透传给 Element Plus 组件的属性 |
| `dataOptions` | object[] | 静态选项数据 |
| `apiParams` | object | 远程选项加载配置 |
| `querySpan` | number | 查询表单栅格宽度 |
| `render` | string | 表格列渲染表达式 |
| `width` | number \| string | 表格列宽 |

**示例对话**：

```
用户：帮我生成一个用户管理页面，要有新增、编辑、审批功能，每个操作独立弹窗

AI：[读取 esplus://conventions 获取规范]
    [构建 StructuredCrudConfig JSON]
    [调用 generate_crud_from_config]
    
    生成了 UserManage 页面：
    - schema.ts：CrudPageSchema 配置（含 3 个弹窗定义）
    - Page.vue：30 行包装组件（处理弹窗确认逻辑）
```

---


### generate_crud_schema（LEGACY FALLBACK / 输出 CrudPageSchema）

**功能**：正则/关键词解析自然语言，产物是 **`CrudPageSchema` JSON + 最小包装 SFC**（`<es-crud-page>` 形态），直接可被 `EsCrudPage` 消费。

> **优先用 `generate_scene`（前门）**。两者共用同一套确定性生成器，前门多了 `surfaces` 路由与片段分派；此工具只为「快速原型 / 无 LLM 宿主 / 明确要 schema 形态」保留。支持 `target: vue3 | vue2 | antdv`（schema JSON 与 target 无关，只有包装 SFC 语法不同）。

**输入参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| description | string | ✅ | 页面需求的自然语言描述 |
| target | `vue3`\|`vue2`\|`antdv` | 否 | 默认 `vue3` |

### validate_config

**功能**：校验 es-plus JSON 配置是否符合 Schema（三端共用同一份 schema），并给出修复建议。**只判不改**：它不会替你重写配置。

**输入参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| config | string | ✅ | JSON 格式的配置字符串 |
| type | string | 否 | 默认 `form-item`。可选：`form-item`、`table-column`、`table-options`、`dialog-options`、`btn-config`、`api-params`；`structured-crud-config`（前门在内部合成的整页配置；手工写好的也可以在这里校验）/ `generate_crud_from_config` 的入参；`es-table-config` / `es-form-config` / `es-dialog-config`（`generate_table` / `generate_form` / `generate_dialog` 的入参） |

**示例对话**：

```
用户：帮我检查这个配置对不对
     { "prop": "name", "formtype": "Inputx", "label": "姓名" }

AI：[调用 validate_config]
    ✗ formtype 值 "Inputx" 不在允许的枚举范围内
    → 有效值：Input, InputNumber, Select, DatePicker, TimePicker, Slider,
      ColorPicker, Transfer, Cascader, Radio, Checkbox, Switch, Rate, Upload
```

### list_form_types

**功能**：列出三端（vue3 / vue2 / antdv）共享的全部 16 种表单字段类型

**输入参数**：无

**输出**：每种 formtype 的名称、描述、示例；枚举与 `VALID_FORM_TYPES` 同源（PascalCase 为推荐写法，`datePicker` / `timePicker` 旧写法仍兼容）

**示例对话**：

```
用户：es-plus 有哪些表单类型可以用？

AI：[调用 list_form_types]
    1. Input — 输入框（文本/数字/密码）
    2. InputNumber — 数字输入框
    3. Select — 下拉选择器（单选/多选）
    4. DatePicker — 日期选择器
    ...共 16 种
```

### get_component_api

**功能**：获取组件的完整 API 文档，包括 TypeScript 接口定义、Props、Methods 和使用示例

**输入参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| component | string | ✅ | 组件名：`EsForm`、`EsTable` 或 `useDialog` |

**示例对话**：

```
用户：EsTable 的 options 怎么配置？httpRequest 回调的参数是什么格式？

AI：[调用 get_component_api { component: "EsTable" }]
    返回 TableOptions 完整接口定义，包含 httpRequest、configTableOut、
    listenToCallBack 等属性的类型和用法说明
```

### scaffold_page

**功能**：生成最小化的 @es-plus/vue3 页面脚手架模板

**输入参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| name | string | ✅ | 页面名称（kebab-case），如 `user-management` |
| features | string[] | 否 | 包含的功能模块，默认 `["query", "table"]`。可选：`query`、`table`、`dialog` |

**示例对话**：

```
用户：给我一个空的 es-plus 页面模板，需要查询表单、表格和弹窗

AI：[调用 scaffold_page { name: "order-list", features: ["query", "table", "dialog"] }]
    生成包含基本结构的 .vue 文件，所有配置项为空数组待填充
```

### ingest_schema

**功能**：从**既有 schema** 预填一份草拟 `StructuredCrudConfig`（确定性、不调模型）。支持五种输入：OpenAPI JSON、JSON Schema、示例 JSON 对象、TypeScript 接口/类型字面量、SQL `CREATE TABLE` DDL。映射规则按**数据类型**：`integer → InputNumber`、`boolean → Switch`、日期字符串 → `DatePicker`、`string + enum → Select`、`array + enum → Checkbox`、其余 `Input`；TS 的 JSDoc / SQL 的 `COMMENT` 成为 label，非可选成员 / `NOT NULL`、`PRIMARY KEY` 成为 `required`。

**定位**：这是**起点**不是终点 —— 拿回草稿后要人工修订（收窄查询字段、补 schema 表达不了的按钮/弹窗/权限），再交给 `generate_crud_from_config` 或前门。

**输入参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| text | string | ✅ | schema 原文（格式由 `kind` 决定） |
| kind | `openapi`\|`jsonSchema`\|`sample-json`\|`ts-interface`\|`sql-ddl` | ✅ | 输入格式 |
| name | string | 否 | 覆盖页面名（PascalCase）；默认取 schema title |
| apiUrl | string | 否 | 覆盖 REST 基础地址；默认是必须替换的占位符 |

### refine_config

**功能**：对已 pin 的配置做**一轮**精修。pin 就是宿主手里那份 `StructuredCrudConfig` JSON —— **服务端没有会话**。宿主先把用户这句纠正应用成 `revised`，再传入 `previous`（上一版）与 `revised`，工具确定性地（1）按权威 schema 校验 `revised`，（2）返回本轮**结构化 diff**：字段增删、`formtype`/归属变化、`actions`，以及 `dialogs` / `formLayout` / `tableOptions` / 按钮 / `columns` / `permissions` / 生成选项等顶层块的变化。

**为什么不是「把话丢给模型」**：一轮只改一个弹窗或放宽表单，若只比 `fields` 会被误报成「无变化」。校验失败时返回的是 schema 错误而不是 diff —— 修完重试即可。

**输入参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| previous | string | 否 | 上一版已 pin 配置的 JSON 字符串（首轮省略） |
| revised | string | ✅ | 本轮修订后的配置 JSON 字符串 |

### read_page

**功能**：从**上一轮生成物**里读回生成器当时的输入。页面自带出处 —— schema 模式的 pageSchema 里有 `__esPlusSource`，sfc 模式是 `<script>` 里的 `// __esPlusSource: {…}` 单行注释 —— 因此这是**无损解压**，不是从产物反推配置（反推会把猜测固化成下一轮生成的输入）。

返回：

- `config`：生成器真正喂给发射器的那份配置（已归一、已剔除未知键），直接改它做下一轮；
- `lossy[]`：输入与产物为何不完全一致 —— `dropped`（未知键 / 非 JSON 值）、`ignored-in-mode`（该模式不执行，如 schema 模式的 `permissions`、sfc 模式的 `dialogs`）、`not-expressible`（行内函数）、`normalized`（确定性修复改写过的键）；
- `intent` + `surfacesLossy[]`：机械投影出的 `surfaces`，可直接传给 `generate_scene`（`scene='crud'`）；投影表达不了的键（如显式 `columns`）逐条列出。

W4 之前生成的页面、手写页面没有出处：工具**明确报错并给提示**，不做有损反推。

**输入参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| code | string | ✅ | 生成物全文：`schema.ts` / `Page.vue`（sfc 模式）/ 裸 pageSchema JSON |
| label | string | 否 | 报错信息里指代这份输入的名字（通常是文件名） |

### doctor_page

**功能**：对宿主**入口文件**做静态检查，对照 es-plus 的 preflight 清单：UI 库、`ESPlus` 插件注册、`httpRequest`、`permission`、`t`、JSX transform。可一并传入「页面由哪份配置生成」（只要求该页面真正用到的能力）与 `vite.config`（自动导入 / JSX 插件）。

**判据是字面扫描**，结果三态：`ok` / `missing` / **`unverified`**（可能由其他方式满足，需人工确认）。`unverified` 不等于通过 —— 它只是说「这里看不出来」。

**输入参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| entry | string | ✅ | 入口源码，如 `src/main.ts`（vue2 为 `src/main.js`） |
| target | `vue3`\|`vue2`\|`antdv` | 否 | 默认 `vue3` |
| config | object | 否 | 该页面生成自的配置（按需收敛必查项） |
| viteConfig | string | 否 | `vite.config.*` 源码（UI 自动导入 / JSX 插件） |

## MCP Resources（可读取资源）

AI 工具可以主动读取以下资源来获取上下文信息（共 **10 类**）：

| URI | 内容说明 |
|-----|----------|
| `esplus://conventions` | 代码生成规范（formtype、按钮 key、多弹窗模式、`configureEsPlus` 等）。按 target 分版：`/vue3`、`/vue2`、`/antdv`，无后缀 = vue3 |
| `esplus://crud-page-schema` | `EsCrudPage` 的完整 schema 与用法示例，同样分 `/vue3`、`/vue2`、`/antdv` |
| `esplus://schemas/form-item` | FormItemOption 完整 JSON Schema 定义 |
| `esplus://schemas/table-column` | TableColumn 完整 JSON Schema 定义 |
| `esplus://schemas/table-options` | TableOptions 完整 JSON Schema 定义 |
| `esplus://schemas/dialog-options` | DialogOptions 完整 JSON Schema 定义 |
| `esplus://schemas/btn-config` | BtnConfig 按钮配置 JSON Schema |
| `esplus://schemas/api-params` | ApiParams 远程数据加载 JSON Schema |
| `esplus://types` | 完整 TypeScript 类型定义文件（所有接口）。分 `/vue3`、`/vue2`、`/antdv` |
| `esplus://examples` | 8 个预设 CRUD 页面示例（含完整代码）。分 `/vue3`、`/vue2`、`/antdv` |
| `esplus://examples/nl-to-config` | 自然语言 → `StructuredCrudConfig` 的 few-shot 对（前门入参的写法参照） |
| `esplus://examples/surfaces` | `surfaces` 意图表的 few-shot（query/table/form/dialog 各面怎么写） |
| `esplus://design-extraction` | 设计稿/截图转写规范（图片须由宿主先转成文字，服务端不收图） |
| `esplus://host-protocol` | **P2-2 宿主闭环协议**（`esplus.host@1`）：生成信封 `host` 块字段、状态机（draft→validated→generated→read/patched→verified）、ownership/patch、`verify_artifact`、`next[]`、预算 |
| `esplus://capabilities` | 场景能力台账 `es-plus.capabilities@1`：四场景的意图词汇（accepted / required）、CRUD 的逐键降级表（schema/sfc）、无表分支与片段边界。生成**之前**判断某个意图键会不会落地 |

**作用**：当 AI 工具需要精确了解某个配置项的类型定义时，会自动读取对应的 Schema 资源，确保生成的代码类型正确。

> 资源文本与工具面**同源**：`front-door` profile 下，引导句会自动改写成「去调前门」，不会让宿主去找被隐藏的工具。

## MCP Prompts（提示模板）

提供结构化的系统提示模板，帮助 AI 更准确地生成代码（共 **3 个**）：

| Prompt 名 | 参数 | 用途 |
|-----------|------|------|
| `crud-page` | `description: string`、`target?: vue3\|vue2\|antdv`、`mode?: schema\|sfc` | 包含 es-plus 最佳实践的 CRUD 页面生成系统提示 |
| `form-config` | `description: string`、`target?: vue3\|vue2\|antdv` | 仅生成 `formItemList` JSON 配置的系统提示 |
| `spec-to-surfaces` | `spec: string`、`target?: vue3\|vue2\|antdv`、`mode?: schema\|sfc`、`scope?: page\|inventory` | 把 PRD / 用户故事 / 线框转写变成 `generate_crud` 的 `surfaces` 意图表，或 `es-plus.spec@1` 多页 inventory（带 source evidence；「第一公里」） |

## 使用场景与示例

### 场景 1：从零创建 CRUD 页面

```
用户：创建一个商品管理页面，需要：
     - 查询：商品名称、分类、状态
     - 表格：名称、分类、价格、库存、状态
     - 操作：新增、编辑、删除
```

AI 调用 `generate_scene`（前门）：把需求填成 `surfaces` 意图表 → 确定性路由到 golden 覆盖的生成器，产出：
- 查询表单（3 个字段 + 查询/重置/新增按钮）
- 数据表格（5 列 + 操作列）
- 弹窗（新增/编辑表单；声明式配置，无需手写 useDialog 胶水）

### 场景 2：查询 API 用法

```
用户：EsForm 的 apiParams 怎么用？我想让下拉框的选项从接口加载

AI：[调用 get_component_api] 返回完整说明：
    apiParams: {
      url: '/api/options',    // 接口地址
      method: 'GET',          // 请求方法
      model: { type: 'dept' } // 额外参数
    }
    配合 isInitRun: true（默认）自动在组件挂载时加载
```

### 场景 3：校验现有配置

```
用户：这个表格配置有问题吗？
     { "columns": [{ "prop": "name", "lable": "姓名" }], "options": { "border": "yes" } }

AI：[调用 validate_config]
    1. columns[0].lable → 应为 "label"（拼写错误）
    2. options.border → 应为 boolean 类型，当前是 string "yes"
    建议修复为：{ "label": "姓名" } 和 { "border": true }
```

### 场景 4：渐进式开发

```
用户：先给我一个空的页面结构，我后面再填配置

AI：[调用 scaffold_page { name: "report-dashboard", features: ["query", "table"] }]
    生成骨架代码，formItems 和 columns 为空数组
```

```
用户：现在帮我添加查询字段：日期范围、报表类型

AI：[读取 esplus://schemas/form-item 了解字段结构]
    向 formItems 中添加：
    { prop: 'dateRange', label: '日期范围', formtype: 'DatePicker',
      attrs: { type: 'daterange', valueFormat: 'YYYY-MM-DD' }, span: 8 }
    { prop: 'reportType', label: '报表类型', formtype: 'Select',
      dataOptions: [...], span: 6 }
```

## 工作原理

```
┌────────────────────────────────────────────────────┐
│            AI 编码工具 (Claude / Cursor)             │
│                                                    │
│  用户输入: "生成用户管理页面，查询姓名状态..."        │
└──────────────────────┬─────────────────────────────┘
                       │ MCP Protocol (JSON-RPC over stdio)
                       ▼
┌────────────────────────────────────────────────────┐
│              @es-plus/mcp-server                    │
│                                                    │
│  ┌─────────────────┐  ┌──────────────┐  ┌──────────┐  │
│  │  Tools (23)     │  │Resources (10 类)│  │Prompts(3)│  │
│  │ 前门 + 单面片段  │  │ JSON Schema  │  │ 系统提示 │  │
│  │ + 确定性支撑     │  │ TS 类型定义  │  │ 最佳实践 │  │
│  │                 │  │ 预设示例     │  │          │  │
│  └─────────────────┘  └──────────────┘  └──────────┘  │
│                                                    │
│  Core Engine:                                      │
│  ├── front-door router (surfaces → 生成器)          │
│  ├── structured-generator (Config → 三端 SFC)       │
│  └── schema-validator (JSON Schema 校验)           │
└────────────────────────────────────────────────────┘
                       │
                       ▼ 输出
┌────────────────────────────────────────────────────┐
│           完整 .vue SFC 文件                        │
│                                                    │
│  <es-table :columns="columns" :options="options">  │
│    <es-form :model="query" :form-item-list="..." />│
│  </es-table>                                       │
│                                                    │
│  + useDialog() 弹窗逻辑                            │
│  + 响应式状态管理                                   │
│  + 类型安全的配置对象                               │
└────────────────────────────────────────────────────┘
```

## 自然语言解析规则（仅限 generate_crud_schema 兜底）

> 以下关键词表**只**用于 `generate_crud_schema` 的正则启发式解析。`generate_scene`（前门）与 `generate_crud_from_config`（ADVANCED）都不走这些表——路由或字段语义由确定性代码/宿主推理决定，不受关键词覆盖度限制。

`generate_crud_schema` 工具使用基于规则的 NLP 引擎，支持以下模式：

### 字段类型自动推断

| 关键词 | 推断 formtype | 示例 |
|--------|--------------|------|
| 状态、类型、分类、性别、级别 | Select | "状态" → Select + 启用/禁用选项 |
| 日期、时间、创建时间 | DatePicker | "日期范围" → DatePicker + daterange |
| 开关、是否、启用 | Switch | "是否启用" → Switch |
| 评分、星级 | Rate | "满意度评分" → Rate |
| 颜色 | ColorPicker | "标签颜色" → ColorPicker |
| 图片、头像、文件 | Upload | "头像" → Upload |
| 备注、描述、内容 | Input(textarea) | "备注" → Input + textarea |
| 其他 | Input | 默认为文本输入框 |

### 字段名自动映射

常见中文字段名会自动映射为英文 prop：

| 中文名 | prop 值 | 中文名 | prop 值 |
|--------|---------|--------|---------|
| 姓名 | name | 手机号 | phone |
| 邮箱 | email | 状态 | status |
| 创建时间 | createTime | 订单号 | orderNo |
| 金额 | amount | 分类 | category |
| 部门 | department | 职位 | position |

### 操作识别

| 关键词 | 识别的操作 |
|--------|-----------|
| 新增、添加、创建 | add（生成新增按钮 + 弹窗） |
| 编辑、修改、更新 | edit（生成编辑按钮 + 弹窗） |
| 删除、移除 | delete（生成删除按钮） |
| 查看、详情 | view（生成查看按钮） |
| 导出 | export（生成导出按钮） |

## 常见问题

### Q: MCP Server 需要网络连接吗？

不需要。`@es-plus/mcp-server` 完全在本地运行，所有代码生成基于内置的规则引擎，不依赖任何外部 API 或 LLM 服务。

### Q: 生成的代码能直接运行吗？

可以。生成的 `.vue` 文件可直接复制到你的项目中使用，前提是项目已安装并配置 `@es-plus/vue3`。你只需要：
1. 替换 `httpRequest` 中的注释为实际的 API 调用
2. 根据业务需求调整 `dataOptions` 的选项值

### Q: 支持英文输入吗？

支持。你可以用英文描述字段，如 "User management, query by name and status, table shows name, phone, email, status"。但中文描述的识别精度更高。

### Q: 如何自定义生成的代码风格？

MCP Server 生成的是标准 @es-plus/vue3 配置代码。如果需要调整风格（如使用 TypeScript、调整缩进），可以在 AI 工具中追加指令，如："请把上面的代码改为 TypeScript 版本，并添加类型注解"。

### Q: 与 AI CRUD 生成器（文档站）有什么区别？

两者使用相同的核心引擎（crud-engine），区别在于：
- **文档站 AI CRUD 生成器**：在浏览器中运行，通过 Web UI 交互
- **MCP Server**：在本地 Node.js 中运行，通过 AI 编码工具的对话界面交互，可直接将代码写入项目文件

## 版本说明

| 版本 | 变更 |
|------|------|
| 1.4.x | 工具面 15 个（`generate_crud` 前门 / 单面片段 / `detect_project_target` / `ingest_schema` / `refine_config` / `doctor_page` 等）、8 类 resources、3 个 prompts；新增 `front-door` profile |
| 1.1.0 | 新增 `generate_crud_from_config` 工具，支持多弹窗配置生成 |
| 1.0.0 | 初始发布：5 Tools + 8 Resources + 2 Prompts |

> 想看某一版**准确的**工具/资源清单，以运行时为准：`validate_config` 之类的工具名可直接在客户端工具面板查看，或用 `check:tool-surface` 的源码断言（`full` 23 / `front-door` 17）。
