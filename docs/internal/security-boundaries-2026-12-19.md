# 安全与供应链边界（2026-12-19，P1-8）

## 状态
已接受；本轮把既有信任边界公开化并固定，不引入沙箱/CSP/SRI 这类会改变运行时的改动。

## 信任边界（事实）
1. **配置里的函数字符串就是代码**：`formatter` / `render` / 按钮 `click` / `onConfirm` / 自定义弹窗 `render` 等字段，生成器只做 esbuild 语法检查（`assertEmittableExpr`），随后**原样**进入产物，由宿主应用执行；没有 AST 白名单、没有运行时沙箱。`q()` 对它们刻意不转义。
2. **声明式字段是数据**：`prop` / `label` / 列/查询/表单配置 / `hidden` 布尔 / 校验规则等走 JSON；JSON 表达式 DSL 只经 `EXPR_OPS` 白名单求值（无 `eval` / `new Function`）。
3. **`verify_artifact` 不是安全审计**：只判文件形状、路径安全、`target`/`mode`、SFC 结构与宿主 `compileLog` 错误签名；不判语义、不执行、不调用模型。
4. **AI 中继来源不能当身份**：中继是公开代理，客户端可伪造 `Origin`；它只做转发/限流，不证明调用者身份，也不提供多租户隔离。
5. **外部脚本与外部演示**：GoatCounter 分析脚本从 `//gc.zgo.at` 加载（无 SRI/CSP）；页面里的 StackBlitz / dummyjson / elemecdn 演示是外部依赖，离线或第三方变更时不可用，不是核心路径。
6. **依赖面**：根 workspace + 三个独立站点共 5 份 lockfile；三站不使用 workspace 的依赖图；`create-es-plus` 为外部模板包。

## 决策
1. **不引入 AST 白名单、不做本地沙箱**（沿用 `structural-debt-decisions-2026-11-05.md` D2/D4）：函数字符串的语义就是「宿主愿意执行的源码」；白名单会误杀合法写法。本次把边界写进公开文档（`/guide/crud-page` 新增「安全边界」章节），并保持 AI 面向文档（`esplus://conventions` / few-shot）的既有硬规则。
2. **只渲染可信配置**：来自不受信第三方 / 多租户 / 公开表单的配置，不要直接进入 `formatter`/`render`/`click`；AI 生成结果按「待审代码」处理，而不是纯数据。需要不可信输入时优先声明式字段/表达式 DSL。
3. **CSP / SRI 暂不启用**：GitHub Pages 不能自定义响应头；EdgeOne 需控制台配 header；GoatCounter 脚本无稳定版本化 SRI；StackBlitz 等外部 iframe 需要放宽 `frame-src`。直接上 meta CSP 会打破现有页面/分析/演示，收益不足。列入「部署侧安全基线」后续（需要外部控制台与稳定第三方版本）。
4. **供应链后续**：发布产物加 SBOM（CycloneDX）与锁文件一致性检查；`npm audit` 作为发布前人工步骤（CI 需网络，暂不设为硬门）；5 份 lock 的 drift 作为已知债务保留到 P2 收敛。本轮不加新依赖。
5. **不宣称「安全认证/沙箱」**：AI 与站点文案只说「结构校验/确定性重放/边界如实」，不使用「安全」「沙箱化」等词。

## 公开化
- `es-plus-docs/src/docs/crud-page.md` 追加「安全边界：函数字符串就是代码」章节；同步 `llms` 镜像与预渲染页。
- 内部 ADR（本文）与 `docs/ai/ai-showcase.md` 的 `verify_artifact` 边界条目互为补充。

## 未做 / 需外部条件
- EdgeOne / Pages 的 CSP、`X-Content-Type-Options`、`Referrer-Policy` 等响应头（需要托管控制台）。
- 第三方脚本 SRI（GoatCounter 无版本化 URL；需自托管或固定版本）。
- SBOM 生成与签名、`npm audit` 入 CI、5 份 lock 收敛。
- 多租户/公开生成服务场景下的沙箱（重开条件：MCP 前门接受不可信第三方配置，或出现真实注入滥用案例）。

## 验证
- `check:doc-numbers`、`check:site-claims`、`check:llms`、`check:guide-pages`、`check:prerender`、`check:raw-sources`、`check:a11y`（本轮）。
- 公开页无「安全沙箱/安全认证」措辞；只陈述事实与边界。
