---

---
docs(site,ui): P1 两条主线与信息架构 — 7 组导航、双主线首页、两条主线/能力地图/指南页

- 主站 7 组导航单源：docs/product/navigation.json → generated/navigation.js；侧栏 7 组 45 项、顶栏 7 项；
  AppSidebar/AppHeader 消费单源；顶栏/页脚与组名同序；页脚重排为产品/AI 原生/开发者/关于四列并修 AI 错链。
- 首页：H1「一份配置，两条主路 / 整页 CRUD 与自由组合」；4 承诺卡（整页 CRUD / 自由组合 / 三端按端适配 /
  AI 可验证交付，来自 slogan 单源）；新增「两条主线」卡区；修跨端「换一行 import / 一致界面」旧口径；
  三端区改「三端同源，按端适配」。
- 新增页：/two-routes（决策表/两主卡/共享底座/最小代码/路径/边界）、/capabilities（37 行能力地图，4 状态、
  6 域、筛选/搜索、证据/边界）、/guide/composition（完整组合指南）、/guide/ai-delivery（可验证交付/契约/
  eval 四口径/能-不能/护城河/发布态）；单源 docs/product/two-routes.json + capability-map.json。
- quickstart 重写为真正的两条主路 × 4 案例：最小配置（过真生成器零告警）/ AI 生成 / composition@4 生成式 /
  useComposition 手写式；combine routes 指向可运行 demo；guard 174 项。
- Cases / AI 沟通口径：案例总览先给两条主线入口；AI 画廊/案例按 origin 重申；组合画廊降级为 18 例事实检视。
- 三站发布态横幅（ReleaseBanner，版本来自 release-state.json）；es-pc 7 组菜单 + landing 保留侧栏；
  es-eui 7 组左栏 + 顶栏 7 项 + 起步/组合重复路由去重；site-structure 事实与叙事更新。
- 守卫：check:navigation（188 项）、check:guide-pages（470 项）、check:release-state 扩横幅；nav-coverage 改读单源；
  check:subsite-facts 48 项；check:quickstart-routes 153→174 项；OG 图随 4 承诺重生成。
