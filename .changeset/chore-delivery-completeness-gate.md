---
"@es-plus/core": patch
---

提交前自检：`check:delivery`（交付完整性守卫）+ 提交/发布操作清单。

## 缺陷

本批改动横跨 9 个包 + 3 个站点 + 44 份 changeset，「该提交的都在这」不能靠人记。
三类东西漏了**都不会有报错**：

1. **changeset 缺 frontmatter** —— `changeset version` 会**静默跳过**那一条，版本说明里凭空少一项；
2. **交付文档缺失** —— 审计报告 / 缺陷清单 / 方案 / 执行记录 / 收口状态 / 最终验收，
   缺一份就断掉一条给读者的线索；
3. **关键生成物缺失**（三站 `llms.txt`、三站版本矩阵、三站适用卡片、两站高亮配置）——
   本地缺了会让守卫在**别人机器上**才变红。

## 交付

- `scripts/check-delivery-complete.mjs` + `npm run check:delivery`，作为一致性链第 **176** 步；
- `ES-PLUS-COMMIT-CHECKLIST.md`：提交前自检命令、**5 个提交的拆分建议**（含具体 `git add` 路径）、
  发布命令、发布后必须执行的外部项、以及仍被阻塞的 A3。

## 顺带核实：本批的 4 个文件删除都是清理，不是误删

| 删除 | 依据 |
| --- | --- |
| `es-pc` / `es-eui` 的 `src/product/shots.json` | 与 `docs/product/shots.json` 重复；两站页面**不展示**产品截图（Home 里的 "shots" 仅是注释，无 import） |
| `es-plus-docs/src/ai/ai-tools.json` | 单源在 `docs/ai/ai-tools.json`；主站无任何 `@/ai/` import |
| `test-project/.vite/deps_temp_*/package.json` | Vite 依赖预打包残留；`.gitignore` 已有 `test-project/.vite/`，该文件是规则加入前误入库 |

## 反向验证

- 移走一份 changeset → 计数从 44 变 43（**仍是绿**：少一份 changeset 是合法状态，不该误报）；
- 删掉 `ES-PLUS-FINAL-VERIFICATION.md` → 「缺失」；
- 删掉 `es-pc/public/llms.txt` → 「产物缺失: es-pc/public/llms.txt（运行对应生成器）」。
