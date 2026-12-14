---
"@es-plus/core": patch
---

守卫接线检查 + 修回我自己弄坏的 CI 与首屏预算。

## 起因：评估 D13 时撞到「挂了却没人跑的守卫」

D13 的验收里有一条「bundle 体积不增加」。跑 `check:bundle-budget` 发现它**是红的**
（es-pc 首屏 638.3 KB > 回归线 630 KB），而更严重的是：**它不在一致性链里、也不在任何
workflow 里** —— 红了也没人看得到。

## 三个真问题（都是我的）

### 1. 我把 CI 的 consistency job 弄红了

我在阶段 4 把 `check:site-shells` 接进了一致性链，但**它需要三站 `dist`**，
而 CI 的 `consistency` job **不构建站点**（只有单独的 `docs-build` matrix，每个 leg 只
构建一站）。本地因为 dist 一直在，所以一直绿 —— 典型的「本地绿、CI 红」。

修法：从链里移除 `check:site-shells`，新增 CI job **`site-artifacts`**：构建三站 →
`shells:gen` → 依次跑 `check:site-shells` / `check:bundle-budget` / `check:prerender`
（这三条都要产物，此前只有后两条在 docs-build 里跑）。

### 2. es-pc 首屏涨到 638.3 KB（回归线 630）

实测构成：vendor-antd **331.5** + antd-icons **181.4** + index **84.4** + vue **41.0**。
index 从 2026-10-28 的 64.9 涨到 84.4 —— 因为 es-pc 的路由把 `Guide` / `GuideChecklist` /
`ComponentsIndex` / `QuickStart` / `Cases` **静态导入**（连同我新加的两个页面），
等于把每个页面的代码都塞进首屏。

修法：这 5 个页面改懒加载（保留 `Home` 与 `DocLayout` 静态 —— 懒加载 `Home` 是把首屏挪进
路由 chunk，那是绕守卫不是优化）。**638.3 → 626.6**，回到线内。

> 顺带把能力边界的折叠面板从 `a-collapse`/`el-collapse` 换成原生 `<details>` 并去掉
> 两个组件的按需注册 —— 这次实测对体积没有影响（诚实记录：换了但没省），
> 保留它是因为为一个折叠控件引入组件注册本就不划算，而且 `<details>` 语义正好。

### 3. `check:highlight-sync` 是我加了却没接线的守卫

新写的接线守卫立刻抓到了它（说明判据有效，不是空转）。

## 新守卫 `check:guard-wiring`（一致性链第 **179** 步）

`package.json` 里每个 `check:*` 必须属于三分法之一：
① 在一致性链里；② 被某个 workflow 直接调用；③ 在 `EXCLUDED` 里**写明理由**。

反向也查：`EXCLUDED` 里的键必须真实存在（过期条目要点名删除，否则名单会变成垃圾桶）；
链里的每个步骤必须在 `package.json` 里有对应脚本（拼错的名字会让 runner 跑不存在的命令）。

现状：165 个 `check:*` —— 链内 157 / workflow 5 / 登记例外 3。

## 验证

- 反向验证：往 `package.json` 加一个未接线的 `check:orphan-guard` → **exit 1**
  并点名「定义了没人跑的守卫等于不存在（check:bundle-budget 就曾长期红着没人知道）」；还原 → exit 0；
- `check:bundle-budget` exit **0**（无回归；目标未达成仍打印 ⚠️ 但不判红 —— 那三条是库侧成本，见脚本注释）；
- 链与 legacy 仍逐步一致（179 = 179）；
- `check:consistency` **179/179**。
