---

---
feat(site,demos): P1 两条主线完整示例 — /demos/crud、/demos/composition、es-pc AntDV 组合工作台

- /demos/crud：真实运行区（es-crud-page + mock，查询/新增/删除/校验真改内存）；最小/完整/AI 来路配置 tabs；
  Page.vue / CrudPageSchema / CrudPageIR / artifact@3 / host 生成物；真实 patch（$id→rename、stale-base、
  no-change、重生成）与 verify（pass/改后 pass/compileLog fail）；AI 来路（员工花名册真实冻结配置，
  不冒充用户管理 AI 版）；三端实拍与 tri-render 数据；成本口径 + 反例与边界；e2e 6 passed。
- /demos/composition：主站真实运行 composition@4 生成 Page.vue（5 节点 / tabs / 3 wires / guard /
  component HostChart / slot）与手写 useComposition 等价页；debug 三视图；生成物 8 tabs；read_page→改 guard
  →重生成→verify 真结果；claim/eject 如实显示 no-handoff-meta（handoff 仅整页 CRUD）；e2e 5 passed。
- /advanced/use-composition：手写运行时独立页（模板 refs + useComposition + debug 三视图 + 源码 tabs）。
- es-pc /demos/composition：同一 intent 的 antdv 真实生成产物（Page/片段原字节）在 AntDV 端运行；
  查询/编辑/guard/图表/refresh/debug/verify；pc-composition e2e 1 passed。
- es-eui：Vue 2.6.14 + composition-api 1.7.2 实测 not-runnable-as-is（片段导入 Vue 2.7 形状 + ref 无
  __v_isRef）；不伪造 demo，如实写入 compat/指南/能力地图（需升 Vue 2.7 或构建期映射）。
- 构建期生成器：scripts/gen-crud-demo.mjs（--check 31 文件 + 19 交叉校验）、scripts/gen-composition-demo.mjs
  （--check 31 份）；真实调用 generate_scene/generate_composition/read_page/patch_config/verify_artifact；
  数据落 docs/demos/* 与站点 generated 组件目录，页面不手抄。
- 守卫：check:crud-demo、check:composition-demo 入 site-docs 组与 legacy 链；guide-pages guard（470 项）；
  修 fail-duplication/og/motion/cases-links/recipe-catalog 等受影响守卫；一致性 201 步；116 changesets。
