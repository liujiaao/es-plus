---
"@es-plus/core": patch
---

阶段 4 / S27：组件页新增「能力边界」小节（三端差异 / 降级实现 / 已知限制）。

## 计划里点名的数据源并不存在

计划写「三端差异（来自 `parity-known-gaps.json` 自动生成）」—— 仓库里**没有**这个文件。
真实的差异登记写在 `scripts/renderer-contract.mjs` 的 `deviation` / `knownGaps` 字段上
（`check-renderer-parity` 一直靠它们放行有意差异）。

所以这次**不新建一份 JSON 手抄**：手抄必然与契约分叉，而分叉的那天不会有任何守卫变红。
改为从契约**派生**，计划的验收口径「三端差异页与 parity 登记表一致」因此从构造上成立。

## 交付

- `scripts/lib/component-boundaries.mjs`：纯逻辑（契约 → 按组件聚合的条目），
  含 `KEY_TO_COMPONENT` 映射（`FORM_RENDER`/`FORM_BEHAVIOR` → `es-form`，
  `COLUMN`/`EMIT` → `es-table`）；
- `scripts/gen-component-boundaries.mjs` → 三站 `src/data/generated/component-boundaries.js`
  （**15 条**：es-form 5 / es-table 10）；
- 主站组件页在 **API 小节之前**插入「能力边界」表格（先讲限制、再看 API）：
  类型（有意差异/已知限制）、渲染端、差异点、说明；中英 i18n 各 6 条；
- 新守卫 `check:component-boundaries`（第 169 步）。

## 守卫的四条判据

1. **新鲜度**：三站生成物与「从契约重新派生」逐字节一致；
2. **不丢条目 + 不多写条目**：按 `contract|key|renderer` 三元组**双向**核对 ——
   只查一个方向的话，「文档漏写一条」和「文档多写一条旧数据」都发现不了；
3. **能映射到组件**：`unmapped` 非空直接红（新加一条差异但页面上永不显示，是这条链路最可能的失效方式）；
4. **被页面使用**：主站必须有页面 import 这份数据。

另加空扫描防护：契约里一条都没匹配到也算红（字段名改了会被这条抓住）。

## 途中修掉的一个可读性缺陷

`EMIT_CONTRACT` 里某条 `deviation` 不是字符串，而是 `{ keys: [...], reason: '…' }`。
直接 `JSON.stringify` 会在页面上渲染成**裸 JSON**（读者看到一坨引号），
`String(obj)` 更糟（`[object Object]`）。新增 `readableReason()` 按形态取内层 `reason`，
并把 `keys` 作为「涉及：…」附在后面。

## 验证

- `check:consistency` **169/169**；
- 反向验证：改契约文案不重生成 → 三站各报「与契约派生的结果不一致」；
  从 devOnly 生成物里删一条 → **同时**报「不一致」与「缺少契约里的差异条目 `EMIT|es-table|vue2`」；
- e2e（真实浏览器）：`/#/components/es-form` 有 `#boundaries` 小节、表里有真实条目；
  `/#/components/es-table` 的条目里出现具体渲染端名。
