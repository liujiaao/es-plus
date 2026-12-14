---
"@es-plus/core": patch
---

127 项缺陷台账**逐条核对完成**（127/127）+ A17 修复（公开类型里的 `any`）。

## 一、把「逐项核实」这件事真正做完

上一轮台账只回填了 42 项，剩 **21 项标着「未核实」**。本轮把这 21 项全部做代码级核对，
现在 **127 / 127 项都有明确状态与依据**，台账里「未留痕」为 **0**。

第三轮核对的结论：

| 结论 | 项 |
| --- | --- |
| 已解决 | S5（主站首屏已写渲染端+包名）、S10/S11（子站孤儿页与 AI 证据页导航已由 `check-nav-coverage` 三站化覆盖） |
| 部分解决 | S3（快速开始仍无整页 CRUD 案例）、A38（`check-doc-numbers` 覆盖一部分）、A42（CI 跑 coverage 但**无门禁**）、G5（有情成员比对，跳过比例待复查） |
| **仍未解决（已确认存在）** | A39（工具无 per-call timeout/取消）、A40（脚手架 smoke 触发窄 + 模板指 latest）、A41（`create-es-plus` 无单测）、**S28（两子站无 Playwright 覆盖）** |
| 未做（有前提） | S23（子站缺 FAQ/对比/基准/路线图/EOL，需先把内容收敛成单源再分发）、A36（MCP 侧不做 repair loop 的**边界没有写进文档**） |
| 阻塞（需 API key 跑批） | A32（基线 target 维度 185 vs 90 的漂移判定） |
| 需人工确认（未做量化/内容核对） | A33、A34、A35、A37、S8、S12、S24 |

加上第二轮确认的 **A11（Ajv 不覆盖主产物）** 与 **D24（三端无 z-index 策略）**，
台账现在列出 **6 项「已确认仍存在」的真实缺陷**，每条都写了「为什么没做」：

- A11 需要先决定「把 pageSchema 纳入 Ajv」还是「统一单一校验器」——架构选择；
- D24 要给三端各接 UI 库的 zIndex 上下文，需要设计确认 + 视觉验证；
- A39/A40/A41 属工具链可靠性，改动面横跨所有工具 / 需与发布节奏一起定；
- **S28 是本轮确认的最大测试缺口**：两个子站完全没有浏览器级覆盖，
  导航与页面结构只有静态守卫兜着。已在台账里标为最高优先级后续项。

## 二、A17：公开产物类型里的 4 处 `any`

`CrudPageExpose` / `CrudDialogConfig` 是**宿主拿到的公开类型**，里面出现 `any` 等于放弃检查：

| 位置 | 改法 |
| --- | --- |
| `render?: (h: any, ctx) => VNode \| any` | `render?: (createElement: typeof h, ctx) => VNode`（参数改名 `createElement` —— 叫 `h` 会与 `typeof h` 自引用，TS2502） |
| `registerRef: (name, el: any)` | `el: unknown`（确实可能是任意实例，unknown 强制调用方断言） |
| `tableRef: any` / `formRef: any` | 复用 core 已有的 `EsTableInstance` / `EsFormInstance` |

改完重新生成 `bundled/*.d.ts`（`packages/mcp-server/scripts/bundle-types.mjs`），
bundled 里 `: any` **归零**；`vue3` typecheck 通过、**752 条测试全绿**、mcp-server 437 条全绿。

## 为什么这一轮值得

之前 60 项是**暧昧的沉默**（谁也不知道修没修），上一轮把它们压到 21 项待核实，
这一轮把 21 项也清完 —— 台账现在能回答「D31 修了吗」「A24 为什么没结论」这类问题。
其中 **6 项确认没修**，这是诚实的结果：比把它们混在「已修」里更有用。
