---
"@es-plus/core": patch
---

阶段 4 / S19：深色模式能力边界写清楚（es-eui 是 light-only）。

## 缺陷本质：缺省状态被读成承诺

核实结果：主站与 es-pc **都有**主题切换器（`stores/theme` + header 按钮，状态写到
`documentElement`）；**es-eui 完全没有，且一句声明也没有**。

读者在 es-eui 上找主题按钮 —— 找不到也不确定是「这站没有」还是「我没找到」。
这类问题的本质不是缺功能，而是**缺省被当成承诺**。

计划对 S19 给了两条路：接入深色变量，或维持 light-only 并在页脚写明。
这里选后者并说明理由：Element UI 2.x **没有官方深色主题**，Vue 2 也已 EOL ——
为已停止维护的 UI 库手写一套深色覆盖，维护成本高于收益，且会让「只在 Vue 2 站特别」的样式分叉。

## 交付

1. **单源 `buildFooterMeta` 新增 `capabilityNote` 参数**（`docs/theme/site-footer.js`）——
   站点专属的诚实声明走参数，**不硬写进模板**：页脚数据是三站单源、由 `sync-theme` 分发，
   硬写会被下一次同步冲掉。
2. es-eui 页脚传 `capabilityNote: '仅浅色主题'`（构建产物已验证含该文案）。
3. `es-plus-docs/src/docs/vue2.md` 的「不支持」表加一行：深色模式不支持 + 为什么 + 去哪站找。

## 新守卫 `check:theme-support`（第 173 步）

判据是**双向**的 —— 单向只能防一半：

| 情形 | 判据 |
| --- | --- |
| 有切换器 | 主题 store **必须**把状态写到 `documentElement` / 类名（防"假开关"：按钮点了没效果比没有更糟） |
| 有切换器 | **不许**声明 light-only（自相矛盾，读者不敢用深色） |
| 无切换器 | **必须**在页脚声明 light-only |
| 无切换器 | 声明必须走 `capabilityNote` 参数（模板硬写会被 sync 覆盖） |
| 文档 | `vue2.md` 的「不支持」表要能查到深色模式一行 |

另加空扫描防护：三站既没扫到切换器也没扫到 light-only 时判红（判据在空转）。

## 反向验证（两个方向都试）

- 删掉 es-eui 的 `capabilityNote` → 报「读者会以为是自己没找到按钮」；
- 给 es-eui 注入一个 `toggleTheme`（假装加了切换器却没删声明）→ **同时**报两条：
  「有切换器但 store 没写到 documentElement —— 按钮点了没效果」与
  「有切换器却声明 light-only —— 自相矛盾」。
