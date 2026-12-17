---

---
docs(site,guard): P0 口径与发布态 — 对比/路线图/基准/README + 子站事实 + main 未发布

- 对比页重写：补 fast-crud/Avue、表单引擎、低代码平台、AI 页面生成器、coding agent 五类；
  每类写「它强在哪」；三端改「同配置/同 pageSchema 可运行、wrapper/能力按端适配、视觉随组件库」；
  明确整页 schema 不做任意布局、组合只到 stack/grid/tabs；补护城河与风险清单、何时不要选。
- 基准/路线图/FAQ/why-es-plus：修「准确率实时看片段拼装看板」死链，指向 README 徽章 /
  last-accuracy.json；补当前四口径 + 弱维（带 corpusHash/commit）；路线图补已落地的组合与可验证
  交付能力、修正守卫数/性能数/「不接任意布局」旧表述；why 修工具表（+validate_intent/
  coverage_report/patch_config/verify_artifact）、9 presets、StackBlitz、ROI 改「假设推演」、
  迁移不写「换一行 import 零成本」、竞品/绝对化措辞。
- README / README.en：两条主线定位、自由组合/可验证交付特性、16 formtype、三端诚实口径；
  顶部加「发布态（main 未发布）+ published 版本」提示；getting-started/installation 同步提示；
  docs/product/release-state.json 单源记录 published 读数（shared/mcp 2.0.0、vue3 1.9.0、core 1.5.1）
  与未发布能力；新守卫 check:release-state。
- fit-guide 补「多区块」「AI 可审可改」适配项与 BI 大屏/自由生成边界。
- es-eui：安装页改整包 dist + `@es-plus/vue2/dist/style.css`，明确无 lib/ 分组件产物、不要再配
  babel-plugin-component；/component/installation 重定向到 /guide/installation（去重）；
  介绍页 6 组件/16 控件/「0 额外框架」/按端适配、版本补到 1.6.1/1.6.0/1.5.0（按 CHANGELOG）；
  EsCrudPage 文档如实说明本站仅代表性示例（完整 11 例在 es-pc）。
- es-pc 侧栏选中映射补 10 个缺失路由名；es-eui 顶栏「快速开始」覆盖起步三页。
- 新守卫 check:subsite-facts 48 项；site-claims 配 corpusHash/commit；一致性 197 步；114 changesets。
