---

---
docs(site): P2-3b 组合示例抽共享单源 + 镜像率/自包含守卫

- 组合画廊视图 `AiComposition.vue` 抽出共享单源 `docs/product/composition-example/AiComposition.src.vue`，
  由 `scripts/gen-composition-view.mjs`（`npm run example:view:gen`）生成到主站与 es-pc（主站注入
  `usePageMeta`，es-pc 不注入；生成物带「生成自…」标记）；es-eui 保持 Vue 2 手写、继续消费同一份
  `composition-gallery` 数据单源。
- 主站↔es-pc 组合示例手写重复行 **487 → 0**（降 100%，目标 ≥50%）；`check:composition-gallery` 双页逐字节
  比对（摘掉 docs-only meta 后）与 `check:page-meta` 继续绿。
- 新守卫 `check:example-mirror-rate`（13 项）：共享单源新鲜度 ×2 站、生成标记、es-eui 手写/同数据、
  手写重复行棘轮（基线 487，目标 ≤243，只许降）。
- 新守卫 `check:example-self-contained`（50 项）：组合示例视图/演示片段无 mock import、无 fetch/axios/
  XMLHttpRequest、无 mockData；三站画廊数据内联且 `generatedBy` 同源；`UseComposition` 只用 `@es-plus/vue3`
  与本地片段。
- 两守卫入 `SITE_CHECKS` + legacy 链（192→**194**）；`guards:index` **176**；`guard-wiring` 180 check:*。
- 验证：`check:consistency` **194/194**；`check:composition-gallery` / `check:page-meta` / `check:design-tokens` 绿。
- docs/site-only，空 changeset（不虚增包版本）。
