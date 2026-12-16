---

---
docs(site): P2-3b quickstart 双路线（整页 CRUD / 自由组合）+ 案例 3→4

- 单源 `docs/product/quickstart-cases.json`：hero 改为「两条主路、四个案例」；新增第 4 个案例「④ 自由组合
  （useComposition）」（痛点/优势/代码/三站路由 `/ai-gallery/composition`，中英齐全）；`site-data:gen` 重新生成
  三站 `quickstart-cases.js`。
- 三站首跑页统一消费单源 hero/cases：主站 `QuickStart.vue` 不再硬编码「三个案例」（改读 `hero.title/lead/sub`）；
  es-pc / es-eui 继续用同一份 hero+cases。
- 主站 `getting-started.md` 新增「两条主路：整页 CRUD 还是自由组合」小节（`generate_scene` / `es-crud-page` vs
  `useComposition` / `generate_composition`），并链到 `/guide/recipes`。
- 新守卫 `check:quickstart-routes`（70 项）：4 案例结构/三站路由/hero 中英双路线/三站生成物/三站页面消费/
  getting-started 双路线；入 `SITE_CHECKS` + legacy 链（191→**192**）；`guards:index` **173**。
- 验证：`check:consistency` **192/192**；`check:design-tokens` 绿（新增样式无字面量回归）；`site-data:gen`/`llms:gen` 已重生成。
- docs/site-only，无包产物变更 —— 空 changeset（不虚增包版本）。
