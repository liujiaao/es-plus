---
"@es-plus/shared": patch
---

A11：把「两份校验器」的边界变成可执行的不变量。

## 缺陷（已确认存在）

仓库里同时有 **Zod**（`StructuredCrudConfigSchema`，主产物权威）与 **Ajv**
（`shared/src/schema-validator.ts`，按 `schemas/*.schema.json` 校验裸 JSON）两套校验器，
覆盖面不重合，但**没有任何文档说明谁是权威**。后果是经典的困惑：
「AI 说配置合法，我按 `schemas/*.schema.json` 校验却失败——到底信哪个？」

## 修法

1. **公开文档**（`mcp-server.md` 新增「两份校验器：谁是权威」）：
   - 表格写清各自管什么、结论的效力；
   - **冲突时以 Zod 为准**，并说明为什么不能让两套都当权威（定义必然漂移，
     表现是「同一份配置在不同入口得到相反结论」）。
2. **新守卫 `check:validation-boundary`**（进一致性链，第 181 步）：
   - 运行时代码里 Ajv **只允许**出现在 `schema-validator.ts` 一个文件（守卫脚本用 Ajv
     校验数据文件属开发期行为，不在范围内）；
   - 主产物三个入口（`validate-and-repair` / `structured-generator` / `repair-config`）
     **逐个**必须走 `StructuredCrudConfigSchema.safeParse`（第一版写「至少一个文件有」，
     反向验证时把某个入口绕开仍绿 → 已收紧为逐文件）；
   - 文档必须含精确措辞「冲突时以谁为准」+「以 Zod 为准」（宽匹配挡不住反转措辞）。

## 反向验证（三方向，全部咬住）

| 注入 | 结果 |
| --- | --- |
| 把 `validate-and-repair` 的 safeParse 换成别的函数 | exit 1 |
| 在 `prepare-config.ts` 引入 Ajv | exit 1 |
| 文档把「以 Zod 为准」改成「以 Ajv 为准」 | exit 1 |
| 还原 | exit 0 |

## 顺带修正的两个自身问题

- 第一版守卫自建 `fail`，被 `check:fail-duplication` 棘轮拦下（只许收缩）→ 改用
  `createReporter`，直接调 `report.fail`；
- 第一版判据「至少一个入口是 Zod」在 R1 注入下仍绿 —— **注入实验不成立就是假绿**，
  收紧为逐文件后 R1 才咬住。
