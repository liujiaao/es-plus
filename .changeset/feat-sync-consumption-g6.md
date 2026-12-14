---
"@es-plus/core": patch
---

G6：`sync-*` 产物增加「被消费」断言 —— 并据此**根治了 3 处死副本**。

## 缺陷（审计 G6）

`sync-cases --check` 这类守卫只证明「三站副本与 `docs/**` 单源**逐字节一致**」。
它证明不了另一件事：**副本被页面真的 import 了吗**。

于是存在静默失效：同步照常跑 → 字节照常一致 → 门禁全绿 → 而页面早已改读别的数据
→ 副本成了死文件，单源维护的是没人用的东西。

这不是假想：新守卫第一次跑就抓到 **3 处真死副本**。

## 新守卫 `check:sync-consumption`（第 166 步）

对 6 个家族（`cases.json` / `cases-metrics.json` / `registry.js` / `flagship-approval.json` /
`shots.json` / `ai-tools.json`）× 3 站执行五条判据：

1. **副本存在**；
2. **与单源一致**（生成物除外，它的一致性归 `sync-cases --check`）；
3. **被页面引用**（在**剥注释**后的源码里找引用 —— 顺手复用了 G4 的工具，
   所以「把 import 注释掉」也算死文件）；
4. **豁免无漂移**：`NOT_CONSUMED` 的键必须仍真实存在，页面加回来就该删豁免；
5. **登记有效**：清单里的目标必须真的存在，防清单自己过期。

## 三处死副本：改分发，而不是登记豁免

| 家族 | 站点 | 实情 | 处理 |
| --- | --- | --- | --- |
| `ai-tools` | 主站 | 主站没有独立 AI 工具链页面（写进 markdown 文档） | `sync-ai` 的 `TARGETS` 收敛到真实消费的两站，删除主站死副本 |
| `shots.json` | es-pc / es-eui | 图片三站都要（`public/product`，按 URL 引用），但**清单**只有主站 `ProductShots.vue` 读 | `sync-product` 新增 `MANIFEST_TARGETS`（清单只发主站），图片仍三站分发 |

两处都选择了「改分发范围」而不是「在守卫里写豁免」——**豁免会让死副本永久合法化**，
而这正是这条守卫要消灭的东西。

## 连带：`check-product-assets` 的口径也更新了

它原来断言「三站 `src/product/shots.json` 都与单源一致」，现在改为
「**消费方**持有且一致、**非消费方不得持有**」。后者才是完整判据：
「多一份没人用的数据」和「少一份」都是错，前者正是这次被抓住的形态。

## 反向验证（三个方向）

- 删掉某站 `cases.json` 副本 → 报「缺少副本」；
- 改动某站 `cases-metrics.json` → 报「与单源不一致」；
- 把 `es-pc` AiTools 的 `import` 注释掉（副本仍在）→ 报「副本成了死文件，
  单源维护的是没人用的东西」。

三个方向还原后全绿；`sync-ai --check` 与 `sync-product --check` 在新分发范围下仍通过。
