# AntDV 站点首屏体积决策 ADR（2026-12-19，P1-7）

## 状态
已接受；本轮**不引入半吊子重构**，只固定测量结论与下一步设计。

## 现状（2026-12-19 fresh build）
- es-pc 首屏 **638.5 KB gz**（目标 ≤400，回归线 650）；es-plus-docs 494.9（回归线 500）；es-eui 298.8（已达标）。
- `es-pc/dist/assets/vendor-antd-icons-*.js`：**1,114 KB raw / 181.4 KB gz**，含 **842 个 `*Outlined` + 436 个 `*Filled`** 图标；实际站点 named-import 的图标约 20 个。
- 根因不是「站点模板引用了全量图标」，而是库侧：
  1. `packages/adapter-antdv/src/utils/icon.ts` 顶部 `import * as Icons from '@ant-design/icons-vue'`，运行时按字符串名查表（`icon` 配置允许任意 ADV 图标名）；
  2. `packages/adapter-antdv/src/components/es-table/src/component.vue` 顶部 `import * as AntdLib from 'ant-design-vue'`，实际只取 `AntdLib.theme.useToken`；
  3. `es-pc/vite.config.js` 的 `manualChunks` 把 `@ant-design/icons-vue` / `ant-design-vue` 写成入口，barrel 全量打包并放大问题。

## 本轮实测（仅实验，未合入）
- 只去掉 `vendor-antd-icons` 入口：es-pc **638.5 → 644.8 KB**（图标并入 `vendor-antd`，更差）。
- 同时去掉 `vendor-antd`/`vendor-antd-icons` 入口 + 把 `AntdLib` 改为命名 `theme` 导入：**627.8 KB（−10.7 KB）**；但 `index` 仍含 896 个 `*Outlined`（2.39 MB raw）——`icon.ts` 的命名空间导入未解，chunk 拆分/缓存语义也变了。**已回退**，不发布这种「拆东墙补西墙」的改动。
- 结论：只调 `manualChunks` / 改 `theme` 导入不能解决图标全量；真正的开关是 `icon.ts`。

## 决策
1. **默认行为不破坏**：`icon` 配置的「任意 ADV 图标名」契约保留；不把未注册图标静默变成空白。
2. **目标方案（后续版本）**：可选图标注册表 + 惰性兜底：
   - 导出 `registerAntdIcons({ UserOutlined, ... })`（或 `@es-plus/adapter-antdv/icons` 入口），默认注册 `ICON_NAME_MAP` 与三站/演示实际用到的图标；
   - 未注册名字首次需要时动态 `import('@ant-design/icons-vue')` 全量包（异步 chunk，不进首屏；缺网/缺图标时给回退提示），保持契约；
   - 将 `es-table` 的 `AntdLib` 改为命名 `theme` 导入，补测试 mock（5 个 `vi.mock('ant-design-vue')` 需含 `theme`）。
3. **验收**：es-pc 首屏目标 ≤ **560 KB**（先拿掉图标大头），理想 ≤ 450；`check:bundle-budget` 回归线保持 650；benchmark / 子站片段同步；`es-pc` 导航/表格/表单/图标页 e2e 全过。
4. **不在 2.1.x 热修里做**：这是运行时契约（任意图标名）与打包行为的组合变更，需要 minor 版本 + 文档迁移说明。

## 为什么不采用
- **直接删 `import * as Icons` 只留白名单**：会让用户配置里的 `icon: 'SomeOutlined'` 静默消失，破坏公开契约。
- **纯动态导入全量包**：首屏仍可能立刻触发（首屏就要画图标），只是把 181 KB 从「预算内」挪到「预算外」，属于指标游戏。
- **把 `@ant-design/icons-vue` 换成按名子路径导入**：任意字符串名需要构建期枚举，无法覆盖运行时配置。

## 复现
- `npm run build --prefix es-pc` → `node scripts/check-bundle-budget.mjs --verbose`；
- 统计 chunk：`vendor-antd-icons-*.js` 内 `*Outlined` 数量（本轮 842）；
- 本轮实验改动已 `git checkout` 回退，工作区无残留。
