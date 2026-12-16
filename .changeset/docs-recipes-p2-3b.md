---

---
docs(site): P2-3b recipes 文档族 —— 10 个实战配方，三站同源

- 新增主站指南 `/guide/recipes`（`es-plus-docs/src/docs/recipes.md`）：10 个配方（标准 CRUD / 只读报表 /
  自定义动作 / 多弹窗 / 主从组合 / 组件嵌入 / handoff / patch@1+$id / 权限与 i18n / defineCrudService），
  每个都含「什么时候用 + 最小配置 + 常见错误 + 上线前要改什么」，数据/代码内联。
- 三站同源：`subsite-docs` PAGES/ROUTE_MARKERS/SITE_ROUTES 登记；es-pc `GuideRecipes.vue`（`/recipes`）、
  es-eui `views/guide/recipes.vue`（`/guide/recipes`）薄模板 import 生成物；主站/子站路由、DOC_NAV、
  DocLayout/NAV_GROUPS、locales、llms 镜像全部接线；主站单源 + 子站生成物（`check:subsite-docs` 守新鲜度）。
- 新守卫 `check:recipe-catalog`（82 项）：10 配方编号/结构（常见错误·上线前·内联数据）、主站注册、三站同源、
  路由/导航/llms、禁止子站第二份 md；入 `SITE_CHECKS` 与 legacy 链（190→**191**）。
- 站点事实同步：`site-structure.md` 计数（navTargets 43 / i18nKeys 57 / es-pc 29 / es-eui 40）、`feature-coverage.json`
  （GuideRecipes D 级）、`sites:coverage` 台账、子站 sitemap、`llms` 镜像。
- 验证：`check:consistency` **191/191**；`check:recipe-catalog` 82 项；`check:site-seo`/`check:prerender`/`check:nav-coverage` 绿。
- 说明：docs/site-only，无包产物变更 —— 用空 changeset 记录（不虚增包版本）。
