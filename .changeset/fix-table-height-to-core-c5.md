---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

表格高度算法下沉 core（WP-C5 燃尽第一项），并修正镜像率守卫的**指标缺陷**。

## 一、先修守卫：比率会惩罚真正的去重

上一版用 Jaccard 比率做棘轮，实测撞到反常：把 `use-table-resize` 里完全共享的 13 行
算法下沉到 core 后，比率从 81% **涨到 83.7%** —— 删掉的正是「三端都有」的行，
分子分母同减，比率上升。**比率会惩罚真正的去重**，拿它当棘轮会把人往反方向推。

改成主指标 **三端共享行的绝对条数**（`|A∩B∩C|` 求和）：下沉共享代码它下降，
往三端各抄一段它上升，方向与目标一致。比率仍打印，只作诊断。

### 还有一个局限，已写进守卫头注

它把「不可避免的胶水」也算成共享行：算法下沉后，三端剩下的是结构相同的薄调用块
（读几个 DOM 尺寸 → 调 core → 写回 ref），这些行本来就完全一致。实测 13 行算法下沉后
共享行只从 84 降到 71 —— 因为新增调用块又贡献了约 10 行「相同」行。
**数字降得慢不等于没做对**：判断收敛要看「共享行里还有多少是算法/判定逻辑」+
「core 侧是否已有单源实现与测试」。

## 二、下沉内容

core 新增 `table-height.ts`（纯函数，零依赖、无 DOM）：

- `parseTabHeight(value)` → 三类：`px` / `measure`（有单位，必须量真实容器）/ `fallback`。
  历史 bug 就在这里：`parseInt('100%')` 得到 100（把「占满」当成 100px）、
  `parseInt('1.5rem')` 得到 1。
- `computeTableHeight({...})` → 「容器高 − 表头 − 按钮条 − 分页器」的算式，含
  「容器比要减的还矮」时的兜底（`NEGATIVE_SLACK`），避免高度变负塌成一条线。
- `extraHeight`：antdv 专用（a-table 的 `scroll.y` 只控制 body，表头是独立一块）。

三端 `use-table-resize` 删掉 13 行本地算法，改为「量 DOM → 调 core」。

## 三、被既有测试抓住的一次回归

我的批量替换**丢掉了 antdv 特有的表头扣减**（`.ant-table-header` / `.ant-table-thead`
的 `getBoundingClientRect`），`adapter-antdv/__tests__/use-table-resize.spec.ts` 立刻红
（`expected 600 to be 552`）。修法不是把逻辑塞回去，而是给 core 的入参加
`extraHeight` 显式表达「额外固定占位」—— 顺带把 antdv 的差异变成了**有名字的契约**。
另外替换脚本产生的多余空行也一并整理。

## 测试

- `packages/core/__tests__/table-height.spec.ts` 20 条：三类解析（含
  `100%`/`1.5rem` 不被 parseInt 吃掉、NaN/Infinity → fallback）、算式各分支
  （px 优先 / height 或 measure 用容器高 / NaN 回退 450 / 负值兜底 / 整数结果 /
  `extraHeight` 参与扣减与兜底 / 常量是对外承诺）；
- 三端既有 `use-table-resize` 用例（含 antdv 28 条）全绿；
- 守卫反向验证：往三端各抄同一段 5 行 → `共享行 43 超过上限 39`、`合计 202 超过上限 198`。

反向验证（算法层）：删掉 `measure` 分类 → `parseTabHeight` 用例精确红在
「**有单位**的其它值 → measure」。
