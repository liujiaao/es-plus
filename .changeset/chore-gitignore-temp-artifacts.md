---
"@es-plus/core": patch
---

仓库卫生：`.gitignore` 补齐临时产物规则（防止把探针目录提交进去）。

## 缺陷

`.gitignore` 里是**逐个列举**的 `.tmp-xxx/`（`.tmp-inspect/`、`.tmp-eval/`、`.tmp-audit/`、
`.tmp-guard/`、`.tmp-verify/`）。每轮工作会新建新的 `.tmp-*` 目录，**列举一定会漏**：
本轮实测残留的 `.tmp-s21b/`（早期轮次的溯源脚本目录）就出现在 `git status` 的未跟踪列表里，
直接 `git add -A` 会把它提交进仓库。

## 修法

改成通用规则（保留原有具体路径，新规则覆盖后续所有轮次）：

```gitignore
# 临时脚本/探针目录（每轮都会新建，逐个列举一定会漏 —— 曾漏掉 .tmp-s21b）
.tmp-*/
.tmp-*.log
```

并删掉遗留的 `.tmp-s21b/`。`.tmp-eval/`（评测证据）与 `.tmp-audit/`（审计中间产物）保留在本地，
规则已覆盖、不会被提交。

## 核对

`git status` 里不再出现任何 `.tmp-*`；`check:consistency` 175/175 仍全绿
（`.gitignore` 改动不影响任何守卫）。
