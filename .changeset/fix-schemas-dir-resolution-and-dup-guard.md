---
"@es-plus/shared": patch
"@es-plus/mcp-server": patch
---

修复：`schemas/` 目录定位在打包后**静默失效**（A7），并新增重复内联守卫（A6 债务可视化）。

## A7：`listAvailableSchemas()` 曾静默返回空

`DEFAULT_SCHEMAS_DIR = join(__dirname, '../schemas')` 在**源码/常规安装**下是对的，
但本包会被打包器重新落位：`scripts/tools-list-snapshot.mjs` 用 esbuild 把 shared 从
源码打进入 `node_modules/es-tools-list-XXXX/tools-list.mjs`，那个模块的 `__dirname`
是临时目录，`../schemas` 不存在。宿主用自己的打包器（vite / webpack / esbuild
single-file）时同理。

而 `ensureSchemasLoaded()` 的旧写法是：

```js
if (!existsSync(dir)) return      // ← 静默
```

于是两件事同时发生，且都很难归因：

- `validateConfig` 对**任何** schema 名都回 `Schema not found. Available: `（末尾空白，
  看起来像「本来就没有可用 schema」）；
- MCP `tools/list` 里 `validate_config.type` 的描述渲染成 `Available: , ...`（空枚举）。

这正是审计里那条「快照里写着 `Available: ,`」的真身。

修复两处：

1. **按候选链定位**：`../schemas` → `../../schemas` → `../../../schemas`，并支持
   `ESPLUS_SCHEMAS_DIR` 显式指定（打包场景的逃生舱）；
2. **不再静默**：目录缺失时记下诊断，`getSchemasLoadFailure()` 可读，非生产环境打一次告警。

快照生成器现在显式把 `ESPLUS_SCHEMAS_DIR` 指到仓库里的真实目录 —— 快照因此量的是
**宿主会拿到的那一份**（A7 原话：「快照改在真实构建产物上测量」）。

### 顺带救回的一个自伤

上一批把 `validate_config.type` 收紧成枚举时，枚举值取自 `listAvailableSchemas()`。
在空列表的语境下枚举只有 4 个值，**`form-item` 缺席** —— 而它是 `type` 的默认值。
也就是说宿主不传 `type`（或按文档传 `form-item`）会被协议层直接拒掉。
A7 修好之后枚举补齐为 10 个值（6 个 JSON schema + 4 个 Zod 类型），
这条才真正安全。**顺序上 A7 是 A10 的前提**，当时的执行顺序是反的。

## A6：去重被上游 SDK 封死 —— 改为把债务变成守卫

审计建议用 `$ref`/`$defs` 消除 `generate_crud` 里 `surfaces.query/table/form` 的三倍
内联。实测该路径**被上游封死**：

```
// node_modules/@modelcontextprotocol/sdk/dist/cjs/server/zod-json-schema-compat.js
z4mini.toJSONSchema(schema, { target, io })     // 没有 reused 通道
```

Zod 4 只有传 `reused: 'ref'` 才会产出 `$defs`/`$ref`；而 SDK 不传、也不可配置。
非 Zod 的 `inputSchema` 更会被 `normalizeObjectSchema` 判成无效、退回空 schema。
所以去重要么改上游、要么绕开 `McpServer` 自己实现 `tools/list`。

实测重复量：**161.7 KB / 347.3 KB = 47%**（`generate_crud` 121.0 KB，其中同一份
27.0 KB 的字段形状出现 4 次；`generate_crud_from_config` 40.7 KB）。

新增 `scripts/check-schema-duplication.mjs`：把每个工具的重复内联量**登记**在
`ALLOWED` 里（含上述原因），超过就红、新出现未登记的重复也红、明显降了会提醒收紧。
已在 `check:consistency` 链中（160 步）。这样债务可见、且不许继续长胖；
将来上游支持或绕开 SDK 时，把数字降到 0 即可。

**A3（intent 字段级 schema）仍未做**：它依赖去重先落地（内联需 +229 KB，
front-door 会到 251.8 KB / 预算 40 KB），已在执行方案里标注依赖关系。

## 测试

- `packages/shared/__tests__/a7-schemas-dir.spec.ts` 5 条（清单非空、含 `form-item`、
  无失败诊断、目录缺失有诊断、目录存在但为空不误报、校验路径可用）；
- 反向验证：退回单一路径 + 静默 → `expected null to be truthy`（诊断丢失）。
