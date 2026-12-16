---

---
docs(site): P2-3b 组合 e2e（11 条 / 48 断言）

- 新增 `__tests__/e2e-runtime/tests/composition.spec.ts`：组合画廊 `/ai-gallery/composition` 的真实浏览器断言 11 条
  （48 个 expect）：默认控制项、形状切换（base 联动）、案例切换（name/apiUrl）、渲染端切换（三端对照 3 行 +
  第三列与数据一致 + target note）、组合事实 checks/verdict、成员关系矩阵、pageSchema 与模型逐字段相等、
  展开/收起源码、下载 `<id>.pageSchema.json`（内容=模型）、片段形状（fragments + 宿主装配块 + `.fragments.txt`）、
  全量 18 例（6 base × 3 端）verdict 全部命中 / checks 全 ✓。
- 期望值从单源 `es-plus-docs/src/cases/generated/composition-gallery.js` 读取（不写死 18/6/行数/文案）；
  失败先于页面改版暴露数据漂移。
- Playwright 接线：`ai-gallery-docs` testMatch 加入 `composition`；`vue2` testIgnore 同步排除。
- 验证：`npx playwright test -c __tests__/e2e-runtime/playwright.config.ts --project=ai-gallery-docs composition.spec.ts`
  → **11 passed (20.1s)**；`check:consistency` **194/194**。
- 空 changeset（docs/site-only）。
