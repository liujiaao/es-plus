---
"@es-plus/mcp-server": patch
"@es-plus/shared": patch
---

评测产物落盘门禁归因；徽章颜色服从 `passed`（不再出现「产物说没过、README 是绿」）。

`last-accuracy.json` 只写了一个 `passed: false`，而决定它的 `guards.failures` 仅 print 到
stderr —— 任何人（包括三个月后的维护者）都无法从已发布的读数复现「是哪几条门禁红了」。
同时徽章颜色只按 `gateRate` 上色：分数达标但守卫红时照样写 brightgreen，README 显示
「已达标」，与产物相反，且没有任何守卫能发现（两处都「与 artifact 一致」）。

- 门禁归因单源：`gateReasons` 一次算清六条腿（准确率 / 回归防线 / 前门腿 / 编译门 /
  片段腿 / PRD 门禁），`passed`、`gate.reasons`、退出码都由它派生；
- 产物新增 `gate.{schemaVersion,metric,target,rate,passed,reasons}`；
- 徽章：`passed === false` 时一律 red，并在 label 里点名红了哪几条（截断）；
- `check:site-claims` 新增双向断言：`passed:false` 不得配 brightgreen，`passed:true`
  不得配 red/空色，且 `passed:false` 必须带 `gate.reasons`。改造前的历史产物（无
  `gate.schemaVersion`）只发警告并提示重跑，避免不可能本地复算的陈旧产物把 CI 变恒红。

另：`eval-llm.mjs` 不再内置默认模型 id（旧的 `'claude-opus-5'` 并不存在，缺仓库变量时
夜间任务会对着一个不存在的模型发请求，产物却只记成「模型故障」）。现在缺 `ESPLUS_EVAL_MODEL`
直接报「该配哪个变量」。
