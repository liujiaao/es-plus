---
"@es-plus/core": patch
"@es-plus/vue3": patch
"@es-plus/vue2": patch
"@es-plus/adapter-antdv": patch
---

新增三端镜像率守卫（WP-C5），并收敛 `locale.ts` 这个镜像率最高的运行时文件。

## 一、先把「镜像率」变成可度量、只许降的数字

`scripts/check-mirror-rate.mjs`：

- **逐文件**：三对端（vue3↔vue2 / vue3↔antdv / vue2↔antdv）的「有意义代码行」集合做
  Jaccard，取三对平均；
- **汇总**：**行加权**（Σ交集 / Σ并集）而不是文件平均 —— 小文件只有 3 行，差 1 行比率
  就跳 33%，按文件平均会被噪声主导；
- 「有意义代码行」= 去空行、去纯注释行。排除注释是因为三端注释是**各自**的说明
  （常常在讲「本端与另两端的差异」），拿它算重合会把说明当镜像。

当前基线：**行加权 29.0%**（审计目标 < 20%），7 个实现类同名文件 + 10 个登记排除项。
最高三位：`use-table-resize.ts 81%` / `locale.ts 67%` / `use-table-selection.ts 49%`。

守卫的三条硬判据：

1. **未归类的三端同名文件 → 红**：新副本必须显式说明「要收敛」（进 SCOPE）还是
   「设计如此」（进 EXEMPT 并写原因）；
2. 逐文件镜像率超过登记上限 → 红；
3. 行加权总率超过上限 → 红。

外加两条**棘轮提醒**：某文件明显降了（>3pp）却没下调登记值、或登记的条目已不是同名文件
（改名/合并后忘了删）—— 都会点名，避免棘轮失效。

已进 `check:consistency`（162 步）。

### 为什么排除项也是资产

`vxe-types-augment.ts` 100% 看起来最刺眼，但它是**按 target 的 vxe 大版本分叉**的
（vue2 → v3.x，vue3/antdv → v4.x），且各自列出的「已在 core 定义」的键不同 ——
不是可合并的副本。把它显式排除并写明理由，比追求一个好看的数字更有价值。

## 二、收敛 `locale.ts`（91.7% → 66.7%）

三端 `locale.ts` 各写约 20 行同样的逻辑，差异只有 `ref` 的来源（`vue` vs `vue-compat`）。
core 新增 `createReactiveLocaleBridge({ ref })`（独立模块 `locale-bridge.ts`），
三端各自只剩两行：

```ts
import { ref } from 'vue'                              // 或 './vue-compat'
import { createReactiveLocaleBridge } from '@es-plus/core'
export const { resolveBuiltinText } = createReactiveLocaleBridge({ ref })
```

放在独立模块而不是塞进 `locale.ts`：`config.ts`（locale 版本号）与 `locale.ts`（读全局配置）
之间已有一处循环引用，本模块同时需要两者，单独成文件避免把循环加深。

## 测试

- `packages/core/__tests__/locale-bridge.spec.ts` 4 条：读当前语言、**热切换后立刻拿新语言**、
  订阅把新版本号写回 ref（依赖登记的前提）、单键 `messages` 覆盖仍优先；
- 守卫反向验证两个方向：
  ① 把 `use-table-resize` 三端复制成完全一致 → `镜像率 100.0% 超过登记上限 82%`；
  ② 三端注入同一相对路径的新文件 → `未归类 —— 在 SCOPE 登记…或在 EXEMPT 登记`。

（第 ② 项第一次验证没触发，因为三端注入的路径层级不同、根本不算「同名」——
修正为同一相对路径后才红。这类「探针自己写错」的教训按惯例记在这里。）
