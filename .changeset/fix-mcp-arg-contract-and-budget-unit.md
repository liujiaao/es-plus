---
"@es-plus/mcp-server": patch
---

修复：MCP 入参在协议层缺约束（A9 / A10），并把体积预算的**测量口径**修正为 UTF-8 字节。

## A9：config 类入参接受对象，不再强制 JSON 字符串

`refine_config` 的 `previous` / `revised`、`validate_config` 的 `config` 原本都是
`z.string()` —— 宿主必须先把配置 `JSON.stringify` 再塞进字符串字段。代价是两层：

- 转义让 token 膨胀约 20–35%（每次往返都付）；
- 模型很容易**二次编码**（把已编码的串再编码一次），于是拿到「Invalid JSON」，
  而真正原因与配置内容无关。

现在三个参数都接受**对象或 JSON 字符串**（对象是首选，字符串保留向后兼容），
处理侧统一走 `typeof v === 'string' ? JSON.parse(v) : v`。
`refine_config` 的入参形状额外 `.strict()` 并导出（`refineConfigArgsSchema`）供测试直接断言。

## A10：`validate_config.type` 收紧为枚举

原本是 `z.string().optional()`，合法值只写在描述文字里。写错的 type 要等到运行时才回
一句「Schema not found」—— 读起来像是「你的配置有问题」，实际是参数名写错。

现在从**两处单源**拼出枚举（Ajv 侧的 `listAvailableSchemas()` + Zod 侧的
`structured-crud-config` 与三个片段类型），非法值在协议层就被拒。不手抄清单，
所以 `listAvailableSchemas()` 新增任何一个 JSON schema，枚举会自动包含它。

## 预算守卫：口径从 UTF-16 码元改为 UTF-8 字节

这条是**测量错误**的修正，不是放宽预算。`check-surface-budget` 此前用 `String.length`，
即 UTF-16 码元数 —— 中文描述被低估约 0.6%。也就是说「345 KB 通过」那段时间，
宿主实际每轮要读 **347.1 KB**：预算表一直比现实小一截。

- 把测量收敛到**唯一入口** `payloadSplit()`（循环里不再出现 `.length`）；
- 加**自证**：断言 `{description:'中文'}` 计 6 字节而不是 2 —— 口径一旦被改回
  `String.length`，守卫自己会红；
- 按实测值重定线：full 345 → **348**（余量 ~0.9 KB，棘轮照旧只许降）。

`check:doc-numbers`（上一批新增）立刻抓到了我自己造成的不一致：README 仍写 ~345 KB。
已同步为「~347 KB（UTF-8 字节）」—— 这条链路的自洽性第一次被真实演练到。

## A3（`generate_scene` 的 intent 字段级 schema）—— 实测后判定**前置依赖未满足**

审计把「intent 是裸 record，协议零约束」列为缺陷，方向正确；但「把 schema 内联进去」
在当前形状下不可行，实测：

| 项 | 体积 |
|---|---|
| front-door 现状（13 工具） | 22.8 KB |
| crud intent 形状 | 131.0 KB |
| table / form / dialog intent 形状 | 35.5 / 30.9 / 31.6 KB |
| 四场景合计 | **229.0 KB** |
| 内联后 front-door | **251.8 KB**（预算 40 KB，6.3 倍） |

MCP 的 `tools/list` 是扁平列表、没有共享 `$defs`，四个场景的 schema 只能各自内联一次。
所以 **A6（描述/schema 瘦身）必须先于 A3** —— 执行方案把 A3 排在 P1-6、A6 排在 P2-14，
顺序反了。当前最大的欠账在 `generate_crud`（133.1 KB）：`surfaces.query/table/form`
**三处各自内联同一份 `SurfaceFieldSchema`**，收敛成一份可一次拿回约 40 KB，
那才是把 A3 变成可做的前提。已记入待办，本轮不硬做。

## 测试

- 新增 `packages/mcp-server/__tests__/a9-a10-arg-contract.spec.ts` 9 条（对象/字符串两形态、
  strict 拒未知键、枚举合法值/非法值、清单非手抄）；
- 反向验证：把 `payloadSplit` 改回 `String.length` → 自证红
  （`'中文' … 应计 6 字节，实测 2`）。
