# AntDV 站点首屏体积决策与 P1-7 落地（2026-12-19）

## 状态
**已落地（源码态，2026-12-19）**：es-pc 首屏 **638.5 → 479.5 KB gz（−159.0）**；`@es-plus/adapter-antdv` 新增 `registerAntdIcons` 导出。**npm 2.1.0 尚未包含**（下一版本发布）；本站（source adapter 构建）已生效并写入 benchmark。

## 问题（2026-12-19 实测）
- `es-pc/dist/assets/vendor-antd-icons-*.js`：**1,114 KB raw / 181.4 KB gz**，含 **842 个 `*Outlined` + 436 个 `*Filled`**；站点实际 named-import 的图标约 20 个。
- 根因：
  1. `packages/adapter-antdv/src/utils/icon.ts` 顶部 `import * as Icons from '@ant-design/icons-vue'`，按字符串名查表；
  2. `es-pc/vite.config.js` 的 `manualChunks` 把 `@ant-design/icons-vue` / `ant-design-vue` 写成入口，barrel 全量静态打包；
  3. `es-table` 的 `import * as AntdLib from 'ant-design-vue'` 只用于 `theme.useToken`（本轮验证单改它无体积收益，未动，避免无谓改测试 mock）。

## 最终方案（已实现）
1. **生成式默认注册表**：新增 `scripts/gen-antdv-icon-registry.mjs` → `packages/adapter-antdv/src/utils/antdv-icons.generated.ts`：
   - `DEFAULT_ANTD_ICONS` = 仓库真实用到的 ADV 图标（`ICON_NAME_MAP` 值 + es-pc/docs/主站/adapter 的 named import 与 `icon:` 配置），当前 **73 个**，首屏同步可用；
   - `ANTD_ICON_NAMES` = `@ant-design/icons-vue` 全部导出名（**789 个**，~14KB raw 的紧凑字符串，gzip 后很小），用于运行时判断「合法但未注册」。
2. **`icon.ts` 改为注册表 + 惰性兜底**：
   - 注册表命中 → 同步返回组件（旧行为）；
   - 合法 ADV 名但未注册 → `defineAsyncComponent(() => import('@ant-design/icons-vue'))` 缓存复用，独立异步 chunk；不丢图标、不破坏「任意 ADV 图标名」契约；
   - 真正未知名字 → 仍返回 `null` / `undefined`（旧测试保持）；
   - 新增 `registerAntdIcons({ SomeOutlined })`（从 `@es-plus/adapter-antdv` 导出）供用户把图标放入同步表，首屏零异步。
3. **`es-pc/vite.config.js`**：移除 `vendor-antd-icons` 与 `vendor-antd` 两个 manualChunks 入口（保留 `vendor-vue` / `vendor-vxe`）；否则 barrel 依赖图仍会把 789 个图标静态拉回首屏。动态图标包由 Rollup 自动拆为异步 chunk。
4. **测试**：`icon.spec.ts` 增至 **14 测**（新增注册表同步解析、惰性兜底、未知仍为空）；adapter 全量 **49 文件 / 802 测试**通过；es-pc subsites + pc-composition e2e **6 passed**。
5. **文档**：`/guide/adapter-antdv` 新增「图标解析与按需注册（下一版本）」；`benchmark.md` 更新（494.8 / 479.5 / 298.8）；ADR 本节。

## 实测
| 指标 | P1-7 前 | P1-7 后 |
|---|---|---|
| es-pc 首屏 | 638.5 KB gz | **479.5 KB gz**（−159.0） |
| es-pc 首屏块 | vendor-antd 331.5 + icons 181.4 + index 84.1 + vue 41.1 | index 438.4 + vendor-vue 41.1 |
| 图标静态 chunk | 1,114 KB raw / 789 图标 | 仅注册表 73 个；其余为异步 chunk（`index-*.js` 内 763 Outlined 字符串/定义，不在首屏） |
| 回归线 | 650 KB | 650 KB（479.5，余量 170.5） |
| 目标线 | ≤400 KB | 未达（差 79.5；主要是 adapter 直接 import 的 antd 组件库侧底） |

**实验回退记录**：仅去 manualChunks 入口 → 644.8（更差）；antd/icons 都去入口但保留全量 `import * as Icons` → 627.8（−10.7，图标仍在 index）；均未合入。最终只有「注册表 + 惰性 + 去 barrel 入口」同时成立才拿到 159KB。

## 已知边界 / 下一步
- 未注册但合法的 ADV 图标首次渲染会异步拉完整图标包（1.1MB raw）；对首屏无影响，但若首屏出现未注册图标会多一次请求。当前默认注册表覆盖仓库全部已知用法；新增图标请重跑 `node scripts/gen-antdv-icon-registry.mjs`（`npm run antdv-icons:check` 可校验）。
- es-pc 距 400 目标还差 ~79.5KB，主要是 adapter 直接 import 的 antd 组件（库侧）；继续降低需要 adapter 的 antd 依赖粒度改造，不在本轮。
- P1-7 尚未进 npm 2.1.0；下一版本发布前需加 changeset 并刷新 benchmark/发布记录。
- `es-table` 的 `import * as AntdLib` 仍保留（实测单改无收益）；后续若做 antd 依赖粒度改造再一并处理。

## 复现
- `npm run build --prefix es-pc` → `node scripts/check-bundle-budget.mjs --verbose`（期望 479.5）；
- `node scripts/gen-antdv-icon-registry.mjs --check`；
- `cd packages/adapter-antdv && npx vitest run __tests__/icon.spec.ts`（14）；
- `npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=subsite-pc subsites.spec.ts pc-composition.spec.ts`（6）。
